import { z } from 'zod';
import LoadFailed from '../../components/load_failed';
import SectionCard from '../../components/section_card';
import SkeletonList from '../../components/skeleton_list';
import api from '../../config/api';
import siteUrl from '../../constants/site_url';
import useGet from '../../hooks/useGet';
import Button from '../../ui/button';
import FormDrawer from '../../components/form_drawer';
import Input from '../../ui/input';
import Toggle from '../../ui/toggle';
import fieldError from '../../utils/field_error';
import toast from '../../utils/toast';

const path = '/settings/online-ordering';
const schema = z.object({
  pickup: z.boolean(),
  delivery: z.boolean(),
  fee: z.coerce.number().int().min(0).max(100000),
});
type Settings = { online: (z.output<typeof schema> & { slug: string }) | null };

export default function OnlineOrdering({ branch }: { branch: string }) {
  const { data, loading, error, get, update } = useGet<Settings>(path);
  if (!data && error) return <LoadFailed what="online ordering settings" onRetry={() => get()} />;
  if (!data || loading) return <SkeletonList rows={3} variant="lines" />;

  const { online } = data;
  const link = online && (online.pickup || online.delivery) ? siteUrl + '/order/' + online.slug : '';
  const defaults = { pickup: online?.pickup ?? false, delivery: online?.delivery ?? false, fee: online?.fee ?? 0 };

  return (
    <SectionCard
      title="Online ordering"
      description={`Customers see the menu and address for ${branch}. Confirm incoming orders on the Orders board and collect payment at pickup or delivery.`}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-ink">
            {link ? [online?.pickup && 'Pickup', online?.delivery && `Delivery · Rs ${online.fee}`].filter(Boolean).join(' · ') : 'Ordering is off'}
          </span>
          <FormDrawer
            title={`Online ordering · ${branch}`}
            component={({ open }) => <Button type="button" variant="outline" onClick={open}>Manage ordering</Button>}
            schema={schema}
            defaultValues={defaults}
            onSave={async (values) => {
              const res = await api.patch<Settings>(path, values);
              update(() => res.data);
              toast.success('Online ordering saved');
            }}
            fields={({ register, errors }) => (
              <>
                <Toggle label="Allow pickup" {...register('pickup')} error={fieldError(errors, 'pickup')} />
                <Toggle label="Allow delivery" {...register('delivery')} error={fieldError(errors, 'delivery')} />
                <Input label="Delivery fee (Rs)" inputMode="numeric" {...register('fee')} error={fieldError(errors, 'fee')} />
                <p className="text-sm text-muted">Turn both options off and save to pause orders. Your link stays the same.</p>
              </>
            )}
          />
        </div>
        {link && (
          <div className="flex flex-wrap items-center gap-3">
            <a className="min-w-0 flex-1 break-all text-sm text-primary underline" href={link} target="_blank" rel="noreferrer">{link}</a>
            <Button type="button" variant="outline" onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                toast.success('Link copied');
              } catch {
                toast.info('Select the link to copy it manually');
              }
            }}>Copy link</Button>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
