import { Pencil } from 'lucide-react';
import { z } from 'zod';
import FormDrawer from '../../../components/form_drawer';
import IconButton from '../../../ui/icon_button';
import toast from '../../../utils/toast';
import { getBrowserPaperWidth, setBrowserPaperWidth } from '../../../utils/browser_paper_width';
import { loadBrowserCalibration, printerCalibrationSchema, saveBrowserCalibration } from '../../../utils/receipt_calibration';
import BrowserPrintCalibration from './browser_print_calibration';

const browserPrinterSchema = z.object({
  paper: z.enum(['58', '80']),
  calibrationByPaper: z.object({
    '58': printerCalibrationSchema,
    '80': printerCalibrationSchema,
  }),
});

export default function BrowserPrinterRow() {
  const paper = getBrowserPaperWidth();
  return (
    <li className="flex min-h-14 items-center justify-between gap-2 py-2 ps-5 pe-3 sm:ps-6 sm:pe-4">
      <span className="min-w-0">
        <bdi className="font-medium text-ink">Browser printing</bdi>
        <span className="block truncate text-sm text-muted">This browser · Separate 58 mm and 80 mm preferences</span>
      </span>
      <FormDrawer
        title="Browser printing"
        schema={browserPrinterSchema}
        defaultValues={{
          paper,
          calibrationByPaper: {
            '58': loadBrowserCalibration('58'),
            '80': loadBrowserCalibration('80'),
          },
        }}
        onSave={(values) => {
          const data = browserPrinterSchema.parse(values);
          saveBrowserCalibration('58', data.calibrationByPaper['58']);
          saveBrowserCalibration('80', data.calibrationByPaper['80']);
          setBrowserPaperWidth(data.paper);
          toast.success('Browser print preferences saved');
        }}
        fields={(form) => <BrowserPrintCalibration {...form} />}
        component={({ open }) => <IconButton icon={Pencil} aria-label="Edit browser printing" onClick={open} />}
      />
    </li>
  );
}
