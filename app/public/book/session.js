// The visitor's own book: its code, its catches and the calls to the server.

export const session = { me: null, fishes: [], bySci: new Map(), draft: null };
const KEY = 'book-code';
let memory = null;
export const code = () => {
    try {
      return localStorage.getItem(KEY) ?? memory;
    } catch {
      return memory;
    }
  },
  keep = (c) => {
    memory = c;
    try {
      c ? localStorage.setItem(KEY, c) : localStorage.removeItem(KEY);
    } catch {
      /* private browsing */
    }
  };
session.code = code;
export async function api(method, path, body) {
  let r;
  try {
    r = await fetch('/api/' + path, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(code() ? { 'x-book': code() } : {}),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('No connection. Nothing was saved, try again.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Object.assign(new Error(j.error ?? 'Something went wrong. Try again.'), { status: r.status });
  return j;
}
export async function load() {
  if (!code()) {
    session.me = null;
    return;
  }
  try {
    session.me = await api('GET', 'book');
  } catch (e) {
    session.me = null;
    if (e.status === 401) keep(null);
    else throw e;
  }
}
