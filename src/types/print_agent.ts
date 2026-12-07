import type Printer from './printer';

/** Timestamp in Unix seconds, reported by the Windows agent. */
export interface PrinterStatus {
  systemName: string;
  state: 'ready' | 'offline' | 'paper_out' | 'error' | 'not_found' | 'unknown';
  checkedAt: number;
}

/** A print agent: the app on a branch's PC that prints for the web app (`GET /print-agents`). */
export default interface PrintAgent {
  _id: string;
  name: string;
  branchId: string;
  client?: 'desktop' | 'legacy';
  version?: string;
  /** Set once the agent has connected; the agent counts as online while this is recent. */
  lastSeenAt?: string;
  /** Present until the agent pairs: type this code into the agent. */
  pairing?: { code: string; expiresAt: string };
  printers: Printer[];
  printerStatuses?: PrinterStatus[];
  createdAt: string;
}
