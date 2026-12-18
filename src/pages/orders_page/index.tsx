import { useSearchParams } from 'react-router';
import { Trash2 } from 'lucide-react';
import IconButton from '../../ui/icon_button';
import RemoveOrdersModal from './remove_orders_modal';
import Can from '../../components/can';
import useRestaurantSettings from '../../hooks/useRestaurantSettings';
import PageHeader from '../../components/page_header';
import ORDER_TYPE_LABELS from '../../constants/order_type_labels';
import type OrderType from '../../types/order_type';
import OrderHistory from './order_history';
import OrdersBoard from './orders_board';
import OrdersToolbar from './orders_toolbar';
import OrdersFilter from './orders_filter';
import dayKey from '../../utils/day_key';
import formatDayRange from '../../utils/format_day_range';
import { AddLink } from '../../components/add_button';

/**
 * The working branch's orders. Today's on the live board (or as a list); other days from the URL's `from` and `to` as
 * their numbers and a list loaded a page at a time. The subtitle names the days and type the filter picked.
 */
export default function OrdersPage() {
  const [params] = useSearchParams();
  const today = dayKey();
  const removalEnabled = useRestaurantSettings().orderActions?.removeOrders === true;
  const from = params.get('from') || today;
  const to = params.get('to') || today;
  const type = params.get('type') as OrderType | null;
  const subtitle = [formatDayRange(from, to), type && ORDER_TYPE_LABELS[type]].filter(Boolean).join(' · ');

  return (
    <>
      <PageHeader title="Orders" subtitle={subtitle}>
        {removalEnabled && <Can permission="orders:delete">
          <RemoveOrdersModal params={{ from, to, q: params.get('q') || undefined, status: params.get('status') === 'all' ? undefined : params.get('status') || undefined, type: !type || params.get('type') === 'all' ? undefined : type }} component={({ open }) => <IconButton variant="danger" icon={Trash2} onClick={open} aria-label="Remove orders" title="Remove orders" />} />
        </Can>}
        <OrdersFilter />
        <Can permission="orders:create">
          <AddLink to="/orders/new">New order</AddLink>
        </Can>
      </PageHeader>
      <OrdersToolbar />
      {from === today && to === today ? <OrdersBoard /> : <OrderHistory key={`${from}_${to}`} from={from} to={to} />}
    </>
  );
}
