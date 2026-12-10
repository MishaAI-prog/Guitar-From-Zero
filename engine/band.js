// Барабани й бас, створені програмою. Послідовності акордів - вправи, не чужі пісні.
(function (root) {
  const C = typeof module !== 'undefined' ? require('./core.js') : root.Core;
  const ROOT = { E: 40, A: 33, D: 38, G: 43, C: 36, Em: 40, Am: 33, Dm: 38, F: 41, E5: 40, A5: 33, D5: 38, G5: 43, C5: 36, F5: 41 };
  const SEQ = [['Em', 'Am'], ['E', 'A'], ['Am', 'Dm', 'E'], ['G', 'C', 'D'], ['Em', 'C', 'G', 'D'], ['Am', 'G', 'C', 'E']];
  // 8 восьмих: k - бочка, s - малий, h - тарілка, b - бас
  const STYLE = { slow: ['Спокійно', { k: [0], s: [4], h: [0, 2, 4, 6], b: [0, 4] }], rock: ['Рок', { k: [0, 4, 5], s: [2, 6], h: [0, 1, 2, 3, 4, 5, 6, 7], b: [0, 1, 4, 5, 6, 7] }], click: ['Лише бас і рахунок', { k: [], s: [], h: [0, 2, 4, 6], b: [0, 4] }] };
  // Що звучить на вісімці номер n (перші 8 - рахунок).
  function at(n, seq, style) {
    if (n < 8) return { count: n % 2 ? 0 : n / 2 + 1, play: n % 2 ? [] : ['c'], bar: -1 };
    const i = n - 8, e = i % 8, bar = Math.floor(i / 8), p = STYLE[style][1];
    return { bar, e, chord: seq[bar % seq.length], next: seq[(bar + 1) % seq.length], play: ['k', 's', 'h', 'b'].filter(x => p[x].includes(e)) };
  }
  function player(ac, vol) {
    const out = ac.createGain(), cmp = ac.createDynamicsCompressor(); out.gain.value = vol; out.connect(cmp); cmp.connect(ac.destination);
    const nz = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate), d = nz.getChannelData(0), bass = {}; for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    let live = []; const keep = (n, t) => { live.push(n); n.onended = () => { live = live.filter(x => x !== n); }; n.start(t); };
    const fade = (t, g, len) => { const a = ac.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + len); a.connect(out); return a; };
    function noise(t, type, f, g, len) { const n = ac.createBufferSource(), q = ac.createBiquadFilter(); n.buffer = nz; q.type = type; q.frequency.value = f; n.connect(q); q.connect(fade(t, g, len)); keep(n, t); n.stop(t + len); }
    function beep(t, f0, f1, g, len) { const o = ac.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.5); o.connect(fade(t, g, len)); keep(o, t); o.stop(t + len); }
    return {
      hit(x, t, chord) {
        if (x === 'c') beep(t, 1500, 1500, 0.3, 0.06);
        if (x === 'k') beep(t, 150, 45, 0.9, 0.22);
        if (x === 's') { noise(t, 'bandpass', 1900, 0.5, 0.17); beep(t, 220, 160, 0.3, 0.1); }
        if (x === 'h') noise(t, 'highpass', 7500, 0.16, 0.05);
        if (x === 'b') {
          const m = ROOT[chord]; if (!bass[m]) { const w = C.tone(C.freqOf(m), ac.sampleRate, 0.9); bass[m] = ac.createBuffer(1, w.length, ac.sampleRate); bass[m].copyToChannel(w, 0); }
          const n = ac.createBufferSource(), a = ac.createGain(), q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = 500; n.buffer = bass[m]; a.gain.value = 0.8; n.connect(q); q.connect(a); a.connect(out); keep(n, t);
        }
      },
      vol: v => { out.gain.value = v; },
      stop() { live.forEach(n => { try { n.stop(); } catch (e) {} }); live = []; out.disconnect(); cmp.disconnect(); }
    };
  }
  const api = { SEQ, STYLE, ROOT, at, player };
  if (typeof module !== 'undefined') module.exports = api; else root.Band = api;
})(this);
