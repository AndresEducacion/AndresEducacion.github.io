// La interfaz del simulador: une el proyecto, el motor, el editor, la vista 3D, los capítulos y el cuaderno.
// P es el proyecto y M, el motor. Con el juego parado, los paneles cambian P; en Play, cambian los objetos de M y al parar se pierden, como en Unity.
(() => {
  const U = window.Unity, K = window.Capitulos, N = window.Cuaderno, GUION = window.Guion.GUION, X = window.Exporta, { color, esc } = window.Editor;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MOVIL = matchMedia('(max-width:899px)'), TACTIL = matchMedia('(pointer:coarse)');

  // ---------- Utilidades ----------
  // e('div.clase', { propiedades, on: { click } }, ...hijos)
  function e(q, op = {}, ...hijos) {
    const [t, ...c] = q.split('.'), x = document.createElement(t || 'div');
    if (c.length) x.className = c.join(' ');
    if (t === 'button') x.type = 'button';
    for (const [k, v] of Object.entries(op)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'on') for (const n in v) x.addEventListener(n, v[n]);
      else if (k === 'html') x.innerHTML = v;
      else if (k in x && !k.includes('-')) x[k] = v; else x.setAttribute(k, v === true ? '' : v);
    }
    x.append(...hijos.flat().filter(h => h !== null && h !== undefined && h !== false));
    return x;
  }
  const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  const codigo = s => e('pre.cod', { html: color(s) });
  const PRE = 'deim-motor-';
  const lee = (k, d) => { try { const v = JSON.parse(localStorage.getItem(PRE + k)); return v ?? d; } catch { return d; } };
  let lleno = false;
  const graba = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch { if (!lleno) { lleno = true; avisa('Este navegador no deja guardar aquí. Descarga el proyecto antes de cerrar.'); } } };
  const num = v => String(+(+v || 0).toFixed(3));
  const bonito = n => n.replace(/^[_m]_/, '').replace(/([a-záéíóúñ\d])(\p{Lu})/gu, '$1 $2').replace(/^./, c => c.toUpperCase());

  // ---------- Estado ----------
  const aj = { cube: true, ayudas: true, fps: 60, todo: false, tactil: null, anchos: {}, ...lee('ajustes', {}) };
  const pr = { modo: 'historia', cap: 0, paso: 0, prep: '', hecho: false, previo: null, max: 0, hechos: {}, fin: {}, dichas: {}, est: {}, informes: {}, ...lee('progreso', {}) };
  const nt = { vistas: {}, mias: {}, err: {}, hall: {}, ...lee('notas', {}) };
  const guardaAj = () => graba('ajustes', aj), guardaPr = () => graba('progreso', pr), guardaNt = () => { graba('notas', nt); pintaNuevas(); };
  if (!K.CAPITULOS[pr.cap] || !K.CAPITULOS[pr.cap].pasos[pr.paso]) pr.cap = pr.paso = 0;

  let P, M, ed, vista = null, sel = null, pestana = 'scene', antesPlay = 'scene', dock = 'project', abierto = null, herr = 'mover', pausa = false, lento = false;
  let buf = lee('borrador', {}), ui = {}, res = [], intento = false, pistas = 0, mirando = null, informe = null, sucio = true, consola = [], deshacer = [], colapsa = false;
  const capDe = {};
  K.CAPITULOS.forEach((c, i) => c.pasos.forEach(s => (s.notas || []).forEach(n => { capDe[n] ??= i; })));
  const gi = (c, j) => K.CAPITULOS.slice(0, c).reduce((n, x) => n + x.pasos.length, 0) + j;
  const enHistoria = () => pr.modo === 'historia';
  const pasoActual = () => enHistoria() ? K.CAPITULOS[pr.cap].pasos[pr.paso] : informe;
  const obj = id => P.objetos.find(o => o.id === id);
  const go = id => M.vivo ? M.gos.find(g => g.id === id) : null;

  // ---------- Avisos, menús y hojas ----------
  function avisa(txt, botones = [], dura = 6500) {
    const t = e('div.toast', {}, e('span', { html: md(txt) }), ...botones.map(([n, f]) => e('button', { textContent: n, on: { click: () => { t.remove(); f(); } } })));
    $('#avisos').append(t);
    while ($('#avisos').children.length > 2) $('#avisos').firstChild.remove();
    setTimeout(() => t.remove(), botones.length ? dura * 2 : dura);
  }
  let menuDe = null;
  function menu(btn, items) {
    const m = $('#menu');
    if (menuDe === btn && !m.hidden) return cierraMenu();
    menuDe = btn;
    m.replaceChildren(...items.filter(Boolean).map(i => i === '-' ? e('hr') : e('button', { role: 'menuitem', textContent: i[0], on: { click: () => { cierraMenu(); i[1](); } } })));
    m.hidden = false;
    const b = btn.getBoundingClientRect();
    m.style.left = Math.max(6, Math.min(innerWidth - m.offsetWidth - 6, b.left)) + 'px';
    m.style.top = Math.max(6, b.bottom + m.offsetHeight + 6 > innerHeight ? Math.min(innerHeight - m.offsetHeight - 6, b.top - m.offsetHeight - 4) : b.bottom + 4) + 'px';
    m.querySelector('button')?.focus();
  }
  const cierraMenu = () => { $('#menu').hidden = true; menuDe = null; };
  document.addEventListener('pointerdown', ev => { if (!$('#menu').hidden && !ev.target.closest('#menu') && !(menuDe && menuDe.contains(ev.target))) cierraMenu(); });
  $('#menu').addEventListener('keydown', ev => {
    const l = $$('#menu button'), i = l.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); l[(i + (ev.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); }
    if (ev.key === 'Escape') { const b = menuDe; cierraMenu(); b?.focus(); }
  });
  const hoja = $('#hoja');
  function abreHoja(titulo, cuerpo, clase = '') {
    if (hoja.open) hoja.close();
    hoja.className = clase;
    hoja.replaceChildren(e('header', {}, e('h1', { id: 'hoja-t', textContent: titulo }), e('button.btn', { textContent: 'Cerrar', on: { click: () => hoja.close() } })), cuerpo);
    if (M.vivo && !pausa) { ponPausa(true); hoja.addEventListener('close', () => ponPausa(false), { once: true }); }
    hoja.showModal();
  }
  hoja.addEventListener('click', ev => { if (ev.target === hoja) hoja.close(); });
  // Pide un texto. valida(texto) devuelve lo que está mal, o nada
  function pide(titulo, valor, valida, boton = 'Crear') {
    return new Promise(ok => {
      let r = null;
      const i = e('input', { value: valor, spellcheck: false, 'aria-label': titulo }), mal = e('p', { role: 'alert' });
      const f = e('form.cuerpo.campo', { on: { submit: ev => { ev.preventDefault(); const m = valida(i.value.trim()); if (m) { mal.innerHTML = md(m); return; } r = i.value.trim(); hoja.close(); } } }, i, mal, e('div', {}, e('button.btn.si', { type: 'submit', textContent: boton })));
      abreHoja(titulo, f, 'chica');
      hoja.addEventListener('close', () => ok(r), { once: true });
      i.focus(); i.select();
    });
  }
  function confirma(titulo, txt, boton, f) {
    abreHoja(titulo, e('div.cuerpo', {}, e('p', { html: md(txt) }), e('div.bot', {}, e('button.btn.si', { textContent: boton, on: { click: () => { hoja.close(); f(); } } }), e('button.btn', { textContent: 'Cancelar', on: { click: () => hoja.close() } }))), 'chica');
  }

  // ---------- Información: lo que hay debajo de lo último que se ha tocado ----------
  function info(t, que, nota, mas) {
    const c = $('#info');
    c.replaceChildren(e('h4', { textContent: t }), e('p', { html: md(que) }), ...(mas ? [mas] : []));
    if (nota && N.NOTAS[nota]) c.append(e('button.lnk', { textContent: `Ver «${N.NOTAS[nota].t}» en el cuaderno`, on: { click: () => abreCuaderno(nota) } }));
    c.scrollTop = 0;
  }
  const infoDe = k => { const i = N.INFO[k]; if (i) info(i.t, i.que, i.nota); };
  function infoPalabra(w, linea) {
    const er = M.errores.find(x => x.archivo === abierto && x.line === linea);
    if (er && !(abierto in buf)) return infoError(er);
    if (!w) return;
    const x = N.PALABRAS[w], T = '[\\p{L}_][\\p{L}\\p{N}_]*(?:\\[\\])?', src = ed.valor();
    if (x && !(w.length === 1 && /\p{L}/u.test(w) && !new RegExp(`\\.${w}\\b|int ${w}\\b`).test(src))) return info(w, x.que, x.nota);
    if (/^\d/.test(w)) return info(w, /^\d+$/.test(w) && !new RegExp(`${w}(\\.\\d|f)`).test(src) ? 'Un número entero: un int.' : 'Un número. Con decimales o con una f detrás, es un float.', 'float');
    const f = new RegExp(`\\b(${T})\\s+${w}\\s*\\(`, 'u').exec(src);
    if (f && f[1] !== 'new') return info(w, `Una función de este script. ${f[1] === 'void' ? 'No devuelve nada' : `Devuelve un ${f[1]}`}. Se ejecuta cuando alguien escribe ${w}(…).`, 'funcion');
    const v = new RegExp(`\\b(public\\s+)?(${T})\\s+${w}\\s*(=|;|,|\\)|in\\b)`, 'u').exec(src);
    if (v && !['return', 'new', 'else', 'using', 'class'].includes(v[2])) return info(w, `Una variable tuya, de tipo \`${v[2]}\`.${v[1] ? ' Es pública: se ajusta desde el Inspector.' : v[3] === ')' || v[3] === ',' ? ' Es un dato que recibe la función.' : ''}`, v[2].endsWith('[]') ? 'array' : v[1] ? 'public' : 'variable');
    if (new RegExp(`class\\s+${w}\\b`, 'u').test(src)) return info(w, 'El nombre de este script. Tiene que ser igual que el del archivo.', 'script');
    if (/^[\p{L}_]/u.test(w)) info(w, new RegExp(`"[^"\\n]*\\b${w}\\b[^"\\n]*"`, 'u').test(src) ? 'Es parte de un texto entre comillas, o un nombre que no conozco.' : 'No conozco este nombre. ¿Está bien escrito? Las mayúsculas cuentan.', 'variable');
  }
  const infoError = x => info(`${x.code} · línea ${x.line}`, x.es, x.nota, e('p', {}, e('code', { textContent: x.msg })));

  // ---------- Cube ----------
  let ultimaTecla = 0, quitaGlobo = 0;
  function habla(cuando, intentos = 0) {
    const l = GUION[cuando], n = pr.dichas[cuando] || 0;
    if (!aj.cube || !l || n >= l.length) return;
    if (Date.now() - ultimaTecla < 1500 && intentos < 6) { setTimeout(() => habla(cuando, intentos + 1), 1000); return; }
    pr.dichas[cuando] = n + 1; guardaPr();
    const g = $('#globo');
    g.innerHTML = md(l[n]); g.hidden = false; sucio = true;
    clearTimeout(quitaGlobo);
    quitaGlobo = setTimeout(() => { g.hidden = true; }, 3500 + l[n].length * 55);
    escribe({ nivel: 'cube', txt: '[Cube] ' + l[n].replace(/`/g, '') });
  }
  function colocaGlobo(l) {
    const g = $('#globo');
    if (g.hidden || !vista) return;
    const c = l.find(x => x.nombre === 'Cube') || l.find(x => x.malla === 'cube'), a = $('#lienzo'), w = g.offsetWidth, h = g.offsetHeight;
    const p = c ? vista.pantalla({ x: c.p.x, y: c.p.y + .7 * c.s.y, z: c.p.z }) : { x: 40, y: a.clientHeight / 2 };
    const x = Math.max(6, Math.min(a.clientWidth - w - 6, p.x - 30)), y = Math.max(6, Math.min(a.clientHeight - h - 14, p.y - h - 12));
    g.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    g.style.setProperty('--pico', Math.max(10, Math.min(w - 24, p.x - x - 7)) + 'px');
  }

  // ---------- Console ----------
  let pintaC = 0;
  function escribe(l) {
    consola.push(l);
    if (consola.length > 999) consola.splice(0, consola.length - 999);
    if (l.nivel !== 'cube' || !$('#estado').textContent) { const s = $('#estado'); s.textContent = l.txt.split('\n')[0]; s.className = l.nivel; }
    pintaC ||= setTimeout(() => { pintaC = 0; pintaConsola(); }, 120);
  }
  function delMotor(l) {
    escribe(l);
    if (l.nivel !== 'error' || !l.tipo) return;
    anotaError(l.tipo, { msg: l.txt, es: l.es, nota: l.nota, archivo: l.archivo, linea: l.linea });
    if (l.tipo === 'BucleSinFin') { halla('bucle'); setTimeout(() => { if (M.vivo) stop(); avisa('Un bucle no terminaba nunca y lo he parado. En Unity, el programa se habría quedado colgado.'); }); }
  }
  function pintaConsola() {
    const p = $('#p-console'), errs = consola.filter(l => l.nivel === 'error').length, b = $('#dt-console b');
    if (b) b.textContent = errs ? (errs > 99 ? '99+' : errs) : '';
    if (p.hidden) return;
    let l = consola;
    if (colapsa) { const m = new Map(); for (const x of l) { const k = x.nivel + x.txt + x.linea; m.has(k) ? m.get(k).n++ : m.set(k, { ...x, n: 1 }); } l = [...m.values()]; }
    let c = $('.logs', p);
    if (!c) {
      p.replaceChildren(e('div.barra', {}, e('button.btn', { textContent: 'Clear', on: { click: () => { consola = consola.filter(x => x.comp); pintaConsola(); } } }), e('button.btn', { textContent: 'Collapse', 'aria-pressed': 'false', on: { click: ev => { colapsa = !colapsa; ev.target.setAttribute('aria-pressed', colapsa); pintaConsola(); } } }), e('span')), c = e('div.logs'));
    }
    $('.barra span', p).textContent = `${l.length} ${l.length === 1 ? 'mensaje' : 'mensajes'}`;
    const abajo = c.scrollHeight - c.scrollTop - c.clientHeight < 40;
    c.replaceChildren(...l.slice(-250).map(x => e('button.log.' + x.nivel, { on: { click: () => tocaLog(x) } }, e('span', {}, x.txt, x.es ? e('small', { html: md(x.es) }) : null), e('em', { textContent: x.n > 1 ? '×' + x.n : x.linea ? `${(x.archivo || '').replace('.cs', '')}:${x.linea}` : '' }))));
    if (abajo) c.scrollTop = c.scrollHeight;
  }
  function tocaLog(x) {
    if (x.nivel === 'cube') return info('Cube', 'Lo ha dicho Cube, no Unity. Si prefieres que no comente nada, está en el menú ⋯: «Cube, silencio».');
    if (x.go && obj(x.go)) selecciona(x.go);
    if (x.comp) infoError(x.x); else info(x.quien ? `${x.quien} · línea ${x.linea}` : 'Console', x.es || `Este mensaje lo ha escrito ${x.archivo ? `la línea ${x.linea} de ${x.archivo}` : 'el simulador'}.`, x.nota || 'debuglog');
    if (x.archivo && x.archivo in P.archivos) { abreScript(x.archivo); ed.va(x.linea || 1); }
  }

  // ---------- Compilar y guardar ----------
  let guardando = 0;
  function persiste() {
    clearTimeout(guardando);
    guardando = setTimeout(() => { if (pr.modo === 'historia') graba('proyecto', P); if (pr.modo === 'libre') graba('libre', P); graba('borrador', buf); }, 300);
  }
  function recompila(avisaErr) {
    const habia = M.errores.length;
    M.compila();
    M.errores.forEach(x => { x.nota ||= x.code === 'CS1002' ? 'puntoycoma' : 'leererror'; });
    consola = consola.filter(l => !l.comp);
    for (const x of M.avisos) escribe({ nivel: 'aviso', comp: true, x, txt: `${x.archivo}(${x.line},${x.col}): ${x.msg}`, es: x.es, archivo: x.archivo, linea: x.line });
    for (const x of M.errores) escribe({ nivel: 'error', comp: true, x, txt: `${x.archivo}(${x.line},${x.col}): error ${x.code}: ${x.msg}`, es: x.es, archivo: x.archivo, linea: x.line });
    if (!M.errores.length) { Object.values(nt.err).forEach(x => { if (x.comp) x.ok = true; }); if (habia) { $('#estado').textContent = 'Compila sin errores'; $('#estado').className = ''; if (avisaErr) habla('arreglado'); } }
    pintaPie(); pintaTabs(); pintaConsola(); pintaFicha();
    ed && ed.errores(abierto in buf ? [] : M.errores.filter(x => x.archivo === abierto));
  }
  function guarda() {
    const habia = Object.keys(buf).length;
    if (M.vivo && habia) { stop(); avisa('He parado el juego para compilar. En Unity, guardar durante el Play lo recompila sobre la marcha y suele dar problemas.'); }
    for (const a in buf) if (a in P.archivos) P.archivos[a] = buf[a];
    buf = {};
    if (habia) ui.play = 0;
    recompila(true);
    if (M.errores.length) {
      const x = M.errores[0];
      anotaError(x.code, { msg: x.msg, es: x.es, nota: x.nota, archivo: x.archivo, linea: x.line, fila: (P.archivos[x.archivo].split('\n')[x.line - 1] || '').trim(), comp: true });
      habla('error');
      if (x.archivo === abierto) ed.asoma(x.line);
    }
    persiste(); intento = true; comprueba();
  }

  // ---------- Play ----------
  function play() {
    if (M.vivo) return stop();
    if (Object.keys(buf).length) return avisa(`Hay cambios sin guardar en ${Object.keys(buf).join(', ')}. Unity solo ejecuta lo guardado.`, [['Guardar y Play', () => { guarda(); if (M.ok) play(); }]]);
    if (!M.ok) {
      const x = M.errores[0];
      avisa('All compiler errors have to be fixed before you can enter playmode! Con un error en el código, Unity no deja entrar en Play.', [['Ver el error', () => { abreScript(x.archivo); ed.va(x.line, x.col); infoError(x); }]]);
      return;
    }
    consola = consola.filter(l => l.comp);
    pausa = false; rastro = []; falloEnPlay = false; hechoR = {};
    M.play();
    ui.play = 1; ui.fps ||= new Set(); ui.fps.add(aj.fps);
    ponTraza(); tic(0);
    antesPlay = pestana; ponPestana('game');
    if (MOVIL.matches) zona('vista');
    document.body.classList.add('play');
    botones(); pintaArbol(); pintaFicha(); pintaConsola();
    if (!M.vivo) return;
    $('#lienzo').focus({ preventScroll: true });
    habla((pr.dichas.stop || 0) ? 'otroPlay' : 'play');
    if (P.objetos.some(o => o.comp.some(c => !c.on)) && obj(sel)?.comp.some(c => !c.on)) halla('mudo');
    comprueba();
  }
  function stop(callado) {
    if (!M.vivo) return;
    M.stop(); pausa = false;
    ui.stop = 1; if (ui.tocaPlay) ui.stopTrasTocar = 1;
    if (!falloEnPlay) Object.values(nt.err).forEach(x => { if (!x.comp) x.ok = true; });
    document.body.classList.remove('play');
    rastro = []; ed.sigue(null); ponPestana(antesPlay);
    botones(); pintaArbol(); pintaFicha(); pintaPie(); pintaTactil();
    sucio = true;
    if (!callado) { habla('stop'); intento = true; comprueba(); }
  }
  function ponPausa(v) { if (!M.vivo) return; pausa = v; ponTraza(); if (!v && !lento) ed.sigue(null); botones(); }
  function paso() {
    if (!M.vivo) return avisa('Step avanza un fotograma del juego en marcha. Primero, Play.');
    if (!pausa) ponPausa(true);
    ui.step = (ui.step || 0) + 1;
    tic(1 / aj.fps); comprueba();
  }
  const ponTraza = () => { M.traza = (lento || pausa) && aj.ayudas ? [] : null; };
  function botones() {
    const p = $('#play');
    p.setAttribute('aria-pressed', M.vivo); p.setAttribute('aria-label', M.vivo ? 'Stop' : 'Play');
    $('#pause').setAttribute('aria-pressed', pausa); $('#lento').setAttribute('aria-pressed', lento); $('#ayudas').setAttribute('aria-pressed', aj.ayudas);
    $$('#fps button').forEach(b => b.setAttribute('aria-pressed', +b.textContent === aj.fps));
    $('#t-scene').setAttribute('aria-selected', pestana === 'scene'); $('#t-game').setAttribute('aria-selected', pestana === 'game');
    $$('#herr button').forEach(b => b.setAttribute('aria-pressed', b.dataset.h === herr));
    $('#herr').hidden = pestana !== 'scene' || !puede('inspector');
  }
  function ponPestana(p) { pestana = p; if (M.vivo && p === 'scene') ui.sceneEnPlay = 1; botones(); pintaTactil(); sucio = true; }

  let rastro = [], flecha = null, falloEnPlay = false, hechoR = {}, idTraza = null, antP = null;
  const seguido = () => { const g = go(sel); return g && g.dibuja ? g : M.gos.find(x => x.nombre === 'Cube') || M.gos.find(x => x.dibuja && x.comps.length); };
  function tic(dt) {
    const n = consola.length, g0 = seguido(), p0 = g0 && U.mundoP(g0);
    M.deTraza = I => I.archivo === abierto && I.go.id === idTraza;
    idTraza = (go(sel)?.comps.some(I => I.archivo === abierto) ? sel : M.gos.find(x => x.comps.some(I => I.archivo === abierto))?.id) ?? null;
    M.tick(dt);
    if (consola.slice(n).some(l => l.nivel === 'error')) falloEnPlay = true;
    if (!M.vivo) return;
    const g = seguido();
    if (g) {
      const p = U.mundoP(g), d = p0 && g === g0 ? { x: p.x - p0.x, y: p.y - p0.y, z: p.z - p0.z } : null, v = d && dt ? Math.hypot(d.x, d.y, d.z) / dt : 0;
      flecha = v > .05 && v < 500 ? { p, v: { x: d.x / dt, y: d.y / dt, z: d.z / dt } } : null;
      if (M.fotograma % 6 === 0 && (!antP || Math.hypot(p.x - antP.x, p.y - antP.y, p.z - antP.z) > .01)) { rastro.push({ malla: g.malla, p: U.V(p.x, p.y, p.z), q: { ...U.mundoQ(g) }, s: { ...g.s } }); antP = p; if (rastro.length > 10) rastro.shift(); }
    }
    if (M.traza) { const m = new Map(M.traza.map(l => [l, M.valores.get(l) || ''])); ed.sigue(m); if (pausa && m.size) ed.asoma(Math.min(...m.keys())); }
    mira(g);
    sucio = true;
  }
  // Cosas que han pasado en la partida: las usan algunos pasos y los hallazgos
  function mira() {
    const cu = M.gos.find(x => x.nombre === 'Cube');
    if (!cu) return;
    const p = U.mundoP(cu), una = (k, f) => { if (!hechoR[k]) { hechoR[k] = 1; f(); } };
    if (Math.abs(p.x) > 9 || Math.abs(p.z) > 6) una('fuera', () => { ui.lejos = 1; comprueba(); });
    if (Math.hypot(p.x, p.y, p.z) > 200) una('lejos', () => halla('lejos'));
    if (p.y < -2) una('abajo', () => halla('abajo'));
    if (Math.max(cu.s.x, cu.s.y, cu.s.z) >= 4) una('gigante', () => halla('gigante'));
    if (M.teclas.puestas.size && M.gos.filter(x => x.comps.some(I => I.archivo === 'Protagonista.cs')).length > 1) una('gemelos', () => halla('gemelos'));
    const l = M.gos.filter(x => /^Moneda/.test(x.nombre)), s = M.gos.find(x => x.nombre === 'Salida');
    if (l.length && s && l.every(x => !x.activo)) { const q = U.mundoP(s); if (Math.hypot(p.x - q.x, p.z - q.z) < 1.2) una('ganado', () => { ui.ganado = 1; habla('ganado'); comprueba(); }); }
    if (s) { const v = cu.antP; if (v && Math.hypot(v.x - p.x, v.z - p.z) > 1.5 && M.teclas.puestas.size && !M.teclas.puestas.has('KeyR')) habla('choque'); cu.antP = p; }
  }

  // ---------- Bucle de dibujo ----------
  let ant = 0, acum = 0, dormido = false, refresca = 0;
  function bucle(t) {
    if (dormido) return;
    requestAnimationFrame(bucle);
    const dr = Math.min(.1, (t - ant) / 1000); ant = t;
    if (M.vivo && !pausa) {
      const dt = 1 / aj.fps;
      acum += dr;
      if (lento) { if (acum > .17) { acum = 0; tic(dt); } } else for (let n = 0; acum >= dt - 1e-6 && n < 30 && M.vivo; n++) { acum -= dt; tic(dt); }
    }
    if (M.vivo && t - refresca > 110) { refresca = t; vivos.forEach(f => f()); pilotos(); offArbol(); }
    if (!sucio || !vista) return;
    sucio = false;
    const l = M.escena(), ok = vista.dibuja(l, { modo: pestana, sel, herr, siluetas: M.vivo && aj.ayudas ? rastro : null, flecha: M.vivo && aj.ayudas ? flecha : null });
    $('#sin').hidden = ok; if (!ok) $('#sin').textContent = 'No hay ninguna cámara activa, así que Game no tiene nada que enseñar.';
    colocaGlobo(l);
  }

  // ---------- Cambios en la escena ----------
  let claveDes = '', horaDes = 0;
  function antesDe(clave = '') {
    if (M.vivo) return;
    const h = Date.now();
    if (clave && clave === claveDes && h - horaDes < 900) { horaDes = h; return; }
    claveDes = clave; horaDes = h;
    deshacer.push(JSON.stringify(P.objetos)); if (deshacer.length > 50) deshacer.shift();
  }
  function deshaz() { if (M.vivo || !deshacer.length) return; P.objetos = JSON.parse(deshacer.pop()); claveDes = ''; if (!obj(sel)) sel = null; tocado(); pintaArbol(); pintaFicha(); }
  function tocado() {
    sucio = true; intento = true;
    if (M.vivo) ui.tocaPlay = 1; else persiste();
    const cu = P.objetos.find(o => o.nombre === 'Cube'), ca = P.objetos.find(o => o.malla === 'camera');
    if (cu && !M.vivo) { if (Math.max(...cu.esc) >= 4) halla('gigante'); if (cu.color !== '#c8c8c8' && enHistoria() && pr.cap === 0) habla('color'); if (!cu.activo) halla('apagado'); }
    if (P.objetos.some(o => o.padre && obj(o.padre)?.nombre === 'Cube' && !M.vivo)) halla('sombrero');
    if (ca && !M.vivo && (ca.pos.join() !== '0,8.5,-9' || ca.rot.join() !== '45,0,0')) halla('camara');
    comprueba();
  }
  const enPlayNo = () => { if (M.vivo) avisa('Para cambiar la lista de objetos, primero para el juego: lo que se hace en Play se pierde.'); return M.vivo; };
  function creaObj(nombre, malla) {
    if (enPlayNo()) return;
    antesDe();
    const o = U.objeto(U.nuevoId(P), U.nombreLibre(P, nombre), malla, malla ? { pos: [0, malla === 'plane' ? 0 : malla === 'cylinder' ? 1 : .5, 0] } : {});
    P.objetos.push(o); selecciona(o.id); pintaArbol(); tocado();
  }
  function duplica() {
    const o = obj(sel); if (!o || enPlayNo()) return;
    antesDe();
    const copia = (x, padre, n) => { const c = U.clona(x); c.id = U.nuevoId(P); c.padre = padre; if (n) c.nombre = U.nombreLibre(P, x.nombre); P.objetos.push(c); P.objetos.filter(y => y.padre === x.id && y.id !== c.id).forEach(y => copia(y, c.id)); return c; };
    const c = copia(o, o.padre, true);
    selecciona(c.id); pintaArbol(); tocado();
  }
  function borra() {
    const o = obj(sel); if (!o || enPlayNo()) return;
    antesDe();
    const van = new Set([o.id]); let n; do { n = van.size; P.objetos.forEach(x => { if (van.has(x.padre)) van.add(x.id); }); } while (van.size > n);
    P.objetos = P.objetos.filter(x => !van.has(x.id));
    const limpia = v => Array.isArray(v) ? v.map(limpia) : v && van.has(v.ref) ? null : v;
    P.objetos.forEach(x => x.comp.forEach(c => { for (const k in c.val) c.val[k] = limpia(c.val[k]); }));
    sel = null; pintaArbol(); pintaFicha(); tocado();
    avisa(`Has eliminado ${o.nombre}.`, [['Deshacer', deshaz]]);
  }
  // Al cambiar de padre, el objeto se queda donde estaba, como en Unity
  function emparenta(id, padre) {
    const o = obj(id);
    if (!o || o.padre === padre || id === padre || enPlayNo()) return;
    for (let k = obj(padre); k; k = obj(k.padre)) if (k.id === id) return avisa('Un objeto no puede ser hijo de su propio hijo.');
    antesDe();
    const g = U.enEscena(P).find(x => x.id === id), p = U.mundoP(g), q = U.mundoQ(g), s = U.mundoS(g);
    o.padre = padre;
    const h = U.enEscena(P).find(x => x.id === id), pq = h.padre ? U.mundoQ(h.padre) : { x: 0, y: 0, z: 0, w: 1 }, ps = h.padre ? U.mundoS(h.padre) : { x: 1, y: 1, z: 1 };
    U.ponP(h, p);
    const r = U.aEuler(U.qpor(U.qinv(pq), q)), red = v => +v.toFixed(3);
    o.pos = [h.p.x, h.p.y, h.p.z].map(red); o.rot = [r.x, r.y, r.z].map(red); o.esc = [s.x / (ps.x || 1), s.y / (ps.y || 1), s.z / (ps.z || 1)].map(red);
    pintaArbol(); pintaFicha(); tocado();
  }
  function ponScript(id, script) {
    const o = obj(id); if (!o || enPlayNo()) return;
    if (o.comp.some(c => c.script === script)) return avisa(`${o.nombre} ya tiene ${script}.`);
    if (!M.ok && !M.clases[script]) avisa('El script tiene errores: hasta que los arregles, Unity no deja ponerlo. Aquí lo pongo, pero no funcionará todavía.');
    antesDe(); const c = { script, on: true, val: {} }; o.comp.push(c); M.pone(c);
    selecciona(id); tocado();
  }
  let base = null;
  function arrastraAsa(i, n, fase) {
    const o = obj(sel), g = go(sel), red = v => +v.toFixed(3);
    if (!o) return;
    if (fase === 'ini') { antesDe(); base = { pos: [...o.pos], rot: [...o.rot], esc: [...o.esc], p: g && U.mundoP(g), q: g && g.q, s: g && g.s }; return; }
    if (fase === 'mueve' && base) {
      const ejes = ['x', 'y', 'z'], d = U.V(i === 0 ? n : 0, i === 1 ? n : 0, i === 2 ? n : 0);
      if (herr === 'mover') {
        if (g) U.ponP(g, U.suma(base.p, d));
        else { o.pos = [...base.pos]; const h = U.enEscena(P).find(x => x.id === sel); U.ponP(h, U.suma(U.mundoP(h), d)); o.pos = [h.p.x, h.p.y, h.p.z].map(red); }
      } else if (herr === 'rotar') {
        const q = U.qpor(g ? base.q : U.euler(...base.rot), U.eje(+(i === 0), +(i === 1), +(i === 2), n));
        if (g) g.q = U.qnorm(q); else { const r = U.aEuler(q); o.rot = [r.x, r.y, r.z].map(red); }
      } else if (g) g.s = { ...base.s, [ejes[i]]: base.s[ejes[i]] * (1 + n) }; else { o.esc = [...base.esc]; o.esc[i] = red(base.esc[i] * (1 + n)); }
      vivos.forEach(f => f()); sucio = true;
    }
    if (fase === 'fin') { base = null; tocado(); }
  }

  // ---------- Hierarchy ----------
  function selecciona(id) {
    sel = id; sucio = true;
    const o = obj(id);
    if (o) { ui.sel = o.nombre; habla({ camera: 'selCamara', light: 'selLuz', plane: 'selSuelo' }[o.malla]); }
    pintaArbol(); pintaFicha(); comprueba();
  }
  function pintaArbol() {
    const a = $('#arbol'), foco = document.activeElement?.dataset?.id;
    const rama = (padre, n) => P.objetos.filter(o => (o.padre || null) === padre).flatMap(o => {
      const b = e('button.nodo', { role: 'treeitem', 'aria-selected': String(o.id === sel), 'aria-level': n + 1, 'data-id': o.id, draggable: true, title: o.nombre, on: {
        click: () => { selecciona(o.id); info(o.nombre, `${{ camera: 'La cámara: lo que ve es lo que sale en Game.', light: 'La luz de la escena.', cube: 'Un GameObject con forma de cubo.', plane: 'Un plano: el suelo.', cylinder: 'Un cilindro.', sphere: 'Una esfera.' }[o.malla] || 'Un objeto vacío: no se ve, pero puede llevar scripts.'}${o.comp.length ? ` Lleva ${o.comp.map(c => c.script).join(' y ')}.` : ''}`, 'gameobject'); },
        dblclick: () => renombra(o.id),
        dragstart: ev => { ev.dataTransfer.setData('text/plain', 'go:' + o.id); ev.dataTransfer.effectAllowed = 'all'; } } }, e('span', { textContent: o.nombre }));
      b.style.setProperty('--n', n); if (o.malla && !['camera', 'light'].includes(o.malla)) b.style.setProperty('--c', o.color);
      sueltaEn(b, d => { if (d.go) emparenta(d.go, o.id); if (d.script) ponScript(o.id, d.script); });
      return [b, ...rama(o.id, n + 1)];
    });
    a.replaceChildren(...rama(null, 0));
    if (foco) $(`[data-id="${foco}"]`, a)?.focus({ preventScroll: true });
    offArbol();
  }
  const offArbol = () => $$('#arbol .nodo').forEach(b => { const o = go(+b.dataset.id), p = obj(+b.dataset.id); b.classList.toggle('off', !(M.vivo ? o && U.activo(o) : p && p.activo)); });
  function renombra(id) {
    const b = $(`[data-id="${id}"]`, $('#arbol')), o = obj(id);
    if (!b || !o || enPlayNo()) return;
    let ya = false;
    const i = e('input', { value: o.nombre, 'aria-label': 'Nombre' }), fin = v => { if (ya) return; ya = true; if (v && i.value.trim()) { antesDe(); o.nombre = i.value.trim().slice(0, 60); tocado(); } pintaArbol(); pintaFicha(); };
    i.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false); });
    i.addEventListener('blur', () => fin(true));
    const f = e('div.nodo', { style: b.style.cssText }, i);
    b.replaceWith(f); i.focus(); i.select();
  }
  function sueltaEn(el, f) {
    const es = ev => ev.dataTransfer.types.includes('text/plain');
    el.addEventListener('dragover', ev => { if (es(ev)) { ev.preventDefault(); ev.stopPropagation(); el.classList.add('suelta'); } });
    el.addEventListener('dragleave', () => el.classList.remove('suelta'));
    el.addEventListener('drop', ev => { ev.preventDefault(); ev.stopPropagation(); el.classList.remove('suelta'); const d = ev.dataTransfer.getData('text/plain'); if (d.startsWith('go:')) f({ go: +d.slice(3) }); if (d.startsWith('cs:')) f({ script: d.slice(3) }); });
  }

  // ---------- Inspector ----------
  let vivos = [];
  function pintaFicha() {
    const c = $('#ficha'), o = obj(sel), y = c.scrollTop;
    vivos = [];
    if (!o) { c.replaceChildren(e('p.nota-i', { textContent: 'Selecciona un objeto en la Hierarchy o en la escena.' })); return; }
    const g = () => go(o.id), H = [];
    const cambia = (clave, f) => { antesDe(clave + o.id); f(); vivos.forEach(x => x()); tocado(); };
    const caja = (el, leeV, ponV, ev = 'change') => { const pinta = () => { if (document.activeElement !== el || el.type === 'checkbox') { const v = leeV(); if (el.type === 'checkbox') el.checked = v; else if (el.value !== String(v)) el.value = v; } }; pinta(); vivos.push(pinta); el.addEventListener(ev, () => ponV(el.type === 'checkbox' ? el.checked : el.value)); return el; };
    // Un número que también se cambia arrastrando su nombre
    const numero = (leeV, ponV, asa, et, entero) => {
      const i = caja(e('input', { inputMode: 'decimal', 'aria-label': et, autocomplete: 'off' }), () => M.vivo ? num((+leeV()).toFixed(2)) : num(leeV()), v => { const n = parseFloat(String(v).replace(',', '.')); if (Number.isFinite(n)) ponV(entero ? Math.round(n) : n); i.value = num(leeV()); });
      i.addEventListener('keydown', ev => { if (ev.key === 'Enter') i.blur(); if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); ponV(+(leeV() + (ev.key === 'ArrowUp' ? 1 : -1) * (entero ? 1 : ev.shiftKey ? 1 : .1)).toFixed(3)); i.value = num(leeV()); } });
      i.addEventListener('focus', () => i.select());
      asa.classList.add('arr');
      asa.addEventListener('pointerdown', ev => {
        ev.preventDefault(); asa.setPointerCapture(ev.pointerId);
        const x0 = ev.clientX, v0 = leeV();
        const mv = m => { const d = m.clientX - x0; if (Math.abs(d) > 2) ponV(entero ? Math.round(v0 + d / 12) : +(v0 + d * (Math.abs(v0) > 40 ? .5 : .03)).toFixed(2)); };
        asa.addEventListener('pointermove', mv);
        asa.addEventListener('lostpointercapture', () => asa.removeEventListener('pointermove', mv), { once: true });
      });
      return i;
    };
    const fila = (et, k, ...hijos) => e('div.cam', { 'data-info': k }, e('span', { textContent: et, title: et }), ...hijos);
    const tres = (et, k, leeV, ponV) => fila(et, k, e('div.v3', {}, ['X', 'Y', 'Z'].map((n, i) => { const b = e('b', { textContent: n }); return e('span', {}, b, numero(() => leeV()[i], v => cambia(k + i, () => { const a = [...leeV()]; a[i] = v; ponV(a); }), b, `${et} ${n}`)); })));
    const v3 = v => [v.x, v.y, v.z];

    H.push(e('div.ficha-c', {},
      e('div', { style: 'display:flex;gap:8px;align-items:center', 'data-info': 'activo' }, caja(e('input', { type: 'checkbox', 'aria-label': 'Activo' }), () => g() ? g().activo : o.activo, v => cambia('act', () => { if (g()) g().activo = v; else o.activo = v; offArbol(); })),
        caja(e('input', { 'aria-label': 'Nombre del objeto', maxLength: 60, spellcheck: false }), () => g() ? g().nombre : o.nombre, v => { if (v.trim()) cambia('nom', () => { if (g()) g().nombre = v; else { o.nombre = v; pintaArbol(); } }); })),
      e('div.cam', { style: 'padding:0', 'data-info': 'tag' }, e('span', { textContent: 'Tag' }), caja(e('input', { 'aria-label': 'Tag', maxLength: 30, spellcheck: false }), () => g() ? g().tag : o.tag, v => cambia('tag', () => { if (g()) g().tag = v; else o.tag = v || 'Untagged'; }))),
      P.objetos.length > 1 && o.malla !== 'camera' && MOVIL.matches ? e('div.cam', { style: 'padding:0' }, e('span', { textContent: 'Padre' }), (() => { const s = e('select', { 'aria-label': 'Padre', on: { change: () => emparenta(o.id, +s.value || null) } }, e('option', { value: '', textContent: 'Ninguno' }), P.objetos.filter(x => x !== o).map(x => e('option', { value: x.id, textContent: x.nombre, selected: x.id === o.padre }))); return s; })()) : null));

    H.push(e('div.cmp', {}, e('header', { 'data-info': 'transform', textContent: 'Transform' }),
      tres('Position', 'position', () => g() ? v3(g().p) : o.pos, a => { if (g()) g().p = U.V(...a); else o.pos = a; }),
      tres('Rotation', 'rotation', () => g() ? v3(U.aEuler(g().q)) : o.rot, a => { if (g()) g().q = U.euler(...a); else o.rot = a; }),
      tres('Scale', 'scale', () => g() ? v3(g().s) : o.esc, a => { if (g()) g().s = U.V(...a); else o.esc = a; })));
    if (o.malla === 'camera') H.push(e('div.cmp', {}, e('header', { 'data-info': 'camera', textContent: 'Camera' }), e('p.nota', { textContent: 'Muévela y mira la pestaña Game.' })));
    else if (o.malla === 'light') H.push(e('div.cmp', {}, e('header', { 'data-info': 'light', textContent: 'Light' }), e('p.nota', { textContent: 'Direccional. Cambia su Rotation y mira las sombras.' })));
    else if (o.malla) H.push(e('div.cmp', {}, e('header', { 'data-info': 'renderer', textContent: 'Mesh Renderer' }), fila('Color', 'renderer', caja(e('input', { type: 'color', 'aria-label': 'Color' }), () => g() ? U.aHex(g().color) : o.color, v => cambia('col', () => { if (g()) g().color = U.deHex(v); else { o.color = v; $(`#arbol [data-id="${o.id}"]`)?.style.setProperty('--c', v); } }), 'input'))));

    for (const k of o.comp) {
      const cl = M.clases[k.script], I = () => g()?.comps.find(x => x.c === k), b = e('button', { textContent: '⋮', 'aria-label': `Opciones de ${k.script}` });
      b.addEventListener('click', () => menu(b, [
        ['Reset', () => { if (enPlayNo()) return; antesDe(); M.reset(k); pintaFicha(); tocado(); }],
        ['Remove Component', () => { if (enPlayNo()) return; antesDe(); o.comp.splice(o.comp.indexOf(k), 1); pintaFicha(); tocado(); }],
        ['Edit Script', () => abreScript(k.script + '.cs')]]));
      const s = e('div.cmp', {}, e('header', { 'data-info': 'componente' }, caja(e('input', { type: 'checkbox', 'aria-label': `${k.script} activado` }), () => I() ? I().on : k.on, v => cambia('on' + k.script, () => { if (I()) I().on = v; else k.on = v; })), `${bonito(k.script)} (Script)`, b));
      if (!cl) s.append(e('p.nota', { textContent: 'El script tiene errores. Sus variables aparecerán cuando compile.' }));
      else for (const f of cl.campos.filter(U.seVe)) {
        const et = bonito(f.nombre), T = f.t.replace('[]', ''), esRef = U.esRefT(T);
        const aId = v => v ? ('ref' in v ? v.ref : (v.go || v).id) : null;
        const leeC = () => I() ? I().f[f.nombre] : k.val[f.nombre], ponC = v => { if (I()) I().f[f.nombre] = M.real(v, f.t); else k.val[f.nombre] = v; };
        const control = (l, p, t, clave) => {
          if (esRef) {
            const cand = P.objetos.filter(x => !/Renderer/.test(t) || (x.malla && !['camera', 'light'].includes(x.malla)));
            const x = e('select', { 'aria-label': t }, e('option', { value: '', textContent: `None (${t})` }), cand.map(q => e('option', { value: q.id, textContent: q.nombre })));
            const pon = id => cambia(clave, () => p(id ? { ref: id } : null));
            caja(x, () => aId(l()) ?? '', v => pon(+v)); const marca = () => x.classList.toggle('vacia', !aId(l())); marca(); vivos.push(marca);
            sueltaEn(x, d => { if (d.go && cand.some(q => q.id === d.go)) { x.blur(); pon(d.go); } });
            return x;
          }
          if (t === 'bool') return caja(e('input', { type: 'checkbox' }), l, v => cambia(clave, () => p(v)));
          if (t === 'string') return caja(e('input', { spellcheck: false }), l, v => cambia(clave, () => p(v)));
          if (t === 'Color') return caja(e('input', { type: 'color' }), () => U.aHex(l()), v => cambia(clave, () => p({ ...U.deHex(v), a: 1 })), 'input');
          if (t === 'KeyCode') return caja(e('select', {}, Object.entries(U.api.tipos.KeyCode.est).map(([n, v]) => e('option', { value: v.v, textContent: n }))), l, v => cambia(clave, () => p(v)));
          return null;
        };
        if (f.t.endsWith('[]')) {
          const n = e('span', { textContent: et, title: et }), l = leeC() || [];
          const vacio = () => esRef ? null : { int: 0, float: 0, bool: false, string: '', Vector3: { x: 0, y: 0, z: 0 }, Color: { r: 1, g: 1, b: 1, a: 1 }, KeyCode: 'None' }[T];
          const tam = numero(() => (leeC() || []).length, v => { if (enPlayNo()) return; cambia(f.nombre, () => { const a = [...(k.val[f.nombre] || [])]; v = Math.max(0, Math.min(100, v)); while (a.length < v) a.push(vacio()); a.length = v; k.val[f.nombre] = a; }); setTimeout(pintaFicha); }, n, `Tamaño de ${et}`, true);
          const caj = e('div.cam', { 'data-info': 'lista' }, n, tam);
          // Al soltar un objeto encima se añade al final, como en Unity
          if (esRef) sueltaEn(caj, d => { if (d.go && !enPlayNo()) { cambia(f.nombre, () => { k.val[f.nombre] = [...(k.val[f.nombre] || []), { ref: d.go }]; }); pintaFicha(); } });
          s.append(caj);
          l.forEach((_, i) => {
            const li = () => (leeC() || [])[i] ?? vacio(), pi = v => { if (I()) I().f[f.nombre][i] = M.real(v, T); else k.val[f.nombre][i] = v; }, en = e('span', { textContent: `Element ${i}` });
            s.append(e('div.cam', { 'data-info': esRef ? 'referencia' : 'lista' }, en, T === 'int' || T === 'float' ? numero(li, v => cambia(f.nombre + i, () => pi(v)), en, `Element ${i}`, T === 'int') : T === 'Vector3' ? e('div.v3', {}, ['x', 'y', 'z'].map(q => { const b = e('b', { textContent: q.toUpperCase() }); return e('span', {}, b, numero(() => li()[q], v => cambia(f.nombre + i + q, () => pi({ ...li(), [q]: v })), b, q)); })) : control(li, pi, T, f.nombre + i)));
          });
        } else if (T === 'Vector3') s.append(tres(et, 'campo', () => v3(leeC()), a => ponC({ x: a[0], y: a[1], z: a[2] })));
        else if (T === 'int' || T === 'float') { const n = e('span', { textContent: et, title: et }); s.append(e('div.cam', { 'data-info': 'campo' }, n, numero(leeC, v => cambia(f.nombre, () => ponC(v)), n, et, T === 'int'))); }
        else s.append(fila(et, esRef ? 'referencia' : 'campo', control(leeC, ponC, T, f.nombre)));
      }
      H.push(s);
    }
    const mas = e('button.btn.anade', { textContent: 'Add Component', 'data-info': 'add', on: { click: () => { const l = Object.keys(P.archivos).map(a => a.replace('.cs', '')); menu(mas, [...l.map(n => [n, () => ponScript(o.id, n)]), l.length ? '-' : null, ['Nuevo script…', async () => { const n = await nuevoScript(); if (n) ponScript(o.id, n); }]]); } } });
    if (puede('dock')) H.push(mas);
    c.replaceChildren(...H); c.scrollTop = y;
  }
  sueltaEn($('#insp'), d => { if (d.script && sel) ponScript(sel, d.script); });

  // ---------- Project y scripts ----------
  async function nuevoScript() {
    if (enPlayNo()) return null;
    const n = await pide('Nombre del script', '', v => !/^[\p{L}_][\p{L}\p{N}_]*$/u.test(v.replace(/\.cs$/, '')) ? 'Letras y números, sin espacios y sin empezar por un número. La costumbre es empezar con mayúscula: `MiScript`.' : `${v.replace(/\.cs$/, '')}.cs` in P.archivos ? 'Ya hay un script con ese nombre.' : U.api.tipos[v] ? `\`${v}\` ya es una pieza de Unity. Ponle otro nombre.` : '');
    if (!n) return null;
    const k = n.replace(/\.cs$/, '');
    P.archivos[k + '.cs'] = U.PLANTILLA(k);
    recompila(); abreScript(k + '.cs'); persiste(); intento = true; comprueba();
    return k;
  }
  function pintaProject() {
    const l = Object.keys(P.archivos);
    $('#p-project').replaceChildren(e('div.barra', {}, e('button.btn', { textContent: '+ Script', id: 'mas-script', on: { click: nuevoScript } }), e('span', { textContent: 'Assets' })),
      ...(l.length ? l.map(a => { const k = a.replace('.cs', ''), b = e('button', { textContent: a, draggable: true, title: 'Abrir, o arrastrar hasta un objeto', on: { click: () => abreScript(a), dragstart: ev => ev.dataTransfer.setData('text/plain', 'cs:' + k) } });
        return e('div.arch', {}, b, e('button', { textContent: '×', 'aria-label': `Eliminar ${a}`, on: { click: () => { if (enPlayNo()) return; const u = P.objetos.filter(o => o.comp.some(c => c.script === k)); confirma(`Eliminar ${a}`, `Se borra el script${u.length ? ` y se quita de ${u.map(o => o.nombre).join(', ')}` : ''}. No se puede deshacer.`, 'Eliminar', () => { delete P.archivos[a]; delete buf[a]; P.objetos.forEach(o => { o.comp = o.comp.filter(c => c.script !== k); }); deshacer = []; if (abierto === a) { abierto = null; ponDock('project'); } recompila(); pintaProject(); persiste(); intento = true; comprueba(); }); } } })); })
        : [e('p.nota-i', { textContent: 'Todavía no hay ningún script.' })]));
  }
  function ponDock(d) {
    dock = d;
    for (const k of ['project', 'console', 'script']) $('#p-' + k).hidden = k !== d;
    if (d === 'project') pintaProject();
    pintaTabs(); if (d === 'console') { pintaConsola(); const c = $('.logs'); if (c) c.scrollTop = c.scrollHeight; }
  }
  function abreScript(a, sinZona) {
    if (!(a in P.archivos)) return;
    const nuevo = a !== abierto; abierto = a;
    ponDock('script');
    const t = buf[a] ?? P.archivos[a];
    if (nuevo || ed.valor() !== t) ed.abre(t);
    ed.errores(a in buf ? [] : M.errores.filter(x => x.archivo === a));
    pintaPie();
    if (MOVIL.matches && !sinZona) zona('dock');
  }
  function pintaTabs() {
    const t = $('#dtabs'), tab = (id, txt, on, f, mas, k) => e('button', { role: 'tab', id, 'data-info': k, 'aria-selected': String(on), on: { click: f } }, txt, mas);
    const errs = consola.filter(l => l.nivel === 'error').length;
    t.replaceChildren(tab('dt-project', 'Project', dock === 'project', () => ponDock('project'), null, 'project'), tab('dt-console', 'Console', dock === 'console', () => ponDock('console'), e('b', { textContent: errs || '' }), 'console'),
      ...Object.keys(P.archivos).map(a => tab('', a.replace('.cs', ''), dock === 'script' && abierto === a, () => abreScript(a), a in buf ? e('i', { textContent: ' ●', title: 'Sin guardar' }) : M.errores.some(x => x.archivo === a) ? e('b', { textContent: '×' }) : null)),
      e('button.agr', { textContent: '⤢', title: 'Agrandar', 'aria-label': 'Agrandar el código', on: { click: () => agranda('dock') } }));
  }
  let pil = {};
  function pintaPie() {
    const p = $('#ed-pie'); if (!abierto) return;
    const s = abierto in buf, l = s ? [] : M.errores.filter(x => x.archivo === abierto).slice(0, 4), cl = M.clases[abierto.replace('.cs', '')];
    pil = {};
    const pl = n => pil[n] = e('button.piloto', { textContent: n, 'data-info': n.toLowerCase() });
    p.replaceChildren(e('div.linea', {}, e('button.btn' + (s ? '.si' : ''), { textContent: 'Guardar', title: 'Ctrl+S', disabled: !s, on: { click: guarda } }), aj.ayudas && cl ? ['Start', 'Update'].filter(n => cl.metodos.has(n)).map(pl) : null, s ? e('span', { textContent: 'Sin guardar', style: 'color:var(--avi)' }) : l.length ? null : e('span', { textContent: M.ok ? 'Compila' : 'Hay errores en otro script', style: 'color:var(--chassis-mute)' })),
      ...l.map((x, i) => e('div.fallo', {}, e('b', { textContent: `Línea ${x.line}. ${N.TITULOS_ERROR[x.code] || x.code}` }), i ? null : e('span', {}, ' ', e('span', { html: md(x.es) })), e('span.ing', { textContent: `${x.code}: ${x.msg}` }), e('span', { style: 'display:flex;gap:14px' }, e('button.lnk', { textContent: 'Ir a la línea', on: { click: () => ed.va(x.line, x.col) } }), x.nota ? e('button.lnk', { textContent: 'Ver en el cuaderno', on: { click: () => abreCuaderno(x.nota) } }) : null))));
    pilotos();
  }
  function pilotos() {
    if (!pil.Start && !pil.Update) return;
    const lleva = M.vivo && M.gos.some(g => U.activo(g) && g.comps.some(I => I.archivo === abierto && I.on));
    pil.Start?.classList.toggle('on', lleva && M.tiempo < .7);
    if (pil.Update) { pil.Update.classList.toggle('on', lleva && (M.fotograma % 2 === 0 || aj.fps > 60 || !lento)); pil.Update.textContent = lleva ? `Update ${M.fotograma}` : 'Update'; }
  }

  // ---------- Pasos ----------
  let espera = 0;
  function comprueba() { clearTimeout(espera); espera = setTimeout(compruebaYa, 140); }
  function compruebaYa() {
    const s = pasoActual();
    if (!s || pr.modo === 'libre') return;
    const c = K.contexto(P, ui, null, M);
    res = K.revisa(s, c);
    if (!M.ok) { const x = M.errores[0], r = res.find(q => !q.ok && q.t === 'El código compila'); if (r) r.mal = `Línea ${x.line} de ${x.archivo}: ${(N.TITULOS_ERROR[x.code] || x.msg).toLowerCase()}. Hasta arreglarlo, nada se puede probar.`; }
    const clave = enHistoria() ? `${pr.cap}.${pr.paso}` : informe.id;
    const recien = !estaHecho() && K.cumple(res);
    if (recien) {
      if (enHistoria()) { pr.hecho = true; pr.hechos[clave] = 1; } else pr.informes[clave] = 1, informe.hecho = true;
      s.dicho = typeof s.porque === 'function' ? s.porque(c) : s.porque;
      (s.notas || [s.nota]).filter(Boolean).forEach(apunta);
      guardaPr(); habla(enHistoria() ? 'paso' : 'informe');
      mirando = null;
      if (MOVIL.matches && !M.vivo) avisa('Paso completado.', [['Ver la guía', () => zona('guia')]]);
    }
    if (mirando === null) pintaGuia();
    if (recien) $('.hecho-c')?.scrollIntoView({ block: 'nearest' });
  }
  const estaHecho = () => enHistoria() ? pr.hecho : informe?.hecho;

  function entra(c, j, opt = {}) {
    const s = K.CAPITULOS[c].pasos[j], clave = `${c}.${j}`;
    let antesSrc = null;
    Object.assign(pr, { cap: c, paso: j, max: Math.max(pr.max, gi(c, j)), finCap: false });
    if (pr.prep !== clave || opt.rehace) {
      if (s.antes && M.vivo) stop(true);
      if (Object.keys(buf).length) { Object.assign(P.archivos, buf); buf = {}; }
      if (!opt.rehace) pr.previo = JSON.stringify(P);
      antesSrc = U.clona(P.archivos);
      try { if (s.antes) s.antes(P); } catch (x) { console.warn(x); }
      pr.prep = clave; pr.hecho = false;
    }
    ui = { parado: !M.vivo }; res = []; intento = false; pistas = 0; mirando = null;
    if (!M.vivo) recompila();
    situa(s);
    guardaPr(); persiste(); pintaTodo(); compruebaYa(); senala(s, true);
    if (abierto && antesSrc) { const ya = new Set((antesSrc[abierto] ?? P.archivos[abierto]).split('\n')); ed.nuevas(P.archivos[abierto].split('\n').filter(x => x.trim() && !ya.has(x))); }
    if (j === 0 && !opt.callado) habla(K.CAPITULOS[c].id);
    $('#paso').scrollTop = 0;
  }
  // Abre lo que hace falta para el paso
  function situa(s) {
    if (s.elige) { const o = P.objetos.find(x => x.nombre === s.elige); if (o) sel = o.id; }
    const a = s.abre || 'Protagonista.cs';
    if (s.abre && s.abre in P.archivos || s.mira === 'script' && a in P.archivos) abreScript(a, true);
    else if (s.mira === 'project' || s.mira === 'console') ponDock(s.mira);
    else if (abierto && !(abierto in P.archivos)) { abierto = null; ponDock('project'); } else if (abierto && ed.valor() !== (buf[abierto] ?? P.archivos[abierto])) abreScript(abierto, true);
  }
  const DONDE = { escena: ['#t-scene', 'vista'], game: ['#t-game', 'vista'], script: ['#ed', 'dock'], hierarchy: ['#hier', 'hier'], inspector: ['#insp', 'insp'], project: ['#dt-project', 'dock'], console: ['#dt-console', 'dock'], play: ['#play'], stop: ['#play'], step: ['#step'], fps: ['#fps'], nombre: ['#nombre'] };
  function senala(s, suave) {
    const [q, z] = DONDE[s.mira] || [];
    if (!q) return;
    if (z && !suave && MOVIL.matches) zona(z);
    const x = $(q); if (!x) return;
    x.classList.remove('mira'); void x.offsetWidth; x.classList.add('mira'); setTimeout(() => x.classList.remove('mira'), 3100);
  }
  function siguiente() {
    const c = K.CAPITULOS[pr.cap];
    if (pr.paso < c.pasos.length - 1) return entra(pr.cap, pr.paso + 1);
    pr.fin[pr.cap] = 1; pr.finCap = true; guardaPr(); pintaGuia(); finCapitulo();
  }
  const cuenta = (que, k) => { const s = pr.est[pr.cap] ||= { err: {}, pistas: {} }; s[que][k] = (s[que][k] || 0) + 1; guardaPr(); };

  function finCapitulo() {
    const c = K.CAPITULOS[pr.cap], s = pr.est[pr.cap] || { err: {}, pistas: {} }, sig = K.CAPITULOS[pr.cap + 1], inf = K.INFORMES.filter(i => i.tras === pr.cap + 1);
    if (M.vivo) stop(true);
    const lis = l => e('ul', {}, l.map(x => e('li', {}, x)));
    const errs = Object.keys(s.err), pis = Object.keys(s.pistas), [lec, sec] = c.seccion;
    const b = e('div.cuerpo', {}, e('div.fin', {},
      e('div', {}, e('h2', { textContent: 'Lo que te llevas' }), lis(c.llevas.map(x => e('span', { html: md(x) })))),
      e('div', {}, e('h2', { textContent: errs.length ? 'Lo que falló y ya está resuelto' : 'Errores' }), errs.length ? lis(errs.map(k => e('span', {}, e('button.lnk', { textContent: N.TITULOS_ERROR[k] || k, on: { click: () => abreCuaderno('err:' + k) } }), s.err[k] > 1 ? `, ${s.err[k]} veces` : ''))) : e('p', { textContent: 'Ningún error de código en este capítulo.', style: 'margin-top:6px' }),
        pis.length ? [e('h2', { textContent: 'Para repasar', style: 'margin-top:14px' }), lis(pis.map(j => { const p = c.pasos[j], n = (p.notas || [])[0]; return n ? e('button.lnk', { textContent: N.NOTAS[n].t, on: { click: () => abreCuaderno(n) } }) : e('span', { html: md(p.tarea) }); }))] : null),
      e('div.todo', {}, e('h2', { textContent: 'Para pensar' }), e('p', { html: md(c.piensa) })),
      c.pausa ? e('div.todo', {}, e('h2', { textContent: 'Antes de seguir, juega' }), e('p', { html: md(c.pausa) })) : null,
      e('p.todo', {}, 'Con más detalle, en los apuntes: ', e('a.lnk', { href: `../index.html#apuntes/${lec}/${sec}`, target: '_top', textContent: lec === 'codigo2' ? 'Fundamentos de C#' : 'Fundamentos de Unity' }), '.')),
    e('div.bot', {}, sig ? e('button.btn.si', { textContent: `Capítulo ${pr.cap + 2}: ${sig.titulo}`, on: { click: () => { hoja.close(); entra(pr.cap + 1, 0); } } }) : e('button.btn.si', { textContent: 'Llévatelo a Unity', on: { click: () => { hoja.close(); bajaZip(); } } }),
      e('button.btn', { textContent: 'Seguir probando', on: { click: () => hoja.close() } }), inf.map(i => e('button.btn', { textContent: `Informe: ${i.titulo}`, on: { click: () => { hoja.close(); abreInforme(i); } } }))));
    abreHoja(`${c.titulo}: terminado`, b);
    habla(c.id + 'fin');
  }

  function pintaGuia() {
    const p = $('#paso');
    if (pr.modo === 'libre') {
      return p.replaceChildren(e('p.cap', { textContent: 'Modo libre' }), e('h3', { textContent: 'Haz lo que quieras' }), e('p.que', { textContent: 'Tu proyecto de los capítulos está a salvo en su sitio. Abre un ejemplo, cámbialo y mira qué pasa.' }),
        e('div.caps', { style: 'grid-template-columns:1fr' }, K.EJEMPLOS.map(x => e('button', { on: { click: () => { const f = () => { copia('Modo libre'); const p = x.proyecto(); p.nombre = x.titulo; carga('libre', p); }; confirma(`Abrir «${x.titulo}»`, 'Sustituye lo que tienes en el modo libre. Se guarda una copia por si acaso.', 'Abrir', f); } } }, e('b', { textContent: x.titulo }), e('span', { textContent: x.que })))),
        e('button.btn', { textContent: 'Volver a los capítulos', on: { click: aHistoria } }));
    }
    const hist = enHistoria(), c = K.CAPITULOS[pr.cap], v = hist && mirando !== null ? mirando : pr.paso, s = hist ? c.pasos[v] : informe, pasado = hist && mirando !== null, hecho = pasado || estaHecho();
    const H = [];
    if (hist) H.push(e('p.cap', {}, `Capítulo ${pr.cap + 1} · paso ${v + 1} de ${c.pasos.length}`), e('h3', { textContent: c.titulo }), e('div.puntos', {}, c.pasos.map((_, j) => e('button', { className: `${pr.hechos[`${pr.cap}.${j}`] && j <= pr.paso ? 'hecho' : ''} ${j === v ? 'aqui' : ''}`, disabled: j > pr.paso, 'aria-label': `Paso ${j + 1}`, title: j > pr.paso ? '' : `Paso ${j + 1}`, on: { click: () => { mirando = j === pr.paso ? null : j; pintaGuia(); } } }))));
    else H.push(e('p.cap', {}, `Informe de errores · ${s.quien}`), e('h3', { textContent: s.titulo }));
    H.push(e('p.que', { html: hist ? md(s.que) : '«' + md(s.cuenta) + '»' }), e('p.tarea', { html: md(hist ? s.tarea : s.metas) }));
    if (!pasado) {
      H.push(e('ul.lis', {}, res.map(x => { const no = !x.ok && intento && !hecho; return e('li' + (x.ok || hecho ? '.si' : no ? '.no' : ''), {}, x.t, no && x.mal ? e('small', { html: md(x.mal) }) : null); })));
      if (Object.keys(buf).length) H.push(e('p.sinG', { textContent: 'Hay cambios sin guardar. Ctrl+S para que cuenten.' }));
    }
    if (hecho) {
      const dicho = s.dicho || (typeof s.porque === 'string' ? s.porque : (() => { try { return s.porque(K.contexto(P, ui, null, M)); } catch { return ''; } })()), ns = (s.notas || [s.nota]).filter(Boolean);
      H.push(e('div.hecho-c', {}, e('h4', { textContent: hist ? 'Hecho' : 'Resuelto' }), e('p', { html: md(dicho) }),
        ns.length ? e('div.chips', { 'aria-label': 'Apuntado en el cuaderno' }, ns.map(n => e('button', { textContent: N.NOTAS[n].t, title: 'Está en el cuaderno', on: { click: () => abreCuaderno(n) } }))) : null,
        pasado ? e('button.btn', { textContent: 'Volver al paso actual', on: { click: () => { mirando = null; pintaGuia(); } } })
          : hist ? (pr.finCap ? [e('button.btn.si', { textContent: pr.cap < K.CAPITULOS.length - 1 ? 'Siguiente capítulo' : 'Ver el resumen', on: { click: () => pr.cap < K.CAPITULOS.length - 1 ? entra(pr.cap + 1, 0) : finCapitulo() } })] : e('button.btn.si', { id: 'sig', textContent: pr.paso < c.pasos.length - 1 ? 'Siguiente' : 'Terminar el capítulo', on: { click: siguiente } }))
            : e('button.btn.si', { textContent: 'Volver a mi proyecto', on: { click: aHistoria } })));
      if (hist && pr.finCap && c.pausa) H.push(e('p.que', { style: 'margin-top:12px', html: md(c.pausa) }));
    } else {
      const l = [...s.pistas, s.sol !== undefined || !hist ? 'sol' : null].filter(Boolean);
      if (pistas) H.push(e('div.pistas', {}, l.slice(0, pistas).map(x => x !== 'sol' ? e('p', { html: md(x) }) : e('div', {}, s.sol ? ['Una forma de hacerlo:', codigo(s.sol)] : e('span', { html: md(s.porque) })))));
      H.push(e('div.fila', {}, e('button.lnk', { textContent: '¿Dónde?', hidden: !hist, on: { click: () => senala(s) } }),
        pistas < l.length ? e('button.lnk', { textContent: !pistas ? 'Una pista' : l[pistas] === 'sol' ? 'Ver la solución' : 'Otra pista', on: { click: () => { pistas++; if (hist && pistas > 1) cuenta('pistas', pr.paso); habla('pista'); pintaGuia(); } } }) : null,
        hist ? e('button.lnk', { textContent: 'Rehacer el paso', title: 'Deja el proyecto como estaba al empezar este paso', on: { click: rehace } }) : e('button.lnk', { textContent: 'Dejarlo para luego', on: { click: aHistoria } })));
    }
    p.replaceChildren(...H);
  }
  function rehace() {
    confirma('Rehacer el paso', 'El proyecto vuelve a como estaba al empezar este paso. Lo que hayas escrito desde entonces se pierde, aunque se guarda una copia.', 'Rehacer', () => {
      copia('Rehacer un paso'); stop(true); buf = {};
      if (pr.previo) P = JSON.parse(pr.previo);
      M = nuevoMotor(); deshacer = []; abierto = null; sel = null;
      entra(pr.cap, pr.paso, { rehace: true, callado: true });
    });
  }

  // ---------- Modos y copias ----------
  const nuevoMotor = () => new U.Motor(P, { log: delMotor });
  function copia(motivo) { const l = lee('copias', []); l.unshift({ motivo, hora: Date.now(), p: P }); graba('copias', l.slice(0, 6)); }
  function carga(modo, p) {
    stop(true); buf = {}; graba('borrador', buf);
    P = p; pr.modo = modo; M = nuevoMotor(); sel = null; abierto = null; deshacer = []; consola = []; intento = false; pistas = 0; res = []; ui = {}; mirando = null;
    if (modo !== 'informe') informe = null;
    const a = Object.keys(P.archivos);
    recompila();
    if (a.length) abreScript(a[a.length - 1], true); else ponDock('project');
    guardaPr(); persiste(); pintaTodo(); vista?.inicio();
  }
  function aHistoria() {
    carga('historia', U.valida(lee('proyecto', null)) || K.ejemplo(pr.cap, pr.paso));
    situa(pasoActual()); pintaTodo(); compruebaYa();
  }
  function aLibre() { if (enHistoria()) { graba('proyecto', P); } carga('libre', U.valida(lee('libre', null)) || K.EJEMPLOS[0].proyecto()); if (MOVIL.matches) zona('guia'); }
  function abreInforme(i) {
    if (enHistoria()) graba('proyecto', P); if (pr.modo === 'libre') graba('libre', P);
    informe = { ...i, hecho: false, mira: null };
    carga('informe', i.proyecto()); sel = P.objetos.find(o => o.nombre === 'Cube').id;
    pintaTodo(); compruebaYa(); habla('informe');
    if (MOVIL.matches) zona('guia');
  }

  function indice() {
    const b = e('div.cuerpo', {}, e('h2', { textContent: 'El juego, capítulo a capítulo' }), e('div.caps', {}, K.CAPITULOS.map((c, i) => {
      const n = c.pasos.filter((_, j) => pr.hechos[`${i}.${j}`]).length, aqui = i === pr.cap, x = e('i'); x.style.setProperty('--v', n / c.pasos.length * 100 + '%');
      return e('button' + (aqui ? '.aqui' : ''), { on: { click: () => {
        if (aqui) { hoja.close(); if (!enHistoria()) aHistoria(); return; }
        confirma(`Capítulo ${i + 1}: ${c.titulo}`, i ? 'Empieza con un proyecto de ejemplo que ya tiene hechos los capítulos anteriores. El tuyo se guarda en Copias.' : 'Empieza desde el principio, con el proyecto sin tocar. El tuyo se guarda en Copias.', 'Empezar aquí', () => { if (!enHistoria()) aHistoria(); copia(`Antes de ir al capítulo ${i + 1}`); carga('historia', K.ejemplo(i, 0)); pr.prep = ''; entra(i, 0); });
      } } }, e('b', { textContent: `${i + 1}. ${c.titulo}` }), e('span', { textContent: c.resumen + (aqui ? ' · estás aquí' : '') }), x); })),
    e('h2', { textContent: 'Informes de errores' }), e('p', { textContent: 'Casos sueltos: algo no funciona y hay que averiguar por qué. Cada uno trae su proyecto.', style: 'color:var(--chassis-mute)' }),
    e('div.caps', {}, K.INFORMES.map(i => e('button', { on: { click: () => { hoja.close(); abreInforme(i); } } }, e('b', { textContent: i.titulo }), e('span', { textContent: pr.informes[i.id] ? 'Resuelto' : `Con lo del capítulo ${i.tras} se puede` })))),
    e('h2', { textContent: 'Sin guía' }), e('div.caps', {}, e('button', { on: { click: () => { hoja.close(); aLibre(); } } }, e('b', { textContent: 'Modo libre' }), e('span', { textContent: 'Un proyecto aparte y ejemplos cortos para cambiarlos' }))));
    abreHoja('Capítulos', b);
  }

  // ---------- Cuaderno ----------
  // El botón avisa de lo escrito desde la última vez que se abrió; dentro, un punto marca lo que no se ha leído
  function pintaNuevas() { const n = nt.nuevas || 0; $('#nuevas').hidden = !n; $('#nuevas').textContent = n; $('#cuaderno').classList.toggle('late', n > 0); $('#cuaderno').title = n ? `${n} ${n === 1 ? 'página nueva' : 'páginas nuevas'}` : 'Lo que vas aprendiendo'; }
  function apunta(id) { if (!(id in nt.vistas)) { nt.vistas[id] = 0; nt.nuevas = (nt.nuevas || 0) + 1; guardaNt(); } }
  function halla(id) { if (id in nt.hall) return; nt.hall[id] = 0; nt.nuevas = (nt.nuevas || 0) + 1; guardaNt(); habla(id); avisa(`Hallazgo: **${N.HALLAZGOS[id].t}**. Está en el cuaderno.`, [['Leer', () => abreCuaderno('hall:' + id)]]); }
  function anotaError(k, d) {
    const x = nt.err[k];
    // En marcha, el mismo error se repite en cada fotograma: solo cuenta uno por Play
    if (!d.comp) { if (hechoR['e' + k]) return; hechoR['e' + k] = 1; }
    nt.err[k] = { ...d, n: (x ? x.n : 0) + 1, leida: x ? x.leida : 0, ok: false };
    if (!x) nt.nuevas = (nt.nuevas || 0) + 1;
    if (enHistoria()) cuenta('err', k);
    guardaNt();
  }
  let libro = { tipo: 'notas', id: null, busca: '' };
  function abreCuaderno(id) {
    if (id) { libro.id = id; libro.tipo = id.startsWith('err:') ? 'err' : id.startsWith('hall:') ? 'hall' : 'notas'; libro.busca = ''; if (libro.tipo === 'notas') apunta(id); }
    nt.nuevas = 0;
    const ind = e('div.ind'), pag = e('article.pag', { 'aria-live': 'polite' });
    const bus = e('input', { type: 'search', placeholder: 'Buscar', value: libro.busca, 'aria-label': 'Buscar en el cuaderno', on: { input: () => { libro.busca = bus.value; pintaI(); } } });
    const tipos = e('div.tipos', {}, [['notas', 'Conceptos'], ['err', 'Errores'], ['hall', 'Hallazgos']].map(([k, t]) => e('button', { textContent: t, 'data-k': k, on: { click: () => { libro.tipo = k; libro.id = null; pintaI(); abre(primera()); } } })));
    const todo = e('label', { style: 'display:flex;gap:7px;font-size:13px;align-items:center' }, e('input', { type: 'checkbox', checked: aj.todo, style: 'width:auto', on: { change: ev => { aj.todo = ev.target.checked; guardaAj(); pintaI(); abre(libro.id || primera()); } } }), 'Enseñar todo');
    const visto = id => id in nt.vistas || aj.todo;
    const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const casa = (...t) => !libro.busca || llano(t.join(' ')).includes(llano(libro.busca));
    const primera = () => libro.tipo === 'notas' ? Object.keys(N.NOTAS).find(k => nt.vistas[k] === 0) || Object.keys(N.NOTAS).find(visto) : libro.tipo === 'err' ? Object.keys(nt.err).map(k => 'err:' + k)[0] : Object.keys(nt.hall).map(k => 'hall:' + k)[0];
    const item = (id, t, ok, nueva) => e('button' + (ok ? nueva ? '.nueva' : '' : '.no'), { textContent: ok ? t : '???', 'aria-current': String(libro.id === id), on: { click: () => abre(id) } });
    function pintaI() {
      $$('button', tipos).forEach(b => b.setAttribute('aria-pressed', b.dataset.k === libro.tipo));
      const H = [];
      if (libro.tipo === 'notas') for (const g of N.GRUPOS) {
        const l = Object.entries(N.NOTAS).filter(([k, n]) => n.g === g && (visto(k) ? casa(n.t, n.que, n.ojo || '', n.ej || '') : !libro.busca));
        if (l.length) H.push(e('h3', { textContent: g }), ...l.map(([k, n]) => item(k, n.t, visto(k), nt.vistas[k] === 0)));
      } else if (libro.tipo === 'err') { const l = Object.entries(nt.err).filter(([k, x]) => casa(k, N.TITULOS_ERROR[k] || '', x.es || '')); H.push(...l.map(([k, x]) => item('err:' + k, N.TITULOS_ERROR[k] || k, true, !x.leida))); if (!l.length) H.push(e('p.nota-i', { textContent: 'Los errores que vayan saliendo se guardan aquí, con su explicación.' })); }
      else H.push(...Object.entries(N.HALLAZGOS).filter(([k, x]) => casa(x.t)).map(([k, x]) => item('hall:' + k, x.t, k in nt.hall || aj.todo, nt.hall[k] === 0)));
      ind.replaceChildren(...H);
    }
    function abre(id) {
      libro.id = id;
      const H = [];
      if (!id) H.push(e('p', { textContent: libro.tipo === 'hall' ? 'Los hallazgos salen solos al probar cosas que nadie te ha pedido.' : libro.tipo === 'err' ? 'Todavía no ha fallado nada. Fallará, y no pasa nada.' : 'El cuaderno se escribe solo según avanzas.' }));
      else if (id.startsWith('err:')) {
        const k = id.slice(4), x = nt.err[k]; x.leida = 1;
        H.push(e('h2', { textContent: N.TITULOS_ERROR[k] || k }), e('p', { html: md(x.es || '') }));
        if (x.fila) H.push(e('p', { textContent: 'La última vez fue en esta línea:' }), codigo(x.fila));
        H.push(e('p', { textContent: 'Lo que dice Unity:' }), e('pre.cod', { textContent: x.comp ? `${x.archivo}(${x.linea}): error ${k}: ${x.msg}` : x.msg }), e('p', { textContent: `Ha salido ${x.n} ${x.n === 1 ? 'vez' : 'veces'}. ${x.ok ? 'Ahora mismo está resuelto.' : 'Sigue pendiente.'}` }));
        if (N.NOTAS[x.nota]) H.push(e('div.ves', {}, e('button.lnk', { textContent: `Concepto: ${N.NOTAS[x.nota].t}`, on: { click: () => abreCuaderno(x.nota) } })));
      } else if (id.startsWith('hall:')) {
        const k = id.slice(5), x = N.HALLAZGOS[k], ya = k in nt.hall || aj.todo;
        if (k in nt.hall) nt.hall[k] = 1;
        H.push(e('h2', { textContent: ya ? x.t : '???' }), e('p', { html: md(ya ? x.que : 'Todavía no lo has encontrado. ' + x.pista) }));
        if (ya) H.push(e('p.cu', { html: md(GUION[k][0]) }));
      } else if (!visto(id)) H.push(e('h2', { textContent: '???' }), e('p', { textContent: capDe[id] === undefined ? 'Sale en uno de los informes de errores.' : `Se escribe en el capítulo ${capDe[id] + 1}, «${K.CAPITULOS[capDe[id]].titulo}».` }), e('button.btn', { textContent: 'Leerla ya', on: { click: () => { apunta(id); pintaI(); abre(id); } } }));
      else {
        const n = N.NOTAS[id]; if (id in nt.vistas) nt.vistas[id] = 1;
        H.push(e('h2', { textContent: n.t }), e('p', { html: md(n.que) }));
        if (n.ej) H.push(codigo(n.ej), e('button.lnk', { textContent: 'Copiar el ejemplo', style: 'display:block;margin:-6px 0 14px;font-size:13.5px', on: { click: ev => navigator.clipboard?.writeText(n.ej).then(() => { ev.target.textContent = 'Copiado'; }) } }));
        if (n.ojo) H.push(e('p.ojo', { html: '<b>Ojo.</b> ' + md(n.ojo) }));
        if (n.mas) H.push(e('details', {}, e('summary', { textContent: 'Con más calma' }), n.mas.map(t => e('p', { html: md(t) }))));
        if (n.cube && aj.cube) H.push(e('p.cu', { html: md(n.cube) }));
        const v = (n.ver || []).map(k => e('button.lnk', { textContent: N.NOTAS[k].t, on: { click: () => { apunta(k); pintaI(); abre(k); } } }));
        if (n.apuntes) v.push(e('a.lnk', { href: `../index.html#apuntes/${n.apuntes[0]}/${n.apuntes[1]}`, target: '_top', textContent: 'En los apuntes' }));
        if (v.length) H.push(e('div.ves', {}, v));
        const ta = e('textarea', { value: nt.mias[id] || '', placeholder: 'Con tus palabras', on: { input: () => { if (ta.value.trim()) nt.mias[id] = ta.value; else delete nt.mias[id]; guardaNt(); } } });
        H.push(e('label', {}, 'Tu nota', ta));
      }
      guardaNt(); pag.replaceChildren(...H); pag.scrollTop = 0; pintaI();
      $('[aria-current=true]', ind)?.scrollIntoView({ block: 'nearest' });
    }
    abreHoja('Cuaderno', e('div.lib', {}, e('nav', { 'aria-label': 'Páginas' }, e('div.arriba', {}, bus, tipos, e('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, todo, e('button.lnk', { textContent: 'Descargar', style: 'font-size:13px', on: { click: bajaNotas } }))), ind), pag), 'libreta');
    pintaI(); abre(libro.id && libro.tipo === 'notas' && N.NOTAS[libro.id] || libro.id && libro.tipo !== 'notas' ? libro.id : primera());
    habla('cuaderno');
  }
  function bajaNotas() {
    const l = ['# Cuaderno de Unity', ''];
    for (const g of N.GRUPOS) { const x = Object.entries(N.NOTAS).filter(([k, n]) => n.g === g && (k in nt.vistas || aj.todo)); if (x.length) l.push(`## ${g}`, ''); for (const [k, n] of x) { l.push(`### ${n.t}`, '', n.que, ''); if (n.ej) l.push('```csharp', n.ej, '```', ''); if (n.ojo) l.push(`**Ojo:** ${n.ojo}`, ''); if (n.mas) l.push(...n.mas.flatMap(t => [t, ''])); if (nt.mias[k]) l.push('> ' + nt.mias[k].replace(/\n/g, '\n> '), ''); } }
    const er = Object.entries(nt.err); if (er.length) { l.push('## Errores que me han salido', ''); er.forEach(([k, x]) => l.push(`- **${N.TITULOS_ERROR[k] || k}** (${k}): ${x.es}`)); }
    baja('cuaderno-unity.md', l.join('\n'), 'text/markdown');
  }

  // ---------- Llevarse y traer proyectos ----------
  function baja(nombre, dato, tipo = 'text/plain') { const u = URL.createObjectURL(new Blob([dato], { type: tipo })), a = e('a', { href: u, download: nombre }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  const limpio = () => P.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').slice(0, 40) || 'proyecto';
  function bajaZip() { if (Object.keys(buf).length) guarda(); if (!M.ok) return avisa('Antes de llevarlo a Unity, arregla los errores: con uno solo, allí tampoco compila nada.'); baja(limpio() + '.zip', X.paquete(P), 'application/zip'); habla('export'); avisa('Dentro del .zip hay un LEEME con los pasos.'); }
  function abreArchivo() {
    const i = e('input', { type: 'file', accept: '.json,application/json' });
    i.addEventListener('change', async () => { const f = i.files[0]; if (!f) return; let p = null; try { p = U.valida(JSON.parse(await f.text())); } catch { /* no es JSON */ } if (!p) return avisa('Ese archivo no es un proyecto de este simulador.'); if (pr.modo === 'historia') graba('proyecto', P); copia('Antes de abrir un archivo'); carga('libre', p); avisa(`Abierto «${esc(p.nombre)}» en el modo libre.`); });
    i.click();
  }
  function copias() {
    const l = lee('copias', []);
    abreHoja('Copias', e('div.cuerpo', {}, e('p', { textContent: l.length ? 'Se guardan solas antes de cambiar un proyecto por otro. Al abrir una, va al modo libre.' : 'Todavía no hay ninguna. Se guardan solas antes de cambiar un proyecto por otro.' }), e('div.caps', {}, l.map(x => e('button', { on: { click: () => { const p = U.valida(x.p); hoja.close(); if (!p) return; if (enHistoria()) graba('proyecto', P); carga('libre', p); } } }, e('b', { textContent: x.p.nombre }), e('span', { textContent: `${x.motivo} · ${new Date(x.hora).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })}` }))))));
  }
  const DIFERENCIAS = [
    '**Lo que escribes es C# de Unity.** Los scripts funcionan allí tal cual, y los errores tienen el mismo código (CS1002, CS0103…). La explicación en español la pone el simulador.',
    '**Falta mucho.** Aquí no hay físicas, colliders, prefabs, sonido, animaciones ni interfaz de usuario. Si usas algo que existe en Unity y aquí no, te lo digo.',
    '**El código se edita en otro programa.** Unity abre los scripts en Visual Studio, VS Code o Rider, y compila al volver a su ventana.',
    '**El teclado.** `Input.GetKey` es el sistema clásico. En proyectos nuevos puede estar apagado: Edit → Project Settings → Player → Active Input Handling → Both.',
    '**Las ayudas no existen allí:** el selector de fps, la cámara lenta, las líneas iluminadas, las siluetas y la flecha.',
    '**Un bucle sin fin** aquí se detiene. En Unity cuelga el editor.',
    '**Guardar en Play.** Aquí se para el juego. Allí recompila en marcha y suele dar errores raros.',
    '**La escena también se guarda** en Unity, con Ctrl+S. Aquí se guarda sola, en este navegador.',
    '**La cámara** aquí se abre sola en una pantalla vertical, para que quepa el juego. En Unity depende de su Field of View.',
    '**Los materiales** en Unity son archivos que comparten varios objetos. Aquí cada objeto tiene su color.'
  ];
  function diferencias() { abreHoja('Diferencias con Unity', e('div.cuerpo', {}, e('ul.dif', {}, DIFERENCIAS.map(t => e('li', { html: md(t) }))))); setTimeout(() => halla('verdad'), 400); }
  function masOpciones(b) {
    menu(b, [
      ['Llevar a Unity (.zip)', bajaZip], ['Guardar el proyecto (.json)', () => { if (Object.keys(buf).length) guarda(); baja(limpio() + '.json', JSON.stringify(P, null, 1), 'application/json'); }], ['Abrir un proyecto (.json)', abreArchivo], ['Copias', copias], '-',
      [pr.modo === 'libre' ? 'Volver a los capítulos' : 'Modo libre', () => pr.modo === 'libre' ? aHistoria() : aLibre()], ['Diferencias con Unity', diferencias], ['Atajos de teclado', atajos], '-',
      [aj.cube ? 'Cube, silencio' : 'Que hable Cube', () => { if (aj.cube) { habla('silencio'); setTimeout(() => { $('#globo').hidden = true; }, 2600); aj.cube = false; } else { aj.cube = true; habla('vuelta'); } guardaAj(); }],
      [aj.ayudas ? 'Quitar las ayudas' : 'Poner las ayudas', cambiaAyudas], [tactil() ? 'Quitar los botones táctiles' : 'Botones táctiles', () => { aj.tactil = !tactil(); guardaAj(); pintaTactil(); }],
      ['Layout por defecto', () => { aj.anchos = {}; guardaAj(); anchos(); agranda(null); }], '-',
      ['Empezar de cero', () => confirma('Empezar de cero', 'Vuelve al capítulo 1 con el proyecto sin tocar. El tuyo se guarda en Copias, y el cuaderno se queda como está.', 'Empezar de cero', () => { if (!enHistoria()) aHistoria(); copia('Antes de empezar de cero'); Object.assign(pr, { hechos: {}, fin: {}, est: {}, dichas: {}, max: 0, prep: '' }); carga('historia', U.proyectoNuevo()); entra(0, 0); })]
    ]);
  }
  function atajos() {
    abreHoja('Atajos de teclado', e('div.cuerpo', {}, e('ul.dif', {}, [['Ctrl+P', 'Play y Stop'], ['Ctrl+S', 'Guardar y compilar'], ['W, E, R', 'mover, rotar y escalar, con el juego parado'], ['F', 'centrar lo seleccionado en Scene'], ['Ctrl+D', 'duplicar'], ['Supr', 'eliminar'], ['F2', 'cambiar el nombre'], ['Ctrl+Z', 'deshacer'], ['Esc y luego Tab', 'salir del código con el teclado']].map(([k, t]) => e('li', { html: `<code>${k}</code> ${t}` })))), 'chica');
  }
  function cambiaAyudas() { aj.ayudas = !aj.ayudas; guardaAj(); ponTraza(); if (!aj.ayudas) ed.sigue(null); pintaPie(); botones(); sucio = true; }

  // ---------- Paneles ----------
  const DESDE = { hierarchy: gi(0, 2), inspector: gi(0, 3), dock: gi(1, 0), lento: gi(3, 0), fps: gi(4, 0) };
  const puede = k => !enHistoria() || Math.max(pr.max, gi(pr.cap, pr.paso)) >= DESDE[k];
  function paneles() {
    const v = { '#hier': 'hierarchy', '#insp': 'inspector', '[data-div=hier]': 'hierarchy', '[data-div=insp]': 'inspector', '#lento': 'lento', '#ayudas': 'lento', '#fps': 'fps', '.zonas [data-zona=hier]': 'hierarchy', '.zonas [data-zona=insp]': 'inspector', '.zonas [data-zona=dock]': 'dock' };
    for (const q in v) $(q).hidden = !puede(v[q]);
    $('#centro').classList.toggle('solo', !puede('dock'));
    $('#pause').hidden = $('#step').hidden = !puede('lento');
  }
  function zona(z) { document.body.dataset.zona = z; $$('.zonas button').forEach(b => b.setAttribute('aria-current', b.dataset.zona === z)); sucio = true; }
  function agranda(k) { const a = $('#app'); if (!k || a.dataset.agr === k) delete a.dataset.agr; else a.dataset.agr = k; sucio = true; }
  const LIM = { guia: [220, 520], hier: [110, 360], insp: [190, 460], vista: [90, 700] };
  function anchos() { for (const k in LIM) { const v = aj.anchos[k]; const p = k === 'vista' ? '--h-vista' : '--w-' + k; if (v) $('#app').style.setProperty(p, v + 'px'); else $('#app').style.removeProperty(p); } }
  $$('.div').forEach(d => {
    const k = d.dataset.div, el = { guia: '#guia', hier: '#hier', insp: '#insp', vista: '#vista' }[k], alto = k === 'vista', sg = k === 'insp' ? -1 : 1;
    const pon = v => { const [a, b] = LIM[k]; aj.anchos[k] = Math.round(Math.max(a, Math.min(alto ? $('#centro').clientHeight - 120 : b, v))); anchos(); };
    const mide = () => { const b = $(el).getBoundingClientRect(); return alto ? b.height : b.width; };
    d.addEventListener('pointerdown', ev => { d.setPointerCapture(ev.pointerId); const v0 = mide(), p0 = alto ? ev.clientY : ev.clientX, mv = m => pon(v0 + sg * ((alto ? m.clientY : m.clientX) - p0)); d.addEventListener('pointermove', mv); d.addEventListener('lostpointercapture', () => { d.removeEventListener('pointermove', mv); guardaAj(); }, { once: true }); });
    d.addEventListener('dblclick', () => { delete aj.anchos[k]; anchos(); guardaAj(); });
    d.addEventListener('keydown', ev => { const n = { ArrowLeft: -16, ArrowUp: -16, ArrowRight: 16, ArrowDown: 16 }[ev.key]; if (n) { ev.preventDefault(); pon(mide() + n * sg); guardaAj(); } });
  });
  const tactil = () => aj.tactil ?? TACTIL.matches;
  function pintaTactil() {
    const t = $('#tactil'); t.hidden = !(M.vivo && tactil() && pestana === 'game');
    if (t.children.length) return;
    const b = (txt, c, et) => { const x = e('button', { textContent: txt, 'aria-label': et || txt }); const s = v => ev => { ev.preventDefault(); x.classList.toggle('on', v); M.tecla(c, v); }; x.addEventListener('pointerdown', s(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) x.addEventListener(n, s(false)); return x; };
    t.append(e('div', {}, e('span'), b('W', 'KeyW'), e('span'), b('A', 'KeyA'), b('S', 'KeyS'), b('D', 'KeyD')), e('div', {}, b('R', 'KeyR'), b('␣', 'Space', 'Espacio')));
  }
  function pintaTodo() { $('#nombre').value = P.nombre; paneles(); botones(); pintaArbol(); pintaFicha(); pintaTabs(); if (dock === 'project') pintaProject(); pintaPie(); pintaConsola(); pintaGuia(); pintaNuevas(); sucio = true; }

  // ---------- Teclado y botones ----------
  const escribiendo = t => t.closest?.('input,textarea,select,[contenteditable]');
  addEventListener('keydown', ev => {
    ultimaTecla = escribiendo(ev.target) ? Date.now() : ultimaTecla;
    const c = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if (c && k === 's') { ev.preventDefault(); if (Object.keys(buf).length) guarda(); return; }
    if (hoja.open) return;
    if (c && k === 'p') { ev.preventDefault(); play(); return; }
    if (escribiendo(ev.target)) return;
    if (c && k === 'd') { ev.preventDefault(); if (puede('hierarchy')) duplica(); return; }
    if (c && k === 'z') { ev.preventDefault(); deshaz(); return; }
    if (c || ev.altKey) return;
    if (M.vivo) {
      if (ev.target.closest?.('button') && (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'Tab')) return;
      if (/^(Arrow|Space)/.test(ev.code)) ev.preventDefault();
      if (!ev.repeat) M.tecla(ev.code, true);
      return;
    }
    if (ev.target.closest?.('.menu,.tabs,.div')) return;
    if (puede('inspector') && { w: 1, e: 1, r: 1 }[k]) { herr = { w: 'mover', e: 'rotar', r: 'escalar' }[k]; botones(); sucio = true; }
    if (k === 'f' && sel) centra();
    if (ev.key === 'Delete' && puede('hierarchy')) borra();
    if (ev.key === 'F2' && sel) { ev.preventDefault(); renombra(sel); }
    if (/^Arrow(Up|Down)$/.test(ev.key) && ev.target.closest('#arbol')) { ev.preventDefault(); const l = $$('#arbol .nodo'), i = l.indexOf(ev.target.closest('.nodo')) + (ev.key === 'ArrowDown' ? 1 : -1); if (l[i]) { const id = l[i].dataset.id; selecciona(+id); $(`#arbol [data-id="${id}"]`).focus(); } }
  });
  addEventListener('keyup', ev => { if (M.vivo) M.tecla(ev.code, false); });
  addEventListener('blur', () => { if (M && M.vivo) [...M.teclas.puestas].forEach(k => M.tecla(k, false)); });
  function centra() { const g = M.escena().find(x => x.id === sel); if (g && vista) vista.encuadra(g.p, Math.max(g.s.x, g.s.y, g.s.z)); }
  document.addEventListener('click', ev => { const x = ev.target.closest('[data-info]'); if (x && x.id !== 'ed') infoDe(x.dataset.info); });

  $('#play').onclick = play; $('#pause').onclick = () => M.vivo ? ponPausa(!pausa) : avisa('Pause congela el juego en marcha. Primero, Play.'); $('#step').onclick = paso;
  $('#lento').onclick = () => { lento = !lento; acum = 0; ponTraza(); if (!lento && !pausa) ed.sigue(null); botones(); };
  $('#ayudas').onclick = cambiaAyudas;
  $$('#fps button').forEach(b => { b.onclick = () => { aj.fps = +b.textContent; guardaAj(); if (M.vivo) (ui.fps ||= new Set()).add(aj.fps); botones(); comprueba(); }; });
  $('#t-scene').onclick = () => { ponPestana('scene'); comprueba(); }; $('#t-game').onclick = () => ponPestana('game');
  $$('#herr button').forEach(b => { b.onclick = () => { herr = b.dataset.h; botones(); sucio = true; }; });
  $('[data-agr=vista]').onclick = () => agranda('vista');
  $('#h-mas').onclick = ev => menu(ev.currentTarget, [['Create Empty', () => creaObj('GameObject', null)], ['Cube', () => creaObj('Cube', 'cube')], ['Sphere', () => creaObj('Sphere', 'sphere')], ['Cylinder', () => creaObj('Cylinder', 'cylinder')], ['Plane', () => creaObj('Plane', 'plane')]]);
  $('#h-dup').onclick = duplica; $('#h-del').onclick = borra;
  sueltaEn($('#arbol'), d => { if (d.go) emparenta(d.go, null); });
  $('#nombre').onchange = ev => { P.nombre = ev.target.value.trim() || 'SinTitulo'; ev.target.value = P.nombre; persiste(); intento = true; comprueba(); };
  $('#nombre').onkeydown = ev => { if (ev.key === 'Enter') ev.target.blur(); };
  $('#indice').onclick = indice; $('#cuaderno').onclick = () => { libro.id = null; if (!Object.values(nt.vistas).includes(0) && Object.values(nt.err).some(x => !x.leida)) libro.tipo = 'err'; else if (Object.values(nt.vistas).includes(0)) libro.tipo = 'notas'; abreCuaderno(); };
  $('#mas').onclick = ev => masOpciones(ev.currentTarget);
  $('#estado').onclick = () => { if (puede('dock')) { ponDock('console'); if (MOVIL.matches) zona('dock'); } };
  $('#salir').onclick = () => { let c = null; try { c = window.frameElement && window.frameElement.closest('.win')?.querySelector('[data-win="close"]'); } catch { /* otra página */ } if (c) c.click(); else location.href = '../index.html'; };
  $$('.zonas button').forEach(b => { b.onclick = () => zona(b.dataset.zona); });
  MOVIL.addEventListener('change', () => { pintaTodo(); });
  $('#simb').append(...['{', '}', '(', ')', ';', '"', '=', '.', ',', '+', '-', '*', '/', '<', '>', '[', ']', '!', '&&', 'Tab'].map(s => e('button', { textContent: s, on: { pointerdown: ev => ev.preventDefault(), click: () => ed.mete(s === 'Tab' ? '    ' : s) } })));

  // ---------- Arranque ----------
  ed = window.Editor.crea($('#ed'), {
    cambia: t => { if (!abierto) return; const antes = abierto in buf; if (t === P.archivos[abierto]) delete buf[abierto]; else buf[abierto] = t; persiste(); ultimaTecla = Date.now(); if (antes !== (abierto in buf)) { pintaTabs(); pintaPie(); if (mirando === null) pintaGuia(); if (!(abierto in buf)) ed.errores(M.errores.filter(x => x.archivo === abierto)); } },
    palabra: infoPalabra
  });
  if (pr.modo === 'informe') pr.modo = 'historia';
  P = U.valida(lee(pr.modo === 'libre' ? 'libre' : 'proyecto', null));
  if (!P) { P = pr.modo === 'libre' ? K.EJEMPLOS[0].proyecto() : pr.cap || pr.paso ? K.ejemplo(pr.cap, pr.paso) : U.proyectoNuevo(); if (enHistoria()) pr.prep = ''; }
  for (const a in buf) if (!(a in P.archivos) || buf[a] === P.archivos[a]) delete buf[a];
  M = nuevoMotor();
  try { vista = window.Vista.crea($('#lienzo'), { toca: id => { if (puede('hierarchy')) selecciona(id); $('#lienzo').focus({ preventScroll: true }); }, arrastra: arrastraAsa, sucio: () => { sucio = true; } }); }
  catch (x) { console.warn(x); $('#sin').hidden = false; $('#sin').textContent = 'Este navegador no puede mostrar 3D (WebGL). El código, la consola y los pasos funcionan igual.'; }
  if (puede('inspector')) sel = P.objetos.find(o => o.nombre === 'Cube')?.id ?? null;
  anchos(); zona('guia');
  info('Información', 'Toca cualquier panel, botón o palabra del código y aquí te digo qué es.');
  if (enHistoria()) { const b = buf, n = pr.prep === `${pr.cap}.${pr.paso}`; if (n) { ui = { parado: true }; recompila(); situa(pasoActual()); pintaTodo(); compruebaYa(); } else { buf = {}; entra(pr.cap, pr.paso); } if (n) buf = b; }
  else { recompila(); const a = Object.keys(P.archivos); if (a.length) abreScript(a[0], true); else ponDock('project'); pintaTodo(); }
  if (dock !== 'script') ponDock(dock);
  requestAnimationFrame(t => { ant = t; bucle(t); });
  let quietud = Date.now(); addEventListener('pointerdown', () => { quietud = Date.now(); });
  setInterval(() => { if (!dormido && enHistoria() && !M.vivo && Date.now() - Math.max(quietud, ultimaTecla) > 120000) habla('quieto'); }, 20000);
  // El escritorio avisa al cerrar y al volver a abrir la ventana
  window.pausaMotor = () => { dormido = true; stop(true); };
  window.reanudaMotor = () => { if (!dormido) return; dormido = false; sucio = true; requestAnimationFrame(t => { ant = t; bucle(t); }); };
  window.Motor = { get P() { return P; }, get M() { return M; }, get ui() { return ui; }, pr, nt, entra, guarda, play, stop, siguiente, abreScript };   // para probarlo desde la consola del navegador
})();
