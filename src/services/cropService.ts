import { runSupabaseRequest } from './requestTimeout';
import { getResourceRequestEpoch } from './cacheService';
import { supabase } from './supabase';
import { fetchResourceWithCache, updateCachedResource } from './cacheService';
import {
  createLocalCrop,
  enqueueCropCreate,
  enqueueCropDelete,
  enqueueCropUpdate,
  getCropQueue,
  getOfflineQueue,
  getFarmQueue,
  mergeCropQueue,
  removeCropOperationsForEntity,
  type CropWithSyncStatus,
} from './offlineQueueService';
import { isNetworkFailure } from './networkErrors';
import {
  getFarms,
  getLocalAuthenticatedUserId as getFarmAuthenticatedUserId,
} from './farmService';
import type { Crop, CreateCropInput, UpdateCropInput } from '../types/crop';
import { isCropArray } from '../utils/cacheValidators';

const CROP_COLUMNS =
  'id, farm_id, crop_name, variety, planting_date, expected_harvest_date, status, notes, created_at, updated_at';
const CROP_RESOURCE = 'crops';

export type CropReadResult = {
  data: CropWithSyncStatus[];
  source: 'network' | 'cache';
  cachedAt: string | null;
  pendingOperations: number;
  failedOperations: number;
};

export type CropReadOptions = {
  cacheOnly?: boolean;
  beforeNetwork?: Promise<unknown>;
  onCachedData?: (result: CropReadResult) => void | Promise<void>;
};

export type CropMutationResult = {
  crop: CropWithSyncStatus;
  source: 'network' | 'offline';
};

export type CropDeleteResult = {
  source: 'network' | 'offline' | 'cancelled-create';
};

async function getLocalAuthenticatedUserId(): Promise<string> {
  return getFarmAuthenticatedUserId('Please sign in again to manage crops.');
}

function getCropValues(input: CreateCropInput) {
  return {
    farm_id: input.farm_id,
    crop_name: input.crop_name,
    variety: input.variety,
    planting_date: input.planting_date,
    expected_harvest_date: input.expected_harvest_date,
    status: input.status,
    notes: input.notes,
  };
}

async function saveCropCache(
  userId: string,
  update: (crops: Crop[]) => Crop[],
): Promise<void> {
  await updateCachedResource(userId, CROP_RESOURCE, isCropArray, update, []);
}

async function hasPendingFarmCreate(
  userId: string,
  farmId: string,
): Promise<boolean> {
  const farmOperations = await getFarmQueue(userId);
  return farmOperations.some(
    operation =>
      operation.entityId === farmId && operation.operation === 'create',
  );
}

async function ensureFarmAvailableOffline(
  userId: string,
  farmId: string,
): Promise<void> {
  if (await hasPendingFarmCreate(userId, farmId)) {
    return;
  }

  let farms;
  try {
    farms = await getFarms({ cacheOnly: true });
  } catch {
    throw new Error(
      'This farm is not available on this device, so the crop could not be saved offline.',
    );
  }
  if (
    !farms.data.some(farm => farm.id === farmId && farm.owner_id === userId)
  ) {
    throw new Error(
      'This farm is not available on this device, so the crop could not be saved offline.',
    );
  }
}

