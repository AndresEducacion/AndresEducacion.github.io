// Comprueba la mesa de ISDE sin navegador: la escala de los faders, las fuentes, que cada paso y cada caso se puedan
// completar (y no salgan hechos), que los errores típicos no cuelen y que importar un archivo raro no rompa nada.
// Al añadir un paso o un caso a practicas.js, añade aquí su solución. node tools/probar-mesa.js
const E = require('../isde/assets/mesa/estado.js');
const P = require('../isde/assets/mesa/practicas.js');
const F = require('../isde/assets/mesa/fuentes.js');
let fail = 0, count = 0;
const check = (ok, what) => { count++; if (!ok) { fail++; console.log('FALLO', what); } };

// ---------- Faders ----------
check(E.posToDb(.75) === 0 && E.posToDb(1) === 10 && E.posToDb(0) === E.OFF, 'escala: 0 dB a 3/4, +10 arriba, −∞ abajo');
for (const v of [-80, -60, -45, -30, -18, -10, -3, 0, 6, 10]) check(Math.abs(E.posToDb(E.dbToPos(v)) - v) < 1e-9, 'escala ida y vuelta ' + v);

// ---------- Fuentes ----------
const SR = 24000;
for (const key of Object.keys(E.SOURCES)) {
  const x = F.generate(key, SR);
  check(x.length === Math.round(F.LENGTH * SR) && Math.abs(F.peak(x) - 1) < 1e-6 && x.every(Number.isFinite), 'fuente ' + key);
}
// Entre golpes, lo colado en el bombo queda por debajo de −17 dB: si no, la puerta no tendría umbral posible
const kick = F.generate('bombo', SR);
for (const beat of [1, 3, 5, 7]) {
  const at = Math.round(beat * F.BEAT * SR), m = F.peak(kick.subarray(at, at + Math.round(.4 * F.BEAT * SR)));
  const db = 20 * Math.log10(m);
  check(db < -15.5 && db > -21, `bombo: lo colado en el pulso ${beat} está en ${db.toFixed(1)} dB`);
}

// ---------- Escena de partida ----------
const s0 = E.blank();
check(s0.channels.length === E.NCH && s0.buses.length === E.NBUS, '16 canales y 8 buses');
s0.channels.forEach((c, i) => check(!E.clipping(s0, i) && E.inputPeak(s0, i) <= -12 && E.inputPeak(s0, i) > E.OFF, `canal ${i + 1} entra sin recortar (${E.inputPeak(s0, i)})`));
s0.channels.forEach((c, i) => check(c.feed === 'gen' || Object.hasOwn(E.LOOPS, c.feed), `canal ${i + 1}: el loop ${c.feed} no existe`));
const nop = E.blank();
nop.channels[3].p48 = nop.channels[7].p48 = false;
check(E.inputPeak(nop, 3) === E.OFF && E.inputPeak(nop, 7) > E.OFF, 'sin 48V no llega el bajo, pero sí un micro dinámico');

