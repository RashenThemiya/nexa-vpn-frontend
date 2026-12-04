import { ArrowLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

const pages = {
  '/packages': ['Packages', '/', 'Back to dashboard'],
  '/orders': ['My orders', '/', 'Back to dashboard'],
  '/account': ['My account', '/', 'Back to dashboard'],
  '/wallet': ['Wallet', '/account', 'Back to my account'],
  '/referrals': ['Refer & earn', '/wallet', 'Back to wallet'],
  '/notifications': ['Notifications', '/', 'Back to dashboard'],
  '/support': ['Support', '/', 'Back to dashboard'],
  '/help': ['Setup guide', '/', 'Back to dashboard'],
};

export function CustomerPageNavigation({ pathname }) {
  const page = pages[pathname];
  if (!page) return null;
  return (
    <div className="customer-page-navigation">
      <Link to={page[1]} className="customer-back-link">
        <ArrowLeft size={15} />
        {page[2]}
      </Link>
      <nav aria-label="Page location">
        <Link to="/">Dashboard</Link>
        <ChevronRight size={12} />
        <span aria-current="page">{page[0]}</span>
      </nav>
    </div>
  );
}
