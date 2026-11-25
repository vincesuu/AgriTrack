import { runSupabaseRequest } from './requestTimeout';
import { getResourceRequestEpoch } from './cacheService';
import { supabase } from './supabase';
import {
  fetchResourceWithCache,
  updateCachedResource,
  updateCachedResourceStrict,
} from './cacheService';
import {
  createLocalCropProblem,
  enqueueCropProblemCreate,
  enqueueCropProblemDelete,
  enqueueCropProblemUpdate,
  getCropProblemQueue,
  getOfflineQueue,
  getCropQueue,
  getFarmQueue,
  mergeCropProblemQueue,
  removeCropProblemOperationsForEntity,
  type CropProblemWithSyncStatus,
} from './offlineQueueService';
import { isNetworkFailure } from './networkErrors';
import { getCrops } from './cropService';
import { getFarms, getLocalAuthenticatedUserId } from './farmService';
import type {
  CreateCropProblemInput,
  CropProblem,
  UpdateCropProblemInput,
} from '../types/cropProblem';
import { isCropProblemArray } from '../utils/cacheValidators';

const CROP_PROBLEM_COLUMNS =
  'id, farm_id, crop_id, problem_type, severity, observed_date, description, status, created_at, updated_at';
const CROP_PROBLEM_RESOURCE = 'crop-problems';
const PROBLEM_TYPES = [
  'Pest',
  'Disease',
  'Nutrient Deficiency',
  'Weed',
  'Weather Damage',
  'Water Issue',
  'Other',
] as const;
const SEVERITIES = ['Low', 'Moderate', 'High', 'Critical'] as const;
const STATUSES = ['Open', 'Monitoring', 'Resolved'] as const;

export type CropProblemReadResult = {
  data: CropProblemWithSyncStatus[];
  source: 'network' | 'cache';
  cachedAt: string | null;
  pendingOperations: number;
  failedOperations: number;
};

export type CropProblemReadOptions = {
  beforeNetwork?: Promise<unknown>;
  onCachedData?: (result: CropProblemReadResult) => void | Promise<void>;
};

export type CropProblemMutationResult = {
  problem: CropProblemWithSyncStatus;
  source: 'network' | 'offline';
};

export type CropProblemDeleteResult = {
  source: 'network' | 'offline' | 'cancelled-create';
};

export type CropProblemQueueSummary = {
  pendingOperations: number;
  failedOperations: number;
};

function getProblemValues(
  input: CreateCropProblemInput | UpdateCropProblemInput,
) {
  return {
    farm_id: input.farm_id,
    crop_id: input.crop_id,
    problem_type: input.problem_type,
    severity: input.severity,
    observed_date: input.observed_date,
    description: input.description,
    status: input.status,
  };
}

function validateInput(input: CreateCropProblemInput): void {
  if (typeof input.farm_id !== 'string' || input.farm_id.trim() === '') {
    throw new Error('Choose a farm for this problem report.');
  }
  if (typeof input.crop_id !== 'string' || input.crop_id.trim() === '') {
    throw new Error('Choose a crop that belongs to the selected farm.');
  }
  if (!PROBLEM_TYPES.includes(input.problem_type)) {
    throw new Error('Choose a problem type.');
  }
  if (!SEVERITIES.includes(input.severity)) {
    throw new Error('Choose a severity.');
  }
  if (!STATUSES.includes(input.status)) {
    throw new Error('Choose a report status.');
  }
  if (
    typeof input.observed_date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.observed_date)
  ) {
    throw new Error('Observed date must use YYYY-MM-DD format.');
  }
  const [year, month, day] = input.observed_date.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    year < 1 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error('Enter a valid observed date.');
  }
  if (
    typeof input.description !== 'string' ||
    input.description.trim() === ''
  ) {
    throw new Error('Enter a description of the crop problem.');
  }
}

