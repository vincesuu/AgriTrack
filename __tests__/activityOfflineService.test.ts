import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  createLocalFarm,
  enqueueCropCreate,
  enqueueFarmCreate,
  getActivityQueue,
} from '../src/services/offlineQueueService';
import {
  createActivity,
  deleteActivity,
  getActivities,
  updateActivity,
} from '../src/services/activityService';
import type { Activity, CreateActivityInput } from '../src/types/activity';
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

const input: CreateActivityInput = {
  farm_id: farm.id,
  crop_id: crop.id,
  activity_type: 'Planting',
  activity_date: '2026-10-02',
  notes: 'Palay seedlings',
};

type QueryResult = { data: unknown; error: unknown };
type Query = {
  insert: jest.Mock;
  upsert: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
  select: jest.Mock;
  eq: jest.Mock;
  order: jest.Mock;
  single: jest.Mock;
  then: (
    resolve: (value: QueryResult) => unknown,
    reject?: (error: unknown) => unknown,
  ) => Promise<unknown>;
};

const tables = ['farms', 'crops', 'activities'] as const;
const queries = new Map<string, Query>();
const listResults = new Map<string, QueryResult>();
const singleResults = new Map<string, Promise<QueryResult>>();

function createQuery(table: string): Query {
  const query: Query = {
    insert: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    select: jest.fn(),
    eq: jest.fn(),
    order: jest.fn(),
    single: jest.fn(),
    then: (resolve, reject) =>
      Promise.resolve(listResults.get(table) ?? { data: [], error: null }).then(
        resolve,
        reject,
      ),
  };
  for (const method of [
    query.insert,
    query.upsert,
    query.update,
    query.delete,
    query.select,
    query.eq,
    query.order,
  ]) {
    method.mockReturnValue(query);
  }
  query.single.mockImplementation(
    () =>
      singleResults.get(table) ??
      Promise.resolve({
        data: table === 'activities' ? activity : crop,
        error: null,
      }),
  );
  return query;
}

function setCache<T>(resource: string, data: T[]) {
  return AsyncStorage.setItem(
    `agritrack:user-a:${resource}`,
    JSON.stringify({ data, cachedAt: '2026-10-01T00:00:00.000Z' }),
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  queries.clear();
  listResults.clear();
  singleResults.clear();
  listResults.set('farms', { data: [farm], error: null });
  listResults.set('crops', { data: [crop], error: null });
  listResults.set('activities', { data: [activity], error: null });
  for (const table of tables) {
    queries.set(table, createQuery(table));
  }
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
      (table: string) => (queries.get(table) ?? createQuery(table)) as never,
    );
});

