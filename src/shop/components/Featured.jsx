import { Link } from 'react-router';
import { ROUTES } from '../data/content';
import { HALL_PRINTS } from '../data/hall';
import { ShopArrowIcon } from '../icons';
import ProductCard from './ProductCard';

export default function Featured() {
  return (
    <section className="shop-section alt">
      <div className="wrap shop-section-in">
        <div className="shop-head split">
          <div className="shop-head-copy">
            <span className="kicker">01 — Онцлох</span>
            <h2>Онцлох зургууд</h2>
          </div>
          <Link className="more-link" to={ROUTES.category}>Бүх зураг <ShopArrowIcon /></Link>
        </div>
        <div className="product-grid">
          {HALL_PRINTS.slice(0, 4).map((p) => (
            <ProductCard key={p.id} item={p} />
          ))}
        </div>
      </div>
    </section>
  );
}
