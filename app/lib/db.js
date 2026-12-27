// Opens a database. On your own computer that is a file, using the SQLite built into Node.
// A hosted copy has no lasting disk, so there it is a libSQL (Turso) database over the network, with the same calls.
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const load = createRequire(import.meta.url);

// where: a file path, ':memory:', or { url, authToken }
export function openDb(where, { secureDelete = false } = {}) {
  if (typeof where === 'object') {
    const Database = load('libsql'); // only installed on the hosted copy
    return new Database(where.url, { authToken: where.authToken });
  }
  const db = new DatabaseSync(where);
  db.exec(
    `PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=${secureDelete ? 'ON' : 'OFF'};`,
  );
  return db;
}

export const hasColumn = (db, table, column) =>
  db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name=?').get(table, column) != null;

// Many rows in few round trips. Over a network, one call per row is far too slow.
export function insertMany(db, into, rows, chunk = 100) {
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk),
      marks = `(${part[0].map(() => '?').join(',')})`;
    db.prepare(`INSERT OR IGNORE INTO ${into} VALUES ${part.map(() => marks).join(',')}`).run(...part.flat());
  }
}
