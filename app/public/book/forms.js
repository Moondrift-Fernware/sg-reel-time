// Saving a catch, changing one, starting a book and opening one with its code.
import { landed } from '../brand.js';
import { $, el } from '../ui/dom.js';
import { play } from '../ui/sound.js';
import { art, shot } from './art.js';
import { facts, fields, fishPicker } from './fields.js';
import { api, code, keep, load, session } from './session.js';
import { gallery } from './pages.js';
import { paint } from './router.js';

export function form(d) {
  const pick = fishPicker(d),
    f = fields(d),
    err = el('p', { className: 'warn', role: 'alert' }),
    join = session.me ? null : joinBox(),
    save = el('button', { className: 'primary', textContent: 'Save to my book' });
  d.show = { guess: pick.show, spot: f.spot };
  const go = async (e) => {
    e.preventDefault();
    if (!d.fish) {
      err.textContent = 'Pick a fish, or choose Not sure.';
      play('no');
      return;
    }
    save.disabled = true;
    err.textContent = '';
    try {
      let fresh = false;
      if (!session.me) {
        const r = await api('POST', 'book/start', join.value());
        keep(r.code);
        await load();
        fresh = true;
      }
      const had = new Set(session.me.catches.map((c) => c.sci));
      session.me = await api('POST', 'book/catches', {
        ...facts(d),
        photo: d.url.split(',')[1],
        print: d.print,
        guess: d.guess,
      });
      saved(d, fresh, d.fish.sci && !had.has(d.fish.sci));
      session.draft = null;
      paint();
    } catch (x) {
      err.textContent = x.message;
      if (session.me && join) join.node.hidden = true;
    } finally {
      save.disabled = false;
    }
  };
  $('#snapbox').replaceChildren(
    el(
      'form',
      { onsubmit: go },
      el('img', { className: 'mainshot', src: d.url, alt: 'Your catch' }),
      pick.node,
      ...f.nodes,
      join?.node,
      err,
      save,
    ),
  );
}
export function joinBox() {
  const n = el('input', {
      maxLength: 20,
      required: true,
      placeholder: 'Not your real name',
      autocomplete: 'off',
    }),
    a = el('input', { type: 'checkbox', required: true }),
    s = el('input', { type: 'checkbox' });
  return {
    node: el(
      'fieldset',
      { className: 'join' },
      el('legend', { textContent: 'Start your book' }),
      el('label', {}, 'Nickname', n),
      el(
        'label',
        { className: 'tick' },
        a,
        el(
          'span',
          {},
          'I agree to the ',
          el('a', { href: '/terms', target: '_blank', textContent: 'terms and privacy notes' }),
          '.',
        ),
      ),
      el(
        'label',
        { className: 'tick' },
        s,
        el('span', { textContent: 'Show my nickname on the leaderboard.' }),
      ),
      el('button', {
        type: 'button',
        className: 'linkish',
        textContent: 'I already have a book',
        onclick: () => openBook(),
      }),
    ),
    value: () => ({ nickname: n.value, agree: a.checked, show: s.checked }),
  };
}
export const codeCard = () =>
  el(
    'div',
    { className: 'codecard' },
    el('b', { textContent: 'Your book code' }),
    el('code', { textContent: code() }),
    el('p', {
      className: 'soft',
      textContent:
        "Take a screenshot. It opens your book on another phone, or if this app's link changes. Anyone with it can open your book.",
    }),
    el('button', {
      type: 'button',
      textContent: 'Copy code',
      onclick: async (e) => {
        const b = e.target;
        try {
          await navigator.clipboard.writeText(code());
          b.textContent = 'Copied';
        } catch {
          b.textContent = 'Press and hold the code to copy';
        }
      },
    }),
  );
export function saved(d, fresh, isNew) {
  play(isNew ? 'fanfare' : 'saved');
  $('#snapbox').replaceChildren(
    el(
      'div',
      { className: 'done' },
      landed(el('img', { className: 'stamp', src: d.url, alt: '' })),
      el('h2', { textContent: isNew ? 'New in your book!' : 'Saved!' }),
      el(
        'p',
        { className: 'gotname' },
        art(session.bySci.get(d.fish.sci)),
        el('b', { textContent: d.fish.name }),
      ),
      fresh ? codeCard() : null,
      el('button', {
        className: 'primary',
        type: 'button',
        textContent: 'See my book',
        onclick: () => {
          $('#snap').close();
          location.hash = 'book';
        },
      }),
      el('button', { type: 'button', textContent: 'Snap another', onclick: () => $('#cam').click() }),
      gallery(),
    ),
  );
}
export function openBook() {
  const i = el('input', {
      placeholder: 'xxxx-xxxx-xxxx-xxxx-xxxx',
      autocomplete: 'off',
      autocapitalize: 'none',
      spellcheck: false,
      ariaLabel: 'Book code',
      required: true,
    }),
    err = el('p', { className: 'warn', role: 'alert' }),
    d = session.draft;
  $('#snapbox').replaceChildren(
    el(
      'form',
      {
        onsubmit: async (e) => {
          e.preventDefault();
          const old = code();
          keep(i.value.trim());
          try {
            session.me = await api('GET', 'book');
            paint();
            if (d?.url) form(d);
            else {
              $('#snap').close();
              location.hash = 'book';
            }
          } catch (x) {
            keep(old);
            err.textContent = x.message;
          }
        },
      },
      el('h2', { textContent: 'Open my book' }),
      el('label', {}, 'Book code', i),
      err,
      el('button', { className: 'primary', textContent: 'Open' }),
    ),
  );
  if (!$('#snap').open) $('#snap').showModal();
}
export function editCatch(c) {
  const d = { ...c, fish: { sci: c.sci, name: c.name }, touched: { fish: true }, from: {} },
    pick = fishPicker(d),
    f = fields(d),
    err = el('p', { className: 'warn', role: 'alert' });
  let sureAt = 0;
  session.draft = null;
  pick.show({ ready: true, sure: true, guesses: c.sci ? [{ sci: c.sci, name: c.name }] : [] });
  pick.node.querySelector('.say').textContent = c.name;
  if (!c.sci && c.name !== 'Not sure') {
    pick.node.querySelector('input').value = c.name;
  }
  const again = el('button', {
    type: 'button',
    textContent: 'Delete this catch',
    onclick: async () => {
      if (Date.now() - sureAt > 6000) {
        sureAt = Date.now();
        again.textContent = 'Tap again to delete';
        return;
      }
      try {
        session.me = await api('DELETE', 'book/catches/' + c.id, {});
        $('#snap').close();
        paint();
      } catch (x) {
        err.textContent = x.message;
      }
    },
  });
  const im = shot(c, c.name);
  im.className = 'mainshot';
  $('#snapbox').replaceChildren(
    el(
      'form',
      {
        onsubmit: async (e) => {
          e.preventDefault();
          if (!d.fish) {
            err.textContent = 'Pick a fish, or choose Not sure.';
            return;
          }
          try {
            session.me = await api('PUT', 'book/catches/' + c.id, facts(d));
            $('#snap').close();
            paint();
          } catch (x) {
            err.textContent = x.message;
          }
        },
      },
      im,
      pick.node,
      ...f.nodes,
      err,
      el('button', { className: 'primary', textContent: 'Save changes' }),
      again,
    ),
  );
  $('#snap').showModal();
}
