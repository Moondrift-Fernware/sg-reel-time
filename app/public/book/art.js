// Pictures of fish: the drawn one, or your own photo.
import { el } from '../ui/dom.js';
import { fishMarkup } from './fish-art.js';
import { code } from './session.js';

// The drawn cartoon of a fish from fishes.json. Nothing for a fish that isn't on the list.
export function art(fish, cls = '') {
  if (!fish) return null;
  const t = document.createElement('template');
  t.innerHTML = fishMarkup(fish, cls);
  return t.content.firstChild;
}

export const urls = new Map();
export async function picture(id) {
  if (urls.has(id)) return urls.get(id);
  const p = fetch('/api/book/photo/' + id, { headers: { 'x-book': code() } })
    .then((r) => (r.ok ? r.blob() : Promise.reject()))
    .then((b) => URL.createObjectURL(b))
    .catch(() => {
      urls.delete(id);
      return '';
    });
  urls.set(id, p);
  return p;
}
export const shot = (c, alt = '') => {
  const i = el('img', { alt, loading: 'lazy' });
  picture(c.id).then((u) => {
    if (u) i.src = u;
  });
  return i;
};
