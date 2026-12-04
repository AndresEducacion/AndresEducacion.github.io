// Ruleta de escenas: cada persona envía un enlace de YouTube y la ruleta elige cuál se ve y se analiza.
// Dos vistas en la misma app: el formulario (quien envía) y la sala (quien proyecta).
// La web no tiene servidor: los envíos pasan por ntfy.sh, un servicio público de mensajes que los borra a las 12 horas.
// El código de la sala decide el canal. La lista se guarda además en el navegador de quien proyecta.
// Enlaces directos: #ruleta, #ruleta/CODIGO (formulario con el código puesto), #ruleta/proyectar/CODIGO (la misma sala en otro ordenador).
(() => {
  const SERVER = 'https://ntfy.sh/';
  const HOURS12 = 12 * 3600 * 1000;
  const ABC = 'BCDFGHJKMNPQRSTVWXZ';   // sin vocales, para que no salgan palabras. Son 19 (primo): la última letra del código detecta cualquier letra equivocada
  const COLORS = ['#7b6cff', '#afa6ff', '#958aff'];
  const PREGUNTAS = [
    ['escala', 'Planos', '¿Qué tamaños de plano usa? ¿Cuándo se acerca y por qué?'],
    ['tiempo', 'Tiempo', '¿Pasa en tiempo real o se salta algo?'],
    ['espacio', 'Espacio', '¿Sabes siempre dónde está cada personaje? ¿Respeta el eje?'],
    ['ritmo', 'Ritmo', '¿Cuánto duran los planos? ¿En qué momento cambia?'],
    ['reglas', 'Corte', 'Elige un corte. ¿Por qué está justo ahí y no antes?']
  ];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem('mont-' + k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem('mont-' + k, JSON.stringify(v)); } catch {} };
  const setHash = h => history.replaceState(history.state, '', '#' + h);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const rnd = n => Math.floor(Math.random() * n);

  // ---------- Código de sala ----------
  const checkLetter = s => ABC[[...s].reduce((a, c, i) => a + ABC.indexOf(c) * (i + 1), 0) % ABC.length];
  const newCode = () => { const s = Array.from({ length: 4 }, () => ABC[rnd(ABC.length)]).join(''); return s + checkLetter(s); };
  const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '');
  const validCode = s => s.length === 5 && [...s].every(c => ABC.includes(c)) && checkLetter(s.slice(0, 4)) === s[4];
  const channel = code => SERVER + 'montaje-ruleta-' + code;

  // ---------- Enlaces de YouTube ----------
  // "90", "90s", "1m30s", "1:30" → segundos
  function seconds(t) {
    t = String(t || '').trim().toLowerCase();
    if (/^\d+(:\d{1,2}){1,2}$/.test(t)) return t.split(':').reduce((a, n) => a * 60 + +n, 0);
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : null;
  }
  function youtube(text) {
    const raw = String(text).trim().match(/(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtube(?:-nocookie)?\.com|youtu\.be)\/\S+/i);
    if (!raw) return null;
    let u;
    try { u = new URL(/^https?:/i.test(raw[0]) ? raw[0] : 'https://' + raw[0]); } catch { return null; }
    const id = /youtu\.be$/i.test(u.hostname) ? u.pathname.slice(1).split('/')[0]
      : u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/) || [])[1];
    return /^[\w-]{11}$/.test(id || '') ? { v: id, s: seconds(u.searchParams.get('t') || u.searchParams.get('start')) || 0 } : null;
  }

  let root, room = null, source = null, poll = 0, spinning = false, rot = 0, onScene = null;
  const $ = s => root.querySelector(s);

  // ---------- Formulario ----------
  // El mismo para enviar a una sala (con código) y para añadir a mano desde la sala (sin código ni conexión)
  const fields = withCode => `
    ${withCode ? `<label>Código de la sala<input name="code" class="rl-code-in" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Está en la pantalla de clase"></label>` : ''}
    <label>Nombre o apodo<input name="n" maxlength="24" autocomplete="off"></label>
    <label>Película<input name="p" maxlength="60" autocomplete="off"></label>
    <label>Enlace de YouTube<input name="url" inputmode="url" autocomplete="off" placeholder="https://youtu.be/…"></label>
    <label>Empieza en <small>opcional, minuto:segundo</small><input name="t" maxlength="8" autocomplete="off" placeholder="1:30"></label>`;
  function readForm(form) {
    const f = form.elements, val = k => f[k].value.trim();
    const msg = form.querySelector('[data-msg]');
    const fail = (k, text) => { msg.textContent = text; msg.className = 'rl-msg bad'; f[k].setAttribute('aria-invalid', 'true'); f[k].focus(); return null; };
    [...f].forEach(el => el.removeAttribute('aria-invalid'));
    msg.textContent = '';
    if (f.code && !validCode(cleanCode(val('code')))) return fail('code', 'Ese código no es correcto. Son cinco letras; cópialo tal como sale en la pantalla.');
    if (!val('n')) return fail('n', 'Escribe tu nombre o un apodo.');
    if (!val('p')) return fail('p', 'Escribe el título de la película.');
    const link = youtube(val('url'));
    if (!link) return fail('url', 'Ese enlace no lleva a un vídeo de YouTube. En YouTube, pulsa Compartir y copia el enlace.');
    const t = seconds(val('t'));
    if (t === null) return fail('t', 'Escribe el inicio como minuto:segundo, por ejemplo 1:30.');
    return { n: val('n'), p: val('p'), v: link.v, s: t || link.s };
  }
  function showForm(code = '') {
    leaveRoom();
    root.innerHTML = `<div class="rl-send"><form class="rl-form" novalidate>
        <h3>Envía tu escena</h3>
        <p>Busca en YouTube una escena de tu película favorita. Si sale en la ruleta, la vemos y la analizamos entre todos.</p>
        ${fields(true)}
        <button class="rl-go">Enviar</button>
        <p class="rl-msg" data-msg role="status"></p>
        <p class="rl-fine">Los envíos pasan por ntfy.sh, que los borra a las 12 horas. No hace falta tu nombre completo.</p>
      </form>
      <p class="rl-host">¿Vas a proyectar la ruleta? <button type="button" data-host>Abrir una sala</button></p></div>`;
    const form = $('form'), btn = $('.rl-go'), msg = $('[data-msg]');
    form.elements.code.value = code;
    $('[data-host]').addEventListener('click', () => showRoom());
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const scene = readForm(form);
      if (!scene) return;
      // Mismo navegador y mismo nombre: el envío nuevo sustituye al anterior
      let d = load('ruleta-yo', '');
      if (!d) { d = Math.random().toString(36).slice(2, 10); save('ruleta-yo', d); }
      btn.disabled = true;
      msg.className = 'rl-msg';
      msg.textContent = 'Enviando…';
      const ok = await send(cleanCode(form.elements.code.value), { ...scene, d });
      btn.disabled = false;
      msg.className = 'rl-msg ' + (ok ? 'good' : 'bad');
      msg.textContent = ok ? `Enviada: ${scene.p}. Si quieres cambiarla, envía otra con el mismo nombre.`
        : 'No se ha podido enviar. Vuelve a intentarlo o dicta el enlace a quien proyecta.';
    });
  }
  // Toda la clase sale a internet por la misma dirección: si el servicio pide calma (429), se espera y se reintenta
  async function send(code, data) {
    for (let k = 0; k < 4; k++) {
      try {
        const r = await fetch(channel(code), { method: 'POST', body: JSON.stringify(data) });
        if (r.ok) return true;
        if (r.status !== 429) return false;
      } catch { return false; }
      await wait(4000 + rnd(4000));
    }
    return false;
  }

  // ---------- Sala ----------
  const keep = () => save('ruleta', room);
  const pending = () => room.items.filter(x => !x.seen);
  function leaveRoom() {
    source?.close();
    source = null;
    clearInterval(poll);
    room = null;
    onScene = null;
    spinning = false;
  }
  function showRoom(code) {
    leaveRoom();
    const saved = load('ruleta', null);
    room = saved && (!code || saved.code === code) && Date.now() - saved.at < HOURS12 ? saved
      : { code: code || newCode(), at: Date.now(), items: [], removed: [] };
    keep();
    setHash('ruleta/proyectar/' + room.code);
    const url = (location.host + location.pathname).replace(/(index\.html)?$/, '').replace(/\/$/, '');
    root.innerHTML = `<div class="rl-room">
      <div class="rl-main" data-main></div>
      <aside class="rl-side">
        <div class="rl-join"><p>Entra en <b>${esc(url)}</b>, abre <b>Ruleta</b> y escribe</p><strong>${room.code}</strong></div>
        <div class="rl-ask" data-ask hidden><h3>Para analizar</h3><dl>${PREGUNTAS.map(([sec, k, q]) =>
          `<dt><button type="button" data-lesson="ut2" data-sec="${sec}" title="Abrir los apuntes">${k}</button></dt><dd>${q}</dd>`).join('')}</dl></div>
        <div class="rl-lists" data-lists aria-live="polite"></div>
        <details class="rl-add"><summary>Añadir a mano</summary>
          <div class="rl-form rl-list"><label>Varias a la vez <small>una por línea</small>
              <textarea data-list rows="4" spellcheck="false" placeholder="Lucía, Blade Runner, https://youtu.be/…, 1:30"></textarea></label>
            <button type="button" class="rl-go" data-list-add>Añadir lista</button>
            <label>O sube un documento <small>.txt o .csv, con el mismo formato</small><input type="file" data-file accept=".txt,.csv,text/plain,text/csv"></label>
            <p class="rl-msg" data-list-msg role="status"></p></div>
          <form class="rl-form" novalidate><h3>Una sola</h3>${fields(false)}<button class="rl-go">Añadir</button><p class="rl-msg" data-msg role="status"></p></form></details>
        <p class="rl-foot"><button type="button" data-form>Ir al formulario</button><button type="button" data-new>Sala nueva</button></p>
      </aside></div>`;
    $('.rl-add form').addEventListener('submit', e => {
      e.preventDefault();
      const form = e.target, scene = readForm(form);
      if (!scene) return;
      const id = 'mano-' + Date.now();
      room.items.push({ ...scene, id, key: id, time: 0 });
      form.reset();
      changed();
      form.elements.n.focus();
    });
    $('[data-list-add]').addEventListener('click', () => { if (addList($('[data-list]').value)) $('[data-list]').value = ''; });
    $('[data-file]').addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      const bytes = await file.arrayBuffer();
      e.target.value = '';   // permite volver a subir el mismo documento corregido
      if (!/\.(txt|csv)$/i.test(file.name)) return listMsg('Ese documento no es .txt ni .csv. Copia su texto y pégalo en el recuadro.', true);
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1252').decode(bytes); }   // CSV de Excel
      addList(text);
    });
    $('[data-form]').addEventListener('click', () => { const c = room.code; showForm(c); setHash('ruleta/' + c); });
    // Dos clics para no vaciar la sala sin querer
    $('[data-new]').addEventListener('click', e => {
      if (room.items.length && !e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = '¿Vaciar y abrir otra?'; return; }
      leaveRoom();
      save('ruleta', null);
      showRoom();
    });
    $('[data-lists]').addEventListener('click', e => {
      const b = e.target.closest('button'), it = b && room.items.find(x => x.id === b.dataset.id);
      if (!it || spinning) return;
      if (b.dataset.act === 'see') return showScene(it);
      if (b.dataset.act === 'back') it.seen = false;
      else { room.items = room.items.filter(x => x !== it); room.removed.push(it.id); }
      changed();
    });
    showWheel();
    paintLists();
    listen();
  }
  // ---------- Lista: "Nombre, Película, enlace, minuto" en cada línea (también con ; o tabuladores) ----------
  function listMsg(text, bad) {
    $('[data-list-msg]').textContent = text;
    $('[data-list-msg]').className = 'rl-msg ' + (bad ? 'bad' : 'good');
  }
  function readLine(line) {
    const trim = s => s.replace(/^[\s,;]+|[\s,;]+$/g, '');
    line = line.replace(/"/g, '');
    const url = line.match(/(?:https?:\/\/)?[\w.-]*youtu[\w.-]*\/[^\s,;]+/i);
    if (!url) return null;
    // Antes del enlace, nombre y película (que puede llevar comas); después, el minuto
    const who = trim(line.slice(0, url.index)).match(/^([^,;\t]+)[,;\t]\s*(.+)$/);
    const link = youtube(url[0]), t = seconds(trim(line.slice(url.index + url[0].length)));
    return who && link && t !== null ? { n: who[1].trim().slice(0, 24), p: who[2].trim().slice(0, 60), v: link.v, s: t || link.s } : null;
  }
  function addList(text) {
    const bad = [];
    let added = 0, repeated = 0;
    text.split(/\r?\n|\r/).forEach((line, i) => {
      if (!line.trim()) return;
      const scene = readLine(line);
      if (!scene) { bad.push(i + 1); return; }
      const key = 'lista|' + scene.n.toLowerCase() + '|' + scene.v;
      if (room.items.some(x => x.key === key)) { repeated++; return; }
      room.items.push({ ...scene, id: `lista-${Date.now()}-${i}`, key, time: 0 });
      added++;
    });
    if (added) changed();
    listMsg([added || !bad.length && !repeated ? `Añadidas: ${added}.` : '', repeated ? `Ya estaban: ${repeated}.` : '',
      bad.length ? `Revisa ${bad.length > 1 ? 'las líneas' : 'la línea'} ${bad.join(', ')}: falta algún dato o el enlace no es de YouTube.` : ''].filter(Boolean).join(' '), bad.length);
    return added && !bad.length;
  }

  // Los envíos llegan al momento; cada 30 s se repasa la lista entera por si la red del centro corta la conexión continua
  function listen() {
    const ch = channel(room.code);
    source = new EventSource(ch + '/sse?since=all');
    source.onmessage = e => { try { receive(JSON.parse(e.data)); } catch {} };
    poll = setInterval(async () => {
      try { (await (await fetch(ch + '/json?poll=1&since=all')).text()).split('\n').filter(Boolean).forEach(l => receive(JSON.parse(l))); } catch {}
    }, 30000);
  }
  function receive(m) {
    if (!room || m.event !== 'message' || m.topic !== channel(room.code).slice(SERVER.length) || room.removed.includes(m.id)) return;
    let d;
    try { d = JSON.parse(m.message); } catch { return; }
    if (!d || !/^[\w-]{11}$/.test(d.v) || !d.n || !d.p) return;
    const n = String(d.n).slice(0, 24), key = d.d + '|' + n.toLowerCase();
    const old = room.items.find(x => x.key === key);
    if (old && (old.id === m.id || old.time >= m.time)) return;
    const it = { id: m.id, key, time: m.time, n, p: String(d.p).slice(0, 60), v: d.v, s: Math.max(0, parseInt(d.s, 10) || 0) };
    if (old) room.items[room.items.indexOf(old)] = it; else room.items.push(it);
    changed();
  }
  function changed() {
    keep();
    paintLists();
    if (!spinning && !onScene) showWheel();   // mientras gira, la ruleta no cambia
  }
  function paintLists() {
    const row = it => `<li><button type="button" class="rl-see" data-act="see" data-id="${esc(it.id)}"><b>${esc(it.n)}</b><span>${esc(it.p)}</span></button>
      ${it.seen ? `<button type="button" class="rl-x" data-act="back" data-id="${esc(it.id)}" aria-label="Devolver a la ruleta la escena de ${esc(it.n)}" title="Devolver a la ruleta">↺</button>` : ''}
      <button type="button" class="rl-x" data-act="del" data-id="${esc(it.id)}" aria-label="Quitar la escena de ${esc(it.n)}" title="Quitar">×</button></li>`;
    const list = (title, items) => items.length ? `<h3>${title} (${items.length})</h3><ul>${items.map(row).join('')}</ul>` : '';
    $('[data-lists]').innerHTML = list('En la ruleta', pending()) + list('Vistas', room.items.filter(x => x.seen));
  }

  // ---------- Ruleta ----------
  function wheelSvg(items) {
    const n = items.length, step = 360 / n, R = 196;
    const at = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; };
    const size = Math.max(7, Math.min(17, 2 * Math.PI * 120 / n * .62));
    const parts = items.map((it, k) => {
      const color = k === n - 1 && n % 3 === 1 && n > 1 ? '#d3ceff' : COLORS[k % 3];   // el último no repite el color del primero
      const shape = n === 1 ? `<circle r="${R}" fill="${color}"/>`
        : `<path d="M0 0L${at(k * step, R)}A${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${at((k + 1) * step, R)}Z" fill="${color}"/>`;
      const name = it.n.length > 15 ? it.n.slice(0, 14) + '…' : it.n;
      return `<g data-k="${k}">${shape}<text transform="rotate(${(k + .5) * step - 90})" x="${R - 12}" text-anchor="end" dominant-baseline="central" font-size="${size.toFixed(1)}">${esc(name)}</text></g>`;
    });
    return `<svg class="rl-wheel" viewBox="-200 -200 400 400" role="img" aria-label="Ruleta con ${n} escenas"><g data-spin style="transform:rotate(${rot}deg)">${parts.join('')}</g><circle r="26" class="rl-hub"/></svg>`;
  }
  function showWheel() {
    onScene = null;
    const items = pending(), main = $('[data-main]');
    $('[data-ask]').hidden = true;
    $('.rl-join').hidden = false;
    if (!items.length) {
      main.innerHTML = `<div class="rl-empty"><h3>${room.items.length ? 'Ya habéis visto todas' : 'Esperando escenas'}</h3>
        <p>${room.items.length ? 'Puedes devolver alguna a la ruleta desde la lista.' : 'Van apareciendo aquí según las enviáis.'}</p></div>`;
      return;
    }
    main.innerHTML = `<div class="rl-stage"><div class="rl-disc"><i class="rl-pin" aria-hidden="true"></i>${wheelSvg(items)}</div></div>
      <div class="rl-bar"><button type="button" class="rl-go big" data-spin-go>Girar</button></div>`;
    $('[data-spin-go]').addEventListener('click', spin);
  }
  async function spin() {
    if (spinning) return;
    spinning = true;
    const here = room, items = pending(), k = rnd(items.length), step = 360 / items.length;
    const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 5500;
    // El centro del sector elegido (con algo de desvío) acaba arriba, bajo la flecha, tras seis vueltas
    const target = -((k + .5 + (Math.random() - .5) * .7) * step);
    rot += 360 * 6 + (((target - rot) % 360) + 360) % 360;
    $('[data-spin-go]').disabled = true;
    const g = $('[data-spin]');
    g.style.transition = `transform ${ms}ms cubic-bezier(.12,.75,.12,1)`;
    g.style.transform = `rotate(${rot}deg)`;
    await wait(ms + 100);
    if (room !== here) return;
    $(`[data-k="${k}"]`).classList.add('won');
    await wait(1400);
    if (room !== here) return;
    spinning = false;
    // Si ha cambiado su envío mientras giraba, vale el último
    showScene(room.items.find(x => x.key === items[k].key) || items[k]);
  }

  // ---------- Escena ----------
  function showScene(it) {
    onScene = it;
    it.seen = true;
    keep();
    paintLists();
    $('.rl-join').hidden = true;
    $('[data-ask]').hidden = false;
    $('[data-main]').innerHTML = `<header class="rl-who"><h3>${esc(it.p)}</h3><p>La escena de ${esc(it.n)}</p></header>
      <div class="rl-stage"><iframe class="rl-video" src="https://www.youtube-nocookie.com/embed/${it.v}?rel=0&enablejsapi=1&start=${it.s}" title="Escena de ${esc(it.p)}"
        referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
      <div class="rl-bar"><button type="button" class="rl-go" data-back>Volver a la ruleta</button>
        <a class="rl-alt" href="https://www.youtube.com/watch?v=${it.v}&t=${it.s}s" target="_blank" rel="noopener">¿No se ve aquí? Ábrela en YouTube</a></div>`;
    $('[data-back]').addEventListener('click', showWheel);
  }

  window.Ruleta = {
    // args: lo que sigue a #ruleta/ en la dirección
    open(el, args = []) {
      const first = !root;
      root = el;
      const code = cleanCode(args[1]);
      if (args[0] === 'proyectar') { if (room?.code !== code || !code) showRoom(validCode(code) ? code : undefined); }
      else if (args[0]) showForm(cleanCode(args[0]));
      else if (first) {
        const saved = load('ruleta', null);
        if (saved && Date.now() - saved.at < HOURS12) showRoom(); else showForm();
      }
    },
    // Al cerrar o minimizar la ventana, el vídeo no sigue sonando
    pause() { root?.querySelector('.rl-video')?.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*'); }
  };
})();
