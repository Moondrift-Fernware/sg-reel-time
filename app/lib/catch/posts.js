// Social media posts the user pastes in. Nothing is fetched from the sites. The post's words, link and account name are never saved, only the facts.
import { createHash } from 'node:crypto';
import { readPost, findSpot, findBait, findDate, findTime, validDate, validTime, groupOf } from './read.js';
import { PLACES } from '../../public/places.js';
const LINK = /https?:\/\/[^\s<>"]+/i,
  SITES = [
    ['TikTok', /(^|\.)tiktok\.com$/],
    ['Instagram', /(^|\.)instagram\.com$/],
    ['Facebook', /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/],
    ['YouTube', /(^|\.)(youtube\.com|youtu\.be)$/],
    ['Reddit', /(^|\.)(reddit\.com|redd\.it)$/],
    ['Telegram', /(^|\.)(t\.me|telegram\.me)$/],
    ['Threads', /(^|\.)threads\.(net|com)$/],
    ['X', /(^|\.)(x\.com|twitter\.com)$/],
    ['Lemon8', /(^|\.)lemon8-app\.com$/],
  ];
const hash = (s) =>
    createHash('sha256')
      .update('post' + s)
      .digest('hex')
      .slice(0, 24),
  day = (ms) => new Date(ms + 288e5).toISOString().slice(0, 10),
  bad = (m) => Object.assign(new Error(m), { status: 400 });
const url = (l) => {
  try {
    return new URL(l);
  } catch {
    return null;
  }
};
export const site = (l) => SITES.find(([, r]) => r.test(url(l)?.hostname ?? ''))?.[0] ?? 'Post';
// TikTok and Instagram numbers contain the moment of upload.
export function postedOn(link, now) {
  const u = url(link);
  if (!u) return null;
  let ms = null;
  const tt = site(link) === 'TikTok' && /\/(?:video|photo)\/(\d{17,20})/.exec(u.pathname),
    ig = site(link) === 'Instagram' && /\/(?:p|reel|reels|tv)\/([\w-]{11})/.exec(u.pathname);
  if (tt) ms = Number(BigInt(tt[1]) >> 32n) * 1000;
  if (ig)
    ms = Number(
      ([...ig[1]].reduce(
        (n, c) =>
          n * 64n + BigInt('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(c)),
        0n,
      ) >>
        23n) +
        1314220021721n,
    );
  return ms && ms > Date.UTC(2010, 9, 1) && ms <= now + 864e5 ? day(ms) : null;
}
export function split(text) {
  // many posts at once: each starts with its link, or each ends with it
  const lines = text.replace(/\r/g, '').split('\n'),
    at = lines.flatMap((l, i) => (LINK.test(l) && site(LINK.exec(l)[0]) !== 'Post' ? [i] : []));
  if (at.length < 2) return text.trim() ? [text.trim()] : [];
  const first = lines.findIndex((l) => l.trim()) === at[0],
    cuts = first ? at : [0, ...at.slice(0, -1).map((i) => i + 1)];
  return cuts
    .map((c, i) =>
      lines
        .slice(c, cuts[i + 1] ?? lines.length)
        .join('\n')
        .trim(),
    )
    .filter(Boolean);
}
const tags = (t) =>
  t.replace(
    /#([\p{L}\p{N}_]+)/gu,
    (_, w) =>
      ' ' +
      w
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .replace(
          /(bedok|labrador|changi|sembawang|punggol|pasir ?ris|woodlands|east ?coast|marina ?south|lazarus)(?=(jetty|park|beach|pier|island|fishing))/i,
          '$1 ',
        )
        .replace(/pasirris/i, 'pasir ris')
        .replace(/eastcoast/i, 'east coast')
        .replace(/marinasouth/i, 'marina south') +
      ' ',
  );
export function readPosts(text, now) {
  return split(text)
    .slice(0, 50)
    .map((raw) => {
      const link = LINK.exec(raw)?.[0].replace(/[).,]+$/, '') ?? null,
        body = tags(raw.replace(new RegExp(LINK, 'gi'), ' ')).trim(),
        [title, ...rest] = body
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        more = rest.join('\n'),
        posted = link && postedOn(link, now),
        p = readPost({ title: title ?? '', text: more, posted }),
        all = `${title ?? ''}. ${more}`;
      const date = p[0]?.date ?? findDate(all, posted),
        who = link && site(link) === 'TikTok' ? /^\/@([\w.]+)/.exec(url(link)?.pathname ?? '')?.[1] : null,
        clean = link && link.replace(/[?#].*$/, (m) => (/[?&](v|story_fbid|fbid|id)=/.test(m) ? m : ''));
      return {
        id: hash(clean ?? raw),
        who: who ? hash('who' + who.toLowerCase()) : null,
        site: link ? site(link) : 'Post',
        posted,
        date,
        time: date ? (p[0]?.time ?? findTime(all)) : null,
        spot: p[0]?.spot ?? findSpot(title ?? '', more),
        fish: [...new Set(p.map((x) => x.species))].join(', '),
        bait: p[0]?.bait ?? findBait(all),
        start: body.replace(/\s+/g, ' ').slice(0, 90),
      };
    });
}
export function checkPosts(b, now) {
  if (!Array.isArray(b.posts) || !b.posts.length || b.posts.length > 50)
    throw bad('Add between 1 and 50 posts at a time.');
  const today = day(now),
    text = (v, n) => {
      if (v != null && typeof v !== 'string') throw bad('Some details were not text.');
      return v?.trim().slice(0, n) || null;
    };
  return b.posts.flatMap((p) => {
    if (!p || !/^[a-f0-9]{24}$/.test(p.id ?? '') || (p.who != null && !/^[a-f0-9]{24}$/.test(p.who)))
      throw bad('Could not read that.');
    if (p.date != null && !(validDate(p.date) && p.date <= today && p.date >= '1995-01-01'))
      throw bad('One of the dates is not possible.');
    if (p.time != null && !validTime(p.time)) throw bad('One of the times is not possible.');
    if (p.spot != null && !PLACES.some((x) => x.id === p.spot)) throw bad('Pick a spot from the list.');
    const fish = [
      ...new Set(
        (text(p.fish, 200) ?? '')
          .split(/[,/&]/)
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean),
      ),
    ].slice(0, 8);
    if (!fish.length) throw bad('Every post needs a fish. Fill it in or remove the post.');
    return fish.map((f) => ({
      source: 'social',
      ref: `social:${p.id}#${groupOf(f) ?? f}`,
      date: p.date ?? null,
      time: p.time ?? null,
      timeFrom: p.time ? 'pasted from a post, checked by you' : null,
      spot: p.spot ?? null,
      species: f,
      group: groupOf(f),
      bait: text(p.bait, 60),
      person: 'social:' + (p.who ?? p.id),
      permission:
        p.agreed === true
          ? `poster said yes, noted ${today}`
          : `public post, facts only, poster not asked, ${today}`,
    }));
  });
}
