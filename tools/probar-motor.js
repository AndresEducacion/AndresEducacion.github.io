// Comprueba el simulador de Unity de DEIM sin navegador: el C#, las reglas de Unity, las coordenadas y los capítulos.
//   node tools/probar-motor.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '../deim/assets/motor/');
const CS = require(dir + 'csharp.js'), U = require(dir + 'unity.js');
let bien = 0; const mal = [];
const ok = (c, t) => { if (c) bien++; else mal.push(t); };
const igual = (a, b, t) => ok(Object.is(a, b) || a === b, `${t}: esperaba ${JSON.stringify(b)} y sale ${JSON.stringify(a)}`);
const cerca = (a, b, t, d = 1e-3) => ok(Math.abs(a - b) <= d, `${t}: esperaba ${b} y sale ${a}`);

// ---------- C# ----------
const clase = (start, update = '', campos = '') => `using UnityEngine;\npublic class P : MonoBehaviour\n{\n${campos}\nvoid Start()\n{\n${start}\n}\nvoid Update()\n{\n${update}\n}\n}`;
const pro = src => { const p = U.proyectoNuevo(); p.archivos['P.cs'] = src; p.objetos[3].comp.push({ script: 'P', on: true, val: {} }); return p; };
const corre = (src, op) => U.simula(pro(src), op);
const dice = (start, campos) => { const r = corre(clase(start, '', campos), { seg: 0 }); return r.ok ? r.logs.map(l => l.txt).join('|') : 'ERROR ' + r.errores.map(e => e.code + ' ' + e.msg).join(); };
const log = (e, sale, campos) => igual(dice(`Debug.Log(${e});`, campos), sale, e);
log('7 / 2', '3'); log('7f / 2', '3.5'); log('-7 / 2', '-3'); log('7 % 3', '1'); log('0.1f + 0.2f', '0.3'); log('1 + 2 + "a" + 1 + 2', '3a12');
log('true && !false', 'True'); log('"v: " + 2.5f', 'v: 2.5'); log('new Vector3(1, 2.5f, 0)', '(1.00, 2.50, 0.00)'); log('(int)3.9f', '3'); log('5 > 3 ? "sí" : "no"', 'sí');
log('Mathf.Max(2, 7)', '7'); log('Mathf.Clamp(9f, 0f, 6f)', '6'); log('Vector3.Distance(Vector3.zero, new Vector3(3f, 4f, 0f))', '5'); log('Mathf.RoundToInt(2.6f)', '3');
log('Vector3.up * 2f + Vector3.right', '(1.00, 2.00, 0.00)'); log('gameObject.name', 'Cube'); log('n.Length + n[2]', '6', 'int[] n = { 1, 2, 3 };'); log('1.0f', '1'); log('"a" == "a"', 'True');
log('Color.red', 'RGBA(1.000, 0.000, 0.000, 1.000)'); log('10 - 2 - 3', '5'); log('2 + 3 * 4', '14'); log('GameObject.Find("Nadie") == null', 'True');
igual(dice('int s = 0; for (int i = 0; i < 5; i++) { if (i == 3) continue; s += i; } Debug.Log(s);'), '7', 'for y continue');
igual(dice('int n = 0; while (true) { n++; if (n > 9) break; } Debug.Log(n);'), '10', 'while y break');
igual(dice('string[] f = { "a", "b" }; foreach (string x in f) { Debug.Log(x); }'), 'a|b', 'foreach');
igual(dice('int x = 5; int y = x++; Debug.Log(x + " " + y);'), '6 5', '++ después');
igual(dice('Vector3 p = transform.position; p.x = 4f; transform.position = p; Debug.Log(transform.position.x);'), '4', 'cambiar una copia y devolverla');
igual(dice('int a; if (true) { a = 2; } a = 3; Debug.Log(a);'), '3', 'local que se asigna después');
igual(dice('float f = 3; int[] v = new int[3]; v[1] = 4; Debug.Log(f / 2 + v[1]);'), '5.5', 'int a float y new int[]');
igual(corre(clase('Debug.Log(Doble(4)); Di("x");', '', 'int Doble(int n) { return n * 2; } void Di(string t) { Debug.Log(t + t); }'), { seg: 0 }).dichos.join(), '8,xx', 'funciones propias');

