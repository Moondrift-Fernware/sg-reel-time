// The forecast page. Pick a spot and a day, and see when the tide is right.
import { SPOTS, STUDY } from './config.js';
import { drawNow } from './now.js';
import { drawDays, drawMonth } from './calendar.js';
import { makeSeries, sgDay } from './engine.js';
import { $, el } from './ui/dom.js';
import { HOUR, clock, day } from './ui/time.js';
import { live, danger, pull } from './forecast/live.js';
import { drawMap } from './forecast/map.js';
import { drawList, drawScore } from './forecast/spots.js';
import { show } from './forecast/spot-dialog.js';
import { setUpTripForm } from './forecast/trip-form.js';
import { setUpFishTimes } from './forecast/fish-times.js';

function draw() {
  const now = Date.now(),
    a = [];
  $('#when').textContent = `${day(now)}, ${clock(now)}`;
  if (!live.online) a.push('Not connected. Live weather may be old.');
  if (live.state.canSave === false)
    a.push("Saving isn't switched on yet, so catches and trips can't be logged.");
  for (const link of document.querySelectorAll('.addlink')) link.hidden = !live.state.canAddRecords;
  if (now > live.series.end - 2 * 864e5) a.push('Tide data has run out and needs updating.');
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
  view ??= [new Date(today + 8 * HOUR).getUTCFullYear(), new Date(today + 8 * HOUR).getUTCMonth(), null];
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
        const d = new Date((picked ?? today) + 8 * HOUR);
        view = [d.getUTCFullYear(), d.getUTCMonth(), view[2]];
      }
      drawSpot();
    },
  });
  $('#month').hidden = !monthOpen;
  if (monthOpen)
    drawMonth($('#month'), {
      spot: s,
      series: live.series,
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
    state: live.state,
    series: live.series,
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
$('#study').textContent =
  `From ${STUDY.trips.toLocaleString('en')} shore trips in Florida, empty ones included. It isn't Singapore, so treat it as a guide.`;

setUpTripForm(() => spotId);
setUpFishTimes();
$('#species').onchange = draw;
live.redraw = draw;
try {
  live.series = makeSeries(await (await fetch('/tides.json')).json());
  live.caught = await fetch('/caught.json')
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
