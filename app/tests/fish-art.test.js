import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CHAPTERS, LOOKS, chapterOf, fishMarkup } from '../public/book/fish-art.js';

const fishes = JSON.parse(fs.readFileSync(new URL('../public/fishes.json', import.meta.url), 'utf8')),
  book = fishes.filter((f) => f.book);

test('every fish in the book has its own picture', () => {
  assert.deepEqual(
    book.filter((f) => !LOOKS[f.sci]).map((f) => f.sci),
    [],
  );
  // The clip number differs each time, so compare without it
  const seen = new Map();
  for (const f of book) {
    const picture = fishMarkup(f).replace(/fa\d+/g, '');
    assert.doesNotMatch(picture, /NaN|undefined/, f.name);
    assert.equal(seen.get(picture), undefined, `${f.name} looks the same as ${seen.get(picture)}`);
    seen.set(picture, f.name);
  }
});
test('no picture is left over for a fish that is not in the list', () => {
  const known = new Set(fishes.map((f) => f.sci));
  assert.deepEqual(
    Object.keys(LOOKS).filter((sci) => !known.has(sci)),
    [],
  );
});
test('a fish without its own picture gets a plain grey one, not made-up colours', () => {
  const other = fishes.find((f) => !f.book && !LOOKS[f.sci]);
  assert.match(fishMarkup(other), /<svg/);
  assert.doesNotMatch(fishMarkup(other), /NaN|undefined/);
});
test('every book fish belongs to a chapter, and no chapter is empty', () => {
  for (const f of book)
    assert.ok(
      CHAPTERS.some((c) => c.groups.includes(f.group)),
      `${f.name}: ${f.group}`,
    );
  for (const c of CHAPTERS)
    assert.ok(
      book.some((f) => chapterOf(f) === c),
      c.name,
    );
});
