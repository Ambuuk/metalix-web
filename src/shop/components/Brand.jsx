import { Link } from 'react-router';
import logo from '../assets/logo.png'; // small copy of src/assets/logo-no-bg.png
import { ROUTES } from '../data/content';

export default function Brand() {
  return (
    <Link className="shop-brand" to={ROUTES.main} aria-label="Металикс нүүр хуудас">
      <img src={logo} alt="" width="43" height="32" /> Металикс
    </Link>
  );
}
