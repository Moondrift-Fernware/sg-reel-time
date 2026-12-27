import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSeries } from '../public/engine.js';
import { SPOTS } from '../public/config.js';
import {
  windows,
  verdict,
  ageOf,
  roundTime,
  dayPlan,
  pickOf,
  fits,
  monthGrid,
  outlook,
} from '../public/today.js';
import { parseStations, parseForecast, nearest, makeWeather } from '../lib/weather.js';
import { openStore } from '../lib/store.js';
import { planDays, outingsOf, checkWindows } from '../lib/check.js';
const H = 3600e3,
  D = 24 * H,
  T0 = Date.parse('2026-12-20T00:00:00+08:00'),
  bedok = SPOTS.find((s) => s.id === 'bedok'),
  changi = SPOTS.find((s) => s.id === 'changi');
// a clean tide: high every 12 hours at 6am and 6pm, the evening one lower
const v = Array.from({ length: 48 * 40 }, (_, i) =>
  Math.round(
    100 * Math.cos(((i / 2 - 6) / 12) * 2 * Math.PI) + 10 * Math.cos(((i / 2 - 6) / 24) * 2 * Math.PI),
  ),
);
const S = makeSeries({
  start: '2026-12-10T00:00:00+08:00',
  stepMin: 30,
  series: { tide_south: { kind: 'tide', v }, tide_east: { kind: 'tide', v } },
});
const calm = { lightning: 'clear', wind: 10, forecast: 'Cloudy' };
test('windows run 2 hours either side of each high tide', () => {
  const w = windows(bedok, T0, T0 + D, S);
  assert.equal(w.length, 2);
  for (const [i, h] of [6, 18].entries()) {
    assert.ok(Math.abs(w[i].high - (T0 + h * H)) < 16 * 60e3);
    assert.equal(w[i].end - w[i].start, 4 * H);
  }
});
test('a small bump below the middle of the day is not a window', () => {
  const u = Array.from({ length: 48 * 40 }, (_, i) => {
      const h = (i / 2) % 24;
      return Math.round(100 * Math.cos(((h - 6) / 24) * 2 * Math.PI) + 45 * Math.exp(-((h - 18) ** 2) / 2));
    }),
    s = makeSeries({
      start: '2026-12-10T00:00:00+08:00',
      stepMin: 30,
      series: { tide_south: { kind: 'tide', v: u } },
    });
  assert.equal(windows(bedok, T0, T0 + D, s).length, 1);
});
test('a window already under way is found', () => {
  const w = windows(bedok, T0 + 7 * H, T0 + 8 * H, S);
  assert.equal(w.length, 1);
  assert.ok(w[0].start < T0 + 7 * H);
});
test('places where high tide was not shown to help get no window', () => {
  assert.deepEqual(windows(changi, T0, T0 + D, S), []);
  assert.equal(verdict(changi, T0, S, calm).level, 'none');
});
test('go inside the window, later outside it', () => {
  assert.equal(verdict(bedok, T0 + 6 * H, S, calm).level, 'go');
  const l = verdict(bedok, T0 + 12 * H, S, calm);
  assert.equal(l.level, 'later');
  assert.ok(l.next.start > T0 + 12 * H);
});
test('danger beats a good tide', () => {
  const t = T0 + 6 * H;
  assert.equal(verdict(bedok, t, S, { ...calm, lightning: 'danger' }).level, 'stop');
  assert.equal(verdict(bedok, t, S, { ...calm, wind: 55 }).level, 'stop');
  assert.equal(verdict(bedok, t, S, { ...calm, wind: 40 }).level, 'wait');
  assert.equal(
    verdict(bedok, t, S, { ...calm, forecast: 'Heavy Thundery Showers with Gusty Winds' }).level,
    'wait',
  );
  assert.equal(verdict(changi, t, S, { ...calm, lightning: 'danger' }).level, 'stop');
});
test('missing readings are named, never treated as all clear', () => {
  const r = verdict(bedok, T0 + 6 * H, S, { lightning: 'unknown', wind: null, forecast: null });
  assert.deepEqual(r.missing, ['lightning', 'wind', 'forecast']);
  assert.equal(r.level, 'unsure');
  assert.equal(verdict(bedok, T0 + 6 * H, S, { ...calm, wind: null }).level, 'go');
});
test('no tide data gives no answer', () =>
  assert.equal(verdict(bedok, T0 + 400 * D, S, calm).level, 'nodata'));
