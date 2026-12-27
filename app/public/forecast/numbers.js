// Turns the raw measurements into words, and picks which ones to show. A missing reading stays missing.
import { km } from '../engine.js';
const MIN = 60e3,
  H = 60 * MIN;

export const height = (m) =>
  m == null
    ? null
    : Math.abs(m) < 0.05
      ? 'At average level'
      : `${Math.abs(m).toFixed(1)} m ${m > 0 ? 'above' : 'below'} average`;
export const pace = (r) =>
  r == null
    ? null
    : Math.abs(r) < 0.06
      ? 'Turning now'
      : `${r > 0 ? 'Rising' : 'Falling'} ${Math.abs(r).toFixed(1)} m an hour`;
// The current series holds km/h times 100, east positive (tools/make_tides.py)
export const flow = (v) =>
  v == null
    ? null
    : Math.abs(v) < 0.3
      ? 'Almost still'
      : `${Math.abs(v).toFixed(1)} km/h towards the ${v > 0 ? 'east' : 'west'}`;

/** Hours from a to b that have both rain and wind. Empty if more than a few are missing. */
export function hoursIn(hours, a, b) {
  const out = [];
  let all = 0;
  for (let t = Math.ceil(a / H) * H; t < b; t += H, all++) {
    const h = hours?.[t];
    if (h?.rain != null && h.wind != null) out.push({ t, rain: h.rain, wind: h.wind });
  }
  return out.length >= all * 0.8 ? out : [];
}
/** How far away the closest strike of the last 30 minutes was, in km. */
export function nearestStrike(spot, l, now) {
  if (!l || now - l.checkedAt > 20 * MIN) return null;
  const d = l.strikes.filter((s) => now - s.at <= 30 * MIN).map((s) => km(spot, s));
  return d.length ? Math.min(...d) : null;
}
/** Your photos of one kind of fish, newest catch first. */
export const album = (catches, sci) =>
  sci
    ? catches
        .filter((c) => c.sci === sci)
        .sort((a, b) => `${b.date} ${b.time ?? ''}`.localeCompare(`${a.date} ${a.time ?? ''}`) || b.id - a.id)
    : [];
