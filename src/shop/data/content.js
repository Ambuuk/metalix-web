import { HALL_PRINTS } from './hall';

// Single place for the app's addresses; main.jsx says which page each one opens.
export const ROUTES = {
  main: '/',
  home: '/shop',
  about: '/about',
  pricing: '/about#pricing',
  category: '/prints',
};

export const productUrl = ({ id, size }) => `${ROUTES.category}/${id}${size ? `?size=${size}` : ''}`;

// Placeholders carried over from the design — replace with real values before launch.
export const CONTACT = { phone: '[УТАС]', email: '[И-МЭЙЛ]', address: '[ХАЯГ]' };

export const NAV = [
  { label: 'Танилцуулга', to: ROUTES.about },
  { label: 'Бэлэн зургууд', to: ROUTES.category },
  { label: 'Үнийн мэдээлэл', to: ROUTES.pricing },
];

export const FOOT_HELP = ['Хүргэлт', 'Буцаалт', 'Түгээмэл асуулт', 'Файл бэлтгэх заавар'];

export const HERO_POINTS = ['Ус, нарны гэрэлд тэсвэртэй', 'Гялгар гадаргуу', 'A5-аас A2 хүртэл 4 хэмжээ'];

export const STEPS = [
  { n: '01', t: 'Зургаа оруулах', d: 'JPG, PNG эсвэл PDF файлаа оруулна. Бид нягтралыг нь шалгаж өгнө.' },
  { n: '02', t: 'Хэмжээ, бэхэлгээ', d: 'Хэмжээ, бэхэлгээгээ сонгоод урьдчилсан харагдацыг батална.' },
  { n: '03', t: 'Сублимацийн хэвлэл', d: 'Өндөр дулаан, даралтаар будгийг металлын бүрхүүл рүү шингээнэ.' },
  { n: '04', t: 'Хүргэлт', d: 'Хамгаалалттай савлаж, [ХҮРГЭЛТИЙН ХУГАЦАА] дотор хүргэнэ.' },
];

export const SHAPES = [{ k: 'tall', label: 'Босоо' }, { k: 'wide', label: 'Хэвтээ' }];

// "Order with your own picture": has a page like any print, but is not in the list.
export const OWN_PICTURE = { id: 'custom', name: 'Өөрийн зураг', size: 'A3' };

export const findProduct = (id) => [...HALL_PRINTS, OWN_PICTURE].find((p) => p.id === id);

export const MOUNTS = ['Ханын далд бэхэлгээ', 'Ширээний тавиуртай', 'Бэхэлгээгүй'];

export const PANELS = [
  { k: 'spec', t: 'Тодорхойлолт', d: 'Материал: сублимацийн бүрхүүлтэй хөнгөн цагаан хавтан\nХэвлэх арга: дулааны сублимаци\nЗузаан: [ЗУЗААН]\nИрмэг: дугуйрсан булантай' },
  { k: 'care', t: 'Арчилгаа', d: 'Чийгтэй зөөлөн даавуугаар арчина. Хурц бодис, зүлгүүр хэрэглэхгүй.' },
  { k: 'ship', t: 'Хүргэлт ба буцаалт', d: 'Хүргэлт: [ХУГАЦАА]\nБуцаалт: [БУЦААЛТЫН НӨХЦӨЛ]' },
];
