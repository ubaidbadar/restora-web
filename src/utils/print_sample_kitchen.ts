import type Order from '../types/order';
import type { BrowserPaperWidth } from './browser_paper_width';
import { printDocument } from './print_order';
import type { KitchenLayout } from '@shared/restaurant_settings';

interface SampleKitchenSlip {
  html: string;
  paper: BrowserPaperWidth;
  order: Order;
  layout: KitchenLayout;
}

/** Prints the exact unsaved kitchen preview in the browser's print dialog. */
export default function printSampleKitchen({ html, paper }: SampleKitchenSlip) {
  printDocument(html, paper);
}
