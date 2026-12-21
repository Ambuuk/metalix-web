/** Longest side sent to the AI: more doesn't improve the result, and all photos together must stay under 14 MB. */
const MAX_SIDE = 3072;

/** The photo as an upright JPEG no larger than MAX_SIDE, so phone photos upload fast and fit the AI's limit. */
export async function shrinkPhoto(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file); // applies the camera's rotation
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Зургийг уншиж чадсангүй. Файл гэмтсэн байж магадгүй.');
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}
