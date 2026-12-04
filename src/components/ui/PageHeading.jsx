export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <header className="page-heading mb-8 flex flex-wrap items-center justify-between gap-5">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {title}
        </h1>
        {description && <p className="mt-2 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}
