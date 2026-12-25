import { Link } from 'react-router';
import { EmptyState } from '../components/ui';

export function NotFoundPage() {
  return (
    <EmptyState title="Off route">
      That page does not exist.{' '}
      <Link to="/" className="font-semibold text-rope underline">
        Back to the dashboard
      </Link>
    </EmptyState>
  );
}
