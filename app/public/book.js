// Snap a fish, keep a book.
import { $, el } from './ui/dom.js';
import { snap } from './book/capture.js';
import { paint } from './book/router.js';
import { load, session } from './book/session.js';

for (const id of ['#cam', '#pic'])
  $(id).onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) snap(f, id === '#cam');
  };
$('#shoot').onclick = () => $('#cam').click();
$('#snap').addEventListener('close', () => {
  session.draft = null;
});
addEventListener('hashchange', () => {
  paint();
  scrollTo(0, 0);
});
paint();
session.fishes = await fetch('/fishes.json')
  .then((r) => r.json())
  .catch(() => []);
session.bySci = new Map(session.fishes.map((f) => [f.sci, f]));
$('#allfish').append(...session.fishes.map((f) => el('option', { value: f.name, label: f.sci })));
await load().catch(() => {});
paint();
