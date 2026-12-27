// The hook theme: a logo whose reel shows the real time in Singapore, a loader, and a catch that swings in on a hook. Still for people who turn motion off.
const NS = 'http://www.w3.org/2000/svg',
  logo = document.querySelector('.logo');
export const handsAt = (t) => {
  const m = Math.floor(t / 60e3 + 480) % 720;
  return { hour: m / 2, min: (m % 60) * 6 };
};
if (logo) {
  const set = () => {
    const h = handsAt(Date.now());
    for (const k of ['hour', 'min'])
      logo.querySelector('.' + k).setAttribute('transform', `rotate(${h[k]} 72 34)`);
  };
  set();
  setInterval(set, 15e3);
  logo.addEventListener('click', () => {
    logo.classList.add('again');
    logo.getBoundingClientRect();
    requestAnimationFrame(() => logo.classList.remove('again'));
  }); // tap to cast again
}
const draw = (box, cls, inner) => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = inner;
  return s;
};
const HOOK = 'V44a9 9 0 0 0 18 0l-6 4';
export const loader = () =>
  draw(
    '0 0 120 74',
    'fishing',
    `<path class="sea" d="M-20 40q10-7 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0" fill="none" stroke="#8fd4f5" stroke-width="4" stroke-linecap="round"/><g class="dip" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M60-30V16" stroke="#0b5f99" stroke-width="2"/><circle cx="60" cy="19" r="4" stroke="#0b76b8" stroke-width="3"/><path d="M60 23${HOOK}" stroke="#0b76b8" stroke-width="5"/></g><g class="round"><path d="M18 0q-10-11-21-1l-8-6v14l8-6q11 10 21-1z" fill="#ff7657"/><circle cx="11" cy="-2" r="2" fill="#4a3728"/></g>`,
  );
export function landed(img) {
  const d = document.createElement('div');
  d.className = 'landed';
  const s = document.createElement('div');
  s.className = 'swing';
  s.append(
    draw(
      '0 0 60 66',
      'hang',
      `<path d="M24-40V10" stroke="#0b5f99" stroke-width="2.5"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="13" r="4" stroke="#0b76b8" stroke-width="3.5"/><path d="M24 18${HOOK}" stroke="#0b76b8" stroke-width="6"/></g>`,
    ),
    img,
  );
  d.append(s);
  for (let i = 0; i < 8; i++) {
    const b = document.createElement('i');
    b.style.cssText = `--x:${Math.round(Math.cos((i / 8) * Math.PI * 2) * 120)}px;--y:${Math.round(Math.sin((i / 8) * Math.PI * 2) * 95)}px`;
    d.append(b);
  }
  return d;
}
