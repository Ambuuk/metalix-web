import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/context';
import ShopFooter from '../shop/components/ShopFooter';
import ShopHeader from '../shop/components/ShopHeader';
import { ROUTES } from '../shop/data/content';
import NotFound from '../shop/pages/NotFound';
import AdminNav from './AdminNav';
import './admin.css';

/**
 * Wraps every /admin page. Signed out → sign-in page (and back here after). Signed in without the admin role →
 * the ordinary 404, so the panel's existence isn't advertised. This only decides what to show: every admin API
 * call is checked for the admin role by the backend, whatever the client does.
 */
export default function AdminLayout() {
  const auth = useAuth();
  const { pathname } = useLocation();

  if (auth.status === 'signed-out') {
    return <Navigate to={`${ROUTES.account}?next=${encodeURIComponent(pathname)}`} replace />;
  }
  if (auth.status === 'signed-in' && auth.user.role !== 'admin') return <NotFound />;

  return (
    <div className="shop admin">
      <ShopHeader active="Админ" />
      <main className="wrap shop-page adm-page" aria-busy={auth.status === 'loading'}>
        {auth.status === 'loading' && <p className="account-note">Ачаалж байна…</p>}
        {auth.status === 'error' && (
          <div className="adm-state" role="alert">
            <p className="account-error">{auth.error ?? 'Сервертэй холбогдож чадсангүй.'}</p>
            <button className="shop-btn shop-btn-outline" type="button" onClick={auth.retry}>Дахин оролдох</button>
          </div>
        )}
        {auth.status === 'signed-in' && (
          <>
            <AdminNav />
            <Outlet />
          </>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
