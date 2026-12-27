// Checks what the old-photos page sends. Photos stay on the phone, only these facts arrive.
import { need } from '../http/errors.js';
import { validDate, validTime, groupOf } from './read.js';
import { PLACES } from '../../public/places.js';

const str = (v, n) => {
  need(v == null || typeof v === 'string', 'Some details were not text.');
  return v?.trim().slice(0, n) || null;
};

export function checkUpload(b, now) {
  need(b.consent === true, 'Tick the permission box first.');
  need(/^[a-z0-9]{16,64}$/i.test(b.code ?? ''), 'The delete code is missing.');
  need(
    Array.isArray(b.records) && b.records.length > 0 && b.records.length <= 200,
    'Add between 1 and 200 photos at a time.',
  );
  const today = new Date(now + 288e5).toISOString().slice(0, 10);
  return b.records.map((r) => {
    need(r && typeof r === 'object', 'Could not read that.');
    need(
      r.date == null || (validDate(r.date) && r.date <= today && r.date >= '1995-01-01'),
      'One of the dates is not possible.',
    );
    need(r.time == null || validTime(r.time), 'One of the times is not possible.');
    need(r.spot == null || PLACES.some((p) => p.id === r.spot), 'Pick a spot from the list.');
    const photo = str(r.photo, 80),
      species = str(r.species, 60);
    need(photo, 'One photo could not be read.');
    return {
      source: 'photo page',
      ref: `photo:${b.code}:${photo}`,
      date: r.date ?? null,
      time: r.time ?? null,
      timeFrom: r.time ? (r.timeFrom === 'photo' ? 'photo' : 'typed by the angler') : null,
      spot: r.spot ?? null,
      species,
      group: groupOf(species),
      bait: str(r.bait, 60),
      photo,
      person: 'photo:' + b.code,
      permission: `angler ticked consent ${today}`,
    };
  });
}
