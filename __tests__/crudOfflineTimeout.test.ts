import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import { AUTH_STORAGE_KEY } from '../src/services/sessionStorage';
import { REQUEST_TIMEOUT_MS } from '../src/services/requestTimeout';
import { getCurrentSession } from '../src/services/authService';
import {
  createFarm,
  updateFarm,
  deleteFarm,
  getFarms,
} from '../src/services/farmService';
import {
  createCrop,
  updateCrop,
  deleteCrop,
  getCrops,
} from '../src/services/cropService';
import {
  createActivity,
  updateActivity,
  deleteActivity,
} from '../src/services/activityService';
import {
  createCropProblem,
  updateCropProblem,
  deleteCropProblem,
} from '../src/services/cropProblemService';
import {
  getFarmerProfile,
  updateFarmerProfile,
} from '../src/services/profileService';
import {
  createLocalFarm,
  createLocalCrop,
  createLocalActivity,
  createLocalCropProblem,
  getOfflineQueue,
} from '../src/services/offlineQueueService';
import { syncPendingOperations } from '../src/services/offlineSyncService';

jest.mock('../src/services/supabase', () => ({
  supabase: { auth: { getSession: jest.fn() }, from: jest.fn() },
}));

const userId = 'offline-user';
const farmInput = {
  farm_name: 'Test farm',
  municipality: 'Carmen' as const,
  area_hectares: 2,
  primary_crop: 'Rice',
  latitude: null,
  longitude: null,
};
const farm = createLocalFarm(userId, farmInput);
const cropInput = {
  farm_id: farm.id,
  crop_name: 'Rice',
  variety: null,
  planting_date: null,
  expected_harvest_date: null,
  status: 'Growing' as const,
  notes: null,
};
const crop = createLocalCrop(cropInput);
const activityInput = {
  farm_id: farm.id,
  crop_id: crop.id,
  activity_type: 'Planting' as const,
  activity_date: '2026-11-25',
  notes: null,
};
const activity = createLocalActivity(activityInput);
const problemInput = {
  farm_id: farm.id,
  crop_id: crop.id,
  problem_type: 'Disease' as const,
  severity: 'Moderate' as const,
  observed_date: '2026-11-25',
  description: 'Observed symptoms',
  status: 'Open' as const,
};
const problem = createLocalCropProblem(problemInput);
const profileInput = {
  full_name: 'Test farmer',
  phone: null,
  municipality: 'Carmen' as const,
};
const profile = { ...profileInput, province: 'Bohol' };
const session = {
  user: { id: userId },
  access_token: 'expired-test-token',
  refresh_token: 'test-refresh-token',
  expires_at: 1,
  expires_in: 3600,
  token_type: 'bearer',
};

type Call = {
  table: string;
  method: string;
  payload: Record<string, unknown> | null;
  id?: string;
  signal?: AbortSignal;
};
let calls: Call[];
let online: boolean;
let server: Map<string, Map<string, Record<string, unknown>>>;
let rejectOffline: boolean;
let commitWithoutResponse: boolean;

function query(table: string) {
  const call: Call = { table, method: 'select', payload: null };
  calls.push(call);
  const builder = {
    select: () => builder,
    single: () => builder,
    maybeSingle: () => builder,
    order: () => builder,
    insert: (payload: Record<string, unknown>) => {
      call.method = 'insert';
      call.payload = payload;
      return builder;
    },
    upsert: (payload: Record<string, unknown>) => {
      call.method = 'upsert';
      call.payload = payload;
      return builder;
    },
    update: (payload: Record<string, unknown>) => {
      call.method = 'update';
      call.payload = payload;
      return builder;
    },
    delete: () => {
      call.method = 'delete';
      return builder;
    },
    eq: (column: string, value: string) => {
      if (column === 'id') {
        call.id = value;
      }
      return builder;
    },
    abortSignal: (signal: AbortSignal) => {
      call.signal = signal;
      return builder;
    },
    then: (
      resolve: (value: unknown) => unknown,
      reject: (error: unknown) => unknown,
    ) => {
      if (!online && rejectOffline) {
        return Promise.reject(new TypeError('Network request failed')).then(
          resolve,
          reject,
        );
      }
      let result: unknown = null;
      if (online || commitWithoutResponse) {
        const records = server.get(table) ?? new Map();
        server.set(table, records);
        const id = call.id ?? String(call.payload?.id);
        if (call.method === 'insert' || call.method === 'upsert') {
          result = {
            created_at: '2026-11-25T00:00:00.000Z',
            updated_at: '2026-11-25T00:00:00.000Z',
            ...call.payload,
          };
          records.set(id, result as Record<string, unknown>);
        } else if (call.method === 'update') {
          result = { ...records.get(id), ...call.payload };
          records.set(id, result as Record<string, unknown>);
        } else if (call.method === 'delete') {
          records.delete(id);
        } else {
          result = call.id ? records.get(call.id) : [...records.values()];
        }
      }
      return (
        online
          ? Promise.resolve({ data: result, error: null })
          : new Promise(() => undefined)
      ).then(resolve, reject);
    },
  };
  return builder;
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  for (const [resource, data] of Object.entries({
    farms: [farm],
    crops: [crop],
    activities: [activity],
    cropProblems: [problem],
    profile,
  })) {
    await AsyncStorage.setItem(
      `agritrack:${userId}:${resource}`,
      JSON.stringify({ data, cachedAt: '2026-11-25T00:00:00.000Z' }),
    );
  }
  calls = [];
  online = false;
  rejectOffline = false;
  commitWithoutResponse = false;
  server = new Map();
  jest
    .mocked(supabase.auth.getSession)
    .mockReturnValue(new Promise(() => undefined));
  jest.mocked(supabase.from).mockImplementation(table => query(table) as never);
});

