import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useAuth } from '../../auth/context';
import AuthButtons from '../components/AuthButtons';
import OrderSummary from '../components/OrderSummary';
import PaymentPanel from '../components/PaymentPanel';
import PickupMap from '../components/PickupMap';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import { mountLabel, productUrl, ROUTES } from '../data/content';
import { DELIVERY_LABELS, getMyOrder, orderErrorMessage, STATUS_LABELS, type Order as OrderData } from '../data/orders';
import { choiceText, cropStyle, hasMount, money, sizeText } from '../data/sizes';
import { useTitle } from '../hooks';
import { formatDate } from '../../lib/dates';


type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; order: OrderData };

/**
 * /orders/:id — one of the signed-in customer's orders. Unpaid, it opens with the QPay payment step (right after
 * checkout too); once QPay confirms the payment it says so.
 */
export default function Order() {
  const id = Number(useParams().id);
  useTitle(`Захиалга #${id}`);
  const auth = useAuth();
  const placed = (useLocation().state as { placed?: boolean } | null)?.placed;
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [justPaid, setJustPaid] = useState(false);
  const signedIn = auth.status === 'signed-in';

  useEffect(() => {
    if (!signedIn) return;
    let gone = false;
    getMyOrder(id).then(
      (order) => !gone && setState({ status: 'ready', order }),
      (err: unknown) => !gone && setState({ status: 'error', message: orderErrorMessage(err) }),
    );
    return () => { gone = true; };
  }, [id, signedIn, attempt]);

  const order = state.status === 'ready' ? state.order : null;

  return (
    <div className="shop">
      <ShopHeader active={undefined} />
      <main className="wrap shop-page">
        <div className="co-head">
          <span className="kicker">Захиалга</span>
          <h1>Захиалга #{id}</h1>
          {order && <span className={`order-status s-${order.status}`}>{STATUS_LABELS[order.status]}</span>}
          {order && order.status !== 'cancelled' && (
            <span className={`order-status ${order.paidAt ? 's-completed' : 's-pending'}`}>{order.paidAt ? 'Төлөгдсөн' : 'Төлөөгүй'}</span>
          )}
        </div>

        {order && (justPaid || (placed && order.paidAt)) && (
          <div className="order-thanks" role="status">
            <b>Төлбөр амжилттай төлөгдлөө. Баярлалаа!</b>
            <span>Захиалга тань баталгаажлаа. Хэвлэж дуусмагц бид {order.phone} дугаарт залгана.</span>
          </div>
        )}
        {order && placed && !order.paidAt && order.status !== 'cancelled' && (
          <div className="order-thanks order-next" role="status">
            <b>Захиалга #{order.id} үүслээ.</b>
            <span>Доорх QR кодоор төлбөрөө төлснөөр захиалга баталгаажна.</span>
          </div>
        )}

        {auth.status === 'loading' && <p className="account-note">Ачаалж байна…</p>}
        {auth.status === 'signed-out' && (
          <section className="account-card">
            <p className="account-note">Захиалгаа харахын тулд нэвтэрнэ үү.</p>
            <AuthButtons pending={auth.pending} onSelect={(pid) => void auth.signIn(pid)} />
            {auth.error && <p className="account-error" role="alert">{auth.error}</p>}
          </section>
        )}

        {signedIn && state.status === 'loading' && <p className="account-note">Ачаалж байна…</p>}
        {signedIn && state.status === 'error' && (
          <div className="co-empty" role="alert">
            <p className="account-error">{state.message}</p>
            <div className="shop-actions">
              <button className="shop-btn shop-btn-outline" type="button" onClick={() => { setState({ status: 'loading' }); setAttempt((n) => n + 1); }}>
                Дахин оролдох
              </button>
              <Link className="shop-btn shop-btn-outline" to={ROUTES.account}>Миний захиалгууд</Link>
            </div>
          </div>
        )}

        {order && (
          <div className="co">
            <div className="co-main">
              {!order.paidAt && order.status !== 'cancelled' && (
                <PaymentPanel
                  order={order}
                  onPaid={(fresh) => { setState({ status: 'ready', order: fresh }); setJustPaid(true); }}
                />
              )}
              <section className="co-section" aria-labelledby="order-items">
                <h2 id="order-items" className="co-title">Бүтээгдэхүүн</h2>
                <ul className="co-lines">
                  {order.items.map((i) => (
                    <li key={i.id}>
                      <span className={'co-thumb brushed' + (i.orientation === 'wide' ? ' wide' : '')}><img src={i.image.url} alt="" style={cropStyle(i.crop)} /></span>
                      <div className="co-line-copy">
                        {i.productSlug
                          ? <Link className="t" to={productUrl({ id: i.productSlug, size: i.size })}>{i.name}</Link>
                          : <span className="t">{i.name}</span>}
                        <span className="d">{sizeText({ size: i.size, wide: i.orientation === 'wide' })}{hasMount(i.size) && <> · {mountLabel(i.mount)}</>}</span>
                        <span className="d">{money(i.unitPrice)} × {i.quantity}</span>
                      </div>
                      <div className="co-line-side"><b>{money(i.lineTotal)}</b></div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="co-section" aria-labelledby="order-delivery">
                <h2 id="order-delivery" className="co-title">Хүлээн авах</h2>
                <dl className="account-facts order-facts">
                  <div><dt>Огноо</dt><dd>{formatDate(order.createdAt, { time: true })}</dd></div>
                  <div><dt>Утас</dt><dd>{order.phone}</dd></div>
                  <div><dt>Хэлбэр</dt><dd>{DELIVERY_LABELS[order.deliveryType]}</dd></div>
                  {order.deliveryType === 'delivery' && <div><dt>Хаяг</dt><dd>{order.address}</dd></div>}
                  {order.note && <div><dt>Тайлбар</dt><dd>{order.note}</dd></div>}
                </dl>
                {order.deliveryType === 'pickup' && <PickupMap />}
              </section>
            </div>

            <div className="co-side">
              <OrderSummary
                lines={order.items.map((i) => ({
                  key: i.id,
                  name: i.name,
                  detail: choiceText(i),
                  qty: i.quantity,
                  amount: i.lineTotal,
                }))}
                subtotal={order.subtotal}
                deliveryFee={order.deliveryFee}
                total={order.total}
              >
                <Link className="shop-btn shop-btn-outline sum-submit" to={ROUTES.account}>Миний захиалгууд</Link>
              </OrderSummary>
            </div>
          </div>
        )}
      </main>
      <ShopFooter />
    </div>
  );
}
