import { z } from 'zod';
import { api, ApiError } from '../../lib/api';

/**
 * Customer orders and own-photo uploads (metalix-be `/api/orders`, `/api/uploads`; both need sign-in).
 * The response shapes mirror the backend's `toOrder` / `toUpload` in `src/schemas/order.ts`: change both together.
 */

export const ORDER_STATUSES = ['pending', 'confirmed', 'in_production', 'ready', 'completed', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Төлбөр хүлээгдэж байгаа',
  confirmed: 'Баталгаажсан',
  in_production: 'Хэвлэгдэж байна',
  ready: 'Бэлэн болсон',
  completed: 'Хүлээлгэн өгсөн',
  cancelled: 'Цуцлагдсан',
};

export const DELIVERY_LABELS = { delivery: 'Хүргэлтээр', pickup: 'Очиж авах' } as const;

const imageSchema = z.object({ url: z.string(), width: z.number(), height: z.number() });

export const orderItemSchema = z.object({
  id: z.number(),
  kind: z.enum(['print', 'custom']),
  productSlug: z.string().nullable(),
  name: z.string(),
  image: imageSchema,
  size: z.string(),
  mount: z.string(),
  /** Which way it is printed; against the picture's own direction the picture is cropped to fill it. */
  orientation: z.enum(['tall', 'wide']),
  /** The part a cropped picture keeps: 0 = its top or left end, 100 = its bottom or right end. */
  crop: z.number(),
  unitPrice: z.number(),
  quantity: z.number(),
  lineTotal: z.number(),
});
export type OrderItem = z.infer<typeof orderItemSchema>;

