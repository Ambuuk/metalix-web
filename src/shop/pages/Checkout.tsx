import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../auth/context';
import { ApiError } from '../../lib/api';
import { clearCart, lineView, MAX_QTY, removeLine, setLineQty, useCart } from '../cart';
import AuthButtons from '../components/AuthButtons';
import OrderSummary from '../components/OrderSummary';
import PickupMap from '../components/PickupMap';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import { CONTACT, DELIVERY_FEE, mountLabel, orderUrl, productUrl, ROUTES } from '../data/content';
import { listMyOrders, orderErrorMessage, placeOrder, type PlaceOrderInput } from '../data/orders';
import { usePrints } from '../data/products';
import { choiceText, cropStyle, hasMount, money, priceOf, sizeText } from '../data/sizes';
import { useTitle } from '../hooks';
import { TrashIcon } from '../icons';

type CartLine = {
  key: string;
  kind: 'print' | 'custom';
  id?: string;
  uploadId?: string;
  image?: { url: string; w: number; h: number };
  name: string;
  size: string;
  mount: string;
  orientation?: 'tall' | 'wide';
  crop?: number;
  qty: number;
};
type DeliveryType = 'delivery' | 'pickup';
type Draft = { phone: string; deliveryType: DeliveryType; address: string; note: string };
type Field = 'phone' | 'address' | 'note';

const NOTE_MAX = 500;
const ADDRESS_MAX = 500;
/** The form in progress, kept for this tab only (so a sign-in redirect doesn't lose it). */
const DRAFT_KEY = 'metalix-checkout';
const EMPTY_DRAFT: Draft = { phone: '', deliveryType: 'delivery', address: '', note: '' };

function readDraft(): Draft {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null') as Partial<Draft> | null;
    return { ...EMPTY_DRAFT, ...saved };
  } catch {
    return EMPTY_DRAFT;
  }
}

/** "+976 9911-2233" → "99112233"; the backend does the same and checks again. */
const normalPhone = (s: string) => s.replace(/[\s\-()]/g, '').replace(/^\+?976(?=\d{8}$)/, '');

function validate(d: Draft): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  const phone = normalPhone(d.phone);
  if (!phone) errors.phone = 'Утасны дугаараа оруулна уу.';
  else if (!/^[1-9]\d{7}$/.test(phone)) errors.phone = 'Утасны дугаар 8 оронтой тоо байна.';
  if (d.deliveryType === 'delivery') {
    const address = d.address.trim();
    if (!address) errors.address = 'Хүргэлтийн хаягаа бичнэ үү.';
    else if (address.length < 5) errors.address = 'Хаягаа дэлгэрэнгүй бичнэ үү.';
  }
  return errors;
}

