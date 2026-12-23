// Juega cada nivel del banco de montaje con una solución correcta: tiene que ganarse sin chasquidos, silencios
// ni acoples. Al añadir un nivel a motor.js, añade aquí su solución. node tools/probar-niveles.js
const M = require('../isde/assets/banco/motor.js');
let fail = 0;
const bad = m => { fail++; console.log('FALLO', m); };

// Una pista: tres escalones distintos, que no nombran aparatos que el nivel no tiene, y un mando que existe
const WORDS = [[/caja de inyección|\bDI\b/i, ['di']], [/phantom|48 ?V/i, ['condensador', 'di']], [/monitor/i, ['activo']], [/etapa/i, ['etapa']], [/micro aéreo|ambiente/i, ['condensador']], [/\bbajo\b(?! la| del)/, ['instrumento']]];
let clues = 0;
function checkHint(at, s, P) {
  s.sel ||= 'ch1';
  const { key, steps, look } = M.hint(s, P);
  clues++;
  const text = steps.join(' ');
  if (!key || steps.length !== 3 || steps.some(t => !t) || /undefined|NaN|null/.test(text + look)) return bad(at + ' pista rota: ' + key + ' ' + text);
  if (key === 'hecho') return;
  if (new Set(steps).size !== 3) bad(at + ' pista repetida: ' + text);
  for (const [re, types] of WORDS) if (re.test(text) && !types.some(t => M.has(s, t).length)) bad(at + ' la pista nombra algo que no está (' + re + '): ' + text);
  if (!look) return bad(at + ' pista sin mando: ' + key);
  for (const [, attr, value] of look.matchAll(/data-(\w+)="([^"]+)"/g)) {
    const ok = attr === 'p' ? s.nodes.includes(M.nodeOf(value)) && (!/^ch\d/.test(value) || s.ch[value.slice(0, -2)]) : attr === 'ch' || attr === 'sel' ? s.ch[value]
      : attr === 'power' ? value in s.power : attr === 'k' ? ['gain', 'fader'].includes(value) || M.AUX.slice(0, s.aux).some(a => a.send === value)
      : attr === 't' ? ['p48', 'mute'].includes(value) : attr === 'f' ? P.fx?.includes(value.endsWith('freq') ? 'freq' : value) : false;
    if (!ok) bad(at + ' la pista señala algo que no está: ' + look);
  }
}

function play(L, s, steps) {
  const hits = [];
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
    if (what === 'on' || what === 'off') { if (s.power[a] === (what === 'on')) continue; why = M.powerDanger(s, a) || M.wrongOrder(s, a); s.power[a] = !s.power[a]; }
    else if (what === 'plug') { const r = M.connect(s, a, b); if (r.error !== undefined) { bad(L.name + step + ': ' + r.error); continue; } why = M.plugDanger(s, r.cable); s.cables.push(r.cable); }
    else if (what === 'unplug') { const c = s.cables.find(c => c.b === a); if (!c) { bad(L.id + ' sin cable ' + a); continue; } why = M.plugDanger(s, c); s.cables.splice(s.cables.indexOf(c), 1); }
    else if (what === 'mute' || what === 'open') s.ch[a].mute = what === 'mute';
    else if (what === 'p48') { why = M.phantomDanger(s, a); s.ch[a].p48 = !s.ch[a].p48; }
    else if (what === 'main') s.main = +a;
    else if (what === 'gate') { const [t, r] = b.split('/').map(Number); s.ch[a].gate = { t, r }; }
    else if (what === 'comp') { const [t, r, m] = b.split('/').map(Number); s.ch[a].comp = { t, r, m }; }
    else if (what === 'eq') { const [f, g, q] = b.split('/').map(Number); s.ch[a].eq = [{ f, g, q }]; }
    else s.ch[a][what] = +b;
    if (why) hits.push(step + ': ' + why);
    after(step);
    checkHint('tras «' + step + '»', s, L);
  }
  return { s, hits };
}

