// La superficie de la mesa: dibuja los controles, escribe en el estado y pide al motor que lo haga sonar.
// Todo cambio pasa por changed(): vuelve a pintar, sincroniza el audio, revisa la práctica y guarda.
(() => {
  const E = window.Estado, P = window.Practicas, M = window.Motor;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const btn = (cls, text, onClick, help) => {
    const b = el('button', cls, text);
    b.type = 'button';
    if (help) b.dataset.help = help;
    b.addEventListener('click', onClick);
    return b;
  };
  const press = (b, on) => b.setAttribute('aria-pressed', !!on);
  // Desplegable propio, vestido como las teclas de la mesa (el de serie no se puede). El <select> sigue guardando el valor y
  // avisando del cambio: se oculta y este botón lo maneja. Si el valor cambia desde fuera, select.refresh() lo repinta.
  function lista(select, label) {
    const wrap = el('span', 'lista'), trigger = el('button', 'lista-btn'), text = el('span', 'lista-text');
    trigger.type = 'button';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', label);
    if (select.dataset.help) trigger.dataset.help = select.dataset.help;
    trigger.append(text);
    select.hidden = true;
    select.parentNode.insertBefore(wrap, select);
    wrap.append(trigger, select);
    let pop = null, at = -1;
    const sync = () => { text.textContent = select.selectedOptions[0]?.textContent || ''; };
    const outside = e => { if (!pop?.contains(e.target) && !trigger.contains(e.target)) close(); };
    function close(back) {
      if (!pop) return;
      pop.remove();
      pop = null;
      trigger.setAttribute('aria-expanded', 'false');
      trigger.removeAttribute('aria-activedescendant');
      document.removeEventListener('pointerdown', outside, true);
      removeEventListener('resize', close);
      if (back === true) trigger.focus();
    }
    const mark = i => {
      at = i;
      [...pop.children].forEach((li, n) => li.classList.toggle('on', n === i));
      const li = pop.children[i];
      if (li) { trigger.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
    };
    const choose = i => {
      select.selectedIndex = i;
      sync();
      close(true);
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    function open() {
      pop = el('ul', 'lista-pop');
      pop.setAttribute('role', 'listbox');
      [...select.options].forEach((o, i) => {
        const li = el('li', '', o.textContent);
        li.id = 'op-' + Math.random().toString(36).slice(2, 8);
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', o.selected);
        li.addEventListener('pointermove', () => { if (at !== i) mark(i); });
        li.addEventListener('click', () => choose(i));
        pop.append(li);
      });
      document.body.append(pop);
      // Debajo del botón, o encima si abajo no cabe
      const r = trigger.getBoundingClientRect(), w = Math.max(r.width, pop.offsetWidth), h = pop.offsetHeight;
      pop.style.minWidth = r.width + 'px';
      pop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
      pop.style.top = (r.bottom + 4 + h > innerHeight - 8 && r.top - 4 - h > 8 ? r.top - 4 - h : r.bottom + 4) + 'px';
      trigger.setAttribute('aria-expanded', 'true');
      mark(select.selectedIndex);
      document.addEventListener('pointerdown', outside, true);
      addEventListener('resize', close);
    }
    trigger.addEventListener('click', () => pop ? close() : open());
    // El espacio pulsa el botón al soltarse: si acaba de elegir, que no lo vuelva a abrir
    let swallow = false;
    trigger.addEventListener('keyup', e => { if (swallow && e.key === ' ') { e.preventDefault(); swallow = false; } });
    trigger.addEventListener('keydown', e => {
      const last = select.options.length - 1;
      if (!pop) {
        if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); open(); }
        return;
      }
      if (e.key === 'ArrowDown') mark(Math.min(last, at + 1));
      else if (e.key === 'ArrowUp') mark(Math.max(0, at - 1));
      else if (e.key === 'Home') mark(0);
      else if (e.key === 'End') mark(last);
      else if (e.key === 'Enter' || e.key === ' ') { swallow = e.key === ' '; choose(at); }
      else if (e.key === 'Escape') { e.stopPropagation(); close(true); }
      else if (e.key === 'Tab') close();
      else return;
      e.preventDefault();
    });
    select.refresh = sync;
    sync();
    return wrap;
  }
  // La mesa a escala guarda lo suyo aparte: enseñarla no cambia la mezcla, las escenas ni el avance de la mesa normal
  const PREFIX = document.body.classList.contains('pro') ? 'isde-mesa-pro-' : 'isde-mesa-';
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(PREFIX + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch {} }
  };

  // ---------- Ayudas ----------
  const HELP = {
    gain: 'Gain: la ganancia del previo. Ajusta cuánto entra a la mesa. Es lo primero que se toca.',
    p48: '48V: alimentación phantom para micros de condensador y cajas de inyección activas. Sin ella, esas fuentes no llegan.',
    phase: 'Ø: invierte la fase (polaridad) del canal. Útil cuando dos micros de la misma fuente se cancelan.',
    lowcut: 'Low Cut: filtro paso alto. Quita los graves que no aportan: golpes, retumbe.',
    lcf: 'Frecuencia del Low Cut: lo que queda por debajo se atenúa 12 dB por octava.',
    gate: 'Gate: puerta de ruido. Cierra el canal cuando la señal baja del umbral.',
    gthr: 'Threshold de la puerta: por encima se abre, por debajo se cierra.',
    range: 'Range: cuánto se atenúa la señal con la puerta cerrada.',
    gatt: 'Attack: lo que tarda en abrirse.',
    hold: 'Hold: tiempo que sigue abierta después de bajar del umbral.',
    grel: 'Release: lo que tarda en cerrarse.',
    comp: 'Dynamics: compresor. Reduce lo que supera el umbral.',
    cthr: 'Threshold del compresor: a partir de este nivel empieza a comprimir.',
    ratio: 'Ratio: con 4:1, de cada 4 dB que superan el umbral sale 1.',
    catt: 'Attack: lo que tarda en empezar a comprimir.',
    crel: 'Release: lo que tarda en soltar.',
    makeup: 'Make-up: sube la salida para recuperar lo perdido al comprimir.',
    pre: 'PRE / POST EQ: si el compresor actúa antes o después del ecualizador.',
    eq: 'EQ: ecualizador de 4 bandas. Este botón lo activa o desactiva entero.',
    band: 'Elige la banda que mueven los tres mandos de la EQ.',
    freq: 'Frequency: la frecuencia en la que actúa la banda.',
    eqg: 'Gain de la banda: cuánto se sube o se baja esa frecuencia.',
    q: 'Q: la anchura de la banda. Alta = estrecha, baja = ancha.',
    pan: 'Pan: reparte el canal entre izquierda y derecha en Main LR.',
    lr: 'LR: manda este canal a la mezcla principal. Si está apagado, no sale por la sala.',
    send: 'Bus Send: cuánto se manda este canal a ese bus (las mezclas de monitor). En un bus PRE sale antes del fader del canal; en uno POST, después.',
    post: 'PRE o POST: si los envíos a este bus salen antes del fader de cada canal (para monitores) o después (para efectos, que así suben y bajan con el canal).',
    mtx: 'Envío a matriz: cuánto de esta mezcla se manda a esa matriz. Sale después del fader.',
    pre2: 'Pre Delay: lo que tarda en empezar la reverb. Un poco separa la voz de su cola.',
    decay: 'Decay: lo que tarda en apagarse la reverb. Corto, una sala pequeña; largo, una iglesia.',
    time: 'Time: cada cuánto se repite el eco.',
    feed: 'Feedback: cuánto vuelve de cada eco. Más alto, más repeticiones.',
    fxlc: 'Lo Cut: quita graves a lo que entra en el efecto, para que no embarre.',
    fxhc: 'Hi Cut: quita agudos a lo que entra en el efecto, para que suene más oscuro y quede detrás.',
    fxret: 'Return: el fader de la vuelta del efecto a la sala. Es el mismo de la capa FX Returns.',
    view: 'View: abre en la pantalla todos los parámetros de esta sección.',
    mode: 'Mode: el tipo de filtro de la banda elegida (corte, estantería o campana).',
    chold: 'Hold: tiempo que el compresor mantiene la reducción antes de soltar.',
    busSends: 'Mix Bus Sends: cuánto manda este canal a cada bus, es decir, a cada mezcla de monitor.',
    leds: 'G y C: se encienden cuando la puerta (G) o el compresor (C) están actuando en ese canal.',
    select: 'Select: elige el canal o bus que editas en el Channel Strip y en la pantalla.',
    solo: 'Solo: escucha solo esto en tus auriculares. No cambia lo que sale por la sala.',
    mute: 'Mute: silencia. En un canal, también deja de ir a los buses.',
    scribble: 'Scribble strip: nombre y color. Se cambian en la pantalla, en HOME → Config.',
    fader: 'Fader, en dB: 0 es unity, arriba hasta +10 y abajo hasta −∞. Doble clic: a 0.',
    patch: 'Entrada: el conector físico que recibe este canal. Local son los de la mesa; Caja, los de la caja de escenario.',
    name: 'Nombre que se ve en el scribble strip.',
    feed: 'Qué suena por la entrada de este canal: su pista de la banda grabada, otro loop de la web, una fuente generada o un archivo tuyo (no se sube a ningún sitio).'
  };

  // ---------- Estado ----------
  let own = null;                       // la escena propia (se guarda sola)
  // Una mesa guardada antes de tener la banda grabada (v 1) se descarta: seguiría sonando con las fuentes generadas
  const saved = store.get('estado', null);
  try { own = saved?.v === 2 ? E.unpack(saved) : E.blank(); } catch { own = E.blank(); }
  let S = own;
  const ui = { tab: 'home', page: 'overview', band: 0, sends: 0, bank: 0, fx: 0, guided: false, teacher: false, meters: 'bars' };
  const PAGE_HELP = {
    overview: 'Home: el recorrido de la señal por este canal, en orden.',
    config: 'Config: nombre, color, previo y qué suena por el canal.',
    gate: 'Gate: la puerta de ruido, con todos sus parámetros.',
    dyn: 'Dyn: el compresor, con todos sus parámetros.',
    eq: 'EQ: la curva y las cuatro bandas.',
    sends: 'Sends: los envíos de lo seleccionado. Un canal manda a los buses; un bus o el Main, a las matrices.',
    main: 'Main: pan, fader y envío a la sala.'
  };
  const panText = v => Math.abs(v) < 1 ? 'C' : (v < 0 ? 'L ' : 'R ') + Math.round(Math.abs(v));

  let saveTimer = 0;
  function save() {
    if (L.practice) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store.set('estado', E.pack(S)), 300);
  }
  function changed() {
    M.sync(S);
    render();
    save();
  }

  const selCh = () => S.sel.t === 'ch' ? S.channels[S.sel.i] : null;
  const selStrip = () => ({ ch: S.channels, bus: S.buses, dca: S.dca, fx: S.fx, mtx: S.mtx })[S.sel.t]?.[S.sel.i] || S.main;
  const selLabel = () => { const name = { ch: 'Canal', bus: 'Bus', dca: 'DCA', fx: 'Retorno FX', mtx: 'Matriz' }[S.sel.t]; return name ? `${name} ${S.sel.i + 1}` : 'Main LR'; };
  // Qué páginas del Home tiene lo seleccionado: los canales, todas
  const hasPage = (t, page) => t === 'ch' || page === 'overview' || page === 'config' || (page === 'sends' && (t === 'bus' || t === 'main'));
  const select = (t, i) => { S.sel = { t, i }; if (!hasPage(t, ui.page)) ui.page = 'overview'; changed(); };

  // ---------- Mandos giratorios y faders: arrastre vertical, rueda, teclado y doble toque ----------
  function draggable(node, { get, set, travel, reset, step: notch }) {
    let start = null, moved = false, lastTap = 0;
    node.addEventListener('pointerdown', e => {
      if (e.button > 0 || node.getAttribute('aria-disabled') === 'true') return;
      e.preventDefault();
      node.focus({ preventScroll: true });
      node.setPointerCapture(e.pointerId);
      start = { y: e.clientY, n: get() };
      moved = false;
    });
    node.addEventListener('pointermove', e => {
      if (!start) return;
      const d = start.y - e.clientY;
      if (Math.abs(d) > 2) moved = true;
      if (moved) set(E.clamp(start.n + d / travel() * (e.shiftKey ? .2 : 1), 0, 1));
    });
    const end = () => {
      if (start && !moved) {
        const now = Date.now();
        if (now - lastTap < 350) { reset(); lastTap = 0; } else lastTap = now;
      }
      start = null;
    };
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', () => { start = null; });
    node.addEventListener('wheel', e => {
      if (node.getAttribute('aria-disabled') === 'true') return;
      e.preventDefault();
      set(E.clamp(get() - Math.sign(e.deltaY) * (notch || (e.shiftKey ? .005 : .02)), 0, 1));
    }, { passive: false });
    node.addEventListener('keydown', e => {
      if (node.getAttribute('aria-disabled') === 'true') return;
      const small = notch || .01, big = notch || .1;
      const step = { ArrowUp: small, ArrowRight: small, ArrowDown: -small, ArrowLeft: -small, PageUp: big, PageDown: -big }[e.key];
      if (step) { e.preventDefault(); set(E.clamp(get() + step, 0, 1)); }
      else if (e.key === 'Home' || e.key === 'Delete') { e.preventDefault(); reset(); }
    });
  }

  const SEND = { help: 'send', min: E.OFF, max: 10, taper: true, def: E.OFF, fmt: v => E.fmtDb(v, '') };

  // Un encoder. «get» devuelve null cuando no hay nada que controlar
  function knob({ label, help, min, max, log, taper, def, fmt, get, set, steps }) {
    const node = el('div', 'knob');
    node.tabIndex = 0;
    node.setAttribute('role', 'slider');
    node.setAttribute('aria-label', label);
    node.dataset.help = HELP[help] || help;
    node.title = node.dataset.help;
    const dial = el('span', 'dial'), value = el('span', 'val'), name = el('span', 'lbl', label);
    node.append(dial, value, name);
    // Con escalones (ratio, tipo de filtro…) el recorrido va de uno a otro, aunque no estén repartidos por igual
    const last = steps ? steps.length - 1 : 0;
    const toN = v => steps ? Math.max(0, steps.indexOf(v)) / last : taper ? E.dbToPos(v) : log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min);
    const toV = n => steps ? steps[Math.round(n * last)] : taper ? E.posToDb(n) : log ? min * Math.pow(max / min, n) : min + n * (max - min);
    const apply = v => {
      // Se redondea a lo que se lee en la pantalla, o al escalón más cercano
      const near = steps ? steps.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a) : Math.round(v * 10) / 10;
      set(E.clamp(near, min, max));
      changed();
    };
    draggable(node, {
      get: () => toN(get() ?? def),
      set: n => apply(toV(n)),
      travel: () => 170,
      step: steps ? 1 / last : 0,
      reset: () => apply(typeof def === 'function' ? def() : def)
    });
    node.refresh = () => {
      const v = get();
      node.setAttribute('aria-disabled', v === null);
      dial.style.setProperty('--a', (v === null ? 0 : E.clamp(toN(v), 0, 1) * 270) + 'deg');
      value.textContent = v === null ? '—' : fmt(v);
      node.setAttribute('aria-valuetext', value.textContent);
    };
    return node;
  }

  function fader(target) {
    const node = el('div', 'fader');
    node.tabIndex = 0;
    node.setAttribute('role', 'slider');
    node.dataset.help = HELP.fader;
    const track = el('div', 'track'), cap = el('div', 'cap');
    for (const v of [10, 5, 0, -5, -10, -20, -30, -40, -60]) {
      const tick = el('i', v === 0 ? 'tick unity' : 'tick', Math.abs(v) % 10 === 0 || v === 5 ? String(Math.abs(v)) : '');
      tick.style.bottom = E.dbToPos(v) * 100 + '%';
      track.append(tick);
    }
    track.append(cap);
    node.append(track);
    const apply = db => { const t = target(); if (t) { t.set(Math.round(db * 10) / 10); changed(); } };
    draggable(node, {
      get: () => E.dbToPos(target()?.get() ?? E.OFF),
      set: n => apply(E.posToDb(n)),
      travel: () => track.getBoundingClientRect().height || 150,
      reset: () => apply(0)
    });
    node.refresh = () => {
      const t = target(), db = t ? t.get() : E.OFF;
      node.setAttribute('aria-disabled', !t);
      node.setAttribute('aria-label', t ? t.label : 'Fader sin usar');
      node.setAttribute('aria-valuetext', E.fmtDb(db));
      cap.style.bottom = E.dbToPos(db) * 100 + '%';
    };
    return node;
  }

  // ---------- Medidores: nivel, retención de pico y clip ----------
  const METER_MIN = -60;
  const meters = [];
  function meter(read, cls = 'meter') {
    const node = el('div', cls), bar = el('i', 'fill'), hold = el('i', 'hold'), clip = el('i', 'clip');
    node.append(bar, hold, clip);
    const m = { node, read, level: METER_MIN, peak: METER_MIN, peakAt: 0, clipAt: -1e9 };
    meters.push(m);
    return node;
  }
  const meterPos = db => E.clamp((db - METER_MIN) / -METER_MIN, 0, 1);
  function paintMeters(levels, now, dt) {
    for (let i = meters.length - 1; i >= 0; i--) {
      const m = meters[i];
      if (!m.node.isConnected) { meters.splice(i, 1); continue; }
      const db = levels ? m.read(levels) ?? E.OFF : E.OFF;
      m.level = Math.max(db, m.level - 40 * dt);
      if (db >= m.peak || now - m.peakAt > 1500) { m.peak = db; m.peakAt = now; }
      if (db >= -.05) m.clipAt = now;
      m.node.style.setProperty('--l', meterPos(m.level));
      m.node.style.setProperty('--p', meterPos(m.peak));
      m.node.classList.toggle('clipped', now - m.clipAt < 2000);
      m.node.dataset.peak = m.peak > METER_MIN ? m.peak.toFixed(1) : '−∞';
    }
  }

  // ---------- Capas y tiras de fader ----------
  // Como en la mesa: las capas cambian qué controlan los ocho faders de cada lado
  const LAYERS_IN = [['Inputs 1-8', 0], ['Inputs 9-16', 1], ['Inputs 17-24', 2], ['Inputs 25-32', 3], ['Aux In USB'], ['FX Returns', 'fx'], ['Bus 1-8', 'bus'], ['Bus 9-16', 'bus2']];
  // Qué buses hay en una capa: de 1 a 8 (0), de 9 a 16 (8) o ninguno (−1)
  const busFrom = layer => layer === 'bus' ? 0 : layer === 'bus2' ? 8 : -1;
  // El fader Main C y el DAW Remote solo están en la mesa a escala
  const PRO = document.body.classList.contains('pro');
  const LAYERS_GRP = [['DCA 1-8', 'dca'], ['Bus 1-8', 'bus'], ['Bus 9-16', 'bus2'], ['Mtx 1-6 Main C', 'mtx']];

  // Qué controla cada tira ahora mismo (depende de la capa y de Sends on Fader)
  function busTarget(n) {
    const b = S.buses[n], c = S.sof ? selCh() : null;
    return {
      t: 'bus', i: n, num: 'BUS ' + (n + 1), obj: b, sof: !!c,
      label: c ? `Envío del canal ${S.sel.i + 1} al bus ${n + 1}` : `Fader del bus ${n + 1}, ${b.name}`,
      get: () => c ? c.sends[n] : b.fader,
      set: v => { if (c) c.sends[n] = v; else b.fader = v; }
    };
  }
  function inputTarget(n) {
    if (busFrom(S.layerL) >= 0) return busTarget(busFrom(S.layerL) + n);
    if (S.layerL === 'fx') return fxTarget(n);
    const i = S.layerL * 8 + n, c = S.channels[i];
    const toBus = S.sof && S.sel.t === 'bus' ? S.sel.i : -1;
    return {
      t: 'ch', i, num: 'CH ' + (i + 1), obj: c, sof: toBus >= 0,
      label: toBus >= 0 ? `Envío del canal ${i + 1} al bus ${toBus + 1}` : `Fader del canal ${i + 1}, ${c.name}`,
      get: () => toBus >= 0 ? c.sends[toBus] : c.fader,
      set: v => { if (toBus >= 0) c.sends[toBus] = v; else c.fader = v; }
    };
  }
  // FX Returns: cada efecto vuelve en estéreo por dos faders, enlazados como en la mesa (mover uno mueve los dos)
  function fxTarget(n) {
    const i = n >> 1, x = S.fx[i], side = n % 2 ? 'R' : 'L';
    return { t: 'fx', i, num: `FX ${i + 1}${side}`, obj: x, label: `Retorno del efecto ${i + 1} ${side}, ${x.name}`, get: () => x.fader, set: v => { x.fader = v; } };
  }
  const mtxTarget = n => ({ t: 'mtx', i: n, num: 'MTX ' + (n + 1), obj: S.mtx[n], label: `Fader de la matriz ${n + 1}, ${S.mtx[n].name}`, get: () => S.mtx[n].fader, set: v => { S.mtx[n].fader = v; } });
  // Un DCA: un fader que mueve a la vez a todos sus canales. No tiene Solo ni sonido propio
  function dcaTarget(n) {
    const d = S.dca[n], m = E.members(S, 'dca', n);
    return {
      t: 'dca', i: n, num: 'DCA ' + (n + 1), obj: d, noSolo: true,
      label: `Fader del DCA ${n + 1}, ${d.name}: mueve a la vez ${m.length ? m.length + ' canales' : 'ningún canal todavía'}`,
      get: () => d.fader, set: v => { d.fader = v; }
    };
  }
  // Main C: el fader del bus Mono, en la última posición de la capa de las matrices
  const mcTarget = () => ({ t: 'mc', i: 0, num: 'M/C', obj: S.mc, noSel: true, noSolo: true, label: 'Fader del bus Mono/Center', get: () => S.mc.fader, set: v => { S.mc.fader = v; } });
  // DAW Remote: los faders mandan en el programa de grabación; en la mesa no cambian nada
  const daw = Array.from({ length: 8 }, (_, n) => ({ name: 'Pista ' + (n + 1), color: 'cy', fader: 0, mute: false, solo: false }));
  const dawTarget = n => ({ t: 'daw', i: n, num: 'DAW ' + (n + 1), obj: daw[n], noSel: true, noSolo: true, label: `DAW Remote, pista ${n + 1}: no cambia la mesa`, get: () => daw[n].fader, set: v => { daw[n].fader = v; } });
  const groupTarget = n => busFrom(S.layerR) >= 0 ? busTarget(busFrom(S.layerR) + n) : S.layerR === 'dca' ? dcaTarget(n) : S.layerR === 'daw' ? dawTarget(n) : S.layerR !== 'mtx' ? null : n < E.NMTX ? mtxTarget(n) : PRO && n === 7 ? mcTarget() : null;
  const mainTarget = () => ({ t: 'main', i: 0, num: 'MAIN', obj: S.main, label: 'Fader Main LR', get: () => S.main.fader, set: v => { S.main.fader = v; } });

  const stripRefresh = [], stripLeds = [];
  function buildStrip(host, target, read) {
    const node = el('div', 'strip');
    const act = fn => () => { const t = target(); if (t) fn(t); };
    const sel = btn('key sel', 'Select', act(t => select(t.t, t.i)), HELP.select);
    const solo = btn('key solo', 'Solo', act(t => { t.obj.solo = !t.obj.solo; changed(); }), HELP.solo);
    const scribble = btn('scribble', '', act(t => { ui.tab = 'home'; ui.page = 'config'; showZone('screen'); select(t.t, t.i); }), HELP.scribble);
    const num = el('small'), name = el('b');
    scribble.append(num, name);
    const mute = btn('key mute', 'Mute', act(t => { t.obj.mute = !t.obj.mute; changed(); }), HELP.mute);
    const lane = el('div', 'lane'), foot = el('div', 'foot'), value = el('span', 'db');
    const slide = fader(target);
    lane.append(slide, meter(read));
    const gLed = el('i', 'led g', 'G'), cLed = el('i', 'led c', 'C');
    gLed.dataset.help = cLed.dataset.help = HELP.leds;
    foot.append(gLed, value, cLed);
    node.append(sel, solo, scribble, mute, lane, foot);
    host.append(node);
    stripRefresh.push(() => {
      const t = target(), at = t ? `${t.t}-${t.i}` : '';
      node.classList.toggle('empty', !t);
      for (const b of [sel, solo, scribble, mute]) b.disabled = !t;
      solo.disabled = !t || !!t.noSolo;
      sel.disabled = !t || !!t.noSel;
      sel.dataset.at = 'sel-' + at;
      solo.dataset.at = 'solo-' + at;
      slide.dataset.at = 'fader-' + at;
      num.textContent = t ? t.num : '';
      name.textContent = t ? t.obj.name : '';
      scribble.style.setProperty('--c', E.COLORS[t ? t.obj.color : 'off']);
      press(sel, t && S.sel.t === t.t && S.sel.i === t.i);
      press(solo, t?.obj.solo);
      press(mute, t && (t.obj.mute || (t.t === 'ch' && E.muted(S, t.i))));   // también si lo calla un DCA o un Mute Group
      node.classList.toggle('sofing', !!t?.sof);
      slide.refresh();
      value.textContent = t ? E.fmtDb(t.get(), '') : '';
      gLed.hidden = cLed.hidden = t?.t !== 'ch';
    });
    // Los pilotos de puerta y compresor de cada canal
    stripLeds.push(() => {
      const t = target(), c = t?.t === 'ch' ? t.obj : null, l = lastLevels;
      gLed.classList.toggle('on', !!(c && l && c.gate.on && l.gate[t.i].gr > 3));
      cLed.classList.toggle('on', !!(c && l && c.dyn.on && l.comp[t.i] > .5));
    });
  }

  const layerButtons = [];
  // En el móvil se ven cuatro tiras de cada lado (letra.css): estos dos botones pasan de unas a otras. La capa sigue siendo de ocho
  const HALF = {
    in: h => busFrom(S.layerL) >= 0 ? ['BUS', busFrom(S.layerL) + h * 4 + 1] : S.layerL === 'fx' ? ['FX', h * 2 + 1, 1] : ['CH', S.layerL * 8 + h * 4 + 1],
    grp: h => [{ bus: 'BUS', bus2: 'BUS', dca: 'DCA', daw: 'DAW', mtx: 'MTX' }[S.layerR], Math.max(0, busFrom(S.layerR)) + h * 4 + 1]
  };
  function buildHalves(side) {
    const strips = $(`#bank-${side} .strips`), host = el('div', 'half');
    strips.dataset.half = 0;
    [0, 1].forEach(h => {
      const b = btn('key', '', () => { strips.dataset.half = h; render(); }, 'Cambia cuáles de los ocho faders de esta capa estás viendo.');
      b.dataset.at = `half-${side}-${h}`;
      host.append(b);
      layerButtons.push(() => {
        const [name, from, more = 3] = HALF[side](h);
        b.textContent = `${name} ${from}-${from + more}`;
        press(b, +strips.dataset.half === h);
      });
    });
    $(`#bank-${side} .bank-body`).before(host);
  }
  function buildSurface() {
    const layers = (host, list, key, side) => list.forEach(([label, value]) => {
      const b = btn('key layer', label, () => { S[key] = value; changed(); },
        value === undefined ? `${label}: esta capa no está en el simulador todavía.` : `${label}: cambia lo que controlan los ocho faders de este lado.`);
      b.disabled = value === undefined;
      if (value !== undefined) b.dataset.at = `layer-${side}-${value}`;
      $(host).append(b);
      layerButtons.push(() => press(b, value !== undefined && S[key] === value));
    });
    layers('#layers-in', LAYERS_IN, 'layerL', 'in');
    layers('#layers-grp', LAYERS_GRP, 'layerR', 'grp');
    for (let n = 0; n < 8; n++) {
      buildStrip($('#bank-in .strips'), () => inputTarget(n), l => busFrom(S.layerL) >= 0 ? l.bus[busFrom(S.layerL) + n] : S.layerL === 'fx' ? l.fx[n >> 1] : l.ch[S.layerL * 8 + n]);
      buildStrip($('#bank-grp .strips'), () => groupTarget(n), l => busFrom(S.layerR) >= 0 ? l.bus[busFrom(S.layerR) + n] : S.layerR === 'mtx' ? l.mtx[n] ?? (n === 7 ? l.mc : E.OFF) : E.OFF);
    }
    if (!PRO) ['in', 'grp'].forEach(buildHalves);
    buildStrip($('#bank-main .strips'), mainTarget, l => Math.max(...l.main));
    $('#sof').addEventListener('click', () => {
      if (!S.sof && !['ch', 'bus'].includes(S.sel.t)) return say('Primero pulsa Select en un bus (o en un canal) y después Sends on Fader.');
      S.sof = !S.sof;
      changed();
    });
    $('#clear-solo').addEventListener('click', () => { E.clearSolo(S); changed(); });
  }

  // ---------- Channel Strip, colocado como en la mesa ----------
  const MODES = ['lcut', 'lshv', 'peq', 'hshv', 'hcut'];   // Mode de la EQ
  const stripKnobs = [], stripToggles = [];
  function toggle(label, help, get, flip, at, cls = '') {
    const b = btn('key ' + cls, label, () => { if (get() === null) return; flip(); changed(); }, HELP[help]);
    if (at) b.dataset.at = at;
    stripToggles.push(() => { b.disabled = get() === null; press(b, get()); });
    return b;
  }
  const ch = fn => () => { const c = selCh(); return c ? fn(c) : null; };
  const on = fn => v => { const c = selCh(); if (c) fn(c, v); };
  const chDef = fn => () => fn(E.blank().channels[S.sel.i]);

  function openPage(page) {
    if (!selCh()) return say('Selecciona primero un canal.');
    ui.tab = 'home';
    ui.page = page;
    showZone('screen');
    render();
  }
  const view = (page, at) => {
    const b = btn('view', 'View', () => openPage(page), HELP.view);
    b.dataset.at = at + '-view';
    return b;
  };
  function section(cls, title, sub, page, ...content) {
    const s = el('div', 'sec sec-' + cls);
    const head = el('div', 'sec-head'), h = el('h2', '', title);
    h.append(el('small', '', sub));
    head.append(h, view(page, cls));
    const body = el('div', 'sec-body');
    body.append(...content);
    s.append(head, body);
    return s;
  }
  const add = (k, at) => { k.dataset.at = at; stripKnobs.push(k); return k; };
  const column = (...n) => { const c = el('div', 'col'); c.append(...n); return c; };
  const row = (...n) => { const r = el('div', 'row'); r.append(...n); return r; };

  function buildChannelStrip() {
    const R = E.RANGES;
    const gainK = add(knob({ label: 'Gain', help: 'gain', min: R.gain[0], max: R.gain[1], def: 0, fmt: v => E.fmtDb(v), get: ch(c => c.gain), set: on((c, v) => c.gain = v) }), 'gain');
    const lcK = add(knob({ label: 'Frequency', help: 'lcf', min: R.lowcut[0], max: R.lowcut[1], log: true, def: 100, fmt: E.hz, get: ch(c => c.lowcut.f), set: on((c, v) => c.lowcut.f = v) }), 'lowcut-freq');
    const gateK = add(knob({ label: 'Threshold', help: 'gthr', min: R.gate.thr[0], max: R.gate.thr[1], def: -40, fmt: v => E.fmtDb(v), get: ch(c => c.gate.thr), set: on((c, v) => c.gate.thr = v) }), 'gate-thr');
    const compK = add(knob({ label: 'Threshold', help: 'cthr', min: R.dyn.thr[0], max: R.dyn.thr[1], def: -20, fmt: v => E.fmtDb(v), get: ch(c => c.dyn.thr), set: on((c, v) => c.dyn.thr = v) }), 'comp-thr');
    const panK = add(knob({ label: 'Pan / Bal', help: 'pan', min: -100, max: 100, def: 0, fmt: panText, get: ch(c => c.pan), set: on((c, v) => c.pan = v) }), 'pan');

    const band = c => c.eq.bands[ui.band];
    const qK = add(knob({ label: 'Q', help: 'q', min: R.eq.q[0], max: R.eq.q[1], log: true, def: 1, fmt: v => v.toFixed(1), get: ch(c => band(c).q), set: on((c, v) => band(c).q = v) }), 'eq-q');
    const fK = add(knob({ label: 'Freq', help: 'freq', min: R.eq.f[0], max: R.eq.f[1], log: true, def: chDef(c => band(c).f), fmt: E.hz, get: ch(c => band(c).f), set: on((c, v) => band(c).f = v) }), 'eq-freq');
    const gK = add(knob({ label: 'Gain', help: 'eqg', min: R.eq.g[0], max: R.eq.g[1], def: 0, fmt: v => E.fmtDb(v), get: ch(c => band(c).g), set: on((c, v) => band(c).g = v) }), 'eq-gain');

    // Las bandas, de agudos (arriba) a graves (abajo), y el tipo de filtro que marca Mode
    const bands = el('div', 'col bands');
    [3, 2, 1, 0].forEach(n => {
      const b = btn('key', E.BAND_NAMES[n], () => { ui.band = n; render(); }, HELP.band);
      stripToggles.push(() => press(b, ui.band === n));
      bands.append(b);
    });
    const modes = el('div', 'modes');
    [...MODES].reverse().forEach(t => {
      const m = el('span', '', E.EQ_TYPES[t]);
      stripToggles.push(() => m.classList.toggle('on', selCh()?.eq.bands[ui.band].type === t));
      modes.append(m);
    });
    bands.append(modes);
    const mode = toggle('Mode', 'mode', ch(() => false), () => {
      const b = band(selCh());
      b.type = MODES[(MODES.indexOf(b.type) + 1) % MODES.length];
    });

    const sendsB = btn('key', 'Mix Bus Sends', () => openPage('sends'), HELP.busSends);
    sendsB.dataset.at = 'sends-view';

    $('#strip').append(
      el('p', 'sel-name'),
      section('pre', 'Preamp', 'entrada', 'config', row(gainK, lcK), row(
        toggle('48V', 'p48', ch(c => c.p48), () => { selCh().p48 = !selCh().p48; }, 'p48', 'red'),
        toggle('Ø', 'phase', ch(c => c.phase), () => { selCh().phase = !selCh().phase; }, 'phase'),
        toggle('Low Cut', 'lowcut', ch(c => c.lowcut.on), () => { selCh().lowcut.on = !selCh().lowcut.on; }, 'lowcut-btn'))),
      section('gate', 'Gate', 'ruido', 'gate', gateK,
        toggle('Gate', 'gate', ch(c => c.gate.on), () => { selCh().gate.on = !selCh().gate.on; }, 'gate-btn')),
      section('dyn', 'Dynamics', 'picos', 'dyn', compK,
        toggle('Compressor', 'comp', ch(c => c.dyn.on), () => { selCh().dyn.on = !selCh().dyn.on; }, 'comp-btn')),
      section('eq', 'Equalizer', 'tono', 'eq', row(column(qK, fK, gK), bands), row(
        toggle('EQ', 'eq', ch(c => c.eq.on), () => { selCh().eq.on = !selCh().eq.on; }, 'eq-btn'), mode)),
      section('bus', 'Bus Mixes', 'destino', 'main', sendsB, panK,
        toggle('Main LR Bus', 'lr', ch(c => c.lr), () => { selCh().lr = !selCh().lr; }, 'lr-btn'))
    );
  }

  // ---------- Pantalla ----------
  // Los botones de categoría, en el orden de la mesa. El tercero explica por qué no está
  const CATS = [['home', 'Home'], ['meters', 'Meters'], ['routing', 'Routing'], ['setup', 'Setup', 'no está en el simulador'],
    ['library', 'Library', 'no está en el simulador'], ['effects', 'Effects'], ['mute', 'Mute Grp'],
    ['utility', 'Utility', 'no está en el simulador'], ['scenes', 'Scenes']];
  const PAGES = [['overview', 'Home'], ['config', 'Config'], ['gate', 'Gate'], ['dyn', 'Dyn'], ['eq', 'EQ'], ['sends', 'Sends'], ['main', 'Main']];
  let screenKey = '', screenRefresh = () => {};
  const screens = {};   // páginas que añade la mesa a escala

  function buildScreen() {
    CATS.forEach(([id, label, why]) => {
      const b = btn('cat', label, () => { ui.tab = id; render(); },
        why ? `${label}: ${why}.` : id === 'scenes' ? 'Scenes: guarda y recupera la mesa entera.' : `Pantalla ${label}.`);
      b.dataset.tab = id;
      b.dataset.at = 'cat-' + id;
      b.disabled = !!why;
      $('#screen .cats').append(b);
    });
    [['L', l => l.main[0]], ['R', l => l.main[1]], ['S', l => l.solo > E.OFF ? l.solo : l.mc]].forEach(([name, read]) => {
      const m = el('div', 'm');
      m.append(meter(read), el('small', '', name));
      $('#screen .side-meters').append(m);
    });
  }
  function paintScreen() {
    $$('#screen .cat').forEach(b => press(b, b.dataset.tab === ui.tab));
    const key = [ui.tab, ui.page, ui.meters, S.sel.t, S.sel.i, ui.sends, ui.bank, ui.fx, S.fx[ui.fx].type, ui.tab === 'scenes' ? !!L.practice : ''].join(' ');
    if (key !== screenKey) {
      screenKey = key;
      const page = $('#screen .page');
      page.textContent = '';
      const made = ({ home: homeScreen, meters: metersScreen, routing: routingScreen, effects: effectsScreen, mute: muteScreen, scenes: scenesScreen, ...screens })[ui.tab](page) || {};
      const knobs = encoders(made.enc || []);
      screenRefresh = () => { made.paint?.(); knobs(); };
    }
    screenRefresh();
  }

  // Los seis encoders de debajo de la pantalla: girar cambia el valor de arriba; pulsar, el interruptor de abajo
  function encoders(list) {
    const host = $('#screen .encoders');
    host.textContent = '';
    host.hidden = !list.length;
    if (!list.length) return () => {};
    const refresh = [];
    for (let i = 0; i < 6; i++) {
      const s = list[i] || {}, slot = el('div', 'enc');
      if (s.k) {
        const k = knob(s.k);
        if (ui.tab === 'home' || ui.tab === 'effects') k.dataset.at = `enc-${ui.tab === 'home' ? ui.page : 'fx'}-${s.k.label.toLowerCase()}`;
        slot.append(k);
        refresh.push(() => k.refresh());
      } else slot.append(el('div', 'knob none'));
      if (s.push) {
        const p = s.push;
        const b = btn('push', '', () => { if (p.get() === null) return; p.flip(); changed(); }, p.help);
        slot.append(b);
        refresh.push(() => {
          b.textContent = typeof p.label === 'function' ? p.label() : p.label;
          press(b, p.get());
        });
      }
      host.append(slot);
    }
    return () => refresh.forEach(f => f());
  }
  const chKnob = (label, help, range, def, fmt, read, write, more) =>
    ({ label, help, min: range[0], max: range[1], def, fmt, get: ch(read), set: on(write), ...more });
  const chPush = (label, help, read, flip) => ({ label, help: HELP[help] || help, get: ch(read), flip: () => flip(selCh()) });
  const E_ON = {
    lowcut: () => chPush('Low Cut', 'lowcut', c => c.lowcut.on, c => c.lowcut.on = !c.lowcut.on),
    gate: () => chPush('Gate', 'gate', c => c.gate.on, c => c.gate.on = !c.gate.on),
    eq: () => chPush('EQ', 'eq', c => c.eq.on, c => c.eq.on = !c.eq.on),
    comp: () => chPush('Comp', 'comp', c => c.dyn.on, c => c.dyn.on = !c.dyn.on),
    p48: () => chPush('48V', 'p48', c => c.p48, c => c.p48 = !c.p48),
    phase: () => chPush('Ø', 'phase', c => c.phase, c => c.phase = !c.phase),
    lr: () => chPush('Main LR', 'lr', c => c.lr, c => c.lr = !c.lr)
  };
  const gainEnc = () => chKnob('Gain', 'gain', E.RANGES.gain, 0, v => E.fmtDb(v), c => c.gain, (c, v) => c.gain = v);
  const panEnc = () => chKnob('Pan', 'pan', E.RANGES.pan, 0, panText, c => c.pan, (c, v) => c.pan = v);
  // Fader y Mute del canal, bus o Main que esté seleccionado
  const faderEnc = () => ({
    k: { label: 'Fader', help: 'fader', min: E.OFF, max: 10, taper: true, def: 0, fmt: v => E.fmtDb(v, ''), get: () => selStrip().fader, set: v => { selStrip().fader = v; } },
    push: { label: 'Mute', help: HELP.mute, get: () => selStrip().mute, flip: () => { selStrip().mute = !selStrip().mute; } }
  });

  function homeScreen(page) {
    const nav = el('div', 'subtabs');
    PAGES.filter(([id]) => hasPage(S.sel.t, id)).forEach(([id, label]) => {
      const b = btn('tab', label, () => { ui.page = id; render(); }, PAGE_HELP[id]);
      b.dataset.at = 'page-' + id;
      press(b, ui.page === id);
      nav.append(b);
    });
    const title = el('p', 'title'), body = el('div', 'body');
    page.append(nav, title, body);
    const made = ({ overview: overviewPage, config: configPage, gate: gatePage, dyn: dynPage, eq: eqPage, sends: S.sel.t === 'ch' ? sendsPage : matrixPage, main: mainPage })[ui.page](body);
    return {
      enc: made.enc,
      paint: () => {
        const t = selStrip();
        title.textContent = `${selLabel()} · ${t.name}`;
        title.style.setProperty('--c', E.COLORS[t.color]);
        made.paint?.();
      }
    };
  }

  const stat = (label, value) => { const s = el('div', 'stat'); s.append(el('span', '', label), el('b', '', value)); return s; };
  function hbar(label, read, mark) {
    const line = el('div', 'hbar-row'), bar = meter(read, 'hbar'), value = el('span', 'num');
    line.append(el('span', 'lbl', label), bar, value);
    let m = null;
    if (mark) { m = el('i', 'mark'); bar.append(m); }
    line.paint = () => {
      value.textContent = bar.dataset.peak ?? '−∞';
      if (m) m.style.left = meterPos(mark()) * 100 + '%';
    };
    return line;
  }
  // Las barras se repintan con los medidores
  const live = new Set();

  // Los grupos a los que pertenece un canal: en la mesa, dos filas de botones al pie de su pantalla Home
  function groupsRow(i) {
    const box = el('div', 'groups'), paints = [];
    [['dca', 'DCA', E.NDCA, 'Pulsa un número para meter este canal en ese DCA (o sacarlo). Un DCA mueve a la vez a todos sus canales con un solo fader.'],
      ['mg', 'Mute', E.NMG, 'Pulsa un número para meter este canal en ese Mute Group (o sacarlo). Un Mute Group calla a todos sus canales con un solo botón.']].forEach(([kind, label, n, help]) => {
      const row = el('div', 'grp-row');
      row.append(el('span', '', label));
      for (let k = 0; k < n; k++) {
        const b = btn('grp', String(k + 1), () => { S.channels[i][kind][k] = !S.channels[i][kind][k]; changed(); }, `${label} ${k + 1}: ${help}`);
        b.dataset.at = `grp-${kind}-${k}`;
        row.append(b);
        paints.push(() => press(b, S.channels[i][kind][k]));
      }
      box.append(row);
    });
    box.paint = () => paints.forEach(f => f());
    return box;
  }

  // HOME: el recorrido de la señal por el canal, en orden. Cada bloque abre su página
  function overviewPage(body) {
    const i = S.sel.i;
    if (S.sel.t === 'dca') {
      const note = el('p', 'note', 'Un DCA es un fader que mueve a la vez a todos los canales que le asignes: se suma al fader de cada uno y su Mute los calla. No tiene sonido propio, por eso no tiene medidor ni Solo. Los canales se asignan desde el Home de cada canal.');
      const list = el('p', 'note');
      body.append(note, list);
      return {
        enc: [null, null, null, null, null, faderEnc()],
        paint: () => {
          const m = E.members(S, 'dca', i).map(n => S.channels[n].name);
          list.textContent = m.length ? 'Controla: ' + m.join(', ') + '.' : 'No controla ningún canal todavía.';
        }
      };
    }
    if (S.sel.t !== 'ch') {
      const t = S.sel.t, level = hbar('Salida', l => l[t][i] === undefined || t === 'main' ? Math.max(...l.main) : l[t][i]);
      const what = el('p', 'note', t === 'fx' ? 'El retorno es la vuelta del efecto a la sala: su fader decide cuánto efecto se oye. Los ajustes del efecto están en Effects.'
        : t === 'mtx' ? 'Una matriz junta mezclas ya hechas (el Main o los buses) y las manda a otro sitio: un vestíbulo, una emisión o una grabación. Lo que recibe se elige en el Main o en cada bus, en su página Sends.'
        : t === 'bus' ? i >= E.FXBUS ? `Este bus es la entrada del efecto ${i - E.FXBUS + 1}: lo que le mandas vuelve a la sala por FX Returns.`
        : 'Un bus junta lo que le mandan los canales y sale por su propio camino: por ejemplo, al monitor de quien canta.'
          : 'Main LR es lo que sale por la sala: la suma de los canales que tienen envío a LR.');
      body.append(level, what);
      live.add(level);
      const post = t === 'bus' ? { push: { label: () => S.buses[i].post ? 'POST fader' : 'PRE fader', help: HELP.post, get: () => S.buses[i].post, flip: () => { S.buses[i].post = !S.buses[i].post; } } } : null;
      return { enc: [post, null, null, null, null, faderEnc()] };
    }
    const input = hbar('Input', l => l.ch[i]);
    const path = el('div', 'path'), branch = el('button', 'block branch');
    branch.type = 'button';
    branch.dataset.help = HELP.busSends;
    branch.addEventListener('click', () => openPage('sends'));
    const groups = groupsRow(i);
    body.append(input, path, branch, groups);
    live.add(input);
    const block = (title, value, lit, page, warn) => {
      const b = btn('block', '', () => openPage(page), PAGE_HELP[page]);
      b.append(el('b', '', title), el('span', '', value));
      b.classList.toggle('off', !lit);
      b.classList.toggle('bad', !!warn);
      return b;
    };
    const paint = () => {
      const c = selCh(), pk = E.inputPeak(S, i);
      const eq = block('EQ', !c.eq.on ? 'off' : c.eq.bands.some(b => Math.abs(b.g) >= .5 || b.type === 'lcut' || b.type === 'hcut') ? 'ajustada' : 'plana', c.eq.on, 'eq');
      const comp = block('Comp', c.dyn.on ? c.dyn.ratio + ':1' : 'off', c.dyn.on, 'dyn');
      path.textContent = '';
      path.append(
        block('Previo', E.fmtDb(c.gain), true, 'config', pk > 0),
        block('Low Cut', c.lowcut.on ? E.hz(c.lowcut.f) : 'off', c.lowcut.on, 'config'),
        block('Gate', c.gate.on ? E.fmtDb(c.gate.thr) : 'off', c.gate.on, 'gate'),
        ...(c.dyn.pre ? [comp, eq] : [eq, comp]),
        block('Fader', E.muted(S, i) ? 'MUTE' : E.fmtDb(E.effFader(S, i)), !E.muted(S, i) && E.effFader(S, i) > E.OFF, 'main'),
        block('Pan', panText(c.pan), true, 'main'),
        block('Main LR', c.lr ? 'sala' : 'no va', c.lr, 'main'));
      const sends = c.sends.map((v, n) => v > E.OFF ? `${S.buses[n].name} ${E.fmtDb(v, '')}` : '').filter(Boolean);
      branch.textContent = '↳ Bus Sends: ' + (E.muted(S, i) ? 'canal en Mute' : sends.join(' · ') || 'ninguno');
      branch.classList.toggle('off', E.muted(S, i) || !sends.length);
      groups.paint();
    };
    return {
      paint,
      enc: [
        { k: gainEnc(), push: E_ON.p48() },
        { k: chKnob('Gate', 'gthr', E.RANGES.gate.thr, -40, v => E.fmtDb(v), c => c.gate.thr, (c, v) => c.gate.thr = v), push: E_ON.gate() },
        { push: E_ON.lowcut() },
        { push: E_ON.eq() },
        { k: chKnob('Comp', 'cthr', E.RANGES.dyn.thr, -20, v => E.fmtDb(v), c => c.dyn.thr, (c, v) => c.dyn.thr = v), push: E_ON.comp() },
        { k: panEnc(), push: E_ON.lr() }
      ]
    };
  }

  function configPage(body) {
    const t = selStrip(), isCh = S.sel.t === 'ch', i = S.sel.i;
    const wrap = el('div', 'config');
    const name = el('input');
    name.maxLength = 12;
    name.value = t.name;
    name.dataset.help = HELP.name;
    name.disabled = S.sel.t === 'main';
    name.addEventListener('input', () => { if (name.value.trim()) { t.name = name.value; changed(); } });
    const field = (label, control) => { const f = el('label', 'field'); f.append(el('span', '', label), control); return f; };
    const colors = el('div', 'swatches');
    const swatches = Object.entries(E.COLORS).map(([k, v]) => {
      const b = btn('swatch', '', () => { t.color = k; changed(); }, 'Color del scribble strip: ' + E.COLOR_NAMES[k]);
      b.style.setProperty('--c', v);
      b.setAttribute('aria-label', E.COLOR_NAMES[k]);
      colors.append(b);
      return [k, b];
    });
    wrap.append(field('Nombre', name), colors);
    let credit = null, feed = null, mine = null, patch = null;
    if (isCh) {
      patch = patchSelect(i);
      feed = el('select');
      feed.dataset.help = HELP.feed;
      const option = (value, text) => { const o = el('option', '', text); o.value = value; feed.append(o); return o; };
      option('gen', 'Generada por la mesa');
      for (const [k, l] of Object.entries(E.LOOPS)) option(k, l.label);
      mine = option('file', 'Tu archivo de audio…');
      feed.addEventListener('change', () => {
        const x = E.inputOf(S, i);
        if (feed.value === 'file') return pickFile(t.in);
        M.dropFile(t.in);
        x.feed = feed.value;
        // En una entrada sin nada enchufado, un loop entra como una línea; al quitarlo, vuelve a quedar libre
        if (x.src === 'libre' && x.feed !== 'gen') x.src = 'linea';
        else if (x.src === 'linea' && x.feed === 'gen') x.src = 'libre';
        changed();
      });
      credit = el('p', 'credit');
      wrap.append(field('Entrada', patch), field('Fuente', feed), credit);
      patch.dress();
      const list = lista(feed, 'Qué suena por la entrada del canal');
      feed.lock = on => { list.querySelector('button').disabled = on; };
    }
    body.append(wrap);
    return {
      paint: () => {
        swatches.forEach(([k, b]) => press(b, t.color === k));
        if (document.activeElement !== name) name.value = t.name;
        if (!isCh) return;
        const x = E.inputOf(S, i), file = x ? M.fileName(t.in) : '';
        patch.paint();
        feed.lock(!x);
        feed.options[0].textContent = !x || ['libre', 'linea'].includes(x.src) ? 'Nada conectado' : 'Generada por la mesa';
        mine.textContent = file ? 'Archivo: ' + file : 'Tu archivo de audio…';
        feed.value = file ? 'file' : x?.feed || 'gen';
        feed.refresh();
        credit.textContent = file ? 'El archivo solo está en este navegador; al recargar hay que volver a elegirlo.' : !x ? 'Este canal no recibe ninguna entrada.' : M.degraded() && x.feed !== 'gen' ? 'La grabación no se ha podido cargar: suena la fuente generada.' : E.loopOf(x.feed, M.song())?.credit || '';
      },
      enc: isCh ? [
        { k: gainEnc() },
        { k: chKnob('Lo Cut', 'lcf', E.RANGES.lowcut, 100, E.hz, c => c.lowcut.f, (c, v) => c.lowcut.f = v, { log: true }), push: E_ON.lowcut() },
        { push: E_ON.p48() },
        { push: E_ON.phase() }
      ] : [null, null, null, null, null, faderEnc()]
    };
  }
  // El desplegable de la entrada de un canal, con lo que hay enchufado en cada una. dress() lo viste cuando ya está en su sitio
  function patchSelect(i) {
    const select = el('select');
    select.dataset.help = HELP.patch;
    for (let n = -1; n < E.NCH; n++) select.append(new Option('', n));
    select.addEventListener('change', () => { S.channels[i].in = +select.value; changed(); });
    select.dress = () => { lista(select, `Entrada del canal ${i + 1}`).dataset.at = 'patch-ch-' + i; };
    select.paint = () => {
      [...select.options].forEach((o, k) => { o.textContent = E.inputName(k - 1) + (S.inputs[k - 1]?.name ? ' · ' + S.inputs[k - 1].name : ''); });
      select.value = S.channels[i].in;
      select.refresh?.();
    };
    return select;
  }

  // Routing: qué entrada física llega a cada canal, de ocho en ocho o una a una
  function routingScreen(page) {
    const first = ui.bank * 8, nav = el('div', 'subtabs'), blocks = el('div', 'route-blocks'), grid = el('div', 'patch'), paints = [];
    for (let b = 0; b < E.NCH / 8; b++) {
      const tab = btn('tab', `CH ${b * 8 + 1}-${b * 8 + 8}`, () => { ui.bank = b; render(); }, `Las entradas de los canales ${b * 8 + 1} a ${b * 8 + 8}.`);
      tab.dataset.at = 'route-' + b;
      press(tab, ui.bank === b);
      nav.append(tab);
      const name = `${b < 2 ? 'Local' : 'Caja'} ${b % 2 * 8 + 1}-${b % 2 * 8 + 8}`;
      const all = btn('key', name, () => { for (let n = 0; n < 8; n++) S.channels[first + n].in = b * 8 + n; changed(); }, `${name}: da de golpe estas ocho entradas, en orden, a los canales ${first + 1} a ${first + 8}.`);
      all.dataset.at = 'route-block-' + b;
      paints.push(() => press(all, S.channels.slice(first, first + 8).every((c, n) => c.in === b * 8 + n)));
      blocks.append(all);
    }
    page.append(nav, blocks, grid, el('p', 'note', 'Local: los conectores de la mesa. Caja: los de la caja de escenario. El canal conserva sus ajustes al cambiar de entrada.'));
    for (let n = 0; n < 8; n++) {
      const row = el('div', 'patch-row'), name = el('span'), select = patchSelect(first + n);
      row.append(name, select);
      grid.append(row);
      select.dress();
      paints.push(() => { name.textContent = `${first + n + 1} ${S.channels[first + n].name}`; select.paint(); });
    }
    return { paint: () => paints.forEach(f => f()) };
  }

  // Pone un archivo propio en la entrada física n
  function pickFile(n) {
    const input = $('#file');
    input.accept = 'audio/*';
    input.value = '';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return render();
      await powerOn();
      const x = S.inputs[n];
      x.feed = 'gen';
      if (x.src === 'libre') x.src = 'linea';
      try { await M.useFile(n, file); say(`Sonando «${file.name}» por la entrada ${E.inputName(n)}.`); }
      catch { say('Ese archivo no se ha podido abrir como audio.'); }
      changed();
    };
    input.click();
    render();
  }

  const ms = v => v < 100 ? v.toFixed(1) + ' ms' : Math.round(v) + ' ms';

  function gatePage(body) {
    const i = S.sel.i, R = E.RANGES.gate;
    const input = hbar('Input', l => l.ch[i], () => S.channels[i].gate.thr);
    const state = el('p', 'gate-state');
    body.append(input, state, el('p', 'note', 'La raya azul es el Threshold: la puerta se abre cuando el nivel la supera.'));
    live.add(input);
    state.paint = () => {
      const c = S.channels[i], l = lastLevels;
      state.textContent = !c.gate.on ? 'Puerta desactivada: pulsa el primer encoder' : !l ? 'Enciende la mesa para verla actuar' : l.gate[i].open ? '● Abierta' : `○ Cerrada (−${Math.round(l.gate[i].gr)} dB)`;
      state.classList.toggle('open', c.gate.on && !!l?.gate[i].open);
    };
    live.add(state);
    const k = (label, help, range, def, fmt, key, log) => chKnob(label, help, range, def, fmt, c => c.gate[key], (c, v) => c.gate[key] = v, { log });
    return {
      paint: () => { input.paint(); state.paint(); },
      enc: [
        { k: k('Threshold', 'gthr', R.thr, -40, v => E.fmtDb(v), 'thr'), push: E_ON.gate() },
        null,
        { k: k('Attack', 'gatt', R.att, 1, ms, 'att', true) },
        { k: k('Hold', 'hold', R.hold, 80, ms, 'hold', true) },
        { k: k('Release', 'grel', R.rel, 150, ms, 'rel', true) },
        { k: k('Range', 'range', R.range, 40, v => Math.round(v) + ' dB', 'range') }
      ]
    };
  }

  function dynPage(body) {
    const i = S.sel.i, R = E.RANGES.dyn;
    const input = hbar('Input', l => l.ch[i], () => S.channels[i].dyn.thr);
    const gr = el('p', 'gr');
    body.append(input, gr, el('p', 'note', 'Lo que pasa de la raya azul (Threshold) se reduce según el Ratio.'));
    live.add(input);
    gr.paint = () => { gr.textContent = `Reducción de ganancia: ${lastLevels && S.channels[i].dyn.on ? lastLevels.comp[i].toFixed(1) : '0.0'} dB`; };
    live.add(gr);
    const k = (label, help, range, def, fmt, key, more) => chKnob(label, help, range, def, fmt, c => c.dyn[key], (c, v) => c.dyn[key] = v, more);
    return {
      paint: () => { input.paint(); gr.paint(); },
      enc: [
        { k: k('Threshold', 'cthr', R.thr, -20, v => E.fmtDb(v), 'thr'), push: E_ON.comp() },
        { k: k('Ratio', 'ratio', R.ratio, 3, v => v + ':1', 'ratio', { steps: E.RATIOS }) },
        { k: k('Attack', 'catt', R.att, 10, ms, 'att', { log: true }) },
        { k: k('Hold', 'chold', R.hold, 10, ms, 'hold', { log: true }) },
        { k: k('Release', 'crel', R.rel, 150, ms, 'rel', { log: true }) },
        { k: k('Gain', 'makeup', R.makeup, 0, v => E.fmtDb(v), 'makeup'),
          push: chPush(() => selCh().dyn.pre ? 'PRE EQ' : 'POST EQ', 'pre', c => c.dyn.pre, c => c.dyn.pre = !c.dyn.pre) }
      ]
    };
  }

  function eqPage(body) {
    const i = S.sel.i, R = E.RANGES.eq;
    const canvas = el('canvas', 'eq'), table = el('div', 'bandtable');
    body.append(canvas, table);
    const cells = E.BAND_NAMES.map((label, n) => {
      const b = btn('band', '', () => { ui.band = n; render(); }, HELP.band);
      const info = el('span'), gainInfo = el('span');
      b.append(el('b', '', label), info, gainInfo);
      table.append(b);
      return () => {
        const x = S.channels[i].eq.bands[n], cut = x.type === 'lcut' || x.type === 'hcut';
        press(b, ui.band === n);
        info.textContent = `${E.EQ_TYPES[x.type]} ${E.hz(x.f)}`;
        gainInfo.textContent = cut ? 'corte' : `${E.fmtDb(x.g)} · Q ${x.q.toFixed(1)}`;
      };
    });
    const band = c => c.eq.bands[ui.band];
    const flat = c => c.eq.bands.every(b => !b.g);
    return {
      paint: () => { cells.forEach(f => f()); drawEq(canvas, selCh()); },
      enc: [
        { k: chKnob('Lo Cut', 'lcf', E.RANGES.lowcut, 100, E.hz, c => c.lowcut.f, (c, v) => c.lowcut.f = v, { log: true }), push: E_ON.lowcut() },
        { k: chKnob('Freq', 'freq', R.f, chDef(c => band(c).f), E.hz, c => band(c).f, (c, v) => band(c).f = v, { log: true }) },
        { k: chKnob('Gain', 'eqg', R.g, 0, v => E.fmtDb(v), c => band(c).g, (c, v) => band(c).g = v),
          push: chPush('Banda a 0', 'Pone a 0 dB la ganancia de la banda elegida.', c => !band(c).g, c => band(c).g = 0) },
        { k: chKnob('Q', 'q', R.q, 1, v => v.toFixed(1), c => band(c).q, (c, v) => band(c).q = v, { log: true }),
          push: chPush('EQ plana', 'Pone a 0 dB las cuatro bandas.', flat, c => c.eq.bands.forEach(b => b.g = 0)) },
        { k: chKnob('Mode', 'mode', [0, MODES.length - 1], 2, v => E.EQ_TYPES[MODES[v]], c => MODES.indexOf(band(c).type), (c, v) => band(c).type = MODES[v], { steps: [0, 1, 2, 3, 4] }) },
        { k: { label: 'Band', help: 'band', min: 0, max: 3, def: 0, steps: [0, 1, 2, 3], fmt: v => E.BAND_NAMES[v], get: () => ui.band, set: v => { ui.band = v; } }, push: E_ON.eq() }
      ]
    };
  }

  // Sends: de cuatro en cuatro, como los encoders. Se ven los ocho buses de su mitad
  function sendsPage(body) {
    const i = S.sel.i, first = ui.sends * 4;
    const list = el('div', 'sends'), pick = el('div', 'row');
    const half = first < 8 ? 0 : 8;
    const lines = S.buses.slice(half, half + 8).map((bus, k) => {
      const n = half + k;
      const line = el('div', 'send-line'), bar = el('i');
      const track = el('span', 'send-bar'), value = el('span', 'num');
      track.append(bar);
      line.append(el('span', '', `${n + 1} ${bus.name}${bus.post ? ' ·post' : ''}`), track, value);
      line.classList.toggle('focus', n >= first && n < first + 4);
      list.append(line);
      return () => {
        const v = S.channels[i].sends[n];
        bar.style.width = E.dbToPos(v) * 100 + '%';
        value.textContent = E.fmtDb(v, '');
      };
    });
    ['1-4', '5-8', '9-12', '13-16'].forEach((label, n) => {
      const b = btn('key', 'Bus ' + label, () => { ui.sends = n; render(); }, 'Elige qué cuatro buses mueven los encoders.');
      b.dataset.at = 'sends-bank-' + n;
      press(b, ui.sends === n);
      pick.append(b);
    });
    body.append(pick, list, el('p', 'note', half ? 'Los buses 13 a 16 entran en los efectos. «post»: el envío sale después del fader, y el efecto sube y baja con el canal.' : 'Cuánto manda este canal a cada bus. Salen antes del fader: la mezcla de sala no los cambia.'));
    return {
      paint: () => lines.forEach(f => f()),
      enc: [0, 1, 2, 3].map(n => ({
        k: { ...SEND, label: 'Bus ' + (first + n + 1), get: () => S.channels[i].sends[first + n], set: v => { S.channels[i].sends[first + n] = v; } }
      }))
    };
  }

  // Sends de un bus o del Main: lo que mandan a las seis matrices
  function matrixPage(body) {
    const list = el('div', 'sends');
    const lines = S.mtx.map((m, n) => {
      const line = el('div', 'send-line focus'), track = el('span', 'send-bar'), bar = el('i'), value = el('span', 'num');
      track.append(bar);
      line.append(el('span', '', `${n + 1} ${m.name}`), track, value);
      list.append(line);
      return () => { const v = selStrip().mtx[n]; bar.style.width = E.dbToPos(v) * 100 + '%'; value.textContent = E.fmtDb(v, ''); };
    });
    body.append(list, el('p', 'note', 'Cuánto de esta mezcla va a cada matriz. Sale después del fader: si bajas la sala, también baja aquí.'));
    return {
      paint: () => lines.forEach(f => f()),
      enc: S.mtx.map((_, n) => ({ k: { ...SEND, help: 'mtx', label: 'Mtx ' + (n + 1), get: () => selStrip().mtx[n], set: v => { selStrip().mtx[n] = v; } } }))
    };
  }

  // Effects: los cuatro efectos de envío, con un dibujo de lo que añaden a un golpe seco
  function effectsScreen(page) {
    const n = ui.fx, x = () => S.fx[n], R = E.RANGES.fx, nav = el('div', 'subtabs'), types = el('div', 'fx-types'), canvas = el('canvas', 'fx'), text = el('p', 'note');
    S.fx.forEach((f, k) => {
      const b = btn('tab', `FX ${k + 1}`, () => { ui.fx = k; render(); }, `Efecto ${k + 1}: entra por el bus ${E.FXBUS + k + 1} y vuelve por FX Returns.`);
      b.dataset.at = 'fx-' + k;
      press(b, k === n);
      nav.append(b);
    });
    for (const [type, { label }] of Object.entries(E.FX_TYPES)) {
      const b = btn('key', label, () => { x().type = type; changed(); }, { hall: 'Hall: reverb de sala grande. Tarda un poco en llenarse.', plate: 'Plate: reverb de placa, densa y brillante desde el principio.', delay: 'Delay: repeticiones que alternan entre izquierda y derecha.' }[type]);
      press(b, x().type === type);
      types.append(b);
    }
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'El golpe seco y, detrás, lo que añade el efecto a lo largo de dos segundos y medio');
    page.append(nav, types, canvas, text);
    const k = (label, help, key, def, fmt, more) => ({ k: { label, help, min: R[key][0], max: R[key][1], def, fmt, get: () => x()[key], set: v => { x()[key] = v; }, ...more } });
    const ms = v => Math.round(v) + ' ms', delay = x().type === 'delay';
    return {
      paint: () => {
        drawFx(canvas, x());
        text.textContent = `Entra por el bus ${E.FXBUS + n + 1} (${S.buses[E.FXBUS + n].name}) y vuelve por FX Returns, faders ${n * 2 + 1} y ${n * 2 + 2}.`;
      },
      enc: [
        ...(delay ? [k('Time', 'time', 'time', 400, ms, { log: true }), k('Feedback', 'feed', 'feed', 30, v => Math.round(v) + ' %')]
          : [k('Decay', 'decay', 'decay', 1.8, v => v.toFixed(1) + ' s', { log: true }), k('Pre Delay', 'pre2', 'pre', 20, ms)]),
        k('Lo Cut', 'fxlc', 'lcut', 120, E.hz, { log: true }), k('Hi Cut', 'fxhc', 'hcut', 7000, E.hz, { log: true }), null,
        { k: { label: 'Return', help: 'fxret', min: E.OFF, max: 10, taper: true, def: 0, fmt: v => E.fmtDb(v, ''), get: () => x().fader, set: v => { x().fader = v; } },
          push: { label: 'Mute', help: 'Calla el retorno: la sala se queda sin este efecto y la voz seca sigue igual.', get: () => x().mute, flip: () => { x().mute = !x().mute; } } }
      ]
    };
  }
  // Dos segundos y medio después de un golpe: en blanco el sonido seco y en naranja el efecto
  function drawFx(canvas, x) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1, g = canvas.getContext('2d'), SPAN = 2.5, at = s => 8 + s / SPAN * (w - 16), base = h - 16;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.scale(dpr, dpr);
    g.font = '11px "Geist Mono", monospace';
    for (const s of [.5, 1, 1.5, 2]) {
      g.fillStyle = '#262626';
      g.fillRect(at(s), 0, 1, base);
      g.fillStyle = '#9a9a94';
      g.fillText(String(s).replace('.', ',') + ' s', at(s) + 3, h - 4);
    }
    const ret = x.mute || x.fader <= E.OFF ? 0 : E.clamp((x.fader + 40) / 45, .06, 1), bar = (s, v, width) => g.fillRect(at(s), base - v * (base - 6), width, v * (base - 6));
    g.fillStyle = '#ff5a00';
    if (x.type === 'delay') for (let n = 1, v = .8; n < 60 && n * x.time / 1000 < SPAN && v > .02; n++, v *= x.feed / 100) bar(n * x.time / 1000, v * ret, 5);
    // La cola baja 60 dB en lo que diga Decay: en dB es una recta
    else for (let s = x.pre / 1000 + .012; s < SPAN; s += SPAN / w * 3) bar(s, Math.max(0, .8 * (1 - (s - x.pre / 1000) / x.decay)) * Math.min(1, (s - x.pre / 1000) / (x.type === 'hall' ? .07 : .013)) * ret, 2);
    g.fillStyle = '#f2f2ee';
    bar(0, 1, 5);
  }

  function mainPage(body) {
    const i = S.sel.i;
    const stats = el('div', 'stats');
    body.append(stats, el('p', 'note', 'Por dónde sale el canal a la sala: Pan reparte entre izquierda y derecha, el fader decide cuánto y Main LR, si va o no.'));
    return {
      paint: () => {
        const c = selCh();
        stats.textContent = '';
        stats.append(stat('Main LR', c.lr ? 'enviado' : 'sin envío'), stat('Pan', panText(c.pan)), stat('Fader', E.fmtDb(c.fader)), stat('Mute', E.muted(S, S.sel.i) ? 'sí' : 'no'));
      },
      enc: [
        { k: panEnc(), push: E_ON.lr() },
        null, null, null,
        { push: { label: 'Solo', help: HELP.solo, get: () => S.channels[i].solo, flip: () => { S.channels[i].solo = !S.channels[i].solo; } } },
        faderEnc()
      ]
    };
  }

  // RTA: cuánta señal hay en cada frecuencia de lo seleccionado, en barras de un sexto de octava (de 20 Hz a 20 kHz)
  function rtaScreen(page) {
    const title = el('p', 'title'), canvas = el('canvas', 'rta'), read = el('p', 'note');
    canvas.width = 640;
    canvas.height = 220;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Espectro de lo seleccionado, de graves a agudos');
    page.append(title, canvas, read);
    const g = canvas.getContext('2d'), BARS = 60, edge = k => 20 * Math.pow(2, k / 6);
    const x = f => Math.log(f / 20) / Math.log(1024) * canvas.width;
    const y = db => canvas.height - 16 - E.clamp((db + 110) / 100, 0, 1) * (canvas.height - 16);
    let text = '';
    canvas.paint = () => {
      const W = canvas.width, H = canvas.height, sp = M.spectrum(S.sel), t = selStrip();
      title.textContent = `RTA · ${selLabel()} · ${t.name}`;
      g.fillStyle = '#0b0b0b';
      g.fillRect(0, 0, W, H);
      g.font = '11px "Geist Mono", monospace';
      for (const [f, label] of [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k']]) {
        g.fillStyle = '#262626';
        g.fillRect(Math.round(x(f)), 0, 1, H - 16);
        g.fillStyle = '#9a9a94';
        g.fillText(label, x(f) + 3, H - 4);
      }
      let next = S.sel.t === 'dca' ? 'Un DCA no tiene sonido propio: selecciona un canal, un bus o el Main.' : M.on() ? 'No llega señal a lo que tienes seleccionado.' : 'Enciende la mesa para ver el espectro.';
      if (sp) {
        const bw = sp.rate / 8192, level = [];
        for (let k = 0; k < BARS; k++) {
          const i0 = Math.min(sp.data.length - 1, Math.floor(edge(k) / bw)), i1 = Math.max(i0, Math.ceil(edge(k + 1) / bw) - 1);
          let v = -120;
          for (let i = i0; i <= Math.min(i1, sp.data.length - 1); i++) v = Math.max(v, sp.data[i]);
          level.push(v);
        }
        const top = level.indexOf(Math.max(...level));
        level.forEach((v, k) => {
          g.fillStyle = k === top && v > -85 ? '#ff5a00' : '#6e6e69';
          g.fillRect(Math.round(x(edge(k))) + 1, y(v), Math.max(1, Math.round(x(edge(k + 1)) - x(edge(k))) - 2), H - 16 - y(v));
        });
        next = level[top] > -85 ? `Pico: ${E.hz(Math.sqrt(edge(top) * edge(top + 1)))} (barra naranja). Una raya mucho más alta que las demás suele ser un acople.`
          : 'No llega señal a lo que tienes seleccionado.';
      }
      if (next !== text) read.textContent = text = next;
    };
    live.add(canvas);
  }

  // Mute Grp: seis botones, cada uno calla a la vez a los canales que tiene asignados
  function muteScreen(page) {
    page.append(el('p', 'title', 'Mute Groups'));
    const grid = el('div', 'mg-grid'), paints = [];
    for (let n = 0; n < E.NMG; n++) {
      const b = btn('mg', '', () => { S.mg[n].on = !S.mg[n].on; changed(); }, `Mute Group ${n + 1}: calla o devuelve de golpe a todos los canales que tiene asignados. No toca el Mute de cada canal.`);
      b.dataset.at = 'mg-on-' + n;
      const name = el('b'), who = el('span');
      b.append(el('small', '', 'MUTE GROUP ' + (n + 1)), name, who);
      grid.append(b);
      paints.push(() => {
        const m = E.members(S, 'mg', n).map(i => i + 1);
        name.textContent = S.mg[n].on ? 'CALLADO' : 'abierto';
        who.textContent = m.length ? 'canales ' + m.join(', ') : 'sin canales';
        press(b, S.mg[n].on);
      });
    }
    page.append(grid, el('p', 'note', 'Para meter un canal en un grupo: Select en el canal, pestaña Home y fila Mute. Un canal puede estar en varios grupos.'));
    return { paint: () => paints.forEach(f => f()) };
  }

  function metersScreen(page) {
    const nav = el('div', 'subtabs');
    [['bars', 'Meters', 'Meters: los medidores de todos los canales y buses.'],
      ['rta', 'RTA', 'RTA: analizador de espectro. Dibuja cuánta señal hay en cada frecuencia de lo que tienes seleccionado.']].forEach(([id, label, help]) => {
      const b = btn('tab', label, () => { ui.meters = id; render(); }, help);
      b.dataset.at = 'meters-' + id;
      press(b, ui.meters === id);
      nav.append(b);
    });
    page.append(nav);
    if (ui.meters === 'rta') return rtaScreen(page);
    const wrap = el('div', 'bridge');
    // Dieciséis por fila; los buses comparten la suya con el Main
    const group = (label, list, cols) => {
      const g = el('div', 'group');
      g.style.setProperty('--n', cols);
      list.forEach(([name, read]) => { const c = el('div', 'm'); c.append(meter(read), el('small', '', name)); g.append(c); });
      wrap.append(el('h3', '', label), g);
    };
    group('Inputs (entrada, dBFS)', S.channels.map((c, i) => [i + 1, l => l.ch[i]]), 16);
    group('Buses y Main', [...S.buses.map((b, i) => [i + 1, l => l.bus[i]]), ['L', l => l.main[0]], ['R', l => l.main[1]]], 18);
    page.append(wrap, el('p', 'note', 'Escala de −60 a 0 dBFS. La marca es el pico retenido y el cuadro rojo, el clip.'));
  }

  function scenesScreen(page) {
    const list = el('div', 'slots');
    const off = !!L.practice && !trial();
    if (off) page.append(el('p', 'note', 'Estás en un ejercicio: sal de él para guardar o cargar escenas.'));
    if (trial()) page.append(el('p', 'note', 'Posiciones de prueba: solo existen en esta unidad. Tus escenas no se tocan.'));
    const paint = () => {
      list.textContent = '';
      const saved = slots();
      for (let n = 0; n < 6; n++) {
        const slot = saved[n], row = el('div', n === cursor ? 'slot here' : 'slot');
        const name = el('input');
        name.maxLength = 24;
        name.placeholder = 'Escena ' + (n + 1);
        name.value = slot?.nombre || '';
        name.setAttribute('aria-label', 'Nombre de la escena ' + (n + 1));
        const saveB = btn('key', 'Save', () => {
          const all = slots();
          all[n] = { nombre: name.value.trim() || 'Escena ' + (n + 1), ...E.pack(S) };
          if (trial()) { ui.slots = all; render(); }
          else store.set('escenas', all);
          say(`Guardada en la posición ${n + 1}.`);
          paint();
        }, 'Guarda la mesa tal como está en esta posición.');
        const loadB = btn('key', 'Load', () => load(slot, `Cargada «${slot.nombre}».`), 'Carga esta escena.');
        saveB.disabled = off;
        loadB.disabled = off || !slot;
        saveB.dataset.at = 'scene-save-' + n;
        loadB.dataset.at = 'scene-load-' + n;
        row.append(el('b', '', String(n + 1)), name, saveB, loadB);
        list.append(row);
      }
    };
    const actions = el('div', 'row');
    const initial = btn('key', 'Escena inicial', () => { previous = E.copy(S); replace(E.blank()); say('Mesa en la escena inicial.'); }, 'Vuelve a la escena con la que empieza la mesa.');
    const imp = btn('key', 'Importar JSON', importFile, 'Abre una escena exportada.');
    initial.disabled = imp.disabled = !!L.practice;
    actions.append(btn('key', 'Exportar JSON', exportFile, 'Descarga la mesa tal como está, para guardarla o entregarla.'), imp, initial);
    page.append(list, actions);
    paint();
  }
  // La posición elegida con Prev y Next, y la mesa de antes de la última carga (Undo)
  let cursor = 0, previous = null;
  // En la unidad de escenas se guarda y se carga de verdad, pero en posiciones aparte (ui.slots) que se pierden al salir
  const trial = () => !!L.practice?.p.scenes;
  const slots = () => { const s = trial() ? ui.slots || [] : store.get('escenas', []); return Array.isArray(s) ? s : []; };
  function sceneStep(d) {
    cursor = (cursor + d + 6) % 6;
    ui.tab = 'scenes';
    screenKey = '';
    render();
    say(`Escena ${cursor + 1}: ${slots()[cursor]?.nombre || 'vacía'}. Go la carga.`);
  }
  function sceneGo() {
    if (L.practice && !trial()) return say('Estás en un ejercicio: sal de él para cargar escenas.');
    const slot = slots()[cursor];
    if (!slot) return say(`La posición ${cursor + 1} está vacía: guarda en ella con Save.`);
    load(slot, `Cargada «${slot.nombre}».`);
  }
  function undo() {
    if (L.practice || !previous) return say('No hay ninguna carga de escena que deshacer.');
    const back = previous;
    previous = null;
    replace(back);
    say('Deshecha la última carga de escena.');
  }
  function replace(state) {
    state.inputs.forEach((x, n) => { if (M.fileName(n)) M.dropFile(n); });
    own = S = state;
    screenKey = '';
    changed();
  }
  function load(data, message) {
    try {
      const next = E.unpack(data);
      if (trial()) { S = next; ui.loaded = true; screenKey = ''; changed(); }
      else { previous = E.copy(S); replace(next); }
      say(message);
    }
    catch (err) { say(err.message); }
  }
  const exportFile = () => saveJson(E.pack(S), 'escena-mesa.json');
  function saveJson(data, name) {
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  // Pide un archivo JSON y lo pasa ya leído
  function pickJson(max, then) {
    const input = $('#file');
    input.accept = '.json,application/json';
    input.value = '';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > max) return say('El archivo es demasiado grande para ser de esta mesa.');
      let data = null;
      try { data = JSON.parse(await file.text()); } catch { return say('El archivo no es un JSON.'); }
      then(data, file.name);
    };
    input.click();
  }
  const importFile = () => pickJson(200000, (data, name) => load(data, `Escena «${name}» cargada.`));
  // Un caso preparado por quien da clase: se abre como cualquier otro
  const openCaseFile = () => pickJson(400000, data => {
    try { L.open('case', P.fromFile(E.unpackCase(data))); } catch (err) { say(err.message); }
  });

  // ---------- Curva de EQ ----------
  const FREQS = Float32Array.from({ length: 160 }, (_, i) => 20 * Math.pow(1000, i / 159));
  function drawEq(canvas, c) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const g = canvas.getContext('2d');
    g.scale(dpr, dpr);
    const x = f => Math.log(f / 20) / Math.log(1000) * w, y = db => h / 2 - db / 18 * (h / 2 - 6);
    g.strokeStyle = '#262626';
    g.fillStyle = '#9a9a94';
    g.font = '10px "Geist Mono", monospace';
    g.lineWidth = 1;
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
      g.beginPath(); g.moveTo(x(f), 0); g.lineTo(x(f), h); g.stroke();
      if (f !== 50 && f !== 500 && f !== 5000) g.fillText(f < 1000 ? f : f / 1000 + 'k', x(f) + 3, h - 3);
    }
    for (const db of h < 90 ? [-12, 0, 12] : [-12, -6, 0, 6, 12]) {
      g.strokeStyle = db ? '#1f1f1f' : '#444444';
      g.beginPath(); g.moveTo(0, y(db)); g.lineTo(w, y(db)); g.stroke();
      g.fillText((db > 0 ? '+' : '') + db, 3, y(db) - 2);
    }
    const curve = M.curve(c, FREQS);
    g.strokeStyle = c.eq.on || c.lowcut.on ? '#ff5a00' : '#6a6a66';
    g.lineWidth = 2;
    g.beginPath();
    curve.forEach((db, i) => { const px = x(FREQS[i]), py = y(E.clamp(db, -20, 20)); i ? g.lineTo(px, py) : g.moveTo(px, py); });
    g.stroke();
    if (c.eq.on) c.eq.bands.forEach((b, n) => {
      const flat = b.type === 'lcut' || b.type === 'hcut';
      g.fillStyle = n === ui.band ? '#ff5a00' : '#f2f2ee';
      g.beginPath(); g.arc(x(b.f), y(flat ? 0 : E.clamp(b.g, -18, 18)), n === ui.band ? 5 : 3.5, 0, Math.PI * 2); g.fill();
    });
  }

  // ---------- Ventanas de texto ----------
  function dialog(title, ...content) {
    const d = $('#dlg');
    d.textContent = '';
    d.append(el('h2', '', title), ...content, btn('btn', 'Cerrar', () => d.close()));
    if (!d.open) d.showModal();
  }
  function teacher() {
    const text = E.describe(S);
    const copy = btn('btn', 'Copiar', async () => {
      try { await navigator.clipboard.writeText(text); copy.textContent = 'Copiado'; }
      catch { copy.textContent = 'No se ha podido copiar'; }
    });
    ui.teacher = true;
    dialog('Modo profe: la escena en texto', el('pre', '', text), copy, btn('btn', 'Preparar un caso', caseMaker));
    render();
  }
  // Un caso propio: se guarda la mesa buena, se estropea, se escribe el enunciado y sale un archivo. El borrador no se pierde al cerrar
  function caseMaker() {
    if (L.practice) return dialog('Preparar un caso', el('p', '', 'Estás en un ejercicio. Sal de él y vuelve aquí: el caso se prepara con tu mesa.'));
    let good = null;
    try { good = E.unpack(store.get('caso-buena', null)); } catch {}
    const draft = store.get('caso-borrador', {}), hints = Array.isArray(draft.hints) ? draft.hints : [];
    const keep = btn('btn', good ? 'Guardar otra vez la mesa buena' : 'Guardar esta mesa como la buena', () => { store.set('caso-buena', E.pack(S)); caseMaker(); });
    const back = btn('btn', 'Volver a la mesa buena', () => { replace(E.copy(good)); caseMaker(); });
    const diff = good ? E.inWords(E.compare(S, good)) : [], list = el('ul');
    diff.forEach(d => list.append(el('li', '', d)));
    const first = el('div', 'maker-step'), second = el('div', 'maker-step'), third = el('div', 'maker-step');
    first.append(el('h3', '', '1. La mesa buena'), el('p', '', good ? 'Ya hay una guardada.' : 'Deja la mesa como tiene que quedar al final y guárdala aquí.'), keep);
    if (good && diff.length) first.append(back);
    second.append(el('h3', '', '2. Estropéala'), diff.length ? list : el('p', '', good ? 'Todavía suena igual que la buena. Cierra esta ventana, cambia lo que quieras y vuelve por Modo profe.' : 'Después, cambia lo que quieras en la mesa.'));
    third.append(el('h3', '', '3. Cuéntalo'));
    const write = () => store.set('caso-borrador', draft);
    const field = (label, max, value, set, tag = 'input') => {
      const wrap = el('label', 'maker-field'), input = el(tag);
      input.maxLength = max;
      input.value = typeof value === 'string' ? value : '';
      input.addEventListener('input', () => { set(input.value); write(); });
      wrap.append(el('span', '', label), input);
      third.append(wrap);
    };
    field('Título', 60, draft.title, v => { draft.title = v; });
    field('Quién lo dice', 60, draft.who, v => { draft.who = v; });
    field('Qué dice', 240, draft.says, v => { draft.says = v; });
    field('Qué está pasando', 900, draft.story, v => { draft.story = v; }, 'textarea');
    draft.hints = [0, 1, 2].map(n => hints[n] || '');
    draft.hints.forEach((h, n) => field(`Pista ${n + 1} (si quieres)`, 240, h, v => { draft.hints[n] = v; }));
    const note = el('p', 'maker-note');
    note.setAttribute('role', 'status');
    const out = btn('btn main', 'Exportar el caso', () => {
      try { saveJson(E.packCase(draft, good, S), 'caso-mesa.json'); note.textContent = 'Descargado. Se abre en Aprender, Casos reales, «Abrir un caso de clase».'; }
      catch (err) { note.textContent = err.message; }
    });
    out.disabled = !diff.length;
    const box = el('div', 'maker');
    box.append(first, second, third, note, out);
    dialog('Preparar un caso', box);
  }
  const DIFFERENCES = [
    'El ruteo solo elige qué entrada recibe cada canal: 16 conectores de la mesa y 16 de una caja de escenario. En la real también se reparten las salidas, y hay entradas auxiliares, USB y retornos de efectos.',
    'El Gain y el 48V son de cada canal; en la real pertenecen al previo de la entrada, así que dos canales con la misma entrada los comparten.',
    'Cada bus es entero PRE o POST fader. En la real se elige el punto de toma de cada envío, uno a uno.',
    'Hay cuatro efectos de tres tipos (Hall, Plate y Delay), con entrada fija por los buses 13 a 16 y pocos mandos. La real tiene ocho huecos, decenas de efectos y puede insertarlos en un canal. Los retornos no se pueden mandar a los buses ni a los DCA.',
    'Las matrices solo tienen nivel: les faltan la EQ, la dinámica y el retardo de salida. En este simulador no suenan en ningún altavoz; se escuchan con su Solo.',
    'Los buses y el Main no tienen EQ ni dinámica, y no hay bus Mono (su mando Level del Channel Strip no está).',
    'EQ sin el modo VEQ. Low Cut con una sola pendiente, 12 dB por octava.',
    'La puerta no tiene modos Expander ni Ducker ni filtro de sidechain; el compresor no tiene Expander, knee, mix, auto ni RMS/Peak.',
    'El medidor de cada canal está junto al fader; en la real es una columna de pilotos entre Select y Solo.',
    'En la pantalla, los seis encoders se arrastran y el botón de debajo hace de pulsación del encoder.',
    'Sin 48V no llegan los aéreos, el bajo ni el ambiente; quitarlo o ponerlo no hace ningún golpe.',
    'El acople es una simulación sencilla: un solo camino de un bus a un micro, con dos frecuencias de refuerzo fijas. Una sala real tiene muchas, y cambian si te mueves.',
    'El Solo de canal es siempre PFL y el de bus, después de su fader. No hay Talkback, Dim, USB, Assign ni Link.',
    'Hay 8 DCA y 6 Mute Groups, pero los DCA no tienen Solo y los grupos se asignan desde el Home de cada canal (en la real, con View y Select). No hay faders motorizados ni inserts.',
    'El audio son unos compases grabados que se repiten (o fuentes generadas): no hay músicos en directo ni el sonido de una sala.'
  ];
  function differences() {
    const list = el('ul');
    for (const d of DIFFERENCES) list.append(el('li', '', d));
    const credit = el('p', '', M.degraded() ? 'La grabación no se ha podido cargar: el audio lo genera la mesa.' : 'All audio files have been engineered and recorded by TELEFUNKEN Elektroakustik and are presented for educational and demonstrational purposes only.');
    credit.lang = 'en';
    const box = el('div');
    box.append(list, credit);
    dialog('Diferencias con la mesa real', box);
  }

  // ---------- Barra, ayuda y encendido ----------
  function say(text) {
    const help = $('#help'), m = text.match(/^([^:.]{1,34}):\s+(.*)$/s);
    help.textContent = '';
    help.append(...(m ? [el('b', '', m[1]), ' ' + m[2]] : [text]));
  }
  document.addEventListener('pointerover', e => { const t = e.target.closest?.('[data-help]'); if (t) say(t.dataset.help); });
  document.addEventListener('focusin', e => { const t = e.target.closest?.('[data-help]'); if (t) say(t.dataset.help); });
  document.addEventListener('pointerdown', e => { const t = e.target.closest?.('[data-help]'); if (t) say(t.dataset.help); }, true);

  const narrow = matchMedia('(max-width:959px)');
  // Una zona cada vez: en pantallas estrechas siempre, y en un ordenador con el modo proyector
  const projecting = () => document.body.classList.contains('proj') && !narrow.matches;
  const zoned = () => narrow.matches || projecting();
  function project(on) {
    document.body.classList.toggle('proj', on);
    press($('#proj'), on);
    store.set('proyector', on);
    if (!zoned() && document.body.dataset.zone === 'groups') document.body.dataset.zone = 'faders';
    showZone(document.body.dataset.zone);
    render();
  }
  function showZone(zone) {
    document.body.dataset.zone = zone;
    $$('.zones button').forEach(b => press(b, b.dataset.zone === zone));
    if (zoned()) render();
  }

  let powering = null;
  function powerOn() {
    if (!powering) powering = M.power(S).then(r => {
      if (!r.worklets) say('Este navegador no deja cargar la puerta ni el compresor: la mesa suena sin ellos.');
      powerLabel();
    }).catch(() => { powering = null; say('No se ha podido encender el audio en este navegador.'); });
    else M.resume();
    return powering;
  }
  function powerLabel() {
    setTimeout(() => {
      const b = $('#power'), on = M.on();
      b.textContent = on ? '■ Silenciar' : '▶ Encender';
      b.classList.toggle('main', !on);
    }, 60);
  }

  function render() {
    L.check();
    layerButtons.forEach(f => f());
    stripRefresh.forEach(f => f());
    stripKnobs.forEach(k => k.refresh());
    stripToggles.forEach(f => f());
    const sel = $('#strip .sel-name');
    sel.textContent = selCh() ? `Editando: ${selLabel()} · ${selStrip().name}` : `Editando: ${selLabel()}. El Channel Strip solo edita canales`;
    sel.style.setProperty('--c', E.COLORS[selStrip().color]);
    $('#strip').classList.toggle('off', !selCh());
    press($('#sof'), S.sof);
    const sof = $('.surface');
    sof.dataset.sof = !S.sof ? '' : S.sel.t === 'bus' ? `SENDS ON FADER → Bus ${S.sel.i + 1} (${S.buses[S.sel.i].name}): los faders de entrada son envíos` :
      S.sel.t === 'ch' ? `SENDS ON FADER → canal ${S.sel.i + 1} (${selCh().name}): los faders de bus son sus envíos` : 'SENDS ON FADER: pulsa Select en un bus o un canal';
    sof.classList.toggle('sofing', S.sof);
    const soloing = E.anySolo(S);
    $('#clear-solo').disabled = !soloing;
    press($('#clear-solo'), soloing);
    paintScreen();
    L.paint();
    hooks.forEach(f => f());
  }
  const hooks = [];
  let lastLevels = null, lastTime = 0;
  // El crédito de arriba dice la verdad: si la grabación no ha cargado, el audio lo genera la mesa
  const disclaimer = document.querySelector('.disclaimer');
  const creditBase = disclaimer.textContent.replace(/ · Audio:.*$/, '');
  let creditShown = '';
  function creditLine() {
    const pct = M.on() ? M.progress() : null;
    document.body.classList.toggle('loading', pct !== null);
    const now = pct !== null ? `Cargando la grabación: ${pct} %` + (M.filling() ? '. Mientras, suena una banda generada por la mesa' : '')
      : creditBase + (M.degraded() ? ' · Audio: generado por la mesa (no se ha podido cargar la grabación)' : ' · Audio: TELEFUNKEN Elektroakustik');
    if (now !== creditShown) disclaimer.textContent = creditShown = now;
  }
  function frame(now) {
    const dt = Math.min(.1, (now - lastTime) / 1000);
    lastTime = now;
    lastLevels = M.levels();
    creditLine();
    paintMeters(lastLevels, now, dt);
    stripLeds.forEach(f => f());
    for (const n of live) n.isConnected ? n.paint() : live.delete(n);
    requestAnimationFrame(frame);
  }

  // La parte de aprender (aprender.js) usa la mesa a través de esto
  const L = window.Aprender({
    get S() { return S; }, set S(v) { S = v; },
    // La mesa propia: se aparta al entrar en un ejercicio y vuelve al salir
    park() { clearTimeout(saveTimer); store.set('estado', E.pack(own = S)); },
    unpark() { S = own; },
    redraw() { screenKey = ''; changed(); },
    $, $$, el, btn, press, store, ui, say, render, changed, showZone, powerOn, powerLabel,
    setPractice: open => setPractice(open),
    zoned, projecting, openCaseFile
  });

  // Lo que necesita la vista a escala (pro.js) para sus propios mandos
  window.Mesa = { get state() { return S; }, get levels() { return lastLevels; }, changed, render, meter, onRender: f => hooks.push(f),
    ui, knob, lista, say, selCh, sceneStep, sceneGo, undo,
    screen(name, build) { screens[name] = build; },
    show(name) { ui.tab = name; screenKey = ''; render(); } };

  // ---------- Arranque ----------
  buildSurface();
  buildChannelStrip();
  buildScreen();
  $$('.zones button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.zone === 'practice') document.body.classList.add('with-practice');
    showZone(b.dataset.zone);
  }));
  $('#power').addEventListener('click', () => {
    if (M.on()) { M.pause(); powerLabel(); }
    else powerOn().then(powerLabel);
  });
  // El primer toque en la mesa la enciende: los navegadores no dejan sonar nada antes
  $('.app').addEventListener('pointerdown', () => { if (!powering) powerOn(); }, { once: true, capture: true });
  const songs = $('#song');
  for (const s of E.SONGS) { const o = el('option', '', s.name); o.value = s.key; songs.append(o); }
  const chosen = store.get('cancion', null);
  songs.value = E.SONGS.some(s => s.key === chosen) ? chosen : E.SONGS[0].key;
  M.setSong(songs.value);
  songs.addEventListener('change', () => { store.set('cancion', songs.value); M.setSong(songs.value); render(); });
  lista(songs, 'Canción');
  const volume = $('#volume');
  const volumeFill = () => volume.style.setProperty('--v', volume.value * 100 + '%');
  volume.value = store.get('volumen', .8);
  volumeFill();
  M.volume(+volume.value);
  volume.addEventListener('input', () => { volumeFill(); M.volume(+volume.value); store.set('volumen', +volume.value); });
  $('#teacher').addEventListener('click', teacher);
  $('#diff').addEventListener('click', differences);
  const wide = matchMedia('(min-width:1181px)');
  const setPractice = open => { document.body.classList.toggle('with-practice', open); press($('#toggle-practice'), open); render(); };
  $('#toggle-practice').addEventListener('click', () => {
    if (zoned()) return showZone('practice');
    setPractice(!document.body.classList.contains('with-practice'));
  });
  const guide = on => {
    const was = document.body.classList.contains('guide');
    document.body.classList.toggle('guide', on);
    press($('#guide'), on);
    if (was && !on) { ui.guided = true; render(); }   // el paso «mira el mapa» se da por hecho al cerrarlo
  };
  $('#guide').addEventListener('click', () => guide(!document.body.classList.contains('guide')));
  $('.app').addEventListener('click', e => { if (document.body.classList.contains('guide')) { e.stopPropagation(); e.preventDefault(); guide(false); } }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { guide(false); $('#welcome').hidden = true; } });
  const canFull = document.fullscreenEnabled && matchMedia('(pointer:coarse)').matches;
  $('#full').hidden = !canFull;
  $('#full').addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  // Dentro del escritorio se cierra la ventana; abierta sola, se vuelve al módulo
  const holder = window.frameElement;
  $('#exit').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    if (holder) holder.closest('.win')?.querySelector('[data-win="close"]')?.click();
    else location.href = '../index.html';
  });
  let sounding = false;
  window.pausaMesa = () => { sounding = M.on(); M.pause(); powerLabel(); };
  window.reanudaMesa = () => { if (sounding) M.resume(); powerLabel(); };
  new ResizeObserver(() => render()).observe($('.desk'));

  showZone('faders');
  $('#proj')?.addEventListener('click', () => project(!document.body.classList.contains('proj')));
  if ($('#proj') && store.get('proyector', false)) project(true);
  setPractice(wide.matches);
  L.welcome();
  requestAnimationFrame(frame);
})();
