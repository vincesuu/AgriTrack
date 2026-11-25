import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  enqueueCropCreate,
  enqueueCropDelete,
  enqueueCropUpdate,
  enqueueFarmCreate,
  getCropQueue,
  getFarmQueue,
} from '../src/services/offlineQueueService';
import { syncPendingCropOperations } from '../src/services/offlineSyncService';
import type { Crop } from '../src/types/crop';
import type { FarmRecord } from '../src/types/farm';

jest.mock('../src/services/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn() },
    from: jest.fn(),
  },
}));

const farm: FarmRecord = {
  id: '0ddf88d8-9d25-45c4-b48a-41f0a48b76c0',
  owner_id: 'user-a',
  farm_name: 'Rice Farm',
  municipality: 'Carmen',
  province: 'Bohol',
  area_hectares: 2,
  primary_crop: 'Rice',
  latitude: 9.826,
  longitude: 124.2,
  created_at: '2026-10-01T00:00:00.000Z',
  updated_at: '2026-10-01T00:00:00.000Z',
};

const crop: Crop = {
  id: 'ec2e2ec0-885e-4abc-8de6-21062c7af799',
  farm_id: farm.id,
  crop_name: 'Rice',
  variety: 'Sinandomeng',
  planting_date: '2026-09-01',
  expected_harvest_date: '2027-01-01',
  status: 'Growing',
  notes: 'First field',
  created_at: '2026-10-01T00:00:00.000Z',
  updated_at: '2026-10-01T00:00:00.000Z',
};

function createQuery() {
  const query = {
    upsert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    eq: jest.fn(),
    select: jest.fn(),
    single: jest.fn(),
  };
  query.upsert.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.delete.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.select.mockReturnValue(query);
  query.single.mockResolvedValue({ data: crop, error: null });
  return query;
}

const farmQuery = createQuery();
const cropQuery = createQuery();
let requestedTables: string[] = [];

function setSessionUser(userId: string) {
  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: {
        user: { id: userId },
        access_token: 'session-access-token',
      },
    },
    error: null,
  } as never);
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  requestedTables = [];
  for (const query of [farmQuery, cropQuery]) {
    query.upsert.mockReturnValue(query);
    query.update.mockReturnValue(query);
    query.delete.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.select.mockReturnValue(query);
    query.single.mockResolvedValue({ data: crop, error: null });
  }
  farmQuery.single.mockResolvedValue({ data: farm, error: null });
  setSessionUser('user-a');
  jest.mocked(supabase.from).mockImplementation((table: string) => {
    requestedTables.push(table);
    return (table === 'farms' ? farmQuery : cropQuery) as never;
  });
});

it('syncs a Crop create for an already-synced Farm', async () => {
  await enqueueCropCreate('user-a', crop);

  await expect(syncPendingCropOperations()).resolves.toEqual({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  expect(supabase.from).toHaveBeenCalledWith('crops');
  expect(cropQuery.upsert).toHaveBeenCalledWith(
    expect.objectContaining({ id: crop.id, farm_id: farm.id }),
    { onConflict: 'id' },
  );
  await expect(getCropQueue('user-a')).resolves.toEqual([]);
});

it('reconciles the cached Crop before removing a successfully synced update', async () => {
  await AsyncStorage.setItem(
    'agritrack:user-a:crops',
    JSON.stringify({
      data: [crop],
      cachedAt: '2026-10-01T00:00:00.000Z',
    }),
  );
  cropQuery.single.mockResolvedValue({
    data: { ...crop, crop_name: 'Latest Rice' },
    error: null,
  });
  await enqueueCropUpdate('user-a', { ...crop, crop_name: 'Latest Rice' });

  await expect(syncPendingCropOperations()).resolves.toEqual({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  const cached = JSON.parse(
    (await AsyncStorage.getItem('agritrack:user-a:crops')) ?? 'null',
  ) as { data: Crop[] };
  expect(cached.data).toHaveLength(1);
  expect(cached.data[0].crop_name).toBe('Latest Rice');
  await expect(getCropQueue('user-a')).resolves.toEqual([]);
});

it('syncs a pending Farm CREATE before its dependent Crop CREATE', async () => {
  await enqueueFarmCreate('user-a', farm);
  await enqueueCropCreate('user-a', crop);

  await expect(syncPendingCropOperations()).resolves.toEqual({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  expect(requestedTables).toEqual(['farms', 'crops']);
  await expect(getFarmQueue('user-a')).resolves.toEqual([]);
  await expect(getCropQueue('user-a')).resolves.toEqual([]);
});

it('leaves a dependent Crop pending when its Farm CREATE cannot sync', async () => {
  farmQuery.single.mockResolvedValue({
    data: null,
    error: { message: 'Network request failed', status: 0 },
  });
  await enqueueFarmCreate('user-a', farm);
  await enqueueCropCreate('user-a', crop);

  await expect(syncPendingCropOperations()).resolves.toEqual({
    synced: 0,
    pending: 1,
    failed: 0,
  });
  expect(cropQuery.upsert).not.toHaveBeenCalled();
  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending' },
  ]);
  await expect(getCropQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending', payload: crop },
  ]);
});

it('keeps a dependent Crop pending when its Farm CREATE is server-rejected', async () => {
  farmQuery.single.mockResolvedValue({
    data: null,
    error: { message: 'Row-level security rejected the insert', status: 403 },
  });
  await enqueueFarmCreate('user-a', farm);
  await enqueueCropCreate('user-a', crop);

  await expect(syncPendingCropOperations()).resolves.toEqual({
    synced: 0,
    pending: 1,
    failed: 0,
  });
  expect(cropQuery.upsert).not.toHaveBeenCalled();
  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'failed' },
  ]);
  await expect(getCropQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending' },
  ]);
});

it('keeps a Crop operation queued after a network failure and marks server rejections failed', async () => {
  cropQuery.single.mockResolvedValue({
    data: null,
    error: { message: 'Network request failed', status: 0 },
  });
  await enqueueCropCreate('user-a', crop);

  await expect(syncPendingCropOperations()).resolves.toEqual({
    synced: 0,
    pending: 1,
    failed: 0,
  });
  await expect(getCropQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending', retryCount: 1 },
  ]);

  await AsyncStorage.clear();
  cropQuery.single.mockResolvedValue({
    data: null,
    error: { message: 'Row-level security rejected the insert', status: 403 },
  });
  await enqueueCropCreate('user-a', crop);
  await expect(syncPendingCropOperations()).resolves.toEqual({
    synced: 0,
    pending: 0,
    failed: 1,
  });
  await expect(getCropQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'failed' },
  ]);
});

it('synchronizes Crop update and delete operations', async () => {
  await enqueueCropUpdate('user-a', { ...crop, crop_name: 'Latest Rice' });
  await expect(syncPendingCropOperations()).resolves.toMatchObject({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  expect(cropQuery.update).toHaveBeenCalledWith(
    expect.objectContaining({ crop_name: 'Latest Rice' }),
  );

  await enqueueCropDelete('user-a', crop.id);
  await expect(syncPendingCropOperations()).resolves.toMatchObject({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  expect(cropQuery.delete).toHaveBeenCalled();
});
