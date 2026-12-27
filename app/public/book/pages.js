// The Book, Leaders and Me pages.
import { $, el } from '../ui/dom.js';
import { play } from '../ui/sound.js';
import { art, shot, urls } from './art.js';
import { codeCard, editCatch, openBook } from './forms.js';
import { api, keep, session } from './session.js';
import { nice, place } from './words.js';
import { findPage, layOut } from './layout.js';
import { paint } from './router.js';

let view = 'fish';
export const gallery = () =>
  el('button', {
    className: 'linkish',
    type: 'button',
    textContent: 'Choose from gallery',
    onclick: () => $('#pic').click(),
  });
export const snapButton = (t) =>
  el('button', { className: 'primary', type: 'button', textContent: t, onclick: () => $('#cam').click() });
// Where the journal is open: which chapter, and which page of it
const open = { chapter: 0, page: 0 };
let shown = null; // the newest catch the book has opened at
const code = () =>
  el('button', {
    type: 'button',
    textContent: 'I have a code',
    onclick: () => {
      session.draft = null;
      openBook();
    },
  });
const firsts = () => {
  const first = new Map();
  for (const c of [...(session.me?.catches ?? [])].reverse()) if (c.sci) first.set(c.sci, c);
  return first;
};
export function drawBook() {
  const box = $('#p-book'),
    mine = session.me?.catches ?? [],
    first = firsts(),
    chapters = layOut(session.fishes, new Set(first.keys())),
    total = chapters.reduce((s, c) => s + c.count, 0),
    got = first.size;
  const newest = mine.reduce((a, c) => (c.sci && c.id > (a?.id ?? 0) ? c : a), null);
  if (newest && newest.id !== shown && total) {
    shown = newest.id;
    Object.assign(open, findPage(chapters, newest.sci));
  }
  const tab = (k, t) =>
    el('button', {
      type: 'button',
      textContent: t,
      ariaPressed: String(view === k),
      onclick: () => {
        view = k;
        drawBook();
      },
    });
  box.replaceChildren(
    el(
      'section',
      { className: 'bookhead' },
      el(
        'div',
        { className: 'title' },
        el('h2', { textContent: session.me ? `${session.me.nickname}'s fish book` : 'Your fish book' }),
        el('p', { className: 'tally' }, el('b', { textContent: got }), ` of ${total} found`),
      ),
      el('progress', { max: total || 1, value: got, ariaLabel: 'Fish found' }),
      session.me
        ? el('div', { className: 'free two' }, tab('fish', 'Collection'), tab('log', 'My log'))
        : el('p', { textContent: 'Snap a fish and its faded picture gets coloured in.' }),
    ),
    view === 'log' && session.me ? drawLog(mine) : drawJournal(chapters, first, mine),
    el(
      'section',
      { className: 'bookfoot' },
      session.me ? null : el('div', { className: 'two' }, snapButton('Snap a fish'), code()),
      gallery(),
      el('p', {
        className: 'soft',
        textContent: "The drawings are simple cartoons, so don't use them to tell if a fish is safe.",
      }),
    ),
  );
}
function drawJournal(chapters, first, mine) {
  const book = el('section', { className: 'journal', ariaLabel: 'Fish collection' });
  const leaf = (way = '') => {
    const { chapter, pages, count, got } = chapters[open.chapter];
    open.page = Math.min(open.page, pages.length - 1);
    const go = (n) => {
      // past the last page of a chapter comes the next chapter
      if (pages[open.page + n]) open.page += n;
      else {
        open.chapter = (open.chapter + n + chapters.length) % chapters.length;
        open.page = n > 0 ? 0 : chapters[open.chapter].pages.length - 1;
      }
      leaf(n > 0 ? 'next' : 'back');
    };
    const slot = (f) => {
      const c = first.get(f.sci),
        n = c ? mine.filter((x) => x.sci === f.sci).length : 0;
      return el(
        'button',
        {
          type: 'button',
          className: `slot${c ? ' got' : ''}`,
          ariaLabel: `${f.name}, ${c ? 'caught' : 'not caught yet'}`,
          onclick: () => fishInfo(f, c),
        },
        art(f),
        el('span', { textContent: f.name }),
        n > 1 ? el('i', { textContent: `x${n}` }) : null,
      );
    };
    const page = el(
      'div',
      { className: `sheet ${way}` },
      el(
        'header',
        {},
        el('h3', { textContent: chapter.name }),
        el('small', { textContent: `${got} of ${count}` }),
      ),
      el('div', { className: 'slots' }, ...pages[open.page].map(slot)),
      el(
        'footer',
        {},
        el('button', {
          type: 'button',
          className: 'leaf',
          ariaLabel: 'Page before',
          textContent: '\u2039',
          onclick: () => go(-1),
        }),
        el('span', { role: 'status', textContent: `Page ${open.page + 1} of ${pages.length}` }),
        el('button', {
          type: 'button',
          className: 'leaf',
          ariaLabel: 'Next page',
          textContent: '\u203a',
          onclick: () => go(1),
        }),
      ),
    );
    // swipe to turn
    let from = null;
    page.onpointerdown = (e) => (from = [e.clientX, e.clientY]);
    page.onpointerup = (e) => {
      if (!from) return;
      const [dx, dy] = [e.clientX - from[0], e.clientY - from[1]];
      from = null;
      if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      play('flip');
      go(dx < 0 ? 1 : -1);
    };
    page.onpointercancel = () => (from = null);
    book.style.setProperty('--chapter', chapter.color);
    const kept = book.querySelector('.chapters')?.scrollLeft ?? 0;
    book.replaceChildren(
      el(
        'div',
        { className: 'chapters', role: 'group', ariaLabel: 'Chapters' },
        ...chapters.map((c, i) => {
          const b = el(
            'button',
            {
              type: 'button',
              className: 'chapter',
              ariaPressed: String(i === open.chapter),
              ariaLabel: c.chapter.name,
              onclick: () => {
                const forward = i > open.chapter;
                open.chapter = i;
                open.page = 0;
                leaf(forward ? 'next' : 'back');
              },
            },
            art(session.bySci.get(c.chapter.icon)),
            el('span', { textContent: c.chapter.short }),
          );
          b.style.setProperty('--tab', c.chapter.color);
          return b;
        }),
      ),
      page,
    );
    const strip = book.querySelector('.chapters');
    strip.scrollLeft = kept;
    const chosen = strip.querySelector('[aria-pressed=true]');
    const middle = () => chosen.offsetLeft - strip.clientWidth / 2 + chosen.offsetWidth / 2;
    if (way) strip.scrollTo({ left: middle(), behavior: 'smooth' });
    else requestAnimationFrame(() => (strip.scrollLeft = middle())); // once it is on the page
  };
  if (session.fishes.length) leaf();
  else book.append(el('p', { className: 'sheet', textContent: 'Opening the book\u2026' }));
  return book;
}
const drawLog = (mine) =>
  el(
    'section',
    { className: 'card' },
    mine.length
      ? el(
          'ol',
          { className: 'log' },
          ...mine.map((c) =>
            el(
              'li',
              {},
              el(
                'button',
                { type: 'button', onclick: () => editCatch(c) },
                shot(c),
                el(
                  'span',
                  {},
                  el('b', { textContent: c.name }),
                  el('small', {
                    textContent: [nice(c.date), c.time, place(c.spot)].filter(Boolean).join(', '),
                  }),
                  c.length || c.bait
                    ? el('small', {
                        textContent: [c.length && `${c.length} cm`, c.bait].filter(Boolean).join(', '),
                      })
                    : null,
                ),
              ),
            ),
          ),
        )
      : el('p', { textContent: 'No catches yet. Tap the camera to add your first.' }),
  );
