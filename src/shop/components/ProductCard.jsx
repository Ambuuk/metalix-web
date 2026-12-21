import { Link } from 'react-router';
import { productUrl } from '../data/content';
import { useReducedMotion } from '../hooks';
import { markZoomDirection, PRINT_ZOOM_NAME, useZoomingTo } from '../transitions';

// No size or price here: every print comes in every size, and the choice is made on its page.
// `size`: a SIZES key its page should open in, when the visitor already chose one.
// `zoom`: opening the print zooms this plate into the print's page (off where that page itself is showing).
export default function ProductCard({ item, size, zoom = true }) {
  const href = productUrl({ id: item.id, size });
  const zooming = useZoomingTo(href) && zoom;
  const reduced = useReducedMotion();
  const animate = zoom && !reduced;

  return (
    <Link className="card-link product-card" to={href} viewTransition={animate} onClick={() => animate && markZoomDirection(href)}>
      <div className="product-stage">
        <span
          className="product-plate brushed"
          style={{ width: item.w, height: item.h, transform: `rotate(${item.rot})`, viewTransitionName: zooming ? PRINT_ZOOM_NAME : undefined }}
        >
          <img src={item.art.src} alt="" loading="lazy" />
        </span>
      </div>
      <span className="product-name">{item.name}</span>
    </Link>
  );
}
