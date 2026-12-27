// Pick a day: a strip of the next days, and a month at a time. Shows when windows open, never which day is "best".
import { dayPlan, pickOf, fits, monthGrid, roundTime } from './today.js';
const D = 864e5,
  TZ = 'Asia/Singapore',
  fmt = (t, o) => new Intl.DateTimeFormat('en-SG', { timeZone: TZ, ...o }).format(t);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter((k) => k != null));
  return e;
};
const long = (t) => fmt(t, { weekday: 'long', day: 'numeric', month: 'long' }),
  hm = (t) => {
    const h = fmt(roundTime(t), { hour: 'numeric', minute: '2-digit', hour12: true })
      .replace(/\s/g, '')
      .toLowerCase();
    return [h.slice(0, -2).replace(':00', ''), h.slice(-2)];
  };
export function drawDays(box, { today, picked, open, choose, toggle }) {
  const day = (t, i) =>
    el(
      'button',
      {
        className: 'day',
        ariaPressed: String(!open && (picked ?? today) === t),
        ariaLabel: i ? long(t) : 'Today',
        onclick: () => choose(i ? t : null),
      },
      el('span', { textContent: i ? fmt(t, { weekday: 'short' }) : 'Today' }),
      el('b', { textContent: fmt(t, { day: 'numeric' }) }),
    );
  const far =
    picked != null && picked >= today + 7 * D
      ? el(
          'button',
          {
            className: 'day',
            ariaPressed: String(!open),
            ariaLabel: long(picked),
            onclick: () => choose(picked),
          },
          el('span', { textContent: fmt(picked, { month: 'short' }) }),
          el('b', { textContent: fmt(picked, { day: 'numeric' }) }),
        )
      : null;
  box.replaceChildren(
    ...[
      el(
        'button',
        { className: 'day month', ariaExpanded: String(open), onclick: toggle },
        el('span', { textContent: 'Pick a' }),
        el('b', { textContent: 'Date' }),
      ),
      far,
      ...Array.from({ length: 7 }, (_, i) => day(today + i * D, i)),
    ].filter(Boolean),
  );
}
export function drawMonth(box, { spot, series, today, picked, view, choose, change }) {
  const [y, m, part] = view,
    all = monthGrid(y, m),
    gone = all.findIndex((t) => t != null && t >= today),
    grid = all.slice(gone < 0 ? 0 : gone - (gone % 7)),
    first = grid.find((x) => x != null),
    now = new Date(today + 288e5),
    at = y * 12 + m,
    min = now.getUTCFullYear() * 12 + now.getUTCMonth(),
    lastDay = series.end - D,
    max = ((d) => d.getUTCFullYear() * 12 + d.getUTCMonth())(new Date(lastDay + 288e5));
  const move = (n) => change([Math.floor((at + n) / 12), (at + n) % 12, part]);
  let fit = 0;
  const cells = grid.map((t) => {
    if (t == null) return el('span');
    const plan = t < today || t > lastDay ? [] : dayPlan(spot, t, series),
      ok = plan.length > 0,
      w = pickOf(plan, t, part),
      yes = ok && part && fits(plan, t, part);
    if (yes) fit++;
    const [a, b] = ok ? hm(spot.highWater ? w.start : w.high) : [],
      word = spot.highWater ? 'window opens' : 'high tide';
    return el(
      'button',
      {
        className: `cell${yes ? ' fit' : part && ok ? ' miss' : ''}${t === today ? ' today' : ''}`,
        disabled: !ok,
        ariaPressed: String(t === picked),
        ariaLabel: `${long(t)}${ok ? `, ${word} ${a}${b}${yes ? `, fits your ${part}` : ''}` : ''}`,
        onclick: () => choose(t === today ? null : t),
      },
      el('b', { textContent: fmt(t, { day: 'numeric' }) }),
      ok ? el('span', {}, a, el('i', { textContent: b })) : null,
    );
  });
  box.replaceChildren(
    el(
      'div',
      { className: 'mhead' },
      el('button', {
        textContent: '‹',
        ariaLabel: 'Month before',
        disabled: at <= min,
        onclick: () => move(-1),
      }),
      el('h2', { textContent: fmt(first, { month: 'long', year: 'numeric' }) }),
      el('button', {
        textContent: '›',
        ariaLabel: 'Next month',
        disabled: at >= max,
        onclick: () => move(1),
      }),
    ),
    el(
      'div',
      { className: 'free', role: 'group', ariaLabel: "When you're free" },
      ...[
        ['', 'Any time'],
        ['morning', 'Morning'],
        ['afternoon', 'Afternoon'],
        ['evening', 'Evening'],
      ].map(([k, label]) =>
        el('button', {
          textContent: label,
          ariaPressed: String((part ?? '') === k),
          onclick: () => change([y, m, k || null]),
        }),
      ),
    ),
    el(
      'div',
      { className: 'grid' },
      ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) =>
        el('span', { className: 'dow', textContent: d }),
      ),
      ...cells,
    ),
    el('p', {
      className: 'soft',
      role: 'status',
      textContent: `${part ? `${fit} day${fit === 1 ? ' suits' : 's suit'} ${part === 'evening' ? 'an' : part === 'afternoon' ? 'an' : 'a'} ${part} trip. ` : ''}${spot.highWater ? 'Times show when a best window opens.' : "Times show high tide, which isn't proven to help here."} No day is proven better than another, so pick one that suits you.`,
    }),
  );
}
