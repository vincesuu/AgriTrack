const pendingWrites = new Map<string, Promise<unknown>>();

// Serialize read/modify/write transactions, without holding a lock over network IO.
export function withStorageLock<T>(
  key: string,
  action: () => Promise<T>,
): Promise<T> {
  const previous = pendingWrites.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(action);
  pendingWrites.set(key, next);
  const cleanup = () => {
    if (pendingWrites.get(key) === next) {
      pendingWrites.delete(key);
    }
  };
  next.then(cleanup, cleanup);
  return next;
}
