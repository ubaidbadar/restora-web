// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type PrintAgent from '../../../types/print_agent';
import type Printer from '../../../types/printer';
import PrinterRow from './printer_row';

vi.mock('../../../components/form_drawer', () => ({ default: () => null }));
vi.mock('../../../config/api', () => ({ default: { patch: vi.fn() } }));
vi.mock('../../../utils/toast', () => ({ default: { success: vi.fn() } }));
afterEach(cleanup);

it('shows a fresh fault, stops showing it when stale, and retains the legacy missing-queue badge', () => {
  const now = 1_800_000_000_000;
  const printer: Printer = {
    systemName: 'Kitchen Queue', label: 'Kitchen', prints: ['kitchen'],
    categoryIds: [], width: 48, copies: 1, present: true,
  };
  const agent: PrintAgent = {
    _id: 'pc', name: 'PC', branchId: 'branch', printers: [printer], createdAt: '',
    printerStatuses: [{ systemName: printer.systemName, state: 'paper_out', checkedAt: now / 1_000 }],
  };
  const props = { agent, printer, now, categories: [], onSaved: vi.fn() };
  const row = render(<PrinterRow {...props} />);
  expect(screen.getByText('Out of paper')).toBeTruthy();
  row.rerender(<PrinterRow {...props} now={now + 90_001} />);
  expect(screen.queryByText('Out of paper')).toBeNull();
  expect(screen.getByText('Status unknown')).toBeTruthy();
  row.rerender(<PrinterRow {...props} agent={{ ...agent, printerStatuses: undefined }} printer={{ ...printer, present: false }} />);
  expect(screen.getByText('Not found')).toBeTruthy();
  expect(screen.getByText('Kitchen slips (all categories) · 80 mm')).toBeTruthy();
});
