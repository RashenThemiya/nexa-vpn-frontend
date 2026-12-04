import { Select } from '../../components/ui/Select.jsx';
import { useState } from 'react';
import { ArrowRight, Check, Server, Clock3, Database } from 'lucide-react';
import { formatMoney } from '../../lib/format.js';
export function PackageCard({ plan, onSelect }) {
  const first = [...plan.tiers].sort((a, b) => a.priceLkr - b.priceLkr)[0];
  const [selected, setSelected] = useState(first.id),
    tier = plan.tiers.find((t) => t.id === selected) || first;
  return (
    <article
      className={
        'customer-essential-package ' +
        (plan.available === false || plan.purchasesPaused ? 'is-unavailable' : '')
      }
    >
      <header>
        <span className="package-network-tag">{plan.network}</span>
        <span className="package-server">
          <Server size={12} />
          {plan.server}
        </span>
      </header>
      <h2>{plan.name}</h2>
      <p className="package-description">
        {plan.description || 'Choose your data allowance below.'}
      </p>
      <div className="package-tier-label">DATA ALLOWANCE</div>
      {plan.tiers.length <= 4 ? (
        <div
          className="package-tier-options"
          role="group"
          aria-label={'Data allowance for ' + plan.name}
        >
          {plan.tiers.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-label={`${option.dataGb} GB`}
              aria-pressed={tier.id === option.id}
              onClick={() => setSelected(option.id)}
            >
              {option.dataGb}
              <small>GB</small>
            </button>
          ))}
        </div>
      ) : (
        <Select
          label={'Data allowance for ' + plan.name}
          value={tier.id}
          onChange={setSelected}
          icon={Database}
          className="package-tier-dropdown"
          options={plan.tiers.map((option) => ({
            value: option.id,
            label: `${option.dataGb} GB`,
            description: `${option.days} days / ${formatMoney(option.priceLkr)}`,
          }))}
        />
      )}
      <div className="package-selected-specs">
        <span>
          <Database size={13} />
          {tier.dataGb} GB allowance
        </span>
        <span>
          <Clock3 size={13} />
          {tier.days} days
        </span>
      </div>
      <div className="package-price-section">
        <span className="package-price-label">YOUR PLAN</span>
        <div className="package-selected-price">
          <strong>{formatMoney(tier.priceLkr)}</strong>
          <span>for {tier.days} days</span>
        </div>
      </div>
      <ul className="package-inclusions">
        <li>
          <Check size={13} aria-hidden="true" />
          Personal VPN config link
        </li>
        <li>
          <Check size={13} aria-hidden="true" />
          Usage tracking in your dashboard
        </li>
      </ul>
      <button
        className="package-purchase-button"
        disabled={plan.available === false || plan.purchasesPaused}
        type="button"
        onClick={() => onSelect(plan, tier.id)}
      >
        {plan.available === false || plan.purchasesPaused ? 'Unavailable' : 'Buy package'}
        <ArrowRight size={15} aria-hidden="true" />
      </button>
    </article>
  );
}
