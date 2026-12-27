// Singapore as a little drawn island, for picking a spot. Rough shape only, not for finding your way.
import { SPOTS } from '../config.js';
import { el, svg } from '../ui/dom.js';

const WEST = 103.55,
  NORTH = 1.5,
  SCALE = 655;
export const onMap = (lng, lat) => ({ x: (lng - WEST) * SCALE, y: (NORTH - lat) * SCALE });

const MAIN = [
  [103.637, 1.343],
  [103.662, 1.374],
  [103.69, 1.405],
  [103.703, 1.438],
  [103.73, 1.447],
  [103.77, 1.449],
  [103.798, 1.468],
  [103.817, 1.475],
  [103.838, 1.464],
  [103.866, 1.45],
  [103.878, 1.427],
  [103.905, 1.424],
  [103.926, 1.406],
  [103.94, 1.387],
  [103.965, 1.387],
  [103.988, 1.394],
  [104.01, 1.386],
  [104.032, 1.37],
  [104.035, 1.345],
  [104.012, 1.316],
  [103.975, 1.312],
  [103.94, 1.304],
  [103.9, 1.297],
  [103.872, 1.284],
  [103.862, 1.27],
  [103.842, 1.267],
  [103.82, 1.262],
  [103.8, 1.266],
  [103.775, 1.277],
  [103.752, 1.291],
  [103.72, 1.303],
  [103.688, 1.306],
  [103.664, 1.298],
  [103.648, 1.25],
  [103.624, 1.222],
  [103.607, 1.232],
  [103.612, 1.275],
  [103.622, 1.315],
];
const JOHOR = [
  [103.5, 1.56],
  [103.5, 1.336],
  [103.55, 1.334],
  [103.594, 1.336],
  [103.622, 1.368],
  [103.654, 1.41],
  [103.692, 1.452],
  [103.735, 1.464],
  [103.772, 1.464],
  [103.8, 1.484],
  [103.835, 1.481],
  [103.872, 1.464],
  [103.92, 1.438],
  [103.985, 1.434],
  [104.03, 1.45],
  [104.12, 1.44],
  [104.12, 1.56],
];
export const COAST = [...MAIN, ...JOHOR];
const SMALL = [
  [
    [103.665, 1.28],
    [103.7, 1.293],
    [103.735, 1.283],
    [103.742, 1.262],
    [103.71, 1.246],
    [103.672, 1.252],
  ], // Jurong Island
  [
    [103.808, 1.257],
    [103.83, 1.256],
    [103.848, 1.247],
    [103.836, 1.239],
    [103.812, 1.248],
  ], // Sentosa
  [
    [103.935, 1.41],
    [103.962, 1.423],
    [103.99, 1.412],
    [103.985, 1.402],
    [103.955, 1.403],
  ], // Ubin
  [
    [104.025, 1.415],
    [104.05, 1.426],
    [104.068, 1.408],
    [104.05, 1.392],
    [104.03, 1.4],
  ], // Tekong
];
// Rounds the corners by curving through each point
function smooth(points) {
  const p = points.map(([lng, lat]) => onMap(lng, lat)),
    at = (i) => p[(i + p.length) % p.length],
    f = (v) => v.toFixed(1);
  let d = `M${f(p[0].x)} ${f(p[0].y)}`;
  for (let i = 0; i < p.length; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b.x + (c.x - a.x) / 6)} ${f(b.y + (c.y - a.y) / 6)} ${f(c.x - (e.x - b.x) / 6)} ${f(c.y - (e.y - b.y) / 6)} ${f(c.x)} ${f(c.y)}`;
  }
  return d + 'Z';
}
const tree = (x, y, s = 1) =>
  svg(
    'g',
    { transform: `translate(${x} ${y}) scale(${s})` },
    svg('path', { d: 'M0 0v5', stroke: '#8a6238', 'stroke-width': 2.4 }),
    svg('circle', { cx: 0, cy: -4, r: 5.6, fill: '#3f9a57' }),
    svg('circle', { cx: -1.6, cy: -5.6, r: 2, fill: '#6fbf74' }),
  );

// chosen: spot id. tone(spot): 'go', 'bad' or ''.
export function islandMap({ chosen, tone, choose }) {
  const land = [JOHOR, MAIN, ...SMALL].map(smooth),
    picture = svg(
      'svg',
      { viewBox: '0 0 340 196', 'aria-hidden': 'true', class: 'drawn' },
      ...land.map((d) => svg('path', { d, class: 'foam' })),
      ...land.map((d) => svg('path', { d, class: 'beach' })),
      ...land.map((d, i) => svg('path', { d, class: i ? 'grass' : 'grass far' })),
      ...[
        [140, 66],
        [150, 73],
        [172, 80],
        [184, 70],
        [205, 92],
        [232, 96],
        [118, 88],
        [100, 112],
        [160, 108],
        [196, 116],
        [262, 92],
        [288, 90],
        [52, 26],
        [86, 12],
        [30, 60],
        [236, 18],
        [300, 20],
      ].map(([x, y], i) => tree(x, y, i % 3 ? 0.85 : 1)),
      ...[
        [20, 150],
        [250, 168],
        [300, 150],
        [130, 186],
      ].map(([x, y]) => svg('path', { d: `M${x} ${y}q5-5 10 0t10 0`, class: 'ripple' })),
    );
  return el(
    'div',
    { className: 'island' },
    picture,
    ...SPOTS.map((s) => {
      const { x, y } = onMap(s.lng, s.lat),
        b = el(
          'button',
          {
            type: 'button',
            className: `pin ${tone(s)}`,
            ariaPressed: String(s.id === chosen),
            ariaLabel: s.name,
            onclick: () => choose(s.id),
          },
          el('span', { textContent: s.name.replace(/ (?:Jetty|Park|Beach)$/, '') }),
        );
      b.style.cssText = `left:${((x / 340) * 100).toFixed(2)}%;top:${((y / 196) * 100).toFixed(2)}%`;
      b.dataset.spot = s.id;
      return b;
    }),
  );
}
