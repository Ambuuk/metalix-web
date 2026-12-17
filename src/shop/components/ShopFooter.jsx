import { Link } from 'react-router';
import { CONTACT, FOOT_HELP, NAV, ROUTES } from '../data/content';
import Brand from './Brand';

export default function ShopFooter({ compact = false }) {
  if (compact) {
    return (
      <footer className="shop-footer">
        <div className="wrap shop-foot-compact">
          <Brand />
          <span>© 2026 Металикс · {CONTACT.phone} · {CONTACT.email}</span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="shop-footer">
      <div className="wrap shop-foot-full">
        <div className="shop-foot-cols">
          <div className="shop-foot-brand">
            <Brand />
            <p>Металл сублимацийн хэвлэл — дурсамж, брэндээ бат бөх металлд.</p>
            <label htmlFor="shop-news">Шинэ бүтээгдэхүүний мэдээлэл авах</label>
            <div className="shop-news">
              <input className="field" id="shop-news" type="email" placeholder="И-мэйл хаяг" />
              <button className="shop-btn shop-btn-primary" type="button">Бүртгүүлэх</button>
            </div>
          </div>
          <nav className="shop-foot-col" aria-label="Дэлгүүр">
            <span className="kicker">Дэлгүүр</span>
            <Link to={ROUTES.main}>3D танхим</Link>
            {NAV.map((n) => <Link key={n.label} to={n.to}>{n.label}</Link>)}
          </nav>
          <nav className="shop-foot-col" aria-label="Тусламж">
            <span className="kicker">Тусламж</span>
            {FOOT_HELP.map((l) => <a key={l} href="#">{l}</a>)}
          </nav>
          <div className="shop-foot-col contact">
            <span className="kicker">Холбоо барих</span>
            <span>{CONTACT.phone}</span>
            <span>{CONTACT.email}</span>
            <span>{CONTACT.address}</span>
          </div>
        </div>
        <div className="shop-foot-bottom">
          <span>© 2026 Металикс. Бүх эрх хуулиар хамгаалагдсан.</span>
          <span>Үйлчилгээний нөхцөл · Нууцлалын бодлого</span>
        </div>
      </div>
    </footer>
  );
}
