import { Link } from 'react-router';
import { ROUTES } from '../data/content';

const VIEWS = [
  { k: 'hall', label: '3D танхим', to: ROUTES.main },
  { k: 'list', label: 'Жагсаалт', to: ROUTES.category },
];

// Same products, two ways to look: walk the hall or browse the list.
export default function ViewToggle({ active }) {
  return (
    <nav className="segmented" aria-label="Харагдац">
      {VIEWS.map((v) => (v.k === active
        ? <a key={v.k} aria-current="page">{v.label}</a> // already here: nowhere to go
        : <Link key={v.k} to={v.to}>{v.label}</Link>))}
    </nav>
  );
}
