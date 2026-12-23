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
check(s0.channels.length === E.NCH && s0.buses.length === E.NBUS, '32 canales y 16 buses');
s0.channels.slice(0, 16).forEach((c, i) => check(!E.clipping(s0, i) && E.inputPeak(s0, i) <= -12 && E.inputPeak(s0, i) > E.OFF, `canal ${i + 1} entra sin recortar (${E.inputPeak(s0, i)})`));
s0.inputs.forEach((x, i) => check(x.feed === 'gen' || Object.hasOwn(E.LOOPS, x.feed), `entrada ${i + 1}: el loop ${x.feed} no existe`));
check(s0.channels.slice(16).every((c, k) => E.inputPeak(s0, 16 + k) === E.OFF && c.fader === E.OFF), 'los canales 17 a 32 empiezan sin nada');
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
// Las soluciones viven en practicas.js (P.HOW): un null es un paso de solo lectura
const SOL = P.HOW;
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

// Entrar por un paso cualquiera: los anteriores quedan hechos, ese no, y «como estaba» es la mesa de entrada
for (const u of P.UNITS) u.steps.forEach((st, at) => {
  const { state, memo } = P.start(u), ui = freshUi(), n = `${u.id}, entrando por el paso ${at + 1}`;
  P.skipTo(u, at, state, memo, ui);
  check(memo.done.length === at && memo.done.every(Boolean), n + ': los anteriores no quedan hechos');
  check(st.info || !P.stepDone(u, at, state, memo, ui), n + ': ya viene hecho');
  check(JSON.stringify(memo.start) === JSON.stringify(state), n + ': la mesa de partida no es la de entrada');
});

