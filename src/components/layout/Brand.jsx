import { Link } from 'react-router';
export function Brand({ to = '/' }) {
  return (
    <Link to={to} className="flex shrink-0 items-center gap-2.5 font-bold tracking-widest">
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-violet-300 to-violet-600 text-2xl font-black italic text-white shadow-lg shadow-violet-500/15">
        N
      </span>
      <span>
        NEXA <span className="text-xs font-normal text-muted">VPN</span>
      </span>
    </Link>
  );
}
