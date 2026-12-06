// Вправи в «Тюнер і метроном»: переходи між акордами, розминка 1-2-3-4, вгадай на слух, затримка навушників.
// Зараховується лише те, що програма почула. Якщо не впевнена, не рахує ні як правильно, ні як помилку.
(function () {
  const C = window.Core, S = window.Song, A = window.Art, E = window.Ear, St = window.Store, st = St.st, U = window.UI, $ = U.$, esc = U.esc;
  const { CH, SRC } = window.Course;
  const micNote = () => E.on ? '' : '<div class="note"><b>Слух вимкнено.</b> Без нього я не можу рахувати. <button class="main cmic">Увімкнути слух</button></div>';
  const say = (id, t, c) => { const f = $(id); if (f) { f.innerHTML = t; f.className = 'fb ' + (c || ''); } };

  // ---------- Переходи між акордами: скільки змін за хвилину ----------
  // Вправа «One Minute Changes» (JustinGuitar, D'Addario): два акорди, одна хвилина, рахуємо зміни. Мета - близько 60.
  function switchTab(el) {
    const names = Object.keys(CH);
    let a = 'A', b = 'D', want = a, n = 0, end = 0, timer = 0, run = false;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Переходи між акордами за хвилину</h3>
<p>Вибери два акорди. Натисни «Старт» і хвилину перемикайся між ними: <b>один удар по кожному акорду</b>. Я рахую лише ті акорди, які почув правильно. Мета: близько 60 за хвилину (один за секунду), але спершу важливо, щоб акорд звучав чисто.</p>
<p class="small mut">Порада: знайди палець, який не зрушує з місця або рухається найменше, і переставляй решту пальців разом. Якщо в пісні якийсь перехід важкий, тренуй саме його. Джерела: ${U.srcLinks(SRC, ['omc', 'omc2'])}</p>
${micNote()}
<div class="row"><label>Перший <select id="sa">${names.map(x => `<option>${x}</option>`).join('')}</select></label><label>Другий <select id="sb">${names.map(x => `<option>${x}</option>`).join('')}</select></label></div></div>
<div class="grid" style="margin-top:14px"><div class="card" style="text-align:center"><p class="eyebrow">Зараз грай</p><div class="bigchord" id="sw">A</div>
<div class="tnote" id="sc">0</div><p class="mut" id="st">60 секунд</p><button class="main big" id="sg">▶ Старт</button><p class="small mut" id="sbest"></p></div>
<div><div class="board" id="sbA"></div><div class="board" id="sbB"></div></div></div><div id="sfb" class="fb mut"></div>`;
    const key = () => [a, b].join('-');
    const best = () => { const v = st.oneMin[key()]; $('sbest').textContent = v ? `Твій рекорд для ${a} ↔ ${b}: ${v.best} (останній раз ${v.last}, ${v.day})` : 'Рекорду для цієї пари ще немає.'; };
    const boards = () => { $('sbA').innerHTML = A.board(window.Steps.shape(a), null, true); $('sbB').innerHTML = A.board(window.Steps.shape(b), null, true); };
    $('sa').value = a; $('sb').value = b; boards(); best();
    const pick = () => { if (run) return; a = $('sa').value; b = $('sb').value; if (a === b) { b = names.find(x => x !== a); $('sb').value = b; } want = a; $('sw').textContent = a; boards(); best(); };
    $('sa').onchange = $('sb').onchange = pick;
    function stop(done) {
      run = false; clearInterval(timer); E.listen(null); $('sg').textContent = '▶ Старт'; $('sa').disabled = $('sb').disabled = false;
      if (!done) return say('sfb', 'Зупинено. Не рахую.', 'mut');
      const v = st.oneMin[key()] || { best: 0 }; const rec = n > v.best;
      st.oneMin[key()] = { best: Math.max(n, v.best), last: n, day: St.day() }; St.save(); best();
      say('sfb', n === 0 ? 'Я не почув жодного правильного акорду. Перевір слух (смужка вгорі) і грай по одному чіткому удару.' : `Хвилина минула: <b>${n}</b> правильних акордів.` + (rec ? ' Це новий рекорд!' : '') + (n >= 60 ? ' Ти вже досяг мети (60). Можна брати іншу пару.' : ' Повторюй цю вправу щодня, і число зростатиме.'), n ? 'ok' : 'bad');
    }
    $('sg').onclick = () => {
      if (run) return stop(false);
      if (!E.on) return say('sfb', 'Спершу увімкни слух.', 'bad');
      run = true; n = 0; want = a; end = Date.now() + 60000; $('sc').textContent = '0'; $('sw').textContent = a; $('sg').textContent = '■ Стоп'; $('sa').disabled = $('sb').disabled = true;
      say('sfb', 'Пішло! Грай ' + a + '.', 'mut');
      timer = setInterval(() => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if ($('st')) $('st').textContent = left + ' секунд'; if (left <= 0) stop(true); }, 200);
      E.listen({ onChord(v) {
        if (!run) return;
        const r = S.judgeChord(v, want);
        if (r.ok) { n++; want = want === a ? b : a; $('sc').textContent = n; $('sw').textContent = want; say('sfb', 'Так! Тепер ' + want + '.', 'ok'); }
        else say('sfb', r.text + ' Не рахую.', 'bad');
      } });
    };
    return () => { if (run) { run = false; clearInterval(timer); E.listen(null); } };
  }

  // ---------- Розминка 1-2-3-4 («павучок» по одній струні) ----------
  // Кожен палець на своєму ладу: 1-й лад - вказівний, 2-й - середній, 3-й - безіменний, 4-й - мізинець. Від товстої струни до тонкої.
  // Я перевіряю ноти; темп тримає метроном. Пройшов коло без зайвих помилок - метроном стає трохи швидшим.
  const SPIDER = [6, 5, 4, 3, 2, 1].flatMap(s => [1, 2, 3, 4].map(f => [s, f, f]));
  function warmTab(el) {
    let on = false, timer = 0, next = 0, k = 0, clean = null;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Розминка пальців 1-2-3-4</h3>
<p>На кожній струні, від товстої (6) до тонкої (1), зіграй лади 1, 2, 3, 4. Кожен лад - своїм пальцем: вказівний, середній, безіменний, мізинець. Під метроном - одна нота на клацання. Пройшов коло, і метроном стане на 4 удари швидшим.</p>
<p class="small mut">Я перевіряю ноти, а не темп. Якщо пальці болять, зроби перерву. Джерела: ${U.srcLinks(SRC, ['spider', 'pain'])}</p>
<div class="row"><button id="wm" class="main">▶ Метроном</button><label class="row">Темп <input type="range" id="wr" min="40" max="160" value="${st.warmBpm}"> <b id="wv">${st.warmBpm}</b></label></div></div>
<div id="ww" style="margin-top:14px"></div>`;
    const set = v => { st.warmBpm = Math.max(40, Math.min(160, v)); St.save(); $('wr').value = st.warmBpm; $('wv').textContent = st.warmBpm; };
    $('wr').oninput = () => set(+$('wr').value);
    const stopM = () => { on = false; clearInterval(timer); if ($('wm')) $('wm').textContent = '▶ Метроном'; };
    $('wm').onclick = () => {
      if (on) return stopM(); on = true; $('wm').textContent = '■ Метроном'; const ac = E.audio; next = ac.currentTime + 0.1; k = 0;
      timer = setInterval(() => { while (next < ac.currentTime + 0.15) { E.click(next, k % 4 === 0); k++; next += 60 / st.warmBpm; } }, 30);
    };
    function round() {
      if (clean) clean();
      const o = { gate() {}, keys: null, onNext: null, pass(r) { if (r !== 'ok') return; if (on) set(st.warmBpm + 4); U.toast(on ? `Коло пройдено! Темп тепер ${st.warmBpm}.` : 'Коло пройдено! Спробуй з метрономом.', 4000); setTimeout(() => { if ($('ww')) round(); }, 1500); } };
      clean = window.Steps.mount($('ww'), { text: 'Лади 1-2-3-4 на кожній струні, від 6-ї до 1-ї.', notes: SPIDER }, o);
    }
    round();
    return () => { stopM(); if (clean) clean(); };
  }

  // ---------- Вгадай на слух ----------
  // Вправу склала програма: я граю ноту, ти шукаєш її на гітарі. Рахую лише ту ноту, яку почув.
  const LV = {
    open: ['Відкриті струни', [6, 5, 4, 3, 2, 1].map(s => [s, 0])],
    low: ['Струни 1-3, лади 0-3', [3, 2, 1].flatMap(s => [0, 1, 2, 3].map(f => [s, f]))],
    all: ['Усі струни, лади 0-5', [6, 5, 4, 3, 2, 1].flatMap(s => [0, 1, 2, 3, 4, 5].map(f => [s, f]))]
  };
  function guessTab(el) {
    let cur = null, tries = 0, score = [0, 0], shown = false, wait = 0;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Вгадай на слух</h3>
<p>Я граю ноту, а ти шукаєш її на гітарі й граєш. Можна слухати скільки завгодно разів. Ця вправа тренує слух. Її склала програма.</p>
${micNote()}
<div class="row"><label>Рівень <select id="gl">${Object.entries(LV).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label>
<button class="main" id="gp">▶ Послухати ноту</button><button id="gs">Показати, де вона</button><button id="gn">Інша нота</button></div>
<div id="gfb" class="fb mut"></div><p class="mut" id="gsc"></p></div><div class="board" id="gb" style="margin-top:14px"></div>`;
    $('gl').value = st.guessLv;
    const paint = () => { $('gsc').textContent = `Вгадано: ${score[0]} з ${score[1]}`; $('gb').innerHTML = shown && cur ? A.board([[cur[0], cur[1], 0]], [cur[0], cur[1], 0], false) : ''; };
    const target = () => C.midiAt(cur[0], cur[1]);
    function fresh() {
      clearTimeout(wait);
      const list = LV[st.guessLv][1]; let c; do { c = list[Math.floor(Math.random() * list.length)]; } while (cur && list.length > 1 && c[0] === cur[0] && c[1] === cur[1]);
      cur = c; tries = 0; shown = false; score[1]++; paint(); E.pluck(target());
      say('gfb', E.on ? 'Послухай і знайди цю ноту на гітарі.' : 'Щоб я перевірив, увімкни слух.', 'mut');
    }
    $('gl').onchange = () => { st.guessLv = $('gl').value; St.save(); score = [0, 0]; fresh(); };
    $('gp').onclick = () => { if (!cur) return fresh(); E.pluck(target()); };
    $('gs').onclick = () => { if (!cur) return; shown = true; paint(); say('gfb', `Це ${C.fullName(target())}: струна ${cur[0]}, ${cur[1] ? 'лад ' + cur[1] : 'відкрита'}. Зіграй її, щоб запам'ятати. Ця нота не рахується як вгадана.`, 'mut'); };
    $('gn').onclick = fresh;
    E.listen({
      onNote(m, near, n) {
        if (!cur || n < 4) return false;
        const t = target();
        if (near === t) {
          if (!shown && tries < 3) { score[0]++; say('gfb', `✓ Так, це ${C.fullName(t)}! Наступна за мить.`, 'ok'); }
          else say('gfb', `✓ Правильно, ${C.fullName(t)}. Наступна за мить.`, 'ok');
          paint(); const was = cur; cur = null; wait = setTimeout(() => { if ($('gb') && !cur) fresh(); }, 1800); void was; return true;
        }
        tries++;
        if (Math.abs(near - t) === 12) say('gfb', 'Нота та сама, але на октаву ' + (near > t ? 'вища' : 'нижча') + '. Пошукай на іншій струні або ладу.', 'bad');
        else say('gfb', `Я чую ${C.fullName(near)}. Моя нота ${near < t ? 'вища' : 'нижча'}. Послухай ще раз.` + (tries >= 3 ? ' Можеш натиснути «Показати, де вона».' : ''), 'bad');
        return true;
      },
      onUnsure() { say('gfb', 'Не впевнений, що чую: грай одну струну, інші заглуши. Не рахую.', 'mut'); }
    });
    paint();
    return () => { clearTimeout(wait); E.listen(null); };
  }

  // ---------- Затримка навушників (для метронома) ----------
  // Bluetooth-навушники грають звук пізніше. Міряємо: 8 клацань, людина б'є по струнах разом з тим, що чує.
  // Різниця між клацанням і ударом = затримка навушників + входу + людини. Нею зсуваємо світлові мітки метронома.
  function latencyBox(el) {
    el.innerHTML = `<div class="card" style="margin-top:14px"><h3 style="margin-top:0">Підлаштувати під навушники</h3>
<p>Bluetooth-навушники грають звук трохи пізніше, тому мітки метронома можуть світитися раніше, ніж ти чуєш клацання. Натисни «Виміряти» і вдар по струнах разом з кожним із 8 клацань.</p>
<div class="row"><button id="lg">Виміряти</button><button id="l0" class="ghost">Скинути</button><span class="mut" id="lt"></span></div></div>`;
    const show = () => { $('lt').textContent = st.lat ? `Зараз мітки зсунуто на ${st.lat} мс.` : 'Зараз без зсуву.'; };
    show();
    $('l0').onclick = () => { st.lat = 0; St.save(); show(); };
    $('lg').onclick = () => {
      if (!E.on) return U.toast('Спершу увімкни слух.');
      const ac = E.audio, gap = 0.75, t0 = ac.currentTime + 1.2, clicks = [], hits = [];
      for (let i = 0; i < 10; i++) { E.click(t0 + i * gap, i < 2); clicks.push(t0 + i * gap); } // 2 перші - щоб увійти в ритм
      $('lg').disabled = true; $('lt').textContent = 'Слухай два клацання, потім бий разом з кожним…';
      E.listen({ onHit(t) { hits.push(t); } });
      setTimeout(() => {
        E.listen(null); if (!$('lg')) return; $('lg').disabled = false;
        const d = clicks.slice(2).map(c => { const h = hits.filter(x => x > c - 0.1 && x < c + gap - 0.1); return h.length ? (h[0] - c) * 1000 : null; }).filter(x => x !== null).sort((x, y) => x - y);
        if (d.length < 5) { $('lt').textContent = `Я почув лише ${d.length} удари з 8. Спробуй ще раз, бий чіткіше.`; return; }
        const med = Math.round(d[d.length >> 1]), spread = Math.round(d[d.length - 2] - d[1]);
        if (spread > 150) { $('lt').textContent = `Удари дуже нерівні (розкид ${spread} мс), не зберігаю. Спробуй ще раз спокійно.`; return; }
        st.lat = Math.max(0, Math.min(600, med)); St.save(); show(); $('lt').textContent += ` Виміряно: ${med} мс.`;
      }, (1.2 + 10 * gap + 0.6) * 1000);
    };
  }

  window.Practice = { switchTab, warmTab, guessTab, latencyBox };
})();
