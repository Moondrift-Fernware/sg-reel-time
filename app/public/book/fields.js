// The parts of the catch form: which fish, when, where and how long.
import { loader } from '../brand.js';
import { PLACES } from '../places.js';
import { el } from '../ui/dom.js';
import { art } from './art.js';
import { session } from './session.js';
import { nice, place, sgNow } from './words.js';

export function fishPicker(d) {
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
    const c = session.bySci.get(f?.sci)?.care;
    care.hidden = !c;
    care.textContent = c ? `${c}. Handle with care.` : '';
  };
  box.oninput = () => {
    d.touched.fish = true;
    const v = box.value.trim(),
      m = session.fishes.find(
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
        f.sci ? art(session.bySci.get(f.sci)?.shape) : null,
        el('span', { textContent: f.name }),
      );
      b.dataset.name = f.name;
      return b;
    },
    unsure = chip({ sci: null, name: 'Not sure' });
  const show = (r) => {
    const g = (r.guesses ?? []).map((x) => ({
      sci: x.sci,
      name: session.bySci.get(x.sci)?.name ?? x.name ?? x.sci,
    }));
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
export function fields(d) {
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
export const facts = (d) => ({
  sci: d.fish?.sci ?? null,
  name: d.fish?.name ?? '',
  date: d.date || null,
  time: d.time || null,
  spot: d.spot || null,
  length: d.length || null,
  bait: d.bait || null,
});
