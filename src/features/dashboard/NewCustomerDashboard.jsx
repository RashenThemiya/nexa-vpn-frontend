import { Link } from 'react-router';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Database,
  FileKey2,
  Layers3,
  LifeBuoy,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAuth } from '../auth/useAuth.js';
function DashboardLink({ to, children, secondary = false }) {
  return (
    <Link to={to} className={`welcome-button${secondary ? ' welcome-button-secondary' : ''}`}>
      {children}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
export function NewCustomerDashboard() {
  const { user } = useAuth();
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';
  return (
    <div className="dashboard-home">
      <section className="welcome-heading welcome-panel" aria-labelledby="welcome-title">
        <div>
          <p className="welcome-eyebrow">YOUR DASHBOARD</p>
          <h1 id="welcome-title">
            A fresh start. <span>A better connection.</span>
          </h1>
          <p>Welcome, {firstName}. Your NEXA account is ready. Find a plan to get connected.</p>
        </div>
        <DashboardLink to="/packages">
          <Package size={16} aria-hidden="true" />
          Get a plan
        </DashboardLink>
      </section>
      <section className="welcome-banner" aria-labelledby="welcome-banner-title">
        <div className="welcome-banner-copy">
          <p className="welcome-eyebrow">
            <Sparkles size={14} aria-hidden="true" /> MADE FOR YOUR EVERYDAY
          </p>
          <h2 id="welcome-banner-title">
            Your next connection
            <br />
            starts here.
          </h2>
          <p>
            Choose your package, keep track of your data and find your VPN configs. Everything in
            one place.
          </p>
          <Link to="/help" className="welcome-text-link">
            See how to get started <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="welcome-orbit welcome-orbit-one" />
          <div className="welcome-orbit welcome-orbit-two" />
          <div className="welcome-art-card">
            <span>NEXA VPN</span>
            <ShieldCheck size={72} strokeWidth={1.3} />
            <span>
              YOUR CONNECTION,
              <br />
              UPGRADED.
            </span>
          </div>
          <span className="welcome-art-chip welcome-art-chip-one">
            <Zap size={17} />
            Made for you
          </span>
          <span className="welcome-art-chip welcome-art-chip-two">
            <Check size={16} />
            One simple space
          </span>
          <span className="welcome-art-star welcome-art-star-one" />
          <span className="welcome-art-star welcome-art-star-two" />
        </div>
      </section>
      <section className="welcome-stats" aria-label="Subscription overview">
        <article className="welcome-panel welcome-stat welcome-stat-amber">
          <div className="welcome-stat-label">
            <span className="welcome-icon">
              <Zap size={18} />
            </span>
            <h2>Subscription status</h2>
          </div>
          <strong>No active plan</strong>
          <p>Choose a package to get started</p>
        </article>
        <article className="welcome-panel welcome-stat welcome-stat-blue">
          <div className="welcome-stat-label">
            <span className="welcome-icon">
              <Clock3 size={18} />
            </span>
            <h2>Days remaining</h2>
          </div>
          <strong aria-label="Not applicable">&mdash;</strong>
          <p>No active subscription</p>
        </article>
        <article className="welcome-panel welcome-stat welcome-stat-purple">
          <div className="welcome-stat-label">
            <span className="welcome-icon">
              <Database size={18} />
            </span>
            <h2>Data usage</h2>
          </div>
          <strong>0 B</strong>
          <div className="welcome-usage-track" aria-hidden="true">
            <span />
          </div>
          <p>No data used yet</p>
        </article>
      </section>
      <section
        className="welcome-panel welcome-connection"
        aria-labelledby="welcome-connection-title"
      >
        <h2 id="welcome-connection-title">
          <span className="welcome-icon">
            <Layers3 size={19} />
          </span>
          Your connection
        </h2>
        <div className="welcome-empty">
          <div className="welcome-empty-art" aria-hidden="true">
            <span />
            <FileKey2 size={35} strokeWidth={1.4} />
            <i className="welcome-empty-plus">+</i>
          </div>
          <h3>Your first connection is waiting.</h3>
          <p>
            No plan running yet. Once your payment is approved and your package is activated, your
            config links will appear here.
          </p>
          <DashboardLink to="/packages">Browse packages</DashboardLink>
          <span className="welcome-empty-footnote">
            <ShieldCheck size={13} aria-hidden="true" />
            Your configs stay private to your account
          </span>
        </div>
      </section>
      <section aria-labelledby="welcome-shortcuts-title">
        <h2 id="welcome-shortcuts-title" className="welcome-section-label">
          <Zap size={14} aria-hidden="true" />
          QUICK ACTIONS
        </h2>
        <div className="welcome-shortcuts">
          <Link className="welcome-panel welcome-shortcut" to="/packages">
            <span className="welcome-icon">
              <Package size={23} />
            </span>
            <div>
              <h3>Browse packages</h3>
              <p>Find a plan that works for you</p>
            </div>
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <Link className="welcome-panel welcome-shortcut" to="/orders">
            <span className="welcome-icon welcome-icon-blue">
              <ShoppingBag size={22} />
            </span>
            <div>
              <h3>View your orders</h3>
              <p>Payments, approvals and order history</p>
            </div>
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
      <section className="welcome-panel welcome-guide" aria-labelledby="welcome-guide-title">
        <div className="welcome-guide-heading">
          <div>
            <p className="welcome-eyebrow">LET'S GET YOU CONNECTED</p>
            <h2 id="welcome-guide-title">Three steps. One new connection.</h2>
          </div>
          <Link to="/help" className="welcome-text-link">
            Setup guide
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <ol>
          {[
            ['01', 'Pick your package', 'Choose the plan and data allowance you need.'],
            ['02', 'Complete your payment', 'Upload your receipt for the payment review.'],
            ['03', 'Import and connect', 'After activation, copy your config into your VPN app.'],
          ].map(([number, title, description]) => (
            <li key={number}>
              <span>{number}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
        <div className="welcome-help">
          <LifeBuoy size={16} aria-hidden="true" />
          <p>Need a hand getting started?</p>
          <Link to="/support">
            Talk to us
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
