import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks';
import { CubeIcon, MinusIcon, PlusIcon, ResetIcon, RotateLeftIcon, RotateRightIcon, SpinIcon } from '../icons';
import PlateArt from './PlateArt';

const PRESETS = {
  hero: { rx: 8, ry: -24, zoom: 1 },
  front: { rx: 0, ry: 0, zoom: 1 },
  side: { rx: 4, ry: -72, zoom: 1.1 },
  back: { rx: 6, ry: 180, zoom: 1 },
  close: { rx: 0, ry: 0, zoom: 2.1 },
};

const VIEWS = [
  { k: 'front', label: 'Урдаас', icon: 'none' },
  { k: 'side', label: 'Хажуугаас', icon: 'perspective(60px) rotateY(-55deg)' },
  { k: 'back', label: 'Ар тал', icon: 'scaleX(-1)' },
  { k: 'close', label: 'Ойроос', icon: 'scale(1.35)' },
];

// How the glossy surface reflects light: width and strength of the moving highlight, plus a tone filter on the art.
const GLOSS = { spread: 16, sheen: 0.55, filter: 'contrast(1.06) saturate(1.1)' };

const EASE = 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), width 0.5s ease, margin 0.5s ease';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const clampZoom = (z) => clamp(z, 0.5, 2.6);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export default function PlateViewer({ ref, size, image }) {
  const reduced = useReducedMotion();
  const [pose, setPose] = useState(PRESETS.hero);
  const [view, setView] = useState('hero');
  const [auto, setAuto] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [touched, setTouched] = useState(false);
  const [fit, setFit] = useState(1);

  const stageRef = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  const spinning = auto && !reduced;

  // Any manual move leaves the preset views and retires the hint.
  const nudge = (change) => {
    setPose((p) => ({ ...p, ...change(p) }));
    setView('');
    setTouched(true);
  };

  const goTo = (k) => {
    const target = PRESETS[k];
    // Keep whole turns so the plate takes the short way round.
    setPose((p) => ({ ...target, ry: target.ry + Math.round((p.ry - target.ry) / 360) * 360 }));
    setView(k);
    setAuto(false);
    setTouched(true);
  };

  useImperativeHandle(ref, () => ({ showFront: () => goTo('front') }), []);

  useEffect(() => {
    const el = stageRef.current;
    const ro = new ResizeObserver(() => setFit(Math.min(1, el.clientWidth / 560)));
    ro.observe(el);

    // React attaches wheel listeners as passive, so preventDefault needs a native one.
    const onWheel = (e) => {
      e.preventDefault();
      nudge((p) => ({ zoom: clampZoom(p.zoom * Math.exp(-e.deltaY * 0.0015)) }));
    };
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      ro.disconnect();
      el.removeEventListener('wheel', onWheel);
    };
  }, []);

  useEffect(() => {
    if (!spinning || dragging) return;
    let raf = requestAnimationFrame(function step() {
      setPose((p) => ({ ...p, ry: p.ry + 0.35 }));
      raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [spinning, dragging]);

  // One finger / mouse rotates, two fingers pinch-zoom.
  const startGesture = () => {
    const [a, b] = [...pointers.current.values()];
    if (b) gesture.current = { pinch: distance(a, b) || 1, zoom: pose.zoom };
    else if (a) gesture.current = { x: a.x, y: a.y, rx: pose.rx, ry: pose.ry };
    else gesture.current = null;
  };

  const onPointerDown = (e) => {
    if (e.target.closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    startGesture();
    setDragging(true);
    setTouched(true);
    setView('');
  };

  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (g.pinch) {
      const [a, b] = [...pointers.current.values()];
      const zoom = clampZoom((g.zoom * distance(a, b)) / g.pinch);
      setPose((p) => ({ ...p, zoom }));
    } else {
      const ry = g.ry + (e.clientX - g.x) * 0.45;
      const rx = clamp(g.rx - (e.clientY - g.y) * 0.35, -70, 70);
      setPose((p) => ({ ...p, rx, ry }));
    }
  };

  const onPointerUp = (e) => {
    if (!pointers.current.delete(e.pointerId)) return;
    startGesture();
    if (pointers.current.size === 0) setDragging(false);
  };

  const rotate = (deg) => {
    setAuto(false);
    nudge((p) => ({ ry: p.ry + deg }));
  };

  const toggleAuto = () => {
    if (reduced) return;
    setAuto(!auto);
    setTouched(true);
    setView('');
  };

  const [pw, ph] = size.plate;
  const { rx, ry, zoom } = pose;
  const scale = zoom * fit;
  const transition = dragging || spinning || reduced ? 'none' : EASE;

  const glare = clamp(50 - ry * 0.9 + rx * 0.5, -40, 140);
  const shadowW = pw * scale * Math.max(0.3, Math.abs(Math.cos((ry * Math.PI) / 180))) * 1.15;

  return (
    <div className="viewer">
      <div
        className={'viewer-stage' + (dragging ? ' dragging' : '')}
        ref={stageRef}
        data-lenis-prevent
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="plate-shadow"
          aria-hidden="true"
          style={{ width: shadowW, marginLeft: -shadowW / 2, marginTop: (ph * scale) / 2 + 6, transition }}
        ></div>

        <div className="plate-scene">
          <div
            className="plate-3d"
            role="img"
            aria-label={`3D харагдац: ${size.k}, ${size.label}, гялгар гадаргуутай металл зураг`}
            style={{ width: pw, height: ph, transform: `scale(${scale}) rotateX(${rx}deg) rotateY(${ry}deg)`, transition }}
          >
            <div className="plate-front">
              {image
                ? <img src={image} alt="" draggable="false" style={{ filter: GLOSS.filter }} />
                : <PlateArt style={{ filter: GLOSS.filter }} />}
              <div
                className="plate-glare"
                style={{
                  background: `linear-gradient(115deg, rgba(255,255,255,0) ${glare - GLOSS.spread}%, rgba(255,255,255,${GLOSS.sheen}) ${glare}%, rgba(255,255,255,0) ${glare + GLOSS.spread}%)`,
                }}
              ></div>
              <div className="plate-rim"></div>
            </div>
            <div className="plate-back brushed"><span>МЕТАЛИКС</span></div>
            <div className="plate-mount"></div>
            <div className="plate-edge x brushed" style={{ transform: `rotateX(90deg) translateZ(${ph / 2}px)` }}></div>
            <div className="plate-edge x brushed" style={{ transform: `rotateX(-90deg) translateZ(${ph / 2}px)` }}></div>
            <div className="plate-edge y brushed" style={{ transform: `rotateY(90deg) translateZ(${pw / 2}px)` }}></div>
            <div className="plate-edge y brushed" style={{ transform: `rotateY(-90deg) translateZ(${pw / 2}px)` }}></div>
          </div>
        </div>

        <span className="shop-tag viewer-badge"><CubeIcon /> 3D харагдац</span>

        <div className="viewer-tools zoom">
          <button type="button" aria-label="Томруулах" onClick={() => nudge((p) => ({ zoom: clampZoom(p.zoom * 1.25) }))}><PlusIcon /></button>
          <button type="button" aria-label="Жижигрүүлэх" onClick={() => nudge((p) => ({ zoom: clampZoom(p.zoom / 1.25) }))}><MinusIcon /></button>
          <button type="button" aria-label="Автоматаар эргүүлэх" aria-pressed={spinning} aria-disabled={reduced} onClick={toggleAuto}><SpinIcon /></button>
          <button type="button" aria-label="Анхны байрлал руу буцаах" onClick={() => goTo('hero')}><ResetIcon /></button>
        </div>

        <span className="shop-tag viewer-status">{Math.round(zoom * 100)}% · {size.k}</span>
        {!touched && <span className="viewer-hint">Чирж эргүүлэх · Гүйлгэж томруулах</span>}

        <div className="viewer-tools turn">
          <button type="button" aria-label="Зүүн тийш эргүүлэх" onClick={() => rotate(-45)}><RotateLeftIcon /></button>
          <button type="button" aria-label="Баруун тийш эргүүлэх" onClick={() => rotate(45)}><RotateRightIcon /></button>
        </div>
      </div>

      <div className="viewer-views" role="group" aria-label="Харах өнцөг">
        {VIEWS.map((v) => (
          <button className="opt" type="button" key={v.k} aria-pressed={view === v.k} onClick={() => goTo(v.k)}>
            <span className="brushed" style={{ transform: v.icon }}></span>
            <span>{v.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
