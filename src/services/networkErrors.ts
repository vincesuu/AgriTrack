const NETWORK_ERROR_PATTERN =
  /network request failed|failed to fetch|network error|load failed|connection (?:lost|refused|reset)|internet connection|offline|timed? ?out|econn(?:refused|reset|aborted)|enotfound/i;

const WRAPPED_REACT_NATIVE_FETCH_FAILURE =
  /(?:^|:\s*)TypeError:\s*Network request failed\s*$/i;

type ErrorDetails = {
  name?: unknown;
  message?: unknown;
  status?: unknown;
  code?: unknown;
  cause?: unknown;
};

function isNetworkFailureDetails(
  error: unknown,
  visited: Set<object>,
): boolean {
  if (typeof error !== 'object' || error === null || visited.has(error)) {
    return false;
  }
  visited.add(error);

  const candidate = error as ErrorDetails;
  const status = candidate.status;
  if (typeof status === 'number') {
    if (status === 0 || [502, 503, 504].includes(status)) {
      return true;
    }
    if (status >= 400) {
      return false;
    }
  }
  if (
    typeof candidate.code === 'string' &&
    /^[0-9A-Z]{5}$/i.test(candidate.code)
  ) {
    return false;
  }

  const message =
    typeof candidate.message === 'string' ? candidate.message.trim() : '';
  if (
    (candidate.name === 'TypeError' ||
      candidate.name === 'NetworkError' ||
      candidate.name === 'FetchError') &&
    NETWORK_ERROR_PATTERN.test(message)
  ) {
    return true;
  }
  if (WRAPPED_REACT_NATIVE_FETCH_FAILURE.test(message)) {
    return true;
  }

  return isNetworkFailureDetails(candidate.cause, visited);
}

export function isNetworkFailure(error: unknown): boolean {
  return isNetworkFailureDetails(error, new Set<object>());
}
