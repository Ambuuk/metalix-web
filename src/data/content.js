import { mountLabel, printsInSizeUrl } from '../shop/data/content';
import { dimensions, SIZES } from '../shop/data/sizes';

export const STEPS = [
  { n: "01", t: "Upload", d: "Send a high-res file or your negative. We profile color and flag anything that won’t hold at scale." },
  { n: "02", t: "Proof", d: "We calibrate to your screen and ship a small test plate so you approve the real surface, not a guess." },
  { n: "03", t: "Sublimate", d: "Heat and pressure fuse the dye into the coated aluminum at 400°F — a permanent gas-to-solid bond." },
  { n: "04", t: "Finish", d: "Edge-polished, float-mounted, signed and crated. On your wall inside 72 hours of approval." },
];

// What the price cards say about each size. The size, price, thickness and mounts come from the shop's own list
// (src/shop/data/sizes.js), so the cards always match it.
const TIER_COPY = {
  A5: { desc: "А5 цаасны хэмжээтэй. Ширээн дээрээ тавих, хүнд бэлэглэхэд тохиромжтой." },
  A4: { desc: "А4 цаасны хэмжээтэй. Ширээн дээрээ тавих, хананд өлгөхөд тохиромжтой." },
  A3: { desc: "А3 цаасны хэмжээтэй. Хэт том биш бөгөөд хэт жижиг биш. Хананд өлгөхөд тохиромжтой.", feat: true },
  A2: { desc: "Хамгийн том хэмжээ. Хананд өлгөхөд хамгийн тохиромжтой." },
  MOUSEPAD: { desc: "Дуртай зургаа ажлын ширээн дээрээ. Өөртөө болон бэлгэнд тохиромжтой." },
};

export const TIERS = SIZES.map((s) => ({
  tier: s.name,
  ...TIER_COPY[s.k],
  cur: "₮", val: s.price.toLocaleString('en-US'),
  from: dimensions(s),
  feats: s.kind === 'pad'
    ? ["Даавуун гадаргуу", "Гулсдаггүй резинэн суурь"]
    : [`${s.thick} см зузаан`, "Мөлгөр булан", ...s.mounts.map(mountLabel)],
  cta: "Захиалах",
  href: printsInSizeUrl(s.k),
}));
