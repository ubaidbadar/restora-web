// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import api from '../../config/api';
import getCache from '../../store/get_cache';
import useAuthStore from '../../store/auth_store';
import sampleMe from '../../test/sample_me';
import RemoveOrdersPanel from './remove_orders_panel';

vi.mock('../../config/api', () => ({ default: Object.assign(vi.fn(), { post: vi.fn() }) }));
vi.mock('../../utils/offline_db', () => ({ default: { get: vi.fn(async () => undefined), set: vi.fn(async () => undefined), clear: vi.fn(async () => undefined) } }));
vi.mock('../../utils/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const ids = ['000000000000000000000001', '000000000000000000000002'];
const params = { from: '2026-12-17', to: '2026-12-17' };
const rows = ids.map((_id, i) => ({ _id, dailyToken: i + 1, paymentStatus: i ? 'khata' : 'paid',
  status: 'completed', total: 100, dayKey: params.from, customer: { name: 'Customer' } }));

beforeEach(() => {
  useAuthStore.getState().setMe(sampleMe());
  vi.mocked(api).mockResolvedValue({ data: { orders: rows, next: null } });
  vi.mocked(api.post).mockResolvedValue({ data: { ids, removedCount: 2 } });
  getCache.set(getCache.keyOf('/orders'), rows);
});
afterEach(() => { cleanup(); getCache.clear(); vi.clearAllMocks(); });

it('requires explicit review and reason, removes a selected batch, and prunes the cached board', async () => {
  const close = vi.fn();
  render(<RemoveOrdersPanel state="active" open={vi.fn()} close={close} params={params} />);
  await screen.findByRole('checkbox', { name: /#1/ });
  fireEvent.click(screen.getByRole('button', { name: 'Select loaded (max 100)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Review removal (2)' }));
  expect(api.post).not.toHaveBeenCalled();
  expect((screen.getByRole('button', { name: 'Remove 2 order(s)' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByPlaceholderText('Why are you removing these orders?'), { target: { value: 'Duplicate orders' } });
  fireEvent.click(screen.getByRole('button', { name: 'Remove 2 order(s)' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/orders/remove', { ids, reason: 'Duplicate orders' }));
  expect(close).toHaveBeenCalled();
  expect(getCache.get(getCache.keyOf('/orders'))).toEqual([]);
});

it('allows one order to be selected without affecting another', async () => {
  render(<RemoveOrdersPanel state="active" open={vi.fn()} close={vi.fn()} params={params} />);
  fireEvent.click(await screen.findByRole('checkbox', { name: /#2/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Review removal (1)' }));
  expect(screen.getByRole('button', { name: 'Remove 1 order(s)' })).toBeTruthy();
  expect(api.post).not.toHaveBeenCalled();
});