// ---------- Casos reales ----------
const gainOk = i => ch(i, (c, s) => { c.gain += -15 - E.inputPeak(s, i); });
const FIX = {
  bajo: [ch(BASS, c => { c.p48 = true; })],
  'voz-sala': [ch(VOX, c => { c.lr = true; })],
  cascos: [clear],
  distorsion: [ch(VOX, c => { c.gain = 27; }), ch(VOX, c => { c.fader = 0; })],
  guitarra: [ch(GTR, c => { c.fader = -3; })],
  monitor: [s => { s.buses[0].mute = false; }, ch(VOX, c => { c.sends[0] = -3; }), ch(BASS, c => { c.sends[0] = -15; })],
  dca: [s => { for (const i of [0, 1, 2, 8, 9, 10]) s.channels[i].dca[0] = true; s.dca[0].fader = -10; }],
  mutegrp: [s => { for (const i of [7, 11, 12]) s.channels[i].mg[0] = true; s.mg[0].on = true; }],
  acople: [ch(VOX, c => { const b = c.eq.bands[2]; b.f = 2800; b.g = -8; b.q = 8; c.sends[0] = -5; })],
  bombo: [ch(KICK, c => { c.lowcut.on = false; }), gate('on', true), gate('thr', -26)],
  barro: [ch(VOX, c => { c.lowcut.on = true; c.lowcut.f = 120; }), eq(1, 'g', -3), eq(0, 'g', 0)],
  saltos: [dyn('on', true), dyn('thr', -24), dyn('ratio', 3)],
  cueva: [s => { s.fx[0].fader = -10; }, s => { s.fx[0].decay = 1.6; }],
  vestibulo: [s => { s.main.mtx[1] = 0; }],
  toma: [ch(VOX, c => { c.in = 18; })],
  presentacion: [s => { s.channels.slice(0, HOST).forEach(c => { c.mute = true; }); }, ch(HOST, c => { c.fader = 0; })],
  callado: [s => { s.mg[0].on = false; }],
  lado: [ch(GTR, c => { c.pan = -20; })],
  delgada: [ch(VOX, c => { c.lowcut.f = 100; }), eq(1, 'g', 0)],
  cortada: [ch(VOX, c => { c.gate.on = false; })],
  cadacual: [ch(KICK, c => { c.sends[1] = -3; }), ch(VOX, c => { c.sends[1] = E.OFF; }), ch(VOX, c => { c.sends[0] = -3; }), ch(KICK, c => { c.sends[0] = E.OFF; })],
  herencia: [clear, s => { s.dca[0].fader = 0; }, ch(GTR, c => { c.pan = 10; }), ch(GTR, c => { c.sends[0] = -20; })],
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
// DCA y Mute Groups: lo que le llega a un canal de sus grupos
{
  const s = E.blank();
  s.channels[0].dca[0] = s.channels[1].dca[0] = true; s.dca[0].fader = -10; s.channels[0].fader = 3;
  check(Math.abs(E.effFader(s, 0) - -7) < 1e-9 && E.effFader(s, 2) === s.channels[2].fader, 'DCA: el fader se suma y solo a sus canales');
  s.dca[0].fader = E.OFF;
  check(E.effFader(s, 0) === E.OFF, 'DCA: en −∞ calla a sus canales');
  s.dca[0].fader = 8; s.channels[0].fader = 8;
  check(E.effFader(s, 0) === 10, 'DCA: nunca pasa de +10 dB');
  s.dca[0].fader = 0; s.dca[0].mute = true;
  check(E.muted(s, 0) && E.muted(s, 1) && !E.muted(s, 2) && !s.channels[0].mute, 'DCA: su Mute calla a sus canales sin tocar su Mute');
  s.dca[0].mute = false; s.channels[2].mg[1] = true; s.mg[1].on = true;
  check(E.muted(s, 2) && !s.channels[2].mute && !E.muted(s, 3), 'Mute Group: calla a los suyos sin tocar su Mute');
  s.mg[1].on = false;
  check(!E.muted(s, 2), 'Mute Group: al apagarlo vuelven');
  // Una escena con grupos vuelve igual, y un archivo con grupos raros no rompe nada
  s.dca[3].name = 'Coros'; s.channels[5].dca[3] = true; s.mg[0].on = true;
  const back = E.unpack(JSON.parse(JSON.stringify(E.pack(s))));
  check(JSON.stringify(back.dca) === JSON.stringify(s.dca) && JSON.stringify(back.mg) === JSON.stringify(s.mg) && back.channels.every((c, i) => JSON.stringify(c.dca) === JSON.stringify(s.channels[i].dca) && JSON.stringify(c.mg) === JSON.stringify(s.channels[i].mg)), 'escena con grupos: ida y vuelta');
  const odd = JSON.parse(JSON.stringify(E.pack(s)));
  odd.escena.dca = 'x'; odd.escena.mg = [null, { on: 5, name: 7 }]; odd.escena.channels[0].dca = 'sí'; odd.escena.channels[1].mg = [1, 2];
  const ok = E.unpack(odd);
  check(ok.dca.length === 8 && ok.mg.length === 6 && ok.channels[0].dca.every(v => v === false) && ok.mg[1].on === false && /^MG 2$/.test(ok.mg[1].name), 'escena con grupos raros: se queda con lo válido');
  check(/DCA 1 «DCA 1»/.test(E.describe(s)) && /MUTE GROUP 1 .*ACTIVO/.test(E.describe(s)), 'modo profe: cuenta los grupos');
  const snap = E.mixSnapshot(E.blank()), tocado = E.blank();
  tocado.channels[2].dca[0] = true; tocado.dca[0].fader = -10; tocado.channels[3].mg[0] = true; tocado.mg[0].on = true;
  check(E.mixDiff(tocado, snap).length === 2, 'mezcla de sala: un DCA o un grupo cuentan como cambio: ' + E.mixDiff(tocado, snap).join(' | '));
  const cut = E.blank();
  cut.ring = { bus: 0, ch: 7, k: -35, modes: [{ f: 2800, g: 14, q: 12 }] }; cut.channels[7].sends[0] = -3;
  const w = E.ringMargin(cut).worst;
  cut.channels[7].mg[0] = true; cut.mg[0].on = true;
  check(w > 0 && E.ringMargin(cut).worst <= E.OFF, 'acople: un Mute Group sobre el micro lo corta');
}

// Casos de grupos: cada atajo tiene su aviso
{
  v = attempt('dca', s => { for (const i of [0, 1, 2]) s.channels[i].dca[0] = true; s.dca[0].fader = -10; });
  check(!v.solved && /todavía no tiene/.test(v.why) && /Charles/.test(v.why), 'dca: faltan canales y lo dice: ' + v.why);
  v = attempt('dca', s => { for (const i of [0, 1, 2, 8, 9, 10, 7]) s.channels[i].dca[0] = true; s.dca[0].fader = -10; });
  check(!v.solved && /no son de la batería/.test(v.why), 'dca: sobra la voz: ' + v.why);
  v = attempt('dca', s => { for (const i of [0, 1, 2, 8, 9, 10]) s.channels[i].dca[0] = true; });
  check(!v.solved && /apenas/.test(v.why), 'dca: sin bajar no vale: ' + v.why);
  v = attempt('dca', s => { for (const i of [0, 1, 2, 8, 9, 10]) s.channels[i].dca[0] = true; s.dca[0].fader = -40; });
  check(!v.solved && /demasiado/.test(v.why), 'dca: quitarla no vale: ' + v.why);
  v = attempt('dca', s => { for (const i of [0, 1, 2, 8, 9, 10]) s.channels[i].dca[0] = true; s.dca[0].mute = true; });
  check(!v.solved && /Mute del DCA/.test(v.why), 'dca: callarla no vale: ' + v.why);
  v = attempt('dca', s => { for (const i of [0, 1, 2, 8, 9, 10]) s.channels[i].fader -= 10; });
  check(!v.solved && /Ningún canal/.test(v.why), 'dca: bajar los seis a mano no vale: ' + v.why);
  v = attempt('dca', s => { for (const i of [0, 1, 2, 8, 9, 10]) { s.channels[i].dca[0] = true; s.channels[i].fader -= 10; } s.dca[0].fader = -10; });
  check(!v.solved && /Has movido el fader/.test(v.why), 'dca: moverlos a mano además no vale: ' + v.why);
  v = attempt('dca', s => { for (const i of [0, 1, 2, 8, 9, 10, 3]) s.channels[i].dca[1] = true; s.dca[1].fader = -10; });
  check(!v.solved && /no son de la batería/.test(v.why), 'dca: vale cualquier DCA, y el bajo sobra: ' + v.why);
  v = attempt('mutegrp', s => { for (const i of [7, 11, 12]) s.channels[i].mg[0] = true; });
  check(!v.solved && /pulsa su botón/.test(v.why), 'mutegrp: sin pulsar el botón no vale: ' + v.why);
  v = attempt('mutegrp', s => { for (const i of [7, 11, 12]) { s.channels[i].mg[0] = true; s.channels[i].mute = true; } s.mg[0].on = true; });
  check(!v.solved && /Mute de cada canal/.test(v.why), 'mutegrp: callar uno a uno no vale: ' + v.why);
  v = attempt('mutegrp', s => { for (const i of [7, 11, 12]) s.channels[i].mg[0] = true; s.channels[4].mg[0] = true; s.mg[0].on = true; });
  check(!v.solved && /no son de voz/.test(v.why), 'mutegrp: sobra la guitarra: ' + v.why);
  v = attempt('mutegrp', s => { for (const i of [7, 11, 12]) s.channels[i].mg[0] = true; s.channels[4].mg[1] = true; s.mg[0].on = true; s.mg[1].on = true; });
  check(!v.solved && /canal 5/.test(v.why), 'mutegrp: callar otro canal con otro grupo también se nota: ' + v.why);
  v = attempt('presentacion', s => { s.channels.slice(0, 14).forEach(c => { c.mg[0] = true; }); s.mg[0].on = true; s.channels[14].fader = 0; });
  check(v.solved, 'presentación: un Mute Group con los catorce canales también vale: ' + v.why);
}

// Acople: se pita de partida, y cada atajo tiene su aviso
{
  const s = P.start(byId('acople')).state, m = E.ringMargin(s);
  check(m.worst > 3 && m.at === 2800 && m.modes.length === 2, 'el acople de partida pita en 2,8 kHz: ' + JSON.stringify(m));
  v = attempt('acople', ch(VOX, c => { c.sends[0] = -12; }));
  check(!v.solved && /monitor casi sin voz|límite|silbando/.test(v.why), 'bajar solo el envío no vale: ' + v.why);
  v = attempt('acople', s => { s.buses[0].mute = true; });
  check(!v.solved && /sin voz/.test(v.why), 'apagar el monitor no vale: ' + v.why);
  v = attempt('acople', ch(VOX, c => { c.gain = 10; }));
  check(!v.solved && /bajando la entrada/.test(v.why), 'bajar el Gain no vale: ' + v.why);
  v = attempt('acople', ch(VOX, c => { c.eq.bands[2].f = 2800; c.eq.bands[2].g = -12; c.eq.bands[2].q = 1; c.sends[0] = -5; }));
  check(!v.solved && /estrecho/.test(v.why), 'un corte ancho no vale: ' + v.why);
  v = attempt('acople', ch(VOX, c => { const b = c.eq.bands[2]; b.f = 2800; b.g = -8; b.q = 8; }));
  check(!v.solved && /límite/.test(v.why), 'cortar solo 2,8 kHz deja el eco de 1 kHz: ' + v.why);
  // La EQ calculada aquí coincide con la de Web Audio (se comprueba en el navegador): referencias exactas
  check(Math.abs(E.biquadDb('peaking', 1000, 6, 1, 1000) - 6) < 1e-9 && Math.abs(E.biquadDb('highpass', 100, 0, -3, 100) + 3) < 1e-6, 'biquad: el centro del peaking y la esquina del corte');
}
for (const [thr, text] of [[-40, /súbelo/], [-10, /bájalo/]]) {
  v = attempt('bombo', ...FIX.bombo, gate('thr', thr));
  check(!v.solved && text.test(v.why), `puerta con el umbral en ${thr}: ${v.why}`);
}
v = attempt('bombo', ...FIX.bombo, gate('rel', 3000));
check(!v.solved, 'puerta que no llega a cerrar');
v = attempt('presentacion', ch(HOST, c => { c.fader = 0; }), s => { s.main.mute = true; });
check(!v.solved, 'silenciar la sala entera no vale para presentar');

// Casos nuevos: los atajos y las respuestas típicas que no valen
{
  const no = (id, re, what, ...moves) => { const r = attempt(id, ...moves); check(!r.solved && re.test(r.why), `${id}: ${what}: ${r.why}`); };
  no('callado', /aparte de su Mute/, 'pulsar los Mute no vale', s => { s.channels.slice(0, 14).forEach(c => { c.mute = !c.mute; }); });
  no('callado', /su Mute/, 'apagar el grupo con un Mute puesto no vale', s => { s.mg[0].on = false; s.channels[7].mute = true; });
  no('callado', /movido algún fader/, 'los faders movidos se notan', s => { s.mg[0].on = false; s.channels[7].fader = -20; });
  check(attempt('callado', s => { s.channels.forEach(c => { c.mg[0] = false; }); }).solved, 'callado: sacar los canales del grupo también vale');
  no('lado', /izquierdo/, 'subir el fader no vale', ch(GTR, c => { c.fader = 8; }));
  no('lado', /derecho/, 'pasarla al otro lado no vale', ch(GTR, c => { c.pan = 100; }));
  no('lado', /volumen/, 'repartirla y además subirla no vale', ch(GTR, c => { c.pan = 0; c.fader = 9; }));
  no('delgada', /Low Cut/, 'subir la voz no vale', ch(VOX, c => { c.fader = 8; }));
  no('delgada', /300 Hz/, 'quitar solo el Low Cut no vale', ch(VOX, c => { c.lowcut.on = false; }));
  no('delgada', /sobra/, 'pasarse de graves no vale', ch(VOX, c => { c.lowcut.on = false; c.eq.bands[1].g = 12; }));
  check(attempt('delgada', ch(VOX, c => { c.lowcut.on = false; c.eq.on = false; })).solved, 'delgada: apagar el filtro y la EQ también vale');
  no('cortada', /Attack/, 'bajar solo el umbral no vale', ch(VOX, c => { c.gate.thr = -45; }));
  no('cortada', /entrada/, 'subir el Gain no vale', ch(VOX, c => { c.gate.on = false; c.gain = 40; }));
  check(attempt('cortada', ch(VOX, c => { c.gate.thr = -45; c.gate.att = 2; })).solved, 'cortada: una puerta bien puesta también vale');
  no('cadacual', /también sale: canal 1/, 'dejar el bombo en el monitor de la voz no vale', ch(KICK, c => { c.sends[1] = -3; }), ch(VOX, c => { c.sends[1] = E.OFF; c.sends[0] = -3; }));
  no('cadacual', /canal 1 /, 'mover la sala no vale', ...FIX.cadacual, ch(KICK, c => { c.fader = -20; }));
  no('herencia', /batería/, 'el DCA abajo se nota', clear);
  no('herencia', /tapa/, 'el envío de la guitarra se nota', clear, s => { s.dca[0].fader = 0; }, ch(GTR, c => { c.pan = 0; }));
}

// ---------- Destrezas e informe ----------
for (const x of [...P.UNITS, ...P.CASES]) check(P.SKILLS.some(([id]) => id === x.skill), x.id + ': sin destreza');
{
  const c = byId('monitor'), clean = P.report(c, { tries: 1, hints: 0, misses: [] }), long = P.report(c, { tries: 3, hints: 1, misses: [1, 2, 99] });
  check(/a la primera/.test(clean.how) && !clean.review && !clean.misses.length, 'informe: a la primera');
  check(/3 comprobaciones y 1 pista\./.test(long.how) && long.misses.length === 2 && long.review, 'informe: ' + long.how);
}

// ---------- Caso sorpresa: todas las combinaciones ----------
{
  const seen = new Set();
  for (const combo of P.COMBOS) {
    const code = P.codeOf(combo), c = P.surprise(code), n = 'sorpresa ' + combo.map(i => P.FAULTS[i].id).join('+');
    check(c && c.code === code && !seen.has(code) && JSON.stringify(P.comboOf(code.toLowerCase())) === JSON.stringify(combo), n + ': código ' + code);
    seen.add(code);
    if (!c) continue;
    check(JSON.stringify(c.setup()) === JSON.stringify(P.surprise(code).setup()), n + ': el mismo código da otra mesa');
    const { state, memo } = P.start(c);
    // Arregladas de una en una: solo se marcan las hechas, y hasta la última no está resuelto
    c.faults.forEach((f, i) => {
      const r = P.verify(c, state, memo);
      check(!r.solved && r.why && c.faults.every((_, k) => r.marks[k] === (k < i)), `${n}: antes de arreglar ${f.id}: ${r.marks} ${r.why}`);
      f.fix(state);
    });
    const r = P.verify(c, state, memo);
    check(r.solved, `${n}: la solución no vale (${r.why})`);
  }
  check(P.COMBOS.length > 200 && [1, 2, 3].every(k => P.comboOf(P.randomCode(k)).length === k), 'sorpresa: hay de una, dos y tres averías');
  const good = P.codeOf(P.COMBOS[5]);
  let typos = 0;
  for (let i = 0; i < 5; i++) for (const x of 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') { const c = good.slice(0, i) + x + good.slice(i + 1); if (c !== good && P.surprise(c)) typos++; }
  check(typos <= 8 && [null, '', 'AAAAA', '<b>', 'ABCDEFG'].every(x => P.surprise(x) === null), 'sorpresa: códigos mal escritos (' + typos + ')');
}

// ---------- Casos hechos por quien da clase ----------
{
  const good = E.blank(), broken = E.blank(), text = { title: 'Falta la caja', who: 'Desde la sala', says: '<img src=x onerror=alert(1)>', story: 'x'.repeat(5000), hints: ['Una', '', 7, 'Dos', 'Tres'] };
  broken.channels[1].mute = true; broken.channels[VOX].sends[2] = 0;
  const file = JSON.parse(JSON.stringify(E.packCase(text, good, broken))), c = P.fromFile(E.unpackCase(file));
  check(c.story.length === 900 && c.hints.length <= 3 && c.hints.every(h => typeof h === 'string') && c.says === text.says, 'caso de clase: textos recortados y sin tocar');
  const { state, memo } = P.start(c);
  let r = P.verify(c, state, memo);
  check(!r.solved && /canal 2 \(Caja\): Mute/.test(r.why) && /envíos/.test(r.why), 'caso de clase: dice qué sigue distinto: ' + r.why);
  state.channels[1].mute = false; state.channels[1].fader += 2; state.channels[VOX].sends[2] = -70;
  r = P.verify(c, state, memo);
  check(r.solved, 'caso de clase: con márgenes, resuelto: ' + r.why);
  state.channels[1].fader -= 9;
  check(!P.verify(c, state, memo).solved, 'caso de clase: un fader lejos no vale');
  // Llegar por otro camino (un DCA en vez del fader) también vale
  const a = E.blank(), b = E.blank();
  a.channels[2].fader -= 10; b.channels[2].dca[4] = true; b.dca[4].fader = -10;
  check(!E.compare(a, b).length && E.compare(a, E.blank()).length === 1, 'comparar: cuenta lo que suena, no el camino');
  const throws = (f, what) => { let t = false; try { f(); } catch { t = true; } check(t, 'caso de clase: ' + what); };
  throws(() => E.packCase(text, good, good), 'sin estropear nada no se exporta');
  throws(() => E.packCase({ ...text, title: ' ' }, good, broken), 'sin título no se exporta');
  for (const junk of [null, 1, {}, { mesa: 'isde-mesa-caso' }, { ...file, buena: null }, { ...file, estropeada: { mesa: 'x' } }, { ...file, texto: { title: {}, says: [] } }, { ...file, estropeada: file.buena }, E.pack(good)])
    throws(() => E.unpackCase(junk), 'tiene que rechazar ' + String(JSON.stringify(junk)).slice(0, 60));
  const wild = JSON.parse(JSON.stringify(file));
  wild.estropeada.escena.channels[0] = { gain: 'x', eq: 5, sends: 'no', fader: 1e9 };
  check(P.fromFile(E.unpackCase(wild)).setup().channels[0].fader === 10, 'caso de clase: valores imposibles, recortados');
}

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
check(c0.gain === 60 && c0.fader === s0.channels[0].fader && c0.name.length === 12 && c0.color === 'rd' && bad.inputs[0].feed === s0.inputs[0].feed && c0.eq.bands[1].type === 'peq' && c0.eq.bands[1].f === 20, 'valores imposibles se recortan o se ignoran');
// Ruteo
{
  const old = E.pack(E.blank());
  delete old.escena.inputs;
  old.escena.channels = old.escena.channels.slice(0, 16).map(({ in: _, ...c }) => ({ ...c, feed: 'fs-voz', sends: c.sends.slice(0, 8), fader: -7 }));
  old.escena.buses = old.escena.buses.slice(0, 8);
  const s = E.unpack(old);
  check(s.channels.length === 32 && s.buses.length === 16 && s.channels.every(c => c.sends.length === 16 && c.sends.every(v => v === E.OFF)), 'escena antigua: se completa con los canales y buses que no tenía');
  check(s.channels.slice(0, 16).every((c, i) => c.fader === -7 && c.in === i && s.inputs[i].feed === 'fs-voz') && s.channels[20].fader === E.OFF, 'escena antigua: conserva sus faders y lo que sonaba');
  const odd = E.pack(E.blank());
  Object.assign(odd.escena.channels[0], { in: 99 });
  Object.assign(odd.escena.channels[1], { in: 1.5 });
  Object.assign(odd.escena.channels[2], { in: -1 });
  Object.assign(odd.escena.inputs[3], { src: '__proto__', name: 'y'.repeat(50) });
  const o = E.unpack(odd);
  check(o.channels[0].in === 0 && o.channels[1].in === 1 && o.channels[2].in === -1 && o.inputs[3].src === 'bajo' && o.inputs[3].name.length === 12, 'ruteo con valores raros');
  check(E.inputPeak(o, 2) === E.OFF && !/undefined|NaN/.test(E.describe(o)), 'un canal sin entrada no recibe nada');
  const two = E.blank();
  two.channels[20].in = VOX;
  two.channels[20].gain = 28;
  check(E.inputPeak(two, 20) === -14 && E.inputPeak(two, VOX) === -14, 'una entrada puede llegar a dos canales');
  const wrong = E.blank();
  wrong.channels[0].in = 1;
  const diff = E.compare(wrong, E.blank());
  check(diff.length === 1 && /Routing/.test(E.inWords(diff)[0]), 'comparar: ve un ruteo cambiado');
  let r = attempt('toma', ch(18, c => { c.gain = 28; c.fader = 0; }));
  check(!r.solved, 'toma: rehacer la voz en otro canal no vale');
  r = attempt('toma', s => { for (let n = 0; n < 8; n++) s.channels[n].in = 16 + n; });
  check(!r.solved, 'toma: cambiar el bloque entero deja mudos a los demás');
}
// Efectos y matrices
{
  const s = E.blank();
  s.channels[VOX].sends[12] = -6;
  check(E.wet(s, VOX, 0) === -6, 'efecto: envío + bus + retorno');
  s.channels[VOX].fader = -10;
  check(E.wet(s, VOX, 0) === -16, 'efecto: un envío POST baja con el fader');
  s.buses[12].post = false;
  check(E.wet(s, VOX, 0) === -6, 'efecto: un envío PRE no depende del fader');
  s.fx[0].mute = true;
  check(E.wet(s, VOX, 0) === E.OFF, 'efecto: Mute en el retorno');
  const full = E.blank();
  Object.assign(full.fx[2], { type: 'plate', decay: 3, fader: -5, solo: true });
  full.main.mtx[4] = -3; full.buses[1].mtx[0] = -7; full.mtx[4].name = 'Emisión'; full.buses[3].post = true;
  const again = E.unpack(JSON.parse(JSON.stringify(E.pack(full))));
  check(['fx', 'mtx', 'buses', 'main'].every(k => JSON.stringify(again[k]) === JSON.stringify(full[k])), 'exportar e importar conserva efectos y matrices');
  check(E.anySolo(full) && (E.clearSolo(full), !E.anySolo(full)), 'el Solo de un retorno cuenta y Clear Solo lo quita');
  const junk = E.pack(E.blank());
  junk.escena.fx[0] = { type: 'constructor', decay: 99, time: 'x', feed: -4, fader: null };
  junk.escena.mtx = 'no';
  junk.escena.main.mtx = [99];
  const j = E.unpack(junk);
  check(j.fx[0].type === 'hall' && j.fx[0].decay === 5 && j.fx[0].time === 400 && j.fx[0].feed === 0 && j.mtx.length === 6 && j.main.mtx[0] === 10 && j.main.mtx.length === 6, 'efectos con valores raros');
  // Escenas de antes de los efectos: con el bus 13 en uso no aparece una reverb; sin usar, pasa a ser un bus de efectos
  const old = E.pack(E.blank());
  delete old.escena.fx; delete old.escena.mtx; delete old.escena.main.mtx;
  old.escena.buses.forEach((b, i) => { delete b.mtx; delete b.post; b.name = 'Bus ' + (i + 1); });
  old.escena.channels[VOX].sends[12] = -3;
  const o = E.unpack(old);
  check(!o.buses[12].post && o.fx[0].mute && E.wet(o, VOX, 0) === E.OFF && o.buses[13].post && o.buses[13].name === 'FX 2' && !o.fx[1].mute, 'escena antigua: el bus 13 en uso sigue como estaba');
  const other = E.blank();
  other.fx[0].decay = 5; other.main.mtx[0] = 0;
  check(E.compare(other, E.blank()).length === 2 && !E.compare(E.blank(), E.blank()).length, 'comparar: ve un efecto y una matriz cambiados: ' + E.inWords(E.compare(other, E.blank())));
  check(!attempt('cueva', x => { x.fx[0].mute = true; }).solved, 'cueva: quitar la reverb entera no vale');
  check(!attempt('cueva', x => { x.fx[0].fader = -10; }).solved, 'cueva: bajar el retorno sin tocar Decay no vale');
  check(attempt('cueva', x => { x.channels[VOX].sends[12] = -15; x.fx[0].decay = 2; }).solved, 'cueva: también vale bajar el envío');
  check(!attempt('vestibulo', x => { x.main.mtx[1] = 10; x.mtx[1].fader = 5; }).solved, 'vestíbulo: demasiado fuerte no vale');
  check(!attempt('vestibulo', x => { x.main.mtx[1] = 0; x.main.fader = -10; }).solved, 'vestíbulo: tocar la sala no vale');
}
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
