import { Link } from 'react-router';
import { HERO_POINTS, OWN_PICTURE, productUrl, ROUTES } from '../data/content';
import { ShopArrowIcon, ShopCheckIcon } from '../icons';
import PlateArt from './PlateArt';

export default function ShopHero() {
  return (
    <section className="wrap shop-hero">
      <div className="shop-hero-copy">
        <span className="shop-pill">Сублимаци хэвлэл</span>
        <h1>Дурсамжаа <span className="thin">мөнхийн</span> <span className="chrome">металлд</span></h1>
        <p>
          Өнгийг металлын гадаргуу руу дулаан, даралтаар шингээдэг тул таны зураг бүдгэрэхгүй, зураасанд тэсвэртэй, гүн тод өнгөтэй үлдэнэ.
        </p>
        <div className="shop-actions">
          <Link className="shop-btn shop-btn-primary lifted" to={ROUTES.category}>Дэлгүүр үзэх <ShopArrowIcon /></Link>
          <Link className="shop-btn shop-btn-outline" to={productUrl({ id: OWN_PICTURE.id })}>Өөрийн зургаар захиалах</Link>
        </div>
        <div className="shop-hero-points">
          {HERO_POINTS.map((p) => <span key={p}><ShopCheckIcon /> {p}</span>)}
        </div>
      </div>

      <div className="shop-hero-art">
        <div className="hero-plate-back brushed"></div>
        <div className="hero-plate"><PlateArt sheen width="300" height="400" /></div>
        <span className="shop-tag hero-tag">Металл зураг · Гялгар гадаргуу</span>
      </div>
    </section>
  );
}
