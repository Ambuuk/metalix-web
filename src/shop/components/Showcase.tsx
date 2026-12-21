import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ShowcaseScene, ViewKey } from '../gallery/showcase';
import { reducedMotion, useReducedMotion } from '../hooks';
import { CubeIcon, MinusIcon, PlusIcon, ResetIcon, RotateLeftIcon, RotateRightIcon, SpinIcon } from '../icons';
import PlateArt from './PlateArt';

const VIEWS: { k: ViewKey; label: string; icon: string }[] = [
  { k: 'room', label: 'Өрөөнд', icon: 'scale(0.6)' },
  { k: 'front', label: 'Урдаас', icon: 'none' },
  { k: 'side', label: 'Хажуугаас', icon: 'perspective(60px) rotateY(-55deg)' },
  { k: 'back', label: 'Ар тал', icon: 'scaleX(-1)' },
  { k: 'close', label: 'Ойроос', icon: 'scale(1.35)' },
];

const FILL = 74; // % of the stage a face-on piece fills: FRONT_FILL in gallery/showcase.ts
/** Metal is drawn at half its real thickness: true to scale it looked too thick on screen (the owner's choice). */
const PLATE_THINNING = 0.2;
const STAGE_RATIO = 4 / 5; // the stage's shape (`.viewer-stage` in shop.css)

interface Size {
  k: string;
  name: string;
  kind: string;
  label: string;
  short: number;
  long: number;
  /** Real width and height in cm, in the picture's own shape. */
  cm: number[];
  /** Real thickness in cm. */
  thick: number;
}

interface Props {
  ref?: Ref<{ showFront: () => void }>;
  size: Size;
  /** A MOUNTS key. */
  mount: string;
  /** The picture's address; without one a sample picture is shown. */
  image?: string;
  /** Which part of the picture shows when it is cropped: 0 (top or left end) … 100 (bottom or right end). */
  crop?: number;
  /** Hold the piece face-on (while it zooms in from or out to a card). */
  flat?: boolean;
  /** The piece's view-transition-name while that zoom runs. */
  transitionName?: string;
}

/**
 * The piece at its real size in a room (three.js, loaded on demand). A plain picture of it, exactly where the 3D one
 * is when seen face-on, stands in until the 3D scene is drawn, during the zoom from and to a card (it is what the
 * browser animates), and wherever WebGL is missing.
 */
