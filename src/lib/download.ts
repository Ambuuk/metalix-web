/** Saves an image from the CDN as a file. (A plain `download` link only opens it: it is on another domain.) */
export async function downloadImage(url: string, name: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const href = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = href;
  a.download = `${name}.${url.split('.').pop()}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}
