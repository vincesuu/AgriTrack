import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  createFarm,
  deleteFarm,
  getFarms,
  getLocalAuthenticatedUserId,
  updateFarm,
} from '../src/services/farmService';
import {
  createLocalFarm,
  enqueueFarmCreate,
  enqueueFarmUpdate,
  enqueueFarmDelete,
  getFarmQueue,
} from '../src/services/offlineQueueService';
import type { FarmRecord } from '../src/types/farm';
import { invalidateAccountRequests } from '../src/services/cacheService';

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

const farmInput = {
  farm_name: farm.farm_name,
  municipality: farm.municipality,
  area_hectares: farm.area_hectares,
  primary_crop: farm.primary_crop,
  latitude: farm.latitude,
  longitude: farm.longitude,
};

test('an account switch does not reuse an older account session read', async () => {
  const session = (id: string) => ({
    data: { session: { user: { id }, access_token: 'test-session' } },
    error: null,
  });
  let finishOld!: (value: ReturnType<typeof session>) => void;
  jest
    .mocked(supabase.auth.getSession)
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finishOld = resolve as typeof finishOld;
        }) as never,
    )
    .mockResolvedValueOnce(session('user-b') as never);
  const old = getLocalAuthenticatedUserId().catch(error => error);
  invalidateAccountRequests();
  await expect(getLocalAuthenticatedUserId()).resolves.toBe('user-b');
  expect(supabase.auth.getSession).toHaveBeenCalledTimes(2);
  finishOld(session('user-a'));
  await expect(old).resolves.toMatchObject({
    message: 'The signed-in account changed. Please try again.',
  });
});

const query = {
  insert: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  select: jest.fn(),
  eq: jest.fn(),
  order: jest.fn(),
  single: jest.fn(),
};

function setQueryResult(result: { data: unknown; error: unknown }) {
  query.single.mockResolvedValue(result);
  query.order.mockResolvedValue(result);
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  query.insert.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.delete.mockReturnValue(query);
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: {
        user: { id: 'user-a' },
        access_token: 'signed-in-access-token',
      },
    },
    error: null,
  } as never);
  jest.mocked(supabase.from).mockReturnValue(query as never);
});

it('does not enqueue an online farm create', async () => {
  setQueryResult({ data: farm, error: null });

  const result = await createFarm(farmInput);

  expect(result.source).toBe('network');
  expect(result.farm.id).toBe(farm.id);
  expect(query.insert).toHaveBeenCalledWith(
    expect.objectContaining({ owner_id: 'user-a', id: expect.any(String) }),
  );
  await expect(getFarmQueue('user-a')).resolves.toEqual([]);
});

it('queues a farm after a network create failure and returns its stable local ID', async () => {
  query.single.mockRejectedValue(new TypeError('Network request failed'));

  const result = await createFarm(farmInput);
  const queued = await getFarmQueue('user-a');

  expect(result.source).toBe('offline');
  expect(result.farm.syncStatus).toBe('pending');
  expect(result.farm.id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  expect(queued).toHaveLength(1);
  expect(queued[0]).toMatchObject({
    operation: 'create',
    entityId: result.farm.id,
    payload: { id: result.farm.id },
  });
});

it('queues a farm when Supabase returns the Android fetch error in its response', async () => {
  setQueryResult({
    data: null,
    error: { message: 'TypeError: Network request failed' },
  });

  const result = await createFarm(farmInput);
  const queued = await getFarmQueue('user-a');

  expect(result.source).toBe('offline');
  expect(result.farm.syncStatus).toBe('pending');
  expect(queued).toHaveLength(1);
  expect(queued[0]).toMatchObject({
    operation: 'create',
    entityId: result.farm.id,
  });

  query.order.mockRejectedValueOnce(new TypeError('Network request failed'));
  const readResult = await getFarms();
  expect(readResult.data).toEqual([
    expect.objectContaining({
      id: result.farm.id,
      farm_name: farmInput.farm_name,
      syncStatus: 'pending',
    }),
  ]);
  await expect(getFarmQueue('user-a')).resolves.toEqual(queued);
});

it('merges queue changes made during sync into the final farm refresh result', async () => {
  await AsyncStorage.setItem(
    'agritrack:user-a:farms',
    JSON.stringify({ data: [], cachedAt: '2026-10-01T00:00:00.000Z' }),
  );
  setQueryResult({ data: [], error: null });
  let finishSync!: () => void;
  const beforeNetwork = new Promise<void>(resolve => {
    finishSync = resolve;
  });
  const onCachedData = jest.fn();
  const resultPromise = getFarms({ beforeNetwork, onCachedData });

  await new Promise<void>(resolve => setTimeout(resolve, 0));
  expect(onCachedData).toHaveBeenCalledWith(
    expect.objectContaining({ data: [], source: 'cache' }),
  );
  expect(query.order).not.toHaveBeenCalled();

  const queuedFarm = createLocalFarm('user-a', farmInput);
  await enqueueFarmCreate('user-a', queuedFarm);
  finishSync();

  await expect(resultPromise).resolves.toMatchObject({
    data: [
      expect.objectContaining({
        id: queuedFarm.id,
        farm_name: queuedFarm.farm_name,
        syncStatus: 'pending',
      }),
    ],
    pendingOperations: 1,
  });
});

it('does not queue a server-rejected create', async () => {
  setQueryResult({
    data: null,
    error: { message: 'Row-level security rejected the insert', status: 403 },
  });

  await expect(createFarm(farmInput)).rejects.toThrow(
    'Could not create farm: Row-level security rejected the insert',
  );
  await expect(getFarmQueue('user-a')).resolves.toEqual([]);
});

it('does not queue an ordinary Supabase server error', async () => {
  setQueryResult({
    data: null,
    error: { message: 'Database operation failed', status: 500, code: '08006' },
  });

  await expect(createFarm(farmInput)).rejects.toThrow(
    'Could not create farm: Database operation failed',
  );
  await expect(getFarmQueue('user-a')).resolves.toEqual([]);
});

it('queues and compacts an offline update for a synced farm', async () => {
  query.single.mockRejectedValue(new TypeError('Network request failed'));
  const result = await updateFarm(
    farm.id,
    { ...farmInput, farm_name: 'Updated' },
    farm,
  );
  const queue = await getFarmQueue('user-a');

  expect(result.source).toBe('offline');
  expect(result.farm.farm_name).toBe('Updated');
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({
    operation: 'update',
    payload: { farm_name: 'Updated' },
  });
});

it('updates a pending-created farm locally without attempting a remote update', async () => {
  const localFarm = createLocalFarm('user-a', farmInput);
  await enqueueFarmCreate('user-a', localFarm);
  const result = await updateFarm(
    localFarm.id,
    { ...farmInput, farm_name: 'Updated locally' },
    localFarm,
  );

  expect(result.source).toBe('offline');
  expect(result.farm.farm_name).toBe('Updated locally');
  expect(query.update).not.toHaveBeenCalled();
  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', payload: { farm_name: 'Updated locally' } },
  ]);
});

