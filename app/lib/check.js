// Rough self-check. Saves each day's windows before the day starts, then sees where logged catches fell.
// It can show a window is wrong. It can't prove one right, because people may simply fish more at high tide and nobody logs empty trips here.
import { createHash } from 'node:crypto';
import { SPOTS } from '../public/config.js';
import { windows } from '../public/today.js';
const H = 3600e3,
  D = 24 * H,
  sg = (t) => new Date(t + 8 * H).toISOString().slice(0, 10),
  midnight = (day) => Date.parse(day + 'T00:00:00+08:00');
export function planDays(series, now, days = 7) {
  return SPOTS.filter((s) => s.highWater).flatMap((s) =>
    Array.from({ length: days }, (_, i) => {
      const day = sg(now + (i + 1) * D),
        a = midnight(day);
      return series.at(s.tide, a) == null
        ? null
        : { spot: s.id, day, windows: windows(s, a, a + D, series).map((w) => [w.start, w.end]) };
    }).filter(Boolean),
  );
}
export function outingsOf(rows, now) {
  // one person, one place, one day, first timed catch. Finished days only
  const o = new Map(),
    today = sg(now);
  for (const r of rows) {
    if (!r?.spot || !r.date || !r.time || r.date >= today) continue;
    const key = createHash('sha256').update(`${r.person}|${r.spot}|${r.date}`).digest('hex').slice(0, 24),
      x = o.get(key);
    if (!x || r.time < x.time) o.set(key, { key, spot: r.spot, day: r.date, time: r.time });
  }
  return [...o.values()];
}
export function checkWindows(outings, plans, series) {
  const P = new Map(plans.map((p) => [`${p.spot}|${p.day}`, p.windows])),
    out = [];
  for (const o of outings) {
    const plan = P.get(`${o.spot}|${o.day}`);
    if (!plan) continue;
    const spot = SPOTS.find((s) => s.id === o.spot),
      t = Date.parse(`${o.day}T${o.time}:00+08:00`);
    let hit = 0,
      n = 0;
    for (let k = -14; k <= 14; k++) {
      const x = t + k * D;
      if (!k || series.at(spot.tide, x) == null) continue;
      n++;
      if (windows(spot, x, x + 1, series).length) hit++;
    } // the same clock time on the days around: what luck alone would give
    if (n)
      out.push({
        key: o.key,
        spot: o.spot,
        day: o.day,
        inside: plan.some(([a, b]) => t >= a && t < b) ? 1 : 0,
        expected: hit / n,
      });
  }
  return out;
}
