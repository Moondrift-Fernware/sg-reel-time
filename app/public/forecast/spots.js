// The list of spots, what to bring, and how the forecast is doing.
import { SPECIES, RULES, TESTED } from '../config.js';
import { $, el } from '../ui/dom.js';
import { HOUR, clock } from '../ui/time.js';
import { live, ranked } from './live.js';
import { show } from './spot-dialog.js';

const species = () => $('#species').value;
export const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const taps = (s) => {
  const b = live.state.bites.filter(
    (x) => x.spot === s.id && x.kind !== 'nothing' && Date.now() - x.at < 2 * HOUR,
  ).length;
  return b ? `${b} bite${b > 1 ? 's' : ''} reported in the last 2 hours.` : null;
};
const recorded = (s) => {
  const c = live.caught[s.id];
  return c?.fish.length
    ? `${c.records < 30 ? `Only ${c.records} record${c.records > 1 ? 's' : ''} so far` : `${c.records} records`}: ${list(c.fish.slice(0, 4).map((f) => f[0]))}.`
    : 'No catch records yet.';
};
export function drawList(now) {
  const pl = SPECIES[species()].plan;
  $('#plan').replaceChildren(
    el('h2', {
      textContent: `Bring this for ${SPECIES[species()].name.toLowerCase().replace(' (easiest)', '')}`,
    }),
    el(
      'dl',
      {},
      ...[
        ['Bait', pl.bait],
        ['Hook', pl.hook],
        ['Rig', pl.rig],
        ['Rod', pl.rod],
      ].flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]),
    ),
    el('p', { textContent: `Based on: ${pl.basis}.` }),
  );
  $('#list').replaceChildren(
    ...ranked(now).map(({ s, d, b }) => {
      const live = taps(s),
        e = el(
          'button',
          { className: 'spot', onclick: () => show(s.id) },
          el('b', { textContent: s.name }),
          b
            ? el('span', { className: 't', textContent: `${Math.round(b.p * 100)}% from ${clock(b.t)}` })
            : null,
          el('span', { className: 'why', textContent: recorded(s) }),
          live ? el('span', { className: 'why', textContent: live }) : null,
        );
      if (d === 'danger')
        e.append(el('span', { className: 'warn', textContent: 'Lightning nearby. Stay away for now.' }));
      return e;
    }),
  );
}
export function drawScore() {
  const l = live.state.learn,
    box = $('#card'),
    p = (textContent) => el('p', { textContent });
  $('#tested').textContent =
    `Our old tide forecast scored ${TESTED.score} out of 100 on ${TESTED.trips} real trips, the same as a coin flip, so we removed it.`;
  if (!l) return box.replaceChildren(p('Trip records are not available right now.'));
  if (l.ready)
    return box.replaceChildren(
      p(
        `The new forecast learned from ${l.trips} trips by ${l.anglers} anglers here. On trips it hadn't seen it scored ${Math.round(l.score * 100)} (likely range ${Math.round(l.low * 100)} to ${Math.round(l.high * 100)}). A coin flip gets 50. Percentages are the chance of at least one fish in ${RULES.windowHours} hours.`,
      ),
    );
  box.replaceChildren(
    p(
      'The new forecast learns from trips logged here, including empty ones. It stays off until it beats a coin flip.',
    ),
    el('progress', { max: 100, value: Math.min(100, l.trips) }),
    p(`${l.trips} trip${l.trips === 1 ? '' : 's'} logged. ${l.why}`),
  );
}
