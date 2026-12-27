// What the forecast screen knows right now: tides, weather, bites and past catches, shared by every part of the page.
import { SPOTS, RULES } from '../config.js';
import { lightningNear } from '../engine.js';
import { predict } from '../learn.js';
import { HOUR } from '../ui/time.js';

const STEP = HOUR / 2;

export const live = {
  series: null,
  caught: {},
  state: { weather: { spots: {}, hourlyAt: null, lightning: null }, bites: [], stats: {}, scorecard: null },
  online: false,
  redraw: () => {},
};

// A random number for this phone, so its own bites and trips can be told apart. Not a name.
export const me = () => {
  try {
    let i = localStorage.getItem('id');
    if (!i) localStorage.setItem('id', (i = Math.random().toString(36).slice(2)));
    return i;
  } catch {
    return null;
  }
};

export const danger = (s, now) => lightningNear(s, live.state.weather.lightning, now);
// Percentages appear only after the forecast has passed its own test on real local trips.
export const odds = (s, t) =>
  live.state.learn?.ready ? predict(live.state.learn.model, s.id, t, RULES.windowHours) : null;
export const best = (s, now) => {
  if (!live.state.learn?.ready) return null;
  let b = null;
  for (let i = 0; i < 48; i++) {
    const t = Math.ceil(now / STEP) * STEP + i * STEP,
      p = odds(s, t + (RULES.windowHours * HOUR) / 2);
    if (!b || p > b.p) b = { t, p };
  }
  return b;
};
export const ranked = (now) =>
  SPOTS.map((s) => ({ s, d: danger(s, now), b: best(s, now) })).sort(
    (a, b) =>
      (a.d === 'danger') - (b.d === 'danger') ||
      (b.b?.p ?? 0) - (a.b?.p ?? 0) ||
      (live.caught[b.s.id]?.anglers ?? 0) - (live.caught[a.s.id]?.anglers ?? 0),
  );

export async function send(url, body) {
  try {
    const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      j = await r.json();
    if (!r.ok) return { error: j.error };
    live.state = j;
    live.redraw();
    return { ok: true };
  } catch {
    return { error: 'No connection. It was not saved, try again.' };
  }
}

export async function pull() {
  try {
    const r = await fetch('/api/state');
    if (!r.ok) throw 0;
    live.state = await r.json();
    live.online = true;
  } catch {
    live.online = false;
  }
  live.redraw();
}
