import { NavLink, useLocation } from 'react-router';
import { ROUTES } from '../shop/data/content';

/** The admin panel's sections. */
export default function AdminNav() {
  const { pathname } = useLocation();
  const inProducts = pathname === ROUTES.admin || pathname.startsWith(`${ROUTES.admin}/products`);
  return (
    <nav className="adm-tabs" aria-label="Админ цэс">
      <NavLink to={`${ROUTES.admin}/orders`}>Захиалга</NavLink>
      <NavLink to={ROUTES.admin} end className={inProducts ? 'active' : undefined} aria-current={inProducts ? 'page' : undefined}>
        Бүтээгдэхүүн
      </NavLink>
      <NavLink to={`${ROUTES.admin}/ai`}>AI зураг</NavLink>
    </nav>
  );
}
