import { Link } from 'react-router';
import { productUrl } from '../data/content';

// No size or price here: every print comes in every size, and the choice is made on its page.
export default function ProductCard({ item }) {
  return (
    <Link className="card-link product-card" to={productUrl({ id: item.id })}>
      <div className="product-stage">
        <span className="product-plate brushed" style={{ width: item.w, height: item.h, transform: `rotate(${item.rot})` }}>
          <img src={item.art.src} alt="" loading="lazy" />
        </span>
      </div>
      <span className="product-name">{item.name}</span>
    </Link>
  );
}
