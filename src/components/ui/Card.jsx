export function Card({ children, className = '', ...props }) {
  return (
    <section
      className={`portal-card rounded-2xl border border-line bg-gradient-to-br from-surface-raised to-surface p-5 sm:p-6 ${className}`}
      {...props}
    >
      {children}
    </section>
  );
}
