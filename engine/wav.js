// Звук для перевірки: 2 с тиші, далі 12 звуків по 3 с (струни 6..1 відкриті, потім 6..1 на 5 ладу).
(function (root) {
  const QUIET = 2, SLOT = 3, LIST = [0, 5].flatMap(f => [6, 5, 4, 3, 2, 1].map(s => [s, f])), TOTAL = QUIET + SLOT * LIST.length;
  function encode(parts, rate) {
    const n = parts.reduce((a, p) => a + p.length, 0), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
    let o = 44; for (const p of parts) for (let i = 0; i < p.length; i++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, p[i])) * 32767, true);
    return b;
  }
  const api = { QUIET, SLOT, LIST, TOTAL, encode };
  if (typeof module !== 'undefined') module.exports = api; else root.Wav = api;
})(this);
