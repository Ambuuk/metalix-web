/**
 * Mongolian dates written out by hand: browsers' `Intl` has no Mongolian date data and falls back to English.
 * "2026 оны 12-р сарын 18", with ", 17:21" when `time` is set. Shown in the visitor's own time zone.
 */
export function formatDate(iso: string, { time = false, year = true } = {}): string {
  const d = new Date(iso);
  const date = `${year ? `${d.getFullYear()} оны ` : ''}${d.getMonth() + 1}-р сарын ${d.getDate()}`;
  if (!time) return date;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${date}, ${hh}:${mm}`;
}
