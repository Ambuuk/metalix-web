import { useMemo } from 'react';
import { z } from 'zod';
import { api } from '../../lib/api';
import { createRemoteStore, type RemoteState } from '../../lib/remote-store';

/**
 * What the pictures show, loaded from the backend (GET /api/categories, stored in D1).
 * A `slug` is the category's name in the address (/prints?cat=basketball) and what a print lists in `cats`;
 * it is unique across categories and sub-categories together. Shape mirrors `publicCategorySchema` in
 * ../metalix-be/src/schemas/category.ts.
 */
const subCategorySchema = z.object({ id: z.number(), slug: z.string(), name: z.string() });
const categorySchema = z.object({
  id: z.number(),
  slug: z.string(),
  name: z.string(),
  subCategories: z.array(subCategorySchema),
});
const responseSchema = z.object({ categories: z.array(categorySchema) });

export type SubCategory = z.infer<typeof subCategorySchema>;
export type Category = z.infer<typeof categorySchema>;

const store = createRemoteStore('categories', async () =>
  (await api('/api/categories', { auth: false, schema: responseSchema })).categories,
);

// ---- Lookups ----

export interface CategoriesView {
  status: RemoteState<Category[]>['status'];
  categories: Category[];
  /** The category or sub-category with this slug. */
  find: (slug: string | null | undefined) => Category | SubCategory | undefined;
  /** The top-level category that is, or holds, this slug. */
  groupOf: (slug: string | null | undefined) => Category | undefined;
  /** Whether a print is filed under this slug; a top-level category holds everything in its sub-categories. */
  inCategory: (print: { cats: string[] }, slug: string) => boolean;
  retry: () => void;
}

function makeView(s: RemoteState<Category[]>): CategoriesView {
  const categories = s.data ?? [];
  const bySlug = new Map<string, Category | SubCategory>();
  const groupBySlug = new Map<string, Category>();
  for (const c of categories) {
    bySlug.set(c.slug, c);
    groupBySlug.set(c.slug, c);
    for (const sub of c.subCategories) {
      bySlug.set(sub.slug, sub);
      groupBySlug.set(sub.slug, c);
    }
  }
  return {
    status: s.status,
    categories,
    find: (slug) => (slug ? bySlug.get(slug) : undefined),
    groupOf: (slug) => (slug ? groupBySlug.get(slug) : undefined),
    inCategory: (print, slug) => print.cats.some((c) => c === slug || groupBySlug.get(c)?.slug === slug),
    retry: store.retry,
  };
}

export function useCategories(): CategoriesView {
  const s = store.useState();
  return useMemo(() => makeView(s), [s]);
}
