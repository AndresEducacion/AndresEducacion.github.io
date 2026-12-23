// Lógica del banco de montaje: qué aparatos hay, por dónde va la señal, cuándo suena un chasquido y los niveles.
// No toca la página (la dibuja juego.js), así que también se puede probar con node.
(() => {
  // ---------- Catálogo ----------
  // Los tipos de aparato: sus conectores (id: [cable, si es salida, rótulo corto, nombre]) y cómo se comportan.
  //   mic     da nivel de micrófono: tiene que pasar por un canal de la mesa
  //   phantom sin los 48 V del canal no da señal
  //   power   tiene interruptor
  // En el nombre, «*» es el nombre del aparato y «~», ese nombre con su «de» («de la etapa»)
  const TYPES = {
    dinamico: { family: 'src', mic: true, ports: { o: ['xlr', true, 'XLR', '*'] } },
    condensador: { family: 'src', mic: true, phantom: true, ports: { o: ['xlr', true, 'XLR', '*'] } },
    instrumento: { family: 'src', ports: { o: ['jack', true, 'Jack', '*'] } },
    di: { family: 'di', mic: true, phantom: true, ports: { i: ['jack', false, 'Jack', 'Entrada ~'], o: ['xlr', true, 'XLR', 'Salida ~'] } },
    mesa: { family: 'desk', power: true, ports: {} },   // sus conectores dependen del nivel: ver PORTS
    etapa: { family: 'amp', power: true, ports: { i: ['xlr', false, 'Entrada', 'Entrada ~'], a: ['speakon', true, 'A', 'Salida A ~'], b: ['speakon', true, 'B', 'Salida B ~'] } },
    activo: { family: 'spk', power: true, ports: { i: ['xlr', false, 'Entrada', 'Entrada ~'] } },
    pasivo: { family: 'spk', ports: { i: ['speakon', false, 'Entrada', '*'] } },
    panel: { family: 'desk', ports: {} }
  };
  // Los aparatos que puede usar un nivel. «name» es su rótulo; «the» y «of», para decirlo dentro de una frase;
  // «short», para los objetivos. «src» es la fuente que da. «from» es la salida que lo alimenta con todo bien montado
  // y «ch», el canal al que va. «off», cómo se llama el objetivo de apagarlo
  const GEAR = {
    mic: { type: 'dinamico', name: 'Micro de voz', the: 'el micro de voz', src: 'mic', ch: 'ch1' },
    con: { type: 'condensador', name: 'Micro aéreo', the: 'el micro aéreo', src: 'con', ch: 'ch2' },
    bass: { type: 'instrumento', name: 'Bajo', the: 'el bajo', src: 'bass' },
    di: { type: 'di', name: 'Caja de inyección', the: 'la caja de inyección', of: 'de la DI', from: 'bass.o', ch: 'ch3' },
    gtr: { type: 'dinamico', name: 'Micro de guitarra', the: 'el micro de guitarra', src: 'gtr', ch: 'ch4' },
    mic2: { type: 'dinamico', name: 'Micro de coro', the: 'el micro de coro', src: 'mic2', ch: 'ch5' },
    con2: { type: 'condensador', name: 'Micro de platos', the: 'el micro de platos', src: 'con2', ch: 'ch6' },
    bombo: { type: 'dinamico', name: 'Micro de bombo', the: 'el micro de bombo', src: 'bombo', ch: 'ch4' },
    caja: { type: 'dinamico', name: 'Micro de caja', the: 'el micro de caja', src: 'caja', ch: 'ch5' },
    tom: { type: 'dinamico', name: 'Micro de tom', the: 'el micro de tom', src: 'tom', ch: 'ch6' },
    desk: { type: 'mesa', name: 'Mesa', the: 'la mesa', of: 'de la mesa', off: 'Mesa apagada' },
    fil: { type: 'panel', name: 'Filtros del canal', the: 'el panel de filtros' },
    amp: { type: 'etapa', name: 'Etapa', the: 'la etapa', of: 'de la etapa', from: 'main.o', off: 'Etapa apagada' },
    mon: { type: 'activo', name: 'Monitor activo', the: 'el monitor', of: 'del monitor', short: 'monitor', from: 'aux.o', off: 'Monitor apagado' },
    mon2: { type: 'activo', name: 'Segundo monitor', the: 'el segundo monitor', of: 'del segundo monitor', short: 'segundo monitor', from: 'aux2.o', off: 'Segundo monitor apagado' },
    pal: { type: 'pasivo', name: 'PA izquierda', the: 'la PA izquierda', short: 'PA izq.', from: 'amp.a' },
    par: { type: 'pasivo', name: 'PA derecha', the: 'la PA derecha', short: 'PA dcha.', from: 'amp.b' }
  };
  // Cómo se llama cada fuente, con y sin artículo
  const SRC = { mic: 'voz', con: 'ambiente', bass: 'bajo', gtr: 'guitarra', mic2: 'coro', con2: 'platos', bombo: 'bombo', caja: 'caja', tom: 'tom' };
  const ART = { mic: 'la voz', con: 'el ambiente', bass: 'el bajo', gtr: 'la guitarra', mic2: 'el coro', con2: 'los platos', bombo: 'el bombo', caja: 'la caja', tom: 'el tom' };
  const CABLES = { xlr: 'XLR', jack: 'jack de instrumento', speakon: 'Speakon' };
  const typeOf = id => TYPES[GEAR[id].type];

  // Todos los conectores posibles: cable, si es salida, en qué aparato está, nombre completo y rótulo corto.
  // La mesa tiene los canales y las salidas AUX que diga el nivel, hasta estos
  const MAX_CH = 8, MAX_AUX = 3;
  const PORTS = {};
  for (const id in GEAR) for (const [k, [cable, out, label, full]] of Object.entries(typeOf(id).ports))
    PORTS[`${id}.${k}`] = [cable, out, id, full.replace('*', GEAR[id].name).replace('~', GEAR[id].of), label];
  for (let n = 1; n <= MAX_CH; n++) PORTS[`ch${n}.i`] = ['xlr', false, 'desk', 'Canal ' + n, ''];
  PORTS['main.o'] = ['xlr', true, 'desk', 'MAIN de la mesa', 'Main'];
  // Cada salida AUX es una mezcla con su propio envío en los canales
  const AUX = Array.from({ length: MAX_AUX }, (_, i) => ({ out: `aux${i ? i + 1 : ''}.o`, send: `send${i ? i + 1 : ''}` }));
  AUX.forEach(({ out }, i) => { PORTS[out] = ['xlr', true, 'desk', `AUX ${i ? i + 1 + ' ' : ''}de la mesa`, `Aux${i ? ' ' + (i + 1) : ''}`]; });

  const nodeOf = p => PORTS[p][2];
  const kindOf = p => GEAR[nodeOf(p)].type;
  const chOf = p => /^ch\d+\.i$/.test(p) ? p.slice(0, -2) : '';
  const isMicOut = p => PORTS[p][1] && !!typeOf(nodeOf(p)).mic;
  const isLineOut = p => PORTS[p][1] && nodeOf(p) === 'desk';
  const isAmpOut = p => PORTS[p][1] && kindOf(p) === 'etapa';

  const ALL = ['mic', 'con', 'bass', 'di', 'desk', 'amp', 'mon', 'pal', 'par'];
  const PHASES = [
    { name: 'El local de ensayo', about: 'La base: señal, cables, mesa y monitor.' },
    { name: 'El bar', about: 'Filtros: quitar lo que sobra sin estropear lo que suena.' },
    { name: 'La sala de conciertos', about: 'Ecualizador: retocar una zona del sonido y dejar el resto igual.' },
    { name: 'El teatro', about: 'Puerta de ruido: que un canal calle cuando su fuente no suena.' },
    { name: 'La plaza', about: 'Compresor: acercar lo flojo y lo fuerte sin quitarle la vida.' }
  ];

  // ---------- Filtros ----------
  // Frecuencias que se pueden elegir en cada filtro, en hercios
  const HPF = [40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630];
  const LPF = [2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000];
  // Hasta dónde se puede recortar cada fuente sin estropearla
  const KEEP = { mic: { hpf: 160, lpf: 6300 }, con: { hpf: 200, lpf: 12500 }, bass: { hpf: 40, lpf: 3150 }, gtr: { hpf: 100, lpf: 5000 }, mic2: { hpf: 160, lpf: 6300 }, con2: { hpf: 315, lpf: 12500 }, bombo: { hpf: 40, lpf: 6300 }, caja: { hpf: 125, lpf: 10000 }, tom: { hpf: 63, lpf: 8000 } };
  // Cuánto deja pasar cada filtro en una frecuencia, en energía (curva de Butterworth de 12 o 24 dB por octava)
  const pass = (f, hz) => (f.hpf ? 1 / (1 + (f.hpf / hz) ** (f.slope / 3)) : 1) * (f.lpf ? 1 / (1 + (hz / f.lpf) ** (f.slope / 3)) : 1);
  // Los ruidos: de qué frecuencias están hechos ([hercios, fuerza]; sonido.js los genera con esto mismo), la zona que
  // se pinta en rojo y cuántos decibelios hay que quitarles para que dejen de molestar. El retumbe es tan fuerte que
  // con 12 dB por octava obliga a subir demasiado
  const NOISE = {
    golpes: { tones: [[40, .7], [80, .35]], band: [30, 90], need: 10.5 },
    retumbe: { tones: [[40, .6], [63, .36]], band: [30, 100], need: 21 },
    soplido: { tones: [[11000, 1], [15000, 1]], band: [10000, 19000], need: 8 }
  };
  const energy = (tones, f) => tones.reduce((t, [hz, a]) => t + a * a * (f ? pass(f, hz) : 1), 0);
  // Cuántos decibelios le quitan los filtros a un ruido
  const cutBy = (f, kind) => -10 * Math.log10(energy(NOISE[kind].tones, f) / energy(NOISE[kind].tones));
  const clean = (f, kind) => cutBy(f, kind) >= NOISE[kind].need;
  const thin = (f, id) => f.hpf > KEEP[id].hpf;
  const dull = (f, id) => f.lpf > 0 && f.lpf < KEEP[id].lpf;

  // ---------- Ecualizador ----------
  // Una banda de campana por canal: frecuencia, nivel en dB y anchura (Q: cuanto más alta, más estrecha)
  const EQ = {
    f: [80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500],
    g: Array.from({ length: 25 }, (_, i) => i - 12),
    q: [.7, 1, 1.4, 2, 3, 4, 6, 8]
  };
  const hz = f => f >= 1000 ? `${String(f / 1000).replace('.', ',')} kHz` : `${f} Hz`;
  // Lo que suma una campana en una frecuencia, en dB (la misma curva que hace el navegador)
  function bell({ f, g, q }, at) {
    const x = at / f, A = 10 ** (g / 40), top = (1 - x * x) ** 2;
    return 10 * Math.log10((top + (x * A / q) ** 2) / (top + (x / (A * q)) ** 2));
  }
  // Cómo queda una fuente: lo que trae («tone», una zona de más o de menos) y lo que le hace la banda
  const shape = (tone, eq, at) => (tone ? bell(tone, at) : 0) + eq.reduce((t, b) => t + bell(b, at), 0);
  const OCT = Array.from({ length: 51 }, (_, i) => 50 * 2 ** (i / 6));
  const SPARE = 3.5, LOSS = -4.5;
  // La frecuencia en la que todavía sobra algo, o nada. Una resonancia se oye aunque sea estrecha
  function excess(tone, eq) {
    const list = OCT.map(at => shape(tone, eq, at)), top = Math.max(...list);
    return top > SPARE ? OCT[list.indexOf(top)] : 0;
  }
  // La frecuencia en la que falta sonido, o nada. Se mira por tercios a cada lado: un corte muy estrecho casi no se
  // nota, y uno ancho sí. Solo cuenta la zona en la que esa fuente tiene algo útil
  function hollow(tone, eq, id) {
    const list = OCT.map(at => shape(tone, eq, at));
    let worst = LOSS, where = 0;
    for (let i = 2; i < list.length - 2; i++) {
      if (OCT[i] < KEEP[id].hpf || OCT[i] > KEEP[id].lpf) continue;
      const mean = (list[i - 2] + list[i - 1] + list[i] + list[i + 1] + list[i + 2]) / 5;
      if (mean < worst) { worst = mean; where = OCT[i]; }
    }
    return where;
  }
  // Dónde se reconoce mejor cada fuente: ahí es donde otra la puede tapar, y cuánta diferencia hace falta
  const SPOT = { mic: 2500, bass: 160 }, ROOM = 4;
  const close = (a, b) => Math.abs(Math.log2(a / b)) < .2;

  // ---------- Puerta de ruido ----------
  // El umbral en dB (el primero es la puerta apagada) y lo que tarda en cerrar, en milisegundos
  const GATE = { t: [-60, ...Array.from({ length: 16 }, (_, i) => -45 + i * 3)], r: [40, 80, 150, 250, 400, 600, 1000, 1600, 2500] };
  const OFF = GATE.t[0];
  // Cómo es cada fuente con su ganancia de siempre. Los niveles están medidos en las grabaciones que suenan: «hit» y
  // «soft», sus golpes fuertes y suaves; «leak», lo que se cuela de otra («from») en su micro. «tail» es lo que dura el
  // final de un golpe y «gap», el tiempo que hay hasta que vuelve a sonar la otra
  const DYN = {
    bombo: { hit: -4, soft: -14, leak: -22, from: 'caja', tail: 150, gap: 450 },
    caja: { hit: -4, soft: -14, leak: -25, from: 'charles', tail: 200, gap: 500 },
    tom: { hit: -4, soft: -16, leak: -22, from: 'caja', tail: 500, gap: 1500 },
    mic: { hit: -4, soft: -17, leak: -25, from: 'batería', tail: 500, gap: 1500 }
  };
  const FROM = { caja: 'la caja', charles: 'el charles', batería: 'la batería' };
  // Las demás suenan sin parar, con subidas y bajadas: su nivel en cada momento, y el rato más largo que pasa por debajo
  // de un umbral. Si la puerta aguanta abierta ese rato, no se nota
  const TURN = 1700;
  const steady = ms => -20 + 10 * Math.sin(2 * Math.PI * ms / TURN) + 5 * Math.sin(4 * Math.PI * ms / TURN + 1);
  function lull(t) {
    let run = 0, worst = 0;
    for (let ms = 0; ms < 2 * TURN; ms += 10) { run = steady(ms) > t ? 0 : run + 10; worst = Math.max(worst, run); }
    return worst > TURN ? Infinity : worst;
  }
  // Qué hace la puerta con una fuente. La señal llega más o menos fuerte según la ganancia: un paso son 2 dB
  function door(ch, id, usual) {
    const g = ch?.gate, d = DYN[id], on = !!g && g.t > OFF, shift = ch ? (ch.gain - usual) * 2 : 0, t = on ? g.t - shift : OFF;
    // Sin pausas no hay nada que limpiar: la puerta solo puede romper el sonido
    if (!d) return { on, t, r: g?.r, leak: false, eats: on && g.r < lull(t), cuts: false, shut: on && lull(t) === Infinity };
    return { on, t, r: g?.r, leak: t <= d.leak || g.r > d.gap, eats: on && t > d.soft, cuts: on && g.r < d.tail, shut: on && t > d.hit };
  }

  // ---------- Compresor ----------
  // El umbral en dB (a cero no llega nada), cuánto aprieta (la ratio) y lo que se sube a la salida
  const COMP = { t: Array.from({ length: 14 }, (_, i) => -39 + i * 3), r: [1.5, 2, 3, 4, 6, 10, 20], m: Array.from({ length: 16 }, (_, i) => i) };
  // Lo flojo y lo fuerte de cada fuente en cada canción, en dB: medido en las grabaciones con el mismo detector que usa
  // el compresor. Lo que no está aquí no pide compresor
  const RANGE = {
    folk: { mic: [-19, -6] }, hiphop: { bass: [-20, -6] }, soul: { mic: [-17, -6] },
    chase: { mic: [-20, -8], gtr: [-27, -14], bass: [-12, -8], mic2: [-12, -5] },
    devil: { mic: [-18, -8], gtr: [-23, -9], bass: [-10, -7], mic2: [-12, -5] },
    anybody: { mic: [-20, -9], gtr: [-29, -16], bass: [-11, -7], mic2: [-12, -5] }
  };
  // Cuánta diferencia se admite entre lo flojo y lo fuerte, cuánta hay que dejar y cuánto se puede bajar un pico
  const EVEN = 7, ALIVE = 3, MOST = 10;
  function squeeze(ch, range = [-14, -8], usual) {
    const c = ch?.comp || { t: 0, r: 1, m: 0 }, shift = ch ? (ch.gain - usual) * 2 : 0, t = c.t - shift, [quiet, loud] = range;
    const cut = level => Math.max(0, level - t) * (1 - 1 / c.r), gr = cut(loud), spread = loud - gr - quiet + cut(quiet);
    return { t, r: c.r, m: c.m, range, gr, spread, wide: spread > EVEN, flat: gr > MOST || (gr > 1 && spread < ALIVE), calm: loud - quiet <= EVEN, off: c.m - gr > 2 ? 1 : c.m - gr < -2 ? -1 : 0 };
  }

  // ---------- El estado ----------
  // s.nodes son los aparatos del nivel; s.ch, los canales de la mesa; s.aux, cuántas salidas AUX tiene; s.map, a qué
  // canal va cada fuente cuando no es el de siempre; s.range, lo flojo y lo fuerte de cada una en la canción que suena
  const channels = s => Object.keys(s.ch);
  const has = (s, type) => s.nodes.filter(id => GEAR[id].type === type);
  const blank = (nodes = ALL, nch = 3, aux = 1) => ({
    nodes, aux,
    cables: [], power: Object.fromEntries(nodes.filter(id => typeOf(id).power).map(id => [id, false])), main: 0,
    ch: Object.fromEntries(Array.from({ length: nch }, (_, i) => ['ch' + (i + 1),
      { gain: 0, fader: 0, ...Object.fromEntries(AUX.slice(0, aux).map(a => [a.send, 0])), mute: false, p48: false, hpf: 0, lpf: 0, slope: 12, eq: [{ f: 1000, g: 0, q: 1.4 }], gate: { t: OFF, r: 250 }, comp: { t: 0, r: 3, m: 0 } }])),
    noise: {}, tone: {},
    faults: []
  });
  // El mismo sistema sin filtros, ecualizador, puerta ni compresor, para comparar de oído
  const unfiltered = s => ({ ...s, ch: Object.fromEntries(channels(s).map(n => [n, { ...s.ch[n], hpf: 0, lpf: 0, eq: [], gate: null, comp: null }])) });
  // Los ajustes con los que suena bien cada canal
  const SET = {
    ch1: { gain: 5, fader: 7, send: 6 }, ch2: { gain: 4, fader: 6, p48: true }, ch3: { gain: 5, fader: 6, p48: true },
    ch4: { gain: 5, fader: 6 }, ch5: { gain: 5, fader: 6, send2: 6 }, ch6: { gain: 4, fader: 5, p48: true }
  };
  // Un sistema bien montado y sonando, con los aparatos que se digan
  const DRUMS = { bombo: { gain: 5, fader: 6 }, caja: { gain: 5, fader: 6 }, tom: { gain: 5, fader: 6 } };
  const chFor = (s, id) => s.map?.[id] || GEAR[id].ch;
  const setOf = id => DRUMS[id] || SET[GEAR[id].ch];
  function wired(nodes = ALL, nch = 3, aux = 1, map) {
    const s = blank(nodes, nch, aux);
    for (const id of nodes) {
      const g = GEAR[id];
      if (g.from && nodes.includes(nodeOf(g.from))) s.cables.push({ a: g.from, b: id + '.i' });
      const n = map?.[id] || g.ch;
      if (n && s.ch[n]) s.cables.push({ a: id + '.o', b: n + '.i' });
    }
    for (const id in s.power) s.power[id] = true;
    s.main = 7;
    for (const n of channels(s)) {
      // Con las fuentes en otros canales, los ajustes van con la fuente
      const id = map && nodes.find(id => GEAR[id].ch && (map[id] || GEAR[id].ch) === n), values = !map ? SET[n] : id ? setOf(id) : {};
      for (const k in values) if (k in s.ch[n]) s.ch[n][k] = values[k];
    }
    return s;
  }

  // La ganancia con la que suena bien cada fuente: la puerta se entiende a partir de ahí
  const usual = (s, id) => setOf(s.nodes.find(n => GEAR[n].src === id && GEAR[n].ch) || 'di').gain;

  // ---------- Por dónde va la señal ----------
  const into = (s, p) => s.cables.find(c => c.b === p);
  const from = (s, p) => s.cables.find(c => c.a === p);
  const good = c => !!c && !c.broken;
  const outsOf = id => Object.keys(typeOf(id).ports).filter(k => typeOf(id).ports[k][1]).map(k => `${id}.${k}`);
  // La phantom llega a una salida desde el canal en el que está enchufada
  function phantom(s, out) {
    const c = from(s, out);
    return !!(s.power.desk && good(c) && s.ch[chOf(c.b)]?.p48);
  }
  // Lo que sale de una fuente o de una caja de inyección
  function emits(s, out) {
    const id = nodeOf(out), type = typeOf(id);
    if (type.phantom && !phantom(s, out)) return null;
    if (GEAR[id].src) return GEAR[id].src;
    const c = into(s, id + '.i');
    return good(c) ? emits(s, c.a) : null;
  }
  function channelSource(s, n) {
    const c = into(s, n + '.i');
    return good(c) && isMicOut(c.a) ? emits(s, c.a) : null;
  }
  // Un micro que se oye demasiado fuerte en su monitor se vuelve a captar y pita
  const isMic = id => typeOf(id).mic && typeOf(id).family === 'src';
  // Pero no pita en cualquier nota, sino donde el micro, el altavoz y la sala refuerzan más. Cada micro tiene dos
  // frecuencias delicadas: [hercios, cuánto le falta a esa para llegar a la primera]
  const RING = { mic: [[2400, 0], [800, 1.5]], con: [[3600, 0], [1200, 1.5]], gtr: [[1600, 0], [500, 1.5]], mic2: [[2900, 0], [950, 1.5]], con2: [[5200, 0], [2100, 1.5]], bombo: [[250, 0], [80, 1.5]], caja: [[1000, 0], [250, 1.5]], tom: [[630, 0], [160, 1.5]] };
  // Lo que hace el canal en una frecuencia, en dB: filtros y, si la tiene, ecualización ([{ f, g, q }])
  function channelDb(ch, hz) {
    return 10 * Math.log10(pass(ch, hz)) + shape(null, ch.eq || [], hz);
  }
  // Hasta dónde aguanta un micro sin EQ, sumando ganancia y envío
  const limit = id => typeOf(id).phantom ? 10 : 15;
  // A qué frecuencia pita un micro en un monitor, o nada. Un paso de ganancia o de envío son 2 dB
  function ringing(ch, id, send) {
    if (!isMic(id)) return 0;
    // Lo que sube la salida del compresor también vuelve al monitor: en las pausas no hay nada que lo baje
    const over = ([hz, less]) => ch.gain + ch[send] + (ch.comp?.m || 0) / 2 - less + channelDb(ch, hz) / 2 - limit(id);
    const worst = RING[id].reduce((a, b) => over(b) > over(a) ? b : a);
    return over(worst) > -.5 ? worst[0] : 0;
  }
  function evaluate(s) {
    const CH = channels(s);
    const src = Object.fromEntries(CH.map(n => [n, channelSource(s, n)]));
    const meter = Object.fromEntries(CH.map(n => [n, s.power.desk && src[n] && s.ch[n].gain > 0 ? (s.ch[n].gain >= 9 ? 'hot' : 'on') : '']));
    const gates = Object.fromEntries(CH.map(n => [n, src[n] ? door(s.ch[n], src[n], usual(s, src[n])) : null]));
    const bus = (knob, level) => CH.filter(n => meter[n] && !gates[n].shut && !s.ch[n].mute && s.ch[n][knob] > 0).map(n => {
      const ring = knob !== 'fader' && ringing(s.ch[n], src[n], knob);
      return { id: src[n], clip: meter[n] === 'hot', vol: level(s.ch[n]), ...(ring ? { howl: true, ring } : {}), ...(knob !== 'fader' && isMic(src[n]) && s.ch[n].gain + s.ch[n][knob] > limit(src[n]) ? { loud: true } : {}) };
    });
    // Qué lleva cada salida: es lo que se ve correr por sus cables
    const port = { 'main.o': s.main > 0 ? bus('fader', c => c.fader * s.main / 100) : [] };
    for (const { out, send } of AUX.slice(0, s.aux)) port[out] = bus(send, c => c[send] / 10);
    const line = p => { const c = into(s, p); return good(c) && isLineOut(c.a) ? port[c.a] : []; };
    for (const id of has(s, 'etapa')) for (const out of outsOf(id)) port[out] = s.power[id] ? line(id + '.i') : [];
    for (const id of s.nodes) if (typeOf(id).mic || GEAR[id].src) {
      const heard = emits(s, id + '.o');
      port[id + '.o'] = heard ? [{ id: heard }] : [];
    }
    // Lo que suena en cada altavoz
    const spk = {};
    for (const id of has(s, 'activo')) spk[id] = s.power[id] ? line(id + '.i') : [];
    for (const id of has(s, 'pasivo')) { const c = into(s, id + '.i'); spk[id] = good(c) && isAmpOut(c.a) ? port[c.a] : []; }
    // Filtros de cada fuente (los del canal en el que está) y ruidos que todavía no se han quitado
    const fil = {}, noise = {}, eq = {}, gate = {}, comp = {};
    const idle = door(null, 'con');
    for (const id in SRC) {
      const c = s.ch[CH.find(n => src[n] === id)];
      fil[id] = c ? { hpf: c.hpf, lpf: c.lpf, slope: c.slope } : { hpf: 0, lpf: 0, slope: 12 };
      gate[id] = c ? gates[CH.find(n => src[n] === id)] : idle;
      comp[id] = squeeze(c, s.range?.[id], c && usual(s, id));
      // El ecualizador, lo que trae la fuente y dónde sobra o falta algo todavía
      const bands = (c?.eq || []).filter(b => b.g), tone = s.tone?.[id];
      eq[id] = { bands, tone, over: excess(tone, bands), low: hollow(tone, bands, id) };
      noise[id] = (s.noise?.[id] || []).filter(kind => !clean(fil[id], kind));
    }
    // «howl» es la frecuencia a la que pita algún monitor; «din», los ruidos que traen las fuentes, limpios o no
    const howl = has(s, 'activo').flatMap(id => spk[id]).find(x => x.howl)?.ring || 0;
    return { src, meter, port, spk, fil, eq, gate, comp, noise, din: s.noise || {}, howl };
  }

  // ---------- Objetivos ----------
  // Uno es [altavoz, fuente], [altavoz, fuente, false] si no debe sonar ahí, ['off', aparato],
  // ['sin', fuente, ruido] o ['entero', fuente]: que ni el filtro ni el ecualizador la estropeen.
  // Con el ecualizador: ['eq', fuente], que no le sobre nada; ['halla', fuente], la banda subida justo donde resuena;
  // ['limpio', fuente], que en sus pausas no se cuele otra; ['nivel', fuente], que llegue con su ganancia de siempre;
  // ['parejo', fuente], que lo flojo y lo fuerte se acerquen; ['volumen', fuente], que se recupere lo que baja el compresor;
  // ['sitio', fuente, la que la tapa] y ['fuerte', monitor, fuente], más nivel del que se puede dar sin EQ
  const here = (v, id) => Object.values(v.src).includes(id);
  const at = (v, id, hz) => shape(v.eq[id].tone, v.eq[id].bands, hz);
  function met(v, [spk, id, want = true], s) {
    if (spk === 'sin') return Object.values(v.src).includes(id) && clean(v.fil[id], want);
    if (spk === 'entero') return Object.values(v.src).includes(id) && !thin(v.fil[id], id) && !dull(v.fil[id], id) && !v.eq[id].low && !v.gate[id].eats && !v.gate[id].cuts && !v.comp[id].flat;
    if (spk === 'parejo') return here(v, id) && !v.comp[id].wide;
    if (spk === 'volumen') return here(v, id) && !v.comp[id].off;
    if (spk === 'limpio') return here(v, id) && !v.gate[id].leak;
    if (spk === 'nivel') return channels(s).some(n => v.src[n] === id && v.meter[n] === 'on' && s.ch[n].gain >= usual(s, id) - 1);
    if (spk === 'eq') return here(v, id) && !v.eq[id].over;
    if (spk === 'halla') return here(v, id) && v.eq[id].bands.some(b => b.g >= 3 && close(b.f, v.eq[id].tone.f));
    if (spk === 'sitio') return here(v, id) && here(v, want) && at(v, id, SPOT[id]) - at(v, want, SPOT[id]) >= ROOM;
    if (spk === 'fuerte') return v.spk[id].some(x => x.id === want && x.loud && !x.clip && !x.howl);
    if (spk === 'off') return id === 'p48' ? channels(s).every(n => !s.ch[n].p48) : !s.power[id];
    return want ? v.spk[spk].some(x => x.id === id && !x.clip && !x.howl) : !v.spk[spk].some(x => x.id === id);
  }
  const cap = t => t.replace(/^./, c => c.toUpperCase());
  function goalName([spk, id, want = true]) {
    if (spk === 'sin') return `${cap(SRC[id])} sin ${want}`;
    if (spk === 'entero') return `${cap(SRC[id])} natural`;
    if (spk === 'eq') return `${cap(SRC[id])} sin resonancia`;
    if (spk === 'halla') return 'Zona encontrada';
    if (spk === 'limpio') return `${cap(SRC[id])} sin ${DYN[id].from}`;
    if (spk === 'nivel') return `${cap(SRC[id])} con ganancia`;
    if (spk === 'parejo') return `${cap(SRC[id])} sin altibajos`;
    if (spk === 'volumen') return `${cap(SRC[id])} con su volumen`;
    if (spk === 'sitio') return `Sitio para ${ART[id]}`;
    if (spk === 'fuerte') return `${cap(SRC[want])} con más nivel en ${GEAR[id].short}`;
    if (spk === 'off') return id === 'p48' ? 'Phantom quitada' : GEAR[id].off;
    return want ? `${cap(SRC[id])} en ${GEAR[spk].short}` : `Sin ${SRC[id]} en ${GEAR[spk].short}`;
  }
  const solved = (s, level) => { const v = evaluate(s); return !v.howl && level.goals.every(g => met(v, g, s)); };
  // En los niveles en directo, la fuente que el público ha dejado de oír
  const silenced = (v, level) => (level.keep || []).find(id => !Object.keys(v.spk).some(k => GEAR[k].type === 'pasivo' && v.spk[k].some(x => x.id === id)));

  // ---------- Chasquidos ----------
  // Solo hay golpe si el transitorio tiene un camino abierto hasta un altavoz encendido
  const ampLive = (s, id) => s.power[id] && outsOf(id).some(o => good(from(s, o)));
  function heard(s, out) {
    const c = from(s, out);
    if (!good(c)) return '';
    const id = nodeOf(c.b), type = GEAR[id].type;
    if (type === 'etapa') return ampLive(s, id) ? 'la PA' : '';
    return type === 'activo' && s.power[id] ? GEAR[id].the : '';
  }
  // Lo que entra por un canal sale por donde ese canal esté abierto
  function through(s, n) {
    const ch = s.ch[n];
    if (!s.power.desk || ch.mute) return '';
    const where = (ch.fader > 0 && s.main > 0 && heard(s, 'main.o'))
      || AUX.slice(0, s.aux).reduce((w, { out, send }) => w || (ch[send] > 0 ? heard(s, out) : ''), '');
    return where ? `El canal ${n.slice(2)} estaba abierto hacia ${where}: siléncialo antes.` : '';
  }
  // Cada función devuelve por qué suena el chasquido, o nada si la maniobra es segura
  function plugDanger(s, { a, b }) {
    const n = chOf(b), id = nodeOf(b), type = GEAR[id].type, on = cap(GEAR[id].the);
    if (n) return through(s, n);
    // Una DI activa solo deja pasar el golpe si está alimentada
    if (type === 'di') return phantom(s, id + '.o') ? through(s, chOf(from(s, id + '.o').b)) : '';
    if (type === 'etapa') return ampLive(s, id) ? `${on} estaba encendida: apágala antes de tocar su entrada.` : '';
    if (type === 'activo') return s.power[id] ? `${on} estaba encendido: apágalo antes de tocar su entrada.` : '';
    if (isAmpOut(a)) return s.power[nodeOf(a)] && evaluate(s).port[a].length ? 'La etapa estaba sacando señal: baja el general o apágala antes de tocar un altavoz.' : '';
    return '';
  }
  function phantomDanger(s, n) {
    const c = into(s, n + '.i');
    return good(c) && isMicOut(c.a) ? through(s, n) : '';
  }
  const ORDER = 'La mesa se enciende antes que los amplificadores y se apaga después.';
  const busOuts = s => ['main.o', ...AUX.slice(0, s.aux).map(a => a.out)];
  const amps = s => Object.keys(s.power).filter(id => id !== 'desk');
  const powerDanger = (s, k) => k === 'desk' && busOuts(s).some(o => heard(s, o)) ? ORDER : '';
  // Orden equivocado aunque no suene nada: cuenta para el informe
  const wrongOrder = (s, k) => (k === 'desk' ? s.power.desk && amps(s).some(id => s.power[id]) : !s.power[k] && !s.power.desk) ? ORDER : '';
  // Qué maniobra es tocar un cable
  const plugKind = ({ a, b }) => chOf(b) || kindOf(b) === 'di' ? 'canal' : ['etapa', 'activo'].includes(kindOf(b)) ? 'entrada' : isAmpOut(a) ? 'altavoz' : '';

  // ¿Se puede unir un conector con otro? Devuelve el cable o el porqué no
  function connect(s, p, q) {
    const [type, isOut] = PORTS[p], [type2, isOut2] = PORTS[q];
    if (p === q) return { error: '' };
    // «wrong» marca los errores de concepto; un conector ya ocupado no lo es
    if (isOut === isOut2) return { wrong: true, error: isOut ? 'Eso son dos salidas. La señal va de una salida a una entrada.' : 'Eso son dos entradas. La señal va de una salida a una entrada.' };
    if (type !== type2) return { wrong: true, error: `No encaja: un extremo es ${CABLES[type]} y el otro ${CABLES[type2]}.` };
    const [a, b] = isOut ? [p, q] : [q, p];
    const busy = from(s, a) ? a : into(s, b) ? b : null;
    if (busy) return { error: `${PORTS[busy][3]} ya tiene un cable. Quítalo primero.` };
    let note = '';
    if (['etapa', 'activo'].includes(kindOf(b)) && isMicOut(a)) note = 'La señal de micrófono es muy débil: antes tiene que pasar por un previo de la mesa.';
    if (chOf(b) && isLineOut(a)) note = 'Estás devolviendo una salida de la mesa a una entrada.';
    return { cable: { a, b }, note };
  }

  // ---------- Niveles ----------
  const both = (...ids) => ids.flatMap(id => [['pal', id], ['par', id]]);
  const VOICE = ['mic', 'desk', 'amp', 'pal', 'par'];
  const BAND = [...both('mic', 'con', 'bass'), ['mon', 'mic']];
  const cable = (s, b) => s.cables.find(c => c.b === b);
  const cut = (s, b) => { cable(s, b).broken = true; };
  const pull = (s, b) => s.cables.splice(s.cables.indexOf(cable(s, b)), 1);

  // Desde cero en mitad de un nivel
  const clear = s => Object.assign(s, blank(s.nodes, channels(s).length, s.aux));   // s.map se queda como estaba
  // Para las pruebas de encendido y el tutorial: qué mando toca ahora
  const fader = 'input[data-ch="ch1"][data-k="fader"]';

  // Cada nivel es un trabajo con una o varias partes. Una parte con «setup» arranca con el sistema montado
  // y ese fallo; sin él, la primera empieza desde cero y las siguientes siguen con lo que ya esté montado.
  // Las partes «quick» son de tutorial: pasan sin ficha y marcan con «coach» el mando que hay que tocar
  const LEVELS = [
    { id: 'contacto', song: 'soul', chapter: 'Montar', name: 'Primer contacto', nodes: ['mic', 'desk', 'amp', 'pal'], parts: [
      { name: 'El fader', quick: true, goals: [['pal', 'mic']], coach: fader,
        brief: 'Todo está montado y encendido. Sube el fader del canal 1 para que la voz salga por el altavoz.',
        setup: s => { s.ch.ch1.fader = 0; },
        lesson: 'El fader decide cuánto de ese canal sale por los altavoces.' },
      { name: 'La ganancia', quick: true, goals: [['pal', 'mic']], coach: '.knob[data-ch="ch1"][data-k="gain"]',
        brief: 'El medidor del canal 1 no se mueve. Sube su ganancia arrastrando el mando hacia arriba, sin llegar al rojo.',
        setup: s => { s.ch.ch1.gain = 0; },
        lesson: 'La ganancia prepara la señal que entra: es lo primero que se ajusta.' },
      { name: 'El general', quick: true, goals: [['pal', 'mic']], coach: '[data-main]',
        brief: 'El canal tiene señal, pero no sale nada. Sube el fader general.',
        setup: s => { s.main = 0; },
        lesson: 'El general controla todo lo que va a la sala.' },
      { name: 'El silencio', quick: true, goals: [['pal', 'mic']], coach: '.tog.mute[data-ch="ch1"]',
        brief: 'Todo parece bien, pero el canal está silenciado. Ábrelo.',
        setup: s => { s.ch.ch1.mute = true; },
        lesson: 'Mute calla un canal sin perder sus ajustes.' },
      { name: 'Encender en orden', quick: true, goals: [['pal', 'mic']], coach: s => s.power.desk ? '[data-power="amp"]' : '[data-power="desk"]',
        brief: 'Enciende el equipo: primero la mesa y al final la etapa.',
        setup: s => { s.power.desk = false; s.power.amp = false; },
        lesson: 'La mesa se enciende antes que los amplificadores y se apaga después.' } ] },
    { id: 'voz', song: 'rnb', chapter: 'Montar', name: 'Primer cable', nodes: VOICE, parts: [
      { name: 'El micro', quick: true, goals: [['pal', 'mic']],
        coach: s => s.cables.some(c => c.a === 'mic.o') ? fader : '[data-p="mic.o"], [data-p="ch1.i"]',
        brief: 'Falta el cable del micro. Arrastra desde el micro hasta el canal 1 y después sube su fader.',
        setup: s => { pull(s, 'ch1.i'); s.ch.ch1.fader = 0; },
        lesson: 'La señal va siempre de una salida a una entrada, y se enchufa con el canal cerrado.' },
      { name: 'Hasta el altavoz', quick: true, goals: [['pal', 'mic']],
        coach: s => !s.cables.some(c => c.b === 'amp.i') ? '[data-p="main.o"], [data-p="amp.i"]' : !s.cables.some(c => c.b === 'pal.i') ? '[data-p="amp.a"], [data-p="pal.i"]' : '[data-power="amp"]',
        brief: 'Ahora el camino de salida: de MAIN a la etapa y de la etapa al altavoz izquierdo. Enciende la etapa lo último.',
        setup: s => { pull(s, 'amp.i'); pull(s, 'pal.i'); s.power.amp = false; },
        lesson: 'Mesa, etapa y altavoz: la etapa da la fuerza que el altavoz necesita.' },
      { name: 'Un altavoz', goals: [['pal', 'mic']], setup: clear,
        brief: 'Ahora entero y desde cero: lleva la voz hasta la PA izquierda, enciende en orden y sube niveles.',
        lesson: 'Se conecta con todo apagado, se enciende la mesa y por último la etapa.' },
      { name: 'Los dos lados', goals: both('mic'),
        brief: 'Ahora la voz tiene que salir por los dos altavoces de la PA. Antes de tocar un cable de altavoz, apaga la etapa.',
        lesson: 'La etapa tiene dos salidas: una para cada lado de la sala.' } ] },
    { id: 'phantom', song: 'funk', chapter: 'Montar', name: 'Condensador y bajo', nodes: ['mic', 'con', 'bass', 'di', 'desk', 'amp', 'pal', 'par'], parts: [
      { name: 'La phantom', quick: true, goals: both('mic', 'con'),
        coach: s => s.ch.ch2.p48 ? 'input[data-ch="ch2"][data-k="fader"]' : '.tog.p48[data-ch="ch2"]',
        brief: 'El micro aéreo no da señal porque necesita alimentación. Activa los 48 V del canal 2 y sube su fader.',
        setup: s => { s.ch.ch2.p48 = false; s.ch.ch2.fader = 0; },
        lesson: 'La phantom se activa con el canal cerrado.' },
      { name: 'La caja de inyección', quick: true, goals: both('mic', 'bass'),
        coach: s => !s.cables.some(c => c.b === 'di.i') ? '[data-p="bass.o"], [data-p="di.i"]' : !s.cables.some(c => c.a === 'di.o') ? '[data-p="di.o"], [data-p="ch3.i"]' : 'input[data-ch="ch3"][data-k="fader"]',
        brief: 'El bajo sale por jack y la mesa quiere XLR. Pasa por la caja de inyección hasta el canal 3 y sube su fader.',
        setup: s => { pull(s, 'di.i'); pull(s, 'ch3.i'); s.ch.ch3.fader = 0; },
        lesson: 'La caja de inyección convierte la señal del instrumento para la mesa.' },
      { name: 'El condensador', goals: both('mic', 'con'), setup: clear,
        brief: 'Monta la voz y el micro aéreo en la PA. El aéreo es de condensador: sin alimentación phantom no da señal.',
        lesson: 'El condensador necesita los 48 V de la mesa. El micro dinámico de voz funciona sin ellos.' },
      { name: 'El bajo', goals: both('mic', 'con', 'bass'),
        brief: 'Súmale el bajo. Sale por jack y la mesa quiere XLR: usa la caja de inyección, que es activa. Conecta con el canal cerrado.',
        lesson: 'Una DI activa se alimenta con la phantom del canal en el que está enchufada.' } ] },
    { id: 'monitores', song: 'rock', chapter: 'Montar', name: 'El monitor', nodes: ['mic', 'con', 'desk', 'amp', 'mon', 'pal', 'par'], parts: [
      { name: 'El envío', quick: true, goals: [...both('mic'), ['mon', 'mic']], coach: '.knob[data-ch="ch1"][data-k="send"]',
        brief: 'Quien canta no se oye. Sube el envío a monitor del canal 1.',
        setup: s => { s.ch.ch1.send = 0; },
        lesson: 'Cada canal decide cuánto manda al monitor, aparte de lo que va a la sala.' },
      { name: 'El monitor apagado', quick: true, goals: [...both('mic'), ['mon', 'mic']], coach: '[data-power="mon"]',
        brief: 'El envío está puesto, pero el monitor es activo y está apagado. Enciéndelo.',
        setup: s => { s.power.mon = false; },
        lesson: 'Un monitor activo lleva su propio amplificador y su propio interruptor.' },
      { name: 'Que se oiga quien canta', goals: [...both('mic'), ['mon', 'mic']], setup: clear,
        brief: 'Además del público, quien canta necesita oírse en su monitor. El monitor es activo y se enciende aparte.',
        lesson: 'El monitor sale por AUX y se ajusta con el envío del canal, aparte de la mezcla del público.' },
      { name: 'Solo su voz', goals: [...both('mic', 'con'), ['mon', 'mic'], ['mon', 'con', false]],
        brief: 'Añade el micro aéreo para el público. Al monitor, solo la voz: un micro aéreo en el monitor acaba acoplando.',
        lesson: 'Cada envío AUX es una mezcla distinta de la que oye el público.' } ] },
    { id: 'completo', song: 'hiphop', chapter: 'Montar', name: 'El bolo completo', nodes: ALL, parts: [
      { name: 'Montaje', goals: BAND,
        brief: 'Voz, ambiente y bajo, PA y monitor. Todo desde cero y sin un solo chasquido.',
        lesson: 'Cables, mesa, ganancias y, lo último, los amplificadores.' },
      { name: 'Recogida', goals: [['off', 'amp'], ['off', 'mon'], ['off', 'p48'], ['off', 'desk']],
        brief: 'Fin del concierto. Apaga todo en el orden correcto y deja la mesa sin phantom, sin un solo chasquido.',
        lesson: 'Se apaga al revés de como se enciende: primero los amplificadores y al final la mesa.' } ] },

    { id: 'directo', song: 'ska', chapter: 'En directo', name: 'En mitad del concierto', nodes: ALL, parts: [
      { name: 'El bajo llega tarde', goals: BAND, keep: ['mic'],
        brief: 'El concierto ya ha empezado y falta el bajo. Súmalo sin cortar la voz y sin chasquidos.',
        setup: s => { pull(s, 'di.i'); pull(s, 'ch3.i'); s.ch.ch3 = blank().ch.ch3; },
        lesson: 'Un canal con el fader y el envío abajo no deja pasar golpes: se conecta, se ajusta y después se sube.' },
      { name: 'Un lado en silencio', goals: BAND,
        brief: 'La PA derecha no suena. Arréglalo sin dar un golpe a los altavoces.',
        setup: s => cut(s, 'par.i'), found: ['El cable Speakon de la PA derecha estaba cortado'],
        lesson: 'Un cable de altavoz no se toca con la etapa sacando señal: baja el general o apágala.' } ] },

    { id: 'sinsenal', song: 'fusion', chapter: 'Averías', name: 'Algo no suena', nodes: ALL, parts: [
      { name: 'El bajo no aparece', goals: BAND,
        brief: 'Prueba de sonido: se oye todo menos el bajo.',
        setup: s => { s.ch.ch3.p48 = false; }, found: ['Faltaba la phantom del canal 3 y la DI activa no funciona sin ella'],
        lesson: 'Si una DI activa no da señal, comprueba su alimentación. Y silencia el canal antes de dar la phantom.' },
      { name: 'Los medidores se mueven', goals: BAND,
        brief: 'La mesa recibe señal, el monitor suena, pero el público no oye nada.',
        setup: s => { s.main = 0; s.power.amp = false; }, found: ['El fader general estaba abajo', 'La etapa de potencia estaba apagada'],
        lesson: 'Sigue la señal en orden: fuente, canal, general, etapa y altavoz.' },
      { name: 'No me oigo', goals: BAND,
        brief: 'El público lo oye todo, pero quien canta dice que en su monitor no hay nada.',
        setup: s => { s.ch.ch1.send = 0; s.power.mon = false; }, found: ['El envío de la voz al monitor estaba a cero', 'El monitor estaba apagado'],
        lesson: 'Un monitor activo necesita dos cosas: estar encendido y recibir envío.' } ] },
    { id: 'ajustes', song: 'folk', chapter: 'Averías', name: 'Algo suena mal', nodes: ALL, parts: [
      { name: 'La voz suena rota', goals: BAND,
        brief: 'La voz sale por todas partes, pero distorsionada.',
        setup: s => { s.ch.ch1.gain = 10; }, found: ['La ganancia del canal 1 estaba tan alta que recortaba'],
        lesson: 'La ganancia se ajusta con quien canta cantando fuerte: el medidor no debe llegar al rojo.' },
      { name: 'Pitido en el escenario', goals: BAND,
        brief: 'El monitor pita en cuanto se abre el micro. Haz que la voz se siga oyendo sin pitido.',
        setup: s => { s.ch.ch1.send = 10; }, found: ['El envío de la voz al monitor estaba tan alto que acoplaba'],
        lesson: 'Cuando el monitor pita, baja su envío: el micro está recogiendo su propio sonido.' },
      { name: 'Salidas cambiadas', goals: [...BAND, ['mon', 'con', false], ['mon', 'bass', false]],
        brief: 'Alguien ha recogido y vuelto a conectar con prisas: en la sala solo se oye la voz y en el monitor, de todo.',
        setup: s => { const main = cable(s, 'amp.i'), aux = cable(s, 'mon.i'); main.a = 'aux.o'; aux.a = 'main.o'; },
        found: ['MAIN iba al monitor y AUX a la etapa'],
        lesson: 'MAIN alimenta la PA del público y AUX los monitores. Para cambiarlos, apaga antes los amplificadores.' } ] },

    { id: 'antes', song: 'rnb', chapter: 'Averías', name: 'Antes de abrir puertas', nodes: ALL, parts: [
      { name: 'Prueba de sonido', goals: BAND,
        brief: 'En la prueba de sonido hay varios fallos a la vez. Sigue la señal canal por canal.',
        setup: s => { s.ch.ch3.gain = 0; s.ch.ch1.mute = true; },
        found: ['La ganancia del canal 3 estaba a cero', 'El canal 1 estaba silenciado'],
        lesson: 'Canal por canal: medidor, silencio, fader. Si el medidor no se mueve, mira la fuente y la ganancia.' },
      { name: 'Con el público dentro', goals: BAND,
        brief: 'La sala ya está llena y algo más ha fallado. Revisa todo el sistema antes de empezar.',
        setup: s => { s.ch.ch2.p48 = false; s.ch.ch3.fader = 0; s.ch.ch1.gain = 10; },
        found: ['Faltaba la phantom del canal 2', 'El fader del canal 3 estaba abajo', 'La ganancia del canal 1 estaba tan alta que recortaba'],
        lesson: 'Con la sala llena cada golpe lo oye todo el mundo: revisa con calma y en orden.' } ] }
  ];
  LEVELS.forEach(l => { l.phase = 0; });

  // ---------- Fase 2: filtros, un mando cada vez ----------
  // «fx» son los mandos de filtro que enseña la parte, «noise» los ruidos de cada fuente y en «free» probar no cuenta
  const HP = ['hpf'], HPf = ['hpf', 'freq'], LP = ['lpf'], LPf = ['lpf', 'freq'], BOTH = ['hpf', 'lpf', 'freq'], ALLFX = [...BOTH, 'slope'];
  const set = (ch, values) => s => { Object.assign(s.ch[ch], values); };
  const keepAll = s => {};
  const coachOn = (k, ch = 'ch1') => s => s.sel !== ch ? `[data-sel="${ch}"]` : `[data-f="${k}"]`;
  const PA = ['mic', 'desk', 'fil', 'amp', 'pal', 'par'];
  const PA2 = ['mic', 'con', 'desk', 'fil', 'amp', 'pal', 'par'];
  const TRIO = ['mic', 'bass', 'di', 'desk', 'fil', 'amp', 'pal', 'par'];
  const FULL = ['mic', 'con', 'bass', 'di', 'desk', 'fil', 'amp', 'mon', 'pal', 'par'];
  const FILTROS = [
    { id: 'graves', song: 'soul', chapter: 'Tutorial', name: 'Corta graves', nodes: PA2, parts: [
      { name: 'Los golpes', quick: true, free: true, fx: HP, noise: { mic: ['golpes'] }, setup: keepAll,
        goals: [['sin', 'mic', 'golpes']], coach: coachOn('hpf'),
        brief: 'La voz llega con golpes graves del pie de micro. Enciende el corta graves del canal 1 y escucha la diferencia.',
        lesson: 'El corta graves deja pasar de su frecuencia hacia arriba y quita lo que queda por debajo.' },
      { name: 'En otro canal', quick: true, free: true, fx: HP, noise: { con: ['golpes'] }, setup: keepAll,
        goals: [['sin', 'con', 'golpes']], coach: coachOn('hpf', 'ch2'),
        brief: 'Ahora los golpes entran por el micro aéreo. Elige el canal 2 en el panel de filtros y enciende su corta graves.',
        lesson: 'Cada canal tiene sus propios filtros.' } ] },
    { id: 'frecuencia', song: 'rnb', chapter: 'Tutorial', name: 'Elegir la frecuencia', nodes: PA, parts: [
      { name: 'Se queda corto', quick: true, free: true, fx: HPf, noise: { mic: ['golpes'] }, setup: set('ch1', { hpf: 40 }),
        goals: [['sin', 'mic', 'golpes'], ['entero', 'mic']], coach: coachOn('hfreq'),
        brief: 'El corta graves está puesto, pero tan abajo que no quita los golpes. Sube su frecuencia poco a poco.',
        lesson: 'La frecuencia marca desde dónde corta el filtro.' },
      { name: 'Se ha pasado', quick: true, free: true, fx: HPf, noise: { mic: ['golpes'] }, setup: set('ch1', { hpf: 500 }),
        goals: [['sin', 'mic', 'golpes'], ['entero', 'mic']], coach: coachOn('hfreq'),
        brief: 'Ahora la voz suena delgada, como por teléfono. Baja la frecuencia sin que vuelvan los golpes.',
        lesson: 'Si se corta demasiado, la voz pierde cuerpo. Sube hasta que se limpie y no más.' } ] },
    { id: 'decidir', song: 'reggae', chapter: 'Montar', name: 'Cada fuente, su corte', nodes: TRIO, parts: [
      { name: 'La voz sí, el bajo no', fx: HPf, noise: { mic: ['golpes'] }, setup: keepAll,
        goals: [...both('mic', 'bass'), ['sin', 'mic', 'golpes'], ['entero', 'mic'], ['entero', 'bass']],
        brief: 'Hay golpes en la voz. Límpialos sin quitarle nada al bajo, que vive justo en los graves.',
        lesson: 'El corta graves se pone donde la fuente no tiene nada útil. Al bajo apenas se le corta.' },
      { name: 'Todo recortado', fx: HPf, noise: { mic: ['golpes'] },
        setup: s => { ['ch1', 'ch3'].forEach(n => { s.ch[n].hpf = 200; }); },
        goals: [['sin', 'mic', 'golpes'], ['entero', 'mic'], ['entero', 'bass']],
        brief: 'Alguien ha puesto el mismo corte en todos los canales. Ajusta cada uno según lo que lleva.',
        found: ['El bajo tenía un corta graves a 200 Hz'],
        lesson: 'No hay un corte que valga para todo: se decide canal por canal.' } ] },
    { id: 'agudos', song: 'funk', chapter: 'Tutorial', name: 'Corta agudos', nodes: PA, parts: [
      { name: 'El soplido', quick: true, free: true, fx: LP, noise: { mic: ['soplido'] }, setup: keepAll,
        goals: [['sin', 'mic', 'soplido']], coach: coachOn('lpf'),
        brief: 'Se oye un soplido agudo en la voz. Enciende el corta agudos del canal 1.',
        lesson: 'El corta agudos deja pasar de su frecuencia hacia abajo y quita lo que queda por encima.' },
      { name: 'Voz apagada', quick: true, free: true, fx: LPf, noise: { mic: ['soplido'] }, setup: set('ch1', { lpf: 3150 }),
        goals: [['sin', 'mic', 'soplido'], ['entero', 'mic']], coach: coachOn('lfreq'),
        brief: 'Con ese corte la voz suena apagada, como detrás de una puerta. Súbelo sin que vuelva el soplido.',
        lesson: 'En los agudos está la claridad: corta lo justo.' } ] },
    { id: 'juntos', song: 'ska', chapter: 'Montar', name: 'Los dos filtros', nodes: FULL, parts: [
      { name: 'La voz', fx: BOTH, noise: { mic: ['golpes', 'soplido'] }, setup: keepAll,
        goals: [['sin', 'mic', 'golpes'], ['sin', 'mic', 'soplido'], ['entero', 'mic']],
        brief: 'La voz trae golpes por abajo y soplido por arriba. Deja solo lo que es voz.',
        lesson: 'Con los dos filtros se enmarca lo que interesa de cada fuente.' },
      { name: 'Toda la banda', fx: BOTH, noise: { mic: ['golpes'], con: ['golpes'], bass: ['soplido'] }, setup: keepAll,
        goals: [...BAND, ['sin', 'mic', 'golpes'], ['sin', 'con', 'golpes'], ['sin', 'bass', 'soplido'], ['entero', 'mic'], ['entero', 'con'], ['entero', 'bass']],
        brief: 'Golpes en los dos micros y un soplido en el canal del bajo. Limpia cada canal.',
        lesson: 'Un bajo admite corta agudos: su soplido está muy por encima de sus notas.' },
      { name: 'La pendiente', fx: ALLFX, noise: { con: ['retumbe'] }, setup: keepAll, coach: coachOn('slope', 'ch2'),
        goals: [['sin', 'con', 'retumbe'], ['entero', 'con']],
        brief: 'La tarima retumba en el micro aéreo. Con 12 dB por octava habría que cortar demasiado: cambia la pendiente a 24.',
        lesson: 'La pendiente dice lo deprisa que cae el filtro: con 24 dB se quita más sin subir la frecuencia.' } ] },
    { id: 'directofil', song: 'fusion', chapter: 'En directo', name: 'Sin parar el concierto', nodes: FULL, parts: [
      { name: 'Golpes en la voz', fx: ALLFX, noise: { mic: ['golpes'] }, setup: keepAll, keep: ['mic'],
        goals: [...BAND, ['sin', 'mic', 'golpes'], ['entero', 'mic']],
        brief: 'En mitad de una canción empiezan los golpes en la voz. Fíltralos sin que deje de sonar.',
        lesson: 'En directo un filtro se mueve con el canal abierto y despacio, escuchando.' },
      { name: 'La tarima', fx: ALLFX, noise: { con: ['retumbe'] }, setup: keepAll, keep: ['mic'],
        goals: [...BAND, ['sin', 'con', 'retumbe'], ['entero', 'con']],
        brief: 'La gente salta y el micro aéreo recoge el retumbe de la tarima. Quítalo sin vaciar el ambiente.',
        lesson: 'Cuando el ruido es muy fuerte, más pendiente antes que más frecuencia.' } ] },
    { id: 'avfil', song: 'folk', chapter: 'Averías', name: 'Filtros mal puestos', nodes: FULL, parts: [
      { name: 'El bajo sin cuerpo', fx: ALLFX, setup: set('ch3', { hpf: 630 }),
        goals: [...BAND, ['entero', 'bass']],
        brief: 'El bajo está conectado y suena, pero apenas se nota. Busca por qué.',
        found: ['El canal del bajo tenía un corta graves a 630 Hz'],
        lesson: 'Antes de subir un fader, mira si el canal tiene un filtro puesto.' },
      { name: 'Voz de teléfono', fx: ALLFX, setup: set('ch1', { hpf: 315, lpf: 3150 }),
        goals: [...BAND, ['entero', 'mic']],
        brief: 'La voz suena a llamada de teléfono.',
        found: ['El canal de la voz tenía recortados los graves y los agudos'],
        lesson: 'Voz de teléfono: hay un filtro cerrado por abajo y por arriba.' },
      { name: 'El canal equivocado', fx: ALLFX, noise: { mic: ['soplido'] }, setup: set('ch2', { lpf: 8000 }),
        goals: [...BAND, ['sin', 'mic', 'soplido'], ['entero', 'mic'], ['entero', 'con']],
        brief: 'Han querido quitar el soplido de la voz y sigue ahí. Además, el ambiente suena apagado.',
        found: ['El corta agudos estaba puesto en el canal del micro aéreo'],
        lesson: 'Comprueba qué canal tienes elegido antes de tocar un filtro.' } ] }
  ];
  FILTROS.forEach(l => { l.phase = 1; });
  LEVELS.push(...FILTROS);

  // ---------- Fase 3: ecualizador, un mando cada vez ----------
  // «tone» es la zona que le sobra (o le falta) a cada fuente. Se pinta desde el principio con «show»; si no, aparece
  // al pasar la banda por encima, que es cuando se oye
  const EQG = ['eqg'], EQF = ['eqf'], EQQ = ['eqq'], EQALL = ['eqf', 'eqg', 'eqq'];
  const band = (ch, f, g, q = 1.4) => s => { s.ch[ch].eq = [{ f, g, q }]; };
  const all = (...list) => s => list.forEach(f => f(s));
  const nice = (...ids) => ids.flatMap(id => [['eq', id], ['entero', id]]);
  const ROCK = ['mic', 'con', 'bass', 'di', 'gtr', 'desk', 'fil', 'amp', 'mon', 'pal', 'par'];
  const ROCKBAND = [...both('mic', 'con', 'bass', 'gtr'), ['mon', 'mic']];
  const EQS = [
    { id: 'zona', song: 'soul', chapter: 'Tutorial', name: 'Bajar y subir una zona', nodes: PA, parts: [
      { name: 'Una zona de más', quick: true, free: true, show: true, fx: EQG, tone: { mic: { f: 250, g: 9, q: 1.4 } }, setup: band('ch1', 250, 0),
        goals: nice('mic'), coach: coachOn('eqg'),
        brief: 'La voz retumba porque le sobra una zona. La banda del ecualizador ya está puesta ahí: baja su nivel.',
        lesson: 'El ecualizador cambia una zona del sonido y deja el resto como estaba.' },
      { name: 'Una zona de menos', quick: true, free: true, show: true, fx: EQG, tone: { mic: { f: 3150, g: -8, q: 1 } }, setup: band('ch1', 3150, 0, 1),
        goals: nice('mic'), coach: coachOn('eqg'),
        brief: 'Ahora las palabras no se entienden: a la voz le falta claridad. Sube el nivel de la banda.',
        lesson: 'Subir una zona también vale, pero poco: lo que se sube también acopla antes.' } ] },
    { id: 'barrer', song: 'rnb', chapter: 'Tutorial', name: 'Encontrar la zona', nodes: PA, parts: [
      { name: 'Barrer', quick: true, free: true, fx: EQF, tone: { mic: { f: 800, g: 8, q: 2 } }, setup: band('ch1', 160, 6, 2),
        goals: [['halla', 'mic']], coach: coachOn('eqf'),
        brief: 'La voz tiene una resonancia, pero no se sabe dónde. La banda está subida a propósito: mueve su frecuencia hasta que suene peor.',
        lesson: 'Con la banda subida, la zona que molesta se delata: es donde peor suena.' },
      { name: 'Y ahora, bajar', quick: true, free: true, fx: EQG, tone: { mic: { f: 800, g: 8, q: 2 } },
        goals: nice('mic'), coach: coachOn('eqg'),
        brief: 'Ahí está. Sin mover la frecuencia, baja el nivel hasta que deje de molestar.',
        lesson: 'Subir, barrer y bajar: se busca subiendo y se arregla bajando.' },
      { name: 'Los dos gestos', free: true, fx: ['eqf', 'eqg'], tone: { mic: { f: 2000, g: 9, q: 2 } }, setup: band('ch1', 1000, 0, 2),
        goals: nice('mic'),
        brief: 'Otra resonancia en otro sitio. Sube el nivel, barre hasta encontrarla y después baja.',
        lesson: 'Quien ajusta el sonido no adivina la frecuencia: la busca.' } ] },
    { id: 'anchura', song: 'hiphop', chapter: 'Tutorial', name: 'La anchura', nodes: PA, parts: [
      { name: 'Demasiado ancha', quick: true, free: true, show: true, fx: EQQ, tone: { mic: { f: 1000, g: 11, q: 6 } }, setup: band('ch1', 1000, -11, .7),
        goals: nice('mic'), coach: coachOn('eqq'),
        brief: 'La resonancia ya no está, pero la voz se ha quedado sin cuerpo: la banda se lleva también lo de alrededor. Hazla más estrecha.',
        lesson: 'La anchura se llama Q: cuanto más alta, más estrecha es la banda.' },
      { name: 'Los tres mandos', free: true, fx: EQALL, tone: { mic: { f: 3150, g: 11, q: 6 } }, setup: keepAll,
        goals: nice('mic'),
        brief: 'Hay un silbido fino en la voz. Búscalo, bájalo y estrecha la banda para no llevarte nada más.',
        lesson: 'Para quitar algo muy concreto, banda estrecha. Para dar forma al sonido, ancha.' } ] },
    { id: 'sitio', song: 'chase', chapter: 'Montar', name: 'Hacer sitio', nodes: ['mic', 'bass', 'di', 'gtr', 'desk', 'fil', 'amp', 'pal', 'par'], channels: 4, parts: [
      { name: 'La guitarra tapa la voz', show: true, fx: EQALL, setup: keepAll,
        goals: [...both('mic', 'gtr'), ['sitio', 'mic', 'gtr'], ['eq', 'mic'], ['entero', 'gtr']],
        brief: 'Con la guitarra sonando, la voz no se entiende. Baja un poco en la guitarra la zona en la que está la voz.',
        lesson: 'Cuando dos fuentes se tapan, se le hace sitio a una bajando la otra.' },
      { name: 'La guitarra y el bajo', show: true, fx: EQALL,
        goals: [...both('mic', 'gtr', 'bass'), ['sitio', 'bass', 'gtr'], ['eq', 'bass'], ['entero', 'gtr']],
        setup: keepAll,
        brief: 'Ahora los graves de la guitarra se juntan con el bajo y no se distinguen. Hazle sitio al bajo.',
        lesson: 'Cada fuente manda en una zona. Las demás se apartan un poco de ahí.' } ] },
    { id: 'conguitarra', song: 'devil', chapter: 'Montar', name: 'Con guitarra', nodes: ROCK, channels: 4, parts: [
      { name: 'Montaje', fx: EQALL, setup: clear,
        goals: ROCKBAND,
        brief: 'La banda completa, desde cero. La guitarra lleva su propio micro delante del amplificador: va al canal 4.',
        lesson: 'El micro de guitarra es dinámico, como el de voz: no necesita phantom.' },
      { name: 'Prueba de sonido', fx: EQALL, tone: { mic: { f: 315, g: 9, q: 2 }, gtr: { f: 1600, g: 9, q: 2 } }, setup: keepAll,
        goals: [...ROCKBAND, ...nice('mic', 'gtr')],
        brief: 'En esta sala la voz retumba y la guitarra molesta. Son dos zonas distintas: ajusta cada canal.',
        lesson: 'Cada sala refuerza unas zonas. Por eso se ecualiza en cada sitio, y no de memoria.' } ] },
    { id: 'pitido', song: 'anybody', chapter: 'Montar', name: 'Más nivel en el monitor', nodes: ['mic', 'gtr', 'desk', 'fil', 'amp', 'mon', 'pal', 'par'], channels: 4, parts: [
      { name: 'Donde pita', free: true, show: true, fx: EQG, setup: all(band('ch1', 2500, 0, 6), set('ch1', { gain: 6, send: 10 })),
        goals: [...both('mic', 'gtr'), ['fuerte', 'mon', 'mic'], ['entero', 'mic']], coach: coachOn('eqg'),
        brief: 'Quien canta necesita más nivel en su monitor, pero así pita. Deja el envío donde está y baja la banda, que ya está puesta donde pita.',
        lesson: 'El acople empieza en una sola frecuencia. Si se baja esa, el monitor puede sonar más fuerte.' },
      { name: 'Buscar el pitido', free: true, fx: EQALL, setup: set('ch4', { gain: 6, send: 10 }),
        goals: [...both('mic', 'gtr'), ['mon', 'mic'], ['fuerte', 'mon', 'gtr'], ['entero', 'gtr']],
        brief: 'Ahora pita el micro de guitarra, en otra frecuencia. Elige su canal, pon una banda estrecha con el nivel bajado y muévela hasta que calle.',
        lesson: 'Un acople se busca bajando la banda, nunca subiéndola: subirla lo haría pitar más.' } ] },
    { id: 'directoeq', song: 'chase', chapter: 'En directo', name: 'Ecualizar en directo', nodes: ROCK, channels: 4, parts: [
      { name: 'La voz molesta', fx: EQALL, tone: { mic: { f: 2500, g: 8, q: 2 } }, setup: keepAll, keep: ['mic'],
        goals: [...ROCKBAND, ...nice('mic')],
        brief: 'Con el concierto en marcha, la voz ha empezado a molestar. Busca la zona bajando la banda: si la subes, lo oye toda la sala.',
        lesson: 'En la prueba se busca subiendo. En directo, bajando.' },
      { name: 'Pita el monitor', fx: EQALL, setup: set('ch1', { gain: 6, send: 10 }), keep: ['mic'],
        goals: [...ROCKBAND, ['fuerte', 'mon', 'mic'], ['entero', 'mic']],
        brief: 'Han pedido más voz en el monitor y ha empezado a pitar. Quítalo sin bajar el envío y sin cortar la voz.',
        lesson: 'Un corte estrecho quita el pitido sin que cambie la voz.' } ] },
    { id: 'aveq', song: 'devil', chapter: 'Averías', name: 'Ecualizador mal puesto', nodes: ROCK, channels: 4, parts: [
      { name: 'El canal equivocado', fx: EQALL, tone: { mic: { f: 800, g: 8, q: 2 } }, setup: band('ch4', 800, -10),
        goals: [...ROCKBAND, ...nice('mic', 'gtr')],
        brief: 'Han querido arreglar la voz y sigue igual. Además, la guitarra se ha quedado sin fuerza.',
        found: ['La corrección de la voz estaba puesta en el canal de la guitarra'],
        lesson: 'Antes de tocar una banda, mira qué canal está elegido.' },
      { name: 'Corte demasiado ancho', fx: EQALL, tone: { mic: { f: 1250, g: 11, q: 6 } }, setup: band('ch1', 1250, -12, .7),
        goals: [...ROCKBAND, ...nice('mic')],
        brief: 'La voz ya no resuena, pero suena lejos y sin cuerpo.',
        found: ['La banda del canal 1 era tan ancha que se llevaba media voz'],
        lesson: 'Si al quitar una resonancia se pierde la fuente, estrecha la banda.' },
      { name: 'Todo subido', fx: EQALL, setup: all(band('ch1', 3150, 9, 1), band('ch3', 100, 8, 1), band('ch4', 2500, 8, 1)),
        goals: [...ROCKBAND, ...nice('mic', 'bass', 'gtr')],
        brief: 'Alguien ha subido una zona en casi todos los canales para que todo destaque. Suena a pelea: devuelve cada canal a su sitio.',
        found: ['Los canales 1, 3 y 4 tenían una zona subida sin necesidad'],
        lesson: 'Si todo destaca, no destaca nada. Antes de subir, prueba a bajar lo que sobra.' } ] }
  ];
  EQS.forEach(l => { l.phase = 2; });
  LEVELS.push(...EQS);

  // ---------- Fase 4: puerta de ruido, un mando cada vez ----------
  const GT = ['gat'], GR = ['gar'], GALL = ['gat', 'gar'];
  const gate = (ch, t, r = 250) => s => { s.ch[ch].gate = { t, r }; };
  const neat = (...ids) => ids.flatMap(id => [['limpio', id], ['entero', id]]);
  const KIT = { bombo: 'ch1', caja: 'ch2', tom: 'ch3', con: 'ch4' };
  const KITNODES = ['bombo', 'caja', 'tom', 'con', 'desk', 'fil', 'amp', 'pal', 'par'];
  const STAGE = ['mic', 'con', 'bass', 'di', 'bombo', 'caja', 'tom', 'desk', 'fil', 'amp', 'mon', 'pal', 'par'];
  const STAGEBAND = [...both('mic', 'con', 'bass', 'bombo', 'caja', 'tom'), ['mon', 'mic']];
  const PUERTAS = [
    { id: 'umbral', song: 'anybody', chapter: 'Tutorial', name: 'Que calle el canal', nodes: ['bombo', 'desk', 'fil', 'amp', 'pal', 'par'], map: { bombo: 'ch1' }, parts: [
      { name: 'El umbral', quick: true, free: true, fx: GT, setup: keepAll,
        goals: neat('bombo'), coach: coachOn('gat'),
        brief: 'Entre golpe y golpe de bombo, su micro recoge también la caja. Sube el umbral de la puerta hasta que solo pase el bombo.',
        lesson: 'La puerta se abre cuando la señal supera el umbral y se cierra cuando queda por debajo.' },
      { name: 'Demasiado alto', quick: true, free: true, fx: GT, setup: gate('ch1', -9),
        goals: neat('bombo'), coach: coachOn('gat'),
        brief: 'Ahora faltan golpes: los suaves no llegan al umbral. Bájalo sin que vuelva a colarse la caja.',
        lesson: 'El umbral va entre lo más suave que interesa y lo más fuerte que sobra.' } ] },
    { id: 'cierre', song: 'chase', chapter: 'Tutorial', name: 'Cuánto tarda en cerrar', nodes: ['caja', 'tom', 'desk', 'fil', 'amp', 'pal', 'par'], map: { caja: 'ch1', tom: 'ch2' }, parts: [
      { name: 'Un final cortado', quick: true, free: true, fx: GR, setup: all(gate('ch2', -21, 40), gate('ch1', -21), s => { s.sel = 'ch2'; }),
        goals: neat('tom'), coach: coachOn('gar', 'ch2'),
        brief: 'El tom suena seco, como si lo taparan: la puerta se cierra antes de que acabe. Alarga el cierre.',
        lesson: 'Cada golpe tiene un final. La puerta tiene que esperar a que se apague.' },
      { name: 'Demasiado abierta', quick: true, free: true, fx: GR, setup: all(gate('ch1', -21, 2500), gate('ch2', -21, 600)),
        goals: neat('caja'), coach: coachOn('gar'),
        brief: 'En el canal de la caja se sigue colando el charles: la puerta tarda tanto que no llega a cerrarse. Acorta el cierre.',
        lesson: 'Un cierre muy largo deja la puerta abierta hasta el golpe siguiente.' },
      { name: 'Los dos mandos', free: true, fx: GALL, setup: s => { s.ch.ch1.gate.r = s.ch.ch2.gate.r = 1600; },
        goals: neat('caja', 'tom'),
        brief: 'Las dos puertas están apagadas. Pon primero el umbral de cada una y después ajusta lo que tarda en cerrar.',
        lesson: 'Una caja es corta y un tom, largo: el mismo cierre no vale para los dos.' } ] },
    { id: 'bateria', song: 'devil', chapter: 'Montar', name: 'La batería', nodes: KITNODES, channels: 4, map: KIT, parts: [
      { name: 'Montaje', fx: GALL, setup: clear,
        goals: both('bombo', 'caja', 'tom', 'con'),
        brief: 'Una batería lleva un micro en cada tambor y otro aéreo para el conjunto. Conéctalos desde cero: bombo, caja y tom a los canales 1, 2 y 3, y el aéreo al 4.',
        lesson: 'Los micros de tambor son dinámicos. El aéreo es de condensador y necesita phantom.' },
      { name: 'Entre tambores', fx: GALL, setup: keepAll,
        goals: neat('bombo', 'caja', 'tom'),
        brief: 'Cada micro recoge también los tambores de al lado. Pon una puerta en el bombo, en la caja y en el tom.',
        lesson: 'Con las puertas puestas, cada canal lleva solo su tambor y se puede ajustar por separado.' } ] },
    { id: 'cadauno', song: 'anybody', chapter: 'Montar', name: 'Cada tambor, su puerta', nodes: KITNODES, channels: 4, map: KIT, parts: [
      { name: 'La misma en todos', fx: GALL, setup: all(gate('ch1', -30, 1000), gate('ch2', -30, 1000), gate('ch3', -30, 1000)),
        goals: neat('bombo', 'caja', 'tom'),
        brief: 'Alguien ha puesto la misma puerta en los tres tambores y se sigue colando todo. Ajusta cada una.',
        found: ['Las tres puertas tenían el umbral demasiado bajo'],
        lesson: 'No hay un ajuste que valga para todo: se decide tambor por tambor.' },
      { name: 'Primero la ganancia', fx: GALL, setup: all(gate('ch1', -18), gate('ch2', -18), gate('ch3', -18, 600), set('ch3', { gain: 2 })),
        goals: [['nivel', 'tom'], ...neat('bombo', 'caja', 'tom')],
        brief: 'El tom llega muy bajo y a su puerta le cuesta abrirse. Mira primero su ganancia y después el umbral.',
        lesson: 'La puerta compara con lo que le llega. Si cambia la ganancia, hay que revisar el umbral.' } ] },
    { id: 'pausas', song: 'chase', chapter: 'Montar', name: 'Dónde va una puerta', nodes: STAGE, channels: 6, map: {}, parts: [
      { name: 'La voz', fx: GALL, setup: s => { s.ch.ch1.gate.r = 150; },
        goals: [...STAGEBAND, ...neat('mic')],
        brief: 'Cuando nadie canta, por el micro de voz entra toda la batería. Ponle una puerta que no se coma el final de las palabras.',
        lesson: 'En la voz, el cierre va largo: es mejor que se cuele un poco a que se corten las palabras.' },
      { name: 'Donde sobra', fx: GALL, setup: all(gate('ch2', -18), gate('ch1', -21, 600)),
        goals: [...STAGEBAND, ...neat('mic'), ['entero', 'con']],
        brief: 'Ahora el ambiente va y viene a trozos. Ese micro recoge todo el conjunto y suena sin parar: quítale la puerta.',
        found: ['El micro aéreo tenía una puerta que no necesitaba'],
        lesson: 'Si una fuente no tiene pausas, no necesita puerta.' } ] },
    { id: 'directopu', song: 'devil', chapter: 'En directo', name: 'Puertas en directo', nodes: STAGE, channels: 6, map: {}, parts: [
      { name: 'Se cuela la batería', fx: GALL, setup: s => { s.ch.ch1.gate.r = 600; }, keep: ['mic'],
        goals: [...STAGEBAND, ...neat('mic')],
        brief: 'Con el concierto en marcha, por el micro de voz se cuela la batería. Sube el umbral poco a poco: si te pasas, la voz desaparece.',
        lesson: 'En directo el umbral se sube despacio y con quien canta cantando.' },
      { name: 'El tom ha desaparecido', fx: GALL, setup: all(gate('ch1', -21, 600), gate('ch6', 0, 600)), keep: ['mic'],
        goals: [...STAGEBAND, ...neat('mic', 'tom')],
        brief: 'El medidor del tom se mueve, pero en la sala no se oye. No cortes la voz mientras lo buscas.',
        lesson: 'Si el medidor se mueve y el canal no suena, mira también la puerta: puede que no llegue a abrirse.' } ] },
    { id: 'avpuerta', song: 'anybody', chapter: 'Averías', name: 'Puertas mal puestas', nodes: STAGE, channels: 6, map: {}, parts: [
      { name: 'Faltan golpes', fx: GALL, setup: all(gate('ch4', -21), gate('ch5', -18), gate('ch6', -18, 600), set('ch5', { gain: 2 })),
        goals: [...STAGEBAND, ['nivel', 'caja'], ...neat('caja')],
        brief: 'En la prueba la caja sonaba entera y ahora le faltan golpes. La puerta sigue como estaba: busca qué ha cambiado.',
        found: ['La ganancia de la caja estaba a 2 y su puerta se había ajustado con más nivel'],
        lesson: 'Una puerta bien puesta deja de estarlo si se toca la ganancia.' },
      { name: 'Un bajo a trozos', fx: GALL, setup: all(gate('ch3', -15, 80), gate('ch4', -21)),
        goals: [...STAGEBAND, ['limpio', 'bombo'], ['entero', 'bombo'], ['entero', 'bass']],
        brief: 'El bajo aparece y desaparece. El cable y la caja de inyección están bien.',
        found: ['El canal del bajo tenía una puerta que cortaba las notas'],
        lesson: 'Antes de cambiar un cable, comprueba qué hay puesto en el canal.' },
      { name: 'Un concierto sin bombo', fx: GALL, setup: all(gate('ch4', 0), gate('ch6', -21, 40)),
        goals: [...STAGEBAND, ...neat('bombo', 'tom')],
        brief: 'El bombo no suena en la sala y el tom se queda sin final. Los cables y los faders están bien.',
        found: ['La puerta del bombo tenía el umbral tan alto que no se abría', 'La puerta del tom se cerraba demasiado pronto'],
        lesson: 'Sigue la señal dentro del canal: medidor, puerta, silencio y fader.' } ] }
  ];
  PUERTAS.forEach(l => { l.phase = 3; });
  LEVELS.push(...PUERTAS);

  // ---------- Fase 5: compresor, un mando cada vez ----------
  const CT = ['cot'], CR = ['cor'], CM = ['com'], CALL = ['cot', 'cor', 'com'];
  const comp = (ch, t, r = 3, m = 0) => s => { s.ch[ch].comp = { t, r, m }; };
  const tame = (...ids) => ids.flatMap(id => [['parejo', id], ['entero', id], ['volumen', id]]);
  const PLAZA = ['mic', 'mic2', 'con', 'bass', 'di', 'gtr', 'desk', 'fil', 'amp', 'mon', 'mon2', 'pal', 'par'];
  const PLAZABAND = [...both('mic', 'con', 'bass', 'gtr', 'mic2'), ['mon', 'mic'], ['mon2', 'mic2']];
  const PLAZAS = [
    { id: 'altibajos', song: 'folk', chapter: 'Tutorial', name: 'Frases que se pierden', nodes: PA2, parts: [
      { name: 'El umbral', quick: true, free: true, fx: CT, setup: comp('ch1', 0, 4),
        goals: [['parejo', 'mic'], ['entero', 'mic']], coach: coachOn('cot'),
        brief: 'Unas frases salen muy fuertes y otras casi no se oyen. Baja el umbral del compresor hasta que frene solo las fuertes.',
        lesson: 'El compresor baja lo que supera el umbral y no toca lo que queda por debajo.' },
      { name: 'Demasiado abajo', quick: true, free: true, fx: CT, setup: comp('ch1', -33, 4),
        goals: [['parejo', 'mic'], ['entero', 'mic']], coach: coachOn('cot'),
        brief: 'Ahora el compresor aprieta todo el rato y la voz suena aplastada. Sube el umbral sin que vuelvan los altibajos.',
        lesson: 'Si el compresor no descansa nunca, la voz pierde vida.' } ] },
    { id: 'ratio', song: 'hiphop', chapter: 'Tutorial', name: 'Cuánto aprieta', nodes: ['bass', 'di', 'desk', 'fil', 'amp', 'pal', 'par'], map: { di: 'ch1' }, parts: [
      { name: 'Aprieta poco', quick: true, free: true, fx: CR, setup: comp('ch1', -18, 1.5),
        goals: [['parejo', 'bass'], ['entero', 'bass']], coach: coachOn('cor'),
        brief: 'En el bajo, unas notas saltan mucho más que otras. El umbral está bien, pero el compresor aprieta poco: sube la ratio.',
        lesson: 'Con una ratio de 4:1, de cada 4 dB que pasan del umbral solo sale 1.' },
      { name: 'Aprieta demasiado', quick: true, free: true, fx: CR, setup: comp('ch1', -18, 20),
        goals: [['parejo', 'bass'], ['entero', 'bass']], coach: coachOn('cor'),
        brief: 'Con 20:1 casi nada pasa del umbral y todas las notas suenan igual. Baja la ratio.',
        lesson: 'Una ratio muy alta sirve para poner un tope, no para igualar una interpretación.' },
      { name: 'Los dos mandos', free: true, fx: ['cot', 'cor'], setup: keepAll,
        goals: [['parejo', 'bass'], ['entero', 'bass']],
        brief: 'El compresor está sin ajustar. Baja el umbral hasta las notas más fuertes y después decide cuánto aprieta.',
        lesson: 'Un umbral bajo con poca ratio y uno más alto con más ratio pueden dar un resultado parecido.' } ] },
    { id: 'salida', song: 'soul', chapter: 'Tutorial', name: 'Recuperar el volumen', nodes: PA, parts: [
      { name: 'Ha perdido fuerza', quick: true, free: true, fx: CM, setup: comp('ch1', -15, 4),
        goals: [['volumen', 'mic']], coach: coachOn('com'),
        brief: 'La voz ya no da saltos, pero suena más floja que antes. Sube la salida lo mismo que ha bajado el compresor.',
        lesson: 'Comprimir baja lo fuerte. La salida lo devuelve a su sitio y, con ello, sube lo flojo.' },
      { name: 'Más fuerte no es mejor', quick: true, free: true, fx: CM, setup: comp('ch1', -15, 4, 15),
        goals: [['volumen', 'mic']], coach: coachOn('com'),
        brief: 'Alguien ha subido la salida al máximo. Bájala hasta que, al comparar sin compresor, la voz suene igual de fuerte.',
        lesson: 'Lo que suena más fuerte parece mejor. Para saber si el compresor ayuda, compara con el mismo volumen.' } ] },
    { id: 'repartir', song: 'chase', chapter: 'Montar', name: 'Cada fuente, lo suyo', nodes: ROCK, channels: 4, parts: [
      { name: 'Voz y guitarra', fx: CALL, setup: keepAll,
        goals: [...tame('mic', 'gtr'), ['entero', 'bass']],
        brief: 'La voz y la guitarra tienen partes que se pierden. Comprime cada una con su propio ajuste y recupera el volumen.',
        lesson: 'La guitarra llega más floja que la voz: su umbral tiene que ir más abajo.' },
      { name: 'Donde sobra', fx: CALL, setup: all(comp('ch1', -15, 4, 5), comp('ch3', -27, 10, 12)),
        goals: [...both('bass'), ['entero', 'bass'], ['volumen', 'bass'], ['parejo', 'mic']],
        brief: 'El bajo ya sonaba parejo, pero alguien lo ha comprimido y ahora no respira. Déjalo como estaba.',
        found: ['El bajo tenía un compresor que no necesitaba'],
        lesson: 'Si una fuente no tiene altibajos, no necesita compresor.' } ] },
    { id: 'dosvoces', song: 'devil', chapter: 'Montar', name: 'Dos voces, dos monitores', nodes: PLAZA, channels: 5, auxes: 2, parts: [
      { name: 'Montaje', fx: CALL, setup: clear,
        goals: [...PLAZABAND, ['mon', 'mic2', false], ['mon2', 'mic', false]],
        brief: 'La banda crece: hay una segunda voz, en el canal 5, y cada voz tiene su monitor. Móntalo desde cero y manda a cada monitor solo la suya.',
        lesson: 'Cada salida AUX es una mezcla distinta: lo que pide una persona no tiene por qué oírlo la otra.' },
      { name: 'Una sí y otra no', fx: CALL, setup: keepAll,
        goals: [...PLAZABAND, ...tame('mic'), ['entero', 'mic2']],
        brief: 'La voz principal tiene altibajos. Compara las dos y comprime solo la que lo necesita.',
        lesson: 'Escucha antes de ajustar: dos voces en el mismo escenario pueden necesitar cosas distintas.' } ] },
    { id: 'directoco', song: 'anybody', chapter: 'En directo', name: 'Comprimir en directo', nodes: PLAZA, channels: 5, auxes: 2, parts: [
      { name: 'La voz se pierde', fx: CALL, setup: keepAll, keep: ['mic'],
        goals: [...PLAZABAND, ...tame('mic')],
        brief: 'Con el concierto en marcha, las frases suaves de la voz no llegan al fondo. Comprime poco a poco, sin que la sala note el cambio.',
        lesson: 'En directo se baja el umbral despacio y se recupera el volumen a la vez.' },
      { name: 'Pita al subir la salida', fx: CALL, setup: all(comp('ch1', -18, 4), set('ch1', { send: 8 })), keep: ['mic'],
        goals: [...PLAZABAND, ...tame('mic')],
        brief: 'La voz ya está comprimida y falta recuperar su volumen, pero su monitor está muy alto. Baja antes su envío: la salida del compresor también sube lo que vuelve al micro.',
        lesson: 'Todo lo que sube un canal acerca el acople, también la salida del compresor.' } ] },
    { id: 'avcomp', song: 'chase', chapter: 'Averías', name: 'Compresores mal puestos', nodes: PLAZA, channels: 5, auxes: 2, parts: [
      { name: 'Una voz sin vida', fx: CALL, setup: all(comp('ch1', -36, 10, 10), set('ch1', { send: 3 })),
        goals: [...PLAZABAND, ...tame('mic')],
        brief: 'La voz se oye, pero todo suena igual de fuerte y cansa. Busca qué le pasa.',
        found: ['El compresor de la voz tenía el umbral muy bajo y la ratio muy alta'],
        lesson: 'Mira cuánto baja el compresor: si nunca vuelve a cero, está trabajando de más.' },
      { name: 'No hace nada', fx: CALL, setup: all(comp('ch1', -15, 4, 5), set('ch1', { gain: 2 })),
        goals: [...PLAZABAND, ['nivel', 'mic'], ...tame('mic')],
        brief: 'El compresor de la voz está puesto como en la prueba, pero ya no frena nada.',
        found: ['La ganancia de la voz estaba a 2 y no llegaba al umbral'],
        lesson: 'El compresor compara con lo que le llega. Antes de tocarlo, revisa la ganancia.' },
      { name: 'Dos a la vez', fx: CALL, setup: all(comp('ch1', -15, 4, 5), comp('ch3', -27, 20, 14), comp('ch4', -24, 1.5, 3)),
        goals: [...PLAZABAND, ['entero', 'bass'], ['volumen', 'bass'], ...tame('gtr')],
        brief: 'El bajo suena aplastado y la guitarra sigue dando saltos. La voz está bien: no la toques.',
        found: ['El bajo tenía un compresor que no necesitaba', 'El de la guitarra apretaba muy poco'],
        lesson: 'Canal por canal: escucha qué necesita la fuente y mira qué está haciendo su compresor.' } ] }
  ];
  PLAZAS.forEach(l => { l.phase = 4; });
  LEVELS.push(...PLAZAS);

  // Una parte lista para jugar: siempre arranca igual. El nivel dice cuántos canales y AUX tiene su mesa
  function start(level, i = 0) {
    const part = level.parts[i], rig = [level.nodes, level.channels, level.auxes];
    const s = part.setup ? wired(...rig, level.map) : blank(...rig);
    if (level.map) s.map = level.map;
    s.range = RANGE[level.song] || {};
    part.setup?.(s);
    s.noise = part.noise || {};
    s.tone = part.tone || {};
    s.faults = (part.found || []).map(text => ({ text }));
    return s;
  }
  // Al pasar de parte solo se vuelve a montar si la nueva trae su propio montaje
  const next = (level, i, s) => level.parts[i].setup ? start(level, i) : Object.assign(s, { noise: level.parts[i].noise || {}, tone: level.parts[i].tone || {} });

  // ---------- Pistas ----------
  // Siguen la señal hasta el primer fallo y lo cuentan en tres escalones: en qué tramo mirar, qué revisar y qué mando
  // tocar. «key» identifica el problema (si cambia, se vuelve al primer escalón) y «look» es el mando, para señalarlo
  const LOOK = {
    port: (...p) => p.map(x => `[data-p="${x}"]`).join(', '), knob: (n, k) => `.knob[data-ch="${n}"][data-k="${k}"]`,
    fader: n => `input[data-ch="${n}"][data-k="fader"]`, tog: (n, t) => `[data-ch="${n}"][data-t="${t}"]`,
    power: k => `[data-power="${k}"]`, main: '[data-main]', sel: n => `[data-sel="${n}"]`, fx: k => `[data-f="${k}"]`
  };
  const clue = (key, where, what, how, look) => ({ key, steps: [where, what, how], look });
  function hint(s, level) {
    const v = evaluate(s);
    if (v.howl) {
      const spk = has(s, 'activo').find(id => v.spk[id].some(x => x.howl)), bad = v.spk[spk].find(x => x.howl).id;
      const n = channels(s).find(x => v.src[x] === bad), { send } = AUX.find(a => a.out === into(s, spk + '.i').a), k = n.slice(2);
      // Pita por lo que sube la salida del compresor: si hace falta ese volumen, lo que baja es el envío
      if (s.ch[n].comp?.m && !ringing({ ...s.ch[n], comp: null }, bad, send)) {
        const where = `El pitido sale por ${GEAR[spk].the}: algún micro está recogiendo su propio sonido.`, what = `En el canal ${k}, la salida del compresor sube también lo que vuelve al micro.`;
        return v.comp[bad].off > 0 || !level.goals.some(g => g[0] === 'volumen' && g[1] === bad)
          ? inPanel(s, n, 'del compresor')('salida ' + n, where, what, 'Baja la salida poco a poco.', LOOK.fx('com'))
          : clue('acople ' + n, where, what, `Baja el envío a monitor del canal ${k} hasta que deje de pitar.`, LOOK.knob(n, send));
      }
      // Pita porque el ecualizador sube una zona, o hace falta ese nivel y hay que quitar el pitido con él
      if (!ringing({ ...s.ch[n], eq: [] }, bad, send)) return inPanel(s, n, 'del ecualizador')('subida ' + n, `El pitido sale por ${GEAR[spk].the}: algún micro está recogiendo su propio sonido.`,
        `En el canal ${k}, el ecualizador sube una zona, y lo que se sube acopla antes.`, 'Baja el nivel de la banda poco a poco.', LOOK.fx('eqg'));
      if (level.goals.some(g => g[0] === 'fuerte' && g[1] === spk && g[2] === bad)) return hintRing(s, v, level, spk, bad);
      return clue('acople ' + n, `El pitido sale por ${GEAR[spk].the}: algún micro está recogiendo su propio sonido.`,
        `Es el canal ${k}: entre su ganancia y su envío hay demasiado.`, `Baja el envío a monitor del canal ${k} hasta que deje de pitar.`, LOOK.knob(n, send));
    }
    const goal = level.goals.find(g => !met(v, g, s));
    if (!goal) return clue('hecho', ...Array(3).fill('Todo lo que pide esta parte está hecho.'), '');
    const [spk, id, want = true] = goal;
    if (spk === 'off') return hintOff(s);
    if (spk === 'fuerte') return hintRing(s, v, level, id, want);
    if (['limpio', 'nivel', 'parejo', 'volumen'].includes(spk) && !here(v, id)) return hintSignal(s, v, id);
    if (here(v, id) && (['parejo', 'volumen'].includes(spk) || (spk === 'entero' && v.comp[id].flat))) return hintComp(s, v, level, spk, id);
    if (here(v, id) && (['limpio', 'nivel'].includes(spk) || (spk === 'entero' && (v.gate[id].eats || v.gate[id].cuts)))) return hintGate(s, v, level, spk, id);
    if (['eq', 'halla', 'sitio'].includes(spk) || (spk === 'entero' && here(v, id) && v.eq[id].low)) return hintEq(s, v, level, goal);
    if (spk === 'sin' || spk === 'entero') return channels(s).some(n => v.src[n] === id) ? hintFilter(s, v, level, goal) : hintSignal(s, v, id);
    // MAIN y AUX cambiados: todo lo demás parece un fallo hasta que se arregla
    const crossed = s.cables.find(c => isLineOut(c.a) && (c.a === 'main.o') !== (kindOf(c.b) === 'etapa') && !chOf(c.b));
    if (crossed) {
      const right = GEAR[nodeOf(crossed.b)].from;
      return clue('salidas', 'Compara lo que suena en cada altavoz con lo que debería sonar.', `Mira las salidas de la mesa: MAIN es la mezcla del público y AUX, la de los monitores.`,
        `Apaga los amplificadores, quita ese cable y une ${PORTS[right][3]} con la ${PORTS[crossed.b][3].toLowerCase()}.`, LOOK.port(right, crossed.b));
    }
    if (!want) {
      const bus = AUX.find(a => a.out === into(s, spk + '.i')?.a), n = channels(s).find(x => v.src[x] === id);
      return clue('sobra ' + id, `Escucha ${GEAR[spk].the}: hay algo que no hace falta ahí.`, `Sobra ${ART[id]}. Cada canal decide cuánto manda a ese altavoz.`,
        `Baja a cero el envío a monitor del canal ${n.slice(2)}.`, bus ? LOOK.knob(n, bus.send) : LOOK.fader(n));
    }
    return hintSignal(s, v, id, spk);
  }
  const live = s => amps(s).filter(id => s.power[id]);
  function hintOff(s) {
    const [on] = live(s);
    if (on) return clue('apagar ' + on, 'Al recoger también importa el orden.', 'Lo primero que se apaga es lo que mueve los altavoces.', `Apaga ${GEAR[on].the}.`, LOOK.power(on));
    const n = channels(s).find(x => s.ch[x].p48);
    if (n) return clue('quitar ' + n, 'Los altavoces ya están callados: sigue con la mesa.', 'Queda phantom puesta en algún canal.', `Quita los 48 V del canal ${n.slice(2)}.`, LOOK.tog(n, 'p48'));
    return clue('apagar desk', 'Ya casi está: queda un aparato encendido.', 'Con lo demás apagado, la mesa se puede apagar sin golpes.', 'Apaga la mesa.', LOOK.power('desk'));
  }
  // Si el panel está en otro canal, lo primero es elegir el bueno
  const inPanel = (s, n, panel) => (key, where, what, how, look) => s.sel === n ? clue(key, where, what, how, look)
    : clue(key, where, what, `Elige el canal ${n.slice(2)} en el panel ${panel}. Después, ${how[0].toLowerCase()}${how.slice(1)}`, LOOK.sel(n));
  // Ecualizador: primero la frecuencia, después el nivel y, si se lleva de más, la anchura
  function hintEq(s, v, level, [goal, id, other]) {
    const on = n => channels(s).find(x => v.src[x] === n), missing = [id, ...(goal === 'sitio' ? [other] : [])].find(x => !on(x));
    if (missing) return hintSignal(s, v, missing);
    // Para hacer sitio se toca la fuente que tapa, salvo que a la tapada le hayan quitado justo su zona
    const who = goal === 'sitio' && at(v, id, SPOT[id]) >= 0 ? other : id;
    const n = on(who), k = n.slice(2), b = s.ch[n].eq[0], { tone, low } = v.eq[who], has = x => level.fx?.includes(x);
    const go = inPanel(s, n, 'del ecualizador'), key = `eq ${goal} ${n} `;
    const move = f => [`Lleva la frecuencia a unos ${hz(f)}.`, LOOK.fx('eqf')];
    const less = ['Baja el nivel de la banda poco a poco.', LOOK.fx('eqg')], more = ['Sube el nivel de la banda poco a poco.', LOOK.fx('eqg')];
    if (goal === 'halla') {
      const where = `Escucha ${ART[who]} mientras mueves la frecuencia.`, what = 'La zona que molesta es donde peor suena con la banda subida.';
      return b.g < 3 && has('eqg') ? go(key + 'subir', where, what, ...more) : go(key + 'barrer', where, what, ...move(tone.f));
    }
    if (goal === 'sitio') {
      const where = `${cap(ART[id])} y ${ART[other]} suenan en la misma zona.`;
      if (who === id) return go(key + 'devolver', where, `En el canal ${k} se ha bajado justo la zona que hay que oír.`, ...more);
      const what = `No hace falta subir ${ART[id]}: baja un poco esa zona en el canal ${k}.`;
      return b.g && !close(b.f, SPOT[id]) || !b.g && b.f !== SPOT[id] ? go(key + 'frecuencia', where, what, ...move(SPOT[id])) : go(key + 'nivel', where, what, ...less);
    }
    if (goal === 'eq') {
      const where = `Escucha ${ART[who]}: hay una zona que suena más que el resto.`;
      if (!(tone?.g > 0)) return go(key + 'de más', where, `En el canal ${k}, el ecualizador está subiendo demasiado una zona.`, ...less);
      const what = `Se corrige en el canal ${k}: con la banda subida se busca dónde está y después se baja.`;
      if (!close(b.f, tone.f) && has('eqf')) return go(key + 'frecuencia', where, what, ...move(tone.f));
      if (b.g > -tone.g - 1 && has('eqg')) return go(key + 'nivel', where, `La banda del canal ${k} ya está en la zona, pero no la baja lo suficiente.`, ...less);
      return go(key + 'anchura', where, `La banda del canal ${k} es tan estrecha que deja parte fuera.`, 'Ensancha un poco la banda.', LOOK.fx('eqq'));
    }
    const where = `Compara ${ART[who]} con y sin ecualizador: le falta una parte.`;
    if (tone?.g < 0) return !close(b.f, tone.f) && has('eqf') ? go(key + 'frecuencia', where, `La fuente ya llega así: hay que subir esa zona en el canal ${k}.`, ...move(tone.f))
      : go(key + 'subir', where, `La fuente ya llega así: hay que subir esa zona en el canal ${k}.`, ...more);
    const what = `En el canal ${k}, el ecualizador se está llevando más de la cuenta.`;
    if (tone && !close(b.f, tone.f) && has('eqf')) return go(key + 'frecuencia', where, what, ...move(tone.f));
    if (tone && b.q < tone.q && has('eqq')) return go(key + 'estrechar', where, what, 'Estrecha un poco la banda.', LOOK.fx('eqq'));
    return go(key + 'cero', where, what, ...more);
  }
  // Puerta: primero que llegue señal, después el umbral y al final el cierre
  function hintGate(s, v, level, goal, id) {
    const n = channels(s).find(x => v.src[x] === id), k = n.slice(2), g = v.gate[id], go = inPanel(s, n, 'de la puerta'), key = `puerta ${n} `;
    const up = ['Sube el umbral poco a poco.', LOOK.fx('gat')], down = ['Baja el umbral poco a poco.', LOOK.fx('gat')];
    const ch = s.ch[n];
    if (v.meter[n] !== 'on') return hintSignal(s, v, id);
    if (goal === 'nivel' || (g.on && usual(s, id) - ch.gain >= 2)) return clue(key + 'ganancia', g.on ? `Escucha ${ART[id]}: a su puerta le cuesta abrirse.` : `Mira el medidor de ${ART[id]}: se mueve poco.`.replace('de el ', 'del '), `Al canal ${k} le llega menos nivel del que debería.`, `Sube la ganancia del canal ${k} hasta ${usual(s, id)}.`, LOOK.knob(n, 'gain'));
    if (!DYN[id]) return go(key + 'sobra', `Escucha ${ART[id]}: va y viene a trozos.`, `En el canal ${k} hay una puerta, y una fuente que suena sin parar no la necesita.`, 'Baja el umbral del todo para apagar la puerta.', LOOK.fx('gat'));
    if (goal === 'limpio') {
      const where = `Escucha el canal de ${ART[id]} en las pausas: se cuela ${FROM[DYN[id].from]}.`.replace('de el ', 'del ');
      if (g.t <= DYN[id].leak) return go(key + 'subir', where, g.on ? `La puerta del canal ${k} se abre también con lo que sobra.` : `La puerta del canal ${k} está apagada.`, ...up);
      return go(key + 'acortar', where, `La puerta del canal ${k} tarda tanto en cerrarse que sigue abierta cuando ya no debería.`, 'Acorta el cierre.', LOOK.fx('gar'));
    }
    if (g.eats) return go(key + 'bajar', g.shut ? `Escucha ${ART[id]}: no suena nada.` : `Escucha ${ART[id]}: lo más suave no suena.`, `La puerta del canal ${k} pide más nivel del que llega.`, ...down);
    return go(key + 'alargar', `Escucha los finales de ${ART[id]}: se cortan de golpe.`.replace('de el ', 'del '), `La puerta del canal ${k} se cierra demasiado pronto.`, 'Alarga el cierre.', LOOK.fx('gar'));
  }
  // Compresor: que llegue señal, después dónde actúa, cuánto aprieta y, al final, lo que se recupera
  function hintComp(s, v, level, goal, id) {
    const n = channels(s).find(x => v.src[x] === id), k = n.slice(2), c = v.comp[id], loud = c.range[1], has = x => level.fx?.includes(x);
    if (v.meter[n] !== 'on') return hintSignal(s, v, id);
    if (usual(s, id) - s.ch[n].gain >= 2) return clue(`compresor ${n} ganancia`, `Mira el medidor de ${ART[id]}: se mueve poco.`.replace('de el ', 'del '), `Al canal ${k} le llega menos nivel del que debería, y el compresor no se entera.`, `Sube la ganancia del canal ${k} hasta ${usual(s, id)}.`, LOOK.knob(n, 'gain'));
    const go = inPanel(s, n, 'del compresor'), key = `compresor ${n} `;
    const to = (what, mando, fx) => [`${what} ${mando} poco a poco.`, LOOK.fx(fx)];
    if (goal === 'volumen') {
      const less = c.off > 0;
      return go(key + (less ? 'bajar' : 'subir'), `Compara ${ART[id]} con y sin compresor: no suena igual de fuerte.`,
        c.gr < 1 ? `En el canal ${k} el compresor no baja nada, pero su salida sí sube.` : `En el canal ${k} el compresor baja unos ${Math.round(c.gr)} dB en lo más fuerte: la salida tiene que devolver más o menos eso.`, ...to(less ? 'Baja' : 'Sube', 'la salida', 'com'));
    }
    if (goal === 'parejo') {
      const where = `Escucha ${ART[id]}: hay partes que saltan y otras que se pierden.`;
      if (has('cot') && (c.t > loud - 6 || c.r >= 4 || !has('cor'))) return go(key + 'umbral', where, `Al compresor del canal ${k} casi no le llega nada por encima del umbral.`, ...to('Baja', 'el umbral', 'cot'));
      return go(key + 'ratio', where, `El compresor del canal ${k} actúa, pero aprieta poco.`, ...to('Sube', 'la ratio', 'cor'));
    }
    const where = `Compara ${ART[id]} con y sin compresor: ahora todo suena igual de fuerte.`;
    if (c.calm) return go(key + 'sobra', where, `En el canal ${k} hay un compresor, y ${ART[id]} no tenía altibajos.`, 'Sube el umbral hasta que el compresor deje de actuar.', LOOK.fx('cot'));
    if (has('cor') && (c.r > 4 || !has('cot'))) return go(key + 'menos', where, `El compresor del canal ${k} aprieta demasiado.`, ...to('Baja', 'la ratio', 'cor'));
    return go(key + 'alto', where, `El compresor del canal ${k} actúa casi todo el rato.`, ...to('Sube', 'el umbral', 'cot'));
  }
  // Más nivel en un monitor del que se puede dar sin que pite
  function hintRing(s, v, level, spk, id) {
    const n = channels(s).find(x => v.src[x] === id), x = v.spk[spk].find(x => x.id === id);
    if (!x) return hintSignal(s, v, id, spk);
    const k = n.slice(2), b = s.ch[n].eq[0], send = AUX.find(a => a.out === into(s, spk + '.i').a).send, name = GEAR[spk].the;
    if (!x.howl) return clue('nivel ' + n, `Escucha ${name}: ${ART[id]} suena con poco nivel.`, `Lo que llega ahí depende del envío del canal ${k}.`, `Sube el envío a monitor del canal ${k}.`, LOOK.knob(n, send));
    const go = inPanel(s, n, 'del ecualizador'), key = 'pitido ' + n, where = `El pitido sale por ${name}: el micro recoge su propio sonido en una sola frecuencia.`;
    const what = `Se quita en el canal ${k} bajando esa frecuencia con una banda estrecha.`;
    if (level.fx?.includes('eqf') && !close(b.f, x.ring)) return go(key + ' frecuencia', where, what, `Lleva la frecuencia a unos ${hz(EQ.f.reduce((a, f) => Math.abs(Math.log2(f / x.ring)) < Math.abs(Math.log2(a / x.ring)) ? f : a))}.`, LOOK.fx('eqf'));
    return go(key + ' nivel', where, what, 'Baja el nivel de la banda poco a poco.', LOOK.fx('eqg'));
  }
  function hintFilter(s, v, level, [spk, id, kind]) {
    const n = channels(s).find(x => v.src[x] === id), k = n.slice(2), f = v.fil[id], fx = level.fx || [], go = inPanel(s, n, 'de filtros');
    const freq = fx.includes('freq');
    if (spk === 'entero') return thin(f, id)
      ? go('cuerpo ' + n, `Compara ${ART[id]} con y sin filtros: ha perdido algo.`, `En el canal ${k}, el corta graves le quita cuerpo.`, freq ? 'Baja la frecuencia del corta graves poco a poco.' : 'Apaga el corta graves.', LOOK.fx(freq ? 'hfreq' : 'hpf'))
      : go('brillo ' + n, `Compara ${ART[id]} con y sin filtros: ha perdido algo.`, `En el canal ${k}, el corta agudos le quita brillo.`, freq ? 'Sube la frecuencia del corta agudos poco a poco.' : 'Apaga el corta agudos.', LOOK.fx(freq ? 'lfreq' : 'lpf'));
    const high = kind === 'soplido', name = high ? 'corta agudos' : 'corta graves', key = `${kind} ${n}`;
    const where = `Escucha ${ART[id]}: trae ${kind}.`, what = `${high ? 'Es un ruido agudo' : 'Es un ruido grave'}: se quita en el canal ${k} con el ${name}.`;
    if (!(high ? f.lpf : f.hpf)) return go(key + ' no', where, what, `Enciende el ${name}.`, LOOK.fx(high ? 'lpf' : 'hpf'));
    if (kind === 'retumbe' && f.slope !== 24 && fx.includes('slope')) return go(key + ' 24', where, `El ${name} del canal ${k} está puesto, pero cae demasiado despacio.`, 'Cambia la pendiente a 24.', LOOK.fx('slope'));
    return go(key + ' corto', where, `El ${name} del canal ${k} está puesto, pero no llega.`, high ? 'Baja la frecuencia del corta agudos poco a poco.' : 'Sube la frecuencia del corta graves poco a poco.', LOOK.fx(high ? 'lfreq' : 'hfreq'));
  }
  // De la fuente al altavoz, en orden. Sin altavoz, solo hasta la mesa
  function hintSignal(s, v, id, spk) {
    const where = `Sigue ${ART[id]} desde el principio: se pierde antes de llegar a la mesa.`;
    if (!s.power.desk) {
      const [on] = live(s);
      return clue('mesa', 'Mira qué aparatos están encendidos.', 'Sin la mesa encendida no pasa ninguna señal.', on && powerDanger(s, 'desk') ? `Apaga antes ${GEAR[on].the} y después enciende la mesa.` : 'Enciende la mesa.', LOOK.power(on && powerDanger(s, 'desk') ? on : 'desk'));
    }
    // El tramo hasta la mesa puede tener una caja de inyección por medio
    let out = s.nodes.find(n => GEAR[n].src === id) + '.o';
    const box = kindOf(out) === 'instrumento' ? s.nodes.find(n => GEAR[n].type === 'di' && [undefined, out].includes(into(s, n + '.i')?.a)) : '';
    for (const [p, to] of [...(box ? [[out, box + '.i']] : []), [box ? box + '.o' : out, '']]) {
      const c = from(s, p), name = PORTS[p][3], key = 'cable ' + p;
      const free = to || (channels(s).find(n => n === chFor(s, nodeOf(p)) && !into(s, n + '.i')) || channels(s).find(n => !into(s, n + '.i')) || 'ch1') + '.i';
      if (!c) {
        const n = chOf(free), open = n && through(s, n);
        return clue(key, where, `${name}: ahí falta un cable.`, `${open ? `Silencia el canal ${n.slice(2)} y une` : 'Une'} ${name} con ${PORTS[free][3]}.`, LOOK.port(p, free));
      }
      if (to ? c.b !== to : !chOf(c.b)) return clue(key + ' mal', where, `${name}: ese cable no va donde debe.`, `Quítalo y une ${name} con ${PORTS[free][3]}.`, LOOK.port(p, c.b));
      if (c.broken) return clue(key + ' roto', where, `Prueba con el tester el cable que sale de ${name}.`, 'Ese cable está cortado: quítalo y pon otro.', LOOK.port(p, c.b));
      out = p;
    }
    const n = chOf(from(s, out).b), k = n.slice(2), ch = s.ch[n];
    if (typeOf(nodeOf(out)).phantom && !ch.p48) return clue('48V ' + n, where, `${cap(GEAR[nodeOf(out)].the)} necesita alimentación para dar señal.`,
      phantomDanger(s, n) ? `Silencia el canal ${k}, activa sus 48 V y vuelve a abrirlo.` : `Activa los 48 V del canal ${k}.`, LOOK.tog(n, 'p48'));
    if (!ch.gain) return clue('ganancia ' + n, `Mira los medidores de la mesa: el del canal ${k} no se mueve.`, 'La señal llega al canal, pero su previo está cerrado.', `Sube la ganancia del canal ${k} sin llegar al rojo.`, LOOK.knob(n, 'gain'));
    if (v.meter[n] === 'hot') return clue('recorta ' + n, 'Mira los medidores de la mesa: uno llega al rojo.', `El canal ${k} recorta porque entra demasiada señal.`, `Baja la ganancia del canal ${k} hasta que salga del rojo.`, LOOK.knob(n, 'gain'));
    if (v.gate[id].shut) return inPanel(s, n, 'de la puerta')('puerta ' + n, `${cap(ART[id])} llega a la mesa, porque su medidor se mueve, pero no sale del canal.`, `La puerta del canal ${k} tiene el umbral tan alto que no llega a abrirse.`, 'Baja el umbral poco a poco.', LOOK.fx('gat'));
    if (!spk) return clue('canal ' + n, where, `Revisa el canal ${k}.`, `Comprueba el cable del canal ${k}.`, LOOK.port(n + '.i'));

    // De la mesa al altavoz
    const direct = GEAR[spk].type === 'activo', bus = GEAR[direct ? spk : nodeOf(GEAR[spk].from)].from, send = direct ? AUX.find(a => a.out === bus).send : '';
    const inDesk = `${cap(ART[id])} llega a la mesa, pero no sale de ella hacia ${GEAR[spk].the}.`;
    if (ch.mute) return clue('mute ' + n, inDesk, `Revisa el canal ${k}: algo lo tiene callado.`, `Quita el Mute del canal ${k}.`, LOOK.tog(n, 'mute'));
    if (direct && !ch[send]) return clue('envío ' + n, inDesk, `Lo que va al monitor no depende del fader: tiene su propio mando en el canal ${k}.`, `Sube el envío a monitor del canal ${k}.`, LOOK.knob(n, send));
    if (!direct && !ch.fader) return clue('fader ' + n, inDesk, `Revisa cuánto deja salir el canal ${k}.`, `Sube el fader del canal ${k}.`, LOOK.fader(n));
    if (!direct && !s.main) return clue('general', 'Los canales tienen señal, pero la sala no oye nada.', 'Todo lo que va a la sala pasa por un último fader.', 'Sube el fader general.', LOOK.main);
    // Un tramo de cable a la salida
    const after = (p, q, say) => {
      const c = into(s, q), key = 'salida ' + q;
      if (c && c.a !== p) return clue(key + ' mal', say, `${PORTS[q][3]}: ese cable viene de otro sitio.`, `Quítalo y une ${PORTS[p][3]} con ${PORTS[q][3]}.`, LOOK.port(p, q));
      if (c?.broken) return clue(key + ' roto', say, `Prueba con el tester el cable que llega a ${PORTS[q][3]}.`, 'Ese cable está cortado. Con el sistema en silencio, quítalo y pon otro.', LOOK.port(p, q));
      const busy = !c && from(s, p);
      if (busy) return clue(key + ' ocupado', say, `${PORTS[p][3]}: ese cable no va donde debe.`, `Quítalo y une ${PORTS[p][3]} con ${PORTS[q][3]}.`, LOOK.port(p, busy.b));
      if (!c) return clue(key, say, `${PORTS[q][3]}: ahí falta un cable.`, `Une ${PORTS[p][3]} con ${PORTS[q][3]}.`, LOOK.port(p, q));
    };
    const box2 = direct ? spk : nodeOf(GEAR[spk].from), beyond = `La mesa ya saca la señal: el fallo está de la mesa hacia ${GEAR[spk].the}.`;
    const found = after(bus, box2 + '.i', beyond) || (!direct && after(GEAR[spk].from, spk + '.i', beyond));
    if (found) return found;
    return clue('encender ' + box2, beyond, `Los cables están bien: mira si ${GEAR[box2].the} funciona.`, `Enciende ${GEAR[box2].the}.`, LOOK.power(box2));
  }

  const api = { SRC, ART, TYPES, GEAR, PORTS, CABLES, AUX, LEVELS, PHASES, HPF, LPF, KEEP, EQ, GATE, DYN, steady, door, COMP, RANGE, squeeze, usual, SPOT, hz, close, excess, hollow, NOISE, cutBy, channelDb, typeOf, nodeOf, channels, has, thin, dull, unfiltered, blank, wired, start, next, evaluate, met, goalName, solved, silenced, hint, plugDanger, phantomDanger, powerDanger, wrongOrder, plugKind, connect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.Motor = api;
})();
