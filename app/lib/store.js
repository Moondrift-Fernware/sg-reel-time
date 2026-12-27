// Trips, bites and locked forecasts, kept in one SQLite file.
import { openDb, hasColumn, insertMany } from './db.js';
import { SPOTS, SPECIES, RULES, MODEL } from '../public/config.js';
import { label } from '../public/engine.js';
const H = 3600e3,
  SLOT = H / 2;
const need = (ok, msg) => {
  if (!ok) throw Object.assign(new Error(msg), { status: 400 });
};
const spotOk = (id) => SPOTS.some((s) => s.id === id),
  text = (v, n) => (v == null ? null : String(v).trim().slice(0, n) || null);
// How often a trip that caught fish was rated above one that didn't. 1 is perfect, 0.5 is a coin flip.
function ranking(marked) {
  const good = marked.filter((x) => x.hit),
    bad = marked.filter((x) => !x.hit);
  if (!good.length || !bad.length) return null;
  let wins = 0;
  for (const g of good) for (const b of bad) wins += g.value > b.value ? 1 : g.value === b.value ? 0.5 : 0;
  return wins / (good.length * bad.length);
}

export function openStore(file) {
  const db = openDb(file);
  db.exec(`CREATE TABLE IF NOT EXISTS trips(id INTEGER PRIMARY KEY, key TEXT UNIQUE, spot TEXT, species TEXT, start INT, end INT, rods INT, catches INT, caught TEXT, water TEXT, dir TEXT, plan TEXT, who TEXT, bait TEXT, saved INT);
    CREATE TABLE IF NOT EXISTS bites(id INTEGER PRIMARY KEY, spot TEXT, kind TEXT, who TEXT, at INT);
    CREATE TABLE IF NOT EXISTS locks(spot TEXT, species TEXT, model TEXT, slot INT, value REAL, made INT, PRIMARY KEY(spot,species,model,slot));
    CREATE TABLE IF NOT EXISTS plans(spot TEXT, day TEXT, windows TEXT, made INT, PRIMARY KEY(spot,day));
    CREATE TABLE IF NOT EXISTS marks(key TEXT PRIMARY KEY, spot TEXT, day TEXT, inside INT, expected REAL);`);
  if (!hasColumn(db, 'trips', 'hooks')) db.exec('ALTER TABLE trips ADD COLUMN hooks TEXT');
  const trips = () => db.prepare('SELECT * FROM trips ORDER BY start').all();
  const locked = (spot, species, model, a, b) =>
    db
      .prepare(
        'SELECT slot,value,made FROM locks WHERE spot=? AND species=? AND model=? AND slot>=? AND slot<? ORDER BY slot',
      )
      .all(spot, species, model, a, b);
  return {
    trips,
    locked,
    close: () => db.close(),
    addTrip(t, now) {
      need(spotOk(t.spot), 'Pick a spot from the list.');
      need(Object.hasOwn(SPECIES, t.species ?? ''), 'Pick a fish from the list.');
      need(Number.isFinite(t.start) && Number.isFinite(t.end), 'Fill in the start and end time.');
      need(t.end > t.start, 'The end time must be after the start.');
      need(t.end - t.start <= 24 * H, 'A trip can be 24 hours at most.');
      need(t.end <= now + 10 * 60e3, 'That trip is in the future. Log it once you finish.');
      need(
        Number.isInteger(t.catches) && t.catches >= 0 && t.catches <= 500,
        'Catches must be a whole number, 0 is fine.',
      );
      const rods = t.rods ?? 1;
      need(Number.isInteger(rods) && rods >= 1 && rods <= 10, 'Rods must be 1 to 10.');
      db.prepare(
        'INSERT OR IGNORE INTO trips(key,spot,species,start,end,rods,catches,caught,water,dir,plan,who,bait,saved,hooks) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      ).run(
        text(t.key, 60),
        t.spot,
        t.species,
        t.start,
        t.end,
        rods,
        t.catches,
        text(t.caught, 200),
        ['still', 'slow', 'fast'].includes(t.water) ? t.water : null,
        ['left', 'right'].includes(t.dir) ? t.dir : null,
        t.plan === 'app' ? 'app' : 'own',
        text(t.who, 40),
        text(t.bait, 60),
        now,
        ['small', 'medium', 'large'].includes(t.hooks) ? t.hooks : null,
      );
    },
    addBite(b, now) {
      need(spotOk(b.spot), 'Pick a spot from the list.');
      need(['bite', 'landed', 'nothing'].includes(b.kind), 'Unknown button.');
      db.prepare('INSERT INTO bites(spot,kind,who,at) VALUES(?,?,?,?)').run(
        b.spot,
        b.kind,
        text(b.who, 40),
        now,
      );
    },
    bites: (since) => db.prepare('SELECT spot,kind,who,at FROM bites WHERE at>=? ORDER BY at').all(since),
    lock(rows, now) {
      const good = rows.filter((r) => Number.isFinite(r.value));
      insertMany(
        db,
        'locks',
        good.map((r) => [r.spot, r.species, r.model, r.slot, r.value, now]),
      );
    },
    // The first plan for a day stands, and it must come before that day starts.
    savePlans(rows, now) {
      const early = rows.filter((r) => now < Date.parse(r.day + 'T00:00:00+08:00'));
      insertMany(
        db,
        'plans',
        early.map((r) => [r.spot, r.day, JSON.stringify(r.windows), now]),
      );
    },
    plans: () =>
      db
        .prepare('SELECT spot,day,windows FROM plans')
        .all()
        .map((r) => ({ ...r, windows: JSON.parse(r.windows) })),
    saveMarks(rows) {
      insertMany(
        db,
        'marks',
        rows.map((r) => [r.key, r.spot, r.day, r.inside, r.expected]),
      );
    },
    marks: () => db.prepare('SELECT * FROM marks').all(),
    selfCheck() {
      const r = db.prepare('SELECT COUNT(*) n, SUM(inside) i, SUM(expected) e FROM marks').get();
      return { outings: r.n, inside: r.i ?? 0, expected: r.e ?? 0 };
    },
    spotStats() {
      const o = {};
      for (const t of trips()) {
        const s = (o[t.spot] ??= { trips: 0, success: 0, catches: 0, hours: 0 });
        s.trips++;
        s.success += t.catches > 0;
        s.catches += t.catches;
        s.hours += (t.end - t.start) / H;
      }
      return o;
    },
    // Marks each trip against what was saved before it began.
    scorecard() {
      const forecasts = db
        .prepare(
          `SELECT l.model, avg(l.value) value, t.catches > 0 hit
           FROM trips t JOIN locks l ON l.spot = t.spot AND l.species = t.species
             AND l.slot >= t.start - t.start % ${SLOT} AND l.slot < t.end AND l.made <= t.start
           WHERE l.model IN (?, 'tide') GROUP BY t.id, l.model`,
        )
        .all(MODEL);
      const labels = Object.fromEntries(
        ['better', 'usual', 'worse'].map((k) => [k, { trips: 0, success: 0 }]),
      );
      const mine = forecasts.filter((f) => f.model === MODEL);
      for (const { value, hit } of mine) {
        const l = labels[label(value)];
        l.trips++;
        l.success += hit;
      }
      const models = Object.fromEntries(
        [MODEL, 'tide'].map((model) => {
          const marked = forecasts.filter((f) => f.model === model);
          return [model, { auc: ranking(marked), trips: marked.length }];
        }),
      );
      return {
        trips: db.prepare('SELECT COUNT(*) n FROM trips').get().n,
        marked: mine.length,
        ready: mine.length >= RULES.tripsForPercent && models[MODEL].auc != null,
        models,
        labels,
      };
    },
  };
}
