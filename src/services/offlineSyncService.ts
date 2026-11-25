import { runSupabaseRequest } from './requestTimeout';
import { supabase } from './supabase';
import { getLocalAuthenticatedUserId } from './farmService';
import { isFarmerProfile } from '../types/profile';
import { updateCachedResourceStrict } from './cacheService';
import {
  getOfflineQueue,
  enqueueFarmDelete,
  enqueueCropDelete,
  removeOfflineOperation,
  setOfflineOperationState,
  type CropQueueOperation,
  type ActivityQueueOperation,
  type CropProblemQueueOperation,
  type FarmQueueOperation,
  type OfflineQueueOperation,
} from './offlineQueueService';
import { isNetworkFailure } from './networkErrors';
import {
  isActivityArray,
  isCropArray,
  isCropProblemArray,
  isFarmArray,
} from '../utils/cacheValidators';
import type { Crop } from '../types/crop';
import type { FarmRecord } from '../types/farm';
import type { Activity } from '../types/activity';
import type { CropProblem } from '../types/cropProblem';

const FARM_COLUMNS =
  'id, owner_id, farm_name, municipality, province, area_hectares, primary_crop, latitude, longitude, created_at, updated_at';
const CROP_COLUMNS =
  'id, farm_id, crop_name, variety, planting_date, expected_harvest_date, status, notes, created_at, updated_at';
const ACTIVITY_COLUMNS =
  'id, farm_id, crop_id, activity_type, activity_date, notes, created_at, updated_at';
const CROP_PROBLEM_COLUMNS =
  'id, farm_id, crop_id, problem_type, severity, observed_date, description, status, created_at, updated_at';

export type EntitySyncResult = {
  synced: number;
  pending: number;
  failed: number;
};

export type FarmSyncResult = EntitySyncResult;

export type OfflineSyncResult = {
  farms: EntitySyncResult;
  crops: EntitySyncResult;
  activities: EntitySyncResult;
  cropProblems: EntitySyncResult;
  profiles: EntitySyncResult;
};

let activeSync: Promise<OfflineSyncResult> | null = null;

function getSyncErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return 'Supabase rejected this change.';
}

function getFarmValues(farm: FarmRecord) {
  return {
    farm_name: farm.farm_name,
    municipality: farm.municipality,
    province: 'Bohol',
    area_hectares: farm.area_hectares,
    primary_crop: farm.primary_crop,
    latitude: farm.latitude,
    longitude: farm.longitude,
  };
}

function getCropValues(crop: Crop) {
  return {
    farm_id: crop.farm_id,
    crop_name: crop.crop_name,
    variety: crop.variety,
    planting_date: crop.planting_date,
    expected_harvest_date: crop.expected_harvest_date,
    status: crop.status,
    notes: crop.notes,
  };
}

function getActivityValues(activity: Activity) {
  return {
    farm_id: activity.farm_id,
    crop_id: activity.crop_id,
    activity_type: activity.activity_type,
    activity_date: activity.activity_date,
    notes: activity.notes,
  };
}

function getCropProblemValues(problem: CropProblem) {
  return {
    farm_id: problem.farm_id,
    crop_id: problem.crop_id,
    problem_type: problem.problem_type,
    severity: problem.severity,
    observed_date: problem.observed_date,
    description: problem.description,
    status: problem.status,
  };
}

