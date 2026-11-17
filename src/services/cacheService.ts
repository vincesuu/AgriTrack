import AsyncStorage from '@react-native-async-storage/async-storage';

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
  fetchFresh: () => Promise<unknown>;
  isValidData: (value: unknown) => value is T;
  beforeFetch?: Promise<unknown>;
  onCachedData?: (data: ResourceData<T>) => void | Promise<void>;
  onCacheMiss?: () => void | Promise<void>;
};

type FreshResourceData = {
  data: unknown;
  cachedAt: string;
};

type ActiveRefresh = {
  beforeFetch: Promise<unknown> | undefined;
  promise: Promise<FreshResourceData>;
};

const activeRefreshes = new Map<string, ActiveRefresh>();
const activeCacheReads = new Map<string, Promise<string | null>>();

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
      await AsyncStorage.removeItem(key);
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
): Promise<void> {
  const key = getResourceCacheKey(userId, resource);
  const cached = await readCache(key, isValidData);
  if (!cached) {
    return;
  }

  const data = update(cached.data);
  if (!isValidData(data)) {
    console.warn(`Skipped invalid ${resource} cache update.`);
    return;
  }
  await writeCache(key, { ...cached, data });
}

export async function updateCachedResourceStrict<T>(
  userId: string,
  resource: string,
  isValidData: (value: unknown) => value is T,
  initialData: T,
  update: (current: T) => T,
): Promise<void> {
  const key = getResourceCacheKey(userId, resource);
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
    await AsyncStorage.setItem(key, JSON.stringify({ data, cachedAt }));
  } catch (error) {
    throw new Error(`Could not save the updated ${resource} cache.`, {
      cause: error,
    });
  }
}

export async function fetchResourceWithCache<T>({
  userId,
  resource,
  fetchFresh,
  isValidData,
  beforeFetch,
  onCachedData,
  onCacheMiss,
}: FetchResourceOptions<T>): Promise<ResourceData<T>> {
  const key = getResourceCacheKey(userId, resource);
  const cached = await readCache(key, isValidData);
  if (cached) {
    await onCachedData?.({ ...cached, source: 'cache' });
  } else {
    await onCacheMiss?.();
  }

  await beforeFetch;

  try {
    let activeRefresh = activeRefreshes.get(key);
    while (activeRefresh && activeRefresh.beforeFetch !== beforeFetch) {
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
      return { ...fresh, data: fresh.data, source: 'network' };
    }

    const pendingRefresh = (async () => {
      const value = await fetchFresh();
      if (!isValidData(value)) {
        throw new Error(`The ${resource} response was incomplete.`);
      }

      const cachedAt = new Date().toISOString();
      await writeCache(key, { data: value, cachedAt });
      return { data: value, cachedAt };
    })();
    activeRefreshes.set(key, { beforeFetch, promise: pendingRefresh });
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
    return { ...fresh, data: fresh.data, source: 'network' };
  } catch (networkError) {
    if (cached) {
      return { ...cached, source: 'cache' };
    }
    throw networkError;
  }
}
