import { useWatch } from 'react-hook-form';
import type FormComponentProps from '../../../types/form_component_props';
import type { BrowserPaperWidth } from '../../../utils/browser_paper_width';
import ReceiptLayout from './receipt_layout';

export default function BrowserPrintCalibration({ control, register, setValue }: FormComponentProps) {
  const paper = useWatch({ control, name: 'paper' }) as BrowserPaperWidth;
  return (
    <ReceiptLayout
      key={paper}
      control={control}
      register={register}
      setValue={setValue}
      paper={paper}
      calibrationPath={`calibrationByPaper.${paper}`}
      onPaper={value => setValue('paper', value, { shouldDirty: true })}
    />
  );
}
