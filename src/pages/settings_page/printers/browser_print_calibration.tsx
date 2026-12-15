import { z } from 'zod';
import Button from '../../../ui/button';
import ReceiptLayout from './receipt_layout';
import Form from '../../../ui/form';
import toast from '../../../utils/toast';
import { loadBrowserCalibration, printerCalibrationSchema, saveBrowserCalibration } from '../../../utils/receipt_calibration';
import type { BrowserPaperWidth } from '../../../utils/browser_paper_width';


const schema = z.object({ calibration: printerCalibrationSchema });

export default function BrowserPrintCalibration({ paper, onPaper }: { paper: BrowserPaperWidth; onPaper?: (paper: BrowserPaperWidth) => void }) {
  return (
    <Form noValidate className="flex flex-col gap-4" schema={schema}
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
          <ReceiptLayout {...form} paper={paper} onPaper={onPaper} />
          {form.error && <p role="alert" className="text-sm text-danger-700">{form.error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={form.loading}>Save preferences</Button>
        </>
      )}
    />
  );
}
