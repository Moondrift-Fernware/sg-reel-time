// Fetches live weather. If a feed fails, the last good copy stays with its age, and nothing is made up.
import { SPOTS } from '../public/config.js';
import { km } from '../public/engine.js';
const NEA = 'https://api-open.data.gov.sg/v2/real-time/api/',
  MIN = 60e3,
  DAY = 864e5;
const LIGHTNING = 'https://api-open.data.gov.sg/v2/real-time/api/weather?api=lightning';
const HOURLY = `https://api.open-meteo.com/v1/forecast?latitude=${SPOTS.map((s) => s.lat)}&longitude=${SPOTS.map((s) => s.lng)}&hourly=precipitation,wind_speed_10m&past_days=2&forecast_days=3&timeformat=unixtime`;
export async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export function parseLightning(j) {
  if (j?.code !== 0 || !Array.isArray(j.data?.records)) throw new Error('lightning feed changed or failed');
  return j.data.records
    .flatMap((r) => r.item?.readings ?? [])
    .map((x) => ({
      lat: Number(x.location?.latitude ?? NaN),
      lng: Number(x.location?.longitude ?? NaN),
      at: Date.parse(x.datetime),
      kind: x.text ?? null,
    }))
    .filter((x) => [x.lat, x.lng, x.at].every(Number.isFinite));
}
export function parseHourly(j) {
  const h = j?.hourly;
  if (!Array.isArray(h?.time)) throw new Error('weather feed changed or failed');
  return Object.fromEntries(
    h.time.map((t, i) => [
      t * 1000,
      { rain: h.precipitation?.[i] ?? null, wind: h.wind_speed_10m?.[i] ?? null },
    ]),
  );
}
// Newest reading from every NEA station. times turns knots into km/h.
export function parseStations(j, times = 1) {
  const r = j?.data?.readings,
    st = j?.data?.stations;
  if (j?.code !== 0 || !Array.isArray(r) || !Array.isArray(st) || !r.length)
    throw new Error('station feed changed or failed');
  const last = r.reduce((a, b) => (Date.parse(b.timestamp) > Date.parse(a.timestamp) ? b : a)),
    v = new Map(last.data.map((x) => [x.stationId, x.value]));
  return {
    at: Date.parse(last.timestamp),
    list: st
      .filter((s) => typeof v.get(s.id) === 'number')
      .map((s) => ({
        id: s.id,
        name: s.name,
        lat: s.location.latitude,
        lng: s.location.longitude,
        value: v.get(s.id) * times,
      })),
  };
}
export function parseForecast(j) {
  const i = j?.data?.items?.[0];
  if (j?.code !== 0 || !i?.valid_period || !Array.isArray(i.forecasts))
    throw new Error('forecast feed changed or failed');
  return {
    start: Date.parse(i.valid_period.start),
    end: Date.parse(i.valid_period.end),
    areas: Object.fromEntries(i.forecasts.map((f) => [f.area, f.forecast])),
  };
}
export function nearest(spot, r, now) {
  // within 8 km and 30 minutes, otherwise we don't know
  if (!r || now - r.at > 30 * MIN) return null;
  const s = r.list.map((x) => ({ ...x, km: km(spot, x) })).sort((a, b) => a.km - b.km)[0];
  return s && s.km <= 8 ? s : null;
}
export function makeWeather(get = getJson, pause = 0) {
  const live = { wind: null, rain: null, forecast: null },
    fell = new Map(); // fell: station -> time -> mm, so a repeated reading can't count twice
  const s = { spots: {}, hourlyAt: null, lightning: null, errors: [] };
  const run = async (name, f) => {
    try {
      await f();
      s.errors = s.errors.filter((e) => e.name !== name);
    } catch (e) {
      s.errors = [...s.errors.filter((x) => x.name !== name), { name, message: e.message }];
    }
  };
  const lightning = (now) =>
    run('lightning', async () => {
      const seen = parseLightning(await get(LIGHTNING)),
        old = (s.lightning?.strikes ?? []).filter((x) => now - x.at < 3600e3);
      s.lightning = {
        strikes: [...old, ...seen.filter((a) => !old.some((b) => b.at === a.at && b.lat === a.lat))],
        checkedAt: now,
      };
    });
  const hourly = (now) =>
    run('weather', async () => {
      const j = await get(HOURLY);
      if (!Array.isArray(j) || j.length !== SPOTS.length) throw new Error('weather feed changed');
      const next = Object.fromEntries(SPOTS.map((p, i) => [p.id, parseHourly(j[i])]));
      s.spots = next;
      s.hourlyAt = now;
    });
  const keep = (j) => {
    for (const r of j?.data?.readings ?? []) {
      const t = Date.parse(r.timestamp);
      for (const x of r.data)
        if (typeof x.value === 'number')
          (fell.get(x.stationId) ?? fell.set(x.stationId, new Map()).get(x.stationId)).set(t, x.value);
    }
  };
  const nea = (now) =>
    Promise.all([
      run('station wind', async () => {
        live.wind = parseStations(await get(NEA + 'wind-speed'), 1.852);
      }),
      run('station rain', async () => {
        const j = await get(NEA + 'rainfall');
        live.rain = parseStations(j);
        keep(j);
        for (const m of fell.values()) for (const t of m.keys()) if (t <= now - DAY) m.delete(t);
      }),
      run('2 hour forecast', async () => {
        live.forecast = parseForecast(await get(NEA + 'two-hr-forecast'));
      }),
    ]);
  const patient = async (url, tries = 3) => {
    for (;;)
      try {
        return await get(url);
      } catch (e) {
        if (!/429/.test(e.message) || !--tries) throw e;
        await new Promise((r) => setTimeout(r, pause * 15));
      }
  }; // asked to slow down, so wait a minute
  const history = (now) =>
    run('rain history', async () => {
      // once at start: the last 24 hours, a page at a time with a pause
      for (const day of [now, now - DAY].map((t) => new Date(t + 288e5).toISOString().slice(0, 10))) {
        let token = null,
          n = 0;
        do {
          const j = await patient(
            `${NEA}rainfall?date=${day}${token ? '&paginationToken=' + encodeURIComponent(token) : ''}`,
          );
          if (j?.code !== 0) throw new Error('rain history failed');
          keep(j);
          token = j.data.paginationToken;
          const oldest = Math.min(...j.data.readings.map((r) => Date.parse(r.timestamp)));
          if (oldest <= now - DAY) return;
          await new Promise((r) => setTimeout(r, pause));
        } while (token && ++n < 14);
      }
    });
  const near = (now) =>
    Object.fromEntries(
      SPOTS.map((p) => {
        const w = nearest(p, live.wind, now),
          r = nearest(p, live.rain, now),
          log = r && fell.get(r.id),
          v = log ? [...log].filter(([t]) => t > now - DAY && t <= now).map((x) => x[1]) : [],
          f = live.forecast,
          ok = f && now < f.end + 15 * MIN && now >= f.start - 30 * MIN;
        return [
          p.id,
          {
            wind: w?.value ?? null,
            windKm: w?.km ?? null,
            windName: w?.name ?? null,
            windAt: w ? live.wind.at : null,
            rain: r?.value ?? null,
            rainKm: r?.km ?? null,
            rainName: r?.name ?? null,
            rainAt: r ? live.rain.at : null,
            rain24: v.length >= 260 ? v.reduce((a, b) => a + b, 0) : null,
            forecast: ok ? (f.areas[p.area] ?? null) : null,
            forecastEnd: ok ? f.end : null,
          },
        ]; // 288 readings make a day. A few gaps are fine, half a day isn't
      }),
    );
  return {
    nea,
    history,
    near,
    get: () => s,
    lightning,
    hourly,
    refresh: (now) => Promise.all([lightning(now), hourly(now)]),
  };
}
