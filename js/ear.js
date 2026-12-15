// Слух і голос програми. Звук лише слухаємо: підсилення тільки всередині програми, пристрій і Windows не змінюємо.
(function () {
  const C = window.Core, S = window.Song, St = window.Store, st = St.st;
  let ac = null, stream = null, src = null, mono = null, chs = [], useCh = 0, gain = null, an = null, an2 = null, an3 = null, buf = null, buf2 = null, buf3 = null, session = 0;
  let Lis = null, ctl = null, muteUntil = 0, onsetAt = 0, floor = 1, noise = 1, heardAt = 0, out = null, nodes = [];
  let nt = { on: 0, cand: null, n: 0, used: null, mix: 0, track: false }, th = [], chordAt = 0, prevN = null, prevAt = 0;
  // Ноту зараховуємо лише після удару по струні: armed - удар був, а ноту з нього ще не прийняли.
  // Інакше «грає» сама зміна ладу на струні, що ще дзвенить. armFrom - після переходу між кроками чекаємо, поки стихне удар «далі».
  let armed = false, armFrom = 0;
  const ag = { t: 0, end: 0, pk: 0 }, lv = { t: 0, end: 0, pk: 0, top: 0 };
  const ui = { status() {}, level() {}, state() {}, devices() {} };
  const tones = {};
  let anyHit = null; // удар по струнах на будь-якому екрані (керування без мишки)

  // Куди грати звук програми: вибір лише для програми (Windows не змінюємо). '' - як у Windows.
  const applyOut = () => { if (ac && ac.setSinkId) ac.setSinkId(st.out || '').catch(() => { if (st.out) { st.out = ''; St.save(); ac.setSinkId('').catch(() => {}); } }); };
  const ctx = () => { if (!ac) { ac = new AudioContext(); if (st.out) applyOut(); } if (ac.state !== 'running') ac.resume(); return ac; };
  const setOut = id => { st.out = id || ''; St.save(); ctx(); applyOut(); };
  // Навушники (особливо Bluetooth) вмикаються й зникають під час гри. Тоді звук програми може зупинитись разом зі слухом:
  // переходимо на вихід Windows (вибір людини не стираємо), а коли навушники повернулись - знову на них. І будимо звук, якщо став.
  const wake = () => { if (ac && ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {}); };
  if (navigator.mediaDevices) navigator.mediaDevices.addEventListener('devicechange', async () => {
    if (!ac) return;
    if (st.out && ac.setSinkId) { const here = (await navigator.mediaDevices.enumerateDevices()).some(d => d.kind === 'audiooutput' && d.deviceId === st.out); await ac.setSinkId(here ? st.out : '').catch(() => {}); }
    wake();
  });
  setInterval(() => { if (an) wake(); }, 2000);
  const outputs = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput' && d.deviceId !== 'communications');
  // ---------- чути гітару через комп'ютер (наприклад, у Bluetooth-навушниках) ----------
  // Звук гітари йде лише з програми у вибраний вихід. Нічого в Windows чи на коробочці не змінюємо.
  // Обмежувач не дає звуку стати різко гучним (вуха в навушниках). Bluetooth завжди трохи запізнюється.
  let mon = null, outV = null, monOn = false, amp = null, gateT = 0;
  // Звук підсилювача (лише в навушниках через програму). Усе робить сама програма, нічого не завантажуємо.
  // Ланцюжок: глушник шуму -> підсилювач (викривлення) -> середина, бас, верх -> хорус, ехо, луна -> обмежувач гучності.
  // [підсилення перед, сила викривлення, верхні частоти, середина дБ, зріз басу перед викривленням Гц]
  const AMP = { clean: [1, 0, 9000, 0, 45], warm: [3, 1.5, 5500, 0, 45], drive: [14, 6, 4200, 0, 70], metal: [40, 14, 3800, -7, 110] };
  function curve(k) { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = k ? Math.tanh(k * x) / Math.tanh(k) : x; } return c; }
  const curves = {};
  function applyAmp() {
    if (!amp) return;
    const [pre, k, lp, mid, hp] = AMP[st.amp] || AMP.clean, t = ac.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.03);
    set(amp.pre.gain, pre); amp.sh.curve = curves[k] || (curves[k] = curve(k)); set(amp.lp.frequency, lp); set(amp.hp.frequency, hp);
    set(amp.mid.gain, mid); set(amp.bass.gain, st.bass || 0); set(amp.treb.gain, st.treb || 0);
    set(amp.post.gain, 1 / Math.sqrt(pre)); set(amp.wet.gain, st.rev ? 0.35 : 0);
    set(amp.echo.gain, st.echo ? 0.32 : 0); set(amp.cho.gain, st.chorus ? 0.55 : 0);
  }
  // Глушник шуму: коли не граєш, перегруз не шипить. Слухає сигнал до підсилювача.
  function gateLoop() {
    clearInterval(gateT);
    const buf = new Float32Array(1024);
    gateT = setInterval(() => {
      if (!amp || !monOn) return;
      const loud = st.amp === 'drive' || st.amp === 'metal';
      if (!loud || st.ngate === false) { if (amp.gate.gain.value < 0.99) amp.gate.gain.setTargetAtTime(1, ac.currentTime, 0.01); return; }
      amp.gateAn.getFloatTimeDomainData(buf); let e = 0; for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i];
      // поріг у тих самих одиницях, що й слух програми (звук уже підсилений), з поправкою на гучність навушників
      const rms = Math.sqrt(e / buf.length), thr = Math.max(0.003, (st.gate || 0.004) * 1.3);
      if (rms > thr) amp.gate.gain.setTargetAtTime(1, ac.currentTime, 0.003); else amp.gate.gain.setTargetAtTime(0, ac.currentTime, 0.06);
    }, 20);
  }
  function monChain() {
    if (mon) return mon;
    const F = type => { const f = ac.createBiquadFilter(); f.type = type; return f; }, G = v => { const g = ac.createGain(); g.gain.value = v; return g; };
    const hp = F('highpass'), lim = ac.createDynamicsCompressor();
    hp.frequency.value = 45; // гул мережі не пускаємо у вуха
    lim.threshold.value = -10; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.15;
    const gate = G(1), gateAn = ac.createAnalyser(), pre = G(1), sh = ac.createWaveShaper(), lp = F('lowpass'), mid = F('peaking'), bass = F('lowshelf'), treb = F('highshelf'), post = G(1);
    gateAn.fftSize = 1024; mid.frequency.value = 750; mid.Q.value = 0.8; bass.frequency.value = 200; treb.frequency.value = 3000;
    sh.oversample = '4x';
    // луна: згенерований шум, що згасає
    const wet = G(0), cv = ac.createConvolver(), R = ac.sampleRate, len = Math.round(R * 1.6), ir = ac.createBuffer(2, len, R);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    cv.buffer = ir;
    // ехо: повтор через 0,36 с, кожен тихіший і глухіший
    const echo = G(0), dl = ac.createDelay(2), fb = G(0.38), dlf = F('lowpass'); dl.delayTime.value = 0.36; dlf.frequency.value = 2800;
    // хорус: коротка затримка, яку повільно «гойдає» генератор, звук ніби пливе
    const cho = G(0), cd = ac.createDelay(0.05), lfo = ac.createOscillator(), depth = G(0.0025); cd.delayTime.value = 0.014; lfo.frequency.value = 0.9;
    lfo.connect(depth); depth.connect(cd.delayTime); lfo.start();
    // Гучність ставимо ПІСЛЯ підсилювача: перегруз стискає звук, тож зменшення перед ним майже нічого не міняє.
    mon = G(1); outV = G(st.monLvl); outV.connect(lim);
    mon.connect(hp); hp.connect(gateAn); hp.connect(gate); gate.connect(pre); pre.connect(sh); sh.connect(lp); lp.connect(mid); mid.connect(bass); bass.connect(treb); treb.connect(post);
    post.connect(outV);
    post.connect(cv); cv.connect(wet); wet.connect(outV);
    post.connect(echo); echo.connect(dl); dl.connect(dlf); dlf.connect(fb); fb.connect(dl); dlf.connect(outV);
    post.connect(cho); cho.connect(cd); cd.connect(outV);
    lim.connect(ac.destination);
    amp = { hp, gate, gateAn, pre, sh, lp, mid, bass, treb, post, wet, echo, cho }; applyAmp(); gateLoop();
    return mon;
  }
  // Змінити звук: setAmp({ amp: 'drive', rev: true, echo: false, chorus: false, bass: 0, treb: 0, ngate: true })
  const setAmp = o => { Object.assign(st, o); St.save(); applyAmp(); document.dispatchEvent(new Event('sound')); };
  function applyMon() {
    // У навушники йде вже підсилений звук (той самий, що чує слух програми). Сирий звук з коробочки буває
    // в десятки разів тихішим (ручка GAIN низько), і тоді в навушниках майже нічого не чути.
    if (!gain) { monOn = false; return; }
    const want = !!st.mon;
    if (want === monOn) return;
    if (want) gain.connect(monChain()); else { try { gain.disconnect(mon); } catch (e) {} }
    monOn = want;
  }
  const setMon = on => { st.mon = !!on; St.save(); ctx(); applyMon(); document.dispatchEvent(new Event('sound')); };
  const setMonVol = v => { st.monLvl = v; St.save(); if (outV) outV.gain.setTargetAtTime(v, ac.currentTime, 0.02); };
  // Скільки запізнюється звук від входу до навушників (мс), якщо браузер це знає.
  const delayMs = () => { if (!ac) return null; const o = ac.outputLatency || 0, b = ac.baseLatency || 0; return o || b ? Math.round((o + b) * 1000) : null; };
  const mute = sec => { if (ac) muteUntil = Math.max(muteUntil, ac.currentTime + sec); };

  // ---------- голос програми: зразки звуку (струна змодельована, без записів) ----------
  function pluck(m, t, vol, len) {
    ctx();
    if (!out) { const c = ac.createDynamicsCompressor(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; out = ac.createGain(); out.gain.value = st.vol; out.connect(lp); lp.connect(c); c.connect(ac.destination); }
    if (!tones[m]) { const x = C.tone(C.freqOf(m), ac.sampleRate, 1.8); tones[m] = ac.createBuffer(1, x.length, ac.sampleRate); tones[m].copyToChannel(x, 0); }
    const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = tones[m]; g.gain.value = (vol || 0.25) * 1.6; n.connect(g); g.connect(out);
    t = t || ac.currentTime + 0.03; n.start(t); nodes.push(n);
    if (len) { g.gain.setValueAtTime(g.gain.value, t + len * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.stop(t + len + 0.02); }
    if (!(len && cable)) muteUntil = Math.max(muteUntil, t + (len ? len + 0.05 : 2.1)); // програма не слухає сама себе (крім підказки, коли гітара кабелем)
  }
  // times (секунди, з MIDI) - грати в справжньому ритмі пісні; без них - рівно, через gap.
  function playNotes(list, gap = 0.7, onEach, times) {
    ctx(); quiet(); const t0 = ac.currentTime + 0.1, at = i => times ? times[i] - times[0] : i * gap;
    list.forEach(([s, f], i) => { pluck(C.midiAt(s, f), t0 + at(i), 0.22); if (onEach) timers.push(setTimeout(() => onEach(i), (0.1 + at(i)) * 1000)); });
    if (onEach) timers.push(setTimeout(() => onEach(-1), (0.3 + (list.length ? at(list.length - 1) + gap : 0)) * 1000));
  }
  function strumChord(name, t) {
    ctx(); t = t || ac.currentTime + 0.05;
    window.Course.CH[name].forEach((f, i) => { if (f >= 0) pluck(C.midiAt(6 - i, f), t + i * 0.035, 0.14); });
  }
  function click(t, strong) {
    ctx(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = strong ? 2000 : 1400;
    g.gain.setValueAtTime(strong ? 0.22 : 0.14, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.06); nodes.push(o);
  }
  // Сигнали, щоб менше дивитися на екран (вимикаються в «Підключенні»): нота вийшла, не та нота, крок зараховано, урок пройдено.
  // Короткі й тихі синтезовані звуки. Поки звучать, програма себе не слухає.
  // Гітара кабелем (звукова карта): звук програми в неї не потрапить, тож під час сигналів і підказки слухаємо далі.
  // Мікрофон: на ці мить не слухаємо, щоб не прийняти свій звук за гру.
  let cable = false;
  const CUE = { ok: [[1568, 0, 0.09]], bad: [[220, 0, 0.16], [196, 0.09, 0.2]], step: [[1047, 0, 0.12], [1568, 0.1, 0.2]], done: [[784, 0, 0.14], [988, 0.12, 0.14], [1175, 0.24, 0.14], [1568, 0.36, 0.4]] };
  function cue(kind) {
    if (st.cues === false || !CUE[kind]) return;
    ctx(); const t0 = ac.currentTime + 0.02, low = kind === 'bad';
    let end = 0;
    for (const [f, at, len] of CUE[kind]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + at; o.type = low ? 'triangle' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime((low ? 0.16 : 0.07) * st.vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + 0.02); end = Math.max(end, at + len);
    }
    if (!cable) muteUntil = Math.max(muteUntil, t0 + end + 0.05);
  }
  // Підказка наступної ноти: тихо і коротко (згасає за 0,6 с), щоб не заважати грати.
  function hint(m, delay) {
    if (st.hint === false) return;
    pluck(m, (ctx(), ac.currentTime + (delay || 0.2)), 0.13, 0.6);
  }
  let timers = [];
  function quiet() {
    nodes.forEach(o => { try { o.stop(); } catch (e) {} }); nodes = []; timers.forEach(clearTimeout); timers = [];
    if (ac) muteUntil = ac.currentTime + 0.15;
  }
  const setVol = v => { st.vol = v; St.save(); if (out) out.gain.value = v; };

  // ---------- слух ----------
  function stop(msg) {
    session++; if (stream) stream.getTracks().forEach(t => t.stop()); if (src) src.disconnect();
    if (gain && monOn) { try { gain.disconnect(mon); } catch (e) {} } monOn = false;
    stream = src = mono = an = an2 = an3 = gain = null; chs = []; ui.state(false); document.dispatchEvent(new Event('hear')); ui.level(0); ui.status(msg || 'Слух вимкнено: я тебе не чую', msg ? 'bad' : '');
  }
  async function start(id) {
    stop(); const mine = session; ctx();
    try {
      const want = id || st.dev || undefined;
      let s;
      try { s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: want ? { exact: want } : undefined, channelCount: { ideal: 2 }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
      catch (e) { if (want && e.name === 'OverconstrainedError') s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); else throw e; }
      if (mine !== session) { s.getTracks().forEach(t => t.stop()); return false; }
      s.getAudioTracks()[0].onended = () => { if (stream === s) stop('Вхід звуку від\'єднався. Перевір USB-кабель і натисни «Увімкнути слух».'); };
      stream = s; src = ac.createMediaStreamSource(s);
      // У UMC202HD два входи, а гітара лише в одному. Якщо змішати обидва канали, звук стає вдвічі тихішим,
      // тому слухаємо той канал, де справді гучніше (зазвичай вхід 1).
      const sp = ac.createChannelSplitter(2); src.connect(sp); mono = ac.createGain(); useCh = 0;
      chs = [0, 1].map(i => { const a = ac.createAnalyser(), g = ac.createGain(); a.fftSize = 1024; g.gain.value = i ? 0 : 1; sp.connect(a, i); sp.connect(g, i); g.connect(mono); return { a, g, b: new Float32Array(1024), e: 0, n: 0 }; }); // n = 0: шум ще невідомий
      an = ac.createAnalyser(); an.fftSize = 4096; buf = new Float32Array(4096);
      an2 = ac.createAnalyser(); an2.fftSize = 16384; buf2 = new Float32Array(16384);
      an3 = ac.createAnalyser(); an3.fftSize = 32768; buf3 = new Float32Array(32768); // довгий шматок звуку для тюнера
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 50; // нижче за найтовщу струну (82 Гц), щоб не глушити її
      gain = ac.createGain(); gain.gain.value = st.boost === 'a' ? st.autoG : +st.boost;
      mono.connect(hp); hp.connect(gain); gain.connect(an); gain.connect(an2); gain.connect(an3);
      applyMon();
      floor = 1; noise = 1; ui.state(true); document.dispatchEvent(new Event('hear')); ui.status('Я слухаю. Зіграй, і смужка рухатиметься', '');
      const list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
      if (mine !== session) return false;
      const cur = s.getAudioTracks()[0].getSettings().deviceId;
      // Якщо людина сама не вибирала вхід, беремо звукову коробочку UMC202HD, а не мікрофон ноутбука.
      const virt = d => d.deviceId === 'default' || d.deviceId === 'communications', umc = list.find(d => /umc|behringer/i.test(d.label) && !virt(d)) || list.find(d => /umc|behringer/i.test(d.label));
      if (!id && !st.devPick && umc && umc.deviceId !== cur) return start(umc.deviceId);
      st.dev = cur || ''; St.save();
      const me = list.find(d => d.deviceId === cur); cable = !!(me && /umc|behringer|focusrite|scarlett|steinberg|presonus|audient|m-audio|irig|guitar|instrument|line in/i.test(me.label)); if (me && me.label) ui.status('Я слухаю: ' + me.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').replace(/^[^(]*\((.*)\)\s*$/, '$1') + '. Зіграй, і смужка рухатиметься', '');
      ui.devices(list.map((d, i) => ({ id: d.deviceId, name: d.label || 'Вхід ' + (i + 1), on: d.deviceId === cur })));
      return true;
    } catch (e) {
      stop(e.name === 'NotAllowedError' ? 'Слух не дозволено. Натисни «Увімкнути слух» і вибери «Так». Якщо не питає: Windows → Параметри → Конфіденційність → Мікрофон.' : 'Не знайшов вхід звуку або він зайнятий іншою програмою.');
      return false;
    }
  }
  const setBoost = b => { st.boost = b; St.save(); if (gain) gain.gain.value = b === 'a' ? st.autoG : +b; };

  // Точна висота для тюнера.
  // 1) Пропускаємо перші 0,3 с після удару: на початку струна звучить на кілька центів вище (сильніше натягнута від удару).
  // 2) YIN шукає ноту лише біля вибраної струни (останні 0,2 с), потім refine міряє сам основний тон на довшому шматку (до 0,5 с).
  // 3) Середнє (медіана) з кількох вимірів за 0,6 с, щоб стрілка не тремтіла.
  let tuneAt = 0, tuneS = null; // tuneS - струна, яку визначив «Авто»
  function tuneHear() {
    const L = Lis, want = L && L.expect ? L.expect() : null, now = ac.currentTime;
    if (want === null || now - tuneAt < 0.1) return null;
    const since = now - onsetAt; if (onsetAt && since < 0.3) return null;
    tuneAt = now; an3.getFloatTimeDomainData(buf3);
    const R = ac.sampleRate, take = sec => buf3.subarray(buf3.length - Math.min(buf3.length, Math.round(R * sec)));
    let tgt = want, q;
    // «Авто»: сам визначаю, яку струну смикнули (трохи надаю перевагу поточній, щоб не скакало)
    if (L.auto && L.auto()) { const w = C.whichString(take(0.2), R, +Object.keys(C.OPEN).find(k => C.OPEN[k] === want)); if (w) { tgt = C.OPEN[w.s]; if (w.s !== tuneS) th = []; tuneS = w.s; q = { f: w.f }; } else return null; }
    if (!q) { q = C.tunePitch(take(0.2), R, tgt); if (q.f && q.why === 'other' && Math.abs(C.midiOf(q.f) - tgt - 12) < 1.5) q = { f: q.f / 2 }; }
    let f = q.f;
    if (f) { f = C.refine(take(onsetAt ? Math.max(0.2, Math.min(0.5, since - 0.15)) : 0.5), R, f, true); if (!f) return null; }
    // зовсім не та нота (наприклад, вибрано струну 4, а звучить 6): слухаємо звичайним слухом, щоб підказати, яка це струна
    else { const z = C.listen(buf, R); if (!z.f) return null; f = z.f; }
    const m = C.midiOf(f);
    th = th.filter(x => now - x[0] < 0.6 && Math.abs(x[1] - m) < 1); th.push([now, m]);
    if (th.length < 3) return null;
    return th.map(x => x[1]).sort((a, b) => a - b)[th.length >> 1];
  }

  function levelHint(v, now) {
    if (!lv.t && v > floor * 3 && v > 0.0003 && now - lv.end > 1) { lv.t = now; lv.pk = 0; lv.top = 0; }
    if (!lv.t) return;
    const g = gain.gain.value; let top = 0; for (let i = 0; i < buf.length; i++) top = Math.max(top, Math.abs(buf[i]));
    lv.pk = Math.max(lv.pk, v); lv.top = Math.max(lv.top, top / g);
    if (now - lv.t <= 0.6) return;
    lv.t = 0; lv.end = now;
    const loud = lv.top > 0.95, low = !loud && lv.pk < st.gate * 5 && (st.boost !== 'a' || g >= 39);
    const was = st.level && st.level.ok; st.level = { day: St.day(), ok: !loud && !low, loud, low }; St.save(); if (was !== st.level.ok) document.dispatchEvent(new Event('hear'));
    ui.status(loud ? 'Занадто гучно, звук хрипить: поверни ручку GAIN на коробочці трохи вліво' : low ? 'Тихо: поверни ручку GAIN вправо або вибери вищу чутливість' : 'Гучність добра', loud || low ? 'bad' : 'ok', 5000);
  }
  function autoGain(v, now) {
    if (!ag.t && v > floor * 3 && v > 0.0003 && now - ag.end > 0.6) { ag.t = now; ag.pk = v; return; }
    if (!ag.t) return;
    ag.pk = Math.max(ag.pk, v);
    if (now - ag.t <= 0.6) return;
    const g = gain.gain.value; let n = g;
    if (ag.pk < st.gate * 5 && floor * 1.6 < 0.01) n = Math.min(40, g * 1.6); else if (ag.pk > 0.45) n = Math.max(1, g / 1.6);
    if (n !== g) { gain.gain.value = n; st.autoG = n; St.save(); floor *= n / g; noise *= n / g; }
    ag.t = 0; ag.end = now;
  }

  // Який канал гучніший (за останні ~0,5 с). Перемикаємо, коли інший гучніший на третину: так не скаче туди-сюди.
  function pickCh() {
    if (chs.length < 2) return;
    // n - шум цього каналу в тиші: падає одразу, росте повільно; повна цифрова тиша не рахується
    chs.forEach(c => { c.a.getFloatTimeDomainData(c.b); const r = C.rms(c.b); c.e = c.e * 0.92 + r * 0.08; if (r > 1e-6) c.n = !c.n || r < c.n ? r : c.n * 1.003; });
    const o = 1 - useCh;
    if (chs[o].e > 1.3 * chs[useCh].e && chs[o].e > 1e-5) { useCh = o; chs.forEach((c, i) => { c.g.gain.value = i === o ? 1 : 0; }); }
  }

  let secs = 0;
  function tick() {
    if (!an) return;
    const L = Lis || ctl; // керування акордами слухає лише тоді, коли жодна вправа не слухає
    pickCh();
    an.getFloatTimeDomainData(buf);
    const v = C.rms(buf.subarray(buf.length - 1024)), now = ac.currentTime;
    ui.level(v);
    if (now >= muteUntil) { levelHint(v, now); if (st.boost === 'a') autoGain(v, now); }
    // рівень шуму в тиші: падає одразу, росте повільно (≈8% за секунду). Звук нижче за шум×2 - це не гра, а шум.
    if (v > 1e-6) noise = v < noise ? v : noise * 1.003; // повна тиша (звук ще не пішов) - це не шум кімнати
    if (chs.length) noise = chs[useCh].n * gain.gain.value; // шум саме того каналу, який слухаємо
    const gate = Math.max(st.gate, noise * 2);
    const onset = now >= muteUntil && v > gate * 1.5 && v > floor * 1.6 && now - onsetAt > 0.15;
    floor = v < floor ? v : floor + (v - floor) * 0.25;
    if (onset) {
      if (nt.used !== null) { prevN = nt.used; prevAt = now; } // ця струна може ще дзвеніти після нового удару
      onsetAt = now; heardAt = Date.now(); th = []; nt = { on: now, cand: null, n: 0, used: null, mix: 0, track: false, pre: floor };
      if (L && L.onHit) L.onHit(now);
      if (now >= armFrom) armed = true;
      if (anyHit) anyHit(now); // тут крок може змінитись (три удари - «Далі»): тоді listen() скасовує armed
      if (L && L.onChord && now >= armFrom) chordAt = now + 0.45;
    }
    if (!L || now < muteUntil) return;
    if (L.onChord) { if (chordAt && now >= chordAt) { chordAt = 0; an2.getFloatTimeDomainData(buf2); L.onChord(S.chroma(buf2, ac.sampleRate)); } return; }
    // тюнеру досить тихішого звуку: шум він відсіює сам (смуга навколо струни + перевірка, що звук рівний)
    // Тюнер слухає лише після удару по струні (різкий стрибок звуку) і поки вона звучить: рівний гул мережі удару не має.
    if (L.onTune) { if (onsetAt && now - onsetAt < 8 && v >= Math.max(st.gate * 0.4, noise * 1.5)) { const m = tuneHear(); if (m !== null) L.onTune(m, L.auto && L.auto() ? tuneS : null); } else if (L.onQuiet) L.onQuiet(); return; }
    if (!L.onNote) return;
    if (v < gate) { nt.cand = null; nt.n = 0; return; }
    let q = C.listen(buf, ac.sampleRate, L.expect ? L.expect() : null);
    // Тихий звук із шумом: якщо відомо, яку ноту чекаємо, перевіряємо точним слухом тюнера (смуга навколо ноти).
    // Він повертає справжню висоту того, що звучить, тож чужа нота так само буде «не та», а не «правильно».
    if (!q.f && L.expect && L.expect() !== null) { an3.getFloatTimeDomainData(buf3); const z = C.tunePitch(buf3.subarray(buf3.length - Math.round(ac.sampleRate * 0.2)), ac.sampleRate, L.expect()); if (z.f && z.clean > 0.85) q = { f: z.f }; }
    if (!q.f) { nt.n = 0; if (armed && now - nt.on > 0.25 && ++nt.mix === 14 && nt.used === null && L.onUnsure) L.onUnsure(); return; }
    nt.mix = 0;
    const m = C.midiOf(q.f), near = Math.round(m);
    if (nt.track && L.onTrack) L.onTrack(m);
    if (near === nt.cand) nt.n++; else { nt.cand = near; nt.n = 1; }
    // L.legato (урок hammer-on і pull-off): друга нота звучить без медіатора, тож удар потрібен лише першій.
    if (!(armed || (L.legato && nt.used !== null)) || nt.n < 4 || now - nt.on < 0.12 || near === nt.used || (nt.used !== null && Math.abs(near - nt.used) === 12)) return; // та сама струна ще дзвенить
    // Попередня струна (уже почута й оцінена) ще дзвенить, а чекаємо іншу ноту: це не нова гра, помилкою не рахуємо.
    // Якщо ж чекаємо саме цю ноту (повтор у мелодії), пропускаємо далі як звичайно.
    // Але якщо звук помітно гучніший, ніж перед ударом (удвічі), це не дзвін, а новий удар по тій самій струні: рахуємо.
    if (prevN !== null && now - prevAt < 4 && (near === prevN || Math.abs(near - prevN) === 12) && L.expect && L.expect() !== null && near !== L.expect() && !(nt.pre > 0 && v > nt.pre * 2)) { prevAt = now; if (!nt.rang) { nt.rang = true; if (L.onRing) L.onRing(); } return; }
    if (L.onNote(m, near, nt.n, now - nt.on)) { nt.used = near; nt.track = true; armed = false; }
  }
  setInterval(tick, 40);
  // хвилини гри: рахуємо секунди, коли за останні 8 с чути струни
  setInterval(() => { if (an && Date.now() - heardAt < 8000) { st.days[St.day()] = (st.days[St.day()] || 0) + 1; if (++secs % 10 === 0) St.save(); } }, 1000);

  // Останні ~0.34 с звуку для «яка струна» (live.js).
  function long() { an2.getFloatTimeDomainData(buf2); return buf2; }

  // Записати себе: лише в пам'яті.
  function recSelf(sec) {
    return new Promise((ok, no) => {
      if (!stream) return no(Error('Спершу увімкни слух.'));
      const parts = []; let r; try { r = new MediaRecorder(stream); } catch (e) { return no(e); }
      r.ondataavailable = e => parts.push(e.data); r.onstop = () => ok(new Blob(parts, { type: parts[0] && parts[0].type }));
      r.start(); setTimeout(() => { try { r.stop(); } catch (e) {} }, sec * 1000);
    });
  }
  // Сирий звук для перевірки (без підсилення програми).
  function recordRaw(sec, onTick) {
    return new Promise((ok, no) => {
      if (!stream) return no(Error('Спершу увімкни слух.'));
      const node = ac.createScriptProcessor(4096, 1, 1), z = ac.createGain(), parts = [], need = Math.round(sec * ac.sampleRate); let got = 0, me = session;
      z.gain.value = 0; mono.connect(node); node.connect(z); z.connect(ac.destination);
      node.onaudioprocess = e => {
        if (me !== session) { node.onaudioprocess = null; return no(Error('Слух вимкнувся під час запису.')); }
        const d = e.inputBuffer.getChannelData(0); parts.push(new Float32Array(d)); got += d.length; if (onTick) onTick(got / ac.sampleRate);
        if (got >= need) { node.onaudioprocess = null; try { mono.disconnect(node); } catch (x) {} node.disconnect(); z.disconnect(); ok({ parts, rate: ac.sampleRate }); }
      };
    });
  }

  window.Ear = {
    ui, start, stop, ctx, setOut, outputs, cue, hint, setMon, setMonVol, setAmp, delayMs, pluck, playNotes, strumChord, click, quiet, mute, setVol, setBoost, long, recSelf, recordRaw,
    listen(x) { Lis = x || null; prevN = null; armed = false; armFrom = ac && onsetAt && ac.currentTime - onsetAt < 1 ? ac.currentTime + 0.6 : 0; nt = { on: ac ? ac.currentTime : 0, cand: null, n: 0, used: null, mix: 0, track: false }; th = []; chordAt = 0; },
    set onAnyHit(f) { anyHit = f; },
    set control(x) { ctl = x || null; if (!Lis) chordAt = 0; }, get busy() { return !!Lis; },
    get on() { return !!an; }, get rate() { return ac ? ac.sampleRate : 48000; }, get now() { return ac ? ac.currentTime : 0; },
    get audio() { return ctx(); }, timers: () => timers
  };
})();
