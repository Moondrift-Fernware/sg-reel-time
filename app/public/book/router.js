// Shows the page named in the address, such as #book.
import { drawBook, drawMe, drawTop } from './pages.js';

const PAGES = { book: ['#p-book', drawBook], top: ['#p-top', drawTop], me: ['#p-me', drawMe] };
export function paint() {
  dispatchEvent(new Event('caught'));
  const h = location.hash.slice(1),
    k = PAGES[h] ? h : 'home';
  for (const m of document.querySelectorAll('body>main'))
    m.hidden = m.id !== (k === 'home' ? 'home' : PAGES[k][0].slice(1));
  for (const a of document.querySelectorAll('#tabs a')) {
    if (a.dataset.to === k) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.body.dataset.page = k;
  PAGES[k]?.[1]();
}
