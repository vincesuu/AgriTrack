import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchResourceWithCache,
  getResourceCacheKey,
} from '../src/services/cacheService';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string');

describe('fetchResourceWithCache', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns fresh data and stores it with a refresh timestamp', async () => {
    const result = await fetchResourceWithCache({
      userId: 'user-a',
      resource: 'farms',
      fetchFresh: async () => ['Farm A'],
      isValidData: isStringArray,
    });

    expect(result.data).toEqual(['Farm A']);
    expect(result.source).toBe('network');
    expect(Number.isFinite(Date.parse(result.cachedAt))).toBe(true);
    await expect(
      AsyncStorage.getItem(getResourceCacheKey('user-a', 'farms')),
    ).resolves.toContain('"Farm A"');
  });

  it('returns cached data when the request fails', async () => {
    await AsyncStorage.setItem(
      getResourceCacheKey('user-a', 'farms'),
      JSON.stringify({ data: ['Saved farm'], cachedAt: '2026-10-01T00:00:00.000Z' }),
    );

    const result = await fetchResourceWithCache({
      userId: 'user-a',
      resource: 'farms',
      fetchFresh: async () => {
        throw new Error('Network unavailable');
      },
      isValidData: isStringArray,
    });

    expect(result).toEqual({
      data: ['Saved farm'],
      source: 'cache',
      cachedAt: '2026-10-01T00:00:00.000Z',
    });
  });

  it('throws the request error when there is no cache', async () => {
    const requestError = new Error('Network unavailable');
    await expect(
      fetchResourceWithCache({
        userId: 'user-a',
        resource: 'farms',
        fetchFresh: async () => {
          throw requestError;
        },
        isValidData: isStringArray,
      }),
    ).rejects.toBe(requestError);
  });

  it('ignores malformed cache and propagates the request error', async () => {
    await AsyncStorage.setItem(
      getResourceCacheKey('user-a', 'farms'),
      '{invalid json',
    );

    await expect(
      fetchResourceWithCache({
        userId: 'user-a',
        resource: 'farms',
        fetchFresh: async () => {
          throw new Error('Network unavailable');
        },
        isValidData: isStringArray,
      }),
    ).rejects.toThrow('Network unavailable');
    await expect(
      AsyncStorage.getItem(getResourceCacheKey('user-a', 'farms')),
    ).resolves.toBeNull();
  });

  it('does not return one user’s cache to another user', async () => {
    await AsyncStorage.setItem(
      getResourceCacheKey('user-a', 'farms'),
      JSON.stringify({ data: ['User A farm'], cachedAt: '2026-10-01T00:00:00.000Z' }),
    );

    await expect(
      fetchResourceWithCache({
        userId: 'user-b',
        resource: 'farms',
        fetchFresh: async () => {
          throw new Error('Network unavailable');
        },
        isValidData: isStringArray,
      }),
    ).rejects.toThrow('Network unavailable');
  });

  it('replaces an older cached copy after a successful refresh', async () => {
    await AsyncStorage.setItem(
      getResourceCacheKey('user-a', 'farms'),
      JSON.stringify({ data: ['Old farm'], cachedAt: '2026-10-01T00:00:00.000Z' }),
    );

    const result = await fetchResourceWithCache({
      userId: 'user-a',
      resource: 'farms',
      fetchFresh: async () => ['Updated farm'],
      isValidData: isStringArray,
    });

    expect(result.source).toBe('network');
    expect(result.data).toEqual(['Updated farm']);
    await expect(
      AsyncStorage.getItem(getResourceCacheKey('user-a', 'farms')),
    ).resolves.toContain('"Updated farm"');

    const offlineResult = await fetchResourceWithCache({
      userId: 'user-a',
      resource: 'farms',
      fetchFresh: async () => {
        throw new Error('Network unavailable');
      },
      isValidData: isStringArray,
    });
    expect(offlineResult.data).toEqual(['Updated farm']);
    expect(offlineResult.source).toBe('cache');
  });

  it('delivers saved data before waiting for background sync and network refresh', async () => {
    await AsyncStorage.setItem(
      getResourceCacheKey('user-a', 'farms'),
      JSON.stringify({
        data: ['Saved farm'],
        cachedAt: '2026-10-01T00:00:00.000Z',
      }),
    );
    let finishSync!: () => void;
    const beforeNetwork = new Promise<void>(resolve => {
      finishSync = resolve;
    });
    const onCachedData = jest.fn();
    const fetchFresh = jest.fn(async () => ['Updated farm']);

    const resultPromise = fetchResourceWithCache({
      userId: 'user-a',
      resource: 'farms',
      fetchFresh,
      isValidData: isStringArray,
      beforeFetch: beforeNetwork,
      onCachedData,
    });

    await new Promise<void>(resolve => setTimeout(resolve, 0));
    expect(onCachedData).toHaveBeenCalledWith({
      data: ['Saved farm'],
      source: 'cache',
      cachedAt: '2026-10-01T00:00:00.000Z',
    });
    expect(fetchFresh).not.toHaveBeenCalled();

    finishSync();
    await expect(resultPromise).resolves.toMatchObject({
      data: ['Updated farm'],
      source: 'network',
    });
  });

  it('shares an in-flight refresh for the same user and resource', async () => {
    const getItemSpy = jest.spyOn(AsyncStorage, 'getItem');
    let finishSync!: () => void;
    const beforeNetwork = new Promise<void>(resolve => {
      finishSync = resolve;
    });
    const fetchFresh = jest.fn(async () => ['Farm']);
    const options = {
      userId: 'user-a',
      resource: 'farms',
      fetchFresh,
      isValidData: isStringArray,
      beforeFetch: beforeNetwork,
    };

    const firstRequest = fetchResourceWithCache(options);
    const secondRequest = fetchResourceWithCache(options);
    finishSync();

    const results = await Promise.all([firstRequest, secondRequest]);
    expect(fetchFresh).toHaveBeenCalledTimes(1);
    expect(getItemSpy).toHaveBeenCalledTimes(1);
    expect(results.map(result => result.data)).toEqual([['Farm'], ['Farm']]);
  });
});
