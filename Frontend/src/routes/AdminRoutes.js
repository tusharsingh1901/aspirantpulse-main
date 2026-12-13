import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { getUserProfile } from '../services/users/user';

/**
 * Requires login + role === ADMIN.
 * Nest inside ProtectedRoutes or use alone (checks token via getme).
 */
const AdminRoutes = () => {
  const [state, setState] = useState({ loading: true, isAdmin: false, authed: false });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getUserProfile();
        if (cancelled) return;
        const role = res?.data?.role;
        setState({
          loading: false,
          authed: Boolean(res?.success),
          isAdmin: role === 'ADMIN',
        });
      } catch {
        if (!cancelled) {
          setState({ loading: false, authed: false, isAdmin: false });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.loading) {
    return (
      <div className="page-container py-16 text-center text-ink-muted">
        Checking admin access…
      </div>
    );
  }

  if (!state.authed) {
    return <Navigate to="/login" replace />;
  }

  if (!state.isAdmin) {
    return (
      <div className="page-container py-16 max-w-lg mx-auto text-center">
        <h1 className="text-xl font-bold text-ink mb-2">Admin only</h1>
        <p className="text-ink-muted text-sm">
          Your account does not have the ADMIN role. Ask a maintainer to set{' '}
          <code className="text-xs bg-surface-muted px-1.5 py-0.5 rounded">role: &quot;ADMIN&quot;</code>{' '}
          on your user document in MongoDB.
        </p>
      </div>
    );
  }

  return <Outlet />;
};

export default AdminRoutes;
