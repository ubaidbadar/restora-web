import api from '../config/api';
import type Order from '../types/order';
import printOrder from './print_order';
import toast from './toast';

/** The browser uses the server's desktop queue, never a local print agent. */
export default async function printSlip(order: Order, kind: 'kitchen' | 'receipt') {
  if (order.pendingSync) {
    printOrder(order, kind);
    return;
  }
  try {
    const { data } = await api.post<{ queued: number }>('/print-jobs', { orderId: order._id, kind });
    if (data.queued > 0) {
      toast.success('Print job queued for Restora PC');
      return;
    }
    printOrder(order, kind);
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 409) {
      printOrder(order, kind);
      return;
    }
    // A lost HTTP response can mean the job WAS queued. Do not automatically print twice.
    toast.warning('Could not confirm whether the desktop received this slip. Check the printer before reprinting.', {
      label: 'Print in browser', onClick: () => printOrder(order, kind),
    });
  }
}