const cab = list => list.map(x => 'plug ' + x);
const ON = ['on desk', 'main 7'];
const ch = (n, gain, fader) => [`gain ${n} ${gain}`, `fader ${n} ${fader}`];
const PA = ['main.o amp.i', 'amp.a pal.i', 'amp.b par.i'];
const BAND = [...cab(['mic.o ch1.i', 'con.o ch2.i', 'bass.o di.i', 'di.o ch3.i', ...PA, 'aux.o mon.i']), ...ON, 'p48 ch2', 'p48 ch3', ...ch('ch1', 5, 7), ...ch('ch2', 4, 6), ...ch('ch3', 5, 6), 'send ch1 6', 'on mon', 'on amp'];
// Una solución por cada parte del nivel, en orden
const fx = (ch, values) => Object.entries(values).map(([k, v]) => `${k} ${ch} ${v}`);
const SOL = {
  contacto: [['fader ch1 7'], ['gain ch1 5'], ['main 7'], ['open ch1'], ['on desk', 'on amp']],
  voz: [
    ['plug mic.o ch1.i', 'fader ch1 7'],
    ['plug main.o amp.i', 'plug amp.a pal.i', 'on amp'],
    [...cab(['mic.o ch1.i', 'main.o amp.i', 'amp.a pal.i']), ...ON, ...ch('ch1', 5, 7), 'on amp'],
    ['off amp', 'plug amp.b par.i', 'on amp']],
  phantom: [
    ['p48 ch2', 'fader ch2 6'],
    ['plug bass.o di.i', 'plug di.o ch3.i', 'fader ch3 6'],
    [...cab(['mic.o ch1.i', 'con.o ch2.i', ...PA]), ...ON, 'p48 ch2', ...ch('ch1', 5, 7), ...ch('ch2', 4, 6), 'on amp'],
    [...cab(['di.o ch3.i', 'bass.o di.i']), 'p48 ch3', ...ch('ch3', 5, 6)]],
  monitores: [
    ['send ch1 6'], ['on mon'],
    [...cab(['mic.o ch1.i', ...PA, 'aux.o mon.i']), ...ON, ...ch('ch1', 5, 7), 'send ch1 6', 'on mon', 'on amp'],
    ['plug con.o ch2.i', 'p48 ch2', ...ch('ch2', 4, 6)]],
  completo: [BAND, ['off amp', 'off mon', 'p48 ch2', 'p48 ch3', 'off desk']],
  directo: [
    [...cab(['bass.o di.i', 'di.o ch3.i']), 'p48 ch3', ...ch('ch3', 5, 6)],
    ['main 0', 'unplug par.i', 'plug amp.b par.i', 'main 7']],
  sinsenal: [['mute ch3', 'p48 ch3', 'open ch3'], ['main 7', 'on amp'], ['send ch1 6', 'on mon']],
  ajustes: [
    ['gain ch1 5'], ['send ch1 6'],
    ['off amp', 'off mon', 'unplug amp.i', 'unplug mon.i', 'plug main.o amp.i', 'plug aux.o mon.i', 'on mon', 'on amp']],
  antes: [
    ['gain ch3 5', 'open ch1'],
    ['mute ch2', 'p48 ch2', 'open ch2', 'fader ch3 6', 'gain ch1 5']],
  graves: [fx('ch1', { hpf: 100 }), fx('ch2', { hpf: 100 })],
  frecuencia: [fx('ch1', { hpf: 100 }), fx('ch1', { hpf: 125 })],
  decidir: [fx('ch1', { hpf: 100 }), [...fx('ch1', { hpf: 100 }), ...fx('ch3', { hpf: 0 })]],
  agudos: [fx('ch1', { lpf: 8000 }), fx('ch1', { lpf: 6300 })],
  juntos: [
    fx('ch1', { hpf: 100, lpf: 8000 }),
    [...fx('ch1', { hpf: 100 }), ...fx('ch2', { hpf: 100 }), ...fx('ch3', { lpf: 5000 })],
    fx('ch2', { slope: 24, hpf: 100 })],
  directofil: [fx('ch1', { hpf: 100 }), fx('ch2', { slope: 24, hpf: 125 })],
  avfil: [fx('ch3', { hpf: 0 }), fx('ch1', { hpf: 100, lpf: 0 }), [...fx('ch2', { lpf: 0 }), ...fx('ch1', { lpf: 8000 })]],
  zona: [['eq ch1 250/-8/1.4'], ['eq ch1 3150/6/1']],
  barrer: [['eq ch1 400/6/2', 'eq ch1 800/6/2'], ['eq ch1 800/-7/2'], ['eq ch1 1000/6/2', 'eq ch1 2000/6/2', 'eq ch1 2000/-8/2']],
  anchura: [['eq ch1 1000/-11/4'], ['eq ch1 3150/6/1.4', 'eq ch1 3150/-10/1.4', 'eq ch1 3150/-10/4']],
  sitio: [['eq ch4 2500/-5/1.4'], ['eq ch4 160/-5/1.4', 'fader ch3 6']],
  conguitarra: [
    [...cab(['mic.o ch1.i', 'con.o ch2.i', 'bass.o di.i', 'di.o ch3.i', 'gtr.o ch4.i', ...PA, 'aux.o mon.i']), ...ON, 'p48 ch2', 'p48 ch3', ...ch('ch1', 5, 7), ...ch('ch2', 4, 6), ...ch('ch3', 5, 6), ...ch('ch4', 5, 6), 'send ch1 6', 'on mon', 'on amp'],
    ['eq ch1 315/-8/2', 'eq ch4 1600/-8/2']],
  pitido: [['eq ch1 2500/-6/6'], ['eq ch4 1000/-6/6', 'eq ch4 1600/-6/6']],
  directoeq: [['eq ch1 1000/-5/2', 'eq ch1 2500/-7/2'], ['eq ch1 2500/-6/6']],
  aveq: [['eq ch4 800/0/1.4', 'eq ch1 800/-7/2'], ['eq ch1 1250/-11/4'], ['eq ch1 3150/0/1', 'eq ch3 100/0/1', 'eq ch4 2500/0/1']],
  umbral: [['gate ch1 -30/250', 'gate ch1 -18/250'], ['gate ch1 -15/250']],
  cierre: [['gate ch2 -21/600'], ['gate ch1 -21/250'], ['gate ch1 -21/1600', 'gate ch1 -21/250', 'gate ch2 -18/600']],
  bateria: [
    [...cab(['bombo.o ch1.i', 'caja.o ch2.i', 'tom.o ch3.i', 'con.o ch4.i', ...PA]), ...ON, 'p48 ch4', ...ch('ch1', 5, 6), ...ch('ch2', 5, 6), ...ch('ch3', 5, 6), ...ch('ch4', 4, 6), 'on amp'],
    ['gate ch1 -18/250', 'gate ch2 -21/250', 'gate ch3 -18/600']],
  cadauno: [['gate ch1 -18/250', 'gate ch2 -18/400', 'gate ch3 -18/1000'], ['gain ch3 5']],
  pausas: [['gate ch1 -21/150', 'gate ch1 -21/1000'], ['gate ch2 -60/250']],
  directopu: [['gate ch1 -33/600', 'gate ch1 -21/600'], ['gate ch6 -18/600']],
  avpuerta: [['gain ch5 5'], ['gate ch3 -60/80'], ['gate ch4 -18/250', 'gate ch6 -21/600']],
  altibajos: [['comp ch1 -9/4/0', 'comp ch1 -15/4/0'], ['comp ch1 -15/4/0']],
  ratio: [['comp ch1 -18/3/0'], ['comp ch1 -18/4/0'], ['comp ch1 -18/3/0', 'comp ch1 -15/6/0']],
  salida: [['comp ch1 -15/4/6'], ['comp ch1 -15/4/7']],
  repartir: [['comp ch1 -15/4/0', 'comp ch1 -15/4/5', 'comp ch4 -24/4/7'], ['comp ch3 0/10/0']],
  dosvoces: [
    [...cab(['mic.o ch1.i', 'con.o ch2.i', 'bass.o di.i', 'di.o ch3.i', 'gtr.o ch4.i', 'mic2.o ch5.i', ...PA, 'aux.o mon.i', 'aux2.o mon2.i']), ...ON, 'p48 ch2', 'p48 ch3',
      ...ch('ch1', 5, 7), ...ch('ch2', 4, 6), ...ch('ch3', 5, 6), ...ch('ch4', 5, 6), ...ch('ch5', 5, 6), 'send ch1 6', 'send2 ch5 6', 'on mon', 'on mon2', 'on amp'],
    ['comp ch1 -15/3/0', 'comp ch1 -15/3/5']],
  directoco: [['comp ch1 -15/4/0', 'comp ch1 -15/4/5'], ['send ch1 6', 'comp ch1 -18/4/7']],
  avcomp: [['comp ch1 -15/4/10', 'comp ch1 -15/4/5'], ['gain ch1 5'], ['comp ch3 0/20/14', 'comp ch3 0/20/0', 'comp ch4 -24/4/3', 'comp ch4 -24/4/7']]
};

