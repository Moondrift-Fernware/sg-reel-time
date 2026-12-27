import test from 'node:test';
import assert from 'node:assert/strict';
import { openBook } from '../lib/book.js';
import { createApp } from '../server.js';
import { openStore } from '../lib/store.js';
const T = Date.parse('2026-12-27T18:00:00+08:00'),
  DAY = 864e5,
  jpg = (n = 1) =>
    Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(200, n),
      Buffer.from([0xff, 0xd9]),
    ]).toString('base64');
const fish = (o = {}) => ({
  photo: jpg(),
  print: 'p1',
  sci: 'Lutjanus johnii',
  name: "John's Snapper",
  date: '2026-12-27',
  time: '09:30',
  spot: 'bedok',
  ...o,
});
const join = (b, nickname = 'Otter', o = {}) => b.start({ nickname, agree: true, show: true, ...o }, T);
test('a book needs the terms ticked and a sensible, free nickname', () => {
  const b = openBook(':memory:');
  assert.throws(() => b.start({ nickname: 'Otter' }, T), /terms/i);
  for (const n of ['', 'x', 'a'.repeat(21), '<b>hi</b>', 'me@mail.com', '91234567', 7])
    assert.throws(() => join(b, n), /nickname/i, String(n));
  const c = join(b);
  assert.match(c, /^[a-z2-9]{4}(-[a-z2-9]{4}){4}$/);
  assert.throws(() => join(b, ' OTTER '), /taken/i);
  assert.ok(join(b, '阿明 88'));
});
test('only the right code opens a book, and the code itself is never stored', () => {
  const b = openBook(':memory:'),
    c = join(b);
  assert.equal(b.mine(c).nickname, 'Otter');
  assert.equal(b.mine(c.toUpperCase().replaceAll('-', ' ')).nickname, 'Otter');
  assert.equal(b.mine('nope'), null);
  assert.equal(b.mine(null), null);
  assert.ok(!JSON.stringify(b.dump()).includes(c.replaceAll('-', '')));
});
test('a catch is saved with its photo, and other books cannot see or change it', () => {
  const b = openBook(':memory:'),
    a = join(b),
    z = join(b, 'Heron'),
    id = b.add(a, fish(), T);
  assert.equal(b.mine(a).catches.length, 1);
  assert.equal(b.mine(a).catches[0].name, "John's Snapper");
  assert.ok(b.photo(a, id).length > 100);
  assert.equal(b.photo(z, id), null);
  assert.equal(b.remove(z, id), 0);
  assert.throws(() => b.edit(z, id, fish(), T), /find/);
  assert.equal(b.mine(z).catches.length, 0);
  assert.ok(!('print' in b.mine(a).catches[0]));
});
test('bad catches are refused', () => {
  const b = openBook(':memory:'),
    c = join(b);
  assert.throws(
    () => b.add('nope', fish(), T),
    (e) => e.status === 401,
  );
  for (const [o, m] of [
    [{ photo: 'aGVsbG8=' }, /photo/],
    [{ photo: 'A'.repeat(700000) }, /photo/],
    [{ date: '2026-12-29' }, /date/],
    [{ date: '2026-02-31' }, /date/],
    [{ date: null }, /date/],
    [{ time: '25:00' }, /time/],
    [{ spot: 'mars' }, /spot/],
    [{ length: 900 }, /length/],
    [{ name: '' }, /fish/],
  ])
    assert.throws(() => b.add(c, fish(o), T), m, JSON.stringify(o).slice(0, 40));
  assert.equal(b.mine(c).catches.length, 0);
});
test('the same photo counts once, even from another book', () => {
  const b = openBook(':memory:'),
    a = join(b),
    z = join(b, 'Heron');
  b.add(a, fish(), T);
  assert.throws(() => b.add(a, fish(), T), /already/);
  assert.throws(() => b.add(z, fish(), T), /already/);
});
test('leaderboard: most kinds of fish first, only people who said yes, unknown fish are not a kind', () => {
  const b = openBook(':memory:'),
    a = join(b),
    z = join(b, 'Heron'),
    h = join(b, 'Shy one', { show: false });
  let n = 0;
  const add = (c, o) => b.add(c, fish({ print: 'x' + n++, ...o }), T);
  add(a, {});
  add(a, {});
  add(a, {});
  add(z, {});
  add(z, { sci: 'Lates calcarifer', name: 'Barramundi' });
  add(z, { sci: null, name: 'Not sure' });
  add(h, {});
  add(a, { sci: 'Lates calcarifer', name: 'Barramundi', date: '2026-10-01' });
  add(a, { sci: 'Caranx ignobilis', name: 'Giant Trevally', date: '2026-10-01' });
  const r = b.board(T);
  assert.deepEqual(
    r.month.map((x) => [x.nickname, x.kinds, x.catches]),
    [
      ['Heron', 2, 3],
      ['Otter', 1, 3],
    ],
  );
  assert.deepEqual(
    r.all.map((x) => [x.nickname, x.kinds, x.catches]),
    [
      ['Otter', 3, 5],
      ['Heron', 2, 3],
    ],
  );
  assert.deepEqual(Object.keys(r.all[0]).sort(), ['catches', 'kinds', 'nickname']);
  b.settings(a, { show: false });
  assert.equal(b.board(T).all.length, 1);
});
test('recent catches show fish, day and spot only, for a week, and private spots stay out', () => {
  const b = openBook(':memory:'),
    a = join(b);
  b.add(a, fish(), T);
  b.add(a, fish({ print: 'b', spot: null }), T);
  b.add(a, fish({ print: 'c', date: '2026-12-10' }), T);
  assert.deepEqual(b.recent(T), { bedok: [{ fish: "John's Snapper", date: '2026-12-27' }] });
});
test('edit, delete one, delete the whole book', () => {
  const b = openBook(':memory:'),
    a = join(b),
    id = b.add(a, fish(), T);
  b.edit(a, id, { ...fish(), sci: 'Lates calcarifer', name: 'Barramundi', length: 42 }, T);
  assert.equal(b.mine(a).catches[0].length, 42);
  assert.equal(b.remove(a, id), 1);
  b.add(a, fish(), T);
  assert.equal(b.erase(a), 1);
  assert.equal(b.mine(a), null);
  assert.equal(b.recent(T).bedok, undefined);
  assert.ok(join(b));
});
test('no more than 60 catches a day in one book', () => {
  const b = openBook(':memory:'),
    a = join(b);
  for (let i = 0; i < 60; i++) b.add(a, fish({ print: 'n' + i }), T);
  assert.throws(
    () => b.add(a, fish({ print: 'z' }), T),
    (e) => e.status === 429,
  );
  assert.ok(b.add(a, fish({ print: 'z' }), T + DAY));
});
test('web: start, save, read back, guess, and refuse strangers', async (t) => {
  const seen = [],
    app = createApp({
      store: openStore(':memory:'),
      book: openBook(':memory:'),
      finder: {
        guess: async (b) => {
          seen.push(b.length);
          return { ready: true, guesses: [{ sci: 'Lates calcarifer', name: 'Barramundi', p: 0.9 }] };
        },
      },
      weather: { get: () => ({ spots: {}, hourlyAt: null, lightning: null, errors: [] }) },
      live: { get: () => ({ latest: { bedok: [{ fish: 'x' }] } }) },
      now: () => T,
    });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const u = `http://127.0.0.1:${app.address().port}`,
    go = async (m, p, b, code) => {
      const r = await fetch(u + p, {
        method: m,
        headers: {
          ...(b ? { 'content-type': 'application/json' } : {}),
          ...(code ? { 'x-book': code } : {}),
        },
        body: b && JSON.stringify(b),
      });
      return [
        r.status,
        r.headers.get('content-type')?.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()),
        r.headers,
      ];
    };
  const [s, { code }] = await go('POST', '/api/book/start', { nickname: 'Otter', agree: true, show: true });
  assert.equal(s, 201);
  const [s2, r2] = await go('POST', '/api/book/catches', fish(), code);
  assert.equal(s2, 201);
  const id = r2.catches[0].id;
  assert.equal((await go('GET', '/api/book', null, code))[1].catches.length, 1);
  assert.equal((await go('GET', '/api/book'))[0], 401);
  assert.equal((await go('GET', '/api/book/photo/' + id))[0], 404);
  const ph = await go('GET', '/api/book/photo/' + id, null, code);
  assert.equal(ph[2].get('content-type'), 'image/jpeg');
  assert.match(ph[2].get('cache-control'), /private|no-store/);
  assert.equal((await go('POST', '/api/identify', { photo: jpg() }))[1].guesses[0].name, 'Barramundi');
  assert.equal((await go('POST', '/api/identify', { photo: 'aGVsbG8=' }))[0], 400);
  assert.equal(seen.length, 1);
  assert.equal((await go('GET', '/api/board'))[1].all[0].nickname, 'Otter');
  const st = (await go('GET', '/api/state'))[1];
  assert.equal(st.recent.bedok.length, 1);
  assert.equal(st.week, undefined);
  assert.equal(
    (await go('PUT', '/api/book/catches/' + id, { ...fish(), name: 'Mine' }, code))[1].catches[0].name,
    'Mine',
  );
  assert.equal((await go('DELETE', '/api/book/catches/' + id, {}, code))[1].catches.length, 0);
  assert.equal((await go('DELETE', '/api/book', {}, code))[0], 200);
  assert.equal((await go('GET', '/api/book', null, code))[0], 401);
});
test('web: one visitor cannot make endless books or guesses', async (t) => {
  const app = createApp({
    store: openStore(':memory:'),
    book: openBook(':memory:'),
    finder: { guess: async () => ({ ready: true, guesses: [] }) },
    weather: { get: () => ({ spots: {} }) },
    now: () => T,
  });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const u = `http://127.0.0.1:${app.address().port}`,
    post = (p, b, ip) =>
      fetch(u + p, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
        body: JSON.stringify(b),
      }).then((r) => r.status);
  let last;
  for (let i = 0; i < 7; i++)
    last = await post('/api/book/start', { nickname: 'Name ' + 'abcdefg'[i], agree: true }, '1.1.1.1');
  assert.equal(last, 429);
  assert.equal(await post('/api/book/start', { nickname: 'Other', agree: true }, '2.2.2.2'), 201);
  for (let i = 0; i < 41; i++) last = await post('/api/identify', { photo: jpg() }, '1.1.1.1');
  assert.equal(last, 429);
});
