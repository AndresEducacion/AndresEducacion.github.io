// La mesa a escala: coge los mandos que ya ha creado interfaz.js y los coloca donde están en la superficie real.
// Las coordenadas salen del plano cenital del manual de la X32 Compact (apartado «Dimensions»), en sus propias unidades:
// el panel va de (150,143) a (909,770) y 1 unidad son unos 0,82 mm.
(() => {
  const A = window.Mesa;
  const K = 2, OX = 150, OY = 143, W = 760 * K, H = 627 * K;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  // Coloca un elemento con su centro en (x, y) del plano, relativo a la esquina «o» de la zona que lo contiene
  const at = (node, x, y, w, h, o = [OX, OY]) => {
    if (!node) return node;
    Object.assign(node.style, { left: (x - w / 2 - o[0]) * K + 'px', top: (y - h / 2 - o[1]) * K + 'px', width: w * K + 'px', height: h * K + 'px' });
    node.classList.add('hw');
    return node;
  };
  const box = (node, x1, y1, x2, y2, o) => at(node, (x1 + x2) / 2, (y1 + y2) / 2, x2 - x1, y2 - y1, o);
  const label = (node, text) => { if (node) node.dataset.label = text; return node; };

  const desk = $('.desk'), deck = el('div', 'deck'), art = el('div', 'art');
  deck.append(art, ...desk.children);
  deck.style.width = W + 'px';
  deck.style.height = H + 'px';
  desk.append(deck);

  // ---------- Serigrafía y piezas fijas ----------
  const paint = (cls, x1, y1, x2, y2, text) => art.appendChild(box(el('div', cls, text), x1, y1, x2, y2));
  const word = (text, x, y, cls = '') => art.appendChild(at(el('div', 'silk ' + cls, text), x, y, 70, 9));
  paint('base', 180, 143, 879, 770);
  paint('cheek left', 150, 143, 197, 770);
  paint('cheek right', 862, 143, 909, 770);
  paint('vent', 215, 147, 395, 168);
  paint('vent', 560, 147, 820, 168);
  paint('rest', 197, 712, 862, 770);
  for (const [x1, y1, x2, y2] of [[212, 194, 456, 234], [459, 194, 513, 234], [212, 236, 330, 314], [212, 316, 270, 390], [272, 316, 330, 390],
    [333, 236, 457, 390], [459, 236, 513, 390], [793, 403, 848, 486], [793, 492, 848, 624], [793, 628, 848, 704], [216, 398, 237, 700], [477, 398, 501, 700]]) paint('plate', x1, y1, x2, y2);
  // Cada canal va en su propio rectángulo redondeado
  for (const [x0, step, count] of [[255, 28.43, 8], [517.5, 28.7, 8], [757, 0, 1]])
    for (let n = 0; n < count; n++) paint('slot', x0 + n * step - 13.3, 399, x0 + n * step + 13.3, 704);
  paint('housing', 520, 176, 862, 388);
  paint('glass', 547, 206, 796, 322);
  paint('mic', 537, 372, 549, 380);
  word('MIC', 560, 376, 'small');
  paint('dot-led', 464, 226.5, 468, 230.5);
  word('ACCESS', 479, 229, 'small');
  // Las dos parejas de bandas que comparten tecla en la mesa real
  paint('bracket', 423.5, 270, 427.5, 298);
  word('HIGH 2', 413, 284, 'small');
  paint('bracket', 423.5, 323, 427.5, 351);
  word('LOW 2', 414, 337, 'small');
  // La escala impresa de los dos mandos de frecuencia: giran en escala logarítmica
  const scaleAt = (x, y, min, max, marks) => marks.forEach(([hz, text]) => {
    const a = (-135 + 270 * Math.log(hz / min) / Math.log(max / min)) * Math.PI / 180;
    art.appendChild(at(el('div', 'silk scale-mark', text), x + 22 * Math.sin(a), y - 22 * Math.cos(a), 14, 6));
  });
  scaleAt(300, 263, 20, 400, [20, 35, 55, 90, 140, 240, 400].map(f => [f, String(f)]));
  scaleAt(397, 311, 20, 20000, [[40, '40'], [120, '120'], [340, '340'], [1000, '1k'], [3300, '3k3'], [10000, '10k']]);

  // La corona de pilotos de cada encoder: trece puntos en tres cuartos de círculo
  deck.style.setProperty('--dots', [...Array(13)].map((_, n) => {
    const a = (n * 22.5 - 135) * Math.PI / 180;
    return `radial-gradient(circle at ${(50 + 44 * Math.sin(a)).toFixed(2)}% ${(50 - 44 * Math.cos(a)).toFixed(2)}%,#000 3.2px,transparent 4px)`;
  }).join());
  word('MESA COMPACT', 335, 182, 'brand');
  word('TALKBACK', 240, 202);
  word('MONITOR', 382, 204);
  word('USB', 486, 199);
  word('CONFIG / PREAMP', 246, 241, 'head');
  word('GATE', 240, 321, 'head');
  word('DYNAMICS', 300, 321, 'head');
  word('EQUALIZER', 395, 241, 'head');
  word('BUS MIXES', 486, 241, 'head');
  word('INPUTS', 226, 404);
  word('DAW', 489, 404, 'small');
  word('REMOTE', 489, 410, 'small');
  word('BUSES', 489, 464, 'small');
  word('SCENES', 820, 408, 'head');
  word('ASSIGN', 820, 497, 'head');
  word('MUTE GROUPS', 820, 631, 'head');
  word('SIMULADOR NO OFICIAL', 640, 191, 'brand small');
  for (const [x, y] of [[207, 210], [325, 224], [452, 208], [207, 300], [330, 330], [207, 388], [456, 388], [513, 300], [207, 420], [207, 560], [207, 690], [489, 450], [489, 690], [850, 450], [850, 700], [330, 705], [620, 705]]) paint('screw', x - 4, y - 4, x + 4, y + 4);

  // Las teclas sueltas de la mesa. Aquí solo se colocan: lo que hacen está en pro-extra.js
  const hard = (x, y, w, h, text, ctl, help, cls = '') => {
    const b = el('button', 'key ' + cls, help.split(':')[0]);
    b.type = 'button';
    b.dataset.ctl = ctl;
    b.dataset.help = help;
    b.setAttribute('aria-label', help.split(':')[0]);
    label(b, text);
    return art.appendChild(at(b, x, y, w, h));
  };
  hard(228, 219, 18, 13, 'TALK A', 'talk-a', 'Talk A: habla a los músicos, por sus monitores. Púlsalo otra vez para callar.');
  hard(251, 219, 18, 13, 'TALK B', 'talk-b', 'Talk B: habla a la sala. Púlsalo otra vez para callar.');
  hard(382, 219, 18, 13, 'DIM', 'dim', 'Dim: baja de golpe lo que escuchas con Solo. La sala no cambia.');
  hard(445, 224, 13, 10, 'VIEW', 'view-monitor', 'View de Monitor: ajustes de Monitor y destinos del Talkback.', 'mini');
  paint('usb', 462, 205, 482, 216);
  word('DATA/AUDIO', 475, 221, 'small');
  hard(501, 224, 13, 10, 'VIEW', 'view-usb', 'View de USB: graba la mezcla de sala y escúchala.', 'mini');
  hard(472, 312, 18, 13, 'MONO BUS', 'mono', 'Mono Bus: manda el canal elegido también al altavoz central (M/C).');
  hard(489, 425, 17, 15, '', 'daw', 'DAW Remote: los faders de la derecha pasan a mandar en el programa de grabación.');
  hard(778, 334, 14, 13, 'LAYER ▲', 'layer-up', 'Layer arriba: pasa de capa en la pantalla (bandas de la EQ, bloques de Sends, vistas de Meters).', 'mini');
  hard(778, 358, 14, 13, '▼', 'layer-down', 'Layer abajo: pasa de capa en la pantalla (bandas de la EQ, bloques de Sends, vistas de Meters).', 'mini');
  hard(801, 420, 18, 13, 'UNDO', 'undo', 'Undo: deshace la última escena cargada.');
  hard(829, 420, 18, 13, 'GO', 'go', 'Go: carga la escena elegida.');
  hard(801, 445, 14, 11, 'PREV', 'prev', 'Prev: elige la escena anterior de la lista.', 'mini');
  hard(829, 445, 14, 11, 'NEXT', 'next', 'Next: elige la escena siguiente de la lista.', 'mini');
  for (let n = 0; n < 8; n++) hard(801 + (n % 2) * 28, 511 + Math.floor(n / 2) * 24, 18, 13, String(n + 1), 'assign' + n, `Assign ${n + 1}: hace lo que tú le asignes (View de Assign).`);
  hard(838, 606, 13, 10, 'VIEW', 'view-assign', 'View de Assign: elige qué hace cada botón del 1 al 8.', 'mini');
  // Los seis encoders de la pantalla siguen ahí aunque la página no los use
  for (let n = 0; n < 6; n++) art.appendChild(at(el('div', 'stub'), 551 + (n * 62.333 + 31) / 2, 350, 19, 19));

  // Teclas de página de la pantalla: pasan a la pestaña de al lado
  [[-1, 809, '◀'], [1, 828, '▶']].forEach(([dir, x, sign]) => {
    const b = el('button', 'key mini', sign);
    b.type = 'button';
    b.dataset.help = 'Page Select: pasa a la página de al lado en la pantalla.';
    b.addEventListener('click', () => {
      const tabs = $$('#screen .subtabs .tab'), now = tabs.findIndex(t => t.getAttribute('aria-pressed') === 'true');
      tabs[now + dir]?.click();
    });
    b.setAttribute('aria-label', dir < 0 ? 'Página anterior' : 'Página siguiente');
    art.appendChild(at(b, x, 347, 17, 13));
    word(sign, x, 358, 'small');
  });
  word('PAGE SELECT', 818, 367, 'small');

  // Los seis botones de Mute Group de la superficie: estos sí funcionan
  const groups = [...Array(6)].map((_, n) => {
    const b = el('button', 'key mgkey', 'Mute Group ' + (n + 1));
    b.type = 'button';
    b.dataset.help = `Mute Group ${n + 1}: calla a la vez a todos sus canales. Se asignan en el Home de cada canal.`;
    b.addEventListener('click', () => { A.state.mg[n].on = !A.state.mg[n].on; A.changed(); });
    label(b, String(n + 1));
    art.appendChild(at(b, 801 + (n % 2) * 28, 642 + Math.floor(n / 2) * 24, 18, 13));
    return b;
  });

  // Phones Level: es el volumen de los auriculares, el mismo de la barra de arriba
  const volume = $('#volume'), phones = el('div', 'knob phones'), phonesDial = el('span', 'dial');
  phones.tabIndex = 0;
  phones.setAttribute('role', 'slider');
  phones.setAttribute('aria-label', 'Phones Level');
  phones.dataset.help = 'Phones Level: el volumen de tus auriculares. No cambia nada en la mesa.';
  phones.append(phonesDial, el('span', 'lbl', 'PHONES LEVEL'));
  art.appendChild(at(phones, 414, 216, 40, 40));
  const setVolume = v => {
    volume.value = Math.max(0, Math.min(1, v));
    volume.dispatchEvent(new Event('input'));
  };
  const paintPhones = () => {
    phonesDial.style.setProperty('--a', volume.value * 270 + 'deg');
    phones.setAttribute('aria-valuenow', Math.round(volume.value * 100));
  };
  let from = null;
  phones.addEventListener('pointerdown', e => { e.preventDefault(); phones.setPointerCapture(e.pointerId); from = { y: e.clientY, v: +volume.value }; });
  phones.addEventListener('pointermove', e => { if (from) setVolume(from.v + (from.y - e.clientY) / 170); });
  phones.addEventListener('pointerup', () => { from = null; });
  phones.addEventListener('wheel', e => { e.preventDefault(); setVolume(+volume.value - Math.sign(e.deltaY) * .03); }, { passive: false });
  phones.addEventListener('keydown', e => {
    const step = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05 }[e.key];
    if (step) { e.preventDefault(); setVolume(+volume.value + step); }
  });
  volume.addEventListener('input', paintPhones);
  paintPhones();

  // ---------- Channel Strip ----------
  const stripAt = [208, 194];
  const strip = box($('#strip'), 208, 194, 515, 392);
  const s = sel => strip.querySelector(sel);
  const byAt = key => s(`[data-at="${key}"]`);
  const knobAt = (key, x, y, text) => {
    const k = byAt(key);
    if (!k) return;
    at(k, x, y + 5, 40, 46, stripAt);
    k.querySelector('.lbl').textContent = text;
  };
  const keyAt = (node, x, y, w, h, text) => label(at(node, x, y, w, h, stripAt), text);
  knobAt('gain', 240, 263, 'GAIN');
  knobAt('lowcut-freq', 300, 263, 'FREQUENCY');
  knobAt('gate-thr', 240, 341, 'THRESHOLD');
  knobAt('comp-thr', 300, 341, 'THRESHOLD');
  knobAt('eq-q', 382, 263, 'Q');
  knobAt('eq-freq', 397, 311, 'FREQ');
  knobAt('eq-gain', 364, 342, 'GAIN');
  knobAt('pan', 485, 341, 'PAN / BAL');
  keyAt(byAt('p48'), 228, 297, 17, 13, '48V');
  keyAt(byAt('phase'), 251, 297, 17, 13, 'Ø');
  keyAt(byAt('lowcut-btn'), 289, 297, 17, 13, 'LOW CUT');
  keyAt(byAt('pre-view'), 316, 303, 13, 10, 'VIEW');
  keyAt(byAt('gate-btn'), 228, 376, 17, 13, 'GATE');
  keyAt(byAt('gate-view'), 259, 382, 13, 10, 'VIEW');
  keyAt(byAt('comp-btn'), 289, 376, 17, 13, 'COMPRESSOR');
  keyAt(byAt('dyn-view'), 316, 382, 13, 10, 'VIEW');
  keyAt(byAt('eq-btn'), 352, 376, 17, 13, 'EQ');
  keyAt([...strip.querySelectorAll('.sec-eq .key')].find(b => b.textContent === 'Mode'), 376, 376, 17, 13, 'MODE');
  keyAt(byAt('eq-view'), 445, 382, 13, 10, 'VIEW');
  strip.querySelectorAll('.bands .key').forEach((b, n) => keyAt(b, 437, 271 + n * 26.3, 17, 13, ['HIGH', 'HIGH MID', 'LOW MID', 'LOW'][n]));
  at(s('.modes'), 344, 292, 16, 54, stripAt);
  keyAt(byAt('sends-view'), 488, 258, 13, 10, 'MIX BUS SENDS');
  keyAt(byAt('lr-btn'), 472, 376, 17, 13, 'MAIN LR BUS');
  keyAt(byAt('bus-view'), 500, 382, 13, 10, 'VIEW');

  // Las dos columnas de pilotos del Channel Strip: nivel de entrada y reducción de ganancia
  const ladder = (x, y, h, marks) => {
    const n = at(el('div', 'ladder-marks'), x + 8, y, 10, h, stripAt);
    marks.forEach(m => n.append(el('span', '', m)));
    strip.append(n);
  };
  const channel = () => A.state.sel.t === 'ch' ? A.state.sel.i : -1;
  const input = A.meter(l => channel() < 0 ? -90 : l.ch[channel()], 'meter ladder');
  strip.append(at(input, 262, 265, 5, 40, stripAt));
  ladder(262, 265, 40, ['CLIP', '−6', '−12', '−18', '−30', 'SIG']);
  const gr = el('div', 'meter ladder gr');
  gr.append(el('i', 'fill'));
  strip.append(at(gr, 262, 341, 5, 40, stripAt));
  ladder(262, 341, 40, ['2', '4', '6', '10', '18', '30']);

  // ---------- Pantalla ----------
  const screenAt = [515, 174];
  const screen = box($('#screen'), 515, 174, 865, 395);
  box(screen.querySelector('.view-col'), 551, 212, 738, 318, screenAt);
  const lr = box(screen.querySelector('.side-meters'), 752, 217, 791, 308, screenAt);
  lr.querySelectorAll('small').forEach(n => { if (n.textContent === 'S') n.textContent = 'M/C'; });
  const HW_CATS = ['home', 'meters', 'routing', 'setup', 'library', 'effects', 'mute', 'utility'];
  screen.querySelectorAll('.cat').forEach(b => {
    const n = HW_CATS.indexOf(b.dataset.tab);
    if (n >= 0) at(b, 819.5, 214.5 + n * 14.85, 33, 12, screenAt);
    else {                                   // Scenes no está junto a la pantalla: es el View de la sección Scenes
      label(at(b, 838, 472, 13, 10, screenAt), 'VIEW');
      b.classList.add('to-scenes');
    }
  });

  // ---------- Faders ----------
  const surfaceAt = [170, 392];
  box($('.surface'), 170, 392, 852, 706);
  const bankIn = box($('#bank-in'), 215, 396, 474, 704, surfaceAt);
  const middle = box($('.middle'), 476, 396, 503, 704, surfaceAt);
  const bankGrp = box($('#bank-grp'), 503, 396, 738, 704, surfaceAt);
  const bankMain = box($('#bank-main'), 740, 396, 776, 704, surfaceAt);
  const IN_NAMES = ['CH 1-8', 'CH 9-16', 'CH 17-24', 'CH 25-32', 'AUX / USB', 'FX RTN', 'BUS 1-8', 'BUS 9-16'];
  bankIn.querySelectorAll('.layer').forEach((b, n) => label(at(b, 226, 426 + n * 29.86, 17, 15, [215, 396]), IN_NAMES[n]));
  const GRP_NAMES = ['DCA 1-8', 'BUS 1-8', 'BUS 9-16', 'MTX\nMAIN C'];
  middle.querySelectorAll('.layer').forEach((b, n) => label(at(b, 489, 546 + n * 29.8, 17, 15, [476, 396]), GRP_NAMES[n]));
  label(at($('#sof'), 489, 486, 17, 15, [476, 396]), 'SENDS\nON FADER');

  const strips = (bank, x0, step, bankX) => bank.querySelectorAll('.strip').forEach((node, n) => {
    const x = x0 + n * step, o = [x - 14, 398], q = sel => node.querySelector(sel);
    box(node, x - 14, 398, x + 14, 702, [bankX, 396]);
    label(at(q('.sel'), x, 407, 18, 13, o), 'SELECT');
    at(q('.led.c'), x, 427, 6, 4, o);
    at(q('.meter'), x - 3, 447, 5, 31, o);
    at(q('.led.g'), x, 465, 6, 4, o);
    label(at(q('.solo'), x, 477, 18, 13, o), 'SOLO');
    at(q('.scribble'), x, 500, 26, 19, o);
    label(at(q('.mute'), x, 527, 18, 13, o), 'MUTE');
    at(q('.fader'), x, 624, 26, 136, o);
    at(q('.db'), x, 697, 27, 8, o);
  });
  strips(bankIn, 255, 28.43, 215);
  strips(bankGrp, 517.5, 28.7, 503);
  strips(bankMain, 757, 0, 740);
  label(at($('#clear-solo'), 757, 452, 17, 13, [740, 396]), 'CLEAR SOLO');
  // Los niveles impresos junto a la columna de pilotos de cada canal
  [bankIn, bankGrp].forEach(bank => bank.querySelectorAll('.strip').forEach(node => {
    const marks = el('div', 'meter-marks');
    ['CLIP', '−6', '−12', '−18', '−30', '−60'].forEach(m => marks.append(el('span', '', m)));
    node.append(at(marks, 19, 49, 12, 31, [0, 0]));
  }));

  // El reflejo del cristal de la pantalla va por encima de todo lo que enseña
  deck.append(box(el('div', 'glare'), 547, 206, 796, 322));

  // En «Diferencias», lo propio de esta vista (la ventana la abre antes interfaz.js)
  $('#diff').addEventListener('click', () => $('#dlg ul')?.prepend(el('li', '',
    'En esta vista: el Talkback no usa tu micrófono (suena una voz fingida); Monitor y Dim solo cambian lo que oyes con Solo; el pendrive graba en la memoria del navegador y se pierde al recargar; DAW Remote no controla ningún programa; de la capa MTX / Main C solo está el fader M/C. El dibujo es aproximado y sin marcas.')));

  // Lo que necesita pro-extra.js para colocar sus mandos
  window.Panel = { at, art };

  // ---------- Lo que cambia con la mesa ----------
  A.onRender(() => {
    groups.forEach((b, n) => b.setAttribute('aria-pressed', String(!!A.state.mg[n].on)));
    deck.classList.toggle('soloing', A.state.channels.some(c => c.solo) || A.state.buses.some(b => b.solo) || A.state.main.solo);
  });
  (function frame() {
    const l = A.levels, i = channel();
    gr.style.setProperty('--l', l && i >= 0 && A.state.channels[i].dyn.on ? Math.min(1, l.comp[i] / 18) : 0);
    requestAnimationFrame(frame);
  })();

  // ---------- Cámara: la mesa entera o una zona de cerca ----------
  const VIEWS = { all: [150, 143, 909, 770], strip: [206, 192, 516, 394], screen: [520, 172, 866, 392], faders: [195, 392, 866, 708] };
  let view = 'all', pan = [0, 0];
  const fit = () => {
    const [x1, y1, x2, y2] = VIEWS[view], w = (x2 - x1) * K, h = (y2 - y1) * K;
    const scale = Math.min(desk.clientWidth / w, desk.clientHeight / h) * .99;
    const x = (desk.clientWidth - w * scale) / 2 - (x1 - OX) * K * scale + pan[0];
    const y = (desk.clientHeight - h * scale) / 2 - (y1 - OY) * K * scale + pan[1];
    deck.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };
  const cams = el('div', 'cams');
  cams.setAttribute('role', 'group');
  cams.setAttribute('aria-label', 'Acercar la mesa');
  const go = name => {
    view = name;
    pan = [0, 0];
    cams.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
    fit();
  };
  [['all', 'Entera'], ['strip', 'Canal'], ['screen', 'Pantalla'], ['faders', 'Faders']].forEach(([id, text]) => {
    const b = el('button', 'btn', text);
    b.type = 'button';
    b.dataset.view = id;
    b.addEventListener('click', () => go(id));
    cams.append(b);
  });
  $('.actions').prepend(cams);
  // Doble clic en una parte sin mandos: se acerca a esa zona; otra vez, vuelve a la mesa entera
  const control = e => e.target.closest('button, .knob, .fader, input, .lista');
  deck.addEventListener('dblclick', e => {
    if (control(e)) return;
    if (view !== 'all') return go('all');
    const r = deck.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 760 + OX, y = (e.clientY - r.top) / r.height * 627 + OY;
    go(y > 392 ? 'faders' : x < 517 ? 'strip' : 'screen');
  });
  // Cerca, se arrastra el fondo para moverse por la mesa
  let drag = null;
  desk.addEventListener('pointerdown', e => {
    if (view === 'all' || control(e) || e.button > 0) return;
    drag = [e.clientX - pan[0], e.clientY - pan[1]];
    desk.setPointerCapture(e.pointerId);
    deck.classList.add('panning');
  });
  desk.addEventListener('pointermove', e => { if (drag) { pan = [e.clientX - drag[0], e.clientY - drag[1]]; fit(); } });
  const drop = () => { drag = null; deck.classList.remove('panning'); };
  desk.addEventListener('pointerup', drop);
  desk.addEventListener('pointercancel', drop);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') go('all'); });
  new ResizeObserver(fit).observe(desk);

  // De entrada, la mesa entera: sin el panel de prácticas y sin la pregunta de bienvenida
  $('#welcome').hidden = true;
  if (document.body.classList.contains('with-practice')) $('#toggle-practice').click();
  go('all');
  A.render();
})();
