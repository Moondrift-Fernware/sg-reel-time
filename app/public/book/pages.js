// The Book, Leaders and Me pages.
import { $, el } from '../ui/dom.js';
import { art, shot, urls } from './art.js';
import { codeCard, editCatch, openBook } from './forms.js';
import { api, keep, session } from './session.js';
import { nice, place } from './words.js';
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
export function drawBook() {
  const box = $('#p-book'),
    mine = session.me?.catches ?? [],
    first = new Map();
  for (const c of [...mine].reverse()) if (c.sci) first.set(c.sci, c);
  const pages = session.fishes.filter((f) => f.book || first.has(f.sci)),
    got = pages.filter((f) => first.has(f.sci)).length,
    times = (s) => mine.filter((c) => c.sci === s).length;
  const tab = (k, t) =>
      el('button', {
        type: 'button',
        textContent: t,
        ariaPressed: String(view === k),
        onclick: () => {
          view = k;
          drawBook();
        },
      }),
    groups = Map.groupBy(
      pages.sort((a, b) => first.has(b.sci) - first.has(a.sci) || (b.book ?? 0) - (a.book ?? 0)),
      (f) => f.group ?? 'Other fish',
    );
  const cell = (f) => {
    const c = first.get(f.sci),
      n = times(f.sci);
    return el(
      'button',
      { type: 'button', className: `page${c ? ' got' : ''}`, onclick: () => fishInfo(f, c) },
      c ? shot(c) : art(f.shape),
      el('span', { textContent: f.name }),
      n > 1 ? el('i', { textContent: `x${n}` }) : null,
    );
  };
  box.replaceChildren(
    el(
      'section',
      { className: 'card bookhead' },
      el('h2', { textContent: session.me ? `${session.me.nickname}'s fish book` : 'Your fish book' }),
      el('p', {
        textContent: session.me
          ? `${got} of ${pages.length} fish found, ${mine.length} catch${mine.length === 1 ? '' : 'es'} logged.`
          : 'Snap a fish and its page fills in with your photo.',
      }),
      el('progress', { max: pages.length || 1, value: got, ariaLabel: 'Fish found' }),
      session.me
        ? el('div', { className: 'free two' }, tab('fish', 'Collection'), tab('log', 'My log'))
        : el(
            'div',
            { className: 'two' },
            snapButton('Snap a fish'),
            el('button', {
              type: 'button',
              textContent: 'I have a code',
              onclick: () => {
                session.draft = null;
                openBook();
              },
            }),
          ),
      gallery(),
    ),
    ...(view === 'log' && session.me
      ? [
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
                                textContent: [c.length && `${c.length} cm`, c.bait]
                                  .filter(Boolean)
                                  .join(', '),
                              })
                            : null,
                        ),
                      ),
                    ),
                  ),
                )
              : el('p', { textContent: 'No catches yet. Tap the camera to add your first.' }),
          ),
        ]
      : [...groups]
          .sort(
            (a, b) =>
              b[1].filter((f) => first.has(f.sci)).length - a[1].filter((f) => first.has(f.sci)).length ||
              b[1].reduce((s, f) => s + (f.book ?? 0), 0) - a[1].reduce((s, f) => s + (f.book ?? 0), 0),
          )
          .map(([g, l]) =>
            el(
              'section',
              { className: 'card family' },
              el(
                'h3',
                {},
                g,
                el('small', { textContent: ` ${l.filter((f) => first.has(f.sci)).length}/${l.length}` }),
              ),
              el('div', { className: 'pages' }, ...l.map(cell)),
            ),
          )),
  );
}
export function fishInfo(f, c) {
  const often = {
    3: 'Often logged by anglers in Singapore.',
    2: 'Sometimes logged by anglers in Singapore.',
    1: 'Rarely logged by anglers in Singapore.',
  }[f.book];
  let im = art(f.shape, 'bigart');
  if (c) {
    im = shot(c, f.name);
    im.className = 'mainshot';
  }
  session.draft = null;
  $('#snapbox').replaceChildren(
    im,
    el('h2', { textContent: f.name }),
    el('p', { className: 'soft', textContent: f.sci }),
    ...[
      often,
      f.care && `${f.care}. Handle with care.`,
      c
        ? `First found ${nice(c.date)}${place(c.spot) ? ` at ${place(c.spot)}` : ''}.`
        : 'Not in your book yet.',
    ]
      .filter(Boolean)
      .map((textContent) => el('p', { textContent })),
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
        el('h2', { textContent: 'My book' }),
        el('p', {
          textContent: 'You start a book when you save your first catch. No email or phone number needed.',
        }),
        snapButton('Snap a fish'),
        el('button', {
          type: 'button',
          textContent: 'I have a code',
          onclick: () => {
            session.draft = null;
            openBook();
          },
        }),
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
      { className: 'card' },
      el('h2', { textContent: session.me.nickname }),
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
