// Logging a whole fishing trip.
import { SPOTS, SPECIES } from '../config.js';
import { $, el } from '../ui/dom.js';
import { HOUR } from '../ui/time.js';
import { send, me } from './live.js';

export function setUpTripForm(currentSpot) {
  const local = (t) => new Date(t + 8 * HOUR).toISOString().slice(0, 16),
    parse = (v) => Date.parse(v + ':00+08:00'); // form times are always Singapore time
  let key;
  $('#log').onclick = () => {
    const f = $('#tripform');
    f.reset();
    f.species.value = $('#species').value;
    f.spot.value = currentSpot();
    const n = Math.floor(Date.now() / 6e5) * 6e5;
    f.start.value = local(n - 3 * HOUR);
    f.end.value = local(n);
    $('#triperr').textContent = '';
    key = Math.random().toString(36).slice(2);
    $('#trip').showModal();
  };
  $('#cancel').onclick = () => $('#trip').close();
  $('#tripform').onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const r = await send('/api/trips', {
      ...d,
      key,
      who: me(),
      start: parse(d.start),
      end: parse(d.end),
      catches: Number(d.catches),
      rods: Number(d.rods),
    });
    if (r.ok) {
      $('#trip').close();
      $('#g-about').open = true;
      $('#score').scrollIntoView({ behavior: 'smooth' });
    } else $('#triperr').textContent = r.error;
  };
  for (const q of ['#species', '#tripform [name=species]'])
    $(q).append(...Object.entries(SPECIES).map(([k, v]) => el('option', { value: k, textContent: v.name })));
  $('#tripform [name=spot]').append(...SPOTS.map((s) => el('option', { value: s.id, textContent: s.name })));
}