// Las canciones de sonido.js: [carpeta, si le falta el bajo, si tiene guitarra]
const SONGS = [...require('fs').readFileSync(__dirname + '/../isde/assets/banco/sonido.js', 'utf8').matchAll(/^    (tf|jjb)\('(\w+)'.*?(, false)?\),?\r?$/gm)].map(m => [m[2], !!m[3], m[1] === 'jjb']);
if (SONGS.length !== 12) bad('no se han leído las canciones de sonido.js');

const ids = new Set();
for (const L of M.LEVELS) {
  if (ids.has(L.id)) bad('id repetido ' + L.id);
  ids.add(L.id);
  for (const k of ['chapter', 'name']) if (!L[k]) bad(L.id + ' sin ' + k);
  if (SOL[L.id]?.length !== L.parts.length) { bad(L.id + ' sin solución de prueba'); continue; }
  const song = SONGS.find(x => x[0] === L.song), before = M.LEVELS[M.LEVELS.indexOf(L) - 1];
  if (!song) bad(L.id + ' sin canción o con una que no existe: ' + L.song);
  else if (L.nodes.includes('bass') && song[1]) bad(L.id + ' tiene bajo y su canción no');
  if (song && L.nodes.includes('gtr') && !song[2]) bad(L.id + ' tiene guitarra y su canción no');
  if (song && L.nodes.includes('bombo') && !song[2]) bad(L.id + ' tiene batería por micros y su canción no');
  if (song && L.nodes.includes('mic2') && !song[2]) bad(L.id + ' tiene segunda voz y su canción no');
  if (before?.song === L.song) bad(L.id + ' repite la canción del nivel anterior');
  let s = M.start(L);
  L.parts.forEach((P, i) => {
    const at = L.id + ' parte ' + (i + 1);
    s = M.next(L, i, s);
    if (M.solved(s, P)) bad(at + ' ya viene resuelta');
    if (JSON.stringify(M.start(L, i)) !== JSON.stringify(M.start(L, i))) bad(at + ' no arranca siempre igual');
    for (const g of P.goals) if (!['off', 'sin', 'entero', 'eq', 'halla', 'sitio', 'fuerte', 'limpio', 'nivel', 'parejo', 'volumen'].includes(g[0]) && (!L.nodes.includes(g[0]) || !L.nodes.includes(g[1]))) bad(at + ' objetivo sin aparato ' + g);
    for (const k of ['brief', 'lesson']) if (!P[k]) bad(at + ' sin ' + k);
    if (L.parts.length > 1 && !P.name) bad(at + ' sin name');
    checkHint(at, s, P);
    const { hits } = play(P, s, SOL[L.id][i]);
    if (!M.solved(s, P)) bad(at + ' no se gana: ' + M.hint(s, P).steps[2]);
    if (hits.length) bad(at + ' ' + hits.join(' | '));
  });
}

