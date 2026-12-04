// Жива модель гітари: показує, що почула програма, і вчиться на відповідях «так» чи «ні».
(function () {
  const C = window.Core, T = window.Str, SC = window.Art.SC, $ = id => document.getElementById(id);
  const P = window.Pac;
  // збільшений гриф під гітарою
  let flip = false; // true: як на фото (струна 6 угорі, головка справа)
  const N0 = 60, SCALE = 1570, fx = f => N0 + SCALE * (1 - Math.pow(2, -f / 12)), X = f => flip ? 1200 - fx(f) : fx(f), Y = s => 34 + ((flip ? 7 - s : s) - 1) * 34, END = flip => flip ? 0 : 1200;
  const dotX = f => f ? (X(f) + X(f - 1)) / 2 : flip ? 1200 - 34 : 34;
  function model() {
    const o = [`<rect x="${flip ? 0 : N0}" y="10" width="${1200 - N0}" height="218" fill="#45251f"/>`];
    for (let i = 0; i < 9; i++) o.push(`<path d="M${flip ? 0 : N0} ${22 + i * 25}q300 ${i % 2 ? 8 : -8} 570 0t570 0" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="2"/>`);
    for (const f of [3, 5, 7, 9, 12, 15, 17, 19, 21]) for (const y of f === 12 ? [68, 170] : [119]) o.push(`<circle cx="${dotX(f)}" cy="${y}" r="8" fill="#f5f5f0"/>`);
    for (let f = 1; f <= 22; f++) o.push(`<rect x="${X(f) - 2.5}" y="10" width="5" height="218" rx="2" fill="#d9dfe2"/><text x="${dotX(f)}" y="254" text-anchor="middle" font-size="20" fill="var(--m)">${f}</text>`);
    o.push(`<rect x="${X(0) - 6}" y="8" width="12" height="222" rx="3" fill="#f4f1e6"/>`);
    for (let s = 1; s <= 6; s++) o.push(`<text x="${flip ? 1192 : 8}" y="${Y(s) + 7}" text-anchor="${flip ? 'end' : 'start'}" font-size="20" font-weight="700" fill="var(--d${s})">${s}</text><line id="zg${s}" x1="0" x2="1200" y1="${Y(s)}" y2="${Y(s)}" stroke="${SC[s]}" stroke-width="16" opacity="0"/><path id="zt${s}" d="" fill="none" stroke="${s > 3 ? '#cdb287' : '#f2f5f4'}" stroke-width="${1.5 + s * 0.7}"/>`);
    return `<svg id="lg" viewBox="${P.VB}" role="img" aria-label="Твоя Yamaha Pacifica 012"><g ${flip ? '' : 'transform="rotate(180 1025 945)"'}>${P.draw(true)}</g></svg><div class="lscroll"><svg id="lz" viewBox="0 0 1200 262" role="img" aria-label="Гриф зблизька">${o.join('')}<g id="lmk"></g></svg></div>`;
  }
  const rest = s => flip ? `M1172 ${Y(s)}H0` : `M28 ${Y(s)}H1200`;
  const nm = ([s, f]) => `струна ${s}, ${f ? 'лад ' + f : 'відкрита'}`;

  // x: { el, st, keep, say }. Повертає слухача для програми.
  function mount(x) {
    const { el, st, keep, play } = x; st.str = st.str || {}; st.score = st.score || [0, 0];
    let mode = 'play', cur = null, teach = null, base = 0, lastM = 0;
    el.innerHTML = `<div class="lmodes"><button data-m="play" class="b2 main"><b>Що я граю</b><small>покажу струну й ноту</small></button><button data-m="pull" class="b2"><b>Натяг струни</b><small>покажу, вище чи нижче</small></button><button data-m="teach" class="b2"><b>Запам'ятати мої струни</b><small>щоб рідше помилятися</small></button><button id="lf" class="b2"><b>Перевернути малюнок</b><small>дивитися з іншого боку</small></button></div><div id="lw" style="margin:18px 0 12px"></div><div class="lread" id="lr"></div>`;
    const draw = () => { $('lw').innerHTML = model(); };
    const idle = t => { cur = null; $('lr').innerHTML = `<p class="lbig">${t}</p>`; clear(); };
    function clear() { for (let s = 1; s <= 6; s++) { for (const k of ['sg', 'zg']) { $(k + s).setAttribute('opacity', 0); $(k + s).setAttribute('stroke', SC[s]); } $('pg' + s).setAttribute('fill', 'url(#pM)'); $('zt' + s).setAttribute('d', rest(s)); $('zt' + s).classList.remove('vib'); $('st' + s).classList.remove('vib'); } $('lmk').innerHTML = ''; }
    function glow(s, f, col) {
      const gx = f ? P.X(f) : P.NUT, g = $('sg' + s), z = $('zg' + s); g.setAttribute('x1', gx); g.setAttribute('y1', P.Y(s, gx)); g.setAttribute('opacity', 0.9);
      z.setAttribute('x1', X(f)); z.setAttribute('x2', END(flip)); z.setAttribute('opacity', 0.5); if (col) { g.setAttribute('stroke', col); z.setAttribute('stroke', col); }
      $('zt' + s).classList.add('vib'); $('st' + s).classList.add('vib'); $('pg' + s).setAttribute('fill', col || SC[s]);
    }
    function show(list, sure, best) {
      clear();
      $('lmk').innerHTML = list.map(([p]) => { const b = best && p[0] === best[0]; return b ? `<circle cx="${dotX(p[1])}" cy="${Y(p[0])}" r="16" fill="${SC[p[0]]}" stroke="#fff" stroke-width="${sure ? 4 : 0}"/><text x="${dotX(p[1])}" y="${Y(p[0]) + 6}" text-anchor="middle" font-size="16" font-weight="700" fill="#06201f">${p[1]}</text>` : `<circle cx="${dotX(p[1])}" cy="${Y(p[0])}" r="11" fill="none" stroke="${SC[p[0]]}" stroke-width="3" stroke-dasharray="4 4"/>`; }).join('');
      if (best) glow(best[0], best[1]);
    }
    const tally = () => { const [a, b] = st.score; return b ? `<span class="mut">Комп'ютер вгадав: <b>${a} з ${b}</b></span>` : ''; };
    function answer(ok, p) {
      if (cur.meas) T.learn(st.str, p[0], p[1], cur.meas.B);
      if (cur.best) { st.score[1]++; if (ok) st.score[0]++; } keep();
      show(cur.list, true, p); $('lr').innerHTML = `<p class="lbig">${ok ? 'Є! Запам\'ятав.' : 'Дякую, виправив: ' + nm(p) + '.'}</p><p>${tally()}</p>`; cur = null;
    }
    function ask(g, near, cents, meas) {
      cur = { best: g.best, list: g.list, meas }; const sure = g.p > 0.8;
      show(g.list, sure, g.best);
      const tune = Math.abs(cents) <= 10 ? '<span class="ok">звучить точно</span>' : `<span class="bad">${cents > 0 ? 'трохи зависоко' : 'трохи занизько'}</span>`;
      $('lr').innerHTML = `<p class="lbig" style="color:${g.best ? `var(--d${g.best[0]})` : 'var(--t)'}">${g.best ? nm(g.best) : 'Не впевнений, яка струна'}</p><p>${C.fullName(near)}, <span id="lc">${tune}</span>. ${g.list.length < 2 ? 'Інших місць для цієї ноти немає.' : sure ? 'Я впевнений.' : 'Не зовсім впевнений: пунктиром інші місця.'}</p><p id="lb" class="mut"></p>${g.list.length > 1 ? `<div class="row"><span>Я правильно побачив?</span>${g.best ? '<button class="main" id="ly">Так</button>' : ''}${g.list.filter(([p]) => !g.best || p[0] !== g.best[0]).map(([p], i) => `<button data-p="${p}" style="box-shadow:inset 0 0 0 3px ${SC[p[0]]}">Ні, ${nm(p)}</button>`).join('')} ${tally()}</div>` : ''}`;
      if ($('ly')) $('ly').onclick = () => cur && answer(true, g.best);
      $('lr').querySelectorAll('[data-p]').forEach(b => { b.onclick = () => cur && answer(false, b.dataset.p.split(',').map(Number)); });
    }
    const teachText = () => `Зіграй відкриту струну ${teach.s} (${C.nameOf(C.OPEN[teach.s])}). Раз ${teach.n + 1} з 3.`;
    function setMode(m) {
      mode = m; teach = null; el.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('main', b.dataset.m === m));
      idle(m === 'play' ? 'Клацни по струні або увімкни мікрофон і зіграй на гітарі' : m === 'pull' ? 'Зіграй відкриту струну, яку натягуєш' : '');
      if (m === 'teach') { teach = { s: 6, n: 0 }; $('lr').innerHTML = `<p class="lbig">${teachText()}</p><p class="mut">Спершу налаштуй гітару. Дай кожному звуку звучати секунду.</p>`; show([[[6, 0], 1]], true, [6, 0]); }
    }
    el.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => setMode(b.dataset.m); });
    $('lw').onclick = e => {
      if (mode !== 'play') return;
      const svg = e.target.closest('svg'); if (!svg) return; let s, f = 0;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      if (svg.id === 'lz') {
        s = Math.round((p.y - 34) / 34) + 1; if (s < 1 || s > 6) return; if (flip) s = 7 - s;
        const x = flip ? 1200 - p.x : p.x; if (x > N0) { f = 1; while (f < 22 && x > fx(f)) f++; }
      } else {
        let x = p.x, y = p.y; if (!flip) { x = 2050 - x; y = 1890 - y; } // головка справа
        if (x < 400 || x > 1545) return; s = Math.round(3.5 - (y - P.MID) / (10 + (P.NUT - x) / 1065 * 7)); if (s < 1 || s > 6) return;
        if (x < P.NUT && x > 722) { f = 1; while (f < 22 && x < P.X(f)) f++; }
      }
      cur = null; play(s, f); show([[[s, f], 1]], true, [s, f]);
      $('lr').innerHTML = `<p class="lbig" style="color:var(--d${s})">${nm([s, f])}</p><p>${C.fullName(C.midiAt(s, f))}. Це симулятор: звучить комп'ютер, гітара не потрібна.</p>`;
    };
    $('lf').onclick = () => { flip = !flip; draw(); setMode(mode); };
    draw(); setMode('play');

    return {
      mode: () => mode,
      // нота впевнена; w - звук за останню третину секунди
      note(m, w, rate) {
        const near = Math.round(m), cents = Math.round((m - near) * 100); base = lastM = m;
        if (mode === 'pull') return;
        const meas = T.stiffness(w, rate, C.freqOf(m));
        if (mode === 'teach') {
          const s = teach && teach.s; if (!s) return;
          if (Math.abs(m - C.OPEN[s]) > 0.35) { $('lr').innerHTML = `<p class="lbig">${teachText()}</p><p class="bad">Чую ${C.fullName(near)}. ${Math.abs(m - C.OPEN[s]) < 1 ? 'Спершу налаштуй цю струну.' : 'Це інша нота.'}</p>`; return; }
          if (!meas) { $('lr').innerHTML = `<p class="lbig">${teachText()}</p><p class="bad">Звук закороткий або тихий. Зіграй гучніше й дай звучати.</p>`; return; }
          if (!teach.n) teach.got = {};
          T.learn(teach.got, s, 0, meas.B); teach.n++;
          if (teach.n >= 3) { st.str[s] = teach.got[s]; teach.s--; teach.n = 0; keep(); }
          if (!teach.s) { teach = null; idle('Готово! Я вивчив усі шість струн.'); return; }
          show([[[teach.s, 0], 1]], true, [teach.s, 0]); $('lr').innerHTML = `<p class="lbig">${teachText()}</p>`; return;
        }
        const g = T.guess(near, meas, st.str);
        if (!g) return idle('Чую ' + C.fullName(near) + '. Такої ноти на цій гітарі в звичайному строю немає.');
        ask(g, near, cents, meas);
      },
      // плавна зміна висоти після удару: підтяжка
      track(m) {
        if (mode !== 'play' || !cur || !cur.best || Math.abs(m - lastM) > 0.6) return; lastM = m;
        const d = Math.round((m - base) * 100), [s, f] = cur.best; if (!$('lb')) return;
        if (f && d > 20) { const y = Y(s), k = Math.min(22, d / 9) * (y > 119 ? -1 : 1); $('zt' + s).setAttribute('d', `M${flip ? 1172 : 28} ${y}L${dotX(f)} ${y + k}L${END(flip)} ${y}`); $('lb').textContent = `Підтяжка: струна піднялась на ${d} центів (100 = один лад).`; }
      },
      pull(m) {
        if (mode !== 'pull') return; clear();
        const s = [1, 2, 3, 4, 5, 6].reduce((a, b) => Math.abs(m - C.OPEN[b]) < Math.abs(m - C.OPEN[a]) ? b : a, 1), c = Math.round((m - C.OPEN[s]) * 100);
        if (Math.abs(c) > 100) { $('lr').innerHTML = '<p class="lbig">Не знаю напевно, яка це струна</p><p>Звук далекий від потрібного. Нічого не крути наосліп: відкрий «Тюнер» і сам обери струну.</p>'; return; }
        const ok = Math.abs(c) <= 5, col = ok ? 'var(--ok)' : 'var(--bad)'; glow(s, 0, col);
        $('lr').innerHTML = `<p class="lbig" style="color:${col}">Струна ${s} (${C.nameOf(C.OPEN[s])}): ${ok ? 'натягнута правильно' : c < 0 ? 'слабко натягнута' : 'перетягнута'}</p><div class="pullbar"><i style="left:${50 + c / 2}%;background:${col}"></i></div><p>${C.tuneAdvice(m, s).text}</p>`;
      },
      mix() { if (mode === 'play') idle('Не впевнений: звучить кілька струн. Зіграй одну.'); }
    };
  }
  window.Live = { mount };
})();
