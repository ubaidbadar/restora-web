// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { getBrowserPaperWidth, setBrowserPaperWidth } from './browser_paper_width';
import printOrder from './print_order';
import type Order from '../types/order';

afterEach(() => { localStorage.clear(); document.body.replaceChildren(); });

it.each(['58', '80'] as const)('uses the %s mm roll and a measured page length', async width => {
  expect(getBrowserPaperWidth()).toBe('80');
  setBrowserPaperWidth(width);
  const order = { dailyToken: 3, type: 'takeaway', createdAt: '2026-12-09T12:00:00Z', items: [] } as unknown as Order;
  printOrder(order, 'kitchen');
  const frame = document.querySelector('iframe')!;
  const doc = frame.contentDocument!;
  const win = frame.contentWindow!;
  expect(frame.style.width).toBe(width + 'mm');
  Object.defineProperty(doc, 'fonts', { value: { ready: Promise.resolve() } });
  // jsdom has no layout engine. A 96px receipt is 25.4mm.
  vi.spyOn(doc.body, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 180, 96));
  const print = vi.spyOn(win, 'print').mockImplementation(() => {});
  frame.dispatchEvent(new Event('load'));
  await vi.waitFor(() => expect(print).toHaveBeenCalledTimes(1));
  expect(doc.head.textContent).toContain('@page { size: ' + width + 'mm 25.9mm;');
  expect(frame.style.height).toBe('25.9mm');
  expect(doc.getElementById('restora-print-page')?.textContent).toContain('body { margin:0; }');
  win.dispatchEvent(new Event('afterprint'));
  expect(document.querySelector('iframe')).toBeNull();
});
