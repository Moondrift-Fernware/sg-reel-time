// Learns from logged trips, empty ones included. It stays silent until it beats a coin flip on later trips it hasn't seen.
const H = 36e5,
  NEED = { trips: 100, anglers: 10, each: 20 },
  sig = (z) => 1 / (1 + Math.exp(-z));
const when = (t) => {
  const d = new Date(t + 8 * H),
    h = ((d.getUTCHours() + d.getUTCMinutes() / 60) * Math.PI) / 12,
    m = ((d.getUTCMonth() + d.getUTCDate() / 31) * Math.PI) / 6;
  return [Math.sin(h), Math.cos(h), Math.sin(m), Math.cos(m)];
};
const row = (spots, spot, mid, hours) => [
  1,
  Math.log(Math.max(0.25, hours) / 3),
  ...when(mid),
  ...spots.map((s) => +(s === spot)),
];
// Logistic regression. Each strength is pulled towards zero, so a few lucky trips can't swing it.
export function fit(trips) {
  const spots = [...new Set(trips.map((t) => t.spot))].sort(),
    X = trips.map((t) => row(spots, t.spot, (t.start + t.end) / 2, (t.end - t.start) / H)),
    y = trips.map((t) => +(t.catches > 0)),
    k = 6 + spots.length,
    pull = Array.from({ length: k }, (_, i) => (i === 0 ? 0.01 : i === 1 ? 1 : 3));
  let w = Array(k).fill(0);
  for (let it = 0; it < 12; it++) {
    const g = w.map((v, i) => pull[i] * v),
      A = w.map((_, i) => w.map((_, j) => (i === j ? pull[i] : 0)));
    X.forEach((x, n) => {
      const p = sig(x.reduce((a, v, i) => a + v * w[i], 0)),
        v = Math.max(1e-6, p * (1 - p));
      for (let i = 0; i < k; i++)
        if (x[i]) {
          g[i] += (p - y[n]) * x[i];
          for (let j = 0; j < k; j++) A[i][j] += v * x[i] * x[j];
        }
    });
    for (let c = 0; c < k; c++) {
      let p = c;
      for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      [g[c], g[p]] = [g[p], g[c]];
      for (let r = 0; r < k; r++)
        if (r !== c) {
          const f = A[r][c] / A[c][c];
          for (let j = c; j < k; j++) A[r][j] -= f * A[c][j];
          g[r] -= f * g[c];
        }
    }
    const d = g.map((v, i) => v / A[i][i]);
    w = w.map((v, i) => v - d[i]);
    if (Math.max(...d.map(Math.abs)) < 1e-6) break;
  }
  return { spots, w };
}
export const predict = (m, spot, mid, hours) =>
  sig(row(m.spots, spot, mid, hours).reduce((a, v, i) => a + v * m.w[i], 0));
const auc = (p) => {
  const s = [...p].sort((a, b) => a.v - b.v);
  let n = 0,
    r = 0;
  for (let i = 0; i < s.length;) {
    let j = i;
    while (j < s.length && s[j].v === s[i].v) j++;
    for (let k = i; k < j; k++)
      if (s[k].hit) {
        r += (i + j + 1) / 2;
        n++;
      }
    i = j;
  }
  const m = s.length - n;
  return n && m ? (r - (n * (n + 1)) / 2) / (n * m) : null;
};
export function learn(all) {
  const trips = all.filter((t) => t.spot && t.end > t.start).sort((a, b) => a.start - b.start),
    n = trips.length,
    hit = trips.filter((t) => t.catches > 0).length,
    who = new Set(trips.map((t, i) => t.who ?? `x${i}`)).size,
    off = (why) => ({ ready: false, trips: n, anglers: who, why });
  if (n < NEED.trips) return off(`It needs 100 logged trips to start testing itself.`);
  if (who < NEED.anglers) return off('It needs trips from at least 10 anglers.');
  if (n - hit < NEED.each) return off('It needs more empty trips. Log the days you catch nothing.');
  if (hit < NEED.each) return off('It needs more trips with a catch.');
  const seen = [],
    from = Math.floor(n * 0.4),
    step = Math.max(10, Math.ceil(n * 0.1));
  for (let a = from; a < n; a += step) {
    const past = trips.slice(0, a).filter((t) => t.end <= trips[a].start);
    if (new Set(past.map((t) => t.catches > 0)).size < 2) continue;
    const m = fit(past);
    for (const t of trips.slice(a, a + step))
      seen.push({ v: predict(m, t.spot, (t.start + t.end) / 2, 3), hit: t.catches > 0, who: t.who });
  } // same 3 hours for everyone, so long trips can't flatter it
  const score = auc(seen);
  if (score == null) return off('It needs more trips.');
  const g = [...Map.groupBy(seen, (x) => x.who).values()],
    b = [];
  let s = 11;
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) {
    const x = [];
    for (let k = 0; k < g.length; k++) x.push(...g[Math.floor(rnd() * g.length)]);
    const v = auc(x);
    if (v != null) b.push(v);
  }
  b.sort((x, y) => x - y);
  const low = b[Math.floor(b.length * 0.025)],
    high = b[Math.floor(b.length * 0.975)];
  return low > 0.5
    ? { ready: true, trips: n, anglers: who, tested: seen.length, score, low, high, model: fit(trips) }
    : { ...off('It has not beaten a coin flip on new trips yet.'), tested: seen.length, score, low, high };
}
