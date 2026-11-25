import AsyncStorage from '@react-native-async-storage/async-storage';
import { withStorageLock } from './storageLock';

export type ResourceData<T> = {
  data: T;
  source: 'network' | 'cache';
  cachedAt: string;
};

type CacheEnvelope<T> = {
  data: T;
  cachedAt: string;
};

type FetchResourceOptions<T> = {
  userId: string;
  resource: string;
  requestEpoch?: number;
  fetchFresh: () => Promise<unknown>;
  isValidData: (value: unknown) => value is T;
  beforeFetch?: Promise<unknown>;
  cacheOnly?: boolean;
  onCachedData?: (data: ResourceData<T>) => void | Promise<void>;
  onCacheMiss?: () => void | Promise<void>;
};

type FreshResourceData = {
  data: unknown;
  cachedAt: string;
  source: 'network' | 'cache';
};

type ActiveRefresh = {
  invalidated: boolean;
  promise: Promise<FreshResourceData>;
};

const activeRefreshes = new Map<string, ActiveRefresh>();
const activeCacheReads = new Map<string, Promise<string | null>>();
let accountEpoch = 0;

export function getResourceRequestEpoch(): number {
  return accountEpoch;
}

export function invalidateAccountRequests(): void {
  accountEpoch += 1;
  activeRefreshes.clear();
}

export function getResourceCacheKey(userId: string, resource: string): string {
  return `agritrack:${encodeURIComponent(userId)}:${resource}`;
}

function readSerializedCache(key: string): Promise<string | null> {
  const activeRead = activeCacheReads.get(key);
  if (activeRead) {
    return activeRead;
  }

  const pendingRead = AsyncStorage.getItem(key);
  activeCacheReads.set(key, pendingRead);
  pendingRead.then(
    () => {
      if (activeCacheReads.get(key) === pendingRead) {
        activeCacheReads.delete(key);
      }
    },
    () => {
      if (activeCacheReads.get(key) === pendingRead) {
        activeCacheReads.delete(key);
      }
    },
  );
  return pendingRead;
}

async function readCache<T>(
  key: string,
  isValidData: (value: unknown) => value is T,
  alreadyLocked = false,
): Promise<CacheEnvelope<T> | null> {
  let serialized: string | null;
  try {
    serialized = await readSerializedCache(key);
  } catch (error) {
    console.warn('Unable to read saved AgriTrack data.', error);
    return null;
  }

  if (serialized === null) {
    return null;
  }

  try {
    const value: unknown = JSON.parse(serialized);
    if (
      typeof value !== 'object' ||
      value === null ||
      !('data' in value) ||
      !('cachedAt' in value) ||
      typeof value.cachedAt !== 'string' ||
      !Number.isFinite(Date.parse(value.cachedAt)) ||
      !isValidData(value.data)
    ) {
      throw new Error('Invalid cache format.');
    }

    return { data: value.data, cachedAt: value.cachedAt };
  } catch {
    try {
      const removeIfUnchanged = async () => {
        if ((await AsyncStorage.getItem(key)) === serialized) {
          activeCacheReads.delete(key);
          await AsyncStorage.removeItem(key);
        }
      };
      if (alreadyLocked) {
        await removeIfUnchanged();
      } else {
        await withStorageLock(key, removeIfUnchanged);
      }
    } catch (error) {
      console.warn('Unable to remove invalid saved AgriTrack data.', error);
    }
    return null;
  }
}

async function writeCache<T>(
  key: string,
  envelope: CacheEnvelope<T>,
): Promise<void> {
  activeCacheReads.delete(key);
  try {
    await AsyncStorage.setItem(key, JSON.stringify(envelope));
  } catch (error) {
    console.warn('Unable to save AgriTrack data for offline viewing.', error);
  } finally {
    activeCacheReads.delete(key);
  }
}

export async function updateCachedResource<T>(
  userId: string,
  resource: string,
  isValidData: (value: unknown) => value is T,
  update: (current: T) => T,
  initialData?: T,
): Promise<void> {
  const key = getResourceCacheKey(userId, resource);
  return withStorageLock(key, async () => {
    const refresh = activeRefreshes.get(key);
    if (refresh) {
      refresh.invalidated = true;
    }
    const cached =
      (await readCache(key, isValidData, true)) ??
      (initialData === undefined
        ? null
        : { data: initialData, cachedAt: new Date().toISOString() });
    if (!cached) {
      return;
    }

    const data = update(cached.data);
    if (!isValidData(data)) {
      console.warn(`Skipped invalid ${resource} cache update.`);
      return;
    }
    await writeCache(key, { ...cached, data });
  });
}

