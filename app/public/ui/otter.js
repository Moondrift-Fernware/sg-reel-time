// Tap the otter and he says something useful, one squeak at a time.
import { $, el } from './dom.js';
import { play, squeak } from './sound.js';

const TIPS = [
  () => {
    const now = $('#now .status'),
      spot = $('.sign b')?.textContent;
    if (!now || !spot) return null;
    const [head, big] = [now.querySelector('.pill'), now.querySelector('.big')].map((x) => x?.textContent);
    return `${spot}. ${head}. ${big}.`;
  },
  () => 'Caught something? Tap the red camera and it goes in your book.',
  () => 'If you hear thunder, pack up. No fish is worth it.',
  () =>
    'Bring snacks. Longer trips caught fish more often in the big study we checked, though that was Florida.',
  () => "See a small black catfish with white stripes? Its spines are venomous. Look, but don't touch.",
  () => 'Always read the sign at the spot before you cast. Rules change.',
  () => 'Pufferfish can be deadly to eat. Let that one go.',
];
let next = 0,
  timer = null;
function say(text) {
  const box = $('#says'),
    line = $('#says p');
  clearInterval(timer);
  box.hidden = false;
  line.textContent = '';
  const read = el('span', { className: 'read', textContent: text }), // screen readers get it all at once
    shown = el('span', { ariaHidden: 'true' });
  line.append(read, shown);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (shown.textContent = text);
  let i = 0;
  timer = setInterval(() => {
    shown.textContent = text.slice(0, ++i);
    if (i % 2) squeak(text[i - 1]);
    if (i >= text.length) clearInterval(timer);
  }, 34);
}
const hush = () => {
  clearInterval(timer);
  $('#says').hidden = true;
};
export function wakeOtter() {
  $('#otter').onclick = () => {
    play('open');
    let text = null;
    while (!text) text = TIPS[next++ % TIPS.length]();
    say(text);
  };
  $('#says').onclick = hush;
  addEventListener('hashchange', hush);
}
