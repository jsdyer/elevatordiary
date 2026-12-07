export const norm = (s) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
export const stamp = (s) => Date.parse(s + 'Z');
export const valid = (r) =>
  Number.isFinite(stamp(r.start)) && stamp(r.end) >= stamp(r.start);
export function buildings(rows) {
  const m = new Map();
  for (const r of rows) {
    const id = [r.street, r.city, r.postal].join(', ');
    if (!m.has(id))
      m.set(id, {
        id,
        name: r.street,
        place: r.city + ' · ' + r.postal,
        rows: [],
        key: norm(id),
      });
    m.get(id).rows.push(r);
  }
  return [...m.values()].sort((a, b) =>
    a.id.localeCompare(b.id, 'en-CA', { numeric: true }),
  );
}
export function matches(b, q) {
  return q
    .trim()
    .split(/\s+/)
    .map(norm)
    .every(
      (t) =>
        b.key.includes(t) || b.rows.some((r) => r.installation.includes(t)),
    );
}
export function total(rows) {
  const ends = new Map();
  let time = 0,
    overlap = 0;
  for (const r of rows
    .filter(valid)
    .sort((a, b) => stamp(a.start) - stamp(b.start))) {
    const a = stamp(r.start),
      b = stamp(r.end),
      last = ends.get(r.installation) ?? a;
    if (last > a) overlap++;
    time += Math.max(0, b - Math.max(a, last));
    ends.set(r.installation, Math.max(last, b));
  }
  return {
    days: time / 86400000,
    overlap,
    invalid: rows.filter((r) => !valid(r)).length,
  };
}