export async function updateCachedResourceStrict<T>(
  userId: string,
  resource: string,
  isValidData: (value: unknown) => value is T,
  initialData: T,
  update: (current: T) => T,
): Promise<void> {
  const key = getResourceCacheKey(userId, resource);
  return withStorageLock(key, async () => {
    const refresh = activeRefreshes.get(key);
    if (refresh) {
      refresh.invalidated = true;
    }
    let serialized: string | null;
    try {
      serialized = await AsyncStorage.getItem(key);
    } catch (error) {
      throw new Error(`Could not read the saved ${resource} cache.`, {
        cause: error,
      });
    }

    let currentData = initialData;
    let cachedAt = new Date().toISOString();
    if (serialized !== null) {
      let value: unknown;
      try {
        value = JSON.parse(serialized);
      } catch (error) {
        throw new Error(`The saved ${resource} cache is invalid.`, {
          cause: error,
        });
      }
      if (
        typeof value !== 'object' ||
        value === null ||
        !('data' in value) ||
        !('cachedAt' in value) ||
        typeof value.cachedAt !== 'string' ||
        !Number.isFinite(Date.parse(value.cachedAt)) ||
        !isValidData(value.data)
      ) {
        throw new Error(`The saved ${resource} cache is invalid.`);
      }
      currentData = value.data;
      cachedAt = value.cachedAt;
    }

    const data = update(currentData);
    if (!isValidData(data)) {
      throw new Error(`Skipped invalid ${resource} cache update.`);
    }
    try {
      activeCacheReads.delete(key);
      await AsyncStorage.setItem(key, JSON.stringify({ data, cachedAt }));
    } catch (error) {
      throw new Error(`Could not save the updated ${resource} cache.`, {
        cause: error,
      });
    } finally {
      activeCacheReads.delete(key);
    }
  });
}

export async function fetchResourceWithCache<T>({
  userId,
  resource,
  requestEpoch = accountEpoch,
  fetchFresh,
  isValidData,
  beforeFetch,
  onCachedData,
  onCacheMiss,
  cacheOnly = false,
}: FetchResourceOptions<T>): Promise<ResourceData<T>> {
  const key = getResourceCacheKey(userId, resource);
  const cached = await readCache(key, isValidData);
  if (cacheOnly) {
    if (requestEpoch !== accountEpoch) {
      throw new Error('The signed-in account changed. Refresh was stopped.');
    }
    if (!cached) {
      throw new Error(`No saved ${resource} are available on this device.`);
    }
    return { ...cached, source: 'cache' };
  }
  if (cached) {
    await onCachedData?.({ ...cached, source: 'cache' });
  } else {
    await onCacheMiss?.();
  }

  try {
    await beforeFetch;
    if (requestEpoch !== accountEpoch) {
      throw new Error('The signed-in account changed. Refresh was stopped.');
    }
    let activeRefresh = activeRefreshes.get(key);
    while (activeRefresh?.invalidated) {
      try {
        await activeRefresh.promise;
      } catch {
        // The current request still runs after the other refresh settles.
      }
      activeRefresh = activeRefreshes.get(key);
    }

    if (activeRefresh) {
      const fresh = await activeRefresh.promise;
      if (!isValidData(fresh.data)) {
        throw new Error(`The ${resource} response was incomplete.`);
      }
      return { ...fresh, data: fresh.data };
    }

    const pendingRefresh = (async () => {
      const value = await fetchFresh();
      if (!isValidData(value)) {
        throw new Error(`The ${resource} response was incomplete.`);
      }

      return withStorageLock(key, async () => {
        if (requestEpoch !== accountEpoch) {
          throw new Error(
            'The signed-in account changed. Refresh was stopped.',
          );
        }
        // A mutation completed while this request was in flight. Keep its cache
        // instead of overwriting the newer local state with an older response.
        if (activeRefreshes.get(key)?.invalidated) {
          const latest = await readCache(key, isValidData, true);
          if (latest) {
            return { ...latest, source: 'cache' as const };
          }
        }
        const cachedAt = new Date().toISOString();
        await writeCache(key, { data: value, cachedAt });
        return { data: value, cachedAt, source: 'network' as const };
      });
    })();
    activeRefreshes.set(key, { invalidated: false, promise: pendingRefresh });
    pendingRefresh.then(
      () => {
        if (activeRefreshes.get(key)?.promise === pendingRefresh) {
          activeRefreshes.delete(key);
        }
      },
      () => {
        if (activeRefreshes.get(key)?.promise === pendingRefresh) {
          activeRefreshes.delete(key);
        }
      },
    );
    const refresh = pendingRefresh;
    const fresh = await refresh;
    if (!isValidData(fresh.data)) {
      throw new Error(`The ${resource} response was incomplete.`);
    }
    return { ...fresh, data: fresh.data };
  } catch (networkError) {
    const fallback = (await readCache(key, isValidData)) ?? cached;
    if (fallback) {
      return { ...fallback, source: 'cache' };
    }
    throw networkError;
  }
}
