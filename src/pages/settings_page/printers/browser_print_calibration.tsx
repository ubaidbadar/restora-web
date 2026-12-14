import { useState } from 'react';
import Button from '../../../ui/button';
import Input from '../../../ui/input';
import Checkbox from '../../../ui/checkbox';
import toast from '../../../utils/toast';
import { loadBrowserCalibration, saveBrowserCalibration, printerCalibrationSchema } from '../../../utils/receipt_calibration';
import type { BrowserPaperWidth } from '../../../utils/browser_paper_width';

const fields = [
  { key: 'top', label: 'Top', max: 10 },
  { key: 'bottom', label: 'Bottom', max: 10 },
  { key: 'left', label: 'Left', max: 8 },
  { key: 'right', label: 'Right', max: 8 },
] as const;

export default function BrowserPrintCalibration({ paper }: { paper: BrowserPaperWidth }) {
  const [values, setValues] = useState(() => {
    const saved = loadBrowserCalibration(paper);
    return { top: String(saved.top), bottom: String(saved.bottom), left: String(saved.left), right: String(saved.right), darkerText: saved.darkerText };
  });
  const save = () => {
    const parsed = printerCalibrationSchema.safeParse({
      ...values,
      ...Object.fromEntries(fields.map(({ key }) => [key, values[key].trim() === '' ? NaN : Number(values[key])])),
    });
    if (!parsed.success) { toast.error('Enter valid margins in millimetres.'); return; }
    try {
      saveBrowserCalibration(paper, parsed.data);
      toast.success('Print calibration saved');
    } catch { toast.error('This browser could not save print calibration.'); }
  };
  return (
    <fieldset className="mt-4 flex flex-col gap-3">
      <legend className="text-sm font-medium text-ink">Print calibration</legend>
      <p className="text-sm text-muted">Extra margins for this roll on this browser. For the print dialog, use the same thermal roll, actual size (100%) and no additional margins.</p>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(({ key, label, max }) => (
          <Input key={key} label={label + ' (mm)'} type="number" min={0} max={max} step={0.5}
            value={values[key]} onChange={event => setValues(old => ({ ...old, [key]: event.target.value }))} />
        ))}
      </div>
      <Checkbox label="Darker text for thermal printing" checked={values.darkerText}
        onChange={event => setValues(old => ({ ...old, darkerText: event.target.checked }))} />
      <Button type="button" onClick={save} className="self-start">Save calibration</Button>
    </fieldset>
  );
}
