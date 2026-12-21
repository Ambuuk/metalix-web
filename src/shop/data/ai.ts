import { z } from 'zod';
import { api, ApiError } from '../../lib/api';
import { createRemoteStore } from '../../lib/remote-store';
import { CONTACT } from './content';
import { orderErrorMessage, paymentSchema, uploadSchema, type Upload } from './orders';

/**
 * AI images (metalix-be `/api/ai`): built-in prompts, one paid invoice per image, and the customer's finished images.
 * The shapes mirror `src/schemas/ai.ts` in the backend: change both together.
 */
const promptSchema = z.object({
  key: z.string(),
  title: z.string(),
  description: z.string(),
  /** A label for each photo to add. */
  photos: z.array(z.string()),
  /** Null until an example was made. */
  example: z.object({ url: z.string(), width: z.number(), height: z.number() }).nullable(),
});
export type AiPrompt = z.infer<typeof promptSchema>;

export type AiShape = 'tall' | 'wide';

export const aiImageSchema = z.object({
  id: z.string(),
  prompt: z.string(),
  title: z.string(),
  shape: z.enum(['tall', 'wide']),
  status: z.enum(['running', 'done', 'failed']),
  errorCode: z.string().nullable(),
  /** The finished picture; its id can be ordered like any own photo. */
  upload: uploadSchema.nullable(),
  createdAt: z.string(),
});
export type AiImage = z.infer<typeof aiImageSchema>;

export const finished = <T extends AiImage>(image: T): image is T & { upload: Upload } => !!image.upload;

const store = createRemoteStore('AI prompts', () =>
  api('/api/ai/prompts', { auth: false, schema: z.object({ price: z.number(), prompts: z.array(promptSchema) }) }),
);
export const useAiPrompts = store.useState;
export const retryAiPrompts = store.retry;

/** The invoice to pay for one image; null when a paid one is waiting to be used. */
export const startAiInvoice = async () =>
  (await api('/api/ai/invoice', { method: 'POST', timeoutMs: 30_000, schema: z.object({ payment: paymentSchema.nullable() }) })).payment;

/** Whether a paid, unused invoice is ready (the server asks QPay). */
export const checkAiInvoice = async () =>
  (await api('/api/ai/invoice/check', { method: 'POST', timeoutMs: 30_000, schema: z.object({ credit: z.boolean() }) })).credit;

/** Uses the paid invoice. The image comes back `running`: ask for it until it is done or failed. */
export const createAiImage = async (input: { prompt: string; photoIds: string[]; shape: AiShape }) =>
  (await api('/api/ai/images', { method: 'POST', body: input, timeoutMs: 30_000, schema: z.object({ image: aiImageSchema }) })).image;

export const getAiImage = async (id: string) =>
  (await api(`/api/ai/images/${id}`, { schema: z.object({ image: aiImageSchema }) })).image;

/** Running and finished images, newest first, and whether a paid invoice is waiting. */
export const listMyAiImages = () =>
  api('/api/ai/images?limit=200', { schema: z.object({ images: z.array(aiImageSchema), credit: z.boolean() }) });

const MESSAGES: Record<string, string> = {
  ai_unavailable: 'AI үйлчилгээ түр ажиллахгүй байна. Түр хүлээгээд дахин оролдоно уу.',
  payment_required: 'Эхлээд зургийн төлбөрөө төлнө үү.',
  invoice_used: 'Энэ төлбөрийг аль хэдийн ашигласан байна.',
  too_many_attempts: 'Өнөөдөр хэт олон удаа оролдсон байна. Таны төлбөр хэвээр байгаа, маргааш дахин оролдоно уу.',
  invoice_exhausted: `Энэ төлбөрөөр хэт олон удаа оролдсон байна. Бидэнтэй холбогдоно уу: ${CONTACT.email}`,
  ai_daily_limit: 'AI зургийн өнөөдрийн хязгаар дүүрсэн байна. Маргааш дахин оролдоно уу.',
  photos_too_large: 'Зургууд нийлээд хэт том байна. Арай жижиг зураг сонгоно уу.',
  upload_not_found: 'Таны оруулсан зураг олдсонгүй. Дахин оруулна уу.',
};
export const aiErrorMessage = (err: unknown) => (err instanceof ApiError && MESSAGES[err.code]) || orderErrorMessage(err);

const FAILURES: Record<string, string> = {
  blocked: 'AI энэ зургийг боловсруулахаас татгалзлаа. Өөр зураг сонгоод дахин оролдоно уу.',
  no_image: 'AI зураг бүтээж чадсангүй. Илүү тод, нүүр нь сайн харагдах зураг оруулаад дахин оролдоно уу.',
};
/** Why a try failed. The invoice is not used up by it, and this says so. */
export const aiFailureMessage = (image: AiImage) =>
  `${FAILURES[image.errorCode ?? ''] ?? 'Зураг бүтээх явцад алдаа гарлаа. Дахин оролдоно уу.'} Таны төлбөр хэвээр байгаа, дахин төлөх шаардлагагүй.`;