// ---------- Paso a paso ----------
const KICK = 0, BASS = 3, GTR = 4, VOX = 7, HORNS = 13, HOST = 14;
const sel = (t, i) => s => { s.sel = { t, i }; };
const ch = (i, change) => s => change(s.channels[i], s);
const view = (tab, page) => (s, ui) => Object.assign(ui, { tab, page });
const band = n => (s, ui) => { ui.band = n; };
const gate = (k, v) => ch(KICK, c => { c.gate[k] = v; });
const dyn = (k, v) => ch(VOX, c => { c.dyn[k] = v; });
const eq = (n, k, v) => ch(VOX, c => { c.eq.bands[n][k] = v; });
const clear = s => { s.channels.forEach(c => { c.solo = false; }); s.buses.forEach(b => { b.solo = false; }); };
// Un null es un paso de solo lectura: se pasa con «Siguiente»
const SOL = {
  conocer: [null, (s, ui) => { ui.guided = true; }, null, null, null, sel('ch', VOX), null, sel('ch', KICK), null],
  fader: [ch(VOX, c => { c.fader = E.OFF; }), ch(VOX, c => { c.fader = 0; }), ch(VOX, c => { c.mute = true; }), ch(VOX, c => { c.mute = false; }),
    s => { s.layerL = 1; }, ch(HORNS, c => { c.fader = E.OFF; }), s => { s.layerL = 0; }],
  solo: [null, ch(KICK, c => { c.solo = true; }), ch(VOX, c => { c.solo = true; }), clear, null],
  previo: [sel('ch', VOX), ch(VOX, c => { c.gain = 27; }), ch(VOX, c => { c.gain = 55; }), ch(VOX, c => { c.gain = 27; }), sel('ch', BASS),
    ch(BASS, c => { c.p48 = false; }), ch(BASS, c => { c.p48 = true; }), sel('ch', VOX), ch(VOX, c => { c.lowcut.on = true; }), ch(VOX, c => { c.lowcut.f = 120; }), null],
  puerta: [sel('ch', KICK), ch(KICK, c => { c.solo = true; }), gate('on', true), view('home', 'gate'), gate('thr', -60), gate('thr', -5), gate('thr', -26),
    gate('range', 20), gate('rel', 1000), gate('rel', 150), clear],
  eq: [sel('ch', VOX), ch(VOX, c => { c.solo = true; }), view('home', 'eq'), band(1), eq(1, 'g', -6), eq(1, 'f', 400), eq(1, 'q', 4), band(3), eq(3, 'g', 4),
    ch(VOX, c => { c.eq.on = false; }), ch(VOX, c => { c.eq.on = true; }), band(0), eq(0, 'type', 'lcut'), clear],
  compresor: [sel('ch', VOX), ch(VOX, c => { c.solo = true; }), dyn('on', true), view('home', 'dyn'), dyn('thr', -28), dyn('ratio', 4), dyn('ratio', 20),
    dyn('ratio', 3), dyn('att', 40), dyn('makeup', 5), clear],
  sala: [sel('ch', GTR), ch(GTR, c => { c.solo = true; }), ch(GTR, c => { c.pan = -100; }), ch(GTR, c => { c.pan = 0; }), ch(GTR, c => { c.lr = false; }), null,
    ch(GTR, c => { c.lr = true; }), clear, s => { s.main.fader = -10; }, s => { s.main.fader = 0; }],
  monitores: [sel('bus', 0), s => { s.buses[0].solo = true; }, s => { s.sof = true; }, ch(VOX, c => { c.sends[0] = -3; }), ch(KICK, c => { c.sends[0] = -15; }),
    null, s => { s.sof = false; }, clear],
  escenas: [ch(VOX, c => { c.fader = -10; }), view('scenes', 'overview'), null, (s, ui) => { ui.teacher = true; }]
};
const freshUi = () => ({ tab: 'home', page: 'overview', band: 0, sends: 0, guided: false, teacher: false });
for (const u of P.UNITS) {
  const sol = SOL[u.id];
  check(sol && sol.length === u.steps.length, `${u.id}: falta su solución (${sol?.length} de ${u.steps.length})`);
  if (!sol) continue;
  const { state, memo } = P.start(u), ui = freshUi();
  u.steps.forEach((st, i) => {
    const n = `${u.id}, paso ${i + 1}`;
    check(st.text && st.note && Array.isArray(st.look), n + ': sin texto, explicación o sitio que señalar');
    check(!!st.info === (sol[i] === null), n + ': la solución no casa con el tipo de paso');
    if (st.info) return;
    check(st.look.length, n + ': no señala ningún control');
    check(!P.stepDone(u, i, state, memo, ui), n + ': viene hecho');
    sol[i](state, ui);
    check(P.stepDone(u, i, state, memo, ui), n + ': no se da por hecho');
    const why = st.feedback?.(state) || '';
    check(!/undefined|NaN/.test(why), n + ': texto raro ' + why);
  });
}

