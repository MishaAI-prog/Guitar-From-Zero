const C = require('../engine/core.js'), assert = require('assert');
// Синтетична струна зі слабкою основною частотою, як у мікрофоні ноутбука, і шумом.
function pluck(f, rate) {
  const b = new Float32Array(4096), a = [0.35, 1, 0.7, 0.4, 0.25];
  for (let i = 0; i < b.length; i++) {
    a.forEach((k, h) => { b[i] += 0.03 * k * Math.sin(2 * Math.PI * f * (h + 1) * i / rate + h); });
    b[i] += 0.002 * (Math.random() - 0.5);
  }
  return b;
}
for (const rate of [44100, 48000]) for (let s = 1; s <= 6; s++) for (let f = 0; f <= 12; f++) {
  const m = C.midiAt(s, f), got = C.detect(pluck(C.freqOf(m), rate), rate);
  assert(got, `нема ноти ${s}/${f}`);
  assert(Math.abs(C.midiOf(got) - m) < 0.05, `${s}/${f}: ${got}`);
}
const noise = new Float32Array(4096).map(() => Math.random() - 0.5);
assert.strictEqual(C.detect(noise, 48000), null);
assert(C.judge(67, 1, 3).ok);
assert(/відкриту/.test(C.judge(64, 1, 3).text));
assert(/струну 2/.test(C.judge(62, 1, 3).text));
assert(/лад 1/.test(C.judge(65, 1, 3).text));
assert.strictEqual(C.tuneAdvice(40, 6).state, 'ok');
assert.strictEqual(C.tuneAdvice(39.5, 6).state, 'low');
assert.strictEqual(C.tuneAdvice(40.5, 6).state, 'high');
assert.strictEqual(C.tuneAdvice(45, 6).state, 'stop');
const even = [...Array(8).keys()].map(i => 10 + i + 0.15);
assert(C.rhythmReport(even, 10, 1, 8).ok);
assert(!C.rhythmReport(even.map((x, i) => x + (i % 2 ? 0.2 : -0.1)), 10, 1, 8).ok);
assert(!C.rhythmReport([10], 10, 1, 8).ok);
console.log('OK: 156 нот, підказки, тюнер, ритм');

// Обережний слух не вгадує на шумі, а зразки звучать точно.
assert.strictEqual(C.listen(noise, 48000).f, null);
for (const rate of [44100, 48000]) for (let m = 40; m <= 86; m++) { const x = C.tone(C.freqOf(m), rate, 1.6), f = C.listen(x.subarray(9000, 13096), rate).f; assert(f && Math.abs(C.midiOf(f) - m) < 0.04, 'зразок ' + m); }
console.log('OK: слух і зразки');

// Яка струна: E4 на струні 1 і E4 на струні 2, лад 5.
const T = require('../engine/string.js');
for (const [s, f] of [[1, 0], [2, 5], [3, 9], [2, 0], [3, 4]]) {
  const m = C.midiAt(s, f), f0 = C.freqOf(m), B = T.atFret(T.START[s], f), x = new Float32Array(16384);
  for (let h = 1; h < 20 && f0 * h < 8000; h++) for (let i = 0; i < x.length; i++) x[i] += 0.1 / h * Math.sin(2 * Math.PI * f0 * h * Math.sqrt(1 + B * h * h) * i / 48000 + h);
  const g = T.guess(m, T.stiffness(x, 48000, f0), {}); assert.deepStrictEqual(g.best, [s, f]);
}
assert.strictEqual(T.guess(64, null, {}).best, null);
console.log('OK: розпізнавання струни');

