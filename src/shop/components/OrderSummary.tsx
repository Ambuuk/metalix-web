import type { ReactNode } from 'react';
import { money } from '../data/sizes';

export interface SummaryLine {
  key: string | number;
  name: string;
  detail: string;
  qty: number;
  amount: number;
}

interface Props {
  lines: SummaryLine[];
  subtotal: number;
  /** null while no delivery type is chosen. */
  deliveryFee: number | null;
  total: number;
  title?: string;
  children?: ReactNode;
}

/** The boxed price breakdown beside checkout and an order: every line, delivery, and the total. */
export default function OrderSummary({ lines, subtotal, deliveryFee, total, title = 'Захиалгын дүн', children }: Props) {
  return (
    <aside className="sum-box" aria-label={title}>
      <h2 className="sum-title">{title}</h2>
      <ul className="sum-lines">
        {lines.map((l) => (
          <li key={l.key}>
            <span className="sum-name">
              {l.name}
              <small>{l.detail}{l.qty > 1 ? ` · ${l.qty} ш` : ''}</small>
            </span>
            <span className="sum-amount">{money(l.amount)}</span>
          </li>
        ))}
      </ul>
      <dl className="sum-totals">
        <div><dt>Бүтээгдэхүүн</dt><dd>{money(subtotal)}</dd></div>
        <div>
          <dt>Хүргэлтийн төлбөр</dt>
          <dd>{deliveryFee === null ? '—' : deliveryFee === 0 ? 'Үнэгүй' : money(deliveryFee)}</dd>
        </div>
        <div className="sum-total"><dt>Нийт төлөх</dt><dd>{money(total)}</dd></div>
      </dl>
      {children}
    </aside>
  );
}
