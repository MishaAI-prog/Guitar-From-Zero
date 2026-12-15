// «Ноти пісні»: уся пісня однією сторінкою табулатури (такти, лінії струн, лади), із курсором,
// повтором вибраних тактів і повільнішим темпом. Звук - той самий змодельований звук програми.
(function () {
  const C = window.Core, S = window.Song, E = window.Ear, St = window.Store, st = St.st, U = window.UI, { LESSONS: L, CH } = window.Course, $ = U.$, esc = U.esc;
  const STD = [40, 45, 50, 55, 59, 64]; // від товстої до тонкої
  const letter = m => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12];
  const STD_NAMES = STD.map(letter).reverse(); // зверху вниз, тонка перша

  // ---------- з чого робимо такти: bar = { len (с), chord, ev: [{ at (с від початку такту), n: [{ s, f, m }] }] } ----------
  // Мелодії курсу й .txt: тривалості нот не записані, тому рівно, по 8 нот у рядку.
  function fromNotes(list, step = 0.55) {
    const bars = [];
    for (let i = 0; i < list.length; i += 8) {
      const part = list.slice(i, i + 8);
      bars.push({ len: part.length * step, ev: part.map(([s, f], k) => ({ at: k * step, n: [{ s, f, m: C.midiAt(s, f) }] })) });
    }
    return { bars, names: STD_NAMES };
  }
  // Пісні-акорди: один такт - один акорд.
  function fromChords(seq) {
    return { names: STD_NAMES, bars: seq.map(c => ({ len: 2.4, chord: c, ev: [{ at: 0, n: CH[c].map((f, i) => f < 0 ? null : { s: 6 - i, f, m: C.midiAt(6 - i, f) }).filter(Boolean) }] })) };
  }
  // Ноти з часом: starts - початки тактів із файлу; без них ділимо по 8 нот.
  function byTime(events, starts) {
    const end = events.reduce((a, e) => Math.max(a, e.t + (e.d || 0.4)), 0), bars = [];
    if (starts && starts.length) {
      let k = 0;
      starts.forEach((t0, i) => {
        const t1 = i + 1 < starts.length ? starts[i + 1] : Math.max(end, t0 + 0.5), ev = [];
        while (k < events.length && events[k].t < t1 - 0.001) { ev.push({ at: Math.max(0, events[k].t - t0), n: events[k].n }); k++; }
        bars.push({ len: t1 - t0, ev });
      });
      while (bars.length && !bars[bars.length - 1].ev.length) bars.pop();
    } else for (let i = 0; i < events.length; i += 8) {
      const t0 = events[i].t, t1 = i + 8 < events.length ? events[i + 8].t : end;
      bars.push({ len: Math.max(0.3, t1 - t0), ev: events.slice(i, i + 8).map(e => ({ at: e.t - t0, n: e.n })) });
    }
    return bars;
  }
  // Guitar Pro: струни й лади такі, як у файлі (усі ноти, що звучать разом).
  function fromTrack(tr) {
    const tune = tr.tuning, N = tune.length, events = [];
    [...tr.notes].sort((a, b) => a.t - b.t).forEach(x => {
      if (x.gs === undefined) return;
      const note = { s: N - x.gs, f: x.f, m: x.m }, last = events[events.length - 1];
      if (last && x.t - last.t < 0.01) last.n.push(note); else events.push({ t: x.t, d: x.d, n: [note] });
    });
    const std = N === 6 && tune.every((m, i) => m === STD[i]) && !tr.capo;
    const warn = std ? '' : `У цьому файлі інший стрій${tr.capo ? ` і каподастр на ладу ${tr.capo}` : ''} (від товстої струни: ${tune.map(letter).join(' ')}). Лади показано, як у файлі: щоб звучало так само, перелаштуй гітару.`;
    return { bars: byTime(events, tr.bars), names: tune.map(letter).reverse(), warn };
  }
  // MIDI: мелодію розкладаємо на звичайний стрій (як у вправах), час лишаємо з файлу.
  function fromMelody(notes, times) {
    return { names: STD_NAMES, bars: byTime(notes.map(([s, f], i) => ({ t: times[i], d: 0.4, n: [{ s, f, m: C.midiAt(s, f) }] }))) };
  }

  // ---------- список усіх пісень програми ----------
  const SONG_STAGES = ['Мелодія', 'Святкові мелодії', 'Рок'];
  function songs() {
    const mel = window.Practice.melodies().filter(m => { const l = L.find(x => x.id === m.id); return l && SONG_STAGES.includes(l.stage); })
      .map(m => ({ t: m.t, kind: 'мелодія', make: () => fromNotes(m.notes) }));
    return [...mel, ...L.filter(l => l.song).map(l => ({ t: l.t, by: l.by, kind: 'акорди', make: () => fromChords(l.song) }))];
  }
  function list(el) {
    const S = songs();
    el.innerHTML = `<p class="mut" style="max-width:68ch">Уся пісня нотами на одній сторінці. Курсор іде за звуком, потрібні такти можна грати по колу й повільніше. Свої пісні відкривай у «Мої пісні».</p>
<div class="card">${S.map((s, i) => `<div class="songrow"><b class="grow">${esc(s.t)}${s.by ? ` <span class="mut small">${esc(s.by)}</span>` : ''}</b><span class="tag">${s.kind}</span><button data-sh="${i}" class="main">Відкрити</button></div>`).join('')}</div>`;
    el.querySelectorAll('[data-sh]').forEach(b => { b.onclick = () => { const s = S[+b.dataset.sh]; U.go('sheet', { t: s.t, back: ['game', 'sheet'], make: s.make }); }; });
  }

  // ---------- сторінка ----------
  function barSvg(bar, i, lines) {
    let gap = bar.len; bar.ev.forEach((e, k) => { if (k) gap = Math.min(gap, e.at - bar.ev[k - 1].at); });
    const w = Math.round(Math.min(720, Math.max(110, bar.ev.length * 30 + 24, gap > 0.01 ? 28 * bar.len / gap + 24 : 0))), H = 18 * (lines - 1) + 40;
    const y = s => 28 + (s - 1) * 18, x = at => 18 + (bar.len ? at / bar.len : 0) * (w - 28);
    const grid = Array.from({ length: lines }, (_, k) => `<line x1="0" x2="${w}" y1="${y(k + 1)}" y2="${y(k + 1)}"/>`).join('');
    const ev = bar.ev.map((e, k) => `<g data-e="${i}-${k}">${e.n.map(n => `<rect x="${x(e.at) - 9}" y="${y(n.s) - 9}" width="18" height="18" rx="5"/><text x="${x(e.at)}" y="${y(n.s) + 5}">${n.f}</text>`).join('')}</g>`).join('');
    return `<svg class="bar" data-b="${i}" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="button" aria-label="Такт ${i + 1}">${grid}<line class="bl" x1="0.5" x2="0.5" y1="${y(1)}" y2="${y(lines)}"/><text class="nr" x="4" y="12">${i + 1}${bar.chord ? ' · ' + esc(bar.chord) : ''}</text>${ev}</svg>`;
  }

  U.screens.sheet = (el, song) => {
    if (!song) return U.go('game', 'sheet');
    const data = song.make(), bars = data.bars;
    let timer = 0, sel = null, speed = 1, cur = null;
    el.innerHTML = `<div class="lhead"><div class="grow"><p class="eyebrow">Ноти пісні</p><h2>${esc(song.t)}</h2></div><button id="shBack" class="ghost">← Назад</button></div>
${data.warn ? `<div class="note">${esc(data.warn)}</div>` : ''}
<div class="shbar row"><button id="shPlay" class="main">▶ Грати</button><button id="shRe" title="З першого такту (або з початку вибраного шматка)">⏮ Спочатку</button><button id="shWait">🎯 Чекаю на тебе</button><button id="shSkip" hidden>Пропустити</button><label class="row">Темп <select id="shSpd"><option value="1">як є</option><option value="0.75">75%</option><option value="0.5">50%</option></select></label><button id="shAll" hidden>Прибрати повтор</button><span class="mut small grow" id="shInfo">Клацни такт, щоб повторювати його. Клацни ще один - повторю шматок між ними.</span></div>
<p class="small mut">Лінії зверху вниз: ${data.names.join(' ')}. Цифра - лад, 0 - відкрита струна.</p>
<p id="shSay" class="shsay" aria-live="polite"></p>
<div class="card sheet" id="shB">${bars.length ? bars.map((b, i) => barSvg(b, i, data.names.length)).join('') : '<p class="mut">Тут немає нот.</p>'}</div>`;
    $('shBack').onclick = () => U.go(...(song.back || ['game', 'sheet']));
    const barEl = i => el.querySelector(`[data-b="${i}"]`);
    const paintSel = () => {
      el.querySelectorAll('.bar').forEach(s => { const i = +s.dataset.b; s.classList.toggle('sel', !!sel && i >= sel[0] && i <= sel[1]); });
      $('shAll').hidden = !sel;
      if (sel) $('shInfo').textContent = sel[0] === sel[1] ? `По колу: такт ${sel[0] + 1}.` : `По колу: такти ${sel[0] + 1}-${sel[1] + 1}.`;
      else $('shInfo').textContent = 'Клацни такт, щоб повторювати його. Клацни ще один - повторю шматок між ними.';
    };
    const mark = (key, i) => {
      if (cur === key) return;
      el.querySelectorAll('.cur, .now').forEach(x => x.classList.remove('cur', 'now'));
      const g = key && el.querySelector(`[data-e="${key}"]`); cur = key;
      if (g) g.classList.add('cur');
      const b = i !== undefined && barEl(i); if (b) { b.classList.add('now'); const r = b.getBoundingClientRect(); if (r.top < 140 || r.bottom > innerHeight - 20) b.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    };
    function stop() {
      if (!timer) return;
      clearInterval(timer); timer = 0; E.quiet(); mark(null);
      if ($('shPlay')) $('shPlay').textContent = '▶ Грати';
    }
    // ---------- «Чекаю на тебе»: курсор стоїть, доки не почую правильну ноту чи акорд ----------
    let wait = null;
    const say = (t, cls) => { const p = $('shSay'); if (p) { p.textContent = t; p.className = 'shsay ' + (cls || ''); } };
    const what = x => x.chord ? 'акорд ' + x.chord : x.n.map(n => `струна ${n.s}, ${n.f ? 'лад ' + n.f : 'відкрита'}`).join(' + ');
    function stopWait() {
      if (!wait) return;
      wait = null; E.listen(null); mark(null);
      if ($('shWait')) { $('shWait').textContent = '🎯 Чекаю на тебе'; $('shSkip').hidden = true; }
    }
    function ask(before) { const x = wait.q[wait.j]; mark(x.key, x.i); say((before ? before + ' ' : '') + 'Грай: ' + what(x) + '.' + (x.n.length > 1 && !x.chord ? ' Досить, щоб я почув одну з цих нот.' : ''), before ? 'ok' : ''); }
    // ok: true - зіграно правильно, false - пропущено
    function advance(ok) {
      if (ok) { wait.ok++; E.cue('ok'); }
      if (++wait.j < wait.q.length) return ask(ok ? 'Є!' : 'Пропущено.');
      const res = `Правильно ${wait.ok} з ${wait.q.length}, помилок ${wait.err}.`;
      St.log({ k: 'sheet', on: wait.ok, n: wait.q.length, err: wait.err });
      if (sel) { wait.j = 0; wait.ok = 0; wait.err = 0; return ask(res + ' Ще коло.'); }
      stopWait(); say(res, 'ok');
    }
    // st.notes - статистика помилок по струнах і ладах; чужий стрій туди не пишемо.
    const count = (n, ok) => { if (data.warn || n.f > 22) return; const k = n.s + '-' + n.f, v = st.notes[k] = st.notes[k] || [0, 0]; v[ok ? 0 : 1]++; };
    function startWait() {
      stop(); stopWait(); if (!bars.length) return;
      if (!E.on) return say('Спершу увімкни слух угорі, тоді я чекатиму на тебе.', 'bad');
      const [a, b] = sel || [0, bars.length - 1], q = [];
      for (let i = a; i <= b; i++) bars[i].ev.forEach((e, k) => q.push({ n: e.n, chord: bars[i].chord, key: i + '-' + k, i }));
      if (!q.length) return;
      wait = { q, j: 0, ok: 0, err: 0 };
      $('shWait').textContent = '■ Досить'; $('shSkip').hidden = false;
      const top = () => wait.q[wait.j].n.reduce((x, y) => y.m > x.m ? y : x);
      E.listen(q[0].chord ? {
        onChord(v) {
          if (!wait) return;
          const r = S.judgeChord(v, wait.q[wait.j].chord);
          if (r.ok) advance(true); else { wait.err++; E.cue('bad'); say(r.text, 'bad'); }
        }
      } : {
        expect: () => wait ? top().m : null,
        onNote(mid, near, cnt) {
          if (!wait) return false;
          const hit = wait.q[wait.j].n.find(n => n.m === near);
          if (hit && cnt >= 4) { count(hit, true); advance(true); return true; }
          if (!hit && cnt >= 8) { const n = top(); wait.err++; count(n, false); E.cue('bad'); say(`Чую ${C.nameOf(near)}, а треба ${C.nameOf(n.m)}: ${what(wait.q[wait.j])}.`, 'bad'); return true; }
          return false;
        },
        onUnsure() { say('Чую кілька струн одразу. Заглуши зайві. Помилкою не рахую.', ''); }
      });
      ask();
    }
    function play() {
      stopWait(); stop(); if (!bars.length) return;
      E.ctx(); E.quiet();
      const [a, b] = sel || [0, bars.length - 1], loop = !!sel, q = [];
      let total = 0;
      for (let i = a; i <= b; i++) { bars[i].ev.forEach((e, k) => q.push({ at: total + e.at / speed, n: e.n, key: i + '-' + k, i })); total += bars[i].len / speed; }
      let t0 = E.now + 0.15, next = 0, shown = 0;
      $('shPlay').textContent = '■ Зупинити';
      timer = setInterval(() => {
        const now = E.now;
        // ставимо в чергу лише найближчі пів секунди: зупинка й повтор спрацьовують одразу
        while (next < q.length && t0 + q[next].at < now + 0.5) { const ev = q[next++]; ev.n.forEach((n, j) => E.pluck(n.m, t0 + ev.at + j * 0.03, ev.n.length > 1 ? 0.13 : 0.22)); }
        while (shown < q.length && t0 + q[shown].at <= now) { mark(q[shown].key, q[shown].i); shown++; }
        if (now >= t0 + total) { if (!loop) return stop(); t0 += total; next = 0; shown = 0; cur = null; }
      }, 40);
    }
    $('shPlay').onclick = () => timer ? stop() : play();
    $('shWait').onclick = () => { if (wait) { stopWait(); say(''); } else startWait(); };
    $('shSkip').onclick = () => { if (wait) advance(false); };
    $('shRe').onclick = () => { if (wait) return startWait(); scrollTo(0, 0); play(); };
    $('shSpd').onchange = () => { speed = +$('shSpd').value; if (timer) play(); };
    $('shAll').onclick = () => { sel = null; paintSel(); if (timer) play(); else if (wait) startWait(); };
    $('shB').onclick = e => {
      const s = e.target.closest('.bar'); if (!s) return; const i = +s.dataset.b;
      sel = sel && sel[0] === sel[1] && sel[0] !== i ? [Math.min(sel[0], i), Math.max(sel[0], i)] : [i, i];
      paintSel(); if (timer) play(); else if (wait) startWait();
    };
    return () => { stop(); stopWait(); };
  };

  window.Sheet = { list, songs, fromNotes, fromChords, fromTrack, fromMelody };
})();
