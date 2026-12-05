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
  // довідка
  $('helpB').onclick = () => { $('help').showModal(); $('help').scrollTop = 0; }; // відкривати з початку, а не там, де кнопка «Зрозуміло»
  $('helpX').onclick = () => $('help').close();
  $('help').addEventListener('close', () => { if (!st.seen) { st.seen = true; St.save(); } });
  // повний екран: у вікні програми це робить сама програма (F11), у браузері - звичайний повний екран
  const host = window.chrome && window.chrome.webview;
  if (host) { document.body.classList.add('host'); host.addEventListener('message', e => {
    if (e.data === 'updated') return U.toast('Програму оновлено до нової версії. Вона запрацює, коли перезапустиш програму (або натисни F5).', 12000);
    $('fullB').lastElementChild.textContent = e.data === 'full-on' ? 'Вийти з повного екрана (F11)' : 'На весь екран (F11)'; }); }
  $('fullB').onclick = () => { if (host) host.postMessage('full'); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  // Вихід: перше натискання питає, друге закриває програму (прогрес уже збережено).
  let quitT = 0;
  $('quitB').onclick = () => {
    if (!host) return;
    const t = $('quitB').lastElementChild;
    if (!quitT) { t.textContent = 'Натисни ще раз, щоб вийти'; $('quitB').classList.add('warn'); quitT = setTimeout(() => { quitT = 0; t.textContent = 'Вийти з програми'; $('quitB').classList.remove('warn'); }, 3000); return; }
    clearTimeout(quitT); try { window.Store.save(); window.Ear.stop && window.Ear.stop(); } catch (e) {} host.postMessage('quit');
  };
  if (!host) addEventListener('keydown', e => { if (e.key === 'F11') { e.preventDefault(); $('fullB').click(); } });

  U.go('today');
  if (!st.seen) $('help').showModal();
})();
