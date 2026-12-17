// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import BrowserPrinterRow from './browser_printer_row';
import { getBrowserPaperWidth, setBrowserPaperWidth } from '../../../utils/browser_paper_width';
import { loadBrowserCalibration, saveBrowserCalibration, zeroMargins } from '../../../utils/receipt_calibration';

vi.mock('../../../utils/toast', () => ({ default: { success: vi.fn() } }));
afterEach(() => { cleanup(); localStorage.clear(); });

const side = (edge: string) => screen.getByRole('spinbutton', { name: new RegExp(edge) }) as HTMLInputElement;
const darkerText = () => screen.getByRole('checkbox', { name: 'Darker text for thermal printing' }) as HTMLInputElement;
const openDrawer = () => fireEvent.click(screen.getByRole('button', { name: 'Edit browser printing' }));

it('edits both roll profiles in the shared drawer and saves the selected roll', async () => {
  saveBrowserCalibration('58', { darkerText: false, margins: { ...zeroMargins, left: 1.5 } });
  saveBrowserCalibration('80', { darkerText: true, margins: { ...zeroMargins, top: 3 } });
  setBrowserPaperWidth('80');

  render(<BrowserPrinterRow />);
  openDrawer();
  expect(await screen.findByRole('dialog')).toBeTruthy();

  const resetMargins = screen.getByRole('button', { name: 'Reset margins' });
  const marginHeading = screen.getByText('Print margins').parentElement;
  const paperWidthRow = screen.getByText('Paper width', { selector: 'span' }).parentElement;
  expect(darkerText().checked).toBe(true);
  expect(side('Top').value).toBe('3');
  expect(marginHeading?.contains(resetMargins)).toBe(true);
  expect(screen.queryByText('Automatic')).toBeNull();
  expect(screen.queryByText(/mm for text/)).toBeNull();
  expect(screen.queryByText(/Windows detects the thermal roll/)).toBeNull();
  expect(screen.queryByText('Extra margins')).toBeNull();
  expect(screen.queryByText(/Add space inside the printable area/)).toBeNull();
  expect(paperWidthRow?.classList.contains('items-center')).toBe(true);
  expect(paperWidthRow?.querySelectorAll('fieldset input[type="radio"]')).toHaveLength(2);
  expect(resetMargins.compareDocumentPosition(darkerText()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(darkerText().closest('label')?.classList.contains('items-center')).toBe(true);

  fireEvent.click(screen.getByRole('radio', { name: '58 mm' }));
  expect(darkerText().checked).toBe(false);
  expect(side('Left').value).toBe('1.5');
  fireEvent.change(side('Left'), { target: { value: '2.5' } });

  fireEvent.click(screen.getByRole('radio', { name: '80 mm' }));
  expect(darkerText().checked).toBe(true);
  expect(side('Top').value).toBe('3');
  fireEvent.click(screen.getByRole('radio', { name: '58 mm' }));
  expect(darkerText().checked).toBe(false);
  expect(side('Left').value).toBe('2.5');

  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => {
    expect(loadBrowserCalibration('58')).toEqual({ darkerText: false, margins: { ...zeroMargins, left: 2.5 } });
  });
  expect(loadBrowserCalibration('80')).toEqual({ darkerText: true, margins: { ...zeroMargins, top: 3 } });
  expect(getBrowserPaperWidth()).toBe('58');
});

it('keeps the drawer open and preserves saved settings when a margin is invalid', async () => {
  saveBrowserCalibration('80', { darkerText: true, margins: { ...zeroMargins, top: 3 } });
  setBrowserPaperWidth('80');

  render(<BrowserPrinterRow />);
  openDrawer();
  expect(await screen.findByRole('dialog')).toBeTruthy();
  fireEvent.change(side('Top'), { target: { value: '11' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('Maximum 10 mm')).toBeTruthy();
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(loadBrowserCalibration('80').margins?.top).toBe(3);

  fireEvent.change(side('Top'), { target: { value: '0.1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(loadBrowserCalibration('80').margins?.top).toBe(0.1));
});
