import { useState } from 'react';
import SectionCard from '../../../components/section_card';
import Tabs from '../../../ui/tabs';
import toast from '../../../utils/toast';
import { getBrowserPaperWidth, setBrowserPaperWidth, type BrowserPaperWidth } from '../../../utils/browser_paper_width';
import useGet from '../../../hooks/useGet';
import type Menu from '../../../types/menu';
import AgentsCard from './agents_card';
import BrowserPrintCalibration from './browser_print_calibration';

/** Get the print agent, pair a PC and set what each of its printers prints. */
export default function PrintersTab() {
  // Only the category names are needed (to pick what a kitchen printer prints); the answer is shared with the Menu page.
  const { data: menu } = useGet<Menu>('/menu');
  const [paper, setPaper] = useState(getBrowserPaperWidth);
  function changePaper(width: BrowserPaperWidth) {
    try {
      setBrowserPaperWidth(width);
      setPaper(width);
    } catch {
      toast.error('This browser could not save the paper width.');
    }
  }
  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Browser printing" description="Choose the roll used when the print dialog opens on this device. Connected PCs use their own printer settings.">
        <Tabs showLabel name="browser-paper" label="Paper width" value={paper} onChange={changePaper}
          options={[{ value: '58', label: '58 mm' }, { value: '80', label: '80 mm' }]} />
        {(['58', '80'] as const).map(size => (
          <div key={size} hidden={paper !== size}><BrowserPrintCalibration paper={size} /></div>
        ))}
      </SectionCard>
      <AgentsCard categories={menu?.categories ?? []} />
    </div>
  );
}
