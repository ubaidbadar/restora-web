// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import type Order from '../types/order';
import printOnThisPc from './print_on_this_pc';
afterEach(() => vi.unstubAllGlobals());
it('never contacts a localhost agent for any browser print', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  for (const kind of ['kitchen', 'receipt'] as const) {
    expect(await printOnThisPc({ _id: 'offline' } as Order, kind, 'automatic')).toBe(false);
    expect(await printOnThisPc({ _id: 'saved' } as Order, kind)).toBe(false);
  }
  expect(fetch).not.toHaveBeenCalled();
});