// ---------- Ecualizador ----------
// Quien hace siempre lo que dice el tercer escalón de la pista llega a la solución
function follow(at, s, P) {
  for (let i = 0; i < 80; i++) {
    if (M.solved(s, P)) return;
    const { steps, look, key } = M.hint(s, P), how = steps[2], [, attr, value] = look.match(/data-(\w+)="([^"]+)"/), b = s.ch[s.sel].eq[0];
    const step = (list, k, d) => { b[k] = list[Math.max(0, Math.min(list.length - 1, list.indexOf(b[k]) + d))]; };
    if (attr === 'sel') s.sel = value;
    else if (value === 'eqf') {
      const f = M.EQ.f.find(f => how.toLowerCase().includes(`unos ${M.hz(f).toLowerCase()}.`));
      if (!f) return bad(at + ' la pista da una frecuencia que no se puede poner: ' + how);
      b.f = f;
    } else if (value === 'eqg') step(M.EQ.g, 'g', /baja/i.test(how) ? -1 : 1);
    else if (value === 'eqq') step(M.EQ.q, 'q', /estrecha/i.test(how) ? 1 : -1);
    else return bad(at + ' la pista se sale del ecualizador: ' + key + ' ' + how);
  }
  bad(at + ' siguiendo las pistas no se gana: ' + M.hint(s, P).steps[2]);
}
for (const L of M.LEVELS.filter(l => l.phase === 2)) L.parts.forEach((P, i) => {
  if (L.id === 'conguitarra' && !i) return;   // esa parte es de montar
  const from = () => { const s = P.setup ? M.start(L, i) : M.next(L, i, M.start(L, i - 1)); s.sel = 'ch1'; if (!P.setup) s.ch.ch1.eq = [{ f: 800, g: 6, q: 2 }]; return s; };
  follow(`${L.id} parte ${i + 1}`, from(), P);
  // Y también desde una banda puesta en cualquier sitio, si la parte deja moverlo todo
  if (P.fx.length === 3) for (const f of [100, 1250, 8000]) for (const g of [-10, 0, 8]) for (const q of [.7, 6]) {
    const s = from();
    s.ch.ch1.eq = [{ f, g, q }];
    follow(`${L.id} parte ${i + 1} desde ${f}/${g}/${q}`, s, P);
  }
  // La banda sola, en el sitio equivocado, no vale
  if (P.goals.some(g => g[0] === 'eq') && P.tone?.mic && P.fx.includes('eqf')) {
    const s = from(), t = P.tone.mic;
    s.ch.ch1.eq = [{ f: t.f > 1000 ? 200 : 6300, g: -t.g, q: t.q }];
    if (M.solved(s, P)) bad(L.id + ' se gana bajando otra zona');
  }
});

