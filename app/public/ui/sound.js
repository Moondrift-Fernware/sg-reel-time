// Little wooden taps, pops and tunes, made on the spot with Web Audio. No sound files, and nothing plays until you tap.
const C5 = 523.25,
  D5 = 587.33,
  E5 = 659.25,
  G5 = 783.99,
  A5 = 880,
  C6 = 1046.5,
  E6 = 1318.5,
  G6 = 1568;

// Each note: pitch, when it starts, how long it rings (seconds), how loud, and what it's played on
export const SOUNDS = {
  tap: [[E5, 0, 0.14, 0.5, 'wood']],
  tick: [[A5, 0, 0.09, 0.4, 'wood']],
  page: [
    [G5, 0, 0.16, 0.45, 'wood'],
    [C6, 0.07, 0.2, 0.45, 'wood'],
    [900, 0.02, 0.34, 0.22, 'wash'],
  ],
  flip: [
    [2600, 0, 0.16, 0.34, 'wash'],
    [1500, 0.09, 0.13, 0.26, 'wash'],
  ],
  open: [
    [C5, 0, 0.12, 0.4, 'pop'],
    [G5, 0.06, 0.16, 0.4, 'pop'],
  ],
  close: [
    [G5, 0, 0.1, 0.36, 'pop'],
    [C5, 0.06, 0.14, 0.34, 'pop'],
  ],
  slot: [
    [320, 0, 0.12, 0.5, 'pop'],
    [E6, 0.05, 0.16, 0.22, 'bell'],
  ],
  shutter: [
    [3200, 0, 0.05, 0.4, 'wash'],
    [2200, 0.08, 0.06, 0.4, 'wash'],
    [G5, 0.02, 0.12, 0.34, 'wood'],
  ],
  splash: [
    [700, 0, 0.32, 0.4, 'wash'],
    [260, 0, 0.14, 0.5, 'pop'],
    [420, 0.1, 0.12, 0.32, 'pop'],
  ],
  no: [
    [330, 0, 0.12, 0.42, 'wood'],
    [262, 0.1, 0.2, 0.42, 'wood'],
  ],
  saved: [
    [C5, 0, 0.18, 0.42, 'wood'],
    [E5, 0.09, 0.18, 0.42, 'wood'],
    [G5, 0.18, 0.32, 0.46, 'wood'],
  ],
  // A first catch: up the scale, a skip, and a bell on top
  fanfare: [
    [C5, 0, 0.18, 0.44, 'wood'],
    [D5, 0.1, 0.18, 0.44, 'wood'],
    [G5, 0.2, 0.22, 0.48, 'wood'],
    [E5, 0.36, 0.16, 0.42, 'wood'],
    [A5, 0.46, 0.2, 0.46, 'wood'],
    [C6, 0.6, 0.6, 0.5, 'wood'],
    [E6, 0.6, 0.8, 0.26, 'bell'],
    [G6, 0.72, 0.8, 0.22, 'bell'],
  ],
};

const KEY = 'sound';
let ctx = null,
  out = null,
  hiss = null,
  on = true;
try {
  on = localStorage.getItem(KEY) !== 'off';
} catch {
  /* private browsing */
}
export const soundOn = () => on;
export function setSound(value) {
  on = value;
  try {
    localStorage.setItem(KEY, value ? 'on' : 'off');
  } catch {
    /* private browsing */
  }
  dispatchEvent(new Event('soundchange'));
  if (on) play('open');
}

function ready() {
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio) return false;
  if (!ctx) {
    ctx = new Audio();
    out = ctx.createGain();
    out.gain.value = 0.32;
    out.connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}
function ring(type, hz, at, long, loud, slide = 1) {
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(hz, at);
  if (slide !== 1) o.frequency.exponentialRampToValueAtTime(hz * slide, at + long * 0.6);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(loud, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + long + 0.02);
}
const PLAYERS = {
  // a soft mallet on wood: the note, and a quick knock four times higher
  wood: (hz, at, long, loud) => {
    ring('sine', hz, at, long, loud);
    ring('sine', hz * 4, at, long * 0.25, loud * 0.35);
  },
  bell: (hz, at, long, loud) => {
    ring('sine', hz, at, long, loud);
    ring('sine', hz * 2.76, at, long * 0.4, loud * 0.3);
  },
  pop: (hz, at, long, loud) => ring('sine', hz * 0.7, at, long, loud, 1.7),
  wash: (hz, at, long, loud) => {
    const n = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    n.buffer = hiss;
    f.type = 'bandpass';
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(hz * 0.6, at);
    f.frequency.exponentialRampToValueAtTime(hz * 1.6, at + long * 0.5);
    f.frequency.exponentialRampToValueAtTime(hz * 0.5, at + long);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + long * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    n.connect(f).connect(g).connect(out);
    n.start(at);
    n.stop(at + long + 0.02);
  },
};
export function play(name) {
  if (!on || !SOUNDS[name] || !ready()) return;
  const t = ctx.currentTime + 0.01,
    // taps land on a slightly different note each time, so they don't nag
    lift = name === 'tap' || name === 'tick' ? [1, 1.125, 1.25, 1.5][Math.floor(Math.random() * 4)] : 1;
  for (const [hz, at, long, loud, on] of SOUNDS[name]) PLAYERS[on](hz * lift, t + at, long, loud);
}
// One syllable of otter: a short squeak whose pitch depends on the letter
export function squeak(letter) {
  if (!on || !/[a-z0-9]/i.test(letter) || !ready()) return;
  const step = letter.toLowerCase().charCodeAt(0) % 9;
  ring('triangle', 430 + step * 38, ctx.currentTime + 0.005, 0.07, 0.34, 1.18);
}

// Which sound a button makes
export function soundFor(b) {
  if (b.matches('.quiet')) return null;
  if (b.matches('#tabs a')) return 'page';
  if (b.matches('#shoot')) return 'shutter';
  if (b.matches('.leaf, .chapter')) return 'flip';
  if (b.matches('.slot')) return 'slot';
  if (b.matches('.x')) return 'close';
  if (b.matches('summary')) return b.closest('details')?.open ? 'close' : 'open';
  if (b.matches('.sign, .spot, .more')) return 'open';
  if (b.matches('.day, .cell, .step, .pin, .place')) return 'tick';
  return 'tap';
}
globalThis.document?.addEventListener?.(
  'click',
  (e) => {
    const b = e.target.closest?.('button, a, summary, .rider');
    if (b && !b.disabled) play(b.matches('.rider') ? 'splash' : soundFor(b));
  },
  true,
);
