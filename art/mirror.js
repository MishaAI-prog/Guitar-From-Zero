// Камера-дзеркало: відео лише на екрані, запис лише в пам'яті. Програма руки не оцінює - перевіряє людина.
(function () {
  const $ = id => document.getElementById(id);
  // Пункти взято з уроків «Як тримати гітару», «медіатор», «Як притискати струну».
  const VIEWS = {
    sit: ['Постава', ['Обидві стопи на підлозі', 'Спина рівна, плечі на одному рівні', 'Корпус гітари на правій нозі']],
    thumb: ['Ліва рука', ['Великий палець на середині задньої сторони грифа', 'Великий палець дивиться вгору або трохи до головки']],
    press: ['Притискання', ['Тиснеш кінчиком пальця', 'Палець біля металевого порожка, не посередині', 'Тиснеш дуже легко', 'Немає болю в зап\'ясті й оніміння']],
    pick: ['Медіатор', ['Медіатор лежить на боці вказівного пальця', 'Зверху накриває великий палець', 'Тримаєш якомога слабше', 'По одній струні граєш самим кінчиком']]
  };
  function mount({ el, art, say, view = 'sit' }) {
    let stream = null, rec = null, url = null, dead = false, flip = true, timer = 0, wait = false;
    el.innerHTML = `<div class="lmodes">${Object.entries(VIEWS).map(([k, v]) => `<button data-v="${k}">${v[0]}</button>`).join('')}</div>
<div class="mir"><div class="card"><video id="mrV" playsinline muted></video><div class="row"><button id="mrOn" class="main">Увімкнути камеру</button><button id="mrFlip" disabled>Не дзеркалити</button><button id="mrRec" disabled>● Записати 10 секунд</button><button id="mrLive" hidden>Назад до камери</button><button id="mrSlow" hidden>Повільно</button></div><p class="mut">1. Увімкни камеру. 2. Порівняй себе зі зразком. 3. Постав галочки. «Не дзеркалити» міняє ліво й право. «Записати» збереже 10 секунд, щоб ти подивився на себе.</p></div>
<div class="card"><h3>Зразок</h3><div id="mrArt"></div><h3>Перевір себе</h3><div id="mrList"></div></div></div>`;
    const v = $('mrV');
    const draw = k => {
      $('mrArt').innerHTML = art[k](true);
      $('mrList').innerHTML = VIEWS[k][1].map((t, i) => `<label class="chk"><input type="checkbox" id="mc${i}"> ${t}</label>`).join('');
      el.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('main', b.dataset.v === k));
    };
    const drop = () => { if (url) { URL.revokeObjectURL(url); url = null; } };
    const replay = on => { $('mrLive').hidden = $('mrSlow').hidden = !on; $('mrSlow').textContent = 'Повільно'; $('mrRec').textContent = '● Записати 10 секунд'; $('mrRec').disabled = on || !stream; $('mrFlip').disabled = !stream; };
    const live = () => { if (!stream) return; v.pause(); v.removeAttribute('src'); drop(); v.srcObject = stream; v.controls = false; v.loop = false; v.playbackRate = 1; v.classList.toggle('flip', flip); v.play().catch(() => {}); replay(false); };
    function off() {
      clearTimeout(timer); if (rec) { rec.onstop = null; try { rec.stop(); } catch (e) {} rec = null; }
      if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; v.pause(); v.srcObject = null; v.removeAttribute('src'); v.load(); v.controls = false; drop();
      if (!dead) { $('mrOn').textContent = 'Увімкнути камеру'; $('mrOn').classList.add('main'); replay(false); }
    }
    $('mrOn').onclick = async () => {
      if (stream) return off(); if (wait) return; wait = true;
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (dead) { s.getTracks().forEach(t => t.stop()); return; }
        stream = s; s.getVideoTracks()[0].onended = () => { if (stream === s) { off(); say('Камера від\'єдналась.', 'bad'); } };
        $('mrOn').textContent = 'Вимкнути камеру'; $('mrOn').classList.remove('main'); live();
      } catch (e) { if (!dead) say(e.name === 'NotAllowedError' ? 'Камеру не дозволено. Натисни кнопку ще раз і вибери «Так».' : 'Камеру не знайдено або вона зайнята іншою програмою.', 'bad'); }
      finally { wait = false; }
    };
    $('mrFlip').onclick = () => { flip = !flip; $('mrFlip').textContent = flip ? 'Не дзеркалити' : 'Дзеркалити'; v.classList.toggle('flip', flip); };
    $('mrRec').onclick = () => {
      if (rec) return rec.stop(); if (!stream) return;
      const parts = []; try { rec = new MediaRecorder(stream); } catch (e) { return say('Цей браузер не вміє записувати камеру.', 'bad'); }
      rec.ondataavailable = e => parts.push(e.data);
      rec.onstop = () => { clearTimeout(timer); rec = null; if (dead || !stream) return; drop(); url = URL.createObjectURL(new Blob(parts, { type: parts[0] && parts[0].type })); v.srcObject = null; v.src = url; v.controls = true; v.loop = true; v.play().catch(() => {}); replay(true); };
      rec.start(); $('mrRec').textContent = '■ Досить'; timer = setTimeout(() => rec && rec.stop(), 10000);
    };
    $('mrLive').onclick = live;
    $('mrSlow').onclick = () => { const s = v.playbackRate === 1; v.playbackRate = s ? 0.5 : 1; $('mrSlow').textContent = s ? 'Звичайна швидкість' : 'Повільно'; };
    el.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => draw(b.dataset.v); });
    draw(view);
    return () => { dead = true; off(); };
  }
  window.Mirror = { mount };
})();