test('catch ages use Singapore days', () => {
  const n = Date.parse('2026-12-27T00:30:00+08:00');
  assert.equal(ageOf('2026-12-27', n), 'today');
  assert.equal(ageOf('2026-12-26', n), 'yesterday');
  assert.equal(ageOf('2026-12-24', n), '3 days ago');
});
test('times are rounded to 15 minutes', () => assert.equal(roundTime(T0 + 7 * 60e3 + 40e3), T0 + 15 * 60e3));
const wind = (id, lat, lng, value, at = '2026-12-20T06:00:00+08:00') => ({
  code: 0,
  data: {
    stations: [{ id, name: id, location: { latitude: lat, longitude: lng } }],
    readings: [{ timestamp: at, data: [{ stationId: id, value }] }],
    readingUnit: 'knots',
  },
});
test('station readings: knots become km/h, gaps and rubbish are dropped', () => {
  const r = parseStations(wind('A', 1.31, 103.95, 10), 1.852);
  assert.equal(r.list[0].value, 18.52);
  assert.equal(parseStations(wind('A', 1.31, 103.95, null)).list.length, 0);
  assert.throws(() => parseStations({ code: 1 }));
});
test('the nearest station must be close and fresh', () => {
  const t = Date.parse('2026-12-20T06:10:00+08:00'),
    r = parseStations(wind('A', 1.31, 103.95, 10));
  assert.equal(nearest(bedok, r, t).name, 'A');
  assert.equal(nearest(bedok, r, t + 2 * H), null);
  assert.equal(nearest({ lat: 1.2, lng: 103.6 }, r, t), null);
  assert.equal(nearest(bedok, null, t), null);
});
test('forecast: right area, and expired ones are ignored', () => {
  const j = {
      code: 0,
      data: {
        items: [
          {
            valid_period: { start: '2026-12-20T06:00:00+08:00', end: '2026-12-20T08:00:00+08:00' },
            forecasts: [{ area: 'Bedok', forecast: 'Cloudy' }],
          },
        ],
      },
    },
    f = parseForecast(j);
  assert.equal(f.areas.Bedok, 'Cloudy');
  assert.equal(f.end, T0 + 8 * H);
});
test('rain adds up over 24 hours and is not doubled by a repeat reading', async () => {
  const now = T0 + 6 * H,
    page = {
      code: 0,
      data: {
        stations: [{ id: 'A', name: 'A', location: { latitude: 1.31, longitude: 103.95 } }],
        readings: Array.from({ length: 288 }, (_, i) => ({
          timestamp: new Date(now - i * 3e5).toISOString(),
          data: [{ stationId: 'A', value: 0.05 }],
        })),
      },
    };
  const w = makeWeather(async (u) =>
    u.includes('rainfall')
      ? page
      : u.includes('wind')
        ? wind('A', 1.31, 103.95, 10)
        : { code: 0, data: { items: [] } },
  );
  await w.nea(now);
  await w.nea(now + 60e3);
  const b = w.near(now + 60e3).bedok;
  assert.ok(Math.abs(b.rain24 - 14.4) < 0.2, String(b.rain24));
  assert.equal(Math.round(b.wind), 19);
});
test('half a day of rain readings is not called a 24 hour total', async () => {
  const now = T0 + 6 * H,
    w = makeWeather(async (u) =>
      u.includes('rainfall')
        ? {
            code: 0,
            data: {
              stations: [{ id: 'A', name: 'A', location: { latitude: 1.31, longitude: 103.95 } }],
              readings: [{ timestamp: new Date(now).toISOString(), data: [{ stationId: 'A', value: 0 }] }],
            },
          }
        : u.includes('wind')
          ? wind('A', 1.31, 103.95, 10)
          : { code: 0, data: { items: [] } },
    );
  await w.nea(now);
  assert.equal(w.near(now).bedok.rain24, null);
});
test('self-check marks only days planned beforehand, one outing per person', () => {
  const s = openStore(':memory:');
  s.savePlans(planDays(S, T0 - H), T0 - H);
  s.savePlans([{ spot: 'bedok', day: '2026-12-20', windows: [] }], T0 + D); // a later save can't replace an earlier plan
  const row = (person, date, time, spot = 'bedok') => ({ person, date, time, spot }),
    rows = [
      row('a', '2026-12-20', '06:30'),
      row('a', '2026-12-20', '12:00'),
      row('b', '2026-12-20', '12:00'),
      row('c', '2026-12-19', '06:00'),
      row('d', '2026-12-20', null),
      row('e', '2026-12-20', '06:00', 'changi'),
    ];
  s.saveMarks(checkWindows(outingsOf(rows, T0 + 2 * D), s.plans(), S));
  s.saveMarks(checkWindows(outingsOf(rows, T0 + 2 * D), s.plans(), S));
  const r = s.selfCheck();
  assert.equal(r.outings, 2);
  assert.equal(r.inside, 1);
  assert.ok(r.expected > 0 && r.expected < 2);
  assert.ok(!JSON.stringify(s.marks()).includes('"a"'));
});
test('today is not marked until it is over', () =>
  assert.equal(
    outingsOf([{ person: 'a', date: '2026-12-20', time: '06:00', spot: 'bedok' }], T0 + 12 * H).length,
    0,
  ));
