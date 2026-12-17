import { loadBrowserCalibration } from '../utils/receipt_calibration';
import type { BrowserPaperWidth } from '../utils/browser_paper_width';

export default function usePreviewCalibration({ paper }: { paper: BrowserPaperWidth; kind: 'receipt' | 'kitchen' }) {
  return loadBrowserCalibration(paper);
}
