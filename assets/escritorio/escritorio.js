// Un módulo como sistema de apps: en el ordenador, un escritorio con ventanas y barra de menús; en el móvil, una pantalla de inicio
// con apps a pantalla completa, como en iOS o Android. Lo comparten todos los módulos:
//   Temas (explorador), Apuntes (lee lessons/*.html) y Presentaciones (deck.html o .json, con window.ArtDeck).
// Cada módulo define window.MODULO en su assets/modulo.js, que se carga antes que este archivo:
//   id        prefijo de lo que se guarda en el navegador
//   nombre    el que se ve en la barra                 titulo   nombre completo del módulo
//   cap       color del módulo                         boot     texto del arranque
//   temas     [{ id, code, label, title, desc, c, span, lesson, deck, pptx }]  (lesson, deck y pptx son opcionales)
//   accesos   [{ title, go: [tema, apartado], icon, note }]
//   apps      programas propios { nombre: { name, title, icon, c, style, body, hash, open(win, arg), close(win) } }
//   reels     true para tener la app Reels (reels.html y feed.json del módulo)
//   onLesson  se llama con el contenido de la lección ya puesto en Apuntes y la dirección de la lección
//             (las piezas de programación de codigo.js se montan desde ahí)
// No lleva datos de ningún centro ni fechas de ningún curso: sirve igual en cualquier sitio y cualquier año.
// Enlaces directos: #apuntes/tema/apartado, #presentaciones/tema, #temas/tema y #app (las propias del módulo).
// Lo que hace el alumno (diapositiva en la que se quedó, casillas marcadas) se guarda en localStorage.
(() => {
  const CFG = window.MODULO;
  const EXTRA = { ...CFG.apps };
  // Reels (../feed/feed.js) es una página aparte: se carga al abrirla y al cerrar la ventana se calla
  if (CFG.reels) EXTRA.reels = {
    name: 'Reels', title: 'Reels', icon: 'play', c: CFG.cap, hash: 'reels',
    style: '--x:120px;--y:12px;--w:520px;--h:820px',
    body: '<iframe data-src="reels.html" allow="autoplay; encrypted-media; fullscreen" title="Reels" style="display:block;width:100%;height:100%;border:0;background:#101114"></iframe>',
    open: win => {
      const f = win.querySelector('iframe');
      if (f.getAttribute('src')) return f.contentWindow?.reanudaReels?.();
      f.addEventListener('load', () => f.contentWindow.addEventListener('pointerdown', () => win.dispatchEvent(new Event('pointerdown'))));
      f.src = f.dataset.src;
    },
    close: win => win.querySelector('iframe').contentWindow?.pausaReels?.()
  };
  const TEMAS = CFG.temas;
  const LECCIONES = TEMAS.filter(t => t.lesson);
  const DECKS = TEMAS.filter(t => t.deck);
  const tema = id => TEMAS.find(t => t.id === id);
  document.documentElement.style.setProperty('--cap', CFG.cap);

  const I = {
    slides: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8M10 8l4 2-4 2z"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M8 7h8M8 11h6"/>',
    diamond: '<path d="M12 4l5 5-5 5-5-5z"/><path d="M3 20h18"/><circle cx="12" cy="20" r="1.3"/>',
    keys: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h1M9.5 10h1M13 10h1M16.5 10h1M7 14h10"/>',
    check: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4V14M12 17.5v.01"/>',
    home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
    wheel: '<circle cx="12" cy="13" r="8"/><path d="M12 13V5M12 13l6.9 4M12 13l-6.9 4M10 2h4l-2 3z"/>',
    plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
    faders: '<path d="M6 3v18M12 3v18M18 3v18M3.5 9h5M9.5 15h5M15.5 7h5"/>',
    mixer: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8v8M12 8v8M16 8v8M6.5 14h3M10.5 10h3M14.5 13h3"/>',
    wave: '<path d="M3 12h2.5l2-6 3 12 3-15 3 12 2-3H21"/>',
    law: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 6h6zM19 7l-3 6h6z"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
    camera: '<rect x="3" y="7" width="12" height="10" rx="1.5"/><path d="M15 11l6-3v8l-6-3M6.5 7V5h5v2"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'
  };
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  // Programas (ventanas en el ordenador, apps en el móvil)
  const APPS = {
    explorer: { name: 'Temas', icon: 'folder' },
    reader: { name: 'Apuntes', icon: 'book' },
    ...(DECKS.length ? { viewer: { name: 'Presentaciones', icon: 'slides', c: 'var(--signal)' } } : {}),
    ...EXTRA
  };
  // Accesos directos: abren los apuntes en un apartado concreto
  const ACCESOS = CFG.accesos || [];
  ACCESOS.forEach(r => { r.d = tema(r.go[0]).c; });
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const phone = matchMedia('(max-width:760px)');
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(CFG.id + '-' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(CFG.id + '-' + k, JSON.stringify(v)); } catch {} }
  };
  const pos = store.get('pos', {});       // { ut2: 12 } diapositiva en la que se quedó cada presentación

  // ---------- El aparato: barras, escritorio con sus iconos, una ventana por programa y el dock ----------
  const BTN = { min: ['Minimizar', 'M6 12h12'], max: ['Maximizar', 'M6 6h12v12H6z'], close: ['Cerrar', 'M7 7l10 10M17 7L7 17'] };
  const winHTML = (app, title, style, body, titleAttr = '') => `<section class="win" data-app="${app}" role="dialog" aria-labelledby="t-${app}" hidden style="${style}">
      <header class="win-bar">
        <button type="button" class="win-back" data-win="close" aria-label="Volver al inicio"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Inicio</button>
        <span class="win-ico" aria-hidden="true"></span>
        <h2 id="t-${app}" class="win-title"${titleAttr}>${esc(title)}</h2>
        <span class="win-btns">${Object.entries(BTN).map(([k, [name, d]]) => `<button type="button" data-win="${k}" aria-label="${name}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg></button>`).join('')}</span>
      </header>
      ${body}
    </section>`;
  const group = (key, title, text) => `<section class="group" aria-labelledby="g-${key}"><h2 id="g-${key}">${title}</h2><p>${text}</p><ul class="icons cols-2" data-icons="${key}"></ul></section>`;
  const explorerHTML = () => winHTML('explorer', 'Temas', '--x:312px;--y:22px;--w:700px;--h:520px', `<div class="win-body ex">
      <nav class="ex-side" aria-label="Carpetas" data-ex-side></nav>
      <div class="ex-main"><p class="ex-path" data-ex-path></p><div data-ex-main></div></div>
    </div>`);
  const readerHTML = () => winHTML('reader', 'Apuntes', '--x:290px;--y:14px;--w:1000px;--h:680px', `<div class="win-body rd">
      <aside class="rd-side"><h3>Temas</h3><div class="rd-temas" data-rd-temas></div><h3>En este tema</h3><ol class="rd-toc" data-rd-toc></ol></aside>
      <div class="rd-main" data-rd-main>
        <div class="rd-top"><div class="rd-temas" data-rd-temas></div><label class="rd-jump"><span class="sr-only">Ir al apartado</span><select data-rd-jump></select></label></div>
        <article class="doc" data-rd-doc></article>
      </div>
    </div>`, ' data-rd-title');
  const viewerHTML = () => winHTML('viewer', 'Presentaciones', '--x:330px;--y:50px;--w:820px;--h:540px', `<div class="win-body vw">
      <ol class="vw-files" data-vw-files aria-label="Presentaciones"></ol>
      <div class="vw-main">
        <div class="vw-stage" data-vw-stage tabindex="0" aria-live="polite"><div class="ad-canvas" data-vw-canvas></div></div>
        <div class="vw-bar">
          <button type="button" class="tool" data-go="-1" aria-label="Diapositiva anterior"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
          <span class="vw-count" data-vw-count></span>
          <button type="button" class="tool" data-go="1" aria-label="Diapositiva siguiente"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
          <span class="vw-prog" aria-hidden="true"><i data-vw-prog></i></span>
          <a class="tool txt" data-vw-pptx download hidden>.pptx</a>
          <button type="button" class="tool txt" data-vw-notes>Abrir apuntes</button>
          <button type="button" class="tool" data-vw-fs aria-label="Pantalla completa"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
        </div>
      </div>
    </div>`, ' data-vw-title');
  document.body.insertAdjacentHTML('afterbegin', `
    <header class="menubar">
      <a class="mb-brand" href="../index.html" title="Volver al portal de módulos"><i aria-hidden="true"></i>${esc(CFG.nombre)}</a>
      <nav class="mb-menu" aria-label="Programas" data-menu></nav>
      <span class="mb-right"><span class="mb-date" data-today></span></span>
    </header>
    <div class="statusbar" aria-hidden="true">
      <span class="sb-time" data-clock></span>
      <span class="sb-name">${esc(CFG.nombre)}</span>
      <span class="sb-icons"><svg viewBox="0 0 24 24"><path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/></svg><svg viewBox="0 0 28 24"><rect x="1.5" y="6" width="22" height="12" rx="3.5"/><rect x="4" y="8.5" width="15" height="7" rx="1.5" fill="currentColor" stroke="none"/><path d="M26 10v4"/></svg></span>
    </div>
    <main class="desk" data-desk>
      <h1 class="sr-only">${esc(CFG.titulo)}</h1>
      <div class="groups">
        ${group('temas', 'Temas', 'Carpetas con el material de cada tema')}
        ${group('programas', 'Programas', DECKS.length ? 'Leer, ver presentaciones y practicar' : 'Leer y practicar')}
        ${ACCESOS.length ? group('accesos', 'Accesos directos', 'Abren los apuntes justo en ese apartado') : ''}
      </div>
      ${explorerHTML()}
      ${readerHTML()}
      ${DECKS.length ? viewerHTML() : ''}
      ${Object.entries(EXTRA).map(([app, a]) => winHTML(app, a.title || a.name, a.style, `<div class="win-body">${a.body}</div>`)).join('')}
    </main>
    <nav class="dock" aria-label="Dock" data-dock></nav>
    <button type="button" class="home-ind" data-home aria-label="Volver al inicio"></button>`);

  // ---------- Arranque: una línea que se abre y el nombre del módulo, la primera vez de cada sesión ----------
  try {
    if (!sessionStorage.getItem(CFG.id + '-boot') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      sessionStorage.setItem(CFG.id + '-boot', '1');
      const boot = document.createElement('div');
      boot.className = 'boot';
      boot.setAttribute('aria-hidden', 'true');
      boot.innerHTML = `<span>${esc(CFG.boot)}</span>`;
      document.body.appendChild(boot);
      setTimeout(() => boot.parentNode && boot.parentNode.removeChild(boot), 1000);
    }
  } catch {}

  // ---------- Fecha y hora (barra de menús y barra de estado) ----------
  $('[data-today]').textContent = new Date().toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  const tick = () => { $('[data-clock]').textContent = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); };
  tick();
  setInterval(tick, 20000);

  // ---------- Miniaturas de diapositiva ----------
  // Sin opciones, la diapositiva llena la caja. focus: llena el alto y centra esa x.
  // span: muestra ese ancho de diapositiva desde la izquierda y centra en vertical (el fondo de la diapositiva rellena)
  async function thumb(box, deck, { index = 0, focus = null, span = null } = {}) {
    box.classList.add('thumb');
    let data;
    try { data = await ArtDeck.load(deck); } catch { return; }
    const slide = ArtDeck.slideFrom(data.slides[index]);
    slide.classList.add('on');
    const canvas = document.createElement('div');
    canvas.className = 'ad-canvas';
    canvas.appendChild(slide);
    box.replaceChildren(canvas);
    const bg = slide.style.background || slide.style.backgroundColor;
    if (bg) box.style.background = bg;
    const fit = () => {
      const w = box.clientWidth, h = box.clientHeight;
      if (!w || !h) return;
      const k = span ? w / span : Math.max(h / ArtDeck.H, w / ArtDeck.W);
      const fx = focus == null ? 0 : Math.min(0, Math.max(w - ArtDeck.W * k, w / 2 - focus * k));
      canvas.style.setProperty('--k', k);
      canvas.style.setProperty('--x', fx + 'px');
      canvas.style.setProperty('--y', (span ? (h - ArtDeck.H * k) / 2 : 0) + 'px');
    };
    fit();
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(box);
  }
  const appIco = ({ icon, c, d, cls = '', label = '' }) =>
    `<span class="app-ico ${cls}"${c || d ? ` style="${c ? `--c:${c};` : ''}${d ? `--d:${d}` : ''}"` : ''} aria-hidden="true">${cls.includes('folder') ? `<b>${esc(label)}</b>` : svg(icon)}</span>`;

  // ---------- Gestor de ventanas ----------
  // En el ordenador las ventanas se mueven, se minimizan y se apilan. En el móvil cada una ocupa la pantalla como una app,
  // y cada app abierta deja un paso en el historial: el botón Atrás del móvil la cierra.
  const desk = $('[data-desk]');
  const wins = Object.fromEntries($$('.win').map(w => [w.dataset.app, w]));
  const running = new Set();
  const stack = [];   // apps abiertas en el móvil, en orden
  let z = 10;
  Object.entries(wins).forEach(([app, w]) => { $('.win-ico', w).innerHTML = appIco({ ...APPS[app], cls: 'sm' }); });
  function focusWin(w) {
    w.style.setProperty('--z', ++z);
    $$('.win').forEach(x => x.classList.toggle('active', x === w));
  }
  function place(w) {
    // Cabe en el escritorio y la barra de título queda siempre a mano
    const W = desk.clientWidth, H = desk.clientHeight, r = w.getBoundingClientRect(), d = desk.getBoundingClientRect();
    const x = Math.min(Math.max(r.left - d.left, 8 - r.width + 120), W - 120), y = Math.min(Math.max(r.top - d.top, 6), H - 120);
    w.style.setProperty('--x', x + 'px');
    w.style.setProperty('--y', y + 'px');
  }
  const syncPhone = () => document.body.classList.toggle('in-app', phone.matches && $$('.win').some(w => !w.hidden && !w.classList.contains('closing')));
  function openWin(app) {
    const w = wins[app];
    const wasHidden = w.hidden || w.classList.contains('closing');
    w.classList.toggle('closing', false);
    w.hidden = false;
    running.add(app);
    if (wasHidden) {
      if (!phone.matches && !w.dataset.placed) { place(w); w.dataset.placed = 1; }
      w.classList.add('opening');
      setTimeout(() => w.classList.remove('opening'), 260);
      if (phone.matches && !stack.includes(app)) { stack.push(app); history.pushState({ depth: stack.length }, ''); }
    }
    focusWin(w);
    paintDock();
    syncPhone();
    return w;
  }
  function closeWin(app, keep) {
    const w = wins[app];
    if (app === 'viewer') setFs(false);
    EXTRA[app]?.close?.(w);
    // Apagar la pantalla: se oculta cuando termina el efecto
    w.classList.toggle('opening', false);
    w.classList.add('closing');
    setTimeout(() => { if (w.classList.contains('closing')) { w.hidden = true; w.classList.toggle('closing', false); syncPhone(); } }, 130);
    if (!keep) running.delete(app);
    const k = stack.indexOf(app);
    if (k >= 0) stack.splice(k, 1);
    paintDock();
    syncPhone();
    const top = $$('.win:not([hidden]):not(.closing)').sort((a, b) => (+b.style.getPropertyValue('--z')) - (+a.style.getPropertyValue('--z')))[0];
    if (top) focusWin(top);
    else history.replaceState(history.state, '', location.pathname);
  }
  // Cerrar desde la propia app: en el móvil se va hacia atrás en el historial para que el botón Atrás quede en su sitio
  function closeFromUI(app, keep) {
    if (phone.matches && stack.includes(app)) history.back();
    else closeWin(app, keep);
  }
  addEventListener('popstate', e => {
    const depth = e.state?.depth ?? 0;
    while (stack.length > depth) closeWin(stack[stack.length - 1]);
  });
  $('[data-home]').addEventListener('click', () => { if (stack.length) history.go(-stack.length); });
  Object.entries(wins).forEach(([app, w]) => {
    w.addEventListener('pointerdown', () => focusWin(w));
    $$('[data-win="close"]', w).forEach(b => b.addEventListener('click', () => closeFromUI(app)));
    $('[data-win="min"]', w).addEventListener('click', () => closeFromUI(app, true));
    $('[data-win="max"]', w).addEventListener('click', () => { w.classList.toggle('max'); if (app === 'viewer') fitViewer(); });
    const bar = $('.win-bar', w);
    bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) $('[data-win="max"]', w).click(); });
    // Arrastrar por la barra de título
    bar.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button') || phone.matches || w.classList.contains('max')) return;
      const d = desk.getBoundingClientRect(), r = w.getBoundingClientRect();
      const ox = e.clientX - r.left, oy = e.clientY - r.top;
      bar.setPointerCapture(e.pointerId);
      w.classList.add('dragging');
      const move = ev => {
        w.style.setProperty('--x', Math.min(Math.max(ev.clientX - d.left - ox, 120 - r.width), d.width - 120) + 'px');
        w.style.setProperty('--y', Math.min(Math.max(ev.clientY - d.top - oy, 0), d.height - 120) + 'px');
      };
      const up = () => { w.classList.remove('dragging'); bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || fsElement() || e.target.closest('input, select, textarea, [contenteditable], .kf-tool')) return;
    // Pantalla completa simulada (navegadores sin la API): Escape sale de ella y no cierra la app
    if (wins.viewer?.classList.contains('fs')) { setFs(false); return; }
    const a = $('.win.active:not([hidden])');
    if (a) closeFromUI(a.dataset.app);
  });

  // ---------- Abrir cosas ----------
  function launch(app, arg) {
    if (app === 'explorer') { openWin('explorer'); showFolder(arg || current?.id || TEMAS[0].id); }
    else if (app === 'reader') openLesson(arg?.[0] || lesson || LECCIONES[0].id, arg?.[1]);
    else if (app === 'viewer') { if (!wins.viewer) return; openWin('viewer'); loadDeck(arg || current?.id || DECKS[0].id); }
    else { const w = openWin(app); EXTRA[app]?.open?.(w, arg); }
  }
  // Cualquier botón con data-open="app" o data-lesson="tema" (+ data-sec) abre lo suyo
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-open], [data-lesson]');
    // Dentro de una lección también valen los botones que abren un programa del módulo
    if (!b || b.closest('[data-rd-doc]') && !b.matches('.deck-link, [data-lesson], button[data-open]')) return;
    if (b.dataset.open) launch(b.dataset.open);
    else { e.preventDefault(); openLesson(b.dataset.lesson, b.dataset.sec); }
  });

  // ---------- Menú, dock e iconos ----------
  const MENU = Object.keys(APPS);
  $('[data-menu]').innerHTML = MENU.map(a => `<button type="button" data-open="${a}">${APPS[a].name}</button>`).join('');
  const dock = $('[data-dock]');
  dock.innerHTML = MENU.map(a => `<button type="button" data-dock-app="${a}" data-tip="${APPS[a].name}" aria-label="${APPS[a].name}">${appIco(APPS[a])}</button>`).join('') +
    `<span class="sep" aria-hidden="true"></span><a href="../index.html" class="dock-portal" data-tip="Portal de módulos" aria-label="Portal de módulos">${appIco({ icon: 'home' })}</a>`;
  function paintDock() {
    $$('[data-dock-app]', dock).forEach(b => b.classList.toggle('run', running.has(b.dataset.dockApp)));
    $$('[data-open]', $('[data-menu]')).forEach(b => b.classList.toggle('run', running.has(b.dataset.open)));
  }
  $$('[data-dock-app]', dock).forEach(b => b.addEventListener('click', () => {
    const app = b.dataset.dockApp, w = wins[app];
    if (!w.hidden && w.classList.contains('active') && !phone.matches) closeWin(app, true);   // como en un dock: un clic minimiza si ya está delante
    else launch(app);
  }));
  const ICONS = {
    temas: TEMAS.map(t => ({ label: t.label, html: appIco({ cls: 'folder', c: t.c, label: t.code }), run: () => launch('explorer', t.id) })),
    programas: MENU.filter(a => a !== 'explorer').map(a => ({ label: APPS[a].name, html: appIco(APPS[a]), run: () => launch(a) })),
    accesos: ACCESOS.map(r => ({ label: r.title, html: appIco({ icon: r.icon, d: r.d, cls: 'link' }), run: () => openLesson(...r.go) }))
  };
  Object.entries(ICONS).forEach(([group, list]) => {
    if (!list.length) return;
    $(`[data-icons="${group}"]`).innerHTML = list.map((ic, n) =>
      `<li><button type="button" class="icon" data-ic="${group}:${n}">${ic.html}<span class="lbl">${esc(ic.label)}</span></button></li>`).join('');
  });
  $$('[data-ic]').forEach(b => b.addEventListener('click', () => {
    $$('.icon').forEach(x => x.classList.toggle('sel', x === b));
    const [group, n] = b.dataset.ic.split(':');
    ICONS[group][n].run();
  }));
  desk.addEventListener('pointerdown', e => { if (!e.target.closest('.icon')) $$('.icon.sel').forEach(x => x.classList.remove('sel')); });

  // ---------- Temas (explorador) ----------
  const exSide = $('[data-ex-side]'), exMain = $('[data-ex-main]'), exPath = $('[data-ex-path]');
  exSide.innerHTML = `<h3>Temas</h3>${TEMAS.map(t => `<button type="button" data-folder="${t.id}">${appIco({ cls: 'folder sm', c: t.c })}${esc(t.label)}</button>`).join('')}` +
    (ACCESOS.length ? `<h3>Más</h3><button type="button" data-folder="accesos">${appIco({ icon: 'grid', cls: 'sm' })}Accesos directos</button>` : '');
  $$('[data-folder]', exSide).forEach(b => b.addEventListener('click', () => showFolder(b.dataset.folder)));
  let shownFolder = null;
  function showFolder(id) {
    if (id !== 'accesos' && !tema(id)) id = TEMAS[0].id;
    shownFolder = id;
    $$('[data-folder]', exSide).forEach(b => b.setAttribute('aria-current', b.dataset.folder === id));
    if (id === 'accesos') {
      exPath.textContent = `${CFG.nombre} › Accesos directos`;
      exMain.innerHTML = `<h2>Accesos directos</h2><p class="desc">Cada uno abre los apuntes justo en ese apartado.</p>
        <ul class="files">${ACCESOS.map(r => `<li><button type="button" class="file" data-lesson="${r.go[0]}" data-sec="${r.go[1]}"><span class="prev" style="--d:${r.d}">${svg(r.icon)}</span>
          <span><b>${esc(r.title)}</b><small>${esc(r.note)}</small></span></button></li>`).join('')}</ul>`;
      return;
    }
    const t = tema(id);
    exPath.textContent = `${CFG.nombre} › Temas › ${t.label}`;
    exMain.innerHTML = `<h2>${esc(t.title)}</h2><p class="desc">${esc(t.desc)}</p>
      <ul class="files">
        ${t.lesson ? `<li><button type="button" class="file" data-lesson="${t.id}"><span class="prev" style="--c:${t.c}">${svg('book')}</span>
          <span><b>Apuntes</b><small data-nsec>Se abren en Apuntes</small></span></button></li>` : ''}
        ${t.deck ? `<li><button type="button" class="file" data-play="${t.id}"><span class="prev"><span data-thumb></span></span>
          <span><b>Presentación</b><small data-n>Diapositivas</small></span></button></li>` : ''}
      </ul>
      ${t.lesson ? '<h3>Apartados</h3><ol class="rows" data-rows><li class="rows-wait">Cargando apartados…</li></ol>' : ''}`;
    if (t.deck) {
      thumb($('[data-thumb]', exMain), t.deck, { span: t.span });
      ArtDeck.load(t.deck).then(d => { const n = $('[data-n]', exMain); if (n && shownFolder === id) n.textContent = `${d.slides.length} diapositivas`; }).catch(() => {});
      $('[data-play]', exMain).addEventListener('click', () => launch('viewer', t.id));
    }
    if (t.lesson) lessonOutline(t.id).then(secs => {
      if (shownFolder !== id) return;
      $('[data-nsec]', exMain).textContent = `${secs.length} apartados`;
      $('[data-rows]', exMain).innerHTML = secs.map(s => `<li><button type="button" data-lesson="${t.id}" data-sec="${s.id}">${svg('doc')}<span>${esc(s.name)}</span></button></li>`).join('');
    }).catch(() => { $('[data-rows]', exMain).innerHTML = '<li class="rows-wait">No se han podido leer los apartados.</li>'; });
  }

  // ---------- Apuntes (lecciones) ----------
  // Cada lección es un HTML con solo contenido. Se descarga, se le aplica el estilo de .doc y se monta en la app.
  const rdMain = $('[data-rd-main]'), rdDoc = $('[data-rd-doc]'), rdToc = $('[data-rd-toc]'), rdJump = $('[data-rd-jump]');
  const lessonCache = new Map();
  let lesson = null;
  function fetchLesson(id) {
    if (!lessonCache.has(id)) lessonCache.set(id, fetch(tema(id).lesson).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(html => new DOMParser().parseFromString(html, 'text/html'))
      .catch(err => { lessonCache.delete(id); throw err; }));
    return lessonCache.get(id);
  }
  // Título de un apartado sin su número, tanto en la lección recién descargada como ya preparada (número en .sn)
  const secTitle = s => {
    const h = s.querySelector('.section-title');
    if (!h) return '';
    const t = h.querySelector('.sn + span');
    return (t ? t.textContent : h.textContent.replace(/^\s*\d{1,2}\s*[·.]\s*/, '')).trim();
  };
  async function lessonOutline(id) {
    const doc = await fetchLesson(id);
    return $$('main > section.sec[id]', doc).filter(s => s.id !== 'presentacion').map(s => ({ id: s.id, name: secTitle(s) }));
  }
  $$('[data-rd-temas]').forEach(box => {
    box.innerHTML = LECCIONES.map(t => `<button type="button" data-rd-tema="${t.id}">${appIco({ cls: 'folder sm', c: t.c })}<span>${esc(t.label)}</span></button>`).join('');
  });
  $$('[data-rd-tema]').forEach(b => b.addEventListener('click', () => openLesson(b.dataset.rdTema)));

  // Prepara el contenido: enlaces, presentación, notas, títulos y listas de control
  function prepare(main, id) {
    // Restos de la página antigua, por si llega una copia guardada en caché: ruta, paginación, cabecera y pie
    $$('.kicker, .pager, header, footer', main).forEach(el => el.remove());
    const base = new URL(tema(id).lesson, location.href);
    $$('a[href]', main).forEach(a => {
      const raw = a.getAttribute('href');
      if (/^(mailto|tel):/.test(raw)) return;
      const url = new URL(raw, base);
      const m = url.origin === location.origin && url.pathname.match(/\/lessons\/([\w-]+)\.html$/);
      if (m && tema(m[1])?.lesson) {
        a.dataset.lesson = m[1];
        if (url.hash) a.dataset.sec = url.hash.slice(1); else delete a.dataset.sec;
        a.href = `#apuntes/${m[1]}${url.hash ? '/' + url.hash.slice(1) : ''}`;
      } else {
        a.href = url.href;
        if (url.origin !== location.origin) { a.target = '_blank'; a.rel = 'noopener'; }
      }
    });
    $$('[src]', main).forEach(el => { el.src = new URL(el.getAttribute('src'), base).href; });
    // La presentación de la lección se abre en la app Presentaciones
    $$('.adeck', main).forEach(box => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'deck-link';
      b.dataset.deckOf = id;
      b.innerHTML = `<span data-thumb></span><span><b>Ver la presentación</b><small>Se abre en Presentaciones, a pantalla completa si quieres</small></span>`;
      box.replaceWith(b);
    });
    // Notas: la etiqueta en negrita decide si es aviso (ámbar) o truco (lavanda); el resto, información
    $$('.note', main).forEach(n => {
      const label = n.querySelector(':scope > strong:first-child')?.textContent.trim().toLowerCase() || '';
      if (/^(ojo|cuidado|importante|atención|aviso)/.test(label)) n.classList.add('warn');
      else if (/^(truco|consejo|buenas prácticas|recuerda|prueba|fíjate)/.test(label)) n.classList.add('tip');
    });
    // "01 · Título" → número aparte
    $$('.section-title', main).forEach(h => {
      const m = h.children.length ? null : h.textContent.match(/^\s*(\d{1,2}|[A-Z]\d?)\s*[·.]\s+([\s\S]+)$/);
      if (m) h.innerHTML = `<span class="sn">${esc(m[1])}</span><span>${esc(m[2].trim())}</span>`;
    });
    // Listas de control: cada casilla se guarda en este navegador
    $$('ul.check[data-key]', main).forEach(ul => {
      const key = 'check-' + ul.dataset.key;
      const boxes = $$('input[type=checkbox]', ul);
      const saved = store.get(key, []);
      const bar = document.createElement('div');
      bar.className = 'check-bar';
      bar.innerHTML = '<i></i><span></span>';
      ul.after(bar);
      const update = () => {
        const n = boxes.filter(b => b.checked).length;
        bar.style.setProperty('--p', (n / boxes.length * 100) + '%');
        bar.querySelector('span').textContent = `${n} / ${boxes.length}`;
      };
      boxes.forEach((b, i) => {
        b.checked = !!saved[i];
        b.addEventListener('change', () => { store.set(key, boxes.map(x => x.checked)); update(); });
      });
      update();
    });
  }
  rdDoc.addEventListener('click', e => {
    const d = e.target.closest('.deck-link');
    if (d) launch('viewer', d.dataset.deckOf);
  });

  // Las publicaciones de Instagram las dibuja su propio script, que solo se carga si la lección las lleva
  function embedInstagram() {
    if (!rdDoc.querySelector('.instagram-media')) return;
    if (window.instgrm) return window.instgrm.Embeds.process();
    if ($('script[src*="instagram.com/embed.js"]')) return;
    const s = document.createElement('script');
    s.src = 'https://www.instagram.com/embed.js';
    s.async = true;
    document.head.appendChild(s);
  }

  // Altura de un elemento dentro de la hoja. Con offsetTop y no con el rectángulo: mientras la ventana se
  // enciende está escalada y el rectángulo engaña
  function topIn(el) {
    let y = 0;
    for (; el && el !== rdMain; el = el.offsetParent) y += el.offsetTop;
    return y;
  }

  async function openLesson(id, sec) {
    if (!tema(id)?.lesson) id = LECCIONES[0].id;
    openWin('reader');
    $$('[data-rd-tema]').forEach(b => b.setAttribute('aria-current', b.dataset.rdTema === id));
    $('[data-rd-title]').textContent = tema(id).title;
    if (lesson !== id) {
      rdDoc.innerHTML = '<p class="rd-wait">Abriendo los apuntes…</p>';
      let doc;
      try { doc = await fetchLesson(id); } catch {
        rdDoc.innerHTML = '<p class="rd-wait">No se han podido abrir los apuntes. Comprueba la conexión y vuelve a intentarlo.</p>';
        return;
      }
      const main = doc.querySelector('main').cloneNode(true);
      prepare(main, id);
      rdDoc.replaceChildren(...main.childNodes);
      lesson = id;
      $$('.deck-link [data-thumb]', rdDoc).forEach(b => thumb(b, tema(id).deck));
      CFG.onLesson?.(rdDoc, new URL(tema(id).lesson, location.href).href);
      embedInstagram();
      buildToc();
    }
    const target = sec && rdDoc.querySelector('#' + CSS.escape(sec));
    rdMain.scrollTop = target ? topIn(target) - 10 : 0;
    // Si el destino está dentro de un apartado plegado o es una tarjeta, se resalta un momento
    if (target && !target.matches('section')) { target.classList.add('rd-flash'); setTimeout(() => target.classList.remove('rd-flash'), 1600); }
    spy();
    setHash(`apuntes/${id}${sec ? '/' + sec : ''}`);
  }
  function buildToc() {
    const secs = $$(':scope > section.sec[id]', rdDoc);
    rdToc.innerHTML = secs.map(s => {
      const n = s.querySelector('.sn')?.textContent || '';
      return `<li><button type="button" data-toc="${s.id}"><span class="sn">${esc(n)}</span>${esc(secTitle(s))}</button></li>`;
    }).join('');
    rdJump.innerHTML = `<option value="">Apartados</option>` + secs.map(s => `<option value="${s.id}">${esc((s.querySelector('.sn')?.textContent || '') + ' · ' + secTitle(s))}</option>`).join('');
    $$('[data-toc]', rdToc).forEach(b => b.addEventListener('click', () => openLesson(lesson, b.dataset.toc)));
  }
  rdJump.addEventListener('change', () => { if (rdJump.value) openLesson(lesson, rdJump.value); });
  // Resalta en el índice el apartado que se está leyendo
  let spyQueued = false;
  function spy() {
    spyQueued = false;
    const top = rdMain.scrollTop + 90;
    let cur = null;
    $$(':scope > section.sec[id]', rdDoc).forEach(s => { if (topIn(s) <= top) cur = s.id; });
    $$('[data-toc]', rdToc).forEach(b => b.setAttribute('aria-current', b.dataset.toc === cur));
    rdJump.value = cur || '';
  }
  rdMain.addEventListener('scroll', () => { if (!spyQueued) { spyQueued = true; requestAnimationFrame(spy); } }, { passive: true });

  // ---------- Presentaciones (solo si el módulo tiene alguna) ----------
  const vwWin = wins.viewer;
  const stage = $('[data-vw-stage]'), canvas = $('[data-vw-canvas]'), fsBtn = $('[data-vw-fs]');
  let current = null, slides = [], i = 0, sleepT = 0;
  async function loadDeck(id) {
    const t = tema(id)?.deck ? tema(id) : DECKS[0];
    $$('[data-deck]').forEach(b => b.setAttribute('aria-current', b.dataset.deck === t.id));
    setHash(`presentaciones/${t.id}`);
    // Con el foco en la diapositiva las flechas funcionan sin hacer clic antes
    stage.focus({ preventScroll: true, focusVisible: false });
    if (current === t && slides.length) return;
    let data;
    try { data = await ArtDeck.load(t.deck); } catch { canvas.innerHTML = ''; $('[data-vw-count]').textContent = 'Sin conexión'; return; }
    current = t;
    slides = data.slides.map(ArtDeck.slideFrom);
    canvas.replaceChildren(...slides);
    $('[data-vw-title]').textContent = t.title;
    $('[data-vw-notes]').hidden = !t.lesson;
    const pptx = $('[data-vw-pptx]');
    pptx.hidden = !t.pptx;
    if (t.pptx) pptx.href = t.pptx;
    fitViewer();
    show(Math.min(pos[t.id] || 0, slides.length - 1));
  }
  function fitViewer() {
    if (!vwWin || vwWin.hidden) return;
    const cs = getComputedStyle(stage);
    const w = stage.clientWidth - parseFloat(cs.paddingLeft) * 2, h = stage.clientHeight - parseFloat(cs.paddingTop) * 2;
    canvas.style.setProperty('--k', Math.max(0.05, Math.min(w / ArtDeck.W, h / ArtDeck.H)));
  }
  function show(n) {
    if (!slides.length) return;
    i = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach((s, k) => s.classList.toggle('on', k === i));
    $('[data-vw-count]').textContent = `${i + 1} / ${slides.length}`;
    $('[data-vw-prog]').style.setProperty('--p', ((i + 1) / slides.length * 100) + '%');
    pos[current.id] = i;
    store.set('pos', pos);
  }
  // ---------- Pantalla completa ----------
  // Solo la diapositiva, de borde a borde de la pantalla: sin barra de título, sin lista de presentaciones y sin el marco.
  // Los controles aparecen encima al mover el ratón o tocar, y se esconden solos.
  // Donde no hay API de pantalla completa (iPhone) se simula: la app tapa toda la ventana del navegador.
  const FS_ICO = { on: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', off: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' };
  const canFs = !!(vwWin?.requestFullscreen || vwWin?.webkitRequestFullscreen);
  function setFs(on) {
    if (!vwWin) return;
    const was = vwWin.classList.contains('fs');
    if (on === was) return;
    vwWin.classList.toggle('fs', on);
    document.body.classList.toggle('vw-fs', on);
    fsBtn.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
    $('path', fsBtn).setAttribute('d', on ? FS_ICO.off : FS_ICO.on);
    if (on) {
      if (canFs && !fsElement()) {
        const p = (vwWin.requestFullscreen || vwWin.webkitRequestFullscreen).call(vwWin);
        if (p && p.catch) p.catch(() => {});   // si el navegador lo niega, se queda la simulada
      }
      if (phone.matches) screen.orientation?.lock?.('landscape').catch(() => {});
      stage.focus({ preventScroll: true });
      wake();
    } else {
      if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      screen.orientation?.unlock?.();
      vwWin.classList.remove('awake');
    }
    fitViewer();
  }
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  // Controles que aparecen y se esconden
  function wake() {
    if (!vwWin.classList.contains('fs')) return;
    vwWin.classList.add('awake');
    clearTimeout(sleepT);
    sleepT = setTimeout(() => { if (!$('.vw-bar', vwWin).matches(':hover')) vwWin.classList.remove('awake'); else wake(); }, 2500);
  }

  if (vwWin) {
    const vwFiles = $('[data-vw-files]');
    vwFiles.innerHTML = DECKS.map(t => `<li><button type="button" data-deck="${t.id}"><span data-thumb></span><span>${esc(t.label)}</span></button></li>`).join('');
    $$('[data-deck]', vwFiles).forEach(b => {
      thumb($('[data-thumb]', b), tema(b.dataset.deck).deck);
      b.addEventListener('click', () => loadDeck(b.dataset.deck));
    });
    $$('[data-go]', vwWin).forEach(b => b.addEventListener('click', () => show(i + Number(b.dataset.go))));
    $('[data-vw-notes]').addEventListener('click', () => { if (!current) return; setFs(false); openLesson(current.id); });
    vwWin.addEventListener('keydown', e => {
      // En un botón, el espacio pulsa el botón
      if (e.key === ' ' && e.target.closest('button, a')) return;
      if (e.key === 'f' || e.key === 'F') { if (!e.ctrlKey && !e.metaKey && !e.altKey) setFs(!vwWin.classList.contains('fs')); else return; }
      else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') show(i + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') show(i - 1);
      else if (e.key === 'Home') show(0);
      else if (e.key === 'End') show(slides.length - 1);
      else return;
      e.preventDefault();
    });
    // Clic en la mitad derecha avanza y en la izquierda retrocede; en el móvil también se puede deslizar
    let x0 = null;
    stage.addEventListener('pointerdown', e => { x0 = e.clientX; });
    stage.addEventListener('pointerup', e => {
      if (x0 === null || e.target.closest('a')) { x0 = null; return; }
      const dx = e.clientX - x0, r = stage.getBoundingClientRect();
      show(i + (Math.abs(dx) > 40 ? (dx < 0 ? 1 : -1) : (e.clientX - r.left > r.width / 2 ? 1 : -1)));
      x0 = null;
    });
    // Al salir con Escape o con el gesto del sistema, la app vuelve a su ventana
    const onFsChange = () => { if (!fsElement() && canFs) setFs(false); setTimeout(fitViewer, 60); };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    fsBtn.addEventListener('click', e => { e.stopPropagation(); setFs(!vwWin.classList.contains('fs')); });
    vwWin.addEventListener('pointermove', wake);
    vwWin.addEventListener('pointerdown', wake);
    if ('ResizeObserver' in window) new ResizeObserver(fitViewer).observe(stage);
  }

  // ---------- Enlaces directos (#apuntes/ut2/escala…) ----------
  function setHash(h) { history.replaceState(history.state, '', '#' + h); window.contar?.(h); }
  function route(hash) {
    const [app, a, b] = decodeURIComponent(hash.replace(/^#/, '')).split('/');
    if (app === 'apuntes') { openLesson(a, b); return true; }
    if (app === 'presentaciones') { launch('viewer', a); return true; }
    if (app === 'temas') { launch('explorer', a); return true; }
    const own = Object.keys(EXTRA).find(k => k === app || EXTRA[k].hash === app);
    if (own) { launch(own, [a, b].filter(Boolean)); return true; }
    return false;
  }
  // Los enlaces #apuntes/… que aparecen dentro de los apuntes ya los resuelve el clic; este cubre los que se escriben a mano
  addEventListener('hashchange', () => route(location.hash));
  // Al entrar en el ordenador, si no se pide nada concreto, el explorador ya está abierto en el primer tema
  if (!route(location.hash) && !phone.matches) launch('explorer', TEMAS[0].id);
})();
