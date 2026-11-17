import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FarmRecord } from '../src/types/farm';
import type { Activity } from '../src/types/activity';
import type { Crop } from '../src/types/crop';
import type { CropProblem } from '../src/types/cropProblem';
import {
  enqueueActivityCreate,
  enqueueActivityDelete,
  enqueueActivityUpdate,
  getActivityQueue,
  mergeActivityQueue,
  createLocalFarm,
  enqueueCropCreate,
  enqueueCropDelete,
  enqueueCropUpdate,
  enqueueFarmCreate,
  enqueueFarmDelete,
  enqueueFarmUpdate,
  getFarmQueue,
  getFarmSyncStateMap,
  getCropQueue,
  mergeCropQueue,
  mergeFarmQueue,
  enqueueCropProblemCreate,
  enqueueCropProblemDelete,
  enqueueCropProblemUpdate,
  getCropProblemQueue,
  mergeCropProblemQueue,
} from '../src/services/offlineQueueService';

const farmInput = {
  farm_name: 'Rice Farm',
  municipality: 'Carmen' as const,
  area_hectares: 2,
  primary_crop: 'Rice',
  latitude: 9.826,
  longitude: 124.2,
};

const existingFarm: FarmRecord = {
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
  farm_id: existingFarm.id,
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
  farm_id: existingFarm.id,
  crop_id: crop.id,
  activity_type: 'Planting',
  activity_date: '2026-10-02',
  notes: 'Palay seedlings',
  created_at: '2026-10-02T00:00:00.000Z',
  updated_at: '2026-10-02T00:00:00.000Z',
};

const cropProblem: CropProblem = {
  id: 'b11f5b8e-0000-4000-8000-000000000001',
  farm_id: existingFarm.id,
  crop_id: crop.id,
  problem_type: 'Pest',
  severity: 'Moderate',
  observed_date: '2026-10-03',
  description: 'Leaf damage',
  status: 'Open',
  created_at: '2026-10-03T00:00:00.000Z',
  updated_at: '2026-10-03T00:00:00.000Z',
};

beforeEach(async () => {
  await AsyncStorage.clear();
});

it('persists Activity operations and compacts create edits and repeated updates', async () => {
  await enqueueActivityCreate('user-a', activity);
  await enqueueActivityUpdate('user-a', {
    ...activity,
    notes: 'First edit',
  });
  await enqueueActivityUpdate('user-a', {
    ...activity,
    notes: 'Latest edit',
  });

  const persistedQueue = await getActivityQueue('user-a');
  expect(persistedQueue).toHaveLength(1);
  expect(persistedQueue[0]).toMatchObject({
    operation: 'create',
    entityId: activity.id,
    payload: { notes: 'Latest edit' },
  });

  await enqueueActivityDelete('user-a', activity.id);
  await expect(getActivityQueue('user-a')).resolves.toEqual([]);

  await enqueueActivityUpdate('user-a', activity);
  await enqueueActivityUpdate('user-a', {
    ...activity,
    notes: 'Latest persisted edit',
  });
  await expect(getActivityQueue('user-a')).resolves.toMatchObject([
    { operation: 'update', payload: { notes: 'Latest persisted edit' } },
  ]);
});

it('merges queued Activity updates, marks sync state, and hides queued deletes', async () => {
  await enqueueActivityUpdate('user-a', {
    ...activity,
    notes: 'Updated offline',
  });

  expect(
    mergeActivityQueue([activity], await getActivityQueue('user-a')),
  ).toMatchObject([
    { id: activity.id, notes: 'Updated offline', syncStatus: 'pending' },
  ]);

  await enqueueActivityDelete('user-a', activity.id);
  expect(mergeActivityQueue([activity], await getActivityQueue('user-a'))).toEqual(
    [],
  );
});

it('shares a pending storage read across queue entity selectors', async () => {
  const getItemSpy = jest.spyOn(AsyncStorage, 'getItem');

  const [farmQueue, cropQueue, activityQueue] = await Promise.all([
    getFarmQueue('user-a'),
    getCropQueue('user-a'),
    getActivityQueue('user-a'),
  ]);

  expect(farmQueue).toEqual([]);
  expect(cropQueue).toEqual([]);
  expect(activityQueue).toEqual([]);
  expect(getItemSpy).toHaveBeenCalledTimes(1);
  getItemSpy.mockRestore();
});

it('persists Crop Problem operations and compacts create/update/delete changes', async () => {
  await enqueueCropProblemCreate('user-a', cropProblem);
  await enqueueCropProblemUpdate('user-a', {
    ...cropProblem,
    description: 'Updated leaf damage',
  });
  await enqueueCropProblemUpdate('user-a', {
    ...cropProblem,
    description: 'Latest leaf damage',
  });
  await expect(getCropProblemQueue('user-a')).resolves.toMatchObject([
    {
      operation: 'create',
      entityId: cropProblem.id,
      payload: { description: 'Latest leaf damage' },
    },
  ]);

  await expect(
    enqueueCropProblemDelete('user-a', cropProblem.id),
  ).resolves.toBe('cancelled-create');
  await expect(getCropProblemQueue('user-a')).resolves.toEqual([]);

  await enqueueCropProblemUpdate('user-a', cropProblem);
  await enqueueCropProblemUpdate('user-a', {
    ...cropProblem,
    description: 'Latest persisted update',
  });
  await expect(getCropProblemQueue('user-a')).resolves.toMatchObject([
    { operation: 'update', payload: { description: 'Latest persisted update' } },
  ]);
});

