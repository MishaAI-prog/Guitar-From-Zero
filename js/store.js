// Збережений стан: лише на цьому комп'ютері (localStorage у теці програми). Нічого не надсилається.
(function () {
  const KEY = 'gfz3';
  const blank = () => ({
    v: 3,
    done: {},     // урок -> 'ok' (перевірено слухом) або 'self' (пройдено без перевірки)
    pass: {},     // 'урок:крок' -> 'ok' | 'self'
    rep: {},      // розумне повторення: урок -> { b, due }
    days: {},     // день -> хвилин гри
    tuned: {},    // день -> { струна: 1 }
    str: {},      // вивчені струни цієї гітари (для «яка струна»)
    score: [0, 0],
    notes: {},    // 'струна-лад' -> [вийшло, ні]
    ear: null,    // перевірка слуху: { day, ok }
    level: null,  // остання перевірка гучності: { day, ok }
    gate: 0.004, boost: 'a', autoG: 1, vol: 0.9, theme: 'dark', dev: '', seen: false, skipSong: {}, tuneAuto: true, out: '', legendSeen: false, autoNext: true, gameEndless: false, mon: false, monLvl: 0.25, newsSeen: '', t: 0, amp: 'clean', rev: false, lat: 0, oneMin: {}, guessLv: 'open', warmBpm: 60, myName: '', ny: true, cues: true, hint: true, bigHud: false, goalMin: 20, goalDays: 5, echo: false, chorus: false, bass: 0, treb: 0, ngate: true, rhLvl: {}, quickT: 6, blindT: {}, sloop: {}, wk: null, pw: false, toolTab: '', gameTab: '', chordCtl: false, autoRep: false, echoLen: 2, use: { s: {}, b: {} }, errs: [], openStg: {}, zoom: 1, best: {},
    uid: '',      // мітка саме цієї копії програми (щоб звіт про успіхи не сплутати з чужим)
    log: [],      // журнал спроб для звіту: { d: день, k: що, ... }, останні 500
    doneDay: {},  // урок -> день, коли вперше пройдено
    loop: {}      // «Мелодія по колу»: 'урок:шматок' -> { bpm: з чого почати, best: найшвидший чистий темп, day }
  });
  let st = blank();
  // Прогрес лежить у двох місцях: у пам'яті вікна (localStorage) і у файлі progress.json, який веде Guitar.exe
  // (%LOCALAPPDATA%\GuitarFromZero, плюс копія за кожен день). Беремо новіший; порожній ніколи не перекриває збережений.
  const host = window.chrome && window.chrome.webview;
  const fill = old => { for (const k in st) if (old[k] !== undefined && typeof old[k] === typeof st[k]) st[k] = old[k]; };
  let mem = null; try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  const file = window.__gfzFile;
  const ok = o => o && typeof o === 'object' && o.v === 3;
  const pickOld = ok(mem) && ok(file) ? ((mem.t || 0) >= (file.t || 0) ? mem : file) : ok(mem) ? mem : ok(file) ? file : null;
  if (pickOld) fill(pickOld);
  // Зі старої версії беремо лише вивчений звук струн: він стосується гітари, а не уроків.
  try { if (!Object.keys(st.str).length) { const o = JSON.parse(localStorage.getItem('guitar-stats') || '{}'); if (o.str && typeof o.str === 'object') st.str = o.str; } } catch (e) {}
  if (!['a', '1', '4', '12', '35'].includes(st.boost)) st.boost = 'a';
  if (!['clean', 'warm', 'drive', 'metal'].includes(st.amp)) st.amp = 'clean';
  if (!st.rhLvl || typeof st.rhLvl !== 'object') st.rhLvl = {}; for (const k in st.rhLvl) if (![0, 1, 2].includes(st.rhLvl[k])) st.rhLvl[k] = 0; delete st.rhSpeed; if (!Array.isArray(st.log)) st.log = []; if (!st.doneDay || typeof st.doneDay !== 'object') st.doneDay = {}; if (!st.loop || typeof st.loop !== 'object') st.loop = {};
  const newUid = !/^[a-z0-9]{8,20}$/.test(st.uid); if (newUid) st.uid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); if (!st.best || typeof st.best !== 'object') st.best = {}; if (!(st.quickT >= 2 && st.quickT <= 10)) st.quickT = 6; if (!st.blindT || typeof st.blindT !== 'object') st.blindT = {}; if (!st.sloop || typeof st.sloop !== 'object') st.sloop = {}; if (typeof st.toolTab !== 'string') st.toolTab = ''; if (typeof st.gameTab !== 'string') st.gameTab = ''; st.chordCtl = st.chordCtl === true; st.autoRep = st.autoRep === true; if (![2, 3, 4].includes(st.echoLen)) st.echoLen = 2; if (!st.use || typeof st.use !== 'object' || typeof st.use.s !== 'object' || typeof st.use.b !== 'object') st.use = { s: {}, b: {} }; if (!Array.isArray(st.errs)) st.errs = []; if (!st.openStg || typeof st.openStg !== 'object') st.openStg = {}; if (!st.wk || typeof st.wk !== 'object' || typeof st.wk.w !== 'string' || typeof st.wk.v !== 'number') st.wk = null; for (const k in st.blindT) if (!(st.blindT[k] >= 2 && st.blindT[k] <= 10)) delete st.blindT[k];
  if (![1, 1.2, 1.4].includes(st.zoom)) st.zoom = 1;
  for (const k of ['bass', 'treb']) if (!(Math.abs(+st[k]) <= 10)) st[k] = 0;
  if (!(st.lat >= 0 && st.lat <= 600)) st.lat = 0;
  if (!(st.warmBpm >= 40 && st.warmBpm <= 200)) st.warmBpm = 60;
  for (const [k, v, hi] of [['gate', 0.004, 0.03], ['vol', 0.9, 1.5], ['autoG', 1, 40], ['monLvl', 0.25, 1], ['goalMin', 20, 120], ['goalDays', 5, 7]]) if (!(st[k] > 0 && st[k] <= hi)) st[k] = v;

  let fileT = 0;
  const toFile = () => { fileT = 0; try { host.postMessage('save:' + JSON.stringify(st)); } catch (e) {} };
  const save = () => {
    st.t = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    if (host && !fileT) fileT = setTimeout(toFile, 1500); // у файл - не частіше ніж раз на 1,5 с
  };
  const flush = () => { if (host && fileT) { clearTimeout(fileT); toFile(); } };
  addEventListener('pagehide', flush);
  if (newUid || (host && (!ok(file) || pickOld === file))) save(); // файлу ще немає - створюємо; пам'ять вікна порожня чи старіша - відновлюємо з файлу
  const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const streak = () => { let n = 0, i = st.days[day()] ? 0 : 1; while ((st.days[day(i)] || 0) > 0) { n++; i++; } return n; };
  // Ціль тижня (з понеділка): скільки днів зіграно щонайменше goalMin хвилин.
  const week = () => { const w = (new Date().getDay() + 6) % 7, days = [...Array(7)].map((_, i) => { const k = day(w - i), s = i <= w ? st.days[k] || 0 : 0; return { k, s, ok: s >= st.goalMin * 60, future: i > w, today: i === w }; }); return { days, done: days.filter(d => d.ok).length, need: st.goalDays }; };
  const tunedToday = () => Object.keys(st.tuned[day()] || {}).length === 6;

  // Резервна копія прогресу у файл і назад.
  function backup() { return new Blob([JSON.stringify({ app: 'gitara-z-nulya', ...st }, null, 1)], { type: 'application/json' }); }
  function restore(text) {
    const o = JSON.parse(text);
    if (!o || o.app !== 'gitara-z-nulya' || o.v !== 3) throw Error('Це не файл прогресу цієї програми. Нічого не змінено.');
    const fresh = blank(); for (const k in fresh) st[k] = o[k] !== undefined && typeof o[k] === typeof fresh[k] ? o[k] : fresh[k];
    save();
  }
  // Запис у журнал (для звіту про успіхи). Лише те, що програма почула або що зробила людина.
  function log(e) { st.log.push({ d: day(), ...e }); if (st.log.length > 500) st.log.splice(0, st.log.length - 500); save(); }
  window.Store = { st, save, flush, day, streak, week, tunedToday, backup, restore, log };
})();
