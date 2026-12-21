import { checkPayment, startPayment, type Order } from '../data/orders';
import QPayPanel from './QPayPanel';

/** The QPay step of an unpaid order. */
export default function PaymentPanel({ order, onPaid }: { order: Order; onPaid: (order: Order) => void }) {
  return (
    <QPayPanel
      key={order.id}
      amount={order.total}
      start={() => startPayment(order.id)}
      check={async () => {
        const fresh = await checkPayment(order.id);
        if (fresh.paidAt) onPaid(fresh);
        return !!fresh.paidAt;
      }}
    />
  );
}
