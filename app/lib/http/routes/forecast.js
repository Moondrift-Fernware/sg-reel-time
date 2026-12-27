// /api/state, /api/trips and /api/bites: the forecast screen and what people log on it.
import { fail } from '../errors.js';
import { readJson } from '../body.js';
import { learn } from '../../../public/learn.js';

const HOUR = 3600e3;

export function makeForecast({ store, weather, book, canSave, now }) {
  let learned = { count: -1, value: null };
  const learning = () => {
    const trips = store.trips();
    if (learned.count !== trips.length) learned = { count: trips.length, value: learn(trips) }; // relearns when a trip is logged
    return learned.value;
  };

  // Everyone sees that somebody got a bite, never which phone it was.
  const recentBites = () => {
    const names = new Map();
    const nameFor = (who) => {
      if (who == null) return null;
      if (!names.has(who)) names.set(who, `p${names.size}`);
      return names.get(who);
    };
    return store
      .bites(now() - 2 * HOUR)
      .map(({ spot, kind, at, who }) => ({ spot, kind, at, who: nameFor(who) }));
  };

  const state = (canAddRecords) => ({
    canSave,
    canAddRecords, // the old-photo and pasted-post pages only work on the home network
    now: now(),
    weather: weather.get(),
    near: weather.near?.(now()) ?? {},
    check: store.selfCheck(),
    scorecard: store.scorecard(),
    stats: store.spotStats(),
    learn: learning(),
    recent: book?.recent(now()) ?? {},
    bites: recentBites(),
  });

  return async function forecastRoutes({ req, path, canAddRecords }) {
    if (req.method !== 'POST' && path === '/api/state') return { body: state(canAddRecords) };
    if (req.method === 'POST' && path === '/api/trips') store.addTrip(await readJson(req), now());
    else if (req.method === 'POST' && path === '/api/bites') store.addBite(await readJson(req), now());
    else throw fail(404, 'Not found');
    return { status: 201, body: state(canAddRecords) };
  };
}
