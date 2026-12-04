const tones = {
  neutral: 'border-white/10 bg-white/3 text-slate-400',
  green: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  purple: 'border-violet-400/25 bg-violet-400/10 text-violet-200',
  orange: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
  red: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
};
export function Badge({ children, tone = 'neutral' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
