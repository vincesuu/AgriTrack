import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  createLocalFarm,
  enqueueFarmCreate,
  enqueueCropCreate,
  getOfflineQueue,
  getCropQueue,
} from '../src/services/offlineQueueService';
import {
  createCrop,
  deleteCrop,
  getCrops,
  updateCrop,
} from '../src/services/cropService';
import type { Crop } from '../src/types/crop';
import type { FarmRecord } from '../src/types/farm';

jest.mock('../src/services/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn(), getUser: jest.fn() },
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

const cropInput = {
  farm_id: crop.farm_id,
  crop_name: crop.crop_name,
  variety: crop.variety,
  planting_date: crop.planting_date,
  expected_harvest_date: crop.expected_harvest_date,
  status: crop.status,
  notes: crop.notes,
};

function createQuery() {
  const query = {
    insert: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    select: jest.fn(),
    eq: jest.fn(),
    order: jest.fn(),
    single: jest.fn(),
  };
  for (const method of [
    'insert',
    'upsert',
    'update',
    'delete',
    'select',
    'eq',
    'order',
  ]) {
    query[method as keyof typeof query].mockReturnValue(query);
  }
  query.single.mockResolvedValue({ data: crop, error: null });
  query.order.mockResolvedValue({ data: [], error: null });
  return query;
}

const cropQuery = createQuery();
const farmQuery = createQuery();

function setFarmCache(farms: FarmRecord[] = [farm]) {
  return AsyncStorage.setItem(
    'agritrack:user-a:farms',
    JSON.stringify({ data: farms, cachedAt: '2026-10-01T00:00:00.000Z' }),
  );
}

function setCropCache(crops: Crop[] = [crop]) {
  return AsyncStorage.setItem(
    'agritrack:user-a:crops',
    JSON.stringify({ data: crops, cachedAt: '2026-10-01T00:00:00.000Z' }),
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  for (const query of [cropQuery, farmQuery]) {
    query.insert.mockReturnValue(query);
    query.upsert.mockReturnValue(query);
    query.update.mockReturnValue(query);
    query.delete.mockReturnValue(query);
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.order.mockReturnValue(query);
    query.single.mockResolvedValue({ data: crop, error: null });
  }
  cropQuery.order.mockResolvedValue({ data: [crop], error: null });
  farmQuery.order.mockResolvedValue({ data: [farm], error: null });
  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: {
        user: { id: 'user-a' },
        access_token: 'session-access-token',
      },
    },
    error: null,
  } as never);
  jest
    .mocked(supabase.from)
    .mockImplementation(
      (table: string) => (table === 'farms' ? farmQuery : cropQuery) as never,
    );
});

