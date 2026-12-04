// Розумне повторення: вийшло - наступного разу пізніше, не вийшло - завтра.
(function (root) {
  const GAP = [1, 2, 4, 8, 16, 32];
  const today = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const add = (rep, id, t) => { if (!rep[id]) rep[id] = { b: 0, due: t + GAP[0] }; };
  function grade(rep, id, ok, t) { const r = rep[id] || { b: 0 }; r.b = ok ? Math.min(GAP.length - 1, r.b + 1) : 0; r.due = t + GAP[r.b]; rep[id] = r; return GAP[r.b]; }
  const due = (rep, ids, t) => ids.filter(i => !rep[i] || rep[i].due <= t).sort((a, b) => (rep[a] ? rep[a].due : 0) - (rep[b] ? rep[b].due : 0));
  // Скільки помилок ще можна: до 30%, але не менше двох.
  const limit = n => Math.max(2, Math.floor(n * 0.3));
  const api = { today, add, grade, due, limit, GAP };
  if (typeof module !== 'undefined') module.exports = api; else root.Review = api;
})(this);
