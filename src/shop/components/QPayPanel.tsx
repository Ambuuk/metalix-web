import { useEffect, useRef, useState } from 'react';
import { orderErrorMessage, type Payment } from '../data/orders';
import { money } from '../data/sizes';

/** How often the page asks whether the customer has paid, and for how long before it waits for a button press. */
const POLL_MS = 4000;
const POLL_FOR_MS = 15 * 60 * 1000;

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; payment: Payment };

interface Props {
  amount: number;
  /** Gets the invoice to pay; null when there is nothing left to pay (the caller then takes this panel away). */
  start: () => Promise<Payment | null>;
  /** Asks the server whether it was paid. When it was, the caller has already moved on. */
  check: () => Promise<boolean>;
  errorMessage?: (err: unknown) => string;
}

/**
 * A QPay invoice: the QR code to scan with a bank app, and on phones the bank apps themselves.
 * It checks for the payment by itself every few seconds while the page is visible, and on the button.
 */
export default function QPayPanel({ amount, start, check, errorMessage = orderErrorMessage }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState(false);
  const [checkNote, setCheckNote] = useState<string | null>(null);
  const calls = useRef({ start, check, errorMessage });
  useEffect(() => { calls.current = { start, check, errorMessage }; });

  useEffect(() => {
    let gone = false;
    calls.current.start().then(
      (payment) => !gone && payment && setState({ status: 'ready', payment }),
      (err: unknown) => !gone && setState({ status: 'error', message: calls.current.errorMessage(err) }),
    );
    return () => { gone = true; };
  }, [attempt]);

  // Poll while the invoice is up and the tab is visible; stop after a while (the button still works).
  const ready = state.status === 'ready';
  useEffect(() => {
    if (!ready) return;
    const until = Date.now() + POLL_FOR_MS;
    let busy = false;
    const tick = async () => {
      if (busy || document.hidden || Date.now() > until) return;
      busy = true;
      try {
        await calls.current.check();
      } catch { /* the next tick tries again */ }
      busy = false;
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    return () => clearInterval(timer);
  }, [ready]);

  const checkNow = async () => {
    setChecking(true);
    setCheckNote(null);
    try {
      if (!(await check())) setCheckNote('Төлбөр хараахан орж ирээгүй байна. Төлсөн бол хэдэн секунд хүлээгээд дахин шалгана уу.');
    } catch (err) {
      setCheckNote(errorMessage(err));
    } finally {
      setChecking(false);
    }
  };

  return (
    <section className="pay" aria-labelledby="pay-title">
      <div className="pay-head">
        <h2 id="pay-title">Төлбөр төлөх</h2>
        <span className="pay-amount">{money(amount)}</span>
      </div>

      {state.status === 'loading' && <p className="account-note" aria-busy="true">QPay нэхэмжлэх үүсгэж байна…</p>}
      {state.status === 'error' && (
        <div className="pay-error" role="alert">
          <p className="account-error">{state.message}</p>
          <button className="shop-btn shop-btn-outline" type="button" onClick={() => { setState({ status: 'loading' }); setAttempt((n) => n + 1); }}>
            Дахин оролдох
          </button>
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <div className="pay-body">
            <img className="pay-qr" src={`data:image/png;base64,${state.payment.qrImage}`} alt="QPay QR код" width={220} height={220} />
            <ol className="pay-steps">
              <li>Банкны аппаа нээгээд <b>QPay</b> эсвэл <b>QR уншуулах</b> хэсгийг сонгоно.</li>
              <li>Энэ QR кодыг уншуулж <b>{money(state.payment.amount)}</b> төлнө.</li>
              <li>Төлбөр орж ирмэгц энэ хуудас өөрөө шинэчлэгдэнэ.</li>
            </ol>
          </div>

          {state.payment.appLinks.length > 0 && (
            <div className="pay-apps-wrap">
              <p className="pay-apps-title">Эсвэл утсан дээрээ банкны аппаа сонгоно уу:</p>
              <ul className="pay-apps">
                {state.payment.appLinks.map((a) => (
                  <li key={a.name}>
                    <a href={a.link}>
                      {a.logo && <img src={a.logo} alt="" width={36} height={36} loading="lazy" />}
                      <span>{a.description || a.name}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pay-check">
            <button className="shop-btn shop-btn-outline" type="button" disabled={checking} onClick={() => void checkNow()}>
              {checking ? 'Шалгаж байна…' : 'Төлбөр шалгах'}
            </button>
            {checkNote && <p className="pay-note" role="status">{checkNote}</p>}
          </div>
        </>
      )}
    </section>
  );
}
