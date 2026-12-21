import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import ProductCard from '../components/ProductCard';
import CropPicker from '../components/CropPicker';
import Showcase from '../components/Showcase';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import { useAuth } from '../../auth/context';
import { checkImage } from '../../lib/image-check';
import { addToCart, MAX_QTY } from '../cart';
import AuthButtons from '../components/AuthButtons';
import LoadStatus from '../components/LoadStatus';
import { MOUNTS, ORDER_OWN, OWN_PICTURE, PAD_COPY, panelsFor, productUrl, ROUTES, SHAPES } from '../data/content';
import { orderErrorMessage, uploadPhoto } from '../data/orders';
import { usePrints } from '../data/products';
import { dimensions, findSize, liesWide, money, SIZES } from '../data/sizes';
import { noteInUrl, useReducedMotion, useSmoothScroll, useTitle } from '../hooks';
import { ChevronLeftIcon, ShieldOutlineIcon, TruckIcon, UploadIcon } from '../icons';
import { PRINT_ZOOM_NAME, setZoomDirection, supportsViewTransitions, useZoomingTo } from '../transitions';
import NotFound from './NotFound';

// The sizes with the real width and height in cm for the showcase. On metal a print keeps its own shape, so nothing
// of the picture is cut off, unless it is `turned` against the picture's own direction: then it is the size's plain
// sheet and the picture is cropped to fill it. A mouse pad is always 45 × 40, whatever the picture.
const optionsFor = (item, wide, turned) => SIZES.map((s) => {
  const ratio = item.art && s.kind === 'plate' && !turned ? Math.min(item.art.w, item.art.h) / Math.max(item.art.w, item.art.h) : s.short / s.long;
  const sides = [s.long * ratio, s.long];
  return { ...s, label: dimensions(s, wide), cm: liesWide(s, wide) ? sides.reverse() : sides };
});

const photoFromUpload = (upload) => upload && { file: null, preview: upload.url, w: upload.width, h: upload.height, upload };

/** Where a tall picture is cropped at first when it is printed wide: near the top, where faces usually are. */
const HEADS = 20;

/** How long the plate takes to turn face-on before zooming out (the viewer's own 0.5 s ease, nearly done). */
const TURN_FACE_ON_MS = 420;

export default function Product() {
  const { id } = useParams();
  const { status, prints, find, retry } = usePrints();
  if (id === OWN_PICTURE.id) return <Print item={OWN_PICTURE} prints={prints} />;
  const item = find(id);
  if (item) return <Print item={item} prints={prints} />;
  if (status === 'ready') return <NotFound />;
  return <Waiting status={status} onRetry={retry} />;
}

// Opened directly (not from the list or the hall): the prints are still on their way.
function Waiting({ status, onRetry }) {
  useTitle('Металл зураг');
  return (
    <div className="shop">
      <ShopHeader active="Бэлэн зургууд" />
      <main className="wrap shop-page">
        <LoadStatus status={status} what="Зургийг" onRetry={onRetry} />
      </main>
      <ShopFooter />
    </div>
  );
}

