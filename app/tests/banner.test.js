import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOP, REST, WATER, pose } from '../public/ui/banner.js';

test('at the top of the jump everything is exactly where the artist drew it', () => {
  const p = pose(REST);
  assert.ok(Math.abs(p.fish.x) < 0.5 && Math.abs(p.fish.y) < 0.5 && Math.abs(p.fish.turn) < 0.5);
  assert.equal(p.fish.up, true);
});
test('the fish comes out of the water, goes back in, and the loop has no jump cut', () => {
  assert.equal(pose(0).fish.up, false);
  const a = pose(0),
    b = pose(LOOP - 1);
  for (const k of ['family', 'pup', 'splash']) assert.ok(Math.abs(a[k] - b[k]) < 0.02, k);
  let changes = 0;
  for (let t = 10; t <= LOOP; t += 10) if (pose(t).fish.up !== pose(t - 10).fish.up) changes++;
  assert.equal(changes, 2);
});
test('otters only ever grow a little, so the picture behind them never shows', () => {
  for (let t = 0; t < LOOP * 3; t += 25) {
    const p = pose(t);
    assert.ok(p.family >= 1 && p.family < 1.03 && p.pup >= 1 && p.pup < 1.04);
  }
});
test('the fishing line ends at the mouth, or at the water', () => {
  const top = pose(REST).line;
  assert.ok(Math.hypot(top.x2 - 987, top.y2 - 268) < 6);
  assert.equal(pose(0).line.y2, WATER);
});
