import { Select } from '../../components/ui/Select.jsx';
export function SubscriptionSelect({ subscriptions, value, onChange }) {
  if (subscriptions.length < 2) return null;
  return (
    <div className="mb-5 max-w-md">
      <Select
        label="Your subscriptions"
        value={value}
        onChange={onChange}
        options={subscriptions.map((sub) => ({
          value: sub.id,
          label: sub.name,
          description: `${sub.dataGb} GB`,
        }))}
      />
    </div>
  );
}
