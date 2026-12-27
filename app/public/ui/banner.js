// The picture at the top. The parts are cut from one drawing, so at the top of each jump it looks as drawn.
import { el, svg } from './dom.js';

// Where each part sits in the drawing, which is 1344 wide. 240 of extra sky sit above it.
const W = 1344,
  SKY = 240,
  H = 756 + SKY,
  PARTS = {
    fish: [976, 252, 1158, 456],
    small1: [1171, 276, 1214, 318],
    small2: [1222, 373, 1287, 439],
    splash: [1018, 416, 1230, 666],
    pup: [706, 247, 1050, 557],
    family: [301, 76, 854, 518],
    hat: [375, 89, 519, 217],
  },
  FEET = { family: [575, 505], pup: [815, 523], splash: [1135, 615] },
  TIP = [845, 88],
  MOUTH = [987, 268],
  POOL = [1125, 640]; // the middle of the fish when it is under the splash
export const WATER = 606,
  LOOP = 4600,
  UP = 900, // when it leaves the water
  AIR = 2300, // how long it stays up
  REST = UP + AIR / 2;
const middle = ([a, b, c, d]) => [(a + c) / 2, (b + d) / 2],
  wave = (t, ms) => (1 - Math.cos((2 * Math.PI * t) / ms)) / 2;

export function pose(ms) {
  const t = ms % LOOP,
    p = (t - UP) / AIR,
    up = p > 0 && p < 1,
    [cx, cy] = middle(PARTS.fish),
    lift = up ? Math.sin(Math.PI * p) ** 0.8 : 0,
    x = (POOL[0] - cx) * (1 - lift),
    y = (POOL[1] - cy) * (1 - lift),
    turn = p < 0.5 ? 34 * (1 - 2 * p) : -80 * (2 * p - 1) ** 1.6, // head up, then head down
    burst = (at) => Math.max(0, 1 - Math.abs(t - at) / 420),
    family =
      1 +
      0.008 * wave(ms, LOOP / 4) +
      (up ? 0 : 0.012 * Math.sin((Math.PI * ((t - UP - AIR + LOOP) % LOOP)) / (LOOP - AIR))),
    pup = 1 + 0.028 * lift,
    r = (turn * Math.PI) / 180,
    [mx, my] = [MOUTH[0] - cx, MOUTH[1] - cy],
    mouth = [cx + x + mx * Math.cos(r) - my * Math.sin(r), cy + y + mx * Math.sin(r) + my * Math.cos(r)],
    wet = !up || mouth[1] > WATER,
    [fx, fy] = FEET.family;
  return {
    fish: { x, y, turn: up ? turn : 0, up },
    splash: 0.72 + 0.28 * Math.min(1, lift * 2.5) + 0.2 * (burst(UP + 150) + burst(UP + AIR)),
    family,
    pup,
    hat: { y: -7 * wave(ms, LOOP / 2), turn: 3 * Math.sin((2 * Math.PI * ms) / LOOP) },
    small: [-12 * wave(ms, LOOP / 2), -14 * wave(ms + 700, LOOP / 2)],
    line: {
      x1: fx + (TIP[0] - fx) * family,
      y1: fy + (TIP[1] - fy) * family,
      x2: wet ? 1118 + 5 * Math.sin(ms / 160) : mouth[0],
      y2: wet ? WATER : mouth[1],
    },
  };
}

export function startBanner(stage, src = (part, time) => `art/banner/${part}-${time}.webp`) {
  const img = {};
  const part = (name, box = PARTS[name], tall = H) => {
    const [a, b, c, d] = box,
      i = el('img', { alt: '', className: name, decoding: 'async', draggable: false });
    i.style.cssText = `left:${(a / W) * 100}%;top:${((b + SKY) / tall) * 100}%;width:${((c - a) / W) * 100}%`;
    const f = FEET[name];
    if (f) i.style.transformOrigin = `${((f[0] - a) / (c - a)) * 100}% ${((f[1] - b) / (d - b)) * 100}%`;
    return (img[name] = i);
  };
  // the fish lives in a box that ends at the water, so it disappears when it dives
  const sea = el('div', { className: 'above' }, part('fish', PARTS.fish, WATER + SKY));
  sea.style.height = `${((WATER + SKY) / H) * 100}%`;
  const line = svg('path', { fill: 'none', 'stroke-width': 3, 'stroke-linecap': 'round' });
  stage.replaceChildren(
    part('base', [0, -SKY, W, 756]),
    part('small1'),
    part('small2'),
    sea,
    part('splash'),
    svg('svg', { viewBox: `0 ${-SKY} ${W} ${H}`, class: 'line' }, line),
    part('pup'),
    part('family'),
    part('hat'),
    el('i', { className: 'lamp' }),
  );
  let time = null,
    size = 1,
    seen = true,
    busy = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const draw = (ms) => {
    const p = pose(ms),
      move = (name, x, y, rest = '') =>
        (img[name].style.transform =
          `translate(${(x * size).toFixed(2)}px,${(y * size).toFixed(2)}px) ${rest}`);
    move('fish', p.fish.x, p.fish.y, `rotate(${p.fish.turn.toFixed(2)}deg)`);
    img.fish.style.visibility = p.fish.up ? 'visible' : 'hidden';
    move('splash', 0, 0, `scale(${p.splash.toFixed(4)})`);
    move('family', 0, 0, `scale(${p.family.toFixed(4)})`);
    move('pup', 0, 0, `scale(${p.pup.toFixed(4)})`);
    move('hat', 0, p.hat.y, `rotate(${p.hat.turn.toFixed(2)}deg)`);
    move('small1', 0, p.small[0]);
    move('small2', 0, p.small[1]);
    const { x1, y1, x2, y2 } = p.line;
    line.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
  };
  const dress = () => {
    const now = document.body.dataset.sky === 'night' ? 'night' : 'day';
    if (now === time) return;
    time = now;
    for (const n in img) img[n].src = src(n, now);
    line.setAttribute('stroke', now === 'night' ? '#a8aec4' : '#8f9298');
  };
  const frame = (ms) => {
    busy = false;
    if (!seen || document.hidden || calm.matches) return void draw(REST);
    draw(ms + REST); // starts at the top of a jump
    run();
  };
  const run = () => {
    if (!busy) requestAnimationFrame(frame);
    busy = true;
  };
  new ResizeObserver(() => {
    size = stage.clientWidth / W;
    run();
  }).observe(stage);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    run();
  }).observe(stage);
  new MutationObserver(dress).observe(document.body, { attributeFilter: ['data-sky'] });
  document.addEventListener('visibilitychange', run);
  calm.addEventListener('change', run);
  dress();
  run();
}
