// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import useAuthStore from '../store/auth_store';
import sampleMe from '../test/sample_me';
import type Order from '../types/order';
import { buildPrintHtml } from './print_order';

const order = { _id: 'qa', dailyToken: 9, type: 'takeaway', items: [{ itemId: 'd1', name: 'Karahi', qty: 1, price: 999 }], subtotal: 999, total: 999, tax: 0, taxRate: 0, paymentStatus: 'paid', paymentMethod: 'cash', createdAt: '2026-12-07T12:00:00Z', verificationCode: 'AbCdEf0123456789_-abcd' } as Order;
describe('compact receipt', () => {
  it('prints the paid part and remaining Khata separately without a paid stamp', () => {
    useAuthStore.getState().setMe(sampleMe());
    const partial: Order = { ...order, paymentStatus: 'khata', payments: [{ method: 'cash', amount: 500 }, { method: 'khata', amount: 499 }] };
    for (const width of [32, 48] as const) {
      const doc = new DOMParser().parseFromString(buildPrintHtml(partial, 'receipt', width), 'text/html');
      expect(doc.body.textContent).toContain('CashRs 500');
      expect(doc.body.textContent).toContain('Khata balanceRs 499');
      expect(doc.querySelector('.paid-stamp-title')).toBeNull();
    }
  });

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
    const breakdown = paid.querySelector('.totals-section')!;
    expect(breakdown.querySelector('.paid-stamp-title')?.textContent).toBe('PAID');
    expect(breakdown.querySelector('.paid-stamp-method')?.textContent).toBe('CASH');
    breakdown.querySelector('.paid-stamp-overlay')!.remove();
    expect(breakdown.outerHTML.replace(/\s+/g, ' ')).toBe(unpaid.querySelector('.totals-section')!.outerHTML.replace(/\s+/g, ' '));
    const css = paid.querySelector('style')?.textContent ?? '';
    expect(css).toMatch(/\.paid-stamp-overlay\s*\{\s*position: absolute/);
    expect(css).toContain('rotate(-12deg)');
    expect(css).toContain('padding: 3.5mm;');
    expect(css).toContain('padding: 6mm 3.5mm;');
    expect(css).not.toContain('fonts.googleapis.com');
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
    expect(light.querySelector('.meta-primary')?.textContent).toContain('#9');
    expect(light.querySelector('.verify-info')?.textContent).toContain('Scan to verify this invoice');
    expect(professional.body.classList.contains('professional')).toBe(true);
    expect(Array.from(professional.querySelectorAll('.meta-label'), part => part.textContent)).toEqual(['INVOICE', 'DATE', 'ORDER', 'TIME']);
    expect(professional.querySelector('.verify-info')?.textContent).toContain('Scan to verify this invoice');
    expect(professional.querySelector('.total-row')?.textContent).toContain('TOTAL');
    expect(professional.querySelector('.footer')?.textContent).toContain('Powered by Restora');
  });

  it('leaves ordinary unpaid invoices unmarked', () => {
    const html = buildPrintHtml({ ...order, paymentStatus: 'unpaid', paymentMethod: undefined }, 'receipt');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelector('.paid-stamp-overlay')).toBeNull();
    expect(doc.body.textContent).not.toMatch(/\bUNPAID\b/);
  });
  it('suppresses paid stamp on unsynced or cancelled receipts', () => {
    for (const update of [{ pendingSync: true }, { paymentPendingSync: true }, { status: 'cancelled' as const }]) {
      expect(buildPrintHtml({ ...order, ...update }, 'receipt')).not.toContain('<div class="paid-stamp-overlay"');
    }
  });
});

describe.each(['light', 'professional'] as const)('%s served by', layout => {
  it.each([32, 48] as const)('keeps the staff name in order details and out of the footer at width %i', width => {
    const staff = '  A & B <Shift>  ';
    const render = (takenBy?: string) => new DOMParser().parseFromString(
      buildPrintHtml({ ...order, takenBy }, 'receipt', width, { layout }), 'text/html',
    );
    const doc = render(staff);
    expect(doc.querySelector('.meta-section')?.textContent).toContain('Served by' + staff.trim());
    expect(doc.querySelector('.footer')?.textContent).not.toContain('Served by');
    expect(doc.querySelector('.print-meta')?.textContent).toMatch(layout === 'light'
      ? /^\d{1,2}:\d{2} [AP]M · Restora$/
      : /^Printed \d{1,2}:\d{2} [AP]MPowered by Restora$/);
    for (const blank of [undefined, '   ']) expect(render(blank).body.textContent).not.toContain('Served by');
    expect(buildPrintHtml({ ...order, takenBy: staff }, 'kitchen')).not.toContain('Served by');
  });
});
