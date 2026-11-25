import { runSupabaseRequest } from './requestTimeout';
import { getResourceRequestEpoch } from './cacheService';
import { supabase } from './supabase';
import {
  fetchResourceWithCache,
  updateCachedResource,
  updateCachedResourceStrict,
} from './cacheService';
import {
  createLocalActivity,
  enqueueActivityCreate,
  enqueueActivityDelete,
  enqueueActivityUpdate,
  getActivityQueue,
  getOfflineQueue,
  getCropQueue,
  getFarmQueue,
  mergeActivityQueue,
  removeActivityOperationsForEntity,
  type ActivityWithSyncStatus,
} from './offlineQueueService';
import { isNetworkFailure } from './networkErrors';
import { getLocalAuthenticatedUserId, getFarms } from './farmService';
import { getCrops } from './cropService';
import type {
  Activity,
  CreateActivityInput,
  UpdateActivityInput,
} from '../types/activity';
import { isActivityArray } from '../utils/cacheValidators';

const ACTIVITY_COLUMNS =
  'id, farm_id, crop_id, activity_type, activity_date, notes, created_at, updated_at';
const ACTIVITY_RESOURCE = 'activities';
const ACTIVITY_TYPES = [
  'Land Preparation',
  'Planting',
  'Watering',
  'Fertilizing',
  'Weeding',
  'Pest Control',
  'Harvesting',
  'Other',
] as const;

export type ActivityReadResult = {
  data: ActivityWithSyncStatus[];
  source: 'network' | 'cache';
  cachedAt: string | null;
  pendingOperations: number;
  failedOperations: number;
};

export type ActivityReadOptions = {
  beforeNetwork?: Promise<unknown>;
  onCachedData?: (result: ActivityReadResult) => void | Promise<void>;
};

export type ActivityMutationResult = {
  activity: ActivityWithSyncStatus;
  source: 'network' | 'offline';
};

export type ActivityDeleteResult = {
  source: 'network' | 'offline' | 'cancelled-create';
};

export type ActivityQueueSummary = {
  pendingOperations: number;
  failedOperations: number;
};

function getActivityValues(input: CreateActivityInput | UpdateActivityInput) {
  return {
    farm_id: input.farm_id,
    crop_id: input.crop_id,
    activity_type: input.activity_type,
    activity_date: input.activity_date,
    notes: input.notes,
  };
}

function validateActivityInput(input: CreateActivityInput): void {
  if (typeof input.farm_id !== 'string' || input.farm_id.trim().length === 0) {
    throw new Error('Choose a farm for this activity.');
  }
  if (!ACTIVITY_TYPES.includes(input.activity_type)) {
    throw new Error('Choose a valid activity type.');
  }
  if (
    input.crop_id !== null &&
    (typeof input.crop_id !== 'string' || input.crop_id.trim().length === 0)
  ) {
    throw new Error('Choose a valid crop for this activity.');
  }
  if (
    typeof input.activity_date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.activity_date)
  ) {
    throw new Error('Activity date must use YYYY-MM-DD format.');
  }
  const [year, month, day] = input.activity_date.split('-').map(Number);
  const parsedDate = new Date(0);
  parsedDate.setUTCHours(0, 0, 0, 0);
  parsedDate.setUTCFullYear(year, month - 1, day);
  if (
    year < 1 ||
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    throw new Error('Enter a valid calendar date.');
  }
  if (input.notes !== null && typeof input.notes !== 'string') {
    throw new Error('Activity notes must be text.');
  }
}

async function saveActivityCache(
  userId: string,
  update: (activities: Activity[]) => Activity[],
): Promise<void> {
  await updateCachedResource(
    userId,
    ACTIVITY_RESOURCE,
    isActivityArray,
    update,
    [],
  );
}

async function hasPendingParentCreate(
  userId: string,
  input: CreateActivityInput,
): Promise<boolean> {
  const [farmOperations, cropOperations] = await Promise.all([
    getFarmQueue(userId),
    getCropQueue(userId),
  ]);
  return (
    farmOperations.some(
      operation =>
        operation.entityId === input.farm_id &&
        operation.operation === 'create',
    ) ||
    (input.crop_id !== null &&
      cropOperations.some(
        operation =>
          operation.entityId === input.crop_id &&
          operation.operation === 'create',
      ))
  );
}

