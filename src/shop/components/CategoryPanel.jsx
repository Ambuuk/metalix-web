import { useState } from 'react';
import { CATEGORY_GROUPS, groupOf, inCategory } from '../data/categories';
import { HALL_PRINTS } from '../data/hall';
import { ChevronDownIcon } from '../icons';

const count = (k) => HALL_PRINTS.filter((p) => !k || inCategory(p, k)).length;

// The list page's categories: one group open at a time. `value` is the chosen category's `k`, '' for all.
export default function CategoryPanel({ value, onChange }) {
  const [open, setOpen] = useState(groupOf(value)?.k);

  const option = (k, label) => (
    <button className={'cat-option' + (count(k) ? '' : ' none')} type="button" key={k} aria-pressed={value === k} onClick={() => onChange(k)}>
      {label}<span className="n">{count(k)}</span>
    </button>
  );

  return (
    <div className="filter-group" role="group" aria-label="Ангилал">
      <span className="kicker">Ангилал</span>
      <div className="cat-list">
        {option('', 'Бүх зураг')}
        {CATEGORY_GROUPS.map((g) => (g.items ? (
          <div key={g.k}>
            <button
              className={'cat-option' + (groupOf(value) === g ? ' has-choice' : '')}
              type="button"
              aria-expanded={open === g.k}
              aria-controls={`cat-${g.k}`}
              onClick={() => setOpen(open === g.k ? '' : g.k)}
            >
              {g.label}<ChevronDownIcon />
            </button>
            <div className="cat-sub" id={`cat-${g.k}`} hidden={open !== g.k}>
              {option(g.k, 'Бүгд')}
              {g.items.map((c) => option(c.k, c.label))}
            </div>
          </div>
        ) : option(g.k, g.label)))}
      </div>
    </div>
  );
}
