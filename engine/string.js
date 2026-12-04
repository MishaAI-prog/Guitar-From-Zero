// Яка це струна? Одна нота є на кількох струнах, але товстіша струна «розтягує» обертони сильніше.
// Це вимірювання (негармонійність) і порівнюється з тим, що програма вивчила на цій гітарі.
(function (root) {
  const C = typeof module !== 'undefined' ? require('./core.js') : root.Core;
  // Початкові оцінки для .009-.042 і 648 мм (фізика струни; осердя обмотаних - припущення). Замінюються навчанням.
  const START = { 1: 1.1e-5, 2: 2.9e-5, 3: 9.6e-5, 4: 2.8e-5, 5: 6.9e-5, 6: 9.5e-5 };
  const atFret = (b, f) => b * Math.pow(2, f / 6);
  // Повертає { B, n } або null.
  function stiffness(x, rate, f0) {
    const N = x.length, re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    C.fft(re, im);
    const mag = k => Math.sqrt(re[k] * re[k] + im[k] * im[k]), bin = rate / N, pts = [];
    let B = 4e-5, f = f0, top = 0;
    for (let h = 1; h <= 24; h++) {
      const want = h * f * Math.sqrt(1 + B * h * h); if (want > Math.min(9000, rate / 2.3)) break;
      const r = Math.max(2, Math.round(Math.min(f0 * 0.2, want * 0.008 + 3) / bin)), c = Math.round(want / bin); let k = c - r;
      for (let q = c - r; q <= c + r; q++) if (mag(q) > mag(k)) k = q;
      if (k === c - r || k === c + r) continue;
      const a = Math.log(mag(k - 1) + 1e-12), b = Math.log(mag(k) + 1e-12), d = Math.log(mag(k + 1) + 1e-12), fr = (k + 0.5 * (a - d) / (a - 2 * b + d)) * bin;
      let fl = 0, m = 0; for (let q = k - 14; q <= k + 14; q++) if (Math.abs(q - k) > 5 && q > 0) { fl += mag(q); m++; }
      const snr = mag(k) / (fl / m + 1e-12); top = Math.max(top, mag(k));
      if (snr < 8 || mag(k) < top * 0.002) continue;
      pts.push([h * h, (fr / h) ** 2, Math.min(snr, 60) * h]);
      if (pts.length >= 4) { const g = fit(pts); if (g && g.B > 0 && g.B < 1e-3) { B = g.B; f = g.f; } }
    }
    if (pts.length < 5) return null;
    let g = fit(pts); if (!g) return null;
    const keep = pts.filter(p => Math.abs(p[1] / (g.f * g.f * (1 + g.B * p[0])) - 1) < 0.0012); // відкинути чужі піки
    if (keep.length < 5) return null;
    g = fit(keep);
    return g && g.B > 1e-6 && g.B < 1.5e-3 ? { B: g.B, f: g.f * Math.sqrt(1 + g.B), n: keep.length, hi: Math.sqrt(keep[keep.length - 1][0]) } : null;
  }
  function fit(p) {
    let w = 0, x = 0, y = 0, xx = 0, xy = 0;
    for (const [a, b, k] of p) { w += k; x += k * a; y += k * b; xx += k * a * a; xy += k * a * b; }
    const d = w * xx - x * x; if (!d) return null;
    const s = (w * xy - x * y) / d, i = (y - s * x) / w; return i > 0 ? { B: s / i, f: Math.sqrt(i) } : null;
  }
  const places = m => [1, 2, 3, 4, 5, 6].map(s => [s, m - C.OPEN[s]]).filter(p => p[1] >= 0 && p[1] <= 22);
  // learned: { струна: [середній логарифм B, скільки разів] }
  function guess(midi, meas, learned) {
    const ps = places(midi); if (ps.length < 2) return ps.length ? { best: ps[0], p: 1, list: ps.map(x => [x, 1]) } : null;
    if (!meas) return { best: null, p: 0, list: ps.map(x => [x, 1 / ps.length]) };
    const L = ps.map(([s, f]) => {
      const l = learned && learned[s], b = Math.log(atFret(l && l[1] ? Math.exp(l[0]) : START[s], f)), sd = (l && l[1] > 1 ? 0.3 : 0.5) + 2 / meas.n / Math.max(1, meas.hi / 6);
      return Math.exp(-0.5 * ((Math.log(meas.B) - b) / sd) ** 2) * (f > 12 ? 0.25 : 1);
    });
    const sum = L.reduce((a, b) => a + b, 0); if (sum < 1e-5) return { best: null, p: 0, list: ps.map(x => [x, 1 / ps.length]) };
    const list = ps.map((x, i) => [x, L[i] / sum]).sort((a, b) => b[1] - a[1]);
    return { best: list[0][0], p: list[0][1], list };
  }
  function learn(learned, s, f, B) {
    const v = Math.log(B) - f / 6 * Math.LN2, l = learned[s] || [0, 0], n = Math.min(l[1], 12);
    learned[s] = [(l[0] * n + v) / (n + 1), l[1] + 1];
  }
  const api = { START, stiffness, places, guess, learn, atFret };
  if (typeof module !== 'undefined') module.exports = api; else root.Str = api;
})(this);
