import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { formatDate } from '../../lib/dates';
import { removeUploadLines } from '../cart';
import { ORDER_OWN } from '../data/content';
import { deleteUpload, listMyUploads, orderErrorMessage, type MyUploads } from '../data/orders';

const USE_LABELS = {
  ordered: 'Захиалсан: хэвлэхэд хэрэгтэй тул устгахгүй, хязгаарт тооцохгүй.',
  awaiting_payment: 'Төлбөр хүлээж буй захиалгад байгаа тул устгах боломжгүй.',
} as const;

/** The signed-in customer's own uploaded photos on the account page: how many places are taken, and deleting. */
export default function MyPhotos() {
  const [mine, setMine] = useState<MyUploads | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(
    () => listMyUploads().then(
      (r) => setMine(r),
      (err: unknown) => setError(orderErrorMessage(err)),
    ),
    [],
  );
  useEffect(() => { void load(); }, [load]);

  const remove = async (id: string) => {
    if (deleting || !window.confirm('Энэ зургийг бүр мөсөн устгах уу? Сагсанд байгаа бол тэндээс мөн хасагдана.')) return;
    setDeleting(id);
    setError(null);
    try {
      await deleteUpload(id);
      removeUploadLines(id);
    } catch (err) {
      setError(orderErrorMessage(err));
    }
    await load();
    setDeleting(null);
  };

  const full = !!mine && mine.used >= mine.max;
  return (
    <section className="ai-mine" aria-labelledby="my-photos-title">
      <div className="photos-head">
        <h2 id="my-photos-title" className="co-title">Миний оруулсан зургууд</h2>
        {mine && <span className={`photos-count${full ? ' full' : ''}`}>{mine.used} / {mine.max}</span>}
      </div>
      {mine && <meter className="photos-meter" min={0} max={mine.max} value={mine.used} aria-label="Ашигласан зургийн тоо" />}
      {full && <p className="account-note">Хязгаар дүүрсэн байна. Шинэ зураг оруулахын тулд хуучин зургаасаа устгана уу.</p>}
      {error && <p className="account-error" role="alert">{error}</p>}
      {!error && !mine && <p className="account-note">Ачаалж байна…</p>}
      {mine?.uploads.length === 0 && (
        <p className="account-note">Та одоогоор зураг оруулаагүй байна. <Link to={ORDER_OWN.to}>{ORDER_OWN.label} →</Link></p>
      )}
      {!!mine?.uploads.length && (
        <ul className="ai-mine-grid">
          {mine.uploads.map((u, i) => (
            <li key={u.id}>
              <span className="ai-mine-pic"><img src={u.url} alt={`Миний зураг ${i + 1}`} loading="lazy" /></span>
              <div className="d">{formatDate(u.createdAt)} · {u.width} × {u.height} px</div>
              {u.use && <div className="d">{USE_LABELS[u.use]}</div>}
              <div className="ai-mine-tools">
                <Link className="shop-btn shop-btn-outline" to={ORDER_OWN.to} state={{ upload: u }}>Хэвлүүлэх</Link>
                {!u.use && (
                  <button className="shop-btn shop-btn-outline photos-del" type="button" disabled={!!deleting} onClick={() => void remove(u.id)}>
                    {deleting === u.id ? 'Устгаж байна…' : 'Устгах'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