// ---------- Puerta de ruido ----------
// Cada fuente tiene sitio de sobra para acertar, y lo que queda fuera falla por lo que tiene que fallar
for (const id in M.DYN) {
  const usual = 5, d = M.DYN[id], at = (t, r, gain = usual) => M.door({ gain, gate: { t, r } }, id, usual);
  const good = M.GATE.t.flatMap(t => M.GATE.r.map(r => [t, r])).filter(([t, r]) => { const g = at(t, r); return !g.leak && !g.eats && !g.cuts; });
  if (new Set(good.map(x => x[0])).size < 2 || new Set(good.map(x => x[1])).size < 2) bad(id + ': la puerta solo tiene un ajuste bueno');
  if (!at(M.GATE.t[0], 250).leak) bad(id + ': con la puerta apagada tiene que colarse lo de al lado');
  if (!at(0, 250).shut || at(d.soft, d.tail).eats) bad(id + ': umbral mal juzgado');
  if (!at(d.leak + 1, 250, usual + 3).leak || !at(d.soft, 250, usual - 2).eats) bad(id + ': la ganancia tiene que mover la señal frente al umbral');
}
{
  const on = (t, r) => M.door({ gain: 4, gate: { t, r } }, 'con', 4);
  if (on(M.GATE.t[0], 250).eats || !on(-18, 250).eats || !on(0, 2500).shut || on(-45, 250).eats) bad('la puerta en una fuente sin pausas se juzga mal');
}
// Siguiendo las pistas se llega desde cualquier puerta mal puesta
for (const L of M.LEVELS.filter(l => l.phase === 3)) L.parts.forEach((P, i) => {
  if (L.id === 'bateria' && !i) return;   // esa parte es de montar
  const run = (at, s) => {
    for (let k = 0; k < 120; k++) {
      if (M.solved(s, P)) return;
      const { steps, look, key } = M.hint(s, P), how = steps[2], [, attr, value] = look.match(/data-(\w+)="([^"]+)"/), g = s.ch[s.sel].gate;
      const step = (list, was, d) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(was) + d))];
      if (attr === 'sel') s.sel = value;
      else if (value === 'gat') g.t = /del todo/.test(how) ? M.GATE.t[0] : step(M.GATE.t, g.t, /baja/i.test(how) ? -1 : 1);
      else if (value === 'gar') g.r = step(M.GATE.r, g.r, /acorta/i.test(how) ? -1 : 1);
      else if (/ganancia/.test(how)) s.ch[value].gain = +how.match(/hasta (\d+)/)[1];
      else return bad(at + ' la pista se sale de la puerta: ' + key + ' ' + how);
    }
    bad(at + ' siguiendo las pistas no se gana: ' + M.hint(s, P).steps.join(' / '));
  };
  const from = () => Object.assign(M.start(L, i), { sel: 'ch1' }), at = `${L.id} parte ${i + 1}`;
  run(at, from());
  if (P.fx.length === 2) for (const t of [-60, -36, -21, -9, 0]) for (const r of [40, 250, 2500]) for (const n in from().ch) {
    const s = from();
    s.ch[n].gate = { t, r };
    run(`${at} con ${n} a ${t}/${r}`, s);
  }
});

