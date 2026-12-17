// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import api from '../../config/api';
import OnlineOrdering from './online_ordering';

vi.mock('../../config/api', () => ({ default: Object.assign(vi.fn(async () => ({ data: { online: null } })), { patch: vi.fn() }) }));
vi.mock('../../utils/offline_db', () => ({ default: { set: vi.fn() } }));
vi.mock('../../utils/toast', () => ({ default: { success: vi.fn() } }));
afterEach(cleanup);

it('publishes only the current branch and shows the server link after saving', async () => {
  const values = { pickup: true, delivery: false, fee: 0 };
  vi.mocked(api.patch).mockResolvedValue({ data: { online: { ...values, slug: 'test-branch' } } });
  render(<OnlineOrdering branch="Gulberg" />);
  expect(await screen.findByText('Ordering is off')).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Manage ordering' }));
  fireEvent.click(await screen.findByRole('switch', { name: 'Allow pickup' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/settings/online-ordering', values));
  expect((await screen.findByRole('link')).getAttribute('href')).toMatch(/\/order\/test-branch$/);
});
