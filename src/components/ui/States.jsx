import { Inbox, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Button } from './Button.jsx';
import { Card } from './Card.jsx';
export function LoadingState({ label = 'Loading your workspace…' }) {
  return (
    <div
      role="status"
      className="flex min-h-48 items-center justify-center gap-3 text-sm text-muted"
    >
      <LoaderCircle className="animate-spin" size={20} />
      {label}
    </div>
  );
}
export function ErrorState({ error, onRetry }) {
  return (
    <Card className="text-center">
      <TriangleAlert className="mx-auto mb-3 text-amber-300" />
      <p role="alert" className="mb-4 text-sm text-rose-200">
        {error?.message || 'Unable to load this page.'}
      </p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </Card>
  );
}
export function EmptyState({ title, description, action }) {
  return (
    <Card className="py-16 text-center">
      <Inbox className="mx-auto mb-5 text-violet-300" size={34} />
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mx-auto mb-6 mt-2 max-w-md text-sm leading-6 text-muted">{description}</p>
      {action}
    </Card>
  );
}
