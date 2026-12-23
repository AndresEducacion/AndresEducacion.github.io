// La parte de los capítulos de probar-motor.js: cada paso empieza sin hacer, se completa con su solución y deja el proyecto listo para el siguiente.
const fs = require('fs');
module.exports = ({ U, CS, ok, igual, dir }) => {
  const K = require(dir + 'capitulos.js'), N = fs.existsSync(dir + 'cuaderno.js') ? require(dir + 'cuaderno.js') : null;
  const G = fs.existsSync(dir + 'guion.js') ? require(dir + 'guion.js') : null;
  const mal = l => l.filter(x => !x.ok).map(x => `${x.t} → ${x.mal}${x.e ? ' ' + x.e.stack : ''}`).join(' / ');
  const p = U.proyectoNuevo();
  let pasos = 0;
  K.CAPITULOS.forEach((c, i) => c.pasos.forEach((s, j) => {
    const n = `${i + 1}.${j + 1}`, ui = {};
    pasos++;
    if (s.antes) s.antes(p);
    const c0 = K.contexto(p, ui), r0 = K.revisa(s, c0);
    ok(!K.cumple(r0), `${n} sale ya hecho`);
    r0.forEach(x => ok(x.ok || (x.mal && !/undefined|NaN/.test(x.mal)), `${n}: mensaje raro «${x.t}» → «${x.mal}»`));
    ok(!r0.some(x => x.e) || !c0.m.ok, `${n}: la comprobación falla antes de resolverlo: ${mal(r0)}`);
    try { s.resuelve(p, ui); } catch (e) { ok(false, `${n}: ${e.message}`); return; }
    const c1 = K.contexto(p, ui), r = K.revisa(s, c1);
    ok(K.cumple(r), `${n} no se completa con su solución: ${mal(r)} ${JSON.stringify(c1.m.errores.map(e => e.msg))}`);
    const pq = typeof s.porque === 'function' ? s.porque(c1) : s.porque;
    ok(pq && !/undefined|NaN/.test(pq), `${n}: sin explicación`);
    ok(s.que && s.tarea && s.mira && s.pistas.length === 2, `${n}: le falta algo`);
    ok(s.que.length < 210 && s.tarea.length < 210 && pq.length < 330, `${n}: texto largo (${s.que.length}, ${s.tarea.length}, ${pq.length})`);
    (s.notas || []).forEach(x => ok(!N || N.NOTAS[x], `${n}: no existe la nota ${x}`));
  }));
  const f = U.simula(p, { seg: 2 });
  ok(f.ok && !f.fallos.length, 'el juego terminado no da errores');
  K.CAPITULOS.forEach((c, i) => { const e = K.ejemplo(i, 0); ok(new U.Motor(e).ok, `ejemplo del capítulo ${i + 1}`); ok(JSON.stringify(U.valida(U.clona(e))) === JSON.stringify(e), `el ejemplo ${i + 1} no pierde nada al guardarlo y abrirlo`); ok(c.llevas.length && c.piensa && c.seccion, `capítulo ${i + 1}: cierre`); });
  K.INFORMES.forEach(s => {
    const q = s.proyecto(), ui = {}, r0 = K.revisa(s, K.contexto(q, ui));
    ok(!K.cumple(r0), `informe ${s.id} sale ya hecho`);
    s.resuelve(q, ui);
    const r = K.revisa(s, K.contexto(q, ui));
    ok(K.cumple(r), `informe ${s.id} no se resuelve: ${mal(r)}`);
    ok(!N || N.NOTAS[s.nota], `informe ${s.id}: no existe la nota ${s.nota}`);
  });
  K.EJEMPLOS.forEach(e => { const x = U.simula(e.proyecto(), { seg: 1.5 }); ok(x.ok && !x.fallos.length, `ejemplo ${e.id}: ${JSON.stringify(x.errores)} ${JSON.stringify(x.fallos)}`); });
  if (N) {
    for (const [id, n] of Object.entries(N.NOTAS)) {
      ok(n.t && n.g && n.que, `nota ${id}: incompleta`);
      (n.ver || []).forEach(v => ok(N.NOTAS[v], `nota ${id}: enlaza con ${v}, que no existe`));
      ok(K.CAPITULOS.some(c => c.pasos.some(s => (s.notas || []).includes(id))) || n.suelta, `nota ${id}: ningún paso la escribe`);
      if (n.apuntes) { const [l, s] = n.apuntes, h = fs.readFileSync(dir + `../../lessons/${l}.html`, 'utf8'); ok(h.includes(`id="${s}"`), `nota ${id}: no existe ${l}#${s}`); }
      if (n.prueba) { const e = CS.compila(n.prueba, U.api, 'Prueba.cs'); ok(e.ok, `nota ${id}: el ejemplo no compila: ${JSON.stringify(e.errores)}`); }
      // Los ejemplos tienen que ser C# correcto: se prueban dentro de Start, con lo que suelen dar por hecho
      if (n.ej && !n.libre) {
        const previo = 'GameObject moneda = null; Transform objetivo = null; float velocidad = 1f; int vidas = 3; int puntos = 0; Transform[] cubos = null; GameObject[] monedas = null; bool ganado = false; bool Cerca(Transform t) { return true; }';
        const src = `using UnityEngine;\npublic class Prueba : MonoBehaviour\n{\n${previo}\nvoid Start()\n{\n${n.ej}\n}\n}`, e = CS.compila(src, U.api, 'Prueba.cs');
        ok(e.ok, `nota ${id}: el ejemplo no compila: ${e.errores.map(x => `${x.line}: ${x.msg}`).join()}`);
      }
    }
    for (const [w, x] of Object.entries(N.PALABRAS)) ok(x.que && (!x.nota || N.NOTAS[x.nota]), `palabra ${w}`);
    K.CAPITULOS.forEach((c, i) => { const [l, s] = c.seccion, h = fs.readFileSync(dir + `../../lessons/${l}.html`, 'utf8'); ok(h.includes(`id="${s}"`), `capítulo ${i + 1}: no existe ${l}#${s}`); });
    const src = fs.readFileSync(dir + 'csharp.js', 'utf8') + fs.readFileSync(dir + 'unity.js', 'utf8');
    for (const m of src.matchAll(/nota: '(\w+)'/g)) ok(N.NOTAS[m[1]], `un error enlaza con la nota ${m[1]}, que no existe`);
  }
  if (G) for (const [k, l] of Object.entries(G.GUION)) l.forEach(t => ok(typeof t === 'string' && t.length < 150, `guion ${k}: frase larga (${t.length})`));
  console.log(`${pasos} pasos en ${K.CAPITULOS.length} capítulos y ${K.INFORMES.length} informes`);
};
