import { CONTACT } from '../data/content';
import Brand from './Brand';
import SocialLinks from './SocialLinks';

export default function ShopFooter() {
  return (
    <footer className="shop-footer">
      <div className="wrap shop-foot">
        <Brand />
        <span>© 2026 Металикс · <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></span>
        <div className="shop-social"><SocialLinks /></div>
      </div>
    </footer>
  );
}
