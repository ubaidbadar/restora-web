import api from '../../config/api';
import SectionCard from '../../components/section_card';
import TaxFields from '../../components/tax_fields';
import settingsSchema from '../../constants/settings_schema';
import type Settings from '../../types/settings';
import Form from '../../ui/form';
import toast from '../../utils/toast';
import InvoiceFields from './invoice_fields';
import ReceiptPreview from './receipt_preview';
import RestaurantFields from './restaurant_fields';
import SaveBar from './save_bar';

const schemas = {
  restaurant: settingsSchema.pick({ restaurantName: true, logo: true, receipt: true }),
  tax: settingsSchema.pick({ taxByPaymentMethod: true }),
};
export type SettingsSectionName = keyof typeof schemas;

interface SettingsFormProps {
  settings: Settings;
  section: SettingsSectionName;
  onSaved: (settings: Settings) => void;
}

export default function SettingsForm({ settings, section, onSaved }: SettingsFormProps) {
  return (
    <Form
      schema={schemas[section]}
      defaultValues={{ ...settings, receipt: { ntn: '', strn: '', footer: '', showVerificationQr: false, ...settings.receipt } }}
      noValidate
      onSubmit={({ data, onSuccess, onError }) => {
        // The API treats an omitted logo as unchanged and null as a removal.
        if (section === 'restaurant') {
          if (data.logo === settings.logo) delete data.logo;
          else data.logo ??= null;
        }
        return api
          .patch('/settings', data)
          .then((res) => {
            onSuccess('');
            toast.success('Settings saved');
            onSaved(res.data);
          })
          .catch(onError);
      }}
      component={(props) => {
        const footer = <SaveBar control={props.control} loading={props.loading} requireChanges={section === 'restaurant'} />;
        const error = props.error && <p role="alert" className="mt-4 text-sm text-danger-700">{props.error}</p>;

        if (section === 'tax') {
          return (
            <SectionCard title="Tax by payment method" description="The percentage added to an order, picked by how the customer pays. Check these with your accountant." footer={footer}>
              <TaxFields register={props.register} errors={props.errors} />
              {error}
            </SectionCard>
          );
        }

        return (
          <div className="@container">
            <div className="grid items-start gap-6 @min-[42rem]:grid-cols-[minmax(0,1fr)_minmax(22.5rem,0.85fr)]">
              <div className="@container flex min-w-0 flex-col gap-6">
                <SectionCard title="Restaurant details">
                  <RestaurantFields {...props} />
                </SectionCard>
                <SectionCard title="Invoice settings" description="Applies to customer invoices across all branches." footer={footer}>
                  <InvoiceFields {...props} />
                  {error}
                </SectionCard>
              </div>
              <SectionCard title="Invoice preview" flush>
                <ReceiptPreview control={props.control} />
              </SectionCard>
            </div>
          </div>
        );
      }}
    />
  );
}
