import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SPOTS, SPECIES, RULES, MODEL } from './public/config.js';
import { makeSeries, scoreAt, tideTableModel } from './public/engine.js';
import { openStore } from './lib/store.js';
import { makeWeather } from './lib/weather.js';
import { openBook, readPhoto } from './lib/book.js';
import { openFinder } from './lib/finder.js';
import { learn } from './public/learn.js';
import { planDays, outingsOf, checkWindows } from './lib/check.js';
import { openRecords } from './lib/catch/records.js';
import { validDate, validTime, groupOf } from './lib/catch/read.js';
import { PLACES } from './public/places.js';
import { readPosts, checkPosts } from './lib/catch/posts.js';
const ROOT = path.dirname(fileURLToPath(import.meta.url)),
  PUB = path.join(ROOT, 'public'),
  TIDES = path.join(ROOT, 'data', 'tides.json'),
  CAUGHT = path.join(ROOT, 'data', 'caught.json'),
  TARGETS = path.join(ROOT, 'data', 'targets.json');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
};
const readBody = (req, max = 20000) =>
  new Promise((ok, no) => {
    let s = '',
      big = false;
    req.on('data', (c) => {
      if (big) return;
      s += c;
      if (s.length > max) {
        big = true;
        s = '';
      }
    });
    req.on('end', () => {
      if (big) return no(Object.assign(new Error('Too long.'), { status: 413 }));
      try {
        ok(JSON.parse(s));
      } catch {
        no(Object.assign(new Error('Could not read that.'), { status: 400 }));
      }
    });
    req.on('error', no);
  });
const need = (ok, msg) => {
    if (!ok) throw Object.assign(new Error(msg), { status: 400 });
  },
  str = (v, n) => {
    need(v == null || typeof v === 'string', 'Some details were not text.');
    return v?.trim().slice(0, n) || null;
  };
