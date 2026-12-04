(function () {
  const C = window.Core, S = window.Song, A = window.Art, { LESSONS: L, SRC, CH, FG } = window.Course, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  let done = {};
  try { done = JSON.parse(localStorage.getItem('guitar-v2')) || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem('guitar-v2', JSON.stringify(done)); } catch (e) {} };
  let st = { notes: {}, days: {}, plan: {}, best: {}, gate: 0.004, vol: 0.9, boost: 'a', autoG: 1, my: {}, rep: {}, pass: {} };
  try { Object.assign(st, { skip: {} }, JSON.parse(localStorage.getItem('guitar-stats') || '{}')); } catch (e) {}
  for (const k of ['notes', 'days', 'plan', 'best', 'my', 'rep', 'pass', 'skip']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
  if (!['a', '1', '4', '12', '35'].includes(st.boost)) st.boost = 'a';
  for (const [k, v, hi] of [['gate', 0.004, 0.03], ['vol', 0.9, 1.5], ['autoG', 1, 40]]) if (!(st[k] > 0 && st[k] <= hi)) st[k] = v;
  const keep = () => { try { localStorage.setItem('guitar-stats', JSON.stringify(st)); } catch (e) {} };
  const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const mark = ([s, f], ok) => { const k = s + '-' + f, v = st.notes[k] = st.notes[k] || [0, 0]; v[ok ? 0 : 1]++; };
  let cleanup = null;
  const tuned = {}; let tuneMark = () => {};
  let heardAt = 0, live = null, lv = { on: 0, n: 0, c: null, done: true };
  setInterval(() => { if (an && Date.now() - heardAt < 8000) { st.days[day()] = (st.days[day()] || 0) + 1; keep(); } }, 1000);
  const main = h => { $('main').innerHTML = h; };
  const b2 = (id, t, x, c) => `<button id="${id}" class="b2 ${c || ''}"><b>${t}</b><small>${x}</small></button>`;
  const guide = (...a) => `<ol class="guide">${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const more = (t, h) => `<details class="card more"><summary>${t}</summary>${h}</details>`;
  let toastT = 0;
  const say = (t, c) => { const f = $('fb'); if (f) { f.textContent = t; f.className = 'fb ' + (c || ''); return; } if (!t || t.startsWith('Слухаю')) return; const b = $('toast'); b.textContent = t; b.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { b.hidden = true; }, 6000); };

  // ---------- звук ----------
  let ac, stream, an, an2, src, buf, buf2, strum = null, cal = null, metro = 0, session = 0, muteUntil = 0, onsetAt = 0, floor = 1, gain = null, ag = { t: 0, end: 0, pk: 0 }, lvH = { t: 0, end: 0, pk: 0, top: 0 }, lvT = 0;
  let mode = '', pr = null, hits = null, timers = [], tuneS = 6, voices = [], lead = null, nodes = [];
  const ctx = () => { if (!ac) ac = new AudioContext(); ac.resume(); return ac; };
  const tones = {}; let out = null;
  function pluck(m, t, vol) {
    if (!out) { const c = ac.createDynamicsCompressor(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; out = ac.createGain(); out.gain.value = st.vol; out.connect(lp); lp.connect(c); c.connect(ac.destination); }
    if (!tones[m]) { const x = C.tone(C.freqOf(m), ac.sampleRate, 1.8); tones[m] = ac.createBuffer(1, x.length, ac.sampleRate); tones[m].copyToChannel(x, 0); }
    const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = tones[m]; g.gain.value = (vol || 0.25) * 1.6; n.connect(g); g.connect(out); n.start(t); nodes.push(n);
    muteUntil = Math.max(muteUntil, t + 2.1); // програма не слухає сама себе
  }
  const strumPlay = name => { ctx(); const t = ac.currentTime + 0.05; shape({ name }).notes.forEach(([s, f], i) => pluck(C.midiAt(s, f), t + i * 0.035, 0.14)); };
  function click(t) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 1800; g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.05); nodes.push(o); }
  function quiet() { nodes.forEach(o => { try { o.stop(); } catch (e) {} }); nodes = []; stopRec(); timers.forEach(clearTimeout); timers = []; hits = null; muteUntil = ac ? ac.currentTime + 0.2 : 0; if (window.speechSynthesis) speechSynthesis.cancel(); }
  function stopMic() { session++; if (stream) stream.getTracks().forEach(t => t.stop()); if (src) src.disconnect(); stream = src = an = gain = null; $('mic').textContent = 'Увімкнути мікрофон'; $('mic').parentNode.classList.remove('on'); $('bar').style.width = 0; document.body.classList.remove('hear'); $('earT').textContent = 'Мікрофон вимкнено: я тебе не чую'; $('earT').className = ''; clearTimeout(lvT); if ($('path')) path(); }
  async function startMic(id) {
    stopMic(); const mine = session; ctx();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (mine !== session) { s.getTracks().forEach(t => t.stop()); return; }
      s.getAudioTracks()[0].onended = () => { if (stream === s) { stopMic(); say('Вхід звуку від\'єднався. Перевір кабель і натисни «Увімкнути мікрофон».', 'bad'); } };
      stream = s; src = ac.createMediaStreamSource(s); an = ac.createAnalyser(); an.fftSize = 4096; buf = new Float32Array(4096); an2 = ac.createAnalyser(); an2.fftSize = 16384; buf2 = new Float32Array(16384); const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70; gain = ac.createGain(); gain.gain.value = st.boost === 'a' ? st.autoG : +st.boost; src.connect(hp); hp.connect(gain); gain.connect(an); gain.connect(an2); // лише слухаємо; підсилення тільки в програмі, не в пристрої
      $('mic').textContent = 'Вимкнути мікрофон'; $('mic').parentNode.classList.add('on'); document.body.classList.add('hear'); $('earT').textContent = 'Я слухаю. Зіграй, і смужка рухатиметься'; if ($('path')) path();
      const list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
      if (mine !== session) return;
      const cur = s.getAudioTracks()[0].getSettings().deviceId;
      $('dev').replaceChildren(...list.map((d, i) => new Option(d.label || 'Вхід ' + (i + 1), d.deviceId, false, d.deviceId === cur))); $('dev').hidden = list.length < 2;
      say('Слухаю! Зіграй ноту.', 'mut');
    } catch (e) { stopMic(); say(e.name === 'NotAllowedError' ? 'Мікрофон не дозволено. Натисни «Увімкнути мікрофон» ще раз і вибери «Так». Якщо не питає, відкрий у Windows: Параметри, Конфіденційність, Мікрофон.' : 'Не знайшов мікрофон або він зайнятий.', 'bad'); }
  }
  // голос: лише той, що працює без інтернету
  let speak = false;
  function loadVoices() { voices = speechSynthesis.getVoices().filter(v => v.localService && /^uk/i.test(v.lang)); $('voice').hidden = !voices.length; }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function voice(h) { if (!speak || !voices.length) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(h.replace(/<[^>]+>/g, '')); u.voice = voices[0]; u.lang = voices[0].lang; speechSynthesis.speak(u); }

  // Для тюнера: точна висота; дуже послаблену струну 6 слухаємо грубіше.
  let th = [];
  const tuneHear = () => {
    const q = C.listen(buf, ac.sampleRate); let f = q.f; if (!f) { f = C.detect(buf, ac.sampleRate); if (!f || f >= 76) return null; }
    const now = ac.currentTime, m = C.midiOf(f); th = th.filter(x => now - x[0] < 0.45 && Math.abs(x[1] - m) < 1); th.push([now, m]);
    if (th.length < 3) return null; return C.freqOf(th.map(x => x[1]).sort((a, b) => a - b)[th.length >> 1]); // середнє з кількох: без стрибків
  };
  function tick() {
    if (!an) return;
    an.getFloatTimeDomainData(buf);
    const v = C.rms(buf.subarray(buf.length - 1024)), now = ac.currentTime;
    $('bar').style.width = Math.min(100, v * 500) + '%';
    if (cal) cal.push(v);
    // Підказка про гучність: після удару по струні дивимося, чи звук не тихий і не хрипить (ручка GAIN на інтерфейсі).
    if (gain && now >= muteUntil) {
      if (!lvH.t && v > floor * 3 && v > 0.0003 && now - lvH.end > 1) { lvH.t = now; lvH.pk = 0; lvH.top = 0; }
      if (lvH.t) {
        const g = gain.gain.value; let top = 0; for (let i = 0; i < buf.length; i++) top = Math.max(top, Math.abs(buf[i]));
        lvH.pk = Math.max(lvH.pk, v); lvH.top = Math.max(lvH.top, top / g);
        if (now - lvH.t > 0.6) {
          lvH.t = 0; lvH.end = now;
          const loud = lvH.top > 0.95, low = !loud && lvH.pk < st.gate * 5 && (st.boost !== 'a' || g >= 39);
          const e = $('earT'); e.className = loud || low ? 'bad' : 'ok';
          e.textContent = loud ? 'Занадто гучно, звук хрипить: поверни ручку GAIN трохи вліво' : low ? 'Тихо: поверни ручку GAIN вправо або вибери вищу чутливість' : 'Гучність добра';
          clearTimeout(lvT); lvT = setTimeout(() => { if (an) { e.className = ''; e.textContent = 'Я слухаю. Зіграй, і смужка рухатиметься'; } }, 5000);
        }
      }
    }
    // Сама чутливість: якщо удар по струні чути ледь-ледь, підсилюємо звук у програмі; якщо дуже гучно, зменшуємо.
    if (st.boost === 'a' && gain && now >= muteUntil) {
      if (!ag.t && v > floor * 3 && v > 0.0003 && now - ag.end > 0.6) { ag.t = now; ag.pk = v; }
      else if (ag.t) {
        ag.pk = Math.max(ag.pk, v);
        if (now - ag.t > 0.6) {
          const g = gain.gain.value; let n = g;
          if (ag.pk < st.gate * 5 && floor * 1.6 < 0.01) n = Math.min(40, g * 1.6); else if (ag.pk > 0.45) n = Math.max(1, g / 1.6);
          if (n !== g) { gain.gain.value = n; st.autoG = n; keep(); floor *= n / g; }
          ag.t = 0; ag.end = now;
        }
      }
    }
    const onset = now >= muteUntil && v > st.gate * 1.5 && v > floor * 1.6 && now - onsetAt > 0.15;
    floor = v < floor ? v : floor + (v - floor) * 0.25;
    if (onset) { th = []; onsetAt = now; heardAt = Date.now(); if (pr) pr.need = false; if (hits) hits.push(now); if (strum) strum.at = now + 0.45; }
    if (hits || now < muteUntil || (window.speechSynthesis && speechSynthesis.speaking)) return;
    if (strum) { if (strum.at && now >= strum.at) { strum.at = 0; an2.getFloatTimeDomainData(buf2); strum.hear(S.chroma(buf2, ac.sampleRate)); } return; }
    if (mode === 'git' && live) {
      if (onset) lv = { on: now, n: 0, c: null, done: false, mix: 0 };
      if (v < st.gate) return;
      if (live.mode() === 'pull') { const f = tuneHear(); if (f && now - lv.on > 0.15) live.pull(C.midiOf(f)); return; }
      const q = C.listen(buf, ac.sampleRate);
      if (!q.f) { if (!lv.done && now - lv.on > 0.4 && ++lv.mix === 10) { lv.done = true; live.mix(); } return; }
      const m = C.midiOf(q.f), k = Math.round(m); if (k === lv.c) lv.n++; else if (!lv.done) { lv.c = k; lv.n = 1; }
      if (lv.done) return live.track(m);
      if (lv.n > 3 && now - lv.on > 0.43) { lv.done = true; an2.getFloatTimeDomainData(buf2); live.note(m, buf2, ac.sampleRate); }
      return;
    }
    if (v < st.gate) { if (pr) { pr.cand = null; pr.st = 0; } return; }
    const nk = !pr && mode === 'learn' && window.Neck.on();
    if (!nk && mode !== 'tuner' && (!pr || pr.i >= pr.notes.length)) return;
    const hr = mode === 'tuner' ? { f: tuneHear() } : C.listen(buf, ac.sampleRate), f = hr.f;
    if (!f) { if (pr) { pr.st = 0; pr.mix = now - onsetAt > 0.25 ? (pr.mix || 0) + 1 : 0; if (pr.mix === 14) say('Не впевнений, що чую: звучить кілька струн або шум. Заглуши зайві струни й зіграй одну. Помилкою це не рахую.', 'mut'); } return; }
    if (pr) pr.mix = 0;
    const m = C.midiOf(f), near = Math.round(m);
    if (nk) { window.Neck.light(near); return; }
    if (mode === 'tuner') { const a = C.tuneAdvice(m, tuneS); setPin(a.cents); document.querySelector('.tun').classList.toggle('hit', a.state === 'ok'); if (a.state === 'ok') { (tuned[day()] = tuned[day()] || {})[tuneS] = 1; if (Object.keys(tuned[day()]).length === 6) planDone('tune'); if ($('ss')) tuneMark(); } return say(a.text, a.state === 'ok' ? 'ok' : 'bad'); }
    if ($('hear')) $('hear').textContent = C.fullName(near);
    if (near === pr.cand) pr.st++; else { pr.cand = near; pr.st = 1; }
    if (pr.st < 4 || now - onsetAt < 0.12 || (pr.need && near === pr.last)) return;
    const [s, fr] = pr.notes[pr.i], r = C.judge(m, s, fr);
    if (r.ok) { mark(pr.notes[pr.i], true); pr.last = near; pr.need = true; pr.st = 0; if (pr.o.my) pr.o.my(s, r.cents, v); step(r.text); }
    else if (pr.st === 8) { mark(pr.notes[pr.i], false); pr.err++; say(pr.o.hide ? `Чую ${C.fullName(near)}. Шукай ${C.fullName(C.midiAt(s, fr))} на струні ${s}.` : r.text, 'bad'); }
  }
  setInterval(tick, 40);

  function setPin(c) { $('pin').style.transform = `rotate(${Math.max(-70, Math.min(70, c * 1.4))}deg)`; $('cents').textContent = Math.abs(c) > 300 ? 'далеко' : (c > 0 ? '+' : '') + c + ' центів'; }
  const FING = ['', 'вказівний', 'середній', 'безіменний', 'мізинець'];
  const desc = ([s, f, p]) => `струна ${s}, ` + (f ? `лад ${f}${p ? ', ' + FING[p] : ''}` : 'відкрита');
  function step(t) {
    const hit = pr.notes[pr.i][0]; pr.i++;
    if (pr.i >= pr.notes.length) { paint(hit); const q = pr; $('demo').disabled = $('rec').disabled = $('skip').disabled = true; say(`Готово! Помилок: ${q.err}.`, 'ok'); return q.end(q.err, q.skip); }
    say((t || '').trim() + ' Далі: ' + (pr.o.hide ? 'наступна нота' : desc(pr.notes[pr.i])), 'ok'); paint(t && hit);
  }
  function target(c) {
    const n = pr.notes, m = c && C.midiAt(c[0], c[1]);
    $('pTar').style.setProperty('--k', c ? `var(--c${c[0]})` : 'var(--ok)');
    $('pTar').innerHTML = (c ? `<div class="hud"><div><small>Зіграй ноту</small><span class="num">${C.nameOf(m)}</span><span class="nm">${C.fullName(m).match(/\((.*)\)/)[1]}</span></div><dl><div><dt>Струна</dt><dd>${c[0]}</dd></div><div><dt>Лад</dt><dd>${pr.o.hide ? '?' : c[1]}</dd></div><div><dt>Палець</dt><dd>${pr.o.hide ? '?' : c[1] ? FING[c[2]] || '—' : 'не тисни'}</dd></div><div><dt>Я чую</dt><dd id="hear">—</dd></div></dl></div>` : '<div class="hud"><span class="num">✓</span><b class="nm">Зіграно</b></div>')
      + `<div class="dots">${n.map((x, k) => `<i class="${k < pr.i ? 'd' : k === pr.i ? 'c' : ''}"></i>`).join('')}</div>`;
  }
  function paint(vib) {
    const n = pr.notes, i = pr.i, c = n[i];
    $('pBoard').innerHTML = A.board(n, pr.o.hide ? null : c, pr.o.chord, vib); target(c);
    const from = Math.max(0, Math.min(i - 4, n.length - 16)), part = n.slice(from, from + 16);
    if (pr.o.hide) { $('pTab').innerHTML = '<button id="show">Показати місце</button>'; $('show').onclick = () => { $('pBoard').innerHTML = A.board(n, c); }; return; }
    $('pTab').innerHTML = A.tab(part, i - from) + (pr.o.staff ? A.staff(part, i - from) : '');
  }
  const coach0 = '<div class="coach"><div id="fb" class="fb mut" aria-live="polite"></div></div>', coach = coach0.replace('</div></div>', '</div><button class="main cmic">Увімкнути мікрофон</button></div>');
  document.addEventListener('click', e => { if (e.target.closest('.cmic')) startMic(); });
  const prHtml = `<div class="stage"><div class="card" id="pTar"></div>${coach}<div class="row foot">${b2('demo', '▶ Послухати зразок', 'як має звучати')}${b2('rec', '● Записати себе', '6 секунд, потім послухаєш')}${b2('again', '↺ Спочатку', 'з першої ноти')}${b2('skip', 'Пропустити ноту', 'рахується як помилка')}</div><div class="card" id="pBoard"></div><div class="card" id="pTab"></div></div>`;
  function practice(notes, o, end) {
    pr = { notes, o, end, i: 0, err: 0, skip: 0, st: 0, cand: null, last: null, need: false };
    $('demo').disabled = $('rec').disabled = $('skip').disabled = false;
    paint(); say('Грай: ' + (o.hide ? 'ноту вгорі, струна ' + notes[0][0] : desc(notes[0])), 'mut');
    $('rec').onclick = recSelf;
    $('again').onclick = () => { quiet(); practice(notes, o, end); };
    $('skip').onclick = () => { if (pr.i < notes.length) { pr.err++; pr.skip++; pr.need = false; pr.last = null; step(''); } };
    $('demo').onclick = () => {
      quiet(); ctx(); const q = pr, t = ac.currentTime + 0.1; let at = 0;
      notes.forEach((x, k) => {
        pluck(C.midiAt(x[0], x[1]), t + at, 0.2);
        timers.push(setTimeout(() => { if (pr === q) { $('pBoard').innerHTML = A.board(notes, x, o.chord, x[0]); } }, (0.1 + at) * 1000));
        at += o.times && k + 1 < notes.length ? Math.max(0.15, Math.min(2, (o.times[k + 1] - o.times[k]) / (o.speed || 1))) : 0.7;
      });
      muteUntil = t + at + 2; timers.push(setTimeout(() => { if (pr === q) paint(); }, (at + 0.6) * 1000));
    };
  }
  function enter(m) {
    const cl = cleanup; cleanup = null; if (cl) cl();
    quiet(); mode = m; pr = null; live = null; strum = null; cal = null; clearInterval(metro);
    if (lead) { lead.pause(); URL.revokeObjectURL(lead.src); lead = null; }
    ['tLearn', 'tTrain', 'tSong', 'tTune', 'tGit'].forEach(k => $(k).classList.toggle('main', { tLearn: 'learn', tTrain: 'train', tSong: 'song', tTune: 'tuner', tGit: 'git' }[k] === m));
    $('toast').hidden = true; scrollTo(0, 0);
  }

  // Запис себе: лише в пам'яті, 6 секунд, зникає після виходу зі сторінки.
  let mr = null, mine = null;
  function stopRec() { if (mr) { mr.onstop = null; try { mr.stop(); } catch (e) {} mr = null; } if (mine) { mine.pause(); URL.revokeObjectURL(mine.src); mine = null; } if ($('rec')) $('rec').firstElementChild.textContent = '● Записати себе'; }
  function recSelf() {
    if (!stream) return say('Спершу увімкни мікрофон.', 'bad');
    if (mr) return mr.stop();
    quiet(); const parts = [], b = $('rec'); mr = new MediaRecorder(stream);
    mr.ondataavailable = e => parts.push(e.data);
    mr.onstop = () => { mr = null; if (b) b.firstElementChild.textContent = '● Записати себе'; mine = new Audio(URL.createObjectURL(new Blob(parts, { type: parts[0] && parts[0].type }))); muteUntil = ac.currentTime + 8; mine.onended = () => { muteUntil = ac.currentTime + 0.3; say('Порівняй із зразком: натисни «Послухати зразок».', 'mut'); }; mine.play(); say('Ось як ти зіграв. Слухай.', 'mut'); };
    mr.start(); b.firstElementChild.textContent = '■ Досить, відтворити'; say('Записую 6 секунд. Грай!', 'mut'); timers.push(setTimeout(() => mr && mr.stop(), 6000));
  }

  // ---------- удар по акорду ----------
  function strumDrill(list, end, each) {
    const z = strum = { i: 0, err: 0, at: 0 };
    const draw = () => { const n = list[z.i % list.length]; $('sBoard').innerHTML = `<p class="row"><span class="big">${n}</span><span class="mut">${end ? (z.i + 1) + ' з ' + list.length : 'далі ' + list[(z.i + 1) % list.length]}</span></p>` + A.board(shape({ name: n }).notes, null, true) + '<p><button id="hc">▶ Послухати акорд</button></p>'; $('hc').onclick = () => { z.at = 0; strumPlay(n); }; };
    z.hear = v => {
      const r = S.judgeChord(v, list[z.i % list.length]);
      if (!r.ok) { z.err++; return say(r.text, 'bad'); }
      z.i++; say(r.text, 'ok'); if (each) each(z.i);
      if (end && z.i >= list.length) { strum = null; return end(z.err); }
      draw();
    };
    draw(); say(an ? 'Постав пальці й проведи по струнах.' : 'Спершу увімкни мікрофон.', 'mut');
  }

  // ---------- курс ----------
  const thumb = window.Thumb;
  const STG = [...new Set(L.map(l => l.stage))], hue = s => `var(--c${[6, 5, 4, 3, 2, 1][STG.indexOf(s) % 6]})`;
  const ring = (p, c) => `<svg class="ring" viewBox="0 0 80 80" style="${c ? 'color:' + c : ''}" aria-hidden="true"><circle class="r0" cx="40" cy="40" r="32" ${c ? 'style="stroke:var(--s3)"' : ''}/>${p ? `<circle class="r1" cx="40" cy="40" r="32" stroke-dasharray="${201 * p} 300"/>` : ''}</svg>`;
  const needs = l => (l.need || []).filter(id => !done[id]).map(id => L.find(x => x.id === id).t);
  const locked = l => !!l.song && !done[l.id] && needs(l).length > 0;
  const upNext = () => L.find(l => !done[l.id] && !st.skip[l.id] && !locked(l));
  function home() {
    enter('learn');
    const n = L.filter(l => done[l.id]).length, next = upNext(), steps = L.filter(l => !done[l.id]).reduce((a, l) => a + l.steps.length, 0);
    const pd = Object.keys(st.plan[day()] || {}).length, mins = Math.round((st.days[day()] || 0) / 60);
    const due = reviewList().length;
    let h = `<section class="hero"><div id="path"></div><div class="hpic" aria-hidden="true">${A.ART.guitar(true)}</div></section>
<div class="today"><button id="goPlan">${ring(pd / PLAN.length)}<span><b>${pd === PLAN.length ? 'План виконано' : 'Тренування на 15 хв'}</b>зроблено ${pd} з ${PLAN.length}. Відкрити →</span></button>${due ? `<button id="goRev"><span class="ico">${due}</span><span><b>Повторення</b>старі вправи, щоб не забути →</span></button>` : ''}<div>${ring(n / L.length)}<span><b>${n} з ${L.length} уроків</b>пройдено</span></div><div><span class="ico">${streak()}</span><span><b>днів поспіль</b>сьогодні ${mins} хв гри</span></div></div>
<h2 class="sec">Усі уроки</h2><p class="mut">Ідуть по порядку. Твій наступний урок виділено кольором. Клацни на розділ, щоб побачити його уроки.</p>`;
    let sg = '';
    L.forEach((l, i) => {
      if (l.stage !== sg) { sg = l.stage; const q = L.filter(x => x.stage === sg); const dn = q.filter(x => done[x.id]).length, op = q.includes(next) || (!next && !i); h += `${i ? '</div></details>' : ''}<details class="chap" style="--k:${hue(sg)}" ${op ? 'open' : ''}><summary><h3>${sg}</h3><div class="pips">${q.map(x => `<i class="${done[x.id] ? 'd' : ''}"></i>`).join('')}</div><span class="cnt">${dn === q.length ? '✓ пройдено' : op ? 'ти тут' : 'уроків: ' + q.length}</span></summary><div class="grid">`; }
      h += `<button class="tile ${done[l.id] ? 'done' : l === next ? 'next' : locked(l) ? 'lock' : ''}" data-i="${i}"><span class="th">${thumb(l)}</span><span class="tx"><b>${l.t}</b><small>${l.song ? l.by + '. ' : ''}${done[l.id] ? '✓ пройдено' : l === next ? (l.song ? 'Твоя наступна пісня' : 'Твій наступний урок') : locked(l) ? 'Спершу: ' + needs(l).join('; ') : st.skip[l.id] ? 'Пропущено' : 'кроків: ' + l.steps.length}</small></span></button>`;
    });
    main(h + `</div></details><h2 class="sec">Спробуй гриф</h2><div class="neck"><canvas id="nk" role="img" aria-label="Гриф гітари: клацни, щоб почути ноту"></canvas></div><p class="hint">Це для забави. Клацай по струнах, і ноти зазвучать. З увімкненим мікрофоном гриф покаже, де є нота твоєї гітари.</p>`);
    path();
    document.querySelectorAll('.tile').forEach(b => { b.onclick = () => { const l = L[+b.dataset.i]; if (locked(l)) return say('Пісня відкриється, коли пройдеш: ' + needs(l).join('; ') + '.'); lesson(+b.dataset.i, 0); }; });
    $('goPlan').onclick = train; if ($('goRev')) $('goRev').onclick = review;
    window.Neck.mount($('nk'), (s, f) => { ctx(); pluck(C.midiAt(s, f), ac.currentTime + 0.01, 0.2); });
  }
  // «Що робити зараз»: рівно один головний крок
  const isHard = s => !!(s.notes || s.strum || s.rhythm || s.pattern);
  function path() {
    const nx = upNext(), go = () => nx ? lesson(L.indexOf(nx), 0) : songs(), hard = !!nx && nx.steps.some(isHard);
    const set = [];
    if (hard) set.push(['mic', !!an, 'Увімкни мікрофон', 'Щоб я чув гітару й казав, що не так', 'Увімкнути мікрофон', () => startMic()]);
    if (hard && done.tune) set.push(['tune', !!(st.plan[day()] || {}).tune, 'Налаштуй гітару', '2 хвилини, раз на день', 'Відкрити тюнер', tuner]);
    set.push(['go', false, nx ? nx.t : 'Обери свою музику', nx ? (nx.song ? 'Твоя пісня' : 'Твій урок') + ', кроків: ' + nx.steps.length : 'Усі уроки пройдено', nx ? (Object.keys(done).length ? 'Відкрити урок' : 'Почати перший урок') : 'Моя музика', go]);
    const cur = set.findIndex(x => !x[1]);
    $('path').innerHTML = `<h2>${set.length > 1 ? 'Що робити зараз' : Object.keys(done).length ? 'Граємо далі' : 'Почнемо звідси'}</h2><ol class="path">${set.map((x, i) => `<li class="${x[1] ? 'd' : i === cur ? 'c' : ''}"><i>${x[1] ? '✓' : i + 1}</i><span><b>${x[2]}</b><small>${x[3]}</small></span>${x[1] ? '' : `<button data-p="${i}" class="${i === cur ? 'main' : ''}">${x[4]}${i === cur ? ' →' : ''}</button>`}</li>`).join('')}</ol>${hard ? '' : '<p>Мікрофон для цього уроку не потрібен.</p>'}`;
    $('path').querySelectorAll('[data-p]').forEach(b => { b.onclick = set[+b.dataset.p][5]; });
  }
  // наступний пункт плану на сьогодні
  function afterPlan() {
    const bar = $('np'); if (!bar) return; const d = st.plan[day()] || {}, p = PLAN.find(x => !d[x[0]]);
    bar.innerHTML = `<button class="main">${p ? 'Далі за планом: ' + p[1] : 'План на сьогодні виконано. До тренувань'} →</button>`; bar.firstChild.onclick = () => p ? ex(p[0]) : train();
  }
  function finish(i) {
    enter('learn'); const nx = upNext();
    main(`<div class="fin"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#12b76a"/><path d="M28 52l15 15 30-32" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg><h2>${L[i].song ? 'Пісню пройдено!' : 'Урок пройдено'}</h2><p class="say" style="margin:12px auto">${L[i].t}</p><div class="row" style="justify-content:center">${nx ? `<button class="main" id="go2">${nx.song ? 'Відкрито пісню' : 'Далі'}: ${nx.t}</button>` : ''}<button id="hm">До всіх уроків</button></div></div>`);
    if (nx) $('go2').onclick = () => lesson(L.indexOf(nx), 0);
    $('hm').onclick = home;
  }
  // ---------- вправа кроку: однакова в уроці й у повторенні ----------
  const V = window.Review, practiceStep = l => l.song ? l.steps[1] : [...l.steps].reverse().find(s => s.notes || s.strum || s.rhythm || s.pattern);
  const stepHtml = s => `${s.notes ? prHtml : ''}${s.strum ? `<div class="card" id="sBoard"></div>${coach}` : ''}${s.pattern ? `<div class="card beats">${s.names.map((x, i) => `<span><b>${x || '·'}</b>${i % 2 ? 'і' : i / 2 + 1}</span>`).join('')}</div>` : ''}
${s.rhythm || s.pattern ? `<div class="card"><div class="row"><label>Темп <select id="bpm"><option>40</option><option>50</option><option selected>60</option><option>80</option></select></label><button class="main" id="go">Старт</button><span class="mut">Почуєш 4 клацання, потім тиша: грай і рахуй уголос.</span></div></div>${coach}` : ''}`;
  // ok - вийшло; bad - спроба не вдалася
  function runStep(s, ok, bad) {
    const no = t => { say(t, 'bad'); if (bad) bad(); };
    if (s.notes) practice(s.notes, s, (err, skip) => {
      if (skip) return no('Є пропущені ноти. Натисни «Спочатку» і спробуй без пропусків.');
      if (err > V.limit(s.notes.length)) return no(`Зіграно, але помилок забагато: ${err}. Натисни «Спочатку» і грай повільніше.`);
      say(`Вийшло! Помилок: ${err}.`, 'ok'); ok();
    });
    if (s.rhythm) $('go').onclick = () => rhythm(s.rhythm, ok, null, bad);
    if (s.pattern) $('go').onclick = () => rhythm(2, ok, s.pattern, bad);
    const again = () => strumDrill(s.strum, e => {
      if (e <= V.limit(s.strum.length)) { say('Вийшло! Невдалих ударів: ' + e, 'ok'); return ok(); }
      if (bad) bad(); again(); say(`Невдалих ударів забагато: ${e}. Спробуй ще раз повільніше.`, 'bad');
    });
    if (s.strum) again();
  }
  const reviewList = () => V.due(st.rep, L.filter(l => done[l.id] && practiceStep(l)).map(l => l.id), V.today());
  function review() {
    enter('train'); const q = reviewList();
    if (!q.length) { main('<h2>Повторення</h2><p class="say">На сьогодні все повторено. Пройдені вправи повертатимуться самі: спершу завтра, потім рідше.</p><button class="main" id="bk">← До тренувань</button>'); $('bk').onclick = train; return; }
    const l = L.find(x => x.id === q[0]), s = practiceStep(l); let bads = 0, ended = false;
    main(`<p class="crumb">залишилось повторити: ${q.length}</p><h2>${l.t}</h2><p class="say">${s.text}</p>${stepHtml(s)}<div class="nextbar"><button id="bk">← До тренувань</button><button id="fail">Не виходить, повторю завтра</button><button class="main" id="nx" hidden>Далі →</button></div>`);
    const end = good => { if (ended) return; ended = true; const d = V.grade(st.rep, l.id, good, V.today()); keep(); $('fail').hidden = true; $('nx').hidden = false; say(good ? `Пам'ятаєш! Повторимо через ${d} дн.` : 'Нічого страшного. Повторимо завтра.', good ? 'ok' : 'mut'); };
    runStep(s, () => end(bads < 3), () => { bads++; });
    $('bk').onclick = train; $('nx').onclick = review; $('fail').onclick = () => { quiet(); strum = null; pr = null; end(false); };
  }

  // ---------- дзеркало ----------
  function mirror(view, back) {
    enter('train');
    main('<h2>Дзеркало</h2><p class="say">Подивись на свої руки поруч зі зразком. Я їх не оцінюю: перевіряєш ти. Відео нікуди не надсилається і зникає, коли вийдеш.</p><div id="mr"></div><p><button id="bk">← Назад</button></p>');
    cleanup = window.Mirror.mount({ el: $('mr'), art: A.ART, say, view: view || 'sit' }); $('bk').onclick = back || train;
  }

  // ---------- барабани й бас ----------
  function band() {
    enter('train');
    main('<h2>Грай із гуртом</h2><p class="say">Барабани й бас грають, ти граєш акорди. Поки звучить гурт, я тебе не оцінюю, бо мікрофон чує і його.</p><div id="bw"></div><p><button id="bk">← До тренувань</button></p>');
    $('bk').onclick = train; bandUI(window.Band.SEQ, 70);
  }
  function bandUI(SEQ, tempo) {
    const B = window.Band; let pl = null, t = 0, n = 0, on = false, shown = '', marks = [];
    $('bw').innerHTML = `<div class="row"><label${SEQ.length < 2 ? ' hidden' : ''}>Акорди <select id="bs">${SEQ.map((s, i) => `<option value="${i}">${s.join(' – ')}</option>`).join('')}</select></label><label>Стиль <select id="by">${Object.entries(B.STYLE).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label></div>
<div class="row" style="margin:16px 0"><label>Темп <b id="bn">${tempo}</b> <input type="range" id="bt" min="40" max="140" value="${tempo}" aria-label="Темп"></label><label>Гучність <input type="range" id="bv" min="0.1" max="1.2" step="0.1" value="0.7" aria-label="Гучність гурту"></label><button class="main" id="go">▶ Старт</button></div><div class="card"><p class="row"><span class="big" id="bc">–</span><span class="mut" id="bx"></span></p><div class="beats" id="bts"><span><b>1</b></span><span><b>2</b></span><span><b>3</b></span><span><b>4</b></span></div><div id="bb"></div></div>${coach0}`;
    const draw = c => { if (shown !== c) { shown = c; $('bb').innerHTML = A.board(shape({ name: c }).notes, null, true); } }, seq = () => SEQ[+$('bs').value];
    const stop = () => { on = false; clearInterval(metro); if (pl) pl.stop(); pl = null; marks.forEach(clearTimeout); marks = []; if (ac) muteUntil = ac.currentTime + 0.4; if ($('go')) $('go').textContent = '▶ Старт'; };
    const first = () => { draw(seq()[0]); $('bc').textContent = seq()[0]; $('bx').textContent = ''; };
    cleanup = stop; first(); say(SEQ.length < 2 ? 'Натисни «Старт».' : 'Обери акорди й натисни «Старт».', 'mut');
    $('bs').onchange = () => { stop(); first(); };
    $('bt').oninput = () => { $('bn').textContent = $('bt').value; }; $('bv').oninput = () => { if (pl) pl.vol(+$('bv').value); };
    const show = x => {
      if (!on) return;
      if (x.bar < 0) { if (x.count) say('Приготуйся: ' + x.count, 'mut'); }
      else if (x.e === 0) { $('bc').textContent = x.chord; $('bx').textContent = 'далі: ' + x.next; draw(x.chord); if (!x.bar) say('Граємо!', 'ok'); }
      const b = x.bar < 0 ? (x.count || 0) - 1 : x.e >> 1; if (b >= 0) document.querySelectorAll('#bts span').forEach((el, i) => el.classList.toggle('on', i === b));
    };
    $('go').onclick = () => {
      if (on) { stop(); return say('Зупинено.', 'mut'); }
      quiet(); ctx(); on = true; $('go').textContent = '■ Стоп'; pl = B.player(ac, +$('bv').value); t = ac.currentTime + 0.15; n = 0;
      metro = setInterval(() => {
        if (!on) return; muteUntil = ac.currentTime + 0.8; if (t < ac.currentTime - 0.1) t = ac.currentTime + 0.05; // вкладка спала
        while (t < ac.currentTime + 0.2) {
          const x = B.at(n, seq(), $('by').value); x.play.forEach(p => pl.hit(p, t, x.chord));
          marks.push(setTimeout(() => show(x), Math.max(0, (t - ac.currentTime) * 1000)));
          if (marks.length > 40) marks.splice(0, 20); t += 30 / +$('bt').value; n++;
        }
      }, 30);
    };
  }

  // ---------- звук для перевірки ----------
  function saveSound() {
    enter('git'); const W = window.Wav; let node = null, g = null, from = null, parts = [], got = 0, url = null, shown = -2;
    main(`<h2>Звук для перевірки</h2><p class="say">Запишу ${W.TOTAL} секунд: 2 секунди тиші, потім 12 звуків. Грай кожну струну один раз, коли скажу. Спершу налаштуй гітару.</p><p class="mut">Записується все, що чує мікрофон, тому помовч. Файл не надсилається сам: зберігаєш ти.</p><div class="card"><p class="big" id="wt">–</p><div class="prog"><i id="wp" style="width:0"></i></div><div class="row"><button class="main" id="go">● Почати запис</button></div><div id="wr"></div></div>${coach}<p><button id="bk">← Моя гітара</button></p>`);
    const halt = () => { if (!node) return; node.onaudioprocess = null; try { from.disconnect(node); } catch (e) {} node.disconnect(); g.disconnect(); node = null; };
    const reset = () => { halt(); if (url) URL.revokeObjectURL(url); url = null; parts = []; got = 0; shown = -2; };
    const idle = t => { reset(); $('go').textContent = '● Почати запис'; $('wt').textContent = '–'; $('wp').style.width = 0; say(t, 'mut'); };
    cleanup = reset; $('bk').onclick = myGuitar; say(an ? 'Натисни «Почати запис».' : 'Спершу увімкни мікрофон.', 'mut');
    $('go').onclick = () => {
      if (node) return idle('Запис скасовано.');
      if (!src) return say('Спершу увімкни мікрофон.', 'bad');
      reset(); $('wr').innerHTML = ''; const rate = ac.sampleRate; from = src;
      node = ac.createScriptProcessor(4096, 1, 1); g = ac.createGain(); g.gain.value = 0; from.connect(node); node.connect(g); g.connect(ac.destination); // на виході тиша: лише щоб запис ішов
      $('go').textContent = 'Скасувати';
      node.onaudioprocess = e => {
        if (src !== from) return idle('Мікрофон вимкнувся. Почни запис ще раз.');
        parts.push(new Float32Array(e.inputBuffer.getChannelData(0))); got += 4096; const sec = got / rate, k = sec < W.QUIET ? -1 : Math.floor((sec - W.QUIET) / W.SLOT);
        $('wp').style.width = Math.min(100, 100 * sec / W.TOTAL) + '%';
        if (k !== shown && k < W.LIST.length) { shown = k; $('wt').textContent = k < 0 ? 'Тиша…' : `Струна ${W.LIST[k][0]}, ${W.LIST[k][1] ? 'лад 5' : 'відкрита'}`; say(k < 0 ? 'Не чіпай струни.' : `Зіграй один раз і дай звучати. ${k + 1} з 12`, 'mut'); }
        if (sec < W.TOTAL) return;
        const pk = parts.reduce((a, p) => p.reduce((x, v) => Math.max(x, Math.abs(v)), a), 0), file = new Blob([W.encode(parts, rate)], { type: 'audio/wav' }); halt(); parts = [];
        url = URL.createObjectURL(file); $('go').textContent = '● Записати ще раз'; $('wt').textContent = 'Готово';
        $('wr').innerHTML = `<p><audio controls src="${url}"></audio></p><p><a class="dl" href="${url}" download="guitar-check.wav">Зберегти файл guitar-check.wav</a></p>`;
        say(pk > 0.98 ? 'Записано, але занадто гучно. Зменш гучність і запиши ще раз.' : pk < 0.02 ? 'Записано, але дуже тихо. Присунь мікрофон і запиши ще раз.' : 'Записано. Послухай і збережи файл.', pk > 0.98 || pk < 0.02 ? 'bad' : 'ok');
      };
    };
  }

  function lesson(i, k) {
    enter('learn');
    const l = L[i], s = l.steps[k], last = k + 1 === l.steps.length;
    $('main').style.setProperty('--k', hue(l.stage));
    main(`<p class="crumb"><b>${l.song ? 'Пісня, ' + l.by : l.stage}</b> крок ${k + 1} з ${l.steps.length}</p><h2>${l.t}</h2><div class="steps">${l.steps.map((_, q) => `<i class="${q < k ? 'd' : q === k ? 'c' : ''}"></i>`).join('')}</div>
${s.art ? `<div class="lsn"><div><p class="say">${s.text}</p></div><div class="card">${A.ART[s.art]()}</div></div>` : `<p class="say">${s.text}</p>`}${stepHtml(s)}${s.band ? '<div id="bw"></div>' : ''}${['sit', 'lap', 'thumb', 'press', 'pick'].includes(s.art) ? '<p>' + b2('toMir', 'Перевірити себе в дзеркалі', 'подивишся на себе через камеру') + '</p>' : ''}
<div class="nextbar"><button id="back">← ${k ? 'Попередній крок' : 'До всіх уроків'}</button><span class="why" id="why"></span><button id="next" class="main">${last ? 'Завершити урок ✓' : 'Наступний крок →'}</button></div>
<p class="src">Джерела: ${l.src.map(x => `<a href="${SRC[x][1]}" target="_blank" rel="noopener noreferrer">${SRC[x][0]}</a>`).join(' · ')}. Схеми намальовані для цього застосунку за описом із джерел.</p>`);
    const kl = document.querySelector('.lsn .keys'); if (kl) document.querySelector('.lsn > div').append(kl);
    voice(s.text);
    const key = l.id + '-' + k, hard = !!(s.notes || s.strum || s.rhythm || s.pattern);
    if (s.band) bandUI([s.band], 50);
    if (l.song && !done[l.id]) { const b = document.createElement('button'); b.textContent = 'Пропустити пісню'; b.onclick = () => { st.skip[l.id] = 1; keep(); home(); }; $('back').after(b); }
    const gate = () => { $('next').disabled = hard && !st.pass[key]; $('why').textContent = $('next').disabled ? 'Виконай вправу, і кнопка відкриється' : hard ? 'Вправу виконано, можна далі' : ''; };
    gate(); if (hard) runStep(s, () => { st.pass[key] = 1; keep(); gate(); });
    if ($('toMir')) $('toMir').onclick = () => mirror(s.art === 'lap' ? 'sit' : s.art, () => lesson(i, k));
    $('back').onclick = () => k ? lesson(i, k - 1) : home();
    $('next').onclick = () => {
      if (!last) return lesson(i, k + 1);
      const miss = done[l.id] ? -1 : l.steps.findIndex((x, q) => (x.notes || x.strum || x.rhythm || x.pattern) && !st.pass[l.id + '-' + q]);
      if (miss >= 0) { lesson(i, miss); return say('Цей крок ти пропустив. Пройди його, і урок буде завершено.', 'bad'); }
      done[l.id] = 1; save(); if (practiceStep(l)) { V.add(st.rep, l.id, V.today()); keep(); } planDone('song'); finish(i);
    };
    if (hard && !st.pass[key]) { const b = document.createElement('button'); b.textContent = 'Пропустити, повернусь пізніше'; b.onclick = () => last ? home() : lesson(i, k + 1); $('next').before(b); }
  }
  function rhythm(sub, ok, want, bad) {
    if (!an) return say('Спершу увімкни мікрофон.', 'bad');
    quiet(); const b = 60 / +$('bpm').value, t0 = ac.currentTime + 0.2, start = t0 + 4 * b, n = 8; hits = [];
    for (let i = 0; i < 4; i++) { click(t0 + i * b); timers.push(setTimeout(() => say('Приготуйся: ' + (i + 1), 'mut'), (0.2 + i * b) * 1000)); }
    for (let i = 0; i < n; i++) timers.push(setTimeout(() => { say((want && !want.includes(i) ? 'Пауза ' : 'Грай! ') + (i + 1) + ' / ' + n, 'mut'); document.querySelectorAll('.beats span').forEach((e, q) => e.classList.toggle('on', q === i)); }, (0.2 + (4 + i / sub) * b) * 1000));
    timers.push(setTimeout(() => { const r = want ? C.patternReport(hits, start, b / sub, want) : C.rhythmReport(hits, start, b / sub, n); hits = null; say(r.text, r.ok ? 'ok' : 'bad'); if (r.ok) ok(); else if (bad) bad(); }, (0.2 + (4 + (n - 0.4) / sub) * b + 0.15) * 1000));
  }

  // ---------- тренування ----------
  const spider = [1, 2, 3, 4, 5, 6].flatMap(s => [1, 2, 3, 4].map(f => [s, f, f]));
  const PLAN = [['tune', 'Налаштувати гітару', '2 хв', 'щоб струни звучали правильно'], ['spider', 'Павучок', '3 хв', 'розминка для пальців'], ['notes', 'Знайди ноту', '4 хв', 'вчиш, де яка нота'], ['change', 'Зміна акордів', '2 хв', 'швидко переставляєш пальці'], ['song', 'Моя музика або урок', '4 хв', 'граєш те, що подобається']];
  const planDone = k => { const d = st.plan[day()] = st.plan[day()] || {}; d[k] = 1; keep(); };
  function streak() { let n = 0, i = st.days[day()] ? 0 : 1; while ((st.days[day(i)] || 0) > 0) { n++; i++; } return n; }
  function weak() { return Object.entries(st.notes).map(([k, v]) => ({ n: k.split('-').map(Number), r: v[1] / (v[0] + v[1]), e: v[1] })).filter(x => x.e > 1 && x.r > 0.2).sort((a, b) => b.r - a.r).slice(0, 6).map(x => [x.n[0], x.n[1], x.n[1] && x.n[1] < 5 ? x.n[1] : 0]); }
  function train() {
    enter('train');
    const d = st.plan[day()] || {}, w = weak(), mx = Math.max(60, ...[0, 1, 2, 3, 4, 5, 6].map(i => st.days[day(i)] || 0));
    main(`<h2>Тренування</h2><p class="say">Натисни «Почати» і роби пункти по черзі. Або обери одну вправу нижче.</p><div class="two tr"><div class="card"><h3 style="margin:0 0 8px">План на сьогодні: 15 хвилин</h3>${PLAN.map(([k, t, m, x]) => `<button class="plan ${d[k] ? 'done' : ''}" data-k="${k}"><i>${d[k] ? '✓' : ''}</i><b>${t}<small class="mut">${x}</small></b><small class="mut">${m}</small></button>`).join('')}<p>${PLAN.every(p => d[p[0]]) ? '<b class="ok">На сьогодні все зроблено!</b>' : `<button class="main wide" id="startP">${Object.keys(d).length ? 'Продовжити' : 'Почати'}: ${PLAN.find(p => !d[p[0]])[1]} →</button>`}</p></div>
<div class="card"><h3 style="margin:0 0 8px">Останні 7 днів</h3><div class="week">${[6, 5, 4, 3, 2, 1, 0].map(i => { const v = st.days[day(i)] || 0; return `<div title="${Math.round(v / 60)} хв"><span>${v ? Math.max(1, Math.round(v / 60)) : ''}</span><i style="height:${Math.round(110 * v / mx)}px"></i>${['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][new Date(Date.now() - i * 864e5).getDay()]}</div>`; }).join('')}</div><p class="mut">Хвилини гри. Днів поспіль: <b class="ok">${streak()}</b></p></div></div>
${[['Вчитися', [['chords', 'Акорди', 'Усі акорди з уроків: де ставити пальці і як звучить', 5, 'M8 4v32M16 4v32M24 4v32M32 4v32M8 12h24M8 20h24M14 16v.1M22 24v.1M30 16v.1'], ['notes', 'Знайди ноту', 'Я називаю ноту, ти шукаєш її на грифі', 3, 'M17 5a12 12 0 1 0 .1 0M26 26l10 10'], ['change', 'Зміна акордів', 'Переставляй пальці: скільки разів за хвилину', 2, 'M4 13h28l-7-7M36 27H8l7 7'], ['spider', 'Павучок', 'Розминка для пальців на всіх струнах', 6, 'M4 8h32M4 16h32M4 24h32M4 32h32M10 8v0M17 16v0M24 24v0M31 32v0'], ['weak', 'Слабкі місця', w.length ? 'Нот із частими помилками: ' + w.length : 'Ноти, де ти часто помиляєшся. Поки немає даних', 1, 'M20 4l16 30H4ZM20 15v9M20 29v.1'], ['review', 'Повторення', reviewList().length ? 'Чекає вправ: ' + reviewList().length : 'Старі вправи, щоб не забути. На сьогодні все', 4, 'M33 20a13 13 0 1 1-4-9M33 4v8h-8']]], ['Грати в ритмі', [['band', 'Грай із гуртом', 'Барабани й бас грають разом із тобою', 6, 'M6 16c0-4 28-4 28 0v12c0 4-28 4-28 0ZM6 16c0 4 28 4 28 0M10 4l8 9M32 4l-9 9'], ['metro', 'Метроном', 'Рівно клацає, щоб грати в ритмі', 5, 'M13 4h14l7 32H6ZM20 30L31 9M9 27h22']]], ['Перевірити себе', [['sound', 'Перевірка звуку', 'Чи добре я чую твою гітару', 4, 'M5 10h6l8-6v32l-8-6H5ZM26 14q6 6 0 12M31 9q11 11 0 22'], ['mirror', 'Дзеркало', 'Подивись на свої руки через камеру', 3, 'M4 10h22v20H4ZM26 17l10-6v18l-10-6']]]].map(([g, a]) => `<h3>${g}</h3><div class="grid">${a.map(([k, t, x, c, p]) => `<button class="tile ex" style="--k:var(--c${c})" data-k="${k}"><svg viewBox="0 0 40 40"><path d="${p}"/></svg><span class="tx"><b>${t}</b><small>${x}</small></span></button>`).join('')}</div>`).join('')}
<div class="card backup"><h3 style="margin:0 0 6px">Резервна копія прогресу</h3><p class="mut" style="margin:0 0 12px">Пройдені уроки, хвилини гри, помилки й налаштування. Збережи файл, і якщо зміниш комп'ютер, завантаж його назад. Твої пісні в копію не входять: їхні файли й так у тебе.</p><div class="row">${b2('bSave', '⬇ Зберегти прогрес у файл', 'потрапить у теку «Завантаження»')}${b2('bLoad', '⬆ Завантажити прогрес', 'з файлу, збереженого раніше')}</div><input type="file" id="bFile" accept=".json,application/json" hidden><p id="bMsg" class="mut"></p></div>`);
    document.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => ex(b.dataset.k); });
    $('bSave').onclick = () => {
      const blob = new Blob([JSON.stringify({ app: 'guitar-from-zero', v: 1, at: new Date().toISOString(), done, stats: st }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'gitara-progres-' + day() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      $('bMsg').textContent = 'Файл збережено в теку «Завантаження». Скопіюй його кудись у надійне місце, наприклад на флешку.';
    };
    $('bLoad').onclick = () => $('bFile').click();
    $('bFile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      let d = null; try { if (f.size < 3e6) d = JSON.parse(await f.text()); } catch (x) {}
      const obj = x => x && typeof x === 'object' && !Array.isArray(x);
      if (!obj(d) || d.app !== 'guitar-from-zero' || !obj(d.done) || !obj(d.stats)) { $('bMsg').innerHTML = '<b class="bad">Це не файл прогресу цієї програми. Нічого не змінено.</b>'; return; }
      if (!confirm('Замінити теперішній прогрес прогресом із файлу від ' + String(d.at || '').slice(0, 10) + '? Пройдених уроків у файлі: ' + Object.keys(d.done).length + '.')) return;
      try { localStorage.setItem('guitar-v2', JSON.stringify(d.done)); localStorage.setItem('guitar-stats', JSON.stringify(d.stats)); } catch (x) { $('bMsg').innerHTML = '<b class="bad">Не вдалося записати. Нічого не змінено.</b>'; return; }
      location.reload();
    };
    if ($('startP')) $('startP').onclick = () => ex(PLAN.find(p => !d[p[0]])[0]);
  }
  function ex(k) {
    if (k === 'tune') return tuner();
    if (k === 'song') return songs();
    if (k === 'review') return review();
    if (k === 'band') return band();
    if (k === 'mirror') return mirror();
    if (k === 'sound') return sound();
    if (k === 'metro') return metronome();
    if (k === 'chords') return chords();
    if (k === 'change') return change();
    if (k === 'spider') return drill('Павучок', 'Один палець на лад. Повільно й рівно.', spider, {}, 'spider');
    if (k === 'weak') { const w = weak(); return w.length ? drill('Слабкі місця', 'Ноти, на яких ти помиляєшся найчастіше.', [...w, ...w], { staff: true }, '') : say('Поки немає слабких місць. Спершу пройди кілька уроків або «Знайди ноту».'); }
    const all = []; for (let s = 1; s <= 6; s++) for (let f = 0; f <= 4; f++) if (!C.nameOf(C.midiAt(s, f)).includes('#')) all.push([s, f, f]);
    const pool = [...all, ...weak().filter(x => x[1] <= 4)], q = []; while (q.length < 10) { const x = pool[Math.floor(Math.random() * pool.length)], l = q[q.length - 1]; if (!l || l[0] !== x[0] || l[1] !== x[1]) q.push(x); }
    drill('Знайди ноту', 'Угорі назва ноти й струна. Знайди лад сам (від 0 до 4).', q, { hide: true }, 'notes');
  }
  function drill(t, x, notes, o, key) {
    enter('train');
    main(`<h2>${t}</h2><p class="say">${x}</p>${prHtml}<div class="nextbar"><button id="bk">← До тренувань</button><span id="np"></span></div>`); $('bk').onclick = train;
    practice(notes, o, (e, skip) => { keep(); if (key && !skip) planDone(key); say(skip && key ? `Готово, але з пропусками: ${skip}. Щоб пункт зарахувався, зіграй без пропусків.` : `Готово! Помилок: ${e}.`, skip ? 'mut' : 'ok'); if (key) afterPlan(); });
  }
  function change() {
    enter('train'); const ns = Object.keys(CH), opt = c => ns.map(n => `<option ${n === c ? 'selected' : ''}>${n}</option>`).join('');
    main(`<h2>Зміна акордів</h2>${guide('Увімкни мікрофон', 'Обери два акорди', 'Натисни «Старт» і хвилину грай їх по черзі')}<div class="row"><select id="c1">${opt('Em')}</select><select id="c2">${opt('Am')}</select><button class="main" id="go">▶ Старт, 1 хвилина</button><span class="big" id="cnt">0</span><span id="left" class="mut"></span></div><div class="card" id="sBoard"></div>${coach}<div class="nextbar"><button id="bk">← До тренувань</button><span id="np"></span></div>`);
    $('bk').onclick = train;
    const pre = () => { $('sBoard').innerHTML = `<div class="pre">${['c1', 'c2'].map(k => `<div><span class="big">${$(k).value}</span>${A.board(shape({ name: $(k).value }).notes, null, true)}</div>`).join('')}</div>`; };
    const stopRun = () => { quiet(); strum = null; $('left').textContent = ''; pre(); say(an ? 'Ось твої акорди. Натисни «Старт».' : 'Спершу увімкни мікрофон.', 'mut'); };
    stopRun(); $('c1').onchange = $('c2').onchange = stopRun;
    $('go').onclick = () => {
      if (!an) return say('Спершу увімкни мікрофон.', 'bad');
      const a = $('c1').value, b = $('c2').value; if (a === b) return say('Обери два різні акорди.', 'bad');
      quiet(); let n = 0; $('cnt').textContent = 0; strumDrill([a, b], null, i => { n = i; $('cnt').textContent = i; });
      for (let k = 0; k <= 60; k += 1) timers.push(setTimeout(() => { $('left').textContent = 'залишилось ' + (60 - k) + ' с'; }, k * 1000));
      timers.push(setTimeout(() => { strum = null; const key = [a, b].sort().join('-'), old = st.best[key] || 0; st.best[key] = Math.max(old, n); if (n) planDone('change'); keep(); afterPlan(); say(`Правильних ударів: ${n}. Рекорд: ${st.best[key]}.${n > old ? ' Новий рекорд!' : ''}`, 'ok'); }, 60000));
    };
  }
  // Довідник: лише акорди, яких навчають уроки (форми й пальці з джерела уроків).
  const CHN = { E: 'Мі мажор', Em: 'Мі мінор', A: 'Ля мажор', Am: 'Ля мінор', D: 'Ре мажор', Dm: 'Ре мінор', G: 'Соль мажор', C: 'До мажор' };
  function chords() {
    enter('train');
    const where = n => L.findIndex(l => l.steps.some(x => x.chord === n));
    const card = n => {
      const f = CH[n], fg = FG[n], rows = f.map((x, i) => { const s = 6 - i; return `<li><b>Струна ${s}:</b> ${x < 0 ? '<span class="mut">не грати</span>' : x === 0 ? 'відкрита, не тиснути' : `лад ${x}, ${FING[fg[i]] || 'палець'}`}</li>`; }).join('');
      const li = where(n);
      return `<div class="card chd"><div class="chh"><span class="big">${n}</span><span class="mut">${CHN[n]}</span></div>${A.board(shape({ name: n }).notes, null, true)}<ul class="chl">${rows}</ul><div class="row">${b2('cs' + n, '▶ Акорд', 'усі струни разом')}${b2('cp' + n, '▶ По струнах', 'кожна окремо')}${li >= 0 ? b2('cl' + n, 'Урок →', esc(L[li].t)) : ''}</div></div>`;
    };
    main(`<h2>Акорди</h2><p class="say">Тут усі акорди з уроків. Постав пальці, як на схемі, і грай струни по одній: так почуєш, яка не звучить.</p><div class="grid chg">${Object.keys(CH).map(card).join('')}</div><div class="nextbar"><button id="bk">← До тренувань</button></div>`);
    $('bk').onclick = train;
    for (const n of Object.keys(CH)) {
      $('cs' + n).onclick = () => { quiet(); strumPlay(n); };
      $('cp' + n).onclick = () => { quiet(); ctx(); const t = ac.currentTime + 0.05; shape({ name: n }).notes.forEach(([s, f], i) => pluck(C.midiAt(s, f), t + i * 0.45, 0.3)); };
      if ($('cl' + n)) $('cl' + n).onclick = () => { const i = where(n); lesson(i, L[i].steps.findIndex(x => x.chord === n)); }
    }
  }
  function metronome() {
    enter('train');
    main(`<h2>Метроном</h2><p class="say">Рівно клацає, щоб ти грав у ритмі. Пересунь повзунок: ліворуч повільніше, праворуч швидше.</p><div class="card tun"><div class="num" id="bt" style="margin:0">80</div><p class="mut">ударів за хвилину</p><input type="range" id="rg" min="40" max="200" value="80" style="width:100%" aria-label="Темп"><div class="beats" id="bts"><span><b>1</b></span><span><b>2</b></span><span><b>3</b></span><span><b>4</b></span></div><label class="up"><input type="checkbox" id="up"> Поступово прискорювати <select id="upTo" aria-label="До якого темпу">${[100, 120, 140, 160].map(v => `<option value="${v}">до ${v}</option>`).join('')}</select></label><p class="mut" id="upT">Кожні 8 тактів метроном додає 4 удари за хвилину. Якщо збиваєшся, натисни «Стоп» і почни повільніше.</p><button class="main" id="go">Старт</button></div><button id="bk">← До тренувань</button>`);
    $('bk').onclick = train; $('rg').oninput = () => { $('bt').textContent = $('rg').value; };
    let on = false;
    $('go').onclick = () => {
      on = !on; $('go').textContent = on ? 'Стоп' : 'Старт'; clearInterval(metro); quiet(); if (!on) return;
      ctx(); let t = ac.currentTime + 0.1, k = 0;
      metro = setInterval(() => { while (t < ac.currentTime + 0.15) { click(t); const q = k % 4; timers.push(setTimeout(() => document.querySelectorAll('#bts span').forEach((e, i) => e.classList.toggle('on', i === q)), (t - ac.currentTime) * 1000)); t += 60 / +$('rg').value; k++; if ($('up').checked && k % 32 === 0 && +$('rg').value < +$('upTo').value) { $('rg').value = Math.min(+$('upTo').value, +$('rg').value + 4); $('bt').textContent = $('rg').value; } } if (timers.length > 50) timers.splice(0, 40); if (nodes.length > 50) nodes.splice(0, 40); }, 40);
    };
  }
  function sound() {
    enter('train');
    main(`<h2>Перевірка звуку</h2>${guide('Увімкни мікрофон', 'Натисни кнопку й 3 секунди не шуми', 'Зіграй 6 струн по одній')}<button class="main" id="go">Почати: 3 секунди тиші</button><div id="res"></div>${coach}<p><button id="bk">← До тренувань</button></p>`);
    $('bk').onclick = train;
    $('go').onclick = () => {
      if (!an) return say('Спершу увімкни мікрофон угорі праворуч.', 'bad');
      quiet(); pr = null; cal = []; say('Тихо... слухаю шум кімнати.', 'mut');
      timers.push(setTimeout(() => {
        const a = [...cal].sort((x, y) => x - y), noise = a[Math.floor(a.length * 0.9)] || 0; cal = null;
        st.gate = Math.max(0.003, Math.min(0.03, noise * 2.5)); keep();
        $('res').innerHTML = `<p class="${noise > 0.012 ? 'bad' : 'ok'}">${noise > 0.012 ? 'Шумно. Відійди від вентилятора або підніми гучність гітари.' : 'Тихо, добре.'}</p>` + prHtml.replace(coach, '');
        cal = [];
        practice([[6, 0, 0], [5, 0, 0], [4, 0, 0], [3, 0, 0], [2, 0, 0], [1, 0, 0]], { my: (s, c, v) => { st.my[s] = [c, v, day()]; keep(); } }, (e, skip) => {
          const pk = Math.max(0, ...(cal || [])); cal = null;
          say(skip ? 'Не всі струни почув. Присунь мікрофон або налаштуй гітару.' : pk > 0.6 ? 'Чую все, але занадто гучно: зменш гучність.' : pk < st.gate * 4 ? 'Чую, але слабко: присунь гітару ближче до мікрофона або вибери вищу чутливість угорі.' : 'Чудово, чую всі струни!', skip || pk > 0.6 || pk < st.gate * 4 ? 'bad' : 'ok');
        });
      }, 3200));
    };
  }

  // ---------- моя гітара ----------
  function myGuitar() {
    enter('git');
    const rows = [['Мензура', '648 мм (25-1/2")'], ['Лади', '22'], ['Радіус накладки', '350 мм'], ['Гриф', 'клен, на болтах'], ['Звукознімачі', 'біля грифа й посередині сингли, біля бриджа хамбакер'], ['Перемикач', '5 положень'], ['Ручки', 'гучність і тембр'], ['Бридж', 'вінтажне тремоло'], ['Струни за паспортом', '.009 - .042']];
    main(`<h2>Моя гітара</h2><p class="say">Клацай по струнах на малюнку, щоб почути їх. Або увімкни мікрофон і грай на справжній: я покажу, яку струну почув.</p><div class="card" id="lv"></div><div class="two"><div class="card"><h3 style="margin-top:0">Як я чую твою гітару</h3>${[6, 5, 4, 3, 2, 1].map(s => { const q = st.my[s]; return `<p class="sr" style="--k:var(--c${s})"><b>${s} ${C.nameOf(C.OPEN[s])}</b><span class="${q ? (Math.abs(q[0]) <= 15 ? 'ok' : 'bad') : 'mut'}">${q ? (q[2] === day() ? '' : 'раніше: ') + (Math.abs(q[0]) <= 15 ? 'чую, налаштована' : q[0] > 0 ? 'чую, зависока' : 'чую, занизька') : 'ще не перевірена'}</span></p>`; }).join('')}<div class="row">${b2('sc', 'Перевірити звук', 'чи добре я чую струни', 'main')}${b2('sv', 'Зберегти звук у файл', 'якщо я чую неправильно')}</div></div>
<div class="card"><h3 style="margin-top:0">Гучність зразків</h3><input id="vl" type="range" min="0.1" max="1.5" step="0.1" value="${st.vol}" style="width:100%" aria-label="Гучність зразків"><p class="mut">Наскільки голосно я граю зразки. На справжню гітару не впливає.</p><p><button id="vt">▶ Послухати, як голосно</button></p></div></div>
${more('Програма не міняє гітару', `<p>Вона працює як симулятор: слухає вхід звуку й малює підказки. Сигналів у гітару не надсилає.</p><p>Кілочки, ручки й перемикач крутиш тільки ти.</p>`)}${more('Щоб не вивчити неправильно', `<p>Почни з тюнера і перевірки звуку.</p><p>Якщо я не впевнений, то так і скажу. Це не рахується помилкою.</p><p>Я чую висоту звуку, але не бачу рук. Одну ноту можна зіграти на різних струнах, тому струну вгадую за тембром і можу помилитися. Відповідай «Так» або «Ні».</p>`)}${more('Паспорт гітари', `<dl class="spec">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>`)}
<p class="src">Дані: <a href="https://shop.usa.yamaha.com/en/p/instruments/guitars-basses-amps/guitar-type/beginner-guitars/pac012-pacifica-electric-guitar" target="_blank" rel="noopener noreferrer">сторінка Yamaha USA</a>. Якщо на твоїй уже інші струни, навчанню це не шкодить. Модель намальовано за твоїм фото.</p>`);
    live = window.Live.mount({ el: $('lv'), st, keep, play: (s, f) => { ctx(); pluck(C.midiAt(s, f), ac.currentTime + 0.01, 0.2); } });
    $('sc').onclick = sound; $('sv').onclick = saveSound; $('vl').oninput = () => { st.vol = +$('vl').value; if (out) out.gain.value = st.vol; keep(); };
    $('vt').onclick = () => { ctx(); [40, 45, 50, 55, 59, 64].forEach((m, i) => pluck(m, ac.currentTime + 0.05 + i * 0.35, 0.2)); };
  }

  // ---------- тюнер ----------
  function tuner() {
    enter('tuner');
    main(`<h2>Тюнер</h2>${guide('Увімкни мікрофон', 'Зіграй виділену струну, нічого не притискаючи', 'Крути кілочок, поки стрілка не стане посередині')}${coach}<div class="card tun"><div><svg viewBox="0 0 400 215" style="width:100%;max-width:520px" role="img" aria-label="Шкала тюнера">${Array.from({ length: 41 }, (_, i) => { const g = Math.abs(i - 20); return `<line x1="200" x2="200" y1="${g % 5 ? 28 : 18}" y2="44" stroke="${g < 2 ? '#12b76a' : g < 9 ? '#e0a100' : '#e0483a'}" stroke-width="${g % 5 ? 2.5 : 4.5}" stroke-linecap="round" transform="rotate(${(i - 20) * 3.5} 200 200)"/>`; }).join('')}<g id="pin"><path d="M200 48L207 74H193Z" fill="var(--t)"/></g></svg><div class="num" id="tn"></div><p id="cents" class="mut">—</p><div class="row tb">${b2('ref', '▶ Послухати зразок', 'як має звучати ця струна')} <span id="nt"></span></div></div><div><p class="mut">1. Яку струну налаштовуємо</p><div class="pegs" id="ss"></div><p class="mut">2. Який кілочок крутити</p><svg id="hd" viewBox="1410 864 420 190" role="img" aria-label="Кілочки головки">${window.Pac.draw(true)}</svg><p class="mut" id="hp"></p></div></div><div class="row" style="justify-content:center"><span id="np"></span></div>`);
    tuneMark = () => { const ok = tuned[day()] || {}; [...$('ss').children].forEach((b, i) => b.classList.toggle('ok6', !!ok[6 - i])); const nx = [6, 5, 4, 3, 2, 1].find(s => !ok[s]); $('nt').innerHTML = ok[tuneS] && nx ? `<button class="main">Далі струна ${nx} →</button>` : ''; if ($('nt').firstChild) $('nt').firstChild.onclick = () => pick(nx); if (!nx && !$('np').firstChild) afterPlan(); };
    say(an ? 'Зіграй струну ' + tuneS : 'Спершу увімкни мікрофон.', 'mut');
    const pick = s => { tuneS = s; setPin(0); document.querySelector('.tun').classList.remove('hit'); $('cents').textContent = '—'; say('Зіграй струну ' + s, 'mut'); p(); tuneMark(); };
    const ord = ['', 'шостий', "п'ятий", 'четвертий', 'третій', 'другий', 'перший'];
    const head = () => { for (let s = 1; s <= 6; s++) { const on = s === tuneS, e = $('pg' + s), l = $('st' + s); e.setAttribute('fill', on ? `var(--c${s})` : 'url(#pM)'); e.setAttribute('stroke', on ? '#11161a' : '#707a7f'); e.setAttribute('stroke-width', on ? 4 : 2); l.setAttribute('stroke', on ? `var(--c${s})` : s > 3 ? '#d9cfb8' : '#f1f4f5'); l.setAttribute('stroke-width', on ? 4.5 : 0.9 + s * 0.3); e.onclick = () => pick(s); } $('hp').textContent = `Кілочок цієї струни: ${ord[tuneS]} від грифа. Спершу простеж струну до нього очима.`; };
    const p = () => (head(), $('tn').textContent = C.nameOf(C.OPEN[tuneS]), $('ss')).replaceChildren(...[6, 5, 4, 3, 2, 1].map(s => { const b = document.createElement('button'); b.innerHTML = C.nameOf(C.OPEN[s]) + '<small>струна ' + s + '</small>'; b.className = s === tuneS ? 'main' : ''; b.style.setProperty('--k', `var(--c${s})`); if (s === tuneS) $('tn').style.setProperty('--k', `var(--c${s})`); b.onclick = () => pick(s); return b; }));
    p(); tuneMark(); $('ref').onclick = () => { ctx(); pluck(C.OPEN[tuneS], ac.currentTime + 0.02, 0.35);  };
  }

  // ---------- своя музика ----------
  let job = 0, dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('guitar', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const tx = async (m, fn) => { const d = await db(); return new Promise((ok, no) => { const r = fn(d.transaction('songs', m).objectStore('songs')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
  async function store(rec) { try { if (!rec.id) { const same = (await tx('readonly', o => o.getAll())).find(r => r.name === rec.name && r.blob && r.blob.size === rec.blob.size); if (same) rec.id = same.id; } const id = await tx('readwrite', o => o.put(rec)); rec.id = id; } catch (e) { say('Пісню відкрито, але зберегти її не вдалося.', 'bad'); } return rec; }
  async function library() {
    let a = []; try { a = await tx('readonly', o => o.getAll()); } catch (e) {}
    const el = $('lib'); if (!el || !a.length) return;
    el.innerHTML = '<h3>Збережені пісні</h3>';
    a.reverse().forEach(r => {
      const w = document.createElement('div'), b = document.createElement('button'), x = document.createElement('button');
      w.className = 'song'; b.textContent = r.name; x.textContent = 'Видалити'; b.onclick = () => openSong(r);
      x.onclick = async () => { if (!confirm('Видалити «' + r.name + '» зі збережених? Твій початковий файл залишиться.')) return; await tx('readwrite', o => o.delete(r.id)); songs(); };
      w.append(b, x); el.append(w);
    });
  }
  async function openSong(r) { const f = new File([r.blob], r.name); r.ch ? audioSong(f, r.ch, r.mel, r) : load(f, r); }
  function songs() {
    enter('song'); job++;
    main(`<h2>Моя музика</h2>${guide('Вибери файл із піснею', 'Я знайду в ньому ноти або акорди', 'Вчи пісню маленькими шматками')}<p class="mut">Файл залишається на цьому комп'ютері.</p><label class="drop" id="drop"><span class="wave" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => `<i style="--h:${(0.14 + 0.8 * Math.abs(Math.sin(i * 0.62) * Math.cos(i * 0.21 + 0.6))).toFixed(2)};--d:${-i * 70}ms"></i>`).join('')}</span><b>Перетягни файл сюди</b><span>або клацни, щоб вибрати. До 80 МБ</span><input type="file" id="file" accept=".mid,.midi,.mp3,.wav,.ogg,.m4a,.flac,.txt,.tab"></label>${coach0}<div id="lib"></div>
<div class="two"><div class="card"><h3 style="margin-top:0">Що вийде з файлу</h3><p><b>MIDI.</b> <span class="mut">Найточніше: ноти вже у файлі.</span></p><p><b>MP3, WAV.</b> <span class="mut">Наближені акорди. Якщо грає один інструмент, ще й мелодія. Можливі помилки.</span></p><p><b>Табулатура.</b> <span class="mut">Файл .txt або текст.</span></p></div><div class="card"><h3 style="margin-top:0">Встав табулатуру</h3><textarea id="tabText" placeholder="Шість рядків, по одному на струну" aria-label="Табулатура"></textarea><p><button id="tabGo">Вчити табулатуру</button></p></div></div>`);
    say('Чекаю на файл.', 'mut'); library();
    const dz = $('drop'); dz.ondragover = () => dz.classList.add('over'); dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { dz.classList.remove('over'); if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); };
    $('file').onchange = e => { const f = e.target.files[0]; if (f) load(f); e.target.value = ''; };
    $('tabGo').onclick = () => { const t = $('tabText').value; try { S.parseTab(t); } catch (e) { return say(e.message, 'bad'); } load(new File([t], 'Табулатура ' + new Date().toLocaleString('uk').replace(/[/:]/g, '.') + '.txt')); };
  }
  function tabSong(name, text) { try { learn(name, S.parseTab(text), {}, 'Ноти, що стоять разом, вчимо по одній. Довжину нот текст не передає.'); } catch (e) { say(e.message, 'bad'); } }
  async function load(f, saved) {
    const mine = ++job, live = () => mine === job && mode === 'song';
    try {
      if (f.size > 80e6) throw Error('Файл завеликий: максимум 80 МБ.');
      if (/\.(txt|tab)$/i.test(f.name)) { const t = await f.text(); if (!live()) return; S.parseTab(t); if (!saved) await store({ name: f.name, blob: f }); if (live()) tabSong(f.name, t); return; }
      const ab = await f.arrayBuffer(); if (!live()) return;
      if (/\.midi?$/i.test(f.name)) {
        const tr = S.parseMidi(new Uint8Array(ab)); if (!tr.length) throw Error('У файлі немає нот.');
        if (!saved) await store({ name: f.name, blob: f });
        return live() && midiPick(f.name, tr);
      }
      say('Відкриваю запис...', 'mut'); ctx();
      let a; try { a = await ac.decodeAudioData(ab); } catch (e) { throw Error('Браузер не зміг відкрити цей звуковий файл.'); }
      if (a.duration > 900) throw Error('Запис задовгий: максимум 15 хвилин.');
      if (a.duration < 1) throw Error('Запис закороткий.');
      const R = 11025, off = new OfflineAudioContext(1, Math.ceil(a.duration * R), R), n = off.createBufferSource(); n.buffer = a; n.connect(off.destination); n.start();
      const x = (await off.startRendering()).getChannelData(0); if (!live()) return;
      const ch = await S.chords(x, R, q => live() && say('Шукаю акорди: ' + Math.round(q * 100) + '%', 'mut')); if (!live()) return;
      const mel = await S.audioMelody(x, R, q => live() && say('Шукаю мелодію: ' + Math.round(q * 100) + '%', 'mut')); if (!live()) return;
      const rec = await store({ name: f.name, blob: f, ch, mel }); if (live()) audioSong(f, ch, mel, rec);
    } catch (e) { if (live()) say(e.message, 'bad'); }
  }
  function midiPick(name, tr) {
    enter('song'); job++;
    main(`<h2>${esc(name)}</h2><p class="say">Обери партію і складність.</p><div class="row"><select id="trk">${tr.map((t, i) => `<option value="${i}">${esc(t.name || 'Партія ' + (i + 1))} (${t.notes.length} нот)</option>`).join('')}</select>${level()}</div><p><button class="main" id="ok">Вчити →</button> <button id="bk">← Назад</button></p>`);
    $('ok').onclick = () => melodySong(name, S.melody(tr[+$('trk').value].notes), +$('lvl').value); $('bk').onclick = songs;
  }
  const level = () => `<select id="lvl"><option value="0">Дуже легко</option><option value="1">Легше</option><option value="2">Повністю</option></select>`;
  function melodySong(name, mel, lv) {
    const r = S.arrange(S.simplify(mel, [0.6, 0.3, 0][lv]), [5, 9, 15][lv]);
    let w = lv < 2 ? 'Швидкі ноти пропущено, щоб було легше. ' : ''; if (r.shift || r.folded) w += 'Частину нот перенесено в іншу октаву, щоб вони вмістилися на грифі.';
    learn(name, r.notes, { times: r.times, staff: true }, w);
  }
  // Підлаштування: помилки -> коротший шматок, успіх -> довший.
  function learn(name, notes, o, warn) {
    if (!notes.length) return say('Нот не знайдено.', 'bad');
    enter('song'); job++; let pos = 0, size = 8, speed = 0.6;
    (function chunk() {
      if (pos >= notes.length) { pr = null; main(`<h2>Пройдено!</h2><p class="say">${esc(name)}: усі ноти вивчено.</p><button class="main" id="bk">До моєї музики</button>`); $('bk').onclick = songs; return; }
      const a = pos, b = Math.min(notes.length, a + size), part = notes.slice(a, b);
      main(`<h2>${esc(name)}</h2><p class="mut">${warn || ''}</p><p class="say">Ноти ${a + 1}-${b} з ${notes.length}. Шматок: ${b - a}. Темп зразка: ${Math.round(speed * 100)}%.</p><div class="prog"><i style="width:${100 * a / notes.length}%"></i></div>${prHtml}<p class="row"><button id="bk">← Інша музика</button>${b2('nx', 'Пропустити шматок', 'перейти до наступних нот')}</p>`);
      $('bk').onclick = songs; $('nx').onclick = () => { quiet(); pos = b; chunk(); };
      practice(part, { times: o.times && o.times.slice(a, b), staff: o.staff, speed }, err => {
        const good = err <= part.length * 0.25;
        say(good ? 'Чудово! Йдемо далі.' : size > 2 ? 'Важкувато. Робимо шматок коротшим і повільнішим.' : 'Спробуй ще раз повільно.', good ? 'ok' : 'bad');
        if (good) { planDone('song'); pos = b; size = Math.min(16, size + 2); speed = Math.min(1, speed + 0.1); } else { size = Math.max(2, part.length >> 1); speed = Math.max(0.4, speed - 0.1); }
        timers.push(setTimeout(chunk, 2200));
      });
    })();
  }
  function shape(c) {
    if (CH[c.name]) return { notes: CH[c.name].map((f, i) => [6 - i, f, FG[c.name] ? FG[c.name][i] : 0]).filter(n => n[1] >= 0), title: c.name };
    return { notes: S.power(c.root), title: C.nameOf(c.root) + '5 (простіша заміна для ' + c.name + ')' };
  }
  function audioSong(f, ch, mel, rec) {
    enter('song'); job++;
    const real = ch.filter(c => c.root !== null), uniq = [...new Map(real.map(c => [c.name, c])).values()];
    main(`<h2>${esc(f.name)}</h2><p class="bad">Акорди знайдено автоматично, приблизно. Розпізнаються лише прості мажорні й мінорні. Якщо звучить не так - довіряй слуху.</p>
<div class="card"><audio id="au" controls></audio><div class="line" id="ln"></div><div class="row"><label>Швидкість <select id="sp"><option value=".5">50%</option><option value=".7" selected>70%</option><option value="1">100%</option></select></label><span>Зараз: <span class="big" id="now">—</span></span><span class="mut" id="nxt"></span></div><div class="row">${b2('la', 'Повторювати звідси', 'початок уривка')}${b2('lb', 'Повторювати досюди', 'кінець уривка')}<button id="lx" class="b2" disabled><b>Прибрати повтор</b><small>грати всю пісню</small></button><span class="mut" id="lt"></span><label>Виправити акорд <select id="fix"><option value="">—</option></select></label></div><div id="sh"></div></div>
<h3>1. Вивчи акорди цієї пісні</h3><div class="row" id="cs"></div><div id="cp"></div><h3>2. Грай разом із записом</h3><p>Натисни відтворення вгорі: назва акорду і схема змінюються самі.</p><h3>3. Мелодія (якщо грає один інструмент)</h3><p>Знайдено нот: ${mel.length}</p><div class="row">${level()}<button id="ml" ${mel.length ? '' : 'disabled'}>Вчити мелодію</button><button id="bk">Інша музика</button></div>`);
    lead = $('au'); lead.src = URL.createObjectURL(f); lead.preservesPitch = true; lead.onloadedmetadata = () => { lead.playbackRate = +$('sp').value; };
    lead.onplay = () => { quiet(); if (pr || strum) { pr = strum = null; $('cp').innerHTML = ''; } }; // не слухаємо запис як гітару
    $('sp').onchange = () => { lead.playbackRate = +$('sp').value; };
    let shown = -1, la = null, lb = null; const au = lead, fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    const lp = () => { $('lx').disabled = la === null && lb === null; $('lt').textContent = la !== null && lb !== null ? 'повторюю ' + fmt(la) + ' - ' + fmt(lb) : la !== null ? 'від ' + fmt(la) : lb !== null ? 'до ' + fmt(lb) : ''; };
    $('la').onclick = () => { la = au.currentTime; if (lb !== null && lb <= la + 0.5) lb = null; lp(); };
    $('lb').onclick = () => { lb = au.currentTime; if (la === null) la = 0; if (lb <= la + 0.5) lb = null; lp(); };
    $('lx').onclick = () => { la = lb = null; lp(); };
    au.ontimeupdate = () => { if (la !== null && lb !== null && au.currentTime >= lb) au.currentTime = la; };
    S.CHORDS.forEach((c, k) => $('fix').append(new Option(c.name, k)));
    $('fix').onchange = () => { const k = $('fix').value; if (k === '' || shown < 0) return; const c = S.CHORDS[k]; Object.assign(ch[shown], { k: +k, name: c.name, root: c.r }); if (rec && rec.id) store(rec); const t = au.currentTime, r = au.playbackRate; audioSong(f, ch, mel, rec); lead.onloadedmetadata = () => { lead.currentTime = t; lead.playbackRate = r; $('sp').value = [...$('sp').options].find(o => +o.value === r) ? [...$('sp').options].find(o => +o.value === r).value : '1'; }; };
    ch.forEach(c => { const b = document.createElement('button'); b.textContent = c.name; b.onclick = () => { au.currentTime = c.t + 0.01; }; $('ln').append(b); });
    const upd = () => { if (lead !== au) return; const t = au.currentTime; let i = ch.findIndex(c => t >= c.t && t < c.end); if (i < 0 || i === shown) return; shown = i; [...$('ln').children].forEach((b, k) => { b.classList.toggle('on', k === i); if (k === i) $('ln').scrollLeft = b.offsetLeft - $('ln').clientWidth / 2 + 30; }); $('now').textContent = ch[i].name; $('nxt').textContent = ch[i + 1] ? 'далі: ' + ch[i + 1].name : ''; const s = ch[i].root === null ? null : shape(ch[i]); $('sh').innerHTML = s ? `<p>${s.title}</p>` + A.board(s.notes, null, true) : ''; };
    const loop = () => { if (lead !== au) return; upd(); requestAnimationFrame(loop); }; loop();
    if (real.length > 1) { const b = document.createElement('button'); b.className = 'main'; b.textContent = 'Грати весь ланцюжок'; b.onclick = () => { au.pause(); quiet(); pr = null; const lst = real.filter(c => CH[c.name]).map(c => c.name); if (!lst.length) return; $('cp').innerHTML = `<div class="card" id="sBoard"></div>${coach}`; strumDrill(lst, e => { $('sBoard').innerHTML = ''; say('Ланцюжок зіграно! Невдалих ударів: ' + e, 'ok'); }); }; b.disabled = !real.some(c => CH[c.name]); $('cs').append(b); }
    uniq.forEach(c => { const b = document.createElement('button'), s = shape(c); b.textContent = c.name; b.onclick = () => { quiet(); strum = null; au.pause(); $('cp').innerHTML = `<p><b>${s.title}</b></p>` + prHtml; practice(s.notes, { chord: true }, () => {}); }; $('cs').append(b); });
    $('ml').onclick = () => melodySong(f.name, mel, +$('lvl').value); $('bk').onclick = songs;
  }

  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault()); // випадково кинутий файл не закриє програму
  const look = () => { document.documentElement.dataset.theme = st.theme === 'dark' ? 'dark' : 'light'; $('theme').lastElementChild.textContent = st.theme === 'dark' ? 'Світла тема' : 'Темна тема'; };
  look(); $('theme').onclick = () => { st.theme = st.theme === 'dark' ? 'light' : 'dark'; keep(); look(); };
  $('mic').onclick = () => stream ? stopMic() : startMic(); $('dev').onchange = e => startMic(e.target.value);
  $('boost').value = st.boost; $('boost').onchange = e => { st.boost = e.target.value; if (st.boost === 'a') st.autoG = 1; keep(); if (gain) gain.gain.value = st.boost === 'a' ? st.autoG : +st.boost; floor = 1; };
  // Повний екран: у програмі просить вікно, у браузері використовує звичайний повний екран.
  const host = window.chrome && chrome.webview;
  const fullT = on => { $('full').textContent = on ? 'Вийти з повного екрана' : 'На весь екран'; };
  const fullGo = () => { if (host) host.postMessage('full'); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  $('full').onclick = fullGo;
  if (host) host.addEventListener('message', e => fullT(e.data === 'full-on')); else document.addEventListener('fullscreenchange', () => fullT(!!document.fullscreenElement));
  addEventListener('keydown', e => { if (e.key === 'F11') { e.preventDefault(); fullGo(); } });
  $('voice').onclick = () => { speak = !speak; $('voice').textContent = 'Читати вголос: ' + (speak ? 'так' : 'ні'); if (!speak) speechSynthesis.cancel(); };
  const help = $('help');
  $('hlp').onclick = () => help.showModal(); $('hx').onclick = () => help.close(); help.onclick = e => { if (e.target === help) help.close(); };
  help.onclose = () => { if (!st.help) { st.help = 1; keep(); } };
  // клавіші: ← → кроки уроку, пробіл - зразок
  addEventListener('keydown', e => {
    if (help.open || e.ctrlKey || e.altKey || e.metaKey || e.repeat || (e.target.closest && e.target.closest('input,select,textarea,button,a,audio,video,summary'))) return;
    const b = $({ ArrowRight: 'next', ArrowLeft: 'back', ' ': 'demo' }[e.key]); if (b && !b.disabled) { e.preventDefault(); b.click(); }
  });
  $('tLearn').onclick = home; $('tTrain').onclick = train; $('tSong').onclick = songs; $('tTune').onclick = tuner; $('tGit').onclick = myGuitar;
  home(); if (!st.help) help.showModal();
})();
