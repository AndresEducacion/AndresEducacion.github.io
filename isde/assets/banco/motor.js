// Lógica del banco de montaje: qué aparatos hay, por dónde va la señal, los niveles y las averías.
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

  const both = (...ids) => ids.flatMap(id => [['pal', id], ['par', id]]);
  // Los niveles de montaje se van complicando; los de avería parten del sistema completo ya montado
  const LEVELS = [
    { name: 'Primer sonido', nodes: ['mic', 'desk', 'amp', 'pal'], goals: [['pal', 'mic']],
      brief: 'Lleva la voz hasta el altavoz: arrastra un cable de una salida a una entrada. Después enciende y sube niveles.' },
    { name: 'Los dos altavoces', nodes: ['mic', 'desk', 'amp', 'pal', 'par'], goals: both('mic'),
      brief: 'La voz tiene que salir por los dos lados. Los amplificadores, lo último que se enciende.' },
    { name: 'El condensador', nodes: ['mic', 'con', 'desk', 'amp', 'pal', 'par'], goals: both('mic', 'con'),
      brief: 'Añade el micro aéreo, que es de condensador y no suena sin alimentación.' },
    { name: 'El bajo', nodes: ['bass', 'di', 'mic', 'desk', 'amp', 'pal', 'par'], goals: both('mic', 'bass'),
      brief: 'El bajo sale por jack y la mesa quiere XLR. Algo tiene que ir en medio.' },
    { name: 'Que se oigan', nodes: ['mic', 'desk', 'amp', 'mon', 'pal', 'par'], goals: [...both('mic'), ['mon', 'mic']],
      brief: 'Además del público, la cantante necesita oírse en su monitor.' },
    { name: 'El bolo completo', nodes: ALL, goals: [...both('mic', 'con', 'bass'), ['mon', 'mic']],
      brief: 'Todo el sistema desde cero y sin un solo chasquido.' },
    { name: 'Algo falla', nodes: ALL, goals: [...both('mic', 'con', 'bass'), ['mon', 'mic']], faults: 1,
      brief: 'Estaba sonando y algo ha dejado de ir bien. Sigue la señal y repáralo.' },
    { name: 'Dos a la vez', nodes: ALL, goals: [...both('mic', 'con', 'bass'), ['mon', 'mic']], faults: 2,
      brief: 'Ahora hay dos averías. Arregla una y vuelve a escuchar.' },
    { name: 'Con el público dentro', nodes: ALL, goals: [...both('mic', 'con', 'bass'), ['mon', 'mic']], faults: 3, time: 150,
      brief: 'Tres averías y el concierto a punto de empezar. Tienes dos minutos y medio.' }
  ];

  const blank = () => ({
    cables: [], power: { desk: false, amp: false, mon: false }, main: 0,
    ch: Object.fromEntries(CH.map(c => [c, { gain: 0, fader: 0, send: 0, mute: false, p48: false }])),
    faults: []
  });
  // Un sistema bien montado, para meterle averías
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

  const lower = p => PORTS[p][3].replace(/^./, c => c.toLowerCase()).replace('mAIN', 'MAIN').replace('aUX', 'AUX').replace('pA ', 'PA ');
  const between = c => `entre ${lower(c.a)} y ${lower(c.b)}`;
  const FAULTS = [
    (s, pick) => { const c = pick(s.cables.filter(c => !c.broken)); c.broken = true; return { id: c.b, text: `El cable ${between(c)} estaba cortado` }; },
    (s, pick) => { const n = pick(CH); s.ch[n].mute = true; return { id: n, text: `El canal ${n.slice(2)} estaba silenciado` }; },
    (s, pick) => { const n = pick(CH); s.ch[n].fader = 0; return { id: n, text: `El fader del canal ${n.slice(2)} estaba abajo` }; },
    (s, pick) => { const n = pick(CH); s.ch[n].gain = 0; return { id: n, text: `La ganancia del canal ${n.slice(2)} estaba a cero` }; },
    (s, pick) => { const n = pick(['ch2', 'ch3']); s.ch[n].p48 = false; return { id: n, text: `Faltaba la phantom en el canal ${n.slice(2)}` }; },
    (s, pick) => { const n = pick(CH); s.ch[n].gain = 10; return { id: n, text: `La ganancia del canal ${n.slice(2)} estaba tan alta que distorsionaba` }; },
    s => { s.power.amp = false; return { id: 'amp', text: 'La etapa de potencia estaba apagada' }; },
    s => { s.power.mon = false; return { id: 'mon', text: 'El monitor estaba apagado' }; },
    s => { s.main = 0; return { id: 'main', text: 'El fader general estaba abajo' }; },
    s => { s.ch.ch1.send = 0; return { id: 'send', text: 'El envío de la voz al monitor estaba a cero' }; },
    (s, pick) => { const c = pick(s.cables); s.cables.splice(s.cables.indexOf(c), 1); return { id: c.b, text: `Faltaba el cable ${between(c)}` }; }
  ];

  // ---------- Por dónde va la señal ----------
  const into = (s, p) => s.cables.find(c => c.b === p);
  const from = (s, p) => s.cables.find(c => c.a === p);
  // La phantom llega a una salida desde el canal en el que está enchufada
  function phantom(s, out) {
    const c = from(s, out);
    return !!(s.power.desk && c && !c.broken && s.ch[c.b.slice(0, 3)]?.p48);
  }
  // Lo que sale de una fuente o de la DI
  function emits(s, out) {
    if (out === 'mic.o') return 'mic';
    if (out === 'con.o') return phantom(s, 'con.o') ? 'con' : null;
    if (out === 'bass.o') return 'bass';
    const d = into(s, 'di.i');
    return d && !d.broken && d.a === 'bass.o' && phantom(s, 'di.o') ? 'bass' : null;
  }
  function channelSource(s, n) {
    const c = into(s, n + '.i');
    return c && !c.broken && MIC_OUT.includes(c.a) ? emits(s, c.a) : null;
  }
  function evaluate(s) {
    const src = Object.fromEntries(CH.map(n => [n, channelSource(s, n)]));
    const meter = Object.fromEntries(CH.map(n => [n, s.power.desk && src[n] && s.ch[n].gain > 0 ? (s.ch[n].gain >= 9 ? 'hot' : 'on') : '']));
    const bus = (knob, level) => CH.filter(n => meter[n] && !s.ch[n].mute && s.ch[n][knob] > 0)
      .map(n => ({ id: src[n], clip: meter[n] === 'hot', vol: level(s.ch[n]) }));
    const out = { 'main.o': s.main > 0 ? bus('fader', c => c.fader * s.main / 100) : [], 'aux.o': bus('send', c => c.send / 10) };
    const line = p => { const c = into(s, p); return c && !c.broken && LINE_OUT.includes(c.a) ? out[c.a] : []; };
    const amp = s.power.amp ? line('amp.i') : [];
    const speaker = p => { const c = into(s, p); return c && !c.broken && c.a.startsWith('amp.') ? amp : []; };
    // Qué lleva cada salida: es lo que se ve correr por sus cables
    const port = { ...out, 'amp.a': amp, 'amp.b': amp };
    for (const p of ['mic.o', 'con.o', 'bass.o', 'di.o']) {
      const id = emits(s, p);
      port[p] = id ? [{ id }] : [];
    }
    return { src, meter, port, main: out['main.o'], aux: out['aux.o'], amp, pal: speaker('pal.i'), par: speaker('par.i'), mon: s.power.mon ? line('mon.i') : [] };
  }
  const met = (v, [spk, id]) => v[spk].some(x => x.id === id && !x.clip);
  const goalName = ([spk, id]) => `${SRC[id].replace(/^./, c => c.toUpperCase())} en ${GOAL_NAME[spk]}`;
  const solved = (s, level) => { const v = evaluate(s); return level.goals.every(g => met(v, g)); };

  // Un nivel listo para jugar
  function start(level, rnd = Math.random) {
    if (!level.faults) return blank();
    const pick = a => a[Math.floor(rnd() * a.length)];
    for (;;) {
      const s = wired();
      while (s.faults.length < level.faults) {
        const f = pick(FAULTS)(s, pick);
        if (!s.faults.some(x => x.id === f.id)) s.faults.push(f);
      }
      if (!solved(s, level)) return s;
    }
  }

  // Pistas: siguen la señal y dicen en qué tramo está el primer fallo
  function hint(s, level) {
    const v = evaluate(s);
    const goal = level.goals.find(g => !met(v, g));
    if (!goal) return 'Todo lo que pide el nivel está sonando.';
    const [spk, id] = goal;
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

  // ---------- Chasquidos ----------
  // Tocar la señal con un amplificador abierto da un golpe en los altavoces
  const live = s => s.power.desk && (s.power.amp && s.main > 0 || s.power.mon);
  function plugDanger(s, { a, b }) {
    const n = b.slice(0, 3);
    if (CH.includes(n)) return live(s) && !s.ch[n].mute;
    if (b === 'amp.i' || a.startsWith('amp.')) return s.power.amp;
    if (b === 'mon.i') return s.power.mon;
    return live(s);
  }
  const phantomDanger = (s, n) => live(s) && !s.ch[n].mute;
  const powerDanger = (s, k) => k === 'desk' && (s.power.amp || s.power.mon);

  // ¿Se puede unir un conector con otro? Devuelve el cable o el porqué no
  function connect(s, p, q) {
    const [type, isOut] = PORTS[p], [type2, isOut2] = PORTS[q];
    if (p === q) return { error: '' };
    if (isOut === isOut2) return { error: isOut ? 'Eso son dos salidas. La señal va de una salida a una entrada.' : 'Eso son dos entradas. La señal va de una salida a una entrada.' };
    if (type !== type2) return { error: `No encaja: un extremo es ${CABLES[type]} y el otro ${CABLES[type2]}.` };
    const [a, b] = isOut ? [p, q] : [q, p];
    const busy = from(s, a) ? a : into(s, b) ? b : null;
    if (busy) return { error: `${PORTS[busy][3]} ya tiene un cable. Quítalo primero.` };
    let note = '';
    if ((b === 'amp.i' || b === 'mon.i') && MIC_OUT.includes(a)) note = 'La señal de micrófono es muy débil: antes tiene que pasar por un previo de la mesa.';
    if (b.startsWith('ch') && LINE_OUT.includes(a)) note = 'Estás devolviendo una salida de la mesa a una entrada.';
    return { cable: { a, b }, note };
  }

  const api = { CH, SRC, PORTS, CABLES, LEVELS, FAULTS, blank, wired, start, evaluate, met, goalName, solved, hint, plugDanger, phantomDanger, powerDanger, connect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.Motor = api;
})();