async function ensureParentsAvailableOffline(
  userId: string,
  input: CreateActivityInput,
): Promise<void> {
  const farms = await getFarms({ cacheOnly: true });
  if (
    !farms.data.some(
      farm => farm.id === input.farm_id && farm.owner_id === userId,
    )
  ) {
    throw new Error(
      'This farm is not available on this device, so the activity could not be saved offline.',
    );
  }

  if (input.crop_id === null) {
    return;
  }
  const crops = await getCrops({ cacheOnly: true });
  if (
    !crops.data.some(
      crop => crop.id === input.crop_id && crop.farm_id === input.farm_id,
    )
  ) {
    throw new Error(
      'Choose a crop saved on this device and linked to the selected farm.',
    );
  }
}

async function queueActivityCreate(
  userId: string,
  activity: Activity,
  attempted = false,
): Promise<ActivityMutationResult> {
  try {
    await enqueueActivityCreate(userId, activity, attempted);
    await saveActivityCache(userId, activities => [
      activity,
      ...activities.filter(existing => existing.id !== activity.id),
    ]);
  } catch (queueError) {
    throw new Error(
      'The connection is unavailable and this activity could not be saved on this device. Please try again.',
      { cause: queueError },
    );
  }
  return {
    activity: { ...activity, syncStatus: 'pending' },
    source: 'offline',
  };
}

export async function getActivities(
  options: ActivityReadOptions = {},
): Promise<ActivityReadResult> {
  const requestEpoch = getResourceRequestEpoch();
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage activities.',
  );
  const operationsPromise = getActivityQueue(userId);
  let remoteResult: Awaited<
    ReturnType<typeof fetchResourceWithCache<Activity[]>>
  > | null = null;
  let readError: unknown;

  try {
    remoteResult = await fetchResourceWithCache({
      requestEpoch,
      userId,
      resource: ACTIVITY_RESOURCE,
      isValidData: isActivityArray,
      beforeFetch: options.beforeNetwork,
      onCachedData: async cached => {
        const operations = await operationsPromise;
        await options.onCachedData?.({
          data: mergeActivityQueue(
            cached.data,
            operations,
            await getOfflineQueue(userId),
          ),
          source: 'cache',
          cachedAt: cached.cachedAt,
          pendingOperations: operations.length,
          failedOperations: operations.filter(item => item.state === 'failed')
            .length,
        });
      },
      onCacheMiss: async () => {
        const operations = await operationsPromise;
        const data = mergeActivityQueue(
          [],
          operations,
          await getOfflineQueue(userId),
        );
        if (data.length > 0) {
          await options.onCachedData?.({
            data,
            source: 'cache',
            cachedAt: null,
            pendingOperations: operations.length,
            failedOperations: operations.filter(item => item.state === 'failed')
              .length,
          });
        }
      },
      fetchFresh: async () => {
        const { data, error } = await runSupabaseRequest(
          supabase
            .from('activities')
            .select(ACTIVITY_COLUMNS)
            .order('activity_date', { ascending: false })
            .order('created_at', { ascending: false }),
        );
        if (error) {
          throw error;
        }
        return data;
      },
    });
  } catch (error) {
    readError = error;
  }

  const operations = await getActivityQueue(userId);
  if (!remoteResult) {
    if (operations.length === 0) {
      throw readError;
    }
    return {
      data: mergeActivityQueue([], operations, await getOfflineQueue(userId)),
      source: 'cache',
      cachedAt: null,
      pendingOperations: operations.length,
      failedOperations: operations.filter(item => item.state === 'failed')
        .length,
    };
  }

  return {
    ...remoteResult,
    data: mergeActivityQueue(
      remoteResult.data,
      operations,
      await getOfflineQueue(userId),
    ),
    pendingOperations: operations.length,
    failedOperations: operations.filter(item => item.state === 'failed').length,
  };
}

export async function getActivityQueueSummary(): Promise<ActivityQueueSummary> {
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage activities.',
  );
  const operations = await getActivityQueue(userId);
  return {
    pendingOperations: operations.length,
    failedOperations: operations.filter(item => item.state === 'failed').length,
  };
}

