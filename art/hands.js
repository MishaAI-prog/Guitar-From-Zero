// Малюнки рук і посадки. Палець = плавний контур через точки [x, y, радіус].
(function () {
  const SK = '#e2a67f', LT = '#fbd9bd', DK = '#9a5b3b', LINE = '#7d472c', OK = '#12b76a', NO = '#e0483a';
  const DEF = '<defs><filter id="hb" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter></defs>';
  const svg = (w, h, b, l) => `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:${w}px" role="img" aria-label="${l}">${DEF}${b}</svg>`;
  const tx = (x, y, t, o = '') => `<text x="${x}" y="${y}" fill="var(--t)" font-size="20" font-weight="600" ${o}>${t}</text>`;
  // вказівка від підпису до місця: жовта лінія з темним обідком і крапка, видно і на шкірі, і на темному фоні
  const ptr = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#11161a" stroke-width="6" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffc63f" stroke-width="2.5" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="6" fill="#ffc63f" stroke="#11161a" stroke-width="2.5"/>`;
  function path(P) {
    const q = [], L = [], R = [], n = P.length;
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 12; k++) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], t = k / 12;
      q.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    q.push(P[n - 1]);
    q.forEach((p, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (a[1] - b[1]) / m * p[2], ny = (b[0] - a[0]) / m * p[2]; L.push([p[0] + nx, p[1] + ny]); R.push([p[0] - nx, p[1] - ny]); });
    const f = p => p.map(v => v.toFixed(1)).join(' '), r = P[n - 1][2], r0 = P[0][2];
    return `M${L.map(f).join('L')}A${r} ${r} 0 0 0 ${f(R[R.length - 1])}L${R.reverse().map(f).join('L')}A${r0} ${r0} 0 0 0 ${f(L[0])}Z`;
  }
  // Група частин без швів між ними: спершу контури, потім заливка, потім світло.
  const skin = (parts, col = SK, light = LT, edge = LINE) => parts.map(p => `<path d="${path(p)}" fill="${edge}" stroke="${edge}" stroke-width="4" stroke-linejoin="round"/>`).join('') + parts.map(p => `<path d="${path(p)}" fill="${col}"/>`).join('') + parts.map(p => `<path d="${path(p.map(([x, y, r]) => [x - r * 0.22, y - r * 0.25, r * 0.4]))}" fill="${light}" opacity=".8" filter="url(#hb)"/>`).join('');
  const fold = d => `<path d="${d}" fill="none" stroke="${DK}" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>`;
  const nail = (x, y, a, w = 15, h = 11) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="${w}" ry="${h}" fill="#f9dccb" stroke="${DK}" stroke-width="1.8"/><path d="M${-w * 0.6} ${-h * 0.4}Q0 ${-h * 0.8} ${w * 0.5} ${-h * 0.35}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g>`;
  const tick = (x, y, ok) => `<circle cx="${x}" cy="${y}" r="15" fill="${ok ? OK : NO}"/><path d="${ok ? `M${x - 7} ${y}l5 6 9-11` : `M${x - 6} ${y - 6}l12 12m0-12l-12 12`}" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;

  function fingers() {
    const F = [[[150, 250, 27], [140, 190, 24], [132, 130, 21], [126, 82, 17]], [[200, 240, 28], [197, 170, 25], [194, 100, 22], [192, 48, 18]], [[250, 245, 27], [254, 180, 24], [258, 115, 21], [262, 66, 17]], [[294, 268, 24], [305, 215, 21], [315, 165, 18], [323, 124, 15]]];
    const palm = [[[222, 460, 58], [222, 420, 64], [220, 350, 92], [222, 290, 94]], [[170, 400, 48], [118, 340, 36], [78, 284, 27], [56, 236, 20]]];
    return svg(520, 470, skin([...palm, ...F]) + fold('M126 296Q190 322 300 284') + fold('M142 318Q216 340 290 336') + fold('M150 306Q196 350 180 410') + F.map(f => [1, 2].map(i => fold(`M${f[i][0] - 14} ${f[i][1] + 3}q14 6 28 0`)).join('')).join('') + F.map((f, i) => `<circle cx="${f[3][0]}" cy="${f[3][1] + 3}" r="15" fill="#ffc63f" stroke="#7a5200" stroke-width="2"/><text x="${f[3][0]}" y="${f[3][1] + 10}" text-anchor="middle" font-size="20" font-weight="700" fill="#1d0b03">${i + 1}</text>`).join('') + ['вказівний', 'середній', 'безіменний', 'мізинець'].map((s, i) => tx(366, 130 + i * 34, `${i + 1} ${s}`)).join('') + tx(366, 290, 'ліва рука,') + tx(366, 312, 'долоня до тебе'), 'Номери пальців лівої руки: 1 вказівний, 2 середній, 3 безіменний, 4 мізинець');
  }
  function thumb() {
    const fg = [[440, 300, 46], [432, 230, 36], [420, 150, 30], [370, 76, 27], [306, 62, 24], [262, 96, 18]];
    const th = [[452, 330, 48], [386, 322, 36], [300, 290, 29], [224, 251, 22]];
    const neck = `<path d="M136 138H296C298 190 268 226 216 228 164 226 134 190 136 138Z" fill="#e5c086" stroke="#8a6126" stroke-width="3"/><path d="M134 120Q216 112 298 120V140H134Z" fill="#45251f"/><path d="M134 119Q216 111 298 119" fill="none" stroke="#cfd6d9" stroke-width="5"/>${[0, 1, 2, 3, 4, 5].map(i => `<circle cx="${152 + i * 25.600}" cy="${i === 4 ? 112 : 106}" r="${5 - i * 0.55}" fill="#dfe5e8" stroke="#6c757a"/>`).join('')}`;
    return svg(540, 400, neck + skin([th, fg]) + fold('M392 108q12-4 22-18') + fold('M306 40q-4 10 2 20') + nail(268, 72, 128, 13, 8)
      + `<path d="M216 146V226" stroke="${OK}" stroke-width="3" stroke-dasharray="6 6"/><circle cx="216" cy="228" r="7" fill="${OK}"/>` + ptr(150, 282, 206, 238) + ptr(120, 66, 160, 150) + ptr(380, 34, 362, 74) + tx(10, 290, 'великий палець') + tx(10, 314, 'посередині ззаду') + tx(10, 56, 'гриф у розрізі') + tx(300, 26, 'палець зігнутий'), 'Гриф у розрізі: великий палець посередині ззаду, зігнутий палець тисне струну кінчиком');
  }
  function pick() {
    const rest = [[[470, 250, 48], [390, 262, 30], [318, 250, 25], [296, 286, 22], [340, 310, 20]], [[480, 220, 50], [390, 226, 32], [300, 214, 27], [272, 254, 23], [316, 284, 21]]];
    const idx = [[480, 170, 52], [390, 128, 34], [300, 112, 28], [232, 142, 24], [208, 196, 19]], th = [[490, 220, 50], [420, 214, 34], [330, 196, 29], [262, 176, 26], [214, 166, 20]];
    return svg(540, 400, skin([[[540, 250, 92], [470, 215, 82]]]) + skin([rest[0]]) + skin([rest[1]]) + skin([idx]) + fold('M300 86q-8 8-6 18') + `<path d="M172 176C176 150 240 146 250 172 256 204 222 254 200 262 182 252 168 206 172 176Z" fill="#ffc63f" stroke="#8a5a10" stroke-width="3" stroke-linejoin="round" transform="translate(18 -24)"/>` + skin([th]) + fold('M300 172q-6 12-2 26') + nail(222, 158, 8, 18, 11)
      + ptr(120, 316, 212, 246) + ptr(176, 62, 222, 146) + ptr(360, 56, 332, 92) + tx(70, 50, 'великий палець') + tx(300, 46, 'вказівний збоку') + tx(14, 340, 'видно лише') + tx(14, 364, 'кінчик'), 'Медіатор лежить на боці вказівного пальця, зверху великий палець, видно лише кінчик');
  }
  function press() {
    const one = (ox, ok) => {
      const fx = ox + 170, x = ok ? fx - 24 : fx - 92, f = [[x + 96, -30, 34], [x + 74, 52, 29], [x + 24, 122, 25], [x, 190, 18]], sy = 208;
      return `<rect x="${ox}" y="222" width="250" height="52" rx="6" fill="#e5c086"/><rect x="${ox}" y="222" width="250" height="22" rx="4" fill="#45251f"/>${[ox + 12, fx].map(a => `<path d="M${a - 8} 223Q${a} 196 ${a + 8} 223Z" fill="#dfe5e8" stroke="#717b80"/>`).join('')}<path d="M${ox} 204H${ox + 12}L${x - 14} ${sy + 6}H${x + 10}L${fx} 206H${ox + 250}" fill="none" stroke="#b9a06a" stroke-width="4" stroke-linejoin="round"/>` + skin([f]) + fold(`M${x + 6} 130q10 10 26 8`) + nail(x - 14, 184, 100, 12, 6) + tick(ox + 24, 310, ok) + tx(ox + 48, 316, ok ? 'біля порожка' : 'далеко від порожка');
    };
    return svg(580, 340, one(14, true) + one(310, false), 'Тисни кінчиком біля порожка, а не далеко від нього');
  }
  // Людина: 3D-зображення (tools/player3d.py). Координати підписів у пікселях картинки.
  const num = (x, y, n, a, b, k = 1) => `<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="#11161a" stroke-width="${4 * k}"/><circle cx="${a}" cy="${b}" r="${8 * k}" fill="#ffc63f" stroke="#11161a" stroke-width="${3 * k}"/><circle cx="${x}" cy="${y}" r="${38 * k}" fill="#ffc63f" stroke="#11161a" stroke-width="${3 * k}"/><text x="${x}" y="${y + 16 * k}" text-anchor="middle" font-size="${46 * k}" font-weight="700" fill="#1d0b03">${n}</text>`;
  const scene = (src, W, H, vb, w, marks, l, keys) => `<svg viewBox="${vb}" style="width:100%;max-width:${w}px;display:block;margin:auto;border-radius:16px" role="img" aria-label="${l}"><image href="img/${src}.jpg?v=3" width="${W}" height="${H}"/>${marks}</svg><ol class="keys">${keys.map(k => `<li>${k}</li>`).join('')}</ol>`;
  const sit = () => scene('sit', 1400, 1400, '170 0 1090 1400', 620, `<path d="M545 330V780" stroke="${OK}" stroke-width="9" stroke-dasharray="24 20"/>` + num(250, 190, 1, 545, 340) + num(960, 170, 2, 823, 377) + num(870, 660, 3, 890, 480) + num(250, 900, 4, 455, 770) + num(1080, 1180, 5, 880, 1330), 'Посадка з гітарою', ['Спина рівна', 'Плечі на одному рівні', 'Ліва рука не тримає вагу гітари', 'Корпус гітари лежить на правій нозі', 'Обидві стопи на підлозі']);
  const lap = () => scene('lap', 960, 530, '0 0 960 530', 820, num(50, 440, 1, 180, 478, 0.8) + num(45, 90, 2, 125, 275, 0.8) + num(470, 500, 3, 262, 292, 0.8) + num(530, 70, 4, 628, 125, 0.8), 'Гітара на правій нозі зблизька', ['Корпус лежить на правій нозі', 'Права рука лежить на корпусі', 'Медіатор між великим і вказівним пальцями', 'Ліва рука на грифі, великий палець ззаду']);
  const stand = () => scene('stand', 1200, 1500, '190 30 850 1440', 460, num(900, 150, 1, 615, 350) + num(800, 740, 2, 752, 480) + num(290, 200, 3, 395, 350), 'Як тримати гітару стоячи', ['Ремінь через ліве плече', 'Ліва рука дістає до будь-якої струни', 'Плечі на одному рівні']);
  // Чому на схемі товста струна внизу.
  function view() {
    const SC = window.Art.SC, row = (x, w, y, st, flip) => [1, 2, 3, 4, 5, 6].map(i => { const s = flip ? 7 - i : i, yy = y + i * 26; return `<path d="M${x} ${yy}H${x + w}" stroke="${SC[s]}" stroke-width="${1.5 + s * 0.8}"/><text x="${x - 14}" y="${yy + 6}" text-anchor="middle" font-size="16" font-weight="700" fill="var(--t)">${s}</text>`; }).join('');
    const neck = (x, right, flip) => { const a = [0, 62, 120, 175]; return `<rect x="${x}" y="84" width="220" height="158" rx="4" fill="#45251f"/><rect x="${right ? x + 212 : x}" y="80" width="8" height="166" rx="2" fill="#f4f1e6"/>${a.slice(1).map(d => `<path d="M${right ? x + 212 - d : x + 8 + d} 84V242" stroke="#dfe5e8" stroke-width="3"/>`).join('')}${row(x, 220, 71, 0, flip)}<text x="${right ? x + 220 : x}" y="272" text-anchor="${right ? 'end' : 'start'}" font-size="16" fill="var(--t)">${right ? 'до головки →' : '← до головки'}</text>`; };
    return svg(620, 350, tx(40, 34, 'Так бачать інші', 'font-weight="700"') + tx(40, 58, 'гітара в твоїх руках') + tx(350, 34, 'Так бачиш ти', 'font-weight="700"') + tx(350, 58, 'і так намальовано схеми') + neck(40, true, true) + neck(350, false, false) + `<path d="M272 163H312M302 153L314 163 302 173" fill="none" stroke="var(--t)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` + tx(40, 312, 'Товста (6) ближче до стелі') + tx(350, 312, 'Товста (6) внизу,') + tx(350, 334, 'вона найближча до тебе'), 'Дві сторони погляду на гриф: для інших товста струна вгорі, для тебе на схемі внизу');
  }
  Object.assign(window.Art.ART, { fingers, thumb, pick, press, sit, lap, stand, view });
})();
