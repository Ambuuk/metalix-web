import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import ShopHeader from '../components/ShopHeader';
import ViewToggle from '../components/ViewToggle';
import { productUrl, ROUTES } from '../data/content';
import { HALL_PRINTS } from '../data/hall';
import { noteInUrl, useTitle } from '../hooks';
import { ChevronLeftIcon, ChevronRightIcon, ShopArrowIcon } from '../icons';

// The site's home: the shop's prints hung in a 3D hall.
export default function Gallery() {
  const stage = useRef(null);
  const pill = useRef(null);
  const hall = useRef(null);
  const [status, setStatus] = useState('loading'); // loading | ready | failed
  const [focused, setFocused] = useState(null);
  const navigate = useNavigate();
  const { key } = useLocation();
  useTitle('Металл зургийн 3D танхим');

  const open = useEffectEvent((p) => navigate(productUrl({ id: p.id })));

  useEffect(() => {
    let gone = false;

    // three.js is only downloaded here, never on the shop's other pages.
    import('../gallery/hall')
      .then(({ createHall }) => {
        if (gone) return;
        hall.current = createHall({
          stage: stage.current,
          pill: pill.current,
          prints: HALL_PRINTS,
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
  }, []);

  // The logo, pressed while already here: back to the walk.
  useEffect(() => { hall.current?.stepBack(); }, [key]);

  return (
    <div className={`shop hall ${status}`}>
      <main className="hall-stage" ref={stage} aria-label="3D танхим. Жагсаалт харагдацад бүх зургийг картаар үзүүлнэ."></main>

      <ShopHeader />

      <div className="hall-ui">
        <div className="hall-caption" aria-live="polite">
          {focused ? (
            <>
              <h1 className="chrome">{focused.name}</h1>
              <div className="shop-actions">
                <Link className="shop-btn shop-btn-primary lifted" to={productUrl({ id: focused.id })}>Зургийг нээх <ShopArrowIcon /></Link>
                <button className="shop-btn shop-btn-outline" type="button" onClick={() => hall.current.stepBack()}>Буцах</button>
              </div>
            </>
          ) : (
            <>
              <span className="shop-pill">Сублимацийн хэвлэл · Хөнгөн цагаан</span>
              <h1><span className="thin">Металл</span> <span className="chrome">зураг</span></h1>
              {status === 'failed' && <p>3D танхим энэ төхөөрөмж дээр нээгдсэнгүй. Бүх зургийг жагсаалтаас үзнэ үү.</p>}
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
