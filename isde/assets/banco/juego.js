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

  // En vertical, lo que se ajusta va en un panel fijo abajo (dock) y no en el lienzo
  const dock = $('#dock');
  const areas = [world, dock];
  const port = p => `<button type="button" class="port" data-p="${p}" data-type="${M.PORTS[p][0]}" style="--c:var(--${M.PORTS[p][0]})"></button>`;
  const io = p => `<div class="io ${M.PORTS[p][1] ? 'out' : 'in'}">${port(p)}<span>${M.PORTS[p][4]}</span></div>`;
  const knob = (n, k, label) => `<div class="knob" role="slider" tabindex="0" data-ch="${n}" data-k="${k}" aria-label="${label}" aria-valuemin="0" aria-valuemax="10"><i></i><b></b></div>`;
  const power = k => `<button type="button" class="power" data-power="${k}"></button>`;
  const view = id => `<canvas data-view="${id}" width="340" height="104" aria-hidden="true"></canvas>`;
  const speakerView = id => `<canvas data-view="${id}" width="340" height="152" aria-hidden="true"></canvas><div class="chips" data-chips="${id}"></div>`;
  // Los envíos de cada canal: uno por salida AUX
  const sends = () => M.AUX.slice(0, S.aux).map(a => a.send);

  const strip = (key, name, label, steps) => `<div class="flt" data-row="${key}"><button type="button" class="ft" data-f="${key}">${label}</button><output data-out="${name}"></output>
    <input type="range" min="0" max="${steps.length - 1}" data-f="${name}" aria-label="Frecuencia del ${label.toLowerCase()}"></div>`;

  // Los mandos del ecualizador, de la puerta y del compresor: la última letra dice cuál de su lista
  const STEPS = key => ({ eq: M.EQ, ga: M.GATE, co: M.COMP })[key.slice(0, 2)][key[2]];
  const eqStrip = (key, label) => `<div class="flt eq" data-row="${key}"><span>${label}</span><output data-out="${key}"></output>
    <input type="range" class="${key === 'eqg' ? 'mid' : ''}" min="0" max="${STEPS(key).length - 1}" data-f="${key}" aria-label="${label} de${{ eq: ' la banda', ga: ' la puerta', co: 'l compresor' }[key.slice(0, 2)]}"></div>`;
  const EQOUT = { f: M.hz, g: g => `${g > 0 ? '+' : g < 0 ? '−' : ''}${Math.abs(g)} dB`, q: q => 'Q ' + String(q).replace('.', ',') };

  const GATEOUT = { t: t => t === M.GATE.t[0] ? 'apagada' : `${t < 0 ? '−' : ''}${Math.abs(t)} dB`, r: r => r < 1000 ? r + ' ms' : `${String(r / 1000).replace('.', ',')} s` };

  const COMPOUT = { t: t => `${t < 0 ? '−' : ''}${Math.abs(t)} dB`, r: r => String(r).replace('.', ',') + ':1', m: m => `${m ? '+' : ''}${m} dB` };

  // Lo que lleva dentro cada tipo de aparato
  const outs = id => Object.entries(M.typeOf(id).ports).map(([k, p]) => [id + '.' + k, p[1]]);
  const BODY = {
    dinamico: id => view(id + '.o') + io(id + '.o'),
    di: id => io(id + '.i') + view(id + '.o') + io(id + '.o'),
    mesa: () => `<div class="row cap"><span></span><span>Ganancia</span><span></span><span></span><span>Fader</span>${sends().map((k, i) => `<span>${S.aux > 1 ? 'Mon ' + (i + 1) : 'Monitor'}</span>`).join('')}</div>` +
      M.channels(S).map(n => {
        const k = n.slice(2);
        return `<div class="row">${port(n + '.i')}<span class="n">${k}</span>${knob(n, 'gain', 'Ganancia del canal ' + k)}
          <button type="button" class="tog p48" data-ch="${n}" data-t="p48" aria-label="Phantom del canal ${k}">48V</button>
          <button type="button" class="tog mute" data-ch="${n}" data-t="mute" aria-label="Silenciar canal ${k}">Mute</button>
          <div class="strip"><div class="meter" data-meter="${n}"></div><input type="range" min="0" max="10" data-ch="${n}" data-k="fader" aria-label="Fader del canal ${k}"></div>
          ${sends().map((s, i) => knob(n, s, `Envío a monitor ${S.aux > 1 ? i + 1 + ' ' : ''}del canal ${k}`)).join('')}</div>`;
      }).join('') +
      `<div class="master"><span>General</span><div class="strip"><div class="meter" data-meter="main"></div><input type="range" min="0" max="10" data-main aria-label="Fader general"></div></div>` +
      io('main.o') + M.AUX.slice(0, S.aux).map(a => io(a.out)).join(''),
    panel: () => `<div class="pick chs">${M.channels(S).map(n => `<button type="button" class="ft" data-sel="${n}"></button>`).join('')}</div>
      <canvas data-eq width="640" height="150" aria-hidden="true"></canvas>
      ${strip('hpf', 'hfreq', 'Corta graves', M.HPF)}${strip('lpf', 'lfreq', 'Corta agudos', M.LPF)}
      ${eqStrip('eqf', 'Frecuencia')}${eqStrip('eqg', 'Nivel')}${eqStrip('eqq', 'Anchura')}
      ${eqStrip('gat', 'Umbral')}${eqStrip('gar', 'Cierre')}
      ${eqStrip('cot', 'Umbral')}${eqStrip('cor', 'Ratio')}${eqStrip('com', 'Salida')}
      <div class="pick"><button type="button" class="ft" data-f="slope"></button><button type="button" class="ft" data-f="solo">Oír solo este canal</button><button type="button" class="ft" data-f="cmp"></button></div>`,
    etapa: id => outs(id).map(([p, out], i, all) => (out && !all[i - 1][1] ? view(p) : '') + io(p)).join(''),
    activo: id => io(id + '.i') + speakerView(id)
  };
  BODY.condensador = BODY.instrumento = BODY.dinamico;
  BODY.pasivo = BODY.activo;

  let li = 0, L, pi = 0, P, S, v, sel = null, drag = null, won = false, started = false, popCable = null;
  // Mientras se pasa de una parte a otra
  let between = false, later = 0;
  // Oyendo sin filtros para comparar, o un canal suelto como con auriculares: la sala no se entera
  let compare = false, solo = false;
  // La última pista: de qué problema era y por qué escalón va. En el tercero se señala el mando
  let clue = { key: '', step: -1, look: '' };
  let was = { howl: false, silent: false, clip: false };
  // El registro del intento y, de la parte en curso, qué se ha fallado y qué mandos se han movido
  let T, failed, touched;
  const cam = { x: 0, y: 0, z: 1 };
  const nodes = {}, paths = new Map();

  const say = t => { if (t) $('#say').textContent = t; };
  // La canción la dice cada nivel
  const songOf = i => Au.SONGS.findIndex(s => s.slug === M.LEVELS[i].song);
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
    if (!why && kind === 'entrada' && S.power[M.nodeOf(c.b)]) return;
    record(kind, why);
  }
  // Lo que solo se puede dar por bueno al acabar la parte
  function closePart() {
    if (P.keep && !failed.has('directo')) record('directo');
    if (touched.has('gain') && !failed.has('ganancia') && !was.clip) record('ganancia');
    if (M.has(S, 'activo').length && (touched.has('gain') || touched.has('send')) && !failed.has('acople')) record('acople');
    for (const k of ['filtro', 'eq', 'puerta', 'compresor']) if (touched.has(k) && !P.free && !failed.has(k)) record(k);
  }

  // ---------- Panel de filtros y guía del tutorial ----------
  const ART = M.ART;
  const hz = M.hz;
  const REST = { hpf: 100, lpf: 8000 };   // dónde arranca cada filtro al encenderlo
  // El mando que toca en las partes de tutorial, o el que señala la última pista
  function mark() {
    $$('.coach').forEach(e => e.classList.remove('coach'));
    if (won) return;
    const c = typeof P.coach === 'function' ? P.coach(S) : P.coach;
    for (const look of [c, clue.step === 2 && clue.look]) if (look) areas.forEach(a => $$(look, a).forEach(e => e.classList.add('coach')));
  }
  const usesEq = () => !!P.fx?.some(k => k.startsWith('eq'));
  const usesGate = () => !!P.fx?.some(k => k.startsWith('ga'));
  const usesComp = () => !!P.fx?.some(k => k.startsWith('co'));
  // Solo los mandos que ya se han presentado
  function showFilters() {
    const box = nodes.fil;
    if (!box) return;
    const has = k => !!P.fx?.includes(k), kind = usesComp() ? 3 : usesGate() ? 2 : usesEq() ? 1 : 0;
    $('h2', box).textContent = ['Filtros del canal', 'Ecualizador del canal', 'Puerta del canal', 'Compresor del canal'][kind];
    $('[data-f="cmp"]', box).textContent = ['Comparar sin filtros', 'Comparar sin ecualizador', 'Comparar sin puerta', 'Comparar sin compresor'][kind];
    $('[data-f="solo"]', box).hidden = kind < 2;
    for (const k of ['eqf', 'eqg', 'eqq', 'gat', 'gar', 'cot', 'cor', 'com']) $(`[data-row="${k}"]`, box).hidden = !has(k);
    $('[data-row="hpf"]', box).hidden = !has('hpf');
    $('[data-row="lpf"]', box).hidden = !has('lpf');
    $$('.flt:not(.eq) :is(input, output)', box).forEach(e => { e.hidden = !has('freq'); });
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
    for (const [name, key, steps, rest] of [['hfreq', 'hpf', M.HPF, REST.hpf], ['lfreq', 'lpf', M.LPF, REST.lpf]]) {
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
    $('[data-f="solo"]', box).setAttribute('aria-pressed', solo);
    for (const [name, now, say] of [['ga', c.gate, GATEOUT], ['co', c.comp, COMPOUT]]) for (const k in say) {
      const input = $(`input[data-f="${name + k}"]`, box), text = say[k](now[k]);
      input.value = STEPS(name + k).indexOf(now[k]);
      input.setAttribute('aria-valuetext', text);
      $(`[data-out="${name + k}"]`, box).textContent = text;
    }
    for (const k of 'fgq') {
      const input = $(`input[data-f="eq${k}"]`, box), text = EQOUT[k](c.eq[0][k]);
      input.value = M.EQ[k].indexOf(c.eq[0][k]);
      input.setAttribute('aria-valuetext', text);
      $(`[data-out="eq${k}"]`, box).textContent = text;
    }
    (usesComp() ? drawComp : usesGate() ? drawGate : usesEq() ? drawEq : drawCurve)($('canvas[data-eq]', box), c, v.src[S.sel]);
  }
  // Lo que entra por el canal a lo largo del tiempo y la línea del umbral. En verde, lo que pasa; en rojo, lo que se
  // pierde o lo que se cuela, y en gris, lo que la puerta calla. La barra de abajo dice cuándo está abierta
  function drawGate(canvas, c, id) {
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, floor = H - 16;
    const y = db => Math.max(4, 8 - db / 50 * (floor - 8));
    g.clearRect(0, 0, W, H);
    g.font = '600 22px "Chakra Petch",sans-serif';
    if (id) {
      const d = M.DYN[id], shift = (c.gain - M.usual(S, id)) * 2, t = compare ? M.GATE.t[0] : c.gate.t, on = t > M.GATE.t[0], hold = c.gate.r;
      const span = d ? d.gap * 4 : 5100, lead = d ? d.gap * .15 : 0;
      // Dos golpes, uno fuerte y otro suave, y en medio lo que se cuela. Se cuenta también lo que venía de antes
      const hits = !d ? [] : [-1, 0].flatMap(k => [[0, d.hit, true], [1, d.leak, false], [2, d.soft, true], [3, d.leak, false]]
        .map(([n, db, own]) => ({ at: lead + (n + k * 4) * d.gap, db: db + shift, own, long: own ? d.tail : d.gap * .3 })));
      const wide = 5, step = 8;   // barras separadas
      let last = -Infinity;
      for (let ms = -3400; !d && ms < 0; ms += 10) if (M.steady(ms) + shift > t) last = ms;
      for (let x = 0; x < W; x += step) {
        const ms = x / W * span;
        let level = -60, own = true, open = !on;
        if (d) for (const h of hits) {
          const past = ms - h.at;
          if (past < 0) continue;
          if (past <= h.long) { level = h.db - (h.db + 50) * (past / h.long) ** 1.3; own = h.own; }
          if (past <= hold && h.db >= t) open = true;
        } else {
          level = M.steady(ms) + shift;
          if (level > t) last = ms;
          if (ms - last <= hold) open = true;
        }
        if (level > -49) {
          g.fillStyle = own ? open ? '#a6e35f' : 'rgba(255,107,107,.55)' : open ? '#ff6b6b' : '#4a5060';
          g.fillRect(x, y(level), wide, floor - y(level));
        }
        g.fillStyle = open ? '#5fc9ee' : '#343946';
        g.fillRect(x, H - 9, step, 6);
      }
      if (d) for (const h of hits) if (h.at >= 0) {
        const name = h.own ? M.SRC[id] : d.from, x = Math.min(W - g.measureText(name).width - 4, h.at / span * W + (h.own ? Math.max(40, h.long / span * W * .55) : 6));
        g.fillStyle = h.own ? '#e9eaf0' : '#a2a8b8';
        g.fillText(name, x, h.own ? 26 : Math.max(26, y(h.db) - 10));
      }
      if (on) { g.fillStyle = '#5fc9ee'; g.fillRect(0, y(t) - 2, W, 4); }
    }
  }
  // Cuatro frases, flojas y fuertes. En gris, lo que entra; en verde, lo que sale (en rojo si se ha aplastado), y la
  // línea del umbral. Arriba, la diferencia entre lo flojo y lo fuerte, antes y después, y cuánto baja lo más fuerte
  function drawComp(canvas, c, id) {
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, top = 34;
    const y = db => Math.max(top, top - db / 36 * (H - top));
    g.clearRect(0, 0, W, H);
    g.font = '600 22px "Chakra Petch",sans-serif';
    if (!id) return;
    const k = v.comp[id], shift = (c.gain - M.usual(S, id)) * 2, [quiet, loud] = k.range, on = !compare;
    const out = level => on ? level - Math.max(0, level - k.t) * (1 - 1 / k.r) + k.m : level;
    const phrases = [quiet, loud, quiet + (loud - quiet) * .35, loud], step = 10, n = W / step;
    for (let i = 0; i < n; i++) {
      const at = i / n * 4, x = i * step, part = at % 1;
      if (part > .9) continue;
      // Dentro de una frase, las sílabas suben y bajan un poco
      const level = phrases[Math.floor(at)] - (i % 4 ? 1.5 * (i % 4 === 2 ? 2 : 1) : 0), a = y(level + shift), b = y(out(level) + shift);
      g.fillStyle = on && k.flat ? '#ff6b6b' : '#a6e35f';
      g.fillRect(x, b, 7, H - b);
      g.fillStyle = b < a ? 'rgba(20,22,28,.45)' : '#4a5060';
      if (b < a) g.fillRect(x, a - 1, 7, 3); else g.fillRect(x, a, 7, b - a);
    }
    g.fillStyle = '#5fc9ee';
    if (on) g.fillRect(0, y(c.comp.t) - 2, W, 4);
    const was = Math.round(loud - quiet), now = Math.round(k.spread);
    g.fillStyle = '#e9eaf0';
    g.fillText(on && now !== was ? `Diferencia: de ${was} a ${now} dB` : `Diferencia: ${was} dB`, 6, 23);
    const text = on ? `Baja ${Math.round(k.gr)} dB` : '';
    g.fillStyle = '#a2a8b8';
    g.fillText(text, W - g.measureText(text).width - 6, 23);
  }
  // La banda en decibelios, con el cero en el centro. La zona que molesta se pinta en rojo desde el principio en los
  // primeros pasos; después, solo al pasar la banda por encima, que es cuando se delata de oído
  function drawEq(canvas, c, id) {
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, [b] = c.eq;
    const x = f => Math.log10(f / 20) / 3 * W, y = db => H / 2 - 6 - db / 14 * (H / 2 - 28);
    g.clearRect(0, 0, W, H);
    g.font = '600 22px "Chakra Petch",sans-serif';
    const zone = (f, half, fill, ink, text) => {
      g.fillStyle = fill;
      g.fillRect(x(f / 2 ** half), 0, x(f * 2 ** half) - x(f / 2 ** half), H);
      g.fillStyle = ink;
      g.fillText(text, Math.max(4, Math.min(x(f) - g.measureText(text).width / 2, W - g.measureText(text).width - 4)), 24);
    };
    if (id) {
      const { tone, over } = v.eq[id], near = f => P.show || (b.g && M.close(b.f, f)), half = q => Math.max(.16, .6 / q);
      if (tone && near(tone.f)) {
        const left = tone.g > 0 ? over : v.eq[id].low;
        zone(tone.f, half(tone.q), left ? 'rgba(255,107,107,.35)' : 'rgba(255,255,255,.08)', left ? '#ff9b9b' : '#a2a8b8', tone.g > 0 ? 'resuena' : 'falta');
      }
      const ring = Object.values(v.spk).flat().find(o => o.id === id && o.howl)?.ring;
      if (ring && near(ring)) zone(ring, .16, 'rgba(255,107,107,.35)', '#ff9b9b', 'pita');
      const room = P.goals.find(o => o[0] === 'sitio' && (o[1] === id || o[2] === id));
      if (room) zone(M.SPOT[room[1]], .5, 'rgba(166,227,95,.16)', '#a6e35f', M.SRC[room[1]]);
    }
    g.fillStyle = '#6b7183';
    for (const f of [100, 1000, 10000]) { g.fillRect(x(f), 0, 1, H); g.fillText(hz(f), x(f) + 5, H - 8); }
    g.fillRect(0, y(0), W, 2);
    g.beginPath();
    for (let i = 0; i <= W; i += 4) {
      const db = compare ? 0 : M.channelDb({ hpf: 0, lpf: 0, eq: c.eq }, 20 * 1000 ** (i / W));
      i ? g.lineTo(i, y(db)) : g.moveTo(i, y(db));
    }
    g.strokeStyle = compare ? '#a2a8b8' : '#5fc9ee';
    g.lineWidth = 5;
    g.stroke();
    if (!compare) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x(b.f), y(b.g), 9, 0, 7); g.fill(); }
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
        const [a, b] = M.NOISE[kind].band, left = v.noise[id].includes(kind);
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
  // Con el ecualizador, bajar de más mientras se busca la zona o antes de estrechar la banda es parte del camino: solo
  // cuenta estropear una fuente que no lo necesitaba, si no venía ya así («inherited»). Subir para buscar también está
  // bien, salvo con la sala llena
  let inherited = new Set();
  function judgeEq(k) {
    const id = M.evaluate(S).src[S.sel], [b] = S.ch[S.sel].eq;
    if (!id || P.free) return;
    const { tone, low } = v.eq[id], needed = tone || P.goals.some(g => ['sitio', 'fuerte'].includes(g[0]) && g.includes(id));
    if (!low) inherited.delete(id);
    if (b.g < 0 && low && !inherited.has(id) && !needed) record('eq', `El ecualizador le quitó una zona a ${ART[id]} sin que hiciera falta: comprueba qué canal está elegido.`);
    if (P.keep && k === 'eqg' && b.g > 3) record('eq', `En directo, la sala oyó cómo subía esa zona en ${ART[id]}.`);
  }
  // Con la puerta, pasarse mientras se busca el umbral es parte del camino. Cuenta ponerla en una fuente que no tiene
  // pausas y, con la sala llena, cortar una que estaba sonando entera
  let gated = new Set();
  function judgeGate() {
    const id = M.evaluate(S).src[S.sel], g = id && v.gate[id];
    if (!id || P.free) return;
    if (!g.on || (M.DYN[id] && !(P.keep && g.eats))) return void gated.delete(id);
    // Un mismo descuido cuenta una vez, aunque se sigan moviendo los mandos
    if (gated.has(id)) return;
    gated.add(id);
    if (!M.DYN[id]) record('puerta', `Había una puerta en el canal de ${ART[id]}, que suena sin parar: ahí solo puede cortar.`.replace('de el ', 'del '));
    else record('puerta', `En directo, la puerta le quitó a la sala una parte de ${ART[id]}.`.replace('de el ', 'del '));
  }
  // Con el compresor cuenta aplastar una fuente que no tenía altibajos y, con la sala llena, aplastar cualquiera
  let pressed = new Set();
  function judgeComp() {
    const id = M.evaluate(S).src[S.sel], c = id && v.comp[id];
    if (!id || P.free) return;
    if (!c.flat || !(c.calm || P.keep)) return void pressed.delete(id);
    if (pressed.has(id)) return;
    pressed.add(id);
    record('compresor', c.calm ? `El compresor aplastó ${ART[id]}, que no tenía altibajos.` : `En directo, el compresor aplastó ${ART[id]}.`);
  }
  function filterButton(b) {
    if (b.dataset.sel) S.sel = b.dataset.sel;
    else if (b.dataset.f === 'cmp') compare = !compare;
    else if (b.dataset.f === 'solo') solo = !solo;
    else {
      const c = S.ch[S.sel], k = b.dataset.f;
      compare = false;
      touched.add('filtro');
      if (k === 'slope') c.slope = c.slope === 24 ? 12 : 24;
      else if (c[k]) { c['last' + k] = c[k]; c[k] = 0; }
      else c[k] = c['last' + k] || REST[k];
      judgeFilter(k);
    }
    Au.sfx('tick');
    update();
  }

  // ---------- Montar el nivel ----------
  // Los nodos se colocan solos siguiendo la señal: instrumentos, micros y cajas, mesa, amplificación y altavoces.
  // En apaisado van en columnas; en vertical, en filas de dos
  const RANK = { instrumento: 0, dinamico: 1, condensador: 1, di: 1, mesa: 2, etapa: 3, activo: 3, pasivo: 4, panel: 5 };
  const inWorld = () => Object.entries(nodes).filter(([, n]) => n.parentElement === world);
  function ranks() {
    const out = [[], [], [], [], [], []];
    for (const [id] of inWorld()) out[RANK[M.GEAR[id].type]].push(id);
    // En el ordenador el panel de filtros cuelga debajo de la mesa
    if (mode() === 'wide') out[2].push(...out.pop());
    return out.filter(c => c.length);
  }
  // Las cajas de inyección, con el instrumento que les toca
  const boxes = () => { const from = M.has(S, 'instrumento'); return M.has(S, 'di').map((id, i) => [id, from[i]]).filter(([, a]) => a); };
  function columns() {
    const [gx, gy] = short() ? [32, 10] : [58, 16], at = {}, cols = ranks();
    const height = c => c.reduce((h, id) => h + nodes[id].offsetHeight + gy, -gy), tallest = Math.max(...cols.map(height));
    let x = 0;
    for (const c of cols) {
      let y = (tallest - height(c)) / 2;
      for (const id of c) { at[id] = [x, y]; y += nodes[id].offsetHeight + gy; }
      x += Math.max(...c.map(id => nodes[id].offsetWidth)) + gx;
    }
    // Cada instrumento, a la altura de su caja
    for (const [box, id] of boxes()) at[id][1] = at[box][1];
    return at;
  }
  function rows() {
    const at = {}, pairs = boxes(), paired = pairs.flat(), list = [];
    let y = 0;
    for (const c of ranks()) {
      const rest = c.filter(id => !paired.includes(id));
      for (let i = 0; i < rest.length; i += 2) list.push([RANK[M.GEAR[rest[i]].type], rest.slice(i, i + 2)]);
    }
    list.push(...pairs.map(([box, id]) => [1.5, [id, box]]));
    for (const [, row] of list.sort((a, b) => a[0] - b[0])) {
      row.forEach((id, i) => { at[id] = [i * 200, y]; });
      y += Math.max(...row.map(id => nodes[id].offsetHeight)) + 22;
    }
    return at;
  }
  // Lo que se mueve a mano se queda donde se deja, hasta cambiar de nivel o girar el móvil
  let moved = {}, placed = '';
  function arrange() {
    if (placed !== mode()) { moved = {}; placed = mode(); }
    const box = nodes.fil;
    if (box) (mode() === 'tall' ? $('.tune', dock) : world).append(box);
    dock.hidden = mode() !== 'tall';
    const at = mode() === 'tall' ? rows() : columns();
    for (const [id, n] of inWorld()) [n.style.left, n.style.top] = (moved[id] || at[id]).map(x => x + 'px');
  }
  // «from» es lo guardado de un nivel a medias: sigue en la misma parte, con los mismos cables y mandos
  function load(i, from) {
    clearTimeout(saving);
    li = i;
    L = M.LEVELS[i];
    pi = from ? from.parte : 0;
    P = L.parts[pi];
    S = from ? from.estado : M.start(L);
    sel = drag = null;
    T = from ? from.registro : Pr.tally();
    won = started = between = false;
    clearTimeout(later);
    closePop();
    $$('.node').forEach(n => n.remove());
    moved = {};
    Object.keys(nodes).forEach(k => delete nodes[k]);
    paths.forEach(g => g.remove());
    paths.clear();
    for (const id of L.nodes) {
      const { name, type } = M.GEAR[id], { family, power: onOff } = M.TYPES[type];
      const el = document.createElement('section');
      el.className = `node ${id} ${type}${family === 'spk' ? ' speaker' : ''}`;
      el.dataset.node = id;
      el.style.cssText = `--c:var(--${family})${type === 'mesa' ? ';--aux:' + S.aux : ''}`;
      el.setAttribute('aria-label', name);
      el.innerHTML = `<header><h2>${name}</h2>${onOff ? power(id) : ''}</header><div class="body">${BODY[type](id)}</div>`;
      world.appendChild(el);
      nodes[id] = el;
    }
    const song = Au.SONGS[songOf(i)];
    $('#now').textContent = `${song.style}: ${song.title}`;
    Au.song(songOf(i), L.nodes.map(id => M.GEAR[id].src).filter(Boolean));
    screen.hidden = true;
    begin(from);
    arrange();
    fit();
  }
  // Lo guardado de un nivel, si sigue sirviendo: puede ser de una versión anterior del juego o estar tocado a mano
  function halfway(i) {
    const level = M.LEVELS[i], h = Pr.halves()[level.id];
    try {
      if (!level.parts[h.parte] || h.v !== HALF_V || !h.registro.skills || !Array.isArray(h.registro.hints)) return null;
      const like = M.start(level), same = f => JSON.stringify(f(h.estado)) === JSON.stringify(f(like));
      if (!same(s => s.nodes) || !same(s => Object.keys(s.ch)) || !same(s => s.aux) || !h.estado.cables.every(c => M.PORTS[c.a] && M.PORTS[c.b])) return null;
      M.evaluate(h.estado);
      return h;
    } catch { return null; }
  }
  // Se guarda un poco después de cada cambio. Un nivel recién abierto y sin tocar no cuenta como empezado
  const HALF_V = 4;
  let saving = 0, clean = '';
  function keepHalf() {
    clearTimeout(saving);
    if (won || between || !started || (!pi && JSON.stringify(S) === clean)) return;
    Pr.keep(L.id, { v: HALF_V, parte: pi, estado: S, registro: T, fallos: [...failed], tocado: [...touched] });
  }
  function keepSoon() {
    clearTimeout(saving);
    saving = setTimeout(keepHalf, 400);
  }
  // Empieza la parte en curso
  function begin(from) {
    $('#level-name').textContent = `${num(li)}. ${L.name}${L.parts.length > 1 ? ` · ${pi + 1}/${L.parts.length}` : ''}`;
    $('#say').textContent = P.brief;
    S.sel ||= 'ch1';
    compare = solo = false;
    showFilters();
    // Lo que ya venía roto de casa no cuenta como fallo de quien juega
    const first = M.evaluate(S);
    was = { howl: first.howl, silent: !!M.silenced(first, P), clip: Object.values(first.meter).includes('hot') };
    gated = new Set(Object.keys(first.gate).filter(id => first.gate[id].on && (!M.DYN[id] || first.gate[id].eats)));
    pressed = new Set(Object.keys(first.comp).filter(id => first.comp[id].flat));
    inherited = new Set(Object.keys(first.eq).filter(id => first.eq[id].low));
    failed = new Set(from?.fallos);
    touched = new Set(from?.tocado);
    clue = { key: '', step: -1, look: '' };
    clean = from ? '' : JSON.stringify(S);
    update();
    // Entre partes pueden aparecer mandos nuevos y el panel cambia de alto
    if (nodes.fil?.style.top) { arrange(); fit(); }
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
      keepHalf();
      if (flow) $('#say').prepend(Object.assign(document.createElement('em'), { textContent: done.lesson }));
    }, wait);
  }
  // Resuelta la parte. Con filtros se espera a que quien juega quiera seguir: así puede comparar de oído
  const goOn = wait => pi < L.parts.length - 1 ? advance(wait) : win();

  // ---------- Cámara ----------
  const apply = () => {
    stage.classList.remove('fitted');   // al mover la vista vuelve a hacer falta «Encuadrar»: ver banco.css
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
    stage.style.backgroundPosition = `${cam.x}px ${cam.y}px`;
    stage.style.backgroundSize = `${24 * cam.z}px ${24 * cam.z}px`;
  };
  function fit() {
    const all = inWorld().map(([, n]) => n);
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
    stage.classList.add('fitted');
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
    touched.add(k.startsWith('send') ? 'send' : k);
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
      stage.classList.remove('fitted');
      mover.n.style.left = mover.l + (e.clientX - mover.x) / cam.z + 'px';
      mover.n.style.top = mover.t + (e.clientY - mover.y) / cam.z + 'px';
      moved[mover.n.dataset.node] = [mover.n.offsetLeft, mover.n.offsetTop];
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
  const listen = (type, f) => areas.forEach(a => a.addEventListener(type, f));
  listen('click', e => {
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
      say(`${M.GEAR[k].name}: ${S.power[k] ? 'encendido' : 'apagado'}.${wrong ? ' Ojo: ' + wrong : ''}`);
      record('orden', why || wrong);
      hit(why);
      update();
    }
  });
  listen('input', e => {
    if (e.target.matches('[data-main]')) S.main = Number(e.target.value);
    else if (e.target.matches('input[data-ch]')) { S.ch[e.target.dataset.ch][e.target.dataset.k] = Number(e.target.value); touched.add(e.target.dataset.k); }
    else if (e.target.matches('input[data-f^=eq]')) {
      const k = e.target.dataset.f[2];
      S.ch[S.sel].eq[0][k] = M.EQ[k][e.target.value];
      compare = false;
      touched.add('eq');
    } else if (e.target.matches('input[data-f^=ga], input[data-f^=co]')) {
      const key = e.target.dataset.f, gate = key.startsWith('ga');
      S.ch[S.sel][gate ? 'gate' : 'comp'][key[2]] = STEPS(key)[e.target.value];
      compare = false;
      touched.add(gate ? 'puerta' : 'compresor');
    } else if (e.target.matches('input[data-f]')) {
      const k = e.target.dataset.f === 'hfreq' ? 'hpf' : 'lpf';
      S.ch[S.sel][k] = (k === 'hpf' ? M.HPF : M.LPF)[e.target.value];
      compare = false;
      touched.add('filtro');
    } else return;
    update();
  });
  listen('change', e => { if (e.target.matches('input[data-f^=eq]')) judgeEq(e.target.dataset.f); else if (e.target.matches('input[data-f^=ga]')) judgeGate(); else if (e.target.matches('input[data-f^=co]')) judgeComp(); else if (e.target.matches('input[data-f]')) judgeFilter(e.target.dataset.f === 'hfreq' ? 'hpf' : 'lpf'); });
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
    areas.flatMap(a => $$('input[type=range]', a)).forEach(i => i.style.setProperty('--v', 100 * (i.value - i.min) / (i.max - i.min)));
    if (clue.key && M.hint(S, P).key !== clue.key) clue = { key: '', step: -1, look: '' };
    $('#hint').textContent = clue.step < 0 || clue.step > 1 ? 'Pista' : `Pista ${clue.step + 2} de 3`;
    mark();
    $$('.tog', world).forEach(t => t.setAttribute('aria-pressed', S.ch[t.dataset.ch][t.dataset.t]));
    $$('[data-power]', world).forEach(b => {
      const on = S.power[b.dataset.power];
      b.setAttribute('aria-pressed', on);
      b.textContent = on ? 'ON' : 'OFF';
      b.setAttribute('aria-label', `${M.GEAR[b.dataset.power].name}, ${on ? 'encendido' : 'apagado'}`);
    });
    // En vertical los altavoces pueden quedar fuera de la vista: se resumen encima del panel
    const heard = dock.hidden ? [] : Object.keys(v.spk);
    if ($$('[data-chips]', dock).map(c => c.dataset.chips).join() !== heard.join()) {
      $('.heard', dock).innerHTML = heard.map(id => `<div><b>${M.GEAR[id].short}</b><div class="chips" data-chips="${id}"></div></div>`).join('');
    }
    if (!dock.hidden) {
      $('.tune', dock).hidden = $('#dock-btn').hidden = !nodes.fil;
    }
    areas.flatMap(a => $$('[data-chips]', a)).forEach(box => {
      const spk = box.dataset.chips, list = v.spk[spk];
      // Lo que falta en este altavoz: en el móvil tumbado sustituye a la lista de objetivos
      const todo = P.goals.filter(([s, id, want = true]) => s === spk && want && !list.some(x => x.id === id));
      // Una fuente a la que otra le tapa la zona, si las dos salen por aquí
      const hidden = (spk, id) => P.goals.some(g => g[0] === 'sitio' && g[1] === id && list.some(y => y.id === g[2]) && !M.met(v, g, S));
      const wants = (goal, id) => P.goals.some(g => g[0] === goal && g[1] === id);
      const squash = id => v.comp[id].flat ? ' sin vida' : v.comp[id].wide && wants('parejo', id) ? ' con altibajos' : v.comp[id].off && wants('volumen', id) ? v.comp[id].off > 0 ? ' demasiado fuerte' : ' sin fuerza' : '';
      // Lo que se cuela solo importa donde la parte pide limpiarlo
      const door = id => v.gate[id].eats ? ' a trozos' : v.gate[id].cuts ? ' sin final' : v.gate[id].leak && wants('limpio', id) ? ' con ' + M.DYN[id].from : squash(id);
      const fil = x => v.noise[x.id].length ? ' con ' + v.noise[x.id].join(' y ') : M.thin(v.fil[x.id], x.id) ? ' sin cuerpo' : M.dull(v.fil[x.id], x.id) ? ' sin brillo' : v.eq[x.id].over ? ' resuena' : v.eq[x.id].low ? (v.eq[x.id].low < 600 ? ' sin cuerpo' : ' sin claridad') : hidden(spk, x.id) ? ' se pierde' : door(x.id);
      const fault = x => x.howl ? ' acopla' : x.clip ? ' distorsiona' : P.goals.some(([s, id, want]) => s === spk && id === x.id && want === false) ? ' sobra' : fil(x);
      box.innerHTML = (list.length
        ? list.map(x => `<span class="chip${fault(x) ? ' bad' : ''}">${M.SRC[x.id]}${fault(x)}</span>`).join('')
        : '<span class="quiet">en silencio</span>') + todo.map(([, id]) => `<span class="chip todo">${M.SRC[id]}</span>`).join('');
    });
    // Si los dos lados de la PA suenan igual, en el panel basta con una fila
    const [left, right] = ['pal', 'par'].map(id => $(`[data-chips="${id}"]`, dock));
    if (left && right) {
      const same = left.innerHTML === right.innerHTML;
      right.parentElement.hidden = same;
      left.previousElementSibling.textContent = same ? 'PA' : M.GEAR.pal.short;
    }
    // Los marcados como «extra» no se ven en los altavoces: en el móvil tumbado se quedan en la lista
    $('#goals').innerHTML = P.goals.map(g => `<li class="${M.met(v, g, S) ? 'on' : ''}${['off', 'sin', 'entero', 'eq', 'halla', 'sitio', 'fuerte', 'limpio', 'nivel', 'parejo', 'volumen'].includes(g[0]) || g[2] === false ? ' extra' : ''}">${M.goalName(g)}</li>`).join('');
    const silent = !!M.silenced(v, P);
    const clip = Object.values(v.meter).includes('hot');
    if (!won) {
      if (clip && !was.clip) {
        record('ganancia', 'La ganancia llegó al rojo y el canal recortó.');
        say('El medidor ha llegado al rojo: el canal recorta. Baja la ganancia.');
      }
      if (v.howl && !was.howl) {
        if (!P.free) record('acople', 'El micro recogió su propio monitor y empezó a pitar.');
        hit('El micro está recogiendo su propio monitor: baja el envío o la ganancia.', '¡Acople!');
      }
      if (silent && !was.silent) {
        record('directo', 'La sala se quedó en silencio en pleno concierto.');
        shake('no', '¡La sala se ha quedado en silencio! En directo, silencia solo el canal que vayas a tocar.');
      }
    }
    was = { howl: v.howl, silent, clip };
    Au.howl(!won && screen.hidden && v.howl);
    drawWires();
    const now = compare ? M.evaluate(M.unfiltered(S)) : v, alone = solo && v.src[S.sel];
    // Un canal suelto se oye a los dos lados y sin contar su fader, como al pulsar Solo con los auriculares puestos
    Au.set(alone ? { ...now, spk: { pal: [{ id: alone, vol: now.gate[alone].shut ? 0 : .5 }], par: [{ id: alone, vol: now.gate[alone].shut ? 0 : .5 }] } } : now);
    paint(performance.now() / 1000);
    const ready = !won && !between && screen.hidden && M.solved(S, P);
    $('#go').hidden = !(ready && P.fx);
    if (ready && !P.fx) goOn();
    if (started) keepSoon();
  }

  // ---------- Visores: la forma de onda de cada nodo y las ondas de los altavoces ----------
  const WAVE = {
    mic: t => (Math.sin(t * 29) * .6 + Math.sin(t * 61) * .25) * (.55 + .45 * Math.sin(t * 4.3)),
    con: t => Math.sin(t * 190) * Math.exp(-((t * 2.2) % 1) * 7) + Math.sin(t * 310) * .12,
    bass: t => Math.sin(t * 13) * (.45 + .45 * Math.exp(-((t * 1.8) % 1) * 3)),
    gtr: t => (Math.sin(t * 47) * .5 + Math.sin(t * 94) * .3) * (.4 + .6 * Math.exp(-((t * 2.6) % 1) * 2))
  };
  // Los tambores: un golpe que se apaga
  const drum = (hz, every, fade, off = 0) => t => { const k = ((t + off) % every + every) % every; return Math.sin(k * hz) * Math.exp(-k * fade); };
  WAVE.bombo = drum(60, .55, 9);
  WAVE.caja = drum(140, .55, 14, .27);
  WAVE.tom = drum(80, 1.1, 5, .5);
  WAVE.mic2 = t => WAVE.mic(t * 1.12 + 3);
  WAVE.con2 = t => WAVE.con(t * 1.3 + 1);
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
      const list = v.spk[id], on = list.length > 0;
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
      const list = n === 'main' ? v.port['main.o'] : v.meter[n] ? [{ id: v.src[n], clip: v.meter[n] === 'hot' }] : [];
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
    clearTimeout(saving);
    Pr.keep(L.id, null);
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
    keepHalf();
    const h = halfway(i);
    load(i, h);
    if (!h) return card();
    const n = L.parts.length;
    show(`<h2>${num(i)}. ${L.name}</h2><p class="step">${n > 1 ? `Vas por la parte ${pi + 1} de ${n}: ${P.name}` : 'Lo dejaste a medias'}</p><p>${P.brief}</p>
      <h3>Para superarlo</h3><ul class="brief-goals">${P.goals.map(g => `<li>${M.goalName(g)}</li>`).join('')}</ul>
      <div class="row-btns"><button type="button" class="btn main" data-act="listen">Seguir donde lo dejé</button><button type="button" class="btn" data-act="again">Empezar de nuevo</button><button type="button" class="btn" data-act="menu">Ver niveles</button></div>`);
    Au.howl(false);
  }
  function again() {
    started = false;
    Pr.keep(L.id, null);
    load(li);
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
  const HUSH = { spk: {} };   // nada en ningún altavoz
  function menu() {
    closePop();
    keepHalf();
    const data = Pr.read(), half = Object.fromEntries(M.LEVELS.map((l, i) => [l.id, halfway(i)]));
    const next = M.LEVELS.findIndex(l => !data[l.id]);
    const playing = started && !won;
    const state = (e, h) => h ? `Vas por la parte ${h.parte + 1}` : !e ? '' : Pr.failed(e) ? Pr.things(Pr.failed(e)) : 'Sin errores';
    const node = (l, i) => `<button type="button" class="level${data[l.id] ? ' done' : i === next ? ' next' : ' ahead'}" data-go="${i}"${data[l.id] ? ' data-done="1"' : ''} style="--c:${KIND[l.chapter]}">
      <em><b>${num(i)}</b>${l.chapter}</em><span>${l.name}</span><small>${Au.SONGS[songOf(i)].style}${l.parts.length > 1 ? ` · ${l.parts.length} partes` : ''}</small><small class="state">${state(data[l.id], l.parts.length > 1 && half[l.id])}</small></button>`;
    // La frase en inglés es la que pide Telefunken para poder usar sus grabaciones
    const credits = `<div class="credits"><h3>La música</h3><ul>${Au.SONGS.map(s => `<li>${s.title}</li>`).join('')}</ul>
      <p lang="en">All audio files have been engineered and recorded by TELEFUNKEN Elektroakustik and are presented for educational and demonstrational purposes only.</p>
      <p>Grabaciones de <a href="https://www.telefunken-elektroakustik.com/pages/livefromthelab" target="_blank" rel="noopener">Live From The Lab</a>, con los derechos de sus autores e intérpretes.</p>
      <button type="button" class="btn" data-act="factory">Restablecer de fábrica</button></div>`;
    const phase = (p, n) => `<h3>Fase ${n + 1} · ${p.name} <small>${p.about}</small></h3><div class="map"><svg aria-hidden="true"></svg>${M.LEVELS.map((l, i) => l.phase === n ? node(l, i) : '').join('')}</div>`;
    const go = playing ? '<button type="button" class="btn main" data-act="listen">Volver a la partida</button>'
      : next >= 0 ? `<button type="button" class="btn main" data-go="${next}">${next ? 'Seguir' : 'Empezar'}: ${M.LEVELS[next].name}</button>` : '';
    Au.set(HUSH);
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
    Au.set(HUSH);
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
    if (b.dataset.tema) return openTopic(b.dataset.tema, b.dataset.sec);
    Au.unlock();
    if (b.dataset.go !== undefined) return intro(Number(b.dataset.go));
    if (b.dataset.act === 'retry') return load(li);
    if (b.dataset.act === 'again') return again();
    if (b.dataset.act === 'menu') return menu();
    if (b.dataset.act === 'stats') return stats();
    if (b.dataset.act === 'factory') {
      // Dos toques: en un equipo compartido se borra a propósito, no sin querer
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Pulsa otra vez para borrarlo todo'; return; }
      started = false;
      clearTimeout(saving);
      Pr.reset();
      return location.reload();
    }
    if (b.dataset.act === 'full') return toggleFull();
    if (b.dataset.act === 'sound') { Au.toggle(); soundLabel(); b.textContent = Au.on ? 'Sonido activado' : 'Sonido desactivado'; return; }
    screen.hidden = true;
    started = true;
    if (v) update();
  });
  // Dentro del escritorio se abre Apuntes al lado; con la página abierta sola, se va al módulo
  function openTopic(tema, sec) {
    keepHalf();
    if (!window.frameElement) return void (location.href = `../index.html#apuntes/${tema}/${sec}`);
    const a = parent.document.createElement('button');
    a.dataset.lesson = tema;
    a.dataset.sec = sec;
    parent.document.body.append(a);
    a.click();
    a.remove();
  }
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
  $('#reset').addEventListener('click', () => { Au.unlock(); started = false; Pr.keep(L.id, null); load(li); });
  $('#go').addEventListener('click', () => { $('#go').hidden = true; if (M.solved(S, P)) goOn(250); });
  $('#sound').addEventListener('click', () => { Au.unlock(); Au.toggle(); soundLabel(); });
  $('#hint').addEventListener('click', () => {
    if (won) return;
    const h = M.hint(S, P);
    clue = { key: h.key, look: h.look, step: h.key === clue.key ? Math.min(2, clue.step + 1) : 0 };
    const text = h.steps[clue.step];
    // Volver a leer la última no cuenta como otra pista
    if (T.hints.at(-1) !== text) T.hints.push(text);
    say(text);
    update();
  });
  [stage, dock].forEach(a => a.addEventListener('pointerdown', () => { Au.unlock(); started = true; }, true));
  $('#dock-btn').addEventListener('click', () => {
    const shut = dock.classList.toggle('shut');
    $('#dock-btn').textContent = shut ? 'Mostrar panel' : 'Ocultar panel';
    $('#dock-btn').setAttribute('aria-expanded', !shut);
  });

  // Solo se reencuadra si cambia de verdad el hueco: un mensaje de dos líneas no debe mover la vista
  let size = [0, 0, mode()];
  new ResizeObserver(() => {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!L || !W || (W === size[0] && Math.abs(H - size[1]) < 70)) return;
    // En vertical manda el ancho: si solo cambia el alto (al plegar el panel), la vista se queda donde estaba
    if (W === size[0] && mode() === 'tall' && size[2] === 'tall') { size[1] = H; return; }
    // Al girar el móvil los nodos cambian de sitio
    if (mode() !== size[2] || short()) arrange();
    size = [W, H, mode()];
    fit();
  }).observe(stage);
  addEventListener('pagehide', keepHalf);
  soundLabel();
  // Debajo del menú ya está montado el primer nivel
  load(0);
  menu();
  requestAnimationFrame(loop);
  // El escritorio para el sonido al cerrar la ventana y lo recupera al volver a abrirla
  window.pausaBanco = () => { keepHalf(); Au.pause(); };
  window.reanudaBanco = Au.resume;
})();
