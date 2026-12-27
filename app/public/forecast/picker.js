// Choosing a spot: a sign with the name, arrows to step along, and a drawn map with every spot on it.
import { SPOTS } from '../config.js';
import { $, el, svg } from '../ui/dom.js';
import { glance } from '../now.js';
import { live, danger } from './live.js';
import { islandMap } from './island-map.js';

const look = (s) =>
  glance(s, { state: live.state, series: live.series, now: Date.now(), lightning: danger(s, Date.now()) });

function openMap(chosen, choose) {
  const box = $('#pickbox'),
    pick = (id) => {
      $('#pick').close();
      choose(id);
    },
    seen = new Map(SPOTS.map((s) => [s.id, look(s)]));
  box.replaceChildren(
    el('h2', { textContent: 'Where are you fishing?' }),
    islandMap({ chosen, choose: pick, tone: (s) => seen.get(s.id).tone }),
    el(
      'ul',
      { className: 'placelist' },
      ...SPOTS.map((s) =>
        el(
          'li',
          {},
          el(
            'button',
            {
              type: 'button',
              className: `place ${seen.get(s.id).tone}`,
              ariaPressed: String(s.id === chosen),
              onclick: () => pick(s.id),
            },
            el('b', { textContent: s.name }),
            el('small', { textContent: seen.get(s.id).text }),
          ),
        ),
      ),
    ),
    el('p', { className: 'soft', textContent: 'A simple drawing, not a map for finding your way.' }),
  );
  $('#pick').showModal();
}
const arrow = (d) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d }));
export function drawSign(box, chosen, choose) {
  const at = SPOTS.findIndex((s) => s.id === chosen),
    step = (n) => SPOTS[(at + n + SPOTS.length) % SPOTS.length],
    side = (n, d) =>
      el(
        'button',
        {
          type: 'button',
          className: 'step',
          ariaLabel: `Go to ${step(n).name}`,
          onclick: () => choose(step(n).id),
        },
        arrow(d),
      );
  if (box.dataset.spot === chosen) return; // leave it alone, so it only bounces when the spot changes
  box.dataset.spot = chosen;
  box.replaceChildren(
    side(-1, 'M15 5l-7 7 7 7'),
    el(
      'button',
      { type: 'button', className: 'sign', onclick: () => openMap(chosen, choose) },
      el('b', { textContent: SPOTS[at].name }),
      el('small', { textContent: 'Open the map' }),
    ),
    side(1, 'M9 5l7 7-7 7'),
  );
}
