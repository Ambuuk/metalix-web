import { useSyncExternalStore } from 'react';

// The cart lives in localStorage, so every page of the site shows the same one.
const KEY = 'metalix-cart-2'; // raise the number whenever the shape of a line changes
const EMPTY = [];
const listeners = new Set();
let raw = null;
let lines = EMPTY;

function read() {
  let next;
  try { next = localStorage.getItem(KEY); } catch { return lines; }
  if (next !== raw) {
    raw = next;
    try { lines = JSON.parse(next) ?? EMPTY; } catch { lines = EMPTY; }
    if (!Array.isArray(lines)) lines = EMPTY;
  }
  return lines;
}

function write(next) {
  lines = next;
  // Without storage (some private modes) the cart still works until the page is left.
  try { localStorage.setItem(KEY, JSON.stringify(next)); raw = localStorage.getItem(KEY); } catch { /* keep in memory */ }
  listeners.forEach((l) => l());
}

function subscribe(onChange) {
  listeners.add(onChange);
  window.addEventListener('storage', onChange); // another tab
  window.addEventListener('pageshow', onChange); // back button
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onChange);
    window.removeEventListener('pageshow', onChange);
  };
}

export const useCart = () => useSyncExternalStore(subscribe, read);

// The same product in the same size and mount is one line with a higher quantity.
export function addToCart({ qty, ...item }) {
  const key = [item.id, item.size, item.mount, item.custom].join('|');
  const cart = read();
  write(cart.some((l) => l.key === key)
    ? cart.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
    : [...cart, { key, qty, ...item }]);
}

export const setLineQty = (key, qty) => write(read().map((l) => (l.key === key ? { ...l, qty: Math.max(1, qty) } : l)));
export const removeLine = (key) => write(read().filter((l) => l.key !== key));
