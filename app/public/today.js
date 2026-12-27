// "Is now a good time?" for one spot. Tide sets the window, live weather can cancel it.
// Catches were logged about 1.5 times as often around high water at jetties and sea walls, and no more than usual at the islands. Promising, not proven.
const MIN = 60e3,
  H = 3600e3,
  D = 24 * H;
export const EACH_SIDE = 2 * H;
export const WIND = { wait: 37, stop: 50 }; // km/h, 10 minute average: about 20 and 27 knots. Our own cautious limits, not an official rule
export const HEAVY_RAIN = 10; // mm in 24 hours. Only a note, rain did not change catches here
export function windows(spot, from, to, series) {
  if (!spot.highWater) return [];
  const all = series.tideTurns(spot.tide, from - 9 * H, to + 9 * H).filter((x) => x.kind === 'high');
  const middle = (t) => {
    let s = 0,
      n = 0;
    for (let x = t - 12 * H; x <= t + 12 * H; x += H / 2) {
      const h = series.at(spot.tide, x);
      if (h != null) {
        s += h;
        n++;
      }
    }
    return n ? s / n : -Infinity;
  };
  return all
    .filter(
      (a) =>
        a.h > middle(a.t) &&
        !all.some((b) => b !== a && Math.abs(b.t - a.t) < 6 * H && (b.h > a.h || (b.h === a.h && b.t < a.t))),
    )
    .map((a) => ({ start: a.t - EACH_SIDE, end: a.t + EACH_SIDE, high: a.t, h: a.h }))
    .filter((w) => w.end > from && w.start < to);
}
// near = { lightning: 'clear' | 'danger' | 'unknown', wind: km/h or null, forecast: NEA's words or null }
export function verdict(spot, now, series, near) {
  const w = windows(spot, now, now + 2 * D, series),
    current = w.find((x) => x.start <= now) ?? null,
    next = w.find((x) => x.start > now) ?? null;
  const missing = [
      near.lightning === 'unknown' && 'lightning',
      near.wind == null && 'wind',
      near.forecast == null && 'forecast',
    ].filter(Boolean),
    out = (level, why = null) => ({ level, why, current, next, missing });
  if (near.lightning === 'danger') return out('stop', 'Lightning nearby');
  if (near.wind >= WIND.stop) return out('stop', 'Very strong wind');
  if (/thunder/i.test(near.forecast ?? '')) return out('wait', 'Thunderstorms forecast');
  if (near.wind >= WIND.wait) return out('wait', 'Strong wind');
  if (series.at(spot.tide, now) == null) return out('nodata');
  if (!spot.highWater) return out('none');
  if (current) return out(near.lightning === 'unknown' ? 'unsure' : 'go');
  return out('later');
}
export const roundTime = (t) => Math.round(t / (15 * MIN)) * 15 * MIN; // our tide is good to minutes at best, so don't look more exact than that
export function ageOf(date, now) {
  const n = Math.floor((now + 8 * H) / D) - Date.parse(date) / D;
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`;
}
// Planning ahead. Tide can be worked out months early, weather can't. No day is ranked above another: big tide days did not do better here.
export const FREE = { morning: [6, 12], afternoon: [12, 18], evening: [18, 23] };
export const dayPlan = (spot, day, series) =>
  windows({ ...spot, highWater: true }, day, day + D, series)
    .filter((w) => w.high >= day && w.high < day + D)
    .map((w) => ({ ...w, proven: !!spot.highWater }));
const shared = (w, day, [a, b]) => Math.max(0, Math.min(w.end, day + b * H) - Math.max(w.start, day + a * H));
export const fits = (plan, day, part) => plan.some((w) => shared(w, day, FREE[part]) >= 2 * H);
export const pickOf = (plan, day, part) => {
  const hrs = part && fits(plan, day, part) ? FREE[part] : [7, 22];
  return plan.reduce((best, w) => (!best || shared(w, day, hrs) > shared(best, day, hrs) ? w : best), null);
};
export function monthGrid(year, month) {
  // month 0 to 11. Midnights in Singapore, Monday first, null for blanks
  const first = Date.UTC(year, month, 1),
    n = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return [
    ...Array((new Date(first).getUTCDay() + 6) % 7).fill(null),
    ...Array.from({ length: n }, (_, i) => first + i * D - 8 * H),
  ];
}
export function outlook(hours, w) {
  // forecast rain and top wind over a window, or null if any hour is missing
  let rain = 0,
    wind = 0;
  for (let t = Math.floor(w.start / H) * H; t < w.end; t += H) {
    const h = hours?.[t];
    if (h?.rain == null || h.wind == null) return null;
    rain += h.rain;
    wind = Math.max(wind, h.wind);
  }
  return { rain, wind };
}
