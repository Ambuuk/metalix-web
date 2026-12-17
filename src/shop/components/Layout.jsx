import { useEffect } from 'react';
import { Outlet, ScrollRestoration, useNavigate } from 'react-router';
import { reducedMotion } from '../hooks';

// Around every page: a new page opens at the top (or at its #section), the back button returns to the same spot.
export default function Layout() {
  const navigate = useNavigate();

  // Plain <a> tags, such as those in the first home page's content, know nothing of the router:
  // keep their links inside the app, and glide to the #sections of the page that is open.
  useEffect(() => {
    const onClick = (e) => {
      const link = e.target.closest?.('a[href]');
      if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = link.getAttribute('href');
      if (href.startsWith('#')) {
        e.preventDefault();
        const section = href === '#' ? document.documentElement : document.getElementById(href.slice(1));
        section?.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth' });
      } else if (href.startsWith('/')) {
        e.preventDefault();
        navigate(href);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [navigate]);

  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
