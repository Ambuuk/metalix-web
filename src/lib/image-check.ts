/**
 * Quick checks on a chosen image before it is uploaded. They mirror the backend (JPEG/PNG/WebP, ≤ 20 MB,
 * 200–12000 px), which checks again from the real bytes; these only save a pointless upload.
 */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MIN_IMAGE_SIDE = 200;
export const MAX_IMAGE_SIDE = 12_000;

/** Resolves with the image's pixel size, or rejects with a Mongolian message to show as is. */
export async function checkImage(file: File): Promise<{ width: number; height: number }> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error('Зөвхөн JPEG, PNG, WebP зураг оруулна уу.');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Зураг 20 MB-аас их байна.');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Зургийг уншиж чадсангүй. Файл гэмтсэн байж магадгүй.');
  }
  const { width, height } = bitmap;
  bitmap.close();
  if (Math.min(width, height) < MIN_IMAGE_SIDE || Math.max(width, height) > MAX_IMAGE_SIDE) {
    throw new Error(
      `Зургийн богино тал дор хаяж ${MIN_IMAGE_SIDE}px, урт тал ${MAX_IMAGE_SIDE}px-ээс ихгүй байх ёстой (энэ: ${width}×${height}).`,
    );
  }
  return { width, height };
}
