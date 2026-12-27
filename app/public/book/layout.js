// How the book is laid out: chapters, then pages of 12. A fish keeps its place whether or not it has been caught.
import { CHAPTERS, chapterOf } from './fish-art.js';

export const PER_PAGE = 12;
export function layOut(fishes, found) {
  const usual = (a, b) => (b.book ?? 0) - (a.book ?? 0) || a.name.localeCompare(b.name);
  return CHAPTERS.map((chapter) => {
    const list = fishes.filter((f) => (f.book || found.has(f.sci)) && chapterOf(f) === chapter).sort(usual),
      pages = [];
    for (let i = 0; i < list.length; i += PER_PAGE) pages.push(list.slice(i, i + PER_PAGE));
    return { chapter, pages, count: list.length, got: list.filter((f) => found.has(f.sci)).length };
  });
}
export function findPage(chapters, sci) {
  for (const [chapter, { pages }] of chapters.entries()) {
    const page = pages.findIndex((p) => p.some((f) => f.sci === sci));
    if (page >= 0) return { chapter, page };
  }
  return null;
}
/** Every leaf of the bound book in order: front cover, the fish pages, a spare page if needed, back cover. */
export function bind(chapters) {
  const inside = chapters.flatMap((c, chapter) =>
    c.pages.map((fishes, page) => ({ chapter, page, fishes, of: c.pages.length })),
  );
  if (inside.length % 2) inside.push({ chapter: chapters.length - 1, spare: true });
  return [{ cover: 'front', chapter: 0 }, ...inside, { cover: 'back', chapter: chapters.length - 1 }];
}
export const leafOf = (leaves, { chapter, page }) =>
  leaves.findIndex((l) => l.fishes && l.chapter === chapter && l.page === page);
