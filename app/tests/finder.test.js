import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { openFinder } from '../lib/finder.js';
const fake = (body) => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ff-')), 'w.mjs');
    fs.writeFileSync(
      f,
      `import rl from 'node:readline';rl.createInterface({input:process.stdin}).on('line',l=>{const m=JSON.parse(l);${body}})`,
    );
    return f;
  },
  run = (...a) => spawn(...a),
  P = Buffer.from('photo');
const open = (body, o = {}) => openFinder({ python: process.execPath, script: fake(body), run, ...o });
test('answers go back to the right question, even out of order', async (t) => {
  const f = open(
    `setTimeout(()=>console.log(JSON.stringify({id:m.id,sure:true,guesses:[{sci:Buffer.from(m.photo,'base64')+''}]})),m.id===1?80:1)`,
  );
  t.after(f.stop);
  const [a, b] = await Promise.all([f.guess(Buffer.from('one')), f.guess(Buffer.from('two'))]);
  assert.equal(a.guesses[0].sci, 'one');
  assert.equal(b.guesses[0].sci, 'two');
  assert.equal(a.sure, true);
});
test('a helper that crashes gives an honest "not available", then starts again next time', async (t) => {
  const flag = path.join(os.tmpdir(), 'ff-flag-' + process.pid);
  fs.rmSync(flag, { force: true });
  t.after(() => fs.rmSync(flag, { force: true }));
  const f = open(
    `import('node:fs').then(fs=>{if(!fs.existsSync(${JSON.stringify(flag)})){fs.writeFileSync(${JSON.stringify(flag)},'');process.exit(1)}console.log(JSON.stringify({id:m.id,guesses:[]}))})`,
  );
  t.after(f.stop);
  assert.equal((await f.guess(P)).ready, false);
  assert.equal((await f.guess(P)).ready, true);
});
test('slow, broken or missing helpers never hang the app', async (t) => {
  const slow = open('', { wait: 50 }),
    bad = open('console.log(JSON.stringify({id:m.id,error:"x"}))');
  t.after(() => {
    slow.stop();
    bad.stop();
  });
  assert.equal((await slow.guess(P)).ready, false);
  assert.equal((await bad.guess(P)).ready, false);
  assert.equal((await openFinder({ python: 'C:/nope.exe', script: 'x' }).guess(P)).ready, false);
});
test('only a few photos wait at once', async (t) => {
  const f = open('', { wait: 300 });
  t.after(f.stop);
  const all = Array.from({ length: 9 }, () => f.guess(P));
  assert.equal(
    (await Promise.race([all[8], new Promise((r) => setTimeout(r, 100, 'waiting'))])).ready,
    false,
  );
  await Promise.all(all);
});
