import Corporate from '../components/Corporate';
import Featured from '../components/Featured';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import ShopHero from '../components/ShopHero';
import Steps from '../components/Steps';
import { useSmoothScroll, useTitle } from '../hooks';

export default function Home() {
  useTitle('Дэлгүүр');
  useSmoothScroll();

  return (
    <div className="shop">
      <div className="shop-announce">
        Байгууллагын бөөний захиалгад тусгай үнэ — <a href="#corporate">Үнийн санал авах</a>
      </div>
      <ShopHeader />
      <ShopHero />
      <Featured />
      <Steps />
      <Corporate />
      <ShopFooter />
    </div>
  );
}
