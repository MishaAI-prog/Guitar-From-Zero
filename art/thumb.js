// Картинки уроків: крупні плани твоєї гітари, схеми акордів, ноти.
(function () {
  const P = window.Pac, A = window.Art, SC = A.SC, { CH, FG } = window.Course;
  const shot = (vb, extra = '') => `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${P.draw()}${extra}</svg>`;
  const glyph = (w, h, b) => `<svg class="gl" viewBox="0 0 ${w} ${h}" aria-hidden="true">${b}</svg>`;
  const dot = (s, f, t, r = 11) => { const x = (P.X(f) + P.X(f - 1)) / 2, y = P.Y(s, x); return `<circle cx="${x}" cy="${y}" r="${r}" fill="${SC[s]}" stroke="#fff" stroke-width="3"/>${t ? `<text x="${x}" y="${y + 5}" text-anchor="middle" font-family="Bahnschrift,sans-serif" font-size="15" font-weight="700" fill="#0d1417">${t}</text>` : ''}`; };
  // Схема акорду: 6 струн зліва направо від товстої, 4 лади.
  function box(n, ox = 0) {
    const X = i => ox + 14 + i * 14, o = [`<text x="${ox + 49}" y="17" text-anchor="middle" font-family="Bahnschrift,sans-serif" font-size="19" font-weight="700" fill="#11161a">${n}</text><rect x="${X(0) - 1}" y="27" width="72" height="5" fill="#11161a"/>`];
    for (let k = 1; k <= 4; k++) o.push(`<path d="M${X(0)} ${30 + k * 19}H${X(5)}" stroke="#7b878f" stroke-width="1.5"/>`);
    CH[n].forEach((f, i) => { o.push(`<path d="M${X(i)} 30V106" stroke="#4b565d" stroke-width="${2.4 - i * 0.28}"/>`); if (f > 0) o.push(`<circle cx="${X(i)}" cy="${20 + f * 19}" r="7.5" fill="${SC[6 - i]}" stroke="#11161a" stroke-width="1.5"/><text x="${X(i)}" y="${24.5 + f * 19}" text-anchor="middle" font-size="11" font-weight="700" fill="#11161a">${FG[n][i]}</text>`); });
    return o.join('');
  }
  const chords = a => glyph(98 * a.length, 112, a.map((n, i) => box(n, 98 * i)).join(''));
  const arrow = (x, up, on = true) => `<path d="M${x} ${up ? 92 : 20}V${up ? 24 : 88}M${x - 13} ${up ? 40 : 72}L${x} ${up ? 22 : 90}L${x + 13} ${up ? 40 : 72}" fill="none" stroke="${on ? '#11161a' : '#a5b0b7'}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
  const lit = [1, 2, 3, 4, 5, 6].map(s => `<path d="M1500 ${P.Y(s, 1500)}L1150 ${P.Y(s, 1150)}" stroke="${SC[s]}" stroke-width="4"/>`).join('');
  const bars = [['#ff8a70', 1], ['#62e0b1', 2], ['#72c8ff', 4], ['#f7a1d0', 8]].map(([c, n], r) => Array.from({ length: n }, (_, i) => `<rect x="${i * 192 / n}" y="${r * 27}" width="${192 / n - 4}" height="21" rx="5" fill="${c}"/>`).join('')).join('');
  const MAP = {
    parts: () => shot('205 660 1640 570').replace('slice', 'meet'), staff: () => A.staff([[3, 0], [2, 0], [1, 0]], -1).replace('<svg', '<svg class="gl"'), hold: () => shot('190 690 900 520'),
    pick: () => shot('470 850 360 206', '<path d="M628 955C664 936 708 952 706 986 704 1020 658 1060 644 1050 624 1030 602 972 628 955Z" fill="#ffc63f" stroke="#9a6a00" stroke-width="3"/>'),
    press: () => shot('1130 875 300 170', dot(3, 3, '', 13) + dot(5, 2, '', 13)), tune: () => shot('1470 850 370 215'),
    open: () => shot('1150 875 400 170', lit), spider: () => shot('1110 875 400 170', [1, 2, 3, 4].map(f => dot(4, f, f, 13)).join('')),
    tab: () => `<svg class="gl" viewBox="0 0 220 150">${A.tab([[1, 0], [2, 1], [3, 2], [1, 3]], -1).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`,
    rhythm: () => glyph(192, 104, bars), minor: () => chords(['Em', 'Am']), major: () => chords(['E', 'D']), gc: () => chords(['G', 'C']),
    swap: () => glyph(236, 112, box('Em', 0) + box('Am', 138) + '<path d="M106 60H128M120 50L130 60L120 70" fill="none" stroke="#11161a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
    strum: () => glyph(230, 112, [0, 1, 2, 3, 4, 5].map(i => arrow(20 + i * 38, [0, 0, 1, 1, 0, 1][i])).join('')),
    alt: () => glyph(170, 112, [0, 1, 2, 3].map(i => arrow(20 + i * 42, i % 2)).join('')),
    legato: () => shot('1080 850 300 170', dot(2, 3, '', 12) + dot(2, 5, '', 12) + `<path d="M${(P.X(3) + P.X(2)) / 2} ${P.Y(2, 1300) - 18}Q${P.X(4)} ${P.Y(2, 1300) - 95} ${(P.X(5) + P.X(4)) / 2} ${P.Y(2, 1200) - 18}" fill="none" stroke="#11161a" stroke-width="5" stroke-linecap="round"/>`),
    power: () => shot('1110 875 400 170', dot(6, 3, 1, 13) + dot(5, 5, 3, 13))
  };
  const FACE = { demons: 0, poka: 2, dorogoy: 4, five: 1, hochesh: 3, lyubi: 5, dostoyno: 2, piter: 0 };
  const songPic = l => { const R = [1, 2, 3, 4, 5, 6]; return glyph(230, 124, l.song.map((c, i) => { const s = R[(FACE[l.id] + i) % 6]; return `<rect x="${i % 2 * 116}" y="${i > 1 ? 64 : 0}" width="110" height="58" rx="15" fill="${SC[s]}"/><text x="${i % 2 * 116 + 55}" y="${(i > 1 ? 64 : 0) + 40}" text-anchor="middle" font-family="Bahnschrift,sans-serif" font-size="32" font-weight="700" fill="#11161a">${c}</text>`; }).join('')); };
  window.Thumb = l => {
    if (l.song) return songPic(l);
    if (MAP[l.id]) return MAP[l.id]();
    const n = l.steps.find(s => s.notes); return n ? A.staff(n.notes.slice(0, 5), -1).replace('<svg', '<svg class="gl"') : MAP.parts();
  };
})();
