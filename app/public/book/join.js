// Nickname and ticks for a new book.
import { el } from '../ui/dom.js';

export function joinFields(...more) {
  const n = el('input', {
      maxLength: 20,
      required: true,
      placeholder: 'Not your real name',
      autocomplete: 'off',
    }),
    a = el('input', { type: 'checkbox', required: true }),
    s = el('input', { type: 'checkbox' });
  return {
    node: el(
      'fieldset',
      { className: 'join' },
      el('legend', { textContent: 'Start your book' }),
      el('label', {}, 'Nickname', n),
      el(
        'label',
        { className: 'tick' },
        a,
        el(
          'span',
          {},
          'I agree to the ',
          el('a', { href: '/terms', target: '_blank', textContent: 'terms and privacy notes' }),
          '.',
        ),
      ),
      el(
        'label',
        { className: 'tick' },
        s,
        el('span', { textContent: 'Show my nickname on the leaderboard.' }),
      ),
      ...more.filter(Boolean),
    ),
    value: () => ({ nickname: n.value, agree: a.checked, show: s.checked }),
  };
}
