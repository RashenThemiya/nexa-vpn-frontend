import { CircleGauge, RefreshCw } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { formatData, usagePercent } from '../../lib/format.js';
export function UsageCard({ subscription, resource }) {
  const data = resource?.data;
  const known = data?.updatedAt != null;
  const percentage = known ? usagePercent(data.usedBytes, data.quotaBytes) : null;
  const stale = known && data.status === 'stale';
  const message = data?.message || resource?.error?.message;
  return (
    <Card className="customer-usage-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-sm font-semibold">
          <span className="icon-box">
            <CircleGauge size={18} />
          </span>
          Data overview
        </h2>
        <div className="flex items-center gap-2">
          <Badge tone={stale ? 'orange' : known ? 'green' : 'neutral'}>
            {stale ? 'Last known' : known ? 'Live usage' : `${subscription.dataGb} GB plan`}
          </Badge>
          {subscription.mode === 'xui' && (
            <Button
              onClick={resource?.refresh}
              disabled={resource?.loading}
              className="!min-h-8 !px-2 !py-1"
              aria-label="Refresh usage"
            >
              <RefreshCw size={13} className={resource?.loading ? 'animate-spin' : ''} />
            </Button>
          )}
        </div>
      </div>
      <div
        className={`dashboard-usage-visual ${stale ? 'is-stale' : ''} ${percentage >= 90 ? 'is-low' : ''}`}
      >
        <div
          className="dashboard-usage-ring"
          role="img"
          aria-label={
            known
              ? data.quotaBytes === 0
                ? 'Unlimited data allowance'
                : `${percentage.toFixed(1)}% of data allowance used`
              : 'Usage unavailable'
          }
        >
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="usage-ring-track" cx="60" cy="60" r="52" />
            <circle
              className="usage-ring-fill"
              cx="60"
              cy="60"
              r="52"
              strokeDasharray={2 * Math.PI * 52}
              strokeDashoffset={2 * Math.PI * 52 * (1 - (percentage || 0) / 100)}
            />
          </svg>
          <div>
            <small>DATA USED</small>
            <strong>
              {known ? (data.quotaBytes === 0 ? '∞' : `${percentage.toFixed(1)}%`) : '—'}
            </strong>
            <span>
              {known
                ? data.quotaBytes === 0
                  ? 'Unlimited allowance'
                  : `${subscription.dataGb} GB allowance`
                : resource?.loading
                  ? 'Fetching usage'
                  : 'Usage unavailable'}
            </span>
          </div>
        </div>
        <div className="dashboard-usage-balance">
          <span>Available data</span>
          <strong>
            {known ? (data.quotaBytes === 0 ? 'Unlimited' : formatData(data.remainingBytes)) : '—'}
          </strong>
          <p>
            {stale
              ? 'Based on the last received counters'
              : known
                ? 'Ready for your next connection'
                : 'Waiting for the latest counters'}
          </p>
        </div>
      </div>
      <dl className="dashboard-usage-stats">
        {[
          ['Upload', known ? formatData(data.uploadedBytes) : '—'],
          ['Download', known ? formatData(data.downloadedBytes) : '—'],
          ['Total used', known ? formatData(data.usedBytes) : '—'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {message && (
        <p role="status" className="mb-3 text-xs leading-5 text-amber-200/80">
          {message}
        </p>
      )}
      {known && (
        <p className="text-[11px] leading-5 text-muted">
          Updated {new Date(data.updatedAt).toLocaleTimeString()}
        </p>
      )}
    </Card>
  );
}
