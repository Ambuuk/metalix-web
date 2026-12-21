import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { formatDate } from '../lib/dates';
import OrderSummary from '../shop/components/OrderSummary';
import { CONTACT, mountLabel, productUrl, ROUTES } from '../shop/data/content';
import { DELIVERY_LABELS, ORDER_STATUSES, STATUS_LABELS, type OrderItem, type OrderStatus } from '../shop/data/orders';
import { choiceText, cropStyle, findSize, hasMount, money, sizeText } from '../shop/data/sizes';
import { useTitle } from '../shop/hooks';
import { adminApi, type AdminOrder } from './api';
import { adminErrorMessage } from './messages';

/**
 * For whoever prints a metal print ordered against its picture's own direction: which px of the picture to keep.
 * Null when the picture is printed whole.
 */
function cropNote({ size, orientation, crop, image: { width: w, height: h } }: OrderItem) {
  const wide = orientation === 'wide';
  if (!hasMount(size) || wide === w > h) return null;
  const { short, long } = findSize(size)!;
  const kept = Math.round(((wide ? w : h) * short) / long);
  const start = Math.round((((wide ? h : w) - kept) * crop) / 100);
  return wide
    ? `Хэвтээ болгож тайрна: дээрээс ${start} px хасаад ${w} × ${kept} px хэсгийг хэвлэнэ`
    : `Босоо болгож тайрна: зүүн талаас ${start} px хасаад ${kept} × ${h} px хэсгийг хэвлэнэ`;
}

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; order: AdminOrder };

/** /admin/orders/:id: everything needed to fulfil an order, and its status. */
export default function OrderDetail() {
  const id = Number(useParams().id);
  useTitle(`Админ · Захиалга #${id}`);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [nextStatus, setNextStatus] = useState<OrderStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let gone = false;
    adminApi.getOrder(id).then(
      (order) => !gone && setState({ status: 'ready', order }),
      (err: unknown) => !gone && setState({ status: 'error', message: adminErrorMessage(err) }),
    );
    return () => { gone = true; };
  }, [id, attempt]);

  const back = <Link className="adm-back" to={`${ROUTES.admin}/orders`}>← Захиалга</Link>;
  if (state.status === 'loading') return <>{back}<p className="account-note" aria-busy="true">Ачаалж байна…</p></>;
  if (state.status === 'error') {
    return (
      <>
        {back}
        <div className="adm-state" role="alert">
          <p className="account-error">{state.message}</p>
          <button className="shop-btn shop-btn-outline" type="button" onClick={() => { setState({ status: 'loading' }); setAttempt((n) => n + 1); }}>
            Дахин оролдох
          </button>
        </div>
      </>
    );
  }

  const { order } = state;
  const chosen = nextStatus ?? order.status;

  const save = async () => {
    if (chosen === order.status || saving) return;
    if (chosen === 'cancelled' && !window.confirm(`#${order.id} захиалгыг цуцлах уу?`)) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await adminApi.setOrderStatus(order.id, chosen);
      setState({ status: 'ready', order: updated });
      setNextStatus(null);
      setSaved(true);
    } catch (err) {
      setSaveError(adminErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {back}
      <div className="adm-head">
        <div>
          <span className="kicker">Захиалга · {formatDate(order.createdAt, { time: true })}</span>
          <h1>#{order.id}</h1>
        </div>
        <div className="adm-head-badges">
          <span className={`order-status ${order.paidAt ? 's-completed' : 's-pending'}`}>{order.paidAt ? 'Төлсөн' : 'Төлөөгүй'}</span>
          <span className={`order-status s-${order.status}`}>{STATUS_LABELS[order.status]}</span>
        </div>
      </div>

      <div className="co">
        <div className="co-main">
          <section className="co-section" aria-labelledby="adm-o-status">
            <h2 id="adm-o-status" className="co-title">Төлөв</h2>
            <div className="adm-status-row">
              <select
                className="field"
                aria-labelledby="adm-o-status"
                value={chosen}
                onChange={(e) => { setNextStatus(e.target.value as OrderStatus); setSaved(false); setSaveError(null); }}
              >
                {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
              <button className="shop-btn shop-btn-primary" type="button" disabled={chosen === order.status || saving} onClick={() => void save()}>
                {saving ? 'Хадгалж байна…' : 'Төлөв солих'}
              </button>
              {saved && <span className="adm-saved" role="status">Хадгаллаа ✓</span>}
            </div>
            {saveError && <p className="account-error" role="alert">{saveError}</p>}
          </section>

          <section className="co-section" aria-labelledby="adm-o-customer">
            <h2 id="adm-o-customer" className="co-title">Захиалагч ба хүлээн авах</h2>
            <dl className="account-facts order-facts">
              <div><dt>Төлбөр</dt><dd>{order.paidAt ? `QPay · ${formatDate(order.paidAt, { time: true })}` : 'Төлөгдөөгүй'}</dd></div>
              <div><dt>Утас</dt><dd><a href={`tel:+976${order.phone}`}>{order.phone}</a></dd></div>
              <div><dt>Нэр</dt><dd>{order.customer.displayName ?? '—'}</dd></div>
              <div><dt>И-мэйл</dt><dd>{order.customer.email ?? '—'}</dd></div>
              <div><dt>Хэлбэр</dt><dd>{DELIVERY_LABELS[order.deliveryType]}</dd></div>
              {order.deliveryType === 'delivery'
                ? <div><dt>Хаяг</dt><dd>{order.address}</dd></div>
                : <div><dt>Авах хаяг</dt><dd>{CONTACT.address}</dd></div>}
              {order.note && <div><dt>Тайлбар</dt><dd>{order.note}</dd></div>}
            </dl>
          </section>

          <section className="co-section" aria-labelledby="adm-o-items">
            <h2 id="adm-o-items" className="co-title">Хэвлэх зургууд</h2>
            <ul className="co-lines adm-o-lines">
              {order.items.map((i) => (
                <li key={i.id}>
                  <a className={'co-thumb adm-o-thumb' + (i.orientation === 'wide' ? ' wide' : '')} href={i.image.url} target="_blank" rel="noreferrer" title="Эх зургийг нээх">
                    <img src={i.image.url} alt="" style={cropStyle(i.crop)} />
                  </a>
                  <div className="co-line-copy">
                    {i.productSlug
                      ? <Link className="t" to={productUrl({ id: i.productSlug })}>{i.name}</Link>
                      : <span className="t">{i.name}</span>}
                    <span className="d">{sizeText({ size: i.size, wide: i.orientation === 'wide' })}{hasMount(i.size) && <> · {mountLabel(i.mount)}</>}</span>
                    {cropNote(i) && <span className="d adm-turned">{cropNote(i)}</span>}
                    <span className="d">{i.image.width}×{i.image.height}px · {money(i.unitPrice)} × {i.quantity}</span>
                    <a className="adm-link" href={i.image.url} target="_blank" rel="noreferrer">Эх зургийг бүтэн хэмжээгээр нээх</a>
                  </div>
                  <div className="co-line-side"><b>× {i.quantity}</b></div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="co-side">
          <OrderSummary
            lines={order.items.map((i) => ({ key: i.id, name: i.name, detail: choiceText(i), qty: i.quantity, amount: i.lineTotal }))}
            subtotal={order.subtotal}
            deliveryFee={order.deliveryFee}
            total={order.total}
          />
        </div>
      </div>
    </>
  );
}
