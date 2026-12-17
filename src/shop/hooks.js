import { useEffect, useSyncExternalStore } from 'react';
import Lenis from 'lenis';

const motionQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)');

const subscribeMotion = (onChange) => {
  const mq = motionQuery();
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};

export const reducedMotion = () => motionQuery().matches;

export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, reducedMotion);
}

export function useTitle(title) {
  useEffect(() => { document.title = `Металикс — ${title}`; }, [title]);
}

// Notes a choice in the address of the page that is open, so the back button and a shared link bring it back.
// The router keeps its own data in history.state: pass it on.
export const noteInUrl = (url) => window.history.replaceState(window.history.state, '', url);

export function useSmoothScroll() {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.09, smoothWheel: true });
    return () => lenis.destroy();
  }, [reduced]);
}
