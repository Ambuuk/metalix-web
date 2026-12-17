import { STEPS } from '../data/content';

export default function Steps() {
  return (
    <section className="shop-section">
      <div className="wrap shop-section-in">
        <div className="shop-head shop-head-copy">
          <span className="kicker">02 — Хэрхэн бүтдэг вэ</span>
          <h2>Зургаас металл хүртэл 4 алхам</h2>
        </div>
        <ol className="shop-steps">
          {STEPS.map((s) => (
            <li key={s.n}>
              <span className="n chrome">{s.n}</span>
              <span className="t">{s.t}</span>
              <span className="d">{s.d}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
