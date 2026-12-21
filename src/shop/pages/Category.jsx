import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import CategoryPanel from '../components/CategoryPanel';
import LoadStatus from '../components/LoadStatus';
import ProductCard from '../components/ProductCard';
import ShopFooter from '../components/ShopFooter';
import ShopHeader from '../components/ShopHeader';
import ViewToggle from '../components/ViewToggle';
import { useCategories } from '../data/categories';
import { ROUTES, SHAPES } from '../data/content';
import { usePrints } from '../data/products';
import { dimensions, findSize, money } from '../data/sizes';
import { noteInUrl, useSmoothScroll, useTitle } from '../hooks';
import { ChevronDownIcon, CloseIcon } from '../icons';

function CheckGroup({ title, options, checked, onChange }) {
  const toggle = (k) => onChange(checked.includes(k) ? checked.filter((c) => c !== k) : [...checked, k]);

  return (
    <div className="filter-group" role="group" aria-label={title}>
      <span className="kicker">{title}</span>
      {options.map((o) => (
        <label className="check" key={o.label}>
          <input type="checkbox" checked={checked.includes(o.k)} onChange={() => toggle(o.k)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export default function Category() {
  useTitle('Бэлэн зургууд');
  useSmoothScroll();

  const [query] = useSearchParams();
  const categories = useCategories();
  const { status: printsStatus, prints, retry } = usePrints();
  const [chosenCat, setCat] = useState(query.get('cat') ?? '');
  // Categories come from the server: an address's ?cat= is trusted until the list arrives, then dropped if unknown.
  const cat = categories.status === 'ready' && !categories.find(chosenCat) ? '' : chosenCat;
  const waiting = printsStatus !== 'ready' || (!!cat && categories.status === 'loading');
  const [shapes, setShapes] = useState(query.getAll('shape'));
  const [size, setSize] = useState(findSize(query.get('size'))); // chosen on a price card: prints open in it
  const toggle = useRef(null);
  const [showFilters, setShowFilters] = useState(false); // small screens only: the products come first there

  useEffect(() => {
    const chosen = [
      ['cat', cat],
      ...shapes.map((s) => ['shape', s]),
      ['size', size?.k],
    ].filter(([, v]) => v);
    noteInUrl(ROUTES.category + (chosen.length ? `?${new URLSearchParams(chosen)}` : ''));
  }, [cat, shapes, size]);

  const chooseCategory = (k) => {
    setCat(k);
    if (!showFilters) return;
    // Small screens: the open panel covers the products, so put it away and go to them.
    setShowFilters(false);
    toggle.current.scrollIntoView({ behavior: 'instant', block: 'nearest' });
  };

  const reset = () => {
    setCat('');
    setShapes([]);
  };

  // No shape ticked means any shape.
  const products = prints.filter((p) => (
    (!cat || categories.inCategory(p, cat))
    && (!shapes.length || shapes.includes(p.wide ? 'wide' : 'tall'))
  ));

  return (
    <div className="shop">
      <ShopHeader active="Бэлэн зургууд" />

      <main className="wrap shop-page">
        <nav className="crumbs" aria-label="Замын мөр">
          <Link to={ROUTES.category}>Ангилал</Link><span aria-hidden="true">/</span>
          <span className="here">Металл зураг</span>
        </nav>

        <div className="cat-head">
          <div className="cat-head-copy">
            <h1><span className="thin">Металл</span> <span className="chrome">зураг</span></h1>
            <p>Гэрэл зургаа хөнгөн цагаан хавтан дээр сублимацийн аргаар хэвлүүлж, ханандаа галерейн чанартай чимэглэл болгоорой.</p>
          </div>
        </div>

        <div className="cat-layout">
          <button
            className="shop-btn shop-btn-outline filter-toggle"
            ref={toggle}
            type="button"
            aria-expanded={showFilters}
            aria-controls="shop-filters"
            onClick={() => setShowFilters(!showFilters)}
          >
            Ангилал, шүүлтүүр <ChevronDownIcon />
          </button>
          <aside className={'cat-filters' + (showFilters ? ' open' : '')} id="shop-filters" aria-label="Шүүлтүүр">
            <CategoryPanel value={cat} onChange={chooseCategory} />
            <CheckGroup title="Хэлбэр" options={SHAPES} checked={shapes} onChange={setShapes} />
            <button className="clear-btn" type="button" onClick={reset}>Шүүлтүүр арилгах</button>
          </aside>

          <div className="cat-results">
            <div className="results-bar">
              <span><b>{waiting ? '…' : products.length}</b> бүтээгдэхүүн{cat && categories.find(cat) && ` · ${categories.find(cat).name}`}</span>
              <ViewToggle active="list" />
            </div>

            {size && (
              <p className="chosen-size">
                <span>Сонгосон хэмжээ: <b>{size.name}</b> · {dimensions(size)} · {money(size.price)}. Зургаа сонгоно уу.</span>
                <button className="icon-btn" type="button" aria-label="Хэмжээний сонголтыг арилгах" onClick={() => setSize(undefined)}><CloseIcon /></button>
              </p>
            )}

            {waiting ? <LoadStatus status={printsStatus === 'error' ? 'error' : 'loading'} onRetry={retry} /> : (
              <div className="product-grid prints">
                {products.map((p) => <ProductCard key={p.id} item={p} size={size?.k} />)}
              </div>
            )}

            {!waiting && products.length === 0 && <p className="no-results">Энд одоогоор зураг алга. Өөр ангилал, шүүлтүүр сонгоно уу.</p>}
          </div>
        </div>
      </main>

      <ShopFooter />
    </div>
  );
}
