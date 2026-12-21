import { z } from 'zod';
import { api } from '../lib/api';
import { aiImageSchema, finished } from '../shop/data/ai';
import { ORDER_STATUSES, orderSchema, type OrderStatus } from '../shop/data/orders';

/**
 * The admin API (metalix-be `/api/admin/*`). Every call carries the signed-in user's Firebase ID token and the
 * backend checks the admin role on each request; nothing here is a security boundary.
 * Shapes mirror `toAdminProduct` / `toAdminCategory` in ../metalix-be/src/schemas.
 */
const categoryRefSchema = z.object({
  slug: z.string(),
  name: z.string(),
  parentSlug: z.string().nullable(),
  isActive: z.boolean(),
});

export const adminProductSchema = z.object({
  id: z.number(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  defaultSize: z.string(),
  image: z.object({ key: z.string(), url: z.string(), width: z.number(), height: z.number() }).nullable(),
  isActive: z.boolean(),
  sortOrder: z.number(),
  categories: z.array(categoryRefSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;

const adminSubCategorySchema = z.object({ id: z.number(), slug: z.string(), name: z.string(), isActive: z.boolean() });
const adminCategorySchema = z.object({
  id: z.number(),
  slug: z.string(),
  name: z.string(),
  isActive: z.boolean(),
  subCategories: z.array(adminSubCategorySchema),
});
export type AdminCategory = z.infer<typeof adminCategorySchema>;

const productResponse = z.object({ product: adminProductSchema });

export interface ProductInput {
  slug: string;
  name: string;
  description: string | null;
  defaultSize: string;
  categories: string[];
}

const customerSchema = z.object({ id: z.string(), email: z.string().nullable(), displayName: z.string().nullable() });

export const adminOrderSchema = orderSchema.extend({ customer: customerSchema });
export type AdminOrder = z.infer<typeof adminOrderSchema>;

const adminAiImageSchema = aiImageSchema.extend({ sizeBytes: z.number(), customer: customerSchema });

export const adminApi = {
  /** Customers' finished AI images, newest first. */
  listAiImages: async (limit: number, offset: number) => {
    const { images, total } = await api(`/api/admin/ai-images?limit=${limit}&offset=${offset}`, {
      schema: z.object({ images: z.array(adminAiImageSchema), total: z.number() }),
    });
    return { images: images.filter(finished), total };
  },

  /** Newest first. `counts` has the number of orders in each status (missing = 0). */
  listOrders: async (status?: OrderStatus, offset = 0) =>
    api(`/api/admin/orders?limit=50&offset=${offset}${status ? `&status=${status}` : ''}`, {
      schema: z.object({
        orders: z.array(adminOrderSchema),
        counts: z.partialRecord(z.enum(ORDER_STATUSES), z.number()),
      }),
    }),
  getOrder: async (id: number) => (await api(`/api/admin/orders/${id}`, { schema: z.object({ order: adminOrderSchema }) })).order,
  setOrderStatus: async (id: number, status: OrderStatus) =>
    (await api(`/api/admin/orders/${id}`, { method: 'PATCH', body: { status }, schema: z.object({ order: adminOrderSchema }) })).order,

  /** Every product, drafts included, in the shop's order. The API pages by 200, so this asks until a page comes back short. */
  listProducts: async () => {
    const PAGE = 200;
    const all: AdminProduct[] = [];
    for (let offset = 0; ; offset += PAGE) {
      const { products } = await api(`/api/admin/products?limit=${PAGE}&offset=${offset}`, {
        schema: z.object({ products: z.array(adminProductSchema) }),
      });
      all.push(...products);
      if (products.length < PAGE) return all;
    }
  },

  getProduct: async (id: number) => (await api(`/api/admin/products/${id}`, { schema: productResponse })).product,

  /** All categories, hidden ones included, so a product can be filed under one before it goes public. */
  listCategories: async () =>
    (await api('/api/admin/categories', { schema: z.object({ categories: z.array(adminCategorySchema) }) })).categories,

  /** Created as a draft: upload the image, then publish. */
  createProduct: async (input: ProductInput) =>
    (await api('/api/admin/products', { method: 'POST', body: input, schema: productResponse })).product,

  updateProduct: async (id: number, changes: Partial<ProductInput> & { isActive?: boolean }) =>
    (await api(`/api/admin/products/${id}`, { method: 'PATCH', body: changes, schema: productResponse })).product,

  /** The raw file is the body; the server reads its real type and size. Replaces any previous image. */
  uploadImage: async (id: number, file: File) =>
    (await api(`/api/admin/products/${id}/image`, { method: 'PUT', body: file, timeoutMs: 120_000, schema: productResponse }))
      .product,

  deleteProduct: (id: number) => api(`/api/admin/products/${id}`, { method: 'DELETE', schema: z.null() }),
};
