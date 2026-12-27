// Work done on a timer: saving forecasts and windows before anyone fishes them, so they can be marked fairly later.
import { SPOTS, SPECIES, RULES, MODEL } from '../../public/config.js';
import { scoreAt, tideTableModel } from '../../public/engine.js';
import { planDays, outingsOf, checkWindows } from '../check.js';

export function lockRows(series, spots, now) {
  // save forecasts for the next 12 hours, before anyone fishes them
  const rows = [],
    S = 1800e3;
  for (const spot of SPOTS)
    for (let slot = Math.ceil(now / S) * S; slot <= now + RULES.lockHours * 3600e3; slot += S) {
      const tide = tideTableModel(spot, slot, series),
        w = spots[spot.id] ? { hours: spots[spot.id] } : null;
      for (const species of Object.keys(SPECIES))
        rows.push(
          { spot: spot.id, species, model: MODEL, slot, value: scoreAt(species, spot, slot, series, w) },
          { spot: spot.id, species, model: 'tide', slot, value: tide },
        );
    }
  return rows;
}

export function makeForecastJobs({ store, weather, series, live = null }) {
  const savePlans = (now) => {
    store.savePlans(planDays(series, now), now);
    if (live) store.saveMarks(checkWindows(outingsOf(live.rows(), now), store.plans(), series));
  };
  const lockForecasts = (now) => {
    if (weather.get().hourlyAt) store.lock(lockRows(series, weather.get().spots, now), now);
  };
  return { savePlans, lockForecasts };
}
