// «Мої пісні»: свій файл (табулатура, MIDI або запис) -> вправа. Усе рахується на цьому комп'ютері.
(function () {
  const C = window.Core, S = window.Song, A = window.Art, E = window.Ear, U = window.UI, Steps = window.Steps;
  const { CH } = window.Course, $ = U.$, esc = U.esc;

  // ---------- бібліотека в IndexedDB ----------
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('gfz-songs', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  async function tx(mode, f) { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('songs', mode), q = f(t.objectStore('songs')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); }
  const all = () => tx('readonly', o => o.getAll()).catch(() => []);
  const put = r => tx('readwrite', o => o.put(r));
  const del = id => tx('readwrite', o => o.delete(id));
  // пісні зі старої версії програми
  async function importOld() {
    try {
      const old = await new Promise((ok, no) => { const r = indexedDB.open('guitar'); r.onsuccess = () => ok(r.result); r.onerror = () => no(); r.onupgradeneeded = () => { r.transaction.abort(); no(); }; });
      if (!old.objectStoreNames.contains('songs')) return;
      const list = await new Promise(ok => { const q = old.transaction('songs').objectStore('songs').getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); });
      for (const r of list) if (r.blob && r.name) await put({ name: r.name, blob: r.blob, added: Date.now() });
      old.close();
    } catch (e) {}
  }
  const kind = name => /\.(mid|midi)$/i.test(name) ? 'midi' : /\.(txt|tab)$/i.test(name) ? 'tab' : /\.(mp3|wav|ogg|m4a|flac|aac|opus|webm)$/i.test(name) ? 'audio' : null;

  U.screens.songs = el => {
    let clean = null, dead = false;
    async function list() {
      if (clean) { clean(); clean = null; }
      let songs = await all();
      if (!songs.length && !localStorage.getItem('gfz-old-songs')) { try { localStorage.setItem('gfz-old-songs', '1'); } catch (e) {} await importOld(); songs = await all(); }
      if (dead) return;
      el.innerHTML = `<h2>Мої пісні</h2><p class="mut" style="max-width:70ch">Додай свій файл, і я зроблю з нього вправу. Файл лишається на цьому комп'ютері.</p>
<div class="drop" id="drop"><p><b>Перетягни файл сюди</b> або <button class="main" id="pickB">Вибрати файл</button></p><input type="file" id="pick" hidden accept=".mid,.midi,.txt,.tab,.mp3,.wav,.ogg,.m4a,.flac,.aac,.opus,.webm">
<div class="grid" style="margin-top:14px;text-align:left"><div><b>Табулатура (.txt)</b><br><span class="mut small">Найточніше: ноти точно ті, що в тексті. Скопіюй табулатуру з сайту в Блокнот і збережи.</span></div>
<div><b>MIDI (.mid)</b><br><span class="mut small">Точні ноти мелодії. Я розкладу їх на струни й лади.</span></div>
<div><b>Запис пісні (.mp3, .wav)</b><br><span class="mut small">Я спробую почути акорди. Це наближено і може бути неправильно, тож перевіряй на слух.</span></div></div></div>
<h3>Збережені</h3><div class="card">${songs.length ? songs.sort((a, b) => b.added - a.added).map(r => `<div class="songrow"><b class="grow">${esc(r.name)}</b><span class="tag">${{ midi: 'MIDI', tab: 'табулатура', audio: 'запис' }[kind(r.name)] || '?'}</span><button data-o="${r.id}" class="main">Вчити</button><button data-d="${r.id}" class="ghost" title="Видалити зі списку">✕</button></div>`).join('') : '<p class="mut">Поки порожньо.</p>'}</div>`;
      const take = async f => { if (!kind(f.name)) return U.toast('Такий файл я не вмію відкрити. Підходять .txt, .mid, .mp3, .wav.'); const id = await put({ name: f.name, blob: f, added: Date.now() }); open({ id, name: f.name, blob: f }); };
      $('pickB').onclick = () => $('pick').click();
      $('pick').onchange = () => $('pick').files[0] && take($('pick').files[0]);
      const d = $('drop');
      d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
      d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) take(f); };
      el.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => open(songs.find(r => r.id === +b.dataset.o)); });
      el.querySelectorAll('[data-d]').forEach(b => { b.onclick = async () => { await del(+b.dataset.d); list(); }; });
    }
    async function open(r) {
      if (clean) { clean(); clean = null; }
      const k = kind(r.name);
      el.innerHTML = `<div class="lhead"><div class="grow"><p class="eyebrow">Моя пісня</p><h2>${esc(r.name)}</h2></div><button id="back" class="ghost">← Усі пісні</button></div><div id="sb"><p class="mut">Відкриваю…</p></div>`;
      $('back').onclick = list;
      try {
        if (k === 'tab') return notesSong($('sb'), S.parseTab(await r.blob.text()), 'Ноти, що в табулатурі стоять разом, вчимо по одній. Довжину нот текст не передає.');
        if (k === 'midi') {
          const tracks = S.parseMidi(new Uint8Array(await r.blob.arrayBuffer())).filter(t => t.notes.length);
          if (!tracks.length) throw Error('У цьому MIDI немає нот.');
          return midiSong($('sb'), tracks);
        }
        if (k === 'audio') return await audioSong($('sb'), r);
      } catch (e) { $('sb').innerHTML = `<div class="note stop">${esc(e.message || 'Не вдалося відкрити файл.')}</div>`; }
    }
    function chunks(el2, notes, warn) {
      const size = 12, parts = []; for (let i = 0; i < notes.length; i += size) parts.push(notes.slice(i, i + size));
      let p = 0;
      const show = () => {
        if (clean) { clean(); clean = null; }
        el2.innerHTML = `<p class="mut">${esc(warn || '')}</p><div class="row"><b>Уривок ${p + 1} з ${parts.length}</b><span class="grow"></span><button id="pp" ${p ? '' : 'disabled'}>← Попередній</button><button id="pn" ${p + 1 < parts.length ? '' : 'disabled'}>Наступний →</button><button id="pg" class="main">🎮 Грати як гру</button></div><div class="card" id="stp" style="margin-top:12px"></div>`;
        $('pp').onclick = () => { p--; show(); }; $('pn').onclick = () => { p++; show(); };
        $('pg').onclick = () => { const part = parts[p]; U.go('game', { id: null, t: `Моя пісня · уривок ${p + 1}`, kind: 'notes', back: 'songs', notes: () => part }); };
        clean = Steps.mount($('stp'), { text: 'Зіграй уривок по нотах. Не поспішай: швидкість прийде сама.', notes: parts[p] }, {
          pass(r) { if (r === 'ok') U.toast(p + 1 < parts.length ? 'Уривок вийшов! Переходь до наступного.' : 'Усю пісню зіграно!'); },
          gate() {}, onNext: null, keys: null
        });
      };
      show();
    }
    function notesSong(el2, notes, warn) {
      const max = Math.max(...notes.map(n => n[1]));
      chunks(el2, notes, (warn || '') + (max > 12 ? ` Тут є високі лади (до ${max}). Якщо важко, почни з простішої пісні.` : ''));
    }
    function midiSong(el2, tracks) {
      el2.innerHTML = `<div class="card"><div class="row"><label>Доріжка <select id="trk">${tracks.map((t, i) => `<option value="${i}">${esc(t.name || 'Доріжка ' + (i + 1))} · ${t.notes.length} нот</option>`).join('')}</select></label>
<label>Складність <select id="lvl"><option value="0">Дуже легко: лише лади 0-5, рідші ноти</option><option value="1">Легше: лади 0-7</option><option value="2">Повністю: лади 0-12</option></select></label><button id="mk" class="main">Зробити вправу</button></div>
<p class="small mut">Якщо мелодія не вміщується на гітару, я переношу ноти на октаву: назва ноти та сама, але вище чи нижче.</p></div><div id="mw" style="margin-top:14px"></div>`;
      $('trk').value = tracks.reduce((a, t, i) => t.notes.length > tracks[a].notes.length ? i : a, 0);
      $('mk').onclick = () => {
        const lv = +$('lvl').value, mel = S.simplify(S.melody(tracks[+$('trk').value].notes), [0.4, 0.25, 0][lv]), ar = S.arrange(mel, [5, 7, 12][lv]);
        chunks($('mw'), ar.notes, ar.folded ? `${U.nw(ar.folded, 'note')} перенесено на октаву, щоб вони вмістилися.` : '');
      };
    }
    async function audioSong(el2, r) {
      el2.innerHTML = '<div class="card"><p>Слухаю запис і шукаю акорди… <b id="pg">0%</b></p><p class="mut small">Довга пісня може рахуватися хвилину.</p></div>';
      const ac = E.audio, a = await ac.decodeAudioData(await r.blob.arrayBuffer()), RT = 11025;
      const off = new OfflineAudioContext(1, Math.ceil(a.duration * RT), RT), n = off.createBufferSource(); n.buffer = a; n.connect(off.destination); n.start();
      const x = (await off.startRendering()).getChannelData(0); let alive = true;
      const ch = (await S.chords(x, RT, p => { if ($('pg')) $('pg').textContent = Math.round(p * 100) + '%'; })).filter(c => c.end - c.t > 0.6 || c.name === '—');
      if (!$('pg')) return;
      const au = new Audio(URL.createObjectURL(r.blob)), fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
      let la = null, lb = null, shown = -1;
      el2.innerHTML = `<div class="note">Акорди знайдено автоматично. <b>Це наближено:</b> програма може помилятися, особливо коли є голос і барабани. Довіряй слуху. Сірі акорди ще не вивчені в уроках.</div>
<div class="lane" id="ln">${ch.map((c, i) => `<button data-i="${i}" style="${CH[c.name] ? '' : 'opacity:.55'}">${c.name}<small>${fmt(c.t)}</small></button>`).join('')}</div>
<div class="grid"><div class="card" style="text-align:center"><div class="bigchord" id="bc">—</div><p class="mut" id="nx"></p></div><div class="board" id="brd"></div></div>
<div class="row" style="margin-top:14px"><button class="main big" id="pl">▶ Слухати</button><label>Швидкість <select id="sp"><option value="1">звичайна</option><option value="0.75">0.75</option><option value="0.5">0.5</option></select></label>
<button id="lA">Повтор: початок</button><button id="lB">Повтор: кінець</button><button id="lX" disabled>Без повтору</button><span class="mut" id="lt"></span></div>`;
      const showI = i => {
        if (i === shown) return; shown = i; const c = ch[i]; if (!c) return;
        el2.querySelectorAll('#ln button').forEach((b, j) => b.classList.toggle('on', j === i));
        const b = el2.querySelector(`#ln [data-i="${i}"]`); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' });
        $('bc').textContent = c.name; const nn = ch[i + 1]; $('nx').textContent = nn ? 'далі ' + nn.name : '';
        $('brd').innerHTML = CH[c.name] ? A.board(Steps.shape(c.name), null, true) : `<p style="color:#ddd;padding:20px">${c.name === '—' ? 'Тут тиша або без акорду.' : 'Акорду ' + c.name + ' ще немає в уроках. Знайди його схему на сайті з акордами.'}</p>`;
      };
      const loop = () => { if (!alive) return; const t = au.currentTime; if (lb !== null && t >= lb) au.currentTime = la || 0; const i = ch.findIndex(c => t >= c.t && t < c.end); if (i >= 0) showI(i); requestAnimationFrame(loop); };
      loop();
      $('pl').onclick = () => { if (au.paused) { au.play(); $('pl').textContent = '❚❚ Пауза'; } else { au.pause(); $('pl').textContent = '▶ Слухати'; } };
      au.onended = () => { if ($('pl')) $('pl').textContent = '▶ Слухати'; };
      $('sp').onchange = () => { au.playbackRate = +$('sp').value; au.preservesPitch = true; };
      const lp = () => { $('lX').disabled = la === null && lb === null; $('lt').textContent = la !== null && lb !== null ? 'повторюю ' + fmt(la) + ' - ' + fmt(lb) : la !== null ? 'від ' + fmt(la) : ''; };
      $('lA').onclick = () => { la = au.currentTime; if (lb !== null && lb <= la) lb = null; lp(); };
      $('lB').onclick = () => { if (au.currentTime > (la || 0)) lb = au.currentTime; lp(); };
      $('lX').onclick = () => { la = lb = null; lp(); };
      el2.querySelectorAll('#ln [data-i]').forEach(b => { b.onclick = () => { au.currentTime = ch[+b.dataset.i].t; showI(+b.dataset.i); }; });
      clean = () => { alive = false; au.pause(); URL.revokeObjectURL(au.src); };
    }
    list();
    return () => { dead = true; if (clean) clean(); };
  };
})();
