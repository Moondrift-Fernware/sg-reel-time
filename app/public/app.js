import { SPOTS, SPECIES, RULES, TESTED, STUDY } from './config.js';
import { drawNow } from './now.js';
import { drawDays, drawMonth } from './calendar.js';
import { PLACES } from './places.js';
import { makeSeries, sgDay, conditions, lightningNear } from './engine.js';
import { predict } from './learn.js';
import { bestBets, delivered, bring, seasonOf, SEASONS, PARTS, TIME_TEST, whenToGo, today } from './bets.js';
const $ = (s) => document.querySelector(s),
  H = 3600e3,
  STEP = H / 2,
  TZ = 'Asia/Singapore';
const fmt = (t, o) => new Intl.DateTimeFormat('en-SG', { timeZone: TZ, ...o }).format(t);
const clock = (t) =>
  fmt(Math.round(t / 6e4) * 6e4, { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(':00', '')
    .replace(/\s/g, '')
    .toLowerCase();
const day = (t) => fmt(t, { weekday: 'short', day: 'numeric', month: 'short' });
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter((k) => k != null));
  return e;
};
let caught = {},
  series,
  state = { weather: { spots: {}, hourlyAt: null, lightning: null }, bites: [], stats: {}, scorecard: null },
  online = false,
  open = null;
const me = () => {
  try {
    let i = localStorage.getItem('id');
    if (!i) localStorage.setItem('id', (i = Math.random().toString(36).slice(2)));
    return i;
  } catch {
    return null;
  }
};
const species = () => $('#species').value,
  wx = (s) => (state.weather.spots[s.id] ? { hours: state.weather.spots[s.id] } : null);
const danger = (s, now) => lightningNear(s, state.weather.lightning, now);
// Percentages appear only after the forecast has passed its own test on real local trips.
const odds = (s, t) => (state.learn?.ready ? predict(state.learn.model, s.id, t, RULES.windowHours) : null);
const best = (s, now) => {
  if (!state.learn?.ready) return null;
  let b = null;
  for (let i = 0; i < 48; i++) {
    const t = Math.ceil(now / STEP) * STEP + i * STEP,
      p = odds(s, t + (RULES.windowHours * H) / 2);
    if (!b || p > b.p) b = { t, p };
  }
  return b;
};
const ranked = (now) =>
  SPOTS.map((s) => ({ s, d: danger(s, now), b: best(s, now) })).sort(
    (a, b) =>
      (a.d === 'danger') - (b.d === 'danger') ||
      (b.b?.p ?? 0) - (a.b?.p ?? 0) ||
      (caught[b.s.id]?.anglers ?? 0) - (caught[a.s.id]?.anglers ?? 0),
  );
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const taps = (s) => {
  const b = state.bites.filter(
    (x) => x.spot === s.id && x.kind !== 'nothing' && Date.now() - x.at < 2 * H,
  ).length;
  return b ? `${b} bite${b > 1 ? 's' : ''} reported in the last 2 hours.` : null;
};
const recorded = (s) => {
  const c = caught[s.id];
  return c?.fish.length
    ? `${c.records < 30 ? `Only ${c.records} record${c.records > 1 ? 's' : ''} so far` : `${c.records} records`}: ${list(c.fish.slice(0, 4).map((f) => f[0]))}.`
    : 'No catch records yet.';
};
let map,
  marks = {};
