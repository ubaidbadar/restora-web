// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../config/api';
import type Order from '../types/order';
import printOrder from './print_order';
import printSlip from './print_slip';
import toast from './toast';
vi.mock('../config/api', () => ({ default: { post: vi.fn() } }));
vi.mock('./print_order', () => ({ default: vi.fn() }));
vi.mock('./toast', () => ({ default: { success: vi.fn(), warning: vi.fn() } }));
const order = { _id: 'A1' } as Order;
const fetchMock = vi.fn();
beforeEach(() => { vi.resetAllMocks(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { expect(fetchMock).not.toHaveBeenCalled(); vi.unstubAllGlobals(); });
describe('browser print routing', () => {
  it.each(['kitchen', 'receipt'] as const)('queues %s on the desktop', async kind => {
    vi.mocked(api.post).mockResolvedValue({ data: { queued: 1 } });
    await printSlip(order, kind);
    expect(api.post).toHaveBeenCalledWith('/print-jobs', { orderId: 'A1', kind });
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
    expect(printOrder).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalled();
  });
  it('offers browser printing for unsynced orders without an HTTP request', async () => {
    const offline = { ...order, pendingSync: true };
    await printSlip(offline, 'kitchen');
    expect(api.post).not.toHaveBeenCalled();
    expect(printOrder).toHaveBeenCalledWith(offline, 'kitchen');
  });
});
