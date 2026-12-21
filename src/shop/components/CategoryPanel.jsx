import { useState } from 'react';
import { useCategories } from '../data/categories';
import { usePrints } from '../data/products';
import { ChevronDownIcon } from '../icons';

// The list page's categories: one group open at a time. `value` is the chosen category's slug, '' for all.
export default function CategoryPanel({ value, onChange }) {
  const { status, categories, groupOf, inCategory, retry } = useCategories();
  const { prints } = usePrints();
  // `undefined` until the visitor opens or closes a group: until then the chosen category's group is open.
  const [toggled, setToggled] = useState();
  const open = toggled ?? groupOf(value)?.slug;

  const count = (slug) => prints.filter((p) => !slug || inCategory(p, slug)).length;
  const option = (slug, label) => (
    <button className={'cat-option' + (count(slug) ? '' : ' none')} type="button" key={slug} aria-pressed={value === slug} onClick={() => onChange(slug)}>
      {label}<span className="n">{count(slug)}</span>
    </button>
  );

  return (
    <div className="filter-group" role="group" aria-label="Ангилал" aria-busy={status === 'loading'}>
      <span className="kicker">Ангилал</span>
      <div className="cat-list">
        {option('', 'Бүх зураг')}
        {status === 'loading' && <p className="cat-status">Ачаалж байна…</p>}
        {status === 'error' && (
          <div className="cat-status" role="alert">
            <p>Ангиллыг ачаалж чадсангүй.</p>
            <button className="clear-btn" type="button" onClick={retry}>Дахин оролдох</button>
          </div>
        )}
        {categories.map((g) => (g.subCategories.length ? (
          <div key={g.slug}>
            <button
              className={'cat-option' + (groupOf(value) === g ? ' has-choice' : '')}
              type="button"
              aria-expanded={open === g.slug}
              aria-controls={`cat-${g.slug}`}
              onClick={() => setToggled(open === g.slug ? '' : g.slug)}
            >
              {g.name}<ChevronDownIcon />
            </button>
            <div className="cat-sub" id={`cat-${g.slug}`} hidden={open !== g.slug}>
              {option(g.slug, 'Бүгд')}
              {g.subCategories.map((c) => option(c.slug, c.name))}
            </div>
          </div>
        ) : option(g.slug, g.name)))}
      </div>
    </div>
  );
}
