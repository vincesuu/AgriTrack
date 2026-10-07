import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  enqueueCropCreate,
  enqueueCropProblemCreate,
  getCropProblemQueue,
  enqueueFarmCreate,
} from '../src/services/offlineQueueService';
import {
  syncPendingCropProblemOperations,
  syncPendingOperations,
} from '../src/services/offlineSyncService';
import type { Crop } from '../src/types/crop';
import type { FarmRecord } from '../src/types/farm';
import type { CropProblem } from '../src/types/cropProblem';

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

const problem: CropProblem = {
  id: 'b11f5b8e-0000-4000-8000-000000000001',
  farm_id: farm.id,
  crop_id: crop.id,
  problem_type: 'Pest',
  severity: 'Moderate',
  observed_date: '2026-10-03',
  description: 'Leaf damage',
  status: 'Open',
  created_at: '2026-10-03T00:00:00.000Z',
  updated_at: '2026-10-03T00:00:00.000Z',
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
  const record = table === 'farms' ? farm : table === 'crops' ? crop : problem;
  const query: Query = {
    upsert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    eq: jest.fn(),
    select: jest.fn(),
    single: jest.fn(),
    then: resolve =>
      Promise.resolve({ data: [], error: null }).then(resolve),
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
    () => singleResults.get(table) ?? Promise.resolve({ data: record, error: null }),
  );
  return query;
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  requestedTables.length = 0;
  queries.clear();
  singleResults.clear();
  for (const table of ['farms', 'crops', 'crop_problems']) {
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
  jest.mocked(supabase.from).mockImplementation((table: string) => {
    requestedTables.push(table);
    return (queries.get(table) ?? createQuery(table)) as never;
  });
});

it('syncs Crop Problems after their Farm and Crop creates and reconciles cache before removal', async () => {
  await enqueueFarmCreate('user-a', farm);
  await enqueueCropCreate('user-a', crop);
  await enqueueCropProblemCreate('user-a', problem);
  const originalRemoveItem = AsyncStorage.removeItem;
  let reconciledBeforeQueueRemoval = false;
  const removeSpy = jest
    .spyOn(AsyncStorage, 'removeItem')
    .mockImplementation(async key => {
      if (key === 'agritrack:user-a:offlineQueue') {
        const cached = await AsyncStorage.getItem(
          'agritrack:user-a:crop-problems',
        );
        reconciledBeforeQueueRemoval =
          cached !== null &&
          (JSON.parse(cached) as { data: CropProblem[] }).data.some(
            item => item.id === problem.id,
          );
      }
      await originalRemoveItem(key);
    });

  await expect(syncPendingCropProblemOperations()).resolves.toEqual({
    synced: 1,
    pending: 0,
    failed: 0,
  });
  expect(requestedTables).toEqual(['farms', 'crops', 'crop_problems']);
  expect(reconciledBeforeQueueRemoval).toBe(true);
  expect(await getCropProblemQueue('user-a')).toEqual([]);
  removeSpy.mockRestore();
});

it('keeps the Crop Problem pending while its Crop parent create fails', async () => {
  singleResults.set(
    'crops',
    Promise.resolve({
      data: null,
      error: { message: 'Crop rejected by RLS', status: 403 },
    }),
  );
  await enqueueFarmCreate('user-a', farm);
  await enqueueCropCreate('user-a', crop);
  await enqueueCropProblemCreate('user-a', problem);

  await expect(syncPendingOperations()).resolves.toMatchObject({
    farms: { synced: 1, pending: 0, failed: 0 },
    crops: { synced: 0, pending: 0, failed: 1 },
    cropProblems: { synced: 0, pending: 1, failed: 0 },
  });
  expect(requestedTables).toEqual(['farms', 'crops']);
  expect(queries.get('crop_problems')?.upsert).not.toHaveBeenCalled();
  await expect(getCropProblemQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending' },
  ]);
});

it('retains failed and network-interrupted Crop Problem sync operations', async () => {
  await enqueueCropProblemCreate('user-a', problem);
  singleResults.set(
    'crop_problems',
    Promise.resolve({
      data: null,
      error: { message: 'RLS denied', status: 403 },
    }),
  );
  await expect(syncPendingCropProblemOperations()).resolves.toEqual({
    synced: 0,
    pending: 0,
    failed: 1,
  });
  await expect(getCropProblemQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'failed', payload: problem },
  ]);

  await AsyncStorage.clear();
  singleResults.set(
    'crop_problems',
    Promise.resolve({
      data: null,
      error: { message: 'Network request failed', status: 0 },
    }),
  );
  await enqueueCropProblemCreate('user-a', problem);
  await expect(syncPendingCropProblemOperations()).resolves.toEqual({
    synced: 0,
    pending: 1,
    failed: 0,
  });
  await expect(getCropProblemQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', state: 'pending', retryCount: 1 },
  ]);
});
