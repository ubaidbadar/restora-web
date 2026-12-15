import { z } from 'zod';
import Button from '../../../ui/button';
import Checkbox from '../../../ui/checkbox';
import Form from '../../../ui/form';
import toast from '../../../utils/toast';
import { defaultPrintWidth, loadBrowserCalibration, printerCalibrationSchema, saveBrowserCalibration } from '../../../utils/receipt_calibration';
import type { BrowserPaperWidth } from '../../../utils/browser_paper_width';
import ReceiptMargins from './receipt_margins';

const schema = z.object({ calibration: printerCalibrationSchema });

export default function BrowserPrintCalibration({ paper }: { paper: BrowserPaperWidth }) {
  return (
    <Form noValidate className="mt-4 flex flex-col gap-4" schema={schema}
      defaultValues={{ calibration: loadBrowserCalibration(paper) }}
      onSubmit={({ data, onSuccess, onError }) => {
        try {
          saveBrowserCalibration(paper, data.calibration);
          onSuccess('');
          toast.success('Saved preferences for ' + paper + ' mm paper');
        } catch { onError(new Error('This browser could not save print preferences.')); }
      }}
      component={form => (
        <>
          <Checkbox label="Darker text for thermal printing" {...form.register('calibration.darkerText')} />
          <ReceiptMargins {...form} width={defaultPrintWidth(paper === '58' ? 58 : 80)} estimated />
          {form.error && <p role="alert" className="text-sm text-danger-700">{form.error}</p>}
          <Button type="submit" className="self-start" disabled={form.loading}>Save preferences</Button>
        </>
      )}
    />
  );
}