// Errores: código y línea (Start empieza en la 7)
const error = (start, code, linea = 7, campos = '') => { const r = CS.compila(clase(start, '', campos), U.api, 'P.cs'), e = r.errores[0] || {}; igual(`${e.code}:${e.line}`, `${code}:${linea}`, `error en «${start || campos}»`); ok(r.ok || (e.es && e.es.length > 15), `sin explicación: ${start}`); return r; };
error('Debug.Log("a")', 'CS1002'); error('int a = 1\nint b = 2;', 'CS1002'); error('float v = 2.5;', 'CS0664'); error('Debug.Log(hola);', 'CS0103'); error('int n = "a";', 'CS0029'); error('int n = 2.5f;', 'CS0266');
error('transform.position.x = 3f;', 'CS1612'); error('debug.Log("a");', 'CS0103'); error('Debug.log("a");', 'CS0117'); error('Transform.position = Vector3.zero;', 'CS0120'); error('int v = 1; if (v = 1) { }', 'CS0029');
error('Float a = 1f;', 'CS0246'); error('let a = 1;', 'CS0246'); error('Debug.Log("a);', 'CS1010'); error('new Vector3(0.5, 0, 0);', 'CS1503'); error('Vector3 v = new Vector3(0,5f, 0,5f);', 'CS1729'); error('transform.position = Vector3(1f, 0f, 0f);', 'CS1955');
error('int a = 1; int a = 2;', 'CS0128'); error('int a; Debug.Log(a);', 'CS0165'); error('transform.Translate(1f);', 'CS1503'); error('if (3) { }', 'CS0029'); error('Vector3 v = "a" * 2;', 'CS0019'); error('5;', 'CS0201'); error('Debug.Log("a";', 'CS1026');
error('Rigidbody r;', 'AÚN NO'); error('Destroy(gameObject);', 'AÚN NO'); error('if (Input.GetKey(KeyCode.space)) { }', 'CS0117'); error('GetComponent().material.color = Color.red;', 'CS0411'); error('Time.deltaTime = 3f;', 'CS0200'); error('if (1 === 1) { }', 'CS1525');
error('', 'CS0161', 4, 'int F() { }'); error('', 'CS1519', 4, 'transform.position = Vector3.zero;'); error('', 'CS0236', 4, 'Vector3 p = transform.position;'); error('', 'CS0102', 4, 'int a; int a;'); error('', 'CS0127', 4, 'void F() { return 3; }');
igual(CS.compila(clase('').slice(0, -1), U.api, 'P.cs').errores[0].code, 'CS1513', 'llave sin cerrar');
igual(CS.compila(clase('') + '}', U.api, 'P.cs').errores[0].code, 'CS1022', 'llave de más');
igual(CS.compila('public class P : MonoBehaviour { }', U.api, 'P.cs').errores[0].es.includes('using UnityEngine'), true, 'falta using');
ok(/velocidad/.test(CS.compila(clase('Debug.Log(velosidad);', '', 'float velocidad = 1f;'), U.api, 'P.cs').errores[0].es), 'sugiere el nombre parecido');
ok(CS.compila(clase('').replace('Update', 'update'), U.api, 'P.cs').avisos.length === 1, 'avisa de update en minúscula');

// Errores en marcha
const revienta = (src, op) => (corre(src, { seg: .1, ...op }).fallos[0] || {}).tipo;
igual(revienta(clase('while (true) { }')), 'BucleSinFin', 'bucle infinito'); igual(revienta(clase('int[] a = { 1 }; Debug.Log(a[1]);')), 'IndexOutOfRangeException', 'fuera del array');
igual(revienta(clase('F();', '', 'void F() { F(); }')), 'StackOverflowException', 'recursión'); igual(revienta(clase('Debug.Log(o.name);', '', 'public GameObject o;')), 'UnassignedReferenceException', 'sin asignar');
igual(revienta(clase('Debug.Log(o.name);', '', 'GameObject o;')), 'NullReferenceException', 'null'); igual(revienta(clase('int a = 0; Debug.Log(3 / a);')), 'DivideByZeroException', 'dividir entre 0');

// ---------- Coordenadas y giros de Unity ----------
const f = U.gira(U.euler(0, 90, 0), U.V(0, 0, 1)); cerca(f.x, 1, 'girar 90 en Y lleva el frente a la derecha'); cerca(f.z, 0, 'girar 90 en Y (z)');
const g = U.gira(U.euler(90, 0, 0), U.V(0, 0, 1)); cerca(g.y, -1, 'girar 90 en X lleva el frente hacia abajo');
const h = U.gira(U.euler(90, 90, 0), U.V(0, 1, 0)); cerca(h.x, 1, 'orden Z, X, Y');
for (const e of [[10, 20, 30], [-40, 170, 5], [80, -100, 60]]) { const r = U.aEuler(U.euler(...e)); e.forEach((v, i) => cerca(r['xyz'[i]], v, `ida y vuelta de Euler ${e}`, 1e-2)); }
const local = corre(clase('transform.rotation = Quaternion.Euler(0f, 90f, 0f); transform.Translate(0f, 0f, 2f);'), { seg: 0 }).fin('Cube'); cerca(local.x, 2, 'Translate va en los ejes del objeto');
const mundo = corre(clase('transform.Rotate(0f, 90f, 0f); transform.Translate(0f, 0f, 2f, Space.World);'), { seg: 0 }).fin('Cube'); cerca(mundo.z, 2, 'Space.World');
{ const p = pro(clase('transform.position = new Vector3(1f, 0f, 0f);')); p.objetos[3].padre = 3; p.objetos[2].pos = [5, 0, 0]; p.objetos[2].esc = [2, 1, 1]; const r = U.simula(p, { seg: 0 }); cerca(r.fin('Cube').x, 1, 'position es del mundo'); cerca(r.go('Cube').p.x, -2, 'la local cuenta desde el padre'); }

