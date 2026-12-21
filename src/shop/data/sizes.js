import { mountLabel, shapeLabel } from './content';

// The sizes on sale: dimensions in cm (the product page shows them true to scale), price in ₮. The backend prices
// orders from its own copy (`../metalix-be/src/lib/pricing.ts`): change both together, or checkout refuses with
// "prices changed". `k` is what the cart and the API use, `name` what customers read. `kind` is what it is made as:
// a metal `plate`, or a cloth mouse `pad` with a rubber base, which always lies wide. `mounts` are the MOUNTS keys a
// size is sold with, the default first ('none' for the pad); the backend checks the same list (`MOUNTS_FOR`).
// `thick` (cm) is the real thickness shown in the specs; the showcase draws metal at half of it (Showcase.tsx).
export const SIZES = [
  { k: 'A5', name: 'A5', kind: 'plate', short: 14.8, long: 21, thick: 0.7, price: 39000, mounts: ['wall', 'stand'] },
  { k: 'A4', name: 'A4', kind: 'plate', short: 21, long: 29.7, thick: 0.7, price: 59000, mounts: ['wall', 'stand'] },
  { k: 'A3', name: 'A3', kind: 'plate', short: 29.7, long: 42, thick: 0.95, price: 79000, mounts: ['wall'] },
  { k: 'A2', name: 'A2', kind: 'plate', short: 40, long: 60, thick: 1.15, price: 149000, mounts: ['wall'] },
  { k: 'MOUSEPAD', name: 'Хулганы дэвсгэр', kind: 'pad', short: 40, long: 45, thick: 0.4, price: 30000, mounts: ['none'] },
];

export const findSize = (k) => SIZES.find((s) => s.k === k);
export const money = (n) => `${n.toLocaleString('en-US')}₮`;

// `wide` products lie down, so their longer side comes first.
export const liesWide = (size, wide) => size.kind === 'pad' || !!wide;
export const dimensions = (size, wide) => (liesWide(size, wide) ? `${size.long} × ${size.short} см` : `${size.short} × ${size.long} см`);
/** "A4 · Хэвтээ · 29.7 × 21 см"; a mouse pad always lies the same way, so its direction is not mentioned. */
export const sizeText = ({ size, wide }) => [
  findSize(size).name,
  ...(hasMount(size) ? [shapeLabel(wide ? 'wide' : 'tall')] : []),
  dimensions(findSize(size), wide),
].join(' · ');
/** What was chosen, in short: "A3 · Хананд тогтоох бэхэлгээ", or only the name for a mouse pad (it has no mount). */
export const choiceText = ({ size, mount }) => (hasMount(size) ? `${findSize(size).name} · ${mountLabel(mount)}` : findSize(size).name);
/** The CSS that shows the kept part of a cropped picture in a box of the print's shape. @param {number} crop */
export const cropStyle = (crop) => ({ objectPosition: `${crop}% ${crop}%` });
export const hasMount = (k) => findSize(k).kind === 'plate';
export const priceOf = ({ size }) => findSize(size).price;
