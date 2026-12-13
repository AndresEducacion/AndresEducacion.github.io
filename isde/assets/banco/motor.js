// Lógica del banco de montaje: qué aparatos hay, por dónde va la señal, cuándo suena un chasquido y los niveles.
// No toca la página (la dibuja juego.js), así que también se puede probar con node.
(() => {
  const CH = ['ch1', 'ch2', 'ch3'];
  const SRC = { mic: 'voz', con: 'ambiente', bass: 'bajo' };
  // Cada conector: tipo, si es salida, en qué aparato está, nombre completo y rótulo corto
  const PORTS = {
    'mic.o': ['xlr', true, 'mic', 'Micro de voz', 'XLR'],
    'con.o': ['xlr', true, 'con', 'Micro aéreo', 'XLR'],
    'bass.o': ['jack', true, 'bass', 'Bajo', 'Jack'],
    'di.i': ['jack', false, 'di', 'Entrada de la DI', 'Jack'],
    'di.o': ['xlr', true, 'di', 'Salida de la DI', 'XLR'],
    'ch1.i': ['xlr', false, 'desk', 'Canal 1', ''],
    'ch2.i': ['xlr', false, 'desk', 'Canal 2', ''],
    'ch3.i': ['xlr', false, 'desk', 'Canal 3', ''],
    'main.o': ['xlr', true, 'desk', 'MAIN de la mesa', 'Main'],
    'aux.o': ['xlr', true, 'desk', 'AUX de la mesa', 'Aux'],
    'amp.i': ['xlr', false, 'amp', 'Entrada de la etapa', 'Entrada'],
    'amp.a': ['speakon', true, 'amp', 'Salida A de la etapa', 'A'],
    'amp.b': ['speakon', true, 'amp', 'Salida B de la etapa', 'B'],
    'mon.i': ['xlr', false, 'mon', 'Entrada del monitor', 'Entrada'],
    'pal.i': ['speakon', false, 'pal', 'PA izquierda', 'Entrada'],
    'par.i': ['speakon', false, 'par', 'PA derecha', 'Entrada']
  };
  const CABLES = { xlr: 'XLR', jack: 'jack de instrumento', speakon: 'Speakon' };
  const MIC_OUT = ['mic.o', 'con.o', 'di.o'];
  const LINE_OUT = ['main.o', 'aux.o'];
  const ALL = ['mic', 'con', 'bass', 'di', 'desk', 'amp', 'mon', 'pal', 'par'];
  const GOAL_NAME = { pal: 'PA izq.', par: 'PA dcha.', mon: 'monitor' };
  const OFF_NAME = { amp: 'Etapa apagada', mon: 'Monitor apagado', p48: 'Phantom quitada', desk: 'Mesa apagada' };

  const blank = () => ({
    cables: [], power: { desk: false, amp: false, mon: false }, main: 0,
    ch: Object.fromEntries(CH.map(c => [c, { gain: 0, fader: 0, send: 0, mute: false, p48: false }])),
    faults: []
  });
  // Un sistema bien montado y sonando
  function wired() {
    const s = blank();
    s.cables = [['mic.o', 'ch1.i'], ['con.o', 'ch2.i'], ['bass.o', 'di.i'], ['di.o', 'ch3.i'], ['main.o', 'amp.i'], ['aux.o', 'mon.i'], ['amp.a', 'pal.i'], ['amp.b', 'par.i']]
      .map(([a, b]) => ({ a, b }));
    s.power = { desk: true, amp: true, mon: true };
    s.main = 7;
    s.ch.ch1 = { gain: 5, fader: 7, send: 6, mute: false, p48: false };
    s.ch.ch2 = { gain: 4, fader: 6, send: 0, mute: false, p48: true };
    s.ch.ch3 = { gain: 5, fader: 6, send: 0, mute: false, p48: true };
    return s;
  }
  // El mismo, solo con los aparatos que tiene el nivel
  function rigged(nodes) {
    const s = wired();
    s.cables = s.cables.filter(c => nodes.includes(PORTS[c.a][2]) && nodes.includes(PORTS[c.b][2]));
    if (!nodes.includes('mon')) s.power.mon = false;
    return s;
  }

  // ---------- Por dónde va la señal ----------
  const into = (s, p) => s.cables.find(c => c.b === p);
  const from = (s, p) => s.cables.find(c => c.a === p);
  const good = c => !!c && !c.broken;
  // La phantom llega a una salida desde el canal en el que está enchufada
  function phantom(s, out) {
    const c = from(s, out);
    return !!(s.power.desk && good(c) && s.ch[c.b.slice(0, 3)]?.p48);
  }
  // Lo que sale de una fuente o de la DI
  function emits(s, out) {
    if (out === 'mic.o') return 'mic';
    if (out === 'con.o') return phantom(s, 'con.o') ? 'con' : null;
    if (out === 'bass.o') return 'bass';
    const d = into(s, 'di.i');
    return good(d) && d.a === 'bass.o' && phantom(s, 'di.o') ? 'bass' : null;
  }
  function channelSource(s, n) {
    const c = into(s, n + '.i');
    return good(c) && MIC_OUT.includes(c.a) ? emits(s, c.a) : null;
  }
  // Un micro que se oye demasiado fuerte en su monitor se vuelve a captar y pita
  const howls = (ch, id) => id !== 'bass' && ch.gain + ch.send >= (id === 'con' ? 10 : 15);
  function evaluate(s) {
    const src = Object.fromEntries(CH.map(n => [n, channelSource(s, n)]));
    const meter = Object.fromEntries(CH.map(n => [n, s.power.desk && src[n] && s.ch[n].gain > 0 ? (s.ch[n].gain >= 9 ? 'hot' : 'on') : '']));
    const bus = (knob, level) => CH.filter(n => meter[n] && !s.ch[n].mute && s.ch[n][knob] > 0)
      .map(n => ({ id: src[n], clip: meter[n] === 'hot', vol: level(s.ch[n]), ...(knob === 'send' && howls(s.ch[n], src[n]) ? { howl: true } : {}) }));
    const out = { 'main.o': s.main > 0 ? bus('fader', c => c.fader * s.main / 100) : [], 'aux.o': bus('send', c => c.send / 10) };
    const line = p => { const c = into(s, p); return good(c) && LINE_OUT.includes(c.a) ? out[c.a] : []; };
    const amp = s.power.amp ? line('amp.i') : [];
    const speaker = p => { const c = into(s, p); return good(c) && c.a.startsWith('amp.') ? amp : []; };
    const mon = s.power.mon ? line('mon.i') : [];
    // Qué lleva cada salida: es lo que se ve correr por sus cables
    const port = { ...out, 'amp.a': amp, 'amp.b': amp };
    for (const p of ['mic.o', 'con.o', 'bass.o', 'di.o']) {
      const id = emits(s, p);
      port[p] = id ? [{ id }] : [];
    }
    return { src, meter, port, main: out['main.o'], aux: out['aux.o'], amp, pal: speaker('pal.i'), par: speaker('par.i'), mon, howl: mon.some(x => x.howl) };
  }

  // ---------- Objetivos ----------
  // Uno es [altavoz, fuente], [altavoz, fuente, false] si no debe sonar ahí, o ['off', aparato]
  function met(v, [spk, id, want = true], s) {
    if (spk === 'off') return id === 'p48' ? CH.every(n => !s.ch[n].p48) : !s.power[id];
    return want ? v[spk].some(x => x.id === id && !x.clip && !x.howl) : !v[spk].some(x => x.id === id);
  }
  function goalName([spk, id, want = true]) {
    if (spk === 'off') return OFF_NAME[id];
    return want ? `${SRC[id].replace(/^./, c => c.toUpperCase())} en ${GOAL_NAME[spk]}` : `Sin ${SRC[id]} en ${GOAL_NAME[spk]}`;
  }
  const solved = (s, level) => { const v = evaluate(s); return !v.howl && level.goals.every(g => met(v, g, s)); };
  // En los niveles en directo, la fuente que el público ha dejado de oír
  const silenced = (v, level) => (level.keep || []).find(id => ![...v.pal, ...v.par].some(x => x.id === id));

  // ---------- Chasquidos ----------
  // Solo hay golpe si el transitorio tiene un camino abierto hasta un altavoz encendido
  const ampLive = s => s.power.amp && ['amp.a', 'amp.b'].some(o => good(from(s, o)));
  function heard(s, out) {
    const c = from(s, out);
    if (!good(c)) return '';
    if (c.b === 'amp.i') return ampLive(s) ? 'la PA' : '';
    return c.b === 'mon.i' && s.power.mon ? 'el monitor' : '';
  }
  // Lo que entra por un canal sale por donde ese canal esté abierto
  function through(s, n) {
    const ch = s.ch[n];
    if (!s.power.desk || ch.mute) return '';
    const where = (ch.fader > 0 && s.main > 0 && heard(s, 'main.o')) || (ch.send > 0 && heard(s, 'aux.o'));
    return where ? `El canal ${n.slice(2)} estaba abierto hacia ${where}: siléncialo antes.` : '';
  }
  // Cada función devuelve por qué suena el chasquido, o nada si la maniobra es segura
  function plugDanger(s, { a, b }) {
    const n = b.slice(0, 3);
    if (CH.includes(n)) return through(s, n);
    // La DI activa solo deja pasar el golpe si está alimentada
    if (b === 'di.i') return phantom(s, 'di.o') ? through(s, from(s, 'di.o').b.slice(0, 3)) : '';
    if (b === 'amp.i') return ampLive(s) ? 'La etapa estaba encendida: apágala antes de tocar su entrada.' : '';
    if (b === 'mon.i') return s.power.mon ? 'El monitor estaba encendido: apágalo antes de tocar su entrada.' : '';
    if (a.startsWith('amp.')) return s.power.amp && evaluate(s).amp.length ? 'La etapa estaba sacando señal: baja el general o apágala antes de tocar un altavoz.' : '';
    return '';
  }
  function phantomDanger(s, n) {
    const c = into(s, n + '.i');
    return good(c) && MIC_OUT.includes(c.a) ? through(s, n) : '';
  }
  const ORDER = 'La mesa se enciende antes que los amplificadores y se apaga después.';
  const powerDanger = (s, k) => k === 'desk' && (heard(s, 'main.o') || heard(s, 'aux.o')) ? ORDER : '';
  // Orden equivocado aunque no suene nada: cuenta para el informe
  const wrongOrder = (s, k) => (k === 'desk' ? s.power.desk && (s.power.amp || s.power.mon) : !s.power[k] && !s.power.desk) ? ORDER : '';
  // Qué maniobra es tocar un cable
  const plugKind = ({ a, b }) => CH.includes(b.slice(0, 3)) || b === 'di.i' ? 'canal' : b === 'amp.i' || b === 'mon.i' ? 'entrada' : a.startsWith('amp.') ? 'altavoz' : '';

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
    if ((b === 'amp.i' || b === 'mon.i') && MIC_OUT.includes(a)) note = 'La señal de micrófono es muy débil: antes tiene que pasar por un previo de la mesa.';
    if (b.startsWith('ch') && LINE_OUT.includes(a)) note = 'Estás devolviendo una salida de la mesa a una entrada.';
    return { cable: { a, b }, note };
  }

  // ---------- Niveles ----------
  const both = (...ids) => ids.flatMap(id => [['pal', id], ['par', id]]);
  const VOICE = ['mic', 'desk', 'amp', 'pal', 'par'];
  const BAND = [...both('mic', 'con', 'bass'), ['mon', 'mic']];
  const cable = (s, b) => s.cables.find(c => c.b === b);
  const cut = (s, b) => { cable(s, b).broken = true; };
  const pull = (s, b) => s.cables.splice(s.cables.indexOf(cable(s, b)), 1);

  // Cada nivel es un trabajo con una o varias partes. Una parte con «setup» arranca con el sistema montado
  // y ese fallo; sin él, la primera empieza desde cero y las siguientes siguen con lo que ya esté montado
  const LEVELS = [
    { id: 'voz', chapter: 'Montar', name: 'Primer sonido', nodes: VOICE, parts: [
      { name: 'Un altavoz', goals: [['pal', 'mic']],
        brief: 'Lleva la voz hasta la PA izquierda: arrastra un cable de una salida a una entrada. Enciende primero la mesa y al final la etapa, y sube niveles.',
        lesson: 'Se conecta con todo apagado, se enciende la mesa y por último la etapa.' },
      { name: 'Los dos lados', goals: both('mic'),
        brief: 'Ahora la voz tiene que salir por los dos altavoces de la PA. Antes de tocar un cable de altavoz, apaga la etapa.',
        lesson: 'La etapa tiene dos salidas: una para cada lado de la sala.' } ] },
    { id: 'phantom', chapter: 'Montar', name: 'Condensador y bajo', nodes: ['mic', 'con', 'bass', 'di', 'desk', 'amp', 'pal', 'par'], parts: [
      { name: 'El condensador', goals: both('mic', 'con'),
        brief: 'Monta la voz y el micro aéreo en la PA. El aéreo es de condensador: sin alimentación phantom no da señal.',
        lesson: 'El condensador necesita los 48 V de la mesa. El micro dinámico de voz funciona sin ellos.' },
      { name: 'El bajo', goals: both('mic', 'con', 'bass'),
        brief: 'Súmale el bajo. Sale por jack y la mesa quiere XLR: usa la caja de inyección, que es activa. Conecta con el canal cerrado.',
        lesson: 'Una DI activa se alimenta con la phantom del canal en el que está enchufada.' } ] },
    { id: 'monitores', chapter: 'Montar', name: 'El monitor', nodes: ['mic', 'con', 'desk', 'amp', 'mon', 'pal', 'par'], parts: [
      { name: 'Que se oiga quien canta', goals: [...both('mic'), ['mon', 'mic']],
        brief: 'Además del público, quien canta necesita oírse en su monitor. El monitor es activo y se enciende aparte.',
        lesson: 'El monitor sale por AUX y se ajusta con el envío del canal, aparte de la mezcla del público.' },
      { name: 'Solo su voz', goals: [...both('mic', 'con'), ['mon', 'mic'], ['mon', 'con', false]],
        brief: 'Añade el micro aéreo para el público. Al monitor, solo la voz: un micro aéreo en el monitor acaba acoplando.',
        lesson: 'Cada envío AUX es una mezcla distinta de la que oye el público.' } ] },
    { id: 'completo', chapter: 'Montar', name: 'El bolo completo', nodes: ALL, parts: [
      { name: 'Montaje', goals: BAND,
        brief: 'Voz, ambiente y bajo, PA y monitor. Todo desde cero y sin un solo chasquido.',
        lesson: 'Cables, mesa, ganancias y, lo último, los amplificadores.' },
      { name: 'Recogida', goals: [['off', 'amp'], ['off', 'mon'], ['off', 'p48'], ['off', 'desk']],
        brief: 'Fin del concierto. Apaga todo en el orden correcto y deja la mesa sin phantom, sin un solo chasquido.',
        lesson: 'Se apaga al revés de como se enciende: primero los amplificadores y al final la mesa.' } ] },

    { id: 'directo', chapter: 'En directo', name: 'En mitad del concierto', nodes: ALL, parts: [
      { name: 'El bajo llega tarde', goals: BAND, keep: ['mic'],
        brief: 'El concierto ya ha empezado y falta el bajo. Súmalo sin cortar la voz y sin chasquidos.',
        setup: s => { pull(s, 'di.i'); pull(s, 'ch3.i'); s.ch.ch3 = blank().ch.ch3; },
        lesson: 'Un canal con el fader y el envío abajo no deja pasar golpes: se conecta, se ajusta y después se sube.' },
      { name: 'Cambio de cable', goals: BAND, keep: ['bass'],
        brief: 'La voz se ha cortado en mitad de una canción y el resto sigue tocando. Cambia lo que falle sin parar el concierto.',
        setup: s => cut(s, 'ch1.i'), found: ['El cable de la voz estaba cortado'],
        lesson: 'Antes de tocar un cable en directo, silencia su canal. Lo demás sigue sonando.' },
      { name: 'Un lado en silencio', goals: BAND,
        brief: 'La PA derecha no suena. Arréglalo sin dar un golpe a los altavoces.',
        setup: s => cut(s, 'par.i'), found: ['El cable Speakon de la PA derecha estaba cortado'],
        lesson: 'Un cable de altavoz no se toca con la etapa sacando señal: baja el general o apágala.' } ] },

    { id: 'sinsenal', chapter: 'Averías', name: 'Algo no suena', nodes: ALL, parts: [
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
    { id: 'ajustes', chapter: 'Averías', name: 'Algo suena mal', nodes: ALL, parts: [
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

    { id: 'antes', chapter: 'Averías', name: 'Antes de abrir puertas', nodes: ALL, parts: [
      { name: 'Prueba de sonido', goals: BAND,
        brief: 'En la prueba de sonido hay varios fallos a la vez. Sigue la señal canal por canal.',
        setup: s => { cut(s, 'ch2.i'); s.ch.ch3.gain = 0; s.ch.ch1.mute = true; },
        found: ['El cable del micro aéreo estaba cortado', 'La ganancia del canal 3 estaba a cero', 'El canal 1 estaba silenciado'],
        lesson: 'Canal por canal: medidor, silencio, fader. Lo que no mueve el medidor falla antes de la mesa.' },
      { name: 'Con el público dentro', goals: BAND,
        brief: 'La sala ya está llena y algo más ha fallado. Revisa todo el sistema antes de empezar.',
        setup: s => { cut(s, 'amp.i'); s.ch.ch2.p48 = false; s.ch.ch3.fader = 0; s.ch.ch1.gain = 10; },
        found: ['El cable de MAIN a la etapa estaba cortado', 'Faltaba la phantom del canal 2', 'El fader del canal 3 estaba abajo', 'La ganancia del canal 1 estaba tan alta que recortaba'],
        lesson: 'Con la sala llena cada golpe lo oye todo el mundo: revisa con calma y en orden.' } ] }
  ];

  // Una parte lista para jugar: siempre arranca igual
  function start(level, i = 0) {
    const part = level.parts[i];
    if (!part.setup) return blank();
    const s = rigged(level.nodes);
    part.setup(s);
    s.faults = (part.found || []).map(text => ({ text }));
    return s;
  }
  // Al pasar de parte solo se vuelve a montar si la nueva trae su propio fallo
  const next = (level, i, s) => level.parts[i].setup ? start(level, i) : s;

  // Pistas: siguen la señal y dicen en qué tramo está el primer fallo
  function hint(s, level) {
    const v = evaluate(s);
    if (v.howl) return 'El monitor acopla: baja el envío a monitor o la ganancia de ese micro.';
    const goal = level.goals.find(g => !met(v, g, s));
    if (!goal) return 'Todo lo que pide el nivel está hecho.';
    const [spk, id, want = true] = goal;
    if (spk === 'off') {
      if (s.power.amp || s.power.mon) return 'Empieza por los amplificadores: apaga la etapa y el monitor.';
      return id === 'p48' ? 'Quita la phantom de los canales que la tengan.' : 'Con los amplificadores apagados, ya puedes apagar la mesa.';
    }
    if (from(s, 'main.o')?.b === 'mon.i' || from(s, 'aux.o')?.b === 'amp.i') return 'Mira las salidas de la mesa: MAIN va a la etapa y AUX al monitor.';
    if (!want) return `En el ${GOAL_NAME[spk]} sobra ${SRC[id]}: baja su envío.`;
    const out = { mic: 'mic.o', con: 'con.o', bass: 'di.o' }[id];
    const c = from(s, out);
    const n = c && CH.find(x => c.b === x + '.i');
    if (!s.power.desk) return 'Sin la mesa encendida no pasa nada: empieza por ahí.';
    if (!n) return id === 'bass' ? 'El bajo no llega a la mesa: sale por jack, pasa antes por la caja de inyección.' : `La señal de ${SRC[id]} no llega a ningún canal de la mesa.`;
    const k = n.slice(2);
    if (v.meter[n] === 'hot') return `El canal ${k} está recortando: mira su ganancia.`;
    if (!v.meter[n]) return `El medidor del canal ${k} no se mueve: el fallo está antes (cable, caja de inyección, phantom o ganancia).`;
    const bus = spk === 'mon' ? v.aux : v.main;
    if (!bus.some(x => x.id === id)) return spk === 'mon'
      ? `El canal ${k} tiene señal, pero no sale por AUX: mira el silencio y el envío a monitor.`
      : `El canal ${k} tiene señal, pero no llega a MAIN: mira el silencio, el fader del canal y el general.`;
    if (spk === 'mon') return 'El AUX tiene señal: revisa el cable al monitor y si está encendido.';
    if (!v.amp.some(x => x.id === id)) return 'MAIN tiene señal, pero la etapa no la saca: revisa su cable de entrada y si está encendida.';
    return `La etapa tiene señal: revisa el cable Speakon de la ${GOAL_NAME[spk].replace('.', '')}.`;
  }

  const api = { CH, SRC, PORTS, CABLES, LEVELS, blank, wired, rigged, start, next, evaluate, met, goalName, solved, silenced, hint, plugDanger, phantomDanger, powerDanger, wrongOrder, plugKind, connect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.Motor = api;
})();
