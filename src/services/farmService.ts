import { getResourceRequestEpoch } from './cacheService';
import { readStoredSession } from './sessionStorage';
import { runSupabaseRequest, withRequestTimeout } from './requestTimeout';
import { supabase } from './supabase';
import { fetchResourceWithCache, updateCachedResource } from './cacheService';
import { isNetworkFailure } from './networkErrors';
import {
  createLocalFarm,
  enqueueFarmCreate,
  enqueueFarmDelete,
  enqueueFarmUpdate,
  getFarmQueue,
  mergeFarmQueue,
  removeFarmOperationsForEntity,
  type FarmWithSyncStatus,
} from './offlineQueueService';
import type {
  CreateFarmInput,
  FarmRecord,
  UpdateFarmInput,
} from '../types/farm';
import { isFarmArray } from '../utils/cacheValidators';

const FARM_COLUMNS =
  'id, owner_id, farm_name, municipality, province, area_hectares, primary_crop, latitude, longitude, created_at, updated_at';
const FARM_RESOURCE = 'farms';

export type FarmReadResult = {
  data: FarmWithSyncStatus[];
  source: 'network' | 'cache';
  cachedAt: string | null;
  pendingOperations: number;
  failedOperations: number;
};

export type FarmReadOptions = {
  cacheOnly?: boolean;
  beforeNetwork?: Promise<unknown>;
  onCachedData?: (result: FarmReadResult) => void | Promise<void>;
};

export type FarmMutationResult = {
  farm: FarmWithSyncStatus;
  source: 'network' | 'offline';
};

export type FarmDeleteResult = {
  source: 'network' | 'offline' | 'cancelled-create';
};

type SupabaseSessionRead = Awaited<ReturnType<typeof supabase.auth.getSession>>;

let activeSessionRead: Promise<SupabaseSessionRead> | null = null;
let activeSessionEpoch = -1;

async function readPersistedSession(): Promise<SupabaseSessionRead> {
  const epoch = getResourceRequestEpoch();
  const pendingRead =
    (activeSessionEpoch === epoch ? activeSessionRead : null) ??
    (async () => {
      const storedSession = await readStoredSession();
      return storedSession
        ? { data: { session: storedSession }, error: null }
        : withRequestTimeout(supabase.auth.getSession());
    })();
  activeSessionRead = pendingRead;
  activeSessionEpoch = epoch;
  try {
    return await pendingRead;
  } finally {
    if (activeSessionRead === pendingRead) {
      activeSessionRead = null;
    }
  }
}

export async function getLocalAuthenticatedUserId(
  missingSessionMessage = 'Please sign in again before changing farm records.',
): Promise<string> {
  const epoch = getResourceRequestEpoch();
  const { data, error } = await readPersistedSession();
  if (epoch !== getResourceRequestEpoch()) {
    throw new Error('The signed-in account changed. Please try again.');
  }
  if (error) {
    throw new Error(`Could not verify your saved session: ${error.message}`);
  }
  if (!data.session?.user?.id || !data.session.access_token) {
    throw new Error(missingSessionMessage);
  }
  return data.session.user.id;
}

function getFarmValues(input: CreateFarmInput) {
  return {
    farm_name: input.farm_name,
    municipality: input.municipality,
    province: 'Bohol',
    area_hectares: input.area_hectares,
    primary_crop: input.primary_crop,
    latitude: input.latitude,
    longitude: input.longitude,
  };
}

function failedWriteError(action: string, error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }
  return new Error(`Could not ${action} farm. Please try again.`);
}

async function saveFarmCache(
  userId: string,
  update: (farms: FarmRecord[]) => FarmRecord[],
): Promise<void> {
  await updateCachedResource(userId, FARM_RESOURCE, isFarmArray, update, []);
}

export async function getFarms(
  options: FarmReadOptions = {},
): Promise<FarmReadResult> {
  const requestEpoch = getResourceRequestEpoch();
  const userId = await getLocalAuthenticatedUserId();
  const operationsPromise = getFarmQueue(userId);
  let remoteResult: Awaited<
    ReturnType<typeof fetchResourceWithCache<FarmRecord[]>>
  > | null = null;
  let readError: unknown;

  try {
    remoteResult = await fetchResourceWithCache({
      requestEpoch,
      userId,
      resource: FARM_RESOURCE,
      isValidData: isFarmArray,
      beforeFetch: options.beforeNetwork,
      cacheOnly: options.cacheOnly,
      onCachedData: async cached => {
        const operations = await operationsPromise;
        await options.onCachedData?.({
          data: mergeFarmQueue(cached.data, operations),
          source: 'cache',
          cachedAt: cached.cachedAt,
          pendingOperations: operations.length,
          failedOperations: operations.filter(item => item.state === 'failed')
            .length,
        });
      },
      onCacheMiss: async () => {
        const operations = await operationsPromise;
        const data = mergeFarmQueue([], operations);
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
            .from('farms')
            .select(FARM_COLUMNS)
            .order('created_at', { ascending: false }),
        );

        if (error) {
          throw new Error(`Could not load farms: ${error.message}`);
        }
        return data;
      },
    });
  } catch (error) {
    readError = error;
  }

  const operations = await getFarmQueue(userId);
  if (!remoteResult) {
    if (operations.length === 0) {
      throw readError;
    }
    const localFarms = mergeFarmQueue([], operations);
    return {
      data: localFarms,
      source: 'cache',
      cachedAt: null,
      pendingOperations: operations.length,
      failedOperations: operations.filter(item => item.state === 'failed')
        .length,
    };
  }

  return {
    data: mergeFarmQueue(remoteResult.data, operations),
    source: remoteResult.source,
    cachedAt: remoteResult.cachedAt,
    pendingOperations: operations.length,
    failedOperations: operations.filter(item => item.state === 'failed').length,
  };
}

