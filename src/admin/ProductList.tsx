import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { productUrl, ROUTES } from '../shop/data/content';
import { useTitle } from '../shop/hooks';
import { adminApi, type AdminCategory, type AdminProduct } from './api';
import { rememberListSearch } from './list-address';
import { adminErrorMessage } from './messages';

const dateFmt = new Intl.DateTimeFormat('mn-MN', { month: 'short', day: 'numeric' });
const PAGE_SIZE = 50;
/** `?cat=` value for products filed under no category. */
const UNFILED = '-';

type Status = 'all' | 'live' | 'draft';
type Sort = 'shop' | 'updated' | 'name';
const STATUSES: { k: Status; label: string }[] = [
  { k: 'all', label: 'Бүгд' },
  { k: 'live', label: 'Нийтлэгдсэн' },
  { k: 'draft', label: 'Ноорог' },
];
const SORTS: { k: Sort; label: string }[] = [
  { k: 'shop', label: 'Дэлгүүрийн дараалал' },
  { k: 'updated', label: 'Сүүлд засварласан' },
  { k: 'name', label: 'Нэрээр (А–Я)' },
];

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; products: AdminProduct[]; categories: AdminCategory[] };

/** Is this product filed under `cat`? A top-level category holds everything in its sub-categories. */
const inCategory = (p: AdminProduct, cat: string) =>
  cat === UNFILED ? p.categories.length === 0 : p.categories.some((c) => c.slug === cat || c.parentSlug === cat);

const oneOf = <T extends string>(value: string | null, options: { k: T }[], fallback: T): T =>
  options.some((o) => o.k === value) ? (value as T) : fallback;

/**
 * /admin: every product (drafts too) in a compact table. Filters live in the address (?cat=&status=&sort=&page=),
 * so a filtered view survives a reload and comes back after editing a product.
 */
