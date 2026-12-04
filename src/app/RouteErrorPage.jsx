import { useRouteError } from 'react-router';
export function RouteErrorPage() {
  const error = useRouteError();
  const moduleFailed =
    /dynamically imported module|loading chunk|importing a module script|preload/i.test(
      error?.message || '',
    );
  return (
    <main className="mx-auto max-w-lg p-10 text-center" role="alert">
      <h1 className="mb-4 text-2xl font-semibold">
        {moduleFailed ? 'This page needs a refresh' : 'Unable to open this page'}
      </h1>
      <p className="mb-6 text-muted">
        {moduleFailed
          ? 'A website update or connection interruption prevented this page from loading. Reload to get the latest version.'
          : 'Please reload the page and try again.'}{' '}
        Your saved orders and customer records are safe.
      </p>
      <button type="button" className="link-button" onClick={() => window.location.reload()}>
        Reload page
      </button>
    </main>
  );
}
