// Best bets: how much more often than usual one fish turns up at a place, in a season and at a time of day.
// Fish are compared with the other fish logged in the same conditions, so it says what suits a fish, never the chance of a catch.
export const SEASONS = ['December to March', 'April and May', 'June to September', 'October and November'],
  PARTS = [
    [6, 9, '6am to 9am'],
    [9, 12, '9am to noon'],
    [12, 15, 'noon to 3pm'],
    [15, 18, '3pm to 6pm'],
    [18, 30, 'after 6pm'],
  ];
export const seasonOf = (m) => (m === 12 || m <= 3 ? 0 : m <= 5 ? 1 : m <= 9 ? 2 : 3); // m is 1 to 12: north-east monsoon, between, south-west monsoon, between
export const partOf = (h) => (h == null ? null : h < 6 ? 4 : PARTS.findIndex(([a, b]) => h >= a && h < b));
const BAIT = [
  ['sabiki', /sabiki/],
  ['prawn', /prawn|shrimp|udang/],
  ['soft plastic lure', /soft ?plastic|rubber/],
  ['metal jig', /jig/],
  ['cut fish', /cut|tamban|fillet/],
  ['squid', /squid|sotong/],
  ['live bait', /live/],
  ['worm', /worm/],
  ['bread', /bread/],
  ['hard lure', /lure|minnow|popper|spoon/],
];
const RIG = [
  ['sabiki', /sabiki/],
  ['apollo rig', /apollo|paternoster|dropper/],
  ['dropshot rig', /drop ?shot/],
  ['bottom rig with a running sinker', /carolina|running|sinker|ledger|bottom/],
  ['light lure casting', /ajing|jig|retrieve|lure|cast/],
  ['float', /float/],
  ['freeline', /free ?line|free rig/],
];
const kind = (list) => (t) => list.find(([, r]) => r.test((t ?? '').toLowerCase()))?.[0] ?? null;
export const baitOf = kind(BAIT),
  rigOf = kind(RIG);
export const common = (a) => {
  const n = {};
  for (const x of a) n[x] = (n[x] ?? 0) + 1;
  return Object.entries(n).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0]?.[0] ?? null;
};
export function fitBets(outings, fish) {
  const n = {};
  for (const o of outings) {
    const k = o.angler + '|' + o.spot;
    n[k] = (n[k] ?? 0) + 1;
  }
  const w = (o) => 1 / Math.max(1, n[o.angler + '|' + o.spot] / 3); // one keen angler counts as at most 3 outings per place
  const lifts = (list, key, pull, f) => {
    let W = 0,
      H = 0;
    const g = {};
    for (const o of list) {
      const x = w(o),
        hit = o.fish.has(f) ? x : 0,
        s = (g[o[key]] ??= [0, 0]);
      W += x;
      H += hit;
      s[0] += x;
      s[1] += hit;
    }
    const b = H / W;
    return b
      ? Object.fromEntries(Object.entries(g).map(([k, [a, h]]) => [k, (h + pull * b) / (a + pull) / b]))
      : {};
  };
  const people = (key, f) => {
    const g = {};
    for (const o of outings) if (o[key] != null && o.fish.has(f)) (g[o[key]] ??= new Set()).add(o.angler);
    return Object.fromEntries(Object.entries(g).map(([k, s]) => [k, s.size]));
  };
  const timed = outings.filter((o) => o.part != null);
  return Object.fromEntries(
    fish.map((f) => [
      f,
      {
        place: lifts(outings, 'spot', 12, f),
        season: lifts(outings, 'season', 25, f),
        part: lifts(timed, 'part', 25, f),
        bait: lifts(
          outings.filter((o) => o.bait),
          'bait',
          25,
          f,
        ),
        rig: lifts(
          outings.filter((o) => o.rig),
          'rig',
          25,
          f,
        ),
        people: { bait: people('bait', f), rig: people('rig', f), part: people('part', f) },
      },
    ]),
  );
}
export const rate = (m, spot, season, part) =>
  (m.place[spot] ?? 1) * (m.season[season] ?? 1) * (part == null ? 1 : (m.part[part] ?? 1));
export const gear = (m, bait, rig) => (m.bait[bait] ?? 1) * (m.rig[rig] ?? 1);
// Up to two baits and one rig that clearly suit the fish, each used by at least 4 people who caught it.
export const bring = (m) => {
  const top = (k, n) =>
    Object.entries(m[k])
      .filter((x) => x[1] >= 1.25 && (m.people[k][x[0]] ?? 0) >= 4)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map((x) => x[0]);
  return { baits: top('bait', 2), rig: top('rig', 1)[0] ?? null };
};
// Raw ratings exaggerate at the top. These are the rates that really happened with unseen anglers (tools/exam_bets.mjs, December 2026).
export const delivered = (v) => (v >= 4 ? 3.6 : v >= 2.5 ? 2.5 : v >= 1.5 ? 1.5 : null);
// Top pairs of fish and place for this month, with the best daytime part. Each place at most twice so the list isn't all one jetty.
export function bestBets(T, month, count = 5) {
  const season = seasonOf(month),
    seen = {},
    out = [];
  for (const [id, f] of Object.entries(T))
    for (const p of f.places)
      if (p.zone) {
        const part = [0, 1, 2, 3].reduce((a, b) => ((f.model.part[b] ?? 1) > (f.model.part[a] ?? 1) ? b : a));
        out.push({
          fish: f.label,
          id,
          place: p.name,
          spot: p.id,
          times: rate(f.model, p.id, season, part),
          part: PARTS[part][2],
          bring: bring(f.model),
          withFish: p.withFish,
          outings: p.outings,
          people: p.people,
        });
      }
  return out
    .filter((b) => delivered(b.times) && b.people >= 4)
    .sort((a, b) => b.times - a.times)
    .filter((b) => (seen[b.spot] = (seen[b.spot] ?? 0) + 1) <= 2)
    .slice(0, count);
}
// The time of day that suits a fish. Learned before 2026 and marked on 2026 (tools/exam_years.mjs), the best slot was no better than usual (1.07x) and the weakest was about half (0.47x). Months didn't pass, so they aren't shown.
const DAY = 864e5,
  HOUR = 36e5;
export const TIME_TEST = { weakest: 'half' };
export function bestSlot(m) {
  const s = Object.entries(m.part).sort((a, b) => b[1] - a[1]);
  if (s.length < 2) return null;
  const [k, v] = s[0],
    [w, u] = s.at(-1);
  return v / u >= 1.25 && (m.people?.part?.[k] ?? 0) >= 4 ? { best: +k, worst: +w } : null;
}
// Adds the next time that slot comes round, Singapore time. With under an hour left it moves to the next day.
export function whenToGo(m, now) {
  const s = bestSlot(m);
  if (!s) return null;
  const [a, b] = PARTS[s.best],
    midnight = Math.floor((now + 8 * HOUR) / DAY) * DAY - 8 * HOUR;
  const start = [-1, 0, 1]
    .map((d) => midnight + d * DAY + a * HOUR)
    .find((t) => now <= t + (b - a - 1) * HOUR);
  return { ...s, start, end: start + (b - a) * HOUR, now: now >= start };
}
export const today = (T) =>
  PARTS.map(([, , label], i) => ({
    part: i,
    label,
    fish: Object.values(T)
      .filter((f) => bestSlot(f.model)?.best === i)
      .map((f) => f.label),
  }));
