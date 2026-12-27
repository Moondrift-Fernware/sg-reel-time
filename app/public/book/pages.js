// The Book, Leaders and Me pages.
import { $, el } from '../ui/dom.js';
import { play } from '../ui/sound.js';
import { album } from '../forecast/numbers.js';
import { art, photoOf, shot, urls } from './art.js';
import { codeCard, editCatch, openBook } from './forms.js';
import { googleButton, signOut } from './google.js';
import { tour } from '../ui/tour.js';
import { api, keep, session } from './session.js';
import { nice, place } from './words.js';
import { flipbook } from './flipbook.js';
import { bind, findPage, layOut, leafOf } from './layout.js';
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
let book = null, // the bound book on screen
  met = false; // it starts closed, once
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
  book?.close();
  book = null;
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
    view === 'log' && session.me
      ? drawLog(mine)
      : el('section', { className: 'journal', ariaLabel: 'Fish collection' }),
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
  const journal = box.querySelector('.journal');
  if (journal) fillJournal(journal, chapters, first, mine);
}
let watching = null;
function fillJournal(box, chapters, first, mine) {
  watching?.disconnect();
  if (!session.fishes.length)
    return box.append(el('p', { className: 'opening', textContent: 'Opening the book\u2026' }));
  const leaves = bind(chapters),
    count = leaves.length - 2,
    slot = (f) => {
      const c = first.get(f.sci),
        shots = c ? album(mine, f.sci) : [],
        n = shots.length;
      return el(
        'button',
        {
          type: 'button',
          className: `slot${c ? ' got' : ''}`,
          ariaLabel: `${f.name}, ${c ? 'caught' : 'not caught yet'}`,
          onclick: () => fishInfo(f, c),
        },
        c ? photoOf(shots[0], f) : art(f),
        el('span', { textContent: f.name }),
        n > 1 ? el('i', { textContent: `x${n}` }) : null,
      );
    },
    leaf = (l, i) => {
      if (l.cover) {
        const c = el(
          'div',
          { className: `page cover ${l.cover}` },
          el(
            'div',
            { className: 'plate' },
            l.cover === 'front' ? art(session.bySci.get(chapters[0].chapter.icon)) : null,
            el('b', { textContent: l.cover === 'front' ? 'Fish of Singapore' : 'SG Reel-Time' }),
            l.cover === 'front'
              ? el('span', { textContent: session.me ? `${session.me.nickname}'s book` : 'My fish book' })
              : null,
          ),
        );
        c.dataset.density = 'hard';
        c.onclick = () => (play('flip'), book.step(l.cover === 'front' ? 1 : -1));
        return c;
      }
      const { chapter, got, count } = chapters[l.chapter],
        page = el(
          'div',
          { className: 'page' },
          el(
            'div',
            { className: 'in' },
            el(
              'header',
              {},
              el('h3', { textContent: l.spare ? 'Fishing notes' : chapter.name }),
              l.spare ? null : el('small', { textContent: `${got} of ${count}` }),
            ),
            l.spare
              ? el('div', { className: 'ruled' })
              : el('div', { className: 'slots' }, ...l.fishes.map(slot)),
            el('small', { className: 'folio', textContent: i }),
          ),
        );
      page.style.setProperty('--chapter', chapter.color);
      return page;
    },
    tabs = chapters.map((c, i) => {
      const b = el(
        'button',
        {
          type: 'button',
          className: 'chapter',
          ariaLabel: c.chapter.name,
          onclick: () => {
            open.chapter = i;
            open.page = 0;
            const to = leafOf(leaves, open);
            book.go(to);
            if (visible(book.at()).includes(to)) show(book.at());
          },
        },
        art(session.bySci.get(c.chapter.icon)),
        el('span', { textContent: c.chapter.short }),
      );
      b.style.setProperty('--tab', c.chapter.color);
      return b;
    }),
    strip = el('div', { className: 'chapters', role: 'group', ariaLabel: 'Chapters' }, ...tabs),
    paper = el('div', { className: 'paper' }),
    bound = el(
      'div',
      { className: 'bound' },
      el('i', { className: 'edges' }),
      paper,
      el('i', { className: 'ribbon' }),
    ),
    arrow = (n, label, sign) =>
      el('button', {
        type: 'button',
        className: 'leaf',
        ariaLabel: label,
        textContent: sign,
        onclick: () => book.step(n),
      }),
    back = arrow(-1, 'Page before', '\u2039'),
    next = arrow(1, 'Next page', '\u203a'),
    where = el('span', { role: 'status' }),
    visible = (at) => (book?.wide && at > 0 && at < leaves.length - 1 ? [at, at + 1] : [at]);
  function show(at, smooth = true) {
    const seen = visible(at).map((n) => leaves[n]);
    // two facing pages can belong to two chapters: keep the one that was asked for
    const here =
      seen.find((l) => l.fishes && l.chapter === open.chapter && l.page === open.page) ??
      seen.find((l) => l.chapter === open.chapter && l.fishes) ??
      seen.find((l) => l.fishes);
    if (here) Object.assign(open, { chapter: here.chapter, page: here.page });
    bound.classList.toggle('shut', at === 0);
    bound.classList.toggle('done', at === leaves.length - 1);
    back.disabled = at === 0;
    next.disabled = at === leaves.length - 1;
    where.textContent =
      at === 0
        ? 'Front cover'
        : next.disabled
          ? 'Back cover'
          : `Page${book.wide ? 's' : ''} ${visible(at).join(' and ')} of ${count}`;
    tabs.forEach((t, i) => (t.ariaPressed = String(!seen[0].cover && i === open.chapter)));
    const t = tabs[open.chapter];
    strip.scrollTo({
      left: t.offsetLeft - strip.clientWidth / 2 + t.offsetWidth / 2,
      behavior: smooth ? 'smooth' : 'instant',
    });
  }
  box.replaceChildren(strip, bound, el('footer', {}, back, where, next));
  const target = Math.max(1, leafOf(leaves, open)),
    opens = !met && !matchMedia('(prefers-reduced-motion: reduce)').matches,
    build = (start) => {
      book?.close();
      paper.replaceChildren();
      const mineBook = flipbook(paper, leaves.map(leaf), {
        start,
        turned: (at) => show(at),
        sound: () => play('flip'),
      });
      book = mineBook;
      bound.classList.toggle('spread', book.wide);
      show(book.at(), false);
      return mineBook;
    };
  const now = build(opens ? 0 : target);
  met = true;
  if (opens)
    setTimeout(() => {
      if (book === now && book.at() === 0) book.go(target);
    }, 650);
  let width = box.offsetWidth; // the frame's, because the paper's own width depends on the build
  watching = new ResizeObserver(() => {
    if (!box.offsetWidth || Math.abs(box.offsetWidth - width) < 2) return;
    width = box.offsetWidth;
    build(Math.max(1, leafOf(leaves, open)));
  });
  watching.observe(box);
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
      3: 'Often logged in Singapore',
      2: 'Sometimes logged in Singapore',
      1: 'Rarely logged in Singapore',
    }[f.book],
    row = (name, text) => (text ? [el('dt', { textContent: name }), el('dd', { textContent: text })] : []),
    photos = album(session.me?.catches ?? [], f.sci);
  session.draft = null;
  $('#snapbox').replaceChildren(
    el(
      'article',
      { className: `fishpage${c ? ' got' : ''}` },
      photos.length ? gallerySwipe(photos, f) : el('div', { className: 'tank' }, art(f, 'bigart')),
      el('div', { className: 'named' }, el('h2', { textContent: f.name }), photos.length ? art(f) : null),
      f.care ? el('p', { className: 'warn', textContent: `${f.care}. Handle with care.` }) : null,
      el(
        'details',
        {},
        el('summary', { textContent: 'More details' }),
        el(
          'dl',
          {},
          ...row('Scientific name', f.sci),
          ...row('Family', f.group),
          ...row('How often', often),
          ...row('First found', c && `${nice(c.date)}${place(c.spot) ? ` at ${place(c.spot)}` : ''}`),
        ),
      ),
    ),
  );
  $('#snap').showModal();
}
// All your photos of one kind of fish, one at a time. Swipe, or use the arrows.
function gallerySwipe(photos, f) {
  const n = photos.length,
    count = el('b', { className: 'count', role: 'status' }),
    facts = el('p', { className: 'shotfacts' }),
    edit = el('button', { type: 'button', className: 'linkish', textContent: 'Edit this catch' }),
    strip = el(
      'div',
      { className: 'shots', tabIndex: n > 1 ? 0 : -1, ariaLabel: `Your photos of ${f.name}`, role: 'group' },
      ...photos.map((c, i) => shot(c, `Your ${f.name}, photo ${i + 1} of ${n}`)),
    ),
    at = () => Math.max(0, Math.min(n - 1, Math.round(strip.scrollLeft / (strip.clientWidth || 1)))),
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
    go = (d) =>
      strip.scrollTo({ left: (at() + d) * strip.clientWidth, behavior: calm ? 'instant' : 'smooth' }),
    arrow = (d, label, sign) =>
      el('button', {
        type: 'button',
        className: `side ${d < 0 ? 'l' : 'r'}`,
        ariaLabel: label,
        textContent: sign,
        onclick: () => go(d),
      }),
    [prev, next] = [arrow(-1, 'Newer photo', '\u2039'), arrow(1, 'Older photo', '\u203a')];
  let shown = -1;
  const tell = () => {
    const i = at(),
      c = photos[i];
    if (i === shown) return;
    shown = i;
    count.textContent = `${i + 1} of ${n}`;
    facts.textContent = [nice(c.date), c.time, place(c.spot), c.length && `${c.length} cm`, c.bait]
      .filter(Boolean)
      .join(', ');
    edit.onclick = () => editCatch(c);
    prev.disabled = i === 0;
    next.disabled = i === n - 1;
  };
  strip.onscroll = tell;
  tell();
  return el(
    'div',
    { className: 'album' },
    el('div', { className: 'frame' }, strip, ...(n > 1 ? [prev, next, count] : [])),
    facts,
    el('div', { className: 'two' }, snapButton('Add a photo'), edit),
  );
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
      el('button', { type: 'button', textContent: 'How it works', onclick: () => tour() }),
      el('a', { href: '/terms', textContent: 'Terms and privacy' }),
    );
  if (!session.me)
    return box.replaceChildren(
      el(
        'section',
        { className: 'card' },
        el('h2', { textContent: 'Get your angler passport' }),
        el('p', {
          textContent: 'Your catches save by themselves. Sign in to see them on any phone.',
        }),
        googleButton(),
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
      ...(session.me.google
        ? [
            el('p', { textContent: 'Signed in with Google. Everything saves by itself.' }),
            el('button', {
              type: 'button',
              textContent: 'Sign out',
              onclick: () => signOut().catch((e) => (msg.textContent = e.message)),
            }),
          ]
        : [el('p', { textContent: 'Sign in so you never lose your book.' }), googleButton()]),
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