export default function Showcase({ ref, size, mount, image, crop = 50, flat = false, transitionName }: Props) {
  const reduced = useReducedMotion();
  const [view, setView] = useState<ViewKey | null>('room');
  const [spinning, setSpinning] = useState(false);
  const [touched, setTouched] = useState(false);
  const [ready, setReady] = useState(false);
  const [scene, setScene] = useState<ShowcaseScene | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<SVGSVGElement>(null);
  const sampleRef = useRef<HTMLSpanElement>(null);

  const pad = size.kind === 'pad';
  const [w, h] = size.cm as [number, number];
  const wide = w > h;
  const long = `${size.long} см`;
  const short = `${size.short} см`;

  useEffect(() => {
    let gone = false;
    let made: ShowcaseScene | null = null;
    import('../gallery/showcase').then(
      ({ createShowcase }) => {
        if (gone) return;
        made = createShowcase({
          stage: stageRef.current!,
          ruler: rulerRef.current!,
          reduced: reducedMotion,
          onReady: () => setReady(true),
          onFail: () => setReady(false),
          onMove: () => { setView(null); setTouched(true); },
        });
        setScene(made);
      },
    ).catch((err: unknown) => console.warn('The 3D showcase is not available.', err));
    return () => {
      gone = true;
      made?.dispose();
      setScene(null);
      setReady(false);
    };
  }, []);

  useEffect(() => { scene?.hold(flat); }, [scene, flat]);

  useEffect(() => {
    if (!scene) return;
    let src = image;
    if (!src) {
      const svg = sampleRef.current!.querySelector('svg')!.cloneNode(true) as SVGElement;
      svg.setAttribute('width', '900');
      svg.setAttribute('height', '1200');
      src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    }
    void scene.show({
      kind: pad ? 'pad' : 'plate',
      w: w / 100,
      h: h / 100,
      t: (size.thick / 100) * (pad ? 1 : PLATE_THINNING),
      image: src,
      crop,
      mount,
      labels: wide ? { w: long, h: short } : { w: short, h: long },
    });
  }, [scene, image, crop, pad, w, h, size.thick, wide, long, short, mount]);

  const goTo = (k: ViewKey) => {
    scene?.goTo(k);
    setView(k);
    setSpinning(false);
    setTouched(true);
  };
  useImperativeHandle(ref, () => ({
    showFront: () => { scene?.goTo('front'); setView('front'); setSpinning(false); },
  }), [scene]);

  const toggleSpin = () => {
    if (reduced) return;
    scene?.setSpin(!spinning);
    setSpinning(!spinning);
  };
  const turn = (deg: number) => {
    scene?.turnBy(deg);
    setSpinning(false);
  };

  // Where the 3D piece is when seen face-on, in % of the stage.
  const longest = Math.max(h, w / STAGE_RATIO);
  const box = { width: `${(FILL * w) / STAGE_RATIO / longest}%`, height: `${(FILL * h) / longest}%` };
  const what = pad ? 'даавуун хулганы дэвсгэр, ширээн дээр' : 'гялгар гадаргуутай металл зураг, өрөөнд';

  return (
    <div className="viewer">
      <div
        className="viewer-stage"
        ref={stageRef}
        role="group"
        aria-label={`3D харагдац: ${size.name}, ${size.label}, ${what}`}
        data-lenis-prevent
      >
        <svg className="viewer-ruler" ref={rulerRef} aria-hidden="true">
          <path data-line="w" /><path data-line="h" />
          <text data-text="w" /><text data-text="h" />
        </svg>

        <span
          className={'viewer-stand-in' + (pad ? ' pad' : '') + (ready && !flat ? ' away' : '')}
          ref={sampleRef}
          style={{ ...box, viewTransitionName: transitionName }}
          aria-hidden="true"
        >
          {image ? <img src={image} alt="" draggable="false" style={{ objectPosition: `${crop}% ${crop}%` }} /> : <PlateArt />}
        </span>

        <span className="shop-tag viewer-badge"><CubeIcon /> Бодит хэмжээ</span>

        {scene && (
          <div className="viewer-tools zoom">
            <button type="button" aria-label="Томруулах" onClick={() => scene.zoomBy(1.25)}><PlusIcon /></button>
            <button type="button" aria-label="Жижигрүүлэх" onClick={() => scene.zoomBy(1 / 1.25)}><MinusIcon /></button>
            <button type="button" aria-label="Автоматаар эргүүлэх" aria-pressed={spinning} aria-disabled={reduced} onClick={toggleSpin}><SpinIcon /></button>
            <button type="button" aria-label="Анхны байрлал руу буцаах" onClick={() => goTo('room')}><ResetIcon /></button>
          </div>
        )}

        <span className="shop-tag viewer-status"><span className="name">{size.name} · </span>{size.label}</span>
        {scene && !touched && !flat && <span className="viewer-hint">Чирж эргүүлэх · Гүйлгэж томруулах</span>}

        {scene && (
          <div className="viewer-tools turn">
            <button type="button" aria-label="Зүүн тийш эргүүлэх" onClick={() => turn(-45)}><RotateLeftIcon /></button>
            <button type="button" aria-label="Баруун тийш эргүүлэх" onClick={() => turn(45)}><RotateRightIcon /></button>
          </div>
        )}
      </div>

      {scene && (
        <div className="viewer-views" role="group" aria-label="Харах өнцөг">
          {VIEWS.map((v) => (
            <button className="opt" type="button" key={v.k} aria-pressed={view === v.k} onClick={() => goTo(v.k)}>
              <span className="brushed" style={{ transform: v.icon }}></span>
              <span>{v.k === 'room' && pad ? 'Ширээнд' : v.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
