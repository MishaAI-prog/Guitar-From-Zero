// «Моя гітара»: підключення, що я граю, перевірка слуху, звук для перевірки, резервна копія.
(function () {
  const C = window.Core, E = window.Ear, St = window.Store, st = St.st, U = window.UI, W = window.Wav;
  const { SRC } = window.Course, $ = U.$;

  U.screens.guitar = (el, tab) => {
    el.innerHTML = `<p class="eyebrow">Yamaha Pacifica 012 · Behringer UMC202HD</p><h2>Моя гітара</h2><div class="tabs" id="gt"></div><div id="gb"></div>`;
    let clean = null;
    const pick = t => { if (clean) clean(); clean = null; E.listen(null); E.quiet(); clean = ({ connect, live, ear, wav, backup })[t]($('gb')); };
    // «Звук для перевірки» потрібен, лише коли перевірка слуху не вдалася (я прошу надіслати запис). Інакше вкладку ховаю.
    const wavOn = (st.ear && st.ear.ok < 6) || tab === 'wav';
    U.tabs($('gt'), [['connect', 'Підключення'], ['live', 'Що я граю'], ['ear', 'Перевірка слуху'], ...(wavOn ? [['wav', 'Звук для перевірки']] : []), ['backup', 'Резервна копія']], tab || 'connect', pick);
    pick(tab || 'connect');
    return () => { if (clean) clean(); };
  };

  // ---------- підключення ----------
  function connect(el) {
    el.innerHTML = `<div class="grid"><div class="card"><h3 style="margin-top:0">Як підключити гітару</h3>
<ol class="howto">
<li><div>Підключи коробочку <b>UMC202HD</b> USB-кабелем до комп'ютера. Живлення вона бере з USB, у розетку не треба.</div></li>
<li><div>Встав гітарний кабель у <b>вхід 1</b> (кругле гніздо спереду, ліворуч).</div></li>
<li><div>Біля входу 1 натисни кнопку <b>LINE/INST</b>, щоб увімкнулося <b>INST</b>: це режим для гітари. Кнопку <b>48V не вмикай</b>, вона тільки для студійних мікрофонів.</div></li>
<li><div>Навушники встав у гніздо <b>PHONES</b>. Натисни <b>DIRECT MONITOR</b>: тоді чуєш гітару одразу, без затримки.</div></li>
<li><div>Ручку <b>GAIN</b> входу 1 крути, граючи голосно, поки не почне мигати червона лампочка <b>CLIP</b>. Потім поверни трохи назад, щоб вона не світилася.</div></li>
<li><div>У Windows: правою кнопкою на значок динаміка → «Звук». На вкладках «Запис» і «Відтворення» вибери <b>UMC202HD</b> (може називатися «USB Audio CODEC») → «За замовчуванням».</div></li>
</ol><p class="small mut">Кнопки описано за ${U.srcLinks(SRC, ['umc'])}. З цією коробочкою програму ще не перевіряли на практиці.</p></div>
<div class="card"><h3 style="margin-top:0">Перевірка в програмі</h3>
<div class="note safe">Програма тільки <b>слухає</b>. Ні гітару, ні коробочку, ні налаштування Windows вона не змінює.</div>
<ol class="howto"><li><div><button class="main cmic">Увімкнути слух</button><br><span class="mut small">Якщо Windows спитає дозвіл на мікрофон, дай його.</span></div></li>
<li><div>Якщо є кілька входів, вибери <b>UMC202HD</b> у списку вгорі, біля смужки звуку.</div></li>
<li><div>Зіграй відкриту струну. Смужка вгорі має рухатися, а поруч з'явиться підказка: «Гучність добра», «Тихо» або «Занадто гучно».</div></li></ol>
<label class="row" style="margin-top:10px">Чутливість у програмі <select id="boost"><option value="a">сама підбирає</option><option value="1">звичайна</option><option value="4">вища</option><option value="12">висока</option><option value="35">найвища</option></select></label>
<p class="small mut">Це підсилення лише всередині програми. Спершу краще правильно виставити ручку GAIN.</p>
<label class="row" style="margin-top:10px">Куди грати звук програми <select id="outS"><option value="">як у Windows</option></select></label>
<div class="note stop" id="outW" hidden></div>
<div class="row" style="margin-top:6px"><button id="outT">▶ Перевірити звук</button></div>
<p class="small mut">Це вибір лише для програми, Windows не змінюється. Якщо не чуєш зразків: вибери тут динаміки комп'ютера, або встав навушники в гніздо PHONES на коробочці й прокрути ручку PHONES вправо.</p>
<label class="row" style="margin-top:10px"><input type="checkbox" id="autoN"> Сам переходити далі, коли я почув, що крок вийшов (через 3 с)</label>
<label class="row" style="margin-top:6px"><input type="checkbox" id="cueC"> Звукові сигнали: дзвіночок, коли нота вийшла, низький звук, коли не та, мелодія, коли урок пройдено</label>
<label class="row" style="margin-top:6px"><input type="checkbox" id="hintC"> Підказка на слух: після правильної ноти тихо граю наступну</label>
<p class="small mut">Так можна менше дивитися на екран. Поки звучить сигнал чи підказка (менше секунди), я тебе не слухаю.</p>
<label class="row" style="margin-top:10px">Гучність зразків <input type="range" id="vol" min="0.1" max="1.5" step="0.05" value="${st.vol}"></label>
<div class="note" id="hearNow">${E.on ? 'Слух увімкнено. Зіграй струну.' : 'Слух поки вимкнено.'}</div></div></div>
<div class="card" style="margin-top:16px" id="monC"><h3 style="margin-top:0">Чути гітару в навушниках через комп'ютер (і Bluetooth)</h3>
<p>Так можна грати з бездротовими навушниками: гітара йде в комп'ютер, а програма передає її звук у навушники.</p>
<ol class="howto">
<li><div>Підключи гітару, як описано вище. Якщо береш звук <b>з підсилювача</b> (гніздо для навушників або LINE OUT), на коробочці натисни <b>LINE/INST</b>, щоб було <b>LINE</b>, а гучність на підсилювачі постав невелику. Якщо в підсилювача є свій USB, просто вибери його у списку входів угорі.</div></li>
<li><div>Підключи Bluetooth-навушники до комп'ютера (Windows → Параметри → Bluetooth).</div></li>
<li><div><button class="main cmic">Увімкнути слух</button></div></li>
<li><div>Вище, у «Куди грати звук програми», вибери свої навушники. Якщо їх там двоє, бери той, де <b>Stereo</b> або «Навушники», а <b>не Hands-Free</b>: він звучить як телефон.</div></li>
<li><div><label class="row"><input type="checkbox" id="monOn"> Чути гітару через програму</label></div></li>
</ol>
<label class="row" style="margin-top:6px">Гучність гітари в навушниках <input type="range" id="monV" min="0.25" max="8" step="0.25" value="${st.monVol}"></label>
<h4 style="margin:14px 0 6px">Звук у навушниках</h4><div id="sndHere"></div><p class="small mut">Те саме можна міняти з будь-якого екрана: кнопка «🎛 Звук» угорі.</p>
<div class="note" id="monN"></div>
<p class="small mut">Bluetooth завжди трохи запізнюється (зазвичай 0,15–0,3 с): звук буде чути трохи пізніше за удар. Для вчення нот і акордів це не заважає. У грі в ритм і з метрономом краще дротові навушники в гніздо PHONES на коробочці (там затримки немає). Якщо гітару береш через мікрофон ноутбука, вмикай це тільки в навушниках, бо через колонки буде свист. Програма нічого не змінює ні в Windows, ні на коробочці.</p></div>
<div class="card" style="margin-top:16px"><h3 style="margin-top:0">Без коробочки</h3><p>Можна й через мікрофон ноутбука, але він чує гірше: шум, кімнату, голос. Тоді грай ближче до мікрофона, у тиші, а метроном слухай у навушниках.</p></div>`;
    $('boost').value = st.boost; $('boost').onchange = () => E.setBoost($('boost').value);
    $('vol').oninput = () => E.setVol(+$('vol').value);
    $('cueC').checked = st.cues !== false; $('cueC').onchange = () => { st.cues = $('cueC').checked; St.save(); E.cue('step'); };
    $('hintC').checked = st.hint !== false; $('hintC').onchange = () => { st.hint = $('hintC').checked; St.save(); E.hint(C.midiAt(1, 3)); };
    $('autoN').checked = st.autoNext !== false; $('autoN').onchange = () => { st.autoNext = $('autoN').checked; St.save(); };
    // Bluetooth-навушники мають два виходи: Stereo (музика) і Hands-Free (дзвінки: один канал, 16 кГц, глухий звук, більша затримка).
    // Програма нічого не перемикає сама: лише попереджає і пропонує кнопку.
    let outs = [];
    const isHF = l => /hands-?free|headset|головной телефон|гарнітур/i.test(l || '');
    const twin = d => { const m = /\(([^)\s]+)/.exec(d.label || ''), w = m && m[1]; return w ? outs.find(o => o.deviceId !== 'default' && !isHF(o.label) && (o.label || '').includes(w)) : null; };
    const outWarn = () => {
      const w = $('outW'); if (!w) return;
      const id = $('outS').value || 'default', d = outs.find(o => o.deviceId === id);
      if (!d || !isHF(d.label)) { w.hidden = true; return; }
      const t = twin(d);
      w.hidden = false;
      w.innerHTML = `<b>Цей вихід для дзвінків</b> (Hands-Free): звук глухий, як у телефоні, і запізнюється більше. ${t ? `Для гітари краще <b>${U.esc(t.label)}</b>. <button class="main" id="outFix">Вибрати його</button>` : 'Для гітари краще вибрати вихід цих самих навушників, де написано <b>Stereo</b> або «Навушники».'}${id === 'default' ? ' Цей вихід зараз вибрано у Windows. Тут можна вибрати інший лише для програми, Windows не зміниться.' : ''}`;
      const b = $('outFix'); if (b) b.onclick = () => { $('outS').value = t.deviceId; $('outS').onchange(); };
    };
    E.outputs().then(list => { outs = list; const s = $('outS'); if (!s) return; list.filter(d => d.deviceId !== 'default').forEach((d, i) => s.add(new Option((d.label || 'Вихід ' + (i + 1)) + (isHF(d.label) ? ' · для дзвінків, гірший звук' : ''), d.deviceId))); s.value = st.out; if (s.value !== st.out) s.value = ''; outWarn(); }).catch(() => {});
    $('outS').onchange = () => { E.setOut($('outS').value); E.pluck(C.OPEN[1]); outWarn(); };
    const monNote = () => { const n = $('monN'); if (!n) return; const d = E.delayMs();
      n.innerHTML = !st.mon ? 'Вимкнено: гітару в навушниках через програму не чути.' : !E.on ? 'Увімкнено, але слух вимкнено. Натисни «Увімкнути слух».' : 'Увімкнено: зіграй, і почуєш гітару в навушниках.' + (d ? ` Затримка програми й виходу: приблизно ${d} мс (Bluetooth може додати ще).` : ''); };
    $('monOn').checked = !!st.mon; $('monOn').onchange = () => { E.setMon($('monOn').checked); monNote(); };
    document.addEventListener('sound', () => { if ($('monOn')) $('monOn').checked = !!st.mon; });
    $('monV').oninput = () => E.setMonVol(+$('monV').value);
    Sound.mount($('sndHere'), false);
    monNote(); const monT = setInterval(() => { if (!$('monN')) return clearInterval(monT); monNote(); }, 1500);
    $('outT').onclick = () => E.playNotes([[6, 0], [5, 0], [4, 0], [3, 0], [2, 0], [1, 0]], 0.35);
    E.listen({ onNote(m, near) { if ($('hearNow')) $('hearNow').innerHTML = `Чую <b>${C.fullName(near)}</b>. Звук доходить!`; return true; }, onUnsure() { if ($('hearNow')) $('hearNow').textContent = 'Чую звук, але не можу розібрати ноту. Зіграй одну струну.'; } });
  }

  // ---------- що я граю (жива модель гітари) ----------
  function live(el) {
    el.innerHTML = '<div class="card" id="lv"></div><p class="small mut" style="margin-top:10px">Можна клацати по гітарі мишкою: тоді звучить комп\'ютер. Якщо програма помилилася зі струною, натисни правильну відповідь: вона запам\'ятає твою гітару.</p>';
    const lv = window.Live.mount({ el: $('lv'), st, keep: St.save, play: (s, f) => E.pluck(C.midiAt(s, f)) });
    E.listen({
      get onTune() { return lv.mode() === 'pull' ? m => lv.pull(m) : undefined; },
      onNote(m, near, n, dur) { if (n < 4 || dur < 0.43) return false; lv.note(m, E.long(), E.rate); return true; },
      onTrack(m) { lv.track(m); },
      onUnsure() { lv.mix(); }
    });
  }

  // ---------- перевірка слуху: чи правильно програма чує шість відкритих струн ----------
  U.earCheck = ear; // також перший крок заняття, поки перевірку не пройдено
  function ear(el, onDone) {
    const order = [6, 5, 4, 3, 2, 1]; let k = 0, res = {}, miss = 0;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Чи правильно я чую твою гітару?</h3>
<p>Зіграй по черзі шість відкритих струн, від товстої до тонкої. Якщо всі шість я почую правильно, моїм «правильно» і «неправильно» можна довіряти.</p>
${St.tunedToday() ? '' : '<div class="note"><b>Спершу налаштуй гітару.</b> Інакше я не відрізню свою помилку від розстроєної струни. <button data-g="tools">Відкрити тюнер</button></div>'}
${E.on ? '' : '<div class="note"><b>Увімкни слух.</b> <button class="main cmic">Увімкнути</button></div>'}
<div class="sbtn" id="es"></div><div class="fb mut" id="fb"></div><div class="row"><button id="er">↺ Почати знову</button></div>
${st.ear ? `<p class="small mut">Остання перевірка: ${st.ear.day}, почуто правильно ${st.ear.ok} з 6.</p>` : ''}</div>`;
    el.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => U.go(b.dataset.g); });
    const say = (t, c) => { $('fb').innerHTML = t; $('fb').className = 'fb ' + (c || ''); const w = $('fb').querySelector('[data-w]'); if (w) w.onclick = () => U.go('guitar', 'wav'); };
    const draw = () => { $('es').innerHTML = order.map((s, i) => `<button class="${i === k ? 'on' : ''} ${res[s] === true ? 'ok' : ''}" disabled>${C.nameOf(C.OPEN[s])}<small>${res[s] === true ? '✓' : res[s] === false ? '✗' : 'струна ' + s}</small></button>`).join(''); };
    function done() {
      E.listen(null); const ok = order.filter(s => res[s] === true).length; st.ear = { day: St.day(), ok }; St.save(); draw(); if (onDone) onDone(ok);
      say(ok === 6 ? '✓ Усі шість струн я почув правильно. Можна довіряти перевіркам у уроках.' : `Правильно почув ${ok} з 6. Перевір кабель і гучність (вкладка «Підключення») і спробуй ще. Якщо знову так, збережи звук для перевірки й надішли тому, хто встановив тобі програму. <button data-w="1">Відкрити «Звук для перевірки»</button>`, ok === 6 ? 'ok' : 'bad');
    }
    function listen() {
      E.listen({
        onNote(m, near, n) {
          if (k >= 6) return false; const s = order[k], d = m - C.OPEN[s];
          if (Math.abs(d) <= 0.35 && n >= 4) { res[s] = true; k++; draw(); if (k >= 6) done(); else say('✓ Струна ' + s + '. Тепер струна ' + order[k] + '.', 'ok'); return true; }
          if (Math.abs(d) > 0.35 && n >= 8) {
            miss++; const near1 = Math.round(m);
            say(Math.abs(d) < 1 ? `Чую струну ${s}, але вона розстроєна (${Math.round(d * 100)} центів). Налаштуй її в тюнері.` : `Чую ${C.fullName(near1)}, а струна ${s} має звучати як ${C.fullName(C.OPEN[s])}. Зіграй саме її, відкритою.`, 'bad');
            if (miss >= 3) { res[s] = false; miss = 0; k++; draw(); if (k >= 6) done(); else say('Пропускаю струну ' + s + '. Тепер струна ' + order[k] + '.', 'mut'); }
            return true;
          }
          return false;
        },
        onUnsure() { say('Не впевнений, що чую: звучить кілька струн або шум. Заглуши інші струни.', 'mut'); }
      });
    }
    $('er').onclick = () => { k = 0; res = {}; miss = 0; draw(); say('Зіграй відкриту струну 6 (найтовщу).', 'mut'); listen(); };
    draw(); say('Зіграй відкриту струну 6 (найтовщу).', 'mut'); listen();
  }

  // ---------- звук для перевірки: запис, який можна надіслати, щоб підлаштувати слух ----------
  function wav(el) {
    let busy = false;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Записати звук гітари для перевірки</h3>
<p>Програма запише ${W.TOTAL} секунд: спершу 2 секунди тиші, потім по черзі ${W.LIST.length} звуків. Збережеться файл <b>guitar-check.wav</b> у теку «Завантаження». Надішли його Claude, і він перевірить, як програма чує саме твою гітару.</p>
<p class="mut small">Запис лишається на твоєму комп'ютері. Програма сама нічого не надсилає.</p>
<div class="bigchord" id="wNow" style="font-size:44px">—</div><p style="text-align:center" class="mut" id="wHint">Налаштуй гітару, увімкни слух і натисни «Записати».</p>
<div class="row" style="justify-content:center"><button class="main big" id="wGo">● Записати</button></div></div>`;
    $('wGo').onclick = async () => {
      if (busy) return; if (!E.on) return U.toast('Спершу увімкни слух.');
      busy = true; $('wGo').disabled = true; E.listen(null);
      const show = t => {
        if (!$('wNow')) return;
        if (t < W.QUIET) { $('wNow').textContent = 'Тиша'; $('wHint').textContent = 'Нічого не грай, заглуши струни рукою.'; return; }
        const i = Math.min(W.LIST.length - 1, Math.floor((t - W.QUIET) / W.SLOT)), [s, f] = W.LIST[i];
        $('wNow').textContent = `Струна ${s} · ${f ? 'лад ' + f : 'відкрита'}`; $('wHint').textContent = `Один раз удар і дай звучати. ${i + 1} з ${W.LIST.length}`;
      };
      try {
        const r = await E.recordRaw(W.TOTAL, show);
        U.download(new Blob([W.encode(r.parts, r.rate)], { type: 'audio/wav' }), 'guitar-check.wav');
        if ($('wNow')) { $('wNow').textContent = 'Готово ✓'; $('wHint').textContent = 'Файл guitar-check.wav збережено в «Завантаження».'; }
      } catch (e) { U.toast(e.message); }
      busy = false; if ($('wGo')) $('wGo').disabled = false;
    };
  }

  // ---------- резервна копія прогресу ----------
  // ---------- щоденник і результати для друга ----------
  // Результати для друга - файл, який ти сам надсилаєш (наприклад, у Telegram). Програма нічого не надсилає в інтернет.
  // Рекорди гри «Ноти летять»: зірки за рівні, найбільше очок, найдовша серія «без кінця».
  function gameRec() {
    const g = st.game || {}, lv = Object.entries(g).filter(([k, v]) => !k.endsWith(':inf') && v && typeof v.score === 'number'), inf = Object.entries(g).filter(([k, v]) => k.endsWith(':inf') && v && typeof v.n === 'number');
    return { stars: lv.reduce((a, [, v]) => a + (v.stars || 0), 0), levels: lv.length, best: lv.reduce((a, [, v]) => Math.max(a, v.score), 0), streak: inf.reduce((a, [, v]) => Math.max(a, v.n), 0) };
  }
  function mine(name) {
    const d = st.days, last7 = [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + (d[St.day(i)] || 0), 0);
    const best = Object.entries(st.oneMin).map(([k, v]) => [k.replace('-', ' ↔ '), v.best]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { app: 'gitara-z-nulya-rezultaty', name: String(name || 'Я').slice(0, 30), day: St.day(), total: Math.round(Object.values(d).reduce((a, b) => a + b, 0) / 60), week: Math.round(last7 / 60), streak: St.streak(), lessons: Object.keys(st.done).length, warm: st.warmBpm, changes: best, game: gameRec(),
      stars: Object.values(st.best || {}).reduce((a, b) => a + (b.s || 0), 0), star3: Object.values(st.best || {}).filter(b => b.s === 3).length,
      les: Object.fromEntries(Object.entries(st.best || {}).map(([k, v]) => [k, v.s])),
      loop: Object.values(st.loop || {}).reduce((a, v) => Math.max(a, v.best || 0), 0),
      sloop: Object.values(st.sloop || {}).reduce((a, v) => Math.max(a, v.best || 0), 0),
      wk: (P => { const { task, me } = P.week(); return { w: me.w, id: task.id, v: me.v, e: me.e }; })(window.Practice) };
  }
  function cmpRow(t, a, b) { const w = typeof a === 'number' && typeof b === 'number' ? (a > b ? 0 : a < b ? 1 : -1) : -1; return `<tr><th>${t}</th><td>${w === 0 ? '<b>' + U.esc(a) + ' 🏆</b>' : U.esc(a)}</td><td>${w === 1 ? '<b>' + U.esc(b) + ' 🏆</b>' : U.esc(b)}</td></tr>`; }
  U.diary = diary; U.friend = friend;
  function diary(el) {
    const days = [...Array(14)].map((_, i) => St.day(13 - i)), mx = Math.max(60, ...days.map(k => st.days[k] || 0));
    const total = Math.round(Object.values(st.days).reduce((a, b) => a + b, 0) / 60), played = Object.values(st.days).filter(v => v > 0).length;
    const ch = Object.entries(st.oneMin);
    const notes = Object.values(st.notes).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Щоденник</h3>
<div class="stats"><div class="stat"><b>${total}</b><span>${U.w(total, 'min')} гри всього</span></div><div class="stat"><b>${played}</b><span>${U.w(played, 'day')} з гітарою</span></div><div class="stat"><b>${St.streak()}</b><span>${U.w(St.streak(), 'day')} поспіль</span></div><div class="stat"><b>${Object.keys(st.done).length}</b><span>${U.w(Object.keys(st.done).length, 'les')} пройдено</span></div></div>
<p class="eyebrow" style="margin-top:18px">Хвилини гри за 14 днів</p>
<div class="bars">${days.map(k => { const v = st.days[k] || 0; return `<div title="${k}: ${U.mins(v)} хв"><small>${v ? U.mins(v) : ''}</small><i style="height:${Math.round(v / mx * 100)}%"></i><small>${k.slice(8)}</small></div>`; }).join('')}</div>
<p class="small mut">Хвилини рахуються, коли я чую струни (слух увімкнено).</p>
<h3>Ціль на тиждень</h3>
<div class="row">Грати <select id="gMin">${[10, 15, 20, 30, 45, 60].map(v => `<option value="${v}">${v} хв</option>`).join('')}</select> на день, <select id="gDays">${[3, 4, 5, 6, 7].map(v => `<option value="${v}">${U.nw(v, 'day')}</option>`).join('')}</select> на тиждень</div>
<div id="wk"></div>
<h3>Рекорди</h3><ul class="flist">
<li><b>Переходи акордів:</b> ${ch.length ? ch.map(([k, v]) => `${k.replace('-', ' ↔ ')}: ${v.best}`).join(' · ') : 'ще немає'}</li>
<li><b>Розминка 1-2-3-4:</b> темп ${st.warmBpm}</li>
<li><b>Гра «Ноти летять»:</b> ${(g => g.levels || g.streak ? `зірок ${g.stars} (рівнів пройдено ${g.levels}), найбільше очок ${g.best}${g.streak ? `, найдовша серія «без кінця» ${g.streak}` : ''}` : 'ще не грав')(gameRec())}</li>
<li><b>Ноти в уроках:</b> ${notes[0] + notes[1] ? `правильно ${notes[0]} з ${notes[0] + notes[1]} (${Math.round(notes[0] / (notes[0] + notes[1]) * 100)}%)` : 'ще немає'}</li></ul></div>`;
    const wk = () => { const w = St.week(), names = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
      $('wk').innerHTML = `<div class="week">${w.days.map((d, i) => `<div class="${d.ok ? 'ok' : ''}${d.today ? ' now' : ''}${d.future ? ' fut' : ''}" title="${d.k}: ${U.mins(d.s)} хв"><b>${d.ok ? '✓' : d.future ? '' : U.mins(d.s)}</b><small>${names[i]}</small></div>`).join('')}</div>
<p>${w.done >= w.need ? `<b class="ok">Ціль тижня виконано: ${w.done} з ${w.need}!</b>` : `Виконано <b>${w.done} з ${w.need}</b> днів. ${w.days.find(d => d.today).ok ? 'Сьогодні вже є ✓' : `Сьогодні ще ${Math.max(0, st.goalMin - U.mins(w.days.find(d => d.today).s))} хв до цілі.`}`}</p>`; };
    $('gMin').value = st.goalMin; $('gDays').value = st.goalDays;
    $('gMin').onchange = () => { st.goalMin = +$('gMin').value; St.save(); wk(); }; $('gDays').onchange = () => { st.goalDays = +$('gDays').value; St.save(); wk(); };
    wk();
  }
  // Змагання з другом: виклик тижня (однакове завдання) і порівняння результатів файлом.
  function friend(el) {
    el.innerHTML = `${window.Practice.weekLine(true)}
<div class="card" style="margin-top:16px"><h3 style="margin-top:0">Порівняти з другом</h3>
<p>Збережи свої результати у файл і надішли другу (наприклад, у Telegram). Він надішле свій, ти відкриєш його тут і побачиш, хто попереду. Програма сама нічого не надсилає в інтернет.</p>
<div class="row"><label>Твоє ім'я <input id="fn" maxlength="30" value="${U.esc(st.myName || '')}"></label><button class="main" id="fs">Зберегти мої результати</button><button id="foB">Відкрити результати друга</button><input type="file" id="fo" accept=".json,application/json" hidden></div><div id="fc"></div></div>`;
    el.querySelectorAll('[data-g="challenge"]').forEach(b => { b.onclick = () => U.go('challenge'); });
    $('fn').onchange = () => { st.myName = $('fn').value.trim(); St.save(); };
    $('fs').onclick = () => { st.myName = $('fn').value.trim(); St.save(); const m = mine(st.myName); U.download(new Blob([JSON.stringify(m, null, 1)], { type: 'application/json' }), 'rezultaty-' + (m.name.replace(/[^\wа-яіїєґ]+/gi, '_') || 'ya') + '.json'); U.toast('Файл у «Завантаження». Надішли його другу.'); };
    $('foB').onclick = () => $('fo').click();
    $('fo').onchange = async () => {
      const f = $('fo').files[0]; if (!f) return; let o;
      try { o = JSON.parse(await f.text()); } catch (e) { o = null; }
      if (!o || o.app !== 'gitara-z-nulya-rezultaty') return U.toast('Це не файл результатів цієї програми.');
      const m = mine(st.myName), num = x => typeof x === 'number' && isFinite(x) ? x : 0;
      $('fc').innerHTML = `<table class="cmp" style="margin-top:14px"><tr><th></th><th>${U.esc(m.name)}</th><th>${U.esc(String(o.name || 'Друг').slice(0, 30))}</th></tr>
${cmpRow('Хвилин за 7 днів', m.week, num(o.week))}${cmpRow('Хвилин усього', m.total, num(o.total))}${cmpRow('Днів поспіль', m.streak, num(o.streak))}${cmpRow('Уроків пройдено', m.lessons, num(o.lessons))}${cmpRow('Темп розминки', m.warm, num(o.warm))}${cmpRow('Зірок у грі', m.game.stars, num(o.game && o.game.stars))}${cmpRow('Найбільше очок у грі', m.game.best, num(o.game && o.game.best))}${cmpRow('Серія «без кінця»', m.game.streak, num(o.game && o.game.streak))}
${cmpRow('Зірок за уроки', m.stars, num(o.stars))}${cmpRow('Уроків на ★★★', m.star3, num(o.star3))}${cmpRow('Мелодія по колу: найшвидший чистий темп', m.loop, num(o.loop))}${cmpRow('Пісня по колу: найшвидший чистий темп', m.sloop, num(o.sloop))}
${(() => { // Виклик тижня: порівнюю, лише якщо в друга той самий тиждень і завдання
  const t = window.Practice.WEEK.find(x => x.id === m.wk.id), ow = o.wk && typeof o.wk === 'object' ? o.wk : null;
  const txt = (v, e) => v < 0 ? 'не пробував' : t.blind ? `${v} з 12${e ? `, промахів ${e}` : ''}` : U.nw(v, 'chg');
  if (!ow || ow.w !== m.wk.w || ow.id !== m.wk.id) return `<tr><th>Виклик тижня: ${U.esc(t.t)}</th><td>${txt(m.wk.v, m.wk.e)}</td><td>${ow ? 'інший тиждень: хай збереже файл заново' : 'старий файл: хай оновиться'}</td></tr>`;
  const a = m.wk.v, b = num(ow.v), ae = m.wk.e, be = num(ow.e), w = a > b || (a === b && ae < be) ? 0 : b > a || (a === b && be < ae) ? 1 : -1;
  return `<tr><th>Виклик тижня: ${U.esc(t.t)}</th><td>${w === 0 ? '<b>' + txt(a, ae) + ' 🏆</b>' : txt(a, ae)}</td><td>${w === 1 ? '<b>' + txt(b, be) + ' 🏆</b>' : txt(b, be)}</td></tr>`;
})()}
${cmpRow('Найкращі переходи', m.changes.map(x => x.join(': ')).join(', ') || '—', Array.isArray(o.changes) ? o.changes.slice(0, 3).map(x => String(x).slice(0, 20)).join(', ') || '—' : '—')}</table>
${(() => { // рейтинг по уроках: у кого більше зірок за кожен урок
      const ol = o.les && typeof o.les === 'object' ? o.les : {}, S = n => n ? '★'.repeat(n) + '☆'.repeat(3 - n) : '—';
      const ids = window.Course.LESSONS.filter(l => m.les[l.id] || num(ol[l.id])).map(l => l);
      return ids.length ? `<h3>Уроки: хто краще</h3><table class="cmp"><tr><th>Урок</th><th>${U.esc(m.name)}</th><th>${U.esc(String(o.name || 'Друг').slice(0, 30))}</th></tr>${ids.map(l => { const a = m.les[l.id] || 0, b = Math.min(3, num(ol[l.id])); return `<tr><th>${U.esc(l.t)}</th><td>${a > b ? '<b>' + S(a) + ' 🏆</b>' : S(a)}</td><td>${b > a ? '<b>' + S(b) + ' 🏆</b>' : S(b)}</td></tr>`; }).join('')}</table>` : '';
    })()}
<p class="small mut">Результати друга на ${U.esc(String(o.day || '?').slice(0, 10))}.</p>`;
    };
  }

  function backup(el) {
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Резервна копія прогресу</h3>
<p>Пройдені уроки, повторення й те, що програма вивчила про твою гітару, зберігаються на цьому комп'ютері. Збережи копію у файл, щоб не загубити їх, якщо зміниться Windows чи комп'ютер.</p>
<div class="row"><button class="main" id="bSave">Зберегти прогрес у файл</button><label class="row"><button id="bLoadB">Завантажити з файлу</button><input type="file" id="bLoad" accept=".json,application/json" hidden></label></div>
<p class="small mut">Файл збережеться в «Завантаження». Твої пісні в копію не входять: їхні файли й так у тебе є.</p></div>`;
    $('bSave').onclick = () => U.download(St.backup(), 'gitara-progres-' + St.day() + '.json');
    $('bLoadB').onclick = () => $('bLoad').click();
    $('bLoad').onchange = async () => { const f = $('bLoad').files[0]; if (!f) return; try { St.restore(await f.text()); U.toast('Прогрес завантажено.'); } catch (e) { U.toast(e.message.startsWith('Це не') ? e.message : 'Не вдалося прочитати файл. Нічого не змінено.'); } };
  }
})();