export function checkUpload(b, now) {
  // photos stay on the phone, only these facts arrive
  need(b.consent === true, 'Tick the permission box first.');
  need(/^[a-z0-9]{16,64}$/i.test(b.code ?? ''), 'The delete code is missing.');
  need(
    Array.isArray(b.records) && b.records.length > 0 && b.records.length <= 200,
    'Add between 1 and 200 photos at a time.',
  );
  const today = new Date(now + 288e5).toISOString().slice(0, 10);
  return b.records.map((r) => {
    need(r && typeof r === 'object', 'Could not read that.');
    need(
      r.date == null || (validDate(r.date) && r.date <= today && r.date >= '1995-01-01'),
      'One of the dates is not possible.',
    );
    need(r.time == null || validTime(r.time), 'One of the times is not possible.');
    need(r.spot == null || PLACES.some((p) => p.id === r.spot), 'Pick a spot from the list.');
    const photo = str(r.photo, 80),
      species = str(r.species, 60);
    need(photo, 'One photo could not be read.');
    return {
      source: 'photo page',
      ref: `photo:${b.code}:${photo}`,
      date: r.date ?? null,
      time: r.time ?? null,
      timeFrom: r.time ? (r.timeFrom === 'photo' ? 'photo' : 'typed by the angler') : null,
      spot: r.spot ?? null,
      species,
      group: groupOf(species),
      bait: str(r.bait, 60),
      photo,
      person: 'photo:' + b.code,
      permission: `angler ticked consent ${today}`,
    };
  });
}
const need401 = (b) => {
  if (!b) throw Object.assign(new Error('That book could not be opened. Check the code.'), { status: 401 });
};
export function createApp({ store, weather, records, book, finder, now = Date.now }) {
  let memo = {};
  const learned = () => {
    const all = store.trips();
    if (memo.n !== all.length) memo = { n: all.length, v: learn(all) };
    return memo.v;
  }; // relearns whenever a trip is logged
  const state = () => {
    const names = new Map();
    return {
      now: now(),
      weather: weather.get(),
      near: weather.near?.(now()) ?? {},
      check: store.selfCheck(),
      scorecard: store.scorecard(),
      stats: store.spotStats(),
      learn: learned(),
      recent: book?.recent(now()) ?? {},
      bites: store
        .bites(now() - 2 * 3600e3)
        .map((b) => ({
          spot: b.spot,
          kind: b.kind,
          at: b.at,
          who:
            b.who == null
              ? null
              : (names.get(b.who) ?? (names.set(b.who, 'p' + names.size), names.get(b.who))),
        })),
    };
  };
  const uses = new Map(),
    limit = (req, what, max) => {
      // per visitor per hour
      const h = Math.floor(now() / 3600e3),
        k = `${what}|${h}|${req.headers['cf-connecting-ip'] ?? req.socket.remoteAddress}`;
      if (uses.size > 5000) uses.clear();
      const n = (uses.get(k) ?? 0) + 1;
      uses.set(k, n);
      if (n > max)
        throw Object.assign(new Error('Too many tries. Wait a while and try again.'), { status: 429 });
    };
  return http.createServer(async (req, res) => {
    const send = (code, body, type = 'application/json', cache = 'no-cache') => {
      res.writeHead(code, {
        'content-type': type,
        'cache-control': cache,
        'x-content-type-options': 'nosniff',
        'x-robots-tag': 'noindex, nofollow, noarchive',
        'referrer-policy': 'no-referrer',
      });
      res.end(
        type === 'application/json' && typeof body !== 'string' && !Buffer.isBuffer(body)
          ? JSON.stringify(body)
          : body,
      );
    };
    try {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const outside = req.headers['cf-ray'] != null || req.headers['cf-connecting-ip'] != null; // came through the Cloudflare web link
      if (outside && ['/api/records', '/api/posts'].includes(p))
        return send(403, { error: 'Adding or deleting catch records only works on your home Wi-Fi.' });
      if (
        book &&
        (p === '/api/board' || p === '/api/identify' || p === '/api/book' || p.startsWith('/api/book/'))
      ) {
        const m = req.method,
          code = req.headers['x-book'];
        if (p === '/api/board' && m === 'GET') return send(200, book.board(now()));
        const open = () => {
            const b = book.mine(code);
            if (!b) limit(req, 'open', 30);
            need401(b);
            return b;
          },
          id = Number(p.split('/').at(-1));
        if (m === 'GET' && p === '/api/book') return send(200, open());
        if (m === 'GET' && p.startsWith('/api/book/photo/')) {
          const f = book.photo(code, id);
          return f ? send(200, f, 'image/jpeg', 'private, max-age=86400') : send(404, { error: 'Not found' });
        }
        if (!['POST', 'PUT', 'DELETE'].includes(m)) return send(404, { error: 'Not found' });
        if (!String(req.headers['content-type']).startsWith('application/json'))
          return send(415, { error: 'Send JSON.' });
        const b = await readBody(req, 700000);
        if (!b || typeof b !== 'object') return send(400, { error: 'Could not read that.' });
        if (p === '/api/identify' && m === 'POST') {
          limit(req, 'guess', 40);
          return send(200, await (finder?.guess(readPhoto(b.photo)) ?? { ready: false, guesses: [] }));
        }
        if (p === '/api/book/start' && m === 'POST') {
          limit(req, 'start', 6);
          return send(201, { code: book.start(b, now()) });
        }
        open();
        if (p === '/api/book/catches' && m === 'POST') {
          book.add(code, b, now());
          return send(201, book.mine(code));
        }
        if (p === '/api/book' && m === 'PUT') {
          book.settings(code, b);
          return send(200, book.mine(code));
        }
        if (p === '/api/book' && m === 'DELETE') return send(200, { deleted: book.erase(code) });
        if (/^\/api\/book\/catches\/\d+$/.test(p)) {
          if (m === 'PUT') book.edit(code, id, b, now());
          else if (m === 'DELETE') book.remove(code, id);
          return send(200, book.mine(code));
        }
        return send(404, { error: 'Not found' });
      }
      if (p === '/api/records' && records && ['POST', 'DELETE'].includes(req.method)) {
        if (!String(req.headers['content-type']).startsWith('application/json'))
          return send(415, { error: 'Send JSON.' });
        const b = await readBody(req, 100000);
        if (!b || typeof b !== 'object') return send(400, { error: 'Could not read that.' });
        if (req.method === 'POST') return send(201, records.add(checkUpload(b, now()), now()));
        need(typeof b.code === 'string' && b.code.length >= 16, 'Enter your full delete code.');
        return send(200, { deleted: records.deletePerson('photo:' + b.code) });
      }
      if (
        ['/api/posts', '/api/posts/read'].includes(p) &&
        records &&
        ['POST', 'DELETE'].includes(req.method)
      ) {
        // posts the user pasted in. Reading saves nothing
        if (!String(req.headers['content-type']).startsWith('application/json'))
          return send(415, { error: 'Send JSON.' });
        const b = await readBody(req, 100000);
        if (!b || typeof b !== 'object') return send(400, { error: 'Could not read that.' });
        if (p === '/api/posts/read') {
          need(req.method === 'POST' && typeof b.text === 'string' && b.text.trim(), 'Paste a post first.');
          return send(200, { posts: readPosts(b.text, now()) });
        }
        if (req.method === 'POST') {
          const r = records.add(checkPosts(b, now()), now());
          return send(201, { ...r, added: r.added });
        }
        need(
          Array.isArray(b.ids) &&
            b.ids.length <= 400 &&
            b.ids.every((x) => typeof x === 'string' && x.startsWith('social:')),
          'Nothing to undo.',
        );
        return send(200, { deleted: records.deleteRefs(b.ids) });
      }
      if (req.method === 'POST') {
        if (!['/api/trips', '/api/bites'].includes(p)) return send(404, { error: 'Not found' });
        if (!String(req.headers['content-type']).startsWith('application/json'))
          return send(415, { error: 'Send JSON.' });
        const b = await readBody(req);
        if (!b || typeof b !== 'object') return send(400, { error: 'Could not read that.' });
        p === '/api/trips' ? store.addTrip(b, now()) : store.addBite(b, now());
        return send(201, state());
      }
      if (p === '/api/state') return send(200, state());
      if (p === '/add') return send(200, fs.readFileSync(path.join(PUB, 'add.html')), TYPES['.html']);
      if (p === '/robots.txt') return send(200, 'User-agent: *\nDisallow: /\n', 'text/plain');
      if (p === '/terms') return send(200, fs.readFileSync(path.join(PUB, 'terms.html')), TYPES['.html']);
      if (p === '/posts') return send(200, fs.readFileSync(path.join(PUB, 'posts.html')), TYPES['.html']);
      const f =
        p === '/tides.json'
          ? TIDES
          : p === '/caught.json'
            ? CAUGHT
            : p === '/targets.json'
              ? TARGETS
              : path.join(PUB, p === '/' ? 'index.html' : p);
      if (
        (![TIDES, CAUGHT, TARGETS].includes(f) && !f.startsWith(PUB + path.sep)) ||
        !fs.existsSync(f) ||
        !fs.statSync(f).isFile()
      )
        return send(404, 'Not found', 'text/plain');
      send(200, fs.readFileSync(f), TYPES[path.extname(f)] ?? 'application/octet-stream');
    } catch (e) {
      if (!e.status) console.error(e);
      send(e.status ?? (e instanceof URIError ? 404 : 500), {
        error: e.status ? e.message : 'Something went wrong.',
      });
    }
  });
}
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
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const store = openStore(process.env.DB ?? path.join(ROOT, 'data', 'fish.db')),
    weather = makeWeather(undefined, 4000),
    series = makeSeries(JSON.parse(fs.readFileSync(TIDES)));
  const lock = () => {
    if (weather.get().hourlyAt) store.lock(lockRows(series, weather.get().spots, Date.now()), Date.now());
  };
  const feed = path.join(ROOT, 'lib', 'catch', 'live.js'),
    live =
      process.env.NO_FEED || !fs.existsSync(feed)
        ? null
        : (await import(pathToFileURL(feed).href)).openLive().start(); // optional, for the self-check only
  const check = () => {
    store.savePlans(planDays(series, Date.now()), Date.now());
    if (live) store.saveMarks(checkWindows(outingsOf(live.rows(), Date.now()), store.plans(), series));
  };
  const slow = async () => {
    check();
    await weather.hourly(Date.now());
    lock();
  };
  const port = Number(process.env.PORT ?? 4180),
    host = process.env.PHONE ? '0.0.0.0' : '127.0.0.1';
  const records = openRecords(process.env.CATCH_DB ?? path.join(ROOT, 'data', 'catches.db'));
  const book = openBook(process.env.BOOK_DB ?? path.join(ROOT, 'data', 'book.db')),
    kit = process.env.FISH_KIT ?? path.join(process.env.LOCALAPPDATA ?? '', 'FishFinder'),
    finder = openFinder({
      python: process.env.FISH_PYTHON ?? path.join(kit, 'venv', 'Scripts', 'python.exe'),
      script: path.join(ROOT, 'fishid', 'worker.py'),
    });
  createApp({ store, weather, records, book, finder }).listen(port, host, () =>
    console.log(
      `SG Reel-Time is on http://localhost:${port}` + (process.env.PHONE ? ' and open to your Wi-Fi' : ''),
    ),
  );
  weather.lightning(Date.now());
  weather.nea(Date.now()).then(() => weather.history(Date.now()));
  setInterval(() => weather.nea(Date.now()), 5 * 60e3);
  slow();
  setInterval(() => weather.lightning(Date.now()), 2 * 60e3);
  setInterval(slow, 30 * 60e3);
}
