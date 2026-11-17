import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  enqueueFarmCreate,
  enqueueFarmDelete,
  getFarmQueue,
} from '../src/services/offlineQueueService';
import {
  syncPendingFarmOperations,
  syncPendingOperations,
} from '../src/services/offlineSyncService';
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

const query = {
  upsert: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  eq: jest.fn(),
  select: jest.fn(),
  single: jest.fn(),
};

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
  query.upsert.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.delete.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.select.mockReturnValue(query);
  query.single.mockResolvedValue({ data: farm, error: null });
  setSessionUser('user-a');
  jest.mocked(supabase.from).mockReturnValue(query as never);
});

it('returns one shared sync barrier to concurrent screen loads', async () => {
  let finishSessionRead!: (value: unknown) => void;
  jest.mocked(supabase.auth.getSession).mockReturnValue(
    new Promise(resolve => {
      finishSessionRead = resolve;
    }) as never,
  );

  const firstSync = syncPendingOperations();
  const secondSync = syncPendingOperations();

  expect(secondSync).toBe(firstSync);
  expect(supabase.auth.getSession).toHaveBeenCalledTimes(1);

  finishSessionRead({
    data: {
      session: {
        user: { id: 'user-a' },
        access_token: 'session-access-token',
      },
    },
    error: null,
  });
  await Promise.all([firstSync, secondSync]);
});

it('syncs a queued create and removes it only after Supabase confirms success', async () => {
  await enqueueFarmCreate('user-a', farm);

  await expect(syncPendingFarmOperations()).resolves.toEqual({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  expect(supabase.from).toHaveBeenCalledWith('farms');
  expect(query.upsert).toHaveBeenCalledWith(
    expect.objectContaining({ id: farm.id, owner_id: 'user-a' }),
    { onConflict: 'id' },
  );
  await expect(getFarmQueue('user-a')).resolves.toEqual([]);
});

it('keeps a queued operation pending when connectivity still fails', async () => {
  query.single.mockResolvedValue({
    data: null,
    error: { message: 'Network request failed', status: 0 },
  });
  await enqueueFarmCreate('user-a', farm);

  await expect(syncPendingFarmOperations()).resolves.toEqual({
    synced: 0,
    pending: 1,
    failed: 0,
  });
  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending', retryCount: 1 },
  ]);
});

it('synchronizes a queued delete and removes its tombstone from the queue', async () => {
  await enqueueFarmDelete('user-a', farm.id);

  await expect(syncPendingFarmOperations()).resolves.toEqual({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  expect(query.delete).toHaveBeenCalled();
  expect(query.eq).toHaveBeenCalledWith('id', farm.id);
  await expect(getFarmQueue('user-a')).resolves.toEqual([]);
});

it('marks a non-network Supabase rejection failed without discarding the farm', async () => {
  query.single.mockResolvedValue({
    data: null,
    error: { message: 'Row-level security rejected the insert', status: 403 },
  });
  await enqueueFarmCreate('user-a', farm);

  await expect(syncPendingFarmOperations()).resolves.toEqual({
    synced: 0,
    pending: 0,
    failed: 1,
  });
  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    {
      operation: 'create',
      state: 'failed',
      lastError: 'Row-level security rejected the insert',
      payload: farm,
    },
  ]);
});

it('does not process another authenticated user’s queue', async () => {
  await enqueueFarmCreate('user-a', farm);
  setSessionUser('user-b');

  await expect(syncPendingFarmOperations()).resolves.toEqual({
    synced: 0,
    pending: 0,
    failed: 0,
  });
  expect(supabase.from).not.toHaveBeenCalled();
  await expect(getFarmQueue('user-a')).resolves.toHaveLength(1);
});

it('updates the cached farm list without duplicating an already cached farm', async () => {
  await AsyncStorage.setItem(
    'agritrack:user-a:farms',
    JSON.stringify({
      data: [farm],
      cachedAt: '2026-10-01T00:00:00.000Z',
    }),
  );
  await enqueueFarmCreate('user-a', farm);

  await syncPendingFarmOperations();

  const cached = JSON.parse(
    (await AsyncStorage.getItem('agritrack:user-a:farms')) ?? 'null',
  ) as { data: FarmRecord[] };
  expect(cached.data).toHaveLength(1);
  expect(cached.data[0]).toMatchObject({ id: farm.id, farm_name: farm.farm_name });
});
