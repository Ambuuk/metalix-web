import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { formatDate } from '../../lib/dates';
import { orderUrl } from '../data/content';
import { listMyOrders, orderErrorMessage, STATUS_LABELS, type Order } from '../data/orders';
import { money } from '../data/sizes';


/** The signed-in customer's orders, newest first, on the account page. */
export default function MyOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let gone = false;
    listMyOrders().then(
      (list) => !gone && setOrders(list),
      (err: unknown) => !gone && setError(orderErrorMessage(err)),
    );
    return () => { gone = true; };
  }, []);

  return (
    <section className="my-orders" aria-labelledby="my-orders-title">
      <h2 id="my-orders-title" className="co-title">Миний захиалгууд</h2>
      {error && <p className="account-error" role="alert">{error}</p>}
      {!error && !orders && <p className="account-note">Ачаалж байна…</p>}
      {orders?.length === 0 && <p className="account-note">Та одоогоор захиалга өгөөгүй байна.</p>}
      {!!orders?.length && (
        <ul className="my-orders-list">
          {orders.map((o) => (
            <li key={o.id}>
              <Link to={orderUrl(o.id)}>
                <span className="n">#{o.id}</span>
                <span className="d">{formatDate(o.createdAt)} · {o.items.reduce((n, i) => n + i.quantity, 0)} ширхэг</span>
                <span className={`order-status ${!o.paidAt && o.status !== 'cancelled' ? 's-pending' : `s-${o.status}`}`}>
                  {!o.paidAt && o.status !== 'cancelled' ? 'Төлөөгүй' : STATUS_LABELS[o.status]}
                </span>
                <b>{money(o.total)}</b>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