it('merges queued Crop Problem updates and hides queued deletes', async () => {
  await enqueueCropProblemUpdate('user-a', {
    ...cropProblem,
    status: 'Monitoring',
  });
  expect(
    mergeCropProblemQueue([cropProblem], await getCropProblemQueue('user-a')),
  ).toMatchObject([
    { id: cropProblem.id, status: 'Monitoring', syncStatus: 'pending' },
  ]);

  await enqueueCropProblemDelete('user-a', cropProblem.id);
  expect(
    mergeCropProblemQueue([cropProblem], await getCropProblemQueue('user-a')),
  ).toEqual([]);
});

it('creates a stable UUID farm record owned by the current user', () => {
  const localFarm = createLocalFarm('user-a', farmInput);
  expect(localFarm.id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  expect(localFarm.owner_id).toBe('user-a');
});

it('persists queued farms so they can be loaded again later', async () => {
  const localFarm = createLocalFarm('user-a', farmInput);
  await enqueueFarmCreate('user-a', localFarm);

  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    { operation: 'create', entityId: localFarm.id, payload: localFarm },
  ]);
});

it('compacts edits to a pending create into its original create operation', async () => {
  const localFarm = createLocalFarm('user-a', farmInput);
  await enqueueFarmCreate('user-a', localFarm);
  await enqueueFarmUpdate('user-a', { ...localFarm, farm_name: 'Updated Farm' });
  await enqueueFarmUpdate('user-a', { ...localFarm, farm_name: 'Final Farm' });

  const queue = await getFarmQueue('user-a');
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({
    operation: 'create',
    entityId: localFarm.id,
    payload: { farm_name: 'Final Farm' },
  });
});

it('compacts repeated updates to one latest update', async () => {
  await enqueueFarmUpdate('user-a', existingFarm);
  await enqueueFarmUpdate('user-a', { ...existingFarm, farm_name: 'Latest Farm' });

  const queue = await getFarmQueue('user-a');
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({
    operation: 'update',
    payload: { farm_name: 'Latest Farm' },
  });
});

it('cancels an unsynced create when that farm is deleted', async () => {
  const localFarm = createLocalFarm('user-a', farmInput);
  await enqueueFarmCreate('user-a', localFarm);

  await expect(enqueueFarmDelete('user-a', localFarm.id)).resolves.toBe(
    'cancelled-create',
  );
  await expect(getFarmQueue('user-a')).resolves.toEqual([]);
});

it('replaces a pending update with a delete for a synced farm', async () => {
  await enqueueFarmUpdate('user-a', existingFarm);
  await expect(
    enqueueFarmDelete('user-a', existingFarm.id),
  ).resolves.toBe('queued-delete');
  await expect(getFarmQueue('user-a')).resolves.toMatchObject([
    { operation: 'delete', entityId: existingFarm.id },
  ]);
});

it('isolates queues by authenticated user', async () => {
  const localFarm = createLocalFarm('user-a', farmInput);
  await enqueueFarmCreate('user-a', localFarm);

  await expect(getFarmQueue('user-b')).resolves.toEqual([]);
  expect(getFarmSyncStateMap(await getFarmQueue('user-a')).get(localFarm.id)).toBe(
    'pending',
  );
});

it('merges queued creates and updates without duplicating records, and hides deletes', async () => {
  const localFarm = createLocalFarm('user-a', farmInput);
  await enqueueFarmCreate('user-a', localFarm);
  await enqueueFarmUpdate('user-a', { ...localFarm, farm_name: 'Updated Rice Farm' });
  const queue = await getFarmQueue('user-a');

  const merged = mergeFarmQueue(
    [localFarm, { ...existingFarm, id: localFarm.id }],
    queue,
  );
  expect(merged).toHaveLength(1);
  expect(merged[0]).toMatchObject({
    id: localFarm.id,
    farm_name: 'Updated Rice Farm',
    syncStatus: 'pending',
  });

  await enqueueFarmDelete('user-a', localFarm.id);
  expect(mergeFarmQueue([], await getFarmQueue('user-a'))).toEqual([]);
});

it('keeps Farm and Crop operations in one user-scoped queue and merges Crop changes over cache', async () => {
  await enqueueFarmCreate('user-a', existingFarm);
  await enqueueCropCreate('user-a', crop);
  await enqueueCropUpdate('user-a', { ...crop, crop_name: 'Updated Rice' });

  const cropQueue = await getCropQueue('user-a');
  expect(cropQueue).toHaveLength(1);
  expect(cropQueue[0]).toMatchObject({
    entity: 'crop',
    operation: 'create',
    payload: { crop_name: 'Updated Rice' },
  });
  expect(await getFarmQueue('user-a')).toHaveLength(1);
  expect(await getCropQueue('user-b')).toEqual([]);
  expect(
    mergeCropQueue([crop], cropQueue),
  ).toMatchObject([{ id: crop.id, crop_name: 'Updated Rice', syncStatus: 'pending' }]);

  await enqueueCropDelete('user-a', crop.id);
  expect(await getCropQueue('user-a')).toEqual([]);
  expect(await getFarmQueue('user-a')).toHaveLength(1);
});

it('compacts repeated Crop updates and an update followed by delete', async () => {
  await enqueueCropUpdate('user-a', crop);
  await enqueueCropUpdate('user-a', { ...crop, crop_name: 'Latest rice' });
  expect(await getCropQueue('user-a')).toMatchObject([
    { operation: 'update', payload: { crop_name: 'Latest rice' } },
  ]);

  await enqueueCropDelete('user-a', crop.id);
  expect(await getCropQueue('user-a')).toMatchObject([
    { operation: 'delete', entityId: crop.id },
  ]);
});
