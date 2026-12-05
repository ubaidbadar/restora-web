import { describe, expect, it } from 'vitest';
import type { PrinterStatus } from '../../../types/print_agent';
import printerHealth from './printer_health';

const printer = { systemName: 'Windows Queue', present: true };
const now = 1_800_000_000_000;
const observation: PrinterStatus = { systemName: printer.systemName, checkedAt: now / 1000, state: 'ready' };

describe('Windows printer badges', () => {
  it.each([
    ['ready', 'Queue ready'],
    ['offline', 'Printer offline'],
    ['paper_out', 'Out of paper'],
    ['error', 'Printer error'],
    ['not_found', 'Not found'],
    ['unknown', 'Status unknown'],
  ] as const)('shows fresh %s evidence', (state, label) => {
    expect(printerHealth(printer, [{ ...observation, state }], now)?.label).toBe(label);
  });

  it('expires old faults and ready evidence; rejects invalid or far-future time', () => {
    expect(printerHealth(printer, [observation], now + 90_001)?.label).toBe('Status unknown');
    expect(printerHealth(printer, [{ ...observation, state: 'paper_out' }], now + 90_001)?.label).toBe('Status unknown');
    expect(printerHealth(printer, [observation], now + 90_000)?.label).toBe('Queue ready');
    expect(printerHealth(printer, [observation], now - 5_001)?.label).toBe('Status unknown');
    expect(printerHealth(printer, [{ ...observation, checkedAt: NaN }], now)?.label).toBe('Status unknown');
  });

  it('never promotes missing or legacy printers based on a different queue', () => {
    expect(printerHealth({ ...printer, present: false }, [observation], now)?.label).toBe('Not found');
    expect(printerHealth(printer, undefined, now)).toBeNull();
    expect(printerHealth(printer, [{ ...observation, systemName: 'Different Queue' }], now)).toBeNull();
  });
});