// ---------- Compresor ----------
for (const song in M.RANGE) for (const id in M.RANGE[song]) {
  const range = M.RANGE[song][id], at = (t, r, m = 0, gain = 5) => M.squeeze({ gain, comp: { t, r, m } }, range, 5), calm = at(0, 3).calm, name = song + ' ' + id;
  const good = M.COMP.t.flatMap(t => M.COMP.r.map(r => [t, r])).filter(([t, r]) => { const c = at(t, r); return !c.wide && !c.flat; });
  if (new Set(good.map(x => x[0])).size < 3 || new Set(good.map(x => x[1])).size < 3) bad(name + ': el compresor tiene muy pocos ajustes buenos');
  if (at(0, 20).gr || at(0, 20).wide === calm) bad(name + ': sin compresor se juzga mal');
  if (!at(-39, 20).flat) bad(name + ': con todo al máximo tiene que quedar aplastada');
  // Bajar el umbral o subir la ratio aprieta siempre más; subir la ganancia, también
  M.COMP.t.reduce((was, t) => { const gr = at(t, 4).gr; if (gr > was) bad(name + ': al subir el umbral aprieta más'); return gr; }, Infinity);
  M.COMP.r.reduce((was, r) => { const gr = at(-24, r).gr; if (gr <= was) bad(name + ': al subir la ratio no aprieta más'); return gr; }, 0);
  if (at(-15, 4, 0, 7).gr <= at(-15, 4).gr) bad(name + ': la ganancia tiene que mover la señal frente al umbral');
  const c = at(-18, 4), m = Math.round(c.gr);
  if (at(-18, 4, m).off || at(-18, 4, m + 4).off !== 1 || (m > 3 && at(-18, 4, 0).off !== -1)) bad(name + ': la salida se juzga mal');
}
// Siguiendo las pistas se llega desde cualquier compresor mal puesto
for (const L of M.LEVELS.filter(l => l.phase === 4)) L.parts.forEach((P, i) => {
  if (L.id === 'dosvoces' && !i) return;   // esa parte es de montar
  const run = (at, s) => {
    for (let k = 0; k < 150; k++) {
      if (M.solved(s, P)) return;
      const { steps, look, key } = M.hint(s, P), how = steps[2], [, attr, value] = look.match(/data-(\w+)="([^"]+)"/), c = s.ch[s.sel].comp;
      const step = (k, d) => { const list = M.COMP[k]; c[k] = list[Math.max(0, Math.min(list.length - 1, list.indexOf(c[k]) + d))]; };
      if (attr === 'sel') s.sel = value;
      else if (/^co[trm]$/.test(value)) step(value[2], /^baja/i.test(how) ? -1 : 1);
      else if (/Baja el envío/.test(how)) s.ch[value].send--;
      else if (/ganancia/.test(how)) s.ch[value].gain = +how.match(/hasta (\d+)/)[1];
      else return bad(at + ' la pista se sale del compresor: ' + key + ' ' + how);
    }
    bad(at + ' siguiendo las pistas no se gana: ' + M.hint(s, P).steps.join(' / '));
  };
  const from = () => Object.assign(M.start(L, i), { sel: 'ch1' }), at = `${L.id} parte ${i + 1}`;
  run(at, from());
  if (P.fx.length === 3) for (const t of [-39, -24, -12, 0]) for (const r of [1.5, 4, 20]) for (const m of [0, 6, 15]) for (const n in from().ch) {
    const s = from();
    s.ch[n].comp = { t, r, m };
    run(`${at} con ${n} a ${t}/${r}/${m}`, s);
  }
});

