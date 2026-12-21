import { FirebaseError } from 'firebase/app';
import { ApiError } from '../lib/api';
import { AuthConfigError } from '../lib/firebase';

/** Firebase codes that mean the user changed their mind: no message. */
const CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

export const isCancelled = (err: unknown) => err instanceof FirebaseError && CANCELLED.has(err.code);

const FIREBASE_MESSAGES: Record<string, string> = {
  'auth/account-exists-with-different-credential':
    'Энэ и-мэйл хаягаар өөр аргаар бүртгүүлсэн байна. Өмнө ашигласан аргаараа нэвтэрнэ үү.',
  'auth/network-request-failed': 'Сүлжээний алдаа гарлаа. Интернэт холболтоо шалгаад дахин оролдоно уу.',
  'auth/too-many-requests': 'Хэт олон оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу.',
  'auth/user-disabled': 'Таны бүртгэл түр хаагдсан байна.',
  'auth/unauthorized-domain': 'Энэ хаягаас нэвтрэх тохиргоо хийгдээгүй байна.',
  'auth/operation-not-allowed': 'Энэ нэвтрэх арга одоогоор идэвхгүй байна.',
  'auth/popup-blocked': 'Хөтөч нэвтрэх цонхыг хаалаа. Цонх нээхийг зөвшөөрөөд дахин оролдоно уу.',
};

const API_MESSAGES: Record<string, string> = {
  account_disabled: 'Таны бүртгэл түр хаагдсан байна.',
  provider_not_allowed: 'Энэ нэвтрэх арга дэмжигдээгүй байна.',
  auth_unavailable: 'Нэвтрэх үйлчилгээ түр ажиллахгүй байна. Түр хүлээгээд дахин оролдоно уу.',
  network_error: 'Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгаад дахин оролдоно уу.',
  timeout: 'Сервер хариу өгсөнгүй. Дахин оролдоно уу.',
};

const FALLBACK = 'Нэвтрэхэд алдаа гарлаа. Дахин оролдоно уу.';

export function authErrorMessage(err: unknown): string {
  if (err instanceof AuthConfigError) return 'Нэвтрэх тохиргоо дутуу байна.';
  if (err instanceof FirebaseError) return FIREBASE_MESSAGES[err.code] ?? FALLBACK;
  if (err instanceof ApiError) return API_MESSAGES[err.code] ?? FALLBACK;
  return FALLBACK;
}
