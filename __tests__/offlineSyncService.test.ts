import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  enqueueFarmCreate,
  enqueueFarmDelete,
  enqueueFarmUpdate,
  getFarmQueue,
  enqueueCropCreate,
  createLocalCrop,
  getOfflineQueue,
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
  // The local persisted-session read precedes the SDK fallback.
  await new Promise<void>(resolve => setImmediate(resolve));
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

it('retries an interrupted parent cascade without sending obsolete dependent creates', async () => {
  await enqueueCropCreate(
    'user-a',
    createLocalCrop({
      farm_id: farm.id,
      crop_name: 'Rice',
      variety: null,
      planting_date: null,
      expected_harvest_date: null,
      status: 'Growing',
      notes: null,
    }),
  );
  const realWrite = AsyncStorage.setItem;
  const write = jest
    .spyOn(AsyncStorage, 'setItem')
    .mockImplementationOnce(realWrite)
    .mockRejectedValueOnce(new Error('Disk full'));
  await expect(enqueueFarmDelete('user-a', farm.id, true)).rejects.toThrow(
    'Could not save',
  );
  write.mockRestore();
  await expect(syncPendingOperations()).resolves.toMatchObject({
    farms: { synced: 1, pending: 0, failed: 0 },
    crops: { synced: 0, pending: 0, failed: 0 },
  });
  expect(query.upsert).not.toHaveBeenCalled();
  await expect(getOfflineQueue('user-a')).resolves.toEqual([]);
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
  expect(cached.data[0]).toMatchObject({
    id: farm.id,
    farm_name: farm.farm_name,
  });
});

it('preserves an edit made while the create is in flight, then syncs that edit', async () => {
  await enqueueFarmCreate('user-a', farm);
  let complete!: (result: unknown) => void;
  const response = new Promise(resolve => {
    complete = resolve;
  });
  let started!: () => void;
  const requestStarted = new Promise<void>(resolve => {
    started = resolve;
  });
  query.single.mockImplementationOnce(() => {
    started();
    return response;
  });
  const syncing = syncPendingOperations();
  await requestStarted;
  const edited = { ...farm, farm_name: 'Edited during sync' };
  await enqueueFarmUpdate('user-a', edited);
  complete({ data: farm, error: null });
  await syncing;
  expect(await getFarmQueue('user-a')).toMatchObject([
    { operation: 'create', payload: { farm_name: edited.farm_name } },
  ]);
  query.single.mockResolvedValueOnce({ data: edited, error: null });
  await syncPendingOperations();
  expect(query.upsert).toHaveBeenLastCalledWith(
    expect.objectContaining({ farm_name: edited.farm_name }),
    { onConflict: 'id' },
  );
  expect(await getFarmQueue('user-a')).toEqual([]);
});

it('keeps a delete when a create is removed during its network request', async () => {
  await enqueueFarmCreate('user-a', farm);
  let complete!: (result: unknown) => void;
  const response = new Promise(resolve => {
    complete = resolve;
  });
  let started!: () => void;
  const requestStarted = new Promise<void>(resolve => {
    started = resolve;
  });
  query.single.mockImplementationOnce(() => {
    started();
    return response;
  });
  const syncing = syncPendingOperations();
  await requestStarted;
  await enqueueFarmDelete('user-a', farm.id);
  complete({ data: farm, error: null });
  await syncing;
  expect(await getFarmQueue('user-a')).toMatchObject([{ operation: 'delete' }]);
  await syncPendingOperations();
  expect(query.delete).toHaveBeenCalledTimes(1);
  expect(await getFarmQueue('user-a')).toEqual([]);
});

it('does not send a cancelled snapshot or count it as synced', async () => {
  await enqueueFarmCreate('user-a', farm);
  const originalSessionRead = jest
    .mocked(supabase.auth.getSession)
    .getMockImplementation()!;
  jest
    .mocked(supabase.auth.getSession)
    .mockImplementationOnce(originalSessionRead)
    .mockImplementationOnce(async () => {
      await enqueueFarmDelete('user-a', farm.id);
      return originalSessionRead();
    });
  expect((await syncPendingOperations()).farms).toEqual({
    synced: 0,
    pending: 0,
    failed: 0,
  });
  expect(query.upsert).not.toHaveBeenCalled();
});

it('retains a confirmed write in the queue if cache persistence fails', async () => {
  await enqueueFarmCreate('user-a', farm);
  const originalSetItem = AsyncStorage.setItem;
  const write = jest
    .spyOn(AsyncStorage, 'setItem')
    .mockImplementation(async (key, value) => {
      if (key === 'agritrack:user-a:farms') {
        throw new Error('Device storage full');
      }
      return originalSetItem(key, value);
    });
  try {
    expect((await syncPendingOperations()).farms).toMatchObject({
      synced: 0,
      failed: 1,
    });
    expect(await getFarmQueue('user-a')).toHaveLength(1);
  } finally {
    write.mockRestore();
  }
});
