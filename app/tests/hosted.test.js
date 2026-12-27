import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeHandler } from '../lib/http/handler.js';
import { makeFreshener } from '../lib/jobs/freshen.js';
import { openStore } from '../lib/store.js';

const weather = { get: () => ({ spots: {}, hourlyAt: null, lightning: null, errors: [] }) };
async function serve(t, parts) {
  const app = http.createServer(makeHandler({ store: openStore(':memory:'), weather, ...parts }));
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  return `http://127.0.0.1:${app.address().port}`;
}

test('a hosted copy never lets anyone change the catch records, with or without Cloudflare', async (t) => {
  let touched = 0;
  const hit = () => ++touched,
    url = await serve(t, { hosted: true, records: { add: hit, deletePerson: hit, deleteRefs: hit } });
  for (const [method, path] of [
    ['POST', '/api/records'],
    ['DELETE', '/api/records'],
    ['POST', '/api/posts'],
    ['DELETE', '/api/posts'],
    ['POST', '/api/posts/read'],
    ['DELETE', '/api/%70osts'],
  ]) {
    const r = await fetch(url + path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ids: ['social:1'], code: 'a'.repeat(20), text: 'x' }),
    });
    assert.equal(r.status, 403, `${method} ${path}`);
  }
  assert.equal(touched, 0);
});

test('a hosted copy ignores a made-up Cloudflare address when counting tries', async (t) => {
  const book = { mine: () => null },
    url = await serve(t, { hosted: true, book });
  const open = (i) =>
    fetch(url + '/api/book', { headers: { 'x-book': 'nope', 'cf-connecting-ip': `10.0.0.${i}` } });
  const codes = [];
  for (let i = 0; i < 31; i++) codes.push((await open(i)).status);
  assert.equal(codes[29], 401);
  assert.equal(codes[30], 429);
});

test('old weather is fetched once per visit rush, and a stuck feed does not hang the page', async () => {
  let now = 1e12,
    calls = 0;
  const jobs = { savePlans() {}, lockForecasts() {} },
    feeds = { lightning: async () => calls++, nea: async () => {}, hourly: async () => {} },
    freshen = makeFreshener({ weather: feeds, jobs, now: () => now, patience: 30 });
  await Promise.all([freshen(), freshen()]);
  assert.equal(calls, 1);
  now += 3 * 60e3;
  await freshen();
  assert.equal(calls, 2);
  const stuck = makeFreshener({
    weather: { ...feeds, lightning: () => new Promise(() => {}) },
    jobs,
    now: () => now,
    patience: 30,
  });
  await stuck();
});
