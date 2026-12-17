import useCan from '../../hooks/useCan';
import OnlineOrdering from './online_ordering';
import useWorkplace from '../../hooks/useWorkplace';
import OwnerZone from './owner/owner_zone';
import SettingsSection from './settings_section';

/** Restaurant details and owner actions belong together on the Restaurant settings page. */
export default function RestaurantTab() {
  const { branch, isPrimaryOwner } = useWorkplace()!;
  const manage = useCan('settings:manage');

  return (
    <div className="flex flex-col gap-6">
      <SettingsSection section="restaurant" />
      {manage && branch && <OnlineOrdering key={branch._id} branch={branch.name} />}
      {isPrimaryOwner && <OwnerZone />}
    </div>
  );
}
