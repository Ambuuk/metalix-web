import { useMemo } from 'react';
import { z } from 'zod';
import { api } from '../../lib/api';
import { createRemoteStore, type RemoteState } from '../../lib/remote-store';

/**
 * The prints on sale, loaded from the backend (GET /api/products: live products from D1, images in R2).
 * They hang in the 3D hall and fill the list. To add or change one, use the admin API (or, locally,
 * `npm run db:seed:local` in ../metalix-be); nothing here needs to change.
 * Shape mirrors `toPublicProduct` in ../metalix-be/src/schemas/product.ts.
 */
const productSchema = z.object({
  id: z.number(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  defaultSize: z.string(),
  image: z.object({ url: z.string(), width: z.number().positive(), height: z.number().positive() }),
  categories: z.array(z.object({ slug: z.string(), name: z.string(), parentSlug: z.string().nullable() })),
});
const responseSchema = z.object({ products: z.array(productSchema) });

export type ApiProduct = z.infer<typeof productSchema>;

/** A print as the shop's pages and the hall use it. */
export interface Print {
  /** The product's slug: the print's address is /prints/<id>. */
  id: string;
  name: string;
  description: string | null;
  /** The size its page opens on. */
  size: string;
  /** Slugs of the categories and sub-categories it is filed under. */
  cats: string[];
  /** The picture and its size in px. */
  art: { src: string; w: number; h: number };
  /** Lies down: its longer side is horizontal. */
  wide: boolean;
  /** The slight tilt of its plate on a product card, the same on every visit. */
  rot: string;
  /** Size of the plate on a product card, whose stage is 4:5. */
  w: string;
  h: string;
}

/** A tilt between -4° and 4° (never flat), picked from the slug so it stays put. */
function tiltOf(slug: string) {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  const deg = (Math.abs(hash) % 7) - 3; // -3..3
  return `${deg >= 0 ? deg + 1 : deg}deg`;
}

export function toPrint(p: ApiProduct): Print {
  const { url, width, height } = p.image;
  const aspect = width / height;
  const [w, h] = aspect > 1 ? [78, 62.4 / aspect] : [85 * aspect, 68];
  return {
    id: p.slug,
    name: p.name,
    description: p.description,
    size: p.defaultSize,
    cats: p.categories.map((c) => c.slug),
    art: { src: url, w: width, h: height },
    wide: aspect > 1,
    rot: tiltOf(p.slug),
    w: `${w.toFixed(1)}%`,
    h: `${h.toFixed(1)}%`,
  };
}

const store = createRemoteStore('products', async () =>
  (await api('/api/products?limit=200', { auth: false, schema: responseSchema })).products.map(toPrint),
);

/** Fetch the prints again (after an admin change), without a loading state in between. */
export const refreshPrints = store.refresh;

export interface PrintsView {
  status: RemoteState<Print[]>['status'];
  /** In display order; empty until `ready`. */
  prints: Print[];
  find: (id: string | null | undefined) => Print | undefined;
  retry: () => void;
}

export function usePrints(): PrintsView {
  const s = store.useState();
  return useMemo(() => {
    const prints = s.data ?? [];
    const byId = new Map(prints.map((p) => [p.id, p]));
    return { status: s.status, prints, find: (id) => (id ? byId.get(id) : undefined), retry: store.retry };
  }, [s]);
}
