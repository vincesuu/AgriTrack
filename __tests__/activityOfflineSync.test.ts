import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  enqueueActivityCreate,
  enqueueActivityDelete,
  enqueueActivityUpdate,
  enqueueCropCreate,
  enqueueFarmCreate,
  getActivityQueue,
  getCropQueue,
  getFarmQueue,
} from '../src/services/offlineQueueService';
import {
  syncPendingActivityOperations,
  syncPendingOperations,
} from '../src/services/offlineSyncService';
import type { Activity } from '../src/types/activity';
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
  notes: null,
  created_at: '2026-10-01T00:00:00.000Z',
  updated_at: '2026-10-01T00:00:00.000Z',
};

const activity: Activity = {
  id: '09b2c807-0d1d-42bf-9d4a-964a3f186077',
  farm_id: farm.id,
  crop_id: crop.id,
  activity_type: 'Planting',
  activity_date: '2026-10-02',
  notes: 'Palay seedlings',
  created_at: '2026-10-02T00:00:00.000Z',
  updated_at: '2026-10-02T00:00:00.000Z',
};

type QueryResult = { data: unknown; error: unknown };
type Query = {
  upsert: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
  eq: jest.Mock;
  select: jest.Mock;
  single: jest.Mock;
  then: (
    resolve: (value: QueryResult) => unknown,
    reject?: (error: unknown) => unknown,
  ) => Promise<unknown>;
};

const requestedTables: string[] = [];
const queries = new Map<string, Query>();
const singleResults = new Map<string, Promise<QueryResult>>();

function createQuery(table: string): Query {
  const defaultRecord =
    table === 'farms' ? farm : table === 'crops' ? crop : activity;
  const query: Query = {
    upsert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    eq: jest.fn(),
    select: jest.fn(),
    single: jest.fn(),
    then: resolve => Promise.resolve({ data: null, error: null }).then(resolve),
  };
  for (const method of [
    query.upsert,
    query.update,
    query.delete,
    query.eq,
    query.select,
  ]) {
    method.mockReturnValue(query);
  }
  query.single.mockImplementation(
    () =>
      singleResults.get(table) ??
      Promise.resolve({ data: defaultRecord, error: null }),
  );
  return query;
}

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
  requestedTables.length = 0;
  queries.clear();
  singleResults.clear();
  for (const table of ['farms', 'crops', 'activities']) {
    queries.set(table, createQuery(table));
  }
  setSessionUser('user-a');
  jest.mocked(supabase.from).mockImplementation((table: string) => {
    requestedTables.push(table);
    return (queries.get(table) ?? createQuery(table)) as never;
  });
});

it('syncs Activity creates after pending Farm and Crop creates and reconciles cache first', async () => {
  await enqueueFarmCreate('user-a', farm);
  await enqueueCropCreate('user-a', crop);
  await enqueueActivityCreate('user-a', activity);
  const originalRemoveItem = AsyncStorage.removeItem;
  let wasReconciledBeforeQueueRemoval = false;
  const removeItemSpy = jest
    .spyOn(AsyncStorage, 'removeItem')
    .mockImplementation(async key => {
      if (key === 'agritrack:user-a:offlineQueue') {
        const serialized = await AsyncStorage.getItem(
          'agritrack:user-a:activities',
        );
        wasReconciledBeforeQueueRemoval =
          serialized !== null &&
          (JSON.parse(serialized) as { data: Activity[] }).data.some(
            item => item.id === activity.id,
          );
      }
      await originalRemoveItem(key);
    });

  await expect(syncPendingActivityOperations()).resolves.toEqual({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  expect(requestedTables).toEqual(['farms', 'crops', 'activities']);
  expect(queries.get('activities')?.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      id: activity.id,
      farm_id: farm.id,
      crop_id: crop.id,
    }),
    { onConflict: 'id' },
  );

  const saved = JSON.parse(
    (await AsyncStorage.getItem('agritrack:user-a:activities')) ?? 'null',
  ) as { data: Activity[] };
  expect(saved.data).toEqual([activity]);
  expect(wasReconciledBeforeQueueRemoval).toBe(true);
  await expect(getActivityQueue('user-a')).resolves.toEqual([]);
  removeItemSpy.mockRestore();
});

