import { useRouteError } from 'react-router';
import { ErrorPage } from './ErrorPage.jsx';
export function RouteErrorPage() {
  const error = useRouteError();
  const moduleFailed =
    /dynamically imported module|loading chunk|importing a module script|preload/i.test(
      error?.message || '',
    );
  return (
    <ErrorPage
      title={moduleFailed ? 'This page needs a refresh' : 'Unable to open this page'}
      message={moduleFailed
          ? 'A website update or connection interruption prevented this page from loading. Reload to get the latest version.'
          : 'Please reload the page and try again.'}
    />
  );
}