export default function ProductList() {
  useTitle('Админ · Бүтээгдэхүүн');
  const notice = (useLocation().state as { notice?: string } | null)?.notice;
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [params, setParams] = useSearchParams();

  const cat = params.get('cat') ?? '';
  const status = oneOf(params.get('status'), STATUSES, 'all');
  const sort = oneOf(params.get('sort'), SORTS, 'shop');
  const page = Math.max(1, Number(params.get('page')) || 1);
  const search = params.toString();
  useEffect(() => rememberListSearch(search ? `?${search}` : ''), [search]);

  const setFilter = (key: string, value: string, fallback = '') => {
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (value === fallback) next.delete(key);
      else next.set(key, value);
      if (key !== 'page') next.delete('page'); // a new filter starts on its first page
      return next;
    }, { replace: true, state: null }); // `state: null` drops the "saved" notice
  };

  useEffect(() => {
    let gone = false;
    Promise.all([adminApi.listProducts(), adminApi.listCategories()]).then(
      ([products, categories]) => !gone && setState({ status: 'ready', products, categories }),
      (err: unknown) => !gone && setState({ status: 'error', message: adminErrorMessage(err) }),
    );
    return () => { gone = true; };
  }, [attempt]);

  const products = useMemo(() => (state.status === 'ready' ? state.products : []), [state]);
  const categories = state.status === 'ready' ? state.categories : [];

  // Counts per category follow the status filter, so the dropdown says what each choice would show.
  const byStatus = useMemo(
    () => products.filter((p) => status === 'all' || p.isActive === (status === 'live')),
    [products, status],
  );
  const count = (slug: string) => byStatus.filter((p) => inCategory(p, slug)).length;
  const statusCount = (k: Status) => products.filter((p) => k === 'all' || p.isActive === (k === 'live')).length;

  const shown = useMemo(() => {
    const list = cat ? byStatus.filter((p) => inCategory(p, cat)) : [...byStatus];
    if (sort === 'updated') list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'mn'));
    return list;
  }, [byStatus, cat, sort]);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const catKnown = !cat || cat === UNFILED || categories.some((c) => c.slug === cat || c.subCategories.some((s) => s.slug === cat));
  const filtered = !!cat || status !== 'all';

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  return (
    <>
      <div className="adm-head">
        <div>
          <span className="kicker">Админ</span>
          <h1>Бүтээгдэхүүн</h1>
        </div>
        <Link className="shop-btn shop-btn-primary lifted" to={`${ROUTES.admin}/products/new`}>+ Шинэ бүтээгдэхүүн</Link>
      </div>

      {notice && <p className="adm-notice" role="status">{notice}</p>}

      {state.status === 'loading' && <p className="account-note" aria-busy="true">Ачаалж байна…</p>}
      {state.status === 'error' && (
        <div className="adm-state" role="alert">
          <p className="account-error">{state.message}</p>
          <button className="shop-btn shop-btn-outline" type="button" onClick={retry}>Дахин оролдох</button>
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <div className="adm-toolbar" role="group" aria-label="Шүүлтүүр">
            <div className="adm-seg" role="group" aria-label="Төлөв">
              {STATUSES.map((s) => (
                <button key={s.k} type="button" aria-pressed={status === s.k} onClick={() => setFilter('status', s.k, 'all')}>
                  {s.label} <span>{statusCount(s.k)}</span>
                </button>
              ))}
            </div>

            <label className="adm-select">
              <span>Ангилал</span>
              <select className="field" value={catKnown ? cat : ''} onChange={(e) => setFilter('cat', e.target.value)}>
                <option value="">Бүх ангилал ({byStatus.length})</option>
                <option value={UNFILED}>Ангилалгүй ({count(UNFILED)})</option>
                {categories.map((c) => (
                  <optgroup key={c.slug} label={c.name + (c.isActive ? '' : ' · нуугдсан')}>
                    <option value={c.slug}>{c.name}: бүгд ({count(c.slug)})</option>
                    {c.subCategories.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {'\u00a0\u00a0'}{s.name} ({count(s.slug)}){s.isActive ? '' : ' · нуугдсан'}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <label className="adm-select">
              <span>Эрэмбэ</span>
              <select className="field" value={sort} onChange={(e) => setFilter('sort', e.target.value, 'shop')}>
                {SORTS.map((s) => <option key={s.k} value={s.k}>{s.label}</option>)}
              </select>
            </label>

            {filtered && (
              <button className="adm-link adm-reset" type="button" onClick={() => setParams({}, { replace: true })}>
                Шүүлтүүр арилгах
              </button>
            )}
          </div>

          <p className="adm-summary" aria-live="polite">
            {shown.length === products.length ? `${products.length} бүтээгдэхүүн` : `${products.length}-аас ${shown.length} харагдаж байна`}
          </p>

          {products.length === 0 && <p className="account-note">Одоогоор бүтээгдэхүүн алга. Эхнийхээ нэмнэ үү.</p>}
          {products.length > 0 && shown.length === 0 && <p className="account-note">Энэ шүүлтүүрт тохирох бүтээгдэхүүн алга.</p>}

          {rows.length > 0 && (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th scope="col"><span className="sr-only">Зураг</span></th>
                    <th scope="col">Нэр</th>
                    <th scope="col" className="adm-col-cats">Ангилал</th>
                    <th scope="col" className="adm-col-narrow">Хэмжээ</th>
                    <th scope="col" className="adm-col-narrow">Засварласан</th>
                    <th scope="col">Төлөв</th>
                    <th scope="col"><span className="sr-only">Үйлдэл</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const edit = `${ROUTES.admin}/products/${p.id}`;
                    return (
                      <tr key={p.id}>
                        <td className="adm-cell-thumb">
                          <span className="adm-thumb">{p.image ? <img src={p.image.url} alt="" loading="lazy" /> : '—'}</span>
                        </td>
                        <td className="adm-cell-name">
                          <Link to={edit}>{p.name}</Link>
                          <span>/{p.slug}</span>
                        </td>
                        <td className="adm-col-cats">
                          {p.categories.length === 0
                            ? <span className="adm-muted">—</span>
                            : p.categories.map((c) => (
                              <button
                                key={c.slug}
                                type="button"
                                className={'adm-tag' + (c.isActive ? '' : ' muted')}
                                title="Энэ ангиллаар шүүх"
                                onClick={() => setFilter('cat', c.slug)}
                              >
                                {c.name}
                              </button>
                            ))}
                        </td>
                        <td className="adm-col-narrow adm-mono">{p.defaultSize}</td>
                        <td className="adm-col-narrow adm-mono">{dateFmt.format(new Date(p.updatedAt))}</td>
                        <td><span className={'adm-status' + (p.isActive ? ' live' : '')}><span className="adm-status-text">{p.isActive ? 'Нийтлэгдсэн' : 'Ноорог'}</span></span></td>
                        <td className="adm-cell-actions">
                          {p.isActive && <Link className="adm-view" to={productUrl({ id: p.slug })} title="Дэлгүүрт харах">Харах</Link>}
                          <Link to={edit}>Засах</Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {pages > 1 && (
            <nav className="adm-pager" aria-label="Хуудас">
              <button type="button" className="clear-btn" disabled={current === 1} onClick={() => setFilter('page', String(current - 1), '1')}>← Өмнөх</button>
              <span>{current} / {pages}</span>
              <button type="button" className="clear-btn" disabled={current === pages} onClick={() => setFilter('page', String(current + 1), '1')}>Дараах →</button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
