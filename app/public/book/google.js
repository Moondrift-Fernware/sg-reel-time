// "Continue with Google": opens your book on any phone. Google's script is only loaded when a button is shown.
import { GOOGLE_ID, canUseGoogle } from '../signin.js';
import { $, el } from '../ui/dom.js';
import { api, keep, load, session } from './session.js';
import { joinFields } from './join.js';
import { urls } from './art.js';
import { paint } from './router.js';

let ready = null,
  answer = () => {};
const loadGoogle = () =>
  (ready ??= new Promise((ok, no) => {
    const s = el('script', { src: 'https://accounts.google.com/gsi/client', async: true });
    s.onload = () => {
      google.accounts.id.initialize({ client_id: GOOGLE_ID, callback: (r) => answer(r.credential) });
      ok();
    };
    s.onerror = () => {
      s.remove();
      ready = null;
      no();
    };
    document.head.append(s);
  }));

const show = (...nodes) => {
  $('#snapbox').replaceChildren(...nodes);
  if (!$('#snap').open) $('#snap').showModal();
};
// Back to the photo they were saving, if there is one
const finish = (after) => {
  if (!session.draft?.url) $('#snap').close();
  paint();
  after();
};
const open = async (code) => {
  keep(code);
  urls.clear();
  await load();
};

// after: what to do once the book is open
export function googleButton(after = () => {}) {
  if (!canUseGoogle(location.origin)) return null;
  const err = el('p', { className: 'warn', role: 'alert' }),
    spot = el('div', { className: 'gbtn' });
  const signIn = async (credential) => {
    err.textContent = '';
    try {
      const r = await api('POST', 'book/google', { credential });
      if (r.other) return swap(credential, r.other, after);
      if (r.fresh) return nickname(credential, after);
      if (r.code) await open(r.code);
      else await load();
      paint();
      after();
    } catch (x) {
      err.textContent = x.message;
    }
  };
  loadGoogle()
    .then(() => {
      google.accounts.id.renderButton(spot, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 260,
        click_listener: () => (answer = signIn),
      });
    })
    .catch(() => (err.textContent = "Google sign-in won't load here. Use your book code."));
  return el('div', { className: 'google' }, spot, err);
}
// First time with Google and no book yet
function nickname(credential, after) {
  const join = joinFields(),
    err = el('p', { className: 'warn', role: 'alert' }),
    go = el('button', { className: 'primary', textContent: 'Start my book' });
  show(
    el(
      'form',
      {
        onsubmit: async (e) => {
          e.preventDefault();
          go.disabled = true;
          try {
            await open((await api('POST', 'book/google', { credential, join: join.value() })).code);
            finish(after);
          } catch (x) {
            err.textContent = x.message;
          } finally {
            go.disabled = false;
          }
        },
      },
      join.node,
      err,
      go,
    ),
  );
}
// This phone already has a different book open
function swap(credential, name, after) {
  const err = el('p', { className: 'warn', role: 'alert' });
  show(
    el('h2', { textContent: `Open ${name}'s book?` }),
    el('p', {
      textContent: `This Google account already has a book. ${session.me.nickname}'s book on this phone won't be joined to it. Keep its code to open it again.`,
    }),
    el('code', { className: 'oldcode', textContent: session.code() }),
    err,
    el('button', {
      className: 'primary',
      type: 'button',
      textContent: `Open ${name}'s book`,
      onclick: async () => {
        try {
          await open((await api('POST', 'book/google', { credential, swap: true })).code);
          finish(after);
        } catch (x) {
          err.textContent = x.message;
        }
      },
    }),
    el('button', { type: 'button', textContent: 'Stay here', onclick: () => $('#snap').close() }),
  );
}
export async function signOut() {
  await api('POST', 'book/signout', {});
  keep(null);
  session.me = null;
  urls.clear();
  paint();
}
