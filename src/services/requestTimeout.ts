// Include SDK token refresh/lock waits in the deadline, not just fetch itself.
export const REQUEST_TIMEOUT_MS = 8000;

export function withRequestTimeout<T>(
  request: PromiseLike<T>,
  onTimeout?: () => void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      onTimeout?.();
      reject(new TypeError('Network request timed out'));
    }, REQUEST_TIMEOUT_MS);
    Promise.resolve(request).then(
      value => {
        clearTimeout(timer);
        resolve(value);
      },
      error => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function runSupabaseRequest<T>(
  request: PromiseLike<T> & {
    abortSignal?: (signal: AbortSignal) => PromiseLike<T>;
  },
): Promise<T> {
  const controller = new AbortController();
  return withRequestTimeout(
    request.abortSignal?.(controller.signal) ?? request,
    () => controller.abort(),
  );
}

export const fetchWithTimeout: typeof fetch = (input, init) => {
  const upstream = init?.signal;
  if (upstream?.aborted) {
    // Token acquisition may finish after the enclosing query timed out.
    const error = new Error('The request was aborted.');
    error.name = 'AbortError';
    return Promise.reject(error);
  }
  const controller = new AbortController();
  const abort = () => controller.abort();
  upstream?.addEventListener('abort', abort);
  return withRequestTimeout(
    fetch(input, { ...init, signal: controller.signal }),
    abort,
  ).finally(() => upstream?.removeEventListener('abort', abort));
};
