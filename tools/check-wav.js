// node check-wav.js файл.wav : що програма чує на записі зі «Зберегти звук для перевірки».
const fs = require('fs'), C = require('../engine/core.js'), T = require('../engine/string.js'), W = require('../engine/wav.js');
const b = fs.readFileSync(process.argv[2]), rate = b.readUInt32LE(24), n = (b.length - 44) >> 1, x = new Float32Array(n);
for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + i * 2) / 32768;
const noise = C.rms(x.subarray(rate * 0.3, rate * 1.7));
console.log('частота', rate, 'шум', noise.toFixed(5), 'пік', x.reduce((a, v) => Math.max(a, Math.abs(v)), 0).toFixed(3));
W.LIST.forEach(([s, f], k) => {
  const from = Math.floor((W.QUIET + k * W.SLOT) * rate), end = Math.min(n, from + W.SLOT * rate); let on = -1, pk = 0;
  for (let i = from; i + 1024 < end; i += 512) { const v = C.rms(x.subarray(i, i + 1024)); pk = Math.max(pk, v); if (on < 0 && v > Math.max(0.003, noise * 4)) on = i; }
  if (on < 0) return console.log(`струна ${s} лад ${f}: не чути`);
  const m = C.midiAt(s, f), r = [];
  for (let i = Math.floor(on + rate * 0.15); i + 4096 < Math.min(end, on + rate); i += 2048) { const q = C.listen(x.subarray(i, i + 4096), rate); r.push(q.f ? Math.round((C.midiOf(q.f) - m) * 100) : null); }
  const good = r.filter(c => c !== null && Math.abs(c) <= 35).length, a = Math.floor(on + rate * 0.08), w = x.subarray(a, a + 16384), meas = w.length === 16384 ? T.stiffness(w, rate, C.freqOf(m)) : null, g = T.guess(m, meas, {});
  console.log(`струна ${s} лад ${f}: правильно ${good}/${r.length}, не впевнений ${r.filter(c => c === null).length}, центи ${r.filter(c => c !== null).join(' ')}, гучність ${pk.toFixed(3)}, B ${meas ? meas.B.toExponential(1) : '-'}, вгадав ${g && g.best ? g.best.join('/') : '-'}`);
});
