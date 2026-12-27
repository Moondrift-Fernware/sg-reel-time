import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document ??= { querySelector: () => null };
const { handsAt } = await import('../public/brand.js');
test('the reel clock shows Singapore time', () => {
  assert.deepEqual(handsAt(Date.parse('2026-12-27T15:00:00+08:00')), { hour: 90, min: 0 });
  assert.deepEqual(handsAt(Date.parse('2026-12-27T00:30:00+08:00')), { hour: 15, min: 180 });
});
test('the logo file and the title in the page are the same drawing', () => {
  const P = new URL('../public/', import.meta.url),
    logo = fs.readFileSync(new URL('logo.svg', P), 'utf8').trim();
  assert.ok(fs.readFileSync(new URL('index.html', P), 'utf8').includes(logo));
  assert.match(logo, /aria-label="SG Reel-Time"/);
});
