// Дрібні помічники інтерфейсу й перехід між сторінками.
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  let cleanup = null, toastT = 0;
  const screens = {};
  function toast(t, ms = 5000) { const b = $('toast'); b.textContent = t; b.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { b.hidden = true; }, ms); }
  function go(name, arg) {
    const c = cleanup; cleanup = null; if (c) try { c(); } catch (e) { console.error(e); }
    window.Ear.listen(null); window.Ear.quiet();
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
  const srcLinks = (SRC, ids) => ids.map(k => SRC[k] ? `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${esc(SRC[k][0])}</a>` : '').filter(Boolean).join(' · ');
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  window.UI = { $, esc, toast, go, screens, tabs, mins, srcLinks, download };
})();
