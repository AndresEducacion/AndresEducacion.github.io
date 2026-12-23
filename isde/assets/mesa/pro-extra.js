// Lo que hacen las teclas y mandos de la mesa a escala que la mesa normal no tiene: Monitor y Talkback, Mono Bus,
// DAW Remote, capas de la pantalla, escenas, Assign y el pendrive. pro.js los coloca; este archivo va detrás.
(() => {
  const A = window.Mesa, M = window.Motor, E = window.Estado, { at, art } = window.Panel;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const S = () => A.state;
  const key = ctl => $(`.art [data-ctl="${ctl}"]`);
  const on = (ctl, fn) => key(ctl).addEventListener('click', fn);
  const light = (ctl, v) => key(ctl).setAttribute('aria-pressed', String(!!v));
  const button = (cls, text, fn, help) => {
    const b = el('button', cls, text);
    b.type = 'button';
    if (help) b.dataset.help = help;
    b.addEventListener('click', fn);
    return b;
  };
  const title = text => {
    const p = el('p', 'title', text);
    p.style.setProperty('--c', 'var(--signal)');
    return p;
  };

  // ---------- Monitor y Talkback ----------
  // No forman parte de la escena: son de quien está en la mesa
  const mon = {
    level: 0, dim: false, dimBy: -20, talkLevel: 0, a: false, b: false,
    toA: { buses: Array.from({ length: E.NBUS }, (_, i) => i < 5), main: false },
    toB: { buses: Array(E.NBUS).fill(false), main: true }
  };
  const lin = db => db <= E.OFF ? 0 : Math.pow(10, db / 20);
  function applyMonitor() {
    const talking = mon.a || mon.b, to = [mon.a && mon.toA, mon.b && mon.toB].filter(Boolean);
    M.monitor(lin(mon.level) * lin(mon.dim || talking ? mon.dimBy : 0));   // al hablar, el monitor se baja solo
    M.talk({ on: talking, level: mon.talkLevel, buses: Array.from({ length: E.NBUS }, (_, i) => to.some(d => d.buses[i])), main: to.some(d => d.main) });
  }
  const where = d => [d.main ? 'la sala' : '', d.buses.some(Boolean) ? 'los buses ' + d.buses.map((v, i) => v ? i + 1 : 0).filter(Boolean).join(', ') : ''].filter(Boolean).join(' y ') || 'ningún sitio';
  function talk(k) {
    mon[k] = !mon[k];
    applyMonitor();
    if (mon[k]) A.say(M.on() ? `Talkback ${k.toUpperCase()}: hablando a ${where(k === 'a' ? mon.toA : mon.toB)}.` : 'Enciende la mesa para que se oiga el Talkback.');
    A.render();
  }
  function dim() {
    mon.dim = !mon.dim;
    applyMonitor();
    if (mon.dim) A.say(`Dim: lo que escuchas con Solo baja ${-mon.dimBy} dB. La sala no cambia.`);
    A.render();
  }
  on('talk-a', () => talk('a'));
  on('talk-b', () => talk('b'));
  on('dim', dim);
  on('view-monitor', () => A.show('monitor'));

  // Los tres encoders que no están en el Channel Strip de la mesa normal
  const knob = (spec, x, y, text) => {
    const k = A.knob(spec);
    k.querySelector('.lbl').textContent = text;
    k.removeAttribute('title');
    art.appendChild(at(k, x, y + 4, 40, 40));
    A.onRender(() => k.refresh());
  };
  const level = (label, help, name, x) => knob({ label, help, min: E.OFF, max: 10, taper: true, def: 0, fmt: v => E.fmtDb(v),
    get: () => mon[name], set: v => { mon[name] = v; applyMonitor(); } }, x, 212, label.toUpperCase());
  level('Talk Level', 'Talk Level: cuánto se oye tu voz por el Talkback.', 'talkLevel', 283);
  level('Monitor Level', 'Monitor Level: el volumen de los altavoces de control, lo que escuchas con Solo. La sala no cambia.', 'level', 350);
  knob({ label: 'Level', help: 'Level: cuánto se manda el canal elegido al bus Mono/Center, si Mono Bus está puesto.', min: E.OFF, max: 10, taper: true, def: 0, fmt: v => E.fmtDb(v),
    get: () => A.selCh()?.mlevel ?? null, set: v => { const c = A.selCh(); if (c) c.mlevel = v; } }, 484, 283, 'LEVEL');

  A.screen('monitor', page => {
    const info = el('p', 'note'), paints = [];
    const cuts = el('div', 'choices');
    cuts.append(el('span', 'note', 'Dim atenúa'));
    [-10, -20, -40].forEach(db => {
      const b = button('key', db + ' dB', () => { mon.dimBy = db; applyMonitor(); A.render(); }, `Con Dim puesto, el monitor baja ${-db} dB.`);
      paints.push(() => b.setAttribute('aria-pressed', String(mon.dimBy === db)));
      cuts.append(b);
    });
    const targets = (name, to) => {
      const row = el('div', 'talk-row');
      row.append(el('span', '', name));
      [...to.buses.keys(), 'main'].forEach(i => {
        const b = button('grp', i === 'main' ? 'sala' : String(i + 1), () => {
          if (i === 'main') to.main = !to.main; else to.buses[i] = !to.buses[i];
          applyMonitor();
          A.render();
        }, `${name}: habla o no ${i === 'main' ? 'por la sala' : 'por el bus ' + (i + 1)}.`);
        paints.push(() => b.setAttribute('aria-pressed', String(i === 'main' ? to.main : to.buses[i])));
        row.append(b);
      });
      return row;
    };
    page.append(title('Monitor y Talkback'), info, cuts, targets('talk a', mon.toA), targets('talk b', mon.toB),
      el('p', 'note', 'A qué buses (1 a 16) o a la sala habla cada botón. Mientras hablas, el monitor baja solo.'));
    return {
      paint: () => {
        info.textContent = `Monitor ${E.fmtDb(mon.level)}${mon.dim ? ' · DIM' : ''} · Escuchas ${E.anySolo(S()) ? 'el Solo' : 'la sala'}`;
        paints.forEach(f => f());
      }
    };
  });

  // ---------- Mono Bus ----------
  on('mono', () => {
    const c = A.selCh();
    if (!c) return A.say('Selecciona primero un canal.');
    c.mono = !c.mono;
    A.changed();
    if (c.mono) A.say(`${c.name} va también al altavoz central (M/C), con el nivel del mando Level.`);
  });

  // ---------- DAW Remote ----------
  let before = 'bus';
  on('daw', () => {
    const s = S();
    if (s.layerR === 'daw') { s.layerR = before; A.ui.tab = 'home'; }
    else { before = s.layerR; s.layerR = 'daw'; A.ui.tab = 'daw'; }
    A.changed();
  });
  A.screen('daw', page => {
    page.append(title('DAW Remote'),
      el('p', 'note', 'Los faders de la derecha controlan las pistas de un programa de grabación conectado por USB o Firewire.'),
      el('p', 'note', 'Aquí no hay ningún programa: se mueven, pero la mezcla no cambia. Pulsa DAW Remote otra vez para volver.'));
    return {};
  });
  // Si se elige otra capa con sus botones, la pantalla deja la página del DAW
  A.onRender(() => { if (A.ui.tab === 'daw' && S().layerR !== 'daw') A.show('home'); });

  // ---------- Capas de la pantalla ----------
  function layer(dir) {
    const ui = A.ui;
    if (ui.tab === 'home' && ui.page === 'eq' && A.selCh()) ui.band = E.clamp(ui.band + dir, 0, 3);
    else if (ui.tab === 'home' && ui.page === 'sends') ui.sends = E.clamp(ui.sends + dir, 0, E.NBUS / 4 - 1);
    else if (ui.tab === 'effects') ui.fx = E.clamp(ui.fx + dir, 0, E.NFX - 1);
    else if (ui.tab === 'routing') ui.bank = E.clamp(ui.bank + dir, 0, E.NCH / 8 - 1);
    else if (ui.tab === 'meters') ui.meters = ui.meters === 'bars' ? 'rta' : 'bars';
    else return A.say('Layer pasa de capa donde las hay: las bandas de la EQ, los bloques de Sends y de Routing, los efectos y las vistas de Meters.');
    A.render();
  }
  on('layer-up', () => layer(1));
  on('layer-down', () => layer(-1));

  // ---------- Escenas ----------
  on('undo', () => A.undo());
  on('go', () => A.sceneGo());
  on('prev', () => A.sceneStep(-1));
  on('next', () => A.sceneStep(1));

  // ---------- Assign ----------
  const strip = (kind, i, prop, word) => ({
    label: () => `${word} ${kind === 'channels' ? 'canal' : 'bus'} ${i + 1} · ${S()[kind][i].name}`,
    run: () => { const c = S()[kind][i]; c[prop] = !c[prop]; A.changed(); },
    lit: () => S()[kind][i][prop]
  });
  const ACTIONS = new Map([
    ['', { label: () => 'Sin asignar' }],
    ['talka', { label: () => 'Talkback A', run: () => talk('a'), lit: () => mon.a }],
    ['talkb', { label: () => 'Talkback B', run: () => talk('b'), lit: () => mon.b }],
    ['dim', { label: () => 'Dim', run: dim, lit: () => mon.dim }],
    ['rta', { label: () => 'Ver el RTA', run: () => { A.ui.meters = 'rta'; A.show('meters'); }, lit: () => A.ui.tab === 'meters' && A.ui.meters === 'rta' }]
  ]);
  for (let i = 0; i < E.NMG; i++) ACTIONS.set('mg' + i, { label: () => `Mute Group ${i + 1}`, run: () => { S().mg[i].on = !S().mg[i].on; A.changed(); }, lit: () => S().mg[i].on });
  for (let i = 0; i < E.NBUS; i++) {
    const here = () => S().sof && S().sel.t === 'bus' && S().sel.i === i;
    ACTIONS.set('sof' + i, {
      label: () => `Sends on Fader al bus ${i + 1}`,
      run: () => {
        if (here()) S().sof = false;
        else {
          S().sel = { t: 'bus', i };
          S().sof = true;
          if (!['overview', 'config'].includes(A.ui.page)) A.ui.page = 'overview';
        }
        A.changed();
      },
      lit: here
    });
  }
  for (let i = 0; i < E.NCH; i++) ACTIONS.set('mute' + i, strip('channels', i, 'mute', 'Mute'));
  for (let i = 0; i < E.NCH; i++) ACTIONS.set('solo' + i, strip('channels', i, 'solo', 'Solo'));

  let assign = ['talka', 'dim', 'mg0', 'rta', '', '', '', ''];
  try {
    const saved = JSON.parse(localStorage.getItem('isde-mesa-assign'));
    if (Array.isArray(saved)) assign = assign.map((_, n) => ACTIONS.has(saved[n]) ? saved[n] : '');
  } catch {}
  assign.forEach((_, n) => on('assign' + n, () => {
    const action = ACTIONS.get(assign[n]);
    if (action.run) return action.run();
    A.show('assign');
    A.say(`Assign ${n + 1} está sin asignar: elige aquí qué hace.`);
  }));
  on('view-assign', () => A.show('assign'));
  A.screen('assign', page => {
    const grid = el('div', 'assigns');
    page.append(title('Assign: qué hace cada botón'), grid);
    assign.forEach((value, n) => {
      const row = el('label'), select = el('select');
      for (const [id, action] of ACTIONS) select.append(new Option(action.label(), id));
      select.value = value;
      select.addEventListener('change', () => {
        assign[n] = select.value;
        try { localStorage.setItem('isde-mesa-assign', JSON.stringify(assign)); } catch {}
        A.render();
      });
      row.append(el('b', '', String(n + 1)), select);
      grid.append(row);
      A.lista(select, 'Qué hace el botón ' + (n + 1));
    });
    return {};
  });

  // ---------- El pendrive: graba la mezcla de sala y la reproduce ----------
  let stop = null, take = '', player = null;
  async function record() {
    if (stop) {
      const end = stop;
      stop = null;
      take = await end();
      A.say('Grabación terminada. Play la reproduce.');
    } else {
      if (player) play();
      stop = M.record();
      if (!stop) A.say('Enciende la mesa para grabar.');
    }
    A.render();
  }
  function play() {
    if (player) {
      player.pause();
      player = null;
      M.resume();
    } else if (take) {
      const sounding = M.on();
      M.pause();                       // para oír solo la grabación
      player = new Audio(take);
      player.addEventListener('ended', () => { player = null; if (sounding) M.resume(); A.render(); });
      player.play();
    }
    A.render();
  }
  on('view-usb', () => A.show('usb'));
  A.screen('usb', page => {
    const info = el('p', 'note'), row = el('div', 'choices');
    const rec = button('key red', '', record, 'Graba lo que sale por la sala. Púlsalo otra vez para parar.');
    const listen = button('key', '', play, 'Reproduce la última grabación; la mesa se calla mientras tanto.');
    row.append(rec, listen);
    page.append(title('USB · Grabadora'), info, row,
      el('p', 'note', 'Graba la mezcla de sala (Main y M/C), no los monitores. Se guarda solo mientras la página está abierta.'));
    return {
      paint: () => {
        rec.textContent = stop ? '■ Parar' : '● Grabar';
        rec.setAttribute('aria-pressed', String(!!stop));
        listen.textContent = player ? '■ Parar' : '▶ Play';
        listen.setAttribute('aria-pressed', String(!!player));
        listen.disabled = !take && !player;
        info.textContent = stop ? 'Grabando…' : take ? 'Hay una grabación lista.' : 'Todavía no hay ninguna grabación.';
      }
    };
  });

  // ---------- Los pilotos de estas teclas ----------
  A.onRender(() => {
    light('talk-a', mon.a);
    light('talk-b', mon.b);
    light('dim', mon.dim);
    light('mono', A.selCh()?.mono);
    light('daw', S().layerR === 'daw');
    assign.forEach((id, n) => light('assign' + n, ACTIONS.get(id).lit?.()));
    $('.art .dot-led').classList.toggle('on', !!stop);
  });
  A.render();
})();
