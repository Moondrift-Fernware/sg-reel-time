import exifr from './vendor/exifr.mjs';
import { photoFacts, fingerprint, EXIF_OPTIONS } from './photo.js';
import { PLACES } from './places.js';
const $ = (id) => document.getElementById(id),
  KEY = 'catch-delete-code',
  el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
const saved = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
let memory = null,
  items = [],
  busy = false;
const makeCode = () =>
  [...crypto.getRandomValues(new Uint8Array(20))]
    .map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31])
    .join('');
const code = () => {
  memory = saved() ?? memory ?? makeCode();
  return memory;
};
const keep = (c) => {
  try {
    localStorage.setItem(KEY, c);
  } catch {
    /* private browsing: the code is still shown */
  }
};
function showCode() {
  const c = saved() ?? (items.sent ? memory : null);
  $('codeinfo').textContent = c
    ? 'Your code is filled in below. Keep a copy in case you change phones.'
    : 'You get a delete code when you save. Enter it here to remove everything you added.';
  if (c) $('code').value = c;
}
$('fish').append(
  ...[
    'Snapper',
    'Queenfish',
    'Stingray',
    'Threadfin (kurau)',
    'Grouper',
    'Barramundi',
    'Trevally',
    'Catfish',
    'Grunter',
    'Whiting',
    'Barracuda',
    'Needlefish',
    'Tamban',
    'Selar',
  ].map((value) => el('option', { value })),
);
$('gallery').onclick = () => $('g').click();
$('files').onclick = () => $('f').click();
for (const id of ['g', 'f'])
  $(id).onchange = async (e) => {
    const list = [...e.target.files];
    e.target.value = '';
    await take(list);
  };
async function take(files) {
  if (busy) return;
  busy = true;
  let skipped = 0,
    n = 0;
  for (const f of files) {
    $('reading').textContent = `Reading ${++n} of ${files.length}`;
    if (items.length >= 200) {
      skipped++;
      continue;
    }
    try {
      const bytes = new Uint8Array(await f.arrayBuffer()),
        photo = fingerprint(bytes);
      if (!bytes.length || (f.type && !f.type.startsWith('image/')) || items.some((x) => x.photo === photo)) {
        skipped++;
        continue;
      }
      const facts = photoFacts(await exifr.parse(bytes, EXIF_OPTIONS).catch(() => null));
      const it = { photo, found: facts, ...facts, species: '', bait: '' };
      items.push(it);
      $('cards').append(card(it, f));
    } catch {
      skipped++;
    }
  }
  $('reading').textContent =
    `${items.length} ready.` +
    (skipped ? ` ${skipped} skipped (already added, not a photo, or over 200).` : '');
  $('sendbox').hidden = !items.length;
  busy = false;
}
function card(it, file) {
  const url = URL.createObjectURL(file),
    img = el('img', { src: url, alt: 'Your photo' }),
    today = new Date(Date.now() + 288e5).toISOString().slice(0, 10);
  img.onerror = () => {
    img.remove();
    URL.revokeObjectURL(url);
  };
  img.onload = () => URL.revokeObjectURL(url);
  const input = (label, key, props) => {
    const hint = el('small', {
        textContent: it.found[key]
          ? 'From the photo'
          : ['date', 'time', 'spot'].includes(key)
            ? 'Not in the photo'
            : '',
      }),
      i = props.options ? el('select', {}, ...props.options) : el('input', props);
    i.value = it[key] ?? '';
    i.oninput = () => {
      it[key] = i.value;
      if (hint.textContent)
        hint.textContent =
          i.value && i.value === it.found[key] ? 'From the photo' : i.value ? 'Typed by you' : 'Blank';
    };
    return el('label', {}, label, i, hint);
  };
  const box = el(
    'article',
    { className: 'card photo' },
    img,
    el(
      'div',
      { className: 'two' },
      input('Date', 'date', { type: 'date', max: today }),
      input('Time caught', 'time', { type: 'time' }),
    ),
    input('Spot', 'spot', {
      options: [
        el('option', { value: '', textContent: 'Not sure, or somewhere else' }),
        ...PLACES.map((p) => el('option', { value: p.id, textContent: p.name })),
      ],
    }),
    el(
      'div',
      { className: 'two' },
      input('Fish', 'species', { maxLength: 60 }),
      input('Bait', 'bait', { maxLength: 60 }),
    ),
  );
  box.querySelectorAll('.two')[1].querySelector('input').setAttribute('list', 'fish');
  box.append(
    el('button', {
      type: 'button',
      textContent: 'Remove this photo',
      onclick: () => {
        items = items.filter((x) => x !== it);
        box.remove();
        $('sendbox').hidden = !items.length;
      },
    }),
  );
  return box;
}
const api = async (method, body) => {
  const r = await fetch('/api/records', {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
};
const trouble = (e) =>
  e instanceof TypeError ? "Couldn't reach the app. Nothing was changed. Try again." : e.message;
$('send').onclick = async () => {
  if (!$('consent').checked) {
    $('msg').textContent = 'Tick the permission box first.';
    $('consent').focus();
    return;
  }
  $('send').disabled = true;
  try {
    const c = code(),
      r = await api('POST', {
        consent: true,
        code: c,
        records: items.map((x) => ({
          photo: x.photo,
          date: x.date || null,
          time: x.time || null,
          timeFrom: x.time && x.time === x.found.time ? 'photo' : 'typed',
          spot: x.spot || null,
          species: x.species || null,
          bait: x.bait || null,
        })),
      });
    keep(c);
    items = [];
    items.sent = true;
    $('cards').replaceChildren();
    $('sendbox').hidden = true;
    $('reading').textContent = '';
    $('msg').textContent =
      `Saved ${r.saved}. ` + (r.duplicates ? `${r.duplicates} already there. ` : '') + 'Thank you.';
    showCode();
  } catch (e) {
    $('msg').textContent = trouble(e);
  }
  $('send').disabled = false;
};
let armed = 0;
$('del').onclick = async () => {
  if (Date.now() - armed > 8000) {
    armed = Date.now();
    $('del').textContent = 'Tap again to delete everything';
    setTimeout(() => {
      $('del').textContent = 'Delete all my records';
    }, 8000);
    return;
  }
  armed = 0;
  $('del').textContent = 'Delete all my records';
  try {
    const c = $('code').value.trim(),
      r = await api('DELETE', { code: c });
    $('delmsg').textContent = r.deleted
      ? `Deleted ${r.deleted}. They can't be brought back.`
      : 'No records found for that code.';
    if (r.deleted && c === saved()) {
      localStorage.removeItem(KEY);
      memory = null;
      items.sent = false;
      $('code').value = '';
      showCode();
    }
  } catch (e) {
    $('delmsg').textContent = trouble(e);
  }
};
showCode();
