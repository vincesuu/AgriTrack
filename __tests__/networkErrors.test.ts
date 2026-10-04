import { isNetworkFailure } from '../src/services/networkErrors';

it('recognizes the Android React Native fetch TypeError', () => {
  expect(isNetworkFailure(new TypeError('Network request failed'))).toBe(true);
});

it('recognizes the canonical fetch failure in a wrapped Supabase error', () => {
  expect(
    isNetworkFailure({
      message: 'Could not create farm: TypeError: Network request failed',
    }),
  ).toBe(true);
  expect(
    isNetworkFailure(
      new Error('Farm request failed', {
        cause: new TypeError('Network request failed'),
      }),
    ),
  ).toBe(true);
});

it.each([
  new TypeError('Invalid farm input'),
  new TypeError('Cannot read properties of undefined'),
  new Error('Could not create farm: permission denied'),
])('does not classify unrelated errors as network failures', error => {
  expect(isNetworkFailure(error)).toBe(false);
});

it.each([
  { message: 'Row-level security rejected the insert', status: 403 },
  { message: 'Database operation failed', status: 500, code: 'XX000' },
  { message: 'Unique constraint violation', status: 409, code: '23505' },
])('does not classify Supabase server rejections as network failures', error => {
  expect(isNetworkFailure(error)).toBe(false);
});

it.each([
  new TypeError('Failed to fetch'),
  { name: 'NetworkError', message: 'Load failed' },
  { name: 'FetchError', message: 'ECONNRESET' },
  { status: 0, message: 'Request failed' },
  { status: 503, message: 'Service unavailable' },
])('continues to recognize existing connectivity failure cases', error => {
  expect(isNetworkFailure(error)).toBe(true);
});
