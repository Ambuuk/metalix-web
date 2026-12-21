import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/context';
import { checkImage } from '../../lib/image-check';
import { shrinkPhoto } from '../../lib/shrink-photo';
import AiImageGrid from '../components/AiImageGrid';
import AuthButtons from '../components/AuthButtons';
import DownloadButton from '../components/DownloadButton';
import LoadStatus from '../components/LoadStatus';
import QPayPanel from '../components/QPayPanel';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import {
  aiErrorMessage, aiFailureMessage, checkAiInvoice, createAiImage, finished, getAiImage, listMyAiImages, retryAiPrompts,
  startAiInvoice, useAiPrompts, type AiImage, type AiPrompt, type AiShape,
} from '../data/ai';
import { AI_EDIT, ORDER_OWN, SHAPES } from '../data/content';
import { uploadPhoto, type Upload } from '../data/orders';
import { money } from '../data/sizes';
import { useTitle } from '../hooks';
import { UploadIcon } from '../icons';

const POLL_MS = 4000;

/** A photo the customer added: a file until it is uploaded, then the server's record (kept over a page reload). */
type Photo = { preview: string; file?: File; upload?: Upload };
type Draft = { prompt: string | null; shape: AiShape; photos: (Photo | null)[] };

// Paying on a phone means leaving for the bank app, and the browser may reload this page meanwhile: the choices and
// the uploaded photos are kept for the tab.
const DRAFT_KEY = 'metalix-ai-draft';
const EMPTY: Draft = { prompt: null, shape: 'tall', photos: [] };
function loadDraft(): Draft {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null') as { prompt: string; shape: AiShape; uploads: (Upload | null)[] } | null;
    if (!saved) return EMPTY;
    return { prompt: saved.prompt, shape: saved.shape, photos: saved.uploads.map((u) => u && { preview: u.url, upload: u }) };
  } catch {
    return EMPTY;
  }
}
function saveDraft(d: Draft) {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ prompt: d.prompt, shape: d.shape, uploads: d.photos.map((p) => p?.upload ?? null) }));
  } catch { /* storage off: only a reload would lose it */ }
}