it('creates a UUID Activity offline and reloads its queued value after connectivity fails', async () => {
  await setCache('farms', [farm]);
  await setCache('crops', [crop]);
  singleResults.set(
    'activities',
    Promise.reject(new TypeError('Network request failed')),
  );

  const result = await createActivity(input);
  expect(result.source).toBe('offline');
  expect(result.activity.id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  expect(await getActivityQueue('user-a')).toMatchObject([
    {
      operation: 'create',
      payload: { id: result.activity.id, activity_type: 'Planting' },
    },
  ]);

  listResults.set(
    'activities',
    Promise.reject(new TypeError('Network request failed')) as never,
  );
  const loaded = await getActivities();
  expect(loaded.data).toMatchObject([
    { id: result.activity.id, syncStatus: 'pending' },
  ]);
});

it('queues an offline Activity update and overlays it on the cache', async () => {
  await setCache('farms', [farm]);
  await setCache('crops', [crop]);
  await setCache('activities', [activity]);
  singleResults.set(
    'activities',
    Promise.reject(new TypeError('Network request failed')),
  );

  const updated = await updateActivity(
    activity.id,
    { ...input, notes: 'Updated work note' },
    activity,
  );
  expect(updated).toMatchObject({
    source: 'offline',
    activity: { notes: 'Updated work note', syncStatus: 'pending' },
  });

  listResults.set(
    'activities',
    Promise.reject(new TypeError('Network request failed')) as never,
  );
  expect(await getActivities()).toMatchObject({
    data: [
      { id: activity.id, notes: 'Updated work note', syncStatus: 'pending' },
    ],
  });
});

it('queues an offline Activity delete and immediately hides it from reads', async () => {
  await setCache('activities', [activity]);
  singleResults.set(
    'activities',
    Promise.reject(new TypeError('Network request failed')),
  );

  await expect(deleteActivity(activity.id)).resolves.toEqual({
    source: 'offline',
  });
  listResults.set(
    'activities',
    Promise.reject(new TypeError('Network request failed')) as never,
  );
  expect((await getActivities()).data).toEqual([]);
  expect(await getActivityQueue('user-a')).toMatchObject([
    { operation: 'delete', entityId: activity.id },
  ]);
});

it('retains a delete after an unacknowledged Activity create', async () => {
  await setCache('farms', [farm]);
  await setCache('crops', [crop]);
  await setCache('activities', []);
  singleResults.set(
    'activities',
    Promise.reject(new TypeError('Network request failed')),
  );
  const created = await createActivity(input);
  expect(created.source).toBe('offline');

  await expect(deleteActivity(created.activity.id)).resolves.toEqual({
    source: 'offline',
  });
  expect(queries.get('activities')?.delete).not.toHaveBeenCalled();
  expect(await getActivityQueue('user-a')).toMatchObject([
    { operation: 'delete' },
  ]);
  listResults.set('activities', { data: [], error: null });
  expect((await getActivities()).data).toEqual([]);
});

it('keeps Activity creation dependent on pending Farm and Crop creates', async () => {
  const localFarm = createLocalFarm('user-a', {
    farm_name: farm.farm_name,
    municipality: farm.municipality,
    area_hectares: farm.area_hectares,
    primary_crop: farm.primary_crop,
    latitude: farm.latitude,
    longitude: farm.longitude,
  });
  const pendingCrop = { ...crop, farm_id: localFarm.id };
  await enqueueFarmCreate('user-a', localFarm);
  await enqueueCropCreate('user-a', pendingCrop);
  listResults.set('farms', {
    data: [],
    error: { message: 'offline', status: 0 },
  });
  listResults.set('crops', {
    data: [],
    error: { message: 'offline', status: 0 },
  });

  const result = await createActivity({
    ...input,
    farm_id: localFarm.id,
    crop_id: pendingCrop.id,
  });
  expect(result.source).toBe('offline');
  expect(queries.get('activities')?.insert).not.toHaveBeenCalled();
  expect(await getActivityQueue('user-a')).toMatchObject([
    {
      operation: 'create',
      payload: { farm_id: localFarm.id, crop_id: pendingCrop.id },
    },
  ]);
});

it('does not queue server, authentication, or local validation failures', async () => {
  singleResults.set(
    'activities',
    Promise.resolve({
      data: null,
      error: { message: 'Row-level security rejected the insert', status: 403 },
    }),
  );
  await expect(createActivity(input)).rejects.toThrow(
    'Could not save the activity: Row-level security rejected the insert',
  );
  await expect(getActivityQueue('user-a')).resolves.toEqual([]);
  singleResults.set(
    'activities',
    Promise.resolve({
      data: null,
      error: {
        message: 'Invalid activity date',
        status: 400,
        code: '22007',
      },
    }),
  );
  await expect(createActivity(input)).rejects.toThrow(
    'Could not save the activity: Invalid activity date',
  );
  await expect(getActivityQueue('user-a')).resolves.toEqual([]);

  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session: null },
    error: { message: 'Session unavailable' },
  } as never);
  await expect(createActivity(input)).rejects.toThrow(
    'Could not verify your saved session: Session unavailable',
  );
  await expect(getActivityQueue('user-a')).resolves.toEqual([]);

  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: {
        user: { id: 'user-a' },
        access_token: 'session-access-token',
      },
    },
    error: null,
  } as never);
  await expect(
    createActivity({ ...input, activity_date: '2026-02-30' }),
  ).rejects.toThrow('Enter a valid calendar date.');
  expect(await getActivityQueue('user-a')).toEqual([]);
});
