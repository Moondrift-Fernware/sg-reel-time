// Works out date, time and spot from what the camera wrote in the photo. Used on the phone and in the inbox import.
import { placeAt } from './places.js';
export function photoFacts(x) {
  const m = /^(\d{4})[:-](\d\d)[:-](\d\d)[ T](\d\d):(\d\d)/.exec(
      typeof x?.DateTimeOriginal === 'string' ? x.DateTimeOriginal : '',
    ),
    out = { date: null, time: null, spot: null };
  if (m) {
    const [y, mo, d, h, mi] = m.slice(1).map(Number);
    let t = Date.UTC(y, mo - 1, d, h, mi);
    const c = new Date(t);
    if (y >= 1995 && c.getUTCMonth() === mo - 1 && c.getUTCDate() === d && h < 24 && mi < 60) {
      const z = /^([+-])(\d\d):(\d\d)$/.exec(x.OffsetTimeOriginal ?? '');
      if (z) t += 288e5 - (z[1] === '-' ? -1 : 1) * (+z[2] * 60 + +z[3]) * 60e3;
      const s = new Date(t).toISOString();
      out.date = s.slice(0, 10);
      out.time = s.slice(11, 16);
    }
  }
  if (Number.isFinite(x?.latitude) && (x.latitude || x.longitude))
    out.spot = placeAt(x.latitude, x.longitude, 0);
  return out;
}
export const EXIF_OPTIONS = {
  pick: [
    'DateTimeOriginal',
    'OffsetTimeOriginal',
    'GPSLatitude',
    'GPSLongitude',
    'GPSLatitudeRef',
    'GPSLongitudeRef',
  ],
  reviveValues: false,
  gps: true,
};
// A short code for a photo's bytes, so the same photo is never counted twice. (The browser's own hashing is switched off on plain Wi-Fi addresses.)
export function fingerprint(bytes) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57,
    c = 0x9e3779b9;
  for (const x of bytes) {
    a = Math.imul(a ^ x, 2654435761);
    b = Math.imul(b ^ x, 1597334677);
    c = Math.imul(c ^ x, 951274213);
  }
  return (
    [a, b, c].map((v) => ((v ^ (v >>> 15)) >>> 0).toString(36)).join('-') + '-' + bytes.length.toString(36)
  );
}
