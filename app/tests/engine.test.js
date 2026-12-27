import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  makeSeries,
  conditions,
  multiplier,
  compare,
  label,
  bestWindow,
  estimateRate,
  chance,
  biteBoost,
  lightningNear,
  tideTableModel,
  scoreAt,
  rankSpots,
} from '../public/engine.js';
import { SPOTS, SPECIES } from '../public/config.js';
const H = 3600e3,
  near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);
const real = makeSeries(JSON.parse(fs.readFileSync(new URL('../data/tides.json', import.meta.url))));
const T0 = Date.parse('2026-12-26T00:00:00+08:00'),
  bedok = SPOTS[0],
  woodlands = SPOTS[4];
const wx = (rain = 0, wind = 5) => ({
  hours: Object.fromEntries(Array.from({ length: 96 }, (_, i) => [T0 - 48 * H + i * H, { rain, wind }])),
});

test('series interpolates between points and is null outside its range', () => {
  const s = makeSeries({
      start: '2026-01-01T00:00:00+08:00',
      stepMin: 30,
      series: { a: { v: [0, 100, 50] } },
    }),
    t = Date.parse('2026-01-01T00:00:00+08:00');
  near(s.at('a', t + 15 * 60e3), 0.5);
  near(s.at('a', t + H), 0.5);
  assert.equal(s.at('a', t - 1), null);
  assert.equal(s.at('a', t + 2 * H), null);
  assert.equal(s.at('zzz', t), null);
});
test('real tides have 3 to 5 turns a day', () => {
  for (const n of ['tide_south', 'tide_north', 'tide_east']) {
    const k = real.tideTurns(n, T0, T0 + 10 * 24 * H).length / 10;
    assert.ok(k >= 3 && k <= 5, n + k);
  }
});
test('current reverses less often than the tide turns', () => {
  assert.ok(
    real.reversals('cur_bedok', T0, T0 + 20 * 24 * H).length <
      0.7 * real.tideTurns('tide_south', T0, T0 + 20 * 24 * H).length,
  );
});
test('current is shown where estimated but never changes the score', () => {
  const c = conditions(bedok, T0 + 12 * H, real, wx());
  assert.ok(c.current.speed >= 0);
  assert.equal(conditions(woodlands, T0 + 12 * H, real, wx()).current, null);
  near(multiplier('any', c).m, multiplier('any', { ...c, current: { speed: 99 } }).m);
});
test('missing weather stays missing and does not change the score', () => {
  const c = conditions(bedok, T0 + 12 * H, real, null);
  assert.equal(c.rain24, null);
  assert.equal(c.wind, null);
  near(multiplier('any', c).m, multiplier('any', conditions(bedok, T0 + 12 * H, real, wx())).m);
});
test('half-missing rain history is missing, not zero', () => {
  const w = wx();
  delete w.hours[T0 + 5 * H];
  assert.equal(conditions(bedok, T0 + 12 * H, real, w).rain24, null);
});
test('10 mm of rain in a day lowers the score, wind and light do not', () => {
  const at = (w) => multiplier('any', conditions(bedok, T0 + 12 * H, real, w)).m,
    a = at(wx());
  assert.ok(at(wx(0.5)) < a);
  near(at(wx(0.3)), a);
  near(at(wx(0, 40)), a);
});
test('a rising tide scores a little higher than a falling one', () => {
  const c = (r) => multiplier('any', { movePct: 0.5, rangePct: 0.5, rising: r, rain24: 0 }).m;
  assert.ok(c(true) > c(false));
  assert.ok(c(true) < 1.15);
});
test('queenfish react to big tides more than snapper', () => {
  const c = (p) => ({ movePct: p, rangePct: p, rising: true, rain24: 0 }),
    lift = (s) => multiplier(s, c(1)).m / multiplier(s, c(0)).m;
  assert.ok(lift('queenfish') > 1.5 * lift('snapper'));
});
test('every fish has a plan with bait, hook, rig, rod and where the advice came from', () => {
  for (const [k, s] of Object.entries(SPECIES))
    for (const f of ['bait', 'hook', 'rig', 'rod', 'basis']) assert.ok(s.plan[f]?.length > 3, `${k} ${f}`);
});
test('a first trip for small fish goes to spots with catch evidence first', () => {
  const r = rankSpots('small', T0 + 6 * H, real, () => null).map((x) => x.s.id);
  assert.equal(r[0], 'changi');
  assert.ok(r.indexOf('pasirris') > r.indexOf('labrador'));
});
test('comparison with usual averages close to 1 over a month', () => {
  let s = 0,
    n = 0;
  for (let t = T0; t < T0 + 28 * 24 * H; t += 3 * H) {
    s += compare('queenfish', bedok, t, real, null).ratio;
    n++;
  }
  near(s / n, 1, 0.06);
});
test('labels', () => {
  assert.deepEqual([label(1.3), label(1), label(0.7)], ['better', 'usual', 'worse']);
});
test('best window is 3 hours, starts now or later, and can cross midnight', () => {
  const now = T0 + 20 * H,
    w = bestWindow('queenfish', bedok, now, now + 12 * H, real, wx());
  assert.equal(w.end - w.start, 3 * H);
  assert.ok(w.start >= now && w.end <= now + 12 * H);
  for (let t = now; t <= now + 9 * H; t += H / 2) {
    const m =
      [0, 0.5, 1, 1.5, 2, 2.5].reduce(
        (a, h) => a + compare('queenfish', bedok, t + h * H, real, wx()).ratio,
        0,
      ) / 6;
    assert.ok(m <= w.ratio + 1e-9);
  }
});
test('best window is null when no full window fits', () =>
  assert.equal(bestWindow('any', bedok, T0, T0 + 2 * H, real, null), null));