// ---------- El motor no depende de un sistema concreto ----------
// Un nivel de prueba, que no se publica: seis canales y dos monitores con mezclas distintas
const bigNodes = ['mic', 'con', 'bass', 'di', 'gtr', 'mic2', 'con2', 'desk', 'amp', 'mon', 'mon2', 'pal', 'par'];
const BIG = { id: 'grande', nodes: bigNodes, channels: 6, auxes: 2, parts: [{ goals: [
  ...['mic', 'con', 'bass', 'gtr', 'mic2', 'con2'].flatMap(id => [['pal', id], ['par', id]]), ['mon', 'mic'], ['mon', 'mic2', false], ['mon2', 'mic2'], ['mon2', 'mic', false]] }] };
const bigSol = [...cab(['mic.o ch1.i', 'con.o ch2.i', 'bass.o di.i', 'di.o ch3.i', 'gtr.o ch4.i', 'mic2.o ch5.i', 'con2.o ch6.i', ...PA, 'aux.o mon.i', 'aux2.o mon2.i']), ...ON, 'p48 ch2', 'p48 ch3', 'p48 ch6',
  ...['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6'].flatMap(n => ch(n, 4, 6)), 'send ch1 6', 'send2 ch5 6', 'on mon', 'on mon2', 'on amp'];
{
  const P = BIG.parts[0], s = M.start(BIG);
  checkHint('grande', s, P);
  const { hits } = play(P, s, bigSol);
  if (!M.solved(s, P)) bad('el nivel grande no se gana: ' + M.hint(s, P).steps[2]);
  if (hits.length) bad('grande ' + hits.join(' | '));
  if (!M.solved(M.wired(bigNodes, 6, 2), P)) bad('el nivel grande no sale montado');
  s.ch.ch5.send2 = 10; s.ch.ch5.gain = 6;
  if (!M.evaluate(s).howl || !M.hint(s, P).look.includes('send2')) bad('el segundo monitor no acopla o la pista no señala su envío');
}

