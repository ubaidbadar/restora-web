import { getReceiptLayout } from './browser_paper_width';
import api from '../config/api';
import type Order from '../types/order';
import useOutboxStore from '../store/outbox_store';
import printOrder from './print_order';
import toast from './toast';

/** Online slips use the desktop queue; offline slips use the browser's print dialog. */
export default async function printSlip(order: Order, kind: 'kitchen' | 'receipt') {
  if (order.pendingSync || order.paymentPendingSync) {
    printOrder(order, kind);
    return;
  }
  const browserReprint = kind === 'kitchen' ? { ...order, dailyToken: String(order.dailyToken) + ' REPRINT' } : order;
  if (!navigator.onLine || !useOutboxStore.getState().online) {
    printOrder(browserReprint, kind);
    return;
  }
  let accepted = false;
  try {
    const layout = kind === 'receipt' ? { layout: getReceiptLayout() } : {};
    const { data } = await api.post<{ queued: number; jobIds?: string[] }>('/print-jobs', { orderId: order._id, kind, ...layout });
    if (data.queued > 0) {
      accepted = true;
      toast.info('Queued · Waiting for Restora PC');
      if (!data.jobIds?.length) {
        toast.warning('Desktop confirmation unavailable. Check the printer before reprinting.');
        return;
      }
      for (const delay of [2500, 3500, 5000]) {
        await new Promise(resolve => setTimeout(resolve, delay));
        const result = await api.get<{ status: string }>('/print-jobs/status', {
          params: { ids: data.jobIds.join(',') }, timeout: 4000,
        });
        if (result.data.status === 'submitted') {
          toast.success('Submitted to Windows. Check printer output.');
          return;
        }
        if (result.data.status === 'failed') break;
      }
      toast.warning('Desktop printing unconfirmed. Check the printer first to avoid a duplicate.', {
        label: 'Print in browser', onClick: () => printOrder(browserReprint, kind),
      });
      return;
    }
    printOrder(browserReprint, kind);
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (!accepted && status === 409) {
      toast.warning('No online desktop printer available. Opening browser printing.');
      printOrder(browserReprint, kind);
      return;
    }
    // A lost HTTP response can mean the job WAS queued. Do not automatically print twice.
    toast.warning('Could not confirm whether the desktop received this slip. Check the printer before reprinting.', {
      label: 'Print in browser', onClick: () => printOrder(browserReprint, kind),
    });
  }
}
