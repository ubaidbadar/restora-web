// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import OrdersPage from './index';
import useAuthStore from '../../store/auth_store';
import sampleMe from '../../test/sample_me';
import buttonVariants from '../../constants/button_variants';

vi.mock('./orders_board', () => ({ default: () => null }));
vi.mock('./order_history', () => ({ default: () => null }));
vi.mock('./orders_toolbar', () => ({ default: () => null }));
vi.mock('./remove_orders_panel', () => ({ default: () => <div role="dialog">Select orders to remove</div> }));

afterEach(cleanup);

function renderOrders(allowed: boolean) {
  const me = sampleMe();
  if (me.workplace) me.workplace.settings.orderActions = { removeOrders: true };
  if (!allowed && me.workplace) {
    me.workplace.permissions = me.workplace.permissions.filter(permission => permission !== 'orders:delete');
  }
  useAuthStore.getState().setMe(me);
  return render(<MemoryRouter><OrdersPage /></MemoryRouter>);
}

it('uses an accessible, icon-only danger action and opens the removal panel', () => {
  renderOrders(true);
  const action = screen.getByRole('button', { name: 'Remove orders' });
  expect(action.textContent).toBe('');
  for (const token of buttonVariants.danger.split(' ')) expect(action.classList.contains(token)).toBe(true);
  expect(action.classList.contains('size-control')).toBe(true);
  expect(screen.getByRole('button', { name: 'Filter' }).classList.contains('size-control')).toBe(true);
  expect(action.getAttribute('title')).toBe('Remove orders');
  fireEvent.click(action);
  expect(screen.getByRole('dialog')).toBeTruthy();
});

it('does not show removal by default', () => {
  useAuthStore.getState().setMe(sampleMe());
  render(<MemoryRouter><OrdersPage /></MemoryRouter>);
  expect(screen.queryByRole('button', { name: 'Remove orders' })).toBeNull();
});

it('does not show the removal action without the permission', () => {
  renderOrders(false);
  expect(screen.queryByRole('button', { name: 'Remove orders' })).toBeNull();
  expect(screen.getByRole('link', { name: 'New order' })).toBeTruthy();
});
