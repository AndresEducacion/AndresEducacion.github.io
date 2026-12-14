// Reels de un módulo: la selección curada de vídeos, en dos modos.
//   Scroll     un vídeo por pantalla, se pasa deslizando.
//   Selección  todos en rejilla, para elegir.
// La página (<módulo>/reels.html) carga antes assets/modulo.js, de donde salen el nombre, el color y los temas.
// La lista está en <módulo>/feed.json: [{ "url", "autor", "tema", "nota" }]; solo "url" es obligatorio.
// Vale un reel o publicación de Instagram, un vídeo o short de YouTube y un archivo de vídeo propio (.mp4, .webm).
// Instagram no deja arrancar sus vídeos solos: se tocan para verlos. YouTube y los archivos propios arrancan en silencio.
(() => {
  const CFG = window.MODULO;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const key = CFG.id + '-reels-';
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(key + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(key + k, JSON.stringify(v)); } catch {} }
  };
  document.documentElement.style.setProperty('--cap', CFG.cap);

  // De la dirección sale qué reproductor toca
  function fuente(url) {
    let m = url.match(/instagram\.com\/(?:[\w.]+\/)?(reel|p|tv)\/([\w-]+)/);
    if (m) return { tipo: 'ig', sitio: 'Instagram', src: `https://www.instagram.com/${m[1]}/${m[2]}/embed/` };
    m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/);
    if (m) return {
      tipo: 'yt', sitio: 'YouTube', alto: url.includes('/shorts/'),
      src: `https://www.youtube-nocookie.com/embed/${m[1]}?playsinline=1&rel=0&enablejsapi=1&loop=1&playlist=${m[1]}`
    };
    if (/\.(mp4|webm)(\?|$)/i.test(url)) return { tipo: 'video', src: url };
    return null;
  }

  let todos = [], lista = [];          // lo que hay y lo que deja ver el filtro
  let filtro = store.get('tema', '');
  let modo = store.get('modo', 'scroll');
  let actual = 0;
  let sonido = false;                  // YouTube y archivos propios empiezan callados
  let pausado = false;                 // la ventana del escritorio está cerrada
  let cribando = false;                // servido con tools/cribar.js: cada vídeo se puede quitar
  const boton = it => cribando ? `<button type="button" class="quitar" data-quitar="${esc(it.url)}">${it.fuera ? 'Recuperar' : 'Quitar'}</button>` : '';

  const main = $('#feed');
  const temaDe = id => CFG.temas.find(t => t.id === id);

  function reproductor(it, activo) {
    const f = it.f, titulo = esc(it.autor || 'Vídeo');
    if (f.tipo === 'video') return `<video src="${esc(f.src)}" loop playsinline ${activo ? 'autoplay' : ''} ${sonido ? '' : 'muted'} controls preload="metadata"></video>`;
    const extra = f.tipo === 'yt' && activo ? `&autoplay=1${sonido ? '' : '&mute=1'}` : '';
    return `<iframe src="${f.src}${extra}" title="${titulo}" scrolling="no" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  }
  const forma = f => f.tipo === 'ig' ? 'ig' : f.tipo === 'yt' && !f.alto ? 'ancho' : 'alto';
  const pie = it => {
    const t = temaDe(it.tema);
    return `<p class="quien">${esc(it.autor || it.f.sitio || 'Vídeo')}${t ? `<span class="chip-tema" style="--c:${t.c}">${esc(t.label)}</span>` : ''}</p>
      ${it.nota ? `<p class="nota">${esc(it.nota)}</p>` : ''}
      ${it.f.sitio ? `<a href="${esc(it.url)}" target="_blank" rel="noopener">Abrir en ${it.f.sitio}</a>` : ''}
      ${boton(it)}`;
  };
  const hueco = it => `<div class="player ${forma(it.f)}"></div>`;

  // ---------- Scroll: solo se monta el vídeo que se está viendo (y el siguiente de Instagram, que no suena solo) ----------
  const montados = new Map();          // índice -> si se montó como activo
  function monta() {
    const quiero = new Map();
    if (!pausado && lista[actual]) {
      quiero.set(actual, true);
      if (lista[actual + 1]?.f.tipo === 'ig') quiero.set(actual + 1, false);
    }
    $$('.card', main).forEach((card, i) => {
      const hay = montados.get(i), va = quiero.get(i);
      if (hay === va) return;
      const box = $('.player', card);
      // El que venía precargado ya es el bueno. Los demás se rehacen: así se calla el que se deja atrás
      if (!(hay === false && va === true && lista[i].f.tipo === 'ig')) box.innerHTML = va === undefined ? '' : reproductor(lista[i], va);
      if (va === undefined) montados.delete(i); else montados.set(i, va);
    });
    const pos = $('#pos');
    if (pos) pos.textContent = lista.length ? `${actual + 1} / ${lista.length}` : '';
    const btn = $('#sonido');
    if (btn) {
      btn.hidden = !lista[actual] || lista[actual].f.tipo === 'ig';
      btn.textContent = sonido ? 'Silenciar' : 'Activar sonido';
    }
  }
  function ir(i) {
    const cards = $$('.card', main);
    const k = Math.max(0, Math.min(cards.length - 1, i));
    cards[k]?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  let vigia;
  function pintaScroll() {
    main.innerHTML = `<div class="tira">${lista.map(it => `<article class="card${it.fuera ? ' fuera' : ''}">${hueco(it)}<div class="pie">${pie(it)}</div></article>`).join('')}</div>
      <div class="mandos">
        <button type="button" data-paso="-1" aria-label="Vídeo anterior"><svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></button>
        <span id="pos" aria-live="polite"></span>
        <button type="button" data-paso="1" aria-label="Vídeo siguiente"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>
      </div>
      <button type="button" id="sonido" hidden></button>`;
    const tira = $('.tira', main);
    vigia = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const i = $$('.card', tira).indexOf(e.target);
      if (i === actual) return;
      actual = i;
      monta();
    }), { root: tira, threshold: .6 });
    $$('.card', tira).forEach(c => vigia.observe(c));
    $$('[data-paso]', main).forEach(b => b.addEventListener('click', () => ir(actual + +b.dataset.paso)));
    $('#sonido').addEventListener('click', () => {
      sonido = !sonido;
      const card = $$('.card', main)[actual];
      const v = $('video', card), f = $('iframe', card);
      if (v) v.muted = !sonido;
      f?.contentWindow.postMessage(JSON.stringify({ event: 'command', func: sonido ? 'unMute' : 'mute', args: [] }), '*');
      monta();
    });
    if (actual) $$('.card', tira)[actual].scrollIntoView();
    monta();
  }

  // ---------- Selección: la rejilla. Cada vídeo se carga al acercarse ----------
  function pintaSeleccion() {
    main.innerHTML = `<div class="rejilla">${lista.map((it, i) => `<figure class="ficha${it.fuera ? ' fuera' : ''}">${hueco(it)}<figcaption class="pie">${pie(it)}
      <button type="button" data-ver="${i}">Ver en scroll</button></figcaption></figure>`).join('')}</div>`;
    vigia = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const i = $$('.ficha', main).indexOf(e.target);
      $('.player', e.target).innerHTML = reproductor(lista[i], false);
      vigia.unobserve(e.target);
    }), { rootMargin: '300px' });
    if (!pausado) $$('.ficha', main).forEach(f => vigia.observe(f));
    $$('[data-ver]', main).forEach(b => b.addEventListener('click', () => { actual = +b.dataset.ver; cambia('scroll'); }));
  }

  function pinta() {
    vigia?.disconnect();
    montados.clear();
    lista = todos.filter(it => !filtro || it.tema === filtro);
    actual = Math.min(actual, Math.max(0, lista.length - 1));
    document.body.dataset.modo = modo;
    $$('[data-modo-btn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modoBtn === modo));
    $$('[data-tema]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tema === filtro));
    if (!lista.length) main.innerHTML = '<p class="vacio">Todavía no hay vídeos en este módulo.</p>';
    else if (modo === 'scroll') pintaScroll();
    else pintaSeleccion();
  }
  function cambia(m) { modo = m; store.set('modo', m); pinta(); }

  main.addEventListener('click', async e => {
    const b = e.target.closest('[data-quitar]');
    if (!b) return;
    const it = todos.find(x => x.url === b.dataset.quitar);
    const carpeta = location.pathname.split('/').at(-2);
    const r = await fetch('/__cribar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ carpeta, url: it.url, quitar: !it.fuera }) });
    if (!r.ok) { b.textContent = 'No se ha podido'; return; }
    it.fuera = !it.fuera;
    b.textContent = it.fuera ? 'Recuperar' : 'Quitar';
    b.closest('.card, .ficha').classList.toggle('fuera', it.fuera);
    if (it.fuera && modo === 'scroll') ir(actual + 1);
  });
  $('#titulo').textContent = CFG.nombre;
  $$('[data-modo-btn]').forEach(b => b.addEventListener('click', () => cambia(b.dataset.modoBtn)));
  addEventListener('keydown', e => {
    if (modo !== 'scroll' || e.altKey || e.ctrlKey || e.metaKey) return;
    const paso = { ArrowDown: 1, PageDown: 1, j: 1, ArrowUp: -1, PageUp: -1, k: -1 }[e.key];
    if (paso) { e.preventDefault(); ir(actual + paso); }
  });
  // El escritorio del módulo avisa al cerrar y al volver a abrir la ventana: cerrada, no suena nada
  window.pausaReels = () => { pausado = true; if (modo === 'scroll') monta(); else pinta(); };
  window.reanudaReels = () => { if (!pausado) return; pausado = false; if (modo === 'scroll') monta(); else pinta(); };

  // Solo en tu equipo y con tools/cribar.js aparecen los botones para quitar
  const puedeCribar = ['localhost', '127.0.0.1'].includes(location.hostname)
    ? fetch('/__cribar').then(r => r.ok ? r.json() : {}).then(d => { cribando = !!d.cribar; }).catch(() => {})
    : Promise.resolve();

  puedeCribar
    .then(() => fetch('feed.json', { cache: 'no-cache' }))
    .then(r => r.ok ? r.json() : [])
    .then(datos => {
      todos = datos.map(it => ({ ...it, f: fuente(it.url || '') })).filter(it => it.f);
      const temas = CFG.temas.filter(t => todos.some(it => it.tema === t.id));
      if (!temas.some(t => t.id === filtro)) filtro = '';
      const nav = $('#temas');
      nav.hidden = !temas.length;
      nav.innerHTML = [{ id: '', label: 'Todo' }, ...temas].map(t => `<button type="button" data-tema="${t.id}">${esc(t.label)}</button>`).join('');
      $$('[data-tema]', nav).forEach(b => b.addEventListener('click', () => { filtro = b.dataset.tema; store.set('tema', filtro); actual = 0; pinta(); }));
      pinta();
    })
    .catch(() => { main.innerHTML = '<p class="vacio">No se ha podido cargar la lista de vídeos.</p>'; });
})();