// ---------- Reglas de Unity ----------
const va = u => [30, 60, 144].map(fps => corre(clase('', u), { seg: 2, fps }).fin('Cube').x);
{ const a = va('transform.Translate(3f * Time.deltaTime, 0f, 0f);'), b = va('transform.Translate(0.02f, 0f, 0f);'); a.forEach(x => cerca(x, 6, 'con deltaTime recorre lo mismo', .01)); ok(b[2] > b[0] * 4, 'sin deltaTime depende de los fotogramas'); }
{ const p = pro(clase('', '', 'public float v = 3f; [SerializeField] private int n = 2; float oculta = 1f;')), m = new U.Motor(p), c = p.objetos[3].comp[0];
  igual(JSON.stringify(c.val), '{"v":3,"n":2}', 'variables del Inspector'); p.archivos['P.cs'] = p.archivos['P.cs'].replace('3f', '9f'); m.compila(); igual(c.val.v, 3, 'manda el Inspector'); m.reset(c); igual(c.val.v, 9, 'Reset vuelve al código');
  p.archivos['P.cs'] += '}'; ok(!m.compila() && !m.play(), 'con errores no hay Play'); igual(c.val.v, 9, 'un error no borra valores'); }
{ const p = pro(clase('Debug.Log("a");', 'transform.Translate(1f, 0f, 0f);')); p.objetos[3].comp[0].on = false; igual(U.simula(p).logs.length, 0, 'script sin marcar'); p.objetos[3].comp[0].on = true; p.objetos[3].activo = false; igual(U.simula(p).logs.length, 0, 'objeto desactivado');
  p.objetos[3].activo = true; const m = new U.Motor(p); m.play(); m.tick(0); m.tick(.1); m.stop(); igual(p.objetos[3].pos[0], 0, 'al parar vuelve a su sitio'); }
{ const src = clase('', 'if (Input.GetKeyDown(KeyCode.Space)) Debug.Log("d"); if (Input.GetKey(KeyCode.Space)) Debug.Log("k");'); const l = corre(src, { teclas: ['Space'] }).dichos; igual(l.filter(x => x === 'd').length, 1, 'GetKeyDown, una vez'); ok(l.filter(x => x === 'k').length > 50, 'GetKey, en cada fotograma'); }
cerca(corre(clase('', 'Debug.Log(Input.GetAxis("Horizontal"));'), { teclas: ['KeyA'] }).m.ejes.Horizontal, -1, 'GetAxis');
{ const v = new Set(), w = []; for (let i = 0; i < 40; i++) { const r = corre(clase('for (int i = 0; i < 200; i++) { Debug.Log(Random.Range(0, 3)); }'), { seg: 0 }); r.dichos.forEach(x => v.add(x)); if (i) break; } igual([...v].sort().join(), '0,1,2', 'Random.Range entre enteros no llega al máximo'); }
ok(U.valida(JSON.parse(JSON.stringify(pro(clase(''))))) && !U.valida({}) && !U.valida({ objetos: [{ id: 'x' }], archivos: {} }), 'validar al importar');

// ---------- Los scripts de los apuntes ----------
for (const a of ['Rotator.cs', 'hello.cs']) {
  const p = U.proyectoNuevo(), n = a.replace('.cs', ''); p.archivos[a] = fs.readFileSync(path.join(__dirname, '../deim/lessons/codes', a), 'utf8'); p.objetos[3].comp.push({ script: n, on: true, val: {} });
  const r = U.simula(p); ok(r.ok && !r.fallos.length, `${a}: ${JSON.stringify(r.errores)}`);
  if (a === 'hello.cs') igual(r.dichos.join(), 'Hola mundo desde Unity', a); else if (r.ok) cerca(r.fin('Cube').giro, 90, a, .1);
}

// ---------- Insertar código ----------
{ let s = U.PLANTILLA('P'); s = CS.inserta(s, { en: 'Update' }, ['int a = 1;']); s = CS.inserta(s, 'clase', ['public int v = 2;', '']); s = CS.inserta(s, 'final', ['int F()', '{', '    return v;', '}']); s = CS.inserta(s, { en: 'Start', al: 'principio' }, ['Debug.Log(F());']);
  igual(corre(s, { seg: 0 }).dichos.join(), '2', 'insertar'); igual(corre('using UnityEngine; public class P : MonoBehaviour { void Start() { Debug.Log(1); } }'.replace(/^.*$/, x => CS.inserta(x, { en: 'Start' }, ['Debug.Log(2);'])), { seg: 0 }).dichos.join(), '1,2', 'insertar en una línea'); }

// ---------- Capítulos, informes y cuaderno ----------
if (fs.existsSync(dir + 'capitulos.js')) require('./probar-motor-capitulos.js')({ U, CS, ok, igual, dir });

console.log(mal.length ? mal.map(m => '✗ ' + m).join('\n') : 'Todo bien');
console.log(`${bien} comprobaciones bien, ${mal.length} mal`);
process.exit(mal.length ? 1 : 0);
