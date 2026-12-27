// All forecast maths lives here. Used by the server and the screen, so both always agree.
import { SPOTS, SPECIES, EFFECTS, RULES } from './config.js';
const MIN = 60e3,
  H = 3600e3,
  DAY = 24 * H,
  SGT = 8 * H;
export const sgDay = (t) => Math.floor((t + SGT) / DAY) * DAY - SGT; // midnight in Singapore, wherever the phone is

export function makeSeries(data) {
  const start = Date.parse(data.start),
    step = data.stepMin * MIN,
    S = data.series,
    cache = new Map();
  const memo = (k, f) => {
    if (!cache.has(k)) {
      if (cache.size > 4000) cache.clear();
      cache.set(k, f());
    }
    return cache.get(k);
  };
  const at = (n, t) => {
    const v = S[n]?.v;
    if (!v) return null;
    const x = (t - start) / step,
      i = Math.floor(x);
    if (i < 0 || x > v.length - 1) return null;
    return (v[i] + (x - i) * ((v[i + 1] ?? v[i]) - v[i])) / 100;
  };
  const rate = (n, t) => {
    const a = at(n, t - 30 * MIN),
      b = at(n, t + 30 * MIN);
    return a == null || b == null ? null : b - a;
  };
  const scan = (n, a, b, f) => {
    const v = S[n]?.v ?? [],
      out = [];
    for (let i = Math.max(1, Math.ceil((a - start) / step)); i < v.length - 1 && start + i * step <= b; i++) {
      const r = f(v[i - 1], v[i], v[i + 1], start + i * step);
      if (r) out.push(r);
    }
    return out;
  };
  const tideTurns = (n, a, b) =>
    scan(n, a, b, (p, c, q, t) => {
      const hi = c > p && c >= q,
        lo = c < p && c <= q;
      if (!hi && !lo) return null;
      return { t: t + (step * 0.5 * (p - q)) / (p - 2 * c + q), kind: hi ? 'high' : 'low', h: c / 100 };
    });
  const reversals = (n, a, b) =>
    scan(n, a, b, (p, c, q, t) =>
      c >= 0 !== q >= 0 ? { t: t + (step * c) / (c - q), to: q >= 0 ? 1 : -1 } : null,
    );
  const rank = (arr, x) => {
    let lo = 0,
      hi = arr.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (arr[m] < x) lo = m + 1;
      else hi = m;
    }
    return arr.length > 1 ? Math.min(1, lo / (arr.length - 1)) : null;
  };
  const around = (key, n, t, f, every) =>
    memo(`${key}|${n}|${sgDay(t)}`, () => {
      const o = [];
      for (let x = sgDay(t) - 14 * DAY; x < sgDay(t) + 15 * DAY; x += every) {
        const r = f(x);
        if (r != null) o.push(r);
      }
      return o.sort((a, b) => a - b);
    });
  const flow = (n, t) => {
    const r = S[n]?.kind === 'current' ? at(n, t) : rate(n, t);
    return r == null ? null : Math.abs(r);
  };
  const flowPct = (n, t) => {
    const f = flow(n, t);
    return f == null
      ? null
      : rank(
          around('flow', n, t, (x) => flow(n, x), H),
          f,
        );
  };
  const dayRange = (n, d) =>
    memo(`range|${n}|${d}`, () => {
      let a = Infinity,
        b = -Infinity;
      for (let x = d; x < d + DAY; x += 30 * MIN) {
        const h = at(n, x);
        if (h == null) return null;
        a = Math.min(a, h);
        b = Math.max(b, h);
      }
      return b - a;
    });
  const rangePct = (n, t) => {
    const r = dayRange(n, sgDay(t));
    return r == null
      ? null
      : rank(
          around('ranges', n, t, (x) => dayRange(n, x), DAY),
          r,
        );
  };
  return {
    at,
    rate,
    tideTurns,
    reversals,
    flowPct,
    rangePct,
    memo,
    end: start + step * (S[Object.keys(S)[0]].v.length - 1),
  };
}

function rain24(w, t) {
  if (!w?.hours) return null;
  let s = 0;
  const h = Math.floor(t / H) * H;
  for (let i = 1; i <= 24; i++) {
    const r = w.hours[h - i * H]?.rain;
    if (r == null) return null;
    s += r;
  }
  return s;
}
export function conditions(spot, t, series, w) {
  const speed = spot.current ? series.at(spot.current, t) : null;
  return {
    tide: series.at(spot.tide, t),
    rising: (series.rate(spot.tide, t) ?? 0) > 0,
    movePct: series.flowPct(spot.tide, t),
    rangePct: series.rangePct(spot.tide, t),
    rain24: rain24(w, t),
    wind: w?.hours?.[Math.floor(t / H) * H]?.wind ?? null,
    current: speed == null ? null : { speed: Math.abs(speed) },
  };
}
// Starts at 1. Only signals that showed up in real catches count. Current, wind, light and moon did not pass, or could not be tested.
export function multiplier(species, c) {
  const s = SPECIES[species],
    parts = [],
    add = (key, x) => {
      if (x !== 1) parts.push({ key, x });
    };
  if (c.movePct != null) add('move', Math.exp(s.move * (c.movePct - 0.5)));
  if (c.rangePct != null) add('range', Math.exp(s.range * (c.rangePct - 0.5)));
  add('rising', c.rising ? EFFECTS.rising : 1 / EFFECTS.rising);
  if (c.rain24 != null && c.rain24 >= EFFECTS.rain24mm) add('rain', EFFECTS.rain);
  return { m: parts.reduce((a, p) => a * p.x, 1), parts };
}
function usual(species, spot, t, series) {
  // this spot's normal over four weeks
  return series.memo(`usual|${species}|${spot.id}|${sgDay(t)}`, () => {
    let s = 0,
      n = 0;
    for (let x = sgDay(t) - 14 * DAY; x < sgDay(t) + 14 * DAY; x += 2 * H) {
      const c = conditions(spot, x, series, null);
      if (c.tide == null) continue;
      s += multiplier(species, c).m;
      n++;
    }
    return n ? s / n : null;
  });
}
export function compare(species, spot, t, series, w) {
  const c = conditions(spot, t, series, w);
  if (c.tide == null) return null;
  const { m, parts } = multiplier(species, c);
  return { ratio: m / usual(species, spot, t, series), parts, c };
}
export const scoreAt = (species, spot, t, series, w) => compare(species, spot, t, series, w)?.ratio ?? null;
export const label = (r) => (r >= RULES.better ? 'better' : r <= RULES.worse ? 'worse' : 'usual');

