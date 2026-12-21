import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router';
import ShopHeader from '../components/ShopHeader';
import ViewToggle from '../components/ViewToggle';
import { productUrl, ROUTES } from '../data/content';
import { usePrints } from '../data/products';
import { noteInUrl, useReducedMotion, useTitle } from '../hooks';
import { ChevronLeftIcon, ChevronRightIcon, ShopArrowIcon } from '../icons';
import {
  markZoomDirection, PRINT_ZOOM_NAME, rememberHallZoom, returningHallZoom, supportsViewTransitions, useZoomingTo,
} from '../transitions';

const NO_PRINT = '/prints/-'; // for useZoomingTo when no print is involved
const STAND_FADE_MS = 700; // a little over the stand-in's fade in gallery.css

// The site's home: the shop's prints hung in a 3D hall.
export default function Gallery() {
  const stage = useRef(null);
  const pill = useRef(null);
  const hall = useRef(null);
  const [hallStatus, setStatus] = useState('loading'); // loading | ready | failed
  const { status: printsStatus, prints, retry } = usePrints();
  const printsReady = printsStatus === 'ready';
  const hasPrints = prints.length > 0;
  // loading | ready | failed (no WebGL, or the prints did not load) | empty (nothing on sale yet)
  const status = printsStatus === 'error' ? 'failed' : printsReady && !hasPrints ? 'empty' : hallStatus;
  const [focused, setFocused] = useState(null);
  const navigate = useNavigate();
  const { key } = useLocation();
  useTitle('Металл зургийн 3D танхим');

  // Zoom to a print's page: the hall is a canvas, so an <img> of the print is laid exactly over it and carries the
  // shared view-transition name; the browser morphs it into the print page's plate. Coming back, the same stand-in
  // waits at the same spot while the hall loads again behind it (it reopens on that print), then fades away.
  const [stand, setStand] = useState(() => {
    const z = returningHallZoom(window.location.hash.slice(1));
    return z && { ...z, leaving: false };
  });
  const zooming = useZoomingTo(stand ? productUrl({ id: stand.id }) : NO_PRINT);
  // Back in the hall and the hall is drawn behind it: fade the stand-in out (CSS), then drop it.
  const standGone = !!stand && !stand.leaving && !zooming && status !== 'loading';
  useEffect(() => {
    if (!standGone) return;
    const t = setTimeout(() => setStand(null), STAND_FADE_MS);
    return () => clearTimeout(t);
  }, [standGone]);
  const reduced = useReducedMotion();
  const canZoom = !reduced && supportsViewTransitions();

  // Returns whether to animate the navigation.
  const prepareZoom = (p) => {
    if (!canZoom) return false;
    markZoomDirection(productUrl({ id: p.id }));
    const rect = hall.current?.printRect();
    if (rect) {
      const z = { id: p.id, src: p.art.src, rect, viewport: [window.innerWidth, window.innerHeight] };
      rememberHallZoom(z);
      flushSync(() => setStand({ ...z, leaving: true })); // on screen before the page is captured
    }
    return true;
  };

  const open = useEffectEvent((p) => navigate(productUrl({ id: p.id }), { viewTransition: prepareZoom(p) }));

  // The hall is built once, from the prints as they were when it opened: a later refresh of the list
  // (returning to the tab) does not rebuild the scene under the visitor.
  const currentPrints = useEffectEvent(() => prints);

  useEffect(() => {
    if (!printsReady || !hasPrints) return;
    let gone = false;

    // three.js is only downloaded here, never on the shop's other pages.
    import('../gallery/hall')
      .then(({ createHall }) => {
        if (gone) return;
        hall.current = createHall({
          stage: stage.current,
          pill: pill.current,
          prints: currentPrints(),
          startAt: window.location.hash.slice(1),
          onFocus: (p) => {
            setFocused(p);
            noteInUrl(p ? `#${p.id}` : ROUTES.main); // the back button returns to this print
          },
          onOpen: (p) => open(p),
          onReady: () => setStatus('ready'),
        });
      })
      .catch((err) => {
        console.warn('The 3D hall could not start.', err);
        if (!gone) setStatus('failed');
      });

    return () => {
      gone = true;
      hall.current?.dispose();
      hall.current = null;
    };
  }, [printsReady, hasPrints]);

  // The logo, pressed while already here: back to the walk.
  useEffect(() => { hall.current?.stepBack(); }, [key]);

  return (
    <div className={`shop hall ${status}`}>
      <main className="hall-stage" ref={stage} aria-label="3D танхим. Жагсаалт харагдацад бүх зургийг картаар үзүүлнэ."></main>

      {stand && (
        <img
          className={'hall-zoom-stand' + (standGone ? ' gone' : '')}
          src={stand.src}
          alt=""
          aria-hidden="true"
          style={{ ...stand.rect, viewTransitionName: zooming ? PRINT_ZOOM_NAME : undefined }}
        />
      )}

      <ShopHeader />

      <div className="hall-ui">
        <div className="hall-caption" aria-live="polite">
          {focused ? (
            <>
              <h1 className="chrome">{focused.name}</h1>
              <div className="shop-actions">
                <Link
                  className="shop-btn shop-btn-primary lifted"
                  to={productUrl({ id: focused.id })}
                  viewTransition={canZoom}
                  onClick={() => prepareZoom(focused)}
                >
                  Зургийг нээх <ShopArrowIcon />
                </Link>
                <button className="shop-btn shop-btn-outline" type="button" onClick={() => hall.current.stepBack()}>Буцах</button>
              </div>
            </>
          ) : (
            <>
              <span className="shop-pill">Сублимацийн хэвлэл · Хөнгөн цагаан</span>
              <h1><span className="thin">Металл</span> <span className="chrome">зураг</span></h1>
              {printsStatus === 'error' && (
                <p>
                  Зургуудыг ачаалж чадсангүй.{' '}
                  <button className="clear-btn" type="button" onClick={retry}>Дахин оролдох</button>
                </p>
              )}
              {printsStatus !== 'error' && status === 'failed' && <p>3D танхим энэ төхөөрөмж дээр нээгдсэнгүй. Бүх зургийг жагсаалтаас үзнэ үү.</p>}
              {status === 'empty' && <p>Танхимд одоогоор зураг алга.</p>}
              <div className="shop-actions">
                <Link className="shop-btn shop-btn-primary lifted" to={ROUTES.category}>Цуглуулга үзэх <ShopArrowIcon /></Link>
              </div>
            </>
          )}
        </div>

        <div className="hall-tools">
          <p className="hall-hint">{focused ? 'Esc эсвэл хоосон зайд дарж ухраарай' : 'Гүйлгэж эсвэл чирж алхаарай'}</p>
          <div className="hall-controls">
            <div className="hall-steps">
              <button type="button" aria-label="Өмнөх зураг" onClick={() => hall.current?.step(-1)}><ChevronLeftIcon width="20" height="20" /></button>
              <button type="button" aria-label="Дараагийн зураг" onClick={() => hall.current?.step(1)}><ChevronRightIcon width="20" height="20" /></button>
            </div>
            <ViewToggle active="hall" />
          </div>
        </div>
      </div>

      <span className="shop-tag hall-pill" ref={pill} aria-hidden="true">Зургийг нээх</span>
    </div>
  );
}
