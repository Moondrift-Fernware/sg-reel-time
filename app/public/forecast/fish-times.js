// "Pick a fish and bait": when and where each kind of fish is logged most. Only shown when the catch summary is there.
import { bestBets, delivered, bring, seasonOf, SEASONS, PARTS, TIME_TEST, whenToGo, today } from '../bets.js';
import { $, el } from '../ui/dom.js';
import { HOUR, fmt, clock, day } from '../ui/time.js';
import { live } from './live.js';

export async function setUpFishTimes() {
  fetch('/targets.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((T) => {
      if (!Object.keys(T).length) {
        $('#bets').remove();
        return $('#where').remove();
      }
      $('#want').append(
        ...Object.entries(T).map(([k, v]) => el('option', { value: k, textContent: v.label })),
      );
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
          const h = live.state.weather.spots[id];
          if (!h) return '';
          let mm = 0,
            n = 0;
          for (let t = w.start; t < w.end; t += HOUR)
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
}
