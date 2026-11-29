/**
 * `localStorage` that never throws. Merely touching `window.localStorage` throws a
 * SecurityError when the browser blocks site data (Chrome/Edge "block cookies", some
 * embedded webviews), and older Safari private windows throw QuotaExceededError on every
 * write. In those cases values live in memory instead, so sign-in still works for the
 * open tab; it just doesn't survive a reload.
 */
const memory = new Map<string, string>();

function backing(): Storage | null {
  try {
    const store = window.localStorage;
    const probe = '__mp_probe__';
    store.setItem(probe, probe);
    store.removeItem(probe);
    return store;
  } catch {
    return null;
  }
}

const store = backing();

export const storage = {
  get(key: string): string | null {
    try {
      // Memory only holds values that couldn't be persisted.
      return store?.getItem(key) ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key: string, value: string): void {
    try {
      if (!store) throw new Error('no storage');
      store.setItem(key, value);
      memory.delete(key);
    } catch {
      // Quota exceeded or storage blocked: keep it in memory and drop any stale copy.
      memory.set(key, value);
      try {
        store?.removeItem(key);
      } catch {
        // Storage is unusable; memory alone will do.
      }
    }
  },
  remove(key: string): void {
    memory.delete(key);
    try {
      store?.removeItem(key);
    } catch {
      // Nothing to clean up.
    }
  },
};
