import type { AxiosRequestConfig } from 'axios';
import offlineDb from '../utils/offline_db';
import useAuthStore from './auth_store';

// What each address last answered, so a screen opened again (or opened offline) shows it at once.
const entries = new Map<string, unknown>();
const removedByScope = new Map<string, Set<string>>();
const scopeOf = (key: string) => JSON.stringify(JSON.parse(key).slice(0, 3));
const listeners = new Set<(key: string, invalidated?: boolean) => void>();
let saveTimer = 0;

/**
 * `useGet`'s answers, kept in memory and on this device. Code outside a screen (the outbox sync) changes an entry with
 * `set`, and every screen showing it updates.
 */
const getCache = {
  /** One entry per person, restaurant, branch, address and params: nothing shows across sign-ins or branches. */
  keyOf(url: string, options: AxiosRequestConfig = {}) {
    const me = useAuthStore.getState().me;
    return JSON.stringify([me?.user?.id, me?.workplace?.restaurant._id, me?.workplace?.branch?._id, options.baseURL, options.url ?? url, options.params]);
  },
  get: (key: string) => entries.get(key),
  set(key: string, value: unknown) {
    const removed = removedByScope.get(scopeOf(key));
    const url = JSON.parse(key)[4] as string;
    if (removed?.size && Array.isArray(value) && url === '/orders') value = value.filter(order => !removed.has(order._id));
    if (removed?.size && Array.isArray(value) && url === '/tables/floor') value = value.map(table => ({
      ...table, orders: table.orders.filter((order: { _id: string }) => !removed.has(order._id)),
    }));
    entries.set(key, value);
    listeners.forEach((listener) => listener(key));
    // Saved on the device a moment later, once for a burst of changes.
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => void offlineDb.set('get-cache', [...entries]), 500);
  },
  /** Changes one entry from outside a screen, e.g. a synced order replacing its offline copy. */
  update<T>(key: string, updater: (current: T | undefined) => T | undefined) {
    getCache.set(key, updater(entries.get(key) as T | undefined));
  },
  subscribe(listener: (key: string, invalidated?: boolean) => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  /** Removes voided orders from saved lists; derived totals must be fetched again. */
  reconcileRemovedOrders(ids: string[], scopeKey: string): void {
    const removed = new Set(ids);
    const scope = scopeOf(scopeKey);
    const known = removedByScope.get(scope) ?? new Set<string>();
    ids.forEach(id => known.add(id));
    removedByScope.set(scope, known);
    const matchesScope = (key: string) => scopeOf(key) === scope;
    for (const [key, data] of entries) {
      if (!matchesScope(key)) continue;
      const url = JSON.parse(key)[4] as string;
      if (url === '/orders' && Array.isArray(data)) {
        getCache.set(key, data.filter(order => !removed.has(order._id)));
      } else if (url === '/tables/floor' && Array.isArray(data)) {
        getCache.set(key, data.map(table => ({ ...table, orders: table.orders.filter((order: { _id: string }) => !removed.has(order._id)) })));
      } else if (url === '/orders/history' || url === '/dashboard' || url.startsWith('/customers') || url.startsWith('/khata') || ids.some(id => url === '/orders/' + id)) {
        entries.delete(key);
        listeners.forEach(listener => listener(key, true));
      }
    }
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => void offlineDb.set('get-cache', [...entries]), 500);
  },
  /** Loads what was saved on the device, before the app first renders. */
  async load() {
    const saved = await offlineDb.get<[string, unknown][]>('get-cache');
    saved?.forEach(([key, value]) => entries.set(key, value));
  },
  /** Forgets everything (signing out): the next person on this device sees none of it. */
  clear() {
    entries.clear();
    removedByScope.clear();
    void offlineDb.set('get-cache', []);
  },
};

export default getCache;
