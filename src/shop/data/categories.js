// What the pictures show. `k` is the category's name in the address (/prints?cat=basketball) and what a print
// carries as `cat`; it must be unique across the whole list. To file a print, give it one of these.
// A print may also carry a group's own `k` when none of the group's categories fit.
export const CATEGORY_GROUPS = [
  { k: 'sport', label: 'Спорт', items: [
    { k: 'basketball', label: 'Сагсан бөмбөг' },
    { k: 'football', label: 'Хөл бөмбөг' },
    { k: 'boxing', label: 'Бокс' },
    { k: 'ufc', label: 'UFC' },
    { k: 'tennis', label: 'Теннис' },
    { k: 'volleyball', label: 'Волейбол' },
    { k: 'bodybuilding', label: 'Бодибилдинг' },
  ] },
  { k: 'entertainment', label: 'Энтертайнмент', items: [
    { k: 'movies', label: 'Кино' },
    { k: 'anime', label: 'Аниме' },
    { k: 'games', label: 'Видео тоглоом' },
  ] },
  { k: 'nature', label: 'Байгаль', items: [
    { k: 'mountains', label: 'Уул' },
    { k: 'lakes-sea', label: 'Нуур, далай' },
    { k: 'forest', label: 'Ой мод' },
    { k: 'waterfalls', label: 'Хүрхрээ' },
    { k: 'desert', label: 'Цөл' },
    { k: 'flowers', label: 'Цэцэг, навч' },
    { k: 'animals', label: 'Ан амьтан' },
    { k: 'aurora', label: 'Туйлын туяа' },
  ] },
  { k: 'vehicles', label: 'Машин & Мотоцикл', items: [
    { k: 'supercars', label: 'Супер машин' },
    { k: 'luxury-cars', label: 'Тансаг машин' },
    { k: 'race-cars', label: 'Уралдааны машин' },
    { k: 'formula', label: 'Формула' },
    { k: 'motorcycles', label: 'Мотоцикл' },
  ] },
  { k: 'fantasy', label: 'Уран зөгнөлт', items: [
    { k: 'dragons', label: 'Луу' },
    { k: 'spirits', label: 'Лус савдаг' },
    { k: 'myths', label: 'Эртний домог' },
    { k: 'space', label: 'Сансар огторгуй' },
    { k: 'future', label: 'Ирээдүй' },
    { k: 'magic', label: 'Шидэт ертөнц' },
    { k: 'warriors', label: 'Дайчид' },
  ] },
  { k: 'music', label: 'Хөгжим', items: [
    { k: 'rock', label: 'Рок' },
    { k: 'hip-hop', label: 'Хип хоп' },
    { k: 'k-pop', label: 'К-Поп' },
    { k: 'pop', label: 'Поп хөгжим' },
    { k: 'jazz', label: 'Жазз хөгжим' },
    { k: 'legends', label: 'Домгууд' },
    { k: 'bands', label: 'Хамтлаг' },
    { k: 'albums', label: 'Альбом' },
    { k: 'instruments', label: 'Хөгжмийн зэмсэг' },
  ] },
  { k: 'art', label: 'Урлаг', items: [
    { k: 'digital-art', label: 'Дижитал зураг' },
    { k: 'minimalist', label: 'Минималист' },
    { k: 'abstract', label: 'Абстракт' },
    { k: 'painting', label: 'Уран зураг' },
    { k: 'pop-art', label: 'Поп зураг' },
    { k: 'watercolour', label: 'Усан будаг' },
  ] },
  { k: 'quotes', label: 'Онч үг' },
  { k: 'travel', label: 'Аялал', items: [
    { k: 'europe', label: 'Европ хотууд' },
    { k: 'asia', label: 'Ази хотууд' },
    { k: 'america', label: 'Америк хотууд' },
    { k: 'historic', label: 'Түүхэн барилга' },
    { k: 'landmarks', label: 'Дурсгалт газар' },
  ] },
  { k: 'kids', label: 'Хүүхдэд зориулсан', items: [
    { k: 'cute-animals', label: 'Өхөөрдөм амьтан' },
    { k: 'cartoons', label: 'Хүүхэлдэйн дүр' },
    { k: 'fairy-tales', label: 'Үлгэрийн баатар' },
    { k: 'learning', label: 'Сургалтын материал' },
  ] },
  { k: 'food', label: 'Хоол, унд', items: [
    { k: 'coffee', label: 'Кофе' },
    { k: 'cocktails', label: 'Коктейль' },
    { k: 'alcohol', label: 'Алкохоль' },
    { k: 'fast-food', label: 'Түргэн хоол' },
    { k: 'dessert', label: 'Десерт' },
    { k: 'fruit', label: 'Жимс' },
  ] },
  { k: 'holidays', label: 'Баярын өдөрт зориулсан', items: [
    { k: 'new-year', label: 'Шинэ жил' },
    { k: 'halloween', label: 'Хэллоуин' },
    { k: 'valentine', label: 'Валентин' },
    { k: 'tsagaan-sar', label: 'Цагаан сар' },
    { k: 'naadam', label: 'Наадам' },
    { k: 'birthday', label: 'Төрсөн өдөр' },
    { k: 'party', label: 'Үдэшлэг' },
  ] },
];

export const findCategory = (k) => CATEGORY_GROUPS.flatMap((g) => [g, ...(g.items ?? [])]).find((c) => c.k === k);
export const groupOf = (k) => CATEGORY_GROUPS.find((g) => g.k === k || g.items?.some((c) => c.k === k));

// A group holds everything in its categories.
export const inCategory = (print, k) => !!print.cat && (print.cat === k || groupOf(print.cat).k === k);
