// Звіт про успіхи для Claude: читає progress.json, який веде Guitar.exe на ЦЬОМУ комп'ютері, і пише коротко, як ідуть справи.
// Запуск: node tools/report.js [шлях до progress.json]
// Нічого не змінює і нікуди не надсилає. Файли результатів друга (rezultaty-*.json) сюди не підходять: у них інший формат.
const fs = require('fs'), path = require('path');
const K = require('../js/course.js');
// Беремо найновіший (за міткою часу t) з progress.json і щоденних копій: progress.json буває старішим за копію.
const dir = path.join(process.env.LOCALAPPDATA || '', 'GuitarFromZero');
const cand = process.argv[2] ? [process.argv[2]] : [path.join(dir, 'progress.json'), ...(fs.existsSync(path.join(dir, 'backups')) ? fs.readdirSync(path.join(dir, 'backups')).filter(x => /^progress-.*\.json$/.test(x)).map(x => path.join(dir, 'backups', x)) : [])];
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const all = cand.map(f => ({ f, o: read(f) })).filter(x => x.o && x.o.v === 3).sort((a, b) => (b.o.t || 0) - (a.o.t || 0));
if (!all.length) { console.log('Файлу прогресу немає: ' + cand[0]); process.exit(1); }
const file = all[0].f, st = all[0].o;
if (st.v !== 3 || st.app === 'gitara-z-nulya-rezultaty') { console.log('Це не файл прогресу програми.'); process.exit(1); }

