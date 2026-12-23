// Modelo de la mesa (el objeto «mixer») y todo lo que no depende de la página: escala de los faders, fuentes,
// escena de partida, validación de escenas importadas y descripción en texto. Se puede probar con node
// (tools/probar-mesa.js). La interfaz (interfaz.js) lo modifica y el motor (audio.js) lo hace sonar.
(() => {
  const OFF = -90;                 // −∞ dB (un número, para que quepa en JSON)
  const NCH = 32, NBUS = 16, NDCA = 8, NMG = 6, NFX = 4, NMTX = 6;
  const FXBUS = 12;                // los cuatro últimos buses (13 a 16) son la entrada de los cuatro efectos
  const NLOCAL = 16;               // entradas físicas de la mesa; las demás, hasta NCH, están en la caja de escenario
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- Escala de los faders ----------
  // Como en la mesa real: cuatro tramos, con 0 dB (unity) a tres cuartos del recorrido y +10 arriba
  const posToDb = p => p <= 0 ? OFF : p >= .5 ? Math.min(1, p) * 40 - 30 : p >= .25 ? p * 80 - 50 : p >= .0625 ? p * 160 - 70 : p * 480 - 90;
  const dbToPos = db => db <= OFF ? 0 : db >= -10 ? (Math.min(10, db) + 30) / 40 : db >= -30 ? (db + 50) / 80 : db >= -60 ? (db + 70) / 160 : (db + 90) / 480;
  const fmtDb = (db, unit = ' dB') => db <= OFF ? '−∞' + unit : (db > 0.05 ? '+' : db < -0.05 ? '−' : '') + Math.abs(db).toFixed(1) + unit;

  // Márgenes de cada control: [mínimo, máximo]
  const RANGES = {
    gain: [-12, 60], lowcut: [20, 400],
    gate: { thr: [-80, 0], range: [3, 60], att: [.5, 120], hold: [2, 2000], rel: [5, 4000] },
    eq: { f: [20, 20000], g: [-15, 15], q: [.3, 10] },
    dyn: { thr: [-60, 0], ratio: [1.1, 100], att: [.5, 120], hold: [2, 2000], rel: [5, 4000], makeup: [0, 24] },
    pan: [-100, 100], fader: [OFF, 10],
    fx: { pre: [0, 200], decay: [.2, 5], time: [20, 1000], feed: [0, 90], lcut: [20, 500], hcut: [1000, 20000] }
  };
  // Los tipos de efecto y qué parámetros tiene cada uno
  const FX_TYPES = { hall: { label: 'Hall', keys: ['pre', 'decay', 'lcut', 'hcut'] }, plate: { label: 'Plate', keys: ['pre', 'decay', 'lcut', 'hcut'] }, delay: { label: 'Delay', keys: ['time', 'feed', 'lcut', 'hcut'] } };
  const EQ_TYPES = { peq: 'PEQ', lshv: 'LShv', hshv: 'HShv', lcut: 'LCut', hcut: 'HCut' };
  const BAND_NAMES = ['Low', 'Low Mid', 'High Mid', 'High'];
  const BAND_TYPES = Object.keys(EQ_TYPES);   // Mode: cualquier banda admite cualquier tipo
  const RATIOS = [1.1, 1.3, 1.5, 2, 2.5, 3, 4, 5, 7, 10, 20, 100];   // los escalones del mando Ratio
  // Colores de scribble strip
  const COLORS = { rd: '#e5484d', gn: '#35b97a', ye: '#f2c218', bl: '#4f8cff', mg: '#d857b4', cy: '#2fc3d8', wh: '#e9eaf0', off: '#5b6070' };
  const COLOR_NAMES = { rd: 'Rojo', gn: 'Verde', ye: 'Amarillo', bl: 'Azul', mg: 'Magenta', cy: 'Cian', wh: 'Blanco', off: 'Sin color' };

  // Fuentes generadas (fuentes.js). peak: pico en dBFS con el Gain a 0; bleed: cuánto por debajo queda el sonido colado;
  // phantom: sin 48V no llega señal
  const SOURCES = {
    bombo: { peak: -30, bleed: 18 }, caja: { peak: -34 }, aereo: { peak: -48, phantom: true }, bajo: { peak: -24, phantom: true }, guitarra: { peak: -36 },
    tecladoL: { peak: -20 }, tecladoR: { peak: -20 }, voz: { peak: -42 }, charles: { peak: -46 }, tom1: { peak: -34 }, tom2: { peak: -34 },
    coro1: { peak: -44 }, coro2: { peak: -44 }, acustica: { peak: -30 }, presentador: { peak: -44 }, ambiente: { peak: -55, phantom: true }
  };

  // Lo que hay enchufado en una entrada física: una fuente de arriba, 'libre' (nada) o 'linea' (un loop o un archivo propio
  // puesto en una entrada que estaba libre)
  const LINE = { peak: -30 };
  const sourceOf = src => Object.hasOwn(SOURCES, src) ? SOURCES[src] : src === 'linea' ? LINE : null;

  // Loops reales, para sustituir a la fuente generada de un canal. Los de la banda (audio/, ver su CREDITS.md) son
  // el mismo tramo de cada pista de una grabación multipista: suenan a la vez y en su sitio
  const TF = '../assets/banco/audio/rock/', LAB = '../../laboratorio-de-mezcla/audio/';
  // Canciones de la banda: las mismas pistas en cada carpeta de audio/. Cambiar de canción cambia lo que suena, no la mesa.
  // len (segundos): el trozo que se repite; antes y después hay margen para que el MP3 no deje un hueco
  const SONGS = [
    { key: 'pull', name: 'Pull Yourself Together', dir: '', len: 73.631 },
    { key: 'chase', name: 'Chase The Blues Away', dir: 'chase/', len: 73.402 },
    { key: 'devil', name: 'Devil Of Doubt', dir: 'devil/', len: 70.532 },
    { key: 'anybody', name: 'Anybody Out There', dir: 'anybody/', len: 71.574 }
  ];
  const credit = name => `Jeffery John Band, «${name}» · solo uso educativo y no comercial. All audio files have been engineered and recorded by TELEFUNKEN Elektroakustik and are presented for educational and demonstrational purposes only.`;
  const TFC = credit(SONGS[0].name);   // los loops de rock del banco de montaje salen de esta misma canción
  const BAND = [['bombo', 'Bombo'], ['caja', 'Caja'], ['aereo', 'Aéreos'], ['bajo', 'Bajo'], ['guitarra', 'Guitarra'],
    ['piano-l', 'Piano L'], ['piano-r', 'Piano R'], ['voz', 'Voz principal'], ['charles', 'Charles'], ['tom1', 'Tom 1'], ['tom2', 'Tom 2'],
    ['coro1', 'Coro 1'], ['coro2', 'Coro 2'], ['metales', 'Metales']];
  const LOOPS = {
    ...Object.fromEntries(BAND.map(([k, label]) => ['banda-' + k, { label: 'Banda · ' + label, track: k, start: .1 }])),
    'tf-voz': { label: 'Voz real (rock)', url: TF + 'voz.mp3', credit: TFC },
    'tf-bajo': { label: 'Bajo real (rock)', url: TF + 'bajo.mp3', credit: TFC },
    'tf-bateria': { label: 'Batería real (rock)', url: TF + 'bateria.mp3', credit: TFC },
    'fs-voz': { label: 'Voz cantada', url: LAB + 'voz_cantada.mp3', credit: 'Ehved, Freesound (CC0)' },
    'fs-hablada': { label: 'Voz hablada', url: LAB + 'voz_hablada.mp3', credit: 'JapanYoshiTheGamer, Freesound (CC0)' },
    'fs-bajo': { label: 'Bajo eléctrico', url: LAB + 'bajo_electrico.mp3', credit: 'josefpres, Freesound (CC0)' },
    'fs-guitarra': { label: 'Guitarra', url: LAB + 'guitarra.mp3', credit: 'josefpres, Freesound (CC0)' },
    'fs-piano': { label: 'Piano', url: LAB + 'piano.mp3', credit: 'danlucaz, Freesound (CC0)' },
    'fs-bateria': { label: 'Batería de rock', url: LAB + 'bateria_rock.mp3', credit: 'lennartgreen, Freesound (CC0)' }
  };

  // Lo que hay que cargar para un loop: el de una pista de la banda depende además de la canción elegida
  function loopOf(key, song) {
    const l = LOOPS[key];
    if (!l?.track) return l;
    const s = SONGS.find(x => x.key === song) || SONGS[0];
    return { ...l, url: `../assets/mesa/audio/${s.dir}${l.track}.mp3`, len: s.len,
      credit: credit(s.name) };
  }

  // ---------- Escena de partida: la banda de la lista de canales de la lección de Montaje, ya sonando ----------
  // [nombre, color, fuente, fader, pan, necesita 48V, loop]. La fuente fija el nivel de entrada y es la que suena
  // si el loop no está o no carga
  const PATCH = [
    ['Bombo', 'rd', 'bombo', 3, 0, false, 'banda-bombo'], ['Caja', 'rd', 'caja', 3, 0, false, 'banda-caja'],
    ['Aéreo', 'rd', 'aereo', -1, 0, true, 'banda-aereo'], ['Bajo', 'bl', 'bajo', -7, 0, true, 'banda-bajo'],
    ['Guitarra', 'gn', 'guitarra', -1, -30, false, 'banda-guitarra'], ['Teclado L', 'mg', 'tecladoL', -10, -70, false, 'banda-piano-l'],
    ['Teclado R', 'mg', 'tecladoR', -10, 70, false, 'banda-piano-r'], ['Voz', 'ye', 'voz', 0, 0, false, 'banda-voz'],
    ['Charles', 'rd', 'charles', -7, 20, false, 'banda-charles'], ['Tom 1', 'rd', 'tom1', -8, -25, false, 'banda-tom1'],
    ['Tom 2', 'rd', 'tom2', -12, 25, false, 'banda-tom2'], ['Coro 1', 'ye', 'coro1', -18, -40, false, 'banda-coro1'],
    ['Coro 2', 'ye', 'coro2', -10, 40, false, 'banda-coro2'], ['Metales', 'gn', 'acustica', -6, 15, false, 'banda-metales'],
    ['Presenta', 'wh', 'presentador', OFF, 0, false, 'fs-hablada'], ['Ambiente', 'cy', 'ambiente', OFF, 0, true, 'gen']
  ];
  // Los canales 17 a 32 empiezan sin nada: les llega la caja de escenario, que está vacía
  for (let n = PATCH.length; n < NCH; n++) PATCH.push(['Canal ' + (n + 1), 'off', 'libre', OFF, 0, false, 'gen']);
  const BUSES = [['Mon voz', 'ye'], ['Mon bajo', 'bl'], ['Mon bat', 'rd'], ['Mon guit', 'gn'], ['Mon tecla', 'mg'], ...Array.from({ length: NBUS - 5 }, (_, i) => i + 5 < FXBUS ? ['Bus ' + (i + 6), 'off'] : ['FX ' + (i + 6 - FXBUS), 'cy'])];
  const FX = [['Hall', 'hall'], ['Plate', 'plate'], ['Delay', 'delay'], ['Delay 2', 'delay']];
  const BANDS = [['lshv', 80], ['peq', 250], ['peq', 2500], ['hshv', 8000]];

  // in: la entrada física que recibe el canal (−1, ninguna). De partida, cada una va al canal de su mismo número
  const channel = ([name, color, src, fader, pan, p48], i) => ({
    name, color, in: i,
    gain: sourceOf(src) ? clamp((src === 'ambiente' ? -22 : -14) - SOURCES[src].peak, ...RANGES.gain) : 0, phase: false, p48: !!p48,
    lowcut: { on: false, f: 100 },
    gate: { on: false, thr: -40, range: 40, att: 1, hold: 80, rel: 150 },
    eq: { on: true, bands: BANDS.map(([type, f]) => ({ type, f, g: 0, q: 1 })) },
    dyn: { on: false, pre: false, thr: -20, ratio: 3, att: 10, hold: 10, rel: 150, makeup: 0 },
    pan, fader, mute: false, solo: false, lr: true, sends: Array(NBUS).fill(OFF),
    mono: false, mlevel: 0,   // envío al bus Mono/Center (M/C) y su nivel
    dca: Array(NDCA).fill(false), mg: Array(NMG).fill(false)   // a qué DCA y a qué Mute Groups pertenece
  });

  function blank() {
    return {
      inputs: PATCH.map(([name, , src, , , , feed]) => ({ name: src === 'libre' ? '' : name, src, feed })),
      channels: PATCH.map(channel),
      // post: los envíos a ese bus salen después del fader del canal. mtx: lo que manda a cada matriz
      buses: BUSES.map(([name, color], i) => ({ name, color, fader: 0, mute: false, solo: false, post: i >= FXBUS, mtx: Array(NMTX).fill(OFF) })),
      // Cada efecto con su retorno: fader, Mute y Solo son los de su vuelta a la sala (capa FX Returns)
      fx: FX.map(([name, type], i) => ({ name, color: 'cy', type, fader: 0, mute: false, solo: false, pre: 20, decay: type === 'plate' ? 1.2 : 1.8, time: i === 3 ? 180 : 400, feed: 30, lcut: 120, hcut: 7000 })),
      mtx: Array.from({ length: NMTX }, (_, i) => ({ name: 'Matriz ' + (i + 1), color: 'off', fader: 0, mute: false, solo: false })),
      main: { name: 'Main LR', color: 'wh', fader: 0, mute: false, solo: false, mtx: Array(NMTX).fill(OFF) },
      mc: { name: 'Mono/C', color: 'wh', fader: 0, mute: false, solo: false },
      dca: Array.from({ length: NDCA }, (_, i) => ({ name: 'DCA ' + (i + 1), color: 'off', fader: 0, mute: false })),
      mg: Array.from({ length: NMG }, (_, i) => ({ name: 'MG ' + (i + 1), color: 'off', on: false })),
      sel: { t: 'ch', i: 0 }, layerL: 0, layerR: 'bus', sof: false,
      ring: null   // el camino del acople (solo lo pone un caso): ver ringMargin
    };
  }
  const copy = x => JSON.parse(JSON.stringify(x));

  // ---------- Niveles ----------
  // Pico que entra al canal tras el previo. Las fuentes (también los loops y archivos propios) van normalizadas a su pico
  const inputOf = (s, i) => s.inputs[s.channels[i].in] || null;
  // Pico de lo que llega al previo, antes del Gain: OFF si no hay nada enchufado o si le falta el 48V
  const rawPeak = (s, i) => { const x = sourceOf(inputOf(s, i)?.src); return x && (!x.phantom || s.channels[i].p48) ? x.peak : OFF; };
  const inputPeak = (s, i) => { const raw = rawPeak(s, i); return raw > OFF ? raw + s.channels[i].gain : OFF; };
  // Qué le llega a un canal, para saber si dos mesas tienen conectado lo mismo
  const wired = (s, i) => { const x = inputOf(s, i); return x && x.src !== 'libre' ? x.src + ' ' + x.feed : ''; };
  const inputName = n => n < 0 ? 'Ninguna' : n < NLOCAL ? 'Local ' + (n + 1) : 'Caja ' + (n - NLOCAL + 1);
  const clipping = (s, i) => inputPeak(s, i) > 0;
  const anySolo = s => s.channels.some(c => c.solo) || [...s.buses, ...s.fx, ...s.mtx].some(b => b.solo) || s.main.solo;
  const clearSolo = s => [...s.channels, ...s.buses, ...s.fx, ...s.mtx, s.main].forEach(x => { x.solo = false; });

  // ---------- DCA y Mute Groups ----------
  // Un DCA mueve a la vez el fader de todos sus canales: se suma a su propio fader (en dB) y su Mute los calla.
  // Un Mute Group, cuando está activo, calla a sus canales sin tocar su Mute. Los envíos a un bus PRE salen antes del
  // fader, así que el DCA no los mueve; los de un bus POST, sí. El Mute (propio, de DCA o de grupo) sí los calla.
  const inDca = (s, i) => s.dca.filter((_, n) => s.channels[i].dca[n]);
  const inMg = (s, i) => s.mg.filter((_, n) => s.channels[i].mg[n]);
  const muted = (s, i) => s.channels[i].mute || inDca(s, i).some(d => d.mute) || inMg(s, i).some(g => g.on);
  const effFader = (s, i) => {
    const f = s.channels[i].fader, ds = inDca(s, i);
    return f <= OFF || ds.some(d => d.fader <= OFF) ? OFF : Math.min(10, f + ds.reduce((t, d) => t + d.fader, 0));
  };
  // Los canales de un grupo, para decirlo en palabras: [índices]
  const members = (s, kind, n) => s.channels.map((c, i) => c[kind][n] ? i : -1).filter(i => i >= 0);

  // ---------- Efectos y matrices ----------
  // Cuánto efecto n lleva un canal en la sala, en dB respecto a su señal al salir del Mute: envío + bus + retorno
  function wet(s, i, n) {
    const b = s.buses[FXBUS + n], r = s.fx[n], parts = [s.channels[i].sends[FXBUS + n], b.fader, r.fader, ...(b.post ? [effFader(s, i)] : [])];
    return muted(s, i) || b.mute || r.mute || parts.some(v => v <= OFF) ? OFF : parts.reduce((t, v) => t + v, 0);
  }
  // Lo que llega de la sala a la matriz n, y sale por ella
  function mainToMtx(s, n) {
    const m = s.mtx[n], parts = [s.main.fader, s.main.mtx[n], m.fader];
    return s.main.mute || m.mute || parts.some(v => v <= OFF) ? OFF : parts.reduce((t, v) => t + v, 0);
  }

  // ---------- Respuesta de los filtros (las fórmulas de Web Audio, para calcular sin el navegador) ----------
  // Módulo en dB de un biquad en la frecuencia f. En los cortes (highpass, lowpass), q va en dB, como en Web Audio
  function biquadDb(type, f0, gain, q, f, fs = 48000) {
    const w0 = 2 * Math.PI * Math.min(f0, fs / 2 - 100) / fs, cos = Math.cos(w0), sin = Math.sin(w0), A = Math.pow(10, gain / 40);
    let b, a;
    if (type === 'peaking') {
      const al = sin / (2 * q);
      b = [1 + al * A, -2 * cos, 1 - al * A]; a = [1 + al / A, -2 * cos, 1 - al / A];
    } else if (type === 'lowshelf' || type === 'highshelf') {
      const al = sin / 2 * Math.SQRT2, r = 2 * Math.sqrt(A) * al, hi = type === 'highshelf' ? 1 : -1;
      b = [A * ((A + 1) + hi * (A - 1) * cos + r), -hi * 2 * A * ((A - 1) + hi * (A + 1) * cos), A * ((A + 1) + hi * (A - 1) * cos - r)];
      a = [(A + 1) - hi * (A - 1) * cos + r, hi * 2 * ((A - 1) - hi * (A + 1) * cos), (A + 1) - hi * (A - 1) * cos - r];
    } else {
      const al = sin / (2 * Math.pow(10, q / 20)), up = type === 'highpass' ? 1 : -1;
      b = [(1 + up * cos) / 2, -up * (1 + up * cos), (1 + up * cos) / 2]; a = [1 + al, -2 * cos, 1 - al];
    }
    const w = 2 * Math.PI * f / fs, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    const mag = k => Math.hypot(k[0] + k[1] * c1 + k[2] * c2, -k[1] * s1 - k[2] * s2);
    return 20 * Math.log10(mag(b) / mag(a));
  }
  const WEB = { peq: 'peaking', lshv: 'lowshelf', hshv: 'highshelf', lcut: 'highpass', hcut: 'lowpass' };
  // Lo que hace la EQ de un canal (con su Low Cut) en la frecuencia f, en dB
  function eqDb(c, f) {
    let t = c.lowcut.on ? biquadDb('highpass', c.lowcut.f, 0, -3, f) : 0;
    if (c.eq.on) for (const b of c.eq.bands) t += biquadDb(WEB[b.type], b.f, b.g, WEB[b.type].endsWith('pass') ? -3 : b.q, f);
    return t;
  }

  // ---------- Acople: un bus que suena delante de un micro ----------
  // s.ring = { bus, ch, k, modes: [{ f, g, q }] }. El sonido del bus llega al micrófono del canal ch con k dB de pérdida
  // (altavoz, distancia, sensibilidad) y la sala lo refuerza en unas pocas frecuencias (modes). Si lo que da la vuelta
  // completa a ese camino no llega a perder nada (0 dB o más) en alguna frecuencia, ahí empieza a pitar.
  // La ganancia de la vuelta en cada una, en dB: previo + EQ del canal + envío + fader del bus + camino + refuerzo
  function ringMargin(s) {
    const r = s.ring;
    if (!r) return null;
    const c = s.channels[r.ch], b = s.buses[r.bus], send = c.sends[r.bus];
    if (muted(s, r.ch) || b.mute || send <= OFF || b.fader <= OFF) return { worst: OFF, at: 0, modes: r.modes.map(m => ({ f: m.f, lg: OFF })) };
    const base = c.gain + send + b.fader + r.k + (b.post ? effFader(s, r.ch) : 0);
    const modes = r.modes.map(m => ({ f: m.f, lg: base + eqDb(c, m.f) + r.modes.reduce((t, n) => t + biquadDb('peaking', n.f, n.g, n.q, m.f), 0) }));
    const w = modes.reduce((a, m) => m.lg > a.lg ? m : a);
    return { worst: w.lg, at: w.f, modes };
  }

  // ---------- La mezcla de sala: para comprobar que una mezcla de monitor no la ha movido ----------
  const mixSnapshot = s => ({ main: { fader: s.main.fader, mute: s.main.mute }, mc: { fader: s.mc.fader, mute: s.mc.mute }, fx: s.fx.map(({ fader, mute }) => ({ fader, mute })), ch: s.channels.map((c, i) => ({ fader: c.fader, mute: c.mute, pan: c.pan, lr: c.lr, mono: c.mono, mlevel: c.mlevel, eff: effFader(s, i), silent: muted(s, i) })) });
  function mixDiff(s, snap) {
    const out = [];
    const db = (who, was, now) => { if (Math.abs(was - now) > .6) out.push(`el fader ${who} estaba en ${fmtDb(was)} y está en ${fmtDb(now)}`); };
    db('Main', snap.main.fader, s.main.fader);
    if (s.channels.some(c => c.mono) && (snap.mc.mute !== s.mc.mute || Math.abs(snap.mc.fader - s.mc.fader) > .6)) out.push('has cambiado el bus Mono/C');
    s.fx.forEach((x, n) => { if (Math.abs(x.fader - snap.fx[n].fader) > .6 || x.mute !== snap.fx[n].mute) out.push(`has cambiado el retorno del efecto ${n + 1}`); });
    if (snap.main.mute !== s.main.mute) out.push('has cambiado el Mute del Main');
    s.channels.forEach((c, i) => {
      const w = snap.ch[i], who = `del canal ${i + 1} (${c.name})`;
      db(who, w.fader, c.fader);
      if (w.mute !== c.mute) out.push(`has cambiado el Mute ${who}`);
      else if (w.silent !== muted(s, i)) out.push(`con tus grupos, el canal ${i + 1} (${c.name}) ha cambiado: ahora ${muted(s, i) ? 'está callado' : 'suena'}`);
      if (Math.abs(w.fader - c.fader) <= .6 && Math.abs(w.eff - effFader(s, i)) > .6) out.push(`con tus DCA, el canal ${i + 1} (${c.name}) ha pasado de ${fmtDb(w.eff)} a ${fmtDb(effFader(s, i))}`);
      if (Math.abs(w.pan - c.pan) > 2) out.push(`has cambiado el Pan ${who}`);
      if (w.lr !== c.lr) out.push(`has cambiado el envío a LR ${who}`);
      if (w.mono !== c.mono || (c.mono && Math.abs(w.mlevel - c.mlevel) > .6)) out.push(`has cambiado el Mono Bus ${who}`);
    });
    return out;
  }

  // ---------- Guardar, exportar e importar ----------
  const MARK = 'isde-mesa';
  const pack = s => ({ mesa: MARK, v: 2, escena: copy(s) });   // v 2: con la banda grabada
  // Copia solo lo que tiene sentido: un archivo tocado a mano o de otra cosa no puede romper la mesa
  function unpack(data) {
    if (!data || data.mesa !== MARK || !data.escena || !Array.isArray(data.escena.channels)) throw new Error('El archivo no es una escena de esta mesa.');
    const from = data.escena, s = blank();
    const num = (v, [a, b], d) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d;
    const bool = (v, d) => typeof v === 'boolean' ? v : d;
    const name = (v, d) => typeof v === 'string' && v.trim() ? v.slice(0, 12) : d;
    const color = (v, d) => Object.hasOwn(COLORS, v) ? v : d;
    const strip = (to, f) => {
      if (!f) return;
      to.name = name(f.name, to.name); to.color = color(f.color, to.color);
      to.fader = num(f.fader, RANGES.fader, to.fader); to.mute = bool(f.mute, to.mute); to.solo = bool(f.solo, to.solo);
    };
    // Las escenas de antes de tener ruteo guardaban en cada canal lo que sonaba en su entrada
    s.inputs.forEach((x, i) => {
      const f = from.inputs?.[i] || { feed: from.channels[i]?.feed };
      if (f.src === 'libre' || sourceOf(f.src)) x.src = f.src;
      if (f.feed === 'gen' || Object.hasOwn(LOOPS, f.feed)) x.feed = f.feed;
      if (typeof f.name === 'string') x.name = f.name.slice(0, 12);
    });
    s.channels.forEach((c, i) => {
      const f = from.channels[i];
      if (!f) return;
      strip(c, f);
      if (Number.isInteger(f.in) && f.in >= -1 && f.in < NCH) c.in = f.in;
      c.gain = num(f.gain, RANGES.gain, c.gain); c.phase = bool(f.phase, c.phase); c.p48 = bool(f.p48, c.p48);
      c.lowcut.on = bool(f.lowcut?.on, c.lowcut.on); c.lowcut.f = num(f.lowcut?.f, RANGES.lowcut, c.lowcut.f);
      c.gate.on = bool(f.gate?.on, c.gate.on);
      for (const k in RANGES.gate) c.gate[k] = num(f.gate?.[k], RANGES.gate[k], c.gate[k]);
      c.eq.on = bool(f.eq?.on, c.eq.on);
      c.eq.bands.forEach((b, n) => {
        const fb = f.eq?.bands?.[n];
        if (!fb) return;
        if (BAND_TYPES.includes(fb.type)) b.type = fb.type;
        for (const k in RANGES.eq) b[k] = num(fb[k], RANGES.eq[k], b[k]);
      });
      c.dyn.on = bool(f.dyn?.on, c.dyn.on); c.dyn.pre = bool(f.dyn?.pre, c.dyn.pre);
      for (const k in RANGES.dyn) c.dyn[k] = num(f.dyn?.[k], RANGES.dyn[k], c.dyn[k]);
      c.pan = num(f.pan, RANGES.pan, c.pan); c.lr = bool(f.lr, c.lr);
      c.mono = bool(f.mono, c.mono); c.mlevel = num(f.mlevel, RANGES.fader, c.mlevel);
      c.sends = c.sends.map((d, n) => num(f.sends?.[n], RANGES.fader, d));
      c.dca = c.dca.map((d, n) => bool(f.dca?.[n], d)); c.mg = c.mg.map((d, n) => bool(f.mg?.[n], d));
    });
    s.dca.forEach((d, i) => strip(d, from.dca?.[i]));
    s.mg.forEach((g, i) => { const f = from.mg?.[i]; if (!f) return; g.name = name(f.name, g.name); g.color = color(f.color, g.color); g.on = bool(f.on, g.on); });
    const toMtx = (to, f) => { to.mtx = to.mtx.map((d, n) => num(f?.mtx?.[n], RANGES.fader, d)); };
    s.buses.forEach((b, i) => { const f = from.buses?.[i]; strip(b, f); toMtx(b, f); b.post = bool(f?.post, b.post); });
    s.fx.forEach((x, i) => {
      const f = from.fx?.[i];
      if (f) {
        strip(x, f);
        if (Object.hasOwn(FX_TYPES, f.type)) x.type = f.type;
        for (const k in RANGES.fx) x[k] = num(f[k], RANGES.fx[k], x[k]);
      } else {
        // Una escena de antes de los efectos: si ya usaba ese bus para otra cosa, sigue siendo un bus normal y su efecto no suena
        const b = s.buses[FXBUS + i];
        if (s.channels.some(c => c.sends[FXBUS + i] > OFF)) { b.post = false; x.mute = true; }
        else if (/^Bus \d+$/.test(b.name)) Object.assign(b, { name: 'FX ' + (i + 1), color: 'cy' });
      }
    });
    s.mtx.forEach((m, i) => strip(m, from.mtx?.[i]));
    strip(s.main, from.main);
    toMtx(s.main, from.main);
    s.main.name = 'Main LR';
    strip(s.mc, from.mc);
    s.mc.name = 'Mono/C';
    return s;
  }

  // ---------- Comparar con una mesa buena (los casos hechos por quien da clase) ----------
  // Se compara lo que suena, no los botones: da igual por qué camino se llegue. Los márgenes son los que apenas se notan
  const TEST_F = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
  function compare(s, good) {
    const out = [], near = (a, b, t) => (a <= -50 && b <= -50) || Math.abs(a - b) <= t;
    const add = (at, checks) => { const what = checks.filter(([ok]) => !ok).map(([, name]) => name); if (what.length) out.push({ at, what }); };
    const strip = (a, b) => [[a.mute === b.mute, 'Mute'], [a.mute || near(a.fader, b.fader, 3), 'fader'], [a.solo === b.solo, 'Solo']];
    s.channels.forEach((c, i) => {
      const g = good.channels[i], quiet = muted(s, i) && muted(good, i);
      add(`canal ${i + 1} (${g.name})`, [
        [wired(s, i) === wired(good, i), 'entrada conectada (Routing)'],
        [wired(s, i) !== wired(good, i) || near(inputPeak(s, i), inputPeak(good, i), 3), 'entrada (Gain o 48V)'],
        [c.phase === g.phase, 'fase'],
        [TEST_F.every(f => near(eqDb(c, f), eqDb(g, f), 3)), 'tono (EQ o Low Cut)'],
        [c.gate.on === g.gate.on && (!c.gate.on || (near(c.gate.thr, g.gate.thr, 6) && near(c.gate.range, g.gate.range, 15))), 'puerta'],
        [c.dyn.on === g.dyn.on && (!c.dyn.on || (near(c.dyn.thr, g.dyn.thr, 6) && near(c.dyn.makeup, g.dyn.makeup, 4) && Math.abs(Math.log2(c.dyn.ratio / g.dyn.ratio)) <= 1)), 'compresor'],
        [muted(s, i) === muted(good, i), 'Mute'],
        [quiet || near(effFader(s, i), effFader(good, i), 3), 'volumen (fader o DCA)'],
        [quiet || near(c.pan, g.pan, 20), 'Pan'],
        [c.lr === g.lr, 'envío a la sala'],
        [c.mono === g.mono && (!c.mono || near(c.mlevel, g.mlevel, 3)), 'envío a Mono'],
        [c.solo === g.solo, 'Solo'],
        [c.sends.every((v, n) => near(v, g.sends[n], 4)), 'envíos a los buses']
      ]);
    });
    const toMtx = (a, b) => [a.mtx.every((v, n) => near(v, b.mtx[n], 4)), 'envíos a las matrices'];
    s.buses.forEach((b, i) => add(`bus ${i + 1} (${good.buses[i].name})`, [...strip(b, good.buses[i]), [b.post === good.buses[i].post, 'PRE o POST'], toMtx(b, good.buses[i])]));
    s.fx.forEach((x, i) => {
      const g = good.fx[i], ratio = k => Math.abs(Math.log2(Math.max(x[k], 1e-3) / Math.max(g[k], 1e-3))) <= .5;
      add(`efecto ${i + 1} (${g.name})`, [...strip(x, g), [x.type === g.type, 'tipo de efecto'],
        [x.type !== g.type || FX_TYPES[x.type].keys.every(k => k === 'pre' ? near(x.pre, g.pre, 30) : k === 'feed' ? near(x.feed, g.feed, 12) : ratio(k)), 'ajustes del efecto']]);
    });
    s.mtx.forEach((m, i) => add(`matriz ${i + 1} (${good.mtx[i].name})`, strip(m, good.mtx[i])));
    add('Main', [...strip(s.main, good.main), toMtx(s.main, good.main)]);
    if ([...s.channels, ...good.channels].some(c => c.mono)) add('Mono/C', strip(s.mc, good.mc));
    return out;
  }
  const inWords = diff => diff.map(d => `${d.at}: ${d.what.join(', ')}`);

  // Un caso en un archivo: el enunciado, la mesa buena y la estropeada
  const CASE_MARK = 'isde-mesa-caso';
  const CASE_TEXT = { title: 60, who: 60, says: 240, story: 900 };
  const clean = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
  function cleanCase(text) {
    const t = Object.fromEntries(Object.entries(CASE_TEXT).map(([k, max]) => [k, clean(text?.[k], max)]));
    t.hints = (Array.isArray(text?.hints) ? text.hints : []).slice(0, 3).map(h => clean(h, 240)).filter(Boolean);
    if (!t.title || !t.says) throw new Error('Al caso le falta el título o lo que se dice.');
    return t;
  }
  function packCase(text, good, broken) {
    const t = cleanCase(text);
    if (!compare(broken, good).length) throw new Error('La mesa de ahora suena igual que la buena: estropea algo antes de exportar.');
    return { mesa: CASE_MARK, v: 1, texto: t, buena: pack(good), estropeada: pack(broken) };
  }
  function unpackCase(data) {
    if (!data || data.mesa !== CASE_MARK) throw new Error('El archivo no es un caso de esta mesa.');
    const out = { text: cleanCase(data.texto), good: unpack(data.buena), broken: unpack(data.estropeada) };
    if (!compare(out.broken, out.good).length) throw new Error('En este caso no hay nada que arreglar.');
    return out;
  }

  // ---------- Modo profe: la escena en texto ----------
  const hz = f => f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 1 : 2) + ' kHz' : Math.round(f) + ' Hz';
  const fmtPan = p => Math.abs(p) < 1 ? 'centro' : Math.abs(Math.round(p)) + (p < 0 ? ' % izquierda' : ' % derecha');
  function describe(s) {
    const yn = v => v ? 'sí' : 'no';
    const toMtx = x => { const m = x.mtx.map((v, n) => v > OFF ? `Mtx ${n + 1} ${fmtDb(v)}` : '').filter(Boolean); return m.length ? ' · a matrices: ' + m.join(', ') : ''; };
    const out = [`MAIN LR: fader ${fmtDb(s.main.fader)}${s.main.mute ? ' · MUTE' : ''}${toMtx(s.main)}`, ''];
    // Lo que está sin usar no se cuenta canal a canal
    const used = s.channels.map((c, i) => c.fader > OFF || c.in !== i || !!wired(s, i));
    s.buses.forEach((b, i) => (i < 8 || b.fader !== 0 || b.mute || b.solo || s.channels.some(c => c.sends[i] > OFF)) && out.push(`BUS ${i + 1} «${b.name}»: fader ${fmtDb(b.fader)}${b.mute ? ' · MUTE' : ''}${b.solo ? ' · SOLO' : ''} · envíos ${b.post ? 'POST' : 'PRE'} fader${toMtx(b)}`));
    s.fx.forEach((x, n) => {
      if (!s.channels.some(c => c.sends[FXBUS + n] > OFF) && x.fader === 0 && !x.mute && !x.solo) return;
      const set = x.type === 'delay' ? `tiempo ${Math.round(x.time)} ms, repetición ${Math.round(x.feed)} %` : `decay ${x.decay.toFixed(1)} s, pre delay ${Math.round(x.pre)} ms`;
      out.push(`EFECTO ${n + 1} «${x.name}» (${FX_TYPES[x.type].label}): ${set}, filtros ${hz(x.lcut)} a ${hz(x.hcut)} · retorno ${fmtDb(x.fader)}${x.mute ? ' · MUTE' : ''}${x.solo ? ' · SOLO' : ''}`);
    });
    s.mtx.forEach((m, n) => {
      if (![s.main, ...s.buses].some(x => x.mtx[n] > OFF) && m.fader === 0 && !m.mute && !m.solo) return;
      out.push(`MATRIZ ${n + 1} «${m.name}»: fader ${fmtDb(m.fader)}${m.mute ? ' · MUTE' : ''}${m.solo ? ' · SOLO' : ''}`);
    });
    s.dca.forEach((d, n) => { const m = members(s, 'dca', n); if (m.length || d.fader !== 0 || d.mute) out.push(`DCA ${n + 1} «${d.name}»: fader ${fmtDb(d.fader)}${d.mute ? ' · MUTE' : ''} · canales: ${m.map(i => i + 1).join(', ') || 'ninguno'}`); });
    s.mg.forEach((g, n) => { const m = members(s, 'mg', n); if (m.length || g.on) out.push(`MUTE GROUP ${n + 1} «${g.name}»${g.on ? ' · ACTIVO' : ''} · canales: ${m.map(i => i + 1).join(', ') || 'ninguno'}`); });
    s.channels.forEach((c, i) => {
      if (!used[i]) return;
      const pk = inputPeak(s, i);
      out.push('', `CANAL ${i + 1} «${c.name}»: fader ${fmtDb(c.fader)}${effFader(s, i) !== c.fader ? ` (con DCA, ${fmtDb(effFader(s, i))})` : ''}${c.mute ? ' · MUTE' : muted(s, i) ? ' · CALLADO POR UN GRUPO' : ''}${c.solo ? ' · SOLO' : ''}${c.lr ? '' : ' · SIN ENVÍO A LR'}`);
      out.push(`  Entrada: ${inputName(c.in)}${inputOf(s, i)?.name ? ` (${inputOf(s, i).name})` : ''}`);
      out.push(`  Gain ${fmtDb(c.gain)} (picos ${fmtDb(pk, ' dBFS')}${pk > 0 ? ', RECORTA' : ''}) · 48V ${yn(c.p48)} · Ø ${yn(c.phase)} · Low Cut ${c.lowcut.on ? hz(c.lowcut.f) : 'no'} · Pan ${fmtPan(c.pan)}`);
      if (c.gate.on) out.push(`  Gate: threshold ${fmtDb(c.gate.thr)}, range ${Math.round(c.gate.range)} dB, attack ${c.gate.att.toFixed(1)} ms, hold ${Math.round(c.gate.hold)} ms, release ${Math.round(c.gate.rel)} ms`);
      const eq = c.eq.bands.map((b, n) => b.type === 'lcut' || b.type === 'hcut' ? `${BAND_NAMES[n]} ${EQ_TYPES[b.type]} ${hz(b.f)}` : Math.abs(b.g) >= .5 ? `${BAND_NAMES[n]} ${EQ_TYPES[b.type]} ${hz(b.f)} ${fmtDb(b.g)} Q ${b.q.toFixed(1)}` : '').filter(Boolean);
      if (c.eq.on && eq.length) out.push('  EQ: ' + eq.join(' · '));
      if (c.dyn.on) out.push(`  Dynamics (${c.dyn.pre ? 'PRE' : 'POST'} EQ): threshold ${fmtDb(c.dyn.thr)}, ratio ${c.dyn.ratio}:1, attack ${Math.round(c.dyn.att)} ms, hold ${Math.round(c.dyn.hold)} ms, release ${Math.round(c.dyn.rel)} ms, make-up ${fmtDb(c.dyn.makeup)}`);
      const sends = c.sends.map((v, n) => v > OFF ? `Bus ${n + 1} ${fmtDb(v)}` : '').filter(Boolean);
      if (sends.length) out.push('  Envíos: ' + sends.join(' · '));
      if (c.mono) out.push(`  Mono Bus: ${fmtDb(c.mlevel)}`);
    });
    const idle = used.map((u, i) => u ? 0 : i + 1).filter(Boolean);
    if (idle.length) out.push('', 'CANALES SIN USAR: ' + idle.join(', '));
    return out.join('\n');
  }

  const api = { OFF, NCH, NBUS, NLOCAL, NDCA, NMG, NFX, NMTX, FXBUS, FX_TYPES, clearSolo, wet, mainToMtx, inDca, inMg, muted, effFader, members, clamp, posToDb, dbToPos, fmtDb, fmtPan, hz, RANGES, EQ_TYPES, BAND_NAMES, BAND_TYPES, RATIOS, COLORS, COLOR_NAMES,
    SOURCES, LOOPS, SONGS, loopOf, blank, copy, sourceOf, inputOf, rawPeak, inputPeak, wired, inputName, clipping, anySolo, biquadDb, eqDb, ringMargin, mixSnapshot, mixDiff, pack, unpack, compare, inWords, packCase, unpackCase, describe };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Estado = api;
})();