function drawMap(now) {
  if (!window.L || !$('#g-map').open) return; // a map made while hidden comes out blank
  if (!map) {
    map = L.map('map', { zoomControl: true, scrollWheelZoom: false }).fitBounds(
      SPOTS.map((s) => [s.lat, s.lng]),
      { padding: [40, 24] },
    );
    L.tileLayer(`https://www.onemap.gov.sg/maps/tiles/${'Default'}/{z}/{x}/{y}.png`, {
      minZoom: 10,
      minNativeZoom: 11,
      maxZoom: 18,
      attribution:
        '<a href="https://www.onemap.gov.sg/">OneMap</a> &copy; contributors, <a href="https://www.sla.gov.sg/">Singapore Land Authority</a>',
    }).addTo(map);
    for (const s of SPOTS) {
      const rings = [30, 20, 9].map((r) =>
        L.circleMarker([s.lat, s.lng], { radius: r, weight: 0 })
          .addTo(map)
          .on('click', () => show(s.id)),
      );
      rings[0].bindTooltip(s.name, {
        permanent: true,
        direction:
          s.id === 'pasirris'
            ? 'left'
            : s.id === 'forestcity' || s.id === 'labrador'
              ? 'right'
              : s.id === 'changi'
                ? 'top'
                : 'bottom',
        offset: [
          s.id === 'changi' ? -28 : 0,
          s.id === 'changi' ? -10 : ['pasirris', 'forestcity', 'labrador'].includes(s.id) ? 0 : 10,
        ],
      });
      marks[s.id] = rings;
    }
  }
  const css = getComputedStyle(document.documentElement);
  for (const s of SPOTS) {
    const color = css.getPropertyValue(danger(s, now) === 'danger' ? '--worse' : '--better').trim();
    marks[s.id].forEach((m, i) => m.setStyle({ fillColor: color, fillOpacity: [0, 0.2, 0.95][i] }));
  }
}
function drawList(now) {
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
function drawScore() {
  const l = state.learn,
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
const NS = 'http://www.w3.org/2000/svg',
  svg = (n, a, ...k) => {
    const e = document.createElementNS(NS, n);
    for (const [x, y] of Object.entries(a)) e.setAttribute(x, y);
    e.append(...k);
    return e;
  };
function chart(pts, { lo, hi, base, color, describe, marks = [] }) {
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
function show(id) {
  open = id;
  const s = SPOTS.find((x) => x.id === id),
    now = Date.now(),
    start = Math.ceil(now / STEP) * STEP,
    ts = Array.from({ length: 49 }, (_, i) => start + i * STEP);
  const td = ts.map((t) => ({ t, v: series.at(s.tide, t) })).filter((p) => p.v != null),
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
  const c = conditions(s, now, series, wx(s)),
    n = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} m`,
    tMax = Math.max(...td.map((p) => p.v)) + 0.3,
    tMin = Math.min(...td.map((p) => p.v)) - 0.3;
  const turns = series.tideTurns(s.tide, start, ts.at(-1)),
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
    ...(state.learn?.ready
      ? [
          el('h3', { textContent: `Chance of a fish in ${RULES.windowHours} hours, by start time` }),
          chart(
            ts.map((t) => ({ t, v: 100 * odds(s, t + (RULES.windowHours * H) / 2) })),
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
    ...(caught[id]?.fish.length
      ? [
          el('p', { textContent: `${list(caught[id].fish.map(([f, n]) => `${f} (${n})`))}.` }),
          ...(caught[id].bait?.length
            ? [
                el('p', {
                  textContent: `Bait that worked most often: ${list(caught[id].bait.map(([b, n]) => `${b} (${n})`))}.`,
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
            textContent: `From ${caught[id].records} public record${caught[id].records > 1 ? 's' : ''}${caught[id].from ? `, ${caught[id].from} to ${caught[id].to}` : ''}. These are catches people shared, not your chances.`,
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
async function send(url, body) {
  try {
    const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      j = await r.json();
    if (!r.ok) return { error: j.error };
    state = j;
    draw();
    return { ok: true };
  } catch {
    return { error: 'No connection. It was not saved, try again.' };
  }
}
function draw() {
  const now = Date.now(),
    w = state.weather,
    l = SPOTS.map((s) => danger(s, now)),
    a = [];
  $('#when').textContent = `${day(now)}, ${clock(now)}`;
  if (!online) a.push('Not connected. Live weather may be old.');
  if (now > series.end - 2 * 864e5) a.push('Tide data has run out and needs updating.');
  $('#alert').hidden = !a.length;
  $('#alert').textContent = a.join(' ');
  drawMap(now);
  drawList(now);
  drawScore();
  drawSpot(now);
}
let spotId = (() => {
  try {
    return SPOTS.some((s) => s.id === localStorage.getItem('spot')) ? localStorage.getItem('spot') : 'bedok';
  } catch {
    return 'bedok';
  }
})();
let shownSpot,
  picked = null,
  monthOpen = false,
  view = null,
  dayKey = ''; // picked: midnight of the day being planned, null for today
function pickDay(t) {
  picked = t;
  monthOpen = false;
  drawSpot();
  $('#days').scrollLeft = 0;
  $('#days [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function drawDates(s, now) {
  const today = sgDay(now);
  if (picked != null && picked <= today) picked = null;
  view ??= [new Date(today + 8 * H).getUTCFullYear(), new Date(today + 8 * H).getUTCMonth(), null];
  const key = [today, picked, monthOpen, view, s.id].join('|');
  if (key === dayKey) return;
  dayKey = key; // leave it alone unless something changed, so taps and scrolling aren't lost
  drawDays($('#days'), {
    today,
    picked,
    open: monthOpen,
    choose: pickDay,
    toggle: () => {
      monthOpen = !monthOpen;
      if (monthOpen) {
        const d = new Date((picked ?? today) + 8 * H);
        view = [d.getUTCFullYear(), d.getUTCMonth(), view[2]];
      }
      drawSpot();
    },
  });
  $('#month').hidden = !monthOpen;
  if (monthOpen)
    drawMonth($('#month'), {
      spot: s,
      series,
      today,
      picked,
      view,
      choose: pickDay,
      change: (v) => {
        view = v;
        drawSpot();
      },
    });
}
function drawSpot(now = Date.now()) {
  $('#spots').replaceChildren(
    ...SPOTS.map((s) =>
      el('button', {
        textContent: s.name.replace(/ (?:Jetty|Park|Beach)$/, ''),
        ariaPressed: String(s.id === spotId),
        onclick: () => {
          spotId = s.id;
          try {
            localStorage.setItem('spot', s.id);
          } catch {}
          drawSpot();
        },
      }),
    ),
  );
  if (shownSpot !== spotId) {
    shownSpot = spotId;
    const n = $('#spots'),
      b = n.querySelector('[aria-pressed=true]');
    n.scrollLeft +=
      b.getBoundingClientRect().left - n.getBoundingClientRect().left - (n.clientWidth - b.offsetWidth) / 2;
  } // keep the chosen spot in view
  const s = SPOTS.find((x) => x.id === spotId);
  drawDates(s, now);
  drawNow($('#now'), spotId, {
    state,
    series,
    now,
    lightning: danger(s, now),
    more: show,
    day: picked,
    part: view[2],
    back: () => pickDay(null),
  });
}
$('#g-map').ontoggle = () => {
  if ($('#g-map').open) drawMap(Date.now());
};
async function pull() {
  try {
    const r = await fetch('/api/state');
    if (!r.ok) throw 0;
    state = await r.json();
    online = true;
  } catch {
    online = false;
  }
  draw();
}
$('#study').textContent =
  `From ${STUDY.trips.toLocaleString('en')} shore trips in Florida, empty ones included. It isn't Singapore, so treat it as a guide.`;
const local = (t) => new Date(t + 8 * H).toISOString().slice(0, 16),
  parse = (v) => Date.parse(v + ':00+08:00'); // form times are always Singapore time
let key;
$('#log').onclick = () => {
  const f = $('#tripform');
  f.reset();
  f.species.value = species();
  f.spot.value = open ?? spotId;
  const n = Math.floor(Date.now() / 6e5) * 6e5;
  f.start.value = local(n - 3 * H);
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
$('#species').onchange = draw;
fetch('/targets.json')
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}))
  .then((T) => {
    if (!Object.keys(T).length) {
      $('#bets').remove();
      return $('#where').remove();
    }
    $('#want').append(...Object.entries(T).map(([k, v]) => el('option', { value: k, textContent: v.label })));
    const use = (g) =>
      `${g.baits.length ? ` Try ${g.baits.join(' or ')}` : ''}${g.rig && !g.baits.includes(g.rig) ? `${g.baits.length ? '. Method: ' : ' Method: '}${g.rig}` : ''}${g.baits.length || g.rig ? '.' : ''}`;
    const month = +new Date(Date.now() + 288e5).toISOString().slice(5, 7),
      B = bestBets(T, month);
    $('#betshead').textContent = `Best bets, ${SEASONS[seasonOf(month)]}`;
    if (!B.length) $('#bets').remove();
    else
      $('#betlist').replaceChildren(
        ...B.map((b) =>
          el(
            'li',
            {},
            el('b', { textContent: `${b.fish} at ${b.place}` }),
            el('span', { className: 'times', textContent: `about ${delivered(b.times)}x` }),
            el('span', {
              className: 'soft',
              textContent: `Best ${b.part}.${use(b.bring)} Logged on ${b.withFish} of ${b.outings} outings there, by ${b.people} people.`,
            }),
          ),
        ),
      );
    const span = (w) => `${day(w.start)}, ${PARTS[w.best][2]}`,
      ago = (w) =>
        w.now ? `Best guess: now, until ${clock(w.end).replace('12pm', 'noon')}` : `Best guess: ${span(w)}`,
      wet = (id, w) => {
        const h = state.weather.spots[id];
        if (!h) return '';
        let mm = 0,
          n = 0;
        for (let t = w.start; t < w.end; t += H)
          if (h[t]?.rain != null) {
            mm += h[t].rain;
            n++;
          }
        return !n ? '' : mm >= 1 ? ' Rain is forecast then.' : ' Little or no rain forecast.';
      };
    const go = () => {
      const f = T[$('#want').value],
        now = Date.now();
      $('#whereto').hidden = !f;
      $('#whenwhy').textContent =
        `Tested by learning from catches before 2026, then checking 2026. The top times did no better than usual, so treat them as a guess. The weakest times did about ${TIME_TEST.weakest} as well as usual, so skipping those is the useful part. It isn't your chance of catching one.`;
      if (!f) {
        const s = today(T),
          h = +fmt(now, { hour: 'numeric', hourCycle: 'h23' }),
          i = PARTS.findIndex(([a, b]) => h >= a && h < b),
          n = i < 0 ? 4 : i;
        $('#answer').textContent = s[n].fish.length
          ? `Best guess now: ${s[n].fish.join(', ').toLowerCase()}.`
          : 'No top pick among these fish right now.';
        $('#slots').className = 'names';
        return $('#slots').replaceChildren(
          ...s.map((x, k) =>
            el(
              'li',
              { className: k === n ? 'top' : '' },
              el('span', { textContent: x.label }),
              el('span', { textContent: x.fish.join(', ') || 'No top pick' }),
            ),
          ),
        );
      }
      const w = whenToGo(f.model, now),
        p = f.places.find((x) => x.zone) ?? f.places[0],
        most = Math.max(...PARTS.map((_, i) => f.model.part[i] ?? 0));
      $('#answer').textContent =
        `${w ? `${ago(w)}${p ? `, ${p.name}` : ''}.${p ? wet(p.id, w) : ''}` : 'No time of day clearly stands out for this fish.'}${use(bring(f.model))} Stay as long as you can.`;
      $('#slots').className = '';
      $('#slots').replaceChildren(
        ...PARTS.map(([, , label], i) =>
          el(
            'li',
            { className: w?.best === i ? 'top' : '' },
            el('span', { textContent: label }),
            el(
              'span',
              { className: 'bar' },
              Object.assign(el('i'), {
                style: `width:${Math.round((100 * (f.model.part[i] ?? 0)) / most)}%`,
              }),
            ),
            el('span', {
              textContent:
                w?.best === i
                  ? 'Top guess'
                  : w?.worst === i
                    ? 'Skip'
                    : w && f.model.part[i] >= 0.9 * most
                      ? 'Close'
                      : '',
            }),
          ),
        ),
      );
      $('#places').replaceChildren(
        ...f.places.map((p) =>
          el(
            'li',
            {},
            el('b', { textContent: p.name }),
            el('span', {
              className: 'soft',
              textContent: `Logged on ${p.withFish} of ${p.outings} outings, by ${p.people} people.${p.zone ? '' : " We haven't confirmed fishing is allowed here."}`,
            }),
          ),
        ),
      );
      $('#wherewhy').textContent =
        `Best place first, judged by how big a share of the catches there are this fish. On anglers it hadn't seen, this scored ${f.score} for ${f.label.toLowerCase()} (a coin flip gets 50). Always follow the signs.`;
    };
    $('#want').onchange = go;
    go();
    setInterval(go, 60e3);
  });
for (const q of ['#species', '#tripform [name=species]'])
  $(q).append(...Object.entries(SPECIES).map(([k, v]) => el('option', { value: k, textContent: v.name })));
$('#tripform [name=spot]').append(...SPOTS.map((s) => el('option', { value: s.id, textContent: s.name })));
try {
  series = makeSeries(await (await fetch('/tides.json')).json());
  caught = await fetch('/caught.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  await pull();
  setInterval(pull, 60e3);
  addEventListener('caught', pull);
} catch (e) {
  console.error(e);
  $('#alert').hidden = false;
  $('#alert').textContent = 'Could not load the tide data. Check the app is running, then reload.';
}