it('preserves a queued farm while a successful network refresh updates the cache', async () => {
  const localFarm = createLocalFarm('user-a', farmInput);
  await enqueueFarmCreate('user-a', localFarm);
  query.order.mockResolvedValueOnce({ data: [farm], error: null });

  const result = await getFarms();

  expect(result.source).toBe('network');
  expect(result.data.map(item => item.id)).toEqual(
    expect.arrayContaining([farm.id, localFarm.id]),
  );
  expect(result.data.find(item => item.id === localFarm.id)?.syncStatus).toBe(
    'pending',
  );
});

it('queues an offline deletion and removes the farm from the merged read', async () => {
  query.single.mockRejectedValue(new TypeError('Network request failed'));
  query.order.mockRejectedValueOnce(new TypeError('Network request failed'));
  const farmsCache = JSON.stringify({
    data: [farm],
    cachedAt: '2026-10-01T00:00:00.000Z',
  });
  await AsyncStorage.setItem('agritrack:user-a:farms', farmsCache);

  await expect(deleteFarm(farm.id)).resolves.toEqual({ source: 'offline' });
  const result = await getFarms();

  expect(result.data).toEqual([]);
  expect(result.pendingOperations).toBe(1);
});

it('retains a delete after an unacknowledged Farm create', async () => {
  query.single.mockRejectedValue(new TypeError('Network request failed'));
  const created = await createFarm(farmInput);
  query.single.mockClear();

  await expect(deleteFarm(created.farm.id)).resolves.toEqual({
    source: 'offline',
  });
  expect(query.delete).not.toHaveBeenCalled();
  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    { operation: 'delete' },
  ]);
});

it('compacts edits into a pending update instead of racing a direct write', async () => {
  await enqueueFarmUpdate('user-a', farm);
  const result = await updateFarm(
    farm.id,
    { ...farmInput, farm_name: 'Latest edit' },
    farm,
  );
  expect(result.source).toBe('offline');
  expect(query.update).not.toHaveBeenCalled();
  expect(await getFarmQueue('user-a')).toMatchObject([
    { operation: 'update', payload: { farm_name: 'Latest edit' } },
  ]);
});

it('replaces a pending update with a delete before sending either to Supabase', async () => {
  await enqueueFarmUpdate('user-a', farm);
  expect(await deleteFarm(farm.id)).toEqual({ source: 'offline' });
  expect(query.delete).not.toHaveBeenCalled();
  expect(await getFarmQueue('user-a')).toMatchObject([{ operation: 'delete' }]);
});

it('rejects edits to a record with a pending deletion', async () => {
  await enqueueFarmDelete('user-a', farm.id);
  await expect(updateFarm(farm.id, farmInput, farm)).rejects.toThrow(
    'pending deletion',
  );
  expect(query.update).not.toHaveBeenCalled();
});

it('does not queue writes without a persisted authenticated session', async () => {
  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session: null },
    error: null,
  } as never);

  await expect(createFarm(farmInput)).rejects.toThrow(
    'Please sign in again before changing farm records.',
  );
  await expect(getFarmQueue('user-a')).resolves.toEqual([]);
});
