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
for (const c in BD.ROOT) assert.strictEqual(C.nameOf(BD.ROOT[c]), c.replace('m', ''));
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
