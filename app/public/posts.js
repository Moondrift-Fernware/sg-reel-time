import { PLACES } from './places.js';
const $ = (id) => document.getElementById(id),
  el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
let items = [],
  last = [];
const ME = "Hi, I'm building a free fishing app for Singapore and Johor, and I'm testing it on real catches.",
  KEEP =
    "I only save the date, time, place, fish and bait. No names or photos, and I'll delete it if you ask.";
const ASK = {
  'Facebook group admin': `${ME} May I post in your group to ask members to share old catches? ${KEEP} I won't copy anything from the group without each person's okay. Thank you!`,
  'Facebook group post (after the admin says yes)': `Hi everyone! I'm building a free fishing app for Singapore and Johor. If you're happy to help, please comment with a past catch: date, time, place, fish and bait. Old ones are useful too. By commenting, you're okay with me using those details. ${KEEP} Thank you!`,
  'TikTok or Instagram message': `${ME} I saw your fishing posts. May I use the date, time, place, fish and bait from them? ${KEEP} If it's okay, just reply "yes". Thank you!`,
  'Telegram or WhatsApp group': `Hi all! I'm building a free fishing app for Singapore and Johor. Admin, is it okay to ask here? If anyone is happy to share past catches, please send me the date, time, place, fish and bait. ${KEEP} Thank you!`,
  'Reddit post (check the rules or ask the moderators first)': `I'm building a free fishing app for Singapore and Johor and testing it on real catches. If you'd like to help, comment with a past catch: date, time, place, fish and bait. By commenting, you're okay with me using those details. ${KEEP}`,
  'YouTube channel': `${ME} May I use the date, time, place, fish and bait from your fishing videos? If you remember the actual fishing dates, those would help most. ${KEEP} Thank you!`,
  'Johor groups (Malay)':
    'Salam semua! Saya sedang membina aplikasi memancing percuma untuk Singapura dan Johor. Jika sudi membantu, boleh kongsi tangkapan lama: tarikh, masa, tempat, jenis ikan dan umpan. Saya hanya simpan maklumat itu, tanpa nama atau gambar, dan akan padam jika diminta. Terima kasih!',
};
$('who').append(...Object.keys(ASK).map((k) => el('option', { value: k, textContent: k })));
const show = () => {
  $('ask').value = ASK[$('who').value];
  $('copymsg').textContent = '';
};
$('who').onchange = show;
show();
$('copy').onclick = async () => {
  let ok = false;
  try {
    await navigator.clipboard.writeText($('ask').value);
    ok = true;
  } catch {
    $('ask').select();
    try {
      ok = document.execCommand('copy');
    } catch {
      /* the text stays selected */
    }
  }
  $('copymsg').textContent = ok ? 'Copied.' : 'Press and hold the message to copy it.';
};
$('fishlist').append(
  ...[
    'Queenfish',
    'Grunter',
    'Wrasse',
    'Trevally',
    'Mackerel',
    'Ponyfish',
    'Snapper',
    'Stingray',
    'Threadfin (kurau)',
    'Grouper',
    'Barramundi',
    'Catfish',
    'Whiting',
    'Barracuda',
    'Tamban',
    'Selar',
  ].map((value) => el('option', { value })),
);
const api = async (path, method, body) => {
    const r = await fetch(path, {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      j = await r.json();
    if (!r.ok) throw new Error(j.error);
    return j;
  },
  trouble = (e) =>
    e instanceof TypeError ? "Couldn't reach the app. Nothing was changed. Try again." : e.message;
const nice = (d) =>
  new Date(d + 'T00:00Z').toLocaleDateString('en-SG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
function card(it) {
  const field = (label, key, { list, options, ...props }) => {
    const i = options ? el('select', {}, ...options) : el('input', props);
    if (list) i.setAttribute('list', list);
    i.value = it[key] ?? '';
    i.oninput = () => {
      it[key] = i.value;
    };
    return [el('label', {}, label, i), i];
  };
  const [date, di] = field('Date caught', 'date', {
      type: 'date',
      max: new Date(Date.now() + 288e5).toISOString().slice(0, 10),
    }),
    [time] = field('Time caught', 'time', { type: 'time' }),
    [spot] = field('Place', 'spot', {
      options: [
        el('option', { value: '', textContent: 'Not said, or somewhere else' }),
        ...PLACES.map((p) => el('option', { value: p.id, textContent: p.name })),
      ],
    }),
    [fish] = field('Fish (commas between)', 'fish', { maxLength: 200, list: 'fishlist' }),
    [bait] = field('Bait', 'bait', { maxLength: 60 });
  const tick = el('input', { type: 'checkbox' });
  tick.onchange = () => {
    it.agreed = tick.checked;
  };
  const box = el(
    'article',
    { className: 'card' },
    el('h3', { textContent: it.site }),
    el('p', { textContent: it.start || 'No words, only a link. Fill in what you can see.' }),
  );
  if (it.posted)
    box.append(
      el('p', {
        textContent: `Posted ${nice(it.posted)}.${it.date ? '' : " The post doesn't say when the fish was caught."}`,
      }),
    );
  if (it.posted && !it.date)
    box.append(
      el('button', {
        type: 'button',
        textContent: 'It was caught that day',
        onclick: (e) => {
          di.value = it.date = it.posted;
          e.target.remove();
        },
      }),
    );
  box.append(
    el('div', { className: 'two' }, date, time),
    spot,
    el('div', { className: 'two' }, fish, bait),
    el(
      'label',
      { className: 'tick' },
      tick,
      el('span', { textContent: "It's my own catch, or the person said yes" }),
    ),
    el('button', {
      type: 'button',
      textContent: 'Remove this post',
      onclick: () => {
        items = items.filter((x) => x !== it);
        box.remove();
        $('sendbox').hidden = !items.length;
      },
    }),
  );
  return box;
}
$('read').onclick = async () => {
  if (!$('text').value.trim()) {
    $('readmsg').textContent = 'Paste a post first.';
    return;
  }
  $('read').disabled = true;
  try {
    const { posts } = await api('/api/posts/read', 'POST', { text: $('text').value }),
      fresh = posts.filter((p) => !items.some((x) => x.id === p.id));
    items.push(...fresh);
    $('cards').append(...fresh.map(card));
    $('sendbox').hidden = !items.length;
    $('text').value = '';
    $('msg').textContent = '';
    $('readmsg').textContent =
      `${fresh.length} ready to check below.${posts.length > fresh.length ? ` ${posts.length - fresh.length} already there.` : ''}`;
  } catch (e) {
    $('readmsg').textContent = trouble(e);
  }
  $('read').disabled = false;
};
$('send').onclick = async () => {
  $('send').disabled = true;
  try {
    const r = await api('/api/posts', 'POST', {
      posts: items.map((x) => ({
        id: x.id,
        who: x.who,
        date: x.date || null,
        time: x.time || null,
        spot: x.spot || null,
        fish: x.fish,
        bait: x.bait || null,
        agreed: x.agreed === true,
      })),
    });
    last = r.added;
    items = [];
    $('cards').replaceChildren();
    $('sendbox').hidden = true;
    $('readmsg').textContent = '';
    $('msg').textContent = `Saved ${r.saved}.${r.duplicates ? ` ${r.duplicates} already there.` : ''}`;
    $('undo').hidden = !last.length;
  } catch (e) {
    $('msg').textContent = trouble(e);
  }
  $('send').disabled = false;
};
$('undo').onclick = async () => {
  try {
    const r = await api('/api/posts', 'DELETE', { ids: last });
    $('msg').textContent = `Removed ${r.deleted}.`;
    $('undo').hidden = true;
  } catch (e) {
    $('msg').textContent = trouble(e);
  }
};
