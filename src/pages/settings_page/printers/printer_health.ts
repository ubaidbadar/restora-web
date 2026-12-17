import type { PrinterStatus } from '../../../types/print_agent';
import type Printer from '../../../types/printer';

const states = {
  ready: { label: 'Queue ready', variant: 'neutral' },
  offline: { label: 'Printer offline', variant: 'warning' },
  paper_out: { label: 'Out of paper', variant: 'warning' },
  error: { label: 'Printer error', variant: 'error' },
  not_found: { label: 'Not found', variant: 'warning' },
  unknown: { label: 'Status unknown', variant: 'neutral' },
} as const;

// Keep the same evidence lifetime as the agent; tolerate small clock differences.
const MAX_AGE_MS = 90_000;
const FUTURE_TOLERANCE_MS = 5_000;

export default function printerHealth(
  printer: Pick<Printer, 'systemName' | 'present'>,
  observations: PrinterStatus[] | undefined,
  now: number,
) {
  if (!printer.present) return states.not_found;
  const observed = observations?.find(({ systemName }) => systemName === printer.systemName);
  if (!observed) return null; // Compatible with agents that only report presence.

  const age = now - observed.checkedAt * 1_000;
  if (!Number.isFinite(age) || age > MAX_AGE_MS || age < -FUTURE_TOLERANCE_MS) return states.unknown;
  return Object.hasOwn(states, observed.state) ? states[observed.state] : states.unknown;
}
