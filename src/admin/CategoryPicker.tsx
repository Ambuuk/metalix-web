import { useState } from 'react';
import type { AdminCategory } from './api';

/**
 * Pick any number of themes. A product can be filed under a top-level category (e.g. "Онч үг") or any of its
 * sub-categories (e.g. "Аниме"); choosing a top-level one doesn't choose its subs. Hidden ones are marked.
 */
export default function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: AdminCategory[];
  value: string[];
  onChange: (slugs: string[]) => void;
}) {
  const chosen = new Set(value);
  const names = new Map(categories.flatMap((c) => [[c.slug, c.name] as const, ...c.subCategories.map((s) => [s.slug, s.name] as const)]));
  const holds = (c: AdminCategory) => chosen.has(c.slug) || c.subCategories.some((s) => chosen.has(s.slug));
  const [open, setOpen] = useState<Set<string>>(() => new Set(categories.filter(holds).map((c) => c.slug)));

  const toggle = (slug: string) => onChange(chosen.has(slug) ? value.filter((s) => s !== slug) : [...value, slug]);
  const flip = (slug: string) => setOpen((o) => {
    const next = new Set(o);
    if (!next.delete(slug)) next.add(slug);
    return next;
  });

  return (
    <div className="adm-field" role="group" aria-labelledby="adm-cats-label">
      <span className="pdp-label" id="adm-cats-label">Ангилал</span>
      <div className="adm-chosen" aria-live="polite">
        {value.length === 0 && <span className="adm-hint">Сонгоогүй: бүтээгдэхүүн зөвхөн "Бүх зураг"-д харагдана.</span>}
        {value.map((slug) => (
          <span className="adm-chip" key={slug}>
            {names.get(slug) ?? slug}
            <button type="button" aria-label={`${names.get(slug) ?? slug}: хасах`} onClick={() => toggle(slug)}>×</button>
          </span>
        ))}
      </div>
      <div className="adm-cats">
        {categories.map((c) => {
          const count = c.subCategories.filter((s) => chosen.has(s.slug)).length + (chosen.has(c.slug) ? 1 : 0);
          const isOpen = open.has(c.slug);
          return (
            <div className="adm-cat" key={c.slug}>
              <div className="adm-cat-head">
                <label className="check">
                  <input type="checkbox" checked={chosen.has(c.slug)} onChange={() => toggle(c.slug)} />
                  {c.name}{!c.isActive && <span className="adm-hidden">нуугдсан</span>}
                </label>
                {c.subCategories.length > 0 && (
                  <button
                    className="adm-cat-toggle"
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`adm-cat-${c.slug}`}
                    onClick={() => flip(c.slug)}
                  >
                    {count > 0 && <span className="adm-count">{count}</span>}
                    {c.subCategories.length} дэд {isOpen ? '−' : '+'}
                  </button>
                )}
              </div>
              {isOpen && (
                <div className="adm-subs" id={`adm-cat-${c.slug}`}>
                  {c.subCategories.map((s) => (
                    <label className="check" key={s.slug}>
                      <input type="checkbox" checked={chosen.has(s.slug)} onChange={() => toggle(s.slug)} />
                      {s.name}{(!s.isActive || !c.isActive) && <span className="adm-hidden">нуугдсан</span>}
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
