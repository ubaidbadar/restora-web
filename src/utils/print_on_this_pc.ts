import type Order from '../types/order';

/** A browser cannot invoke Windows printing. Online orders are routed by
 * the backend, and offline orders enter the server queue after syncing. */
const printOnThisPc: (order: Order, kind: 'kitchen' | 'receipt', key?: string) => Promise<boolean> = async () => false;

export default printOnThisPc;
