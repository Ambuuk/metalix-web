import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { formatDate } from '../lib/dates';
import { ROUTES } from '../shop/data/content';
import { DELIVERY_LABELS, ORDER_STATUSES, STATUS_LABELS, type OrderStatus } from '../shop/data/orders';
import { choiceText, money } from '../shop/data/sizes';
import { useTitle } from '../shop/hooks';
import { adminApi, type AdminOrder } from './api';
import { adminErrorMessage } from './messages';

const PAGE = 50;

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; orders: AdminOrder[]; counts: Partial<Record<OrderStatus, number>> };

const isStatus = (v: string | null): v is OrderStatus => ORDER_STATUSES.includes(v as OrderStatus);

/** /admin/orders: newest first, filtered by status (?status=), 50 a page (?page=). */
export default function OrderList() {
  useTitle('Админ · Захиалга');
  const [params, setParams] = useSearchParams();
  const raw = params.get('status');
  const status = isStatus(raw) ? raw : undefined;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let gone = false;
    adminApi.listOrders(status, (page - 1) * PAGE).then(
      ({ orders, counts }) => !gone && setState({ status: 'ready', orders, counts }),
      (err: unknown) => !gone && setState({ status: 'error', message: adminErrorMessage(err) }),
    );
    return () => { gone = true; };
  }, [status, page, attempt]);

  const counts = state.status === 'ready' ? state.counts : {};
  const all = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const shownTotal = status ? (counts[status] ?? 0) : all;
  const pages = Math.max(1, Math.ceil(shownTotal / PAGE));

  const go = (next: { status?: OrderStatus; page?: number }) => {
    const p = new URLSearchParams();
    if (next.status) p.set('status', next.status);
    if (next.page && next.page > 1) p.set('page', String(next.page));
    setState({ status: 'loading' });
    setParams(p, { replace: true });
  };

  return (
    <>
      <div className="adm-head">
        <div>
          <span className="kicker">Админ</span>
          <h1>Захиалга</h1>
        </div>
      </div>

      <div className="adm-toolbar">
        <div className="adm-seg adm-seg-wrap" role="group" aria-label="Төлөв">
          <button type="button" aria-pressed={!status} onClick={() => go({})}>Бүгд <span>{all}</span></button>
          {ORDER_STATUSES.map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => go({ status: s })}>
              {STATUS_LABELS[s]} <span>{counts[s] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {state.status === 'loading' && <p className="account-note" aria-busy="true">Ачаалж байна…</p>}
      {state.status === 'error' && (
        <div className="adm-state" role="alert">
          <p className="account-error">{state.message}</p>
          <button className="shop-btn shop-btn-outline" type="button" onClick={() => { setState({ status: 'loading' }); setAttempt((n) => n + 1); }}>
            Дахин оролдох
          </button>
        </div>
      )}
      {state.status === 'ready' && state.orders.length === 0 && (
        <p className="account-note">{status ? 'Энэ төлөвтэй захиалга алга.' : 'Одоогоор захиалга алга.'}</p>
      )}

      {state.status === 'ready' && state.orders.length > 0 && (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th scope="col">№</th>
                <th scope="col">Огноо</th>
                <th scope="col">Захиалагч</th>
                <th scope="col" className="adm-col-cats">Бүтээгдэхүүн</th>
                <th scope="col" className="adm-col-narrow">Хүлээн авах</th>
                <th scope="col" className="adm-num">Дүн</th>
                <th scope="col">Төлбөр</th>
                <th scope="col">Төлөв</th>
              </tr>
            </thead>
            <tbody>
              {state.orders.map((o) => {
                const url = `${ROUTES.admin}/orders/${o.id}`;
                return (
                  <tr key={o.id}>
                    <td className="adm-cell-name"><Link to={url}>#{o.id}</Link></td>
                    <td className="adm-mono">{formatDate(o.createdAt, { time: true, year: false })}</td>
                    <td className="adm-cell-name">
                      <Link to={url}>{o.phone}</Link>
                      <span>{o.customer.displayName ?? o.customer.email ?? '—'}</span>
                    </td>
                    <td className="adm-col-cats">
                      <div className="adm-order-thumbs">
                        {o.items.slice(0, 4).map((i) => (
                          <span key={i.id} className="adm-thumb" title={`${i.name} · ${choiceText(i)} × ${i.quantity}`}>
                            <img src={i.image.url} alt="" loading="lazy" />
                          </span>
                        ))}
                        <span className="adm-muted">{o.items.reduce((n, i) => n + i.quantity, 0)} ш</span>
                      </div>
                    </td>
                    <td className="adm-col-narrow">{DELIVERY_LABELS[o.deliveryType]}</td>
                    <td className="adm-num">{money(o.total)}</td>
                    <td><span className={'adm-status' + (o.paidAt ? ' live' : '')}><span className="adm-status-text">{o.paidAt ? 'Төлсөн' : 'Төлөөгүй'}</span></span></td>
                    <td><span className={`order-status s-${o.status}`}>{STATUS_LABELS[o.status]}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {state.status === 'ready' && pages > 1 && (
        <nav className="adm-pager" aria-label="Хуудас">
          <button type="button" className="clear-btn" disabled={page <= 1} onClick={() => go({ status, page: page - 1 })}>← Өмнөх</button>
          <span>{page} / {pages}</span>
          <button type="button" className="clear-btn" disabled={page >= pages} onClick={() => go({ status, page: page + 1 })}>Дараах →</button>
        </nav>
      )}
    </>
  );
}