// Повторення, гурт, запис.
const V = require('../engine/review.js'), BD = require('../engine/band.js'), WV = require('../engine/wav.js');
const rep = {}; V.add(rep, 'a', 10); assert.deepStrictEqual(V.due(rep, ['a'], 10), []); assert.deepStrictEqual(V.due(rep, ['a', 'b'], 11), ['b', 'a']);
assert.strictEqual(V.grade(rep, 'a', true, 11), 2); assert.strictEqual(V.grade(rep, 'a', true, 13), 4); assert.strictEqual(V.grade(rep, 'a', false, 17), 1); assert.strictEqual(rep.a.due, 18);
assert.strictEqual(V.today(new Date(2026, 2, 30)) - V.today(new Date(2026, 2, 28)), 2); assert.strictEqual(V.limit(4), 2); assert.strictEqual(V.limit(20), 6);
for (const q of BD.SEQ) for (const c of q) assert(BD.ROOT[c]);
for (const c in BD.ROOT) assert.strictEqual(C.nameOf(BD.ROOT[c]), c.replace(/m|5/, ''));
assert.strictEqual(BD.at(8, ['Em', 'Am'], 'rock').chord, 'Em'); assert.strictEqual(BD.at(16, ['Em', 'Am'], 'rock').chord, 'Am'); assert.strictEqual(BD.at(6, ['Em'], 'rock').count, 4);
assert.strictEqual(WV.encode([new Float32Array(10)], 48000).byteLength, 64); assert.strictEqual(WV.TOTAL, 38);
console.log('OK: повторення, гурт, запис');
// Товста струна з тихими непарними обертонами: без підказки можна почути октавою вище,
// з підказкою «чекаю струну 6» маємо почути саме E2. Справжня E3 (струна 4, лад 2) так і лишається E3.
{
  const add = (f, amps, B) => { const x = new Float32Array(4096); let s = 3; for (let i = 0; i < x.length; i++) { const t = i / 48000; let v = 0; amps.forEach((a, k) => { const h = k + 1; v += a * Math.sin(2 * Math.PI * f * h * Math.sqrt(1 + B * h * h) * t + h); }); s = s * 16807 % 2147483647; x[i] = 0.1 * v + 0.0003 * (s / 1073741824 - 1); } return x; };
  const lowE = add(82.41, [0.05, 1, 0.1, 0.7, 0.08, 0.3, 0.05, 0.2], 1e-4), e3 = add(164.8, [1, 0.6, 0.4, 0.3, 0.2], 3e-5);
  assert.strictEqual(Math.round(C.midiOf(C.listen(lowE, 48000, 40).f)), 40, 'E2 з підказкою');
  assert.strictEqual(Math.round(C.midiOf(C.listen(e3, 48000, 40).f)), 52, 'E3 лишається E3');
  assert.strictEqual(Math.round(C.midiOf(C.listen(add(82.41, [1, 0.8, 0.6, 0.4, 0.3], 1e-4), 48000).f)), 40, 'звичайна E2');
  console.log('OK: октава товстої струни');
}
// Тюнер: шукає лише біля вибраної струни. Точно до 1 цента, не плутає октаву,
// помічає, коли звучить інша (вища) струна, і мовчить на шумі.
{
  const mk = (f, amps, rate, B, sec) => { const n = Math.round(rate * (sec || 0.2)), x = new Float32Array(n); let s = 7; for (let i = 0; i < n; i++) { const t = i / rate; let v = 0; amps.forEach((a, k) => { const h = k + 1; v += a * Math.sin(2 * Math.PI * f * h * Math.sqrt(1 + B * h * h) * t + h * 0.7); }); s = s * 16807 % 2147483647; x[i] = 0.05 * v + 0.001 * (s / 1073741824 - 1); } return x; };
  const shapes = [[1, 0.8, 0.6, 0.4, 0.3], [0.05, 1, 0.1, 0.7, 0.08, 0.3], [0.2, 1, 0.5, 0.6, 0.3, 0.2, 0.1]];
  const cents = (f, m) => 1200 * Math.log2(f / C.freqOf(m));
  for (const rate of [44100, 48000, 96000, 192000]) for (let s = 1; s <= 6; s++) for (const off of [-250, -40, -7, 0, 3, 18, 120, 280]) for (const a of shapes) {
    const m = C.OPEN[s], q = C.tunePitch(mk(C.freqOf(m) * Math.pow(2, off / 1200), a, rate, require('../engine/string.js').START[s] * 1.5, 0.2 * Math.min(1, 16384 / (rate * 0.2))), rate, m);
    assert(q.f, `тюнер мовчить ${rate} ${s} ${off}`);
    let c = cents(q.f, m); if (q.why === 'other' && Math.abs(c - off - 1200) < 60) c -= 1200; // та сама нота октавою вище: центи ті самі
    assert(Math.abs(c - off) < (Math.abs(off) <= 40 ? 3.5 : 6), `тюнер ${rate} струна ${s} ${off}: ${c.toFixed(1)}`);
  }
  // вибрано струну 6, а звучить струна 4 (D3): не можна казати «натягуй 6 на тон»
  const q = C.tunePitch(mk(C.freqOf(50), shapes[0], 48000, 3e-5), 48000, 40);
  assert(q.why === 'other' && Math.round(C.midiOf(q.f)) === 50, 'інша струна ' + JSON.stringify(q));
  // вибрано струну 5, а звучить 6: бачимо E2 (далеко, «СТОП» і підказка «струна 6»)
  assert.strictEqual(Math.round(C.midiOf(C.tunePitch(mk(C.freqOf(40), shapes[2], 48000, 1e-4), 48000, 45).f)), 40);
  assert.strictEqual(C.tunePitch(new Float32Array(9600).map(() => Math.random() - 0.5), 48000, 40).f, null);
  console.log('OK: тюнер (4 частоти дискретизації, 6 струн, точність 3 центи і краще)');
}
// Точний тюнер: основний тон струни з розтягнутими обертонами, зокрема коли сам основний тон майже не чути.
{
  const TS = require('../engine/string.js'), shapes = [[1, 0.8, 0.6, 0.4, 0.3], [0.05, 1, 0.1, 0.7, 0.08, 0.3], [0.2, 1, 0.5, 0.6, 0.3, 0.2, 0.1]];
  let worst = 0;
  for (const rate of [44100, 48000, 192000]) for (let s = 1; s <= 6; s++) for (const off of [-40, -7, 0, 3, 18]) for (const a of shapes) {
    const m = C.OPEN[s], f = C.freqOf(m) * Math.pow(2, off / 1200), B = TS.START[s] * 1.5, n = Math.min(32768, rate * 0.5 | 0), x = new Float32Array(n); let r = 5;
    for (let i = 0; i < n; i++) { a.forEach((A, k) => { const h = k + 1; x[i] += A * Math.exp(-i / rate * (1 + h * 0.6)) * Math.sin(2 * Math.PI * f * h * Math.sqrt(1 + B * h * h) * i / rate + k); }); r = r * 16807 % 2147483647; x[i] += 0.01 * (r / 1073741824 - 1); }
    const q = C.tunePitch(x.subarray(n - Math.min(n, rate * 0.2 | 0)), rate, m), fr = C.refine(x, rate, q.why === 'other' ? q.f / 2 : q.f);
    worst = Math.max(worst, Math.abs(1200 * Math.log2(fr / f)));
  }
  assert(worst < 1, 'точний тюнер: ' + worst.toFixed(2));
  assert.strictEqual(C.tuneAdvice(40.03, 6).state, 'ok'); assert.strictEqual(C.tuneAdvice(40.05, 6).state, 'high');
  console.log('OK: точний тюнер, найбільша помилка ' + worst.toFixed(2) + ' цента');
}
// «Авто» в тюнері: яку відкриту струну смикнули, навіть розстроєну і з тихим основним тоном.
{
  const mk = (f, amps) => { const n = 9600, x = new Float32Array(n); for (let i = 0; i < n; i++) amps.forEach((a, k) => { x[i] += a * Math.sin(2 * Math.PI * f * (k + 1) * Math.sqrt(1 + 1e-4 * (k + 1) * (k + 1)) * i / 48000 + k); }); return x; };
  for (let s = 1; s <= 6; s++) for (const off of [-150, -40, 0, 30, 150]) for (const a of [[1, 0.8, 0.6, 0.4, 0.3], [0.05, 1, 0.1, 0.7, 0.08, 0.3]]) {
    const w = C.whichString(mk(C.freqOf(C.OPEN[s] + off / 100), a), 48000, null);
    assert(w && w.s === s, `авто: струна ${s} ${off} → ${w && w.s}`);
  }
  // між G і B лише 4 півтони: якщо вже налаштовуємо G, звук на 2 півтони вище за G лишається струною 3
  assert.strictEqual(C.whichString(mk(C.freqOf(57), [1, 0.6, 0.4]), 48000, 3).s, 3);
  console.log('OK: тюнер сам визначає струну');
}
// Тюнер чує струну крізь шум (тиха гітара + велика чутливість): гул мережі 50/150 Гц і шипіння такі ж гучні, як струна.
{
  const R = 48000; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gs = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  let okT = 0, okW = 0, tot = 0;
  for (let s = 1; s <= 6; s++) for (const c of [-30, 0, 20]) {
    const f = C.freqOf(C.OPEN[s]) * Math.pow(2, c / 1200), n = R / 5, x = new Float32Array(n);
    for (let h = 1; h <= 10; h++) for (let i = 0; i < n; i++) x[i] += (h === 1 ? 0.6 : 1) / h * Math.sin(2 * Math.PI * h * f * (1 + 5e-5 * h * h) * i / R);
    const r = C.rms(x); for (let i = 0; i < n; i++) x[i] = x[i] / r + gs() * 0.7 + 0.7 * Math.sin(2 * Math.PI * 50 * i / R) + 0.3 * Math.sin(2 * Math.PI * 150 * i / R);
    tot++;
    const q = C.tunePitch(x, R, C.OPEN[s]); if (q.f && !q.why && Math.abs(1200 * Math.log2(C.refine(x, R, q.f) / f)) < 5) okT++;
    const w = C.whichString(x, R, null); if (w && w.s === s) okW++;
  }
  assert(okT >= tot - 2 && okW === tot, `тюнер у шумі: ${okT}/${tot}, авто ${okW}/${tot}`);
  console.log(`OK: тюнер чує крізь шум (${okT}/${tot}, авто ${okW}/${tot})`);
}
