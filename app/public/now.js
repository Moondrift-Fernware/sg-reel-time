// The main screen: one spot, its next window, the tide wave, live weather and recent catches.
import { SPOTS } from './config.js';
import { windows, verdict, ageOf, roundTime, HEAVY_RAIN, dayPlan, pickOf, fits, outlook } from './today.js';
import { el, svg } from './ui/dom.js';
import { MIN, HOUR, fmt, clock } from './ui/time.js';
import { flow, metres, nearestStrike, pace } from './forecast/numbers.js';

const dayNo = (t) => Math.floor((t + 8 * HOUR) / 864e5);
const near15 = (t) => clock(roundTime(t)),
  span = (w) => `${near15(w.start)} to ${near15(w.end)}`;
const wait = (ms) => {
  const m = Math.max(1, Math.round(ms / MIN));
  return m < 60
    ? `${m} min`
    : m < 360
      ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
      : `about ${Math.round(m / 60)} hours`;
};
const when = (t, now) => {
    const d = dayNo(t) - dayNo(now);
    return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : fmt(t, { weekday: 'long' });
  },
  starts = (w, now) => `${when(w.start, now)}, in ${wait(w.start - now)}`;

// Our fish rides the tide. Tap it and it jumps.
function fish(x, y, tilt) {
  const picture = {
      href: 'art/fishy.webp',
      x: -13,
      y: -9,
      width: 26,
      height: 17.7,
    },
    g = svg('g', { class: 'fish' }, svg('image', picture)),
    out = svg('g', { transform: `translate(${x} ${y}) rotate(${tilt})`, class: 'rider' }, g);
  out.onclick = () => {
    g.classList.remove('jump');
    void g.getBoundingClientRect();
    g.classList.add('jump');
  };
  g.onanimationend = () => g.classList.remove('jump');
  return out;
}
function wave(spot, now, series, day = null) {
  const W = 360,
    a = day ?? (Math.floor((now - HOUR) / (HOUR / 2)) * HOUR) / 2,
    b = a + (day == null ? 25 : 24) * HOUR,
    X = (t) => ((t - a) / (b - a)) * W,
    HT = 176,
    pts = [];
  for (let t = a; t <= b; t += HOUR / 4) {
    const h = series.at(spot.tide, t);
    if (h != null) pts.push({ t, h });
  }
  if (pts.length < 90) return null;
  const hi = Math.max(...pts.map((p) => p.h)),
    lo = Math.min(...pts.map((p) => p.h)),
    Y = (h) => 52 + ((hi - h) / (hi - lo)) * 68,
    floor = 152,
    path = (l) => l.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(p.h).toFixed(1)}`).join('');
  const area = (l) => `${path(l)}L${X(l.at(-1).t).toFixed(1)} ${floor}L${X(l[0].t).toFixed(1)} ${floor}Z`,
    at = (t) => ({ t, h: series.at(spot.tide, t) }),
    text = (x, y, s, c = '', anchor = 'middle') => {
      const e = svg('text', { x, y, 'text-anchor': anchor, class: c });
      e.textContent = s;
      return e;
    };
  const g = svg(
    'svg',
    {
      viewBox: `0 0 ${W} ${HT}`,
      role: 'img',
      'aria-label': `Tide ${day == null ? 'for the next 24 hours' : `on ${fmt(day, { day: 'numeric', month: 'long' })}`} at ${spot.name}`,
    },
    svg('path', { d: area(pts), class: 'sea' }),
  );
  for (let m = Math.floor((a + 8 * HOUR) / (24 * HOUR)) * 24 * HOUR - 8 * HOUR; m < b; m += 24 * HOUR)
    for (const [p, q, c] of [
      [-5, 7, 'moon'],
      [7, 19, 'sun'],
    ]) {
      const s = Math.max(a, m + p * HOUR),
        e = Math.min(b, m + q * HOUR);
      if (e <= s) continue;
      if (c === 'moon')
        g.prepend(svg('rect', { x: X(s), y: 0, width: X(e) - X(s), height: floor, class: 'night' }));
      if (e - s > 3 * HOUR) {
        const x = (X(s) + X(e)) / 2;
        g.append(
          c === 'sun'
            ? svg('circle', { cx: x, cy: 11, r: 5.5, class: 'sun' })
            : svg('path', { d: `M${x + 2} 5a6 6 0 1 0 4 10a7 7 0 0 1-4-10z`, class: 'moon' }),
        );
      }
    }
  const W2 = windows(spot, a, b, series);
  for (const w of W2) {
    const s = Math.max(a, w.start),
      e = Math.min(b, w.end);
    if (e - s < 5 * MIN) continue;
    const l = [at(s), ...pts.filter((p) => p.t > s && p.t < e), at(e)];
    g.append(svg('path', { d: area(l), class: 'win' }), svg('path', { d: path(l), class: 'winline' }));
  }
  g.prepend(svg('path', { d: path(pts), class: 'line' }));
  for (const t of series.tideTurns(spot.tide, a, b)) {
    const x = X(t.t);
    if (x < 22 || x > W - 6) continue;
    const tx = Math.max(44, Math.min(W - 44, x)),
      ty = t.kind === 'high' ? Y(t.h) - 22 : Math.min(floor - 18, Y(t.h) + 15);
    g.append(
      text(tx, ty, `${t.kind === 'high' ? 'High' : 'Low'} ${near15(t.t)}`, t.kind),
      text(tx, ty + 13, metres(t.h), t.kind),
    );
  }
  for (let t = Math.ceil((a + 8 * HOUR) / (6 * HOUR)) * 6 * HOUR - 8 * HOUR; t < b; t += 6 * HOUR)
    if (X(t) > 14 && X(t) < W - 14 && (day != null || Math.abs(X(t) - X(now)) > 40))
      g.append(
        text(
          Math.min(W - 28, X(t)),
          HT - 6,
          clock(t).replace('12am', 'midnight').replace('12pm', 'noon'),
          'axis',
        ),
      );
  const n = at(now),
    rise = at(now + HOUR / 2).h - at(now - HOUR / 2).h;
  if (day == null)
    g.append(
      svg('line', { x1: X(now), x2: X(now), y1: 14, y2: floor, class: 'nowline' }),
      text(Math.max(14, X(now)), HT - 6, 'Now', 'axis strong'),
    );
  if (day == null) g.append(fish(Math.max(14, X(now)), Y(n.h) - 1, Math.max(-28, Math.min(28, -rise * 26))));
  const line = svg('line', { y1: 14, y2: floor, class: 'touch', visibility: 'hidden' }),
    tip = el('p', { className: 'tip' }),
    tell = (label, t) => {
      const h = series.at(spot.tide, t),
        rate = series.rate(spot.tide, t) ?? 0;
      tip.textContent = `${label}: ${metres(h)}, ${Math.abs(rate) < 0.06 ? 'turning' : rate > 0 ? 'rising' : 'falling'}`;
    };
  if (day == null) tell('Now', now);
  else tip.textContent = 'Touch the graph to see any time';
  g.append(line);
  g.onpointermove = g.onpointerdown = (e) => {
    const r = g.getBoundingClientRect(),
      t = Math.max(a, Math.min(b, a + ((e.clientX - r.left) / r.width) * (b - a)));
    line.setAttribute('x1', X(t));
    line.setAttribute('x2', X(t));
    line.setAttribute('visibility', 'visible');
    tell(near15(t), t);
  };
  return el('div', { className: 'wave' }, g, tip);
}
// Everything beyond the essentials, folded away
const extras = (box, rows, ...notes) =>
  el(
    'details',
    { className: 'why2', open: !!box.querySelector('.why2')?.open },
    el('summary', { textContent: 'More details' }),
    el(
      'dl',
      {},
      ...rows
        .filter((x) => x?.[1])
        .flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]),
    ),
    ...notes.filter(Boolean).map((x) => el('p', { textContent: x })),
  );
const tideRow = (s, series, t) => [
    'Tide',
    [metres(series.at(s.tide, t)), pace(series.rate(s.tide, t))?.toLowerCase()].filter(Boolean).join(', '),
  ],
  currentRow = (s, series, t) => s.current && ['Current', flow(series.at(s.current, t))],
  SOURCE = '0 m is average sea level. Tide and current are calculated. Weather is from NEA and Open-Meteo.';
const HEAD = {
  go: 'Good time now',
  unsure: 'Good tide now',
  later: 'Next best window',
  stop: "Don't go now",
  wait: 'Hold off for now',
  none: 'No proven best time here yet',
  nodata: 'No tide data',
};
// A day further ahead: tide windows are known, the weather mostly isn't.
function drawPlan(box, s, { state, series, now, day, part, more, back }) {
  const plan = dayPlan(s, day, series),
    suits = part && fits(plan, day, part),
    w = pickOf(plan, day, part),
    rest = plan.filter((x) => x !== w),
    before = (x) => (x.start < day ? `${near15(x.start)} the night before to ${near15(x.end)}` : span(x)),
    name = fmt(day, { weekday: 'long', day: 'numeric', month: 'long' }),
    o = w && outlook(state.weather.spots[s.id], w);
  const later = rest.map((x) => (s.highWater ? before(x) : near15(x.high))).join(' and ');
  box.replaceChildren(
    el(
      'div',
      { className: 'status plan', role: 'status' },
      el('p', { className: 'pill', textContent: name }),
      el('p', {
        className: 'big',
        textContent: !w ? 'No tide data' : s.highWater ? before(w) : `High tide ${near15(w.high)}`,
      }),
      w
        ? el('p', {
            className: 'sub',
            textContent: `${s.highWater ? (suits ? `Suits your ${part}.` : 'Best window for daytime.') : 'No proven best time here yet. This is just the tide.'}${later ? ` ${s.highWater ? 'Also' : 'Also high at'} ${later}.` : ''}`,
          })
        : null,
    ),
    s.heads ? el('p', { className: 'then', textContent: s.heads }) : '',
    wave(s, now, series, day) ?? '',
    el(
      'ul',
      { className: 'pills' },
      ...(o
        ? [
            note('drop', o.rain >= 1 ? 'Rain likely' : 'Little or no rain'),
            note('wind', `Wind up to ${Math.round(o.wind)} km/h`),
          ]
        : [note('cloud', 'No weather forecast yet', 'dim')]),
    ),
    w
      ? extras(
          box,
          [
            ['High tide', `${near15(w.high)}, ${metres(w.h)}`],
            currentRow(s, series, w.high),
            ['Rain', o && `${o.rain.toFixed(1)} mm in the window`],
          ],
          SOURCE,
          'Check the weather again on the day.',
        )
      : '',
    el(
      'div',
      { className: 'two' },
      el('button', { textContent: 'Back to today', onclick: back }),
      el('button', { textContent: 'About this spot', onclick: () => more(s.id) }),
    ),
  );
}
// What a spot is like right now
function check(s, { state, series, now, lightning }) {
  const old = !state.now || now - state.now > 20 * MIN,
    near = (!old && state.near?.[s.id]) || {};
  return {
    near,
    v: verdict(s, now, series, { lightning, wind: near.wind ?? null, forecast: near.forecast ?? null }),
  };
}
// One short line for the list of spots
export function glance(s, about) {
  if (!about.series) return { text: '', tone: '' };
  const { v } = check(s, about);
  if (v.level === 'stop' || v.level === 'wait') return { text: `${v.why}, so not now`, tone: 'bad' };
  if (v.level === 'go') return { text: `Good time now, until ${near15(v.current.end)}`, tone: 'go' };
  if (v.level === 'unsure')
    return { text: `Good tide until ${near15(v.current.end)}, check the sky`, tone: '' };
  if (v.level === 'later') return { text: `Next window ${span(v.next)}`, tone: '' };
  return { text: v.level === 'none' ? 'No proven best time yet' : 'No tide data', tone: '' };
}
// Small round pictures for the weather notes
const ICONS = {
  bolt: 'M13 3L6 13h5l-1 8 8-11h-5z',
  wind: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7',
  drop: 'M12 3q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12z',
  cloud: 'M7 18a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.5 1A3.5 3.5 0 0 1 17 18z',
};
const note = (icon, text, cls = '') =>
  el(
    'li',
    { className: `${icon} ${cls}` },
    svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONS[icon] })),
    el('span', { textContent: text }),
  );
export function drawNow(box, id, { state, series, now, lightning, more, day = null, part = null, back }) {
  const s = SPOTS.find((x) => x.id === id);
  if (day != null) return drawPlan(box, s, { state, series, now, day, part, more, back });
  const { near: n, v } = check(s, { state, series, now, lightning }),
    then = v.current ? v.next : windows(s, now, now + 2 * 864e5, series).filter((w) => w.start > now)[1];
  const bad = v.level === 'stop' || v.level === 'wait',
    main = v.current ?? v.next,
    high = series.tideTurns(s.tide, now, now + 14 * HOUR).find((x) => x.kind === 'high');
  const big = bad
    ? v.why
    : ['go', 'unsure'].includes(v.level)
      ? `Until ${near15(v.current.end)}`
      : v.level === 'later'
        ? span(v.next)
        : high
          ? `High tide ${near15(high.t)}`
          : 'Try again later';
  const sub = bad
    ? main
      ? `Best window: ${when(main.start, now).toLowerCase()}, ${span(main)}`
      : 'Wait until it clears.'
    : v.level === 'unsure'
      ? "Can't check lightning. Look at the sky first."
      : v.level === 'later'
        ? starts(v.next, now)
        : v.level === 'go'
          ? `High tide ${near15(v.current.high)}`
          : v.level === 'none'
            ? 'This is just the tide.'
            : null;
  const L = {
    danger: ['Lightning nearby', 'bad'],
    unknown: ['Lightning: no reading', 'dim'],
    clear: ['No lightning nearby', ''],
  }[lightning];
  const c = state.recent?.[id] ?? [],
    cap = (x) => x[0].toUpperCase() + x.slice(1),
    k = state.check;
  const strike = nearestStrike(s, state.weather.lightning, now),
    hour = state.weather.spots[id]?.[Math.floor(now / HOUR) * HOUR];
  box.replaceChildren(
    el(
      'div',
      { className: `status ${v.level}`, role: 'status' },
      el('p', { className: 'pill', textContent: HEAD[v.level] }),
      el('p', { className: 'big', textContent: big }),
      sub ? el('p', { className: 'sub', textContent: sub }) : null,
    ),
    s.heads ? el('p', { className: 'then', textContent: s.heads }) : '',
    wave(s, now, series) ?? '',
    el(
      'ul',
      { className: 'pills' },
      note('bolt', ...L),
      note(
        'wind',
        n.wind == null ? 'Wind: no reading' : `Wind ${Math.round(n.wind)} km/h`,
        n.wind == null ? 'dim' : v.why?.includes('wind') ? 'bad' : '',
      ),
      note(
        'drop',
        n.rain == null ? 'Rain: no reading' : n.rain > 0 ? 'Raining now' : 'Dry now',
        n.rain == null ? 'dim' : '',
      ),
      n.forecast
        ? note(
            'cloud',
            `${cap(n.forecast.replace(/\s*\((?:Day|Night)\)/, '').toLowerCase())} until ${clock(n.forecastEnd)}`,
            /thunder/i.test(n.forecast) ? 'bad' : '',
          )
        : null,
      n.rain24 >= HEAVY_RAIN ? note('drop', 'Water may be murky', 'note') : null,
    ),
    el(
      'section',
      { className: 'recent' },
      el('h2', { textContent: 'Caught here lately' }),
      c.length
        ? el(
            'ul',
            {},
            ...c
              .slice(0, 3)
              .map((x) =>
                el(
                  'li',
                  {},
                  el('b', { textContent: cap(x.fish) }),
                  el('span', { textContent: ageOf(x.date, now) }),
                ),
              ),
          )
        : el('p', {
            className: 'soft',
            textContent: state.recent ? 'Nothing this week.' : "Catches can't be loaded right now.",
          }),
    ),
    then && v.level !== 'none'
      ? el('p', {
          className: 'then',
          textContent: `${bad ? 'After that' : 'Then'}: ${when(then.start, now).toLowerCase()}, ${span(then)}`,
        })
      : '',
    extras(
      box,
      [
        tideRow(s, series, now),
        currentRow(s, series, now),
        [
          'Wind',
          n.wind != null &&
            `${Math.round(n.wind)} km/h, ${n.windKm.toFixed(1)} km away${n.windAt ? ` at ${clock(n.windAt)}` : ''}`,
        ],
        [
          'Rain',
          n.rain != null &&
            `${n.rain.toFixed(1)} mm in 5 min${n.rain24 == null ? '' : `, ${n.rain24.toFixed(1)} mm in 24 hours`}`,
        ],
        [
          'Lightning',
          lightning !== 'unknown' &&
            (strike == null ? 'None in 30 min' : `Nearest ${Math.round(strike)} km away`),
        ],
        [
          'This hour',
          hour?.wind != null &&
            hour.rain != null &&
            `Forecast ${Math.round(hour.wind)} km/h wind, ${hour.rain.toFixed(1)} mm rain`,
        ],
      ],
      SOURCE,
      s.highWater
        ? 'Promising, not proven: catches were logged about 1.4 times as often near high tide. People may just go then.'
        : 'Not enough timed catches here to test a best time.',
      k?.outings && s.highWater
        ? `So far ${k.inside} of ${k.outings} outings fell in a window. Luck alone gives about ${Math.round(k.expected)}.`
        : null,
      "No warning doesn't mean it's safe. Check the sky and the myENV app.",
    ),
    el('button', { className: 'more', textContent: `More about ${s.name}`, onclick: () => more(id) }),
  );
}