/** /ai — pick a built-in prompt, add photos, pay one invoice, and get one AI image. */
export default function Ai() {
  useTitle(AI_EDIT.label);
  const auth = useAuth();
  const signedIn = auth.status === 'signed-in';
  const { status, data } = useAiPrompts();

  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askSignIn, setAskSignIn] = useState(false);
  const [paying, setPaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<AiImage[]>([]);
  /** A paid invoice is waiting to be used. */
  const [credit, setCredit] = useState(false);
  /** The image being made, or the one just made. */
  const [current, setCurrent] = useState<AiImage | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const photosTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => saveDraft(draft), [draft]);

  useEffect(() => {
    if (!signedIn) return;
    let gone = false;
    listMyAiImages().then(
      (r) => {
        if (gone) return;
        setMine(r.images);
        setCredit(r.credit);
        // Left while it was being made: carry on waiting for it.
        const running = r.images.find((i) => i.status === 'running');
        if (running) setCurrent((c) => c ?? running);
      },
      (err: unknown) => !gone && setError(aiErrorMessage(err)),
    );
    return () => { gone = true; };
  }, [signedIn]);

  // The server makes the image by itself; ask how it is going until it is done or failed.
  const runningId = current?.status === 'running' ? current.id : null;
  useEffect(() => {
    if (!runningId) return;
    let gone = false;
    const timer = setInterval(() => {
      if (document.hidden) return;
      getAiImage(runningId).then((image) => {
        if (gone || image.status === 'running') return;
        gone = true;
        setCurrent(image);
        if (finished(image)) setMine((list) => [image, ...list.filter((i) => i.id !== image.id)]);
        else setCredit(true);
      }, () => { /* the next tick tries again */ });
    }, POLL_MS);
    return () => { gone = true; clearInterval(timer); };
  }, [runningId]);

  const prompt = data?.prompts.find((p) => p.key === draft.prompt) ?? null;
  const photos = prompt ? prompt.photos.map((_, i) => draft.photos[i] ?? null) : [];
  const complete = !!prompt && photos.every(Boolean);
  const price = data?.price ?? 0;

  const choosePrompt = (p: AiPrompt) => {
    setDraft((d) => ({ ...d, prompt: p.key }));
    setError(null);
    requestAnimationFrame(() => photosTitle.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };

  const onFile = async (index: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // choosing the same file again still counts
    if (!file) return;
    try {
      await checkImage(file);
      const small = await shrinkPhoto(file);
      const photo = { file: small, preview: URL.createObjectURL(small) };
      setPhotoError(null);
      setDraft((d) => {
        const next = [...d.photos];
        while (next.length <= index) next.push(null);
        next[index] = photo;
        return { ...d, photos: next };
      });
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Зургийг уншиж чадсангүй.');
    }
  };

  /** Uploads the photos that aren't yet, so nothing can go wrong with them after paying. */
  const uploadAll = async (): Promise<string[]> => {
    const ids: string[] = [];
    for (const [i, photo] of photos.entries()) {
      let upload = photo!.upload;
      if (!upload) {
        upload = await uploadPhoto(photo!.file!);
        const done = { ...photo!, upload };
        setDraft((d) => ({ ...d, photos: d.photos.map((p, n) => (n === i && p === photo ? done : p)) }));
      }
      ids.push(upload.id);
    }
    return ids;
  };

  const submit = async () => {
    if (!prompt || !complete || busy) return;
    if (auth.status === 'signed-out') return setAskSignIn(true);
    if (!signedIn) return setError('Нэвтрэлтийг шалгаж байна. Түр хүлээгээд дахин оролдоно уу.');
    setBusy(true);
    setError(null);
    try {
      const photoIds = await uploadAll();
      if (!credit) return setPaying(true);
      const image = await createAiImage({ prompt: prompt.key, photoIds, shape: draft.shape });
      setCredit(false);
      setPaying(false);
      setCurrent(image);
      requestAnimationFrame(() => stage.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    } catch (err) {
      setError(aiErrorMessage(err));
      // Used in another tab, say: find out what is true now.
      void checkAiInvoice().then(setCredit, () => {});
    } finally {
      setBusy(false);
    }
  };

  const paid = () => {
    setCredit(true);
    setPaying(false);
  };

  const another = () => {
    setCurrent(null);
    setDraft(EMPTY);
    window.scrollTo({ top: 0 });
  };

  const building = !current || current.status === 'failed';

  return (
    <div className="shop">
      <ShopHeader active={AI_EDIT.label} />
      <main className="wrap shop-page">
        <div className="co-head">
          <span className="kicker">AI зураг</span>
          <h1>{AI_EDIT.label}</h1>
        </div>
        <p className="ai-intro">
          Та өөрт тохирох загвараа сонгоод зургаа оруулахад AI шинэ зураг бүтээнэ.{price > 0 && <> Нэг зураг {money(price)}.</>} Бэлэн болсон
          зураг таны бүртгэлд хадгалагдах бөгөөд металл дээр хэвлүүлэх захиалга өгч болно.
        </p>

        <div ref={stage}>
          {current?.status === 'running' && (
            <div className="ai-working" role="status">
              <span className="ai-spinner" />
              <div>
                <b>«{current.title}» бүтээж байна…</b>
                <span className="account-note">Хэдэн минут болж магадгүй. Та хуудсаас гарсан ч зураг бүртгэлд тань хадгалагдана.</span>
              </div>
            </div>
          )}
          {current && finished(current) && (
            <section className="ai-result" aria-label="Бэлэн болсон зураг">
              <img src={current.upload.url} alt={current.title} width={current.upload.width} height={current.upload.height} />
              <div className="ai-result-copy">
                <h2 className="co-title">Зураг бэлэн боллоо</h2>
                <p className="account-note">«{current.title}» зураг таны бүртгэлд хадгалагдлаа.</p>
                <div className="shop-actions">
                  <Link className="shop-btn shop-btn-primary" to={ORDER_OWN.to} state={{ upload: current.upload }}>Хэвлүүлэх</Link>
                  <DownloadButton url={current.upload.url} name={`metalix-ai-${current.id.slice(0, 8)}`} />
                  <button className="shop-btn shop-btn-outline" type="button" onClick={another}>Шинэ зураг бүтээх</button>
                </div>
              </div>
            </section>
          )}
          {current?.status === 'failed' && <p className="account-error" role="alert">{aiFailureMessage(current)}</p>}
        </div>

        {building && !data && <LoadStatus status={status} what="Загваруудыг" onRetry={retryAiPrompts} />}
        {building && data && (
          <div className="co-main">
            <section className="co-section" aria-labelledby="ai-step-1">
              <h2 id="ai-step-1" className="co-title"><span>1</span>Загвар сонгох</h2>
              <div className="ai-prompts">
                {data.prompts.map((p) => (
                  <button key={p.key} type="button" className="opt ai-prompt" aria-pressed={p.key === draft.prompt} onClick={() => choosePrompt(p)}>
                    <span className="ai-example">
                      {p.example
                        ? <img src={p.example.url} alt={`Жишээ: ${p.title}`} loading="lazy" />
                        : <span className="none">Жишээ зураг удахгүй</span>}
                      <span className="shop-tag">{p.photos.length} зураг</span>
                    </span>
                    <span className="ai-prompt-copy">
                      <span className="t">{p.title}</span>
                      <span className="d">{p.description}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {prompt && (
              <>
                <section className="co-section" aria-labelledby="ai-step-2">
                  <h2 id="ai-step-2" ref={photosTitle} className="co-title">
                    <span>2</span>{prompt.photos.length > 1 ? `${prompt.photos.length} зураг оруулах` : 'Зураг оруулах'}
                  </h2>
                  <div className="ai-photos">
                    {prompt.photos.map((label, i) => {
                      const photo = photos[i];
                      return (
                        <div className="ai-photo" key={label}>
                          <span className="pdp-label">{label}</span>
                          <input className="sr-only" id={`ai-photo-${i}`} type="file" accept="image/png, image/jpeg, image/webp" disabled={busy} onChange={(e) => void onFile(i, e)} />
                          <label htmlFor={`ai-photo-${i}`} className={photo ? 'filled' : undefined}>
                            {photo
                              ? <><img src={photo.preview} alt={label} /><span className="shop-tag change">Солих</span></>
                              : <><UploadIcon /><span>Зураг сонгох</span></>}
                          </label>
                        </div>
                      );
                    })}
                  </div>
                  {photoError && <p className="account-error" role="alert">{photoError}</p>}
                  <p className="co-hint">
                    Нүүр нь тод, гэрэл сайтай зураг хамгийн сайн үр дүн өгнө. Зөвхөн өөрийн эсвэл зөвшөөрөл авсан зургаа
                    оруулна уу. Зургийг Google-ийн AI үйлчилгээ боловсруулна.
                  </p>
                </section>

                <section className="co-section" aria-labelledby="ai-step-3">
                  <h2 id="ai-step-3" className="co-title"><span>3</span>Зургийн хэлбэр</h2>
                  <div className="ai-shapes">
                    {SHAPES.map((s) => (
                      <button key={s.k} type="button" className="opt" aria-pressed={draft.shape === s.k} onClick={() => setDraft((d) => ({ ...d, shape: s.k as AiShape }))}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="co-section" aria-labelledby="ai-step-4">
                  <h2 id="ai-step-4" className="co-title"><span>4</span>{credit ? 'Зураг бүтээх' : 'Төлбөр төлөх'}</h2>
                  {credit && <p className="ai-paid" role="status">Төлбөр төлөгдсөн. Та 1 зураг бүтээх эрхтэй.</p>}
                  {paying && !credit ? (
                    <QPayPanel
                      amount={price}
                      errorMessage={aiErrorMessage}
                      start={async () => {
                        const payment = await startAiInvoice();
                        if (!payment) paid();
                        return payment;
                      }}
                      check={async () => {
                        const ok = await checkAiInvoice();
                        if (ok) paid();
                        return ok;
                      }}
                    />
                  ) : (
                    <div className="ai-submit">
                      {!credit && <span className="ai-price">{money(price)}</span>}
                      <button className="shop-btn shop-btn-primary lifted" type="button" disabled={!complete || busy} onClick={() => void submit()}>
                        {!complete ? 'Зургаа оруулна уу' : busy ? 'Зураг илгээж байна…' : credit ? 'Зураг бүтээх' : 'Төлбөр төлөх'}
                      </button>
                      {!credit && <p className="co-hint">Нэг төлбөрөөр нэг зураг бүтээнэ. Бүтээж чадаагүй бол төлбөр хэвээр үлдэнэ.</p>}
                    </div>
                  )}
                  {askSignIn && auth.status === 'signed-out' && (
                    <div className="pdp-signin co-signin" role="group" aria-label="Нэвтрэх">
                      <p>Үргэлжлүүлэхийн тулд нэвтэрнэ үү. Бэлэн болсон зураг таны бүртгэлд хадгалагдана.</p>
                      <AuthButtons pending={auth.pending} onSelect={(id) => void auth.signIn(id)} />
                      {auth.error && <p className="account-error" role="alert">{auth.error}</p>}
                    </div>
                  )}
                  {error && <p className="account-error" role="alert">{error}</p>}
                </section>
              </>
            )}
          </div>
        )}

        {signedIn && mine.length > 0 && (
          <section className="ai-mine" aria-labelledby="ai-mine-title">
            <h2 id="ai-mine-title" className="co-title">Миний AI зургууд</h2>
            <AiImageGrid images={mine} />
          </section>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
