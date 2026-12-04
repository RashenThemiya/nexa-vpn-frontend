import './button.css';
import { LoaderCircle } from 'lucide-react';
const variants = {
  primary:
    'border-violet-400/50 bg-violet-500 text-white shadow-lg shadow-violet-500/10 hover:bg-violet-400',
  secondary:
    'border-line bg-surface-raised text-slate-200 hover:border-violet-400/50 hover:bg-white/5',
  danger: 'border-rose-400/25 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20',
};
export function Button({
  children,
  variant = 'secondary',
  busy = false,
  className = '',
  type = 'button',
  disabled,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      data-variant={variant}
      className={`portal-button inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    >
      {busy && <LoaderCircle size={15} className="animate-spin" />}
      {children}
    </button>
  );
}