export async function createFarm(
  input: CreateFarmInput,
): Promise<FarmMutationResult> {
  const ownerId = await getLocalAuthenticatedUserId();
  const localFarm = createLocalFarm(ownerId, input);

  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('farms')
        .insert({
          id: localFarm.id,
          owner_id: ownerId,
          ...getFarmValues(input),
        })
        .select(FARM_COLUMNS)
        .single(),
    );

    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(`Could not create farm: ${error.message}`);
    }
    const farm = data as FarmRecord;
    await saveFarmCache(ownerId, farms => [
      farm,
      ...farms.filter(existing => existing.id !== farm.id),
    ]);
    return { farm, source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw failedWriteError('create', error);
    }
    try {
      await enqueueFarmCreate(ownerId, localFarm, true);
    } catch (queueError) {
      throw new Error(
        'The connection is unavailable and this farm could not be saved on this device. Please try again.',
        { cause: queueError },
      );
    }
    return { farm: { ...localFarm, syncStatus: 'pending' }, source: 'offline' };
  }
}

export async function updateFarm(
  id: string,
  input: UpdateFarmInput,
  currentFarm: FarmWithSyncStatus,
): Promise<FarmMutationResult> {
  const ownerId = await getLocalAuthenticatedUserId();
  if (currentFarm.id !== id || currentFarm.owner_id !== ownerId) {
    throw new Error('This farm is not available to the signed-in account.');
  }
  const updatedFarm: FarmRecord = {
    ...currentFarm,
    ...getFarmValues(input),
    id,
    owner_id: ownerId,
    updated_at: new Date().toISOString(),
  };
  delete updatedFarm.syncStatus;

  const existingOperations = await getFarmQueue(ownerId);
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
    )
  ) {
    try {
      await enqueueFarmUpdate(ownerId, updatedFarm);
    } catch (queueError) {
      throw new Error(
        'This farm is saved on this device, but its changes could not be stored. Please try again.',
        { cause: queueError },
      );
    }
    return {
      farm: { ...updatedFarm, syncStatus: 'pending' },
      source: 'offline',
    };
  }

  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('farms')
        .update(getFarmValues(input))
        .eq('id', id)
        .select(FARM_COLUMNS)
        .single(),
    );

    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(`Could not update farm: ${error.message}`);
    }
    const farm = data as FarmRecord;
    await removeFarmOperationsForEntity(ownerId, farm.id);
    await saveFarmCache(ownerId, farms => [
      farm,
      ...farms.filter(existing => existing.id !== farm.id),
    ]);
    return { farm, source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw failedWriteError('update', error);
    }
    try {
      await enqueueFarmUpdate(ownerId, updatedFarm);
    } catch (queueError) {
      throw new Error(
        'The connection is unavailable and this farm change could not be saved on this device. Please try again.',
        { cause: queueError },
      );
    }
    return {
      farm: { ...updatedFarm, syncStatus: 'pending' },
      source: 'offline',
    };
  }
}

export async function deleteFarm(id: string): Promise<FarmDeleteResult> {
  const ownerId = await getLocalAuthenticatedUserId();
  const operations = await getFarmQueue(ownerId);
  if (operations.some(operation => operation.entityId === id)) {
    const outcome = await enqueueFarmDelete(ownerId, id);
    await saveFarmCache(ownerId, farms => farms.filter(farm => farm.id !== id));
    return {
      source: outcome === 'cancelled-create' ? 'cancelled-create' : 'offline',
    };
  }
  try {
    const { error } = await runSupabaseRequest(
      supabase.from('farms').delete().eq('id', id).select('id').single(),
    );

    if (error) {
      if (isNetworkFailure(error)) {
        throw error;
      }
      throw new Error(`Could not delete farm: ${error.message}`);
    }
    await enqueueFarmDelete(ownerId, id, true);
    await removeFarmOperationsForEntity(ownerId, id);
    await saveFarmCache(ownerId, farms => farms.filter(farm => farm.id !== id));
    return { source: 'network' };
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw failedWriteError('delete', error);
    }
    try {
      const result = await enqueueFarmDelete(ownerId, id);
      return {
        source: result === 'cancelled-create' ? 'cancelled-create' : 'offline',
      };
    } catch (queueError) {
      throw new Error(
        'The connection is unavailable and this farm deletion could not be saved on this device. Please try again.',
        { cause: queueError },
      );
    }
  }
}
