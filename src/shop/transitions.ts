import { matchPath, useViewTransitionState } from 'react-router';
import { ROUTES } from './data/content';

/**
 * List ⇄ detail zoom (View Transitions API, driven by React Router's `viewTransition`).
 *
 * The print's plate carries this `view-transition-name` on both pages, but only while a transition to or from its
 * own page runs (names must be unique on a page, so the other cards stay unnamed). The browser then morphs the
 * card's plate into the detail page's plate, and the reverse on the way back. React Router replays the transition
 * on browser Back/Forward too. The CSS lives under "LIST ⇄ DETAIL ZOOM" in styles/shop.css.
 */
export const PRINT_ZOOM_NAME = 'print-zoom';

const PRODUCT_PATH = `${ROUTES.category}/:id`;

/** True while a view transition runs between the current page and this print's page. */
export function useZoomingTo(href: string): boolean {
  return useViewTransitionState(href);
}

/** Read by the page (root) animations in CSS: `in` moves toward a print, `out` back to a list. */
export function setZoomDirection(direction: 'in' | 'out') {
  document.documentElement.dataset.zoom = direction;
}

/** Zoom in when the destination is a print's page, out otherwise. */
export const markZoomDirection = (pathname: string) => setZoomDirection(matchPath(PRODUCT_PATH, pathname) ? 'in' : 'out');

/** Browser Back/Forward: the address has already changed when popstate fires. Call once, before the router starts. */
export function trackZoomDirectionOnHistory() {
  window.addEventListener('popstate', () => markZoomDirection(window.location.pathname));
}

export const supportsViewTransitions = () => typeof document.startViewTransition === 'function';

// ---- The 3D hall: its prints are pixels on a canvas, so a stand-in <img> carries the shared name instead. ----

export interface HallZoom {
  id: string;
  src: string;
  /** Where the print was on screen when it was opened (CSS px, viewport-relative). */
  rect: { left: number; top: number; width: number; height: number };
  viewport: [number, number];
}

let lastHallZoom: HallZoom | null = null;

/** Remembered when a print is opened from the hall, so coming back can land on the same spot. */
export function rememberHallZoom(zoom: HallZoom) {
  lastHallZoom = zoom;
}

/** The print the hall was left from, if the hall is reopening on it (same print in the address, same window size). */
export function returningHallZoom(hashId: string): HallZoom | null {
  const z = lastHallZoom;
  if (!z || z.id !== hashId || z.viewport[0] !== window.innerWidth || z.viewport[1] !== window.innerHeight) return null;
  return z;
}