async function saveProblemCache(
  userId: string,
  update: (problems: CropProblem[]) => CropProblem[],
): Promise<void> {
  await updateCachedResource(
    userId,
    CROP_PROBLEM_RESOURCE,
    isCropProblemArray,
    update,
    [],
  );
}

async function hasPendingParentCreate(
  userId: string,
  input: CreateCropProblemInput,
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
    cropOperations.some(
      operation =>
        operation.entityId === input.crop_id &&
        operation.operation === 'create',
    )
  );
}

async function ensureParentsAvailableOffline(
  userId: string,
  input: CreateCropProblemInput,
): Promise<void> {
  const farms = await getFarms({ cacheOnly: true });
  if (
    !farms.data.some(
      farm => farm.id === input.farm_id && farm.owner_id === userId,
    )
  ) {
    throw new Error(
      'This farm is not available on this device, so the crop problem could not be saved offline.',
    );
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

async function queueCreate(
  userId: string,
  problem: CropProblem,
  attempted = false,
): Promise<CropProblemMutationResult> {
  try {
    await enqueueCropProblemCreate(userId, problem, attempted);
    await saveProblemCache(userId, problems => [
      problem,
      ...problems.filter(existing => existing.id !== problem.id),
    ]);
  } catch (queueError) {
    throw new Error(
      'The connection is unavailable and this crop problem could not be saved on this device. Please try again.',
      { cause: queueError },
    );
  }
  return { problem: { ...problem, syncStatus: 'pending' }, source: 'offline' };
}

export async function getCropProblems(
  options: CropProblemReadOptions = {},
): Promise<CropProblemReadResult> {
  const requestEpoch = getResourceRequestEpoch();
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage crop problem reports.',
  );
  const operationsPromise = getCropProblemQueue(userId);
  let remoteResult: Awaited<
    ReturnType<typeof fetchResourceWithCache<CropProblem[]>>
  > | null = null;
  let readError: unknown;

  try {
    remoteResult = await fetchResourceWithCache({
      requestEpoch,
      userId,
      resource: CROP_PROBLEM_RESOURCE,
      isValidData: isCropProblemArray,
      beforeFetch: options.beforeNetwork,
      onCachedData: async cached => {
        const operations = await operationsPromise;
        await options.onCachedData?.({
          data: mergeCropProblemQueue(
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
        const data = mergeCropProblemQueue(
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
            .from('crop_problems')
            .select(CROP_PROBLEM_COLUMNS)
            .order('observed_date', { ascending: false })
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

  const operations = await getCropProblemQueue(userId);
  if (!remoteResult) {
    if (operations.length === 0) {
      throw readError;
    }
    return {
      data: mergeCropProblemQueue(
        [],
        operations,
        await getOfflineQueue(userId),
      ),
      source: 'cache',
      cachedAt: null,
      pendingOperations: operations.length,
      failedOperations: operations.filter(item => item.state === 'failed')
        .length,
    };
  }
  return {
    ...remoteResult,
    data: mergeCropProblemQueue(
      remoteResult.data,
      operations,
      await getOfflineQueue(userId),
    ),
    pendingOperations: operations.length,
    failedOperations: operations.filter(item => item.state === 'failed').length,
  };
}

export async function getCropProblemQueueSummary(): Promise<CropProblemQueueSummary> {
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage crop problem reports.',
  );
  const operations = await getCropProblemQueue(userId);
  return {
    pendingOperations: operations.length,
    failedOperations: operations.filter(item => item.state === 'failed').length,
  };
}

export async function createCropProblem(
  input: CreateCropProblemInput,
): Promise<CropProblemMutationResult> {
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage crop problem reports.',
  );
  validateInput(input);
  const localProblem = createLocalCropProblem(input);

  if (await hasPendingParentCreate(userId, input)) {
    await ensureParentsAvailableOffline(userId, input);
    return queueCreate(userId, localProblem);
  }

  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('crop_problems')
        .insert({ id: localProblem.id, ...getProblemValues(input) })
        .select(CROP_PROBLEM_COLUMNS)
        .single(),
    );
    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(
        `Could not save the crop problem report: ${error.message}`,
      );
    }
    const problem = data as CropProblem;
    await saveProblemCache(userId, problems => [
      problem,
      ...problems.filter(existing => existing.id !== problem.id),
    ]);
    return { problem, source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error(
            'Could not save the crop problem report. Please try again.',
          );
    }
    await ensureParentsAvailableOffline(userId, input);
    return queueCreate(userId, localProblem, true);
  }
}

export async function updateCropProblem(
  id: string,
  input: UpdateCropProblemInput,
  currentProblem: CropProblemWithSyncStatus,
): Promise<CropProblemMutationResult> {
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage crop problem reports.',
  );
  if (currentProblem.id !== id) {
    throw new Error(
      'This crop problem is not available to the signed-in account.',
    );
  }
  validateInput(input);
  const updatedProblem: CropProblem = {
    id,
    created_at: currentProblem.created_at,
    ...getProblemValues(input),
    updated_at: new Date().toISOString(),
  };
  const existingOperations = await getCropProblemQueue(userId);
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
    await enqueueCropProblemUpdate(userId, updatedProblem);
    await saveProblemCache(userId, problems => [
      updatedProblem,
      ...problems.filter(problem => problem.id !== updatedProblem.id),
    ]);
    return {
      problem: { ...updatedProblem, syncStatus: 'pending' },
      source: 'offline',
    };
  }

  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('crop_problems')
        .update(getProblemValues(input))
        .eq('id', id)
        .select(CROP_PROBLEM_COLUMNS)
        .single(),
    );
    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(
        `Could not update the crop problem report: ${error.message}`,
      );
    }
    const problem = data as CropProblem;
    await removeCropProblemOperationsForEntity(userId, id);
    await saveProblemCache(userId, problems => [
      problem,
      ...problems.filter(existing => existing.id !== problem.id),
    ]);
    return { problem, source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error(
            'Could not update the crop problem report. Please try again.',
          );
    }
    await ensureParentsAvailableOffline(userId, input);
    await enqueueCropProblemUpdate(userId, updatedProblem);
    await saveProblemCache(userId, problems => [
      updatedProblem,
      ...problems.filter(problem => problem.id !== updatedProblem.id),
    ]);
    return {
      problem: { ...updatedProblem, syncStatus: 'pending' },
      source: 'offline',
    };
  }
}