export function fishInfo(f, c) {
  const often = {
      3: 'Often logged by anglers in Singapore',
      2: 'Sometimes logged by anglers in Singapore',
      1: 'Rarely logged by anglers in Singapore',
    }[f.book],
    row = (name, text, cls = '') =>
      text ? [el('dt', { textContent: name }), el('dd', { className: cls, textContent: text })] : [],
    photos = (session.me?.catches ?? []).filter((x) => x.sci === f.sci).slice(0, 3);
  session.draft = null;
  $('#snapbox').replaceChildren(
    el(
      'article',
      { className: `fishpage${c ? ' got' : ''}` },
      el(
        'div',
        { className: 'tank' },
        art(f, 'bigart'),
        c ? el('b', { className: 'seal', textContent: 'Caught' }) : null,
      ),
      el('h2', { textContent: f.name }),
      el('p', { className: 'soft latin', textContent: f.sci }),
      el(
        'dl',
        {},
        ...row('How often', often),
        ...row('Family', f.group),
        ...row('Careful', f.care && `${f.care}. Handle with care.`, 'warn'),
        ...row(
          'First found',
          c ? `${nice(c.date)}${place(c.spot) ? ` at ${place(c.spot)}` : ''}` : 'Not in your book yet',
        ),
      ),
      photos.length
        ? el(
            'div',
            { className: 'polaroids' },
            ...photos.map((x) =>
              el('figure', {}, shot(x, `Your ${f.name}`), el('figcaption', { textContent: nice(x.date) })),
            ),
          )
        : null,
    ),
  );
  $('#snap').showModal();
}
let span = 'month';
export async function drawTop() {
  const box = $('#p-top');
  let r;
  try {
    r = await api('GET', 'board');
  } catch (e) {
    return box.replaceChildren(
      el(
        'section',
        { className: 'card' },
        el('h2', { textContent: 'Leaderboard' }),
        el('p', { textContent: e.message }),
      ),
    );
  }
  const l = r[span],
    tab = (k, t) =>
      el('button', {
        type: 'button',
        textContent: t,
        ariaPressed: String(span === k),
        onclick: () => {
          span = k;
          drawTop();
        },
      });
  box.replaceChildren(
    el(
      'section',
      { className: 'card' },
      el('h2', { textContent: 'Leaderboard' }),
      el('div', { className: 'free two' }, tab('month', 'This month'), tab('all', 'All time')),
      l.length
        ? el(
            'ol',
            { className: 'ranks' },
            ...l.map((x, i) =>
              el(
                'li',
                {
                  className: `r${i + 1}${session.me?.show && x.nickname === session.me.nickname ? ' you' : ''}`,
                },
                el('i', { textContent: i + 1 }),
                el('b', { textContent: x.nickname }),
                el(
                  'span',
                  {},
                  el('b', { textContent: `${x.kinds} kind${x.kinds === 1 ? '' : 's'}` }),
                  el('small', { textContent: `${x.catches} catch${x.catches === 1 ? '' : 'es'}` }),
                ),
              ),
            ),
          )
        : el('p', { textContent: 'Nobody here yet. Snap a fish and take first place.' }),
      el('p', {
        className: 'soft',
        textContent:
          "Ranked by different kinds of fish, not how many you take home. Catches aren't checked, so it's just for fun.",
      }),
      session.me && !session.me.show
        ? el('button', {
            type: 'button',
            textContent: 'Show me on the leaderboard',
            onclick: async () => {
              session.me = await api('PUT', 'book', { show: true });
              drawTop();
              drawMe();
            },
          })
        : null,
    ),
  );
}
export function drawMe() {
  let sureAt = 0;
  const box = $('#p-me'),
    msg = el('p', { className: 'warn', role: 'status' }),
    about = el(
      'section',
      { className: 'card' },
      el('h2', { textContent: 'About' }),
      el('p', {
        textContent: 'A free hobby project for people who fish in Singapore. No ads, nothing for sale.',
      }),
      el('a', { href: '/terms', textContent: 'Terms and privacy' }),
    );
  if (!session.me)
    return box.replaceChildren(
      el(
        'section',
        { className: 'card' },
        el('h2', { textContent: 'Get your angler passport' }),
        el('p', {
          textContent: 'You start a book when you save your first catch. No email or phone number needed.',
        }),
        snapButton('Snap a fish'),
        code(),
      ),
      about,
    );
  const s = el('input', {
    type: 'checkbox',
    checked: session.me.show,
    onchange: async () => {
      try {
        session.me = await api('PUT', 'book', { show: s.checked });
        msg.textContent = '';
      } catch (e) {
        s.checked = session.me.show;
        msg.textContent = e.message;
      }
    },
  });
  const del = el('button', {
    type: 'button',
    textContent: 'Delete my book',
    onclick: async () => {
      if (Date.now() - sureAt > 6000) {
        sureAt = Date.now();
        del.textContent = 'Tap again to delete everything';
        return;
      }
      try {
        await api('DELETE', 'book', {});
        keep(null);
        session.me = null;
        urls.clear();
        paint();
      } catch (e) {
        msg.textContent = e.message;
      }
    },
  });
  box.replaceChildren(
    el(
      'section',
      { className: 'card passport' },
      el(
        'header',
        {},
        el('span', { className: 'face', ariaHidden: 'true' }),
        el(
          'div',
          {},
          el('small', { textContent: 'Angler passport' }),
          el('h2', { textContent: session.me.nickname }),
          el('p', {
            textContent: `${firsts().size} kind${firsts().size === 1 ? '' : 's'} of fish, ${session.me.catches.length} catch${session.me.catches.length === 1 ? '' : 'es'}`,
          }),
        ),
      ),
      el(
        'label',
        { className: 'tick' },
        s,
        el('span', { textContent: 'Show my nickname on the leaderboard' }),
      ),
      codeCard(),
      msg,
      del,
      el('p', {
        className: 'soft',
        textContent: "Deleting removes your photos and catches for good. We can't bring them back.",
      }),
    ),
    about,
  );
}
