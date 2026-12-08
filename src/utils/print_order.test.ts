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
  it('reserves extra clearance only for a paid stamp and preserves divider spacing', () => {
    const paid = new DOMParser().parseFromString(buildPrintHtml(order, 'receipt'), 'text/html');
    const unpaid = new DOMParser().parseFromString(buildPrintHtml({ ...order, paymentStatus: 'unpaid', paymentMethod: undefined }, 'receipt'), 'text/html');
    expect(paid.querySelector('.totals-breakdown.has-stamp .stamp')).not.toBeNull();
    expect(unpaid.querySelector('.totals-breakdown.has-stamp')).toBeNull();
    expect(paid.querySelector('style')?.textContent).toContain('padding: 2.8mm 1.75mm 3.1mm;');
    expect(paid.querySelector('style')?.textContent).toContain('--divider-gap: 1.5mm;');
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
