// Juega cada nivel del banco de montaje con una solución correcta: tiene que ganarse sin chasquidos, silencios
// ni acoples. Al añadir un nivel a motor.js, añade aquí su solución. node tools/probar-niveles.js
const M = require('../isde/assets/banco/motor.js');
let fail = 0;
const bad = m => { fail++; console.log('FALLO', m); };

function play(L, steps) {
  const s = M.start(L), hits = [];
  let was = M.evaluate(s);
  const after = step => {
    const v = M.evaluate(s);
    if (v.howl && !was.howl) hits.push(step + ': acople');
    if (M.silenced(v, L) && !M.silenced(was, L)) hits.push(step + ': silencio de ' + M.silenced(v, L));
    was = v;
  };
  for (const step of steps) {
    const [what, a, b] = step.split(' ');
    let why = '';
    if (what === 'on' || what === 'off') { if (s.power[a] === (what === 'on')) continue; why = M.powerDanger(s, a); s.power[a] = !s.power[a]; }
    else if (what === 'plug') { const r = M.connect(s, a, b); if (r.error !== undefined) { bad(L.id + ' ' + step + ': ' + r.error); continue; } why = M.plugDanger(s, r.cable); s.cables.push(r.cable); }
    else if (what === 'unplug') { const c = s.cables.find(c => c.b === a); if (!c) { bad(L.id + ' sin cable ' + a); continue; } why = M.plugDanger(s, c); s.cables.splice(s.cables.indexOf(c), 1); }
    else if (what === 'mute' || what === 'open') s.ch[a].mute = what === 'mute';
    else if (what === 'p48') { why = M.phantomDanger(s, a); s.ch[a].p48 = !s.ch[a].p48; }
    else if (what === 'main') s.main = +a;
    else s.ch[a][what] = +b;
    if (why) hits.push(step + ': ' + why);
    after(step);
  }
  return { s, hits };
}

const cab = list => list.map(x => 'plug ' + x);
const ON = ['on desk', 'main 7'];
const ch = (n, gain, fader) => [`gain ${n} ${gain}`, `fader ${n} ${fader}`];
const PA = ['main.o amp.i', 'amp.a pal.i', 'amp.b par.i'];
const BAND = [...cab(['mic.o ch1.i', 'con.o ch2.i', 'bass.o di.i', 'di.o ch3.i', ...PA, 'aux.o mon.i']), ...ON, 'p48 ch2', 'p48 ch3', ...ch('ch1', 5, 7), ...ch('ch2', 4, 6), ...ch('ch3', 5, 6), 'send ch1 6', 'on mon', 'on amp'];
const SOL = {
  primer: [...cab(['mic.o ch1.i', 'main.o amp.i', 'amp.a pal.i']), ...ON, ...ch('ch1', 5, 7), 'on amp'],
  estereo: [...cab(['mic.o ch1.i', ...PA]), ...ON, ...ch('ch1', 5, 7), 'on amp'],
  condensador: [...cab(['mic.o ch1.i', 'con.o ch2.i', ...PA]), ...ON, 'p48 ch2', ...ch('ch1', 5, 7), ...ch('ch2', 4, 6), 'on amp'],
  di: [...cab(['mic.o ch1.i', 'bass.o di.i', 'di.o ch3.i', ...PA]), ...ON, 'p48 ch3', ...ch('ch1', 5, 7), ...ch('ch3', 5, 6), 'on amp'],
  monitor: [...cab(['mic.o ch1.i', ...PA, 'aux.o mon.i']), ...ON, ...ch('ch1', 5, 7), 'send ch1 6', 'on mon', 'on amp'],
  envios: [...cab(['mic.o ch1.i', 'con.o ch2.i', ...PA, 'aux.o mon.i']), ...ON, 'p48 ch2', ...ch('ch1', 5, 7), ...ch('ch2', 4, 6), 'send ch1 6', 'on mon', 'on amp'],
  bolo: BAND,
  tarde: [...cab(['bass.o di.i', 'di.o ch3.i']), 'p48 ch3', ...ch('ch3', 5, 6)],
  cambio: ['mute ch1', 'unplug ch1.i', 'plug mic.o ch1.i', 'open ch1'],
  lado: ['main 0', 'unplug par.i', 'plug amp.b par.i', 'main 7'],
  apagado: ['off amp', 'off mon', 'p48 ch2', 'p48 ch3', 'off desk'],
  sinbajo: ['mute ch3', 'p48 ch3', 'open ch3'],
  rota: ['gain ch1 5'],
  pitido: ['send ch1 6'],
  cruce: ['off amp', 'off mon', 'unplug amp.i', 'unplug mon.i', 'plug main.o amp.i', 'plug aux.o mon.i', 'on mon', 'on amp'],
  sinpa: ['main 7', 'on amp'],
  nomeoigo: ['send ch1 6', 'on mon'],
  prueba: ['mute ch2', 'unplug ch2.i', 'plug con.o ch2.i', 'open ch2', 'gain ch3 5', 'open ch1'],
  publico: ['off amp', 'unplug amp.i', 'plug main.o amp.i', 'on amp', 'mute ch2', 'p48 ch2', 'open ch2', 'fader ch3 6', 'gain ch1 5']
};

