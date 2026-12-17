import { Link } from 'react-router';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import { ROUTES } from '../data/content';
import { useTitle } from '../hooks';

export default function NotFound() {
  useTitle('Хуудас олдсонгүй');

  return (
    <div className="shop">
      <ShopHeader />
      <main className="wrap shop-page not-found">
        <span className="kicker">404</span>
        <h1>Хуудас <span className="chrome">олдсонгүй</span></h1>
        <p>Хаяг буруу эсвэл энэ хуудас байхгүй болсон байна.</p>
        <div className="shop-actions">
          <Link className="shop-btn shop-btn-primary lifted" to={ROUTES.category}>Бэлэн зургууд</Link>
          <Link className="shop-btn shop-btn-outline" to={ROUTES.main}>Нүүр хуудас</Link>
        </div>
      </main>
      <ShopFooter compact />
    </div>
  );
}
