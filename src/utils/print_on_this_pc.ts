import type Order from '../types/order';

/** A browser cannot invoke the installed Windows print spooler. The online
 * order is queued by the backend; an offline order is queued after sync. */
export default async function printOnThisPc(_order: Order, _kind: 'kitchen' | 'receipt', _key?: string): Promise<boolean> {
  return false;
}
