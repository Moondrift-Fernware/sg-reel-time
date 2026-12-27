// The catch records file. Anglers get a random number. Who that number belongs to is stored only as a scrambled key.
import { DatabaseSync } from 'node:sqlite';
import { randomInt, randomBytes, createHash } from 'node:crypto';
export function openRecords(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS anglers(key TEXT PRIMARY KEY, number INT UNIQUE);
    CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY, source TEXT, ref TEXT UNIQUE, date TEXT, time TEXT, timeFrom TEXT, spot TEXT, species TEXT, fishGroup TEXT, bait TEXT, angler INT, permission TEXT, photo TEXT, saved INT);
    CREATE TABLE IF NOT EXISTS trips(id INTEGER PRIMARY KEY, source TEXT, ref TEXT UNIQUE, date TEXT, start TEXT, end TEXT, spot TEXT, result TEXT, species TEXT, angler INT, permission TEXT, saved INT);`);
  if (
    !db
      .prepare('PRAGMA table_info(records)')
      .all()
      .some((c) => c.name === 'rig')
  )
    db.exec('ALTER TABLE records ADD COLUMN rig TEXT');
  db.prepare('INSERT OR IGNORE INTO meta VALUES(?,?)').run('salt', randomBytes(24).toString('hex'));
  const salt = db.prepare("SELECT v FROM meta WHERE k='salt'").get().v,
    key = (p) =>
      createHash('sha256')
        .update(salt + p)
        .digest('hex');
  const angler = (person) => {
    const k = key(person),
      a = db.prepare('SELECT number FROM anglers WHERE key=?').get(k);
    if (a) return a.number;
    for (;;) {
      const n = randomInt(100000, 1000000);
      if (db.prepare('INSERT OR IGNORE INTO anglers VALUES(?,?)').run(k, n).changes) return n;
    }
  };
  return {
    all: () => db.prepare('SELECT * FROM records ORDER BY date,time,id').all(),
    close: () => db.close(),
    count: () => db.prepare('SELECT count(*) n FROM records').get().n,
    add(rows, now = Date.now()) {
      let saved = 0,
        duplicates = 0;
      const added = [];
      db.exec('BEGIN');
      try {
        for (const r of rows) {
          const n = angler(r.person),
            full = r.date && r.time && r.spot && r.species;
          // Same photo, same record, or the same fish at the same minute and spot from this angler or copied to another site.
          const dup =
            db
              .prepare('SELECT 1 FROM records WHERE ref=? OR (photo IS NOT NULL AND photo=?)')
              .get(r.ref, r.photo ?? '') ||
            (full &&
              db
                .prepare(
                  'SELECT 1 FROM records WHERE date=? AND time=? AND spot=? AND (species=? OR (fishGroup IS NOT NULL AND fishGroup=? AND source<>?)) AND (angler=? OR source<>?)',
                )
                .get(r.date, r.time, r.spot, r.species, r.group ?? '', r.source, n, r.source));
          if (dup) {
            duplicates++;
            continue;
          }
          db.prepare(
            'INSERT INTO records(source,ref,date,time,timeFrom,spot,species,fishGroup,bait,angler,permission,photo,saved,rig) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          ).run(
            r.source,
            r.ref,
            r.date ?? null,
            r.time ?? null,
            r.timeFrom ?? null,
            r.spot ?? null,
            r.species ?? null,
            r.group ?? null,
            r.bait ?? null,
            n,
            r.permission,
            r.photo ?? null,
            now,
            r.rig ?? null,
          );
          saved++;
          added.push(r.ref);
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return Object.defineProperty({ saved, duplicates }, 'added', { value: added, enumerable: false });
    },
    deleteRefs(refs) {
      let n = 0;
      for (const r of refs) n += Number(db.prepare('DELETE FROM records WHERE ref=?').run(r).changes);
      return n;
    },
    trips: () => db.prepare('SELECT * FROM trips ORDER BY date,id').all(),
    addTrips(rows, now = Date.now()) {
      // one trip per angler, spot, day and start time
      let saved = 0,
        duplicates = 0;
      db.exec('BEGIN');
      try {
        for (const r of rows) {
          const n = angler(r.person),
            dup =
              db.prepare('SELECT 1 FROM trips WHERE ref=?').get(r.ref) ||
              (r.date &&
                db
                  .prepare(
                    'SELECT 1 FROM trips WHERE date=? AND spot=? AND angler=? AND start IS ? AND result=?',
                  )
                  .get(r.date, r.spot, n, r.start ?? null, r.result));
          if (dup) {
            duplicates++;
            continue;
          }
          db.prepare(
            'INSERT INTO trips(source,ref,date,start,end,spot,result,species,angler,permission,saved) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
          ).run(
            r.source,
            r.ref,
            r.date ?? null,
            r.start ?? null,
            r.end ?? null,
            r.spot,
            r.result,
            r.species?.length ? r.species.join(', ') : null,
            n,
            r.permission,
            now,
          );
          saved++;
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return { saved, duplicates };
    },
    deletePerson(person) {
      const k = key(person),
        a = db.prepare('SELECT number FROM anglers WHERE key=?').get(k);
      if (!a) return 0;
      const n = db.prepare('DELETE FROM records WHERE angler=?').run(a.number).changes;
      db.prepare('DELETE FROM trips WHERE angler=?').run(a.number);
      db.prepare('DELETE FROM anglers WHERE key=?').run(k);
      return Number(n);
    },
    deleteSource(source) {
      return (
        Number(db.prepare('DELETE FROM records WHERE source=?').run(source).changes) +
        Number(db.prepare('DELETE FROM trips WHERE source=?').run(source).changes)
      );
    },
  };
}
