import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchResourceWithCache,
  getResourceCacheKey,
  updateCachedResourceStrict,
  updateCachedResource,
  getResourceRequestEpoch,
  invalidateAccountRequests,
} from '../src/services/cacheService';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string');

describe('fetchResourceWithCache', () => {
  it('starts a new refresh after re-authentication instead of joining an obsolete request', async () => {
    let finishOld!: (value: string[]) => void;
    const oldFetch = jest.fn(
      () =>
        new Promise<string[]>(resolve => {
          finishOld = resolve;
        }),
    );
    const options = {
      userId: 'user-a',
      resource: 're-auth',
      isValidData: isStringArray,
    };
    const old = fetchResourceWithCache({ ...options, fetchFresh: oldFetch });
    const settledOld = old.catch(error => error);
    while (!oldFetch.mock.calls.length) {
      await Promise.resolve();
    }
    invalidateAccountRequests();
    const fresh = jest.fn(async () => ['Current account record']);
    await expect(
      fetchResourceWithCache({ ...options, fetchFresh: fresh }),
    ).resolves.toMatchObject({ data: ['Current account record'] });
    finishOld(['Obsolete response']);
    await settledOld;
    await expect(
      AsyncStorage.getItem(getResourceCacheKey('user-a', 're-auth')),
    ).resolves.toContain('Current account record');
    expect(fresh).toHaveBeenCalledTimes(1);
  });
  it('does not cache another account response after an account switch during a read', async () => {
    const key = getResourceCacheKey('user-a', 'account-switch');
    let finish!: (value: string[]) => void;
    const fresh = jest.fn(
      () =>
        new Promise<string[]>(resolve => {
          finish = resolve;
        }),
    );
    const pending = fetchResourceWithCache({
      userId: 'user-a',
      resource: 'account-switch',
      fetchFresh: fresh,
      isValidData: isStringArray,
    });
    while (!fresh.mock.calls.length) {
      await Promise.resolve();
    }
    invalidateAccountRequests();
    finish(['User B private record']);
    await expect(pending).rejects.toThrow('account changed');
    await expect(AsyncStorage.getItem(key)).resolves.toBeNull();
  });

  it('stops a read whose account changed while its local session was being resolved', async () => {
    const requestEpoch = getResourceRequestEpoch();
    invalidateAccountRequests();
    const fresh = jest.fn(async () => ['Another account']);
    await expect(
      fetchResourceWithCache({
        userId: 'user-a',
        resource: 'account-switch',
        requestEpoch,
        fetchFresh: fresh,
        isValidData: isStringArray,
      }),
    ).rejects.toThrow('account changed');
    expect(fresh).not.toHaveBeenCalled();
  });
  it('preserves a first successful mutation when an older cold-cache read finishes', async () => {
    let resolveFresh!: (value: string[]) => void;
    const fetchFresh = jest.fn(
      () =>
        new Promise<string[]>(resolve => {
          resolveFresh = resolve;
        }),
    );
    const pending = fetchResourceWithCache({
      userId: 'user-a',
      resource: 'cold',
      fetchFresh,
      isValidData: isStringArray,
    });
    while (!fetchFresh.mock.calls.length) {
      await Promise.resolve();
    }
    await updateCachedResource(
      'user-a',
      'cold',
      isStringArray,
      rows => ['New record', ...rows],
      [],
    );
    resolveFresh([]);
    await expect(pending).resolves.toMatchObject({
      data: ['New record'],
      source: 'cache',
    });
  });

  it('does not delete a fresh cache when a stale malformed read completes later', async () => {
    const key = getResourceCacheKey('user-a', 'racy');
    let finishStaleRead!: (value: string) => void;
    const getItem = jest.spyOn(AsyncStorage, 'getItem');
    getItem.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finishStaleRead = resolve;
        }),
    );
    const pending = fetchResourceWithCache({
      userId: 'user-a',
      resource: 'racy',
      isValidData: isStringArray,
      fetchFresh: async () => {
        throw new Error('Offline');
      },
    });
    await updateCachedResourceStrict(
      'user-a',
      'racy',
      isStringArray,
      [],
      () => ['Fresh record'],
    );
    finishStaleRead('{bad json');
    await expect(pending).resolves.toMatchObject({ data: ['Fresh record'] });
    await expect(AsyncStorage.getItem(key)).resolves.toContain('Fresh record');
  });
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
      JSON.stringify({
        data: ['Saved farm'],
        cachedAt: '2026-10-01T00:00:00.000Z',
      }),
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
      JSON.stringify({
        data: ['User A farm'],
        cachedAt: '2026-10-01T00:00:00.000Z',
      }),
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
      JSON.stringify({
        data: ['Old farm'],
        cachedAt: '2026-10-01T00:00:00.000Z',
      }),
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

  it('shares a refresh across independently wrapped sync barriers', async () => {
    let finish!: (data: string[]) => void;
    const fetchFresh = jest.fn(
      () =>
        new Promise<string[]>(resolve => {
          finish = resolve;
        }),
    );
    const options = {
      userId: 'user-a',
      resource: 'farms',
      fetchFresh,
      isValidData: isStringArray,
    };
    const first = fetchResourceWithCache({
      ...options,
      beforeFetch: Promise.resolve().then(() => undefined),
    });
    const second = fetchResourceWithCache({
      ...options,
      beforeFetch: Promise.resolve().finally(() => undefined),
    });
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(fetchFresh).toHaveBeenCalledTimes(1);
    finish(['Farm']);
    await Promise.all([first, second]);
  });

  it('keeps both concurrent cache mutations', async () => {
    const update = (item: string) =>
      updateCachedResourceStrict(
        'user-a',
        'farms',
        isStringArray,
        [],
        current => [...current, item],
      );
    await Promise.all([update('Farm A'), update('Farm B')]);
    const cached = JSON.parse(
      (await AsyncStorage.getItem(getResourceCacheKey('user-a', 'farms')))!,
    );
    expect(cached.data).toEqual(['Farm A', 'Farm B']);
  });

  it('does not overwrite a mutation with an older network response', async () => {
    let finish!: (data: string[]) => void;
    const request = fetchResourceWithCache({
      userId: 'user-a',
      resource: 'farms',
      isValidData: isStringArray,
      fetchFresh: () =>
        new Promise<string[]>(resolve => {
          finish = resolve;
        }),
    });
    await new Promise<void>(resolve => setImmediate(resolve));
    await updateCachedResourceStrict(
      'user-a',
      'farms',
      isStringArray,
      [],
      () => ['New farm'],
    );
    finish(['Old farm']);
    expect((await request).data).toEqual(['New farm']);
    expect(
      JSON.parse(
        (await AsyncStorage.getItem(getResourceCacheKey('user-a', 'farms')))!,
      ).data,
    ).toEqual(['New farm']);
  });
});
