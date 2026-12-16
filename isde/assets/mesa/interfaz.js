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
    send: 'Bus Send: cuánto se manda este canal a ese bus (las mezclas de monitor). Sale antes del fader.',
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
    name: 'Nombre que se ve en el scribble strip.',
    feed: 'Qué suena por este canal: su pista de la banda grabada, otro loop de la web, una fuente generada o un archivo tuyo (no se sube a ningún sitio).'
  };

  // ---------- Estado ----------
  let own = null;                       // la escena propia (se guarda sola)
  // Una mesa guardada antes de tener la banda grabada (v 1) se descarta: seguiría sonando con las fuentes generadas
  const saved = store.get('estado', null);
  try { own = saved?.v === 2 ? E.unpack(saved) : E.blank(); } catch { own = E.blank(); }
  let S = own;
  let practice = null;                  // el ejercicio abierto: { kind: 'unit' | 'case', p, memo, at, hints, verdict }
  const done = new Set(store.get('hechas', []));
  const progress = store.get('avance', {});   // por dónde va cada unidad sin terminar: { id: número de paso }
  const jumpOpen = new Set();                 // unidades con la lista de pasos desplegada en el índice
  const ui = { tab: 'home', page: 'overview', band: 0, sends: 0, guided: false, teacher: false, meters: 'bars' };
  let learnTab = store.get('pestana', 'units');
  let infoOpen = false;                 // el «+ info» del caso: cerrado al empezar, para quien quiera más reto
  const PAGE_HELP = {
    overview: 'Home: el recorrido de la señal por este canal, en orden.',
    config: 'Config: nombre, color, previo y qué suena por el canal.',
    gate: 'Gate: la puerta de ruido, con todos sus parámetros.',
    dyn: 'Dyn: el compresor, con todos sus parámetros.',
    eq: 'EQ: la curva y las cuatro bandas.',
    sends: 'Sends: los envíos de este canal a los buses.',
    main: 'Main: pan, fader y envío a la sala.'
  };
  const panText = v => Math.abs(v) < 1 ? 'C' : (v < 0 ? 'L ' : 'R ') + Math.round(Math.abs(v));

  let saveTimer = 0;
  function save() {
    if (practice) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store.set('estado', E.pack(S)), 300);
  }
  function changed() {
    M.sync(S);
    render();
    save();
  }

  const selCh = () => S.sel.t === 'ch' ? S.channels[S.sel.i] : null;
  const selStrip = () => S.sel.t === 'ch' ? S.channels[S.sel.i] : S.sel.t === 'bus' ? S.buses[S.sel.i] : S.sel.t === 'dca' ? S.dca[S.sel.i] : S.main;
  const selLabel = () => S.sel.t === 'ch' ? `Canal ${S.sel.i + 1}` : S.sel.t === 'bus' ? `Bus ${S.sel.i + 1}` : S.sel.t === 'dca' ? `DCA ${S.sel.i + 1}` : 'Main LR';
  const select = (t, i) => { S.sel = { t, i }; if (t !== 'ch' && !['overview', 'config'].includes(ui.page)) ui.page = 'overview'; changed(); };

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
  const LAYERS_IN = [['Inputs 1-8', 0], ['Inputs 9-16', 1], ['Inputs 17-24'], ['Inputs 25-32'], ['Aux In USB'], ['FX Returns'], ['Bus 1-8', 'bus'], ['Bus 9-16']];
  // La capa MTX / Main C y el DAW Remote solo están en la mesa a escala
  const PRO = document.body.classList.contains('pro');
  const LAYERS_GRP = [['DCA 1-8', 'dca'], ['Bus 1-8', 'bus'], ['Bus 9-16'], ['Mtx 1-6 Main C', PRO ? 'mtx' : undefined]];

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
    if (S.layerL === 'bus') return busTarget(n);
    const i = S.layerL * 8 + n, c = S.channels[i];
    const toBus = S.sof && S.sel.t === 'bus' ? S.sel.i : -1;
    return {
      t: 'ch', i, num: 'CH ' + (i + 1), obj: c, sof: toBus >= 0,
      label: toBus >= 0 ? `Envío del canal ${i + 1} al bus ${toBus + 1}` : `Fader del canal ${i + 1}, ${c.name}`,
      get: () => toBus >= 0 ? c.sends[toBus] : c.fader,
      set: v => { if (toBus >= 0) c.sends[toBus] = v; else c.fader = v; }
    };
  }
  // Un DCA: un fader que mueve a la vez a todos sus canales. No tiene Solo ni sonido propio
  function dcaTarget(n) {
    const d = S.dca[n], m = E.members(S, 'dca', n);
    return {
      t: 'dca', i: n, num: 'DCA ' + (n + 1), obj: d, noSolo: true,
      label: `Fader del DCA ${n + 1}, ${d.name}: mueve a la vez ${m.length ? m.length + ' canales' : 'ningún canal todavía'}`,
      get: () => d.fader, set: v => { d.fader = v; }
    };
  }
  // Main C: el fader del bus Mono, en la última posición de su capa (las seis Matrix no están)
  const mcTarget = () => ({ t: 'mc', i: 0, num: 'M/C', obj: S.mc, noSel: true, noSolo: true, label: 'Fader del bus Mono/Center', get: () => S.mc.fader, set: v => { S.mc.fader = v; } });
  // DAW Remote: los faders mandan en el programa de grabación; en la mesa no cambian nada
  const daw = Array.from({ length: 8 }, (_, n) => ({ name: 'Pista ' + (n + 1), color: 'cy', fader: 0, mute: false, solo: false }));
  const dawTarget = n => ({ t: 'daw', i: n, num: 'DAW ' + (n + 1), obj: daw[n], noSel: true, noSolo: true, label: `DAW Remote, pista ${n + 1}: no cambia la mesa`, get: () => daw[n].fader, set: v => { daw[n].fader = v; } });
  const groupTarget = n => S.layerR === 'bus' ? busTarget(n) : S.layerR === 'dca' ? dcaTarget(n) : S.layerR === 'daw' ? dawTarget(n) : S.layerR === 'mtx' && n === 7 ? mcTarget() : null;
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
      buildStrip($('#bank-in .strips'), () => inputTarget(n), l => S.layerL === 'bus' ? l.bus[n] : l.ch[S.layerL * 8 + n]);
      buildStrip($('#bank-grp .strips'), () => groupTarget(n), l => S.layerR === 'bus' ? l.bus[n] : S.layerR === 'mtx' && n === 7 ? l.mc : E.OFF);
    }
    buildStrip($('#bank-main .strips'), mainTarget, l => Math.max(...l.main));
    $('#sof').addEventListener('click', () => {
      if (!S.sof && S.sel.t === 'main') return say('Primero pulsa Select en un bus (o en un canal) y después Sends on Fader.');
      S.sof = !S.sof;
      changed();
    });
    $('#clear-solo').addEventListener('click', () => { [...S.channels, ...S.buses, S.main].forEach(x => x.solo = false); changed(); });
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
  const CATS = [['home', 'Home'], ['meters', 'Meters'], ['routing', 'Routing', 'llega en una fase posterior'], ['setup', 'Setup', 'no está en el simulador'],
    ['library', 'Library', 'no está en el simulador'], ['effects', 'Effects', 'llega en la fase 3'], ['mute', 'Mute Grp'],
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
    const key = [ui.tab, ui.page, ui.meters, S.sel.t, S.sel.i, ui.sends, ui.tab === 'scenes' ? !!practice : ''].join(' ');
    if (key !== screenKey) {
      screenKey = key;
      const page = $('#screen .page');
      page.textContent = '';
      const made = ({ home: homeScreen, meters: metersScreen, mute: muteScreen, scenes: scenesScreen, ...screens })[ui.tab](page) || {};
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
        if (ui.tab === 'home') k.dataset.at = `enc-${ui.page}-${s.k.label.toLowerCase()}`;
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
    PAGES.filter(([id]) => S.sel.t === 'ch' || id === 'overview' || id === 'config').forEach(([id, label]) => {
      const b = btn('tab', label, () => { ui.page = id; render(); }, PAGE_HELP[id]);
      b.dataset.at = 'page-' + id;
      press(b, ui.page === id);
      nav.append(b);
    });
    const title = el('p', 'title'), body = el('div', 'body');
    page.append(nav, title, body);
    const made = ({ overview: overviewPage, config: configPage, gate: gatePage, dyn: dynPage, eq: eqPage, sends: sendsPage, main: mainPage })[ui.page](body);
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
      const level = hbar('Salida', l => S.sel.t === 'bus' ? l.bus[i] : Math.max(...l.main));
      const what = el('p', 'note', S.sel.t === 'bus'
        ? 'Un bus junta lo que le mandan los canales y sale por su propio camino: por ejemplo, al monitor de quien canta.'
        : 'Main LR es lo que sale por la sala: la suma de los canales que tienen envío a LR.');
      body.append(level, what);
      live.add(level);
      return { enc: [null, null, null, null, null, faderEnc()] };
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
      branch.textContent = '↳ Bus Sends (salen antes del fader): ' + (E.muted(S, i) ? 'canal en Mute' : sends.join(' · ') || 'ninguno');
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
    let credit = null, feed = null, mine = null;
    if (isCh) {
      feed = el('select');
      feed.dataset.help = HELP.feed;
      const option = (value, text) => { const o = el('option', '', text); o.value = value; feed.append(o); return o; };
      option('gen', 'Generada por la mesa');
      for (const [k, l] of Object.entries(E.LOOPS)) option(k, l.label);
      mine = option('file', 'Tu archivo de audio…');
      feed.addEventListener('change', () => {
        if (feed.value === 'file') return pickFile(i);
        M.dropFile(i);
        t.feed = feed.value;
        changed();
      });
      credit = el('p', 'credit');
      wrap.append(field('Fuente', feed), credit);
      lista(feed, 'Fuente del canal');
    }
    body.append(wrap);
    return {
      paint: () => {
        swatches.forEach(([k, b]) => press(b, t.color === k));
        if (document.activeElement !== name) name.value = t.name;
        if (!isCh) return;
        const file = M.fileName(i);
        mine.textContent = file ? 'Archivo: ' + file : 'Tu archivo de audio…';
        feed.value = file ? 'file' : t.feed;
        feed.refresh();
        credit.textContent = file ? 'El archivo solo está en este navegador; al recargar vuelve la fuente generada.' : M.degraded() && t.feed !== 'gen' ? 'La grabación no se ha podido cargar: suena la fuente generada.' : E.loopOf(t.feed, M.song())?.credit || '';
      },
      enc: isCh ? [
        { k: gainEnc() },
        { k: chKnob('Lo Cut', 'lcf', E.RANGES.lowcut, 100, E.hz, c => c.lowcut.f, (c, v) => c.lowcut.f = v, { log: true }), push: E_ON.lowcut() },
        { push: E_ON.p48() },
        { push: E_ON.phase() }
      ] : [null, null, null, null, null, faderEnc()]
    };
  }
  function pickFile(i) {
    const input = $('#file');
    input.accept = 'audio/*';
    input.value = '';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return render();
      await powerOn();
      S.channels[i].feed = 'gen';
      try { await M.useFile(i, file); say(`Sonando «${file.name}» por el canal ${i + 1}.`); }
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

  // Sends: de cuatro en cuatro, como los encoders
  function sendsPage(body) {
    const i = S.sel.i, first = ui.sends * 4;
    const list = el('div', 'sends'), pick = el('div', 'row');
    const lines = S.buses.map((bus, n) => {
      const line = el('div', 'send-line'), bar = el('i');
      const track = el('span', 'send-bar'), value = el('span', 'num');
      track.append(bar);
      line.append(el('span', '', `${n + 1} ${bus.name}`), track, value);
      line.classList.toggle('focus', n >= first && n < first + 4);
      list.append(line);
      return () => {
        const v = S.channels[i].sends[n];
        bar.style.width = E.dbToPos(v) * 100 + '%';
        value.textContent = E.fmtDb(v, '');
      };
    });
    ['1-4', '5-8'].forEach((label, n) => {
      const b = btn('key', 'Bus ' + label, () => { ui.sends = n; render(); }, 'Elige qué cuatro buses mueven los encoders.');
      press(b, ui.sends === n);
      pick.append(b);
    });
    body.append(pick, list, el('p', 'note', 'Cuánto manda este canal a cada bus. Salen antes del fader: la mezcla de sala no los cambia.'));
    return {
      paint: () => lines.forEach(f => f()),
      enc: [0, 1, 2, 3].map(n => ({
        k: { ...SEND, label: 'Bus ' + (first + n + 1), get: () => S.channels[i].sends[first + n], set: v => { S.channels[i].sends[first + n] = v; } }
      }))
    };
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
      let next = S.sel.t === 'dca' ? 'Un DCA no tiene sonido propio: selecciona un canal, un bus o el Main.' : 'Enciende la mesa para ver el espectro.';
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
    const group = (label, list) => {
      const g = el('div', 'group');
      list.forEach(([name, read]) => { const c = el('div', 'm'); c.append(meter(read), el('small', '', name)); g.append(c); });
      wrap.append(el('h3', '', label), g);
    };
    group('Inputs (entrada, dBFS)', S.channels.map((c, i) => [i + 1, l => l.ch[i]]));
    group('Buses', S.buses.map((b, i) => [i + 1, l => l.bus[i]]));
    group('Main', [['L', l => l.main[0]], ['R', l => l.main[1]]]);
    page.append(wrap, el('p', 'note', 'Escala de −60 a 0 dBFS. La marca es el pico retenido y el cuadro rojo, el clip.'));
  }

  function scenesScreen(page) {
    const list = el('div', 'slots');
    if (practice) page.append(el('p', 'note', 'Estás en un ejercicio: sal de él para guardar o cargar escenas.'));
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
          store.set('escenas', all);
          say(`Guardada en la posición ${n + 1}.`);
          paint();
        }, 'Guarda la mesa tal como está en esta posición.');
        const loadB = btn('key', 'Load', () => load(slot, `Cargada «${slot.nombre}».`), 'Carga esta escena.');
        saveB.disabled = !!practice;
        loadB.disabled = !!practice || !slot;
        row.append(el('b', '', String(n + 1)), name, saveB, loadB);
        list.append(row);
      }
    };
    const actions = el('div', 'row');
    const initial = btn('key', 'Escena inicial', () => { previous = E.copy(S); replace(E.blank()); say('Mesa en la escena inicial.'); }, 'Vuelve a la escena con la que empieza la mesa.');
    const imp = btn('key', 'Importar JSON', importFile, 'Abre una escena exportada.');
    initial.disabled = imp.disabled = !!practice;
    actions.append(btn('key', 'Exportar JSON', exportFile, 'Descarga la mesa tal como está, para guardarla o entregarla.'), imp, initial);
    page.append(list, actions);
    paint();
  }
  // La posición elegida con Prev y Next, y la mesa de antes de la última carga (Undo)
  let cursor = 0, previous = null;
  const slots = () => { const s = store.get('escenas', []); return Array.isArray(s) ? s : []; };
  function sceneStep(d) {
    cursor = (cursor + d + 6) % 6;
    ui.tab = 'scenes';
    screenKey = '';
    render();
    say(`Escena ${cursor + 1}: ${slots()[cursor]?.nombre || 'vacía'}. Go la carga.`);
  }
  function sceneGo() {
    if (practice) return say('Estás en un ejercicio: sal de él para cargar escenas.');
    const slot = slots()[cursor];
    if (!slot) return say(`La posición ${cursor + 1} está vacía: guarda en ella con Save.`);
    load(slot, `Cargada «${slot.nombre}».`);
  }
  function undo() {
    if (practice || !previous) return say('No hay ninguna carga de escena que deshacer.');
    const back = previous;
    previous = null;
    replace(back);
    say('Deshecha la última carga de escena.');
  }
  function replace(state) {
    state.channels.forEach((c, i) => { if (M.fileName(i)) M.dropFile(i); });
    own = S = state;
    screenKey = '';
    changed();
  }
  function load(data, message) {
    try { const next = E.unpack(data); previous = E.copy(S); replace(next); say(message); }
    catch (err) { say(err.message); }
  }
  function exportFile() {
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(E.pack(S), null, 1)], { type: 'application/json' }));
    a.download = 'escena-mesa.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function importFile() {
    const input = $('#file');
    input.accept = '.json,application/json';
    input.value = '';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 200000) return say('El archivo es demasiado grande para ser una escena.');
      let data = null;
      try { data = JSON.parse(await file.text()); } catch { return say('El archivo no es un JSON.'); }
      load(data, `Escena «${file.name}» cargada.`);
    };
    input.click();
  }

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

  // ---------- Aprender: paso a paso y casos reales ----------
  // **negrita** del texto de los pasos, sin usar innerHTML
  const rich = (tag, cls, text) => {
    const n = el(tag, cls);
    text.split('**').forEach((part, i) => n.append(i % 2 ? el('b', '', part) : part));
    return n;
  };
  const plain = text => text.replaceAll('**', '');
  const LISTS = { unit: P.UNITS, case: P.CASES };
  const doneKey = (kind, p) => kind + ':' + p.id;
  const mark = () => {
    const key = doneKey(practice.kind, practice.p);
    if (done.has(key)) return;
    done.add(key);
    store.set('hechas', [...done]);
  };
  // Lo que cuenta de la mesa para saber si un caso ha cambiado desde que se comprobó
  const mesa = () => JSON.stringify([S.channels, S.buses, S.main]);

  // Se acuerda de por dónde va cada unidad para poder seguir donde se dejó
  const remember = () => {
    if (practice.kind !== 'unit') return;
    if (practice.finished || !practice.at) delete progress[practice.p.id];
    else progress[practice.p.id] = practice.at;
    store.set('avance', progress);
  };
  // «at»: el paso por el que se entra. La mesa queda como si se hubieran hecho los anteriores
  function openPractice(kind, p, at = 0) {
    if (!practice) store.set('estado', E.pack(own = S));
    clearTimeout(saveTimer);
    const started = P.start(p);
    practice = { kind, p, memo: started.memo, at: 0, hints: 0, verdict: null, finished: false, jumped: 0 };
    S = started.state;
    infoOpen = false;
    Object.assign(ui, { tab: 'home', page: 'overview', band: 0, sends: 0, guided: false, teacher: false, meters: 'bars', phone: matchMedia('(max-width: 600px)').matches });
    if (kind === 'unit' && at > 0 && at < p.steps.length) {
      P.skipTo(p, at, S, started.memo, ui);
      practice.at = practice.jumped = at;
    }
    remember();
    screenKey = '';
    changed();
    $('#practice').scrollTop = 0;
  }
  function closePractice() {
    practice = null;
    S = own;
    screenKey = '';
    changed();
  }
  function goTo(at) {
    practice.at = at;
    practice.finished = false;
    remember();
    Object.assign(ui, { guided: false, teacher: false });
    render();
    $('#practice').scrollTop = 0;
  }
  function next() {
    const { p, memo, at } = practice;
    memo.done[at] = true;
    if (at < p.steps.length - 1) return goTo(at + 1);
    practice.finished = true;
    mark();
    remember();
    render();
  }
  function check() {
    if (!practice) return;
    if (practice.kind === 'unit') P.stepDone(practice.p, practice.at, S, practice.memo, ui);
    else if (practice.verdict && !practice.verdict.solved && practice.verdict.at !== mesa()) practice.verdict = null;
  }
  function verifyCase() {
    practice.verdict = { ...P.verify(practice.p, S, practice.memo), at: mesa() };
    if (practice.verdict.solved) mark();
    render();
    reveal($('#practice .result'));
  }
  // Desplaza solo el panel hasta que se vea lo nuevo, sin mover la página que lo contiene
  function reveal(node) {
    if (!node) return;
    const host = $('#practice'), a = node.getBoundingClientRect(), b = host.getBoundingClientRect(), bar = 64;
    if (a.bottom > b.bottom - bar) host.scrollTop += Math.min(a.bottom - b.bottom + bar, a.top - b.top - 8);
    else if (a.top < b.top) host.scrollTop += a.top - b.top - 8;
  }
  // Pares «palabra: qué es», solos o dentro de un desplegable
  const wordList = words => {
    const list = el('dl', 'words');
    words.forEach(([term, text]) => list.append(el('dt', '', term), el('dd', '', text)));
    return list;
  };
  const glossary = (title, words) => {
    const d = el('details', 'who');
    d.append(el('summary', '', title), wordList(words));
    return d;
  };
  function lessonLink(l) {
    const b = btn('link', 'Repasar: ' + l.label, () => {
      // Dentro del escritorio se abre Apuntes; abierta sola, se va al módulo
      if (window.frameElement) {
        const a = parent.document.createElement('button');
        a.dataset.lesson = l.tema;
        a.dataset.sec = l.sec;
        parent.document.body.append(a);
        a.click();
        a.remove();
      } else location.href = `../index.html#apuntes/${l.tema}/${l.sec}`;
    });
    return b;
  }

  // La primera unidad o el primer caso sin hacer: por ahí se sigue
  const nextUp = kind => LISTS[kind].find(p => !done.has(doneKey(kind, p)));
  // El índice: dos formas de aprender y las palabras a mano
  function paintIndex(host) {
    host.append(el('h2', '', 'Aprender'));
    const tabs = el('div', 'learn-tabs');
    [['units', 'Paso a paso'], ['cases', 'Casos reales'], ['words', 'Palabras']].forEach(([id, label]) => {
      const b = btn('key', label, () => { learnTab = id; store.set('pestana', id); render(); });
      press(b, learnTab === id);
      tabs.append(b);
    });
    if (learnTab === 'words') {
      host.append(tabs, el('p', 'note', 'Las palabras de la mesa, explicadas sin rodeos.'), wordList(P.WORDS));
      return;
    }
    const units = learnTab !== 'cases', kind = units ? 'unit' : 'case';
    host.append(tabs, el('p', 'note', units
      ? 'Desde cero, una cosa cada vez. La mesa te señala dónde está cada control.'
      : 'Problemas como los de un ensayo o un concierto. Alguien te cuenta qué pasa; tú lo arreglas en la mesa y pulsas Comprobar. Si te atascas, hay pistas.'));
    if (!units) {
      const who = glossary('Antes de empezar: quién es quién', [
        ['Tú', 'Estás en la mesa y decides qué se oye y dónde.'],
        ['El escenario', 'Donde está la banda.'],
        ['La sala', 'Donde está el público. Oye los altavoces grandes (el Main).'],
        ['Los monitores', 'Altavoces del escenario para que quien toca se oiga (los Buses).'],
        ['Los auriculares', 'Solo los oyes tú (botón Solo).']
      ]);
      who.open = !P.CASES.some(c => done.has(doneKey('case', c)));
      host.append(who);
    }
    const upNext = nextUp(kind);
    const card = p => {
      const n = LISTS[kind].indexOf(p), ok = done.has(doneKey(kind, p)), li = el('li');
      const left = units && !ok ? progress[p.id] || 0 : 0;            // el paso por el que se dejó
      const b = btn('card', '', () => openPractice(kind, p, left));
      b.append(el('small', '', (units ? `${n + 1} · ${p.steps.length} pasos` : `Caso ${n + 1} · ${p.topic}`)
        + (ok ? ' · ✓ hecho' : left ? ` · vas por el paso ${left + 1}` : p === upNext ? ' · sigue por aquí' : '')),
        el('b', '', p.title), el('span', '', left ? `Sigues donde lo dejaste: ${plain(p.steps[left].text)}` : p.goal));
      b.classList.toggle('done', ok);
      b.classList.toggle('next', p === upNext || !!left);
      li.append(b);
      if (units) li.append(stepList(p, left));
      return li;
    };
    // Entrar por cualquier paso, para retomar una clase donde se dejó: la mesa queda preparada como si ya se hubieran hecho los anteriores
    const stepList = (p, left) => {
      const d = el('details', 'jump'), ol = el('ol', 'jump-list');
      d.append(el('summary', '', 'Ir a un paso'));
      p.steps.forEach((st, i) => {
        const b = btn('jump-step', '', () => openPractice('unit', p, i));
        b.append(el('i', '', String(i + 1)), el('span', '', plain(st.text)));
        b.classList.toggle('here', i === left && left > 0);
        const li = el('li');
        li.append(b);
        ol.append(li);
      });
      d.append(ol);
      d.open = jumpOpen.has(p.id);
      d.addEventListener('toggle', () => { d.open ? jumpOpen.add(p.id) : jumpOpen.delete(p.id); });
      return d;
    };
    const groups = units ? P.STAGES.map(g => [g.title, P.UNITS.filter(u => g.units.includes(u.id))]) : [['', P.CASES]];
    for (const [title, items] of groups) {
      const list = el('ol', 'cards');
      list.append(...items.map(card));
      if (title) host.append(el('h3', 'stage', title));
      host.append(list);
    }
    host.append(el('p', 'note', 'Tu mesa se guarda al entrar en un ejercicio y vuelve al salir.'));
  }
  // Lo que viene después de acabar: la siguiente unidad o el siguiente caso
  function nextButton(box) {
    const list = LISTS[practice.kind], after = list[list.indexOf(practice.p) + 1], kind = practice.kind;
    if (after) box.append(btn('btn main', 'Siguiente: ' + after.title, () => openPractice(kind, after)));
  }
  function paintUnit(host) {
    const { p, memo, at } = practice, st = p.steps[at];
    host.append(btn('link back', '‹ Índice', closePractice), el('h2', '', p.title));
    if (practice.finished) {
      const box = el('div', 'solved'), recap = el('ul', 'recap'), think = el('details', 'think');
      recap.append(...p.recap.map(t => el('li', '', t)));
      think.append(el('summary', '', 'Ver una respuesta'), el('p', '', p.think[1]));
      box.append(el('b', '', '✓ Unidad completada'), el('h3', '', 'Lo que te llevas'), recap, el('h3', '', 'Para pensar'), el('p', '', p.think[0]), think);
      nextButton(box);
      const foot = el('div', 'row');
      foot.append(btn('key', 'Repetir', () => openPractice('unit', p)), lessonLink(p.lesson));
      host.append(box, compareButton(), foot);
      return;
    }
    // Un punto por paso: se puede volver a los ya hechos
    const dots = el('div', 'dots');
    p.steps.forEach((_, i) => {
      const b = btn('dot', '', () => goTo(i));
      b.setAttribute('aria-label', 'Paso ' + (i + 1));
      b.disabled = i > 0 && !memo.done[i - 1] && i !== at;
      b.classList.toggle('ok', !!memo.done[i]);
      b.classList.toggle('now', i === at);
      dots.append(b);
    });
    const card = el('div', 'step-card');
    card.append(el('small', '', `Paso ${at + 1} de ${p.steps.length}`), rich('p', 'what', st.text), rich('p', 'why-for', st.note));
    if (practice.jumped === at) card.append(el('p', 'jump-note', 'Entras por aquí: la mesa está preparada como si ya hubieras hecho los pasos anteriores.'));
    const ok = st.info || memo.done[at];
    if (!st.info) {
      // Con el medidor dibujado debajo, repetir los picos en texto sobra
      const why = !ok && st.meter?.kind !== 'level' && st.feedback?.(S);
      card.append(ok ? el('p', 'done-mark', '✓ Hecho') : why ? el('p', 'why', why) : el('p', 'todo', 'Hazlo en la mesa: está señalado.'));
    }
    const nav = el('div', 'row');
    const back = btn('key', '‹ Anterior', () => goTo(at - 1));
    back.disabled = !at;
    const forward = btn(ok ? 'btn main' : 'key', at === p.steps.length - 1 ? 'Terminar' : 'Siguiente ›', next);
    forward.disabled = !ok;
    nav.append(back, forward);
    if (st.meter) card.append(drawMeter(P.readMeter(st.meter, S)));
    card.append(nav);
    if (!ok) card.append(btn('link', 'Saltar este paso', next));
    host.append(dots, card);
    if (changedSince()) host.append(compareButton());
    host.append(lessonLink(p.lesson));
  }
  // La ficha de un caso, de arriba abajo: quién lo cuenta, qué pasa, qué hay que conseguir, por dónde va y qué significa
  function paintCase(host) {
    const { p, verdict, hints } = practice, n = P.CASES.indexOf(p);
    const says = el('blockquote', 'says');
    says.append(el('p', '', p.says.startsWith('¡') ? p.says : `«${p.says}»`), el('small', '', p.who));
    const goals = el('ul', 'goals');
    P.goalNames(p).forEach((name, i) => {
      const state = verdict?.marks[i];
      const li = el('li', state === true ? 'ok' : state === false ? 'no' : '', name);
      if (state != null) li.setAttribute('aria-label', (state ? 'Conseguido: ' : 'Falta: ') + name);
      goals.append(li);
    });
    host.append(btn('link back', '‹ Índice', closePractice), el('small', 'kicker', `Caso ${n + 1} · ${p.topic}`), el('h2', '', p.title),
      says, el('p', 'story', p.story), el('h3', 'case-h', 'Lo que tienes que conseguir'), goals);

    if (verdict?.solved) {
      const box = el('div', 'solved result');
      box.append(el('b', '', '✓ Resuelto'), el('h3', '', 'Qué pasaba'), el('p', '', p.after[0]), el('h3', '', 'En un concierto de verdad'), el('p', '', p.after[1]));
      nextButton(box);
      host.append(box);
    } else if (verdict) host.append(el('p', 'why result', verdict.why));

    const route = el('ol', 'route');
    p.path.forEach(node => route.append(el('li', '', node)));
    const info = el('details', 'more'), head = el('summary');
    head.append(el('b', '', '+ info'), el('small', '', '¿Quieres más reto? No lo abras.'));
    info.append(head);
    if (p.meter) info.append(el('h3', 'case-h', 'Qué está pasando ahora'), drawMeter(P.readMeter(p.meter, S)));
    info.append(el('h3', 'case-h', 'Por dónde va el sonido'), route, el('h3', 'case-h', 'Palabras'), wordList(p.words));
    info.open = infoOpen;
    info.addEventListener('toggle', () => { infoOpen = info.open; });
    host.append(info);
    p.hints.slice(0, hints).forEach((h, i) => host.append(el('p', 'hint', `Pista ${i + 1}. ${h}`)));

    if (changedSince()) host.append(compareButton());
    const foot = el('div', 'row');
    foot.append(btn('key', 'Repetir', () => openPractice('case', p), 'Vuelve a empezar el caso.'), lessonLink(p.lesson));
    host.append(foot);
    if (!verdict?.solved) {
      // Siempre a mano, aunque la ficha sea larga
      const actions = el('div', 'row case-actions');
      const hint = btn('key', hints < p.hints.length ? `Pedir pista (${hints + 1} de ${p.hints.length})` : 'No hay más pistas', () => {
        practice.hints++;
        render();
        reveal($$('#practice .hint').pop());
      });
      hint.disabled = hints >= p.hints.length;
      actions.append(btn('btn main', 'Comprobar', verifyCase), hint);
      host.append(actions);
    }
  }
  // ¿Se ha tocado algo que suene desde que empezó el ejercicio?
  const sound = s => JSON.stringify([s.channels, s.buses, s.main]);
  const changedSince = () => !!practice && sound(practice.memo.start) !== sound(S);
  // El dibujo que toca ahora, si el paso o el caso tienen uno
  function currentMeter() {
    const m = practice && (practice.kind === 'unit' ? !practice.finished && practice.p.steps[practice.at].meter : practice.p.meter);
    return m ? P.readMeter(m, S) : null;
  }
  // Mientras se mantiene pulsado suena la mesa del principio; al soltar, la tuya. No cambia nada
  function compareButton() {
    const b = btn('key compare', 'Mantén pulsado: oír como estaba', () => {}, 'Comparar: mientras lo mantienes pulsado suena la mesa como estaba al empezar. Tus ajustes no se tocan.');
    let on = false;
    const hear = old => {
      if (old === on || !practice) return;
      on = old;
      b.classList.toggle('on', old);
      b.textContent = old ? 'Sonando como estaba…' : 'Mantén pulsado: oír como estaba';
      M.sync(old ? practice.memo.start : S);
    };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (!M.on()) powerOn().then(powerLabel); hear(true); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(t, () => hear(false));
    for (const t of ['keydown', 'keyup']) b.addEventListener(t, e => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) hear(t === 'keydown');
    });
    return b;
  }
  // El dibujo en vivo: una escala con la zona buena y dónde estás, o la curva del compresor
  function drawMeter(m) {
    const box = el('figure', 'gauge tone-' + m.tone), pct = v => E.clamp((v - m.min) / (m.max - m.min) * 100, 0, 100) + '%';
    const at = (cls, v, text) => { const n = el('span', cls, text); n.style.left = pct(v); return n; };
    const zone = ([a, b], cls) => { const n = el('i', cls); n.style.left = pct(a); n.style.width = `calc(${pct(b)} - ${pct(a)})`; return n; };
    if (m.kind === 'comp') {
      const x = v => (v - m.min) / (m.max - m.min) * 200, y = v => 100 - (E.clamp(v, m.min, m.max) - m.min) / (m.max - m.min) * 100;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 200 100');
      svg.setAttribute('aria-hidden', 'true');
      const line = (cls, points) => {
        const n = document.createElementNS(svg.namespaceURI, 'polyline');
        n.setAttribute('class', cls);
        n.setAttribute('points', points.map(([a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(' '));
        svg.append(n);
      };
      line('same', [[m.min, m.min], [m.max, m.max]]);
      if (m.on) line('thr', [[m.thr, m.min], [m.thr, m.max]]);
      line('curve', [m.min, m.on ? m.thr : 0, m.max].map(v => [v, P.compOut(m, v)]));
      if (m.peak !== null) {
        const dot = document.createElementNS(svg.namespaceURI, 'circle');
        dot.setAttribute('cx', x(m.peak));
        dot.setAttribute('cy', y(P.compOut(m, m.peak)));
        dot.setAttribute('r', 4);
        svg.append(dot);
      }
      box.append(svg, el('div', 'axis', 'Hacia la derecha, lo que entra; hacia arriba, lo que sale'));
    } else {
      const bar = el('div', 'scale');
      if (m.kind === 'level') {
        bar.append(zone([-18, -12], 'good'), zone([0, m.max], 'clip'));
        if (m.peak !== null) bar.append(at('you', m.peak));
      } else if (m.kind === 'ring') {
        bar.append(zone([m.min, -3], 'good'), zone([0, m.max], 'clip'));
        if (m.worst !== null) bar.append(at('you', m.worst));
      } else bar.append(zone(m.zone, 'good'), at('ref', m.bleed), at('ref', m.hit), at('you', m.thr));
      const labels = el('div', 'scale-labels');
      if (m.kind === 'level') labels.append(at('', -18, '−18'), at('', -12, '−12'), at('', 0, '0'));
      else if (m.kind === 'ring') labels.append(at('', -3, 'margen'), at('', 0, 'pita'));
      else labels.append(at('', m.bleed, 'la caja'), at('', m.hit, 'el bombo'));
      box.append(bar, labels);
    }
    const value = m.kind === 'level' ? (m.peak === null ? '' : `Picos en ${E.fmtDb(m.peak, ' dBFS')}. `)
      : m.kind === 'gate' ? `Umbral en ${E.fmtDb(m.thr)}. ` : m.kind === 'ring' && m.worst !== null ? `Lo que da la vuelta, en ${E.fmtDb(m.worst)}: a partir de 0 dB, pita. ` : '';
    box.append(el('figcaption', '', value + m.text + '.'));
    return box;
  }

  let practiceKey = '';
  function paintPractice() {
    const host = $('#practice'), now = practice;
    const st = now?.kind === 'unit' ? now.p.steps[now.at] : null;
    const key = JSON.stringify([now?.kind, now?.p.id, now?.at, now?.memo.done, now?.hints, now?.verdict?.why, now?.verdict?.solved, now?.verdict?.marks,
      now?.finished, st?.feedback?.(S), done.size, learnTab, currentMeter(), changedSince()]);
    if (key !== practiceKey) {
      practiceKey = key;
      const top = host.scrollTop;
      host.textContent = '';
      if (!now) paintIndex(host);
      else (now.kind === 'unit' ? paintUnit : paintCase)(host);
      host.scrollTop = top;
    }
    paintTask();
  }
  // Con el panel fuera de la vista (móvil, o cerrado), lo que toca hacer va en una franja sobre la ayuda
  let taskKey = '';
  function paintTask() {
    const host = $('#task'), show = !!practice && !$('#practice').offsetWidth;
    host.hidden = !show;
    if (!show) { taskKey = ''; return; }
    const { kind, p, at, memo, verdict, finished } = practice;
    const st = kind === 'unit' ? p.steps[at] : null, ok = st && (st.info || memo.done[at]);
    const text = kind === 'unit'
      ? (finished ? '✓ Unidad completada' : `${at + 1}/${p.steps.length} · ${ok && !st.info ? '✓ ' : ''}${plain(st.text)}`)
      : (verdict ? (verdict.solved ? '✓ Resuelto' : verdict.why) : `${p.title}. ${p.goal}`);
    const meter = kind === 'unit' ? currentMeter() : null;
    const key = [kind, p.id, at, ok, finished, text, JSON.stringify(meter)].join('|');
    if (key === taskKey) return;
    taskKey = key;
    host.textContent = '';
    host.append(el('p', '', text));
    if (meter) host.append(drawMeter(meter));
    if (kind === 'unit' && ok && !finished) host.append(btn('btn main', 'Siguiente', next));
    if (kind === 'case' && !verdict?.solved) host.append(btn('btn main', 'Comprobar', verifyCase));
    host.append(btn('key', 'Ver', () => narrow.matches ? showZone('practice') : setPractice(true)));
  }

  // ---------- Ventanas de texto ----------
  function dialog(title, ...content) {
    const d = $('#dlg');
    d.textContent = '';
    d.append(el('h2', '', title), ...content, btn('btn', 'Cerrar', () => d.close()));
    d.showModal();
  }
  function teacher() {
    const text = E.describe(S);
    const copy = btn('btn', 'Copiar', async () => {
      try { await navigator.clipboard.writeText(text); copy.textContent = 'Copiado'; }
      catch { copy.textContent = 'No se ha podido copiar'; }
    });
    ui.teacher = true;
    dialog('Modo profe: la escena en texto', el('pre', '', text), copy);
    render();
  }
  const DIFFERENCES = [
    'Llega hasta 16 canales de entrada y 8 buses; la X32 Compact tiene 32 canales y 16 buses.',
    'Todos los envíos a bus salen antes del fader (pre-fader). En la real se elige el punto de toma de los envíos.',
    'Los buses y el Main no tienen EQ ni dinámica, y no hay bus Mono (su mando Level del Channel Strip no está).',
    'EQ sin el modo VEQ. Low Cut con una sola pendiente, 12 dB por octava.',
    'La puerta no tiene modos Expander ni Ducker ni filtro de sidechain; el compresor no tiene Expander, knee, mix, auto ni RMS/Peak.',
    'El medidor de cada canal está junto al fader; en la real es una columna de pilotos entre Select y Solo.',
    'En la pantalla, los seis encoders se arrastran y el botón de debajo hace de pulsación del encoder.',
    'Sin 48V no llegan los aéreos, el bajo ni el ambiente; quitarlo o ponerlo no hace ningún golpe.',
    'El acople es una simulación sencilla: un solo camino de un bus a un micro, con dos frecuencias de refuerzo fijas. Una sala real tiene muchas, y cambian si te mueves.',
    'El Solo de canal es siempre PFL y el de bus, después de su fader. No hay Talkback, Dim, USB, Assign ni Link.',
    'Hay 8 DCA y 6 Mute Groups, pero los DCA no tienen Solo y los grupos se asignan desde el Home de cada canal (en la real, con View y Select). No hay faders motorizados, inserts, delay, efectos, matrices ni ruteo (algunos llegan en otras fases).',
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
  function showZone(zone) {
    document.body.dataset.zone = zone;
    $$('.zones button').forEach(b => press(b, b.dataset.zone === zone));
    if (narrow.matches) render();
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
    check();
    layerButtons.forEach(f => f());
    stripRefresh.forEach(f => f());
    stripKnobs.forEach(k => k.refresh());
    stripToggles.forEach(f => f());
    const sel = $('#strip .sel-name');
    sel.textContent = selCh() ? `Editando: ${selLabel()} · ${selStrip().name}` : `${selLabel()} seleccionado. El Channel Strip solo edita canales`;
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
    paintPractice();
    paintLooks();
    hooks.forEach(f => f());
  }
  // Señala en la mesa dónde está lo que pide el paso (o la última pista de un caso)
  function paintLooks() {
    $$('.look').forEach(n => n.classList.remove('look'));
    if (!practice) return;
    const { kind, p, at, memo, hints, verdict, finished } = practice;
    let keys = [];
    if (kind === 'unit') {
      if (!finished && (p.steps[at].info || !memo.done[at])) keys = p.steps[at].look || [];
    } else if (hints >= p.hints.length && !verdict?.solved) keys = p.look;
    for (const entry of keys) {
      // «a|b»: el primero que exista; así un mando de la pantalla cae en su View si la página no está abierta
      let found = [], key = '';
      for (key of entry.split('|')) {
        found = $$(`[data-at="${key}"]`);
        if (found.length) break;
      }
      // Si el canal está en otra capa, se señala el botón de la capa
      const m = !found.length && key.match(/^(?:sel|solo|fader)-(ch|bus|dca)-(\d+)$/);
      if (m) found = $$(`[data-at="${m[1] === 'ch' ? 'layer-in-' + Math.floor(m[2] / 8) : 'layer-grp-' + m[1]}"]`);
      for (const n of found) {
        n.classList.add('look');
        // En una pantalla pequeña puede estar en otra zona: se señala también su botón
        if (narrow.matches && !n.offsetParent) {
          const zone = n.closest('.channel') ? 'strip' : n.closest('.screen') ? 'screen' : n.closest('.surface') ? 'faders' : '';
          if (zone) $(`.zones button[data-zone="${zone}"]`).classList.add('look');
        }
      }
    }
  }

  const hooks = [];
  let lastLevels = null, lastTime = 0;
  // El crédito de arriba dice la verdad: si la grabación no ha cargado, el audio lo genera la mesa
  const disclaimer = document.querySelector('.disclaimer');
  const creditBase = disclaimer.textContent.replace(/ · Audio:.*$/, '');
  let creditShown = '';
  function creditLine() {
    const now = creditBase + (M.degraded() ? ' · Audio: generado por la mesa (no se ha podido cargar la grabación)' : ' · Audio: TELEFUNKEN Elektroakustik');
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

  // ---------- Bienvenida: por dónde empezar. El mismo clic enciende el sonido ----------
  function welcome() {
    const box = $('#welcome'), pending = P.UNITS.find(u => progress[u.id] > 0 && !done.has(doneKey('unit', u)));
    const unit = pending || nextUp('unit'), left = pending ? progress[pending.id] : 0, started = done.size > 0 || !!pending;
    const go = after => () => {
      box.hidden = true;
      powerOn().then(powerLabel);
      after();
    };
    const open = tab => {
      learnTab = tab;
      store.set('pestana', tab);
      setPractice(true);
      if (narrow.matches) showZone('practice');
    };
    const choice = (cls, title, text, after) => {
      const b = btn('choice ' + cls, '', go(after));
      b.append(el('b', '', title), el('span', '', text));
      return b;
    };
    const card = el('div', 'welcome-card');
    card.append(el('h2', '', started ? '¿Por dónde sigues?' : '¿Por dónde empiezas?'),
      el('p', '', 'Dentro de la mesa hay una banda tocando. Ponte los auriculares o sube un poco el volumen.'),
      choice('first', started && unit ? 'Seguir: ' + unit.title : 'Empezar desde cero',
        left ? `Vas por el paso ${left + 1} de ${unit.steps.length}. Sigues donde lo dejaste.`
          : unit ? `Paso a paso, una cosa cada vez: ${unit.goal.toLowerCase().replace(/\.$/, '')}.` : 'Repasa cualquier unidad del paso a paso.',
        () => { open('units'); if (unit) openPractice('unit', unit, left); }),
      choice('', 'Resolver un caso real', 'Alguien te cuenta qué falla y tú lo arreglas en la mesa.', () => open('cases')),
      choice('', 'Tocar a mi aire', 'La mesa entera, sin guion.', () => {}));
    box.textContent = '';
    box.append(card);
    box.hidden = false;
    card.querySelector('.choice').focus({ preventScroll: true });
  }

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
    if (narrow.matches) return showZone('practice');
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
  setPractice(wide.matches);
  welcome();
  requestAnimationFrame(frame);
})();
