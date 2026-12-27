import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOP, MOUTH, REST, WATER, pose } from '../public/ui/banner.js';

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
// where the mouth is on screen, worked out from the fish alone
const mouth = ({ x, y, turn }) => {
  const [cx, cy] = [1067, 354],
    r = (turn * Math.PI) / 180,
    [a, b] = [MOUTH[0] - cx, MOUTH[1] - cy];
  return [cx + x + a * Math.cos(r) - b * Math.sin(r), cy + y + a * Math.sin(r) + b * Math.cos(r)];
};
test('the line stays on the mouth whenever the mouth is out of the water', () => {
  let seen = 0;
  for (let t = 0; t < LOOP; t += 8) {
    const { fish, line } = pose(t),
      [x, y] = mouth(fish);
    if (!fish.up || y > WATER) {
      assert.ok(line.y2 <= WATER + 0.01, 'never drawn under water');
      continue;
    }
    seen++;
    assert.ok(Math.hypot(line.x2 - x, line.y2 - y) < 0.01, `at ${t}`);
  }
  assert.ok(seen > 100);
});
test('the line never jumps', () => {
  let last = pose(0).line;
  for (let t = 8; t <= LOOP * 2; t += 8) {
    const now = pose(t).line;
    assert.ok(Math.hypot(now.x2 - last.x2, now.y2 - last.y2) < 14, `jumped at ${t}`);
    last = now;
  }
});
test('the fish is under water when it appears and when it goes', () => {
  for (let t = 8; t < LOOP; t += 8)
    if (pose(t).fish.up !== pose(t - 8).fish.up) {
      const f = pose(t).fish.up ? pose(t).fish : pose(t - 8).fish;
      assert.ok(mouth(f)[1] > WATER, `mouth showing at ${t}`);
    }
});
test('the mouth never goes behind the net', () => {
  for (let t = 0; t < LOOP; t += 8) {
    const { x2, y2 } = pose(t).line;
    assert.ok(x2 > 1050 || y2 < 405, `at ${t}`);
  }
});
