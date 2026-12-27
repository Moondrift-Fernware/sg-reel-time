// The main screen: one spot, its next window, the tide wave, live weather and recent catches.
import { SPOTS } from './config.js';
import { windows, verdict, ageOf, roundTime, HEAVY_RAIN, dayPlan, pickOf, fits, outlook } from './today.js';
import { el, svg } from './ui/dom.js';
import { MIN, HOUR, fmt, clock } from './ui/time.js';
import { flow, height, hoursIn, nearestStrike, pace } from './forecast/numbers.js';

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
function wave(spot, now, series, day = null, hours = null) {
  const W = 360,
    a = day ?? (Math.floor((now - HOUR) / (HOUR / 2)) * HOUR) / 2,
    b = a + (day == null ? 25 : 24) * HOUR,
    X = (t) => ((t - a) / (b - a)) * W,
    sky = hoursIn(hours, a, b), // hourly wind and rain, when there is a forecast for this day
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
      text(
        tx,
        ty + 13,
        `${Math.abs(t.h) < 0.05 ? '' : t.h > 0 ? '+' : '\u2212'}${Math.abs(t.h).toFixed(1)} m`,
        t.kind,
      ),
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
    read = (t) => {
      const h = sky.find((x) => t >= x.t && t < x.t + HOUR),
        moving = spot.current ? flow(series.at(spot.current, t)) : null;
      return [
        `Tide ${height(series.at(spot.tide, t))?.toLowerCase() ?? 'unknown'}, ${pace(series.rate(spot.tide, t))?.toLowerCase() ?? 'no pace'}`,
        moving && `Current ${moving === 'Almost still' ? 'almost still' : `about ${moving}`}`,
        h && `Forecast: wind ${Math.round(h.wind)} km/h, rain ${h.rain.toFixed(1)} mm`,
        W2.some((w) => t >= w.start && t < w.end) && 'In a best window',
      ].filter(Boolean);
    },
    tip = el('div', { className: 'tip' }),
    tell = (label, t) =>
      tip.replaceChildren(
        el('b', { textContent: label }),
        ...read(t).map((x) => el('span', { textContent: x })),
      );
  if (day == null) tell('Now', now);
  else {
    const high = pickOf(dayPlan(spot, day, series), day)?.high ?? day + 12 * HOUR;
    tell(near15(high), high);
  }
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
// Which numbers are live, and which are worked out
const sources = (near, state) =>
  [
    'Heights are compared with average sea level. Tide and current are worked out from past records, not measured live.',
    near?.windAt || near?.rainAt
      ? `Live wind, rain and lightning: NEA, read at ${clock(near.windAt ?? near.rainAt)}.`
      : near && 'Live wind and rain come from NEA, but there is no reading right now.',
    state.weather.hourlyAt && `Hourly wind and rain: Open-Meteo forecast, ${clock(state.weather.hourlyAt)}.`,
  ]
    .filter(Boolean)
    .join(' ');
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
    wave(s, now, series, day, state.weather.spots[s.id]) ?? '',
    el(
      'ul',
      { className: 'pills' },
      ...(o
        ? [
            note('drop', o.rain >= 1 ? 'Rain forecast then' : 'Little or no rain forecast then'),
            note('wind', `Wind up to ${Math.round(o.wind)} km/h forecast`),
          ]
        : [note('cloud', 'Too early for a weather forecast', 'dim')]),
    ),
    el('p', { className: 'sources', textContent: sources(null, state) }),
    el('p', { className: 'then', textContent: 'Check again on the day for lightning, wind and rain.' }),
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
const note = (icon, text, cls = '', more = '') =>
  el(
    'li',
    { className: `${icon} ${cls}` },
    svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONS[icon] })),
    el('span', { textContent: text }, more ? el('small', { textContent: more }) : null),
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
      ? "Lightning can't be checked right now. Look at the sky first."
      : v.level === 'later'
        ? starts(v.next, now)
        : v.level === 'go'
          ? `High tide ${near15(v.current.high)}`
          : v.level === 'none'
            ? "We can't test high tide here yet. This is just the tide."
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
    from = (name, far) =>
      name ? `${/^S\d+$/.test(name) ? 'Station' : 'At'} ${name}, ${far.toFixed(1)} km away` : '';
  const openWhy = box.querySelector('.why2')?.open;
  box.replaceChildren(
    el(
      'div',
      { className: `status ${v.level}`, role: 'status' },
      el('p', { className: 'pill', textContent: HEAD[v.level] }),
      el('p', { className: 'big', textContent: big }),
      sub ? el('p', { className: 'sub', textContent: sub }) : null,
    ),
    s.heads ? el('p', { className: 'then', textContent: s.heads }) : '',
    wave(s, now, series, null, state.weather.spots[id]) ?? '',
    el(
      'ul',
      { className: 'pills' },
      note(
        'bolt',
        ...L,
        lightning === 'unknown'
          ? ''
          : strike == null
            ? 'None in the last 30 min'
            : `Nearest ${Math.round(strike)} km away`,
      ),
      note(
        'wind',
        n.wind == null ? 'Wind: no reading' : `Wind ${Math.round(n.wind)} km/h now`,
        n.wind == null ? 'dim' : v.why?.includes('wind') ? 'bad' : '',
        from(n.windName, n.windKm),
      ),
      note(
        'drop',
        n.rain == null ? 'Rain: no reading' : n.rain > 0 ? 'Raining now' : 'Dry now',
        n.rain == null ? 'dim' : '',
        n.rain == null
          ? ''
          : `${n.rain.toFixed(1)} mm in 5 min${n.rain24 == null ? '' : `, ${n.rain24.toFixed(1)} mm in 24 hours`}`,
      ),
      n.forecast
        ? note(
            'cloud',
            `${cap(n.forecast.replace(/\s*\((?:Day|Night)\)/, '').toLowerCase())} forecast until ${clock(n.forecastEnd)}`,
            /thunder/i.test(n.forecast) ? 'bad' : '',
          )
        : null,
      n.rain24 >= HEAVY_RAIN ? note('drop', 'Heavy rain earlier, water may be murky', 'note') : null,
    ),
    el('p', { className: 'sources', textContent: sources(n, state) }),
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
            textContent: state.recent
              ? 'Nothing logged here this week. Snap a fish to be the first.'
              : "Catches can't be loaded right now.",
          }),
    ),
    then && v.level !== 'none'
      ? el('p', {
          className: 'then',
          textContent: `${bad ? 'After that' : 'Then'}: ${when(then.start, now).toLowerCase()}, ${span(then)}`,
        })
      : '',
    el(
      'details',
      { className: 'why2', open: !!openWhy },
      el('summary', { textContent: s.highWater ? 'Promising, not proven' : 'Why no best time?' }),
      ...(s.highWater
        ? [
            el('p', {
              textContent:
                'At Singapore jetties and sea walls, catches were logged about 1.4 times as often within 2 hours of high tide as at the same time on other days (391 outings, 70 people). People may simply choose to go then.',
            }),
            el('p', {
              textContent: `Rough check, not proof: ${k?.outings ? `${k.inside} of ${k.outings} logged outings since we started fell in a window. Luck alone would give about ${Math.round(k.expected)}.` : "each day's windows are saved beforehand and compared with catches logged later. None to compare yet."}`,
            }),
          ]
        : [el('p', { textContent: "We don't have enough timed catches here to test it." })]),
      el('p', {
        textContent:
          "Wind and rain are from the nearest NEA station. A clear badge doesn't mean it's safe, so check the sky and the myENV app.",
      }),
    ),
    el('button', { className: 'more', textContent: `More about ${s.name}`, onclick: () => more(id) }),
  );
}
