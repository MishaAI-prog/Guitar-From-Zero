(function () {
  const C = window.Core, svg = (w, h, b, l) => `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:${w}px" role="img" aria-label="${l}">${b}</svg>`;
  const tx = (x, y, t, o = '') => `<text x="${x}" y="${y}" fill="var(--t)" font-size="16" ${o}>${t}</text>`;
  // Підпис-вказівка, видима на будь-якому фоні (і на білій пластині, і на чорному корпусі):
  // жовте кільце навколо самої деталі, жовта лінія з темним обідком і підпис на темній плашці.
  // (x, y) - центр плашки, (a, b) - деталь, r - розмір кільця.
  const call = list => {
    const L = [], R = [], T = [];
    for (const [x, y, s, a, b, fs = 44, r = fs * 0.6] of list) {
      const w = s.length * fs * 0.56 + fs, h = fs * 1.4;
      L.push(`<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="#11161a" stroke-width="${fs / 4.5}" stroke-linecap="round"/><line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="#ffc63f" stroke-width="${fs / 11}" stroke-linecap="round"/>`);
      R.push(`<circle cx="${a}" cy="${b}" r="${r}" fill="none" stroke="#11161a" stroke-width="${fs / 4.5}"/><circle cx="${a}" cy="${b}" r="${r}" fill="none" stroke="#ffc63f" stroke-width="${fs / 11}"/>`);
      T.push(`<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="#11161a" stroke="#ffc63f" stroke-width="${fs / 14}"/><text x="${x}" y="${y + fs * 0.35}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#fff">${s}</text>`);
    }
    return L.join('') + R.join('') + T.join('');
  };
  const SC = [0, '#f7a1d0', '#b9a8ff', '#72c8ff', '#62e0b1', '#ffd35c', '#ff8a70'];
  const ART = {
    guitar: plain => plain === 'parts' || plain === 'strings' || plain === 'notes' || plain === 'ctrl' ? gview(plain) : `<svg viewBox="${plain ? window.Pac.VB : '205 560 1640 760'}" style="width:100%;max-width:1100px" role="img" aria-label="Твоя Yamaha Pacifica 012">${window.Pac.draw()}${plain ? '' : call([[400, 640, 'бридж', 435, 920, 40, 40], [700, 620, 'звукознімачі', 565, 912, 40, 92], [1120, 800, 'гриф і лади', 1120, 925, 40, 30], [1690, 790, 'кілочки', 1690, 885, 40, 34], [1690, 1150, 'головка', 1700, 1015, 40, 50], [800, 1275, 'перемикач', 534, 1113, 40, 26], [440, 1275, 'гучність і тембр', 461, 1112, 40, 64]])}</svg>`,
    dur: k => k === '8' ? svg(520, 110, Array.from({ length: 8 }, (_, i) => `<rect x="${10 + i * 62}" y="14" width="56" height="44" rx="8" fill="${i % 2 ? 'var(--s3)' : SC[3]}"/><text x="${38 + i * 62}" y="43" text-anchor="middle" font-size="18" font-weight="700" fill="${i % 2 ? 'var(--t)' : '#11161a'}">${i % 2 ? 'і' : i / 2 + 1}</text>`).join('') + tx(10, 92, 'ногою стукай лише на числа (кольорові)'), 'Восьмі') : svg(520, 170, [['Ціла', 4], ['Половинна', 2], ['Четвертна', 1], ['Восьма', 0.5]].map(([n, b], i) => tx(10, 38 + i * 38, n) + Array.from({ length: 4 / b }, (_, k) => `<rect x="${130 + k * b * 92}" y="${20 + i * 38}" width="${b * 92 - 5}" height="26" rx="6" fill="${[SC[6], SC[4], SC[3], SC[1]][i]}"/>`).join('')).join(''), 'Порівняння тривалостей'),
    tab: k => k === 'board' ? tab([[1, 0], [1, 1], [1, 3], [1, 0]], -1) + '<p class="small mut" style="margin:10px 0 4px">Ті самі числа на грифі:</p>' + board([[1, 0, 0], [1, 1, 1], [1, 3, 3]], null, true) : tab([[1, 0], [2, 1], [3, 2], [1, 3]], -1),
    staff: k => k === 'lines' ? staffLines() : k === 'g' ? staff([[3, 0]], 0) : k === 'scale' ? staff([[5, 3], [4, 0], [4, 2], [4, 3], [3, 0], [3, 2], [2, 0], [2, 1]], -1) : staff([[3, 0], [2, 0], [1, 0]], -1),
    pickTip: () => svg(520, 210, `<line x1="10" x2="510" y1="120" y2="120" stroke="${SC[3]}" stroke-width="4"/>` + tx(14, 112, 'струна') +
      `<g transform="translate(250 22) rotate(8)"><path d="M0 0C40-6 78 10 76 40 74 70 40 100 30 104 22 100-6 60-4 34-4 14-4 4 0 0Z" fill="#ffc63f" stroke="#8a5a10" stroke-width="3"/></g>` +
      `<circle cx="276" cy="122" r="16" fill="none" stroke="var(--ok)" stroke-width="4"/>` + tx(20, 172, 'лише кінчик торкається струни') + tx(20, 196, 'і проходить крізь неї коротким рухом'), 'Кінчик медіатора')
  };
  // Модель гітари з підписами під конкретний крок уроку.
  function gview(mode) {
    const P = window.Pac;
    const box = (vb, body, l) => `<svg viewBox="${vb}" style="width:100%;max-width:1100px" role="img" aria-label="${l}">${P.draw()}${body}</svg>`;
    if (mode === 'parts') return box('205 560 1640 760', call([[1690, 1170, 'головка', 1700, 1015, 50, 60], [1120, 800, 'гриф', 1120, 925, 50, 34], [470, 640, 'корпус', 470, 800, 50, 70]]), 'Головка, гриф, корпус');
    if (mode === 'ctrl') return box('330 900 520 300', call([[690, 1040, 'гучність', 485, 1073, 22, 25], [715, 1115, 'перемикач (5 положень)', 534, 1113, 22, 20], [640, 1180, 'тембр', 437, 1152, 22, 25]]), 'Перемикач і ручки').replace('max-width:1100px', 'max-width:720px');
    const x0 = 1080, x1 = 1500, o = [], LY = s => 960 + (3.5 - s) * (mode === 'notes' ? 32 : 24);
    for (let s = 1; s <= 6; s++) {
      o.push(`<line x1="${x0}" y1="${P.Y(s, x0)}" x2="${x1}" y2="${P.Y(s, x1)}" stroke="${SC[s]}" stroke-width="${2 + s * 0.5}"/>`);
      o.push(`<path d="M${x0 - 34} ${LY(s)}L${x0} ${P.Y(s, x0)}" stroke="${SC[s]}" stroke-width="2" fill="none"/><circle cx="${x0 - 46}" cy="${LY(s)}" r="11" fill="${SC[s]}"/><text x="${x0 - 46}" y="${LY(s) + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#11161a">${s}</text>`);
      if (mode === 'notes') { const t = C.fullName(C.OPEN[s]), w = t.length * 10 + 16; o.push(`<rect x="${x0 - 64 - w}" y="${LY(s) - 13}" width="${w}" height="26" rx="13" fill="#11161a" stroke="${SC[s]}" stroke-width="2"/><text x="${x0 - 64 - w / 2}" y="${LY(s) + 6}" text-anchor="middle" font-size="17" font-weight="700" fill="${SC[s]}">${t}</text>`); }
    }
    if (mode !== 'notes') o.push(`<text x="${x0 + 10}" y="908" font-size="17" font-weight="600" fill="var(--t)">6 - найтовща, звучить найнижче</text><text x="${x0 + 10}" y="1030" font-size="17" font-weight="600" fill="var(--t)">1 - найтонша, звучить найвище</text>`);
    return box(mode === 'notes' ? '880 850 645 220' : '990 880 535 165', o.join(''), mode === 'notes' ? 'Ноти відкритих струн' : 'Номери струн');
  }
  function staffLines() {
    const Y = k => 110 - k * 7, o = [];
    for (let i = 0; i < 5; i++) o.push(`<line x1="10" x2="360" y1="${Y(i * 2)}" y2="${Y(i * 2)}" stroke="var(--t)"/>`, tx(372, Y(i * 2) + 5, (i + 1) + ' лінія', 'font-size="13"'));
    o.push(`<path d="M300 118V42" stroke="var(--amb)" stroke-width="3" marker-end="url(#ar)"/>`, tx(160, 140, 'рахуємо знизу вгору', 'font-size="14"'));
    return svg(460, 150, `<defs><marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5 0 10Z" fill="var(--amb)"/></marker></defs>` + o.join(''), 'П\'ять ліній нотного стану');
  }
  function board(notes, cur, all, vib) {
    const fr = notes.map(n => n[1]).filter(Boolean), hi = Math.max(4, ...fr), lo = hi > 6 ? Math.max(0, Math.min(...fr) - 1) : 0, n = Math.max(4, hi - lo), w = Math.min(170, 720 / n), X = f => 84 + (f - lo) * w, Y = s => s * 36 + 2, o = [];
    o.push(`<defs><linearGradient id="wd" x2="0" y2="1"><stop stop-color="#7d4a2e"/><stop offset=".45" stop-color="#57311f"/><stop offset="1" stop-color="#3a1f14"/></linearGradient><linearGradient id="fr"><stop stop-color="#7c888e"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#87939a"/></linearGradient></defs><rect x="84" y="18" width="${n * w}" height="220" rx="6" fill="url(#wd)"/>`);
    for (let i = 0; i < 7; i++) o.push(`<path d="M84 ${34 + i * 31}q${n * w / 4} ${i % 2 ? 9 : -9} ${n * w / 2} 0t${n * w / 2} 0" fill="none" stroke="#000" stroke-opacity=".13" stroke-width="2"/>`);
    for (const d of [3, 5, 7, 9, 12, 15, 17, 19, 21]) if (d > lo && d <= lo + n) o.push(`<circle cx="${X(d) - w / 2}" cy="128" r="10" fill="#f3e6c8" opacity=".75"/>`);
    for (let f = lo; f <= lo + n; f++) { o.push(f ? `<rect x="${X(f) - 3}" y="18" width="6" height="220" rx="3" fill="url(#fr)"/>` : `<rect x="${X(f) - 10}" y="14" width="12" height="228" rx="4" fill="#f7efdc"/>`); if (f > lo) o.push(`<text x="${X(f) - w / 2}" y="264" text-anchor="middle" font-size="16" fill="#b9b0a8">${f}</text>`); }
    for (let s = 1; s <= 6; s++) o.push(`<line x1="44" x2="${84 + n * w}" y1="${Y(s) + 4}" y2="${Y(s) + 4}" stroke="#000" stroke-opacity=".35" stroke-width="${1 + s * 0.6}"/><line class="${vib === s ? 'vib' : ''}" x1="44" x2="${84 + n * w}" y1="${Y(s)}" y2="${Y(s)}" stroke="${cur && cur[0] === s ? SC[s] : s > 3 ? '#c9ab7c' : '#e6eaec'}" stroke-width="${1 + s * 0.6}"/>` + `<text x="6" y="${Y(s) + 6}" fill="${SC[s]}" font-size="17" font-weight="700">${s} ${C.nameOf(C.OPEN[s])}</text>`);
    const dot = (m, on) => { const [s, f, p] = m, x = f ? X(f) - w * 0.24 : 60; o.push(`<g class="${on ? 'pulse' : ''}">${on ? `<circle class="h" cx="${x}" cy="${Y(s)}" r="17" fill="${SC[s]}"/>` : ''}<circle cx="${x}" cy="${Y(s)}" r="17" fill="${on ? '#fff' : SC[s]}" stroke="${on ? SC[s] : '#051a1e'}" stroke-width="${on ? 5 : 2}"/><text x="${x}" y="${Y(s) + 7}" text-anchor="middle" font-size="18" font-weight="700" fill="#170a04">${p || (f ? '•' : '0')}</text></g>`); };
    if (all) notes.forEach(m => m !== cur && dot(m, false));
    if (cur) dot(cur, true);
    return svg(96 + n * w, 275, o.join(''), 'Гриф').replace('<svg', '<svg class="bd"');
  }
  function tab(notes, cur) {
    const W = 50 + notes.length * 42, o = [];
    for (let s = 1; s <= 6; s++) o.push(`<line x1="28" x2="${W}" y1="${s * 22}" y2="${s * 22}" stroke="var(--line)"/>` + tx(8, s * 22 + 5, s === 1 ? 'e' : C.nameOf(C.OPEN[s]), 'font-size="14"'));
    notes.forEach(([s, f], i) => { const x = 55 + i * 42; o.push(`<rect x="${x - 12}" y="${s * 22 - 11}" width="24" height="22" rx="5" fill="${i === cur ? '#ffc63f' : 'var(--s1)'}"/><text x="${x}" y="${s * 22 + 6}" text-anchor="middle" font-size="17" font-weight="700" fill="${i === cur ? '#1c1200' : i < cur ? 'var(--ok)' : 'var(--t)'}">${f}</text>`); });
    return svg(W, 150, o.join(''), 'Табулатура');
  }
  function staff(notes, cur) {
    const ST = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], W = 90 + notes.length * 48, o = [], low = Math.max(124, ...notes.map(([s, f]) => { const m = C.midiAt(s, f) + 12; return 110 - 7 * (ST[m % 12] + 7 * Math.floor(m / 12) - 37); })) + 36;
    const Y = k => 110 - k * 7; // k=0: нижня лінія, Мі
    for (let i = 0; i < 5; i++) o.push(`<line x1="10" x2="${W}" y1="${Y(i * 2)}" y2="${Y(i * 2)}" stroke="var(--t)"/>`);
    o.push(`<text x="14" y="${Y(2) + 13}" font-size="58" fill="var(--t)" font-family="Segoe UI Symbol">𝄞</text>`);
    notes.forEach(([s, f], i) => {
      const m = C.midiAt(s, f) + 12, pc = m % 12, k = ST[pc] + 7 * Math.floor(m / 12) - (2 + 7 * 5), x = 90 + i * 48, col = i === cur ? 'var(--cur)' : i < cur ? 'var(--ok)' : 'var(--t)';
      for (let q = -2; q >= k; q -= 2) o.push(`<line x1="${x - 14}" x2="${x + 14}" y1="${Y(q)}" y2="${Y(q)}" stroke="var(--t)"/>`);
      for (let q = 10; q <= k; q += 2) o.push(`<line x1="${x - 14}" x2="${x + 14}" y1="${Y(q)}" y2="${Y(q)}" stroke="var(--t)"/>`);
      o.push(`<ellipse cx="${x}" cy="${Y(k)}" rx="9" ry="6.5" fill="${col}"/>` + ([1, 3, 6, 8, 10].includes(pc) ? tx(x - 24, Y(k) + 6, '♯') : ''));
      o.push(`<text x="${x}" y="${low}" text-anchor="middle" font-size="15" fill="${col}">${C.fullName(m).match(/\((.*)\)/)[1]}</text>`);
    });
    return svg(W, low + 12, o.join(''), 'Ноти');
  }
  window.Art = { SC, ART, board, tab, staff };
})();
