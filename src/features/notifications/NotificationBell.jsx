import { useEffect } from 'react';
import { Link } from 'react-router';
import { Bell } from 'lucide-react';
import { useResource } from '../../hooks/useResource.js';
import { useAuth } from '../auth/useAuth.js';
import './notifications.css';
export function NotificationBell() {
  const { user } = useAuth(),
    resource = useResource('/notifications/unread'),
    refresh = resource.refresh;
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const timer = setInterval(tick, 30000);
    window.addEventListener('notifications-changed', refresh);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('notifications-changed', refresh);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);
  const unread = resource.data?.unread;
  return (
    <Link
      className="notification-bell"
      to={user.role === 'ADMIN' ? '/admin/notifications' : '/notifications'}
      aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
    >
      <Bell size={19} />
      {unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
    </Link>
  );
}
