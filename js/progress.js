// «Мій прогрес»: слабкі місця й графік. Беремо лише те, що програма сама почула й записала (st.notes, st.oneMin, журнал st.log).
// Журнал тримає останні 500 записів, тож давні спроби з часом зникають з графіка. Нічого не вигадуємо й не досипаємо.
(function () {
  const C = window.Core, St = window.Store, st = St.st, U = window.UI, $ = U.$, esc = U.esc;
  const L = () => window.Course.LESSONS, byId = id => L().find(l => l.id === id);
  const title = id => { const l = byId(id); if (l) return l.t; const m = /^fp(.+)$/.exec(id); return m ? 'Перебір ' + m[1] : id; };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const log = k => st.log.filter(e => e.k === k);

  // ---------- Слабкі місця ----------
  function weakList() {
    const out = [];
    // 1. Ноти на грифі: де помилок щонайменше чверть (і не менше 2), з 4+ спроб.
    const nm = Object.entries(st.notes).map(([k, v]) => { const [s, f] = k.split('-').map(Number); return { s, f, ok: v[0], no: v[1], n: v[0] + v[1] }; })
      .filter(x => x.n >= 4 && x.no >= 2 && x.no / x.n >= 0.25).sort((a, b) => b.no / b.n - a.no / a.n).slice(0, 6);
    if (nm.length) out.push({ sev: Math.max(...nm.map(x => x.no / x.n)), t: 'Ноти, які часто не виходять',
      saw: 'Коли треба було зіграти ці ноти, я часто чув іншу:',
      list: nm.map(x => `струна ${x.s}, ${x.f ? 'лад ' + x.f : 'відкрита'} (нота ${C.nameOf(C.midiAt(x.s, x.f))}) - не та нота ${U.nw(x.no, 'time')} із ${x.n}`),
      mean: 'Палець ще не запам\'ятав, де ця нота: стає не на той лад або зачіпає сусідню струну.',
      todo: 'Пограй «Наосліп» 2-3 хвилини. Ці ноти там і в «Хвилині наосліп» у занятті трапляються частіше, поки не почнуть виходити.',
      go: [['Потренувати наосліп', 'tools', 'blind'], ['Ноти на грифі', 'tools', 'fret']] });
    // 2. Переходи акордів: найповільніші пари (мета з джерела - близько 60 за хвилину).
    const om = Object.entries(st.oneMin).filter(([, v]) => v.best < 40).sort((a, b) => a[1].best - b[1].best).slice(0, 3);
    om.forEach(([k, v]) => { const [a, b] = k.split('-'); out.push({ sev: 1 - v.best / 60, t: `Повільна зміна акордів ${a} і ${b}`,
      saw: `За хвилину ти встигаєш чисто змінити ${a} на ${b} і назад щонайбільше ${U.nw(v.best, 'time')} (останній раз ${v.last}, ${+v.day.slice(8)}.${v.day.slice(5, 7)}).`,
      mean: `У пісні з цими акордами ти не встигатимеш переставити пальці й збиватимешся. Добрий результат - близько 60, тобто одна зміна за секунду.`,
      todo: 'Щодня одна «Хвилина переходів» на цій парі. Шукай палець, який можна не знімати, і переставляй решту разом.',
      go: [['Хвилина переходів ' + a + ' ↔ ' + b, 'tools', 'switch:' + k]] }); });
    // 3. Уроки: пройдені без перевірки слухом, з малою кількістю зірок або з невдалими повтореннями.
    const bad = {}; log('review').filter(e => !e.ok).forEach(e => { bad[e.id] = (bad[e.id] || 0) + 1; });
    L().filter(l => st.done[l.id]).map(l => {
      const b = st.best[l.id], why = [];
      if (st.done[l.id] === 'self') why.push('ти пройшов його кнопкою «Пройти без перевірки», тому я не чув, чи він у тебе виходить');
      if (b && b.s < 3) why.push(`ти пройшов його на ${'★'.repeat(b.s)}${'☆'.repeat(3 - b.s)}: було ${U.nw(b.e, 'err')} (три зірки - коли помилок майже немає)`);
      if (bad[l.id]) why.push(`у повторенні він не вийшов ${U.nw(bad[l.id], 'time')}: за кілька днів трохи забулося`);
      return { l, why, sev: (st.done[l.id] === 'self' ? 0.5 : 0) + (b ? (3 - b.s) * 0.15 : 0) + (bad[l.id] || 0) * 0.2 };
    }).filter(x => x.why.length).sort((a, b) => b.sev - a.sev).slice(0, 4)
      .forEach(x => out.push({ sev: Math.min(1, x.sev), t: 'Урок «' + x.l.t.replace(/[«»]/g, '') + '» ще не закріплено',
        saw: x.why.map(t => t[0].toUpperCase() + t.slice(1)).join('. ') + '.',
        mean: 'Цей урок ще не сидить у руках. Наступні уроки й пісні на ньому тримаються.',
        todo: 'Пройди урок ще раз з увімкненим слухом. Вийде без помилок - я перестану його тут показувати.',
        go: [['Відкрити урок', 'lesson', x.l.id], ...(() => { const P = window.Practice, m = P.melodies().find(m => m.id === x.l.id); return m && P.weakSpot(m) >= 0 ? [['Найважче місце по колу', 'game', 'loop:' + x.l.id + '@w']] : []; })()] }));
    // 4. Ритм: останні 5 спроб, де відомо, скільки ударів було.
    const rh = log('rhythm').filter(e => e.n).slice(-5);
    if (rh.length >= 2) { const p = pct(rh.reduce((a, e) => a + e.ok, 0), rh.reduce((a, e) => a + e.n, 0)); if (p < 80) out.push({ sev: 1 - p / 100, t: 'Удари не в такт',
      saw: `У вправі «Ритм» (останні ${U.nw(rh.length, 'try')}) разом із клацанням метронома було лише ${p}% твоїх ударів.`,
      mean: 'Ти поспішаєш або запізнюєшся. У пісні це звучить як збій, і з гуртом розійдешся.',
      todo: 'Вправа «Ритм» повільно. Бий разом із клацанням, а не після нього. Після вправи я пишу, поспішаєш ти чи запізнюєшся.',
      go: [['Потренувати ритм', 'tools', 'rhythm']] }); }
    // 5. Наосліп: останні 5 спроб.
    const bl = log('blind').slice(-5);
    if (bl.length >= 2) { const p = pct(bl.reduce((a, e) => a + e.on, 0), bl.reduce((a, e) => a + e.n, 0)); if (p < 80) out.push({ sev: 1 - p / 100, t: 'Не влучаєш у струну, не дивлячись',
      saw: `У вправі «Наосліп» (останні ${U.nw(bl.length, 'try')}) ти вчасно зіграв потрібну струну чи лад лише в ${p}% випадків.`,
      mean: 'Рука ще шукає струну очима. Коли граєш пісню й дивишся в текст, через це будуть промахи.',
      todo: '«Наосліп» по 2-3 хвилини: повільно й точно, швидкість прийде сама.',
      go: [['Потренувати наосліп', 'tools', 'blind']] }); }
    return out.sort((a, b) => b.sev - a.sev);
  }
  function goodLine() {
    const g = [];
    const om = Object.entries(st.oneMin).sort((a, b) => b[1].best - a[1].best)[0];
    if (om && om[1].best >= 20) g.push(`перехід ${om[0].replace('-', ' ↔ ')} - ${om[1].best} за хвилину`);
    const nt = Object.values(st.notes).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
    if (nt[0] + nt[1] >= 20) g.push(`ноти правильно в ${pct(nt[0], nt[0] + nt[1])}% випадків`);
    const s3 = Object.values(st.best).filter(b => b.s === 3).length;
    if (s3) g.push(`${U.nw(s3, 'les')} на ★★★`);
    return g.length ? `<p class="small" style="margin:0">💪 Що вже добре: ${g.join(' · ')}.</p>` : '';
  }
  function weakTab(el) {
    const w = weakList();
    el.innerHTML = `<p style="max-width:70ch;margin-top:0">Це те, що в тебе зараз <b>виходить найгірше</b>, за тим, що я чув, коли ти грав. Найважливіше зверху. Біля кожного пункту написано, що робити, і є кнопка, яка одразу відкриває потрібну вправу.</p>
<p class="small mut" style="max-width:70ch">Чого я не чую (як сидиш, як тримаєш руку), тут немає. Потренуєш, і пункт зникне сам.</p>
${goodLine()}
${w.length ? `<div class="wk-list">${w.map((x, i) => `<div class="card wkI"><div class="grow">${i === 0 ? '<p class="eyebrow" style="margin:0 0 4px">Почни з цього</p>' : ''}<b style="font-size:18px">${esc(x.t)}</b>
<dl class="wkD"><dt>Що я помітив</dt><dd>${esc(x.saw)}${x.list ? `<ul class="flist">${x.list.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</dd>
<dt>Що це означає</dt><dd>${esc(x.mean)}</dd><dt>Що робити</dt><dd>${esc(x.todo)}</dd></dl></div>
<div class="wkB">${x.go.map(([t, a, b], k) => `<button class="${k ? '' : 'main'}" data-a="${a}" data-b="${esc(b)}">${esc(t)}</button>`).join('')}</div></div>`).join('')}</div>`
    : `<div class="card" style="margin-top:14px"><p style="margin:0">Слабких місць поки не бачу. Або все йде добре, або ще замало даних: пограй уроки й тренажери кілька днів, і тут з'являться підказки.</p></div>`}`;
    el.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => U.go(b.dataset.a, b.dataset.b); });
  }

  // ---------- Графік ----------
  // Кожен ряд - точки { d: день, v: значення }, по одній на день (найкраще за день, або середнє для відсотків).
  const perDay = (es, val, mode) => { const m = {}; es.forEach(e => { const v = val(e); if (v == null || !isFinite(v)) return; (m[e.d] = m[e.d] || []).push(v); });
    return Object.keys(m).sort().map(d => ({ d, v: mode === 'avg' ? Math.round(m[d].reduce((a, b) => a + b, 0) / m[d].length) : Math.max(...m[d]) })); };
  function series() {
    const S = [];
    S.push({ id: 'mins', t: 'Скільки хвилин ти грав щодня', unit: 'хвилин', what: 'Один стовпчик - один день. Висота - скільки хвилин я чув гітару того дня (зі слухом). Немає стовпчика - того дня не грав.', bars: true, pts: Object.keys(st.days).sort().map(d => ({ d, v: U.mins(st.days[d]) })) });
    const dd = Object.entries(st.doneDay).map(([, d]) => d).sort(); if (dd.length) { let n = 0; const m = {}; dd.forEach(d => { m[d] = ++n; }); S.push({ id: 'les', t: 'Скільки уроків пройдено', unit: 'уроків', what: 'Скільки уроків курсу пройдено на кожен день. Лінія піднімається, коли проходиш новий урок.', pts: Object.keys(m).map(d => ({ d, v: m[d] })) }); }
    const pairs = [...new Set([...log('minute').map(e => e.pair), ...Object.keys(st.oneMin)])];
    pairs.forEach(p => { const es = log('minute').filter(e => e.pair === p); let pts = perDay(es, e => e.n); const r = st.oneMin[p]; if (!pts.length && r) pts = [{ d: r.day, v: r.last }];
      const [a, b] = p.split('-');
      S.push({ id: 'm:' + p, t: `Зміна акордів ${a} і ${b}: скільки за хвилину`, unit: 'змін за хвилину', goal: 60, up: 1, what: `Твої результати у вправі «Хвилина переходів»: скільки разів за хвилину ти чисто змінив ${a} на ${b} і назад. Добрий результат - близько 60 (одна зміна за секунду). Коли наблизишся, на графіку з'явиться зелена пунктирна лінія мети.`, pts }); });
    [...new Set(log('sloop').map(e => e.id))].forEach(id => S.push({ id: 's:' + id, t: `Пісня по колу ${title(id.split(':')[0])}${id.endsWith(':5') ? ' (пауер-акорди)' : ''}: найшвидший темп`, unit: 'ударів за хвилину', up: 1, what: 'Темп - це швидкість: скільки клацань метронома за хвилину. Точка - найшвидший темп, на якому ти того дня зіграв коло пісні чисто.', pts: perDay(log('sloop').filter(e => e.id === id), e => e.top) }));
    [...new Set(log('loop').map(e => e.id))].forEach(id => { const [m, sg] = id.split(':'); S.push({ id: 'l:' + id, t: `Мелодія по колу ${title(m)}${sg && sg !== 'all' ? ' з ноти ' + (+sg + 1) : ''}: найшвидший темп`, unit: 'ударів за хвилину', up: 1, what: 'Темп - це швидкість: скільки клацань метронома за хвилину. Точка - найшвидший темп, на якому ти того дня зіграв мелодію по колу чисто.', pts: perDay(log('loop').filter(e => e.id === id), e => e.top) }); });
    if (log('blind').length) S.push({ id: 'blind', t: 'Наосліп: скільки влучив вчасно', unit: '%', max: 100, up: 1, what: 'Вправа «Наосліп»: яку частку струн і ладів ти зіграв правильно й вчасно, не дивлячись на гриф. 100% - влучив у все.', pts: perDay(log('blind'), e => pct(e.on, e.n), 'avg') });
    if (log('rhythm').some(e => e.n)) S.push({ id: 'rh', t: 'Ритм: скільки ударів у такт', unit: '%', max: 100, up: 1, what: 'Вправа «Ритм»: яка частка твоїх ударів прозвучала разом із клацанням метронома. 100% - усі удари в такт.', pts: perDay(log('rhythm').filter(e => e.n), e => pct(e.ok, e.n), 'avg') });
    if (log('quick').length) S.push({ id: 'quick', t: 'Акорди на час: скільки встиг', unit: '%', max: 100, up: 1, what: 'Повторення на час у занятті: скільки акордів ти встиг поставити й зіграти, поки йшов час. 100% - встиг усі.', pts: perDay(log('quick'), e => pct(e.on, e.n), 'avg') });
    return S.filter(s => s.pts.length);
  }
  const dnum = d => Math.round(new Date(d + 'T12:00').getTime() / 864e5);
  const dlabel = d => +d.slice(8) + '.' + d.slice(5, 7);
  function chart(s, range) {
    const today = St.day(), t1 = dnum(today);
    const t0 = range === 'all' ? Math.min(t1 - 6, ...s.pts.map(p => dnum(p.d))) : t1 - (range === 'w' ? 6 : 29);
    const pts = s.pts.filter(p => dnum(p.d) >= t0);
    if (!pts.length) return { svg: `<p class="mut">За цей час записів немає. Вибери «Усе».</p>`, pts };
    const W = 680, H = 250, l = 44, r = 14, top = 28, bot = 30, span = Math.max(1, t1 - t0);
    const hi = s.max || Math.max(s.goal && pts.some(p => p.v > s.goal * 0.6) ? s.goal : 0, ...pts.map(p => p.v), 1) * (s.max ? 1 : 1.12);
    const X = d => l + (dnum(d) - t0) / span * (W - l - r), Y = v => top + (1 - v / hi) * (H - top - bot);
    const grid = [0, 0.5, 1].map(f => { const v = Math.round(hi * f); return `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" class="cg"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end" class="ct">${v}</text>`; }).join('');
    const ticks = [...new Set([t0, Math.round((t0 + t1) / 2), t1])].map(n => { const d = new Date(n * 864e5), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return `<text x="${X(k)}" y="${H - 8}" text-anchor="middle" class="ct">${n === t1 ? 'сьогодні' : dlabel(k)}</text>`; }).join('');
    const goal = s.goal && hi >= s.goal ? `<line x1="${l}" x2="${W - r}" y1="${Y(s.goal)}" y2="${Y(s.goal)}" class="cgoal"/><text x="${W - r}" y="${Y(s.goal) - 5}" text-anchor="end" class="ct">мета ${s.goal}</text>` : '';
    const showV = pts.length <= 16;
    let body;
    if (s.bars) { const bw = Math.max(3, Math.min(26, (W - l - r) / (span + 1) * 0.7)); body = pts.map(p => `<rect x="${X(p.d) - bw / 2}" y="${Y(p.v)}" width="${bw}" height="${Math.max(0, Y(0) - Y(p.v))}" rx="3" class="cb"><title>${dlabel(p.d)}: ${p.v} ${s.unit}</title></rect>${showV && p.v ? `<text x="${X(p.d)}" y="${Y(p.v) - 5}" text-anchor="middle" class="ct">${p.v}</text>` : ''}`).join(''); }
    else body = (pts.length > 1 ? `<polyline points="${pts.map(p => X(p.d) + ',' + Y(p.v)).join(' ')}" class="cl"/>` : '') + pts.map(p => `<circle cx="${X(p.d)}" cy="${Y(p.v)}" r="4.5" class="cp"><title>${dlabel(p.d)}: ${p.v}${s.unit === '%' ? '%' : ' ' + s.unit}</title></circle>${showV ? `<text x="${X(p.d)}" y="${Y(p.v) - 10}" text-anchor="middle" class="ct cv">${p.v}</text>` : ''}`).join('');
    return { svg: `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(s.t)}"><text x="${l - 30}" y="12" class="ct">${esc(s.unit)}</text>${grid}${goal}${body}${ticks}</svg>`, pts };
  }
  function trend(s, pts, range) {
    if (s.bars) { const sum = pts.reduce((a, p) => a + p.v, 0), n = pts.filter(p => p.v > 0).length; return `За цей час ти грав <b>${U.nw(n, 'day')}</b>, разом <b>${sum} хв</b>${n ? `, у середньому ${Math.round(sum / n)} хв за день гри` : ''}.`; }
    if (s.id === 'les') return `Зараз пройдено <b>${U.nw(pts[pts.length - 1].v, 'les')}</b>.`;
    const u = s.unit === '%' ? '%' : '';
    if (pts.length < 2) return `Поки є лише один день: <b>${pts[0].v}${u}</b>. Пограй цю вправу ще в інші дні, і тут буде видно, чи ростеш.`;
    const a = pts[0].v, b = pts[pts.length - 1].v, best = Math.max(...pts.map(p => p.v)), d = b - a;
    return `Першого дня на графіку - <b>${a}${u}</b>, останнього - <b>${b}${u}</b>${d ? ` (на ${Math.abs(d)}${u} ${d > 0 ? 'більше' : 'менше'})` : ''}. Найкраще - ${best}${u}. ${d > 0 ? 'Тут більше - краще, тож ти ростеш 💪' : d === 0 ? 'Поки на тому самому рівні.' : 'Буває: втома чи складніший темп. Головне - грати регулярно.'}`;
  }
  let gSel = 'mins', gRange = 'm';
  function chartTab(el) {
    const S = series();
    if (!S.some(s => s.id === gSel)) gSel = S.length ? S[0].id : '';
    if (!S.length) { el.innerHTML = '<div class="card"><p style="margin:0">Графіка ще немає: я нічого не записав. Пограй кілька днів.</p></div>'; return; }
    el.innerHTML = `<p style="max-width:70ch;margin-top:0">Тут видно, <b>як змінюються твої результати день у день</b>. Вибери вправу у списку. Лінія йде вгору - ти ростеш.</p>
<div class="card"><div class="row"><label>Що показати <select id="gS">${S.map(s => `<option value="${esc(s.id)}">${esc(s.t)}</option>`).join('')}</select></label>
<div class="tabs" id="gR" style="margin:0">${[['w', 'Тиждень'], ['m', 'Місяць'], ['all', 'Усе']].map(([k, t]) => `<button data-r="${k}" class="${k === gRange ? 'on' : ''}">${t}</button>`).join('')}</div></div>
<p id="gW" class="small" style="margin:12px 0 0"></p>
<div id="gC" style="margin-top:6px"></div><p id="gT" style="margin:6px 0 0"></p>
<p class="small mut" style="margin:10px 0 0">Наведи мишку на точку: покаже дату й число. Якщо того дня спроб було кілька, беру найкращу (у відсотках - середню). Я пам'ятаю останні 500 спроб, тож дуже давні з часом зникають.</p></div>`;
    const draw = () => { const s = S.find(x => x.id === gSel), c = chart(s, gRange); $('gW').textContent = s.what || ''; $('gC').innerHTML = c.svg; $('gT').innerHTML = c.pts.length ? trend(s, c.pts, gRange) : ''; };
    $('gS').value = gSel; $('gS').onchange = () => { gSel = $('gS').value; draw(); };
    el.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { gRange = b.dataset.r; el.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); draw(); }; });
    draw();
  }

  U.screens.progress = (el, tab) => {
    el.innerHTML = `<h2>Мій прогрес</h2><div class="tabs" id="pt"></div><div id="pb"></div>`;
    // Щоденник (хвилини, ціль тижня, рекорди) і «З другом» (виклик тижня, порівняння файлом) переїхали сюди з «Моя гітара».
    const T = [['weak', 'Слабкі місця'], ['chart', 'Графік'], ['diary', 'Щоденник'], ['friend', 'З другом']];
    const pick = t => { ({ weak: weakTab, chart: chartTab, diary: U.diary, friend: U.friend })[t]($('pb')); };
    const t0 = T.some(x => x[0] === tab) ? tab : 'weak';
    U.tabs($('pt'), T, t0, pick);
    pick(t0);
  };
  // Рядок на «Сьогодні»: одне найслабше місце з кнопкою.
  function todayLine() {
    const w = weakList()[0]; if (!w) return '';
    const [t, a, b] = w.go[0];
    return `<div class="card wkI"><div class="grow"><p class="eyebrow" style="margin:0">Найслабше місце зараз</p><b>${esc(w.t)}</b><p class="small mut" style="margin:2px 0 0">${esc(w.list ? w.saw + " " + w.list[0] : w.saw)}</p></div><div class="wkB"><button class="main" data-a="${a}" data-b="${esc(b)}">${esc(t)}</button><button data-a="progress" data-b="weak">Усі слабкі місця</button></div></div>`;
  }
  window.Progress = { weakList, series, todayLine };
})();
