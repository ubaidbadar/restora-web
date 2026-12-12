// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import useAuthStore from '../store/auth_store';
import sampleMe from '../test/sample_me';
import type Order from '../types/order';
import { buildPrintHtml } from './print_order';

const order = { _id: 'qa', dailyToken: 9, type: 'takeaway', items: [{ itemId: 'd1', name: 'Karahi', qty: 1, price: 999 }], subtotal: 999, total: 999, tax: 0, taxRate: 0, paymentStatus: 'paid', paymentMethod: 'cash', createdAt: '2026-12-07T12:00:00Z', verificationCode: 'AbCdEf0123456789_-abcd' } as Order;
describe('compact receipt', () => {
  it('prints QR only when explicitly enabled and never on kitchen slips', () => {
    for (const enabled of [undefined, false, true]) {
      const me = sampleMe();
      me.workplace!.settings.receipt = { showVerificationQr: enabled };
      useAuthStore.getState().setMe(me);
      const html = buildPrintHtml(order, 'receipt');
      expect(html.includes('aria-label="Invoice verification QR code"')).toBe(enabled === true);
      expect(buildPrintHtml(order, 'kitchen')).not.toContain('aria-label="Invoice verification QR code"');
    }
  });
  it('keeps the paid stamp out of normal layout and preserves divider spacing', () => {
    const paid = new DOMParser().parseFromString(buildPrintHtml(order, 'receipt'), 'text/html');
    const unpaid = new DOMParser().parseFromString(buildPrintHtml({ ...order, paymentStatus: 'unpaid' }, 'receipt'), 'text/html');
    const breakdown = paid.querySelector('.totals-breakdown')!;
    expect(breakdown.querySelector('.stamp b')?.textContent).toBe('PAID');
    expect(breakdown.querySelector('.stamp span')?.textContent).toBe('CASH');
    breakdown.querySelector('.stamp')!.remove();
    expect(breakdown.outerHTML.replace(/\s+/g, ' ')).toBe(unpaid.querySelector('.totals-breakdown')!.outerHTML.replace(/\s+/g, ' '));
    const css = paid.querySelector('style')?.textContent ?? '';
    expect(css).not.toContain('min-height:');
    expect(css).toContain('.stamp { position: absolute;');
    expect(css).toContain('gap: calc(8 * var(--u)); text-align: left;');
    expect(css).toContain('--divider-gap: calc(12 * var(--u));');
    expect(css).toContain('padding: calc(16 * var(--u));');
    expect(css).toContain('gap: calc(6 * var(--u));');
    expect(css).toContain('padding: calc(36 * var(--u)) calc(24 * var(--u));');
    expect(css).toContain('border-radius: 0; opacity: .45;');
    expect(css).toContain('font-weight: 500;');
    expect(css).toContain('--dash: calc(5 * var(--u));');
  });
  it('renders both approved invoice layouts from the same receipt data', () => {
    const light = new DOMParser().parseFromString(
      buildPrintHtml(order, 'receipt', 48, { layout: 'light', showVerificationQr: true }),
      'text/html',
    );
    const professional = new DOMParser().parseFromString(
      buildPrintHtml(order, 'receipt', 48, { layout: 'professional', showVerificationQr: true }),
      'text/html',
    );
    expect(light.body.classList.contains('light')).toBe(true);
    expect(light.querySelector('.order-details .token')?.textContent).toContain('#9');
    expect(light.querySelector('.verification-copy')?.textContent).toContain('Scan to verify this invoice');
    expect(professional.body.classList.contains('professional')).toBe(true);
    expect(Array.from(professional.querySelectorAll('.meta-label'), part => part.textContent)).toEqual(['INVOICE', 'DATE', 'ORDER', 'TIME']);
    expect(professional.querySelector('.verification-copy')?.textContent).toContain('Scan to verify this invoice');
    expect(professional.querySelector('.grand')?.textContent).toContain('TOTAL');
    expect(professional.querySelector('.footer')?.textContent).toContain('Powered by Restora');
  });

  it('leaves ordinary unpaid invoices unmarked', () => {
    const html = buildPrintHtml({ ...order, paymentStatus: 'unpaid', paymentMethod: undefined }, 'receipt');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelector('.stamp')).toBeNull();
    expect(doc.body.textContent).not.toMatch(/\bUNPAID\b/);
  });
  it('suppresses paid stamp on unsynced or cancelled receipts', () => {
    for (const update of [{ pendingSync: true }, { paymentPendingSync: true }, { status: 'cancelled' as const }]) {
      expect(buildPrintHtml({ ...order, ...update }, 'receipt')).not.toContain('<div class="stamp"');
    }
  });
});
