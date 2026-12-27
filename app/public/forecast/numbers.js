// Turns the raw measurements into words, and picks which ones to show. A missing reading stays missing.
import { km } from '../engine.js';
const MIN = 60e3;

export const metres = (m) =>
  m == null ? null : `${Math.abs(m) < 0.05 ? '' : m > 0 ? '+' : '\u2212'}${Math.abs(m).toFixed(1)} m`;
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
