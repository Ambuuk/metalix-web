import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { refreshPrints } from '../shop/data/products';
import { productUrl, ROUTES } from '../shop/data/content';
import { SIZES } from '../shop/data/sizes';
import { noteInUrl, useTitle } from '../shop/hooks';
import { adminApi, type AdminCategory, type AdminProduct, type ProductInput } from './api';
import CategoryPicker from './CategoryPicker';
import ImageField, { type ChosenImage } from './ImageField';
import { listAddress } from './list-address';
import { adminErrorMessage } from './messages';
import { SLUG_PATTERN, slugify } from './slug';

/** /admin/products/new and /admin/products/:id. Keyed by the id so switching products starts afresh. */
export default function ProductEditorRoute() {
  const { id } = useParams();
  return <ProductEditor key={id ?? 'new'} id={id ? Number(id) : null} />;
}

interface Fields {
  name: string;
  slug: string;
  description: string;
  defaultSize: string;
  categories: string[];
  isActive: boolean;
}

const emptyFields: Fields = { name: '', slug: '', description: '', defaultSize: 'A3', categories: [], isActive: true };
const fieldsOf = (p: AdminProduct): Fields => ({
  name: p.name,
  slug: p.slug,
  description: p.description ?? '',
  defaultSize: p.defaultSize,
  categories: p.categories.map((c) => c.slug),
  isActive: p.isActive,
});
const inputOf = (f: Fields): ProductInput => ({
  name: f.name.trim(),
  slug: f.slug,
  description: f.description.trim() || null,
  defaultSize: f.defaultSize,
  categories: f.categories,
});

/** Only what changed, so an edit never rewrites more than it must. */
function changesBetween(saved: AdminProduct, next: ProductInput) {
  const was = inputOf(fieldsOf(saved));
  const out: Partial<ProductInput> = {};
  if (next.name !== was.name) out.name = next.name;
  if (next.slug !== was.slug) out.slug = next.slug;
  if (next.description !== was.description) out.description = next.description;
  if (next.defaultSize !== was.defaultSize) out.defaultSize = next.defaultSize;
  if (next.categories.join() !== was.categories.join()) out.categories = next.categories;
  return out;
}

type Errors = Partial<Record<'name' | 'slug' | 'description' | 'image', string>>;

function check(f: Fields, hasImage: boolean): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = 'Нэр оруулна уу.';
  else if (f.name.trim().length > 200) e.name = '200 тэмдэгтээс ихгүй.';
  if (!f.slug) e.slug = 'Хаяг оруулна уу.';
  else if (f.slug.length > 64 || !SLUG_PATTERN.test(f.slug)) {
    e.slug = 'Зөвхөн латин жижиг үсэг, тоо, дундаа нэг зураас (жишээ: zerotwo, film-poster).';
  }
  if (f.description.length > 5000) e.description = '5000 тэмдэгтээс ихгүй.';
  if (f.isActive && !hasImage) e.image = 'Нийтлэхийн тулд зураг оруулна уу (эсвэл ноорог болгож хадгална уу).';
  return e;
}

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; categories: AdminCategory[] };

