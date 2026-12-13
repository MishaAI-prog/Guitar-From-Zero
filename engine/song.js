// Розбір своєї музики. Усе рахується на цьому комп'ютері.
(function (root) {
  const C = typeof module !== 'undefined' ? require('./core.js') : root.Core;

  function parseMidi(bytes) {
    const d = bytes; let p = 0;
    const need = n => { if (p + n > d.length) throw Error('Файл MIDI обірваний.'); };
    const u = n => { need(n); let v = 0; while (n--) v = v * 256 + d[p++]; return v; };
    const id = () => { need(4); return String.fromCharCode(d[p++], d[p++], d[p++], d[p++]); };
    const vl = () => { let v = 0, b, n = 0; do { b = u(1); v = v * 128 + (b & 127); } while (b & 128 && ++n < 4); return v; };
    if (id() !== 'MThd') throw Error('Це не файл MIDI.');
    const hl = u(4), h0 = p; u(2); u(2); const div = u(2); p = h0 + hl;
    if (div & 0x8000 || !div) throw Error('Такий запис часу MIDI не підтримується.');
    const tempos = [[0, 500000]], tracks = [];
    while (p + 8 <= d.length) {
      const type = id(), len = u(4), end = Math.min(d.length, p + len);
      if (type !== 'MTrk') { p = end; continue; }
      let t = 0, run = 0; const on = {}, tr = { name: '', notes: [], drums: false };
      while (p < end) {
        t += vl();
        let st = u(1);
        if (st < 128) { if (!run) throw Error('Помилка у файлі MIDI.'); p--; st = run; }
        if (st === 255) {
          run = 0; const k = u(1), n = vl(); need(n);
          if (k === 81 && n === 3) tempos.push([t, d[p] * 65536 + d[p + 1] * 256 + d[p + 2]]);
          if (k === 3) tr.name = new TextDecoder().decode(d.subarray(p, p + n)).slice(0, 60);
          p += n; if (k === 47) break; continue;
        }
        if (st >= 240) { run = 0; const n = vl(); need(n); p += n; continue; }
        run = st;
        const a = u(1), k = st >> 4, b = k === 12 || k === 13 ? 0 : u(1), key = (st & 15) * 128 + a;
        if (k === 9 && b) { (on[key] = on[key] || []).push(t); if ((st & 15) === 9) tr.drums = true; }
        else if ((k === 8 || k === 9) && on[key] && on[key].length) tr.notes.push({ m: a, a: on[key].shift(), b: t });
      }
      p = end;
      if (tr.notes.length && !tr.drums) tracks.push(tr);
    }
    tempos.sort((x, y) => x[0] - y[0]);
    const sec = t => { let s = 0; for (let i = 0; i < tempos.length && tempos[i][0] < t; i++) { const e = i + 1 < tempos.length ? Math.min(t, tempos[i + 1][0]) : t; s += (e - tempos[i][0]) * tempos[i][1] / 1e6 / div; } return s; };
    tracks.forEach(tr => { tr.notes = tr.notes.map(n => ({ m: n.m, t: sec(n.a), d: sec(n.b) - sec(n.a) })).sort((x, y) => x.t - y.t || y.m - x.m); });
    return tracks;
  }

  // Одна лінія: якщо нот кілька водночас, беремо найвищу.
  function melody(notes) {
    const r = [];
    [...notes].sort((x, y) => x.t - y.t || y.m - x.m).forEach(n => {
      const l = r[r.length - 1];
      if (l && n.t - l.t < 0.04) { if (n.m > l.m) r[r.length - 1] = n; } else r.push(n);
    });
    return r;
  }

  function simplify(notes, minGap) {
    const r = [];
    notes.forEach(n => { if (!r.length || n.t - r[r.length - 1].t >= minGap) r.push(n); });
    return r;
  }

  // Ноти -> струна, лад, палець. Обираємо найменші переходи руки.
  function arrange(notes, maxFret) {
    const hi = 64 + maxFret, inR = m => m >= 40 && m <= hi;
    let shift = 0, best = -1;
    for (const k of [0, 12, -12, 24, -24]) { const c = notes.filter(n => inR(n.m + k)).length; if (c > best) { best = c; shift = k; } }
    let folded = 0;
    const seq = notes.map(n => { let m = n.m + shift; if (!inR(m)) folded++; while (m < 40) m += 12; while (m > hi) m -= 12; return Object.assign({}, n, { m }); });
    const layers = seq.map(n => {
      const c = []; for (let s = 1; s <= 6; s++) { const f = n.m - C.OPEN[s]; if (f >= 0 && f <= maxFret) c.push({ s, f }); } return c;
    });
    layers.forEach((L, i) => L.forEach(x => {
      x.c = x.f * 0.25; x.from = -1;
      if (!i) return;
      let b = Infinity;
      layers[i - 1].forEach((y, j) => {
        const v = y.c + (x.f && y.f ? Math.abs(x.f - y.f) : 0.3) + Math.abs(x.s - y.s) * 0.4;
        if (v < b) { b = v; x.from = j; }
      });
      x.c += b;
    }));
    const out = [];
    if (layers.length) {
      let L = layers[layers.length - 1], j = L.reduce((a, x, i) => x.c < L[a].c ? i : a, 0);
      for (let i = layers.length - 1; i >= 0; i--) { const x = layers[i][j]; out.unshift([x.s, x.f, 0]); j = x.from; }
    }
    let pos = 1;
    out.forEach(n => { if (!n[1]) return; if (n[1] < pos) pos = n[1]; if (n[1] > pos + 3) pos = n[1] - 3; n[2] = n[1] - pos + 1; });
    return { notes: out, times: seq.map(n => n.t), shift, folded };
  }

  function parseTab(text) {
    const lines = text.replace(/\r/g, '').split('\n'), out = [];
    const isTab = l => (l.match(/[-|]/g) || []).length >= 4 && /^\s*[A-Ga-g]?[#b]?\s*[|:\-]/.test(l) && !/[g-oq-wyzG-Z]{4,}/.test(l.slice(3));
    for (let i = 0; i + 5 < lines.length; i++) {
      const g = lines.slice(i, i + 6);
      if (!g.every(isTab)) continue;
      const lab = g.map(l => (l.match(/^\s*([A-Ga-g][#b]?)\s*[|:\-]/) || [])[1] || '').join(',');
      const letters = lab.replace(/,/g, '').toUpperCase();
      if (letters && letters !== 'EBGDAE' && letters !== 'EADGBE') throw Error('Ця табулатура для іншого строю. Підтримується лише E A D G B E.');
      const flip = letters === 'EADGBE', ev = [];
      g.forEach((l, r) => {
        const body = l.replace(/^\s*[A-Ga-g][#b]?/, m => ' '.repeat(m.length));
        for (const m of body.matchAll(/\d{1,2}/g)) {
          if (+m[0] === 23 || +m[0] === 24) throw Error('Тут є лад ' + m[0] + ', а на твоїй Pacifica 012 лише 22 лади.');
          const parts = +m[0] <= 22 ? [[+m[0], m.index]] : [...m[0]].map((c, k) => [+c, m.index + k]);
          parts.forEach(([f, x]) => ev.push({ s: flip ? 6 - r : r + 1, f, x }));
        }
      });
      ev.sort((a, b) => a.x - b.x || b.s - a.s).forEach(e => out.push([e.s, e.f, 0]));
      i += 5;
    }
    if (!out.length) throw Error('Не знайшов табулатури з шести рядків.');
    return out;
  }

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len;
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k);
        for (let i = k; i < n; i += len) { const q = i + len / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[i] - x; im[q] = im[i] - y; re[i] += x; im[i] += y; }
      }
    }
  }
  const CHORDS = [];
  for (let r = 0; r < 12; r++) CHORDS.push({ r, min: false, set: [r, (r + 4) % 12, (r + 7) % 12] });
  for (let r = 0; r < 12; r++) CHORDS.push({ r, min: true, set: [r, (r + 3) % 12, (r + 7) % 12] });
  CHORDS.forEach(c => { c.name = C.nameOf(c.r) + (c.min ? 'm' : ''); });

  // Один удар по всіх струнах: 12 класів висоти.
  function chroma(x, rate) {
    const N = x.length, re = new Float64Array(N), im = new Float64Array(N), v = new Float64Array(12);
    for (let i = 0; i < N; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(re, im);
    for (let k = 1; k < N / 2; k++) { const f = k * rate / N; if (f < 75) continue; if (f > 700) break; v[((Math.round(C.midiOf(f)) % 12) + 12) % 12] += re[k] * re[k] + im[k] * im[k]; }
    return v.map(Math.sqrt);
  }
  // Очікуваний звук форми: кожна струна додає і свої обертони (без них G плутається з Bm).
  const unit = v => { const l = Math.hypot(...v) || 1; return Array.from(v, x => x / l); }, dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  function sound(midis) { const p = new Array(12).fill(0); midis.forEach(m => { const f = C.freqOf(m); for (let h = 1; h < 9 && f * h < 700; h++) p[((Math.round(C.midiOf(f * h)) % 12) + 12) % 12] += 1 / h; }); return unit(p.map(Math.sqrt)); }
  const keys = fr => fr.map((f, i) => f < 0 ? -1 : C.midiAt(6 - i, f)).filter(m => m >= 0);
  let forms = null, triads = null;
  const CHF = () => (typeof module !== 'undefined' ? require('../js/course.js') : root.Course).CH;
  function prepare() {
    const CH = CHF(); forms = {};
    for (const n in CH) forms[n] = { v: sound(keys(CH[n])), pcs: [...new Set(keys(CH[n]).map(m => m % 12))], lifted: CH[n].map((f, i) => f > 0 ? { s: 6 - i, v: sound(keys(CH[n].map((x, k) => k === i ? 0 : x))) } : null).filter(Boolean) };
    triads = CHORDS.map(c => ({ name: c.name, v: sound([36 + c.r, 43 + c.r, 48 + c.r, 48 + c.r + (c.min ? 3 : 4), 55 + c.r]) }));
  }
  function judgeChord(raw, name) {
    if (!forms) prepare();
    const t = forms[name], v = unit(raw), top = Math.max(...v), miss = t.pcs.filter(p => v[p] < top * 0.12);
    // Пауер-акорд (E5): лише основна нота й квінта. Терції бути не повинно, зайвих нот теж.
    if (/5$/.test(name)) {
      if (miss.length) return { ok: false, text: `Не чую ноти ${miss.map(p => C.fullName(p)).join(', ')}. Якась струна глуха: перевір її окремо.` };
      const r = keys(CHF()[name])[0] % 12, th = [(r + 3) % 12, (r + 4) % 12].filter(p => v[p] >= top * THIRD);
      if (th.length) return { ok: false, text: `Чую ноту ${th.map(p => C.fullName(p)).join(', ')}: це повний акорд, а треба ${name}. Грай лише 2-3 потрібні струни.` };
      const mx = Math.max(...t.v), extra = v.map((x, p) => p).filter(p => v[p] > top * 0.2 && t.v[p] < mx * 0.15 && !t.pcs.some(q => (p - q + 12) % 12 === 1 || (q - p + 12) % 12 === 1)); // сусідній півтон - це «розмазана» низька нота, не зайва
      if (extra.length) return { ok: false, text: `Чую зайву ноту ${extra.map(p => C.fullName(p)).join(', ')}. Інші струни не зачіпай або приглуши.` };
      return { ok: true, text: name + ' звучить правильно!' };
    }
    const cand = Object.keys(forms).filter(n => !/5$/.test(n));
    const s = dot(v, t.v), other = cand.reduce((a, n) => dot(v, forms[n].v) > dot(v, forms[a].v) ? n : a, name);
    // Явно інший знайомий акорд: кажемо це, а не «глуха струна».
    if (other !== name && dot(v, forms[other].v) > s + 0.03 && !forms[other].pcs.some(p => v[p] < top * 0.12)) return { ok: false, text: `Схоже на ${other}, а треба ${name}. Перевір пальці.` };
    if (miss.length) return { ok: false, text: `Не чую ноти ${miss.map(p => C.fullName(p)).join(', ')}. Якась струна глуха: перевір її окремо.` };
    if (other !== name) return { ok: false, text: `Схоже на ${other}, а треба ${name}. Перевір пальці.` };
    const tri = triads.reduce((a, c) => dot(v, c.v) > dot(v, a.v) ? c : a);
    if (tri.name !== name && dot(v, tri.v) > s + 0.07) return { ok: false, text: `Схоже на ${tri.name}, а треба ${name}. Перевір пальці.` };
    const open = t.lifted.reduce((a, x) => dot(v, x.v) > dot(v, a.v) ? x : a);
    if (dot(v, open.v) > s + 0.04) return { ok: false, text: `Схоже, на струні ${open.s} палець не притиснув. Перевір її окремо.` };
    // Мажор чи мінор проти пауер-акорду тієї ж основи (E проти E5): терція має звучати як окрема нота, а не лише обертон.
    const pw = Object.keys(forms).find(n => /5$/.test(n) && n !== name && t.pcs.length > forms[n].pcs.length && forms[n].pcs.every(p => t.pcs.includes(p)));
    if (pw) { const third = t.pcs.filter(p => !forms[pw].pcs.includes(p)); if (Math.max(...third.map(p => v[p])) < top * THIRD) return { ok: false, text: `Схоже на ${pw}, а треба ${name}. Не чую терції ${third.map(p => C.fullName(p)).join(', ')}: перевір ту струну.` }; }
    return { ok: true, text: name + ' звучить правильно!' };
  }
  const THIRD = 0.3;

  // Шаблони акордів з обертонами: у справжньої струни сильні обертони (5-й обертон Ля звучить як До-дієз), тож без них Am схожий на A.
  let tpl = null;
  const TPL = () => tpl || (tpl = CHORDS.map(c => { const p = new Array(12).fill(0); [36 + c.r, 43 + c.r, 48 + c.r, 48 + c.r + (c.min ? 3 : 4), 55 + c.r].forEach(m => { const f = C.freqOf(m); for (let h = 1; h < 12 && f * h < 1600; h++) p[((Math.round(C.midiOf(f * h)) % 12) + 12) % 12] += 1 / h; }); return unit(p.map(Math.sqrt)); }));
  // Метод Фудзісіми: 12 класів висоти проти 24 шаблонів + згладжування.
  async function chords(x, rate, progress) {
    const N = 4096, H = 2048, frames = Math.max(0, Math.floor((x.length - N) / H) + 1), sc = [];
    const win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    const pc = new Int8Array(N / 2).fill(-1);
    for (let k = 1; k < N / 2; k++) { const f = k * rate / N; if (f > 75 && f < 1600) pc[k] = ((Math.round(C.midiOf(f)) % 12) + 12) % 12; }
    for (let i = 0; i < frames; i++) {
      const re = new Float64Array(N), im = new Float64Array(N), v = new Float64Array(12); let e = 0;
      for (let k = 0; k < N; k++) { const y = x[i * H + k]; e += y * y; re[k] = y * win[k]; }
      fft(re, im);
      for (let k = 1; k < N / 2; k++) if (pc[k] >= 0) v[pc[k]] += Math.sqrt(re[k] * re[k] + im[k] * im[k]);
      const u = unit(Array.from(v, Math.sqrt)), row = TPL().map(t => dot(u, t));
      row.push(Math.sqrt(e / N) < 0.004 ? 2 : 0);
      sc.push(row);
      if (progress && i % 40 === 0) { progress(i / frames); await new Promise(r => setTimeout(r)); }
    }
    const S = 25, pen = 0.35; let cur = new Float64Array(S); const back = [];
    sc.forEach(row => {
      let m = 0; for (let s = 1; s < S; s++) if (cur[s] > cur[m]) m = s;
      const nx = new Float64Array(S), bk = new Int8Array(S);
      for (let s = 0; s < S; s++) { const stay = cur[s] >= cur[m] - pen; bk[s] = stay ? s : m; nx[s] = row[s] + (stay ? cur[s] : cur[m] - pen); }
      cur = nx; back.push(bk);
    });
    let s = 0; for (let i = 1; i < S; i++) if (cur[i] > cur[s]) s = i;
    const path = []; for (let i = frames - 1; i >= 0; i--) { path[i] = s; s = back[i][s]; }
    const out = [];
    path.forEach((k, i) => { const l = out[out.length - 1], t = i ? (i * H + N / 2) / rate : 0; if (l && l.k === k) return; if (l) l.end = t; out.push({ k, t, end: x.length / rate, name: k < 24 ? CHORDS[k].name : '—', root: k < 24 ? CHORDS[k].r : null }); });
    return out;
  }

  async function audioMelody(x, rate, progress) {
    const N = 1024, H = 512, out = []; let cur = null, prev = 0;
    for (let p = 0, i = 0; p + N <= x.length; p += H, i++) {
      const b = x.subarray(p, p + N), v = C.rms(b), f = v > 0.008 ? C.detect(b, rate) : null, m = f ? Math.round(C.midiOf(f)) : null;
      const hit = v > prev * 1.5; prev = v;
      if (m !== null && cur && cur.m === m && !(hit && cur.n > 2)) cur.n++;
      else { if (cur && cur.n >= 3) out.push(cur); cur = m === null ? null : { m, t: p / rate, n: 1 }; }
      if (progress && i % 100 === 0) { progress(p / x.length); await new Promise(r => setTimeout(r)); }
    }
    if (cur && cur.n >= 3) out.push(cur);
    return out.map(n => ({ m: n.m, t: n.t, d: n.n * H / rate }));
  }

  // ---------- Guitar Pro 7/8 (.gp) ----------
  // Файл .gp - це zip-архів, усередині Content/score.gpif (текст XML): доріжки, такти, удари, ноти зі струною й ладом.
  // Розпаковуємо вбудованим у браузер розпаковувачем, нічого не завантажуємо. Повтори (репризи) граємо один раз, по порядку.
  // Старі формати (.gp3/.gp4/.gp5/.gpx) влаштовані інакше: їх не читаємо, а підказуємо, як перезберегти.
  async function unzip(bytes, want) {
    const d = bytes, u16 = i => d[i] | d[i + 1] << 8, u32 = i => (d[i] | d[i + 1] << 8 | d[i + 2] << 16 | d[i + 3] << 24) >>> 0;
    let e = -1; for (let i = d.length - 22; i >= Math.max(0, d.length - 65600); i--) if (u32(i) === 0x06054b50) { e = i; break; }
    if (e < 0) throw Error('Це не файл Guitar Pro 7/8 (.gp): усередині немає архіву.');
    let p = u32(e + 16);
    for (let k = u16(e + 10); k > 0 && u32(p) === 0x02014b50; k--) {
      const method = u16(p + 10), size = u32(p + 20), nl = u16(p + 28), xl = u16(p + 30), cl = u16(p + 32), off = u32(p + 42);
      const name = new TextDecoder().decode(d.subarray(p + 46, p + 46 + nl));
      if (want.test(name)) {
        const start = off + 30 + u16(off + 26) + u16(off + 28), raw = d.subarray(start, start + size);
        if (method === 0) return new TextDecoder().decode(raw);
        if (method !== 8) throw Error('Файл стиснутий незвичним способом, я не можу його розпакувати.');
        const out = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
        return new TextDecoder().decode(out);
      }
      p += 46 + nl + xl + cl;
    }
    throw Error('У файлі не знайшов нот (Content/score.gpif).');
  }
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const NV = { Whole: 4, Half: 2, Quarter: 1, Eighth: 0.5, '16th': 0.25, '32nd': 0.125, '64th': 0.0625, '128th': 0.03125 };
  function parseGpif(x) {
    // розділ верхнього рівня: той, що починається з дочірніх елементів (бо <Bars>0 1</Bars> є й усередині тактів)
    const sect = (tag, child) => { const m = x.match(new RegExp(`<${tag}>(${child ? `\\s*<${child}[ >]` : ''}[\\s\\S]*?)</${tag}>`)); return m ? m[1] : ''; };
    const items = (body, tag) => { const r = {}, re = new RegExp(`<${tag} id="(\\d+)"[^>]*>([\\s\\S]*?)</${tag}>`, 'g'); let m; while ((m = re.exec(body))) r[m[1]] = m[2]; return r; };
    const ids = s => (s || '').trim().split(/\s+/).filter(v => v !== '').map(Number);
    const num = (s, re) => { const m = s.match(re); return m ? +m[1] : null; };
    // темп: перша зміна темпу на кожен такт
    const tempo = []; (sect('Automations').match(/<Automation>[\s\S]*?<\/Automation>/g) || []).forEach(a => {
      if (!/<Type>Tempo<\/Type>/.test(a)) return; const v = num(a, /<Value>\s*([\d.]+)/); if (v > 0) tempo.push({ bar: num(a, /<Bar>(\d+)<\/Bar>/) || 0, bpm: v });
    });
    tempo.sort((a, b) => a.bar - b.bar);
    const bpmAt = b => { let v = 120; tempo.forEach(t => { if (t.bar <= b) v = t.bpm; }); return v; };
    const trackXml = sect('Tracks', 'Track'), tracksRaw = items(trackXml, 'Track');
    const order = Object.keys(tracksRaw).map(Number).sort((a, b) => a - b);
    const masters = (sect('MasterBars', 'MasterBar').match(/<MasterBar>[\s\S]*?<\/MasterBar>/g) || []);
    const bars = items(sect('Bars', 'Bar'), 'Bar'), voices = items(sect('Voices', 'Voice'), 'Voice'), beats = items(sect('Beats', 'Beat'), 'Beat');
    const notes = items(sect('Notes', 'Note'), 'Note'), rhythms = items(sect('Rhythms', 'Rhythm'), 'Rhythm');
    if (!order.length || !masters.length) throw Error('У файлі немає доріжок або тактів.');
    const dur = id => { const r = rhythms[id] || ''; let v = NV[(r.match(/<NoteValue>(\w+)<\/NoteValue>/) || [])[1]] || 1; const dots = num(r, /<AugmentationDot count="(\d)"/) || 0; v *= 2 - Math.pow(0.5, dots); const tn = r.match(/<PrimaryTuplet num="(\d+)" den="(\d+)"/); if (tn) v = v * +tn[2] / +tn[1]; return v; };
    const out = order.map(tid => {
      const tx = tracksRaw[tid], name = ((tx.match(/<Name>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/Name>/) || [])[1] || '').trim();
      const tun = tx.match(/<Property name="Tuning">[\s\S]*?<Pitches>([^<]+)<\/Pitches>/), capo = num(tx, /<Property name="CapoFret">\s*<Fret>(\d+)/) || 0;
      return { name, drum: /drumKit|<Type>drum/i.test(tx) || /<InstrumentSet>[\s\S]*?<Name>[^<]*Drum/i.test(tx), pitches: tun ? ids(tun[1]) : null, capo, notes: [] };
    });
    let t = 0; const starts = [];
    masters.forEach((mb, bi) => {
      starts.push(+t.toFixed(4));
      const bpm = bpmAt(bi), q = 60 / bpm, ts = (mb.match(/<Time>(\d+)\/(\d+)<\/Time>/) || [0, 4, 4]), len = +ts[1] * 4 / +ts[2];
      ids((mb.match(/<Bars>([^<]*)<\/Bars>/) || [])[1]).forEach((barId, ti) => {
        const tr = out[ti]; if (!tr || tr.drum || barId < 0) return;
        ids(((bars[barId] || '').match(/<Voices>([^<]*)<\/Voices>/) || [])[1]).forEach(vid => {
          if (vid < 0) return; let at = 0;
          ids(((voices[vid] || '').match(/<Beats>([^<]*)<\/Beats>/) || [])[1]).forEach(bid => {
            const bx = beats[bid] || '', rid = num(bx, /<Rhythm ref="(\d+)"/), d = dur(rid);
            if (/<GraceNotes>/.test(bx)) return; // форшлаги пропускаємо: вони не займають часу
            ids((bx.match(/<Notes>([^<]*)<\/Notes>/) || [])[1]).forEach(nid => {
              const nx = notes[nid] || ''; if (/<Tie[^>]*destination="true"/.test(nx)) return; // продовження зв'язаної ноти - не новий удар
              const s = num(nx, /<Property name="String">\s*<String>(\d+)<\/String>/), f = num(nx, /<Property name="Fret">\s*<Fret>(\d+)<\/Fret>/);
              let m = null;
              if (s !== null && f !== null && tr.pitches && tr.pitches[s] !== undefined) m = tr.pitches[s] + f + tr.capo;
              if (m === null) m = num(nx, /<Property name="Midi">\s*<Number>(\d+)/);
              if (m === null) { const st = nx.match(/<Step>([A-G])<\/Step>[\s\S]*?<Octave>(-?\d+)<\/Octave>/), ac = (nx.match(/<Accidental>([^<]*)<\/Accidental>/) || [])[1] || ''; if (st) m = (+st[2] + 1) * 12 + STEP[st[1]] + (ac.split('#').length - 1) - (ac.split('b').length - 1); }
              if (m !== null && m > 0 && m < 128) { const nn = { m, t: +(t + at * q).toFixed(4), d: +(d * q).toFixed(4) }; if (s !== null && f !== null && tr.pitches && tr.pitches[s] !== undefined) { nn.gs = s; nn.f = f; } tr.notes.push(nn); }
            });
            at += d;
          });
        });
      });
      t += len * q;
    });
    return out.filter(tr => !tr.drum).map(tr => ({ name: tr.name, notes: tr.notes, tuning: tr.pitches, capo: tr.capo, bars: starts }));
  }
  async function parseGp(bytes) {
    const head = String.fromCharCode(...bytes.subarray(0, 32));
    if (/FICHIER GUITAR PRO/.test(head)) throw Error('Це старий формат Guitar Pro (.gp3, .gp4, .gp5). Я читаю лише .gp (Guitar Pro 7 і 8). Відкрий файл у Guitar Pro, TuxGuitar або MuseScore і збережи як .gp або як MIDI (.mid).');
    if (/^BCF[ZS]/.test(head)) throw Error('Це формат Guitar Pro 6 (.gpx). Я читаю лише .gp (Guitar Pro 7 і 8). Відкрий файл у Guitar Pro або MuseScore і збережи як .gp або як MIDI (.mid).');
    return parseGpif(await unzip(bytes, /score\.gpif$/i));
  }

  // Пауер-акорд від основної ноти: струна 6 або 5, де ближче до головки.
  function power(rootPc) {
    const f6 = (rootPc - 4 + 12) % 12, f5 = (rootPc - 9 + 12) % 12;
    const [s, f] = f6 <= f5 ? [6, f6] : [5, f5];
    return [[s, f, f ? 1 : 0], [s - 1, f + 2, f ? 3 : 0]];
  }
  const api = { chroma, judgeChord, CHORDS, parseMidi, melody, simplify, arrange, parseTab, parseGp, parseGpif, chords, audioMelody, power };
  if (typeof module !== 'undefined') module.exports = api; else root.Song = api;
})(this);
