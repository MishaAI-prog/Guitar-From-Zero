// Гра «Ноти летять»: ноти пливуть по шести струнах до лінії. Коли нота доходить до лінії, усе чекає,
// поки ти не зіграєш її на гітарі. Зараховується лише почуте (як і в уроках).
// Рівні зібрано з нот і акордів курсу (js/course.js), нових нот тут не вигадано.
(function () {
  const C = window.Core, S = window.Song, A = window.Art, E = window.Ear, St = window.Store, st = St.st, U = window.UI, Steps = window.Steps;
  const { LESSONS: L, CH } = window.Course, $ = U.$, esc = U.esc;
  const SC = A.SC, byId = id => L.find(l => l.id === id);
  if (!st.game || typeof st.game !== 'object') st.game = {};

  // ---------- рівні з курсу ----------
  const notesOf = (id, idx) => { const l = byId(id); return (idx ? idx.map(i => l.steps[i]) : l.steps).filter(s => s.notes && !s.chord).flatMap(s => s.notes); };
  const LEVELS = [
    { id: 'g-open', t: 'Відкриті струни', kind: 'notes', from: 'open', notes: () => notesOf('open') },
    ...[1, 2, 3, 4, 5, 6].map(s => ({ id: 'g-n' + s, t: 'Ноти на струні ' + s, kind: 'notes', from: 'n' + s, notes: () => [...notesOf('n' + s), ...notesOf('n' + s, [1])] })),
    { id: 'g-spider', t: 'Павучок', kind: 'notes', from: 'spider', notes: () => notesOf('spider') },
    { id: 'g-ode', t: '«Ода до радості»', kind: 'notes', from: 'ode', notes: () => notesOf('ode', [2]) },
    { id: 'g-jingle', t: '«Jingle Bells»', kind: 'notes', from: 'jingle', notes: () => notesOf('jingle', [3]) },
    { id: 'g-shchedryk', t: '«Щедрик»', kind: 'notes', from: 'shchedryk', notes: () => notesOf('shchedryk', [1]) },
    { id: 'g-nova', t: '«Нова радість стала»', kind: 'notes', from: 'nova', notes: () => notesOf('nova', [4]) },
    { id: 'g-minor', t: 'Акорди Em, Am, Dm', kind: 'chords', from: 'minor', need: ['minor'], chords: () => ['Em', 'Am', 'Dm', 'Em', 'Am', 'Dm', 'Am', 'Em'] },
    { id: 'g-major', t: 'Акорди E, A, D', kind: 'chords', from: 'major', need: ['major'], chords: () => ['E', 'A', 'D', 'E', 'A', 'D', 'A', 'E'] },
    { id: 'g-gc', t: 'Акорди G і C', kind: 'chords', from: 'gc', need: ['gc'], chords: () => ['G', 'C', 'G', 'C', 'G', 'G', 'C', 'C'] },
    ...L.filter(l => l.song).map(l => ({ id: 'g-' + l.id, t: l.t, by: l.by, kind: 'chords', from: l.id, need: l.need, chords: () => [...l.song, ...l.song, ...l.song] }))
  ];
  // Без кінця: усе, що вже вивчено в курсі (ноти з пройдених уроків; якщо ще нічого - відкриті струни).
  const learnedNotes = () => { const n = LEVELS.filter(lv => lv.kind === 'notes' && st.done[lv.from]).flatMap(lv => lv.notes()); return n.length ? n : notesOf('open'); };
  const learnedChords = () => LEVELS.filter(lv => lv.kind === 'chords' && !lv.by && st.done[lv.from]).flatMap(lv => lv.chords());
  LEVELS.unshift(
    { id: 'g-inf-notes', t: '∞ Усі вивчені ноти', kind: 'notes', endless: true, notes: learnedNotes },
    { id: 'g-inf-chords', t: '∞ Усі вивчені акорди', kind: 'chords', endless: true, need: ['minor'], chords: () => learnedChords().length ? learnedChords() : ['Em', 'Am', 'Dm'] });
  const locked = lv => (lv.need || []).filter(id => !st.done[id]);
  const SPEED = { 1: ['Повільно', 1.9], 2: ['Середньо', 1.4], 3: ['Швидко', 1.0] };

  // ---------- сторінка «Гра»: усі ігри в одному місці ----------
  // tab: 'notes' (Ноти летять), 'sloop', 'loop' (з уточненням 'loop:fpAm'), 'band'. Об'єкт - це рівень, який треба одразу грати.
  const GT = [['notes', 'Ноти летять'], ['sloop', 'Пісня по колу'], ['loop', 'Мелодія по колу'], ['band', 'Гра з гуртом'], ['sheet', 'Ноти пісень']];
  U.screens.game = (el, custom) => {
    if (custom && typeof custom === 'object') return play(el, custom);
    const [t0, sub] = String(custom || '').split(':'), ok = k => GT.some(x => x[0] === k);
    el.innerHTML = `<h2>Гра</h2><div class="tabs" id="gmT"></div><div id="gmB"></div>`;
    let clean = null;
    const pick = (t, arg) => {
      if (clean) clean(); clean = null; E.listen(null); E.quiet();
      if (st.gameTab !== t) { st.gameTab = t; St.save(); }
      const P = window.Practice, f = { notes: levels, sloop: P.songLoopTab, loop: P.loopTab, band: U.bandTab, sheet: window.Sheet.list }[t];
      const r = f($('gmB'), arg); clean = typeof r === 'function' ? r : null;
    };
    const first = ok(t0) ? t0 : ok(st.gameTab) ? st.gameTab : 'notes';
    U.tabs($('gmT'), GT, first, t => pick(t));
    pick(first, ok(t0) ? sub : undefined);
    return () => { if (clean) clean(); };
  };
  // ---------- вибір рівня «Ноти летять» ----------
  function levels(el) {
    el.innerHTML = `<p class="mut" style="max-width:68ch">Ноти пливуть по струнах до світлої лінії. Коли нота дійде до неї, усе зупиниться й чекатиме, поки ти не зіграєш її на гітарі. Грай чисто: за ноту з першої спроби більше очок.</p>
${E.on ? '' : '<div class="note"><b>Слух вимкнено.</b> Щоб грати гітарою, увімкни його. Без гітари можна клацати по нотах мишкою, але це не рахується. <button class="main cmic">Увімкнути слух</button></div>'}
<div class="grid3" style="margin-top:16px">${LEVELS.map(lv => {
      const lk = locked(lv), b = st.game[lv.id], stars = b ? '★'.repeat(b.stars) + '☆'.repeat(3 - b.stars) : '';
      return `<button class="les ${lk.length ? 'lock' : ''}" data-v="${lv.id}"><div class="th" style="background:#141413">${thumb(lv)}${b ? `<span class="st"><span class="tag ok">${stars}</span></span>` : ''}</div>
<div class="tx"><b>${esc(lv.t)}</b><span>${lk.length ? 'Відкриється після уроку: ' + lk.map(x => esc(byId(x).t)).join(', ') : lv.endless ? 'без кінця, вперемішку' + (st.game[lv.id + ':inf'] ? ` · рекорд ${st.game[lv.id + ':inf'].n} поспіль` : '') : lv.by ? esc(lv.by) + ' · акорди' : (lv.kind === 'chords' ? 'акорди' : 'ноти') + (b ? ` · найкраще ${U.nw(b.score, 'pt')}` : '')}</span></div></button>`;
    }).join('')}</div>
<p class="small mut" style="margin-top:16px">Будь-який рівень можна грати <b>без кінця</b>: галочка «∞ Без кінця» під грою. Почати можна й без мишки: просто зіграй будь-яку ноту.</p>
<p class="small mut">Свою пісню з «Мої пісні» теж можна зіграти як гру: кнопка «Грати як гру» біля уривка.</p>`;
    el.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { const lv = LEVELS.find(x => x.id === b.dataset.v), lk = locked(lv); if (lk.length) return U.toast('Спершу пройди урок: ' + lk.map(x => byId(x).t).join(', ') + '.'); U.go('game', lv); }; });
  }
  function thumb(lv) {
    if (lv.kind === 'chords') { const c = lv.chords().slice(0, 4); return `<svg class="gl" viewBox="0 0 230 104">${c.map((n, i) => `<rect x="${i * 58}" y="${i % 2 ? 26 : 8}" width="52" height="70" rx="12" fill="${SC[(i % 6) + 1]}"/><text x="${i * 58 + 26}" y="${(i % 2 ? 26 : 8) + 46}" text-anchor="middle" font-family="Bahnschrift,sans-serif" font-size="22" font-weight="700" fill="#11161a">${n}</text>`).join('')}</svg>`; }
    const n = lv.notes().slice(0, 7);
    return `<svg class="gl" viewBox="0 0 230 104">${[1, 2, 3, 4, 5, 6].map(s => `<line x1="0" x2="230" y1="${s * 15}" y2="${s * 15}" stroke="${SC[s]}" stroke-opacity=".5" stroke-width="${1 + s * 0.35}"/>`).join('')}<line x1="22" x2="22" y1="6" y2="99" stroke="#fff" stroke-width="3" opacity=".7"/>${n.map(([s, f], i) => `<rect x="${40 + i * 27}" y="${s * 15 - 9}" width="22" height="18" rx="6" fill="${SC[s]}"/><text x="${51 + i * 27}" y="${s * 15 + 5}" text-anchor="middle" font-size="12" font-weight="700" fill="#11161a">${f}</text>`).join('')}</svg>`;
  }

  // ---------- сама гра ----------
  function play(el, lv) {
    const chords = lv.kind === 'chords';
    const base = () => chords ? lv.chords().map(c => ({ c })) : lv.notes().map(([s, f, p]) => ({ s, f, p }));
    // Без кінця: нові ноти дописуються вперемішку з тих самих нот рівня, гра не закінчується, доки сам не зупиниш.
    let endless = !!lv.endless || !!st.gameEndless, items = [];
    const pool = (() => { const seen = new Set(); return base().filter(x => { const k = chords ? x.c : x.s + ':' + x.f; if (seen.has(k)) return false; seen.add(k); return true; }); })();
    const same = (a, b) => b && (chords ? a.c === b.c : a.s === b.s && a.f === b.f);
    function more() { while (items.length < idx + 12) { let n; do n = pool[Math.random() * pool.length | 0]; while (pool.length > 1 && same(n, items[items.length - 1])); items.push({ ...n, t: items.length, done: false, miss: 0 }); } }
    function fresh() { items = endless ? [] : base(); items.forEach((x, i) => { x.t = i; x.done = false; x.miss = 0; }); if (endless) more(); }
    let speed = +(st.gameSpeed || 1); const gap = () => SPEED[speed][1] * (chords ? 1.7 : 1);
    let lastHit = null, clock = -3, last = 0, raf = 0, idx = 0, score = 0, combo = 0, best = 0, first = 0, started = false, paused = false, waitFrom = 0, sparks = [], flash = null, mouse = false, t0 = 0;
    el.innerHTML = `<div class="lhead"><div class="grow"><p class="eyebrow">Ноти летять${lv.by ? ' · ' + esc(lv.by) : ''}</p><h2>${esc(lv.t)}</h2></div><button id="gBack" class="ghost">${lv.back ? '← Назад до пісні' : '← Усі рівні'}</button></div>
<div class="gamebar"><div><small>Очки</small><b id="gScore">0</b></div><div><small>Серія</small><b id="gCombo">0</b></div><div><small>Нота</small><b id="gProg">0</b></div><div class="grow gnow" id="gNow"></div></div>
<div class="gwrap"><canvas id="gc"></canvas><div class="gover" id="gOver"><button class="main big" id="gGo">▶ Почати</button><p class="mut">${E.on ? 'Я слухаю гітару.' : 'Слух вимкнено: клацай по нотах мишкою (не рахується) або увімкни слух.'}</p></div></div>
<div class="fb mut" id="fb">Налаштуй гітару, і поїхали.</div>
<div class="row"><button id="gHear" class="b2"><b>▶ Як звучить</b><small>нота біля лінії (пробіл)</small></button><button id="gPause" class="b2"><b>❚❚ Пауза</b><small>зупинити все</small></button>
${lv.endless ? '' : '<label class="row"><input type="checkbox" id="gInf"> ∞ Без кінця</label>'}<label class="row">Швидкість <select id="gSpd">${Object.entries(SPEED).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label><span class="grow"></span><button id="gAgain">↺ Спочатку</button></div>`;
    fresh();
    $('gSpd').value = speed; $('gSpd').onchange = () => { const c = clock / gap(); speed = +$('gSpd').value; st.gameSpeed = speed; St.save(); clock = c * gap(); };
    const cv = $('gc'), g = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    const size = () => { const r = cv.getBoundingClientRect(); dpr = devicePixelRatio || 1; W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const ro = new ResizeObserver(size); ro.observe(cv); size();
    const hitX = () => Math.min(150, W * 0.16), pps = () => Math.max(150, (W - hitX()) / 4.2), laneY = s => 24 + (s - 0.5) * (H - 48) / 6;
    const xOf = it => hitX() + (it.t * gap() - clock) * pps();
    const say = (t, c) => { const f = $('fb'); if (f) { f.innerHTML = t; f.className = 'fb ' + (c || ''); } };
    const cur = () => items[idx];
    function hud() {
      $('gScore').textContent = score; $('gCombo').textContent = combo ? '×' + combo : '0'; $('gProg').textContent = endless ? `${idx}` : `${idx} / ${items.length}`;
      const it = cur(); if (!it) { $('gNow').innerHTML = ''; return; }
      $('gNow').innerHTML = chords ? `Далі акорд <b>${it.c}</b>` : `Далі: <b style="color:${SC[it.s]}">струна ${it.s}</b> · ${it.f ? 'лад ' + it.f + (it.p ? ', ' + Steps.FING[it.p] + ' палець' : '') : 'відкрита'} · ${C.fullName(C.midiAt(it.s, it.f))}`;
    }
    function hit(heard) {
      const it = cur(); if (!it) return;
      it.done = true; if (!it.miss) first++; if (!chords) lastHit = { m: C.midiAt(it.s, it.f), t: Date.now() };
      combo = it.miss ? 0 : combo + 1; best = Math.max(best, combo);
      const pts = heard ? (it.miss ? 5 : 10 * (1 + Math.floor(combo / 5))) : 0; score += pts;
      const y = chords ? H / 2 : laneY(it.s), col = chords ? '#f0b54f' : SC[it.s];
      for (let k = 0; k < 22; k++) sparks.push({ x: hitX(), y, vx: (Math.random() - 0.3) * 260, vy: (Math.random() - 0.5) * 260, life: 0.7, col });
      flash = { txt: heard ? (pts ? '+' + pts : '') + (combo >= 5 ? ' ×' + combo : '') : 'мишкою', y, life: 0.9, col };
      idx++; waitFrom = 0; if (endless) more(); hud();
      if (!endless && idx >= items.length) return setTimeout(finish, 700);
      say(heard ? (it.miss ? 'Є! Тепер чисто з першої спроби.' : combo >= 5 ? 'Серія ' + combo + '! Так тримати.' : 'Правильно!') : 'Клацнуто мишкою: не рахується.', heard ? 'ok' : 'mut');
    }
    function wrong(text) { const it = cur(); if (!it) return; it.miss++; combo = 0; hud(); flash = { txt: '✗', y: chords ? H / 2 : laneY(it.s), life: 0.6, col: '#ff8f84' }; say(text, 'bad'); }
    // нота близько до лінії: можна грати
    const ready = () => { const it = cur(); return it && xOf(it) - hitX() < pps() * 0.9; };
    function listen() {
      if (chords) E.listen({ onChord(v) { if (!started || paused || !ready()) return; const r = S.judgeChord(v, cur().c); r.ok ? hit(true) : wrong(r.text); } });
      else E.listen({
        expect: () => cur() ? C.midiAt(cur().s, cur().f) : null,
        onNote(m, near, n) {
          if (!started || paused || !cur()) return false;
          if (!ready()) { if (lastHit && Date.now() - lastHit.t < 2500 && (near - lastHit.m) % 12 === 0) return false; // ще дзвенить попередня нота
            if (n >= 6) { say('Зарано: зачекай, поки нота підпливе до лінії.', 'mut'); return true; } return false; }
          const it = cur(), r = C.judge(m, it.s, it.f);
          if (r.ok && n >= 4) { hit(true); return true; }
          if (!r.ok && n >= 8) { wrong(r.text); return true; }
          return false;
        },
        onUnsure() { if (started) say('Не впевнений, що чую: звучить кілька струн. Заглуши зайві. Це не помилка.', 'mut'); }
      });
    }
    function frame(ts) {
      const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
      const it = cur();
      if (started && !paused && it) {
        const stopAt = it.t * gap();               // нота на лінії: стоїмо й чекаємо
        if (clock < stopAt) clock = Math.min(stopAt, clock + dt); else if (!waitFrom) waitFrom = ts;
      }
      draw(ts, dt);
      raf = requestAnimationFrame(frame);
    }
    function draw(ts, dt) {
      g.clearRect(0, 0, W, H);
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#231710'); bg.addColorStop(1, '#120c08'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // лади-орієнтири, що пливуть
      g.strokeStyle = '#ffffff10'; g.lineWidth = 2;
      for (let k = Math.floor(clock / gap()) - 1; k < clock / gap() + 8; k++) { const x = hitX() + (k * gap() - clock) * pps() - pps() * gap() / 2; if (x > 0 && x < W) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, H - 10); g.stroke(); } }
      const waiting = waitFrom && cur();
      for (let s = 1; s <= 6; s++) {
        const y = laneY(s), on = !chords && cur() && cur().s === s;
        g.strokeStyle = SC[s]; g.globalAlpha = on ? 0.95 : 0.4; g.lineWidth = 1.2 + s * 0.55;
        g.beginPath(); const wob = on && waiting ? Math.sin(ts / 40) * 1.5 : 0; g.moveTo(0, y); g.lineTo(W, y + wob); g.stroke(); g.globalAlpha = 1;
        g.fillStyle = SC[s]; g.font = '700 15px Bahnschrift, sans-serif'; g.textAlign = 'left'; g.fillText(s + ' ' + (s === 1 ? 'e' : C.nameOf(C.OPEN[s])), 8, y - 6);
      }
      // лінія
      const pulse = waiting ? 0.55 + 0.45 * Math.sin(ts / 180) : 0.6;
      g.fillStyle = `rgba(255,236,190,${0.18 * pulse})`; g.fillRect(hitX() - 26, 6, 52, H - 12);
      g.fillStyle = `rgba(255,240,210,${0.9 * pulse})`; g.fillRect(hitX() - 2, 6, 4, H - 12);
      // ноти
      for (let i = idx; i < items.length; i++) {
        const it = items[i], x = xOf(it); if (x > W + 60) break; if (x < -60) continue;
        if (chords) {
          const w = 64; g.fillStyle = SC[(i % 6) + 1]; g.globalAlpha = i === idx ? 1 : 0.75; round(x - w / 2, 14, w, H - 28, 16); g.fill(); g.globalAlpha = 1;
          g.fillStyle = '#11161a'; g.font = '700 30px Bahnschrift, sans-serif'; g.textAlign = 'center'; g.fillText(it.c, x, H / 2 + 10);
          if (i === idx && it.miss) { g.strokeStyle = '#ff8f84'; g.lineWidth = 4; round(x - w / 2, 14, w, H - 28, 16); g.stroke(); }
        } else {
          const y = laneY(it.s), w = it.f ? 46 : 58, h = Math.min(38, (H - 48) / 6 - 4);
          g.fillStyle = SC[it.s]; round(x - w / 2, y - h / 2, w, h, 11); g.fill();
          if (i === idx) { g.strokeStyle = it.miss ? '#ff8f84' : '#fff'; g.lineWidth = 3; round(x - w / 2, y - h / 2, w, h, 11); g.stroke(); }
          g.fillStyle = '#11161a'; g.font = '700 22px Bahnschrift, sans-serif'; g.textAlign = 'center'; g.fillText(it.f, x, y + 8);
        }
      }
      if (waiting) { g.fillStyle = '#fff'; g.font = '700 17px "Segoe UI", sans-serif'; g.textAlign = 'left'; g.fillText(chords ? 'Зіграй ' + cur().c + '!' : 'Зіграй!', hitX() + 34, 26); }
      // іскри й напис
      sparks = sparks.filter(p => (p.life -= dt) > 0);
      sparks.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; g.globalAlpha = Math.max(0, p.life / 0.7); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, 4, 0, 7); g.fill(); });
      g.globalAlpha = 1;
      if (flash && (flash.life -= dt) > 0) { g.globalAlpha = Math.min(1, flash.life * 2); g.fillStyle = flash.col; g.font = '700 26px Bahnschrift, sans-serif'; g.textAlign = 'left'; g.fillText(flash.txt, hitX() + 30, flash.y - 18 - (0.9 - flash.life) * 30); g.globalAlpha = 1; }
    }
    function round(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    // без гітари: клацнути по ноті біля лінії (не рахується в очки)
    cv.onclick = e => {
      if (!started || paused || !ready()) return; const r = cv.getBoundingClientRect(), y = e.clientY - r.top, it = cur();
      if (chords || Math.abs(laneY(it.s) - y) < (H - 48) / 12 + 6) { mouse = true; hit(false); }
    };
    // почати (або почати знову) без мишки: будь-який удар по струнах
    function arm(delay) { setTimeout(() => { if (!started && E.on && $('gc')) E.listen({ onHit() { if (!started) ($('gOver').querySelector('#gRe') ? again() : start()); } }); }, delay); }
    function start() { $('gOver').hidden = true; started = true; t0 = Date.now(); listen(); hud(); say(E.on ? 'Грай, коли нота підпливе до лінії.' : 'Слух вимкнено: клацай по ноті біля лінії або увімкни слух.', 'mut'); }
    function finish() {
      started = false; E.listen(null);
      if (endless) {
        const n = idx, acc = n ? Math.round(first / n * 100) : 0, k = lv.id + ':inf', prev = st.game[k];
        if (!mouse && n && (!prev || n > prev.n)) { st.game[k] = { n, score, acc }; St.save(); }
        $('gOver').hidden = false;
        $('gOver').innerHTML = `<h2 style="margin:0">${U.nw(n, 'note')} поспіль</h2><p>${mouse ? 'Мишкою: не рахується.' : `Очки: <b>${score}</b> · з першої спроби: <b>${acc}%</b> · найдовша серія: <b>${best}</b>`}</p>
<p class="mut">${Math.max(1, Math.round((Date.now() - t0) / 60000))} хв${prev && !mouse && n > prev.n ? ' · новий рекорд!' : ''} · зіграй будь-яку ноту, щоб почати знову</p>
<div class="row" style="justify-content:center"><button class="main big" id="gRe">↺ Ще раз</button><button id="gLv">Інші рівні</button></div>`;
        $('gRe').onclick = again; $('gLv').onclick = () => U.go(lv.back || 'game'); arm(1500); return;
      }
      const acc = Math.round(first / items.length * 100), stars = mouse ? 0 : acc >= 90 ? 3 : acc >= 70 ? 2 : 1, prev = st.game[lv.id];
      if (!mouse && lv.id && (!prev || score > prev.score)) { st.game[lv.id] = { stars: Math.max(stars, prev ? prev.stars : 0), score, acc }; St.save(); }
      $('gOver').hidden = false;
      $('gOver').innerHTML = `<h2 style="margin:0">${mouse ? 'Пройдено мишкою' : '★'.repeat(stars) + '☆'.repeat(3 - stars)}</h2>
<p>${mouse ? 'Очки дають лише за гру на гітарі: увімкни слух і спробуй.' : `Очки: <b>${score}</b> · з першої спроби: <b>${acc}%</b> · найдовша серія: <b>${best}</b>`}</p>
<p class="mut">${Math.max(1, Math.round((Date.now() - t0) / 60000))} хв${prev && !mouse && score > prev.score ? ' · новий рекорд!' : ''} · зіграй будь-яку ноту, щоб почати знову</p>
<div class="row" style="justify-content:center"><button class="main big" id="gRe">↺ Ще раз</button><button id="gLv">Інші рівні</button></div>`;
      $('gRe').onclick = again; $('gLv').onclick = () => U.go(lv.back || 'game'); arm(1500);
    }
    function again() { fresh(); clock = -3; idx = 0; score = combo = best = first = 0; mouse = false; waitFrom = 0; paused = false; $('gPause').firstElementChild.textContent = '❚❚ Пауза'; $('gOver').innerHTML = ''; start(); }
    $('gGo').onclick = start;
    $('gAgain').onclick = again;
    if ($('gInf')) { $('gInf').checked = endless; $('gInf').onchange = () => { endless = st.gameEndless = $('gInf').checked; St.save(); if (started) again(); else { fresh(); hud(); } }; }
    // у «без кінця» кнопка «Спочатку» стає «Закінчити»: показує, скільки нот поспіль
    const stopBtn = () => { if ($('gAgain')) $('gAgain').textContent = endless ? '■ Закінчити' : '↺ Спочатку'; };
    stopBtn(); if ($('gInf')) $('gInf').addEventListener('change', stopBtn);
    $('gAgain').onclick = () => endless && started ? finish() : again();
    arm(300);
    $('gBack').onclick = () => U.go(lv.back || 'game');
    $('gPause').onclick = () => { if (!started) return; paused = !paused; $('gPause').firstElementChild.textContent = paused ? '▶ Далі' : '❚❚ Пауза'; say(paused ? 'Пауза.' : 'Поїхали.', 'mut'); };
    $('gHear').onclick = () => { const it = cur(); if (!it) return; chords ? E.strumChord(it.c) : E.pluck(C.midiAt(it.s, it.f)); };
    const key = e => { if (e.key === ' ' && !e.target.closest('input,select,button')) { e.preventDefault(); $('gHear').click(); } };
    addEventListener('keydown', key);
    hud(); raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', key); E.listen(null); };
  }
  window.Game = { LEVELS, play };
})();