// ---------- Ruidos y acople ----------
for (const kind in M.NOISE) {
  // Al mover el filtro el ruido baja siempre, poco a poco
  const high = kind === 'soplido', list = high ? [...M.LPF].reverse() : M.HPF;
  for (const slope of [12, 24]) list.reduce((was, f) => {
    const now = M.cutBy({ hpf: high ? 0 : f, lpf: high ? f : 0, slope }, kind);
    if (now <= was) bad(`${kind}: el filtro a ${f} Hz no quita más que el anterior`);
    return now;
  }, 0);
}
{
  const s = M.wired(), look = () => M.evaluate(s).howl;
  s.ch.ch1.send = 10;
  const at = look();
  if (!at) bad('con el envío al máximo tiene que acoplar');
  s.ch.ch1.eq = [{ f: at, g: -6, q: 6 }];
  if (look()) bad('un corte estrecho donde pita tiene que quitar el acople');
  s.ch.ch1.eq = [{ f: at * 2, g: -6, q: 6 }];
  if (!look()) bad('un corte en otra frecuencia no debe quitar el acople');
  s.ch.ch1.eq = [{ f: at, g: -9, q: 6 }]; s.ch.ch1.gain = 8;
  if (!look() || look() === at) bad('si se sube mucho más, tiene que pitar en la segunda frecuencia');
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

// El registro y el informe
const Pr = require('../isde/assets/banco/progreso.js');
const T = Pr.tally();
Pr.add(T, 'canal'); Pr.add(T, 'canal', 'mal'); Pr.add(T, 'canal', 'mal'); Pr.add(T, 'orden'); Pr.add(T, '');
if (Pr.mistakes(T) !== 2 || T.skills.canal.ok !== 1 || T.skills.canal.why.length !== 1) bad('el registro no cuenta bien');
const html = Pr.report(T, { skills: { canal: [0, 3] } });
for (const x of ['3 cosas', '2 veces', '1 de 1', Pr.SKILLS.canal[1]]) if (!html.includes(x)) bad('al informe le falta: ' + x);
if (/undefined|NaN/.test(html + Pr.report(Pr.tally()))) bad('el informe tiene huecos');
// La evolución: lo guardado antes de llevar la cuenta vale como un intento
{
  const L = M.LEVELS, one = (mal, pistas = 0) => ({ skills: { canal: [1, mal] }, pistas });
  const old = { veces: 3, ...one(4) }, again = { veces: 2, ...one(1), ultimos: [one(4), one(1)] };
  if (Pr.tries(old).length !== 1 || Pr.trend({ [L[0].id]: old }, L, 'canal')) bad('con un solo intento no hay evolución');
  if (!Pr.trend({ [L[0].id]: again }, L, 'canal').includes('Va a mejor: en los niveles repetidos, 4 fallos al principio y 1')) bad('la evolución no se cuenta bien');
  if (Pr.advise({}, L)) bad('sin datos no hay nada que proponer');
  if (Pr.advise({ [L[0].id]: one(1), [L[2].id]: one(3) }, L).level !== 2) bad('hay que proponer el nivel con más fallos');
  if (Pr.advise({ [L[0].id]: one(0) }, L).level !== 1) bad('sin fallos, toca el siguiente nivel');
  const all = Object.fromEntries(L.map(l => [l.id, one(0)]));
  if (Pr.advise(all, L)) bad('con todo perfecto no hay nada que repetir');
  all[L[5].id] = one(0, 2);
  if (Pr.advise(all, L).level !== 5) bad('hay que proponer el nivel con más pistas');
}
const off = M.blank();
if (!M.wrongOrder(off, 'amp')) bad('encender la etapa antes que la mesa debe contar');
if (M.wrongOrder(off, 'desk')) bad('encender la mesa la primera está bien');
if (!M.wrongOrder(M.wired(), 'desk')) bad('apagar la mesa antes que la etapa debe contar');

console.log(fail ? fail + ' fallos' : 'todo bien', M.LEVELS.length, 'niveles,', CASES.length, 'casos,', clues, 'pistas');
process.exitCode = fail ? 1 : 0;
