import {
  REQUEST_TIMEOUT_MS,
  fetchWithTimeout,
  runSupabaseRequest,
  withRequestTimeout,
} from '../src/services/requestTimeout';
import { isNetworkFailure } from '../src/services/networkErrors';
import { createClient } from '@supabase/supabase-js';

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('a stalled query aborts even while the SDK is waiting for its token', async () => {
  let signal!: AbortSignal;
  const request = Object.assign(new Promise<never>(() => undefined), {
    abortSignal: (next: AbortSignal) => {
      signal = next;
      return new Promise(() => undefined);
    },
  });
  const pending = runSupabaseRequest(request).catch(error => error);
  await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
  const error = await pending;
  expect(signal.aborted).toBe(true);
  expect(error).toBeInstanceOf(TypeError);
  expect(isNetworkFailure(error)).toBe(true);
  expect(jest.getTimerCount()).toBe(0);
});

test.each([true, false])(
  'cleans the deadline after request success=%s',
  async succeeds => {
    const failure = new Error('permission denied');
    const request = succeeds
      ? Promise.resolve('saved')
      : Promise.reject(failure);
    const result = await withRequestTimeout(request).catch(error => error);
    expect(result).toBe(succeeds ? 'saved' : failure);
    expect(jest.getTimerCount()).toBe(0);
    expect(isNetworkFailure(failure)).toBe(false);
  },
);

test('ignores late completion of a timed-out request', async () => {
  let finish!: (value: string) => void;
  const onSuccess = jest.fn();
  const onFailure = jest.fn();
  const pending = withRequestTimeout(
    new Promise<string>(resolve => {
      finish = resolve;
    }),
  ).then(onSuccess, onFailure);
  await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
  finish('late server response');
  await pending;
  expect(onSuccess).not.toHaveBeenCalled();
  expect(onFailure).toHaveBeenCalledTimes(1);
});

test('the auth fetch transport aborts a stalled fetch and cleans its upstream listener', async () => {
  const upstream = new AbortController();
  const remove = jest.spyOn(upstream.signal, 'removeEventListener');
  let transportSignal!: AbortSignal;
  jest.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
    transportSignal = init!.signal!;
    return new Promise(() => undefined);
  });
  const pending = fetchWithTimeout('https://example.test/auth', {
    signal: upstream.signal,
  }).catch(error => error);
  await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
  expect(await pending).toMatchObject({ message: 'Network request timed out' });
  expect(transportSignal.aborted).toBe(true);
  expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
});

test('forwards caller cancellation to the fetch signal and removes the timer', async () => {
  const upstream = new AbortController();
  jest.spyOn(globalThis, 'fetch').mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init!.signal!.addEventListener('abort', () =>
          reject(new Error('Aborted')),
        );
      }),
  );
  const pending = fetchWithTimeout('https://example.test/rest', {
    signal: upstream.signal,
  }).catch(error => error);
  upstream.abort();
  expect(await pending).toMatchObject({ message: 'Aborted' });
  expect(jest.getTimerCount()).toBe(0);
});

test('the installed SDK cannot dispatch a timed-out single-row mutation after token acquisition finishes', async () => {
  let releaseToken!: (token: string) => void;
  const transport = jest
    .spyOn(globalThis, 'fetch')
    .mockReturnValue(new Promise(() => undefined));
  const client = createClient('https://example.test', 'test-public-key', {
    accessToken: () =>
      new Promise(resolve => {
        releaseToken = resolve;
      }),
    global: { fetch: fetchWithTimeout },
  });
  const saving = runSupabaseRequest(
    client.from('farms').insert({ id: 'stable-test-id' }).select('id').single(),
  ).catch(error => error);
  await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
  expect(await saving).toMatchObject({ message: 'Network request timed out' });
  releaseToken('test-access-token');
  await jest.advanceTimersByTimeAsync(0);
  expect(transport).not.toHaveBeenCalled();
  expect(jest.getTimerCount()).toBe(0);
});
