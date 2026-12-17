import { useState } from 'react';
import { useWatch } from 'react-hook-form';
import type FormComponentProps from '../../types/form_component_props';
import removeSchema from '@shared/order_remove_schema';
import idListField from '../../utils/id_list_field';
import Form from '../../ui/form';
import FieldError from '../../ui/field_error';
import getCache from '../../store/get_cache';
import api from '../../config/api';
import STATUS_LABELS from '../../constants/status_labels';
import useGet from '../../hooks/useGet';
import type OrderHistory from '../../types/order_history';
import type OverlayProps from '../../types/overlay_props';
import Button from '../../ui/button';
import Checkbox from '../../ui/checkbox';
import Modal from '../../ui/modal';
import Textarea from '../../ui/textarea';
import formatRs from '../../utils/format_rs';
import reconcileRemovedOrders from '../../utils/reconcile_removed_orders';
import toast from '../../utils/toast';
import LoadMore from './order_history/load_more';

const removalFormSchema = removeSchema.extend({ ids: idListField.pipe(removeSchema.shape.ids) });

interface RemoveOrdersPanelProps extends OverlayProps {
  params: Record<string, string | undefined>;
}

export default function RemoveOrdersPanel({ params, ...overlay }: RemoveOrdersPanelProps) {
  const { data, loading, error, get, update } = useGet<OrderHistory>('/orders/history', { params });
  const [review, setReview] = useState(false);
  const rows = data?.orders ?? [];

  return (
    <Modal {...overlay} title={review ? 'Confirm removal' : 'Remove orders'} size="lg">
      <Form schema={removalFormSchema} defaultValues={{ ids: [], reason: '' }} className="flex flex-col gap-4"
        onSubmit={async ({ data: form, onSuccess }) => {
          if (!review) return;
          const scopeKey = getCache.keyOf('/orders');
          const { data: result } = await api.post<{ ids: string[] }>('/orders/remove', form);
          reconcileRemovedOrders(result.ids, scopeKey);
          toast.success(`${result.ids.length} ${result.ids.length === 1 ? 'order' : 'orders'} removed`);
          onSuccess('');
          overlay.close();
        }}
        component={form => <RemoveFields form={form} rows={rows} data={data} loading={loading} error={error} get={get} update={update} params={params} review={review} setReview={setReview} close={overlay.close} />}
      />
    </Modal>
  );
}

function RemoveFields({ form, rows, data, loading, error, get, update, params, review, setReview, close }: {
  form: FormComponentProps;
  rows: OrderHistory['orders'];
  data: OrderHistory | undefined;
  loading: boolean;
  error?: string;
  get: () => void;
  update: (updater: (current: OrderHistory | undefined) => OrderHistory | undefined) => void;
  params: Record<string, string | undefined>;
  review: boolean;
  setReview: (value: boolean) => void;
  close: () => void;
}) {
  const { register, control, setValue, errors, error: saveError, loading: busy } = form;

  const ids = idListField.parse(useWatch({ control, name: 'ids' }));
  const selectable = rows.slice(0, 100);
  const allSelected = selectable.length > 0 && selectable.every(row => ids.includes(row._id));
  const reason = String(useWatch({ control, name: 'reason' }) ?? '');
  return <>{review ? <>
          <p className="font-semibold text-ink">Permanently remove {ids.length} order(s)?</p>
          <p className="text-sm text-body">These orders will disappear from history and sales. Linked khata and customer totals will be corrected. Audit history remains. No cash or digital refund is sent automatically.</p>
          <Textarea label="Reason" {...register('reason')} error={errors.reason?.message as string | undefined} required maxLength={200} disabled={busy} placeholder="Why are you removing these orders?" />
        </> : <>
          <p className="text-sm text-muted">Select up to 100 orders matching the current filters. Only saved orders can be removed.</p>
          {loading ? <p>Loading orders…</p> : error && !data ? <Button type="button" variant="secondary" onClick={() => get()}>Try again</Button> : rows.length === 0 ? <p>No orders match these filters.</p> : <>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-ink">{ids.length} selected</p>
              <Button variant="ghost" size="sm" type="button" onClick={() => setValue('ids', allSelected ? [] : selectable.map(row => row._id))}>{allSelected ? 'Clear selection' : 'Select loaded (max 100)'}</Button>
            </div>
            <div className="divide-y divide-border rounded-control border border-border">
              {rows.map(row => <div key={row._id} className="px-3 py-2">
                <Checkbox checked={ids.includes(row._id)} {...register('ids')} value={row._id} disabled={!ids.includes(row._id) && ids.length >= 100}
                  onChange={event => setValue('ids', event.target.checked ? [...ids, row._id] : ids.filter(id => id !== row._id))}
                  label={<span className="flex flex-col"><span className="font-semibold text-ink">#{row.dailyToken} · {row.customer?.name ?? 'Walk-in'} · {formatRs(row.total)}</span>
                    <span className="text-sm text-muted">{row.dayKey} · {STATUS_LABELS[row.status]} · {row.paymentStatus === 'khata' ? 'On khata' : row.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}</span></span>} />
              </div>)}
            </div>
            {data?.next && <LoadMore params={params} next={data.next} onLoaded={page => update(current => current && { ...current, orders: [...current.orders, ...page.orders], next: page.next })} />}
          </>}
        </>}
        <FieldError>{saveError}</FieldError>
        <div className="flex flex-wrap justify-end gap-2">
          {review ? <>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setReview(false)}>Back to selection</Button>
            <Button type="submit" variant="danger" disabled={busy || !reason.trim() || !ids.length || ids.length > 100}>{busy ? 'Removing…' : `Remove ${ids.length} order(s)`}</Button>
          </> : <>
            <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
            <Button type="button" disabled={!ids.length || ids.length > 100} onClick={() => setReview(true)}>Review removal ({ids.length})</Button>
          </>}
        </div>
        </>;
}