const byId = id => K.LESSONS.find(l => l.id === id);
const title = id => (byId(id) || { t: /^fp/.test(id) ? 'Перебір ' + id.slice(2) : id }).t;
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const mins = s => Math.round((s || 0) / 60);
const days = st.days || {}, sumDays = n => [...Array(n)].reduce((a, _, i) => a + (days[day(i)] || 0), 0);
const played = n => [...Array(n)].filter((_, i) => (days[day(i)] || 0) > 0).length;
let streak = 0; for (let i = days[day(0)] ? 0 : 1; (days[day(i)] || 0) > 0; i++) streak++;
const log = Array.isArray(st.log) ? st.log : [], done = st.done || {}, best = st.best || {};
const out = [];
out.push(`Файл: ${file}`);
out.push(`Хто: ${st.myName || "(ім'я не вказано)"} · мітка копії ${st.uid || '(ще немає: стара версія)'} · збережено ${st.t ? new Date(st.t).toLocaleString('uk-UA') : '?'}`);
out.push(`Гра: сьогодні ${mins(days[day(0)])} хв · 7 днів ${mins(sumDays(7))} хв (${played(7)} дн.) · 30 днів ${mins(sumDays(30))} хв (${played(30)} дн.) · усього ${mins(Object.values(days).reduce((a, b) => a + b, 0))} хв · поспіль ${streak} дн.`);
const doneIds = K.LESSONS.filter(l => done[l.id]).map(l => l.id);
out.push(`Уроків: ${doneIds.length} з ${K.LESSONS.length} (слухом ${doneIds.filter(i => done[i] === 'ok').length}, без перевірки ${doneIds.filter(i => done[i] === 'self').length})`);
const next = K.LESSONS.find(l => !done[l.id] && !(l.need || []).some(n => !done[n]));
if (next) out.push(`Наступний урок: ${next.t}`);
if (doneIds.length) out.push('Пройдені: ' + doneIds.map(i => `${title(i)}${done[i] === 'self' ? ' ◐' : ''}${best[i] ? ' ' + '★'.repeat(best[i].s) + '☆'.repeat(3 - best[i].s) : ''}${(st.doneDay || {})[i] ? ' (' + st.doneDay[i] + ')' : ''}`).join('; '));
const om = Object.entries(st.oneMin || {});
if (om.length) out.push('Хвилина переходів (рекорд / останній): ' + om.map(([k, v]) => `${k.replace('-', '↔')} ${v.best}/${v.last} (${v.day})`).join('; '));
const mt = {}; log.filter(e => e.k === 'minute').forEach(e => (mt[e.pair] = mt[e.pair] || []).push(e.n));
for (const [k, a] of Object.entries(mt)) if (a.length > 1) out.push(`  ${k.replace('-', '↔')} по днях: ${a.slice(-10).join(' → ')}`);
const lp = Object.entries(st.loop || {});
if (lp.length) out.push('Мелодія по колу (найшвидший чистий темп): ' + lp.map(([k, v]) => { const [id, sg] = k.split(':'); return `${title(id)}${sg === 'all' ? '' : ' з ноти ' + (+sg + 1)} ${v.best || '—'} (${v.day})`; }).join('; '));
const sl = Object.entries(st.sloop || {});
if (sl.length) out.push('Пісня по колу (найшвидший чистий темп): ' + sl.map(([id, v]) => `${title(id.split(':')[0])}${id.endsWith(':5') ? ' (пауер)' : ''} ${v.best || '—'} (${v.day})`).join('; '));
const bl = log.filter(e => e.k === 'blind');
if (bl.length) out.push('Наосліп (останні): ' + bl.slice(-8).map(e => `${e.d.slice(5)} ${e.bk} ${e.on}/${e.n}, промахів ${e.err}, ${e.T} с`).join(' · '));
if (st.wk && st.wk.v >= 0) out.push(`Виклик тижня ${st.wk.w} (${st.wk.id}): найкраще ${st.wk.v}${st.wk.e ? ', промахів ' + st.wk.e : ''}, спроб ${st.wk.tries}`);
const stars = Object.values(best).reduce((a, b) => a + (b.s || 0), 0);
if (stars) out.push(`Зірок за уроки: ${stars} (на ★★★: ${Object.values(best).filter(b => b.s === 3).length})`);
out.push(`Повторення на час: зараз ${st.quickT || 6} с на акорд · рівень ритму: чверті ${((st.rhLvl || {})[1] || 0) + 1}/3, восьмі ${((st.rhLvl || {})[2] || 0) + 1}/3`);
const nt = Object.values(st.notes || {}).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
if (nt[0] + nt[1]) out.push(`Ноти в уроках: правильно ${nt[0]} з ${nt[0] + nt[1]} (${Math.round(nt[0] / (nt[0] + nt[1]) * 100)}%)`);
const rv = log.filter(e => e.k === 'review'), bad = {};
rv.filter(e => !e.ok).forEach(e => { bad[e.id] = (bad[e.id] || 0) + 1; });
if (rv.length) out.push(`Повторення: ${rv.filter(e => e.ok).length} з ${rv.length} вдалі` + (Object.keys(bad).length ? ' · найчастіше не виходить: ' + Object.entries(bad).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([i, n]) => `${title(i)} (${n})`).join(', ') : ''));
const weak = doneIds.filter(i => done[i] === 'self' || (best[i] && best[i].s < 3));
if (weak.length) out.push('Слабші місця: ' + weak.map(i => `${title(i)}${done[i] === 'self' ? ' (без перевірки слухом)' : ` (${best[i].s}★, помилок ${best[i].e})`}`).join('; '));
// Ноти, які найчастіше не виходять (у уроках і вправах): струна-лад -> [правильно, ні].
const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
const nm = Object.entries(st.notes || {}).map(([k, v]) => { const [s, f] = k.split('-').map(Number); return { s, f, ok: v[0], no: v[1], n: v[0] + v[1] }; }).filter(x => x.n >= 4 && x.no >= 2).sort((a, b) => b.no / b.n - a.no / a.n).slice(0, 8);
if (nm.length) out.push('Ноти з помилками: ' + nm.map(x => `стр.${x.s} лад ${x.f} (${NN[(OPEN[x.s] + x.f) % 12]}) не та ${x.no} з ${x.n}`).join('; '));
// Чим користується і чим ні. Сторінки рахуються при кожному відкритті, вкладки - коли їх натиснули (вкладка, що відкрилась сама, не рахується).
const use = st.use && typeof st.use === 'object' ? st.use : null;
if (!use) out.push('Використання: ще не записується (версія програми до 11.12.2026).');
else {
  const fmt = m => Object.entries(m).sort((a, b) => b[1][0] - a[1][0]).map(([k, v]) => `${k} ${v[0]}× (${String(v[1]).slice(5)})`).join(', ');
  const scr = Object.fromEntries(Object.entries(use.s || {}).filter(([k]) => !k.includes(':'))), tab = Object.fromEntries(Object.entries(use.s || {}).filter(([k]) => k.includes(':')));
  out.push('Сторінки: ' + (fmt(scr) || 'ще нічого'));
  out.push('Вкладки (натиснуто): ' + (fmt(tab) || 'ще нічого'));
  out.push('Кнопки: ' + (fmt(use.b || {}) || 'ще нічого'));
  const KNOWN = { s: ['today', 'session', 'course', 'lesson', 'game', 'tools', 'progress', 'guitar', 'songs', 'challenge'],
    t: ['tools:metro', 'tools:blind', 'tools:fret', 'tools:switch', 'tools:warm', 'tools:rhythm', 'tools:guess', 'tools:echo', 'tools:whichC', 'tools:chords', 'game:sheet', 'game:sloop', 'game:loop', 'game:band', 'progress:chart', 'progress:diary', 'progress:friend', 'guitar:live', 'guitar:ear', 'guitar:backup'],
    b: ['shortS', 'more', 'demo', 'slow', 'bigB', 'recB', 'again', 'selfB', 'setB', 'zoomB', 'themeB', 'newsB', 'helpB', 'ctlB', 'autoRep', 'shWait', 'lRe', 'sRe', 'shRe', 'pfirst'] };
  const never = [...KNOWN.s.filter(k => !(use.s || {})[k]), ...KNOWN.t.filter(k => !(use.s || {})[k]), ...KNOWN.b.filter(k => !(use.b || {})[k])];
  if (never.length) out.push('Ще жодного разу: ' + never.join(', '));
}
const errs = Array.isArray(st.errs) ? st.errs : [];
out.push(errs.length ? 'Збої програми:\n' + errs.slice(-15).map(e => `  ${e.d} ×${e.n} [${e.scr || '?'}] ${e.m} @ ${e.at}`).join('\n') : 'Збоїв програми не записано.');
if (log.length) out.push('Останні записи журналу:\n' + log.slice(-12).map(e => '  ' + JSON.stringify(e)).join('\n'));
const bk = path.join(dir, 'backups');
if (fs.existsSync(bk)) { const f = fs.readdirSync(bk).filter(x => /^progress-.*\.json$/.test(x)).sort(); if (f.length) out.push(`Щоденні копії: ${f.length} (з ${f[0].slice(9, 19)} по ${f[f.length - 1].slice(9, 19)})`); }
console.log(out.join('\n'));
