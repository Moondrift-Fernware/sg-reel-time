// The sheet with everything about one spot.
import { SPOTS, RULES } from '../config.js';
import { conditions } from '../engine.js';
import { $, el } from '../ui/dom.js';
import { HOUR, clock } from '../ui/time.js';
import { live, danger, odds, send, me } from './live.js';
import { chart } from './chart.js';
import { list } from './spots.js';

const STEP = HOUR / 2;
const wx = (s) => (live.state.weather.spots[s.id] ? { hours: live.state.weather.spots[s.id] } : null);

export function show(id) {
  const s = SPOTS.find((x) => x.id === id),
    now = Date.now(),
    start = Math.ceil(now / STEP) * STEP,
    ts = Array.from({ length: 49 }, (_, i) => start + i * STEP);
  const td = ts.map((t) => ({ t, v: live.series.at(s.tide, t) })).filter((p) => p.v != null),
    box = $('#detail'),
    d = danger(s, now);
  if (td.length < 2) {
    box.replaceChildren(
      el('h2', { textContent: s.name }),
      el('p', { textContent: 'No tide data for these dates.' }),
    );
    if (!$('#spot').open) $('#spot').showModal();
    return;
  }
  const c = conditions(s, now, live.series, wx(s)),
    n = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} m`,
    tMax = Math.max(...td.map((p) => p.v)) + 0.3,
    tMin = Math.min(...td.map((p) => p.v)) - 0.3;
  const turns = live.series.tideTurns(s.tide, start, ts.at(-1)),
    msg = el('p', { role: 'status' });
  const facts = [
    `Tide is ${c.rising ? 'rising' : 'falling'}.`,
    c.wind == null
      ? 'Wind and rain data are missing, so check the sky.'
      : `Wind ${Math.round(c.wind)} km/h. ${c.rain24 == null ? 'Rain history missing.' : `${c.rain24.toFixed(0)} mm of rain in 24 hours.`}`,
  ]
    .filter(Boolean)
    .join(' ');
  const tap = (kind, text) =>
    el('button', {
      textContent: text,
      onclick: async () => {
        const r = await send('/api/bites', { spot: id, kind, who: me() });
        if (r.ok) {
          show(id);
          $('#detail [role=status]').textContent = 'Thanks, everyone can see that now.';
        } else msg.textContent = r.error;
      },
    });
  box.replaceChildren(
    el('h2', { textContent: s.name }),
    ...(d === 'danger'
      ? [el('p', { className: 'warn', textContent: 'Lightning nearby. Stay away for now.' })]
      : []),
    el('p', { textContent: facts }),
    el('h3', { textContent: 'At the water now?' }),
    el(
      'div',
      { className: 'bites' },
      tap('nothing', 'Nothing yet'),
      tap('bite', 'Got a bite'),
      tap('landed', 'Landed one'),
    ),
    msg,
    ...(live.state.learn?.ready
      ? [
          el('h3', { textContent: `Chance of a fish in ${RULES.windowHours} hours, by start time` }),
          chart(
            ts.map((t) => ({ t, v: 100 * odds(s, t + (RULES.windowHours * HOUR) / 2) })),
            { lo: 0, hi: 100, base: 0, describe: (p) => `${Math.round(p.v)}%` },
          ),
        ]
      : []),
    el('h3', { textContent: 'Tide, compared with average sea level' }),
    chart(td, {
      lo: tMin,
      hi: tMax,
      base: 0,
      describe: (p) => n(p.v),
      marks: turns.map((x) => ({ t: x.t, v: x.h, up: x.kind === 'high', text: clock(x.t) })),
    }),
    el('h3', { textContent: 'What people have caught here' }),
    ...(live.caught[id]?.fish.length
      ? [
          el('p', { textContent: `${list(live.caught[id].fish.map(([f, n]) => `${f} (${n})`))}.` }),
          ...(live.caught[id].bait?.length
            ? [
                el('p', {
                  textContent: `Bait that worked most often: ${list(live.caught[id].bait.map(([b, n]) => `${b} (${n})`))}.`,
                }),
              ]
            : []),
          ...(id === 'bedok'
            ? [
                el('p', {
                  textContent:
                    'Catches at Bedok Jetty are recorded more often around high tide, in two separate groups of anglers. That may partly be when people choose to go.',
                }),
              ]
            : []),
          el('p', {
            className: 'why',
            textContent: `From ${live.caught[id].records} public record${live.caught[id].records > 1 ? 's' : ''}${live.caught[id].from ? `, ${live.caught[id].from} to ${live.caught[id].to}` : ''}. These are catches people shared, not your chances.`,
          }),
        ]
      : []),
    el('p', { textContent: s.seen }),
    el('h3', { textContent: 'Where you can fish' }),
    el('p', {
      textContent: `${s.zone} ${s.signChecked ? `Sign checked ${s.signChecked}.` : (s.source ?? 'From a 2017 NParks map, so check the sign.')}${s.note ? ' ' + s.note : ''}`,
    }),
  );
  if (!$('#spot').open) $('#spot').showModal();
}
