import LogoField from '../../components/logo_field';
import type FormComponentProps from '../../types/form_component_props';
import Input from '../../ui/input';
import Toggle from '../../ui/toggle';
import fieldError from '../../utils/field_error';

export default function RestaurantFields(props: FormComponentProps) {
  const { register, errors } = props;
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <LogoField {...props} />
      <Input label="Restaurant name" dir="auto" required {...register('restaurantName')} error={fieldError(errors, 'restaurantName')} />
      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <Toggle label="Allow custom order prices" {...register('orderActions.customPrices')} />
        <p className="text-sm text-muted">Staff with discount permission can change individual dish prices on an order.</p>
        <Toggle label="Allow order removal (web only)" {...register('orderActions.removeOrders')} />
        <p className="text-sm text-muted">Staff with removal permission can permanently remove orders from the web app.</p>
      </div>
    </div>
  );
}