export async function getCrops(
  options: CropReadOptions = {},
): Promise<CropReadResult> {
  const requestEpoch = getResourceRequestEpoch();
  const userId = await getLocalAuthenticatedUserId();
  const operationsPromise = getCropQueue(userId);
  let remoteResult: Awaited<
    ReturnType<typeof fetchResourceWithCache<Crop[]>>
  > | null = null;
  let readError: unknown;

  try {
    remoteResult = await fetchResourceWithCache({
      requestEpoch,
      userId,
      resource: CROP_RESOURCE,
      isValidData: isCropArray,
      beforeFetch: options.beforeNetwork,
      cacheOnly: options.cacheOnly,
      onCachedData: async cached => {
        const operations = await operationsPromise;
        await options.onCachedData?.({
          data: mergeCropQueue(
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
        const data = mergeCropQueue(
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
            .from('crops')
            .select(CROP_COLUMNS)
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

  const operations = await getCropQueue(userId);
  if (!remoteResult) {
    if (operations.length === 0) {
      throw readError;
    }
    return {
      data: mergeCropQueue([], operations, await getOfflineQueue(userId)),
      source: 'cache',
      cachedAt: null,
      pendingOperations: operations.length,
      failedOperations: operations.filter(item => item.state === 'failed')
        .length,
    };
  }

  return {
    ...remoteResult,
    data: mergeCropQueue(
      remoteResult.data,
      operations,
      await getOfflineQueue(userId),
    ),
    pendingOperations: operations.length,
    failedOperations: operations.filter(item => item.state === 'failed').length,
  };
}

export async function createCrop(
  input: CreateCropInput,
): Promise<CropMutationResult> {
  const userId = await getLocalAuthenticatedUserId();
  const localCrop = createLocalCrop(input);

  if (await hasPendingFarmCreate(userId, input.farm_id)) {
    try {
      await enqueueCropCreate(userId, localCrop);
      await saveCropCache(userId, crops => [
        localCrop,
        ...crops.filter(existing => existing.id !== localCrop.id),
      ]);
    } catch (queueError) {
      throw new Error(
        'This crop depends on a farm that is still syncing, and the crop could not be saved on this device.',
        { cause: queueError },
      );
    }
    return {
      crop: { ...localCrop, syncStatus: 'pending' },
      source: 'offline',
    };
  }

  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('crops')
        .insert({ id: localCrop.id, ...getCropValues(input) })
        .select(CROP_COLUMNS)
        .single(),
    );

    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(
        'Could not save the crop. Check the details and try again.',
      );
    }
    const crop = data as Crop;
    await saveCropCache(userId, crops => [
      crop,
      ...crops.filter(existing => existing.id !== crop.id),
    ]);
    return { crop, source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error(
            'Could not save the crop. Check the details and try again.',
          );
    }
    await ensureFarmAvailableOffline(userId, input.farm_id);
    try {
      await enqueueCropCreate(userId, localCrop, true);
      await saveCropCache(userId, crops => [
        localCrop,
        ...crops.filter(existing => existing.id !== localCrop.id),
      ]);
    } catch (queueError) {
      throw new Error(
        'The connection is unavailable and this crop could not be saved on this device. Please try again.',
        { cause: queueError },
      );
    }
    return {
      crop: { ...localCrop, syncStatus: 'pending' },
      source: 'offline',
    };
  }
}

export async function updateCrop(
  id: string,
  input: UpdateCropInput,
  currentCrop: CropWithSyncStatus,
): Promise<CropMutationResult> {
  const userId = await getLocalAuthenticatedUserId();
  if (currentCrop.id !== id) {
    throw new Error('This crop is not available to the signed-in account.');
  }
  const updatedCrop: Crop = {
    ...currentCrop,
    ...getCropValues(input),
    id,
    updated_at: new Date().toISOString(),
  };
  delete updatedCrop.syncStatus;

  const existingOperations = await getCropQueue(userId);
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
  const farmCreatePending = await hasPendingFarmCreate(userId, input.farm_id);
  if (
    farmCreatePending ||
    existingOperations.some(
      operation =>
        operation.entityId === id && operation.operation !== 'delete',
    )
  ) {
    await enqueueCropUpdate(userId, updatedCrop);
    await saveCropCache(userId, crops => [
      updatedCrop,
      ...crops.filter(crop => crop.id !== updatedCrop.id),
    ]);
    return {
      crop: { ...updatedCrop, syncStatus: 'pending' },
      source: 'offline',
    };
  }

  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('crops')
        .update(getCropValues(input))
        .eq('id', id)
        .select(CROP_COLUMNS)
        .single(),
    );

    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(
        'Could not update the crop. Check the details and try again.',
      );
    }
    const crop = data as Crop;
    await Promise.all([
      removeCropOperationsForEntity(userId, id),
      saveCropCache(userId, crops => [
        crop,
        ...crops.filter(existing => existing.id !== crop.id),
      ]),
    ]);
    return { crop, source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error(
            'Could not update the crop. Check the details and try again.',
          );
    }
    await ensureFarmAvailableOffline(userId, input.farm_id);
    try {
      await enqueueCropUpdate(userId, updatedCrop);
      await saveCropCache(userId, crops => [
        updatedCrop,
        ...crops.filter(crop => crop.id !== updatedCrop.id),
      ]);
    } catch (queueError) {
      throw new Error(
        'The connection is unavailable and this crop change could not be saved on this device. Please try again.',
        { cause: queueError },
      );
    }
    return {
      crop: { ...updatedCrop, syncStatus: 'pending' },
      source: 'offline',
    };
  }
}

export async function deleteCrop(id: string): Promise<CropDeleteResult> {
  const userId = await getLocalAuthenticatedUserId();
  if (
    (await getCropQueue(userId)).some(operation => operation.entityId === id)
  ) {
    const outcome = await enqueueCropDelete(userId, id);
    await saveCropCache(userId, crops => crops.filter(crop => crop.id !== id));
    return {
      source: outcome === 'cancelled-create' ? 'cancelled-create' : 'offline',
    };
  }

  try {
    const { error } = await runSupabaseRequest(
      supabase.from('crops').delete().eq('id', id).select('id').single(),
    );
    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error('Could not delete the crop. Please try again.');
    }
    await enqueueCropDelete(userId, id, true);
    await Promise.all([
      removeCropOperationsForEntity(userId, id),
      saveCropCache(userId, crops => crops.filter(crop => crop.id !== id)),
    ]);
    return { source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error instanceof Error
        ? error
        : new Error('Could not delete the crop. Please try again.');
    }
    try {
      await enqueueCropDelete(userId, id);
      await saveCropCache(userId, crops =>
        crops.filter(crop => crop.id !== id),
      );
    } catch (queueError) {
      throw new Error(
        'The connection is unavailable and this crop deletion could not be saved on this device. Please try again.',
        { cause: queueError },
      );
    }
    return { source: 'offline' };
  }
}
