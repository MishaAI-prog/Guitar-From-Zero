// Один крок уроку. Правило: зараховуємо лише те, що програма справді почула.
// Чого не чути (руки, постава, напрямок руки) - людина перевіряє сама, і це позначено чесно.
// Результат кроку: 'ok' - перевірено слухом, 'self' - пройдено без перевірки, 'read' - прочитано / перевірено собою.
(function () {
  const C = window.Core, S = window.Song, A = window.Art, R = window.Review, E = window.Ear, St = window.Store, st = St.st, U = window.UI;
  const { CH, FG } = window.Course, $ = U.$;
  const FING = ['', 'вказівний', 'середній', 'безіменний', 'мізинець'];
  const shape = n => CH[n].map((f, i) => [6 - i, f, FG[n][i]]).filter(x => x[1] >= 0);
  const desc = ([s, f, p]) => `струна ${s}, ` + (f ? `лад ${f}${p ? ', ' + FING[p] + ' палець' : ''}` : 'відкрита');
  const kindOf = s => s.tuner ? 'tuner' : s.notes ? 'notes' : s.blind ? 'blind' : s.quick ? 'quick' : s.strum ? 'strum' : s.rhythm ? 'rhythm' : s.pattern ? 'pattern' : s.band ? 'band' : 'read';
  const practical = s => kindOf(s) !== 'read' && kindOf(s) !== 'band';
  const MIRROR = { sit: 'sit', lap: 'sit', thumb: 'thumb', press: 'press', pick: 'pick' };

  // Помилка гри (почув не те): урок рахує помилки для зірок.
  const miss = () => document.dispatchEvent(new Event('gfz-miss'));
  const fbHtml = '<div id="fb" class="fb mut" aria-live="polite"></div>';
  function say(t, c) { const f = $('fb'); if (f) { f.innerHTML = t; f.className = 'fb ' + (c || ''); } }
  // Коротко, одним рядком: велика кнопка «Увімкнути слух» і так є вгорі, тут лише нагадування.
  const micNote = () => E.on ? '' : '<p class="micS">🎧 Слух вимкнено, тож я не перевіряю. <button class="link cmic">Увімкнути</button></p>';
  document.addEventListener('click', e => { if (e.target.closest('.cmic')) E.start(); });

  // Спільний низ кроку: «пройти без перевірки» є завжди, але чесно позначається.
  function selfBtn(onPass, label) {
    return { html: `<button id="selfB" class="ghost b2"><b>${label || 'Пройти без перевірки'}</b><small>позначу, що слухом не перевірено</small></button>`, bind() { const b = $('selfB'); if (b) b.onclick = () => onPass('self'); } };
  }

  // ---------- читання ----------
  function read(el, s, o) {
    const [an, aa] = (s.art || '').split(':'), art = an && A.ART[an] ? A.ART[an](aa) : '';
    const mirror = an === 'self' ? MIRROR[aa] : MIRROR[an]; // self:x - без малюнка (він був у кроці перед цим), але з камерою
    el.innerHTML = `<p class="say">${s.text}</p><div class="${art && s.check ? 'rdg' : ''}">${art ? `<div class="pic">${art}</div>` : ''}
${s.check ? `<div><h3 style="margin-top:0">Перевір себе</h3><p class="eyes">Цього я не бачу. Подивись у дзеркало або увімкни камеру й чесно постав галочки.</p><div class="checks">${s.check.map((t, i) => `<label class="chk"><input type="checkbox" id="ck${i}"> ${t}</label>`).join('')}</div>${mirror ? '<button id="mirB" class="b2"><b>Подивитися на себе в камеру</b><small>відео лишається тільки на екрані</small></button><div id="mirW"></div>' : ''}</div>` : ''}</div>`;
    let mclean = null;
    const ready = () => !s.check || s.check.every((_, i) => $('ck' + i).checked);
    o.gate(ready(), s.check ? 'Постав усі галочки, і кнопка «Далі» відкриється' : '');
    el.querySelectorAll('.chk input').forEach(x => { x.onchange = () => o.gate(ready(), 'Постав усі галочки, і кнопка «Далі» відкриється'); });
    o.onNext = () => o.pass('read');
    if ($('mirB')) $('mirB').onclick = () => { if (mclean) return; $('mirB').hidden = true; mclean = window.Mirror.mount({ el: $('mirW'), art: A.ART, say: t => U.toast(t), view: mirror }); };
    return () => { if (mclean) mclean(); };
  }

  // ---------- ноти по одній ----------
  function notes(el, s, o) {
    const list = s.notes, chord = !!s.chord;
    let i = 0, err = 0, playing = false;
    el.innerHTML = `<p class="say">${s.text}</p>${micNote()}<div id="hud"></div>${fbHtml}
<div class="row"><button id="demo" class="b2"><b>▶ Послухати зразок</b><small>як має звучати (пробіл)</small></button><button id="slow" class="b2"><b>🐢 Повільно</b><small>зразок удвічі повільніше</small></button><button id="bigB" class="b2"><b>⛶ Великий екран</b><small>лише нота, читати здалеку</small></button><button id="recB" class="b2"><b>● Записати себе</b><small>6 секунд, потім почуєш</small></button><button id="again" class="b2"><b>↺ Спочатку</b><small>з першої ноти</small></button><span class="grow"></span>${selfBtn(o.pass).html}</div>
<div class="vis"><div class="board" id="brd"></div><div class="scroll card" id="tb"></div></div>
<details class="card legend" style="margin-top:14px"${st.legendSeen ? '' : ' open'}><summary><b>Що значать цифри</b></summary><ul>
<li><b>Внизу (табулатура):</b> кожна лінія - струна, літера ліворуч каже яка (<b>e</b> - найтонша, струна 1). Число на лінії - <b>лад</b>: <b>0</b> - відкрита струна, нічого не притискай; <b>1</b> - притисни струну біля 1-го ладу; <b>3</b> - біля 3-го. Читай зліва направо, жовтим - нота, яку граєш зараз.</li>
<li><b>На грифі:</b> числа під грифом - номери ладів (лад - місце між металевими планками). Число в кружечку - яким пальцем притискати: 1 вказівний, 2 середній, 3 безіменний, 4 мізинець. <b>0</b> у кружечку - відкрита струна.</li>
<li><b>Ліворуч на грифі:</b> номер і назва струни (1 E - найтонша, 6 E - найтовща).</li></ul></details>`;
    el.querySelector('.legend').ontoggle = e => { if (!e.target.open && !st.legendSeen) { st.legendSeen = true; St.save(); } };
    selfBtn(o.pass).bind();
    function paint(hl) {
      const c = list[i];
      const m = c && C.midiAt(c[0], c[1]);
      $('hud').innerHTML = (c ? `<div class="hud" style="--k:var(--c${c[0]})"><div><small>Зіграй ноту</small><div class="num">${C.nameOf(m)}</div><div class="nm">${C.fullName(m).match(/\((.*)\)/)[1]}</div></div>
<dl>${s.pima ? `<div><dt>Права рука</dt><dd>${{ 3: 'i', 2: 'm', 1: 'a' }[c[0]] || 'p'}</dd></div>` : ''}<div><dt>Струна</dt><dd>${c[0]}</dd></div><div><dt>Лад</dt><dd>${c[1] || 'відкрита'}</dd></div><div><dt>Палець</dt><dd>${c[1] ? FING[c[2]] || 'будь-який' : 'не тисни'}</dd></div><div><dt>Я чую</dt><dd id="hear">—</dd></div></dl></div>` : '<div class="hud" style="--k:var(--c4)"><div class="num">✓</div><div class="nm">Усе зіграно</div></div>')
        + `<div class="dots">${list.map((x, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join('')}</div>`;
      $('brd').innerHTML = A.board(list, hl || c || null, chord);
      const from = Math.max(0, Math.min(i - 4, list.length - 14)), part = list.slice(from, from + 14);
      $('tb').innerHTML = A.tab(part, i - from) + (s.staff ? A.staff(part, i - from) : '');
    }
    function finish() {
      E.listen(null); paint();
      const lim = R.limit(list.length);
      if (err <= lim) { say(`Готово! Помилок: ${err}.`, 'ok'); if (!st.legendSeen) { st.legendSeen = true; St.save(); } o.pass('ok'); }
      else { say(`Помилок ${err}, а можна не більше ${lim}. Зіграй ще раз повільніше: краще повільно й правильно.`, 'bad'); failed(el); }
    }
    function listen() {
      E.listen({
        expect: () => i < list.length ? C.midiAt(list[i][0], list[i][1]) : null, legato: s.legato,
        onNote(mid, near, n) {
          if (playing || i >= list.length) return false;
          const [sv, fv] = list[i], r = C.judge(mid, sv, fv);
          if ($('hear')) $('hear').textContent = C.nameOf(near);
          const key = sv + '-' + fv, v = st.notes[key] = st.notes[key] || [0, 0];
          if (r.ok && n >= 4) { v[0]++; i++; if (i >= list.length) finish(); else { say(r.text + ' Далі: ' + desc(list[i]) + '.', 'ok'); paint(); E.cue('ok'); E.hint(C.midiAt(list[i][0], list[i][1]), 0.15); } return true; }
          if (!r.ok && n >= 8) { v[1]++; err++; say(r.text, 'bad'); E.cue('bad'); miss(); return true; }
          return false;
        },
        onUnsure() { say('Не впевнений, що чую: звучить кілька струн або шум. Заглуши зайві струни й зіграй одну. Помилкою це не рахую.', 'mut'); },
        onRing() { say('Чую попередню струну: вона ще дзвенить. Помилкою не рахую. Порада: торкнись її ребром долоні або вільним пальцем, щоб заглушити. Далі: ' + desc(list[i]) + '.', 'mut'); }
      });
    }
    const demo = gap => { playing = true; E.playNotes(list.slice(i).length ? list.slice(i) : list, gap, k => { if (k < 0) { playing = false; paint(); } else $('brd').innerHTML = A.board(list, (list.slice(i).length ? list.slice(i) : list)[k], chord); }); };
    $('demo').onclick = () => demo(0.75);
    $('slow').onclick = () => demo(1.5);
    // Великий екран: ховаємо гриф і табулатуру, нота, струна й лад великі (читати з 2-3 м). Запам'ятовується.
    const big = () => { el.classList.toggle('bighud', !!st.bigHud); $('bigB').firstElementChild.textContent = st.bigHud ? '⛶ Звичайний екран' : '⛶ Великий екран'; };
    $('bigB').onclick = () => { st.bigHud = !st.bigHud; St.save(); big(); };
    big();
    $('again').onclick = () => { E.quiet(); i = 0; err = 0; playing = false; paint(); say('Спочатку. Грай: ' + desc(list[0]) + '.', 'mut'); listen(); };
    $('recB').onclick = async () => {
      if (!E.on) return say('Спершу увімкни слух.', 'bad');
      const b = $('recB'); b.disabled = true; b.firstElementChild.textContent = '● Записую 6 секунд…'; E.listen(null);
      try { const blob = await E.recSelf(6), a = new Audio(URL.createObjectURL(blob)); E.mute(7); say('Ось як ти зіграв. Порівняй зі зразком.', 'mut'); a.onended = () => { URL.revokeObjectURL(a.src); E.mute(0.3); }; a.play(); }
      catch (e) { say(e.message, 'bad'); }
      if ($('recB')) { b.disabled = false; b.firstElementChild.textContent = '● Записати себе'; listen(); }
    };
    o.keys = { ' ': () => $('demo').click() };
    paint(); say(E.on ? 'Грай: ' + desc(list[0]) + '.' : 'Можеш послухати зразок. Щоб я перевірив, увімкни слух.', 'mut'); listen();
    o.gate(false, 'Зіграй усі ноти, і кнопка «Далі» відкриється');
    return () => E.listen(null);
  }

  // ---------- удари акордами ----------
  function strum(el, s, o) {
    const list = s.strum; let i = 0, err = 0;
    el.innerHTML = `<p class="say">${s.text}</p>${micNote()}
<div class="grid"><div class="card" style="text-align:center"><p class="eyebrow">Удар по акорду</p><div class="bigchord" id="bc"></div><p class="mut" id="nx"></p><div class="dots" id="dt" style="justify-content:center"></div></div><div class="board" id="brd"></div></div>${fbHtml}
<div class="row"><button id="demo" class="b2"><b>▶ Послухати акорд</b><small>як має звучати (пробіл)</small></button><button id="again" class="b2"><b>↺ Спочатку</b><small>з першого акорду</small></button><span class="grow"></span>${selfBtn(o.pass).html}</div>
<p class="unsure">Грай один удар і дай акорду звучати. Я слухаю ноти акорду. Якщо якась струна глуха, скажу.</p>`;
    selfBtn(o.pass).bind();
    function paint() {
      const n = list[Math.min(i, list.length - 1)];
      $('bc').textContent = i < list.length ? n : '✓';
      $('nx').textContent = i + 1 < list.length ? 'далі ' + list[i + 1] : i < list.length ? 'останній' : 'усе';
      $('dt').innerHTML = list.map((x, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join('');
      $('brd').innerHTML = A.board(shape(n), null, true);
    }
    function listen() {
      E.listen({ onChord(v) {
        if (i >= list.length) return;
        const r = S.judgeChord(v, list[i]);
        if (r.ok) { i++; paint(); if (i < list.length) E.cue('ok'); if (i >= list.length) { E.listen(null); const lim = R.limit(list.length); if (err <= lim) { say(`Готово! Помилок: ${err}.`, 'ok'); o.pass('ok'); } else { say(`Помилок ${err}, а можна не більше ${lim}. Ще раз, повільніше.`, 'bad'); failed(el); } } else say(r.text + ' Далі ' + list[i] + '.', 'ok'); }
        else { err++; say(r.text, 'bad'); E.cue('bad'); miss(); }
      } });
    }
    $('demo').onclick = () => E.strumChord(list[Math.min(i, list.length - 1)]);
    $('again').onclick = () => { i = 0; err = 0; paint(); say('Спочатку: ' + list[0] + '.', 'mut'); listen(); };
    o.keys = { ' ': () => $('demo').click() };
    paint(); say(E.on ? 'Грай ' + list[0] + '.' : 'Щоб я перевірив, увімкни слух.', 'mut'); listen();
    o.gate(false, 'Зіграй усі акорди, і кнопка «Далі» відкриється');
    return () => E.listen(null);
  }

  // ---------- акорди на час (повторення) ----------
  // Видно лише назву. На кожен акорд є кілька секунд (st.quickT). Встиг - рахуємо «вчасно»; не встиг - показуємо схему, грай далі.
  // Усі вчасно - наступного разу на секунду менше (до 2 с); менше половини вчасно - на секунду більше (до 10 с).
  function quick(el, s, o) {
    const list = s.quick; let i = 0, onTime = 0, t0 = 0, hint = false, timer = 0, run = false;
    const T = () => st.quickT || 6;
    el.innerHTML = `<p class="say">${s.text}</p>${micNote()}
<div class="grid"><div class="card" style="text-align:center"><p class="eyebrow">Грай акорд</p><div class="bigchord" id="bc">?</div>
<div class="qbar"><i id="qb"></i></div><p class="mut" id="nx">${U.nw(list.length, 'chord')} · на кожен ${T()} с</p><div class="dots" id="dt" style="justify-content:center"></div></div>
<div class="board" id="brd" hidden></div></div>${fbHtml}
<div class="row"><button id="go" class="main big">Старт</button><button id="hint" class="b2" disabled><b>Підказка</b><small>показати схему</small></button><span class="grow"></span>${selfBtn(o.pass).html}</div>`;
    selfBtn(o.pass).bind();
    const dots = () => { $('dt').innerHTML = list.map((x, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join(''); };
    const showHint = () => { hint = true; $('brd').hidden = false; $('brd').innerHTML = A.board(shape(list[i]), null, true); };
    const stop = () => { run = false; clearInterval(timer); E.listen(null); if ($('go')) $('go').disabled = false; if ($('hint')) $('hint').disabled = true; };
    function next() {
      if (i >= list.length) return end();
      hint = false; t0 = performance.now(); $('brd').hidden = true; $('bc').textContent = list[i]; $('nx').textContent = `${i + 1} з ${list.length}`; dots();
    }
    function end() {
      stop(); $('bc').textContent = '✓'; $('qb').style.width = '0'; dots();
      const n = list.length, need = n - R.limit(n), t = T(); let ch = '';
      if (onTime === n && t > 2) { st.quickT = t - 1; ch = ` Наступного разу дам менше часу: ${t - 1} с.`; }
      else if (onTime < n / 2 && t < 10) { st.quickT = t + 1; ch = ` Наступного разу дам більше часу: ${t + 1} с.`; }
      St.log({ k: 'quick', on: onTime, n, T: t });
      if (onTime >= need) { say(`Вчасно ${onTime} з ${n}.${ch}`, 'ok'); o.pass('ok'); }
      else say(`Вчасно ${onTime} з ${n}, треба ${need}.${ch} Натисни «Старт» ще раз: з кожним разом руки пам'ятають краще.`, 'bad');
      $('go').textContent = 'Ще раз';
      if (onTime < need) failed(el);
    }
    $('go').onclick = () => {
      if (!E.on) return say('Спершу увімкни слух угорі.', 'bad');
      i = 0; onTime = 0; run = true; $('go').disabled = true; $('hint').disabled = false; say('', 'mut'); next();
      timer = setInterval(() => {
        if (!run || !$('qb')) return;
        const left = Math.max(0, 1 - (performance.now() - t0) / 1000 / T());
        $('qb').style.width = (left * 100) + '%'; $('qb').classList.toggle('late', left < 0.3);
        if (left === 0 && !hint) { showHint(); say('Час минув. Ось схема: постав пальці й зіграй.', 'mut'); }
      }, 100);
      E.listen({ onChord(v) {
        if (!run || i >= list.length) return;
        const r = S.judgeChord(v, list[i]);
        if (r.ok) { const ok = !hint && (performance.now() - t0) / 1000 <= T(); if (ok) onTime++; E.cue('ok'); say(ok ? 'Вчасно!' : 'Правильно, але не вчасно.', ok ? 'ok' : 'mut'); i++; next(); }
        else { say(r.text, 'bad'); miss(); }
      } });
    };
    $('hint').onclick = () => { if (run) showHint(); };
    dots(); say(E.on ? 'Натисни «Старт», коли будеш готовий.' : 'Щоб я перевірив, увімкни слух.', 'mut');
    o.gate(false, 'Зіграй акорди вчасно, і кнопка «Далі» відкриється');
    return stop;
  }

  // ---------- наосліп ----------
  // s.blind: набір місць [струна, лад], s.n: скільки разів. Гриф і табулатуру сховано: видно лише «струна, лад».
  // Чи людина справді не дивиться, я не бачу; рахую лише те, що почув, і чи встиг за відведений час (st.blindT[s.bk]).
  function blind(el, s, o) {
    const pool = s.blind, n = s.n || 10, key = s.bk || 'x', OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
    let list = [], i = 0, onTime = 0, err = 0, t0 = 0, hint = false, timer = 0, run = false, rings = 0;
    const T = () => s.T || (st.blindT || {})[key] || s.t0 || 5; // s.t0 - скільки дати вперше (далі підлаштовую) // s.T - сталий час (виклик тижня: однаково для мене й друга)
    const mark = (c, ok) => { const k = c[0] + '-' + c[1], v = st.notes[k] = st.notes[k] || [0, 0]; v[ok ? 0 : 1]++; };
    const make = () => { const a = []; while (a.length < n) { const c = pool[Math.floor(Math.random() * pool.length)]; const p = a[a.length - 1]; if (pool.length > 1 && p && p[0] === c[0] && p[1] === c[1]) continue; a.push(c); } return a; };
    // Струна й лад виглядають по-різному, щоб не плутати: струна - кольоровий блок з малюнком шести струн, лад - блок з рамкою.
    const lines = st_ => `<svg viewBox="0 0 120 62" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map(k => `<line x1="4" x2="116" y1="${k * 10 - 4}" y2="${k * 10 - 4}" stroke="#111" stroke-opacity="${k === st_ ? 1 : 0.3}" stroke-width="${k === st_ ? 7 : 1.5}" stroke-linecap="round"/>`).join('')}</svg>`;
    const big = c => `<span class="bs" style="--c:${A.SC[c[0]]}"><small>струна</small>${c[0]}${lines(c[0])}</span><span class="bf"><small>лад</small>${c[1]}<em>${c[1] ? 'притисни' : 'не притискай'}</em></span>`;
    el.innerHTML = `<p class="say">${s.text}</p>${micNote()}
<div class="grid"><div class="card" style="text-align:center"><p class="eyebrow">Не дивись на гриф: дивись сюди</p><div class="bigchord blindT" id="bc">?</div><p class="mut" id="bn">&nbsp;</p>
<div class="qbar"><i id="qb"></i></div><p class="mut" id="nx">${U.nw(n, 'time')} · на кожен ${T()} с</p><div class="dots" id="dt" style="justify-content:center"></div></div>
<div class="board" id="brd" hidden></div></div>${fbHtml}
<div class="row"><button id="go" class="main big">Старт</button><button id="hint" class="b2" disabled><b>Підказка</b><small>показати на грифі</small></button><span class="grow"></span>${selfBtn(o.pass).html}</div>
<p class="unsure">Я не бачу, чи ти дивишся на руки. Це чесна гра з собою: можна навіть заплющити очі.</p>`;
    selfBtn(o.pass).bind();
    const dots = () => { $('dt').innerHTML = list.map((x, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join(''); };
    const showHint = () => { hint = true; $('brd').hidden = false; $('brd').innerHTML = A.board([list[i]], list[i], false); };
    const stop = () => { run = false; clearInterval(timer); E.listen(null); if ($('go')) $('go').disabled = false; if ($('hint')) $('hint').disabled = true; };
    function next() {
      if (i >= list.length) return end();
      const c = list[i]; hint = false; t0 = performance.now(); $('brd').hidden = true;
      $('bc').innerHTML = big(c); $('bn').textContent = (c[1] ? '' : 'відкрита, ') + 'нота ' + C.nameOf(C.midiAt(c[0], c[1])); $('nx').textContent = `${i + 1} з ${list.length}`; dots();
    }
    function end() {
      stop(); $('bc').textContent = '✓'; $('bn').innerHTML = '&nbsp;'; $('qb').style.width = '0'; dots();
      const need = n - R.limit(n), t = T(); let ch = '';
      const setT = v => { st.blindT = { ...(st.blindT || {}), [key]: v }; St.save(); };
      // Менше часу - лише після спроби без промахів. Багато промахів чи мало вчасно - даю секунду назад.
      if (s.T) {} else if (onTime === n && !err && t > 2) { setT(t - 1); ch = ` Наступного разу дам менше часу: ${t - 1} с.`; }
      else if ((onTime < n / 2 || err >= 2) && t < 10) { setT(t + 1); ch = ` Наступного разу дам більше часу: ${t + 1} с, щоб грати точніше.`; }
      if (rings >= 3) ch += ' Попередня струна часто ще дзвеніла: глуши її ребром долоні, коли переходиш на іншу.';
      St.log({ k: 'blind', bk: key, on: onTime, n, err, T: t });
      if (s.onEnd) s.onEnd(onTime, n, err);
      // З промахами не зараховую: треба влучити без жодної чужої струни чи ладу.
      if (onTime >= need && !err) { say(`Вчасно ${onTime} з ${n}, без промахів.${ch}`, 'ok'); o.pass('ok'); }
      else if (onTime >= need) say(`Вчасно ${onTime} з ${n}, але промахів ${err}. Зараховую лише без промахів. Натисни «Ще раз» і грай повільніше: краще трохи не встигнути, ніж зачепити не те.${ch}`, 'bad');
      else say(`Вчасно ${onTime} з ${n}, треба ${need}.${ch} Натисни «Ще раз»: точність спершу, швидкість прийде.`, 'bad');
      $('go').textContent = 'Ще раз';
      if (onTime < need || err) failed(el);
    }
    $('go').onclick = () => {
      if (!E.on) return say('Спершу увімкни слух угорі.', 'bad');
      list = make(); i = 0; onTime = 0; err = 0; rings = 0; run = true; $('go').disabled = true; $('hint').disabled = false; say('', 'mut'); next();
      timer = setInterval(() => {
        if (!run || !$('qb')) return;
        const left = Math.max(0, 1 - (performance.now() - t0) / 1000 / T());
        $('qb').style.width = (left * 100) + '%'; $('qb').classList.toggle('late', left < 0.3);
        if (left === 0 && !hint) { showHint(); say('Час минув. Ось де це на грифі: подивись, зіграй і далі знову наосліп.', 'mut'); }
      }, 100);
      E.listen({
        expect: () => run && i < list.length ? C.midiAt(list[i][0], list[i][1]) : null,
        onNote(mid, near, cnt) {
          if (!run || i >= list.length) return false;
          const [sv, fv] = list[i], r = C.judge(mid, sv, fv);
          if (r.ok && cnt >= 4) { mark(list[i], true); const ok = !hint && (performance.now() - t0) / 1000 <= T(); if (ok) onTime++; E.cue('ok'); say(ok ? 'Влучив!' : 'Правильно, але не вчасно.', ok ? 'ok' : 'mut'); i++; next(); return true; }
          if (!r.ok && cnt >= 8) {
            const w = Object.keys(OPEN).find(k => OPEN[k] === near && +k !== sv);
            err++; mark(list[i], false); E.cue('bad'); miss();
            say(!fv && w ? `Це струна ${w}, а треба ${sv}: на ${Math.abs(w - sv)} ${w > sv ? 'тонше' : 'товще'}.` : r.text, 'bad');
            return true;
          }
          return false;
        },
        onUnsure() { say('Чую кілька струн одразу. Заглуши зайві й зачепи одну. Помилкою не рахую.', 'mut'); },
        onRing() { if (++rings === 1 || rings % 4 === 0) say('Чую попередню струну: вона ще дзвенить. Помилкою не рахую. Порада: торкнись її ребром долоні або вільним пальцем, щоб заглушити.', 'mut'); }
      });
    };
    $('hint').onclick = () => { if (run) showHint(); };
    say(E.on ? 'Натисни «Старт», відведи очі від грифа й грай те, що бачиш тут.' : 'Щоб я перевірив, увімкни слух.', 'mut');
    o.gate(false, 'Пройди вправу, і кнопка «Далі» відкриється');
    return stop;
  }

  // ---------- рівний ритм ----------
  const hpNote = '<p class="unsure">Метроном має звучати в навушниках. Якщо слухаєш через мікрофон ноутбука, надягни навушники, інакше я почую метроном замість гітари.</p>';
  // Спершу 4 клацання «слухай», потім удар на кожне клацання. Після кожного удару в його клітинці видно: вчасно, рано чи пізно.
  // Стала затримка (навушники, Bluetooth) не заважає: рахуємо, наскільки удари рівні між собою, а не відносно клацання.
  function rhythm(el, s, o) {
    // Для новачка: завжди 8 ударів; допуск залежить від темпу, пройти можна з 6 із 8.
    // Темп програма підбирає сама: починає дуже повільно; вийшло - наступного разу трохи швидше; дві невдачі поспіль - повільніше.
    const SPEEDS = sub2 => sub2 ? [35, 42, 50] : [40, 50, 60];
    const sub = s.rhythm, count = 8, NEED = 6; let run = null, bpm, q, beat, TOL, fails = 0;
    const lvl = () => (st.rhLvl || {})[sub] || 0, setLvl = v => { st.rhLvl = { ...(st.rhLvl || {}), [sub]: v }; St.save(); };
    const setSpeed = () => { bpm = SPEEDS(sub === 2)[lvl()]; q = 60 / bpm; beat = q / sub; TOL = Math.min(0.12, beat * 0.16); };
    setSpeed();
    const lab = k => sub === 2 ? (k % 2 ? 'і' : String(k / 2 + 1)) : String(k + 1);
    const cells = n => Array.from({ length: n }, (_, k) => `<i data-k="${k}"><b>${lab(k)}</b><small></small></i>`).join('');
    el.innerHTML = `<p class="say">${s.text}</p>${micNote()}<div class="card rh" style="text-align:center">
<ol class="rhHow"><li><b>Натисни «Старт»</b>.</li><li><b>Слухай</b> 4 клацання, поки не грай.</li><li><b>Грай</b>: один удар разом із кожним клацанням, ${U.nw(count, 'time')}.${sub === 2 ? ' Клацання йдуть удвічі частіше: рахуй «раз-і-два-і-три-і-чотири-і».' : ' Рахуй «раз-два-три-чотири».'} Клітинка, що світиться, показує, де ти.</li></ol>
<p class="eyebrow" style="margin:10px 0 4px">Слухай</p><div class="beats cnt" id="cnt">${[1, 2, 3, 4].map(n => `<i>${n}</i>`).join('')}</div>
<p class="eyebrow" style="margin:6px 0 4px">Грай</p><div class="beats rhB" id="bt">${cells(count)}</div>
<p class="mut" id="ph">Зелене - вчасно, жовте - рано чи пізно, червоне - удару не було.</p></div>${fbHtml}
<div class="row"><button id="go" class="main big">Старт</button><span class="grow"></span>${selfBtn(o.pass).html}</div>${hpNote}`;
    selfBtn(o.pass).bind();
    const lat = () => (st.lat || 0) / 1000;
    const stop = () => { if (run) { run.t.forEach(clearTimeout); run = null; } E.listen(null); $('go').disabled = false; };
    const lit = (id, k) => el.querySelectorAll(`#${id} i`).forEach((x, j) => x.classList.toggle('on', j === k));
    const mark = (k, cls, txt) => { const c = el.querySelector(`#bt i[data-k="${k}"]`); if (!c) return; c.classList.remove('ok', 'off', 'miss'); if (cls) c.classList.add(cls); c.querySelector('small').textContent = txt || ''; };
    $('go').onclick = () => {
      if (!E.on) return say('Спершу увімкни слух угорі: без нього я не почую удари.', 'bad');
      stop(); setSpeed(); for (let k = 0; k < count; k++) mark(k, '', '');
      const ac = E.audio, t0 = ac.currentTime + 0.3, hits = [], start = t0 + 4 * q, L = lat(); $('go').disabled = true; say('', 'mut');
      run = { t: [] };
      const at = (t, f) => run.t.push(setTimeout(f, Math.max(0, (t - ac.currentTime + L) * 1000))); // мітка світиться разом із клацанням у навушниках
      for (let k = 0; k < 4; k++) { E.click(t0 + k * q, k === 0); at(t0 + k * q, () => { $('ph').textContent = 'Слухай: ' + (k + 1) + (k === 3 ? ' … далі грай!' : ''); lit('cnt', k); }); }
      for (let k = 0; k < count; k++) { const t = start + k * beat; E.click(t, k % (4 * sub) === 0); at(t, () => { if (!$('ph')) return; lit('cnt', -1); $('ph').textContent = 'Грай! ' + (k + 1) + ' з ' + count; lit('bt', k); }); }
      // Удари до першого «Грай» (під час «Слухай») не рахуємо.
      E.listen({ onHit: t => { const h = t - L; if (h > start - beat / 2 && h < start + count * beat) { hits.push(h); const i = Math.round((h - start) / beat); mark(i, 'hit', '•'); } } });
      at(start + count * beat + 0.5, () => {
        stop(); lit('bt', -1);
        // по клітинках: найближчий удар до кожного клацання, відносно середнього зсуву (затримку не рахуємо)
        const best = {}; hits.forEach(h => { const i = Math.round((h - start) / beat), d = h - start - i * beat; if (i >= 0 && i < count && (best[i] === undefined || Math.abs(d) < Math.abs(best[i]))) best[i] = d; });
        const v = Object.values(best), med = v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0, late = [], early = [], miss = [];
        for (let k = 0; k < count; k++) { if (best[k] === undefined) { mark(k, 'miss', '—'); miss.push(k + 1); continue; } const d = best[k] - med; if (Math.abs(d) <= TOL) mark(k, 'ok', '✓'); else if (d < 0) { mark(k, 'off', 'рано'); early.push(k + 1); } else { mark(k, 'off', 'пізно'); late.push(k + 1); } }
        const extra = hits.length - v.length, ok = count - miss.length - early.length - late.length, r = { ok: ok >= NEED }, tips = [];
        if (early.length >= 2 && early.length >= late.length) tips.push('Здебільшого поспішаєш: дочекайся клацання.');
        else if (late.length >= 2) tips.push('Здебільшого запізнюєшся: бий разом із клацанням, а не після нього.');
        if (miss.length >= 2) tips.push('Деяких ударів я не почув: бий трохи сильніше.');
        if (extra > 1) tips.push('Були зайві удари: один удар на одне клацання.');
        St.log({ k: 'rhythm', sub, ok: ok, n: count, bpm });
        let sp = '';
        if (r.ok) { fails = 0; if (lvl() < 2) { setLvl(lvl() + 1); sp = ' Наступного разу трохи пришвидшимо.'; } }
        else if (++fails >= 2 && lvl() > 0) { fails = 0; setLvl(lvl() - 1); sp = ' Трохи сповільнюю.'; }
        say(r.ok ? `Рівно! Вчасно ${ok} з ${count}.${sp}` : `Вчасно ${ok} з ${count}, треба ${NEED}. ${tips.slice(0, 2).join(' ')}${sp} Не страшно: натисни «Старт» ще раз, це вправа на кілька спроб.`, r.ok ? 'ok' : 'bad');
        $('ph').textContent = r.ok ? 'Вийшло!' : 'Ще раз - і буде краще.';
        if (r.ok) o.pass('ok'); else { miss(); failed(el); }
      });
    };
    say(E.on ? 'Натисни «Старт».' : 'Щоб я перевірив, увімкни слух угорі.', 'mut');
    o.gate(false, 'Зіграй рівно, і кнопка «Далі» відкриється');
    return stop;
  }

  // ---------- бій за схемою ----------
  function pattern(el, s, o, tempo = 70) {
    const want = s.pattern, names = s.names, slot = 60 / tempo / 2; let run = null;
    el.innerHTML = `<p class="say">${s.text}</p>${micNote()}<div class="card" style="text-align:center"><p class="eyebrow">Темп ${tempo} · 8 долей · рахуй «раз-і-два-і…»</p>
<div class="beats" id="bt">${names.map((n, k) => `<i class="${n ? '' : 'rest'}">${n || '·'}</i>`).join('')}</div><p class="mut" id="ph">Натисни «Послухати» або «Старт».</p></div>${fbHtml}
<div class="row"><button id="demo" class="b2"><b>▶ Послухати бій</b><small>на акорді Em</small></button><button id="go" class="main big">Старт</button><span class="grow"></span>${selfBtn(o.pass).html}</div>
<p class="unsure">Я чую, коли ти б'єш, але не чую, вниз чи вгору рухається рука. За напрямком стеж сам.</p>${hpNote}`;
    selfBtn(o.pass).bind();
    const light = k => el.querySelectorAll('#bt i').forEach((x, j) => x.classList.toggle('on', j === k));
    const stop = () => { if (run) { run.forEach(clearTimeout); run = null; } E.listen(null); light(-1); if ($('go')) $('go').disabled = false; };
    function bar(t0, playIt) {
      for (let k = 0; k < 8; k++) {
        const t = t0 + k * slot; if (k % 2 === 0) E.click(t, k === 0);
        if (playIt && want.includes(k)) E.strumChord('Em', t);
        run.push(setTimeout(() => light(k), (t - E.now) * 1000));
      }
    }
    $('demo').onclick = () => { stop(); run = []; const t0 = E.audio.currentTime + 0.2; bar(t0, true); run.push(setTimeout(stop, (8 * slot + 0.5) * 1000)); };
    $('go').onclick = () => {
      if (!E.on) return say('Спершу увімкни слух: без нього я не почую удари.', 'bad');
      stop(); run = []; $('go').disabled = true; const ac = E.audio, t0 = ac.currentTime + 0.3, start = t0 + 8 * slot, hits = [];
      for (let k = 0; k < 4; k++) { E.click(t0 + k * 2 * slot, k === 0); run.push(setTimeout(() => { $('ph').textContent = 'Рахуй: ' + (k + 1); }, (0.3 + k * 2 * slot) * 1000)); }
      run.push(setTimeout(() => { if ($('ph')) $('ph').textContent = 'Грай!'; }, (start - ac.currentTime) * 1000));
      bar(start, false);
      E.listen({ onHit: t => { if (t > start - slot / 2) hits.push(t); } });
      run.push(setTimeout(() => {
        const r = C.patternReport(hits, start, slot, want); stop();
        if (!r.ok) miss(); say(r.text, r.ok ? 'ok' : 'bad'); $('ph').textContent = r.ok ? 'Вийшло!' : 'Натисни «Старт» ще раз.';
        if (r.ok) o.pass('ok');
      }, (start + 8 * slot + 0.5 - ac.currentTime) * 1000));
    };
    o.keys = { ' ': () => $('demo').click() };
    say(E.on ? 'Спершу послухай, потім «Старт».' : 'Щоб я перевірив, увімкни слух.', 'mut');
    o.gate(false, 'Зіграй бій, і кнопка «Далі» відкриється');
    return stop;
  }

  // ---------- гра з гуртом (самооцінка) ----------
  function band(el, s, o) {
    const seq = s.band; let pl = null, timer = 0, n = 0, rounds = 0;
    el.innerHTML = `<p class="say">${s.text}</p>
<div class="grid"><div class="card" style="text-align:center"><p class="eyebrow">Зараз</p><div class="bigchord" id="bc">${seq[0]}</div><p class="mut" id="nx">далі ${seq[1 % seq.length]}</p><p class="mut" id="cnt"></p></div><div class="board" id="brd">${A.board(shape(seq[0]), null, true)}</div></div>
<div class="row" style="margin-top:14px"><button id="go" class="main big">▶ Грати з гуртом</button><label class="row">Темп <input type="range" id="tp" min="50" max="110" value="64"> <b id="tv">64</b></label></div>
<div class="note" id="ask" hidden><b>Як вийшло?</b> Під барабани я не можу надійно почути гітару, тому тут оцінюєш ти.<div class="row" style="margin-top:10px"><button id="yes" class="main">Грав без зупинок</button><button id="no">Ще збиваюсь</button></div></div>`;
    $('tp').oninput = () => { $('tv').textContent = $('tp').value; };
    const stopB = () => { clearInterval(timer); timer = 0; if (pl) pl.stop(); pl = null; E.mute(0.4); if ($('go')) $('go').textContent = '▶ Грати з гуртом'; };
    $('go').onclick = () => {
      if (pl) return stopB();
      const ac = E.audio, B = window.Band, bpm = +$('tp').value, e8 = 60 / bpm / 2; pl = B.player(ac, 0.7); n = 0; rounds = 0;
      let next = ac.currentTime + 0.15; $('go').textContent = '■ Зупинити';
      timer = setInterval(() => {
        while (next < ac.currentTime + 0.2) {
          const a = B.at(n, seq, 'slow');
          a.play.forEach(x => pl.hit(x, next, a.chord));
          const at = n, when = next;
          setTimeout(() => {
            if (!$('bc')) return;
            if (at < 8) { $('cnt').textContent = a.count ? 'Рахунок: ' + a.count : ''; return; }
            if (a.e === 0) { $('bc').textContent = a.chord; $('nx').textContent = 'далі ' + a.next; $('brd').innerHTML = A.board(shape(a.chord), null, true); $('cnt').textContent = 'Такт ' + (a.bar + 1); if (a.bar > 0 && a.bar % seq.length === 0) { rounds++; if (rounds >= 2) $('ask').hidden = false; } }
          }, Math.max(0, (when - ac.currentTime) * 1000));
          n++; next += e8;
        }
      }, 50);
    };
    $('yes').onclick = () => { stopB(); o.pass('read'); };
    $('no').onclick = () => { U.toast('Зменш темп повзунком і спробуй ще. Повільно і рівно - це нормально.'); };
    o.gate(false, 'Зіграй з гуртом хоча б два кола, потім оціни себе');
    return stopB;
  }

  // ---------- тюнер (і як крок уроку, і як окрема сторінка) ----------
  function tuner(el, s, o) {
    const P = window.Pac; let cur = 6, lastAt = 0, vel = 0, pos = 0, raf = 0;
    const auto = () => st.tuneAuto;
    el.innerHTML = `${s && s.text ? `<p class="say">${s.text}</p>` : ''}${micNote()}
<div class="tun card"><div><div class="gauge"><svg viewBox="0 0 400 240" role="img" aria-label="Стрілка тюнера">
<path d="M40 210A160 160 0 0 1 360 210" fill="none" stroke="var(--s3)" stroke-width="22" stroke-linecap="round"/>
<path d="M188 50A160 160 0 0 1 212 50" fill="none" stroke="var(--ok)" stroke-width="22"/>
${[-50, -25, 0, 25, 50].map(c => { const a = (c * 1.4 - 90) * Math.PI / 180; return `<text x="${200 + 190 * Math.cos(a)}" y="${210 + 190 * Math.sin(a) + 5}" text-anchor="middle" font-size="14" fill="var(--m)">${c > 0 ? '+' + c : c}</text>`; }).join('')}
<g id="pin"><line x1="200" y1="210" x2="200" y2="62" stroke="var(--t)" stroke-width="5" stroke-linecap="round"/></g><circle cx="200" cy="210" r="12" fill="var(--t)"/></svg></div>
<div class="tnote" id="tn"></div><p style="text-align:center" class="mut" id="ct">зіграй відкриту струну</p>
<div class="strobe" id="sb" aria-hidden="true"><i></i></div>
<p class="mut small strobeT"><span>← біжить: занизько</span><span>стоїть: готово</span><span>зависоко: біжить →</span></p></div>
<div><p class="eyebrow">Яку струну налаштовуєш</p><div class="sbtn" id="ss"></div><div class="pic"><svg viewBox="1440 840 420 230" style="max-width:420px" role="img" aria-label="Головка гітари: який кілочок крутити">${P.draw(true)}</svg></div>
<p class="mut small" id="pegT"></p></div></div>${fbHtml}
<details class="guide card"${Object.keys(st.tuned).length ? '' : ' open'}><summary>Як користуватися тюнером</summary>
<p class="eyebrow">З чого почати</p>
<ol class="howto">
<li><div><b>Увімкни слух</b> угорі. Смикни струну: смужка гучності вгорі має рухатись. Не рухається - вибери UMC202HD у списку біля смужки або відкрий «Моя гітара → Підключення».</div></li>
<li><div><b>Залиш «Авто» увімкненим.</b> Смикни одну <b>відкриту</b> струну (нічого не притискай) і дай їй звучати, не глуши.</div></li>
<li><div><b>Читай підказку під тюнером</b> і крути <b>підсвічений кілочок</b> на малюнку: по чверті оберту, потім знову смикни струну.</div></li>
<li><div><b>Коли смужка стоїть і все зелене</b> - струна готова. Переходь до наступної. Почни з товстої (6) і йди до тонкої (1).</div></li>
</ol>
<p class="eyebrow">Що тут що</p>
<dl class="parts">
<dt>Велика буква</dt><dd>Нота, яка має звучати на цій струні: E, A, D, G, B, E.</dd>
<dt>Стрілка і центи</dt><dd>На скільки звук відрізняється. <b>0</b> - точно. <b>Мінус</b> - звук нижчий, струну треба натягнути. <b>Плюс</b> - вищий, треба послабити. 100 центів - це пів тону.</dd>
<dt>Смужка</dt><dd>Біжить вліво - занизько, вправо - зависоко. Чим далі від потрібної ноти, тим швидше. Стоїть і зелена - налаштовано (±3 центи).</dd>
<dt>Кнопки струн</dt><dd><b>«Авто»</b> - я сам визначаю, яку струну ти смикнув. Натиснеш струну - налаштовуєш тільки її. Зелена риска знизу - сьогодні вже налаштована.</dd>
<dt>Малюнок головки</dt><dd>Підсвічено кілочок, який треба крутити для цієї струни.</dd>
<dt>Підказка внизу</dt><dd>Що робити зараз: натягувати, послаблювати або «Готово». Якщо бачиш <b>«СТОП»</b> - нічого не крути: звук надто далекий, можливо, грає інша струна.</dd>
</dl>
<p class="mut small">Якщо підкрутив, а звук пішов не туди (став нижчим замість вищого), крути в інший бік. Сильно й швидко не крути: струна може порватися.</p>
</details>${o && o.pass ? '<div class="row"><span class="grow"></span><button id="selfB" class="ghost b2"><b>Налаштував іншим тюнером</b><small>позначу, що я цього не чув</small></button></div>' : ''}`;
    const tuned = () => st.tuned[St.day()] || {};
    function heads() {
      for (let k = 1; k <= 6; k++) { const e = $('pg' + k); if (e) { e.setAttribute('fill', k === cur ? `var(--c${k})` : 'url(#pM)'); } const l = $('st' + k); if (l) l.setAttribute('stroke', k === cur ? `var(--c${k})` : k > 3 ? '#d9cfb8' : '#f1f4f5'); }
      $('pegT').innerHTML = `Кілочок струни ${cur} підсвічено кольором. Крути потроху, по чверті оберту, і слухай.`;
    }
    const pick = k => { cur = k; strings(); heads(); $('tn').textContent = C.nameOf(C.OPEN[cur]); };
    const hello = () => say(auto() ? 'Смикни будь-яку відкриту струну і дай їй звучати. Я сам визначу, яка це струна.' : 'Зіграй відкриту струну ' + cur + '.', 'mut');
    function strings() {
      $('ss').innerHTML = `<button data-s="0" class="${auto() ? 'on' : ''}">Авто<small>сам визначу</small></button>` +
        [6, 5, 4, 3, 2, 1].map(k => `<button data-s="${k}" class="${k === cur ? (auto() ? 'cur' : 'on') : ''} ${tuned()[k] ? 'ok' : ''}">${C.nameOf(C.OPEN[k])}<small>струна ${k}</small></button>`).join('');
      $('ss').querySelectorAll('[data-s]').forEach(b => { b.onclick = () => {
        const k = +b.dataset.s; st.tuneAuto = !k; St.save(); // вибрав струну сам - «Авто» вимикається; натиснув «Авто» - вмикається
        pick(k || cur); reset(); hello();
      }; });
    }
    const reset = () => { $('pin').style.transform = 'rotate(0deg)'; $('ct').textContent = 'зіграй відкриту струну'; el.querySelector('.tun').classList.remove('hit'); vel = 0; };
    const setPin = c => { $('pin').style.transform = `rotate(${Math.max(-70, Math.min(70, c * 1.4))}deg)`; $('ct').textContent = Math.abs(c) > 300 ? 'дуже далеко' : (c > 0 ? '+' : '') + c + ' центів'; };
    // Смужка, що біжить: чим далі від потрібної ноти, тим швидше. Стоїть - налаштовано.
    function strobe() {
      const sb = $('sb'); if (!sb) return;
      const live = performance.now() - lastAt < 700; sb.classList.toggle('live', live);
      if (live) { pos += vel; sb.firstChild.style.transform = `translateX(${(pos % 40 + 40) % 40 - 40}px)`; }
      raf = requestAnimationFrame(strobe);
    }
    raf = requestAnimationFrame(strobe);
    let stale = !E.on; // напис «Увімкни слух» прибираємо, щойно слух запрацював
    E.listen({ expect: () => C.OPEN[cur], auto, onQuiet() { if (stale) { stale = false; hello(); } }, onTune(m, sAuto) {
      stale = false;
      if (auto() && sAuto && sAuto !== cur) pick(sAuto);
      // Товста струна іноді чутна на октаву вище. Для налаштування це та сама нота, центи ті самі.
      if (Math.abs(m - C.OPEN[cur] - 12) < 1.5) m -= 12;
      const a = C.tuneAdvice(m, cur); setPin(a.cents); el.querySelector('.tun').classList.toggle('hit', a.state === 'ok');
      lastAt = performance.now(); vel = a.state === 'ok' ? 0 : Math.max(-6, Math.min(6, a.cents * 0.12)) || 0;
      // Підказка, якщо, схоже, грає інша струна: тоді нічого не крутимо (лише коли струну вибрано вручну).
      const other = !auto() && [1, 2, 3, 4, 5, 6].find(k => k !== cur && (Math.abs(m - C.OPEN[k]) < 0.3 || Math.abs(m - 12 - C.OPEN[k]) < 0.3)); // товста струна буває чутна октавою вище
      if (a.state !== 'ok' && other && Math.abs(m - C.OPEN[cur]) > 1.5) return say(`Схоже, звучить струна ${other}, а вибрано струну ${cur}. Нічого не крути: вибери струну ${other} або натисни «Авто».`, 'bad');
      const rest = () => [6, 5, 4, 3, 2, 1].filter(k => !tuned()[k] && k !== cur);
      say((auto() ? `<b>Струна ${cur} (${C.nameOf(C.OPEN[cur])}).</b> ` : '') + a.text + (auto() && a.state === 'ok' && rest().length ? ` Ще лишилось: ${rest().map(k => 'струна ' + k).join(', ')}. Смикни наступну.` : ''), a.state === 'ok' ? 'ok' : 'bad');
      if (a.state === 'ok' && !tuned()[cur]) {
        (st.tuned[St.day()] = st.tuned[St.day()] || {})[cur] = 1; St.save(); strings();
        const left = [6, 5, 4, 3, 2, 1].filter(k => !tuned()[k]);
        if (!left.length) { say('Усі шість струн налаштовано! Можна грати.', 'ok'); if (o && o.pass) o.pass('ok'); }
        else if (!auto()) setTimeout(() => { if ($('ss') && tuned()[cur] && !auto()) { pick(left[0]); reset(); say('Тепер струна ' + cur + '.', 'mut'); } }, 1400);
      }
    } });
    const left = [6, 5, 4, 3, 2, 1].filter(k => !tuned()[k]); cur = left[0] || 6;
    pick(cur);
    if (E.on) hello(); else say('Увімкни слух угорі, щоб тюнер працював.', 'mut');
    if ($('selfB')) $('selfB').onclick = () => o.pass('self');
    if (o && o.gate) { o.gate(St.tunedToday(), 'Налаштуй усі 6 струн, і кнопка «Далі» відкриється'); if (St.tunedToday()) say('Сьогодні всі струни вже налаштовано. Можна перевірити ще раз або йти далі.', 'ok'); o.onNext = () => o.pass(St.tunedToday() ? 'ok' : 'self'); }
    return () => { cancelAnimationFrame(raf); E.listen(null); };
  }

  // o: { pass(result), gate(open, why), onNext, keys }
  function mount(el, s, o) {
    const k = kindOf(s);
    clearTimeout(el._repT); el._mnt = (el._mnt || 0) + 1;
    const r = ({ read, notes, blind, strum, quick, rhythm, pattern, band, tuner })[k](el, s, o);
    tidy(el); repBox(el);
    return r;
  }
  // Рідкі кнопки кроку (великий екран, записати себе, спочатку, пройти без перевірки) - під «⋯ Ще», щоб на виду було головне.
  // Кнопки переносимо разом з обробниками, тож крок працює як раніше.
  const RARE = ['bigB', 'recB', 'again', 'selfB'];
  function tidy(el) {
    const by = new Map();
    RARE.forEach(id => { const b = el.querySelector('#' + id); if (b && b.parentElement) { const p = b.parentElement; if (!by.has(p)) by.set(p, []); by.get(p).push(b); } });
    by.forEach((bs, p) => {
      const d = document.createElement('details'); d.className = 'more';
      d.innerHTML = '<summary class="b2"><b>⋯ Ще</b></summary><div class="moreP"></div>';
      bs.forEach(b => d.lastElementChild.append(b)); p.append(d);
      d.lastElementChild.addEventListener('click', e => { if (e.target.closest('button')) setTimeout(() => { d.open = false; }, 150); });
    });
  }
  // Не вийшло (забагато помилок): «↺ Спочатку» виходить з «⋯ Ще» прямо на екран.
  // Якщо стоїть галочка «🔁 Повторювати само», через 3 секунди вправа сама починається знову (руки лишаються на гітарі).
  const againOf = el => el.querySelector('#again') || el.querySelector('#go');
  function repBox(el) {
    const b = againOf(el); if (!b) return;
    const row = (b.closest('details.more') || b).parentElement, l = document.createElement('label');
    l.className = 'autoR'; l.title = 'Коли не вийшло, через 3 секунди почати вправу знову, без мишки';
    l.innerHTML = `<input type="checkbox" id="autoRep"${st.autoRep ? ' checked' : ''}> Повторювати само`;
    l.firstElementChild.onchange = e => { st.autoRep = e.target.checked; St.save(); if (!st.autoRep) clearTimeout(el._repT); };
    const g = row.querySelector('.grow'); g ? g.before(l) : row.append(l);
  }
  function failed(el) {
    const b = el.querySelector('#again');
    if (b) { const d = b.closest('details.more'); if (d) { d.before(b); b.classList.add('main'); } }
    clearTimeout(el._repT);
    if (!st.autoRep) return;
    const me = el._mnt, a0 = againOf(el);
    let left = 3; const fb = el.querySelector('.repN') || Object.assign(document.createElement('p'), { className: 'repN mut' });
    if (!fb.isConnected) { const f = el.querySelector('.fb') || el.lastElementChild; f.after(fb); }
    const tick = () => {
      if (!el.isConnected || !st.autoRep || el._mnt !== me) { fb.remove(); return; }
      if (left === 0) { fb.remove(); const a = againOf(el); if (a && !a.disabled) a.click(); return; }
      fb.textContent = `🔁 Ще раз через ${left}…`; left--; el._repT = setTimeout(tick, 1000);
    };
    if (a0) a0.addEventListener('click', () => { clearTimeout(el._repT); fb.remove(); }, { once: true });
    tick();
  }
  document.addEventListener('click', e => { document.querySelectorAll('details.more[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }); });
  window.Steps = { mount, kindOf, practical, shape, desc, FING, tuner, pattern };
})();
