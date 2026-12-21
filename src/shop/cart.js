import { useSyncExternalStore } from 'react';

// The cart lives in localStorage, so every page of the site shows the same one.
// A line is a print from the shop or the customer's own (already uploaded) photo:
//   { key, kind: 'print', id, name, size, mount, orientation, qty }  id = the print's slug
//   { key, kind: 'custom', uploadId, image: { url, w, h }, name, size, mount, orientation, qty }
// `size` is a SIZES key, `mount` a MOUNTS key ('none' for a mouse pad), `orientation`
// 'tall' or 'wide' (missing on lines saved before it could be chosen: the picture's own). A print turned against its
// picture's direction also has `crop`, the part it keeps (0–100, see CropPicker.tsx). Prices are not stored: they come from sizes.js when shown,
// and the backend prices the order itself.
const KEY = 'metalix-cart-4'; // raise the number whenever lines saved before could no longer be ordered
const EMPTY = [];
export const MAX_QTY = 99;
const listeners = new Set();
// Older carts can hold choices that are not sold any more; don't leave them behind.
try { ['metalix-cart-2', 'metalix-cart-3'].forEach((k) => localStorage.removeItem(k)); } catch { /* storage off */ }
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

const clampQty = (n) => Math.min(MAX_QTY, Math.max(1, n));

// The same picture in the same size, mount, direction and crop is one line with a higher quantity.
export function addToCart({ qty, ...item }) {
  const key = [item.kind, item.kind === 'custom' ? item.uploadId : item.id, item.size, item.mount, item.orientation, item.crop].join('|');
  const cart = read();
  write(cart.some((l) => l.key === key)
    ? cart.map((l) => (l.key === key ? { ...l, qty: clampQty(l.qty + qty) } : l))
    : [...cart, { key, qty: clampQty(qty), ...item }]);
}

export const setLineQty = (key, qty) => write(read().map((l) => (l.key === key ? { ...l, qty: clampQty(qty) } : l)));
export const removeLine = (key) => write(read().filter((l) => l.key !== key));
/** The customer deleted this photo of theirs: it can't be ordered any more. */
export const removeUploadLines = (uploadId) => write(read().filter((l) => l.uploadId !== uploadId));
export const clearCart = () => write(EMPTY);

/**
 * What a line shows: its picture (and the part of it that is kept), whether it lies wide, and whether it left the shop (a print can be unpublished
 * while it sits in a cart; that is only known once the prints have loaded).
 * @param {{ kind: string, orientation?: string, crop?: number, id?: string, image?: { url: string, w: number, h: number } }} line
 * @param {(id: string) => any} find  usePrints().find
 * @param {string} status  usePrints().status
 */
export function lineView(line, find, status) {
  const lies = (own) => (line.orientation ? line.orientation === 'wide' : own);
  const crop = line.crop ?? 50;
  if (line.kind === 'custom') return { crop, thumb: line.image.url, wide: lies(line.image.w > line.image.h), gone: false };
  const print = find(line.id);
  return { crop, thumb: print?.art.src ?? null, wide: lies(!!print?.wide), gone: status === 'ready' && !print };
}
