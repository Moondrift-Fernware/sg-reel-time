// Snap a fish, keep a book. The photo is made small on the phone, and its hidden details (such as exact location) never leave it.
import exifr from './vendor/exifr.mjs';
import { loader, landed } from './brand.js';
import { photoFacts, fingerprint, EXIF_OPTIONS } from './photo.js';
import { PLACES, placeAt } from './places.js';
const $ = (s) => document.querySelector(s),
  KEY = 'book-code',
  el = (t, p = {}, ...k) => {
    const e = Object.assign(document.createElement(t), p);
    e.append(...k.flat().filter((x) => x != null && x !== ''));
    return e;
  };
let memory = null,
  me = null,
  fishes = [],
  bySci = new Map(),
  view = 'fish',
  draft = null;
const urls = new Map();
const code = () => {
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
async function api(method, path, body) {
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
const sgNow = () => new Date(Date.now() + 288e5).toISOString(),
  place = (id) => PLACES.find((p) => p.id === id)?.name,
  nice = (d) =>
    new Intl.DateTimeFormat('en-SG', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: d.slice(0, 4) === sgNow().slice(0, 4) ? undefined : 'numeric',
    }).format(Date.parse(d));
const SHAPES = {
  fish: 'M6 32q18-20 44 0l14-11v22l-14-11q-26 20-44 0z',
  tuna: 'M4 32q22-14 46-2l14-13q-5 15 0 30l-14-13q-24 12-46-2z',
  deep: 'M6 32q16-26 40-4l14-11v30l-14-11q-24 22-40-4zM24 15l8-9 5 13zM24 49l8 9 5-13z',
  long: 'M1 32l16-4q24-4 38 2l9-7v18l-9-7q-14 6-38 2z',
  eel: 'M4 27q9-8 18 2t18 2 20-7q-6 17-18 17t-20-8-14 3q-7-2-4-9z',
  flat: 'M6 32q9-19 28-18t22 15l8-6v18l-8-6q-3 14-22 15T6 32z',
  puff: 'M8 32a21 20 0 0 1 40-6l13-8v28l-13-8a21 20 0 0 1-40-6z',
  cat: 'M8 32q16-17 42-1l14-11v24l-14-11q-26 15-42-1zM8 32L0 24M8 33l-8 7',
  goby: 'M5 34q4-13 18-11l30 7 10-5v18l-10-5-30 5q-16 2-18-9zM24 23l7-10 8 13z',
  ray: 'M4 30L30 8q14 8 16 22 6 2 18 2-12 4-18 3-3 13-16 21z',
  shark: 'M2 34q18-13 34-9l5-12 7 15q6 2 10 1l6-14q-1 14 0 28l-8-9q-26 13-54 0z',
  horse: 'M22 10l14-4q12 4 10 16-2 8-8 12 8 14-4 20-10 3-12-6 8 5 10-2 1-6-6-12-4-10 2-16l-6-3z',
};
const art = (shape, cls = '') => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 66 64');
  s.setAttribute('class', 'art ' + cls);
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', SHAPES[shape] ?? SHAPES.fish);
  s.append(p);
  return s;
};
async function picture(id) {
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
const shot = (c, alt = '') => {
  const i = el('img', { alt, loading: 'lazy' });
  picture(c.id).then((u) => {
    if (u) i.src = u;
  });
  return i;
};
export async function load() {
  if (!code()) {
    me = null;
    return;
  }
  try {
    me = await api('GET', 'book');
  } catch (e) {
    me = null;
    if (e.status === 401) keep(null);
    else throw e;
  }
}

// ---- taking a catch
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }),
    k = Math.min(1, 1000 / Math.max(img.width, img.height)),
    c = el('canvas', {
      width: Math.max(1, Math.round(img.width * k)),
      height: Math.max(1, Math.round(img.height * k)),
    });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  img.close();
  for (const q of [0.85, 0.7, 0.5, 0.3]) {
    const u = c.toDataURL('image/jpeg', q);
    if (u.length < 480000) return u;
  }
  throw new Error('big');
}
const here = () =>
  new Promise((ok) =>
    navigator.geolocation
      ? navigator.geolocation.getCurrentPosition(
          (p) => ok(placeAt(p.coords.latitude, p.coords.longitude, p.coords.accuracy)),
          () => ok(null),
          { timeout: 12000, maximumAge: 120000 },
        )
      : ok(null),
  );
