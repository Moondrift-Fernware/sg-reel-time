// Talks to the fish recogniser (fishid/worker.py), which runs on this computer. It starts when needed and closes after 15 quiet minutes to free memory.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import readline from 'node:readline';
export function openFinder({ python, script, idle = 15 * 60e3, wait = 90e3, run = spawn } = {}) {
  let p = null,
    waiting = [],
    timer,
    n = 0;
  const there = () => run !== spawn || (fs.existsSync(python) && fs.existsSync(script)),
    end = () => {
      p?.kill();
      p = null;
    };
  const fail = () => {
    for (const w of waiting.splice(0)) w.done({ ready: false, guesses: [] });
  };
  const start = () => {
    const q = (p = run(python, [script], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true }));
    q.on('error', () => {
      if (p === q) p = null;
      fail();
    });
    q.on('exit', () => {
      if (p === q) {
        p = null;
        fail();
      }
    });
    q.stdin.on('error', () => {});
    readline.createInterface({ input: q.stdout }).on('line', (l) => {
      let j;
      try {
        j = JSON.parse(l);
      } catch {
        return;
      }
      const i = waiting.findIndex((w) => w.id === j.id);
      if (i >= 0)
        waiting
          .splice(i, 1)[0]
          .done(
            j.error ? { ready: false, guesses: [] } : { ready: true, sure: !!j.sure, guesses: j.guesses },
          );
    });
  };
  return {
    guess(photo) {
      if (!there() || waiting.length >= 8) return Promise.resolve({ ready: false, guesses: [] });
      if (!p) start();
      clearTimeout(timer);
      timer = setTimeout(end, idle);
      timer.unref?.();
      const id = ++n;
      return new Promise((ok) => {
        const t = setTimeout(() => {
          waiting = waiting.filter((w) => w.id !== id);
          ok({ ready: false, guesses: [] });
        }, wait);
        waiting.push({
          id,
          done: (r) => {
            clearTimeout(t);
            ok(r);
          },
        });
        p.stdin.write(JSON.stringify({ id, photo: photo.toString('base64') }) + '\n');
      });
    },
    stop: end,
  };
}