export async function createActivity(
  input: CreateActivityInput,
): Promise<ActivityMutationResult> {
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage activities.',
  );
  validateActivityInput(input);
  const localActivity = createLocalActivity(input);

  if (await hasPendingParentCreate(userId, input)) {
    await ensureParentsAvailableOffline(userId, input);
    return queueActivityCreate(userId, localActivity);
  }

  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('activities')
        .insert({ id: localActivity.id, ...getActivityValues(input) })
        .select(ACTIVITY_COLUMNS)
        .single(),
    );
    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(`Could not save the activity: ${error.message}`);
    }
    const activity = data as Activity;
    await saveActivityCache(userId, activities => [
      activity,
      ...activities.filter(existing => existing.id !== activity.id),
    ]);
    return { activity, source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error('Could not save the activity. Please try again.');
    }
    await ensureParentsAvailableOffline(userId, input);
    return queueActivityCreate(userId, localActivity, true);
  }
}

export async function updateActivity(
  id: string,
  input: UpdateActivityInput,
  currentActivity: ActivityWithSyncStatus,
): Promise<ActivityMutationResult> {
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage activities.',
  );
  if (currentActivity.id !== id) {
    throw new Error('This activity is not available to the signed-in account.');
  }
  validateActivityInput(input);
  const updatedActivity: Activity = {
    id,
    created_at: currentActivity.created_at,
    ...getActivityValues(input),
    updated_at: new Date().toISOString(),
  };

  const existingOperations = await getActivityQueue(userId);
  if (
    existingOperations.some(
      operation =>
        operation.entityId === id && operation.operation === 'delete',
    )
  ) {
    throw new Error(
      'This record has a pending deletion. Sync before editing it.',
    );
  }
  if (
    existingOperations.some(
      operation =>
        operation.entityId === id && operation.operation !== 'delete',
    ) ||
    (await hasPendingParentCreate(userId, input))
  ) {
    await ensureParentsAvailableOffline(userId, input);
    await enqueueActivityUpdate(userId, updatedActivity);
    await saveActivityCache(userId, activities => [
      updatedActivity,
      ...activities.filter(activity => activity.id !== updatedActivity.id),
    ]);
    return {
      activity: { ...updatedActivity, syncStatus: 'pending' },
      source: 'offline',
    };
  }

  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('activities')
        .update(getActivityValues(input))
        .eq('id', id)
        .select(ACTIVITY_COLUMNS)
        .single(),
    );
    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(`Could not update the activity: ${error.message}`);
    }
    const activity = data as Activity;
    await removeActivityOperationsForEntity(userId, activity.id);
    await saveActivityCache(userId, activities => [
      activity,
      ...activities.filter(existing => existing.id !== activity.id),
    ]);
    return { activity, source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error('Could not update the activity. Please try again.');
    }
    await ensureParentsAvailableOffline(userId, input);
    await enqueueActivityUpdate(userId, updatedActivity);
    await saveActivityCache(userId, activities => [
      updatedActivity,
      ...activities.filter(activity => activity.id !== updatedActivity.id),
    ]);
    return {
      activity: { ...updatedActivity, syncStatus: 'pending' },
      source: 'offline',
    };
  }
}

export async function deleteActivity(
  id: string,
): Promise<ActivityDeleteResult> {
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage activities.',
  );
  if (
    (await getActivityQueue(userId)).some(
      operation => operation.entityId === id,
    )
  ) {
    await updateCachedResourceStrict(
      userId,
      ACTIVITY_RESOURCE,
      isActivityArray,
      [],
      activities => activities.filter(activity => activity.id !== id),
    );
    const outcome = await enqueueActivityDelete(userId, id);
    return {
      source: outcome === 'cancelled-create' ? 'cancelled-create' : 'offline',
    };
  }

  try {
    const { error } = await runSupabaseRequest(
      supabase.from('activities').delete().eq('id', id).select('id').single(),
    );
    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(`Could not delete the activity: ${error.message}`);
    }
    await removeActivityOperationsForEntity(userId, id);
    await saveActivityCache(userId, activities =>
      activities.filter(activity => activity.id !== id),
    );
    return { source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error('Could not delete the activity. Please try again.');
    }
    try {
      await enqueueActivityDelete(userId, id);
      await saveActivityCache(userId, activities =>
        activities.filter(activity => activity.id !== id),
      );
    } catch (queueError) {
      throw new Error(
        'The connection is unavailable and this activity deletion could not be saved on this device. Please try again.',
        { cause: queueError },
      );
    }
    return { source: 'offline' };
  }
}
