interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const globalCache = globalThis as unknown as {
  __propwiseCache?: Map<string, CacheEntry<unknown>>;
};

const store = globalCache.__propwiseCache ?? new Map<string, CacheEntry<unknown>>();
if (!globalCache.__propwiseCache) {
  globalCache.__propwiseCache = store;
}

export function getCached<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs = 15000): void {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
