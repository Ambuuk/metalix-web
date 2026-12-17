// The sizes on sale: dimensions in cm, price in ₮. This is the only place to change them.
// `plate` is the longer side of the 3D plate on the product page, in px.
export const SIZES = [
  { k: 'A5', short: 14.8, long: 21, price: 39000, plate: 210 },
  { k: 'A4', short: 21, long: 29.7, price: 59000, plate: 270 },
  { k: 'A3', short: 29.7, long: 42, price: 79000, plate: 340 },
  { k: 'A2', short: 40, long: 60, price: 149000, plate: 420 },
];

export const findSize = (k) => SIZES.find((s) => s.k === k);
export const money = (n) => `${n.toLocaleString('en-US')}₮`;

// `wide` products lie down, so their longer side comes first.
export const dimensions = (size, wide) => (wide ? `${size.long} × ${size.short} см` : `${size.short} × ${size.long} см`);
export const sizeText = ({ size, wide }) => `${size} · ${dimensions(findSize(size), wide)}`;
export const priceOf = ({ size }) => findSize(size).price;
