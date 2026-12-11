// Дрібні помічники інтерфейсу й перехід між сторінками.
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  let cleanup = null, toastT = 0;
  const screens = {};
  function toast(t, ms = 5000) { const b = $('toast'); b.textContent = t; b.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { b.hidden = true; }, ms); }
  // ---------- Що використовується і які були збої ----------
  // Лише на цьому комп'ютері, у тому самому файлі прогресу: скільки разів відкрито сторінку чи вкладку, натиснуто кнопку, і помилки самої програми.
  // Нікуди не надсилається. Потрібно, щоб бачити, чим людина не користується і що ламається (звіт tools/report.js).
  let cur = '', useT = 0;
  function use(kind, key) {
    const S = window.Store; if (!S || !key) return; const m = S.st.use[kind]; if (!m) return;
    const e = Array.isArray(m[key]) ? m[key] : [0, '']; e[0]++; e[1] = S.day(); m[key] = e;
    if (!useT) useT = setTimeout(() => { useT = 0; S.save(); }, 5000);
  }
  function err(m, at) {
    const S = window.Store; if (!S) return; const st = S.st, d = S.day(); m = String(m || '?').slice(0, 200);
    const e = st.errs.find(x => x.m === m && x.d === d);
    if (e) e.n++; else { st.errs.push({ d, m, at: String(at || '').replace(/^.*\/(?=[^/]+$)/, '').slice(0, 80), scr: cur, n: 1 }); if (st.errs.length > 40) st.errs.splice(0, st.errs.length - 40); }
    S.save();
  }
  addEventListener('error', e => err(e.message, (e.filename || '') + ':' + (e.lineno || '')));
  addEventListener('unhandledrejection', e => err('Promise: ' + ((e.reason && e.reason.message) || e.reason)));
  // Кліки: вкладки (data-t) і кнопки з id. Пункти меню зліва рахує go().
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-t]'); if (t) return use('s', cur + ':' + t.dataset.t);
    const b = e.target.closest('button[id], summary'); if (b && !b.closest('nav')) use('b', b.id || (b.closest('details.more') ? 'more' : ''));
  }, true);
  function go(name, arg) {
    const c = cleanup; cleanup = null; if (c) try { c(); } catch (e) { console.error(e); err(e.message, 'cleanup ' + cur); }
    window.Ear.listen(null); window.Ear.quiet();
    // Ігри переїхали з «Тюнер і вправи» на сторінку «Гра»: старі посилання ('tools', 'loop:fpAm') ведуть туди.
    if (name === 'tools' && /^(sloop|loop|band)(:|$)/.test(arg || '')) name = 'game';
    cur = name; use('s', name);
    const nav = { today: 'today', session: 'today', course: 'course', lesson: 'course', tools: 'tools', guitar: 'guitar', progress: 'progress', songs: 'songs', game: 'game' }[name];
    document.querySelectorAll('nav [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === nav));
    $('toast').hidden = true; scrollTo(0, 0);
    const r = screens[name]($('main'), arg); cleanup = typeof r === 'function' ? r : null;
  }
  // Вкладки всередині сторінки.
  function tabs(el, list, cur, pick) {
    el.innerHTML = list.map(([k, t]) => `<button data-t="${k}" class="${k === cur ? 'on' : ''}">${t}</button>`).join('');
    el.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); pick(b.dataset.t); }; });
  }
  const mins = sec => Math.round((sec || 0) / 60);
  // Українська форма слова після числа: pl(1,'урок','уроки','уроків') -> 'урок', pl(3,…) -> 'уроки', pl(5,…) -> 'уроків'.
  const pl = (n, one, few, many) => { n = Math.abs(Math.round(n)) % 100; const d = n % 10; return n >= 11 && n <= 14 ? many : d === 1 ? one : d >= 2 && d <= 4 ? few : many; };
  const W = { les: ['урок', 'уроки', 'уроків'], day: ['день', 'дні', 'днів'], min: ['хвилина', 'хвилини', 'хвилин'], time: ['раз', 'рази', 'разів'], note: ['нота', 'ноти', 'нот'], chord: ['акорд', 'акорди', 'акордів'], chg: ['зміна', 'зміни', 'змін'], err: ['помилка', 'помилки', 'помилок'], try: ['спроба', 'спроби', 'спроб'], pt: ['очко', 'очки', 'очок'] };
  const w = (n, k) => pl(n, ...W[k]), nw = (n, k) => n + ' ' + w(n, k);
  const srcLinks = (SRC, ids) => ids.map(k => SRC[k] ? `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${esc(SRC[k][0])}</a>` : '').filter(Boolean).join(' · ');
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  window.UI = { $, esc, toast, go, screens, tabs, mins, pl, w, nw, srcLinks, download, use };
})();
