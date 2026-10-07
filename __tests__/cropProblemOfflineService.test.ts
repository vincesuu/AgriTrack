import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabase';
import {
  createCropProblem,
  deleteCropProblem,
  getCropProblems,
  updateCropProblem,
} from '../src/services/cropProblemService';
import {
  getCropProblemQueue,
  mergeCropProblemQueue,
} from '../src/services/offlineQueueService';
import type { Crop } from '../src/types/crop';
import type { FarmRecord } from '../src/types/farm';
import type {
  CreateCropProblemInput,
  CropProblem,
} from '../src/types/cropProblem';

jest.mock('../src/services/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn() },
    from: jest.fn(),
  },
}));

jest.mock('../src/services/farmService', () => ({
  getLocalAuthenticatedUserId: jest.fn(async () => 'user-a'),
  getFarms: jest.fn(async () => ({ data: [], source: 'cache' })),
}));

jest.mock('../src/services/cropService', () => ({
  getCrops: jest.fn(async () => ({ data: [], source: 'cache' })),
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

const input: CreateCropProblemInput = {
  farm_id: farm.id,
  crop_id: crop.id,
  problem_type: 'Pest',
  severity: 'Moderate',
  observed_date: '2026-10-03',
  description: 'Leaf damage',
  status: 'Open',
};

type QueryResult = { data: unknown; error: unknown };
type Query = {
  insert: jest.Mock;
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

let query: Query;
let listResult: Promise<QueryResult>;
let singleResult: Promise<QueryResult>;

function createQuery(): Query {
  const value: Query = {
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    select: jest.fn(),
    eq: jest.fn(),
    order: jest.fn(),
    single: jest.fn(),
    then: (resolve, reject) => listResult.then(resolve, reject),
  };
  for (const method of [
    value.insert,
    value.update,
    value.delete,
    value.select,
    value.eq,
    value.order,
  ]) {
    method.mockReturnValue(value);
  }
  value.single.mockImplementation(() => singleResult);
  return value;
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  listResult = Promise.resolve({ data: [problem], error: null });
  singleResult = Promise.resolve({ data: problem, error: null });
  query = createQuery();
  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: {
        user: { id: 'user-a' },
        access_token: 'session-access-token',
      },
    },
    error: null,
  } as never);
  jest.mocked(supabase.from).mockReturnValue(query as never);
  jest
    .requireMock('../src/services/farmService')
    .getFarms.mockResolvedValue({ data: [farm], source: 'cache' });
  jest
    .requireMock('../src/services/cropService')
    .getCrops.mockResolvedValue({ data: [crop], source: 'cache' });
});

it('queues offline create with a stable local UUID and merges it on reads', async () => {
  singleResult = Promise.reject(new TypeError('Network request failed'));
  const result = await createCropProblem(input);
  expect(result.source).toBe('offline');
  expect(result.problem.id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  expect(await getCropProblemQueue('user-a')).toMatchObject([
    { operation: 'create', payload: { id: result.problem.id } },
  ]);

  listResult = Promise.reject(new TypeError('Network request failed'));
  const loaded = await getCropProblems();
  expect(loaded.data).toMatchObject([
    { id: result.problem.id, syncStatus: 'pending' },
  ]);
});

it('queues offline updates, persists across reads, and hides offline deletes', async () => {
  await AsyncStorage.setItem(
    'agritrack:user-a:crop-problems',
    JSON.stringify({ data: [problem], cachedAt: '2026-10-03T00:00:00.000Z' }),
  );
  singleResult = Promise.reject(new TypeError('Network request failed'));
  const updated = await updateCropProblem(
    problem.id,
    { ...input, description: 'Updated damage' },
    problem,
  );
  expect(updated).toMatchObject({
    source: 'offline',
    problem: { description: 'Updated damage', syncStatus: 'pending' },
  });
  expect(
    mergeCropProblemQueue([problem], await getCropProblemQueue('user-a')),
  ).toMatchObject([{ id: problem.id, description: 'Updated damage' }]);

  singleResult = Promise.resolve({ data: null, error: { message: 'offline', status: 0 } });
  await expect(deleteCropProblem(problem.id)).resolves.toEqual({
    source: 'offline',
  });
  expect(
    mergeCropProblemQueue([problem], await getCropProblemQueue('user-a')),
  ).toEqual([]);
});

it('does not queue validation, authentication, or server failures', async () => {
  await expect(
    createCropProblem({ ...input, description: ' ' }),
  ).rejects.toThrow('Enter a description of the crop problem.');
  expect(await getCropProblemQueue('user-a')).toEqual([]);

  singleResult = Promise.resolve({
    data: null,
    error: { message: 'RLS denied', status: 403 },
  });
  await expect(createCropProblem(input)).rejects.toThrow(
    'Could not save the crop problem report: RLS denied',
  );
  expect(await getCropProblemQueue('user-a')).toEqual([]);
});
