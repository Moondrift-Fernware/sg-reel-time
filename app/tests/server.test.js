import { existsSync } from 'node:fs';
import { SPOTS } from '../public/config.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODEL } from '../public/config.js';
import { openStore } from '../lib/store.js';
import { parseLightning, parseHourly, makeWeather } from '../lib/weather.js';
import { createApp } from '../server.js';
const H = 3600e3,
  T = Date.parse('2026-12-26T22:00:00+08:00');
const trip = (o = {}) => ({
  spot: 'bedok',
  species: 'any',
  start: T,
  end: T + 4 * H,
  rods: 2,
  catches: 0,
  water: 'fast',
  plan: 'own',
  who: 'Tester',
  ...o,
});
test('an empty trip across midnight saves', () => {
  const s = openStore(':memory:');
  s.addTrip(trip(), T + 5 * H);
  assert.equal(s.trips()[0].catches, 0);
  assert.equal(s.trips()[0].end - s.trips()[0].start, 4 * H);
});
test('silly trips are refused with a reason', () => {
  const s = openStore(':memory:');
  for (const [o, re] of [
    [{ end: T - H }, /end/i],
    [{ end: T + 30 * H }, /24/],
    [{ start: T + 48 * H, end: T + 50 * H }, /future/i],
    [{ spot: 'mars' }, /spot/i],
    [{ species: 'whale' }, /fish/i],
    [{ catches: -1 }, /catch/i],
    [{ catches: 'x' }, /catch/i],
    [{ catches: null }, /catch/i],
    [{ start: null }, /time/i],
  ])
    assert.throws(() => s.addTrip(trip(o), T + 5 * H), re);
  assert.equal(s.trips().length, 0);
});
test('double tapping save stores one trip', () => {
  const s = openStore(':memory:');
  s.addTrip(trip({ key: 'k1' }), T + 5 * H);
  s.addTrip(trip({ key: 'k1' }), T + 5 * H);
  assert.equal(s.trips().length, 1);
});
test('a locked forecast never changes', () => {
  const s = openStore(':memory:');
  s.lock([{ spot: 'bedok', species: 'any', model: MODEL, slot: T, value: 1.3 }], T - H);
  s.lock([{ spot: 'bedok', species: 'any', model: MODEL, slot: T, value: 0.5 }], T);
  assert.equal(s.locked('bedok', 'any', MODEL, T, T + H)[0].value, 1.3);
});
test('scorecard says not enough data, then ranks models once there is', () => {
  const s = openStore(':memory:');
  assert.equal(s.scorecard().ready, false);
  for (let i = 0; i < 40; i++) {
    const t = T + i * 24 * H,
      good = i % 2;
    s.lock(
      [
        { spot: 'bedok', species: 'any', model: MODEL, slot: t, value: good ? 1.3 : 0.7 },
        { spot: 'bedok', species: 'any', model: 'tide', slot: t, value: 0.5 },
      ],
      t - H,
    );
    s.addTrip(trip({ start: t, end: t + 2 * H, catches: good ? 2 : 0 }), t + 3 * H);
  }
  const c = s.scorecard();
  assert.equal(c.ready, true);
  assert.equal(c.models[MODEL].auc, 1);
  assert.equal(c.models.tide.auc, 0.5);
  assert.deepEqual(c.labels.better, { trips: 20, success: 20 });
  assert.deepEqual(c.labels.worse, { trips: 20, success: 0 });
});
test('trips with no locked forecast are counted but not marked', () => {
  const s = openStore(':memory:');
  s.addTrip(trip(), T + 5 * H);
  assert.deepEqual([s.scorecard().trips, s.scorecard().marked], [1, 0]);
});
test('a forecast saved after the trip began cannot be marked', () => {
  const s = openStore(':memory:');
  s.lock([{ spot: 'bedok', species: 'any', model: MODEL, slot: T, value: 1.3 }], T + H);
  s.addTrip(trip(), T + 5 * H);
  assert.equal(s.scorecard().marked, 0);
});
test('lightning feed: real sample, and rubbish entries skipped', () => {
  const r = parseLightning({
    code: 0,
    data: {
      records: [
        {
          item: {
            readings: [
              {
                location: { latitude: '0.9554', longitude: '103.3680' },
                text: 'Cloud to Cloud',
                datetime: '2026-12-24T23:21:56.72+08:00',
              },
              { location: {} },
            ],
          },
        },
      ],
    },
  });
  assert.equal(r.length, 1);
  assert.equal(r[0].lat, 0.9554);
  assert.throws(() => parseLightning({ code: 28, data: null }));
});
test('hourly weather: gaps stay gaps', () => {
  const h = parseHourly({
    hourly: { time: [1000, 4600], precipitation: [0.2, null], wind_speed_10m: [5, 6] },
  });
  assert.deepEqual(h[1000e3], { rain: 0.2, wind: 5 });
  assert.equal(h[4600e3].rain, null);
});
test('a dead feed keeps old data with its age and never invents', async () => {
  let up = true;
  const w = makeWeather(async (u) => {
    if (!up) throw new Error('down');
    return u.includes('lightning')
      ? { code: 0, data: { records: [{ item: { readings: [] } }] } }
      : SPOTS.map(() => ({ hourly: { time: [T / 1000], precipitation: [1], wind_speed_10m: [9] } }));
  });
  assert.equal(w.get().hourlyAt, null);
  assert.equal(w.get().lightning, null);
  await w.refresh(T);
  up = false;
  await w.refresh(T + H);
  const g = w.get();
  assert.equal(g.hourlyAt, T);
  assert.equal(g.lightning.checkedAt, T);
  assert.equal(g.spots.bedok[T].wind, 9);
  assert.ok(g.errors.length);
});
test('web: save, read, refuse, and no leaking files', async (t) => {
  const app = createApp({
    store: openStore(':memory:'),
    weather: { get: () => ({ spots: {}, hourlyAt: null, lightning: null, errors: [] }) },
    now: () => T + 5 * H,
  });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const u = `http://127.0.0.1:${app.address().port}`;
  const post = (p, b) =>
    fetch(u + p, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: typeof b === 'string' ? b : JSON.stringify(b),
    });
  const many = await Promise.all([1, 2, 3, 4, 5].map((i) => post('/api/trips', trip({ key: 'a' + i }))));
  assert.ok(many.every((r) => r.status === 201));
  assert.equal((await post('/api/trips', trip({ catches: -4 }))).status, 400);
  assert.equal((await post('/api/trips', '{bad')).status, 400);
  assert.equal((await post('/api/trips', 'x'.repeat(30000))).status, 413);
  assert.equal((await post('/api/bites', { spot: 'bedok', kind: 'bite', who: 'a' })).status, 201);
  assert.equal((await post('/api/bites', { spot: 'bedok', kind: 'boo' })).status, 400);
  const s = await (await fetch(u + '/api/state')).json();
  assert.equal(s.scorecard.trips, 5);
  assert.equal(s.bites.length, 1);
  assert.ok(!JSON.stringify(s).includes('Tester'));
  assert.equal((await fetch(u + '/')).status, 200);
  for (const p of ['/..%2fpackage.json', '/%2e%2e/server.js', '/nope'])
    assert.equal((await fetch(u + p)).status, 404);
});
test('bait and hook size are kept, and an older database gains the new column', async () => {
  const { DatabaseSync } = await import('node:sqlite'),
    os = await import('node:os'),
    path = await import('node:path'),
    fs = await import('node:fs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fish-')),
    f = path.join(dir, 'a.db'),
    d = new DatabaseSync(f);
  d.exec(
    "CREATE TABLE trips(id INTEGER PRIMARY KEY, key TEXT UNIQUE, spot TEXT, species TEXT, start INT, end INT, rods INT, catches INT, caught TEXT, water TEXT, dir TEXT, plan TEXT, who TEXT, bait TEXT, saved INT); INSERT INTO trips(spot,species,start,end,catches) VALUES('bedok','any',1,2,0)",
  );
  d.close();
  const s = openStore(f);
  s.addTrip(trip({ bait: 'prawn', hooks: 'small' }), T + 5 * H);
  const r = s.trips();
  assert.equal(r.length, 2);
  assert.deepEqual([r[1].bait, r[1].hooks], ['prawn', 'small']);
  s.close();
});
test('forecasts saved by an older formula are not marked as the new one', () => {
  const s = openStore(':memory:');
  s.lock([{ spot: 'bedok', species: 'any', model: 'v1', slot: T, value: 1.3 }], T - H);
  s.addTrip(trip(), T + 5 * H);
  assert.equal(s.scorecard().marked, 0);
});
test('state carries the learning forecast, silent at first', async (t) => {
  const { openStore } = await import('../lib/store.js'),
    { createApp } = await import('../server.js'),
    app = createApp({ store: openStore(':memory:'), weather: { get: () => ({ spots: {} }) } });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const u = `http://127.0.0.1:${app.address().port}`,
    j = await (await fetch(u + '/api/state')).json();
  assert.equal(j.learn.ready, false);
  assert.equal(j.learn.trips, 0);
  assert.equal(
    (await fetch(u + '/caught.json')).status,
    existsSync(new URL('../data/caught.json', import.meta.url)) ? 200 : 404,
  );
});
test('over the public web link people can look and log trips, but not touch the catch records', async (t) => {
  let touched = 0;
  const hit = () => {
      touched++;
      return { added: 0 };
    },
    records = { add: hit, deletePerson: hit, deleteRefs: hit };
  const app = createApp({
    store: openStore(':memory:'),
    records,
    weather: { get: () => ({ spots: {}, hourlyAt: null, lightning: null, errors: [] }) },
    now: () => T + 5 * H,
  });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const u = `http://127.0.0.1:${app.address().port}`,
    pub = { 'content-type': 'application/json', 'cf-ray': 'abc-SIN' };
  for (const [m, p, b] of [
    ['POST', '/api/records', {}],
    ['DELETE', '/api/records', { code: 'a'.repeat(20) }],
    ['POST', '/api/posts', {}],
    ['DELETE', '/api/posts', { ids: ['social:1'] }],
    ['DELETE', '/api/%70osts', { ids: ['social:1'] }],
  ])
    assert.equal(
      (await fetch(u + p, { method: m, headers: pub, body: JSON.stringify(b) })).status,
      403,
      m + p,
    );
  assert.equal(touched, 0);
  assert.equal((await fetch(u + '/', { headers: pub })).status, 200);
  assert.equal(
    (
      await fetch(u + '/api/trips', {
        method: 'POST',
        headers: pub,
        body: JSON.stringify(trip({ key: 'pub' })),
      })
    ).status,
    201,
  );
  for (const p of [
    '/../data/catches.db',
    '/%2e%2e/youtube-key.txt',
    '/..%5cyoutube-key.txt',
    '/..%2fdata%2fprivate%2fshown.json',
  ])
    assert.equal((await fetch(u + p, { headers: pub })).status, 404, p);
  assert.equal(
    (
      await fetch(u + '/api/posts', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids: ['social:1'] }),
      })
    ).status,
    200,
  );
});