export async function deleteCropProblem(
  id: string,
): Promise<CropProblemDeleteResult> {
  const userId = await getLocalAuthenticatedUserId(
    'Please sign in again to manage crop problem reports.',
  );
  if (
    (await getCropProblemQueue(userId)).some(
      operation => operation.entityId === id,
    )
  ) {
    await updateCachedResourceStrict(
      userId,
      CROP_PROBLEM_RESOURCE,
      isCropProblemArray,
      [],
      problems => problems.filter(problem => problem.id !== id),
    );
    const outcome = await enqueueCropProblemDelete(userId, id);
    return {
      source: outcome === 'cancelled-create' ? 'cancelled-create' : 'offline',
    };
  }

  try {
    const { error } = await runSupabaseRequest(
      supabase
        .from('crop_problems')
        .delete()
        .eq('id', id)
        .select('id')
        .single(),
    );
    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(
        `Could not delete the crop problem report: ${error.message}`,
      );
    }
    await removeCropProblemOperationsForEntity(userId, id);
    await saveProblemCache(userId, problems =>
      problems.filter(problem => problem.id !== id),
    );
    return { source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error(
            'Could not delete the crop problem report. Please try again.',
          );
    }
    try {
      await enqueueCropProblemDelete(userId, id);
      await saveProblemCache(userId, problems =>
        problems.filter(problem => problem.id !== id),
      );
    } catch (queueError) {
      throw new Error(
        'The connection is unavailable and this crop problem deletion could not be saved on this device. Please try again.',
        { cause: queueError },
      );
    }
    return { source: 'offline' };
  }
}