const ids = new Set();
for (const L of M.LEVELS) {
  if (ids.has(L.id)) bad('id repetido ' + L.id);
  ids.add(L.id);
  const s0 = M.start(L);
  if (M.solved(s0, L)) bad(L.id + ' ya viene resuelto');
  if (JSON.stringify(s0) !== JSON.stringify(M.start(L))) bad(L.id + ' no arranca siempre igual');
  for (const g of L.goals) if (g[0] !== 'off' && (!L.nodes.includes(g[0]) || !L.nodes.includes(g[1]))) bad(L.id + ' objetivo sin aparato ' + g);
  for (const k of ['chapter', 'name', 'brief', 'lesson']) if (!L[k]) bad(L.id + ' sin ' + k);
  const h = M.hint(s0, L);
  if (!h || /undefined|NaN/.test(h)) bad(L.id + ' pista ' + h);
  if (!SOL[L.id]) { bad(L.id + ' sin solución de prueba'); continue; }
  const { s, hits } = play(L, SOL[L.id]);
  if (!M.solved(s, L)) bad(L.id + ' no se gana: ' + M.hint(s, L));
  if (hits.length) bad(L.id + ' ' + hits.join(' | '));
}

// Casos de chasquido sueltos: [descripción, preparación, maniobra, ¿debe sonar?]
const w = () => M.wired();
const cab1 = (s, b) => s.cables.find(c => c.b === b);
const CASES = [
  ['desenchufar canal abierto', w(), s => M.plugDanger(s, cab1(s, 'ch1.i')), true],
  ['desenchufar canal silenciado', w(), s => { s.ch.ch1.mute = true; return M.plugDanger(s, cab1(s, 'ch1.i')); }, false],
  ['jack de la DI con su canal silenciado', w(), s => { s.ch.ch3.mute = true; return M.plugDanger(s, cab1(s, 'di.i')); }, false],
  ['jack de la DI con su canal abierto', w(), s => M.plugDanger(s, cab1(s, 'di.i')), true],
  ['jack de la DI sin phantom', w(), s => { s.ch.ch3.p48 = false; return M.plugDanger(s, cab1(s, 'di.i')); }, false],
  ['canal con fader y envío a cero', w(), s => { s.ch.ch1.fader = 0; s.ch.ch1.send = 0; return M.plugDanger(s, cab1(s, 'ch1.i')); }, false],
  ['fader a cero pero envío al monitor', w(), s => { s.ch.ch1.fader = 0; return M.plugDanger(s, cab1(s, 'ch1.i')); }, true],
  ['general abajo y sin envío', w(), s => { s.main = 0; return M.plugDanger(s, cab1(s, 'ch2.i')); }, false],
  ['amplificadores apagados', w(), s => { s.power.amp = s.power.mon = false; return M.plugDanger(s, cab1(s, 'ch1.i')); }, false],
  ['mesa apagada', w(), s => { s.power.desk = false; return M.plugDanger(s, cab1(s, 'ch1.i')); }, false],
  ['phantom en canal silenciado', w(), s => { s.ch.ch2.mute = true; return M.phantomDanger(s, 'ch2'); }, false],
  ['phantom en canal abierto', w(), s => M.phantomDanger(s, 'ch2'), true],
  ['phantom sin nada enchufado', w(), s => { s.cables.splice(s.cables.indexOf(cab1(s, 'ch1.i')), 1); return M.phantomDanger(s, 'ch1'); }, false],
  ['apagar la mesa con la etapa encendida', w(), s => M.powerDanger(s, 'desk'), true],
  ['encender la mesa con la etapa sin conectar a ella', w(), s => { s.cables = []; return M.powerDanger(s, 'desk'); }, false],
  ['entrada de la etapa encendida', w(), s => M.plugDanger(s, cab1(s, 'amp.i')), true],
  ['altavoz con señal', w(), s => M.plugDanger(s, cab1(s, 'pal.i')), true],
  ['altavoz sin señal', w(), s => { s.main = 0; return M.plugDanger(s, cab1(s, 'pal.i')); }, false]
];
for (const [name, s, f, want] of CASES) if (!!f(s) !== want) bad('caso «' + name + '» esperaba ' + (want ? 'chasquido' : 'silencio'));

console.log(fail ? fail + ' fallos' : 'todo bien', M.LEVELS.length, 'niveles,', CASES.length, 'casos');
process.exitCode = fail ? 1 : 0;
