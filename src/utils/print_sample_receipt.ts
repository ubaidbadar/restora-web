import type Order from '../types/order';
import type { BrowserPaperWidth } from './browser_paper_width';
import { printDocument, type ReceiptHeader } from './print_order';

interface SampleReceipt {
  html: string;
  paper: BrowserPaperWidth;
  order: Order;
  header: ReceiptHeader;
}

export default function printSampleReceipt({ html, paper }: SampleReceipt) {
  printDocument(html, paper);
}
