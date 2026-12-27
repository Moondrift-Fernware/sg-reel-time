// Three short steps for someone new. Shown once, and again from the Me page.
import { googleButton } from '../book/google.js';
import { session } from '../book/session.js';
import { $, el, svg } from './dom.js';

const icon = (cls, ...shapes) =>
  el(
    'span',
    { className: `tourpic ${cls}`, ariaHidden: 'true' },
    svg('svg', { viewBox: '0 0 24 24' }, ...shapes.map((d) => svg('path', { d }))),
  );
const STEPS = [
  {
    pic: () =>
      icon(
        'tide',
        'M2 13q2.5-4 5 0t5 0 5 0 5 0',
        'M2 19q2.5-4 5 0t5 0 5 0 5 0',
        'M16.5 3.5a2 2 0 1 0 .01 0z',
      ),
    title: 'Check the best time',
    text: 'Pick your spot and day. Green means a good time now.',
  },
  {
    pic: () => icon('cam', 'M4 8h4l1.5-2.5h5L16 8h4v11H4z', 'M12 10a3.3 3.3 0 1 0 .01 0z'),
    title: 'Snap your fish',
    text: 'Tap the red camera, choose the fish and save. Your photo goes in your fish book.',
  },
  {
    pic: () => icon('book', 'M12 6q-4-2.5-9-1v14q5-1.5 9 1 4-2.5 9-1V5q-5-1.5-9 1zM12 6v14'),
    title: 'Keep your book',
    text: 'Sign in with Google to open it on any phone. You can also do this later.',
    google: true,
  },
];
const done = () => {
  try {
    localStorage.setItem('toured', '1');
  } catch {
    /* private browsing */
  }
};
export function tour(at = 0) {
  const box = $('#tour'),
    step = STEPS[at],
    last = at === STEPS.length - 1,
    signedIn = !!session.me?.google,
    next = el('button', {
      type: 'button',
      className: 'primary',
      textContent: last ? "Let's fish" : 'Next',
      onclick: () => (last ? box.close() : tour(at + 1)),
    });
  $('#tourbox').replaceChildren(
    step.pic(),
    el('small', { textContent: `Step ${at + 1} of ${STEPS.length}` }),
    el('h2', { textContent: step.title }),
    el('p', {
      textContent: step.google && signedIn ? "You're signed in, so it opens on any phone." : step.text,
    }),
    ...[step.google && !signedIn ? googleButton(() => box.close()) : null].filter(Boolean),
    el(
      'div',
      { className: 'two' },
      at
        ? el('button', { type: 'button', textContent: 'Back', onclick: () => tour(at - 1) })
        : el('button', { type: 'button', textContent: 'Skip', onclick: () => box.close() }),
      next,
    ),
  );
  if (!box.open) {
    box.onclose = done;
    box.showModal();
  }
  next.focus();
}
// Only for someone with no book yet who hasn't seen it
export function firstVisit() {
  try {
    if (localStorage.getItem('toured') || session.me || $('dialog[open]')) return;
  } catch {
    return; // it couldn't be remembered, so it would come back every time
  }
  tour();
}
