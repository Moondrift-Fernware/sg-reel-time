import test from 'node:test';
import assert from 'node:assert/strict';
import { metres, pace, flow, nearestStrike, album } from '../public/forecast/numbers.js';

test('tide height in metres, with its sign', () => {
  assert.equal(metres(0.84), '+0.8 m');
  assert.equal(metres(-1.26), '\u22121.3 m');
  assert.equal(metres(-0.04), '0.0 m');
  assert.equal(metres(null), null);
});
test('how fast the tide moves', () => {
  assert.equal(pace(0.31), 'Rising 0.3 m an hour');
  assert.equal(pace(-0.52), 'Falling 0.5 m an hour');
  assert.equal(pace(0.03), 'Turning now');
  assert.equal(pace(null), null);
});
test('current: east is positive', () => {
  assert.equal(flow(2.14), '2.1 km/h towards the east');
  assert.equal(flow(-3), '3.0 km/h towards the west');
  assert.equal(flow(0.1), 'Almost still');
  assert.equal(flow(null), null);
});
test('nearest lightning in the last half hour, or nothing if the feed is old', () => {
  const now = 1e12,
    spot = { lat: 1.3, lng: 103.9 },
    at = (km, mins) => ({ lat: 1.3 + km / 111.2, lng: 103.9, at: now - mins * 60e3 });
  assert.equal(
    Math.round(nearestStrike(spot, { checkedAt: now, strikes: [at(30, 5), at(12, 10), at(2, 50)] }, now)),
    12,
  );
  assert.equal(nearestStrike(spot, { checkedAt: now, strikes: [] }, now), null);
  assert.equal(nearestStrike(spot, { checkedAt: now - 3600e3, strikes: [at(5, 1)] }, now), null);
  assert.equal(nearestStrike(spot, null, now), null);
});
test('every photo of the same kind of fish, newest first', () => {
  const c = (id, sci, date, time = null) => ({ id, sci, date, time }),
    mine = [
      c(1, 'a', '2026-12-01'),
      c(2, 'b', '2026-12-09'),
      c(3, 'a', '2026-12-20', '08:00'),
      c(4, 'a', '2026-12-20', '17:00'),
    ];
  assert.deepEqual(
    album(mine, 'a').map((x) => x.id),
    [4, 3, 1],
  );
  assert.deepEqual(album(mine, 'z'), []);
  assert.deepEqual(album([c(5, null, '2026-12-01')], null), []);
});
