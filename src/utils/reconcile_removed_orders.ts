import getCache from '../store/get_cache';
import useOrderAlertStore from '../store/order_alert_store';

/** Remove tombstones locally and invalidate financial summaries that need the server's numbers. */
export default function reconcileRemovedOrders(ids: string[], scopeKey = getCache.keyOf('/orders')) {
  getCache.reconcileRemovedOrders(ids, scopeKey);
  if (scopeKey === getCache.keyOf('/orders')) ids.forEach(id => useOrderAlertStore.getState().seen(id));
}