async function snap(file, camera) {
  const box = $('#snapbox');
  box.replaceChildren(
    el('h2', { textContent: 'Reading your photo' }),
    loader(),
    el('p', { className: 'soft', textContent: 'One moment.' }),
  );
  if (!$('#snap').open) $('#snap').showModal();
  const d = (draft = { fish: null, touched: {} });
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    d.print = fingerprint(bytes);
    const f = photoFacts(await exifr.parse(bytes, EXIF_OPTIONS).catch(() => null));
    d.url = await shrink(file);
    Object.assign(d, {
      date: f.date,
      time: f.time,
      spot: f.spot,
      from: {
        date: f.date && 'From the photo',
        time: f.time && 'From the photo',
        spot: f.spot && 'From the photo',
      },
    });
    const fresh = camera && Date.now() - file.lastModified < 15 * 60e3,
      taken = d.date ? Date.parse(`${d.date}T${d.time}:00+08:00`) : null,
      isNow = taken != null ? Math.abs(Date.now() - taken) < 30 * 60e3 : fresh;
    if (!d.date && fresh) {
      const n = sgNow();
      d.date = n.slice(0, 10);
      d.time = n.slice(11, 16);
      d.from.date = d.from.time = 'Just now';
    }
    d.isNow = isNow;
  } catch {
    box.replaceChildren(
      el('h2', { textContent: "That photo won't open" }),
      el('p', { textContent: 'Try another one, or a JPEG copy of it.' }),
      el('button', {
        className: 'primary',
        type: 'button',
        textContent: 'Try again',
        onclick: () => $('#cam').click(),
      }),
      gallery(),
    );
    return;
  }
  if (draft !== d) return;
  form(d);
  if (!d.spot && d.isNow)
    here().then((s) => {
      if (s && draft === d && !d.touched.spot) {
        d.spot = s;
        d.from.spot = 'Where you are now';
        d.show?.spot();
      }
    });
  api('POST', 'identify', { photo: d.url.split(',')[1] })
    .then((r) => {
      if (draft === d) d.show.guess(r);
    })
    .catch(() => {
      if (draft === d) d.show.guess({ ready: false, guesses: [] });
    });
}
function fishPicker(d) {
  const say = el('p', {
      className: 'say',
      role: 'status',
      textContent: 'Looking at your fish. The first one can take up to a minute.',
    }),
    row = el('div', { className: 'guesses' }, loader()),
    care = el('p', { className: 'care', hidden: true }),
    box = el('input', {
      placeholder: 'Type a fish name',
      ariaLabel: 'Fish name',
      maxLength: 60,
      autocomplete: 'off',
    });
  box.setAttribute('list', 'allfish');
  const pick = (f, typed) => {
    d.fish = f;
    if (!typed) box.value = '';
    for (const b of row.children) b.ariaPressed = String(!!f && b.dataset.name === f.name);
    const c = bySci.get(f?.sci)?.care;
    care.hidden = !c;
    care.textContent = c ? `${c}. Handle with care.` : '';
  };
  box.oninput = () => {
    d.touched.fish = true;
    const v = box.value.trim(),
      m = fishes.find(
        (f) => f.name.toLowerCase() === v.toLowerCase() || f.sci.toLowerCase() === v.toLowerCase(),
      );
    pick(v ? (m ? { sci: m.sci, name: m.name } : { sci: null, name: v }) : null, true);
  };
  const chip = (f) => {
      const b = el(
        'button',
        {
          type: 'button',
          ariaPressed: 'false',
          onclick: () => {
            d.touched.fish = true;
            pick(f);
          },
        },
        art(bySci.get(f.sci)?.shape),
        el('span', { textContent: f.name }),
      );
      b.dataset.name = f.name;
      return b;
    },
    unsure = chip({ sci: null, name: 'Not sure' });
  const show = (r) => {
    const g = (r.guesses ?? []).map((x) => ({ sci: x.sci, name: bySci.get(x.sci)?.name ?? x.name ?? x.sci }));
    d.guess = g[0]?.sci ?? null;
    const kept = d.fish;
    row.replaceChildren(...g.map(chip), unsure);
    say.textContent = !r.ready
      ? "The fish helper isn't available. Type the name, or choose Not sure."
      : !g.length
        ? "I can't see a fish I know. Type the name, or choose Not sure."
        : r.sure
          ? `Looks like: ${g[0].name}. Is that right?`
          : 'My best guesses. Which one is it?';
    if (d.touched.fish) pick(kept, !!box.value);
    else if (r.sure && g[0]) pick(g[0]);
  };
  return { node: el('div', { className: 'fishpick' }, say, row, box, care), show, pick };
}
function fields(d) {
  const line = el('span'),
    tell = () => {
      line.textContent = [d.date ? nice(d.date) : 'No date yet', d.time, place(d.spot) ?? 'Spot kept private']
        .filter(Boolean)
        .join(', ');
    };
  const hint = (k) => el('small', { textContent: d.from?.[k] ?? '' }),
    set = (k, i) => {
      const h = hint(k);
      i.value = d[k] ?? '';
      i.oninput = () => {
        d[k] = i.value;
        d.touched[k] = true;
        h.textContent = '';
        tell();
      };
      return [i, h];
    },
    lab = (t, k, i) => {
      const [a, h] = set(k, i);
      return [el('label', {}, t, a, h), a, h];
    };
  const [date] = lab('Date', 'date', el('input', { type: 'date', max: sgNow().slice(0, 10) })),
    [time] = lab('Time', 'time', el('input', { type: 'time' })),
    [spot, sel, sh] = lab(
      'Spot',
      'spot',
      el(
        'select',
        {},
        el('option', { value: '', textContent: 'Keep private, or not listed' }),
        ...PLACES.map((p) => el('option', { value: p.id, textContent: p.name })),
      ),
    );
  const [len] = lab(
      'Length (cm)',
      'length',
      el('input', { type: 'number', min: 1, max: 500, step: 'any', inputMode: 'decimal' }),
    ),
    [bait] = lab('Bait', 'bait', el('input', { maxLength: 60 }));
  tell();
  return {
    nodes: [
      el(
        'details',
        { className: 'extra when', open: !d.date },
        el('summary', {}, line, el('u', { textContent: 'Change' })),
        el('div', { className: 'two' }, date, time),
        spot,
        el('div', { className: 'two' }, len, bait),
      ),
    ],
    spot: () => {
      sel.value = d.spot ?? '';
      sh.textContent = d.from.spot ?? '';
      tell();
    },
  };
}
const facts = (d) => ({
  sci: d.fish?.sci ?? null,
  name: d.fish?.name ?? '',
  date: d.date || null,
  time: d.time || null,
  spot: d.spot || null,
  length: d.length || null,
  bait: d.bait || null,
});
function form(d) {
  const pick = fishPicker(d),
    f = fields(d),
    err = el('p', { className: 'warn', role: 'alert' }),
    join = me ? null : joinBox(),
    save = el('button', { className: 'primary', textContent: 'Save to my book' });
  d.show = { guess: pick.show, spot: f.spot };
  const go = async (e) => {
    e.preventDefault();
    if (!d.fish) {
      err.textContent = 'Pick a fish, or choose Not sure.';
      return;
    }
    save.disabled = true;
    err.textContent = '';
    try {
      let fresh = false;
      if (!me) {
        const r = await api('POST', 'book/start', join.value());
        keep(r.code);
        await load();
        fresh = true;
      }
      const had = new Set(me.catches.map((c) => c.sci));
      me = await api('POST', 'book/catches', {
        ...facts(d),
        photo: d.url.split(',')[1],
        print: d.print,
        guess: d.guess,
      });
      saved(d, fresh, d.fish.sci && !had.has(d.fish.sci));
      draft = null;
      paint();
    } catch (x) {
      err.textContent = x.message;
      if (me && join) join.node.hidden = true;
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
function joinBox() {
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
const codeCard = () =>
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
function saved(d, fresh, isNew) {
  $('#snapbox').replaceChildren(
    el(
      'div',
      { className: 'done' },
      landed(el('img', { className: 'stamp', src: d.url, alt: '' })),
      el('h2', { textContent: isNew ? 'New in your book!' : 'Saved!' }),
      el('p', { textContent: d.fish.name }),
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
function openBook() {
  const i = el('input', {
      placeholder: 'xxxx-xxxx-xxxx-xxxx-xxxx',
      autocomplete: 'off',
      autocapitalize: 'none',
      spellcheck: false,
      ariaLabel: 'Book code',
      required: true,
    }),
    err = el('p', { className: 'warn', role: 'alert' }),
    d = draft;
  $('#snapbox').replaceChildren(
    el(
      'form',
      {
        onsubmit: async (e) => {
          e.preventDefault();
          const old = code();
          keep(i.value.trim());
          try {
            me = await api('GET', 'book');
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
function editCatch(c) {
  const d = { ...c, fish: { sci: c.sci, name: c.name }, touched: { fish: true }, from: {} },
    pick = fishPicker(d),
    f = fields(d),
    err = el('p', { className: 'warn', role: 'alert' });
  let sureAt = 0;
  draft = null;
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
        me = await api('DELETE', 'book/catches/' + c.id, {});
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
            me = await api('PUT', 'book/catches/' + c.id, facts(d));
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

// ---- pages
const gallery = () =>
  el('button', {
    className: 'linkish',
    type: 'button',
    textContent: 'Choose from gallery',
    onclick: () => $('#pic').click(),
  });
const snapButton = (t) =>
  el('button', { className: 'primary', type: 'button', textContent: t, onclick: () => $('#cam').click() });
function drawBook() {
  const box = $('#p-book'),
    mine = me?.catches ?? [],
    first = new Map();
  for (const c of [...mine].reverse()) if (c.sci) first.set(c.sci, c);
  const pages = fishes.filter((f) => f.book || first.has(f.sci)),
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
      el('h2', { textContent: me ? `${me.nickname}'s fish book` : 'Your fish book' }),
      el('p', {
        textContent: me
          ? `${got} of ${pages.length} fish found, ${mine.length} catch${mine.length === 1 ? '' : 'es'} logged.`
          : 'Snap a fish and its page fills in with your photo.',
      }),
      el('progress', { max: pages.length || 1, value: got, ariaLabel: 'Fish found' }),
      me
        ? el('div', { className: 'free two' }, tab('fish', 'Collection'), tab('log', 'My log'))
        : el(
            'div',
            { className: 'two' },
            snapButton('Snap a fish'),
            el('button', {
              type: 'button',
              textContent: 'I have a code',
              onclick: () => {
                draft = null;
                openBook();
              },
            }),
          ),
      gallery(),
    ),
    ...(view === 'log' && me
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
function fishInfo(f, c) {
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
  draft = null;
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
async function drawTop() {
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
                { className: `r${i + 1}${me?.show && x.nickname === me.nickname ? ' you' : ''}` },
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
      me && !me.show
        ? el('button', {
            type: 'button',
            textContent: 'Show me on the leaderboard',
            onclick: async () => {
              me = await api('PUT', 'book', { show: true });
              drawTop();
              drawMe();
            },
          })
        : null,
    ),
  );
}
function drawMe() {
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
  if (!me)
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
            draft = null;
            openBook();
          },
        }),
      ),
      about,
    );
  const s = el('input', {
    type: 'checkbox',
    checked: me.show,
    onchange: async () => {
      try {
        me = await api('PUT', 'book', { show: s.checked });
        msg.textContent = '';
      } catch (e) {
        s.checked = me.show;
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
        me = null;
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
      el('h2', { textContent: me.nickname }),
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
const PAGES = { book: ['#p-book', drawBook], top: ['#p-top', drawTop], me: ['#p-me', drawMe] };
function paint() {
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
for (const id of ['#cam', '#pic'])
  $(id).onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) snap(f, id === '#cam');
  };
$('#shoot').onclick = () => $('#cam').click();
$('#snap').addEventListener('close', () => {
  draft = null;
});
addEventListener('hashchange', () => {
  paint();
  scrollTo(0, 0);
});
paint();
fishes = await fetch('/fishes.json')
  .then((r) => r.json())
  .catch(() => []);
bySci = new Map(fishes.map((f) => [f.sci, f]));
$('#allfish').append(...fishes.map((f) => el('option', { value: f.name, label: f.sci })));
await load().catch(() => {});
paint();
