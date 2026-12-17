// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../config/api';
import type Order from '../types/order';
import useOutboxStore from '../store/outbox_store';
import printOrder from './print_order';
import printSlip from './print_slip';
import toast from './toast';
vi.mock('../config/api', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
vi.mock('../store/outbox_store', () => ({ default: { getState: vi.fn() } }));
vi.mock('./print_order', () => ({ default: vi.fn() }));
vi.mock('./toast', () => ({ default: { info: vi.fn(), success: vi.fn(), warning: vi.fn() } }));
const order = { _id: 'A1' } as Order;
const fetchMock = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  vi.mocked(useOutboxStore.getState).mockReturnValue({ online: true } as ReturnType<typeof useOutboxStore.getState>);
});
afterEach(() => { vi.useRealTimers(); expect(fetchMock).not.toHaveBeenCalled(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe('browser print routing', () => {
  it.each(['kitchen', 'receipt'] as const)('queues %s on the desktop', async kind => {
    vi.mocked(api.post).mockResolvedValue({ data: { queued: 1 } });
    await printSlip(order, kind);
    expect(api.post).toHaveBeenCalledWith('/print-jobs', { orderId: 'A1', kind, ...(kind === 'receipt' ? { layout: 'light' } : {}) });
    expect(toast.success).not.toHaveBeenCalled();
    expect(printOrder).not.toHaveBeenCalled();
  });
  it.each(['submitted', 'failed', 'pending'])('handles desktop status %s without automatic duplicates', async status => {
    vi.useFakeTimers();
    vi.mocked(api.post).mockResolvedValue({ data: { queued: 1, jobIds: ['job1'] } });
    vi.mocked(api.get).mockResolvedValue({ data: { status } });
    const printing = printSlip(order, 'receipt');
    await vi.runAllTimersAsync();
    await printing;
    expect(api.get).toHaveBeenCalledTimes(status === 'pending' ? 3 : 1);
    expect(toast.success).toHaveBeenCalledTimes(status === 'submitted' ? 1 : 0);
    expect(toast.warning).toHaveBeenCalledTimes(status === 'submitted' ? 0 : 1);
    expect(printOrder).not.toHaveBeenCalled();
  });
  it('falls back to browser only when the server explicitly reports no destination', async () => {
    vi.mocked(api.post).mockRejectedValue({ response: { status: 409 } });
    await printSlip(order, 'receipt');
    expect(printOrder).toHaveBeenCalledWith(order, 'receipt');
  });
  it('does not silently duplicate a job after a lost response', async () => {
    vi.mocked(api.post).mockRejectedValue(new Error('Network Error'));
    await printSlip(order, 'receipt');
    expect(toast.success).not.toHaveBeenCalled();
    expect(printOrder).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalled();
  });
  it.each(['kitchen', 'receipt'] as const)('prints saved %s in browser when app is offline', async kind => {
    vi.mocked(useOutboxStore.getState).mockReturnValue({ online: false } as ReturnType<typeof useOutboxStore.getState>);
    await printSlip(order, kind);
    expect(api.post).not.toHaveBeenCalled();
    expect(printOrder).toHaveBeenCalledExactlyOnceWith(order, kind);
    expect(toast.success).not.toHaveBeenCalled();
  });
  it('uses the browser dialog when navigator is offline even before app state updates', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await printSlip(order, 'receipt');
    expect(api.post).not.toHaveBeenCalled();
    expect(printOrder).toHaveBeenCalledExactlyOnceWith(order, 'receipt');
  });
  it('prints a pending offline payment without asking the server for an older invoice', async () => {
    const pending = { ...order, paymentPendingSync: true };
    await printSlip(pending, 'receipt');
    expect(api.post).not.toHaveBeenCalled();
    expect(printOrder).toHaveBeenCalledExactlyOnceWith(pending, 'receipt');
  });
  it('offers browser printing for unsynced orders without an HTTP request', async () => {
    const offline = { ...order, pendingSync: true };
    await printSlip(offline, 'kitchen');
    expect(api.post).not.toHaveBeenCalled();
    expect(printOrder).toHaveBeenCalledWith(offline, 'kitchen');
  });
});
