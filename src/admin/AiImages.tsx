import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { formatDate } from '../lib/dates';
import DownloadButton from '../shop/components/DownloadButton';
import { useTitle } from '../shop/hooks';
import { adminApi } from './api';
import { adminErrorMessage } from './messages';

/** The pictures are full size (several MB each), so a page is short. */
const PAGE = 24;

type Images = Awaited<ReturnType<typeof adminApi.listAiImages>>;
type State = { status: 'loading' } | { status: 'error'; message: string } | ({ status: 'ready' } & Images);

/** /admin/ai: every customer's finished AI images, newest first, to download for printing (?page=). */
export default function AiImages() {
  useTitle('Админ · AI зураг');
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let gone = false;
    adminApi.listAiImages(PAGE, (page - 1) * PAGE).then(
      (r) => !gone && setState({ status: 'ready', ...r }),
      (err: unknown) => !gone && setState({ status: 'error', message: adminErrorMessage(err) }),
    );
    return () => { gone = true; };
  }, [page, attempt]);

  const total = state.status === 'ready' ? state.total : 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const go = (n: number) => {
    setState({ status: 'loading' });
    setParams(n > 1 ? { page: String(n) } : {}, { replace: true });
  };

  return (
    <>
      <div className="adm-head">
        <div>
          <span className="kicker">Админ</span>
          <h1>AI зураг</h1>
        </div>
        {state.status === 'ready' && <p className="account-note">Нийт {total}</p>}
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
      {state.status === 'ready' && state.images.length === 0 && <p className="account-note">Одоогоор AI зураг алга.</p>}
      {state.status === 'ready' && state.images.length > 0 && (
        <ul className="ai-mine-grid">
          {state.images.map((i) => (
            <li key={i.id}>
              <a className="ai-mine-pic" href={i.upload.url} target="_blank" rel="noreferrer">
                <img src={i.upload.url} alt={i.title} loading="lazy" />
              </a>
              <div>
                <div className="t">{i.title}</div>
                <div className="d">{i.customer.displayName ?? '—'}{i.customer.email && ` · ${i.customer.email}`}</div>
                <div className="d">{formatDate(i.createdAt, { time: true })}</div>
                <div className="d">{i.upload.width} × {i.upload.height} px · {(i.sizeBytes / 1024 / 1024).toFixed(1)} MB</div>
              </div>
              <div className="ai-mine-tools">
                <DownloadButton url={i.upload.url} name={`metalix-ai-${i.id.slice(0, 8)}`} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="adm-pager" aria-label="Хуудас">
          <button type="button" className="clear-btn" disabled={page <= 1} onClick={() => go(page - 1)}>← Өмнөх</button>
          <span>{page} / {pages}</span>
          <button type="button" className="clear-btn" disabled={page >= pages} onClick={() => go(page + 1)}>Дараах →</button>
        </nav>
      )}
    </>
  );
}
