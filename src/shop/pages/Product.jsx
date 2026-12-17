import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import PlateViewer from '../components/PlateViewer';
import ProductCard from '../components/ProductCard';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import { addToCart } from '../cart';
import { findProduct, MOUNTS, OWN_PICTURE, PANELS, productUrl, ROUTES } from '../data/content';
import { HALL_PRINTS } from '../data/hall';
import { dimensions, findSize, money, SIZES } from '../data/sizes';
import { noteInUrl, useSmoothScroll, useTitle } from '../hooks';
import { ShieldOutlineIcon, TruckIcon, UploadIcon } from '../icons';
import NotFound from './NotFound';

// A hall piece keeps its own shape on the 3D plate, so nothing of the picture is cut off.
const optionsFor = (item) => SIZES.map((s) => {
  const ratio = item.art ? Math.min(item.art.w, item.art.h) / Math.max(item.art.w, item.art.h) : s.short / s.long;
  const sides = [s.plate * ratio, s.plate];
  return { ...s, label: dimensions(s, item.wide), plate: item.wide ? sides.reverse() : sides };
});

export default function Product() {
  const item = findProduct(useParams().id);
  return item ? <Print item={item} /> : <NotFound />;
}

function Print({ item }) {
  useTitle(item.name);
  useSmoothScroll();

  const [query] = useSearchParams();
  const viewer = useRef(null);
  const [sizeKey, setSizeKey] = useState((findSize(query.get('size')) ?? findSize(item.size)).k);
  const [image, setImage] = useState(null);
  const [qty, setQty] = useState(1);
  const [mount, setMount] = useState(MOUNTS[0]);
  const [added, setAdded] = useState(false);
  const [panel, setPanel] = useState('spec');

  const options = optionsFor(item);
  const size = options.find((s) => s.k === sizeKey);
  const related = HALL_PRINTS.filter((p) => p !== item).slice(0, 4);

  const noPicture = item === OWN_PICTURE && !image;

  const chooseSize = (k) => {
    setSizeKey(k);
    noteInUrl(productUrl({ id: item.id, size: k }));
  };

  // Release the previous preview when it is replaced or the page unmounts.
  useEffect(() => () => { if (image) URL.revokeObjectURL(image); }, [image]);

  const onFile = (e) => {
    const file = e.target.files[0];
    if (!file?.type.startsWith('image/')) return;
    setImage(URL.createObjectURL(file));
    viewer.current.showFront();
  };

  const add = () => {
    addToCart({ id: item.id, name: item.name, size: size.k, mount, custom: !!image, qty });
    setAdded(true);
  };

  return (
    <div className="shop">
      <ShopHeader active="Бэлэн зургууд" />

      <main className="wrap shop-page">
        <nav className="crumbs" aria-label="Замын мөр">
          <Link to={ROUTES.home}>Дэлгүүр</Link><span aria-hidden="true">/</span>
          <Link to={ROUTES.category}>Металл зураг</Link><span aria-hidden="true">/</span>
          <span className="here">{item.name}</span>
        </nav>

        <div className="pdp">
          <PlateViewer ref={viewer} size={size} image={image ?? item.art?.src} />

          <div className="pdp-info">
            <div className="pdp-head">
              <span className="kicker">Металл зураг · Хөнгөн цагаан хавтан</span>
              <h1>{item.name}</h1>
              <div className="pdp-price">
                <span className="chrome">{money(size.price)}</span>
                <span>{size.k} · {size.label}</span>
              </div>
              <p>Таны зураг эсвэл манай цуглуулгын бүтээлийг сублимацийн аргаар металлд шингээнэ. Өнгө нь гадаргууд биш, бүрхүүлийн дотор байх тул зураасанд тэсвэртэй.</p>
            </div>

            <div className="pdp-field ruled" role="group" aria-label="Хэмжээ">
              <span className="pdp-label">Хэмжээ</span>
              <div className="size-opts">
                {options.map((s) => (
                  <button className="opt" type="button" key={s.k} aria-pressed={s.k === sizeKey} onClick={() => chooseSize(s.k)}>
                    <span className="t">{s.k}</span>
                    <span className="d">{s.label}</span>
                    <span className="p">{money(s.price)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pdp-field">
              <label className="pdp-label" htmlFor="shop-mount">Бэхэлгээ</label>
              <select className="field" id="shop-mount" value={mount} onChange={(e) => setMount(e.target.value)}>
                {MOUNTS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>

            <div>
              <input className="sr-only" id="shop-photo" type="file" accept="image/png, image/jpeg, image/webp" onChange={onFile} />
              <label className="photo-drop" htmlFor="shop-photo">
                <span className="ic"><UploadIcon /></span>
                <span className="copy">
                  <span className="t">Өөрийн зургаа оруулах</span>
                  <span className="d">
                    {image ? 'Зураг 3D харагдац дээр байршлаа — солих бол дахин сонгоно уу' : 'JPG · PNG — 3D харагдац дээр шууд харагдана'}
                  </span>
                </span>
              </label>
            </div>

            <div className="buy">
              <div className="qty" role="group" aria-label="Тоо ширхэг">
                <button type="button" aria-label="Хасах" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                <span aria-live="polite">{qty}</span>
                <button type="button" aria-label="Нэмэх" onClick={() => setQty(qty + 1)}>+</button>
              </div>
              <button className="shop-btn shop-btn-primary lifted add" type="button" disabled={noPicture} onClick={add}>
                {noPicture ? 'Зургаа оруулна уу' : added ? 'Сагсанд нэмэгдлээ ✓' : 'Сагсанд нэмэх'}
              </button>
              <button className="shop-btn shop-btn-outline now" type="button" disabled={noPicture}>Шууд захиалах</button>
            </div>

            <div className="pdp-notes">
              <span><TruckIcon /> Хүргэлт [ХУГАЦАА]</span>
              <span><ShieldOutlineIcon /> Хэвлэхээс өмнө харагдац батлана</span>
            </div>

            <div className="panels">
              {PANELS.map((p) => {
                const open = panel === p.k;
                return (
                  <div className="panel" key={p.k}>
                    <button type="button" aria-expanded={open} onClick={() => setPanel(open ? '' : p.k)}>
                      {p.t}<span aria-hidden="true">{open ? '−' : '+'}</span>
                    </button>
                    {open && <p>{p.d}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <section className="related">
          <div className="shop-head split">
            <h2>Танд таалагдаж магадгүй</h2>
            <Link className="more-link" to={ROUTES.category}>Бүгдийг үзэх →</Link>
          </div>
          <div className="product-grid">
            {related.map((p) => (
              <ProductCard key={p.id} item={p} />
            ))}
          </div>
        </section>
      </main>

      <ShopFooter compact />
    </div>
  );
}