afterEach(() => {
  jest.useRealTimers();
});

const features = [
  {
    entity: 'farm',
    record: farm,
    create: () => createFarm(farmInput),
    update: () => updateFarm(farm.id, farmInput, farm),
    remove: () => deleteFarm(farm.id),
  },
  {
    entity: 'crop',
    record: crop,
    create: () => createCrop(cropInput),
    update: () => updateCrop(crop.id, cropInput, crop),
    remove: () => deleteCrop(crop.id),
  },
  {
    entity: 'activity',
    record: activity,
    create: () => createActivity(activityInput),
    update: () => updateActivity(activity.id, activityInput, activity),
    remove: () => deleteActivity(activity.id),
  },
  {
    entity: 'cropProblem',
    record: problem,
    create: () => createCropProblem(problemInput),
    update: () => updateCropProblem(problem.id, problemInput, problem),
    remove: () => deleteCropProblem(problem.id),
  },
];

describe.each(features)('$entity stalled requests', feature => {
  test.each(['create', 'update', 'remove'] as const)(
    '%s completes locally after the deadline, without fetching parents again',
    async action => {
      const pending = feature[action]();
      await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
      await expect(pending).resolves.toMatchObject({ source: 'offline' });
      expect(calls).toHaveLength(1);
      expect(calls[0].signal?.aborted).toBe(true);
      expect(supabase.auth.getSession).not.toHaveBeenCalled();
      const queue = await getOfflineQueue(userId);
      expect(queue).toHaveLength(1);
      expect(queue[0]).toMatchObject({
        entity: feature.entity,
        operation: action === 'remove' ? 'delete' : action,
        userId,
      });
      expect(
        JSON.parse(
          (await AsyncStorage.getItem(`agritrack:${userId}:offlineQueue`))!,
        ),
      ).toEqual(queue);
    },
  );
});

test('an expired saved session opens offline without awaiting SDK refresh', async () => {
  await expect(getCurrentSession()).resolves.toMatchObject({
    user: { id: userId },
  });
  expect(supabase.auth.getSession).not.toHaveBeenCalled();
});

test('a corrupt saved session reports a safe error without leaking stored token text', async () => {
  await AsyncStorage.setItem(
    AUTH_STORAGE_KEY,
    '{"access_token":"fixture-secret","broken":',
  );
  await expect(getCurrentSession()).rejects.toThrow(
    'Your saved session could not be read. Please sign in again.',
  );
  expect(supabase.auth.getSession).not.toHaveBeenCalled();
  expect(supabase.from).not.toHaveBeenCalled();
});

test('profile edits persist locally, compact to the latest edit, and replay once', async () => {
  const saving = updateFarmerProfile(profileInput);
  await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
  await expect(saving).resolves.toEqual(profile);
  const latest = { ...profileInput, full_name: 'Latest farmer' };
  await expect(updateFarmerProfile(latest)).resolves.toEqual({
    ...latest,
    province: 'Bohol',
  });
  expect(calls).toHaveLength(1);
  expect(await getOfflineQueue(userId)).toHaveLength(1);
  online = true;
  await expect(syncPendingOperations()).resolves.toMatchObject({
    profiles: { synced: 1, pending: 0, failed: 0 },
  });
  await expect(getFarmerProfile()).resolves.toMatchObject(latest);
  await expect(getOfflineQueue(userId)).resolves.toEqual([]);
});

