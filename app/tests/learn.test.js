import test from 'node:test';
import assert from 'node:assert/strict';
import { learn, fit, predict } from '../public/learn.js';
const H = 36e5,
  D = 24 * H,
  T0 = Date.parse('2026-01-01T00:00:00+08:00');
let s = 1;
const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
const world = (n, p, people = 40) => {
  s = 7;
  return Array.from({ length: n }, (_, i) => {
    const spot = ['bedok', 'changi', 'labrador'][Math.floor(rnd() * 3)],
      hour = Math.floor(rnd() * 24),
      len = 1 + Math.floor(rnd() * 5),
      start = T0 + Math.floor(i / 4) * D + hour * H;
    return {
      spot,
      start,
      end: start + len * H,
      catches: rnd() < p(spot, hour, len) ? 1 : 0,
      who: 'p' + Math.floor(rnd() * people),
    };
  });
};
const real = world(
  600,
  (sp, h) => ({ bedok: 0.75, changi: 0.5, labrador: 0.25 })[sp] + (h < 9 ? 0.15 : -0.05),
);
test('stays silent with few trips', () => {
  const r = learn(real.slice(0, 60));
  assert.equal(r.ready, false);
  assert.equal(r.trips, 60);
  assert.match(r.why, /100/);
});
test('switches on when there is a real pattern, and ranks spots the right way', () => {
  const r = learn(real);
  assert.equal(r.ready, true);
  assert.ok(r.low > 0.5 && r.score > 0.6);
  const q = (sp) => predict(r.model, sp, T0 + 200 * D + 7 * H, 3);
  assert.ok(q('bedok') > q('changi') && q('changi') > q('labrador'));
  assert.ok(q('bedok') > 0.6 && q('bedok') < 1);
});
test('stays off when there is no pattern', () => {
  let on = 0;
  for (let k = 0; k < 10; k++) {
    s = 100 + k;
    const w = Array.from({ length: 300 }, (_, i) => {
      const start = T0 + (i * D) / 4 + Math.floor(rnd() * 24) * H;
      return {
        spot: rnd() < 0.5 ? 'bedok' : 'changi',
        start,
        end: start + 3 * H,
        catches: rnd() < 0.5 ? 1 : 0,
        who: 'p' + Math.floor(rnd() * 40),
      };
    });
    on += learn(w).ready;
  }
  assert.ok(on <= 1, `${on} of 10`);
});
test('longer trips alone do not switch it on', () =>
  assert.equal(learn(world(600, (sp, h, len) => len / 6)).ready, false));
test('one busy angler is not enough', () => {
  const r = learn(real.map((t) => ({ ...t, who: 'me' })));
  assert.equal(r.ready, false);
  assert.match(r.why, /10 anglers/);
});
test('only good trips logged is not enough', () => {
  const r = learn(real.map((t) => ({ ...t, catches: 1 })));
  assert.equal(r.ready, false);
  assert.match(r.why, /empty/);
});
test('a new spot falls back to the average, never zero or a crash', () => {
  const m = fit(real),
    a = predict(m, 'woodlands', T0 + 7 * H, 3);
  assert.ok(a > 0.2 && a < 0.9);
  assert.equal(learn([]).ready, false);
});
test('a longer stay never lowers the chance', () => {
  const m = fit(real.map((t) => ({ ...t, catches: rnd() < (t.end - t.start) / H / 6 ? 1 : 0 })));
  assert.ok(predict(m, 'bedok', T0, 6) > predict(m, 'bedok', T0, 1));
});
