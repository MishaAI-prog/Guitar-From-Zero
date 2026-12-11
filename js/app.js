// Запуск: меню, смуга слуху, тема, повний екран.
(function () {
  const E = window.Ear, St = window.Store, st = St.st, U = window.UI, $ = U.$;
  // смуга слуху
  let stT = 0;
  E.ui.status = (t, c, ms) => {
    const e = $('earT'); e.textContent = t; e.className = c || ''; clearTimeout(stT);
    if (ms) stT = setTimeout(() => { if (E.on) { e.textContent = 'Я слухаю. Зіграй, і смужка рухатиметься'; e.className = ''; } }, ms);
  };
  E.ui.level = v => { $('bar').style.width = Math.min(100, v * 500) + '%'; };
  E.ui.state = on => { document.body.classList.toggle('hear', on); $('mic').textContent = on ? 'Вимкнути слух' : 'Увімкнути слух'; $('mic').classList.toggle('on', on); $('mic').classList.toggle('main', !on); if (!on) $('dev').hidden = true; };
  E.ui.devices = list => { $('dev').replaceChildren(...list.map(d => new Option(d.name, d.id, false, d.on))); $('dev').hidden = list.length < 2; };
  $('mic').onclick = () => E.on ? E.stop() : E.start();
  $('dev').onchange = () => { st.devPick = true; St.save(); E.start($('dev').value); };

  document.querySelectorAll('nav [data-go]').forEach(b => { b.onclick = () => U.go(b.dataset.go); });
  // тема
  const look = () => { document.documentElement.dataset.theme = st.theme; $('themeB').lastElementChild.textContent = st.theme === 'dark' ? 'Світла тема' : 'Темна тема'; };
  $('themeB').onclick = () => { st.theme = st.theme === 'dark' ? 'light' : 'dark'; St.save(); look(); };
  look();
  // Розмір: більші літери й кнопки на сторінці (меню зліва не міняється), щоб читати з гітарою в руках, на відстані.
  const Z = [[1, 'звичайний'], [1.2, 'великий'], [1.4, 'дуже великий']];
  const zoom = () => { document.body.style.setProperty('--z', st.zoom); document.body.classList.toggle('zm', st.zoom > 1); $('zoomB').lastElementChild.textContent = 'Розмір: ' + Z.find(z => z[0] === st.zoom)[1]; };
  const setZoom = d => { const i = Z.findIndex(z => z[0] === st.zoom), j = d === 0 ? (i + 1) % Z.length : Math.max(0, Math.min(Z.length - 1, i + d)); if (Z[j][0] === st.zoom && d !== 0) return; st.zoom = Z[j][0]; St.save(); zoom(); dispatchEvent(new Event('resize')); };
  $('zoomB').onclick = () => setZoom(0);
  addEventListener('keydown', e => { if (!e.ctrlKey || e.altKey) return; if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(1); } else if (e.key === '-' || e.key === '_') { e.preventDefault(); setZoom(-1); } else if (e.key === '0') { e.preventDefault(); st.zoom = 1; St.save(); zoom(); } });
  zoom();
  // Налаштування (сніг, розмір, тема, повний екран) сховано під однією кнопкою, щоб меню зліва вміщалося без прокрутки.
  $('setB').onclick = () => { const p = $('setP'); p.hidden = !p.hidden; $('setB').setAttribute('aria-expanded', String(!p.hidden)); };
  // довідка
  $('helpB').onclick = () => { $('help').showModal(); $('help').scrollTop = 0; }; // відкривати з початку, а не там, де кнопка «Зрозуміло»
  $('helpX').onclick = () => $('help').close();
  $('help').addEventListener('close', () => { if (!st.seen) { st.seen = true; St.save(); } });
  // що нового: список змін; після оновлення показуємо один раз
  const N = window.News || [];
  // Коротко: лише перше речення кожного пункту. Повний текст - кнопкою «Детальніше».
  let full = false;
  const short = t => { const s = t.split(/(?<=[.!?])\s+(?=[А-ЯІЇЄҐA-Z«0-9])/)[0]; return s.length > 150 ? s.slice(0, 140).replace(/\s+\S*$/, '') + '…' : s; };
  const li = a => a.map(t => `<li>${U.esc(full ? t : short(t))}</li>`).join('');
  // Показуємо коротко: після оновлення лише нове (чого ще не бачив), інакше 3 останні записи. Решта за кнопкою «Показати раніші».
  const drawNews = (fresh) => {
    let k = fresh ? N.findIndex(n => n.id === st.newsSeen) : -1; if (k < 1) k = Math.min(3, N.length);
    const one = n => `<section class="news"><h3>${U.esc(n.date)}</h3>${n.added.length ? `<p class="small mut">Нове</p><ul>${li(n.added)}</ul>` : ''}${n.fixed.length ? `<p class="small mut">Виправлено</p><ul>${li(n.fixed)}</ul>` : ''}</section>`;
    const more = full ? '' : '<button class="ghost" id="newsFull" style="margin:12px 8px 0 0">Детальніше</button>';
    $('newsL').innerHTML = N.slice(0, k).map(one).join('') + more + (k < N.length ? '<button class="ghost" id="newsMore" style="margin-top:12px">Показати раніші зміни</button>' : '');
    const m = $('newsMore'); if (m) m.onclick = () => { k = N.length; $('newsL').innerHTML = N.map(one).join('') + more; bindFull(); };
    const bindFull = () => { const f = $('newsFull'); if (f) f.onclick = () => { full = true; $('newsL').innerHTML = N.slice(0, k).map(one).join(''); }; };
    bindFull();
  };
  const openNews = fresh => { full = false; drawNews(fresh === true); $('news').showModal(); $('news').scrollTop = 0; };
  $('newsB').onclick = () => openNews(false);
  $('newsC').onclick = () => $('news').close();
  $('newsX').onclick = () => $('news').close();
  $('news').addEventListener('close', () => { if (N[0] && st.newsSeen !== N[0].id) { st.newsSeen = N[0].id; St.save(); } });
  // повний екран: у вікні програми це робить сама програма (F11), у браузері - звичайний повний екран
  const host = window.chrome && window.chrome.webview;
  // Перевірка оновлення: кнопка в «Що нового» і на «Сьогодні» (.updB / .updT). updState пам'ятає останню відповідь, щоб «Сьогодні» її показало знову.
  const updText = { busy: 'Перевіряю…', updated: 'Нову версію завантажено. Натисни «Оновити зараз».', latest: 'У тебе найновіша версія.', offline: 'Не вдалося перевірити: немає інтернету або GitHub не відповідає. Спробуй пізніше.', dev: 'Це копія розробника: вона оновлюється не тут.' };
  window.updState = '';
  window.updPaint = () => {
    const s = window.updState;
    document.querySelectorAll('.updT').forEach(t => { t.textContent = updText[s] || ''; });
    document.querySelectorAll('.updB').forEach(b => { b.disabled = s === 'busy'; });
    document.querySelectorAll('.updNow').forEach(b => { b.hidden = s !== 'updated'; });
    const m = $('updS'); if (m) { m.lastElementChild.textContent = { busy: 'Перевіряю…', updated: 'Оновити зараз', latest: 'Найновіша версія ✓', offline: 'Немає інтернету', dev: 'Копія розробника' }[s] || 'Перевірити оновлення'; m.classList.toggle('hot', s === 'updated'); }
  };
  let asked = false; // перевірку запустила людина: тоді відповідь показуємо й підказкою внизу
  window.updCheck = () => { if (!host) return; asked = true; window.updState = 'busy'; window.updPaint(); host.postMessage('check'); };
  window.updNow = () => { Store.save(); Store.flush(); setTimeout(() => location.reload(), 300); };
  if (host) { document.body.classList.add('host'); host.addEventListener('message', e => {
    if (e.data === 'updated') { window.updState = 'updated'; window.updPaint(); asked = false; return U.toast('Вийшло оновлення, його вже завантажено. Натисни «Оновити зараз» у меню зліва (або F5), і я покажу, що нового.', 15000); }
    if (e.data === 'latest' || e.data === 'offline' || e.data === 'dev') { window.updState = e.data; window.updPaint(); if (asked) U.toast(updText[e.data], 6000); asked = false; return; }
    document.body.classList.toggle('full', e.data === 'full-on');
    $('fullB').lastElementChild.textContent = e.data === 'full-on' ? 'Вийти з повного екрана (F11)' : 'На весь екран (F11)'; }); }
  if (host) { $('updRow').hidden = false; $('updB').onclick = window.updCheck; $('updN').onclick = window.updNow; $('updS').onclick = () => window.updState === 'updated' ? window.updNow() : window.updCheck(); }
  $('fullB').onclick = () => { if (host) host.postMessage('full'); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  // Вихід: перше натискання питає, друге закриває програму (прогрес уже збережено).
  let quitT = 0;
  $('quitB').onclick = () => {
    if (!host) return;
    const t = $('quitB').lastElementChild;
    if (!quitT) { t.textContent = 'Натисни ще раз, щоб вийти'; $('quitB').classList.add('warn'); quitT = setTimeout(() => { quitT = 0; t.textContent = 'Вийти з програми'; $('quitB').classList.remove('warn'); }, 3000); return; }
    clearTimeout(quitT); quit();
  };
  // Хрестик угорі праворуч (видно лише в повному екрані, де немає рамки вікна): закриває одразу, прогрес зберігається.
  function quit() { try { window.Store.save(); window.Store.flush(); window.Ear.stop && window.Ear.stop(); } catch (e) {} host.postMessage('quit'); }
  $('closeX').onclick = () => { if (host) quit(); };
  if (!host) addEventListener('keydown', e => { if (e.key === 'F11') { e.preventDefault(); $('fullB').click(); } });

  U.go('today');
  if (!st.seen) { $('help').showModal(); if (N[0]) { st.newsSeen = N[0].id; St.save(); } } // перший запуск: спершу довідка, а не список змін
  else if (N[0] && st.newsSeen !== N[0].id) openNews(true);
})();