it('persists an offline Crop create and exposes its pending-sync record after queue reload', async () => {
  await setFarmCache();
  cropQuery.single.mockRejectedValue(new TypeError('Network request failed'));

  const created = await createCrop(cropInput);
  const persistedQueue = await getCropQueue('user-a');

  expect(created.source).toBe('offline');
  expect(supabase.auth.getSession).toHaveBeenCalled();
  expect(supabase.auth.getUser).not.toHaveBeenCalled();
  expect(created.crop.syncStatus).toBe('pending');
  expect(created.crop.id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  expect(persistedQueue).toMatchObject([
    {
      operation: 'create',
      entityId: created.crop.id,
      payload: { id: created.crop.id, crop_name: cropInput.crop_name },
    },
  ]);

  cropQuery.order.mockRejectedValue(new TypeError('Network request failed'));
  const loaded = await getCrops();
  expect(loaded.data).toEqual([
    expect.objectContaining({ id: created.crop.id, syncStatus: 'pending' }),
  ]);
  expect(await getCropQueue('user-a')).toEqual(persistedQueue);
});

it('shows a queued Crop before waiting for sync when its resource cache is missing', async () => {
  await setFarmCache();
  await enqueueCropCreate('user-a', crop);

  let finishSync!: () => void;
  const beforeNetwork = new Promise<void>(resolve => {
    finishSync = resolve;
  });
  const onCachedData = jest.fn();
  const readPromise = getCrops({ beforeNetwork, onCachedData });

  await new Promise<void>(resolve => setTimeout(resolve, 0));
  expect(onCachedData).toHaveBeenCalledWith(
    expect.objectContaining({
      data: [expect.objectContaining({ id: crop.id, syncStatus: 'pending' })],
      source: 'cache',
      cachedAt: null,
    }),
  );
  expect(cropQuery.order).not.toHaveBeenCalled();

  finishSync();
  const result = await readPromise;
  expect(result.data).toEqual([
    expect.objectContaining({ id: crop.id, syncStatus: 'pending' }),
  ]);
});

it('queues an offline Crop update and immediately returns updated fields', async () => {
  await setFarmCache();
  await setCropCache();
  cropQuery.single.mockRejectedValue(new TypeError('Network request failed'));

  const updated = await updateCrop(
    crop.id,
    { ...cropInput, crop_name: 'Updated rice' },
    crop,
  );

  expect(updated.source).toBe('offline');
  expect(supabase.auth.getSession).toHaveBeenCalled();
  expect(supabase.auth.getUser).not.toHaveBeenCalled();
  expect(updated.crop).toMatchObject({
    crop_name: 'Updated rice',
    syncStatus: 'pending',
  });
  expect(await getCropQueue('user-a')).toMatchObject([
    { operation: 'update', payload: { crop_name: 'Updated rice' } },
  ]);
  cropQuery.order.mockRejectedValue(new TypeError('Network request failed'));
  expect((await getCrops()).data).toMatchObject([
    { id: crop.id, crop_name: 'Updated rice', syncStatus: 'pending' },
  ]);
});

it('queues an offline Crop delete and hides it from cached reads', async () => {
  await setCropCache();
  cropQuery.single.mockRejectedValue(new TypeError('Network request failed'));

  await expect(deleteCrop(crop.id)).resolves.toEqual({ source: 'offline' });
  expect(supabase.auth.getSession).toHaveBeenCalled();
  expect(supabase.auth.getUser).not.toHaveBeenCalled();
  cropQuery.order.mockRejectedValue(new TypeError('Network request failed'));
  const loaded = await getCrops();

  expect(loaded.data).toEqual([]);
  expect(await getCropQueue('user-a')).toMatchObject([
    { operation: 'delete', entityId: crop.id },
  ]);
});

it('retains a delete after an unacknowledged Crop create', async () => {
  await setFarmCache();
  cropQuery.single.mockRejectedValue(new TypeError('Network request failed'));
  const created = await createCrop(cropInput);
  cropQuery.single.mockClear();

  await expect(deleteCrop(created.crop.id)).resolves.toEqual({
    source: 'offline',
  });
  expect(cropQuery.delete).not.toHaveBeenCalled();
  expect(await getCropQueue('user-a')).toMatchObject([{ operation: 'delete' }]);
  expect(await getOfflineQueue('user-a')).toMatchObject([
    { operation: 'delete' },
  ]);
});

it('allows offline Crop create for a Farm with a pending offline CREATE', async () => {
  const localFarm = createLocalFarm('user-a', {
    farm_name: farm.farm_name,
    municipality: farm.municipality,
    area_hectares: farm.area_hectares,
    primary_crop: farm.primary_crop,
    latitude: farm.latitude,
    longitude: farm.longitude,
  });
  await enqueueFarmCreate('user-a', localFarm);
  const result = await createCrop({ ...cropInput, farm_id: localFarm.id });

  expect(result.source).toBe('offline');
  expect(result.crop.farm_id).toBe(localFarm.id);
  expect(cropQuery.insert).not.toHaveBeenCalled();
  expect(await getCropQueue('user-a')).toMatchObject([
    { operation: 'create', payload: { farm_id: localFarm.id } },
  ]);
});

it('does not queue a Crop for a server-rejected write', async () => {
  cropQuery.single.mockResolvedValue({
    data: null,
    error: { message: 'Row-level security rejected the insert', status: 403 },
  });

  await expect(createCrop(cropInput)).rejects.toThrow(
    'Could not save the crop. Check the details and try again.',
  );
  expect(await getCropQueue('user-a')).toEqual([]);
});

it.each([
  ['missing session', { data: { session: null }, error: null }],
  [
    'session without an access token',
    {
      data: {
        session: {
          user: { id: 'user-a' },
          access_token: '',
        },
      },
      error: null,
    },
  ],
])(
  'rejects Crop writes when the persisted %s is unavailable',
  async (_case, result) => {
    jest.mocked(supabase.auth.getSession).mockResolvedValue(result as never);

    await expect(createCrop(cropInput)).rejects.toThrow(
      'Please sign in again to manage crops.',
    );
    expect(cropQuery.insert).not.toHaveBeenCalled();
    expect(await getCropQueue('user-a')).toEqual([]);
  },
);
