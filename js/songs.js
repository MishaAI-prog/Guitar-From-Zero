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
  const kind = name => /\.(mid|midi)$/i.test(name) ? 'midi' : /\.(gp|gp3|gp4|gp5|gpx)$/i.test(name) ? 'gp' : /\.(txt|tab)$/i.test(name) ? 'tab' : /\.(mp3|wav|ogg|m4a|flac|aac|opus|webm)$/i.test(name) ? 'audio' : null;

  U.screens.songs = el => {
    let clean = null, dead = false;
    async function list() {
      if (clean) { clean(); clean = null; }
      let songs = await all();
      if (!songs.length && !localStorage.getItem('gfz-old-songs')) { try { localStorage.setItem('gfz-old-songs', '1'); } catch (e) {} await importOld(); songs = await all(); }
      if (dead) return;
      el.innerHTML = `<h2>Мої пісні</h2><p class="mut" style="max-width:70ch">Додай свій файл, і я зроблю з нього вправу. Файл лишається на цьому комп'ютері.</p>
<div class="drop" id="drop"><p><b>Перетягни файл сюди</b> або <button class="main" id="pickB">Вибрати файл</button></p><input type="file" id="pick" hidden accept=".mid,.midi,.gp,.gp3,.gp4,.gp5,.gpx,.txt,.tab">
<div class="grid" style="margin-top:14px;text-align:left"><div><b>Табулатура (.txt)</b><br><span class="mut small">Найточніше: ноти точно ті, що в тексті. Скопіюй табулатуру з сайту в Блокнот і збережи.</span></div>
<div><b>MIDI (.mid)</b><br><span class="mut small">Точні ноти мелодії. Я розкладу їх на струни й лади.</span></div>
<div><b>Guitar Pro (.gp)</b><br><span class="mut small">Файл Guitar Pro 7 або 8. Ноти й ритм точні, барабани я пропускаю. Старі .gp5 і .gpx перезбережи як .gp або MIDI.</span></div></div></div>
<h3>Збережені</h3><div class="card">${songs.length ? songs.sort((a, b) => b.added - a.added).map(r => `<div class="songrow"><b class="grow">${esc(r.name)}</b><span class="tag">${{ midi: 'MIDI', gp: 'Guitar Pro', tab: 'табулатура', audio: 'запис' }[kind(r.name)] || '?'}</span><button data-o="${r.id}" class="main">Вчити</button><button data-d="${r.id}" class="ghost" title="Видалити зі списку">✕</button></div>`).join('') : '<p class="mut">Поки порожньо.</p>'}</div>`;
      const take = async f => { if (!kind(f.name) || kind(f.name) === 'audio') return U.toast('Такий файл я не вмію відкрити. Підходять табулатура (.txt), MIDI (.mid) і Guitar Pro (.gp). Записи пісень (.mp3) я більше не розбираю: акорди з них виходили неточні.'); const id = await put({ name: f.name, blob: f, added: Date.now() }); open({ id, name: f.name, blob: f }); };
      $('pickB').onclick = () => $('pick').click();
      $('pick').onchange = () => $('pick').files[0] && take($('pick').files[0]);
      const d = $('drop');
      d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
      d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) take(f); };
      el.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => open(songs.find(r => r.id === +b.dataset.o)); });
      el.querySelectorAll('[data-d]').forEach(b => { b.onclick = async () => { await del(+b.dataset.d); list(); }; });
    }
    let songName = '';
    async function open(r) {
      songName = r.name.replace(/\.[^.]+$/, '');
      if (clean) { clean(); clean = null; }
      const k = kind(r.name);
      el.innerHTML = `<div class="lhead"><div class="grow"><p class="eyebrow">Моя пісня</p><h2>${esc(r.name)}</h2></div><button id="back" class="ghost">← Усі пісні</button></div><div id="sb"><p class="mut">Відкриваю…</p></div>`;
      $('back').onclick = list;
      try {
        if (k === 'tab') return notesSong($('sb'), S.parseTab(await r.blob.text()), 'Ноти, що в табулатурі стоять разом, вчимо по одній. Довжину нот текст не передає.');
        if (k === 'midi' || k === 'gp') {
          const bytes = new Uint8Array(await r.blob.arrayBuffer());
          const tracks = (k === 'gp' ? await S.parseGp(bytes) : S.parseMidi(bytes)).filter(t => t.notes.length);
          if (!tracks.length) throw Error(k === 'gp' ? 'У цьому файлі Guitar Pro немає нот (крім барабанів).' : 'У цьому MIDI немає нот.');
          return midiSong($('sb'), tracks);
        }
        if (k === 'audio') throw Error('Записи пісень (.mp3, .wav) я більше не розбираю: акорди з них виходили неточні, а я рахую лише те, що чую напевно. Візьми табулатуру або MIDI цієї пісні.');
      } catch (e) { $('sb').innerHTML = `<div class="note stop">${esc(e.message || 'Не вдалося відкрити файл.')}</div>`; }
    }
    // times - коли звучить кожна нота (з MIDI). Без них «Послухати всю пісню» грає рівно.
    function chunks(el2, notes, warn, times, sheet) {
      const size = 12, parts = []; for (let i = 0; i < notes.length; i += size) parts.push(notes.slice(i, i + size));
      let p = 0, playing = false;
      const stopAll = () => { if (playing) { playing = false; E.quiet(); } };
      const show = () => {
        if (clean) { clean(); clean = null; }
        el2.innerHTML = `<p class="mut">${esc(warn || '')}</p><div class="row"><b>Уривок ${p + 1} з ${parts.length}</b><button id="pall">▶ Послухати всю пісню</button><button id="psheet">📜 Ноти пісні</button><span class="grow"></span><button id="pfirst" ${p ? '' : 'disabled'}>⏮ Спочатку</button><button id="pp" ${p ? '' : 'disabled'}>← Попередній</button><button id="pn" ${p + 1 < parts.length ? '' : 'disabled'}>Наступний →</button><button id="pg" class="main">🎮 Грати як гру</button></div><div class="card" id="stp" style="margin-top:12px"></div>`;
        $('pfirst').onclick = () => { stopAll(); p = 0; show(); };
        $('pp').onclick = () => { stopAll(); p--; show(); }; $('pn').onclick = () => { stopAll(); p++; show(); };
        $('psheet').onclick = () => { stopAll(); openSheet(sheet || (() => window.Sheet.fromNotes(notes))); };
        $('pall').onclick = () => {
          if (playing) { stopAll(); $('pall').textContent = '▶ Послухати всю пісню'; return; }
          playing = true; $('pall').textContent = '■ Зупинити';
          E.playNotes(notes, 0.55, i => { const b = $('pall'); if (!b || !playing) return; if (i < 0) { playing = false; b.textContent = '▶ Послухати всю пісню'; } else b.textContent = `■ Зупинити · уривок ${Math.floor(i / size) + 1} з ${parts.length}`; }, times && times.length === notes.length ? times : null);
        };
        $('pg').onclick = () => { const part = parts[p]; U.go('game', { id: null, t: `Моя пісня · уривок ${p + 1}`, kind: 'notes', back: 'songs', notes: () => part }); };
        clean = Steps.mount($('stp'), { text: 'Зіграй уривок по нотах. Не поспішай: швидкість прийде сама.', notes: parts[p] }, {
          pass(r) { if (r === 'ok') U.toast(p + 1 < parts.length ? 'Уривок вийшов! Переходь до наступного.' : 'Усю пісню зіграно!'); },
          gate() {}, onNext: null, keys: null
        });
      };
      show();
    }
    function openSheet(make) { U.go('sheet', { t: songName, back: ['songs'], make }); }
    function notesSong(el2, notes, warn) {
      const max = Math.max(...notes.map(n => n[1]));
      chunks(el2, notes, (warn || '') + (max > 12 ? ` Тут є високі лади (до ${max}). Якщо важко, почни з простішої пісні.` : ''));
    }
    function midiSong(el2, tracks) {
      el2.innerHTML = `<div class="card"><div class="row"><label>Доріжка <select id="trk">${tracks.map((t, i) => `<option value="${i}">${esc(t.name || 'Доріжка ' + (i + 1))} · ${t.notes.length} нот</option>`).join('')}</select></label>
<label>Складність <select id="lvl"><option value="0">Дуже легко: лише лади 0-5, рідші ноти</option><option value="1">Легше: лади 0-7</option><option value="2">Повністю: лади 0-12</option></select></label><button id="msheet">📜 Ноти пісні</button><button id="mk" class="main">Зробити вправу</button></div>
<p class="small mut">Якщо мелодія не вміщується на гітару, я переношу ноти на октаву: назва ноти та сама, але вище чи нижче.</p></div><div id="mw" style="margin-top:14px"></div>`;
      $('trk').value = tracks.reduce((a, t, i) => t.notes.length > tracks[a].notes.length ? i : a, 0);
      // .gp: ноти сторінки - точно як у файлі; MIDI: мелодія, розкладена на лади (за вибраною складністю).
      const sheetOf = ar => () => { const tr = tracks[+trk]; return tr.tuning && tr.notes.some(n => n.gs !== undefined) ? window.Sheet.fromTrack(tr) : window.Sheet.fromMelody(ar.notes, ar.times); };
      let trk = $('trk').value;
      $('msheet').onclick = () => { trk = $('trk').value; const lv = +$('lvl').value, mel = S.simplify(S.melody(tracks[+trk].notes), [0.4, 0.25, 0][lv]); openSheet(sheetOf(S.arrange(mel, [5, 7, 12][lv]))); };
      $('mk').onclick = () => {
        trk = $('trk').value;
        const lv = +$('lvl').value, mel = S.simplify(S.melody(tracks[+$('trk').value].notes), [0.4, 0.25, 0][lv]), ar = S.arrange(mel, [5, 7, 12][lv]);
        chunks($('mw'), ar.notes, ar.folded ? `${U.nw(ar.folded, 'note')} перенесено на октаву, щоб вони вмістилися.` : '', ar.times, sheetOf(ar));
      };
    }
    list();
    return () => { dead = true; if (clean) clean(); };
  };
})();
