// Живий гриф на головній: струни коливаються, ноти звучать і світяться.
(function () {
  const C = window.Core, SC = window.Art.SC, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = null;
  function mount(cv, play) {
    const g = cv.getContext('2d'), amp = {}, N = { lit: null, litAt: 0 };
    let W = 0, H = 0, n = 12, raf = 0, hov = null, wood = null;
    cur = N;
    const x0 = 52, scale = () => (W - x0) / (1 - Math.pow(2, -n / 12)), X = f => x0 + scale() * (1 - Math.pow(2, -f / 12));
    const Y = s => H * (s - 0.5) / 6, dotX = f => f ? (X(f) + X(f - 1)) / 2 : 26;
    function base() {
      const d = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; n = W < 560 ? 5 : W < 900 ? 9 : 12;
      if (!W || !H) return;
      cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
      wood = document.createElement('canvas'); wood.width = cv.width; wood.height = cv.height; const w = wood.getContext('2d'); w.scale(d, d);
      const gr = w.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#6d3f2a'); gr.addColorStop(0.5, '#4d2a1c'); gr.addColorStop(1, '#2f1810'); w.fillStyle = gr; w.fillRect(0, 0, W, H);
      let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 170; i++) { const y = rnd() * H, x = rnd() * W, l = 60 + rnd() * 300; w.strokeStyle = rnd() > 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,190,140,.06)'; w.lineWidth = 0.6 + rnd() * 1.6; w.beginPath(); w.moveTo(x, y); w.quadraticCurveTo(x + l / 2, y + rnd() * 10 - 5, x + l, y + rnd() * 6 - 3); w.stroke(); }
      for (const f of [3, 5, 7, 9, 12]) if (f <= n) for (const y of f === 12 ? [H / 3, H * 2 / 3] : [H / 2]) { const x = dotX(f), p = w.createRadialGradient(x - 3, y - 4, 1, x, y, 12); p.addColorStop(0, '#fffdf2'); p.addColorStop(1, '#b9c9c0'); w.fillStyle = p; w.beginPath(); w.arc(x, y, 11, 0, 7); w.fill(); }
      for (let f = 1; f <= n; f++) { const x = X(f), p = w.createLinearGradient(x - 3, 0, x + 3, 0); p.addColorStop(0, '#6f7d80'); p.addColorStop(0.5, '#fff'); p.addColorStop(1, '#7d8a8c'); w.fillStyle = 'rgba(0,0,0,.3)'; w.fillRect(x + 3, 0, 4, H); w.fillStyle = p; w.fillRect(x - 3, 0, 6, H); }
      w.fillStyle = '#f6f0df'; w.fillRect(x0 - 8, 0, 10, H);
      draw(performance.now());
    }
    function draw(now) {
      raf = 0; if (!cv.isConnected || !wood) return;
      g.drawImage(wood, 0, 0, W, H); let live = false;
      for (let s = 1; s <= 6; s++) {
        const a = amp[s], y = Y(s), th = 1.1 + s * 0.62, from = a && a.f ? X(a.f) : x0; let k = 0;
        if (a) { k = Math.exp(-(now - a.t) / 520); if (k < 0.01 || still) k = 0; else live = true; }
        g.lineWidth = th; g.strokeStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.moveTo(0, y + 5); g.lineTo(W, y + 5); g.stroke();
        const A = H * 0.052 * k, ph = Math.sin(now / (26 + s * 3));
        if (k) { g.fillStyle = SC[s]; g.globalAlpha = 0.28; g.beginPath(); g.moveTo(from, y); g.quadraticCurveTo((from + W) / 2, y - A * 2, W, y); g.quadraticCurveTo((from + W) / 2, y + A * 2, from, y); g.fill(); g.globalAlpha = 1; }
        g.strokeStyle = k ? SC[s] : s > 3 ? '#cdb287' : '#e9eeec'; g.beginPath(); g.moveTo(0, y); g.lineTo(from, y); g.quadraticCurveTo((from + W) / 2, y + A * 2 * ph, W, y); g.stroke();
      }
      const bead = (s, f, t, al) => { const x = dotX(f), y = Y(s); g.globalAlpha = al; g.fillStyle = SC[s]; g.beginPath(); g.arc(x, y, Math.min(19, H / 14), 0, 7); g.fill(); g.fillStyle = '#06201f'; g.font = '700 ' + Math.round(Math.min(17, H / 16)) + 'px Bahnschrift,"Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); g.globalAlpha = 1; };
      for (let s = 1; s <= 6; s++) {
        const a = amp[s];
        if (N.lit !== null && now - N.litAt < 900) { const f = N.lit - C.OPEN[s]; if (f >= 0 && f <= n) { bead(s, f, C.nameOf(N.lit), 1); live = true; } }
        if (a && now - a.t < 1500) { bead(s, a.f, C.nameOf(C.midiAt(s, a.f)), Math.min(1, (1500 - now + a.t) / 400)); live = true; }
      }
      if (hov) bead(hov[0], hov[1], C.nameOf(C.midiAt(hov[0], hov[1])), 0.6);
      if (live) go();
    }
    const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const at = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let f = 0; if (x > x0) { f = 1; while (f < n && x > X(f)) f++; } return [Math.max(1, Math.min(6, Math.ceil(y / H * 6))), f]; };
    cv.onpointerdown = e => { const [s, f] = at(e); amp[s] = { t: performance.now(), f }; play(s, f); go(); };
    cv.onpointermove = e => {
      const p = at(e), was = hov; hov = e.pointerType === 'mouse' ? p : null;
      if (e.buttons && was && was[0] !== p[0]) { amp[p[0]] = { t: performance.now(), f: p[1] }; play(p[0], p[1]); }
      go();
    };
    cv.onpointerleave = () => { hov = null; go(); };
    N.light = m => { N.lit = m; N.litAt = performance.now(); go(); };
    N.alive = () => cv.isConnected;
    new ResizeObserver(() => { if (cv.isConnected) base(); }).observe(cv); base();
    if (!still) [6, 5, 4, 3, 2, 1].forEach((s, i) => setTimeout(() => { if (cv.isConnected) { amp[s] = { t: performance.now(), f: 0 }; go(); } }, 350 + i * 90));
  }
  window.Neck = { mount, light: m => cur && cur.alive && cur.alive() && cur.light(m), on: () => !!(cur && cur.alive && cur.alive()) };
})();