test('small samples shrink to the area average', () =>
  near(estimateRate({ catches: 3, hours: 5 }, 0.2), 0.28));
test('chance uses the plan example', () => {
  near(chance(0.2, 3), 0.4512, 1e-3);
  near(chance(0.28, 3), 0.5683, 1e-3);
  assert.equal(chance(0, 3), 0);
});
test('live bites lift a spot, fade in time, and never reach far ahead', () => {
  const b = [{ kind: 'bite', at: T0 }];
  const now = biteBoost(b, T0, T0),
    later = biteBoost(b, T0 + H, T0 + H);
  assert.ok(now > later && later > 1);
  assert.equal(biteBoost(b, T0 + 6 * H, T0), 1);
  assert.ok(biteBoost([{ kind: 'nothing', at: T0 }], T0, T0) < 1);
  assert.equal(biteBoost([], T0, T0), 1);
});
test('one person tapping many times counts once', () => {
  const one = biteBoost([{ kind: 'bite', at: T0, who: 'a' }], T0, T0),
    many = biteBoost(
      Array.from({ length: 50 }, () => ({ kind: 'bite', at: T0, who: 'a' })),
      T0,
      T0,
    );
  near(one, many);
});
test('lightning: close and recent warns, far or old does not, missing feed is unknown', () => {
  const s = { lat: 1.32, lng: 103.93, at: T0 },
    ok = { strikes: [s], checkedAt: T0 };
  assert.equal(lightningNear(bedok, ok, T0 + 5 * 60e3), 'danger');
  assert.equal(
    lightningNear(bedok, { strikes: [{ ...s, lat: 0.95, lng: 103.37 }], checkedAt: T0 }, T0),
    'clear',
  );
  assert.equal(lightningNear(bedok, { strikes: [s], checkedAt: T0 + 45 * 60e3 }, T0 + 45 * 60e3), 'clear');
  assert.equal(lightningNear(bedok, null, T0), 'unknown');
  assert.equal(lightningNear(bedok, ok, T0 + 40 * 60e3), 'unknown');
});
test('rival tide-table forecaster peaks near high tide', () => {
  const hi = real.tideTurns('tide_south', T0, T0 + 24 * H).find((x) => x.kind === 'high');
  assert.ok(tideTableModel(bedok, hi.t, real) > tideTableModel(bedok, hi.t + 5 * H, real));
});
test('outside the tide data the score is null, not a guess', () =>
  assert.equal(scoreAt('any', bedok, Date.parse('2031-01-01'), real, null), null));
test("day rating compares best time with a normal day's best, so not every day is good", async () => {
  const { dayRating } = await import('../public/engine.js');
  const n = { good: 0, normal: 0, poor: 0 };
  for (const s of SPOTS)
    for (let d = 0; d < 28; d++) {
      const t = T0 + d * 24 * H,
        w = bestWindow('any', s, t, t + 24 * H, real, null);
      n[dayRating('any', s, t, w.ratio, real)]++;
    }
  for (const k in n) assert.ok(n[k] / 140 > 0.1 && n[k] / 140 < 0.6, JSON.stringify(n));
});
