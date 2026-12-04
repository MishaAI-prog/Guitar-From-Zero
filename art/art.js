(function () {
  const C = window.Core, svg = (w, h, b, l) => `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:${w}px" role="img" aria-label="${l}">${b}</svg>`;
  const tx = (x, y, t, o = '') => `<text x="${x}" y="${y}" fill="var(--t)" font-size="16" ${o}>${t}</text>`;
  const SC = [0, '#f7a1d0', '#b9a8ff', '#72c8ff', '#62e0b1', '#ffd35c', '#ff8a70'];
  const ART = {
    guitar: plain => `<svg viewBox="${plain ? window.Pac.VB : '205 560 1640 760'}" style="width:100%;max-width:1100px" role="img" aria-label="Твоя Yamaha Pacifica 012">${window.Pac.draw()}${plain ? '' : [[430, 640, 'бридж', 435, 890], [650, 600, 'звукознімачі', 650, 890], [1120, 840, 'гриф і лади', 1120, 925], [1690, 800, 'кілочки', 1690, 895], [1690, 1130, 'головка', 1690, 1020], [760, 1280, 'перемикач', 540, 1108], [300, 1290, 'гучність і тембр', 437, 1135]].map(([x, y, s, a, b]) => `<line x1="${x}" y1="${y < 900 ? y + 14 : y - 40}" x2="${a}" y2="${b}" stroke="var(--t)" stroke-width="3"/><circle cx="${a}" cy="${b}" r="8" fill="var(--t)"/><text x="${x}" y="${y}" text-anchor="middle" font-size="44" font-weight="600" fill="var(--t)">${s}</text>`).join('')}</svg>`,
    dur: () => svg(520, 170, [['Ціла', 4], ['Половинна', 2], ['Четвертна', 1], ['Восьма', 0.5]].map(([n, b], i) => tx(10, 38 + i * 38, n) + Array.from({ length: 4 / b }, (_, k) => `<rect x="${130 + k * b * 92}" y="${20 + i * 38}" width="${b * 92 - 5}" height="26" rx="6" fill="${[SC[6], SC[4], SC[3], SC[1]][i]}"/>`).join('')).join(''), 'Порівняння тривалостей'),
    tab: () => tab([[1, 0], [2, 1], [3, 2], [1, 3]], -1),
    staff: () => staff([[3, 0], [2, 0], [1, 0]], -1)
  };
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
