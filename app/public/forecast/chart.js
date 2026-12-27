// A small line or bar chart you can touch to read.
import { el, svg } from '../ui/dom.js';
import { clock } from '../ui/time.js';

export function chart(pts, { lo, hi, base, color, describe, marks = [] }) {
  const W = 340,
    HT = 130,
    x = (i) => 8 + (i / (pts.length - 1)) * (W - 16),
    y = (v) => 12 + ((hi - v) / (hi - lo)) * (HT - 36);
  const tip = el('div', { className: 'tip', textContent: 'Touch the chart for details.' }),
    line = svg('line', {
      y1: 8,
      y2: HT - 22,
      stroke: 'var(--soft)',
      'stroke-width': 1,
      visibility: 'hidden',
    });
  const g = svg(
    'svg',
    { viewBox: `0 0 ${W} ${HT}`, role: 'img', 'aria-label': 'Next 24 hours' },
    svg('line', { x1: 8, x2: W - 8, y1: y(base), y2: y(base), stroke: 'var(--line)' }),
  );
  if (color)
    pts.forEach((p, i) => {
      const top = Math.min(y(p.v), y(base)),
        h = Math.max(2, Math.abs(y(p.v) - y(base)));
      g.append(svg('rect', { x: x(i) - 3.5, width: 7, y: top, height: h, rx: 2, fill: color(p.v) }));
    });
  else
    g.append(
      svg('path', {
        d: pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(''),
        fill: 'none',
        stroke: 'var(--better)',
        'stroke-width': 2,
      }),
    );
  for (const m of marks) {
    const t = svg('text', {
      x: Math.max(24, Math.min(W - 24, 8 + ((m.t - pts[0].t) / (pts.at(-1).t - pts[0].t)) * (W - 16))),
      y: y(m.v) + (m.up ? -4 : 13),
      'text-anchor': 'middle',
    });
    t.textContent = m.text;
    g.append(t);
  }
  for (let i = 0; i < pts.length; i += 12) {
    const t = svg('text', {
      x: x(i),
      y: HT - 5,
      'text-anchor': i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle',
    });
    t.textContent = i ? clock(pts[i].t) : 'Now';
    g.append(t);
  }
  g.append(line);
  g.onpointermove = g.onpointerdown = (e) => {
    const b = g.getBoundingClientRect(),
      i = Math.max(
        0,
        Math.min(
          pts.length - 1,
          Math.round(((((e.clientX - b.left) / b.width) * W - 8) / (W - 16)) * (pts.length - 1)),
        ),
      );
    line.setAttribute('x1', x(i));
    line.setAttribute('x2', x(i));
    line.setAttribute('visibility', 'visible');
    tip.textContent = `${clock(pts[i].t)}: ${describe(pts[i])}`;
  };
  return el('div', { className: 'chart' }, g, tip);
}
