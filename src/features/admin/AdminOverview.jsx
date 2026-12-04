import {
  ArrowUpRight,
  ShoppingBag,
  Clock3,
  Wallet,
  Gift,
  Users,
  Package,
  Activity,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Link } from 'react-router';
import { formatMoney, formatWalletMoney, formatDate } from '../../lib/format.js';
export function AdminOverview({ orders, packages, loading, error, summary, activityDays }) {
  const approved = orders.filter((o) => o.status === 'APPROVED'),
    pending = orders.filter((o) => o.status === 'PENDING' && !o.provisioningState);
  const stats = [
    [
      'Approved sales',
      formatMoney(summary?.approvedSales ?? approved.reduce((sum, o) => sum + o.priceLkr, 0)),
      `${summary?.approvedOrders ?? approved.length} approved orders`,
      Wallet,
      Gift,
      Users,
      'violet',
    ],
    [
      'Total orders',
      summary?.totalOrders ?? orders.length,
      'Across all packages',
      ShoppingBag,
      'blue',
    ],
    [
      'Awaiting review',
      summary?.awaitingReview ?? pending.length,
      'Payments to verify',
      Clock3,
      'amber',
    ],
    [
      'Enabled packages',
      summary?.enabledPackages ?? packages.filter((p) => p.enabled).length,
      `${summary?.totalPackages ?? packages.length} packages in your catalog`,
      Package,
      'green',
    ],
  ];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = activityDays
    ? activityDays.map((day) => ({
        count: day.count,
        date: new Date(day.startsAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Colombo' }),
        label: new Date(day.startsAt).toLocaleDateString('en-GB', {
          weekday: 'short',
          timeZone: 'Asia/Colombo',
        }),
      }))
    : Array.from({ length: 7 }, (_, i) => {
        const start = new Date(today);
        start.setDate(start.getDate() - 6 + i);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        return {
          label: start.toLocaleDateString('en-GB', { weekday: 'short' }),
          date: formatDate(start),
          count: orders.filter((o) => o.createdAt >= start.getTime() && o.createdAt < end.getTime())
            .length,
        };
      });
  const max = Math.max(1, ...days.map((d) => d.count)),
    weekly = days.reduce((sum, d) => sum + d.count, 0);
  return (
    <>
      <div className="admin-stats" aria-label="Business summary">
        {stats.map(([label, value, detail, Icon, color]) => (
          <section className="admin-stat" key={label}>
            <div className="flex items-center justify-between gap-3">
              <span>{label}</span>
              <span className={`admin-stat-icon ${color}`}>
                <Icon size={18} />
              </span>
            </div>
            <strong>{loading || error ? '—' : value}</strong>
            <small>{loading ? 'Loading summary…' : error ? 'Summary unavailable' : detail}</small>
          </section>
        ))}
      </div>
      <div className="admin-stats admin-referral-stats" aria-label="Referral rewards issued">
        {[
          [
            'Referral points issued',
            summary?.referralPointsIssued ?? 0,
            'Total points awarded to inviters',
            Gift,
          ],
          [
            'Referral credit issued',
            formatWalletMoney(summary?.referralCreditIssuedLkr ?? 0),
            'Lifetime credits / includes already spent rewards',
            Wallet,
          ],
          [
            'Rewarded referrals',
            summary?.rewardedReferrals ?? 0,
            'Referrals that received wallet credit',
            Users,
          ],
        ].map(([label, value, note, Icon]) => (
          <section className="admin-stat" key={label}>
            <div className="flex items-center justify-between gap-3">
              <span>{label}</span>
              <span className="admin-stat-icon violet">
                <Icon size={18} />
              </span>
            </div>
            <strong>{loading || error ? '--' : value}</strong>
            <small>{loading ? 'Loading rewards...' : error ? 'Rewards unavailable' : note}</small>
          </section>
        ))}
      </div>
      <div className="admin-overview-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Orders at a glance</h2>
              <p>Your order activity over the last 7 days</p>
            </div>
            <span className="admin-subtle-pill">Last 7 days</span>
          </div>
          {loading ? (
            <p className="admin-chart-message">Loading order activity…</p>
          ) : error ? (
            <p className="admin-chart-message">Order activity is unavailable.</p>
          ) : (
            <>
              <div className="admin-chart-total">
                <strong>{weekly}</strong>
                <span>orders placed</span>
                <span className="ml-auto text-muted">
                  <Activity size={18} />
                </span>
              </div>
              <div
                className="admin-bar-chart"
                role="img"
                aria-label={`Orders in the last 7 days: ${days.map((d) => `${d.label} ${d.count}`).join(', ')}`}
              >
                {days.map((day, i) => (
                  <div className="admin-bar-column" key={day.date}>
                    <span className="admin-bar-count">{day.count}</span>
                    <div className="admin-bar-track">
                      <div
                        className={`admin-bar ${i === 6 ? 'today' : ''}`}
                        style={{ height: `${(day.count / max) * 100}%` }}
                        title={`${day.date}: ${day.count} orders`}
                      />
                    </div>
                    <span>{day.label}</span>
                  </div>
                ))}
              </div>
              {weekly === 0 && (
                <p className="admin-chart-caption">
                  New orders will appear here as customers place them.
                </p>
              )}
            </>
          )}
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Recent activity</h2>
              <p>The latest updates from your orders</p>
            </div>
            <span className="admin-stat-icon blue">
              <Activity size={17} />
            </span>
          </div>
          {loading ? (
            <p className="admin-chart-message">Loading recent orders…</p>
          ) : error ? (
            <p className="admin-chart-message">Recent orders are unavailable.</p>
          ) : orders.length ? (
            <div className="admin-activity-list">
              {[...orders]
                .sort((a, b) => (b.reviewedAt || b.createdAt) - (a.reviewedAt || a.createdAt))
                .slice(0, 4)
                .map((order) => (
                  <div className="admin-activity" key={order.id}>
                    <span
                      className={`admin-activity-icon ${order.status === 'APPROVED' ? 'green' : order.status === 'REJECTED' || order.provisioningState === 'BLOCKED' ? 'amber' : 'violet'}`}
                    >
                      {order.status === 'APPROVED' ? (
                        <CheckCircle2 size={16} />
                      ) : order.provisioningState === 'BLOCKED' ? (
                        <AlertCircle size={16} />
                      ) : (
                        <ShoppingBag size={16} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <strong className="block truncate">
                        {order.customerName || 'Customer'}{' '}
                        <span>
                          {order.status === 'APPROVED'
                            ? '· approved'
                            : order.status === 'REJECTED'
                              ? '· rejected'
                              : '· new order'}
                        </span>
                      </strong>
                      <p className="truncate">
                        {order.name} · {order.dataGb} GB
                      </p>
                    </div>
                    <small>{formatDate(order.reviewedAt || order.createdAt)}</small>
                  </div>
                ))}
            </div>
          ) : (
            <div className="admin-activity-empty">
              <ShoppingBag size={28} />
              <strong>A fresh start</strong>
              <p>Customer orders will show up here.</p>
            </div>
          )}
          <Link to="/admin?view=payments" className="admin-panel-link">
            View all orders
            <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
    </>
  );
}
