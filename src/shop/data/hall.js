import anime from '../assets/hall/anime.jpg';
import basketball from '../assets/hall/basketball.jpg';
import filmPoster from '../assets/hall/film-poster.jpg';
import motorcyclist from '../assets/hall/motorcyclist.jpg';
import waterfall from '../assets/hall/waterfall.jpg';
import wedding from '../assets/hall/wedding.jpg';
import zeroTwo from '../assets/hall/zerotwo.jpg';

// The prints on sale: they hang in the 3D hall and fill the list. `art` is the picture and
// its size in px, `cat` its category from categories.js. To add one, put the file in assets/hall and list it here.
export const HALL_PRINTS = [
  { id: 'motorcyclist', cat: 'motorcycles', name: 'Мотоциклтой хөрөг', size: 'A3', rot: '-3deg', art: { src: motorcyclist, w: 888, h: 1200 } },
  { id: 'waterfall', cat: 'waterfalls', name: 'Хүрхрээ', size: 'A3', rot: '2deg', art: { src: waterfall, w: 852, h: 1200 } },
  { id: 'zerotwo', cat: 'anime', name: 'ZeroTwo', size: 'A3', rot: '-2deg', art: { src: zeroTwo, w: 828, h: 1200 } },
  { id: 'wedding', name: 'Хуримын зураг', size: 'A2', wide: true, rot: '2deg', art: { src: wedding, w: 1200, h: 800 } },
  { id: 'basketball', cat: 'basketball', name: 'Сагсан бөмбөг', size: 'A3', rot: '-4deg', art: { src: basketball, w: 792, h: 1200 } },
  { id: 'anime', cat: 'anime', name: 'Анимэ дүр', size: 'A4', rot: '3deg', art: { src: anime, w: 828, h: 1200 } },
  { id: 'film-poster', cat: 'movies', name: 'Киноны постер', size: 'A3', rot: '-2deg', art: { src: filmPoster, w: 780, h: 1200 } },
].map((p) => {
  // Size of the plate on a product card, whose stage is 4:5.
  const aspect = p.art.w / p.art.h;
  const [w, h] = aspect > 1 ? [78, 62.4 / aspect] : [85 * aspect, 68];
  return { ...p, w: `${w.toFixed(1)}%`, h: `${h.toFixed(1)}%` };
});
