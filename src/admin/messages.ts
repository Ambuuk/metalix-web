import { ApiError } from '../lib/api';

const BY_CODE: Record<string, string> = {
  slug_taken: 'Энэ хаяг (slug) өөр бүтээгдэхүүнд ашиглагдаж байна. Өөр хаяг сонгоно уу.',
  unknown_categories: 'Сонгосон ангиллын зарим нь байхгүй болсон байна. Хуудсаа шинэчлээд дахин сонгоно уу.',
  unsupported_image: 'Зөвхөн JPEG, PNG, WebP зураг оруулна уу.',
  image_dimensions: 'Зургийн богино тал дор хаяж 200px, урт тал 12000px-ээс ихгүй байх ёстой.',
  image_required: 'Нийтлэхийн өмнө зураг оруулна уу.',
  payload_too_large: 'Зураг 20 MB-аас их байна.',
  product_not_found: 'Бүтээгдэхүүн олдсонгүй. Устгагдсан байж магадгүй.',
  validation_error: 'Оруулсан мэдээлэлд алдаа байна. Талбаруудаа шалгана уу.',
  photo_deleted: 'Хэрэглэгч энэ захиалгын зургийг устгасан тул дахин сэргээх боломжгүй.',
  forbidden: 'Энэ үйлдэлд админ эрх шаардлагатай.',
  account_disabled: 'Таны бүртгэл идэвхгүй болсон байна.',
  unauthenticated: 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.',
  token_expired: 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.',
  timeout: 'Сервер хариу өгөхгүй байна. Интернэт холболтоо шалгаад дахин оролдоно уу.',
  network_error: 'Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгана уу.',
};

/** A user-facing (Mongolian) message for a failed admin call. */
export function adminErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return BY_CODE[err.code] ?? `Алдаа гарлаа (${err.code}). Дахин оролдоно уу.`;
  return 'Алдаа гарлаа. Дахин оролдоно уу.';
}
