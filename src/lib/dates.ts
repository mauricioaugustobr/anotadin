export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export function monday(d = new Date()) {
  const result = new Date(d);
  result.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return result;
}
export function periodKey(repeat: string, date = new Date()) {
  return repeat === 'week' ? day(monday(date)) : repeat === 'month' ? day(date).slice(0, 7) : day(date);
}
export function reminder(text: string, prev?: { at: number; token: string }) {
  const m = text.match(/@(hoje|amanh[ãa]|\d{2}\/\d{2}\/\d{4})\s+([01]?\d|2[0-3])(?:h|:)([0-5]\d)?(?!\d)/i);
  if (!m) return;
  if (m[0] === prev?.token) return prev;
  const date = new Date();
  if (m[1].includes('/')) {
    const [d, mo, y] = m[1].split('/').map(Number);
    date.setFullYear(y, mo - 1, d);
    if (date.getMonth() !== mo - 1 || date.getDate() !== d) return;
  } else if (/^aman/i.test(m[1])) date.setDate(date.getDate() + 1);
  date.setHours(Number(m[2]), Number(m[3] || 0), 0, 0);
  return { at: +date, token: m[0] };
}
