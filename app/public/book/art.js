// Pictures of fish: the drawn one for its shape, or your own photo.
import { el } from '../ui/dom.js';
import { code } from './session.js';

const SHAPES = [
  'fish',
  'tuna',
  'deep',
  'long',
  'eel',
  'flat',
  'puff',
  'cat',
  'goby',
  'ray',
  'shark',
  'horse',
];

export const art = (shape, cls = '') =>
  el('img', {
    className: `art ${cls}`,
    src: `art/fish-${SHAPES.includes(shape) ? shape : 'fish'}.webp`,
    alt: '',
    loading: 'lazy',
  });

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
