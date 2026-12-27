// Snap a fish, keep a book.
import { $, el } from './ui/dom.js';
import { turn } from './ui/turn.js';
import { firstVisit } from './ui/tour.js';
import { setSound, soundOn } from './ui/sound.js';
import { snap } from './book/capture.js';
import { paint } from './book/router.js';
import { load, session } from './book/session.js';

for (const id of ['#cam', '#pic'])
  $(id).onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) snap(f, id === '#cam');
  };
// The sound button
const tellSound = () => {
  $('#sound').ariaPressed = String(soundOn());
  $('#sound').ariaLabel = soundOn() ? 'Turn sounds off' : 'Turn sounds on';
};
$('#sound').onclick = () => setSound(!soundOn());
addEventListener('soundchange', tellSound);
tellSound();
$('#shoot').onclick = () => $('#cam').click();
$('#snap').addEventListener('close', () => {
  if (!$('#snap').open) session.draft = null; // it may already be open again for the next photo
});
addEventListener('hashchange', () =>
  turn(() => {
    paint();
    scrollTo(0, 0);
  }),
);
paint();
session.fishes = await fetch('/fishes.json')
  .then((r) => r.json())
  .catch(() => []);
session.bySci = new Map(session.fishes.map((f) => [f.sci, f]));
$('#allfish').append(...session.fishes.map((f) => el('option', { value: f.name, label: f.sci })));
await load().catch(() => {});
paint();
firstVisit();
