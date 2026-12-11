// Звук гітари в навушниках через програму: швидка панель (кнопка «🎛 Звук» угорі, видно з будь-якого екрана),
// та сама панель у «Моя гітара → Підключення», і поради звуку в піснях з кнопкою «Поставити».
// Поради - моя порада для вправи, а не точний звук із запису: так і пишемо. Нічого не завантажуємо, Windows не чіпаємо.
(function () {
  const St = window.Store, st = St.st, E = () => window.Ear, $ = id => document.getElementById(id);
  const NAMES = { clean: 'Чистий', warm: 'Теплий', drive: 'Рок', metal: 'Метал' };
  const DESC = { clean: 'як гітара без підсилювача', warm: 'м’який, як ламповий підсилювач', drive: 'перегруз, як у рок-гуртах', metal: 'дуже сильний перегруз, середина приглушена' };
  const FX = [['rev', 'Луна', 'ніби граєш у залі'], ['echo', 'Ехо', 'нота повторюється й затихає'], ['chorus', 'Хорус', 'звук ширший, ніби «пливе»'], ['ngate', 'Глушити шум', 'тиша в паузах на «Рок» і «Метал»']];

  const CALM = 'Спокійна пісня: чистий звук із хорусом, чути кожну струну.';
  const ROCK = 'Рівний бій по акордах: легкий перегруз дає звук, як у гурту.';
  const MEL = 'Мелодія по одній ноті: чистий звук із луною, ніби граєш у залі.';
  const TIPS = {
    demons: { amp: 'drive', why: ROCK },
    poka: { amp: 'clean', chorus: true, why: CALM },
    hochesh: { amp: 'clean', chorus: true, why: CALM },
    lyubi: { amp: 'clean', chorus: true, rev: true, why: CALM },
    dorogoy: { amp: 'warm', rev: true, why: 'Бій «вісімка»: теплий звук не «бруднить» швидкі удари вгору.' },
    dostoyno: { amp: 'clean', chorus: true, why: CALM },
    piter: { amp: 'clean', rev: true, why: 'Повільна пісня: чистий звук і трохи луни.' },
    batarei: { amp: 'drive', why: ROCK },
    vorony: { amp: 'drive', why: ROCK },
    kofe: { amp: 'warm', rev: true, why: 'Теплий звук: акорди звучать м’якше, ніж на чистому, і не гудуть, як на перегрузі.' },
    five: { amp: 'drive', why: 'Роковий бій: перегруз. Хочеш важче - спробуй «Метал».' },
    jingle: { amp: 'clean', rev: true, why: MEL },
    shchedryk: { amp: 'clean', rev: true, why: MEL },
    nova: { amp: 'clean', rev: true, why: MEL },
    power: { amp: 'drive', why: 'Пауер-акорди з перегрузом звучать чисто й щільно.' },
    power2: { amp: 'drive', why: 'Пауер-акорди з перегрузом звучать чисто й щільно.' },
    palmmute: { amp: 'drive', why: 'Глушіння долонею найкраще чути з перегрузом. Хочеш важче - «Метал».' },
    riffs: { amp: 'drive', why: 'Рифи на пауер-акордах: роковий перегруз.' }
  };
  const tipOf = l => l && TIPS[l.id];
  const fxText = t => [t.rev && 'луна', t.echo && 'ехо', t.chorus && 'хорус'].filter(Boolean).join(', ');
  const tipName = t => NAMES[t.amp] + (fxText(t) ? ' + ' + fxText(t) : '');
  const isSet = t => t && st.amp === t.amp && !!st.rev === !!t.rev && !!st.echo === !!t.echo && !!st.chorus === !!t.chorus && st.mon;
  function apply(t) {
    E().setAmp({ amp: t.amp, rev: !!t.rev, echo: !!t.echo, chorus: !!t.chorus });
    if (!st.mon) E().setMon(true);
    sync();
  }
  // Урок, який зараз відкрито (ставить screens.js), - лише поки він на екрані.
  const cur = () => (document.querySelector('.lhead') && window.curLesson) || null;

  function tipLine(l) {
    const t = tipOf(l); if (!t) return '';
    return `<p class="sndTip small">🎛 Порада звуку: <b>${tipName(t)}</b>. <span class="mut">${t.why}</span> <button class="ghost sm" data-snd-apply="${l.id}">${isSet(t) ? '✓ Стоїть' : 'Поставити'}</button></p>`;
  }

  function panelHtml(withMon) {
    return `${withMon ? '<label class="row"><input type="checkbox" data-k="mon"> Чути гітару через програму</label>' : ''}
<div class="seg" role="group" aria-label="Звук">${Object.keys(NAMES).map(k => `<button data-amp="${k}" title="${DESC[k]}">${NAMES[k]}</button>`).join('')}</div>
<p class="small mut ampD" style="margin:4px 0 8px"></p>
<div class="fxs">${FX.map(([k, n, d]) => `<label class="row" title="${d}"><input type="checkbox" data-k="${k}"> ${n} <span class="mut small">${d}</span></label>`).join('')}</div>
<label class="row">Гучність <input type="range" data-k="monLvl" min="0.02" max="1" step="0.01"> <output data-o="monLvl"></output></label>
<label class="row">Бас <input type="range" data-k="bass" min="-10" max="10" step="1"> <output data-o="bass"></output></label>
<label class="row">Верх <input type="range" data-k="treb" min="-10" max="10" step="1"> <output data-o="treb"></output></label>
<div class="sndTipBox"></div>
<p class="small mut" style="margin:8px 0 0">Акорди краще вчити на «Чистому» чи «Теплому»: так чути, яка струна дзеленчить. «Рок» і «Метал» ховають помилки й гудуть на великих акордах. Цей звук чути лише в навушниках через програму, слух програми він не змінює.</p>`;
  }
  const roots = new Set();
  function syncRoot(r) {
    r.querySelectorAll('[data-amp]').forEach(b => b.classList.toggle('on', b.dataset.amp === st.amp));
    const d = r.querySelector('.ampD'); if (d) d.textContent = DESC[st.amp] || '';
    r.querySelectorAll('input[data-k]').forEach(i => { const k = i.dataset.k; if (i.type === 'checkbox') i.checked = k === 'ngate' ? st.ngate !== false : !!st[k]; else i.value = st[k] || 0; });
    r.querySelectorAll('output[data-o]').forEach(o => { const v = st[o.dataset.o] || 0; o.textContent = o.dataset.o === 'monLvl' ? Math.round(v * 100) + '%' : (v > 0 ? '+' : '') + v; });
    const box = r.querySelector('.sndTipBox'); if (box) { const l = cur(); box.innerHTML = l ? tipLine(l).replace('<p class="sndTip small">', '<p class="sndTip small" style="margin:10px 0 0">') : ''; }
  }
  function sync() {
    for (const r of [...roots]) { if (!r.isConnected) { roots.delete(r); continue; } syncRoot(r); }
    document.querySelectorAll('.lhead [data-snd-apply]').forEach(b => { b.textContent = isSet(TIPS[b.dataset.sndApply]) ? '✓ Стоїть' : 'Поставити'; });
    const b = $('sndB'); if (b) { b.querySelector('span').textContent = st.mon ? NAMES[st.amp] : 'вимкн.'; b.classList.toggle('off', !st.mon); }
  }
  function mount(r, withMon) {
    r.classList.add('snd'); r.innerHTML = panelHtml(withMon); roots.add(r);
    r.addEventListener('click', e => {
      const a = e.target.closest('[data-amp]'); if (a) { E().setAmp({ amp: a.dataset.amp }); if (!st.mon && withMon) E().setMon(true); sync(); return; }
      const p = e.target.closest('[data-snd-apply]'); if (p) apply(TIPS[p.dataset.sndApply]);
    });
    r.addEventListener('input', e => {
      const i = e.target.closest('input[data-k]'); if (!i) return; const k = i.dataset.k;
      if (k === 'mon') E().setMon(i.checked); else if (k === 'monLvl') { E().setMonVol(+i.value); const g = $('monV'); if (g) g.value = i.value; } else E().setAmp({ [k]: i.type === 'checkbox' ? i.checked : +i.value });
      sync();
    });
    syncRoot(r);
  }

  // Кнопка «🎛 Звук» у смузі вгорі і панель під нею.
  function header() {
    const hd = document.querySelector('header.ear'), mic = $('mic'); if (!hd || $('sndB')) return;
    const b = document.createElement('button'); b.id = 'sndB'; b.className = 'sndB ghost'; b.title = 'Звук гітари в навушниках'; b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '🎛 Звук: <span></span>'; hd.insertBefore(b, mic);
    const p = document.createElement('div'); p.id = 'sndP'; p.className = 'sndP card'; p.hidden = true; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Звук гітари в навушниках');
    document.body.append(p); mount(p, true);
    const close = () => { p.hidden = true; b.setAttribute('aria-expanded', 'false'); };
    b.onclick = e => { e.stopPropagation(); if (p.hidden) { syncRoot(p); p.hidden = false; b.setAttribute('aria-expanded', 'true'); } else close(); };
    document.addEventListener('click', e => { if (!p.hidden && !p.contains(e.target) && e.target !== b) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !p.hidden) close(); });
    // кнопки «Поставити» в уроках пісень
    document.addEventListener('click', e => { const a = e.target.closest('.lhead [data-snd-apply]'); if (a) apply(TIPS[a.dataset.sndApply]); });
    document.addEventListener('sound', sync);
    sync();
  }
  header();
  window.Sound = { mount, tipLine, sync, TIPS };
})();
