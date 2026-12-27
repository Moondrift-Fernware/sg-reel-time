// Taking a photo. It is made small on the phone, and its hidden details (such as exact location) never leave it.
import exifr from '../vendor/exifr.mjs';
import { loader } from '../brand.js';
import { photoFacts, fingerprint, EXIF_OPTIONS } from '../photo.js';
import { placeAt } from '../places.js';
import { $, el } from '../ui/dom.js';
import { api, session } from './session.js';
import { sgNow } from './words.js';
import { form } from './forms.js';
import { gallery } from './pages.js';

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
export async function snap(file, camera) {
  const box = $('#snapbox');
  box.replaceChildren(
    el('h2', { textContent: 'Reading your photo' }),
    loader(),
    el('p', { className: 'soft', textContent: 'One moment.' }),
  );
  if (!$('#snap').open) $('#snap').showModal();
  const d = (session.draft = { fish: null, touched: {} });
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
  if (session.draft !== d) return;
  form(d);
  if (!d.spot && d.isNow)
    here().then((s) => {
      if (s && session.draft === d && !d.touched.spot) {
        d.spot = s;
        d.from.spot = 'Where you are now';
        d.show?.spot();
      }
    });
  api('POST', 'identify', { photo: d.url.split(',')[1] })
    .then((r) => {
      if (session.draft === d) d.show.guess(r);
    })
    .catch(() => {
      if (session.draft === d) d.show.guess({ ready: false, guesses: [] });
    });
}
