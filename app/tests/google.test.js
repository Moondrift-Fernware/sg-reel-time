import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { makeGoogle } from '../lib/google.js';
import { openBook } from '../lib/book.js';
import { openStore } from '../lib/store.js';
import { makeHandler } from '../lib/http/handler.js';

const T = Date.parse('2026-12-28T12:00:00+08:00'),
  AUD = 'our-app',
  good = generateKeyPairSync('rsa', { modulusLength: 2048 }),
  bad = generateKeyPairSync('rsa', { modulusLength: 2048 }),
  b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
function token(over = {}, { key = good, head = {} } = {}) {
  const body = `${b64({ alg: 'RS256', kid: 'k1', ...head })}.${b64({
    iss: 'https://accounts.google.com',
    aud: AUD,
    sub: '1234567890',
    email: 'someone@example.com',
    name: 'Some One',
    iat: T / 1000 - 5,
    exp: T / 1000 + 3600,
    ...over,
  })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(key.privateKey).toString('base64url')}`;
}
const keys = async () => ({
    keys: [{ ...good.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }],
  }),
  google = () => makeGoogle({ aud: AUD, get: keys, now: () => T });

test('a real Google sign-in gives only the account number', async () => {
  assert.equal(await google()(token()), '1234567890');
});
test('anything not signed by Google, for us and in date is refused', async () => {
  const check = google();
  for (const [why, t] of [
    ['signed by someone else', token({}, { key: bad })],
    ['made for another app', token({ aud: 'another' })],
    ['another issuer', token({ iss: 'https://evil.example' })],
    ['too old', token({ exp: T / 1000 - 1 })],
    ['no account', token({ sub: undefined })],
    ['unsigned', token({}, { head: { alg: 'none' } })],
    ['unknown key', token({}, { head: { kid: 'zz' } })],
    [
      'changed after signing',
      token().replace(/\.[^.]+\./, `.${b64({ iss: 'accounts.google.com', aud: AUD, sub: '9', exp: T })}.`),
    ],
    ['junk', 'a.b.c'],
    ['nothing', undefined],
  ])
    await assert.rejects(check(t), { status: 401 }, why);
});
const start = (b, nickname) => b.start({ nickname, agree: true, show: true }, T);
test('linking a book, then opening it on another phone', () => {
  const b = openBook(':memory:'),
    c = start(b, 'Otter');
  assert.equal(b.mine(c).google, false);
  assert.deepEqual(b.google(c, 'g1', {}, T), { linked: true });
  assert.equal(b.mine(c).google, true);
  const other = b.google(null, 'g1', {}, T);
  assert.equal(b.mine(other.code).nickname, 'Otter');
  assert.notEqual(other.code, c);
  assert.equal(b.mine(c).nickname, 'Otter'); // the first code still works
  assert.doesNotMatch(JSON.stringify(b.dump()), /g1/); // the account number is stored scrambled
});
test('a new person can start with Google, after picking a nickname', () => {
  const b = openBook(':memory:');
  assert.deepEqual(b.google(null, 'g1', {}, T), { fresh: true });
  assert.throws(() => b.google(null, 'g1', { join: { nickname: 'Otter' } }, T), /terms/i);
  const r = b.google(null, 'g1', { join: { nickname: 'Otter', agree: true } }, T);
  assert.equal(b.mine(r.code).google, true);
});
test('one account never takes over or silently swaps a book', () => {
  const b = openBook(':memory:'),
    c1 = start(b, 'Otter'),
    c2 = start(b, 'Heron');
  b.google(c1, 'g1', {}, T);
  assert.throws(() => b.google(c1, 'g2', {}, T), { status: 409 });
  assert.deepEqual(b.google(c2, 'g1', {}, T), { other: 'Otter' });
  assert.equal(b.mine(c2).google, false);
  assert.equal(b.mine(b.google(c2, 'g1', { swap: true }, T).code).nickname, 'Otter');
});
test('signing out ends that phone only, deleting the book ends everything', () => {
  const b = openBook(':memory:'),
    c = start(b, 'Otter');
  b.google(c, 'g1', {}, T);
  const p1 = b.google(null, 'g1', {}, T).code,
    p2 = b.google(null, 'g1', {}, T).code;
  b.signOut(p1);
  assert.equal(b.mine(p1), null);
  assert.ok(b.mine(p2));
  b.signOut(c);
  assert.ok(b.mine(c)); // the written-down code is the backup, so it stays
  b.erase(p2);
  assert.equal(b.mine(c), null);
  assert.deepEqual(b.google(null, 'g1', {}, T), { fresh: true });
});
test('the web address checks with Google before opening anything', async (t) => {
  const book = openBook(':memory:'),
    c = start(book, 'Otter'),
    weather = { get: () => ({ spots: {}, errors: [] }) },
    app = http.createServer(
      makeHandler({ store: openStore(':memory:'), weather, book, google: google(), now: () => T }),
    );
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const post = async (credential, code) => {
    const r = await fetch(`http://127.0.0.1:${app.address().port}/api/book/google`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(code ? { 'x-book': code } : {}) },
      body: JSON.stringify({ credential }),
    });
    return [r.status, await r.json()];
  };
  assert.equal((await post(token({}, { key: bad }), c))[0], 401);
  assert.deepEqual(await post(token(), c), [200, { linked: true }]);
  const [, r] = await post(token());
  assert.equal(book.mine(r.code).nickname, 'Otter');
});
