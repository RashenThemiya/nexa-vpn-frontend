export function ErrorPage({ title = 'Something went wrong', message }) {
  return (
    <main className="mx-auto max-w-lg p-10 text-center" role="alert">
      <h1 className="mb-4 text-2xl font-semibold">{title}</h1>
      <p className="mb-6 text-muted">
        {message || 'We could not open this page. Please try again.'}
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        <button type="button" className="link-button" onClick={() => window.location.reload()}>
          Reload page
        </button>
        <a className="link-button" href={import.meta.env.BASE_URL}>
          Go to home
        </a>
      </div>
    </main>
  );
}
