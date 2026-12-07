// Новорічний настрій: з 1 грудня до 14 січня. Тихо і ненав'язливо: сніг лише в бічному меню, гірлянда, шапочка на значку,
// рядок на «Сьогодні». Звуку немає. Вимикається кнопкою в меню. Якщо у Windows вимкнено анімації, сніг стоїть на місці.
(function () {
  const St = window.Store, st = St.st, $ = id => document.getElementById(id);
  const now = new Date(), m = now.getMonth(), d = now.getDate();
  const season = m === 11 || (m === 0 && d <= 14);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cv = null, raf = 0, flakes = [];

  function line() {
    if (!season || st.ny === false) return '';
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const ny = new Date(t.getFullYear() + 1, 0, 1), left = Math.round((ny - t) / 864e5);
    const txt = m === 0 ? 'З Новим роком! Хай пальці будуть швидкі, а струни чисті.'
      : d === 31 ? 'Сьогодні Новий рік! Зіграй щось на честь свята.'
      : `До Нового року ${left} ${left % 10 === 1 && left % 100 !== 11 ? 'день' : left % 10 >= 2 && left % 10 <= 4 && (left % 100 < 10 || left % 100 >= 20) ? 'дні' : 'днів'}. Гарний час вивчити святкову пісню.`;
    return `<p class="nyline">❄ ${txt}</p>`;
  }

  function snow() {
    const a = document.querySelector('aside'); if (!a) return;
    cv = document.createElement('canvas'); cv.className = 'snow'; cv.setAttribute('aria-hidden', 'true'); a.prepend(cv);
    const c = cv.getContext('2d');
    const size = () => { cv.width = a.clientWidth; cv.height = a.clientHeight; };
    size(); addEventListener('resize', size);
    flakes = Array.from({ length: 26 }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 0.8 + Math.random() * 1.8, v: 6 + Math.random() * 12, w: Math.random() * 6.28 }));
    const draw = () => {
      c.clearRect(0, 0, cv.width, cv.height); c.fillStyle = '#fff';
      for (const f of flakes) { c.globalAlpha = 0.18 + f.r * 0.12; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.28); c.fill(); }
    };
    let last = performance.now(), acc = 0;
    const step = t => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.1, (t - last) / 1000); last = t; acc += dt;
      if (acc < 1 / 30 || document.hidden) return; // 30 кадрів на секунду досить, щоб не вантажити комп'ютер
      for (const f of flakes) { f.y += f.v * acc; f.w += acc * 0.8; f.x += Math.sin(f.w) * 0.25; if (f.y > cv.height + 4) { f.y = -4; f.x = Math.random() * cv.width; } }
      acc = 0; draw();
    };
    draw(); if (!calm) raf = requestAnimationFrame(step);
  }

  function on() {
    document.body.classList.add('ny');
    if (!cv) snow();
    if (!document.querySelector('.garland')) {
      const g = document.createElement('div'); g.className = 'garland'; g.setAttribute('aria-hidden', 'true');
      g.innerHTML = Array.from({ length: 11 }, (_, i) => `<i style="animation-delay:${(i * 0.7) % 3}s"></i>`).join('');
      document.querySelector('aside').prepend(g);
    }
    const br = document.querySelector('.brand');
    if (br && !br.querySelector('.nyhat')) br.insertAdjacentHTML('afterbegin', '<svg class="nyhat" viewBox="0 0 30 22" aria-hidden="true"><path d="M3 18C6 8 14 2 22 4c3 1 4 4 3 7l-2-2c-4-1-9 3-12 9Z" fill="#d64541"/><rect x="1" y="16" width="16" height="5" rx="2.5" fill="#f3f1ec"/><circle cx="25" cy="12" r="3" fill="#f3f1ec"/></svg>');
  }
  function off() {
    document.body.classList.remove('ny');
    cancelAnimationFrame(raf); raf = 0; if (cv) { cv.remove(); cv = null; }
    const g = document.querySelector('.garland'); if (g) g.remove(); const h = document.querySelector('.nyhat'); if (h) h.remove();
  }
  function label() { const b = $('nyB'); if (b) b.lastElementChild.textContent = st.ny === false ? 'Новорічний настрій' : 'Вимкнути сніг'; }

  if (season) {
    const b = $('nyB'); if (b) { b.hidden = false; b.onclick = () => { st.ny = st.ny === false; St.save(); st.ny ? on() : off(); label(); const l = document.querySelector('.nyline'); if (l && !st.ny) l.remove(); }; }
    label(); if (st.ny !== false) on();
  }
  window.Winter = { line };
})();