export const orderSchema = z.object({
  id: z.number(),
  status: z.enum(ORDER_STATUSES),
  phone: z.string(),
  deliveryType: z.enum(['delivery', 'pickup']),
  address: z.string().nullable(),
  note: z.string().nullable(),
  subtotal: z.number(),
  deliveryFee: z.number(),
  total: z.number(),
  /** When QPay confirmed full payment; null = unpaid. */
  paidAt: z.string().nullable(),
  items: z.array(orderItemSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Order = z.infer<typeof orderSchema>;

export const paymentSchema = z.object({
  status: z.enum(['new', 'paid']),
  amount: z.number(),
  /** Base64 PNG of the QPay QR code. */
  qrImage: z.string(),
  qrText: z.string(),
  shortUrl: z.string().nullable(),
  /** Bank and wallet apps: each link opens that app with the invoice (phones only). */
  appLinks: z.array(z.object({ name: z.string(), description: z.string().optional(), logo: z.string().optional(), link: z.string() })),
});
export type Payment = z.infer<typeof paymentSchema>;

export const uploadSchema = z.object({ id: z.string(), url: z.string(), width: z.number(), height: z.number() });
export type Upload = z.infer<typeof uploadSchema>;

/** `use`: why a photo can't be deleted, or null when it can. Photos of paid orders take none of the `max` places. */
const myUploadsSchema = z.object({
  uploads: z.array(uploadSchema.extend({ createdAt: z.string(), use: z.enum(['ordered', 'awaiting_payment']).nullable() })),
  used: z.number(),
  max: z.number(),
});
export type MyUploads = z.infer<typeof myUploadsSchema>;

type LineInput = { size: string; mount: string; orientation?: 'tall' | 'wide'; crop?: number; quantity: number } & (
  | { kind: 'print'; slug: string }
  | { kind: 'custom'; uploadId: string }
);

export type PlaceOrderInput = {
  requestId: string;
  phone: string;
  items: LineInput[];
  expectedTotal: number;
} & ({ deliveryType: 'delivery'; address: string; note?: string } | { deliveryType: 'pickup' });

/** Uploads the customer's own photo (raw file body). Large photos on slow connections take a while. */
export const uploadPhoto = async (file: File) =>
  (await api('/api/uploads', { method: 'POST', body: file, timeoutMs: 120_000, schema: z.object({ upload: uploadSchema }) }))
    .upload;

/** The customer's own uploaded photos, newest first. AI images are listed by `listMyAiImages`. */
export const listMyUploads = () => api('/api/uploads?limit=200', { schema: myUploadsSchema });

export const deleteUpload = (id: string) => api(`/api/uploads/${id}`, { method: 'DELETE', schema: z.null() });

export const placeOrder = async (input: PlaceOrderInput) =>
  (await api('/api/orders', { method: 'POST', body: input, schema: z.object({ order: orderSchema }) })).order;

export const getMyOrder = async (id: number) =>
  (await api(`/api/orders/${id}`, { schema: z.object({ order: orderSchema }) })).order;

/** The QPay invoice for an unpaid order (the server reuses an open one). */
export const startPayment = async (orderId: number) =>
  (await api(`/api/orders/${orderId}/payment`, { method: 'POST', timeoutMs: 30_000, schema: z.object({ payment: paymentSchema }) }))
    .payment;

/** Asks the server to check with QPay; returns the order as it now stands (`paidAt` set once paid). */
export const checkPayment = async (orderId: number) =>
  (await api(`/api/orders/${orderId}/payment/check`, { method: 'POST', timeoutMs: 30_000, schema: z.object({ order: orderSchema }) }))
    .order;

export const listMyOrders = async () =>
  (await api('/api/orders?limit=50', { schema: z.object({ orders: z.array(orderSchema) }) })).orders;

const MESSAGES: Record<string, string> = {
  validation_error: 'Мэдээллээ шалгаад дахин оролдоно уу.',
  price_changed: 'Үнэ өөрчлөгдсөн байна. Шинэ дүнг шалгаад дахин илгээнэ үү.',
  items_unavailable: 'Сагсанд буй зарим зураг худалдаанаас гарсан байна. Тэдгээрийг хасаад дахин оролдоно уу.',
  upload_not_found: 'Таны оруулсан зураг олдсонгүй. Зургаа сагснаас хасаад дахин оруулна уу.',
  too_many_requests: 'Хэт олон хүсэлт илгээлээ. Нэг минут хүлээгээд дахин оролдоно уу.',
  too_many_orders: 'Өнөөдөр хэт олон захиалга өгсөн байна. Маргааш дахин оролдоно уу.',
  upload_limit: 'Та 20 зургийн хязгаарт хүрсэн байна. "Миний бүртгэл" хуудаснаас хуучин зургаа устгаад дахин оруулна уу.',
  upload_in_use: 'Энэ зураг захиалга эсвэл AI зураг бүтээхэд ашиглагдаж байгаа тул устгах боломжгүй.',
  storage_unavailable: 'Зургийг устгаж чадсангүй. Дахин оролдоно уу.',
  too_many_uploads: 'Өнөөдөр хэт олон зураг оруулсан байна. Маргааш дахин оролдоно уу.',
  unsupported_image: 'Зөвхөн JPEG, PNG, WebP зураг оруулна уу.',
  image_dimensions: 'Зургийн хэмжээ тохирохгүй байна (богино тал дор хаяж 200px).',
  payload_too_large: 'Зураг 20 MB-аас их байна.',
  order_not_found: 'Захиалга олдсонгүй.',
  payment_unavailable: 'Төлбөрийн систем түр ажиллахгүй байна. Түр хүлээгээд дахин оролдоно уу.',
  already_paid: 'Энэ захиалгын төлбөр төлөгдсөн байна.',
  order_cancelled: 'Энэ захиалга цуцлагдсан байна.',
  unauthenticated: 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.',
  account_disabled: 'Таны бүртгэл түр хаагдсан байна.',
  network_error: 'Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгаад дахин оролдоно уу.',
  timeout: 'Сервер хариу өгсөнгүй. Дахин оролдоно уу.',
};

export const orderErrorMessage = (err: unknown) =>
  (err instanceof ApiError && MESSAGES[err.code]) || 'Алдаа гарлаа. Дахин оролдоно уу.';