async function applyFarmOperation(
  operation: FarmQueueOperation,
): Promise<FarmRecord | null> {
  if (operation.operation === 'create') {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('farms')
        .upsert(
          {
            id: operation.payload.id,
            owner_id: operation.userId,
            ...getFarmValues(operation.payload),
          },
          { onConflict: 'id' },
        )
        .select(FARM_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    return data as FarmRecord;
  }

  if (operation.operation === 'update') {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('farms')
        .update(getFarmValues(operation.payload))
        .eq('id', operation.entityId)
        .eq('owner_id', operation.userId)
        .select(FARM_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    return data as FarmRecord;
  }

  const { error } = await runSupabaseRequest(
    supabase
      .from('farms')
      .delete()
      .eq('id', operation.entityId)
      .eq('owner_id', operation.userId),
  );
  if (error) {
    throw error;
  }
  return null;
}

async function applyCropOperation(
  operation: CropQueueOperation,
): Promise<Crop | null> {
  if (operation.operation === 'create') {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('crops')
        .upsert(
          { id: operation.payload.id, ...getCropValues(operation.payload) },
          { onConflict: 'id' },
        )
        .select(CROP_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    return data as Crop;
  }

  if (operation.operation === 'update') {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('crops')
        .update(getCropValues(operation.payload))
        .eq('id', operation.entityId)
        .select(CROP_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    return data as Crop;
  }

  const { error } = await runSupabaseRequest(
    supabase.from('crops').delete().eq('id', operation.entityId),
  );
  if (error) {
    throw error;
  }
  return null;
}

async function applyActivityOperation(
  operation: ActivityQueueOperation,
): Promise<Activity | null> {
  if (operation.operation === 'create') {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('activities')
        .upsert(
          { id: operation.payload.id, ...getActivityValues(operation.payload) },
          { onConflict: 'id' },
        )
        .select(ACTIVITY_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    return data as Activity;
  }

  if (operation.operation === 'update') {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('activities')
        .update(getActivityValues(operation.payload))
        .eq('id', operation.entityId)
        .select(ACTIVITY_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    return data as Activity;
  }

  const { error } = await runSupabaseRequest(
    supabase.from('activities').delete().eq('id', operation.entityId),
  );
  if (error) {
    throw error;
  }
  return null;
}

async function applyCropProblemOperation(
  operation: CropProblemQueueOperation,
): Promise<CropProblem | null> {
  if (operation.operation === 'create') {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('crop_problems')
        .upsert(
          {
            id: operation.payload.id,
            ...getCropProblemValues(operation.payload),
          },
          { onConflict: 'id' },
        )
        .select(CROP_PROBLEM_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    return data as CropProblem;
  }

  if (operation.operation === 'update') {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('crop_problems')
        .update(getCropProblemValues(operation.payload))
        .eq('id', operation.entityId)
        .select(CROP_PROBLEM_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    return data as CropProblem;
  }

  const { error } = await runSupabaseRequest(
    supabase.from('crop_problems').delete().eq('id', operation.entityId),
  );
  if (error) {
    throw error;
  }
  return null;
}

async function reconcileFarmCache(
  userId: string,
  operation: FarmQueueOperation,
  serverFarm: FarmRecord | null,
): Promise<void> {
  if (operation.operation === 'delete') {
    await enqueueFarmDelete(userId, operation.entityId);
    return;
  }
  await updateCachedResourceStrict(userId, 'farms', isFarmArray, [], farms => {
    if (!serverFarm) {
      return farms;
    }
    return [serverFarm, ...farms.filter(farm => farm.id !== serverFarm.id)];
  });
}

async function reconcileCropCache(
  userId: string,
  operation: CropQueueOperation,
  serverCrop: Crop | null,
): Promise<void> {
  if (operation.operation === 'delete') {
    await enqueueCropDelete(userId, operation.entityId);
    return;
  }
  await updateCachedResourceStrict(userId, 'crops', isCropArray, [], crops => {
    if (!serverCrop) {
      return crops;
    }
    return [serverCrop, ...crops.filter(crop => crop.id !== serverCrop.id)];
  });
}

async function reconcileActivityCache(
  userId: string,
  operation: ActivityQueueOperation,
  serverActivity: Activity | null,
): Promise<void> {
  await updateCachedResourceStrict(
    userId,
    'activities',
    isActivityArray,
    [],
    activities => {
      if (operation.operation === 'delete') {
        return activities.filter(
          activity => activity.id !== operation.entityId,
        );
      }
      if (!serverActivity) {
        return activities;
      }
      return [
        serverActivity,
        ...activities.filter(activity => activity.id !== serverActivity.id),
      ];
    },
  );
}

async function reconcileCropProblemCache(
  userId: string,
  operation: CropProblemQueueOperation,
  serverProblem: CropProblem | null,
): Promise<void> {
  await updateCachedResourceStrict(
    userId,
    'crop-problems',
    isCropProblemArray,
    [],
    problems => {
      if (operation.operation === 'delete') {
        return problems.filter(problem => problem.id !== operation.entityId);
      }
      if (!serverProblem) {
        return problems;
      }
      return [
        serverProblem,
        ...problems.filter(problem => problem.id !== serverProblem.id),
      ];
    },
  );
}

function addResult(
  results: OfflineSyncResult,
  operation: OfflineQueueOperation,
  outcome: keyof EntitySyncResult,
): void {
  const counters =
    operation.entity === 'farm'
      ? results.farms
      : operation.entity === 'crop'
      ? results.crops
      : operation.entity === 'activity'
      ? results.activities
      : operation.entity === 'cropProblem'
      ? results.cropProblems
      : results.profiles;
  counters[outcome] += 1;
}

async function processQueue(userId: string): Promise<OfflineSyncResult> {
  const operations = await getOfflineQueue(userId);
  const farmCreates = operations.filter(
    (
      operation,
    ): operation is Extract<FarmQueueOperation, { operation: 'create' }> =>
      operation.entity === 'farm' && operation.operation === 'create',
  );
  const cropCreates = operations.filter(
    (
      operation,
    ): operation is Extract<CropQueueOperation, { operation: 'create' }> =>
      operation.entity === 'crop' && operation.operation === 'create',
  );
  const activityCreates = operations.filter(
    (
      operation,
    ): operation is Extract<ActivityQueueOperation, { operation: 'create' }> =>
      operation.entity === 'activity' && operation.operation === 'create',
  );
  const cropProblemCreates = operations.filter(
    (
      operation,
    ): operation is Extract<
      CropProblemQueueOperation,
      { operation: 'create' }
    > => operation.entity === 'cropProblem' && operation.operation === 'create',
  );
  const prioritizedOperationIds = new Set(
    [
      ...farmCreates,
      ...cropCreates,
      ...activityCreates,
      ...cropProblemCreates,
    ].map(operation => operation.operationId),
  );
  const orderedOperations = [
    ...farmCreates,
    ...cropCreates,
    ...activityCreates,
    ...cropProblemCreates,
    ...operations.filter(
      operation => !prioritizedOperationIds.has(operation.operationId),
    ),
  ];

  const syncedIds = new Set<string>();
  for (const operation of orderedOperations) {
    if (
      operation.entity !== 'farm' &&
      operation.entity !== 'profile' &&
      operation.operation !== 'delete'
    ) {
      const currentQueue = await getOfflineQueue(userId);
      const payload = operation.payload;
      if (
        currentQueue.some(
          parent =>
            parent.operation === 'delete' &&
            ((parent.entity === 'farm' &&
              parent.entityId === payload.farm_id) ||
              (parent.entity === 'crop' &&
                'crop_id' in payload &&
                parent.entityId === payload.crop_id)),
        )
      ) {
        continue;
      }
    }
    if (
      operation.entity === 'crop' &&
      (operation.operation === 'create' || operation.operation === 'update')
    ) {
      const currentQueue = await getOfflineQueue(userId);
      const farmCreatePending = currentQueue.some(
        queued =>
          queued.entity === 'farm' &&
          queued.operation === 'create' &&
          queued.entityId === operation.payload.farm_id,
      );
      if (farmCreatePending) {
        await setOfflineOperationState(
          userId,
          operation.operationId,
          'pending',
          null,
        );
        continue;
      }
    }

    if (
      operation.entity === 'activity' &&
      (operation.operation === 'create' || operation.operation === 'update')
    ) {
      const currentQueue = await getOfflineQueue(userId);
      const farmCreatePending = currentQueue.some(
        queued =>
          queued.entity === 'farm' &&
          queued.operation === 'create' &&
          queued.entityId === operation.payload.farm_id,
      );
      const cropCreatePending =
        operation.payload.crop_id !== null &&
        currentQueue.some(
          queued =>
            queued.entity === 'crop' &&
            queued.operation === 'create' &&
            queued.entityId === operation.payload.crop_id,
        );
      if (farmCreatePending || cropCreatePending) {
        await setOfflineOperationState(
          userId,
          operation.operationId,
          'pending',
          null,
        );
        continue;
      }
    }

    if (
      operation.entity === 'cropProblem' &&
      (operation.operation === 'create' || operation.operation === 'update')
    ) {
      const currentQueue = await getOfflineQueue(userId);
      const farmCreatePending = currentQueue.some(
        queued =>
          queued.entity === 'farm' &&
          queued.operation === 'create' &&
          queued.entityId === operation.payload.farm_id,
      );
      const cropCreatePending = currentQueue.some(
        queued =>
          queued.entity === 'crop' &&
          queued.operation === 'create' &&
          queued.entityId === operation.payload.crop_id,
      );
      if (farmCreatePending || cropCreatePending) {
        await setOfflineOperationState(
          userId,
          operation.operationId,
          'pending',
          null,
        );
        continue;
      }
    }

    if ((await getLocalAuthenticatedUserId()) !== userId) {
      throw new Error('The signed-in account changed. Sync was stopped.');
    }

    const claimed = await setOfflineOperationState(
      userId,
      operation.operationId,
      'syncing',
      null,
    );
    if (!claimed) {
      // An edit or cancellation superseded the snapshot while we were waiting.
      continue;
    }
    try {
      if (operation.entity === 'farm') {
        const serverFarm = await applyFarmOperation(operation);
        await reconcileFarmCache(userId, operation, serverFarm);
      } else if (operation.entity === 'crop') {
        const serverCrop = await applyCropOperation(operation);
        await reconcileCropCache(userId, operation, serverCrop);
      } else if (operation.entity === 'activity') {
        const serverActivity = await applyActivityOperation(operation);
        await reconcileActivityCache(userId, operation, serverActivity);
      } else if (operation.entity === 'cropProblem') {
        const serverProblem = await applyCropProblemOperation(operation);
        await reconcileCropProblemCache(userId, operation, serverProblem);
      } else {
        const { data, error } = await runSupabaseRequest(
          supabase
            .from('profiles')
            .update(operation.payload)
            .eq('id', userId)
            .select('full_name, phone, municipality, province')
            .single(),
        );
        if (error) {
          throw error;
        }
        if (!isFarmerProfile(data)) {
          throw new Error('The saved profile response was incomplete.');
        }
        await updateCachedResourceStrict(
          userId,
          'profile',
          isFarmerProfile,
          data,
          () => data,
        );
      }
      await removeOfflineOperation(userId, operation.operationId);
      syncedIds.add(operation.operationId);
    } catch (error) {
      if (isNetworkFailure(error)) {
        await setOfflineOperationState(
          userId,
          operation.operationId,
          'pending',
          null,
        );
        break;
      }
      await setOfflineOperationState(
        userId,
        operation.operationId,
        'failed',
        getSyncErrorMessage(error),
      );
    }
  }

  const remaining = await getOfflineQueue(userId);
  const results: OfflineSyncResult = {
    farms: { synced: 0, pending: 0, failed: 0 },
    crops: { synced: 0, pending: 0, failed: 0 },
    activities: { synced: 0, pending: 0, failed: 0 },
    cropProblems: { synced: 0, pending: 0, failed: 0 },
    profiles: { synced: 0, pending: 0, failed: 0 },
  };
  for (const operation of operations) {
    if (syncedIds.has(operation.operationId)) {
      addResult(results, operation, 'synced');
    }
  }
  for (const operation of remaining) {
    addResult(
      results,
      operation,
      operation.state === 'failed' ? 'failed' : 'pending',
    );
  }
  return results;
}

export function syncPendingOperations(): Promise<OfflineSyncResult> {
  if (activeSync) {
    return activeSync;
  }

  const pendingSync = (async () => {
    const userId = await getLocalAuthenticatedUserId(
      'Please sign in again before syncing saved changes.',
    );
    return processQueue(userId);
  })();
  activeSync = pendingSync;
  pendingSync.then(
    () => {
      if (activeSync === pendingSync) {
        activeSync = null;
      }
    },
    () => {
      if (activeSync === pendingSync) {
        activeSync = null;
      }
    },
  );

  return pendingSync;
}

export async function syncPendingFarmOperations(): Promise<FarmSyncResult> {
  const result = await syncPendingOperations();
  return result.farms;
}

export async function syncPendingCropOperations(): Promise<EntitySyncResult> {
  const result = await syncPendingOperations();
  return result.crops;
}

export async function syncPendingActivityOperations(): Promise<EntitySyncResult> {
  const result = await syncPendingOperations();
  return result.activities;
}

export async function syncPendingCropProblemOperations(): Promise<EntitySyncResult> {
  const result = await syncPendingOperations();
  return result.cropProblems;
}
