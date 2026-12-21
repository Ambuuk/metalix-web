// Single place for the app's addresses; main.jsx says which page each one opens.
export const ROUTES = {
  main: '/',
  about: '/about',
  pricing: '/about#pricing',
  category: '/prints',
  ai: '/ai',
  account: '/account',
  admin: '/admin', // admins only: the link shows only for them, and the API checks the role on every call
  checkout: '/checkout',
  orders: '/orders', // /orders/<id>: one of the signed-in customer's orders
};

/** @param {number} id */
export const orderUrl = (id) => `${ROUTES.orders}/${id}`;

/** @param {{ id: string, size?: string | null }} print */
export const productUrl = ({ id, size }) => `${ROUTES.category}/${id}${size ? `?size=${size}` : ''}`;

/** The list of prints, each opening in this size. @param {string} size  a SIZES key */
export const printsInSizeUrl = (size) => `${ROUTES.category}?size=${size}`;

export const CONTACT = { email: 'metalix.print@gmail.com', address: 'Баянзүрх дүүрэг, 26-р хороо, Time Tower apartment' };

export const SOCIAL = {
  facebook: 'https://www.facebook.com/profile.php?id=61587875326590',
  instagram: 'https://www.instagram.com/metalix.print/',
};

/** Where self-pickup orders are collected: Google Maps embed (shown on checkout) and a link that opens the place. */
export const PICKUP_MAP = {
  embed: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1071.3257313757483!2d106.9312998810881!3d47.902766117470016!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x5d969395e3fec939%3A0x4fdbd538c9878658!2s%22Time%20Tower%22%20Apartment!5e0!3m2!1sen!2smn!4v1797586588080!5m2!1sen!2smn',
  link: 'https://maps.google.com/?cid=5754427388771927640',
};

export const NAV = [
  { label: 'Танилцуулга', to: ROUTES.about },
  { label: 'Бэлэн зургууд', to: ROUTES.category },
  { label: 'Үнийн мэдээлэл', to: ROUTES.pricing },
];

/** Which way a picture or a print lies. `k` is what the cart and the API use. */
export const SHAPES = [{ k: 'tall', label: 'Босоо' }, { k: 'wide', label: 'Хэвтээ' }];

// "Order with your own picture": has a page like any print, but is not in the list.
export const OWN_PICTURE = { id: 'custom', name: 'Өөрийн зураг', size: 'A3', cats: [] };
/** The header's button to that page. */
export const ORDER_OWN = { label: 'Өөрийн зургаар захиалах', to: productUrl({ id: OWN_PICTURE.id }) };

/** The header's button to the AI page. */
export const AI_EDIT = { label: 'AI-р зургаа янзлах', to: ROUTES.ai };

// `k` is what the cart and the API use (the backend accepts exactly these); `label` is what customers read.
export const MOUNTS = [
  { k: 'wall', label: 'Хананд тогтоох бэхэлгээ' },
  { k: 'stand', label: 'Ширээний тавиур' },
];
/** @param {string} k */
export const shapeLabel = (k) => SHAPES.find((s) => s.k === k)?.label ?? k;
/** @param {string} k */
export const mountLabel = (k) => MOUNTS.find((m) => m.k === k)?.label ?? k;

/** Flat delivery fee in ₮ (self pickup is free). The backend's `src/lib/pricing.ts` has the same: change both. */
export const DELIVERY_FEE = 10000;

// A mouse pad (the MOUSEPAD size) is cloth, not metal: its own words on the product page.
export const PAD_COPY = {
  kicker: 'Хулганы дэвсгэр · Даавуун гадаргуу',
  intro: 'Таны зураг эсвэл манай цуглуулгын бүтээлийг зөөлөн даавуун дээр сублимацийн аргаар хэвлэнэ. Доод тал нь резинэн тул ширээн дээр гулсахгүй.',
  crop: 'Дэвсгэр 45 × 40 см тул зургийн илүү гарсан хэсэг тайрагдана. 3D харагдац дээр яг хэвлэгдэх хэсэг харагдаж байна.',
  panels: [
    { k: 'spec', t: 'Тодорхойлолт', d: 'Хэмжээ: 45 × 40 см\nГадаргуу: даавуу\nДоод тал: гулсдаггүй резин' },
    { k: 'care', t: 'Арчилгаа', d: 'Чийгтэй зөөлөн даавуугаар арчиж, тэгш газар хатаана.' },
  ],
};

// {ЗУЗААН} is filled in with the chosen size's thickness (`panelsFor`).
const PANELS = [
  { k: 'spec', t: 'Тодорхойлолт', d: 'Материал: сублимацийн бүрхүүлтэй хөнгөн цагаан хавтан\nЗузаан: {ЗУЗААН} см\nИрмэг: дугуйрсан булантай' },
  { k: 'care', t: 'Арчилгаа', d: 'Чийгтэй зөөлөн даавуугаар арчина. Хурц бодис, зүлгүүр хэрэглэхгүй.' },
];

/** The folding panels of the product page for a size (one of SIZES). */
export const panelsFor = (size) => (size.kind === 'pad'
  ? PAD_COPY.panels
  : PANELS.map((p) => ({ ...p, d: p.d.replace('{ЗУЗААН}', size.thick) })));