// ---------- Casos reales ----------
const gainOk = i => ch(i, (c, s) => { c.gain += -15 - E.inputPeak(s, i); });
const FIX = {
  bajo: [ch(BASS, c => { c.p48 = true; })],
  'voz-sala': [ch(VOX, c => { c.lr = true; })],
  cascos: [clear],
  distorsion: [ch(VOX, c => { c.gain = 27; }), ch(VOX, c => { c.fader = 0; })],
  guitarra: [ch(GTR, c => { c.fader = -3; })],
  monitor: [s => { s.buses[0].mute = false; }, ch(VOX, c => { c.sends[0] = -3; }), ch(BASS, c => { c.sends[0] = -15; })],
  bombo: [ch(KICK, c => { c.lowcut.on = false; }), gate('on', true), gate('thr', -26)],
  barro: [ch(VOX, c => { c.lowcut.on = true; c.lowcut.f = 120; }), eq(1, 'g', -3), eq(0, 'g', 0)],
  saltos: [dyn('on', true), dyn('thr', -24), dyn('ratio', 3)],
  presentacion: [s => { s.channels.slice(0, HOST).forEach(c => { c.mute = true; }); }, ch(HOST, c => { c.fader = 0; })],
  prueba: [ch(2, c => { c.p48 = true; }), ch(BASS, c => { c.p48 = true; }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(gainOk),
    s => { s.channels.slice(0, 8).forEach(c => { c.fader = 0; }); }]
};
for (const c of P.CASES) {
  const fix = FIX[c.id];
  check(fix, c.id + ': falta su solución');
  if (!fix) continue;
  check(c.title && c.topic && c.goal && c.who && c.says && c.story && c.hints.length === 3 && c.look.length && c.after.length === 2 && c.lesson?.tema, c.id + ': le falta algo');
  check(c.path.length >= 3 && c.words.length >= 2 && c.goals.length && (c.allow === null) === !c.keep, c.id + ': camino, palabras o metas incompletos');
  const { state, memo } = P.start(c);
  fix.forEach((move, i) => {
    const v = P.verify(c, state, memo);
    check(!v.solved && v.why && !/undefined|NaN/.test(v.why), `${c.id}: resuelto antes del cambio ${i + 1} (${v.why})`);
    move(state);
  });
  const v = P.verify(c, state, memo);
  check(v.solved, `${c.id}: la solución no vale (${v.why})`);
  check(v.marks.length === P.goalNames(c).length && v.marks.every(x => x === true), c.id + ': resuelto, todas las metas van marcadas');
  const before = P.verify(c, P.start(c).state, P.start(c).memo);
  check(before.marks.filter(x => x === false).length === 1, c.id + ': de partida hay una meta señalada como pendiente (' + before.marks + ')');
}

// Lo que no debe colar
const byId = id => P.CASES.find(c => c.id === id);
const attempt = (id, ...moves) => {
  const c = byId(id), { state, memo } = P.start(c);
  moves.forEach(m => m(state));
  return P.verify(c, state, memo);
};
let v = attempt('distorsion', ch(VOX, c => { c.fader = 0; }));
check(!v.solved && /antes del fader/.test(v.why), 'la distorsión no se arregla con el fader: ' + v.why);
// Si algo no llega a la mesa, no se da por bueno que se oiga en la sala
v = attempt('bajo');
check(v.marks[0] === false && v.marks[1] === null && v.marks[2] === null, 'las metas que dependen de otra quedan pendientes: ' + v.marks);
v = attempt('voz-sala', ...FIX['voz-sala'], s => { s.main.fader = -10; });
check(!v.solved && /Main/.test(v.why), 'mover el Main cuenta como daño: ' + v.why);
v = attempt('bajo', ...FIX.bajo, ch(VOX, c => { c.mute = true; }));
check(!v.solved && /canal 8/.test(v.why), 'silenciar otro canal cuenta como daño: ' + v.why);
v = attempt('monitor', ...FIX.monitor, ch(VOX, c => { c.fader = -20; }));
check(!v.solved, 'mover la sala anula la mezcla de monitor');
v = attempt('monitor', ...FIX.monitor, ch(BASS, c => { c.sends[0] = -3; }));
check(!v.solved, 'el bajo tan alto como la voz no vale');
for (const [thr, text] of [[-40, /súbelo/], [-10, /bájalo/]]) {
  v = attempt('bombo', ...FIX.bombo, gate('thr', thr));
  check(!v.solved && text.test(v.why), `puerta con el umbral en ${thr}: ${v.why}`);
}
v = attempt('bombo', ...FIX.bombo, gate('rel', 3000));
check(!v.solved, 'puerta que no llega a cerrar');
v = attempt('presentacion', ch(HOST, c => { c.fader = 0; }), s => { s.main.mute = true; });
check(!v.solved, 'silenciar la sala entera no vale para presentar');

// ---------- Solo ----------
const solo = E.blank();
check(!E.anySolo(solo), 'sin Solo de partida');
solo.main.solo = true;
check(E.anySolo(solo), 'el Solo del Main cuenta');

// ---------- Guardar y abrir ----------
const s1 = E.blank();
Object.assign(s1.channels[2], { name: 'Overhead', gain: 33, mute: true });
s1.channels[2].sends[4] = -6;
s1.channels[2].eq.bands[1].g = -4;
const back = E.unpack(JSON.parse(JSON.stringify(E.pack(s1))));
check(JSON.stringify(back.channels) === JSON.stringify(s1.channels) && JSON.stringify(back.buses) === JSON.stringify(s1.buses), 'exportar e importar conserva la escena');
for (const junk of [null, 1, 'x', {}, { mesa: 'otra', escena: { channels: [] } }, { mesa: 'isde-mesa', escena: {} }]) {
  let threw = false;
  try { E.unpack(junk); } catch { threw = true; }
  check(threw, 'tiene que rechazar ' + JSON.stringify(junk));
}
const bad = E.unpack({ mesa: 'isde-mesa', escena: { channels: [{ gain: 1e9, fader: 'alto', name: 'x'.repeat(99), color: '__proto__', feed: 'constructor', eq: { bands: [null, { type: 'sierra', f: -5 }] } }, null], buses: 'no' } });
const c0 = bad.channels[0];
check(c0.gain === 60 && c0.fader === s0.channels[0].fader && c0.name.length === 12 && c0.color === 'rd' && c0.feed === s0.channels[0].feed && c0.eq.bands[1].type === 'peq' && c0.eq.bands[1].f === 20, 'valores imposibles se recortan o se ignoran');
const text = E.describe(back);
check(/Overhead/.test(text) && !/undefined|NaN/.test(text), 'modo profe sin huecos');

// Canciones: cada una tiene todas las pistas de la banda
for (const s of E.SONGS) for (const key of Object.keys(E.LOOPS).filter(k => E.LOOPS[k].track)) {
  const info = E.loopOf(key, s.key), file = require('path').join(__dirname, '../isde/lessons', info.url);
  check(require('fs').existsSync(file) && info.len === s.len && info.credit.includes(s.name), `${s.name}: falta ${key}`);
}

// Itinerario, cierre de unidad, glosario y dibujos en vivo
check(P.STAGES.flatMap(g => g.units).join() === P.UNITS.map(u => u.id).join(), 'las etapas tienen que recorrer todas las unidades en orden');
for (const u of P.UNITS) check(u.recap?.length === 3 && u.think?.length === 2 && u.think.every(Boolean), `${u.id}: falta el cierre`);
const terms = P.WORDS.flatMap(w => w[0].toLowerCase().split(/[()]/).map(n => n.trim()).filter(Boolean));
check(P.WORDS.length > 20 && new Set(terms).size === terms.length && P.WORDS.every(w => w[1]), 'glosario sin repetidos ni huecos');
for (const item of [...P.UNITS.flatMap(u => u.steps.map(st => [u, st.meter])), ...P.CASES.map(c => [c, c.meter])]) {
  const [owner, meter] = item;
  if (!meter) continue;
  const state = owner.setup(), m = P.readMeter(meter, state);
  check(['ok', 'warn', 'bad'].includes(m.tone) && m.text && !/NaN|undefined/.test(JSON.stringify(m) + m.text), `${owner.id}: dibujo mal calculado`);
}
const withMeter = id => P.UNITS.find(u => u.id === id).steps.filter(st => st.meter).length;
check(withMeter('previo') === 3 && withMeter('puerta') === 3 && withMeter('compresor') >= 4, 'los pasos de gain, puerta y compresor llevan dibujo');
{
  const s = E.blank(), gain = { kind: 'level', ch: 7 }, door = { kind: 'gate', ch: 0 }, squash = { kind: 'comp', ch: 7 };
  s.channels[7].gain = 60;
  check(P.readMeter(gain, s).tone === 'bad', 'el medidor avisa del recorte');
  s.channels[0].gate.on = true;
  s.channels[0].gate.thr = P.gateWindow(s)[0] + 1;
  check(P.readMeter(door, s).tone === 'ok', 'el umbral dentro de la ventana es bueno');
  s.channels[0].gate.thr = -50;
  check(P.readMeter(door, s).tone === 'bad', 'un umbral muy bajo es malo');
  const m = P.readMeter(squash, { ...s, channels: s.channels });
  check(P.compOut({ ...m, on: true, thr: -20, ratio: 4, makeup: 0 }, -8) === -17, 'la curva del compresor: 4:1 sobre -20');
}

console.log(fail ? fail + ' fallos' : 'todo bien', count, 'comprobaciones');
process.exitCode = fail ? 1 : 0;
