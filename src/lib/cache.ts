type Entry = { value: unknown; expiresAt: number };
const store = new Map<string, Entry>();

export const cache = {
  async wrap<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    const hit = store.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.value as T;

    const value = await loader();
    store.set(key, { value, expiresAt: Date.now() + ttlMs });
    return value;
  },

  delete(key: string) {
    store.delete(key);
  },

  clear() {
    store.clear();
  },
};
