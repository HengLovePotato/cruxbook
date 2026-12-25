import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '../api/hooks';
import { Spinner } from './ui';

/** Signed-in area: redirects to /login (remembering where you were going) when signed out. */
export function RequireAuth() {
  const { data: me, isPending } = useMe();
  const location = useLocation();
  if (isPending) return <Spinner />;
  if (!me)
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function PublicOnly() {
  const { data: me, isPending } = useMe();
  if (isPending) return <Spinner />;
  return me ? <Navigate to="/" replace /> : <Outlet />;
}