export function bestWindow(species, spot, from, to, series, w, boost = () => 1) {
  const len = RULES.windowHours * H,
    step = 30 * MIN,
    t0 = Math.ceil(from / step) * step,
    r = [];
  let best = null;
  for (let t = t0; t < to; t += step) {
    const s = scoreAt(species, spot, t, series, w);
    r.push(s == null ? null : s * boost(t));
  }
  for (let i = 0, k = len / step; i + k <= r.length; i++) {
    const p = r.slice(i, i + k);
    if (p.includes(null)) continue;
    const m = p.reduce((a, b) => a + b, 0) / k;
    if (!best || m > best.ratio + 1e-12) best = { start: t0 + i * step, end: t0 + i * step + len, ratio: m };
  }
  return best;
}
// Catches per hour, pulled towards the area average until a spot has enough hours.
export const estimateRate = ({ catches, hours }, areaRate) =>
  (areaRate * RULES.priorHours + catches) / (RULES.priorHours + hours);
export const chance = (rate, hours) => 1 - Math.exp(-rate * hours);

// Recent taps lift or dim a spot. Halves every 30 minutes, ignores forecasts over 2 hours away, one voice per person.
export function biteBoost(bites, t, now) {
  if (t - now > 2 * H) return 1;
  const seen = new Map();
  for (const [i, b] of bites.entries()) {
    const k = b.who || `anon${i}`;
    if (!seen.has(k) || seen.get(k).at < b.at) seen.set(k, b);
  }
  let s = 0;
  for (const b of seen.values()) {
    const age = Math.max(t, now) - b.at;
    if (age < -MIN) continue;
    s += ({ landed: 0.35, bite: 0.25, nothing: -0.1 }[b.kind] ?? 0) * 2 ** (-Math.max(0, age) / (30 * MIN));
  }
  return Math.exp(Math.max(-0.3, Math.min(0.6, s)));
}
export function km(a, b) {
  const r = Math.PI / 180,
    x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r),
    y = (b.lat - a.lat) * r;
  return 6371 * Math.hypot(x, y);
}
export function lightningNear(spot, l, now) {
  if (!l || now - l.checkedAt > 20 * MIN) return 'unknown'; // an old "all clear" is not an all clear
  return l.strikes.some((s) => now - s.at <= RULES.lightningMins * MIN && km(spot, s) <= RULES.lightningKm)
    ? 'danger'
    : 'clear';
}
// The rival we must beat: the usual "fish around high tide" rule.
export function tideTableModel(spot, t, series) {
  const hi = series.tideTurns(spot.tide, t - 13 * H, t + 13 * H).filter((x) => x.kind === 'high');
  if (!hi.length) return null;
  return Math.exp(-Math.min(...hi.map((x) => Math.abs(x.t - t))) / (2 * H));
}
// The best hours of any day beat an average hour, so a day is judged against other days' best hours.
export function dayRating(species, spot, t, ratio, series) {
  const typical = series.memo(`best|${species}|${spot.id}|${sgDay(t)}`, () => {
    const b = [];
    for (let d = -14; d < 14; d++) {
      const x = sgDay(t) + d * DAY,
        w = bestWindow(species, spot, x, x + DAY, series, null);
      if (w) b.push(w.ratio);
    }
    return b.sort((x, y) => x - y)[b.length >> 1] ?? null;
  });
  if (typical == null) return 'normal';
  const r = ratio / typical;
  return r >= RULES.goodDay ? 'good' : r <= RULES.poorDay ? 'poor' : 'normal';
}
// Best first. For easy small fish, spots with real catch evidence outrank a slightly better tide somewhere unproven.
export function rankSpots(species, now, series, wx, boost = () => () => 1, risky = () => false) {
  return SPOTS.map((s) => ({
    s,
    w: bestWindow(species, s, now, now + DAY, series, wx(s), boost(s)),
    risk: risky(s),
  }))
    .filter((x) => x.w)
    .sort(
      (a, b) =>
        a.risk - b.risk ||
        (['small', 'any'].includes(species) ? b.s.proof - a.s.proof : 0) ||
        b.w.ratio - a.w.ratio,
    );
}
