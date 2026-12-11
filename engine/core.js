// Чиста логіка без браузера: висота звуку, ноти, підказки.
(function (root) {
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const UA = ['До', 'До-дієз', 'Ре', 'Ре-дієз', 'Мі', 'Фа', 'Фа-дієз', 'Соль', 'Соль-дієз', 'Ля', 'Ля-дієз', 'Сі'];
  // струна 1 - найтонша, 6 - найтовща
  const OPEN = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
  const freqOf = m => 440 * Math.pow(2, (m - 69) / 12);
  const midiOf = f => 69 + 12 * Math.log2(f / 440);
  const nameOf = m => NAMES[((m % 12) + 12) % 12];
  const fullName = m => nameOf(m) + ' (' + UA[((m % 12) + 12) % 12] + ')';
  const midiAt = (s, f) => OPEN[s] + f;

  function rms(b) { let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i]; return Math.sqrt(s / b.length); }

  // YIN. Повертає частоту в Гц або null.
  function detect(buf, rate) {
    const min = Math.floor(rate / 1400), max = Math.ceil(rate / 65);
    const W = Math.min(2048, buf.length - max - 1);
    if (W < 512) return null;
    const d = new Float32Array(max + 1);
    let sum = 0;
    d[0] = 1;
    for (let t = 1; t <= max; t++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + t]; s += x * x; }
      sum += s;
      d[t] = sum ? s * t / sum : 1;
    }
    let best = -1;
    for (let t = min; t < max; t++) {
      if (d[t] < 0.15) { while (t + 1 < max && d[t + 1] < d[t]) t++; best = t; break; }
    }
    if (best < 0) return null;
    const a = d[best - 1], b = d[best], c = d[best + 1], q = a - 2 * b + c;
    return rate / (best + (q ? (a - c) / (2 * q) : 0));
  }

  // Тюнер. Людина вибрала струну, тож шукаємо висоту лише поруч із її нотою (±6,5 півтону) методом YIN
  // (de Cheveigné, Kawahara, 2002, так працюють звичайні тюнери). Тоді товста струна не може «стрибнути» на октаву.
  // Якщо той самий звук має ще коротший період (T/2 … T/8), то грає вища струна: повертаємо її справжню висоту (why: 'other').
  // Повертає { f } або { f: null, why }.
  // Смуга навколо очікуваної струни: прибирає гул мережі, шипіння і все, що набагато вище за струну.
  // Тюнер тоді чує струну навіть тоді, коли шум майже такий самий гучний, як вона (тиха гітара, велика чутливість).
  // Фільтр проходить вперед і назад, тому не зсуває хвилю й не змінює висоту.
  function biquad(x, b0, b1, b2, a1, a2) {
    const g = (b0 + b1 + b2) / (1 + a1 + a2), pass = (i0, step) => { let x1 = x[i0], x2 = x[i0], y1 = x[i0] * g, y2 = y1; // старт як після тиші, без стрибка
      for (let i = i0; i >= 0 && i < x.length; i += step) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } };
    pass(0, 1); pass(x.length - 1, -1);
  }
  function band(x, rate, f) {
    const q = Math.SQRT1_2;
    { const w = 2 * Math.PI * Math.min(f * 4.5, rate * 0.45) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al; biquad(x, (1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, -2 * c / a0, (1 - al) / a0); }
    { const w = 2 * Math.PI * f * 0.6 / rate, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al; biquad(x, (1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, -2 * c / a0, (1 - al) / a0); }
    // гул електромережі (50 Гц) близько до товстих струн (82 і 110 Гц), смугою його не прибрати: вузький виріз саме на 50 Гц
    if (f < 130) { const w = 2 * Math.PI * 50 / rate, c = Math.cos(w), al = Math.sin(w) / (2 * 6), a0 = 1 + al; biquad(x, 1 / a0, -2 * c / a0, 1 / a0, -2 * c / a0, (1 - al) / a0); }
  }

  function tunePitch(buf, rate, target, wmax) {
    const k = Math.max(1, Math.floor(rate / 40000)), n = Math.floor(buf.length / k), x = new Float32Array(n), r = rate / k;
    let mean = 0;
    for (let i = 0; i < n; i++) { let a = 0; for (let j = 0; j < k; j++) a += buf[i * k + j]; mean += x[i] = a / k; }
    mean /= n; for (let i = 0; i < n; i++) x[i] -= mean;
    band(x, r, freqOf(target));
    const T = r / freqOf(target), w = Math.pow(2, 6.5 / 12), lo = Math.max(2, Math.floor(T / w)), hi = Math.ceil(T * w);
    const W = Math.min(wmax || 4096, n - hi - 2);
    if (W < hi * 2) return { f: null, why: 'short' };
    const d = new Float32Array(hi + 2); d[0] = 1; let sum = 0;
    for (let t = 1; t <= hi + 1; t++) { let s = 0; for (let i = 0; i < W; i++) { const q = x[i] - x[i + t]; s += q * q; } sum += s; d[t] = sum ? s * t / sum : 1; }
    let b = lo; for (let t = lo; t <= hi; t++) if (d[t] < d[b]) b = t;
    if (b === lo || b === hi) return { f: null, why: 'far' };
    if (d[b] > 0.25) return { f: null, why: 'mix' };
    const at = t => { const a = d[t - 1], c = d[t], e = d[t + 1], q = a - 2 * c + e; return t + (q ? (a - e) / (2 * q) : 0); };
    const p = at(b);
    for (const m of [8, 7, 6, 5, 4, 3, 2]) { const t = Math.round(p / m); if (t >= Math.max(2, r / 1500) && Math.min(d[t - 1], d[t], d[t + 1]) < 0.1) { let u = t; for (const v of [t - 1, t + 1]) if (d[v] < d[u]) u = v; return { f: r / at(u), why: 'other', clean: 1 - d[u] }; } }
    return { f: r / p, clean: 1 - d[b] };
  }

  // Точна висота основного тону для тюнера. YIN дає висоту «в середньому» по всіх обертонах, а в струни обертони
  // трохи розтягнуті, тому він показує на 1-3 центи вище. Тут міряємо самі обертони дуже точно (спектр у потрібній
  // точці, без сітки) і беремо основний тон. Якщо він надто тихий (товста струна через звукознімач), рахуємо його
  // з 2-го і 3-го обертонів з поправкою на розтяг: f_h = h·f·(1 + B·h²/2).
  // strict: якщо два способи виміру не погоджуються, повертаємо null (тюнер краще промовчить, ніж покаже неправду).
  function refine(buf, rate, f0, strict) {
    const k = Math.max(1, Math.floor(rate / 40000)), N = Math.floor(buf.length / k), x = new Float64Array(N);
    rate /= k; // висока частота дискретизації нічого не додає, лише навантаження: усереднюємо по k відліків
    for (let i = 0; i < N; i++) { let a = 0; for (let j = 0; j < k; j++) a += buf[i * k + j]; x[i] = a / k * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); }
    const mag = f => { const w = 2 * Math.PI * f / rate, c = Math.cos(w), s = Math.sin(w); let re = 0, im = 0, cr = 1, ci = 0;
      for (let i = 0; i < N; i++) { re += x[i] * cr; im -= x[i] * ci; const t = cr * c - ci * s; ci = cr * s + ci * c; cr = t; } return re * re + im * im; };
    const peak = fc => {
      const step = rate / N / 4; let b = fc, bm = -1;
      for (let f = fc * 0.99; f <= fc * 1.012; f += step) { const m = mag(f); if (m > bm) { bm = m; b = f; } }
      let lo = b - step, hi = b + step; const g = 0.618;
      let p = hi - g * (hi - lo), q = lo + g * (hi - lo), mp = mag(p), mq = mag(q);
      for (let k = 0; k < 22; k++) { if (mp > mq) { hi = q; q = p; mq = mp; p = hi - g * (hi - lo); mp = mag(p); } else { lo = p; p = q; mp = mq; q = lo + g * (hi - lo); mq = mag(q); } }
      return { f: (lo + hi) / 2, a: Math.sqrt(Math.max(bm, mp, mq)) };
    };
    const p1 = peak(f0), p2 = peak(2 * f0), p3 = peak(3 * f0);
    let f;
    // основний тон поруч із гулом мережі (50, 100, 150 Гц): гул зсуває вимір, тоді рахуємо за 2-м і 3-м обертонами
    const hum = f0 < 175 && Math.abs(f0 - 50 * Math.round(f0 / 50)) < 7 && p2.a > 0.3 * p1.a;
    if (!hum && p1.a >= 0.15 * Math.max(p2.a, p3.a)) f = p1.f;
    else if (p3.a >= 0.1 * p2.a) { const a2 = p2.f / 2, a3 = p3.f / 3; f = a3 > a2 ? a2 - 0.8 * (a3 - a2) : a2; }
    else f = p2.f / 2;
    return Math.abs(1200 * Math.log2(f / f0)) < 15 ? f : strict ? null : f0; // якщо щось пішло не так, лишаємо висоту YIN
  }

  // Яку відкриту струну смикнули (для тюнера без вибору струни). Пробуємо кожну струну: шукаємо висоту біля її ноти
  // і беремо ту, до чиєї ноти звук найближчий.
  // Октава: якщо на половині частоти є хоч трохи звуку (f/2 і 3f/2), то це товста струна з тихим основним тоном,
  // і грає нота на октаву нижча. Якщо там тиша, нота справжня.
  // prefer - струна, яку вже налаштовуємо: її лишаємо, поки інша не стане ближчою на пів півтону (щоб не перескакувало).
  function whichString(buf, rate, prefer) {
    const N = buf.length, x = new Float64Array(N);
    for (let i = 0; i < N; i++) x[i] = buf[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    const amp = f => { let top = 0; for (const c of [-0.004, 0, 0.004]) { const w = 2 * Math.PI * f * (1 + c) / rate, co = Math.cos(w), si = Math.sin(w); let re = 0, im = 0, cr = 1, ci = 0; for (let i = 0; i < N; i++) { re += x[i] * cr; im += x[i] * ci; const t = cr * co - ci * si; ci = cr * si + ci * co; cr = t; } top = Math.max(top, re * re + im * im); } return Math.sqrt(top); };
    // для вибору струни досить грубішого звуку (≈20 тис. відліків на секунду): так у кілька разів швидше
    const k = Math.max(1, Math.floor(rate / 20000)), dec = new Float32Array(Math.floor(N / k));
    for (let i = 0; i < dec.length; i++) { let a = 0; for (let j = 0; j < k; j++) a += buf[i * k + j]; dec[i] = a / k; }
    // справжня товща струна має звук на f/2 і 1,5f; шум є всюди, тому порівнюємо ще й з місцями між обертонами (0,75f і 1,25f)
    const lower = f => { if (f / 2 < 70) return false; const sub = amp(f / 2) + amp(1.5 * f); return sub > 0.05 * amp(f) && sub > 2.5 * (amp(0.75 * f) + amp(1.25 * f)); };
    const all = [];
    for (let s = 1; s <= 6; s++) {
      const q = tunePitch(dec, rate / k, OPEN[s], 1024); if (!q.f) continue;
      let f = q.f;
      if (lower(f)) f /= 2;
      all.push({ s, f, d: Math.abs(midiOf(f) - OPEN[s]) - (s === prefer ? 0.5 : 0) });
    }
    // Нижча струна «пояснює» і звук вищої: 3 x E (82 Гц) = B (247 Гц). Тому нижчу беремо лише тоді, коли в звуці
    // справді є її власні обертони (ті, яких у вищої ноти немає), і вони помітно гучніші за шум між ними.
    const own = (f, n) => { let a = 0, z = 0; for (let h = 1; h <= n + 1; h++) if (h % n) { a += amp(h * f); z += amp((h + 0.5) * f); } return a > 2.5 * z; };
    all.sort((a, b) => a.d - b.d);
    for (const b of all) {
      if (b.d >= 3) break;
      const hi = all.find(o => o !== b && o.f > b.f * 1.5 && Math.abs(o.f / b.f - Math.round(o.f / b.f)) < 0.03);
      if (hi && !own(b.f, Math.round(hi.f / b.f))) continue;
      return { s: b.s, f: b.f };
    }
    return null;
  }

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, c = new Float64Array(h), s = new Float64Array(h);
      for (let k = 0; k < h; k++) { c[k] = Math.cos(-2 * Math.PI * k / len); s[k] = Math.sin(-2 * Math.PI * k / len); }
      for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const a = i + k, q = a + h, x = re[q] * c[k] - im[q] * s[k], y = re[q] * s[k] + im[q] * c[k]; re[q] = re[a] - x; im[q] = im[a] - y; re[a] += x; im[a] += y; }
    }
  }
  // Обережний слух: або впевнена нота, або чесне «не впевнений».
  // Обертони справжньої струни трохи «розтягнуті» (B). Шукаємо f і B, які пояснюють найбільше звуку.
  // hint - нота, яку зараз чекаємо (midi), щоб розрізнити товсту струну і ту саму ноту на октаву вище.
  function listen(buf, rate, hint) {
    let f0 = detect(buf, rate); if (!f0) return { f: null, why: 'mix' };
    const N = buf.length, re = new Float64Array(N), im = new Float64Array(N), bin = rate / N, half = N >> 1, P = new Float64Array(half + 1);
    for (let i = 0; i < N; i++) re[i] = buf[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(re, im);
    let all = 0; const from = Math.floor(70 / bin), to = Math.min(half, Math.floor(Math.min(6000, f0 * 12.5) / bin));
    for (let k = from; k <= to; k++) all += P[k] = re[k] * re[k] + im[k] * im[k];
    const near = (fr, w) => { const c = Math.round(fr / bin); let a = 0; for (let k = c - w; k <= c + w; k++) a += P[k] || 0; return a; };
    // Помилка на октаву: у товстої струни основний тон і непарні обертони бувають дуже тихі, і висота «подвоюється».
    // Якщо на f0/2, 3f0/2, 5f0/2... є справжні піки (вищі за шум поруч), то грає нижча нота.
    let sub = false;
    if (f0 / 2 >= 74) {
      const h0 = f0 / 2; let odd = 0, even = 0, pk = 0;
      for (const h of [1, 3, 5, 7]) {
        const c = Math.round(h0 * h / bin); if (c + 7 > half) break;
        let top = 0; for (let k = c - 1; k <= c + 1; k++) top = Math.max(top, P[k]);
        const fl = Math.min(P[c - 4], P[c - 3], P[c + 3], P[c + 4]) + 1e-12; // шум між обертонами
        odd += near(h0 * h, 1); if (top > fl * 8) pk++;
      }
      for (let h = 1; h <= 4; h++) even += near(f0 * h, 1);
      const r = even ? odd / even : 0, want = hint ? Math.abs(1200 * Math.log2(f0 / (2 * freqOf(hint)))) < 250 : false;
      if (pk >= 2 && (r > 0.03 || (want && r > 0.004))) { f0 = h0; sub = true; }
    }
    let best = { e: -1 };
    for (const d of [0, -10, -20, -32]) for (const B of [0, 3e-5, 1e-4, 2e-4, 4e-4]) {
      const f = f0 * Math.pow(2, d / 1200); let e = 0;
      for (let h = 1; h <= 24; h++) { const fr = f * h * Math.sqrt(1 + B * h * h); if (fr > Math.min(6000, f0 * 12.5)) break; e += near(fr, 2); }
      if (e > best.e * 1.0005) best = { e, f, B };
    }
    const share = all ? best.e / all : 0, E = []; let f = best.f, sum = 0;
    for (let h = 1; h <= 10 && f * h < 6000; h++) sum += E[h] = near(f * h * Math.sqrt(1 + best.B * h * h), 2);
    for (const m of [2, 3, 4, 5]) { if (sub && m === 2) continue; let x = 0; for (let h = m; h < E.length; h += m) x += E[h] || 0; if (sum && x > sum * 0.985) return { f: null, why: 'mix', clean: share }; }
    const g = h => (E[h] || 0) / (sum || 1);
    if (f < 76 || g(1) + g(2) < 0.02 || (!sub && f < 600 && g(1) + g(5) + g(7) < 0.02)) return { f: null, why: 'mix', clean: share }; // спільний «підзвук» двох струн
    // точна висота: вершина першого досить сильного обертона
    const h = f0 < 130 && g(2) > 0.02 ? 2 : g(1) > 0.02 ? 1 : 2, w0 = f0 * h / bin; let k = Math.round(w0); for (let q = Math.floor(w0) - 1; q <= Math.ceil(w0) + 1; q++) if (P[q] > P[k]) k = q;
    const a = 0.5 * Math.log(P[k - 1] + 1e-20), b = 0.5 * Math.log(P[k] + 1e-20), c = 0.5 * Math.log(P[k + 1] + 1e-20), fine = (k + 0.5 * (a - c) / (a - 2 * b + c)) * bin / h;
    f = Math.abs(Math.log2(fine / f0)) < 0.04 ? fine : f0;
    return share > CLEAN ? { f, clean: share } : { f: null, why: 'mix', clean: share };
  }
  let CLEAN = 0.93;

  // Звук струни для зразків (модель Карплуса-Стронга). Повертає хвилю однієї ноти.
  function tone(f, rate, sec) {
    const n = Math.floor(rate * sec), out = new Float32Array(n), P = rate / f - 0.5, N = Math.floor(P - 0.1), fr = P - N, c = (1 - fr) / (1 + fr), d = new Float32Array(N);
    let s = 1; const rnd = () => (s = s * 16807 % 2147483647) / 1073741824 - 1;
    let lp = 0; for (let i = 0; i < N; i++) { lp += (rnd() - lp) * 0.55; d[i] = lp; }
    const at = Math.max(1, Math.round(N * 0.14)), src = d.slice(); for (let i = 0; i < N; i++) d[i] = src[i] - src[(i + N - at) % N]; // де торкнувся медіатор
    let mean = 0; for (const x of d) mean += x / N; for (let i = 0; i < N; i++) d[i] -= mean;
    const keep = Math.pow(0.001, 1 / (f * (f < 200 ? 4 : 2.6)));
    let p = 0, prev = 0, ax = 0, ay = 0, pk = 0;
    for (let i = 0; i < n; i++) { const x = d[p], y = keep * 0.5 * (x + prev); prev = x; const z = c * y + ax - c * ay; ax = y; ay = z; d[p] = z; p = (p + 1) % N; out[i] = x; pk = Math.max(pk, Math.abs(x)); }
    const rel = Math.min(n, Math.floor(rate * 0.06)); for (let i = 0; i < n; i++) out[i] *= 0.9 / pk * Math.min(1, i / 40) * Math.min(1, (n - i) / rel);
    return out;
  }

  // Що не так із зіграною нотою? midi - дробове число.
  function judge(midi, s, f) {
    const target = midiAt(s, f), near = Math.round(midi), cents = Math.round((midi - target) * 100);
    if (Math.abs(cents) <= 35) return { ok: true, cents, text: Math.abs(cents) <= (f ? 22 : 15) ? 'Правильно!' : f
      ? `Нота правильна, але на ${Math.abs(cents)} центів ${cents > 0 ? 'зависока: тисни легше' : 'занизька: перевір тюнер'}.`
      : `Нота правильна, але струна ${cents > 0 ? 'зависока' : 'занизька'} на ${Math.abs(cents)} центів. Відкрий тюнер.` };
    if (near === target) {
      return { ok: false, text: cents > 0
        ? (f ? 'Майже! Трохи зависоко: тисни легше й не тягни струну вбік. Якщо не допомогло, перевір тюнер.' : 'Струна трохи зависока. Перевір її в тюнері.')
        : 'Трохи занизько. Найімовірніше, струна розстроїлась - перевір її в тюнері.' };
    }
    for (const n of [s - 1, s + 1]) {
      if (OPEN[n] && near === midiAt(n, f)) return { ok: false, text: `Схоже, ти зачепив струну ${n}, а треба струну ${s}.` };
    }
    for (const n of [1, 2, 3, 4, 5, 6]) if (n !== s && near === OPEN[n] && near - OPEN[s] !== 0) return { ok: false, text: `Чую відкриту струну ${n}. Можливо, вона гуде сама: заглуши її й зіграй струну ${s} ще раз.` };
    if ((near - target) % 12 === 0) return { ok: false, text: `Це теж ${fullName(near)}, але ${near > target ? 'вище' : 'нижче'} на октаву. Треба струна ${s}, ${f ? 'лад ' + f : 'без притискання'}.` };
    const fret = near - OPEN[s];
    if (f > 0 && fret === 0) return { ok: false, text: 'Чую відкриту струну: притисни її щільніше, палець біля самого металевого порожка.' };
    // Сусідній лад: найчастіше палець просто стоїть не на тому ладу (або «з'їхав»).
    if (f > 0 && fret > 0 && Math.abs(fret - f) === 1) return { ok: false, text: `Чую ${fullName(near)} - це лад ${fret}, на один ${fret < f ? 'нижче (ближче до головки)' : 'вище (ближче до корпусу)'}. Пересунь палець на лад ${f}, одразу біля металевої планки.` };
    if (fret >= 0 && fret <= 12 && Math.abs(fret - f) <= 5)
      return { ok: false, text: `Чую ${fullName(near)}. На цій струні це ${fret ? 'лад ' + fret : 'відкрита струна'}, а треба ${f ? 'лад ' + f : 'не тиснути нічого'}.` };
    return { ok: false, text: `Чую ${fullName(near)}, а треба ${fullName(target)}. Перевір, чи це струна ${s}${f ? ', лад ' + f : ' без притискання'}.` };
  }

  function tuneAdvice(midi, s) {
    const c = Math.round((midi - OPEN[s]) * 100); // «Готово» в межах ±3 центів: вухо різниці вже не чує
    if (Math.abs(c) <= 3) return { cents: c, state: 'ok', text: 'Готово! Не крути більше.' };
    if (Math.abs(c) > 300) return { cents: c, state: 'stop', text: 'СТОП, нічого не крути! Звук надто далекий від потрібного. Перевір, чи граєш саме цю струну, і зіграй ще раз. Якщо так само - спитай людину, яка вміє налаштовувати.' };
    return { cents: c, state: c < 0 ? 'low' : 'high', text: c < 0
      ? 'Занизько: потроху НАТЯГУЙ струну, по чверті оберту. Звук має ставати вищим. Якщо стає нижчим - крути в інший бік.'
      : 'Зависоко: потроху ПОСЛАБЛЯЙ струну, по чверті оберту. Звук має ставати нижчим.' };
  }

  // Рівність ударів. Постійна затримка звуку прибирається медіаною.
  function rhythmReport(hits, start, beat, count, tol = 60) {
    const used = {};
    hits.forEach(h => {
      const i = Math.round((h - start) / beat), o = h - start - i * beat;
      if (i >= 0 && i < count && (used[i] === undefined || Math.abs(o) < Math.abs(used[i]))) used[i] = o;
    });
    const v = Object.values(used);
    if (v.length < Math.ceil(count * 0.6)) return { ok: false, text: `Почув лише ${v.length} ударів із ${count}. Грай гучніше або ближче до мікрофона.` };
    const med = [...v].sort((a, b) => a - b)[v.length >> 1];
    const err = Math.round(1000 * v.reduce((a, x) => a + Math.abs(x - med), 0) / v.length);
    if (v.length < count * 0.85) return { ok: false, text: `Пропущено ${count - v.length} ударів із ${count}.` };
    return err <= tol ? { ok: true, text: `Рівно! Середнє відхилення ${err} мс.` }
      : { ok: false, text: `Нерівно: удари «гуляють» у середньому на ${err} мс. Зменш темп і рахуй уголос: раз-два-три-чотири.` };
  }

  // Бій: чи є удари саме там, де треба. Напрямок руки почути не можна.
  function patternReport(hits, start, slot, want) {
    const raw = hits.map(h => h - start).filter(h => h > -slot * 0.5 && h < slot * (want[want.length - 1] + 1));
    if (raw.length < want.length * 0.5) return { ok: false, text: `Почув лише ${raw.length} ударів, а треба ${want.length}.` };
    const off = raw.map(h => h - Math.round(h / slot) * slot).sort((a, b) => a - b), med = off[off.length >> 1];
    const got = new Set(raw.map(h => Math.round((h - med) / slot))), miss = want.filter(x => !got.has(x)), extra = [...got].filter(x => !want.includes(x));
    const err = Math.round(1000 * off.reduce((a, x) => a + Math.abs(x - med), 0) / off.length);
    if (miss.length) return { ok: false, text: `Пропущено ударів: ${miss.length}. Слухай зразок і грай повільніше.` };
    if (extra.length) return { ok: false, text: `Зайвих ударів: ${extra.length}. Там, де пауза, рука рухається повз струни.` };
    return err <= 80 ? { ok: true, text: 'Чудовий ритм!' } : { ok: false, text: `Усі удари є, але нерівно: ${err} мс. Зменш темп.` };
  }

  const api = { fft, listen, tunePitch, refine, whichString, tone, patternReport, OPEN, freqOf, midiOf, nameOf, fullName, midiAt, rms, detect, judge, tuneAdvice, rhythmReport };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