function ProductEditor({ id }: { id: number | null }) {
  const navigate = useNavigate();
  const formId = useId();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState<AdminProduct | null>(null);
  const [fields, setFields] = useState<Fields>(emptyFields);
  const [slugTouched, setSlugTouched] = useState(id !== null);
  const [image, setImage] = useState<ChosenImage | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useTitle(id === null ? 'Админ · Шинэ бүтээгдэхүүн' : `Админ · ${saved?.name ?? 'Бүтээгдэхүүн'}`);

  useEffect(() => {
    let gone = false;
    Promise.all([adminApi.listCategories(), id === null ? null : adminApi.getProduct(id)]).then(
      ([categories, product]) => {
        if (gone) return;
        if (product) {
          setSaved(product);
          setFields(fieldsOf(product));
        }
        setLoad({ status: 'ready', categories });
      },
      (err: unknown) => !gone && setLoad({ status: 'error', message: adminErrorMessage(err) }),
    );
    return () => { gone = true; };
  }, [id, attempt]);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    const autoSlug = key === 'name' && !slugTouched;
    setFields((f) => ({ ...f, [key]: value, ...(autoSlug ? { slug: slugify(value as string) } : {}) }));
    // An edited field loses its error (the slug too, when the name fills it in); saving checks everything again.
    setErrors((e) => ({ ...e, [key]: undefined, ...(autoSlug ? { slug: undefined } : {}) }));
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const found = check(fields, !!image || !!saved?.image);
    setErrors(found);
    setFailure(null);
    if (Object.values(found).some(Boolean)) return;

    const input = inputOf(fields);
    let product = saved;
    try {
      // 1. The product itself: created as a draft, or only its changed fields (unpublishing goes here too).
      if (!product) {
        setBusy('Бүтээгдэхүүн үүсгэж байна…');
        product = await adminApi.createProduct(input);
        setSaved(product);
        setSlugTouched(true);
        noteInUrl(`${ROUTES.admin}/products/${product.id}`); // a retry after a failed upload edits this one
      } else {
        const changes = { ...changesBetween(product, input), ...(!fields.isActive && product.isActive ? { isActive: false } : {}) };
        if (Object.keys(changes).length) {
          setBusy('Хадгалж байна…');
          product = await adminApi.updateProduct(product.id, changes);
          setSaved(product);
        }
      }
      // 2. The picture, to R2 through the backend.
      if (image) {
        setBusy('Зураг байршуулж байна…');
        product = await adminApi.uploadImage(product.id, image.file);
        setSaved(product);
        setImage(null);
      }
      // 3. Live in the shop once it has its picture.
      if (fields.isActive && !product.isActive) {
        setBusy('Нийтэлж байна…');
        product = await adminApi.updateProduct(product.id, { isActive: true });
        setSaved(product);
      }
      refreshPrints();
      const notice = `"${product.name}" ${id === null ? 'нэмэгдлээ' : 'хадгалагдлаа'}${product.isActive ? ' — дэлгүүрт харагдаж байна.' : ' (ноорог).'}`;
      navigate(listAddress(), { state: { notice } });
    } catch (err) {
      setFailure(adminErrorMessage(err));
      if (err instanceof Error && 'code' in err && err.code === 'slug_taken') setErrors({ slug: 'Энэ хаяг ашиглагдаж байна.' });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!saved || busy) return;
    if (!window.confirm(`"${saved.name}"-г бүр мөсөн устгах уу? Зураг нь хамт устана. Буцаах боломжгүй.`)) return;
    setBusy('Устгаж байна…');
    setFailure(null);
    try {
      await adminApi.deleteProduct(saved.id);
      refreshPrints();
      navigate(listAddress(), { state: { notice: `"${saved.name}" устгагдлаа.` } });
    } catch (err) {
      setFailure(adminErrorMessage(err));
      setBusy(null);
    }
  };

  if (load.status === 'loading') return <p className="account-note" aria-busy="true">Ачаалж байна…</p>;
  if (load.status === 'error') {
    return (
      <div className="adm-state" role="alert">
        <p className="account-error">{load.message}</p>
        <div className="shop-actions">
          <button className="shop-btn shop-btn-outline" type="button" onClick={() => { setLoad({ status: 'loading' }); setAttempt((n) => n + 1); }}>
            Дахин оролдох
          </button>
          <Link className="shop-btn shop-btn-outline" to={listAddress()}>Жагсаалт руу</Link>
        </div>
      </div>
    );
  }

  const ids = { name: `${formId}-name`, slug: `${formId}-slug`, desc: `${formId}-desc`, size: `${formId}-size` };

  return (
    <form className="adm-form" onSubmit={save} noValidate aria-busy={!!busy}>
      <div className="adm-head">
        <div>
          <Link className="adm-back" to={listAddress()}>← Бүтээгдэхүүн</Link>
          <h1>{saved ? saved.name : 'Шинэ бүтээгдэхүүн'}</h1>
          {saved && (
            <p className="account-note">
              {saved.isActive ? 'Нийтлэгдсэн' : 'Ноорог'}
              {saved.isActive && <> · <Link to={productUrl({ id: saved.slug })}>дэлгүүрт харах</Link></>}
            </p>
          )}
        </div>
      </div>

      <div className="adm-grid">
        <ImageField current={saved?.image ?? null} chosen={image} onChoose={(img) => { setImage(img); setErrors((e) => ({ ...e, image: undefined })); }} error={errors.image} />

        <div className="adm-fields">
          <div className="adm-field">
            <label className="pdp-label" htmlFor={ids.name}>Нэр</label>
            <input className="field" id={ids.name} value={fields.name} maxLength={200} onChange={(e) => set('name', e.target.value)} aria-invalid={!!errors.name} />
            {errors.name && <p className="adm-error">{errors.name}</p>}
          </div>

          <div className="adm-field">
            <label className="pdp-label" htmlFor={ids.slug}>Хаяг (slug)</label>
            <div className="adm-slug">
              <span>/prints/</span>
              <input
                className="field"
                id={ids.slug}
                value={fields.slug}
                maxLength={64}
                spellCheck={false}
                autoCapitalize="off"
                onChange={(e) => { setSlugTouched(true); set('slug', e.target.value.toLowerCase()); }}
                aria-invalid={!!errors.slug}
                aria-describedby={`${ids.slug}-hint`}
              />
            </div>
            <p className="adm-hint" id={`${ids.slug}-hint`}>
              {saved?.isActive && fields.slug !== saved.slug ? 'Анхаар: хуучин хаягаар орох холбоосууд ажиллахаа болино.' : 'Нэрнээс автоматаар үүснэ; латин жижиг үсэг, тоо, зураас.'}
            </p>
            {errors.slug && <p className="adm-error">{errors.slug}</p>}
          </div>

          <div className="adm-field">
            <label className="pdp-label" htmlFor={ids.desc}>Тайлбар <span className="adm-optional">заавал биш</span></label>
            <textarea className="field adm-textarea" id={ids.desc} value={fields.description} maxLength={5000} rows={4} onChange={(e) => set('description', e.target.value)} />
            {errors.description && <p className="adm-error">{errors.description}</p>}
          </div>

          <div className="adm-field">
            <label className="pdp-label" htmlFor={ids.size}>Анхдагч хэмжээ</label>
            <select className="field" id={ids.size} value={fields.defaultSize} onChange={(e) => set('defaultSize', e.target.value)}>
              {SIZES.map((s) => <option key={s.k} value={s.k}>{s.name}</option>)}
            </select>
            <p className="adm-hint">Бүтээгдэхүүний хуудас энэ хэмжээгээр нээгдэнэ; бүх хэмжээ худалдаанд байна.</p>
          </div>

          <CategoryPicker categories={load.categories} value={fields.categories} onChange={(c) => set('categories', c)} />

          <label className="check adm-publish">
            <input type="checkbox" checked={fields.isActive} onChange={(e) => set('isActive', e.target.checked)} />
            Дэлгүүрт нийтлэх
          </label>
        </div>
      </div>

      {failure && <p className="account-error" role="alert">{failure}</p>}

      <div className="adm-actions">
        <button className="shop-btn shop-btn-primary lifted" type="submit" disabled={!!busy}>
          {busy ?? (saved ? 'Хадгалах' : 'Бүтээгдэхүүн нэмэх')}
        </button>
        <Link className="shop-btn shop-btn-outline" to={listAddress()}>Болих</Link>
        {saved && (
          <button className="shop-btn adm-danger" type="button" onClick={() => void remove()} disabled={!!busy}>Устгах</button>
        )}
      </div>
    </form>
  );
}