it('keeps Activity dependent on pending Crop and Farm creates when a parent fails', async () => {
  singleResults.set(
    'farms',
    Promise.resolve({
      data: null,
      error: { message: 'Farm rejected by RLS', status: 403 },
    }),
  );
  await enqueueFarmCreate('user-a', farm);
  await enqueueCropCreate('user-a', crop);
  await enqueueActivityCreate('user-a', activity);

  await expect(syncPendingOperations()).resolves.toEqual({
    farms: { synced: 0, pending: 0, failed: 1 },
    crops: { synced: 0, pending: 1, failed: 0 },
    activities: { synced: 0, pending: 1, failed: 0 },
    cropProblems: { synced: 0, pending: 0, failed: 0 },
    profiles: { synced: 0, pending: 0, failed: 0 },
  });
  expect(requestedTables).toEqual(['farms']);
  expect(queries.get('crops')?.upsert).not.toHaveBeenCalled();
  expect(queries.get('activities')?.upsert).not.toHaveBeenCalled();
  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'failed' },
  ]);
  await expect(getCropQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending' },
  ]);
  await expect(getActivityQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending' },
  ]);
});

it('leaves Activity pending when its Crop create fails even after the Farm synced', async () => {
  singleResults.set(
    'crops',
    Promise.resolve({
      data: null,
      error: { message: 'Crop insert rejected', status: 400 },
    }),
  );
  await enqueueFarmCreate('user-a', farm);
  await enqueueCropCreate('user-a', crop);
  await enqueueActivityCreate('user-a', activity);

  await expect(syncPendingOperations()).resolves.toEqual({
    farms: { synced: 1, pending: 0, failed: 0 },
    crops: { synced: 0, pending: 0, failed: 1 },
    activities: { synced: 0, pending: 1, failed: 0 },
    cropProblems: { synced: 0, pending: 0, failed: 0 },
    profiles: { synced: 0, pending: 0, failed: 0 },
  });
  expect(requestedTables).toEqual(['farms', 'crops']);
  expect(queries.get('activities')?.upsert).not.toHaveBeenCalled();
  await expect(getActivityQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending' },
  ]);
});

it('retains Activity operations after failed sync and reconciles updates and deletes', async () => {
  singleResults.set(
    'activities',
    Promise.resolve({
      data: null,
      error: { message: 'Network request failed', status: 0 },
    }),
  );
  await enqueueActivityCreate('user-a', activity);
  await expect(syncPendingActivityOperations()).resolves.toEqual({
    synced: 0,
    pending: 1,
    failed: 0,
  });
  await expect(getActivityQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending', retryCount: 1 },
  ]);

  await AsyncStorage.clear();
  singleResults.set(
    'activities',
    Promise.resolve({
      data: null,
      error: { message: 'RLS denied', status: 403 },
    }),
  );
  await enqueueActivityCreate('user-a', activity);
  await expect(syncPendingActivityOperations()).resolves.toEqual({
    synced: 0,
    pending: 0,
    failed: 1,
  });
  await expect(getActivityQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'failed', payload: activity },
  ]);

  await AsyncStorage.clear();
  singleResults.delete('activities');
  await AsyncStorage.setItem(
    'agritrack:user-a:activities',
    JSON.stringify({ data: [activity], cachedAt: '2026-10-01T00:00:00.000Z' }),
  );
  await enqueueActivityUpdate('user-a', { ...activity, notes: 'Updated note' });
  singleResults.set(
    'activities',
    Promise.resolve({
      data: { ...activity, notes: 'Updated note' },
      error: null,
    }),
  );
  await syncPendingActivityOperations();
  const updatedCache = JSON.parse(
    (await AsyncStorage.getItem('agritrack:user-a:activities')) ?? 'null',
  ) as { data: Activity[] };
  expect(updatedCache.data[0]?.notes).toBe('Updated note');
  await expect(getActivityQueue('user-a')).resolves.toEqual([]);

  await enqueueActivityDelete('user-a', activity.id);
  await syncPendingActivityOperations();
  const deletedCache = JSON.parse(
    (await AsyncStorage.getItem('agritrack:user-a:activities')) ?? 'null',
  ) as { data: Activity[] };
  expect(deletedCache.data).toEqual([]);
  await expect(getActivityQueue('user-a')).resolves.toEqual([]);
});

it('retains the queued operation when the Activity cache cannot be reconciled', async () => {
  await enqueueActivityCreate('user-a', activity);
  const originalSetItem = AsyncStorage.setItem;
  const setItemSpy = jest
    .spyOn(AsyncStorage, 'setItem')
    .mockImplementation((key, value) => {
      if (key === 'agritrack:user-a:activities') {
        return Promise.reject(new Error('Cache write failed'));
      }
      return originalSetItem(key, value);
    });

  await expect(syncPendingActivityOperations()).resolves.toEqual({
    synced: 0,
    pending: 0,
    failed: 1,
  });
  expect(await getActivityQueue('user-a')).toMatchObject([
    { operation: 'create', state: 'failed', payload: activity },
  ]);
  setItemSpy.mockRestore();
});
