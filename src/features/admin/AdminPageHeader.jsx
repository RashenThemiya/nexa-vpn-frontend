export function AdminPageHeader({
  title,
  description,
  eyebrow = 'NEXA WORKSPACE',
  icon: Icon,
  children,
}) {
  return (
    <header className="admin-page-heading admin-page-hero">
      <div className="admin-page-hero-identity">
        {Icon && (
          <span className="admin-page-hero-icon">
            <Icon size={25} aria-hidden="true" />
          </span>
        )}
        <div>
          <p className="admin-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="admin-page-hero-description">{description}</p>
        </div>
      </div>
      {children && <div className="admin-heading-actions">{children}</div>}
    </header>
  );
}