test('cold reads restore queued changes using the serialized queue and preserve parent IDs on reconnect', async () => {
  // Simulate a server commit whose response was lost: replay must reuse its ID.
  commitWithoutResponse = true;
  const savingFarm = createFarm(farmInput);
  await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
  const savedFarm = (await savingFarm).farm;
  const savedCrop = (await createCrop({ ...cropInput, farm_id: savedFarm.id }))
    .crop;
  await createActivity({
    ...activityInput,
    farm_id: savedFarm.id,
    crop_id: savedCrop.id,
  });
  await createCropProblem({
    ...problemInput,
    farm_id: savedFarm.id,
    crop_id: savedCrop.id,
  });
  expect(calls).toHaveLength(1);
  const storage = AsyncStorage;
  let restoredQueue!: typeof getOfflineQueue;
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => ({
      __esModule: true,
      default: storage,
    }));
    restoredQueue =
      require('../src/services/offlineQueueService').getOfflineQueue;
  });
  const persisted = await restoredQueue(userId);
  expect(persisted.map(item => item.entity)).toEqual([
    'farm',
    'crop',
    'activity',
    'cropProblem',
  ]);
  expect((await getFarms({ cacheOnly: true })).data).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: savedFarm.id })]),
  );
  expect((await getCrops({ cacheOnly: true })).data).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: savedCrop.id })]),
  );
  online = true;
  calls = [];
  const first = syncPendingOperations();
  expect(syncPendingOperations()).toBe(first);
  await first;
  expect(calls.map(item => item.table)).toEqual([
    'farms',
    'crops',
    'activities',
    'crop_problems',
  ]);
  expect(server.get('farms')?.size).toBe(1);
  expect(server.get('crops')?.get(savedCrop.id)?.farm_id).toBe(savedFarm.id);
  for (const table of ['activities', 'crop_problems']) {
    expect([...server.get(table)!.values()][0]).toMatchObject({
      farm_id: savedFarm.id,
      crop_id: savedCrop.id,
    });
  }
  await expect(getOfflineQueue(userId)).resolves.toEqual([]);
  await syncPendingOperations();
  expect(calls).toHaveLength(4);
});

test('a stalled reconnect releases the sync barrier and retains the queue for the next retry', async () => {
  rejectOffline = true;
  await createFarm(farmInput);
  rejectOffline = false;
  const pending = syncPendingOperations();
  await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
  await expect(pending).resolves.toMatchObject({
    farms: { synced: 0, pending: 1, failed: 0 },
  });
  expect(await getOfflineQueue(userId)).toHaveLength(1);
  online = true;
  await expect(syncPendingOperations()).resolves.toMatchObject({
    farms: { synced: 1, pending: 0, failed: 0 },
  });
});

test('deleting a farm preserves a queued profile update', async () => {
  rejectOffline = true;
  await updateFarmerProfile(profileInput);
  await deleteFarm(farm.id);
  const queue = await getOfflineQueue(userId);
  expect(queue.map(operation => operation.entity)).toEqual(['profile', 'farm']);
  expect(queue[0]).toMatchObject({ entityId: userId, payload: profile });
});

test('a profile edited during replay retains its new operation until a later successful sync', async () => {
  rejectOffline = true;
  await updateFarmerProfile(profileInput);
  online = true;
  let release!: () => void;
  jest.mocked(supabase.from).mockImplementationOnce(table => {
    const request = query(table);
    const then = request.then;
    request.then = (resolve, reject) =>
      then(
        value =>
          new Promise(done => {
            release = () => done(resolve(value));
          }),
        reject,
      );
    return request as never;
  });
  const syncing = syncPendingOperations();
  await jest.advanceTimersByTimeAsync(0);
  const latest = { ...profileInput, full_name: 'Newer offline edit' };
  await updateFarmerProfile(latest);
  release();
  await syncing;
  expect(await getOfflineQueue(userId)).toEqual([
    expect.objectContaining({ payload: { ...latest, province: 'Bohol' } }),
  ]);
  await syncPendingOperations();
  expect(server.get('profiles')?.get(userId)).toMatchObject(latest);
  await expect(getOfflineQueue(userId)).resolves.toEqual([]);
});