export default function Checkout() {
  useTitle('Захиалга өгөх');
  const auth = useAuth();
  const navigate = useNavigate();
  const lines = useCart() as CartLine[];
  const { find, status: printsStatus } = usePrints();

  const [draft, setDraft] = useState(readDraft);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** Lines the server refused (a print taken off sale, a photo not found). */
  const [refused, setRefused] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  // One id per checkout: if the answer is lost and the customer presses again, the server returns the same order.
  const requestId = useRef(crypto.randomUUID());
  const phoneRef = useRef<HTMLInputElement>(null);
  const addressRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage off: the form still works */ }
  }, [draft]);

  // A returning customer: start from their last order's phone and address.
  const signedIn = auth.status === 'signed-in';
  useEffect(() => {
    if (!signedIn) return;
    let gone = false;
    listMyOrders().then(
      ([last]) => {
        if (gone || !last) return;
        setDraft((d) => ({
          ...d,
          phone: d.phone || last.phone,
          address: d.address || (last.address ?? ''),
        }));
      },
      () => { /* only a convenience */ },
    );
    return () => { gone = true; };
  }, [signedIn]);

  const view = useMemo(
    () =>
      lines.map((l) => {
        const v = lineView(l, find, printsStatus);
        const unavailable = v.gone || refused.has(l.kind === 'custom' ? l.uploadId! : l.id!);
        return { line: l, ...v, unavailable, amount: priceOf(l) * l.qty };
      }),
    [lines, find, printsStatus, refused],
  );
  const subtotal = view.reduce((sum, v) => sum + v.amount, 0);
  const deliveryFee = draft.deliveryType === 'delivery' ? DELIVERY_FEE : 0;
  const total = subtotal + deliveryFee;
  const blocked = view.some((v) => v.unavailable);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setSubmitError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const found = validate(draft);
    setErrors(found);
    if (found.phone) return phoneRef.current?.focus();
    if (found.address) return addressRef.current?.focus();
    if (blocked) return setSubmitError('Худалдаанаас гарсан зургийг сагснаас хасна уу.');

    const items = lines.map((l) => {
      const base = { size: l.size, mount: l.mount, orientation: l.orientation, crop: l.crop, quantity: l.qty };
      return l.kind === 'custom'
        ? { kind: 'custom' as const, uploadId: l.uploadId!, ...base }
        : { kind: 'print' as const, slug: l.id!, ...base };
    });
    const common = { requestId: requestId.current, phone: normalPhone(draft.phone), items, expectedTotal: total };
    const input: PlaceOrderInput =
      draft.deliveryType === 'delivery'
        ? { ...common, deliveryType: 'delivery', address: draft.address.trim(), note: draft.note.trim() || undefined }
        : { ...common, deliveryType: 'pickup' };

    setSending(true);
    setSubmitError(null);
    try {
      const order = await placeOrder(input);
      clearCart();
      try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      navigate(orderUrl(order.id), { replace: true, state: { placed: true } });
    } catch (err) {
      setSending(false);
      if (err instanceof ApiError && (err.code === 'items_unavailable' || err.code === 'upload_not_found')) {
        const d = err.details as { unavailable?: string[]; missing?: string[] } | undefined;
        setRefused(new Set([...(d?.unavailable ?? []), ...(d?.missing ?? [])]));
      }
      // Anything refused was not ordered, so the next attempt may be a different order: give it a new id.
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) requestId.current = crypto.randomUUID();
      setSubmitError(orderErrorMessage(err));
    }
  };

  const summary = (
    <OrderSummary
      lines={view.map((v) => ({
        key: v.line.key,
        name: v.line.name,
        detail: choiceText(v.line),
        qty: v.line.qty,
        amount: v.amount,
      }))}
      subtotal={subtotal}
      deliveryFee={deliveryFee}
      total={total}
    >
      {signedIn && (
        <>
          <button className="shop-btn shop-btn-primary lifted sum-submit" type="submit" form="checkout-form" disabled={sending}>
            {sending ? 'Илгээж байна…' : 'Захиалга өгөх'}
          </button>
          {submitError && <p className="account-error" role="alert">{submitError}</p>}
          <p className="sum-fine">Дараагийн алхамд QPay-ээр (банкны аппаар) төлбөрөө төлнө. Төлбөр төлөгдмөгц захиалга баталгаажна.</p>
        </>
      )}
    </OrderSummary>
  );

  return (
    <div className="shop">
      <ShopHeader active={undefined} />
      <main className="wrap shop-page" aria-busy={auth.status === 'loading'}>
        <div className="co-head">
          <span className="kicker">Захиалга</span>
          <h1>Захиалга өгөх</h1>
        </div>

        {lines.length === 0 ? (
          <div className="co-empty">
            <p className="account-note">Таны сагс хоосон байна.</p>
            <Link className="shop-btn shop-btn-outline" to={ROUTES.category}>Бүтээгдэхүүн үзэх</Link>
          </div>
        ) : (
          <div className="co">
            <div className="co-main">
              <section className="co-section" aria-labelledby="co-items">
                <h2 id="co-items" className="co-title"><span>1</span> Таны сонгосон бүтээгдэхүүн</h2>
                <ul className="co-lines">
                  {view.map(({ line: l, thumb, crop, wide, unavailable, amount }) => (
                    <li key={l.key} className={unavailable ? 'gone' : undefined}>
                      <span className={'co-thumb brushed' + (wide ? ' wide' : '')}>{thumb && <img src={thumb} alt="" style={cropStyle(crop)} />}</span>
                      <div className="co-line-copy">
                        {l.kind === 'print' && !unavailable
                          ? <Link className="t" to={productUrl({ id: l.id!, size: l.size })}>{l.name}</Link>
                          : <span className="t">{l.name}</span>}
                        <span className="d">{sizeText({ size: l.size, wide })}{hasMount(l.size) && <> · {mountLabel(l.mount)}</>}</span>
                        <span className="d">{money(priceOf(l))} / ширхэг</span>
                        {unavailable && <span className="d cart-gone">Худалдаанаас гарсан — хасна уу</span>}
                      </div>
                      <div className="co-line-side">
                        <b>{money(amount)}</b>
                        <div className="co-line-tools">
                          <div className="qty" role="group" aria-label={`${l.name}: тоо ширхэг`}>
                            <button type="button" aria-label="Хасах" disabled={l.qty === 1} onClick={() => setLineQty(l.key, l.qty - 1)}>−</button>
                            <span aria-live="polite">{l.qty}</span>
                            <button type="button" aria-label="Нэмэх" disabled={l.qty >= MAX_QTY} onClick={() => setLineQty(l.key, l.qty + 1)}>+</button>
                          </div>
                          <button className="icon-btn" type="button" aria-label={`${l.name}: хасах`} onClick={() => removeLine(l.key)}><TrashIcon /></button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {auth.status === 'loading' && <p className="account-note">Ачаалж байна…</p>}

              {(auth.status === 'signed-out' || auth.status === 'error') && (
                <section className="co-section co-signin" aria-labelledby="co-signin">
                  <h2 id="co-signin" className="co-title"><span>2</span> Нэвтрэх</h2>
                  <p className="account-note">Захиалгаа хянах боломжтой байхын тулд нэвтэрч захиална уу. Таны сагс хадгалагдсан хэвээр байна.</p>
                  {auth.status === 'signed-out'
                    ? <AuthButtons pending={auth.pending} onSelect={(id) => void auth.signIn(id)} />
                    : <button className="shop-btn shop-btn-outline" type="button" onClick={auth.retry}>Дахин оролдох</button>}
                  {auth.error && <p className="account-error" role="alert">{auth.error}</p>}
                </section>
              )}

              {signedIn && (
                <form id="checkout-form" className="co-form" onSubmit={submit} noValidate>
                  <section className="co-section" aria-labelledby="co-contact">
                    <h2 id="co-contact" className="co-title"><span>2</span> Холбоо барих</h2>
                    <div className="co-field">
                      <label htmlFor="co-phone">Утасны дугаар</label>
                      <div className="co-phone">
                        <span aria-hidden="true">+976</span>
                        <input
                          ref={phoneRef}
                          id="co-phone"
                          className="field"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel-national"
                          placeholder="9911 2233"
                          maxLength={20}
                          value={draft.phone}
                          aria-invalid={!!errors.phone}
                          aria-describedby={errors.phone ? 'co-phone-error' : 'co-phone-hint'}
                          onChange={(e) => set('phone', e.target.value)}
                        />
                      </div>
                      {errors.phone
                        ? <p className="co-error" id="co-phone-error">{errors.phone}</p>
                        : <p className="co-hint" id="co-phone-hint">Захиалгын талаар энэ дугаараар холбогдоно.</p>}
                    </div>
                  </section>

                  <section className="co-section" aria-labelledby="co-delivery">
                    <h2 id="co-delivery" className="co-title"><span>3</span> Хүлээн авах хэлбэр</h2>
                    <div className="co-choice" role="radiogroup" aria-labelledby="co-delivery">
                      {([
                        ['delivery', 'Хүргэлтээр', 'Таны хаягаар хүргэж өгнө', money(DELIVERY_FEE)],
                        ['pickup', 'Очиж авах', 'Манай салбараас өөрөө авна', CONTACT.address],
                      ] as const).map(([k, title, desc, price]) => (
                        <label key={k} className="opt co-opt" data-checked={draft.deliveryType === k}>
                          <input
                            type="radio"
                            name="deliveryType"
                            value={k}
                            checked={draft.deliveryType === k}
                            onChange={() => set('deliveryType', k)}
                          />
                          <span className="t">{title}</span>
                          <span className="d">{desc}</span>
                          <span className={k === 'pickup' ? 'a' : 'p'}>{price}</span>
                        </label>
                      ))}
                    </div>

                    {draft.deliveryType === 'pickup' && (
                      <PickupMap note="Захиалга бэлэн болмогц бид тан руу залгана." />
                    )}

                    {draft.deliveryType === 'delivery' && (
                      <>
                        <div className="co-field">
                          <label htmlFor="co-address">Хүргэлтийн хаяг</label>
                          <textarea
                            ref={addressRef}
                            id="co-address"
                            className="field"
                            rows={3}
                            autoComplete="street-address"
                            maxLength={ADDRESS_MAX}
                            placeholder="Дүүрэг, хороо, хотхон, байр, орц, давхар, тоот"
                            value={draft.address}
                            aria-invalid={!!errors.address}
                            aria-describedby={errors.address ? 'co-address-error' : undefined}
                            onChange={(e) => set('address', e.target.value)}
                          />
                          {errors.address && <p className="co-error" id="co-address-error">{errors.address}</p>}
                        </div>
                        <div className="co-field">
                          <label htmlFor="co-note">Нэмэлт тайлбар <span className="co-optional">(заавал биш)</span></label>
                          <textarea
                            id="co-note"
                            className="field"
                            rows={3}
                            maxLength={NOTE_MAX}
                            placeholder="Жишээ нь: орцны код, хүргэлтийн тохиромжтой цаг, залгахаас өмнө мессеж бичих"
                            value={draft.note}
                            aria-describedby="co-note-count"
                            onChange={(e) => set('note', e.target.value)}
                          />
                          <p className="co-hint co-count" id="co-note-count">{draft.note.length} / {NOTE_MAX}</p>
                        </div>
                      </>
                    )}
                  </section>
                </form>
              )}
            </div>

            <div className="co-side">{summary}</div>
          </div>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
