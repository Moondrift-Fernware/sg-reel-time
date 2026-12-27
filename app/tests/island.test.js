import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bind, findPage, layOut, leafOf } from '../public/book/layout.js';
import { SOUNDS, soundFor } from '../public/ui/sound.js';
import { skyAt } from '../public/ui/sky.js';
import { onMap, COAST } from '../public/forecast/island-map.js';
import { SPOTS } from '../public/config.js';

const fishes = JSON.parse(fs.readFileSync(new URL('../public/fishes.json', import.meta.url), 'utf8'));

test('the book has every fish once, 12 to a page at most', () => {
  const chapters = layOut(fishes, new Set()),
    all = chapters.flatMap((c) => c.pages.flat());
  assert.equal(all.length, fishes.filter((f) => f.book).length);
  assert.equal(new Set(all.map((f) => f.sci)).size, all.length);
  for (const p of chapters.flatMap((c) => c.pages)) assert.ok(p.length > 0 && p.length <= 12);
});
test('catching a fish never moves the others, and an unusual catch gets a place', () => {
  const before = layOut(fishes, new Set()),
    usual = before[0].pages[0][3],
    rare = fishes.find((f) => !f.book);
  const places = (chapters) => chapters.map((c) => c.pages);
  assert.deepEqual(places(layOut(fishes, new Set([usual.sci]))), places(before));
  const after = layOut(fishes, new Set([rare.sci])).flatMap((c) => c.pages.flat());
  assert.ok(after.some((f) => f.sci === rare.sci));
});
test('the book can open at the page of the fish just caught', () => {
  const chapters = layOut(fishes, new Set(['Lutjanus johnii'])),
    at = findPage(chapters, 'Lutjanus johnii');
  assert.ok(chapters[at.chapter].pages[at.page].some((f) => f.sci === 'Lutjanus johnii'));
  assert.equal(findPage(chapters, 'Not a fish'), null);
});
test('sounds are short, quiet enough and can be heard', () => {
  for (const [name, notes] of Object.entries(SOUNDS))
    for (const [hz, at, long, loud] of notes) {
      assert.ok(hz >= 90 && hz <= 5000, name);
      assert.ok(at + long <= 1.6, name);
      assert.ok(loud > 0 && loud <= 1, name);
    }
});
test('every button picks a sound that exists', () => {
  const button = (matches) => ({
    closest: () => null,
    matches: (s) => s.split(', ').some((x) => matches.includes(x)),
  });
  for (const m of [[], ['#tabs a'], ['#shoot'], ['.x'], ['summary'], ['.leaf'], ['.day'], ['.slot']])
    assert.ok(SOUNDS[soundFor(button(m))], String(m));
});
test('the sky follows Singapore time, not the phone', () => {
  const at = (h) => skyAt(Date.parse(`2026-12-27T${h}:00+08:00`));
  assert.equal(at('02:00'), 'night');
  assert.equal(at('07:00'), 'dawn');
  assert.equal(at('12:00'), 'day');
  assert.equal(at('18:45'), 'dusk');
  assert.equal(at('21:00'), 'night');
});
test('every spot sits inside the drawn map, close to the drawn shore', () => {
  for (const s of SPOTS) {
    const p = onMap(s.lng, s.lat);
    assert.ok(p.x > 10 && p.x < 330 && p.y > 10 && p.y < 190, s.name);
    const near = Math.min(...COAST.map(([lng, lat]) => Math.hypot(lng - s.lng, lat - s.lat)));
    assert.ok(near < 0.035, `${s.name} is ${near} degrees from the shore`);
  }
});
test('the book runs from cover to cover, and facing pages always pair up', () => {
  const chapters = layOut(fishes, new Set()),
    leaves = bind(chapters);
  assert.equal(leaves[0].cover, 'front');
  assert.equal(leaves.at(-1).cover, 'back');
  assert.equal(leaves.length % 2, 0);
  assert.deepEqual(
    leaves.filter((l) => l.fishes).map((l) => l.fishes),
    chapters.flatMap((c) => c.pages),
  );
  for (const [i] of chapters.entries())
    assert.equal(leaves[leafOf(leaves, { chapter: i, page: 0 })].chapter, i);
});
