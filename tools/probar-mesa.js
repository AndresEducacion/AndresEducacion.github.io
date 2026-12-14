// Comprueba la mesa de ISDE sin navegador: la escala de los faders, las fuentes, que cada práctica se pueda completar
// (y no salga hecha), que los errores típicos no cuelen y que importar un archivo raro no rompa nada.
// Al añadir una práctica a practicas.js, añade aquí su solución. node tools/probar-mesa.js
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
s0.channels.forEach((c, i) => check(!E.clipping(s0, i) && E.inputPeak(s0, i) <= -12, `canal ${i + 1} entra sin recortar (${E.inputPeak(s0, i)})`));

s0.channels.forEach((c, i) => check(c.feed === 'gen' || Object.hasOwn(E.LOOPS, c.feed), `canal ${i + 1}: el loop ${c.feed} no existe`));

// ---------- Prácticas ----------
const VOX = 7, BASS = 3;
const SOL = {
  ganancia: [s => { s.sel = { t: 'ch', i: VOX }; }, s => { s.channels[VOX].gain = 27; }, s => { s.channels[VOX].fader = 0; }],
  bombo: [s => { s.sel = { t: 'ch', i: 0 }; s.channels[0].solo = true; }, s => { s.channels[0].lowcut.on = false; },
    s => { s.channels[0].gate.on = true; }, s => { s.channels[0].gate.thr = -25; }, s => { s.channels[0].solo = false; }],
  monitor: [s => { s.sel = { t: 'bus', i: 0 }; }, s => { s.sof = true; }, s => { s.buses[0].solo = true; },
    s => { s.channels[VOX].sends[0] = -3; }, s => { s.channels[BASS].sends[0] = -15; }, s => { s.sof = false; }]
};
const run = (p, moves) => {
  const { state, memo } = P.start(p);
  let v = P.evaluate(p, state, memo);
  for (const m of moves) { m(state); v = P.evaluate(p, state, memo); }
  return { v, state, memo };
};
for (const p of P.LIST) {
  const sol = SOL[p.id];
  check(sol && sol.length === p.steps.length, p.id + ': falta su solución');
  if (!sol) continue;
  const fresh = run(p, []).v;
  check(!fresh.solved && fresh.ok.every(x => !x), p.id + ': ningún paso viene hecho (' + fresh.ok + ')');
  const { state, memo } = P.start(p);
  sol.forEach((move, i) => {
    move(state);
    const v = P.evaluate(p, state, memo);
    check(v.ok[i], `${p.id}: el paso ${i + 1} no se da por hecho (${v.why})`);
    check(v.solved === (i === sol.length - 1), `${p.id}: resuelta antes o después de tiempo en el paso ${i + 1}`);
    for (const t of [v.why, v.warn]) check(!/undefined|NaN/.test(t), `${p.id}: texto raro ${t}`);
  });
  for (const st of p.steps) check(st.text && st.hint && st.look?.length, p.id + ': paso sin texto, pista o sitio que señalar');
}

// Lo que no debe colar
const [gain, bombo, monitor] = P.LIST;
let r = run(gain, [s => { s.sel = { t: 'ch', i: VOX }; s.channels[VOX].gain = 50; s.channels[VOX].fader = 0; }]);
check(!r.v.solved && /recortando/.test(r.v.why), 'ganancia pasada: tiene que avisar del recorte');
r = run(gain, [s => { s.sel = { t: 'ch', i: VOX }; s.channels[VOX].fader = 10; }]);
check(!r.v.solved, 'subir el fader no sustituye al Gain');
for (const [thr, text] of [[-40, /súbelo/], [-10, /bájalo/]]) {
  r = run(bombo, [...SOL.bombo, s => { s.channels[0].gate.thr = thr; }]);
  check(!r.v.solved && text.test(r.v.why), 'puerta con el umbral en ' + thr + ': ' + r.v.why);
}
r = run(bombo, [...SOL.bombo, s => { s.channels[0].gate.rel = 3000; }]);
check(!r.v.solved, 'puerta que no llega a cerrar');
r = run(monitor, [...SOL.monitor, s => { s.channels[VOX].fader = -20; }]);
check(!r.v.solved && /sala/.test(r.v.warn), 'mover la sala anula la mezcla de monitor');
r = run(monitor, [...SOL.monitor, s => { s.channels[BASS].sends[0] = -3; }]);
check(!r.v.solved, 'el bajo tan alto como la voz no vale');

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

console.log(fail ? fail + ' fallos' : 'todo bien', count, 'comprobaciones');
process.exitCode = fail ? 1 : 0;
