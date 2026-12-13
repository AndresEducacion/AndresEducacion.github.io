// Banco de montaje: dibuja los nodos y los cables y lleva la partida. La lógica está en motor.js y el sonido en sonido.js.
(() => {
  const M = window.Motor, Au = window.Sonido, Pr = window.Progreso;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const stage = $('#stage'), world = $('#world'), wires = $('#wires'), pop = $('#pop'), screen = $('#screen');
  const NS = 'http://www.w3.org/2000/svg';
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Un móvil tumbado tiene su propia disposición, aunque sea estrecho
  const short = () => matchMedia('(max-height:520px) and (orientation:landscape)').matches;
  const narrow = () => innerWidth <= 760 && !short();
  const mode = () => short() ? 'short' : narrow() ? 'tall' : 'wide';
  const canFull = document.fullscreenEnabled && matchMedia('(pointer:coarse)').matches;

  const NODES = {
    mic: ['Micro de voz', 'var(--src)'], con: ['Micro aéreo', 'var(--src)'], bass: ['Bajo', 'var(--src)'],
    di: ['Caja de inyección', 'var(--di)'], desk: ['Mesa', 'var(--desk)'], amp: ['Etapa', 'var(--amp)'],
    mon: ['Monitor activo', 'var(--spk)'], pal: ['PA izquierda', 'var(--spk)'], par: ['PA derecha', 'var(--spk)'],
    fil: ['Filtros del canal', 'var(--desk)']
  };
  // Dónde sale cada nodo: en apaisado, de izquierda a derecha; en vertical, de arriba abajo
  const AT = {
    wide: { fil: [450, 440], mic: [170, 0],con: [170, 155], bass: [0, 310], di: [210, 310], desk: [450, 20], amp: [970, 10], mon: [970, 270], pal: [1220, 0], par: [1220, 210] },
    tall: { mic: [0, 0], con: [200, 0], bass: [0, 160], di: [200, 160], desk: [0, 340], fil: [15, 0], amp: [0, 750], mon: [200, 750], pal: [0, 990], par: [200, 990] }
  };
  // En vertical, las filas que el nivel no usa no dejan hueco
  const ROWS = [[['fil'], 350], [['mic', 'con'], 160], [['bass', 'di'], 185], [['desk'], 385], [['amp', 'mon'], 240], [['pal', 'par'], 240]];
  const places = ids => {
    if (!narrow()) return AT.wide;
    const out = {};
    let y = 0;
    for (const [row, h] of ROWS) {
      const here = row.filter(id => ids.includes(id));
      here.forEach(id => { out[id] = [AT.tall[id][0], y]; });
      if (here.length) y += h;
    }
    return out;
  };
  const port = p => `<button type="button" class="port" data-p="${p}" data-type="${M.PORTS[p][0]}" style="--c:var(--${M.PORTS[p][0]})"></button>`;
  const io = p => `<div class="io ${M.PORTS[p][1] ? 'out' : 'in'}">${port(p)}<span>${M.PORTS[p][4]}</span></div>`;
  const knob = (n, k, label) => `<div class="knob" role="slider" tabindex="0" data-ch="${n}" data-k="${k}" aria-label="${label}" aria-valuemin="0" aria-valuemax="10"><i></i><b></b></div>`;
  const power = k => `<button type="button" class="power" data-power="${k}"></button>`;
  const view = id => `<canvas data-view="${id}" width="340" height="104" aria-hidden="true"></canvas>`;
  const speakerView = id => `<canvas data-view="${id}" width="340" height="152" aria-hidden="true"></canvas><div class="chips" data-chips="${id}"></div>`;

  const strip = (key, name, label, steps) => `<div class="flt" data-row="${key}"><button type="button" class="ft" data-f="${key}">${label}</button><output data-out="${name}"></output>
    <input type="range" min="0" max="${steps.length - 1}" data-f="${name}" aria-label="Frecuencia del ${label.toLowerCase()}"></div>`;

  const BODY = {
    mic: () => view('mic.o') + io('mic.o'),
    con: () => view('con.o') + io('con.o'),
    bass: () => view('bass.o') + io('bass.o'),
    di: () => io('di.i') + view('di.o') + io('di.o'),
    desk: () => `<div class="row cap"><span></span><span>Ganancia</span><span></span><span></span><span>Fader</span><span>Monitor</span></div>` +
      M.CH.map(n => {
        const k = n.slice(2);
        return `<div class="row">${port(n + '.i')}<span class="n">${k}</span>${knob(n, 'gain', 'Ganancia del canal ' + k)}
          <button type="button" class="tog p48" data-ch="${n}" data-t="p48" aria-label="Phantom del canal ${k}">48V</button>
          <button type="button" class="tog mute" data-ch="${n}" data-t="mute" aria-label="Silenciar canal ${k}">Mute</button>
          <div class="strip"><div class="meter" data-meter="${n}"></div><input type="range" min="0" max="10" data-ch="${n}" data-k="fader" aria-label="Fader del canal ${k}"></div>
          ${knob(n, 'send', 'Envío a monitor del canal ' + k)}</div>`;
      }).join('') +
      `<div class="master"><span>General</span><div class="strip"><div class="meter" data-meter="main"></div><input type="range" min="0" max="10" data-main aria-label="Fader general"></div></div>` +
      io('main.o') + io('aux.o'),
    fil: () => `<div class="pick">${M.CH.map(n => `<button type="button" class="ft" data-sel="${n}"></button>`).join('')}</div>
      <canvas data-eq width="640" height="150" aria-hidden="true"></canvas>
      ${strip('hpf', 'hfreq', 'Corta graves', M.HPF)}${strip('lpf', 'lfreq', 'Corta agudos', M.LPF)}
      <div class="pick"><button type="button" class="ft" data-f="slope"></button><button type="button" class="ft" data-f="cmp">Comparar sin filtros</button></div>`,
    amp: () =>io('amp.i') + view('amp.a') + io('amp.a') + io('amp.b'),
    mon: () => io('mon.i') + speakerView('mon'),
    pal: () => io('pal.i') + speakerView('pal'),
    par: () => io('par.i') + speakerView('par')
  };

  let li = 0, L, pi = 0, P, S, v, sel = null, drag = null, won = false, started = false, popCable = null;
  // Mientras se pasa de una parte a otra
  let between = false, later = 0;
  // Oyendo sin filtros para comparar
  let compare = false;
  let was = { howl: false, silent: false, clip: false };
  // El registro del intento y, de la parte en curso, qué se ha fallado y qué mandos se han movido
  let T, failed, touched;
  const cam = { x: 0, y: 0, z: 1 };
  const nodes = {}, paths = new Map();

  const say = t => { if (t) $('#say').textContent = t; };
  // Si hay más niveles que canciones, se repiten en orden. La primera no tiene bajo: los niveles con bajo la saltan
  const songOf = i => M.LEVELS[i].nodes.includes('bass') ? 1 + i % (Au.SONGS.length - 1) : i % Au.SONGS.length;
  // Cada fase numera sus niveles desde el uno
  const num = i => M.LEVELS.slice(0, i + 1).filter(l => l.phase === M.LEVELS[i].phase).length;
  // Una maniobra: sin motivo estaba bien hecha; con él, va al informe
  function record(skill, why = '') {
    if (won || !skill) return;
    Pr.add(T, skill, why);
    if (why) failed.add(skill);
  }
  // Tocar un cable. Que no suene no basta: con el aparato encendido no se da por bueno
  function recordCable(c, why) {
    const kind = M.plugKind(c);
    if (!why && kind === 'entrada' && S.power[c.b.slice(0, 3)]) return;
    record(kind, why);
  }
  // Lo que solo se puede dar por bueno al acabar la parte
  function closePart() {
    if (P.keep && !failed.has('directo')) record('directo');
    if (touched.has('gain') && !failed.has('ganancia') && !was.clip) record('ganancia');
    if (L.nodes.includes('mon') && (touched.has('gain') || touched.has('send')) && !failed.has('acople')) record('acople');
    if (touched.has('filtro') && !P.free && !failed.has('filtro')) record('filtro');
  }

  // ---------- Panel de filtros y guía del tutorial ----------
  const ART = { mic: 'la voz', con: 'el ambiente', bass: 'el bajo' };
  const hz = f => f >= 1000 ? `${String(f / 1000).replace('.', ',')} kHz` : `${f} Hz`;
  const BANDS = { golpes: [30, 90], retumbe: [30, 130], soplido: [11000, 19000] };
  // El mando que toca en las partes de tutorial
  function mark() {
    $$('.coach', world).forEach(e => e.classList.remove('coach'));
    const c = typeof P.coach === 'function' ? P.coach(S) : P.coach;
    if (c && !won) $$(c, world).forEach(e => e.classList.add('coach'));
  }
  // Solo los mandos que ya se han presentado
  function showFilters() {
    const box = nodes.fil;
    if (!box) return;
    const has = k => !!P.fx?.includes(k);
    $('[data-row="hpf"]', box).hidden = !has('hpf');
    $('[data-row="lpf"]', box).hidden = !has('lpf');
    $$('input, output', box).forEach(e => { e.hidden = !has('freq'); });
    $('[data-f="slope"]', box).hidden = !has('slope');
  }
  function paintFilters() {
    const box = nodes.fil;
    if (!box) return;
    const c = S.ch[S.sel];
    $$('[data-sel]', box).forEach(b => {
      const id = v.src[b.dataset.sel];
      b.textContent = `${b.dataset.sel.slice(2)} · ${id ? M.SRC[id] : 'libre'}`;
      b.setAttribute('aria-pressed', b.dataset.sel === S.sel);
    });
    for (const [name, key, steps, rest] of [['hfreq', 'hpf', M.HPF, 100], ['lfreq', 'lpf', M.LPF, 12500]]) {
      const input = $(`input[data-f="${name}"]`, box), on = c[key] > 0;
      input.value = steps.indexOf(on ? c[key] : c['last' + key] || rest);
      input.disabled = !on;
      $(`[data-out="${name}"]`, box).textContent = on ? hz(c[key]) : 'apagado';
      $(`[data-f="${key}"]`, box).setAttribute('aria-pressed', on);
    }
    const slope = $('[data-f="slope"]', box);
    slope.textContent = `Pendiente: ${c.slope} dB`;
    slope.setAttribute('aria-pressed', c.slope === 24);
    $('[data-f="cmp"]', box).setAttribute('aria-pressed', compare);
    drawCurve($('canvas[data-eq]', box), c, v.src[S.sel]);
  }
  // Qué deja pasar el canal: la zona útil de su fuente en verde, los ruidos en rojo y la curva del filtro
  function drawCurve(canvas, c, id) {
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    const x = f => Math.log10(f / 20) / 3 * W;
    g.clearRect(0, 0, W, H);
    g.font = '600 22px "Chakra Petch",sans-serif';
    if (id) {
      g.fillStyle = 'rgba(166,227,95,.13)';
      g.fillRect(x(M.KEEP[id].hpf), 0, x(M.KEEP[id].lpf) - x(M.KEEP[id].hpf), H);
      for (const kind of S.noise[id] || []) {
        const [a, b] = BANDS[kind], left = v.noise[id].includes(kind);
        g.fillStyle = left ? 'rgba(255,107,107,.35)' : 'rgba(255,255,255,.08)';
        g.fillRect(x(a), 0, x(b) - x(a), H);
        g.fillStyle = left ? '#ff9b9b' : '#a2a8b8';
        g.fillText(kind, Math.min(x(a) + 4, W - g.measureText(kind).width - 4), 26);
      }
    }
    g.fillStyle = '#6b7183';
    for (const f of [100, 1000, 10000]) { g.fillRect(x(f), 0, 1, H); g.fillText(hz(f), x(f) + 5, H - 8); }
    const n = c.slope / 6, keep = (ratio) => 1 / Math.sqrt(1 + ratio ** (2 * n));
    g.beginPath();
    for (let i = 0; i <= W; i += 4) {
      const f = 20 * 1000 ** (i / W);
      const level = compare ? 1 : (c.hpf ? keep(c.hpf / f) : 1) * (c.lpf ? keep(f / c.lpf) : 1);
      const y = H - 30 - level * (H - 66);
      i ? g.lineTo(i, y) : g.moveTo(i, y);
    }
    g.strokeStyle = compare ? '#a2a8b8' : '#5fc9ee';
    g.lineWidth = 5;
    g.stroke();
  }
  // Se juzga al soltar (pasar por un valor mientras se busca no cuenta) y solo el filtro que se ha tocado:
  // lo que ya venía mal puesto en el otro no es culpa de quien juega
  function judgeFilter(k) {
    const id = M.evaluate(S).src[S.sel], c = S.ch[S.sel];
    if (!id || P.free) return;
    if (k === 'hpf' && M.thin(c, id)) record('filtro', `El corta graves le quitó cuerpo a ${ART[id]}.`);
    if (k === 'lpf' && M.dull(c, id)) record('filtro', `El corta agudos dejó ${ART[id]} sin brillo.`);
  }
  function filterButton(b) {
    if (b.dataset.sel) S.sel = b.dataset.sel;
    else if (b.dataset.f === 'cmp') compare = !compare;
    else {
      const c = S.ch[S.sel], k = b.dataset.f;
      compare = false;
      touched.add('filtro');
      if (k === 'slope') c.slope = c.slope === 24 ? 12 : 24;
      else if (c[k]) { c['last' + k] = c[k]; c[k] = 0; }
      else c[k] = c['last' + k] || (k === 'hpf' ? 100 : 12500);
      judgeFilter(k);
    }
    Au.sfx('tick');
    update();
  }

  // ---------- Montar el nivel ----------
  // En el móvil tumbado los nodos van en columnas centradas, según lo que miden.
  // El panel de filtros va al final, donde no tapa ningún cable
  const COLS = [['bass'], ['mic', 'con', 'di'], ['desk'], ['amp', 'mon'], ['pal', 'par'], ['fil']];
  function columns() {
    const cols = COLS.map(c => c.filter(id => nodes[id])).filter(c => c.length);
    const height = c => c.reduce((h, id) => h + nodes[id].offsetHeight + 10, -10);
    const tallest = Math.max(...cols.map(height));
    const at = {};
    let x = 0;
    for (const c of cols) {
      let y = (tallest - height(c)) / 2;
      for (const id of c) { at[id] = [x, y]; y += nodes[id].offsetHeight + 10; }
      x += Math.max(...c.map(id => nodes[id].offsetWidth)) + 32;
    }
    // El bajo, a la altura de su caja de inyección
    if (at.bass && at.di) at.bass[1] = at.di[1];
    return at;
  }
  function arrange() {
    const at = short() ? columns() : places(L.nodes);
    for (const [id, n] of Object.entries(nodes)) [n.style.left, n.style.top] = at[id].map(x => x + 'px');
    hang();
  }
  // El panel de filtros crece según los mandos que tenga: en apaisado cuelga debajo de la mesa
  // y en vertical apoya sobre la fila que le sigue, sin dejar hueco
  function hang() {
    const box = nodes.fil;
    if (!box) return;
    if (mode() === 'wide') box.style.top = nodes.desk.offsetTop + nodes.desk.offsetHeight + 14 + 'px';
    else if (mode() === 'tall') box.style.top = 336 - box.offsetHeight + 'px';
  }
  function load(i) {
    li = i;
    L = M.LEVELS[i];
    pi = 0;
    P = L.parts[0];
    S = M.start(L);
    sel = drag = null;
    T = Pr.tally();
    won = started = between = false;
    clearTimeout(later);
    closePop();
    $$('.node', world).forEach(n => n.remove());
    Object.keys(nodes).forEach(k => delete nodes[k]);
    paths.forEach(g => g.remove());
    paths.clear();
    for (const id of L.nodes) {
      const [name, color] = NODES[id];
      const el = document.createElement('section');
      el.className = `node ${id}${['mon', 'pal', 'par'].includes(id) ? ' speaker' : ''}`;
      el.dataset.node = id;
      el.style.cssText = `--c:${color}`;
      el.setAttribute('aria-label', name);
      el.innerHTML = `<header><h2>${name}</h2>${['desk', 'amp', 'mon'].includes(id) ? power(id) : ''}</header><div class="body">${BODY[id]()}</div>`;
      world.appendChild(el);
      nodes[id] = el;
    }
    const song = Au.SONGS[songOf(i)];
    $('#now').textContent = `${song.style}: ${song.title}`;
    Au.song(songOf(i));
    screen.hidden = true;
    begin();
    arrange();
    fit();
  }
  // Empieza la parte en curso
  function begin() {
    $('#level-name').textContent = `${num(li)}. ${L.name}${L.parts.length > 1 ? ` · ${pi + 1}/${L.parts.length}` : ''}`;
    $('#say').textContent = P.brief;
    S.sel ||= 'ch1';
    compare = false;
    showFilters();
    // Lo que ya venía roto de casa no cuenta como fallo de quien juega
    const first = M.evaluate(S);
    was = { howl: first.howl, silent: !!M.silenced(first, P), clip: Object.values(first.meter).includes('hot') };
    failed = new Set();
    touched = new Set();
    update();
    // Entre partes pueden aparecer mandos nuevos y el panel cambia de alto
    if (nodes.fil && nodes.fil.style.top) { hang(); fit(); }
  }
  // Resuelta una parte, un momento para oírlo y a la siguiente: el registro sigue siendo el mismo
  function advance(wait = 1100) {
    between = true;
    closePop();
    Au.howl(false);
    closePart();
    later = setTimeout(() => {
      const done = P;
      P = L.parts[++pi];
      S = M.next(L, pi, S);
      sel = drag = turning = null;
      between = false;
      Au.sfx('win');
      // Entre pasos de tutorial no se tapa el sistema: se dice lo aprendido y se sigue
      const flow = done.quick && P.quick;
      if (!flow) card(done);
      begin();
      if (flow) $('#say').prepend(Object.assign(document.createElement('em'), { textContent: done.lesson }));
    }, wait);
  }
  // Resuelta la parte. Con filtros se espera a que quien juega quiera seguir: así puede comparar de oído
  const goOn = wait => pi < L.parts.length - 1 ? advance(wait) : win();

  // ---------- Cámara ----------
  const apply = () => {
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
    stage.style.backgroundPosition = `${cam.x}px ${cam.y}px`;
    stage.style.backgroundSize = `${24 * cam.z}px ${24 * cam.z}px`;
  };
  function fit() {
    const all = Object.values(nodes);
    if (!all.length) return;
    const x0 = Math.min(...all.map(n => n.offsetLeft)), y0 = Math.min(...all.map(n => n.offsetTop));
    const w = Math.max(...all.map(n => n.offsetLeft + n.offsetWidth)) - x0, h = Math.max(...all.map(n => n.offsetTop + n.offsetHeight)) - y0;
    const W = stage.clientWidth, H = stage.clientHeight, pad = narrow() ? 12 : short() ? 8 : 26;
    if (!W) return;
    // En vertical manda el ancho y se baja arrastrando; en apaisado cabe todo
    cam.z = narrow() ? Math.min((W - pad * 2) / w, 1.15) : Math.min((W - pad * 2) / w, (H - pad * 2) / h, 1.25);
    cam.x = (W - w * cam.z) / 2 - x0 * cam.z;
    cam.y = (narrow() ? pad : (H - h * cam.z) / 2) - y0 * cam.z;
    apply();
    drawWires();
  }
  function zoom(k, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) {
    const z = Math.max(.3, Math.min(2, cam.z * k));
    cam.x = cx - (cx - cam.x) * z / cam.z;
    cam.y = cy - (cy - cam.y) * z / cam.z;
    cam.z = z;
    apply();
  }

  // ---------- Cables ----------
  const center = p => {
    const r = $(`[data-p="${p}"]`, world).getBoundingClientRect(), w = world.getBoundingClientRect();
    return [(r.left + r.width / 2 - w.left) / cam.z, (r.top + r.height / 2 - w.top) / cam.z];
  };
  const curve = ([x1, y1], [x2, y2]) => {
    const d = Math.max(60, Math.abs(x2 - x1) * .5);
    return `M${x1} ${y1} C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}`;
  };
  const el = (tag, cls) => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); return e; };
  function drawWires() {
    const seen = new Set();
    for (const c of S.cables) {
      const key = c.a + '>' + c.b;
      seen.add(key);
      let g = paths.get(key);
      if (!g) {
        g = el('g');
        g.dataset.cable = key;
        g.style.setProperty('--c', `var(--${M.PORTS[c.a][0]})`);
        g.append(el('path', 'under'), el('path', 'line'), el('path', 'flow'), el('path', 'hitarea'), el('circle', 'mark'));
        wires.appendChild(g);
        paths.set(key, g);
      }
      const d = curve(center(c.a), center(c.b));
      $$('path', g).forEach(p => p.setAttribute('d', d));
      g.setAttribute('class', `${v?.port[c.a]?.length ? 'live' : ''}${c.tested && c.broken ? ' broken' : ''}`);
      const mark = $('.mark', g);
      if (c.tested) {
        const line = $('.line', g), m = line.getPointAtLength(line.getTotalLength() / 2);
        mark.setAttribute('cx', m.x);
        mark.setAttribute('cy', m.y);
        mark.setAttribute('r', 8);
      } else mark.setAttribute('r', 0);
    }
    paths.forEach((g, key) => { if (!seen.has(key)) { g.remove(); paths.delete(key); } });
  }
  function tempWire(p, x, y) {
    let t = $('.temp', wires);
    if (!t) { t = el('path', 'temp'); wires.appendChild(t); }
    t.style.setProperty('--c', `var(--${M.PORTS[p][0]})`);
    const w = world.getBoundingClientRect(), to = [(x - w.left) / cam.z, (y - w.top) / cam.z];
    t.setAttribute('d', M.PORTS[p][1] ? curve(center(p), to) : curve(to, center(p)));
  }
  const dropTemp = () => $('.temp', wires)?.remove();

  // ---------- Acciones ----------
  function shake(sound, text) {
    Au.sfx(sound);
    stage.classList.remove('hit');
    void stage.offsetWidth;
    stage.classList.add('hit');
    say(text);
  }
  // El motor dice por qué ha sonado; sin motivo, la maniobra era segura
  function hit(why, head = '¡Chasquido en los altavoces!') {
    if (why) shake('pop', head + ' ' + why);
  }
  function link(p, q) {
    sel = null;
    const r = M.connect(S, p, q);
    if (r.error !== undefined) {
      if (r.wrong) record('conexion', r.error);
      if (r.error) { say(r.error); Au.sfx('no'); }
      return update();
    }
    const why = M.plugDanger(S, r.cable);
    S.cables.push(r.cable);
    Au.sfx('plug');
    say(r.note || `Conectado: ${M.PORTS[r.cable.a][3]} con ${M.PORTS[r.cable.b][3]}.`);
    record('conexion', r.note);
    recordCable(r.cable, why);
    hit(why);
    update();
  }
  function openPop(cable, x, y) {
    popCable = cable;
    const r = stage.getBoundingClientRect();
    $('#pop-title').textContent = `${M.PORTS[cable.a][3]} → ${M.PORTS[cable.b][3]}`;
    pop.hidden = false;
    pop.style.left = Math.max(8, Math.min(r.width - 228, x - r.left - 110)) + 'px';
    pop.style.top = Math.max(8, Math.min(r.height - pop.offsetHeight - 8, y - r.top + 12)) + 'px';
    $('[data-cable=test]', pop).focus({ preventScroll: true });
  }
  function closePop() { pop.hidden = true; popCable = null; }
  pop.addEventListener('click', e => {
    const b = e.target.closest('[data-cable]');
    if (!b || !popCable) return;
    const c = popCable;
    closePop();
    if (b.dataset.cable === 'test') {
      c.tested = true;
      Au.sfx(c.broken ? 'no' : 'plug');
      say(c.broken ? 'El tester dice que ese cable está cortado. Quítalo y pon otro.' : 'Ese cable tiene continuidad: está bien.');
    } else {
      const why = M.plugDanger(S, c);
      S.cables.splice(S.cables.indexOf(c), 1);
      Au.sfx('unplug');
      say(`Cable quitado: ${M.PORTS[c.a][3]} y ${M.PORTS[c.b][3]} ya no están unidos.`);
      recordCable(c, why);
      hit(why);
    }
    update();
  });
  const cableAt = p => S.cables.find(c => c.a === p || c.b === p);
  function tapPort(p, x, y) {
    if (sel && sel !== p) return link(sel, p);
    if (sel === p) { sel = null; return update(); }
    const c = cableAt(p);
    if (c) return openPop(c, x, y);
    sel = p;
    say(`${M.PORTS[p][3]}: ahora toca el otro extremo.`);
    update();
  }

  function setKnob(n, k, value) {
    value = Math.max(0, Math.min(10, Math.round(value)));
    if (S.ch[n][k] === value) return;
    S.ch[n][k] = value;
    touched.add(k);
    Au.sfx('tick');
    update();
  }

  // ---------- Ratón y dedos ----------
  const pointers = new Map();
  let pan = null, mover = null, turning = null, pinch = 0;
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.pop, .zoom')) return;
    closePop();
    const kn = e.target.closest('.knob');
    if (kn) {
      turning = { id: e.pointerId, n: kn.dataset.ch, k: kn.dataset.k, y: e.clientY, from: S.ch[kn.dataset.ch][kn.dataset.k] };
      kn.focus({ preventScroll: true });
      stage.setPointerCapture(e.pointerId);
      return e.preventDefault();
    }
    const po = e.target.closest('.port');
    if (po) {
      drag = { id: e.pointerId, p: po.dataset.p, x: e.clientX, y: e.clientY, moved: false };
      stage.setPointerCapture(e.pointerId);
      return e.preventDefault();
    }
    // Sobre un cable se abre su menú al soltar
    const g = e.target.closest('g[data-cable]');
    if (g) { pan = { id: e.pointerId, x: e.clientX, y: e.clientY, cable: g.dataset.cable, moved: false, cx: cam.x, cy: cam.y }; return; }
    if (e.target.closest('button, input')) return;
    pointers.set(e.pointerId, e);
    stage.setPointerCapture(e.pointerId);
    const head = e.target.closest('.node > header');
    if (head && pointers.size === 1) {
      const n = head.parentElement;
      mover = { id: e.pointerId, n, x: e.clientX, y: e.clientY, l: n.offsetLeft, t: n.offsetTop };
    } else if (pointers.size === 1) {
      pan = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
      stage.classList.add('panning');
    } else { pan = mover = null; pinch = 0; }
  });
  stage.addEventListener('pointermove', e => {
    if (turning?.id === e.pointerId) return setKnob(turning.n, turning.k, turning.from + (turning.y - e.clientY) / 9);
    if (drag?.id === e.pointerId) {
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      if (!drag.moved) { drag.moved = true; if (!cableAt(drag.p)) { sel = drag.p; update(); } }
      if (sel === drag.p) tempWire(drag.p, e.clientX, e.clientY);
      return;
    }
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], r = stage.getBoundingClientRect();
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) zoom(d / pinch, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top);
      pinch = d;
      return;
    }
    if (mover?.id === e.pointerId) {
      mover.n.style.left = mover.l + (e.clientX - mover.x) / cam.z + 'px';
      mover.n.style.top = mover.t + (e.clientY - mover.y) / cam.z + 'px';
      return drawWires();
    }
    if (pan?.id === e.pointerId) {
      const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
      if (Math.hypot(dx, dy) > 5) pan.moved = true;
      if (!pan.cable) { cam.x = pan.cx + dx; cam.y = pan.cy + dy; apply(); }
    }
  });
  function release(e) {
    pointers.delete(e.pointerId);
    pinch = 0;
    stage.classList.remove('panning');
    if (turning?.id === e.pointerId) turning = null;
    if (mover?.id === e.pointerId) mover = null;
    if (drag?.id === e.pointerId) {
      const { p, moved } = drag;
      drag = null;
      dropTemp();
      if (e.type === 'pointercancel') { sel = null; return update(); }
      if (!moved) return tapPort(p, e.clientX, e.clientY);
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.port');
      if (target && target.dataset.p !== p) return link(p, target.dataset.p);
      if (cableAt(p)) say(`${M.PORTS[p][3]} ya tiene un cable. Tócalo para quitarlo.`);
      sel = null;
      return update();
    }
    if (pan?.id === e.pointerId) {
      const was = pan;
      pan = null;
      if (was.moved || e.type === 'pointercancel') return;
      if (was.cable) {
        const c = S.cables.find(c => c.a + '>' + c.b === was.cable);
        if (c) openPop(c, e.clientX, e.clientY);
      } else if (sel) { sel = null; update(); }
    }
  }
  stage.addEventListener('animationend', e => { if (e.animationName === 'hit') stage.classList.remove('hit'); });
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY * .0012), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  $$('[data-zoom]').forEach(b => b.addEventListener('click', () => b.dataset.zoom === 'fit' ? fit() : zoom(b.dataset.zoom === 'in' ? 1.2 : 1 / 1.2)));

  // ---------- Botones de los nodos ----------
  world.addEventListener('click', e => {
    const ft = e.target.closest('.ft');
    if (ft) return filterButton(ft);
    const po = e.target.closest('.port');
    // Con teclado no hay pointerdown: el conector se elige con Intro
    if (po && e.detail === 0) { const r = po.getBoundingClientRect(); return tapPort(po.dataset.p, r.left, r.bottom); }
    const t = e.target.closest('.tog');
    if (t) {
      const n = t.dataset.ch, k = t.dataset.t;
      const why = k === 'p48' ? M.phantomDanger(S, n) : '';
      // Sin nada enchufado no hay maniobra que valorar
      if (k === 'p48' && S.cables.some(c => c.b === n + '.i')) record('phantom', why);
      S.ch[n][k] = !S.ch[n][k];
      Au.sfx('tick');
      say(k === 'p48' ? `Phantom del canal ${n.slice(2)} ${S.ch[n][k] ? 'activada' : 'quitada'}.` : `Canal ${n.slice(2)} ${S.ch[n][k] ? 'silenciado' : 'abierto'}.`);
      hit(why);
      return update();
    }
    const pw = e.target.closest('[data-power]');
    if (pw) {
      const k = pw.dataset.power, why = M.powerDanger(S, k), wrong = M.wrongOrder(S, k);
      S.power[k] = !S.power[k];
      Au.sfx('power');
      say(`${NODES[k][0]}: ${S.power[k] ? 'encendido' : 'apagado'}.${wrong ? ' Ojo: ' + wrong : ''}`);
      record('orden', why || wrong);
      hit(why);
      update();
    }
  });
  world.addEventListener('input', e => {
    if (e.target.matches('[data-main]')) S.main = Number(e.target.value);
    else if (e.target.matches('input[data-ch]')) { S.ch[e.target.dataset.ch][e.target.dataset.k] = Number(e.target.value); touched.add(e.target.dataset.k); }
    else if (e.target.matches('input[data-f]')) {
      const k = e.target.dataset.f === 'hfreq' ? 'hpf' : 'lpf';
      S.ch[S.sel][k] = (k === 'hpf' ? M.HPF : M.LPF)[e.target.value];
      compare = false;
      touched.add('filtro');
    } else return;
    update();
  });
  world.addEventListener('change', e => { if (e.target.matches('input[data-f]')) judgeFilter(e.target.dataset.f === 'hfreq' ? 'hpf' : 'lpf'); });
  world.addEventListener('keydown', e => {
    const kn = e.target.closest('.knob');
    if (!kn) return;
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 }[e.key];
    if (!d) return;
    e.preventDefault();
    setKnob(kn.dataset.ch, kn.dataset.k, S.ch[kn.dataset.ch][kn.dataset.k] + d);
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    closePop();
    if (sel) { sel = null; update(); }
  });

  // ---------- Pintar el estado ----------
  function update() {
    v = M.evaluate(S);
    stage.classList.toggle('wiring', !!sel);
    $$('.port', world).forEach(b => {
      const p = b.dataset.p, c = cableAt(p), other = c && (c.a === p ? c.b : c.a);
      b.classList.toggle('on', !!c);
      b.classList.toggle('sel', sel === p);
      b.classList.toggle('can', !!sel && sel !== p && M.connect(S, sel, p).error === undefined);
      b.setAttribute('aria-label', `${M.PORTS[p][3]}, ${M.CABLES[M.PORTS[p][0]]}${other ? ', conectado a ' + M.PORTS[other][3] : ', libre'}`);
      b.title = M.PORTS[p][3];
    });
    $$('.knob', world).forEach(k => {
      const value = S.ch[k.dataset.ch][k.dataset.k];
      k.style.setProperty('--v', value / 10);
      k.setAttribute('aria-valuenow', value);
      $('b', k).textContent = value;
    });
    $$('input[data-ch]', world).forEach(i => { i.value = S.ch[i.dataset.ch][i.dataset.k]; });
    const main = $('[data-main]', world);
    if (main) main.value = S.main;
    paintFilters();
    // Lo que lleva recorrido cada fader, para pintar su carril
    $$('input[type=range]', world).forEach(i => i.style.setProperty('--v', 100 * (i.value - i.min) / (i.max - i.min)));
    mark();
    $$('.tog', world).forEach(t => t.setAttribute('aria-pressed', S.ch[t.dataset.ch][t.dataset.t]));
    $$('[data-power]', world).forEach(b => {
      const on = S.power[b.dataset.power];
      b.setAttribute('aria-pressed', on);
      b.textContent = on ? 'ON' : 'OFF';
      b.setAttribute('aria-label', `${NODES[b.dataset.power][0]}, ${on ? 'encendido' : 'apagado'}`);
    });
    $$('[data-chips]', world).forEach(box => {
      const spk = box.dataset.chips, list = v[spk];
      // Lo que falta en este altavoz: en el móvil tumbado sustituye a la lista de objetivos
      const todo = P.goals.filter(([s, id, want = true]) => s === spk && want && !list.some(x => x.id === id));
      const fil = x => v.noise[x.id].length ? ' con ' + v.noise[x.id].join(' y ') : M.thin(v.fil[x.id], x.id) ? ' sin cuerpo' : M.dull(v.fil[x.id], x.id) ? ' sin brillo' : '';
      const fault = x => x.howl ? ' acopla' : x.clip ? ' distorsiona' : P.goals.some(([s, id, want]) => s === spk && id === x.id && want === false) ? ' sobra' : fil(x);
      box.innerHTML = (list.length
        ? list.map(x => `<span class="chip${fault(x) ? ' bad' : ''}">${M.SRC[x.id]}${fault(x)}</span>`).join('')
        : '<span class="quiet">en silencio</span>') + todo.map(([, id]) => `<span class="chip todo">${M.SRC[id]}</span>`).join('');
    });
    // Los marcados como «extra» no se ven en los altavoces: en el móvil tumbado se quedan en la lista
    $('#goals').innerHTML = P.goals.map(g => `<li class="${M.met(v, g, S) ? 'on' : ''}${['off', 'sin', 'entero'].includes(g[0]) || g[2] === false ? ' extra' : ''}">${M.goalName(g)}</li>`).join('');
    const silent = !!M.silenced(v, P);
    const clip = Object.values(v.meter).includes('hot');
    if (!won) {
      if (clip && !was.clip) {
        record('ganancia', 'La ganancia llegó al rojo y el canal recortó.');
        say('El medidor ha llegado al rojo: el canal recorta. Baja la ganancia.');
      }
      if (v.howl && !was.howl) {
        record('acople', 'El micro recogió su propio monitor y empezó a pitar.');
        hit('El micro está recogiendo su propio monitor: baja el envío o la ganancia.', '¡Acople!');
      }
      if (silent && !was.silent) {
        record('directo', 'La sala se quedó en silencio en pleno concierto.');
        shake('no', '¡La sala se ha quedado en silencio! En directo, silencia solo el canal que vayas a tocar.');
      }
    }
    was = { howl: v.howl, silent, clip };
    Au.howl(v.howl && !won && screen.hidden);
    drawWires();
    Au.set(compare ? M.evaluate(M.unfiltered(S)) : v);
    paint(performance.now() / 1000);
    const ready = !won && !between && screen.hidden && M.solved(S, P);
    $('#go').hidden = !(ready && P.fx);
    if (ready && !P.fx) goOn();
  }

  // ---------- Visores: la forma de onda de cada nodo y las ondas de los altavoces ----------
  const WAVE = {
    mic: t => (Math.sin(t * 29) * .6 + Math.sin(t * 61) * .25) * (.55 + .45 * Math.sin(t * 4.3)),
    con: t => Math.sin(t * 190) * Math.exp(-((t * 2.2) % 1) * 7) + Math.sin(t * 310) * .12,
    bass: t => Math.sin(t * 13) * (.45 + .45 * Math.exp(-((t * 1.8) % 1) * 3))
  };
  const sample = (list, t) => {
    let y = 0;
    for (const x of list) y += WAVE[x.id](t) * (x.clip ? 2.4 : 1);
    y /= Math.sqrt(list.length || 1);
    return list.some(x => x.clip) ? Math.max(-.55, Math.min(.55, y)) : Math.max(-1, Math.min(1, y));
  };
  function trace(g, list, t, x, w, h) {
    g.beginPath();
    for (let i = 0; i <= w; i += 3) {
      const y = h / 2 - sample(list, t + i / w * 1.4) * h * .4;
      i ? g.lineTo(x + i, y) : g.moveTo(x, y);
    }
    g.lineWidth = 3;
    g.strokeStyle = list.some(x => x.clip || x.howl) ? '#ff6b6b' : list.length ? '#a6e35f' : '#555b6b';
    g.stroke();
  }
  function paint(t) {
    if (!v) return;
    if (still) t = 0;
    $$('canvas[data-view]', world).forEach(c => {
      const g = c.getContext('2d'), id = c.dataset.view, W = c.width, H = c.height;
      g.clearRect(0, 0, W, H);
      if (id.includes('.')) return trace(g, v.port[id] || [], t, 0, W, H);
      const list = v[id], on = list.length > 0;
      const push = on ? Math.abs(sample(list, t)) * 7 : 0;
      g.fillStyle = '#343946';
      g.beginPath(); g.arc(70, H / 2, 58, 0, 7); g.fill();
      g.fillStyle = on ? '#c9cede' : '#6b7183';
      g.beginPath(); g.arc(70, H / 2, 34 + push, 0, 7); g.fill();
      g.fillStyle = '#20232c';
      g.beginPath(); g.arc(70, H / 2, 13 + push / 2, 0, 7); g.fill();
      if (!on) return;
      g.strokeStyle = list.some(x => x.clip || x.howl) ? '#ff6b6b' : '#a6e35f';
      g.lineWidth = 6;
      for (let i = 0; i < 4; i++) {
        const k = (t * 1.6 + i / 4) % 1;
        g.globalAlpha = 1 - k;
        g.beginPath(); g.arc(70, H / 2, 72 + k * 200, -.6, .6); g.stroke();
      }
      g.globalAlpha = 1;
    });
    $$('[data-meter]', world).forEach(m => {
      const n = m.dataset.meter;
      const list = n === 'main' ? v.main : v.meter[n] ? [{ id: v.src[n], clip: v.meter[n] === 'hot' }] : [];
      const size = n === 'main' ? S.main / 10 : S.ch[n].gain / 10;
      let lv = list.length ? 28 + size * 55 + Math.abs(sample(list, t)) * 22 - 12 : 0;
      if (list.some(x => x.clip)) lv = 92 + Math.random() * 8;
      m.style.setProperty('--lv', Math.min(100, lv).toFixed(0));
    });
  }
  let frame = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (still || document.hidden || now - frame < 33) return;
    frame = now;
    if (screen.hidden) paint(now / 1000);
  }

  // ---------- Partida ----------
  function show(html) {
    screen.innerHTML = `<div class="sheet">${html}</div>`;
    screen.hidden = false;
    screen.scrollTop = 0;
    $('button', screen)?.focus({ preventScroll: true });
  }
  function win() {
    closePart();
    won = true;
    closePop();
    mark();
    $('#go').hidden = true;
    const after = M.LEVELS[li + 1];
    const forward = !after ? '' : `<button type="button" class="btn main" data-go="${li + 1}">${after.phase === L.phase ? 'Siguiente nivel' : `Fase ${after.phase + 1}: ${M.PHASES[after.phase].name}`}</button>`;
    Au.howl(false);
    const before = Pr.save(L.id, T);
    // Un momento para oírlo antes de tapar el sistema
    setTimeout(() => {
      if (!won) return;
      Au.sfx('win');
      show(`<h2>${P.goals.some(g => g[0] === 'off') ? 'Recogido' : '¡Suena!'}</h2>
        <p class="done">${P.found ? P.found.join('. ') + '. ' : ''}${P.lesson}</p>
        ${Pr.report(T, before)}
        <div class="row-btns">${forward}
          <button type="button" class="btn" data-act="retry">Repetir</button>
          <button type="button" class="btn" data-act="stats">Mi progreso</button>
          <button type="button" class="btn" data-act="menu">Ver niveles</button>
          <button type="button" class="btn" data-act="listen">Seguir escuchando</button></div>`);
    }, 1100);
  }
  // La ficha de la parte, antes de tocar. Entre partes recuerda lo que se acaba de resolver
  function card(done) {
    const n = L.parts.length;
    const extra = P.keep ? '<p>El concierto está en marcha: no dejes la sala en silencio.</p>' : '';
    const past = done ? `<p class="done">${done.found ? done.found.join('. ') + '. ' : ''}${done.lesson}</p>` : '';
    show(`<h2>${num(li)}. ${L.name}</h2>${past}${n > 1 ? `<p class="step">Parte ${pi + 1} de ${n}: ${P.name}</p>` : ''}<p>${P.brief}</p>${extra}
      <h3>Para superarlo</h3><ul class="brief-goals">${P.goals.map(g => `<li>${M.goalName(g)}</li>`).join('')}</ul>
      <div class="row-btns"><button type="button" class="btn main" data-act="listen">${done ? 'Seguir' : 'Empezar'}</button><button type="button" class="btn" data-act="menu">Ver niveles</button></div>`);
    Au.howl(false);
  }
  function intro(i) {
    load(i);
    card();
  }
  // ---------- El mapa: un nodo por nivel, unidos por un cable que se enciende al terminarlos ----------
  const KIND = { 'Tutorial': 'var(--src)', 'Montar': 'var(--desk)', 'En directo': 'var(--amp)', 'Averías': '#b8474a' };
  // Los nodos van en zigzag: cada fila se recorre en sentido contrario a la anterior
  function drawMap() {
    $$('.map', screen).forEach(map => {
      const list = $$('.level', map), svg = $('svg', map);
      const cols = Math.max(1, Math.floor(map.clientWidth / 210));
      map.style.setProperty('--cols', cols);
      list.forEach((n, i) => {
        const row = Math.floor(i / cols), col = i % cols;
        n.style.gridArea = `${row + 1} / ${(row % 2 ? cols - 1 - col : col) + 1}`;
      });
      const box = map.getBoundingClientRect();
      const at = list.map(n => {
        const r = n.getBoundingClientRect();
        return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top, x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
      });
      svg.innerHTML = at.slice(1).map((b, i) => {
        const a = at[i], same = Math.abs(a.y - b.y) < 4, right = b.x > a.x;
        const from = same ? [right ? a.r : a.l, a.y] : [a.x, a.b];
        const to = same ? [right ? b.l : b.r, b.y] : [b.x, b.t];
        const d = `M${from} C${same ? [(from[0] + to[0]) / 2, from[1]] : [from[0], from[1] + 26]} ${same ? [(from[0] + to[0]) / 2, to[1]] : [to[0], to[1] - 26]} ${to}`;
        return `<g class="${list[i].dataset.done ? 'live' : ''}"><path d="${d}"/><circle cx="${from[0]}" cy="${from[1]}" r="5"/><circle cx="${to[0]}" cy="${to[1]}" r="5"/></g>`;
      }).join('');
    });
  }
  addEventListener('resize', () => { if (!screen.hidden) drawMap(); });
  function menu() {
    closePop();
    const data = Pr.read();
    const next = M.LEVELS.findIndex(l => !data[l.id]);
    const playing = started && !won;
    const state = e => !e ? '' : Pr.failed(e) ? Pr.things(Pr.failed(e)) : 'Sin errores';
    const node = (l, i) => `<button type="button" class="level${data[l.id] ? ' done' : i === next ? ' next' : ' ahead'}" data-go="${i}"${data[l.id] ? ' data-done="1"' : ''} style="--c:${KIND[l.chapter]}">
      <em><b>${num(i)}</b>${l.chapter}</em><span>${l.name}</span><small>${Au.SONGS[songOf(i)].style}${l.parts.length > 1 ? ` · ${l.parts.length} partes` : ''}</small><small class="state">${state(data[l.id])}</small></button>`;
    // La frase en inglés es la que pide Telefunken para poder usar sus grabaciones
    const credits = `<div class="credits"><h3>La música</h3><ul>${Au.SONGS.map(s => `<li>${s.title}</li>`).join('')}</ul>
      <p lang="en">All audio files have been engineered and recorded by TELEFUNKEN Elektroakustik and are presented for educational and demonstrational purposes only.</p>
      <p>Grabaciones de <a href="https://www.telefunken-elektroakustik.com/pages/livefromthelab" target="_blank" rel="noopener">Live From The Lab</a>, con los derechos de sus autores e intérpretes.</p>
      <button type="button" class="btn" data-act="factory">Restablecer de fábrica</button></div>`;
    const phase = (p, n) => `<h3>Fase ${n + 1} · ${p.name} <small>${p.about}</small></h3><div class="map"><svg aria-hidden="true"></svg>${M.LEVELS.map((l, i) => l.phase === n ? node(l, i) : '').join('')}</div>`;
    const go = playing ? '<button type="button" class="btn main" data-act="listen">Volver a la partida</button>'
      : next >= 0 ? `<button type="button" class="btn main" data-go="${next}">${next ? 'Seguir' : 'Empezar'}: ${M.LEVELS[next].name}</button>` : '';
    Au.set({ pal: [], par: [], mon: [] });
    Au.howl(false);
    show(`<h2>Banco de montaje</h2>
      <p class="turn-hint">Con el móvil en horizontal se ve todo el sistema a la vez.</p>${canFull ? '<button type="button" class="btn main turn" data-act="full">Jugar en horizontal</button>' : ''}
      <p>Arrastra cables de las salidas a las entradas, enciende, ajusta la mesa y haz que suene, como en un bolo de verdad.</p>
      <div class="row-btns">${go}<button type="button" class="btn" data-act="stats">Mi progreso</button><button type="button" class="btn" data-act="sound">${Au.on ? 'Sonido activado' : 'Sonido desactivado'}</button></div>
      ${M.PHASES.map(phase).join('')}${credits}`);
    drawMap();
    // Las letras cambian el alto de los nodos: cuando llegan se vuelven a tirar los cables
    document.fonts.ready.then(drawMap);
  }
  function stats() {
    closePop();
    Au.set({ pal: [], par: [], mon: [] });
    Au.howl(false);
    show(`${Pr.page(M.LEVELS)}<div class="row-btns"><button type="button" class="btn main" data-act="menu">Ver niveles</button></div>`);
  }
  const soundLabel = () => {
    $('#sound').textContent = Au.on ? 'Sonido: sí' : 'Sonido: no';
    $('#sound').setAttribute('aria-pressed', Au.on);
  };
  screen.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    Au.unlock();
    if (b.dataset.go !== undefined) return intro(Number(b.dataset.go));
    if (b.dataset.act === 'retry') return load(li);
    if (b.dataset.act === 'menu') return menu();
    if (b.dataset.act === 'stats') return stats();
    if (b.dataset.act === 'factory') {
      // Dos toques: en un equipo compartido se borra a propósito, no sin querer
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Pulsa otra vez para borrarlo todo'; return; }
      Pr.reset();
      return location.reload();
    }
    if (b.dataset.act === 'full') return toggleFull();
    if (b.dataset.act === 'sound') { Au.toggle(); soundLabel(); b.textContent = Au.on ? 'Sonido activado' : 'Sonido desactivado'; return; }
    screen.hidden = true;
    started = true;
    if (v) update();
  });
  $('#menu-btn').addEventListener('click', menu);

  // ---------- Pantalla completa y salida ----------
  function toggleFull() {
    if (document.fullscreenElement) return document.exitFullscreen();
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => window.screen.orientation?.lock?.('landscape'))
      .catch(() => { /* hay móviles que no dejan girar la pantalla: se juega igual */ });
  }
  $('#full').hidden = !canFull;
  $('#full').addEventListener('click', toggleFull);
  document.addEventListener('fullscreenchange', () => { $('#full').textContent = document.fullscreenElement ? 'Reducir' : 'Ampliar'; });
  // Dentro del escritorio del módulo se cierra la ventana; abierto solo, se vuelve al módulo
  const holder = window.frameElement;
  document.documentElement.classList.toggle('solo', !holder);
  $('#exit').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    if (holder) holder.closest('.win')?.querySelector('[data-win="close"]')?.click();
    else location.href = '../index.html';
  });
  $('#reset').addEventListener('click', () => { Au.unlock(); load(li); });
  $('#go').addEventListener('click', () => { $('#go').hidden = true; if (M.solved(S, P)) goOn(250); });
  $('#sound').addEventListener('click', () => { Au.unlock(); Au.toggle(); soundLabel(); });
  $('#hint').addEventListener('click', () => {
    if (won) return;
    const hint = M.hint(S, P);
    T.hints.push(hint);
    say(hint);
  });
  stage.addEventListener('pointerdown', () => { Au.unlock(); started = true; }, true);

  // Solo se reencuadra si cambia de verdad el hueco: un mensaje de dos líneas no debe mover la vista
  let size = [0, 0, mode()];
  new ResizeObserver(() => {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!L || !W || (W === size[0] && Math.abs(H - size[1]) < 70)) return;
    // Al girar el móvil los nodos cambian de sitio
    if (mode() !== size[2] || short()) arrange();
    size = [W, H, mode()];
    fit();
  }).observe(stage);
  soundLabel();
  // Debajo del menú ya está montado el primer nivel
  load(0);
  menu();
  requestAnimationFrame(loop);
  // El escritorio para el sonido al cerrar la ventana y lo recupera al volver a abrirla
  window.pausaBanco = Au.pause;
  window.reanudaBanco = Au.resume;
})();
