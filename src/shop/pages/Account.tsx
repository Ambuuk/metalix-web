import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/context';
import AuthButtons from '../components/AuthButtons';
import MyAiImages from '../components/MyAiImages';
import MyOrders from '../components/MyOrders';
import MyPhotos from '../components/MyPhotos';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import { useTitle } from '../hooks';

/** `?next=` may only point inside this site: a path, never `//host` or a full URL. */
const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : null);

const dateFmt = new Intl.DateTimeFormat('mn-MN', { year: 'numeric', month: 'long', day: 'numeric' });

export default function Account() {
  const auth = useAuth();
  const navigate = useNavigate();
  const next = safeNext(useSearchParams()[0].get('next'));
  useTitle(auth.status === 'signed-in' ? 'Миний бүртгэл' : 'Нэвтрэх');

  // Signed in and sent here from another page: go back there.
  useEffect(() => {
    if (auth.status === 'signed-in' && next) navigate(next, { replace: true });
  }, [auth.status, next, navigate]);

  return (
    <div className="shop">
      <ShopHeader active={undefined} />
      <main className="wrap shop-page account" aria-busy={auth.status === 'loading'}>
        {auth.status === 'loading' && <p className="account-note">Ачаалж байна…</p>}

        {auth.status === 'signed-out' && (
          <section className="account-card" aria-labelledby="account-title">
            <span className="kicker">Бүртгэл</span>
            <h1 id="account-title">Нэвтрэх</h1>
            <p className="account-note">Захиалгаа хянах, хадгалсан зургуудаа харахын тулд нэвтэрнэ үү.</p>
            <AuthButtons pending={auth.pending} onSelect={(id) => void auth.signIn(id)} />
            {auth.error && <p className="account-error" role="alert">{auth.error}</p>}
            <p className="account-fine">
              Нэвтэрснээр та манай үйлчилгээний нөхцөл болон нууцлалын бодлогыг зөвшөөрсөнд тооцогдоно.
            </p>
          </section>
        )}

        {auth.status === 'error' && (
          <section className="account-card" aria-labelledby="account-title">
            <span className="kicker">Бүртгэл</span>
            <h1 id="account-title">Холбогдож чадсангүй</h1>
            <p className="account-error" role="alert">{auth.error}</p>
            <div className="shop-actions">
              <button type="button" className="shop-btn shop-btn-primary" onClick={auth.retry}>Дахин оролдох</button>
              <button type="button" className="shop-btn shop-btn-outline" onClick={() => void auth.signOut()}>Гарах</button>
            </div>
          </section>
        )}

        {auth.status === 'signed-in' && (
          <section className="account-card" aria-labelledby="account-title">
            <span className="kicker">Миний бүртгэл</span>
            <div className="account-profile">
              {auth.user.photoUrl && (
                <img src={auth.user.photoUrl} alt="" width={64} height={64} referrerPolicy="no-referrer" />
              )}
              <div>
                <h1 id="account-title">{auth.user.displayName ?? 'Хэрэглэгч'}</h1>
                {auth.user.email && <p className="account-note">{auth.user.email}</p>}
              </div>
            </div>
            <dl className="account-facts">
              <div><dt>Бүртгүүлсэн</dt><dd>{dateFmt.format(new Date(auth.user.createdAt))}</dd></div>
              {auth.user.role === 'admin' && <div><dt>Эрх</dt><dd>Админ</dd></div>}
            </dl>
            {auth.error && <p className="account-error" role="alert">{auth.error}</p>}
            <div className="shop-actions">
              <button type="button" className="shop-btn shop-btn-outline" onClick={() => void auth.signOut()}>Гарах</button>
            </div>
          </section>
        )}

        {auth.status === 'signed-in' && <><MyOrders /><MyPhotos /><MyAiImages /></>}
      </main>
      <ShopFooter />
    </div>
  );
}
