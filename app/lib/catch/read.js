// Reads catch facts out of a written post. Strict on purpose: if it isn't clearly stated, it stays blank.
import { PLACES } from '../../public/places.js';
const DAY = 864e5,
  MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const iso = (y, m, d) => {
  const t = Date.UTC(y, m - 1, d),
    x = new Date(t);
  return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : null;
};
export const validDate = (s) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s ?? '');
  return !!m && iso(+m[1], +m[2], +m[3]) === s;
};
export const validTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s ?? '');
const RANGE =
  /\d{1,2}(?:st|nd|rd|th)?\s*[-/~&]\s*\d{1,2}(?:st|nd|rd|th)?\s*(?:[-/. ]\s*\d{1,2}\s*[-/. ]\s*(?:20)?\d\d\b|(?:of )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)/gi;
function dates(text, posted) {
  const t = text.replace(RANGE, (m) =>
      /^\d{1,2}\s*[-/]\s*\d{1,2}\s*[-/]\s*(?:20)?\d\d$/.test(m.trim()) ? m : ' # ',
    ),
    out = new Set(),
    py = posted && +posted.slice(0, 4),
    yr = (y) => (y.length === 2 ? 2000 + +y : +y);
  const inWindow = (d) => d && (!posted || (d <= posted && Date.parse(posted) - Date.parse(d) <= 60 * DAY));
  for (const m of t.matchAll(/\b(20\d\d)-(\d\d)-(\d\d)\b/g)) out.add(iso(+m[1], +m[2], +m[3]));
  for (const m of t.matchAll(/(?<![\d/.-])(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(20\d\d|\d\d)(?!\d)/g))
    out.add(iso(yr(m[3]), +m[2], +m[1]));
  const M = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
  for (const m of t.matchAll(
    new RegExp(
      `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s*)?${M}\\.?,?\\s*(20\\d\\d|\\d\\d(?!\\d|[:.h]))?`,
      'gi',
    ),
  )) {
    const mo = MON[m[2].toLowerCase()];
    if (m[3]) out.add(iso(yr(m[3]), mo, +m[1]));
    else if (py)
      for (const y of [py, py - 1]) {
        const d = iso(y, mo, +m[1]);
        if (inWindow(d)) {
          out.add(d);
          break;
        }
      }
  }
  if (py)
    for (const m of t.matchAll(/(?<![\d/.-])(\d{1,2})\/(\d{1,2})(?![\d/.-])/g))
      for (const y of [py, py - 1]) {
        const d = +m[2] <= 12 ? iso(y, +m[2], +m[1]) : null;
        if (inWindow(d)) {
          out.add(d);
          break;
        }
      }
  return [...out].filter(inWindow);
}
export function findDate(text, posted) {
  const lab = /\bdate\b\s*(?:\/\s*time)?\s*[:;-]\s*(.{0,34})/i.exec(text);
  if (lab) {
    const d = dates(lab[1].split(/\btime\b|\btide\b/i)[0], posted);
    return d.length === 1 ? d[0] : null;
  }
  const d = dates(text, posted);
  if (d.length) return d.length === 1 ? d[0] : null;
  if (!posted) return null;
  const y = /\byesterday\b/i.test(text),
    n = /\bthis (?:morning|afternoon|evening)\b|\btoday\b/i.test(text),
    l = /\blast (?:night|week|sat|sun|mon|tue|wed|thu|fri)/i.test(text);
  if (l || y === n) return null;
  return new Date(Date.parse(posted) - (y ? DAY : 0)).toISOString().slice(0, 10);
}
const CLOCK =
  /\b(?:(\d{1,2})[.:](\d{2})\s*(am|pm|hrs?)?|(\d{1,2})\s*(am|pm)|(\d{2})(\d{2})\s*(?:hrs?|h)\b)(?![a-z])/gi;
export function clocks(t) {
  const out = [];
  for (const m of t.matchAll(CLOCK)) {
    let h, mi, ap;
    if (m[1]) {
      [h, mi, ap] = [+m[1], +m[2], m[3]];
      if (!ap) continue;
    } else if (m[4]) [h, mi, ap] = [+m[4], 0, m[5]];
    else [h, mi] = [+m[6], +m[7]];
    ap = ap?.toLowerCase();
    if (ap === 'am' || ap === 'pm') {
      if (h < 1 || h > 12) {
        out.push('bad');
        continue;
      }
      h = (h % 12) + (ap === 'pm' ? 12 : 0);
    }
    out.push(h < 24 && mi < 60 ? `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}` : 'bad');
  }
  return out;
}
const CATCH =
    /\b(?:caught|landed|land(?:ing)?|hook(?:ed)? ?(?:up)?|hookup|fish on|took (?:my|the|a)|reeled|surfaced?|got (?:a|my|this|one)|scooped?)\b/i,
  NOT =
    /\b(?:no ?(?:one|body)|nothing|didn.?t|did not|never|without|hoping|hope|target|wish|want|try|zero|empty)\b/i;
const FISHY = /\b(?:fish|it|one|kg|bite|strike|rod|line)\b/i;
export const sentences = (t) =>
  t
    .replace(/(\d)\.(\d)/g, '$1\u0001$2')
    .split(/[.!?\n]+/)
    .map((s) => s.replace(/\u0001/g, '.'));
export function findTime(text) {
  const lab = /\btime\b\s*[:;]\s*(.{0,24})/i.exec(text);
  if (lab) {
    const c = clocks(lab[1]);
    return c.length === 1 && c[0] !== 'bad' && !/^\s*\S+\s*(?:-|to|~)\s*\d/i.test(lab[1]) ? c[0] : null;
  }
  const c = new Set();
  for (const s of sentences(text))
    if (
      CATCH.test(s) &&
      !NOT.test(s) &&
      !/\b(?:reach|met|meet|depart|arriv|left|start|until|till|from|bought|baits?|jam|rain|traffic)\w*\b/i.test(
        s,
      ) &&
      (FISHY.test(s) || FISH.some(([, r]) => r.test(s)))
    )
      for (const x of clocks(s)) c.add(x);
  return c.size === 1 && !c.has('bad') ? [...c][0] : null;
}
const PLACE = PLACES.map((p) => [p.id, new RegExp(p.words, 'i')]),
  AFLOAT =
    /\b(?:boat(?:man|ing)?|off ?-?shore|kelong|pay ?pond|pond|kayak\w*|sampan|charter|reservoir|captain|ubin|st\.? ?john'?s?|kusu|lazarus|sedili|tekong|batam|bintan|rompin|sibu|island hopping|southern islands?)\b/i;
export function findSpot(title, text) {
  if (AFLOAT.test(title) || AFLOAT.test(text)) return null;
  const hit = (t) => PLACE.filter(([, r]) => r.test(t)).map(([id]) => id);
  const lab = /\b(?:spot|location|venue|place)\b\s*[:;]\s*(.{0,45})/i.exec(text);
  for (const t of [lab?.[1], title])
    if (t) {
      const h = hit(t);
      if (h.length === 1) return h[0];
      if (h.length > 1 || t === lab?.[1]) return null;
    }
  const h = hit(text);
  if (h.length !== 1) return null; // in the story itself, only "at / to / reached the place" counts
  const p = PLACES.find((x) => x.id === h[0]);
  return new RegExp(
    `\\b(?:at|to|reach(?:ed)?|fished|outside)\\s+(?:the\\s+)?(?:${p.words})(?!\\s+is not)`,
    'i',
  ).test(text)
    ? h[0]
    : null;
}
export const FISH = [
  ['queenfish', 'queen ?fish|queenie|talang'],
  ['stingray', 'sting ?rays?|\\bray\\b|\\bpari\\b'],
  ['snapper', 'snappers?|finger ?mark|mangrove jack|ang ?ch?o|jenahak|\\bMJ\\b'],
  ['threadfin', 'thread ?fin|kurau|senangin|ngoh? her'],
  ['grouper', 'groupers?|kerapu'],
  ['barramundi', 'barra(?:mundi|rundi)?\\b|sea ?bass|siakap|kim bak lor|\\bkbls?\\b'],
  ['trevally', 'trevall(?:y|ies)|travell(?:y|ey)|\\bGT\\b|chermin|pompano'],
  ['catfish', 'cat ?fish|semilang|\\bduri\\b'],
  ['grunter', 'grunters?|gerut|ketuka'],
  ['shark', 'sharks?\\b|bamboo shark'],
  ['emperor', 'leng chiam|emperor'],
  ['sweetlips', 'sweet ?lips?|kaci'],
  ['croaker', 'croakers?|gelama'],
  ['whiting', 'whitings?'],
  ['barracuda', 'barracudas?|kacang'],
  ['needlefish', 'needle ?fish|gar ?fish|todak'],
  ['mackerel', 'mackerel|batang|tenggiri'],
  ['parrotfish', 'parrot ?fish'],
  ['sicklefish', 'sickle ?fish'],
  ['eel', '\\beels?\\b|malong'],
  ['tripletail', 'triple ?tail'],
  ['tarpon', 'tarpon|ten ?pounder|lady ?fish'],
  ['mullet', 'mullet|belanak'],
  ['flathead', 'flat ?head'],
  ['cobia', 'cobia'],
  ['herring', 'tamban|herrings?'],
  ['scad', 'selar|scads?\\b|ikan kuning'],
].map(([k, r]) => [k, new RegExp(r, 'i')]);
const noBait = (s) =>
  s
    .replace(/\S+\s+(?:as|for)\s+baits?/gi, ' ')
    .replace(
      /\b(?:with|using|used|use|on|took (?:my|the)|bait\s*[:;]?)\s+(?:(?:a|an|the|my|some|live|fresh|frozen|defrost|dead|whole|small|tiny|half|baby)\s+)*(?:tamban|herrings?|selar|whitings?|mullet|prawns?|squid|scads?|ikan kuning)\b/gi,
      ' ',
    );
export function findSpecies(title, text) {
  const f = (s) => FISH.filter(([, r]) => r.test(noBait(s))).map(([k]) => k),
    out = new Set(NOT.test(title) ? [] : f(title));
  for (const s of sentences(text)) if (CATCH.test(s) && !NOT.test(s)) f(s).forEach((x) => out.add(x));
  return [...out];
}
export function findBait(text) {
  const REAL =
      /prawns?|shrimp|squid|sotong|worms?|tamban|selar|crabs?|fillet|mullet|herring|bread|chicken|cuttlefish|clams?|mussels?|livebait|flower crab|whiting|ikan|udang|umpun|scad/i,
    clean = (s) =>
      !REAL.test(s)
        ? null
        : s
            .trim()
            .replace(/^(?:a|an|the|my|some)\s+/i, '')
            .toLowerCase()
            .slice(0, 40) || null,
    l = /\bbaits?\b\s*[:;]\s*((?:(?:live|fresh|frozen|dead|overnight|defrost|market)\s+)*[a-z]+)/i.exec(text);
  if (l) return clean(l[1]);
  const m = /\b(?:with|using|used)\s+((?:[a-z]+\s+){1,4})as\s+(?:the\s+)?bait/i.exec(text);
  return m ? clean(m[1]) : null;
}
export const groupOf = (s) => FISH.find(([k, r]) => k === s || r.test(s ?? ''))?.[0] ?? null;
export function readPost({ title = '', text = '', posted = null }) {
  const all = `${title}. ${text}`,
    sp = findSpecies(title, text);
  if (!sp.length) return [];
  const date = findDate(/\bdate\b\s*[:;]/i.test(text) ? text : all, posted),
    time = date ? findTime(text) : null;
  return sp
    .slice(0, 6)
    .map((species) => ({
      date,
      time,
      timeFrom: time ? 'written in the post' : null,
      spot: findSpot(title, text),
      species,
      bait: findBait(text),
    }));
}