function Print({ item, prints }) {
  useTitle(item.name);
  useSmoothScroll();

  const [query] = useSearchParams();
  const location = useLocation();
  const viewer = useRef(null);
  const [sizeKey, setSizeKey] = useState((findSize(query.get('size')) ?? findSize(item.size)).k);
  // The customer's own photo: the file, its on-screen preview, and once uploaded, the server's record.
  // An AI picture arrives here already uploaded (router state from AiPicture.tsx's "print it" link).
  const [photo, setPhoto] = useState(() => (item === OWN_PICTURE ? photoFromUpload(location.state?.upload) : null));
  const [photoError, setPhotoError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [askSignIn, setAskSignIn] = useState(false);
  const [qty, setQty] = useState(1);
  const [mount, setMount] = useState(MOUNTS[0].k);
  const [way, setWay] = useState(null); // 'tall' | 'wide' once chosen; null = the way the picture lies
  const [cropAt, setCropAt] = useState(null); // the part a turned print keeps (0–100); null = not chosen yet
  const [added, setAdded] = useState(false);
  const [panel, setPanel] = useState('spec');
  const [leaving, setLeaving] = useState(false);

  const auth = useAuth();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  // While zooming in from a card or back out to it, the plate is held face-on and carries the shared name.
  const zooming = useZoomingTo(productUrl({ id: item.id }));

  // A print lies the way its picture does until the customer turns it.
  const picture = photo ?? item.art; // none on the own-photo page before a photo is chosen
  const pictureWide = !!picture && picture.w > picture.h;
  const wide = way ? way === 'wide' : pictureWide;
  const turned = wide !== pictureWide;
  const options = optionsFor(item, wide, turned);
  const size = options.find((s) => s.k === sizeKey);
  const isPad = size.kind === 'pad';
  const orientation = isPad || wide ? 'wide' : 'tall';
  // The chosen mount where this size is sold with it, else the size's default (A3 and A2 only hang on a wall).
  const crop = turned && !isPad && picture ? cropAt ?? (wide ? HEADS : 50) : undefined;
  const lineMount = size.mounts.includes(mount) ? mount : size.mounts[0];
  const panels = panelsFor(size);
  const related = prints.filter((p) => p.id !== item.id).slice(0, 4);

  const image = photo?.preview;
  const ownPicture = item === OWN_PICTURE; // the only page where a photo is uploaded
  const noPicture = ownPicture && !photo;

  const chooseSize = (k) => {
    setSizeKey(k);
    noteInUrl(productUrl({ id: item.id, size: k }));
  };

  // Release the previous preview when it is replaced or the page unmounts.
  useEffect(() => () => { if (image) URL.revokeObjectURL(image); }, [image]);

  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // choosing the same file again still counts
    if (!file) return;
    let picture;
    try {
      picture = await checkImage(file);
    } catch (err) {
      setPhotoError(err.message);
      return;
    }
    setPhotoError(null);
    setAdded(false);
    setWay(null); // show the new photo whole first
    setCropAt(null);
    setPhoto({ file, preview: URL.createObjectURL(file), w: picture.width, h: picture.height, upload: null });
    viewer.current.showFront();
  };

  // The exact reverse of arriving: the plate turns face-on, then zooms back into its card on the list.
  const back = () => {
    if (leaving) return;
    const cameFromSite = location.key !== 'default'; // false when this page was opened directly
    const go = () => {
      setZoomDirection('out');
      if (cameFromSite) navigate(-1); // React Router replays the zoom in reverse for history steps
      else navigate(ROUTES.category, { viewTransition: !reduced });
    };
    if (reduced || !supportsViewTransitions()) return go();
    setLeaving(true);
    viewer.current.showFront();
    setTimeout(go, TURN_FACE_ON_MS);
  };

  // A print goes straight into the cart. An own photo is uploaded first (that needs sign-in), once per chosen file.
  const add = async (thenCheckout = false) => {
    if (uploading || noPicture) return;
    if (!photo) {
      addToCart({ kind: 'print', id: item.id, name: item.name, size: size.k, mount: lineMount, orientation, crop, qty });
    } else {
      if (auth.status === 'signed-out') return setAskSignIn(true);
      if (auth.status !== 'signed-in') return setPhotoError('Нэвтрэлтийг шалгаж байна. Түр хүлээгээд дахин оролдоно уу.');
      let upload = photo.upload;
      if (!upload) {
        setUploading(true);
        setPhotoError(null);
        try {
          upload = await uploadPhoto(photo.file);
        } catch (err) {
          setPhotoError(orderErrorMessage(err));
          return;
        } finally {
          setUploading(false);
        }
        setPhoto((p) => (p === photo ? { ...p, upload } : p));
      }
      addToCart({
        kind: 'custom',
        uploadId: upload.id,
        image: { url: upload.url, w: upload.width, h: upload.height },
        name: 'Өөрийн зураг',
        size: size.k,
        mount: lineMount,
        orientation,
        crop,
        qty,
      });
    }
    setAdded(true);
    if (thenCheckout) navigate(ROUTES.checkout);
  };

  return (
    <div className="shop">
      <ShopHeader active={ownPicture ? ORDER_OWN.label : 'Бэлэн зургууд'} />

      <main className="wrap shop-page">
        <div className="pdp-top">
          <button className="back-btn" type="button" onClick={back} disabled={leaving}>
            <ChevronLeftIcon /> Буцах
          </button>
          <nav className="crumbs" aria-label="Замын мөр">
            <Link to={ROUTES.category}>Металл зураг</Link><span aria-hidden="true">/</span>
            <span className="here">{item.name}</span>
          </nav>
        </div>

        <div className="pdp">
          <Showcase
            ref={viewer}
            size={size}
            mount={lineMount}
            image={image ?? item.art?.src}
            crop={crop}
            flat={zooming}
            transitionName={zooming ? PRINT_ZOOM_NAME : undefined}
          />

          <div className="pdp-info">
            <div className="pdp-head">
              <span className="kicker">{isPad ? PAD_COPY.kicker : 'Металл зураг · Хөнгөн цагаан хавтан'}</span>
              <h1>{item.name}</h1>
              <div className="pdp-price">
                <span className="chrome">{money(size.price)}</span>
                <span>{size.name} · {size.label}</span>
              </div>
              {/* <p>
                {isPad
                  ? PAD_COPY.intro
                  : 'Таны зураг эсвэл манай цуглуулгын бүтээлийг сублимацийн аргаар металлд шингээнэ. Өнгө нь гадаргууд биш, бүрхүүлийн дотор байх тул зураасанд тэсвэртэй.'}
              </p> */}
            </div>

            <div className="pdp-field ruled" role="group" aria-label="Хэмжээ">
              <span className="pdp-label">Хэмжээ</span>
              <div className="size-opts">
                {options.map((s) => (
                  <button className={s.kind === 'pad' ? 'opt pad' : 'opt'} type="button" key={s.k} aria-pressed={s.k === sizeKey} onClick={() => chooseSize(s.k)}>
                    <span className="t">{s.name}</span>
                    <span className="d">{s.label}</span>
                    <span className="p">{money(s.price)}</span>
                  </button>
                ))}
              </div>
              {isPad && <p className="size-note">{PAD_COPY.crop}</p>}
            </div>

            {!isPad && (
              <div className="pdp-field" role="group" aria-label="Байрлал">
                <span className="pdp-label">Байрлал</span>
                <div className="way-opts">
                  {SHAPES.map((s) => (
                    <button className="opt" type="button" key={s.k} aria-pressed={s.k === orientation} onClick={() => { setWay(s.k); setAdded(false); }}>
                      <span className={s.k === 'wide' ? 'plate wide' : 'plate'} aria-hidden="true"></span>
                      {s.label}
                    </button>
                  ))}
                </div>
                {crop !== undefined && (
                  <>
                  <p className="size-note" role="status">
                    {wide
                      ? 'Зураг өөрөө босоо тул дээд, доод хэсэг нь тайрагдана.'
                      : 'Зураг өөрөө хэвтээ тул хоёр хажуу тал нь тайрагдана.'} 3D харагдац дээр яг хэвлэгдэх хэсэг харагдаж байна.
                  </p>
                  <CropPicker
                    image={image ?? item.art.src}
                    w={picture.w}
                    h={picture.h}
                    ratio={size.cm[0] / size.cm[1]}
                    value={crop}
                    onChange={(v) => { setCropAt(v); setAdded(false); }}
                  />
                  </>
                )}
              </div>
            )}

            {!isPad && (
              <div className="pdp-field" role="group" aria-label="Бэхэлгээ">
                <span className="pdp-label">Бэхэлгээ</span>
                <div className="mount-opts">
                  {MOUNTS.map((m) => {
                    const sold = size.mounts.includes(m.k);
                    return (
                      <button className="opt" type="button" key={m.k} disabled={!sold} aria-pressed={m.k === lineMount} onClick={() => setMount(m.k)}>
                        <span className="t">{m.label}</span>
                        {!sold && <span className="d">Зөвхөн {SIZES.filter((s) => s.mounts.includes(m.k)).map((s) => s.name).join(', ')} хэмжээнд</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {ownPicture && (
              <div>
                <input className="sr-only" id="shop-photo" type="file" accept="image/png, image/jpeg, image/webp" onChange={onFile} />
                <label className="photo-drop" htmlFor="shop-photo">
                  <span className="ic"><UploadIcon /></span>
                  <span className="copy">
                    <span className="t">Өөрийн зургаа оруулах</span>
                    <span className="d">
                      {image ? 'Зураг 3D харагдац дээр байршлаа — солих бол дахин сонгоно уу' : 'JPG · PNG · WebP — 3D харагдац дээр шууд харагдана'}
                    </span>
                  </span>
                </label>
                {photoError && <p className="account-error pdp-photo-error" role="alert">{photoError}</p>}
              </div>
            )}

            {askSignIn && auth.status === 'signed-out' && (
              <div className="pdp-signin" role="group" aria-label="Нэвтрэх">
                <p>Өөрийн зургаа хэвлүүлэхийн тулд нэвтэрнэ үү. Зураг тань захиалгатай тань холбогдож хадгалагдана.</p>
                <AuthButtons pending={auth.pending} onSelect={(id) => void auth.signIn(id)} />
                {auth.error && <p className="account-error" role="alert">{auth.error}</p>}
              </div>
            )}

            <div className="buy">
              <div className="qty" role="group" aria-label="Тоо ширхэг">
                <button type="button" aria-label="Хасах" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                <span aria-live="polite">{qty}</span>
                <button type="button" aria-label="Нэмэх" onClick={() => setQty(Math.min(MAX_QTY, qty + 1))}>+</button>
              </div>
              <button className="shop-btn shop-btn-primary lifted add" type="button" disabled={noPicture || uploading} onClick={() => add()}>
                {noPicture ? 'Зургаа оруулна уу' : uploading ? 'Зураг илгээж байна…' : added ? 'Сагсанд нэмэгдлээ ✓' : 'Сагсанд нэмэх'}
              </button>
              <button className="shop-btn shop-btn-outline now" type="button" disabled={noPicture || uploading} onClick={() => add(true)}>
                Шууд захиалах
              </button>
            </div>

            <div className="pdp-notes">
              <span><TruckIcon /> Хүргэлт 1-2 өдөр</span>
              <span><ShieldOutlineIcon /> Зөөлөвчтэй уутанд хийж, аюулгүй хүргэнэ</span>
            </div>

            <div className="panels">
              {panels.map((p) => {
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
              <ProductCard key={p.id} item={p} zoom={false} />
            ))}
          </div>
        </section>
      </main>

      <ShopFooter />
    </div>
  );
}
