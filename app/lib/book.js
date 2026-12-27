// People's own catch books. Kept in its own file, apart from the forecast's records, so nothing gets mixed. Nicknames only, no exact locations, photos seen only by their owner.
import { openDb } from './db.js';
import { randomBytes, createHash } from 'node:crypto';
import { PLACES } from '../public/places.js';
import { validDate, validTime } from './catch/read.js';
const DAY = 864e5,
  sg = (t) => new Date(t + 288e5).toISOString().slice(0, 10),
  LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789',
  MAX_PHOTO = 400000,
  ROOM = 20000;
const stop = (ok, msg, status = 400) => {
    if (!ok) throw Object.assign(new Error(msg), { status });
  },
  clean = (c) => (typeof c === 'string' ? c.toLowerCase().replace(/[^a-z0-9]/g, '') : ''),
  hash = (c) =>
    createHash('sha256')
      .update('book' + clean(c))
      .digest('hex');
const makeCode = () => {
  let s = '';
  while (s.length < 20) for (const b of randomBytes(32)) if (b < 248 && s.length < 20) s += LETTERS[b % 31];
  return s.match(/.{4}/g).join('-');
};
const words = (v, n) =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u001f<>]/g, ' ')
        .trim()
        .slice(0, n) || null
    : null;
export function readPhoto(b64) {
  stop(typeof b64 === 'string' && b64.length <= MAX_PHOTO * 1.4, 'That photo is too big or missing.');
  const p = Buffer.from(b64, 'base64');
  stop(
    p.length > 100 && p.length <= MAX_PHOTO && p[0] === 0xff && p[1] === 0xd8 && p[2] === 0xff,
    'That photo could not be read.',
  );
  return p;
}
export function openBook(file) {
  const db = openDb(file, { secureDelete: true });
  db.exec(`CREATE TABLE IF NOT EXISTS books(id INTEGER PRIMARY KEY, code TEXT UNIQUE, nickname TEXT, folded TEXT UNIQUE, show INT, agreed INT);
    CREATE TABLE IF NOT EXISTS catches(id INTEGER PRIMARY KEY, book INT REFERENCES books(id) ON DELETE CASCADE, print TEXT UNIQUE, sci TEXT, name TEXT, date TEXT, time TEXT, spot TEXT, length REAL, bait TEXT, guess TEXT, saved INT, photo BLOB);
    CREATE TABLE IF NOT EXISTS logins(google TEXT PRIMARY KEY, book INT UNIQUE REFERENCES books(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS keys(code TEXT PRIMARY KEY, book INT REFERENCES books(id) ON DELETE CASCADE, made INT);`);
  const find = (c) =>
      clean(c).length === 20
        ? (db
            .prepare('SELECT * FROM books WHERE code=? OR id=(SELECT book FROM keys WHERE code=?)')
            .get(hash(c), hash(c)) ?? null)
        : null,
    own = (c) => {
      const b = find(c);
      stop(b, 'That book could not be opened. Check the code.', 401);
      return b;
    };
  const facts = (r, now) => {
    const name = words(r.name, 60),
      sci = typeof r.sci === 'string' && /^[A-Z][a-z]+ [a-z-]+$/.test(r.sci) ? r.sci : null;
    stop(name, 'Pick a fish, or choose "Not sure".');
    stop(validDate(r.date) && r.date <= sg(now) && r.date >= '1995-01-01', 'Check the date.');
    stop(r.time == null || r.time === '' || validTime(r.time), 'Check the time.');
    stop(
      r.spot == null || r.spot === '' || PLACES.some((p) => p.id === r.spot),
      'Pick a spot from the list.',
    );
    const cm = r.length == null || r.length === '' ? null : Number(r.length);
    stop(cm == null || (cm >= 1 && cm <= 500), 'Check the length, in cm.');
    return [sci, name, r.date, r.time || null, r.spot || null, cm, words(r.bait, 60)];
  };
  const mine = (c) => {
    const b = find(c);
    return (
      b && {
        nickname: b.nickname,
        show: !!b.show,
        google: !!db.prepare('SELECT 1 FROM logins WHERE book=?').get(b.id),
        catches: db
          .prepare(
            'SELECT id,sci,name,date,time,spot,length,bait FROM catches WHERE book=? ORDER BY date DESC, time DESC, id DESC',
          )
          .all(b.id)
          .map((x) => ({ ...x })),
      }
    );
  };
  const rank = (from) =>
    db
      .prepare(
        'SELECT b.nickname, count(DISTINCT c.sci) kinds, count(*) catches FROM catches c JOIN books b ON b.id=c.book WHERE b.show=1 AND c.date>=? GROUP BY b.id ORDER BY kinds DESC, catches DESC, max(c.saved), b.id LIMIT 20',
      )
      .all(from)
      .map((x) => ({ ...x }));
  // Each phone that signs in gets its own key, which works like the book's code
  const keyFor = (book, now) => {
    const code = makeCode();
    db.prepare('INSERT INTO keys(code,book,made) VALUES(?,?,?)').run(hash(code), book, now);
    db.prepare(
      'DELETE FROM keys WHERE book=? AND rowid NOT IN (SELECT rowid FROM keys WHERE book=? ORDER BY made DESC, rowid DESC LIMIT 20)',
    ).run(book, book);
    return code;
  };
  const account = (id) => createHash('sha256').update(`google${id}`).digest('hex');
  return {
    // c: the book already open on this phone, if any. id: the account number, already checked with Google.
    google(c, id, { join, swap } = {}, now) {
      const here = find(c),
        theirs = db
          .prepare('SELECT b.* FROM logins l JOIN books b ON b.id=l.book WHERE l.google=?')
          .get(account(id)),
        link = (book) => db.prepare('INSERT INTO logins(google,book) VALUES(?,?)').run(account(id), book);
      if (theirs) {
        if (here?.id === theirs.id) return { linked: true };
        if (here && !swap) return { other: theirs.nickname };
        return { code: keyFor(theirs.id, now) };
      }
      if (here) {
        stop(
          !db.prepare('SELECT 1 FROM logins WHERE book=?').get(here.id),
          'This book belongs to another Google account. Sign out first.',
          409,
        );
        link(here.id);
        return { linked: true };
      }
      if (!join) return { fresh: true };
      const code = this.start(join, now);
      link(find(code).id);
      return { code };
    },
    signOut: (c) => Number(db.prepare('DELETE FROM keys WHERE code=?').run(hash(c)).changes),
    mine,
    close: () => db.close(),
    dump: () => ['books', 'logins', 'keys'].flatMap((t) => db.prepare(`SELECT * FROM ${t}`).all()),
    start(o, now) {
      const n = typeof o.nickname === 'string' ? o.nickname.trim().replace(/\s+/g, ' ') : '';
      stop(
        [...n].length >= 2 && [...n].length <= 20 && /^[\p{L}\p{M}\p{N} ._-]+$/u.test(n) && !/\d{7}/.test(n),
        'Pick a nickname of 2 to 20 letters or numbers. No phone numbers or emails.',
      );
      stop(o.agree === true, 'Tick the box to agree to the terms first.');
      const code = makeCode(),
        done = db
          .prepare('INSERT OR IGNORE INTO books(code,nickname,folded,show,agreed) VALUES(?,?,?,?,?)')
          .run(hash(code), n, n.normalize('NFKC').toLowerCase(), o.show === true ? 1 : 0, now).changes;
      stop(done, 'That nickname is taken. Try another.', 409);
      return code;
    },
    settings(c, o) {
      const b = own(c);
      db.prepare('UPDATE books SET show=? WHERE id=?').run(o.show === true ? 1 : 0, b.id);
    },
    add(c, r, now) {
      const b = own(c),
        f = facts(r, now),
        p = readPhoto(r.photo),
        print = words(r.print, 80);
      stop(print, 'That photo could not be read.');
      stop(
        db.prepare('SELECT count(*) n FROM catches WHERE book=? AND saved>?').get(b.id, now - DAY).n < 60,
        'That is 60 catches today. Come back tomorrow.',
        429,
      );
      stop(db.prepare('SELECT count(*) n FROM catches').get().n < ROOM, 'The book is full for now.', 507);
      stop(
        !db.prepare('SELECT 1 FROM catches WHERE print=?').get(print),
        'That photo is already in a book.',
        409,
      );
      return Number(
        db
          .prepare(
            'INSERT INTO catches(book,print,sci,name,date,time,spot,length,bait,guess,saved,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
          )
          .run(b.id, print, ...f, words(r.guess, 80), now, p).lastInsertRowid,
      );
    },
    edit(c, id, r, now) {
      const b = own(c),
        f = facts(r, now);
      stop(
        db
          .prepare(
            'UPDATE catches SET sci=?,name=?,date=?,time=?,spot=?,length=?,bait=? WHERE id=? AND book=?',
          )
          .run(...f, id, b.id).changes,
        'Could not find that catch.',
        404,
      );
    },
    remove(c, id) {
      return Number(db.prepare('DELETE FROM catches WHERE id=? AND book=?').run(id, own(c).id).changes);
    },
    erase(c) {
      const b = own(c),
        n = db.prepare('SELECT count(*) n FROM catches WHERE book=?').get(b.id).n;
      db.prepare('DELETE FROM catches WHERE book=?').run(b.id);
      for (const t of ['logins', 'keys']) db.prepare(`DELETE FROM ${t} WHERE book=?`).run(b.id);
      db.prepare('DELETE FROM books WHERE id=?').run(b.id);
      return n;
    },
    photo(c, id) {
      const b = find(c),
        r = b && db.prepare('SELECT photo FROM catches WHERE id=? AND book=?').get(id, b.id);
      return r ? Buffer.from(r.photo) : null;
    },
    board: (now) => ({ month: rank(sg(now).slice(0, 7) + '-01'), all: rank('0') }),
    recent(now) {
      const o = {};
      for (const r of db
        .prepare(
          'SELECT DISTINCT spot,name fish,date FROM catches WHERE spot IS NOT NULL AND sci IS NOT NULL AND date>=? ORDER BY date DESC, name',
        )
        .all(sg(now - 6 * DAY)))
        (o[r.spot] ??= []).length < 6 && o[r.spot].push({ fish: r.fish, date: r.date });
      return o;
    },
    // for tools/book.mjs, run on this computer only
    list: () =>
      db
        .prepare(
          'SELECT b.id,b.nickname,b.show,count(c.id) catches FROM books b LEFT JOIN catches c ON c.book=b.id GROUP BY b.id',
        )
        .all(),
    hide: (id) => Number(db.prepare('UPDATE books SET show=0 WHERE id=?').run(id).changes),
    rename: (id, n) =>
      Number(
        db.prepare('UPDATE books SET nickname=?,folded=? WHERE id=?').run(n, n.toLowerCase(), id).changes,
      ),
  };
}