test('rain history waits and tries again when NEA says too many requests', async () => {
  const now = T0 + 20 * H;
  let calls = 0;
  const page = (from, token) => ({
    code: 0,
    data: {
      stations: [],
      paginationToken: token,
      readings: Array.from({ length: 150 }, (_, i) => ({
        timestamp: new Date(from - i * 3e5).toISOString(),
        data: [{ stationId: 'A', value: 0.1 }],
      })),
    },
  });
  const w = makeWeather(async (u) => {
    if (!u.includes('date='))
      return u.includes('rainfall')
        ? {
            code: 0,
            data: {
              stations: [{ id: 'A', name: 'A', location: { latitude: 1.31, longitude: 103.95 } }],
              readings: [{ timestamp: new Date(now).toISOString(), data: [{ stationId: 'A', value: 0.1 }] }],
            },
          }
        : {};
    calls++;
    if (calls === 2) throw new Error('HTTP 429');
    return calls === 1 ? page(now, 'x') : page(now - 150 * 3e5, null);
  }, 1);
  await w.nea(now);
  await w.history(now);
  assert.equal(calls, 3);
  assert.ok(Math.abs(w.near(now).bedok.rain24 - 28.8) < 0.3);
  assert.ok(!w.get().errors.some((e) => e.name === 'rain history'));
});
const forest = SPOTS.find((s) => s.id === 'forestcity');
test('Forest City: listed, says it is in Malaysia and access is unconfirmed, and claims no best time', () => {
  assert.ok(forest);
  assert.match(forest.heads, /Malaysia/);
  assert.match(forest.heads, /haven't confirmed/);
  assert.deepEqual(windows(forest, T0, T0 + D, S), []);
  assert.equal(verdict(forest, T0, S, calm).level, 'none');
  assert.equal(verdict(forest, T0, S, { ...calm, lightning: 'danger' }).level, 'stop');
  assert.notEqual(S.at(forest.tide, T0), null);
});
test('Forest City gets wind from the Tuas station across the water', () => {
  const t = Date.parse('2026-12-20T06:10:00+08:00');
  assert.equal(nearest(forest, parseStations(wind('S115', 1.2938, 103.6184, 10)), t)?.name, 'S115');
  assert.equal(forest.area, 'Tuas');
});
test('a future day lists its own windows, by the day the high tide falls on', () => {
  const p = dayPlan(bedok, T0 + 3 * D, S);
  assert.equal(p.length, 2);
  for (const w of p) assert.ok(w.high >= T0 + 3 * D && w.high < T0 + 4 * D);
  assert.ok(Math.abs(p[0].start - (T0 + 3 * D + 4 * H)) < 16 * 60e3);
});
test('every high tide belongs to exactly one day', () => {
  const r = makeSeries(JSON.parse(fs.readFileSync(new URL('../data/tides.json', import.meta.url))));
  const seen = [];
  for (let i = 0; i < 40; i++) seen.push(...dayPlan(bedok, T0 + i * D, r).map((w) => w.high));
  assert.equal(new Set(seen).size, seen.length);
  const all = windows(bedok, T0, T0 + 40 * D, r).filter((w) => w.high >= T0 && w.high < T0 + 40 * D);
  assert.equal(seen.length, all.length);
});
test('places with no proven window still get tide times, marked as not proven', () => {
  const p = dayPlan(changi, T0, S);
  assert.equal(p.length, 2);
  assert.ok(p.every((w) => !w.proven));
  assert.ok(dayPlan(bedok, T0, S).every((w) => w.proven));
});
test('no tide data means no plan', () => assert.deepEqual(dayPlan(bedok, T0 + 400 * D, S), []));
test('the pick of the day is the window with most waking hours, or the one that suits the chosen part', () => {
  const p = [
    { start: T0 - H, end: T0 + 3 * H },
    { start: T0 + 11 * H, end: T0 + 15 * H },
  ];
  assert.equal(pickOf(p, T0), p[1]);
  assert.equal(pickOf([], T0), null);
  const q = [
    { start: T0 + 6 * H, end: T0 + 10 * H },
    { start: T0 + 18 * H, end: T0 + 22 * H },
  ];
  assert.equal(pickOf(q, T0, 'evening'), q[1]);
  assert.equal(pickOf(q, T0, 'morning'), q[0]);
  assert.ok(fits(q, T0, 'evening'));
  assert.ok(!fits(q, T0, 'afternoon'));
  assert.ok(!fits([{ start: T0 + 10.5 * H, end: T0 + 13.5 * H }], T0, 'morning'));
});
test('month grid starts on Monday and has every day', () => {
  const g = monthGrid(2026, 11);
  assert.equal(g.filter((x) => x != null).length, 31);
  assert.equal(g.indexOf(Date.parse('2026-12-01T00:00:00+08:00')), 1);
  assert.equal(monthGrid(2027, 1).filter((x) => x != null).length, 28);
  assert.equal(monthGrid(2027, 1)[0], Date.parse('2027-02-01T00:00:00+08:00'));
});
test('weather for a future window needs every hour, otherwise we say nothing', () => {
  const w = { start: T0 + 4.25 * H, end: T0 + 8.25 * H },
    h = Object.fromEntries([4, 5, 6, 7, 8].map((i) => [T0 + i * H, { rain: 0.5, wind: 10 + i }]));
  assert.deepEqual(outlook(h, w), { rain: 2.5, wind: 18 });
  delete h[T0 + 6 * H];
  assert.equal(outlook(h, w), null);
  assert.equal(outlook(undefined, w), null);
  assert.equal(outlook({ ...h, [T0 + 6 * H]: { rain: null, wind: 3 } }, w), null);
});
test('when nothing suits the chosen part of the day, fall back to daytime, not 1am', () => {
  const p = [
    { start: T0 + 1 * H, end: T0 + 5 * H },
    { start: T0 + 13 * H, end: T0 + 17 * H },
  ];
  assert.equal(pickOf(p, T0, 'morning'), p[1]);
  assert.equal(pickOf(p, T0, 'evening'), p[1]);
});
