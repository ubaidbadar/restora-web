// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { loadBrowserCalibration, saveBrowserCalibration, zeroMargins } from '../../../utils/receipt_calibration';
import BrowserPrintCalibration from './browser_print_calibration';

vi.mock('../../../utils/toast', () => ({ default: { success: vi.fn() } }));
afterEach(() => { cleanup(); localStorage.clear(); });

const toggle = () => fireEvent.click(screen.getByRole('button', { name: /Extra margins/ }));
const save = () => fireEvent.click(screen.getByText('Save preferences'));
const side = (edge: string) => screen.getByRole('spinbutton', { name: new RegExp(edge) }) as HTMLInputElement;

it('keeps automatic sizing until saved, persists decimal margins by roll and resets only margins', async () => {
  const view = render(<BrowserPrintCalibration paper="58" />);
  expect(screen.queryByRole('spinbutton')).toBeNull();
  toggle();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.change(side('Left'), { target: { value: '1.5' } });
  fireEvent.change(side('Right'), { target: { value: '2' } });
  expect(screen.getByText(/44.5 mm for text/)).toBeTruthy();
  expect(loadBrowserCalibration('58').margins).toBeUndefined();
  save();
  await waitFor(() => expect(loadBrowserCalibration('58')).toEqual({ darkerText: false, margins: { ...zeroMargins, left: 1.5, right: 2 } }));
  expect(loadBrowserCalibration('80').margins).toBeUndefined();
  view.unmount();
  render(<BrowserPrintCalibration paper="58" />);
  expect(screen.getByText('Custom')).toBeTruthy();
  toggle();
  expect(side('Left').value).toBe('1.5');
  fireEvent.click(screen.getByText('Reset margins'));
  expect(side('Left').value).toBe('0');
  expect(screen.getByText('Automatic')).toBeTruthy();
  save();
  await waitFor(() => expect(loadBrowserCalibration('58')).toEqual({ darkerText: false, margins: zeroMargins }));
});

it('keeps the previous profile when input is invalid and permits corrections', async () => {
  saveBrowserCalibration('80', { darkerText: true, margins: { ...zeroMargins, top: 3 } });
  render(<BrowserPrintCalibration paper="80" />);
  toggle();
  for (const [value, message] of [['-1', 'Use 0 or more'], ['11', 'Maximum 10 mm'], ['1.25', 'Use one decimal place'], ['', 'Enter a distance']] as const) {
    fireEvent.change(side('Top'), { target: { value } });
    save();
    expect(await screen.findByText(message)).toBeTruthy();
    expect(loadBrowserCalibration('80').margins?.top).toBe(3);
  }
  fireEvent.change(side('Top'), { target: { value: '0.1' } });
  save();
  await waitFor(() => expect(loadBrowserCalibration('80').margins?.top).toBe(0.1));
});
