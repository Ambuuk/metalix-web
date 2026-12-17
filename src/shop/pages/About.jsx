import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import App from '../../App';
import ShopHeader from '../components/ShopHeader';
import { useTitle } from '../hooks';

// The first home page (old-home/), content and styles untouched, under the shop's header.
export default function About() {
  useTitle('Танилцуулга');
  const { hash } = useLocation();
  const [atPricing, setAtPricing] = useState(hash === '#pricing');

  useEffect(() => {
    const section = document.getElementById('pricing');

    // Underline the menu item for the part that is on screen.
    const seen = new IntersectionObserver(([e]) => setAtPricing(e.isIntersecting), { rootMargin: '-50% 0px' });
    seen.observe(section);

    // Opened at the prices: stay there if late fonts move them, unless the visitor scrolled in the meantime.
    const y = window.scrollY;
    if (Math.abs(section.getBoundingClientRect().top) < 2) {
      document.fonts.ready.then(() => {
        if (Math.abs(window.scrollY - y) < 2) section.scrollIntoView({ behavior: 'instant' });
      });
    }
    return () => seen.disconnect();
  }, []);

  return <App header={<div className="shop shop-bar"><ShopHeader active={atPricing ? 'Үнийн мэдээлэл' : 'Танилцуулга'} /></div>} />;
}
