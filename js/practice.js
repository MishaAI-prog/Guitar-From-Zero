// Вправи в «Тюнер і метроном»: переходи між акордами, розминка 1-2-3-4, вгадай на слух, затримка навушників.
// Зараховується лише те, що програма почула. Якщо не впевнена, не рахує ні як правильно, ні як помилку.
(function () {
  const C = window.Core, S = window.Song, A = window.Art, E = window.Ear, St = window.Store, st = St.st, U = window.UI, $ = U.$, esc = U.esc;
  const { CH, SRC } = window.Course;
  const micNote = () => E.on ? '' : '<p class="micS">🎧 Слух вимкнено, тож я не рахую. <button class="link cmic">Увімкнути</button></p>';
  const say = (id, t, c) => { const f = $(id); if (f) { f.innerHTML = t; f.className = 'fb ' + (c || ''); } };

  // ---------- Переходи між акордами: скільки змін за хвилину ----------
  // Вправа «One Minute Changes» (JustinGuitar, D'Addario): два акорди, одна хвилина, рахуємо зміни. Мета - близько 60.
  // opt (у щоденному занятті): { a, b, onEnd(n) } - пара задана, вибору немає, після хвилини кличемо onEnd.
  function switchTab(el, opt) {
    const names = Object.keys(CH);
    let a = opt ? opt.a : 'A', b = opt ? opt.b : 'D', want = a, n = 0, end = 0, timer = 0, run = false;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Переходи між акордами за хвилину</h3>
<p>Вибери два акорди. Натисни «Старт» і хвилину перемикайся між ними: <b>один удар по кожному акорду</b>. Я рахую лише ті акорди, які почув правильно. Мета: близько 60 за хвилину (один за секунду), але спершу важливо, щоб акорд звучав чисто.</p>
<p class="small mut">Порада: знайди палець, який не зрушує з місця або рухається найменше, і переставляй решту пальців разом. Якщо в пісні якийсь перехід важкий, тренуй саме його. Джерела: ${U.srcLinks(SRC, ['omc', 'omc2'])}</p>
${micNote()}
<div class="row"${opt && opt.onEnd ? ' hidden' : ''}><label>Перший <select id="sa">${names.map(x => `<option>${x}</option>`).join('')}</select></label><label>Другий <select id="sb">${names.map(x => `<option>${x}</option>`).join('')}</select></label></div></div>
<div class="grid" style="margin-top:14px"><div class="card" style="text-align:center"><p class="eyebrow">Зараз грай</p><div class="bigchord" id="sw">${a}</div>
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
      st.oneMin[key()] = { best: Math.max(n, v.best), last: n, day: St.day() }; St.log({ k: 'minute', pair: key(), n }); best();
      say('sfb', n === 0 ? 'Я не почув жодного правильного акорду. Перевір слух (смужка вгорі) і грай по одному чіткому удару.' : `Хвилина минула: <b>${n}</b> ${U.pl(n, 'правильний акорд', 'правильні акорди', 'правильних акордів')}.` + (rec ? ' Це новий рекорд!' : '') + (n >= 60 ? ' Ти вже досяг мети (60). Можна брати іншу пару.' : ' Повторюй цю вправу щодня, і число зростатиме.'), n ? 'ok' : 'bad');
      if (opt && opt.onEnd) opt.onEnd(n);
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

  // ---------- Ритм під метроном: поспішаєш чи запізнюєшся ----------
  // 16 ударів по чвертях. Від кожного удару віднімаємо виміряну затримку навушників і входу (st.lat),
  // тоді видно, чи удар раніше (поспішаєш) чи пізніше (запізнюєшся) за клацання. Рівність рахує той самий rhythmReport, що й в уроках.
  function rhythmTab(el) {
    let run = null, bpm = 70;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Ритм під метроном</h3>
<p>Після 4 клацань на рахунок бий по струнах разом з кожним клацанням: 16 ударів. Після кожного удару я покажу, чи ти поспішив (ліворуч), чи запізнився (праворуч).</p>
${st.lat ? `<p class="small mut">Враховую затримку навушників: ${st.lat} мс.</p>` : '<div class="note"><b>Спершу підлаштуй під навушники</b> («Метроном» → «Підлаштувати під навушники»). Без цього через затримку Bluetooth я можу казати «запізнюєшся», хоча ти граєш рівно.</div>'}
${micNote()}
<div class="row"><label class="row">Темп <input type="range" id="rr" min="50" max="140" value="70"> <b id="rv">70</b></label><label class="row"><input type="checkbox" id="rrec"> Записати й потім послухати разом з метрономом</label></div>
<div class="tl" id="rtl"><i class="mid"></i></div><p class="mut" id="rph" style="text-align:center">Натисни «Старт».</p>
<div class="row" style="justify-content:center"><button class="main big" id="rg">▶ Старт</button><button id="rplay" hidden>▶ Послухати запис</button></div></div><div id="rfb" class="fb mut"></div>`;
    $('rr').oninput = () => { bpm = +$('rr').value; $('rv').textContent = bpm; };
    let rec = null, recInfo = null;
    const dot = off => { const x = Math.max(-1, Math.min(1, off / 0.15)); const i = document.createElement('b'); i.style.left = (50 + x * 48) + '%'; i.className = Math.abs(off) < 0.04 ? 'ok' : ''; $('rtl').append(i); };
    const stop = () => { if (run) { run.t.forEach(clearTimeout); run = null; } E.listen(null); if ($('rg')) $('rg').disabled = false; };
    $('rg').onclick = async () => {
      if (!E.on) return say('rfb', 'Спершу увімкни слух.', 'bad');
      stop(); $('rtl').querySelectorAll('b').forEach(x => x.remove()); $('rplay').hidden = true;
      const ac = E.audio, beat = 60 / bpm, t0 = ac.currentTime + 0.4, start = t0 + 4 * beat, count = 16, hits = [], lat = st.lat / 1000;
      run = { t: [] }; $('rg').disabled = true;
      for (let k = 0; k < 4 + count; k++) { const t = t0 + k * beat; E.click(t, k % 4 === 0); run.t.push(setTimeout(() => { if ($('rph')) $('rph').textContent = k < 4 ? 'Рахуй: ' + (k + 1) : 'Грай! ' + (k - 3) + ' з ' + count; }, (t - ac.currentTime) * 1000 + st.lat)); }
      if ($('rrec').checked) { recInfo = { t0, beat, n: 4 + count, at: ac.currentTime }; rec = E.recSelf(0.4 + (4 + count) * beat + 0.8).catch(() => null); }
      E.listen({ onHit: t => { const h = t - lat; if (h > start - beat / 2 && h < start + count * beat) { hits.push(h); const i = Math.round((h - start) / beat); dot(h - start - i * beat); } } });
      run.t.push(setTimeout(async () => {
        stop(); const r = C.rhythmReport(hits, start, beat, count);
        const offs = hits.map(h => { const i = Math.round((h - start) / beat); return h - start - i * beat; }).sort((a, b) => a - b);
        const med = offs.length ? Math.round(offs[offs.length >> 1] * 1000) : 0;
        const side = !offs.length ? '' : Math.abs(med) <= 30 ? ' Ти б’єш точно в клацання.' : med < 0 ? ` Загалом ти поспішаєш на ${-med} мс.` : ` Загалом ти запізнюєшся на ${med} мс.`;
        say('rfb', r.text + side, r.ok ? 'ok' : 'bad'); $('rph').textContent = r.ok ? 'Вийшло!' : 'Спробуй ще раз.';
        if (rec) { const b = await rec; rec = null; if (b && $('rplay')) { $('rplay').hidden = false; $('rplay').onclick = () => playBack(b); } }
      }, (start + count * beat + 0.8 - ac.currentTime) * 1000 + st.lat));
    };
    // Запис (лише гітара) + ті самі клацання поверх, з тим самим відступом від початку запису.
    function playBack(b) {
      const a = new Audio(URL.createObjectURL(b)), ac = E.audio; E.mute(30);
      a.onplaying = () => { const base = ac.currentTime - (a.currentTime || 0); for (let k = 0; k < recInfo.n; k++) E.click(base + (recInfo.t0 - recInfo.at) + k * recInfo.beat, k % 4 === 0); };
      a.onended = () => { URL.revokeObjectURL(a.src); E.mute(0.3); };
      say('rfb', 'Слухай себе разом з метрономом.', 'mut'); a.play();
    }
    return stop;
  }

  // ---------- Ноти на грифі ----------
  // Я називаю ноту й струну, ти граєш. Перевіряю висоту ноти; чи та струна, перевір сам (та сама нота буває на різних струнах).
  const NL = { a: ['Лади 0-3', 3], b: ['Лади 0-5', 5], c: ['Лади 0-12', 12] };
  function notesTab(el) {
    let cur = null, lv = 'a', score = [0, 0], t0 = 0, times = [], wait = 0;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Ноти на грифі</h3>
<p>Я називаю ноту і струну, ти знаходиш її і граєш. Так вчаться ноти на грифі. Я перевіряю висоту ноти. Чи це саме та струна, стеж сам. Вправу склала програма, назви нот: ${U.srcLinks(SRC, ['tuning', 'staff'])}</p>
${micNote()}
<div class="row"><label>Рівень <select id="nl">${Object.entries(NL).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label><button id="nn" class="main">Почати / інша нота</button><button id="nh">Підказка</button></div>
<div class="card" style="text-align:center;margin-top:14px"><div class="bigchord" id="nq">—</div><p class="mut" id="ns"></p></div><div id="nfb" class="fb mut"></div><p class="mut" id="nsc"></p><div class="board" id="nb"></div></div>`;
    const target = () => C.midiAt(cur[0], cur[1]);
    const paint = (show) => { $('nsc').textContent = `Правильно: ${score[0]} з ${score[1]}` + (times.length ? ` · у середньому ${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(1)} с на ноту` : ''); $('nb').innerHTML = show && cur ? A.board([[cur[0], cur[1], 0]], [cur[0], cur[1], 0], false) : ''; };
    function fresh() {
      clearTimeout(wait); const top = NL[lv][1]; let c;
      do { c = [1 + Math.floor(Math.random() * 6), Math.floor(Math.random() * (top + 1))]; } while (cur && c[0] === cur[0] && c[1] === cur[1]);
      cur = c; score[1]++; t0 = Date.now();
      $('nq').textContent = C.fullName(target()); $('ns').textContent = `на струні ${cur[0]} (${C.nameOf(C.OPEN[cur[0]])})`; paint(false);
      say('nfb', E.on ? 'Знайди й зіграй.' : 'Щоб я перевірив, увімкни слух.', 'mut');
    }
    $('nl').onchange = () => { lv = $('nl').value; score = [0, 0]; times = []; fresh(); };
    $('nn').onclick = fresh;
    $('nh').onclick = () => { if (!cur) return; paint(true); say('nfb', `Лад ${cur[1] || '0 (відкрита)'}. Ця нота не рахується як правильна.`, 'mut'); cur.hint = true; };
    E.listen({
      onNote(m, near, n) {
        if (!cur || n < 4) return false;
        const t = target();
        if (near === t) {
          if (!cur.hint) { score[0]++; times.push((Date.now() - t0) / 1000); }
          say('nfb', `✓ ${C.fullName(t)}!`, 'ok'); paint(true);
          cur = null; wait = setTimeout(() => { if ($('nq') && !cur) fresh(); }, 1500); return true;
        }
        say('nfb', `Чую ${C.fullName(near)}, а треба ${C.fullName(t)}. ${near < t ? 'Вище (ближче до корпусу)' : 'Нижче (ближче до кілків)'} на цій струні.`, 'bad'); return true;
      },
      onUnsure() { say('nfb', 'Не впевнений, що чую. Грай одну струну.', 'mut'); }
    });
    return () => { clearTimeout(wait); E.listen(null); };
  }

  // ---------- Наосліп: струни й лади, не дивлячись на гриф ----------
  // Той самий крок, що в уроках «Струни наосліп» і «Лади наосліп», але без кінця: «Ще раз» скільки хочеш.
  const ALLF = [[1,0],[1,1],[1,3],[2,0],[2,1],[2,3],[3,0],[3,2],[4,0],[4,2],[4,3],[5,0],[5,2],[5,3],[6,0],[6,1],[6,3]];
  const BL = {
    S6: ['Відкриті струни', [[6,0],[5,0],[4,0],[3,0],[2,0],[1,0]], 'Струна 6 - найтовща, від неї рахуй.'],
    Fall: ['Вивчені ноти (лади 0-3)', ALLF, 'Вказівний на 1-му ладу, середній на 2-му, безіменний на 3-му.'],
    F05: ['Лади 0-5 на всіх струнах', [1, 2, 3, 4, 5, 6].flatMap(s => [0, 1, 2, 3, 4, 5].map(f => [s, f])), 'Бічні точки на краї грифа: лади 3 і 5.']
  };
  function blindTab(el) {
    let k = 'S6', clean = null;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Наосліп</h3>
<p>Я називаю струну (і лад), ти граєш, <b>не дивлячись на гриф</b>. Не встиг - покажу. Вийшло все вчасно - наступного разу дам менше часу. Порада з джерела: повільно, точність спершу, можна із заплющеними очима. ${U.srcLinks(SRC, ['blind', 'inlay'])}</p>
<div class="row"><label>Що тренуємо <select id="bs">${Object.entries(BL).map(([id, v]) => `<option value="${id}">${v[0]}</option>`).join('')}</select></label></div></div><div id="bw" style="margin-top:14px"></div>`;
    const mount = () => {
      if (clean) clean(); const b = BL[k];
      clean = window.Steps.mount($('bw'), { text: b[2], blind: b[1], n: 12, bk: k }, { pass() {}, gate() {} });
      const sb = $('selfB'); if (sb) sb.hidden = true;
    };
    $('bs').onchange = () => { k = $('bs').value; mount(); };
    mount();
    return () => { if (clean) clean(); };
  }

  // Хвилина наосліп у щоденному занятті: відкриті струни, а після уроку «Лади наосліп» - ще вивчені ноти.
  // Де частіше помиляєшся (st.notes: [вийшло, ні]), те випадає частіше.
  const learnedF = () => window.Course.LESSONS.filter(l => /^n\d$/.test(l.id) && st.done[l.id]).flatMap(l => l.steps[0].notes.map(x => [x[0], x[1]]));
  function dayBlind() {
    const seen = new Set(), base = [[6,0],[5,0],[4,0],[3,0],[2,0],[1,0], ...(st.done.blindF ? learnedF() : [])].filter(c => { const k = c.join('-'); if (seen.has(k)) return false; seen.add(k); return true; });
    const bad = c => { const v = st.notes[c.join('-')] || [0, 0]; return v[1] / (v[0] + v[1] + 1); };
    const pool = base.flatMap(c => Array(1 + Math.round(bad(c) * 4)).fill(c));
    const w = base.filter(c => (st.notes[c.join('-')] || [0, 0])[1] >= 2).sort((a, b) => bad(b) - bad(a))[0];
    return { pool, frets: base.length > 6, weak: w ? (w[1] ? `струна ${w[0]}, лад ${w[1]}` : `струна ${w[0]}`) : '' };
  }

  // ---------- Пісня по колу: акорди пісні під метроном, сама повторюється й прискорюється ----------
  // 4 клацання на акорд, коло пісні двічі. Акорд зараховано, якщо я почув його у його такті. Коло чисте (90%) - на 5 швидше; двічі погано - на 5 повільніше.
  function songLoopTab(el) {
    const SG = window.Course.LESSONS.filter(l => l.song);
    let sg = SG[0], seq = [], bpm = 60, run = null, fails = 0, loops = 0, top = 0, cur = -1, beat = -1, hit = [], start = 0;
    const B = 4, rk = () => sg.id + (st.pw ? ':5' : ''), rec = () => (st.sloop || {})[rk()];
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Пісня по колу</h3>
<p>Вибери пісню й натисни «Старт». Я рахую 4 клацання, потім акорди пісні йдуть <b>по колу</b>: на кожен акорд 4 клацання, бий униз на кожне. Коло вийшло чисто (9 з 10 акордів у свій такт) - наступне трохи швидше. Двічі поспіль не вийшло - сповільню. Грай, доки не натиснеш «Стоп».</p>
${micNote()}
<div class="row"><label>Пісня <select id="sgS">${SG.map((l, i) => `<option value="${i}">${esc(l.t)}${l.by ? ' · ' + esc(l.by) : ''}</option>`).join('')}</select></label><label class="chk"><input type="checkbox" id="sgP"${st.pw ? ' checked' : ''}> ⚡ Пауер-акорди (лише 2-3 товсті струни)</label></div></div>
<div class="grid" style="margin-top:14px"><div class="card" style="text-align:center"><div class="row" style="justify-content:center;gap:28px"><div><p class="eyebrow" style="margin:0">Темп</p><div class="tnote" id="sb">60</div></div><div><p class="eyebrow" style="margin:0">Коло</p><div class="tnote" id="sc">0</div></div></div>
<div class="bigchord" id="sch">—</div><p class="mut" id="snx">&nbsp;</p><div class="dots" id="sbt" style="justify-content:center"></div><div class="dots" id="sdt" style="justify-content:center;margin-top:8px"></div>
<p class="mut" id="sp">Натисни «Старт».</p>
<div class="row" style="justify-content:center"><button class="main big" id="sg">▶ Старт</button></div><p class="small mut" id="sr"></p></div>
<div class="board" id="sbd"></div></div><div id="sfb" class="fb mut"></div>
<p class="unsure">Метроном має звучати в навушниках, інакше я почую клацання замість гітари. Я чую акорд, а не напрямок руки.</p>`;
    const paint = () => {
      const c = cur >= 0 ? seq[cur] : seq[0];
      $('sch').textContent = cur >= 0 ? c : seq[0]; $('snx').textContent = cur >= 0 ? 'далі ' + seq[(cur + 1) % seq.length] : 'перший акорд';
      $('sbt').innerHTML = [0, 1, 2, 3].map(k => `<i class="${k === beat ? 'c' : k < beat ? 'd' : ''}"></i>`).join('');
      $('sdt').innerHTML = seq.map((x, k) => `<i class="${hit[k] ? 'd' : k === cur ? 'c' : ''}" title="${x}"></i>`).join('');
      $('sbd').innerHTML = A.board(window.Steps.shape(c), null, true); $('sb').textContent = bpm; $('sc').textContent = loops;
    };
    const recLine = () => { const r = rec(); $('sr').textContent = r && r.best ? `Твій рекорд: темп ${r.best} (${r.day}). Наступного разу почнемо з ${r.bpm}.` : 'Рекорду для цієї пісні ще немає. Почнемо повільно.'; };
    function pick() { if (run) return; sg = SG[+$('sgS').value]; const sq = st.pw ? sg.song.map(window.Course.toPw) : sg.song; seq = [...sq, ...sq]; bpm = (rec() && rec().bpm) || 60; cur = -1; beat = -1; hit = []; loops = 0; paint(); recLine(); }
    $('sgS').onchange = pick;
    $('sgP').onchange = () => { if (run) { $('sgP').checked = !!st.pw; return; } st.pw = $('sgP').checked; St.save(); pick(); };
    const lat = () => (st.lat || 0) / 1000;
    function stop(msg) {
      if (run) { run.t.forEach(clearTimeout); run = null; }
      E.listen(null); if (top) { St.log({ k: 'sloop', id: rk(), top, loops }); top = 0; }
      if (!$('sg')) return; $('sg').textContent = '▶ Старт'; $('sgS').disabled = false; cur = -1; beat = -1; paint(); $('sp').textContent = 'Натисни «Старт».';
      if (msg) say('sfb', msg, 'mut');
    }
    function save(okBpm) {
      st.sloop = st.sloop || {}; const r = st.sloop[rk()] || { best: 0 }, best = Math.max(r.best || 0, okBpm || 0);
      st.sloop[rk()] = { bpm: best || bpm, best, day: St.day() }; St.save(); recLine();
    }
    function loop(t0, count) {
      const ac = E.audio, q = 60 / bpm, L = lat(), at = (t, f) => run.t.push(setTimeout(f, Math.max(0, (t - ac.currentTime + L) * 1000)));
      for (let k = 0; k < count; k++) { E.click(t0 + k * q, k === 0); at(t0 + k * q, () => { cur = -1; beat = -1; paint(); $('sp').textContent = 'Слухай: ' + (count - k) + '…'; }); }
      start = t0 + count * q; hit = seq.map(() => false); const s0 = start;
      seq.forEach((_, k) => { for (let b = 0; b < B; b++) { const t = s0 + (k * B + b) * q; E.click(t, b === 0); at(t, () => { cur = k; beat = b; paint(); $('sp').textContent = 'Грай!'; }); } });
      at(s0 + seq.length * B * q + Math.min(0.4, q / 2), () => {
        loops++; const n = seq.length, ok = hit.filter(Boolean).length, need = Math.ceil(n * 0.9); let ch = '';
        if (ok >= need) { fails = 0; save(bpm); top = Math.max(top, bpm); if (bpm < 160) { bpm += 5; ch = ` Пришвидшую: ${bpm}.`; } }
        else if (ok < n * 0.6 && ++fails >= 2 && bpm > 30) { fails = 0; bpm -= 5; ch = ` Сповільнюю: ${bpm}.`; }
        say('sfb', `Коло ${loops}: у свій такт ${ok} з ${n}${ok >= need ? ' ✓' : `, треба ${need}`}.${ch}`, ok >= need ? 'ok' : 'mut');
        save(0); if (run) loop(ac.currentTime + 0.25, 2);
      });
    }
    $('sg').onclick = () => {
      if (run) return stop('Зупинено.');
      if (!E.on) return say('sfb', 'Спершу увімкни слух угорі.', 'bad');
      run = { t: [] }; fails = 0; loops = 0; top = 0; $('sg').textContent = '■ Стоп'; $('sgS').disabled = true; say('sfb', '', 'mut');
      E.listen({ onChord(v) {
        if (!run) return;
        // Акорд я впізнаю через ~0,45 с після удару: рахую від моменту удару.
        const t = E.audio.currentTime - 0.45 - lat(), q = 60 / bpm, k = Math.floor((t - start + q / 2) / (B * q));
        if (k < 0 || k >= seq.length || hit[k]) return;
        if (S.judgeChord(v, seq[k]).ok) { hit[k] = true; paint(); }
      } });
      loop(E.audio.currentTime + 0.3, 4);
    };
    pick();
    return () => stop();
  }

  // ---------- Виклик тижня: однакове завдання для мене й друга ----------
  // Завдання залежить лише від номера тижня, тож у друга той самий виклик. Час у «наосліп» сталий, щоб чесно порівнювати.
  const WEEK = [
    { id: 'bS', t: 'Наосліп: 12 відкритих струн', how: 'Я називаю струну, на кожну 3 секунди. Рахую, скільки разів ти влучив вчасно.', blind: [[6,0],[5,0],[4,0],[3,0],[2,0],[1,0]], T: 3 },
    { id: 'mEA', t: 'Хвилина переходів Em ↔ Am', how: 'Одна хвилина: скільки разів зміниш Em і Am. Рахую лише правильні акорди.', a: 'Em', b: 'Am' },
    { id: 'bF', t: 'Наосліп: ноти на струнах 1 і 2', how: 'Я називаю струну й лад (0, 1 або 3), на кожну 4 секунди. Рахую, скільки разів ти влучив вчасно.', blind: [[1,0],[1,1],[1,3],[2,0],[2,1],[2,3]], T: 4 },
    { id: 'mCG', t: 'Хвилина переходів C ↔ G', how: 'Одна хвилина: скільки разів зміниш C і G. Рахую лише правильні акорди.', a: 'C', b: 'G' }
  ];
  function weekKey() {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
    const w1 = new Date(d.getFullYear(), 0, 4), n = 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7);
    return { w: d.getFullYear() + '-W' + String(n).padStart(2, '0'), n };
  }
  function week() {
    const k = weekKey(), task = WEEK[k.n % WEEK.length];
    if (!st.wk || st.wk.w !== k.w) st.wk = { w: k.w, id: task.id, v: -1, e: 0, tries: 0, day: '' };
    return { task, me: st.wk };
  }
  const wkText = (task, v, e) => v < 0 ? 'ще не пробував' : task.blind ? `влучив ${v} з 12${e ? `, промахів ${e}` : ''}` : U.nw(v, 'chg');
  function weekLine(here) {
    const { task, me } = week();
    return `<div class="card wkC"><p class="eyebrow">🏆 Виклик тижня</p><p style="margin:4px 0"><b>${task.t}</b></p><p class="small mut" style="margin:0 0 10px">У друга цього тижня той самий виклик. Твій найкращий: <b>${wkText(task, me.v, me.e)}</b>. ${here ? 'Порівняти можна файлом, нижче.' : 'Порівняй файлом у «Мій прогрес» → «З другом».'}</p><button class="main" data-g="challenge">Спробувати</button></div>`;
  }
  U.screens.challenge = el => {
    const { task, me } = week(); let clean = null;
    el.innerHTML = `<p class="eyebrow">Виклик тижня · ${me.w}</p><h2>${task.t}</h2><p class="mut">${task.how} Спроб скільки завгодно, рахую найкращу.</p>
<p id="wkB" class="small"></p><div class="card" id="wkS" style="margin-top:14px"></div><div class="row" style="margin-top:14px"><button id="wkH">← На головну</button></div>`;
    const line = () => { $('wkB').innerHTML = `Твій найкращий цього тижня: <b>${wkText(task, me.v, me.e)}</b> · спроб ${me.tries}`; };
    const got = (v, e) => {
      me.tries++; const better = v > me.v || (v === me.v && e < me.e);
      if (better) { me.v = v; me.e = e; me.day = St.day(); }
      St.log({ k: 'week', w: me.w, id: task.id, v, e }); St.save(); line();
      U.toast(better ? 'Новий найкращий результат тижня! ' + wkText(task, v, e) : 'Результат: ' + wkText(task, v, e) + '. Найкращий лишається ' + wkText(task, me.v, me.e) + '.', 6000);
    };
    if (task.blind) { clean = window.Steps.mount($('wkS'), { text: 'Відведи очі від грифа й натисни «Старт».', blind: task.blind, n: 12, bk: 'wk', T: task.T, onEnd: (on, n, err) => got(on, err) }, { pass() {}, gate() {} }); const sb = $('selfB'); if (sb) sb.hidden = true; }
    else clean = switchTab($('wkS'), { a: task.a, b: task.b, onEnd: n => got(n, 0) });
    $('wkH').onclick = () => U.go('today');
    line();
    return () => { if (clean) clean(); };
  };

  // ---------- Мелодія по колу: сама повторюється й прискорюється ----------
  // Одна нота на одне клацання. Коло вийшло (9 з 10 нот вчасно) - наступне на 5 швидше; два кола поспіль погано - на 5 повільніше.
  // Рахую лише ноти, які почув у своє клацання (± пів удару). Нот, яких не почув, не вигадую.
  const MEL_STAGES = ['Перші звуки', 'Мелодія', 'Святкові мелодії', 'Рок'];
  const melodies = () => [...window.Course.LESSONS.filter(l => MEL_STAGES.includes(l.stage)).map(l => {
    const ns = l.steps.filter(s => s.notes && !s.chord); if (!ns.length) return null;
    return { id: l.id, t: l.t, notes: ns.reduce((a, b) => b.notes.length > a.notes.length ? b : a).notes };
  }).filter(Boolean),
  // Перебір пальцями (урок «Перебір»): кожен акорд - окреме коло, p i m a m i двічі. Ліва рука тримає акорд увесь час.
  ...window.Course.LESSONS.filter(l => l.stage === 'Перебір').flatMap(l => l.steps.filter(s => s.fp).map(s => ({ id: 'fp' + s.fp, t: 'Перебір ' + s.fp + ' (p i m a m i)', notes: s.notes })))];
  // Найважче місце мелодії: 4 ноти поспіль, де в мене записано найбільше помилок (st.notes: [правильно, не та]).
  // Показую, лише коли помилок там справді багато (у середньому понад чверть).
  function weakSpot(m) {
    const rate = c => { const v = st.notes[c[0] + '-' + c[1]]; return v && v[0] + v[1] >= 5 ? v[1] / (v[0] + v[1]) : 0; };
    let best = -1, top = 0.25 * 4;
    for (let i = 0; i + 4 <= m.notes.length; i++) { const r = m.notes.slice(i, i + 4).reduce((a, c) => a + rate(c), 0); if (r > top) { top = r; best = i; } }
    return best;
  }
  function loopTab(el, pre) {
    const [preId, preSeg] = String(pre || '').split('@');
    const M = melodies(); let mel = M.find(m => m.id === preId) || M[0], seg = 'all', notes = [], bpm = 60, run = null, fails = 0, loops = 0, top = 0, cur = -1, hit = [], start = 0;
    const segs = m => { const o = [['all', 'Уся мелодія (' + m.notes.length + ' нот)']], w = weakSpot(m); if (w >= 0) o.push(['w' + w, `⚠ Найважче місце: ноти ${w + 1}-${w + 4} (тут найбільше помилок)`]); if (m.notes.length > 10) for (let i = 0; i < m.notes.length; i += 8) o.push([String(i), `Ноти ${i + 1}-${Math.min(m.notes.length, i + 8)}`]); return o; };
    const key = () => mel.id + ':' + seg;
    const rec = () => (st.loop || {})[key()];
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Мелодія по колу</h3>
<p>Вибери мелодію й натисни «Старт». Я рахую 4 клацання, потім мелодія йде <b>по колу</b>: одна нота на одне клацання, без зупинок. Коли коло виходить чисто (9 з 10 нот вчасно), наступне буде трохи швидше. Двічі поспіль не вийшло: сповільню. Грай, доки не натиснеш «Стоп».</p>
${micNote()}
<div class="row"><label>Мелодія <select id="lm">${M.map((m, i) => `<option value="${i}"${m === mel ? ' selected' : ''}>${esc(m.t)}</option>`).join('')}</select></label><label>Шматок <select id="ls"></select></label></div></div>
<div class="card" style="margin-top:14px;text-align:center"><div class="row" style="justify-content:center;gap:28px"><div><p class="eyebrow" style="margin:0">Темп</p><div class="tnote" id="lb">60</div></div><div><p class="eyebrow" style="margin:0">Коло</p><div class="tnote" id="lc">0</div></div></div>
<p class="mut" id="lp">Натисни «Старт».</p><div class="scroll" id="lt"></div>
<div class="row" style="justify-content:center"><button class="main big" id="lg">▶ Старт</button><button id="ld" class="b2"><b>Послухати</b><small>як звучить у цьому темпі</small></button></div>
<p class="small mut" id="lr"></p></div><div id="lfb" class="fb mut"></div>
<p class="unsure">Метроном має звучати в навушниках, інакше я почую клацання замість гітари. Чи це саме та струна, стеж сам: я чую висоту ноти.</p>`;
    const paint = () => { const w = notes.length > 16 ? Math.max(0, Math.min(cur - 6, notes.length - 16)) : 0, part = notes.slice(w, w + 16); $('lt').innerHTML = A.tab(part, cur - w); $('lb').textContent = bpm; $('lc').textContent = loops; };
    const recLine = () => { const r = rec(); $('lr').textContent = r && r.best ? `Твій рекорд тут: темп ${r.best} (${r.day}). Наступного разу почнемо з ${r.bpm}.` : 'Рекорду для цього шматка ще немає.'; };
    function pick() {
      if (run) return; mel = M[+$('lm').value]; const o = segs(mel); if (!o.some(x => x[0] === seg)) seg = 'all';
      $('ls').innerHTML = o.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); $('ls').value = seg;
      notes = seg === 'all' ? mel.notes : seg[0] === 'w' ? mel.notes.slice(+seg.slice(1), +seg.slice(1) + 4) : mel.notes.slice(+seg, +seg + 8); bpm = (rec() && rec().bpm) || 60; cur = -1; loops = 0; paint(); recLine();
    }
    $('lm').onchange = () => { seg = 'all'; pick(); }; $('ls').onchange = () => { seg = $('ls').value; pick(); };
    const lat = () => (st.lat || 0) / 1000;
    function stop(msg) {
      if (run) { run.t.forEach(clearTimeout); run = null; }
      E.listen(null); if (top) { St.log({ k: 'loop', id: key(), top, loops }); top = 0; }
      if (!$('lg')) return; $('lg').textContent = '▶ Старт'; $('lm').disabled = $('ls').disabled = false; cur = -1; paint(); $('lp').textContent = 'Натисни «Старт».';
      if (msg) say('lfb', msg, 'mut');
    }
    function save(okBpm) {
      st.loop = st.loop || {}; const r = st.loop[key()] || { best: 0 };
      const best = Math.max(r.best || 0, okBpm || 0); // наступного разу починаємо з найшвидшого чистого темпу (розминка на знайомому)
      st.loop[key()] = { bpm: best || bpm, best, day: St.day() }; St.save(); recLine();
    }
    function loop(t0, count) {
      const ac = E.audio, q = 60 / bpm, L = lat(), at = (t, f) => run.t.push(setTimeout(f, Math.max(0, (t - ac.currentTime + L) * 1000)));
      for (let k = 0; k < count; k++) { E.click(t0 + k * q, k === 0); at(t0 + k * q, () => { cur = -1; paint(); $('lp').textContent = 'Слухай: ' + (count - k) + '…'; }); }
      start = t0 + count * q; hit = notes.map(() => false); const s0 = start;
      notes.forEach((_, k) => { const t = s0 + k * q; E.click(t, k === 0); at(t, () => { cur = k; paint(); $('lp').textContent = 'Грай!'; }); });
      at(s0 + notes.length * q + Math.min(0.4, q / 2), () => {
        loops++; const n = notes.length, ok = hit.filter(Boolean).length, need = Math.ceil(n * 0.9); let ch = '';
        if (ok >= need) { fails = 0; save(bpm); top = Math.max(top, bpm); if (bpm < 180) { bpm += 5; ch = ` Пришвидшую: ${bpm}.`; } }
        else if (ok < n * 0.6 && ++fails >= 2 && bpm > 30) { fails = 0; bpm -= 5; ch = ` Сповільнюю: ${bpm}.`; }
        say('lfb', `Коло ${loops}: вчасно ${ok} з ${n}${ok >= need ? ' ✓' : `, треба ${need}`}.${ch}`, ok >= need ? 'ok' : 'mut');
        save(0); if (run) loop(ac.currentTime + 0.25, 2);
      });
    }
    $('lg').onclick = () => {
      if (run) return stop('Зупинено.');
      if (!E.on) return say('lfb', 'Спершу увімкни слух угорі.', 'bad');
      run = { t: [] }; fails = 0; loops = 0; top = 0; $('lg').textContent = '■ Стоп'; $('lm').disabled = $('ls').disabled = true; say('lfb', '', 'mut');
      E.listen({ onNote(m, near, n, since) {
        if (!run || n < 3) return false;
        const t = E.audio.currentTime - (since || 0) - lat(), k = Math.round((t - start) / (60 / bpm));
        if (k < 0 || k >= notes.length || hit[k]) return true;
        if (near === C.midiAt(notes[k][0], notes[k][1])) { hit[k] = true; return true; }
        return true;
      }, onUnsure() {} });
      loop(E.audio.currentTime + 0.3, 4);
    };
    $('ld').onclick = () => { if (!run) E.playNotes(notes, 60 / bpm); };
    if (preSeg === 'w') { const w = weakSpot(mel); if (w >= 0) seg = 'w' + w; }
    pick();
    return () => stop();
  }


  // ---------- Повтори за мною ----------
  // Вправу склала програма: я граю 2-4 ноти, ти повторюєш їх на гітарі в тому ж порядку. Рахую лише ноти, які почув.
  function echoTab(el) {
    let ph = [], k = 0, playing = false, shown = false, tries = 0, score = [0, 0], wait = 0, len = st.echoLen || 2;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Повтори за мною</h3>
<p>Я граю коротку фразу з ${'2-4'} нот, а ти повторюєш її на гітарі в тому самому порядку. Слухати можна скільки завгодно. Підказка: спершу знайди першу ноту, далі слухай, вище чи нижче йде наступна. Вправу склала програма.</p>
${micNote()}
<div class="row"><label>Ноти <select id="el">${Object.entries(LV).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label>
<label>Довжина <select id="en">${[2, 3, 4].map(n => `<option value="${n}">${n} ноти</option>`).join('')}</select></label></div>
<div class="row" style="margin-top:10px"><button class="main" id="ep">▶ Послухати фразу</button><button id="es">Показати ноти</button><button id="ex">Інша фраза</button></div>
<div class="dots" id="ed" style="margin-top:12px"></div><div id="efb" class="fb mut"></div><p class="mut" id="esc"></p></div><div class="board" id="eb" style="margin-top:14px"></div>`;
    $('el').value = st.guessLv; $('en').value = String(len);
    const paint = () => {
      $('ed').innerHTML = ph.map((x, i) => `<i class="${i < k ? 'd' : i === k ? 'c' : ''}"></i>`).join('');
      $('esc').textContent = `Повторено: ${score[0]} з ${score[1]}`;
      $('eb').innerHTML = shown && ph.length ? A.board(ph.map(c => [c[0], c[1], 0]), ph[Math.min(k, ph.length - 1)], false) : '';
    };
    const hear = () => { if (!ph.length) return fresh(); playing = true; E.playNotes(ph, 0.8, i => { if (i < 0) playing = false; }); };
    function fresh() {
      clearTimeout(wait);
      const pool = LV[st.guessLv][1]; ph = [];
      while (ph.length < len) { const c = pool[Math.floor(Math.random() * pool.length)], p = ph[ph.length - 1]; if (p && pool.length > 1 && p[0] === c[0] && p[1] === c[1]) continue; ph.push(c); }
      k = 0; shown = false; tries = 0; score[1]++; paint(); hear();
      say('efb', E.on ? 'Послухай і повтори.' : 'Щоб я перевірив, увімкни слух.', 'mut');
    }
    $('el').onchange = () => { st.guessLv = $('el').value; St.save(); score = [0, 0]; fresh(); };
    $('en').onchange = () => { len = st.echoLen = +$('en').value; St.save(); score = [0, 0]; fresh(); };
    $('ep').onclick = hear;
    $('es').onclick = () => { if (!ph.length) return; shown = true; paint(); say('efb', 'Ось де ці ноти: ' + ph.map(c => `струна ${c[0]}, ${c[1] ? 'лад ' + c[1] : 'відкрита'}`).join(' → ') + '. Ця фраза не рахується як повторена.', 'mut'); };
    $('ex').onclick = fresh;
    E.listen({
      expect: () => ph.length && k < ph.length ? C.midiAt(ph[k][0], ph[k][1]) : null,
      onNote(m, near, n) {
        if (playing || !ph.length || k >= ph.length || n < 4) return false;
        const t = C.midiAt(ph[k][0], ph[k][1]);
        if (near === t) {
          k++; paint();
          if (k < ph.length) { say('efb', `✓ ${C.fullName(t)}. Далі ${k + 1}-а нота.`, 'ok'); return true; }
          if (!shown && tries < 3) score[0]++;
          say('efb', '✓ Уся фраза! Наступна за мить.', 'ok'); paint();
          wait = setTimeout(() => { if ($('eb')) fresh(); }, 1800); return true;
        }
        if (n < 8) return false;
        tries++;
        const prev = k ? C.midiAt(ph[k - 1][0], ph[k - 1][1]) : null;
        say('efb', `Я чую ${C.fullName(near)}, а ${k + 1}-а нота ${near < t ? 'вища' : 'нижча'}.` + (prev !== null ? ` Вона ${t > prev ? 'вища' : t < prev ? 'нижча' : 'така сама'}, ніж попередня.` : '') + ' Почни фразу з першої ноти.' + (tries >= 3 ? ' Можеш натиснути «Показати ноти».' : ''), 'bad');
        k = 0; paint(); return true;
      },
      onUnsure() {}
    });
    paint();
    return () => { clearTimeout(wait); E.listen(null); };
  }

  // ---------- Який акорд? ----------
  // Вправу склала програма: я граю акорд, ти вибираєш назву (або граєш його сам). Акорди - з пройдених уроків.
  function chordGuessTab(el) {
    const L = window.Course.LESSONS, has = id => st.done[id];
    let set = [...(has('minor') ? ['Em', 'Am', 'Dm'] : []), ...(has('major') ? ['E', 'A', 'D'] : []), ...(has('gc') ? ['G', 'C'] : []), ...(has('sev') ? ['A7', 'E7'] : [])];
    const early = set.length < 3; if (early) set = ['Em', 'Am', 'E', 'A'];
    let cur = null, score = [0, 0], tried = false, wait = 0;
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Який акорд?</h3>
<p>Я граю акорд, а ти вгадуєш, який це. Натисни назву або зіграй цей акорд на гітарі. Мінорні (з «m») звучать сумніше, мажорні - світліше. ${early ? 'Поки акорди з уроків ще не пройдено, вгадуємо з чотирьох: Em, Am, E, A.' : 'Акорди - з уроків, які ти вже пройшов.'} Вправу склала програма.</p>
${micNote()}
<div class="row"><button class="main" id="cp">▶ Послухати акорд</button><button id="cx">Інший акорд</button></div>
<div class="row" id="cb" style="margin-top:12px;flex-wrap:wrap">${set.map(n => `<button class="b2" data-c="${n}"><b>${n}</b><small>${/m$/.test(n) ? 'мінор' : /7$/.test(n) ? 'септакорд' : 'мажор'}</small></button>`).join('')}</div>
<div id="cfb" class="fb mut"></div><p class="mut" id="csc"></p></div>`;
    const paint = () => { $('csc').textContent = `Вгадано: ${score[0]} з ${score[1]}`; };
    const hear = () => { if (!cur) return fresh(); E.strumChord(cur); };
    function fresh() { clearTimeout(wait); let c; do { c = set[Math.floor(Math.random() * set.length)]; } while (c === cur && set.length > 1); cur = c; tried = false; score[1]++; paint(); hear(); say('cfb', 'Послухай. Який це акорд?', 'mut'); }
    function answer(n, played) {
      if (!cur) return;
      if (n === cur) { if (!tried) score[0]++; say('cfb', `✓ Так, це ${cur}!${played ? ' І ти його зіграв.' : ''} Наступний за мить.`, 'ok'); cur = null; paint(); wait = setTimeout(() => { if ($('cb')) fresh(); }, 1800); return; }
      tried = true; say('cfb', `Ні, це не ${n}. Послухай ще раз${/m$/.test(cur) !== /m$/.test(n) ? ': він звучить ' + (/m$/.test(cur) ? 'сумніше' : 'світліше') : ''}.`, 'bad');
    }
    el.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { E.strumChord(b.dataset.c); answer(b.dataset.c, false); }; });
    $('cp').onclick = hear; $('cx').onclick = fresh;
    E.listen({ onChord(v) { if (!cur) return; const n = set.find(x => S.judgeChord(v, x).ok); if (n) answer(n, true); } });
    paint();
    return () => { clearTimeout(wait); E.listen(null); };
  }

  window.Practice = { echoTab, chordGuessTab, weakSpot, melodies, blindTab, dayBlind, songLoopTab, week, weekLine, WEEK, loopTab, switchTab, warmTab, guessTab, latencyBox, rhythmTab, notesTab };
})();
