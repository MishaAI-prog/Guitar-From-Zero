// Сторінки: Сьогодні, заняття, курс, урок, тюнер і метроном.
(function () {
  const C = window.Core, A = window.Art, R = window.Review, E = window.Ear, St = window.Store, st = St.st, U = window.UI, Steps = window.Steps;
  const { LESSONS: L, SRC, CH } = window.Course, $ = U.$, esc = U.esc;
  const byId = id => L.find(l => l.id === id);
  const key = (l, i) => l.id + ':' + i;
  const stepsDone = l => l.steps.filter((_, i) => st.pass[key(l, i)]).length;
  const locked = l => (l.need || []).filter(id => !st.done[id]);
  const nextLesson = () => L.find(l => !st.done[l.id] && !locked(l).length && !st.skipSong[l.id]);
  const firstOpen = l => { const i = l.steps.findIndex((_, k) => !st.pass[key(l, k)]); return i < 0 ? 0 : i; };
  const today = () => R.today();
  function practiceStep(l) { const i = l.steps.findIndex(s => Steps.practical(s) && Steps.kindOf(s) !== 'tuner'); return i < 0 ? null : i; }
  function reviewList() {
    const ids = L.filter(l => st.done[l.id] && practiceStep(l) !== null).map(l => l.id);
    const due = R.due(st.rep, ids, today());
    const out = [...due.filter(id => st.done[id] === 'self'), ...due.filter(id => st.done[id] !== 'self')];
    // Після перерви - повторення трохи більше, а якщо нічого не настав час повторити, беремо останній пройдений урок.
    if (gap() >= 3 && !out.length && ids.length) out.push(ids.sort((a, b) => (st.doneDay[b] || '').localeCompare(st.doneDay[a] || ''))[0]);
    return out.slice(0, gap() >= 3 ? 3 : 2);
  }
  // Скільки днів тому грав востаннє (до сьогодні). 0 - ще не грав жодного разу.
  function gap() { for (let i = 1; i <= 60; i++) if ((st.days[St.day(i)] || 0) > 0) return i; return 0; }
  // Акорди, які вже вивчено (з пройдених уроків).
  const learned = () => [...new Set(L.filter(l => st.done[l.id]).flatMap(l => l.steps.filter(s => s.chord).map(s => s.chord)))];
  // «Хвилина переходів»: раз на день одна пара з вивчених акордів - та, де рекорд найменший.
  const PAIRS = [['Em', 'Am'], ['Am', 'C'], ['C', 'G'], ['G', 'D'], ['E', 'A'], ['A', 'D'], ['Am', 'Dm'], ['Em', 'G'], ['Em', 'C'], ['Dm', 'E'], ['Am', 'E'], ['Am', 'F'], ['C', 'F'], ['Em', 'D'], ['E5', 'A5'], ['G5', 'C5']];
  function minutePair() {
    const have = learned(), om = st.oneMin || {};
    const ok = PAIRS.filter(([a, b]) => have.includes(a) && have.includes(b));
    if (!ok.length || ok.some(([a, b]) => (om[a + '-' + b] || {}).day === St.day())) return null;
    return ok.map(p => ({ p, v: om[p.join('-')] })).sort((x, y) => (x.v ? x.v.best : -1) - (y.v ? y.v.best : -1))[0];
  }
  // Повторення акордів на час: лише назва акорду, без схеми; треба встигнути за кілька секунд.
  function quickStep(l) {
    const own = [...new Set(l.steps.flatMap(s => s.strum || []))];
    if (!own.length) return null;
    const pool = [...own, ...learned().filter(c => !own.includes(c)).sort(() => Math.random() - 0.5)].slice(0, Math.max(3, own.length));
    const seq = []; while (seq.length < 6) { const c = pool[Math.floor(Math.random() * pool.length)]; if (c !== seq[seq.length - 1]) seq.push(c); }
    return { text: 'Повторення на час. Я показую тільки назву акорду, без схеми. Постав пальці й удар, поки не скінчився час. Не встиг або забув - покажу схему.', quick: seq };
  }
  // Що буде в сьогоднішньому занятті.
  // short: коротке заняття на ~5 хвилин - налаштування, розминка й одна вправа, без нового уроку.
  const earOk = () => !!(st.ear && st.ear.ok === 6), earTried = () => !!(st.ear && st.ear.day === St.day());
  function plan(short) {
    const t = [];
    // Налаштування на початку - лише коли урок «Налаштування» вже пройдено: новачок спершу має дізнатися, що це.
    if (st.done.tune && !St.tunedToday()) t.push({ type: 'tune', t: 'Налаштувати струни', why: 'щоб усе звучало правильно' });
    // Перевірка слуху (6 відкритих струн) - одразу після налаштування, у кожному занятті, поки її не пройдено:
    // без неї я не знаю, чиї «помилки» - людини чи мої. Пропустити можна лише після спроби сьогодні (якщо не виходить через кабель тощо).
    if (st.done.tune && !earOk()) t.push({ type: 'ear', t: 'Перевірка слуху', why: 'поки не пройдено: чи правильно я чую твою гітару' });
    const warm = st.done.spider ? [byId('spider'), 1] : st.done.open ? [byId('open'), 0] : null;
    if (warm) t.push({ type: 'step', l: warm[0], i: warm[1], t: 'Розминка', why: warm[0].t });
    if (short) {
      const r = reviewList().find(id => !warm || id !== warm[0].id), mp = minutePair();
      if (r) { const l = byId(r); t.push({ type: 'review', l, i: practiceStep(l), t: 'Повторення', why: l.t + (st.done[r] === 'self' ? ' · перевірю слухом' : '') }); }
      else if (mp) t.push({ type: 'minute', a: mp.p[0], b: mp.p[1], t: 'Хвилина переходів', why: `${mp.p[0]} ↔ ${mp.p[1]}` + (mp.v ? ` · твій рекорд ${mp.v.best}` : ' · перший раз') });
      else { const n = nextLesson(); if (n) t.push({ type: 'lesson', l: n, t: stepsDone(n) ? 'Продовжити урок' : 'Новий урок', why: n.t }); }
      return t;
    }
    reviewList().filter(id => !warm || id !== warm[0].id).forEach(id => { const l = byId(id), q = st.done[id] === 'ok' ? quickStep(l) : null; t.push({ type: 'review', l, i: practiceStep(l), s: q, t: q ? 'Повторення на час' : 'Повторення', why: l.t + (st.done[id] === 'self' ? ' · перевірю слухом' : '') }); });
    const mp = minutePair();
    if (mp) t.push({ type: 'minute', a: mp.p[0], b: mp.p[1], t: 'Хвилина переходів', why: `${mp.p[0]} ↔ ${mp.p[1]}` + (mp.v ? ` · твій рекорд ${mp.v.best}` : ' · перший раз') });
    if (st.done.blindS) { const b = window.Practice.dayBlind(); t.push({ type: 'blind', s: { text: 'Відведи очі від грифа. Я називаю ' + (b.frets ? 'струну й лад' : 'струну') + ', ти граєш. Де частіше помиляєшся, те буде частіше.', blind: b.pool, n: 10, bk: 'day' }, t: 'Хвилина наосліп', why: b.weak ? 'частіше тренуємо: ' + b.weak : b.frets ? 'струни й лади' : 'відкриті струни' }); }
    const n = nextLesson();
    if (n) t.push({ type: 'lesson', l: n, t: stepsDone(n) ? 'Продовжити урок' : 'Новий урок', why: n.t });
    return t;
  }

  // Список «Чи все готово». Оновлюється сам, коли вмикається слух або змінюється гучність входу.
  function readyList() {
    const ear = st.ear && st.ear.ok === 6, lvl = st.level && st.level.ok;
    const ready = [
      [E.on, 'Слух увімкнено', E.on ? 'Я тебе чую.' : 'Натисни «Увімкнути слух» угорі.', E.on ? '' : '<button class="main cmic">Увімкнути</button>'],
      [lvl, 'Гучність входу', lvl ? 'Остання перевірка: добре.' : st.level && st.level.low ? 'Тихо. Поки граєш, повертай ручку GAIN на коробочці вправо, доки угорі не буде «Гучність добра».' : st.level && st.level.loud ? 'Занадто гучно, звук хрипить. Поверни ручку GAIN на коробочці трохи вліво.' : 'Зіграй струну: угорі з\'явиться підказка про ручку GAIN.', ''],
      [ear, 'Слух перевірено на твоїй гітарі', ear ? 'Усі 6 струн почуто правильно (' + st.ear.day + ').' : 'Поки не перевірено. Без цього я можу помилятися.', ear ? '' : '<button data-g="guitar:ear">Перевірити</button>'],
      [St.tunedToday(), 'Струни налаштовано сьогодні', St.tunedToday() ? 'Так.' : st.done.tune ? 'Зробимо на початку заняття.' : 'Навчу в уроці «Налаштування».', '']
    ];
    return ready.map(([ok, t, x, b]) => `<li class="${ok ? 'ok' : 'no'}"><span class="dot">${ok ? '✓' : '!'}</span><div><b>${t}</b><small>${x}</small></div>${b}</li>`).join('');
  }
  document.addEventListener('hear', () => { const u = document.getElementById('readyL'); if (!u) return; u.innerHTML = readyList(); u.querySelectorAll('[data-g]').forEach(x => { x.onclick = () => { const [a, t] = x.dataset.g.split(':'); U.go(a, t); }; }); });
  // ---------- Сьогодні ----------
  U.screens.today = el => {
    const p = plan(), doneN = L.filter(l => st.done[l.id]).length, self = L.filter(l => st.done[l.id] === 'self').length;

    el.innerHTML = `<div class="hero">
<div class="card today"><p class="eyebrow" style="color:#b7b2a6">${new Date().toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
<h2>${p.length ? 'Сьогоднішнє заняття' : 'Курс пройдено!'}</h2>${window.Winter ? Winter.line() : ''}
<p class="mut">${p.length ? 'Близько 15 хвилин. Я веду по кроках, тобі треба тільки грати.' : 'Повторюй пісні з курсу, вчи свою музику в «Мої пісні» і грай з гуртом.'}</p>
<ol class="plan">${p.map((x, i) => `<li><i>${i + 1}</i><b>${x.t}</b><small>${esc(x.why)}</small></li>`).join('')}</ol>
${p.length && gap() >= 3 ? `<p class="small" style="margin:0 0 10px">👋 Ти не грав ${U.nw(gap() - 1, 'day')}. Почнемо з повторення того, що вже виходило, а новий урок буде в кінці.</p>` : ''}
${p.length ? `<div class="row"><button class="main big" id="startS">Почати заняття</button>${plan(true).length && plan(true).length < p.length ? '<button class="big" id="shortS" title="Налаштування, розминка й одна вправа. Без нового уроку.">Тільки 5 хвилин</button>' : ''}</div>` : '<button class="main big" data-g="songs">Мої пісні</button>'}</div>
<div class="card"><p class="eyebrow">Чи все готово</p><ul class="ready" id="readyL">${readyList()}</ul>
${(() => { const w = St.week(); return `<p class="small" style="margin:14px 0 0">🎯 Ціль тижня: <b>${w.done} з ${w.need}</b> днів по ${st.goalMin} хв${w.done >= w.need ? ' - виконано!' : ''} <button class="link" data-a="progress" data-b="diary">Щоденник</button></p>`; })()}
<div class="stats" style="margin-top:18px"><div class="stat"><b>${doneN}<small style="font-size:16px"> / ${L.length}</small></b><span>уроків пройдено</span></div><div class="stat"><b>${St.streak()}</b><span>${U.w(St.streak(), 'day')} поспіль</span></div><div class="stat"><b>${U.mins(st.days[St.day()])}</b><span>${U.w(U.mins(st.days[St.day()]), 'min')} гри сьогодні</span></div></div>
${self ? `<p class="small mut" style="margin-top:12px">◐ ${U.nw(self, 'les')} пройдено без перевірки слухом. ${self === 1 ? 'Він повертатиметься' : 'Вони повертатимуться'} в повторення, поки я не почую, що виходить.</p>` : ''}</div></div>
<div style="margin-top:16px">${window.Practice ? window.Practice.weekLine() : ''}</div>
${window.Progress && Progress.todayLine() ? `<div style="margin-top:16px">${Progress.todayLine()}</div>` : ''}
${Object.values(st.days).filter(v => v > 0).length >= 14 ? '' : `<div class="grid" style="margin-top:16px">
<div class="card"><p class="eyebrow">Чесно</p><p>Я чую ноти, акорди й ритм, але <b>не бачу рук</b>. Тому в уроках є пункти «перевір сам». Найкраще для постави: 1-2 уроки з живим учителем на початку.</p></div>
<div class="card"><p class="eyebrow">Пальці</p><p>Кінчики пальців спершу болять: шкіра звикає за 2-4 тижні. Грай короткими підходами. <b>Сильний біль, біль у зап'ясті чи оніміння: зупинись.</b></p><p class="small mut">Джерело: ${U.srcLinks(SRC, ['pain'])}</p></div></div>`}`;
    if ($('startS')) $('startS').onclick = () => U.go('session');
    if ($('shortS')) $('shortS').onclick = () => U.go('session', 'short');
    el.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => { const [a, t] = b.dataset.g.split(':'); U.go(a, t); }; });
    el.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => U.go(b.dataset.a, b.dataset.b); });
  };

  // ---------- Заняття ----------
  U.screens.session = (el, mode) => {
    const short = mode === 'short', tasks = plan(short), t0 = Date.now(); let k = 0, clean = null, warned = false;
    if (!tasks.length) return U.go('today');
    const timer = setInterval(() => {
      const m = Math.floor((Date.now() - t0) / 60000); if ($('sMin')) $('sMin').textContent = m + ' хв';
      if (m >= 15 && !warned) { warned = true; U.toast('Ти займаєшся вже 15 хвилин. Коротші підходи легші для пальців: можна відпочити або закінчити.', 9000); }
    }, 5000);
    function show() {
      if (clean) { clean(); clean = null; }
      stopAuto(); E.onAnyHit = null;
      E.listen(null); E.quiet(); scrollTo(0, 0);
      if (k >= tasks.length) return finish();
      const x = tasks[k];
      el.innerHTML = `<div class="row" style="margin-bottom:6px"><p class="eyebrow" style="margin:0">${short ? 'Коротке заняття' : 'Заняття'} · крок ${k + 1} з ${tasks.length} · <span id="sMin">${Math.floor((Date.now() - t0) / 60000)} хв</span></p><span class="grow"></span><button id="sRe" title="Заняття з першого кроку">⏮ Заняття спочатку</button><button id="sOut" class="ghost">Закінчити заняття</button></div>
<div class="steps">${tasks.map((_, i) => `<i class="${i < k ? 'd' : i === k ? 'c' : ''}"></i>`).join('')}</div><div id="sBody"></div>`;
      $('sOut').onclick = () => finish(true);
      $('sRe').onclick = () => { k = 0; show(); };
      const body = $('sBody');
      if (x.type === 'lesson') { clean = player(body, x.l, { session: true, onDone: () => { k++; show(); } }); return; }
      if (x.type === 'ear') {
        body.innerHTML = `<h2>${x.t}</h2><p class="mut">Без цієї перевірки я можу помилятися, коли кажу «правильно» чи «ні». Займе хвилину.</p><div id="stp" style="margin-top:14px"></div><div class="nav"><span class="why" id="why">Зіграй шість струн, і кнопка «Далі» відкриється</span>${earTried() ? '<button id="skipR" title="Тоді мої «правильно» і «помилка» можуть бути неточні">Пропустити</button>' : ''}<button class="main big" id="nextB" disabled>Далі →</button></div>`;
        U.earCheck($('stp'), () => { $('nextB').disabled = false; $('why').textContent = ''; });
        $('nextB').onclick = () => { k++; show(); }; if ($('skipR')) $('skipR').onclick = $('nextB').onclick;
        return;
      }
      if (x.type === 'minute') {
        body.innerHTML = `<h2>${x.t}</h2><p class="mut">Так пальці звикають самі: щодня одна хвилина, і число зростає. Рахую лише правильні акорди.</p><div id="stp" style="margin-top:14px"></div><div class="nav"><span class="why" id="why">Пограй хвилину, і кнопка «Далі» відкриється</span><button id="skipR">Пропустити</button><button class="main big" id="nextB" disabled>Далі →</button></div>`;
        clean = window.Practice.switchTab($('stp'), { a: x.a, b: x.b, onEnd: () => { $('nextB').disabled = false; $('why').textContent = ''; } });
        $('nextB').onclick = $('skipR').onclick = () => { k++; show(); };
        return;
      }
      const s = x.s ? x.s : x.type === 'tune' ? { text: 'Спершу налаштуємо гітару. Струни щодня трохи розстроюються, і тоді навіть правильна гра звучить неправильно.', tuner: true } : pwOf(x.l, x.l.steps[x.i]);
      body.innerHTML = `<h2>${x.t}</h2><p class="mut">${esc(x.why)}</p><div class="card" id="stp" style="margin-top:14px"></div><div class="nav"><span class="why" id="why"></span>${x.type === 'review' || x.type === 'blind' ? '<button id="skipR">Пропустити</button>' : ''}${strumHint(s)}<button class="main big" id="nextB" disabled>Далі →</button></div>`;
      let res = null;
      const o = {
        gate(open, why) { $('nextB').disabled = !open && !res; $('why').textContent = open || res ? '' : why || ''; },
        pass(r) { if (r === 'ok' && res !== 'ok') E.cue('step'); res = res === 'ok' ? 'ok' : r; $('nextB').disabled = false; $('why').innerHTML = r === 'ok' ? '<span class="ok">✓ Зараховано</span>' : r === 'self' ? '◐ Позначено: без перевірки слухом' : ''; if (r === 'ok' && (s.tuner || Steps.practical(s))) autoNext(() => $('nextB'), () => $('why')); },
        onNext: null, keys: null
      };
      clean = Steps.mount($('stp'), s, o);
      $('stp').querySelectorAll('button.b2').forEach(b => { const x = b.querySelector('small'); if (x && !b.title) b.title = x.textContent; }); // підпис кнопки - у підказці, щоб урок поміщався
      bindKeys(o, () => $('nextB')); bindStrum(() => $('nextB'), Steps.kindOf(s) === 'read');
      $('nextB').onclick = () => {
        if (o.onNext && !res) o.onNext();
        if (x.type === 'review') { St.log({ k: 'review', id: x.l.id, ok: res === 'ok' ? 1 : 0, quick: x.s ? 1 : 0 }); R.grade(st.rep, x.l.id, res === 'ok', today()); if (res === 'ok' && st.done[x.l.id] === 'self') st.done[x.l.id] = 'ok'; St.save(); }
        k++; show();
      };
      if ($('skipR') && x.type === 'blind') $('skipR').onclick = () => { k++; show(); };
      else if ($('skipR')) $('skipR').onclick = () => { St.log({ k: 'review', id: x.l.id, ok: 0, skip: 1 }); R.grade(st.rep, x.l.id, false, today()); St.save(); k++; show(); };
    }
    function finish(early) {
      if (clean) { clean(); clean = null; }
      stopAuto(); E.onAnyHit = null;
      clearInterval(timer); E.listen(null); St.save();
      const n = nextLesson(), m = Math.max(1, Math.round((Date.now() - t0) / 60000));
      el.innerHTML = `<div class="fin"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" fill="none" stroke="var(--ok)" stroke-width="3"/><path d="M15 27l7 7 15-16" fill="none" stroke="var(--ok)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="100"/></svg>
<h2>${early ? 'Заняття закінчено' : 'Чудове заняття!'}</h2><p class="mut">${m} хв · ${St.streak()} ${St.streak() === 1 ? 'день' : 'днів'} поспіль</p>
${n ? `<p>Наступного разу: <b>${esc(n.t)}</b></p>` : ''}<p class="mut">Пальці відпочивають. Завтра продовжимо з того самого місця.</p>
<div class="row" style="justify-content:center;margin-top:20px"><button class="main big" id="home">На головну</button></div></div>`;
      $('home').onclick = () => U.go('today');
    }
    show();
    return () => { clearInterval(timer); stopAuto(); E.onAnyHit = null; if (clean) clean(); };
  };

  // клавіші: Enter - далі, пробіл - зразок
  let keyH = null;
  function bindKeys(o, nextBtn) {
    if (keyH) removeEventListener('keydown', keyH);
    keyH = e => {
      if (e.target.closest('input,select,textarea,dialog')) return;
      if (e.key === 'Enter' && nextBtn() && !nextBtn().disabled) { e.preventDefault(); nextBtn().click(); }
      else if (o.keys && o.keys[e.key]) { e.preventDefault(); o.keys[e.key](); }
    };
    addEventListener('keydown', keyH);
  }

  // ---------- Без мишки ----------
  // 1) Крок, який я почув («зараховано»), сам переходить далі через 3 с (можна зупинити).
  // 2) На кроках, де треба лише прочитати, «Далі» - це три удари по струнах за 2 секунди.
  let autoT = null, strumH = [];
  const stopAuto = () => { clearTimeout(autoT); autoT = null; };
  function autoNext(nextBtn, why) {
    stopAuto(); if (st.autoNext === false) return;
    let n = 3;
    const tick = () => {
      const b = nextBtn(), w = why(); if (!b || !w || b.disabled) return stopAuto();
      if (!n) { stopAuto(); return b.click(); }
      w.innerHTML = `<span class="ok">✓ Зараховано</span> · далі через ${n} с <button class="ghost" id="autoStop">Зачекати</button>`;
      $('autoStop').onclick = () => { stopAuto(); w.innerHTML = '<span class="ok">✓ Зараховано</span>'; };
      n--; autoT = setTimeout(tick, 1000);
    };
    tick();
  }
  function bindStrum(nextBtn, readOnly) {
    strumH = []; const t0 = Date.now();
    E.onAnyHit = readOnly ? now => {
      const b = nextBtn(); if (!b || b.disabled || Date.now() - t0 < 2000) return;
      strumH = strumH.filter(t => now - t < 2).concat(now);
      if (strumH.length >= 3) { strumH = []; b.click(); }
    } : null;
  }
  const strumHint = s => Steps.kindOf(s) === 'read' && !s.check && E.on ? '<span class="small mut" style="margin-right:8px">або тричі вдар по струнах</span>' : '';

  // ---------- Зірки за захід ----------
  // Захід - коли всі кроки «грай» уроку зараховано слухом за один раз. Зірки: 1 - пройдено слухом, 2 - мало помилок, 3 - швидко.
  // Швидкість рахуємо лише там, де темп задаєш ти (ноти й акорди): ~4 с на ноту, ~5 с на акорд. Де темп задає метроном, зірка за швидкість дається сама.
  const TIMED = { notes: s => s.notes.length * 4, strum: s => s.strum.length * 5 };
  const STARS = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const fmtT = t => { t = Math.round(t); return t >= 60 ? `${Math.floor(t / 60)} хв ${t % 60} с` : `${t} с`; };
  const fmtD = d => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' }); };
  function rate(l, att) {
    const pr = l.steps.map((s, j) => [s, j]).filter(([s]) => Steps.practical(s));
    if (!pr.length) return null;
    const miss = pr.filter(([, j]) => !att.ok.has(j)).map(([, j]) => j + 1);
    if (miss.length) return { none: true, miss };
    const items = pr.reduce((a, [s]) => a + (s.notes ? s.notes.length : s.strum ? s.strum.length : 4), 0);
    const target = pr.reduce((a, [s]) => a + (TIMED[Steps.kindOf(s)] ? TIMED[Steps.kindOf(s)](s) : 0), 0);
    const errLim = Math.max(1, Math.floor(items * 0.1)), fewErr = att.err <= errLim, fast = !target || att.t <= target;
    return { s: 1 + fewErr + fast, e: att.err, t: att.t, d: St.day(), errLim, target, fewErr, fast };
  }
  const better = (a, b) => !b || a.s > b.s || (a.s === b.s && (a.e < b.e || (a.e === b.e && a.t < b.t)));
  function saveBest(l, r) { st.best = st.best || {}; const rec = better(r, st.best[l.id]); if (rec) st.best[l.id] = { s: r.s, e: r.e, t: Math.round(r.t), d: r.d }; St.save(); return rec; }
  const bestLine = l => { const b = (st.best || {})[l.id]; return b ? `<p class="best">🏆 Найкращий захід: <b class="stars">${STARS(b.s)}</b> · помилок ${b.e}${b.t ? ' · ' + fmtT(b.t) : ''} · ${fmtD(b.d)}</p>` : ''; };

  // ---------- Програвач уроку ----------
  // Пісня пауер-акордами (st.pw): ті самі кроки, лише акорди замінено на E5, A5…
  const pwOf = (l, s) => st.pw && l.song ? window.Course.pwStep(s) : s;
  function pwBox(l) {
    if (!l.song) return '';
    return `<div class="pwBox"><div class="seg"><button data-pw="0" class="${st.pw ? '' : 'on'}">Звичайні акорди</button><button data-pw="1" class="${st.pw ? 'on' : ''}">⚡ Пауер-акорди</button></div>
<small class="mut">${st.pw ? `Пауер-акорд - лише 2-3 товсті струни, решту не зачіпай. Найкраще звучить зі звуком «Рок».${st.done.power2 ? '' : ' Форми вчимо в уроці «Пауер-акорди на слух».'}` : 'Повні акорди, б\'єш по всіх потрібних струнах.'}</small></div>`;
  }
  // Урок, де я перевіряю гру, а слух на цій гітарі ще не перевірено: попереджаємо, що мої «помилки» можуть бути неточні.
  const earWarn = s => st.done.tune && !earOk() && Steps.practical(s) ? `<p class="small warnL">⚠ Слух на твоїй гітарі ще не перевірено, тож я можу помилятися. <button class="link" data-a="guitar" data-b="ear">Перевірити (2 хвилини)</button></p>` : '';
  // Відео на YouTube, де видно руки. Відкривається в браузері комп'ютера лише коли натиснеш (потрібен інтернет).
  const V_HANDS = ['ML-BMRCBFzU', 'Ліва рука крупно: палець на кожен лад (англійською, Andy Letke)'], V_HOLD = ['704lxnod--A', 'Як тримати гітару й медіатор (українською)'];
  const VIDEOS = { hold: [V_HOLD], pick: [V_HOLD], press: [V_HANDS], spider: [V_HANDS], n1: [V_HANDS], n2: [V_HANDS], blindF: [V_HANDS] };
  const videoLine = l => (VIDEOS[l.id] || []).map(([v, t]) => `<p class="vid"><a href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener">▶ Відео: ${esc(t)}</a></p>`).join('');
  function player(el, l, opt) {
    let i = opt.step !== undefined ? opt.step : firstOpen(l), clean = null;
    const att = { err: 0, t: 0, ok: new Set(), t0: 0 }, onMiss = () => { att.err++; };
    document.addEventListener('gfz-miss', onMiss);
    function show() {
      if (clean) { clean(); clean = null; }
      stopAuto(); E.onAnyHit = null;
      E.listen(null); E.quiet();
      const s = pwOf(l, l.steps[i]), k = key(l, i), had = st.pass[k]; window.curLesson = l; att.t0 = performance.now();
      el.innerHTML = `<div class="lhead"><div class="grow"><p class="eyebrow">${esc(l.stage)}${l.by ? ' · ' + esc(l.by) : ''}</p><h2>${esc(l.t)}</h2><p class="mut">${esc(l.goal || '')}</p>${videoLine(l)}${pwBox(l)}${earWarn(l.steps[i])}${bestLine(l)}${window.Sound ? Sound.tipLine(l) : ''}</div>
<button id="lRe" title="Урок з першого кроку. Пройдене не стирається.">⏮ Урок спочатку</button>${opt.session ? '' : '<button id="toCourse" class="ghost">← Усі уроки</button>'}</div>
<div class="steps">${l.steps.map((_, j) => { const p = st.pass[key(l, j)]; return `<i class="${j === i ? 'c' : p === 'self' ? 'u' : p ? 'd' : ''}" title="Крок ${j + 1}"></i>`; }).join('')}</div>
<div class="card" id="stp"></div>
<div class="nav"><button id="prevB" ${i ? '' : 'disabled'}>← Назад</button><span class="why" id="why"></span>${strumHint(s)}${had && Steps.practical(s) ? '<button id="skipS" class="ghost" title="Цей крок ти вже проходив. Без гри зірок за урок не буде.">Пропустити крок</button>' : ''}<button class="main big" id="nextB">${i + 1 < l.steps.length ? 'Далі →' : 'Завершити урок'}</button></div>
<p class="src">Крок ${i + 1} з ${l.steps.length} · Джерела: ${U.srcLinks(SRC, l.src)}</p>`;
      if ($('toCourse')) $('toCourse').onclick = () => U.go('course');
      $('lRe').onclick = () => { i = 0; att.err = 0; att.t = 0; att.ok.clear(); scrollTo(0, 0); show(); };
      el.querySelectorAll('.warnL [data-a]').forEach(b => { b.onclick = () => U.go(b.dataset.a, b.dataset.b); });
      el.querySelectorAll('[data-pw]').forEach(b => { b.onclick = () => { st.pw = b.dataset.pw === '1'; St.save(); show(); }; });
      let res = null;
      const o = {
        // На кроках «грай» «Далі» відкривається лише після гри саме зараз (навіть якщо крок пройдено раніше): так видно, де треба грати.
        gate(open, why) { const ok = open || !!res || (!!had && !Steps.practical(s)); $('nextB').disabled = !ok; $('why').innerHTML = ok ? '' : esc(why || ''); },
        pass(r) {
          if (r === 'ok' && Steps.practical(s) && !att.ok.has(i)) { att.ok.add(i); if (TIMED[Steps.kindOf(s)]) att.t += (performance.now() - att.t0) / 1000; }
          res = r; const prev = st.pass[k]; st.pass[k] = prev === 'ok' || r === 'ok' ? 'ok' : prev === 'read' && r === 'self' ? 'self' : r; St.save();
          $('nextB').disabled = false; $('why').innerHTML = r === 'ok' ? '<span class="ok">✓ Зараховано: я це почув</span>' : r === 'self' ? '◐ Позначено: без перевірки слухом' : '';
          el.querySelectorAll('.steps i')[i].className = 'c';
          if (r === 'ok' && Steps.practical(s)) E.cue('step');
          if (r === 'ok' && Steps.practical(s)) autoNext(() => $('nextB'), () => $('why'));
        },
        onNext: null, keys: null
      };
      clean = Steps.mount($('stp'), s, o);
      $('stp').querySelectorAll('button.b2').forEach(b => { const x = b.querySelector('small'); if (x && !b.title) b.title = x.textContent; }); // підпис кнопки - у підказці, щоб урок поміщався
      bindKeys(o, () => $('nextB')); bindStrum(() => $('nextB'), Steps.kindOf(s) === 'read');
      $('prevB').onclick = () => { i--; show(); };
      if ($('skipS')) $('skipS').onclick = () => $('nextB').onclick();
      $('nextB').onclick = () => {
        if (!res && o.onNext) o.onNext();
        if (!st.pass[k]) { st.pass[k] = Steps.practical(s) ? 'self' : 'read'; St.save(); }
        if (i + 1 < l.steps.length) { i++; show(); return; }
        const anySelf = l.steps.some((x, j) => Steps.practical(x) && st.pass[key(l, j)] === 'self');
        st.done[l.id] = anySelf ? 'self' : 'ok'; if (!st.doneDay[l.id]) st.doneDay[l.id] = St.day(); R.add(st.rep, l.id, today()); St.save(); E.cue('done');
        const rt = rate(l, att), rec = rt && !rt.none ? saveBest(l, rt) : false;
        St.log({ k: 'lesson', id: l.id, res: st.done[l.id], s: rt && !rt.none ? rt.s : 0, e: att.err, t: Math.round(att.t) });
        if (opt.onDone) { if (rt && !rt.none) U.toast(`Урок «${l.t}»: ${STARS(rt.s)}${rec ? ' - новий рекорд!' : ''}`, 5000); return opt.onDone(st.done[l.id]); }
        doneScreen(el, l, rt, rec);
      };
    }
    show();
    return () => { document.removeEventListener('gfz-miss', onMiss); stopAuto(); E.onAnyHit = null; if (clean) clean(); };
  }
  function starsBox(l, rt, rec) {
    if (!rt) return '';
    if (rt.none) return `<p class="small mut" style="margin-top:14px">Цього разу без зірок: ${rt.miss.length > 1 ? 'кроки' : 'крок'} ${rt.miss.join(', ')} я не почув (пропущено або забагато помилок). Зірки даю, коли всі кроки «грай» зараховано за один захід.</p>${bestLine(l)}`;
    const row = (ok, t) => `<li class="${ok ? 'ok' : ''}">${ok ? '★' : '☆'} ${t}</li>`;
    return `<div class="starsBig">${STARS(rt.s)}</div>${rec ? '<p class="ok" style="margin:4px 0"><b>Новий рекорд!</b></p>' : ''}
<ul class="starList">${row(true, 'Пройдено: я все почув')}${row(rt.fewErr, `Помилок ${rt.e} (для зірки - не більше ${rt.errLim})`)}${row(rt.fast, rt.target ? `Час ${fmtT(rt.t)} (для зірки - до ${fmtT(rt.target)})` : 'Темп задавав метроном')}</ul>${rec ? '' : bestLine(l)}`;
  }
  function doneScreen(el, l, rt, rec) {
    const n = nextLesson(), self = st.done[l.id] === 'self';
    el.innerHTML = `<div class="fin"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" fill="none" stroke="var(--ok)" stroke-width="3"/><path d="M15 27l7 7 15-16" fill="none" stroke="var(--ok)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="100"/></svg>
<h2>Урок «${esc(l.t)}» пройдено</h2><p class="mut">${self ? '◐ Частину кроків пройдено без перевірки слухом. Урок повернеться в повторення, і там я перевірю.' : 'Я повторю його з тобою через день, потім рідше.'}</p>
${starsBox(l, rt, rec)}
<div class="row" style="justify-content:center;margin-top:20px">${n ? `<button class="main big" id="nx">Далі: ${esc(n.t)}</button>` : ''}${l.steps.some(s => Steps.practical(s)) ? '<button id="again">↺ Ще раз на зірки</button>' : ''}<button id="cs">Усі уроки</button></div></div>`;
    if ($('again')) $('again').onclick = () => U.go('lesson', l.id); // усі кроки пройдено, тож урок відкриється з першого кроку
    if ($('nx')) $('nx').onclick = () => U.go('lesson', n.id);
    $('cs').onclick = () => U.go('course');
  }

  U.screens.lesson = (el, id) => {
    const l = byId(id); if (!l) return U.go('course');
    if (locked(l).length) return U.go('course');
    return player(el, l, {});
  };

  // ---------- Курс ----------
  U.screens.course = el => {
    const n = nextLesson(), stages = [...new Set(L.map(l => l.stage))];
    el.innerHTML = `<p class="eyebrow">Курс з нуля · ${L.filter(l => st.done[l.id]).length} з ${L.length} уроків</p><h2>Усі уроки</h2>
<p class="mut" style="max-width:70ch">Найкраще йти по порядку, тоді все потрібне вже буде вивчено. Підсвічений урок наступний. Пісні відкриваються, коли вивчиш їхні акорди. Акорди пісень підібрали люди на сайтах-джерелах, тож слухай оригінал.</p>
${n ? `<button class="main big contB" data-l="${n.id}">▶ Продовжити: ${esc(n.t)}</button>` : ''}
${stages.map(sg => { const ls = L.filter(l => l.stage === sg), d = ls.filter(l => st.done[l.id]).length, all = d === ls.length; return `<details class="stage" data-sg="${esc(sg)}" data-all="${all ? 1 : 0}"${!all || st.openStg[sg] ? ' open' : ''}><summary><h3>${esc(sg)} <small>${all ? '✓ усі пройдено' : d + ' з ' + ls.length}</small></h3></summary><div class="grid3">${ls.map(l => {
      const lk = locked(l), dn = st.done[l.id], part = !dn && stepsDone(l);
      const bs = (st.best || {})[l.id], tag = bs ? `<span class="tag ok" title="Найкращий захід: помилок ${bs.e}, ${fmtD(bs.d)}">${STARS(bs.s)}</span>` : dn === 'ok' ? '<span class="tag ok">✓ пройдено</span>' : dn === 'self' ? '<span class="tag warn">◐ без перевірки</span>' : lk.length ? '<span class="tag">🔒</span>' : part ? `<span class="tag warn">${part} з ${l.steps.length}</span>` : '';
      return `<button class="les ${l === n ? 'next' : ''} ${lk.length ? 'lock' : ''}" data-l="${l.id}"><div class="th">${window.Thumb(l)}<span class="st">${tag}</span></div><div class="tx"><b>${esc(l.t)}</b><span>${lk.length ? 'Відкриється після: ' + lk.map(x => esc(byId(x).t)).join(', ') : esc(l.goal || '')}</span></div></button>`;
    }).join('')}</div></details>`; }).join('')}`;
    // Пройдені розділи згорнуті; що розгорнув сам - запам'ятовую.
    el.querySelectorAll('details.stage').forEach(d => { d.ontoggle = () => { const sg = d.dataset.sg; if (d.dataset.all !== '1') return; if (d.open) st.openStg[sg] = 1; else delete st.openStg[sg]; St.save(); }; });
    el.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { const l = byId(b.dataset.l); if (locked(l).length) return U.toast('Спершу пройди: ' + locked(l).map(x => byId(x).t).join(', ') + '. Без цих акордів пісню не зіграти.'); U.go('lesson', l.id); }; });
  };

  // ---------- Тюнер і вправи ----------
  U.screens.tools = (el, tab) => {
    const P = window.Practice;
    // Вкладки згруповано: налаштувати, потренувати, довідник. Ігри (пісня й мелодія по колу, гра з гуртом) - на сторінці «Гра». Остання відкрита запам'ятовується.
    const G = [['Налаштувати', [['tuner', 'Тюнер'], ['metro', 'Метроном']]],
      ['Тренажери', [['blind', 'Наосліп'], ['fret', 'Ноти на грифі'], ['switch', 'Переходи акордів'], ['warm', 'Розминка'], ['rhythm', 'Ритм'], ['guess', 'Вгадай на слух'], ['echo', 'Повтори за мною'], ['whichC', 'Який акорд?']]],
      ['Довідник', [['chords', 'Акорди']]]];
    el.innerHTML = `<h2>Тюнер і вправи</h2><div class="tgrps">${G.map(([g, ts]) => `<div class="tgrp"><small>${g}</small><div class="tabs">${ts.map(([k, t]) => `<button data-t="${k}">${t}</button>`).join('')}</div></div>`).join('')}</div><div id="toolB"></div>`;
    let clean = null;
    // tab може мати уточнення після двокрапки: 'switch:Em-Am' (пара акордів), 'loop:fpAm' (яка мелодія). Це зі сторінки «Мій прогрес».
    const [tab0, sub] = String(tab || '').split(':');
    const pick = (t, arg) => {
      if (clean) clean(); clean = null; E.listen(null); E.quiet();
      el.querySelectorAll('.tgrps [data-t]').forEach(x => x.classList.toggle('on', x.dataset.t === t));
      if (st.toolTab !== t) { st.toolTab = t; St.save(); }
      clean = ({ tuner: tunerTab, metro: metroTab, chords: chordsTab, switch: P.switchTab, blind: P.blindTab, warm: P.warmTab, guess: P.guessTab, echo: P.echoTab, whichC: P.chordGuessTab, rhythm: P.rhythmTab, fret: P.notesTab })[t]($('toolB'), arg);
    };
    el.querySelectorAll('.tgrps [data-t]').forEach(b => { b.onclick = () => pick(b.dataset.t); });
    const ok = k => G.some(([, ts]) => ts.some(x => x[0] === k));
    const arg = !sub ? undefined : tab0 === 'switch' ? (([a, b]) => CH[a] && CH[b] ? { a, b } : undefined)(sub.split('-')) : sub;
    pick(ok(tab0) ? tab0 : ok(st.toolTab) ? st.toolTab : 'tuner', ok(tab0) ? arg : undefined);
    return () => { if (clean) clean(); };
  };
  function tunerTab(el) {
    el.innerHTML = '<div id="tw"></div><div class="note"><b>Що таке тюнер.</b> Він слухає струну й каже, натягнути її чи послабити. Струни з часом розтягуються, тому перевіряй гітару перед кожною грою. Від товстої до тонкої: <b>E A D G B E</b>. Джерело: ' + U.srcLinks(SRC, ['tuning']) + '</div>';
    return Steps.tuner($('tw'), null, null);
  }
  function metroTab(el) {
    let on = false, timer = 0, next = 0, n = 0, bpm = 70, bars = 0;
    el.innerHTML = `<div class="card" style="text-align:center"><div class="tnote" id="mb">70</div><p class="mut">ударів за хвилину</p>
<input type="range" id="mr" min="40" max="200" value="70" style="width:min(520px,100%)"><div class="beats" id="mbt">${[1, 2, 3, 4].map(k => `<i>${k}</i>`).join('')}</div>
<div class="row" style="justify-content:center"><button id="m-" >−5</button><button class="main big" id="mg">▶ Старт</button><button id="m+">+5</button></div>
<label class="row" style="justify-content:center;margin-top:14px"><input type="checkbox" id="acc"> Поступово прискорювати: +4 кожні 8 тактів, до <select id="to">${[100, 120, 140, 160].map(v => `<option>${v}</option>`).join('')}</select></label></div>
<p class="mut small" style="margin-top:12px">Метроном не слухає твою гру: він просто тримає рівний темп. Почни повільно, тоді прискорюйся.</p><div id="latB"></div>`;
    window.Practice.latencyBox($('latB'));
    const set = v => { bpm = Math.max(40, Math.min(200, v)); $('mr').value = bpm; $('mb').textContent = bpm; };
    $('mr').oninput = () => set(+$('mr').value); $('m-').onclick = () => set(bpm - 5); $('m+').onclick = () => set(bpm + 5);
    const light = k => el.querySelectorAll('#mbt i').forEach((x, j) => x.classList.toggle('on', j === k));
    const stop = () => { on = false; clearInterval(timer); light(-1); if ($('mg')) $('mg').textContent = '▶ Старт'; };
    $('mg').onclick = () => {
      if (on) return stop(); on = true; $('mg').textContent = '■ Стоп'; const ac = E.audio; next = ac.currentTime + 0.1; n = 0; bars = 0;
      timer = setInterval(() => {
        while (next < ac.currentTime + 0.15) {
          const beat = n % 4, t = next; E.click(t, beat === 0); setTimeout(() => light(beat), Math.max(0, (t - ac.currentTime) * 1000 + st.lat)); // + затримка навушників, щоб мітка світилася разом із клацанням
          if (beat === 3) { bars++; if ($('acc').checked && bars % 8 === 0 && bpm < +$('to').value) set(Math.min(+$('to').value, bpm + 4)); }
          n++; next += 60 / bpm;
        }
      }, 30);
    };
    return stop;
  }
  function chordsTab(el) {
    const lessonOf = n => L.find(l => !l.song && l.steps.some(s => s.chord === n));
    el.innerHTML = `<p class="mut" style="max-width:70ch">Усі акорди з уроків. Форми й пальці взято з ${U.srcLinks(SRC, ['ubi'])}. На схемі товста струна внизу, як у всіх уроках.</p><div class="grid">${Object.keys(CH).map(n => `<div class="card chordcard"><div class="row"><span class="disp">${n}</span><span class="grow"></span><button data-p="${n}">▶ Акорд</button><button data-s="${n}">▶ По струнах</button></div><div class="board">${A.board(Steps.shape(n), null, true)}</div>
<ul class="flist">${CH[n].map((f, i) => `<li><b>Струна ${6 - i}:</b> ${f < 0 ? 'не грати' : f === 0 ? 'відкрита' : 'лад ' + f + ', ' + Steps.FING[window.Course.FG[n][i]] + ' палець'}</li>`).join('')}</ul>${lessonOf(n) ? `<button data-l="${lessonOf(n).id}" class="ghost">Урок з цим акордом →</button>` : ''}</div>`).join('')}</div>`;
    el.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => E.strumChord(b.dataset.p); });
    el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => E.playNotes(Steps.shape(b.dataset.s), 0.5); });
    el.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => U.go('lesson', b.dataset.l); });
  }
  U.bandTab = bandTab;
  function bandTab(el) {
    const B = window.Band;
    el.innerHTML = `<div class="card"><p class="mut">Барабани й бас грає програма. Ти граєш акорди. Почни повільно.</p><div class="row"><label>Акорди <select id="bs">${B.SEQ.map((q, i) => `<option value="${i}">${q.join(' – ')}</option>`).join('')}</select></label>
<label>Стиль <select id="bst">${Object.entries(B.STYLE).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label></div></div><div id="bw" style="margin-top:14px"></div>`;
    let clean = null;
    const mk = () => { if (clean) clean(); const seq = B.SEQ[+$('bs').value]; clean = bandBox($('bw'), seq, () => $('bst').value); };
    $('bs').onchange = mk; mk();
    return () => clean && clean();
  }
  function bandBox(el, seq, style) {
    const B = window.Band; let pl = null, timer = 0;
    el.innerHTML = `<div class="grid"><div class="card" style="text-align:center"><div class="bigchord" id="bc">${seq[0]}</div><p class="mut" id="nx">далі ${seq[1 % seq.length]}</p><p class="mut" id="cnt"></p></div><div class="board" id="brd">${A.board(Steps.shape(seq[0]), null, true)}</div></div>
<div class="row" style="margin-top:14px"><button id="go" class="main big">▶ Грати</button><label class="row">Темп <input type="range" id="tp" min="50" max="140" value="70"> <b id="tv">70</b></label></div>`;
    $('tp').oninput = () => { $('tv').textContent = $('tp').value; };
    const stop = () => { clearInterval(timer); if (pl) pl.stop(); pl = null; if ($('go')) $('go').textContent = '▶ Грати'; };
    $('go').onclick = () => {
      if (pl) return stop();
      const ac = E.audio, bpm = +$('tp').value, e8 = 60 / bpm / 2; pl = B.player(ac, 0.7); let n = 0, next = ac.currentTime + 0.15; $('go').textContent = '■ Зупинити';
      timer = setInterval(() => {
        while (next < ac.currentTime + 0.2) {
          const a = B.at(n, seq, style()); a.play.forEach(x => pl.hit(x, next, a.chord)); const at = n, when = next;
          setTimeout(() => { if (!$('bc')) return; if (at < 8) { $('cnt').textContent = a.count ? 'Рахунок: ' + a.count : ''; return; } if (a.e === 0) { $('bc').textContent = a.chord; $('nx').textContent = 'далі ' + a.next; $('brd').innerHTML = A.board(Steps.shape(a.chord), null, true); $('cnt').textContent = 'Такт ' + (a.bar + 1); } }, Math.max(0, (when - ac.currentTime) * 1000 + st.lat));
          n++; next += e8;
        }
      }, 50);
    };
    return stop;
  }
  window.Screens = { plan, nextLesson, byId, player };
})();
