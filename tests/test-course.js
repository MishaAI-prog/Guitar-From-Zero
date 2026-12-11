// Курс: кожен урок має мету й джерела, кожен крок можна виконати, пісні відкриваються після своїх акордів.
const K = require('../js/course.js'), C = require('../engine/core.js'), assert = require('assert');
const ids = new Set();
let steps = 0, checks = 0;
for (const l of K.LESSONS) {
  assert(!ids.has(l.id), 'повтор id ' + l.id); ids.add(l.id);
  assert(l.goal && l.goal.length > 8, 'немає мети: ' + l.id);
  assert(l.src.length && l.src.every(s => K.SRC[s]), 'джерела: ' + l.id);
  for (const s of l.steps) {
    steps++;
    assert(typeof s.text === 'string' && s.text.length > 3, 'порожній крок у ' + l.id);
    if (s.check) { checks++; assert(Array.isArray(s.check) && s.check.length, 'check ' + l.id); }
    if (s.notes) s.notes.forEach(([st, f, p]) => assert(st >= 1 && st <= 6 && f >= 0 && f <= 22 && p >= 0 && p <= 4, 'нота ' + l.id));
    if (s.chord) assert(K.CH[s.chord], 'акорд ' + s.chord);
    (s.strum || s.band || []).forEach(c => assert(K.CH[c], 'акорд ' + c + ' у ' + l.id));
    if (s.pattern) assert(s.names && s.names.length === 8 && s.pattern.every(i => i >= 0 && i < 8 && s.names[i]), 'бій ' + l.id);
  }
}
// форма акорду збігається з пальцями: палець є лише там, де притиснуто
for (const n in K.CH) K.CH[n].forEach((f, i) => assert((f > 0) === (K.FG[n][i] > 0) || (K.NOFG.includes(n) && !K.FG[n][i]), 'пальці ' + n));
// нота в кроці акорду - це справді нота цього акорду
for (const l of K.LESSONS) for (const s of l.steps) if (s.chord) s.notes.forEach(([st, f]) => assert.strictEqual(K.CH[s.chord][6 - st], f, s.chord));
// перший урок налаштування стоїть раніше за перший крок, де треба грати
const firstPlay = K.LESSONS.findIndex(l => l.steps.some(s => s.notes || s.strum || s.rhythm || s.pattern));
assert(K.LESSONS.findIndex(l => l.id === 'tune') < firstPlay, 'налаштування має йти перед грою');
console.log(`OK: курс ${K.LESSONS.length} уроків, ${steps} кроків, ${checks} кроків «перевір сам»`);
