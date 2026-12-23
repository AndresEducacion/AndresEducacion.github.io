// Un C# pequeño para el simulador: lee el código, comprueba los tipos como el compilador de verdad y lo ejecuta.
// No toca la página ni Three.js, así que se puede probar con node (tools/probar-motor.js).
//
//   CSharp.compila(codigo, api, archivo) → { ok, errores, avisos, clase }
//     errores  [{ code, msg, line, col, len, es, nota }]   msg es el texto de Unity (en inglés); es, la explicación
//     clase    { nombre, campos, metodos }                 campos con su tipo y su valor inicial
//   CSharp.inserta(codigo, dónde, líneas)                  añade líneas a un método o a la clase, sin tocar lo demás
//
// El código se convierte en funciones de JavaScript encadenadas (sin eval). `api` describe los tipos de Unity (unity.js).
(root => {
  const PRIM = ['int', 'float', 'double', 'bool', 'string'];
  const NUM = ['int', 'float', 'double'];
  const RESERVADAS = new Set(['if', 'else', 'for', 'foreach', 'while', 'do', 'return', 'break', 'continue', 'new', 'class', 'using', 'public', 'private',
    'protected', 'static', 'const', 'true', 'false', 'null', 'this', 'void', 'in', 'switch', 'case', 'default', 'enum', 'struct', 'namespace', 'try', 'catch', 'throw', 'readonly', 'override', 'virtual', 'base']);
  const AUN_PALABRA = { switch: 'switch', do: 'do … while', try: 'try / catch', throw: 'throw', enum: 'enum', struct: 'struct', namespace: 'namespace' };
  const fr = Math.fround;

  class Fallo extends Error { constructor(e) { super(e.msg); Object.assign(this, e); } }
  const fallo = (code, msg, t, es, extra) => new Fallo({ code, msg, line: t.line, col: t.col, len: Math.max(1, t.len || 1), es, ...extra });
  const aun = (que, t) => fallo('AÚN NO', `${que}: not available in this simulator yet`, t, `«${que}» existe en Unity, pero este simulador todavía no lo tiene. No está mal escrito: aquí hay que hacerlo de otra manera.`);

  // ---------- Lector: del texto a las piezas ----------
  function lee(src) {
    const out = [];
    let i = 0, line = 1, ini = 0;
    const OPS = ['<<=', '>>=', '===', '!==', '&&', '||', '==', '!=', '<=', '>=', '++', '--', '+=', '-=', '*=', '/=', '%=', '=>', '??', '?.'];
    while (i < src.length) {
      const c = src[i];
      if (c === '\n') { i++; line++; ini = i; continue; }
      if (/\s/.test(c) || c === '\ufeff') { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') {
        const t = { line, col: i - ini + 1, len: 2 };
        const f = src.indexOf('*/', i + 2);
        if (f < 0) throw fallo('CS1035', "End-of-file found, '*/' expected", t, 'Este comentario se abre con /* y no se cierra. Añade */ donde termine.');
        for (; i < f + 2; i++) if (src[i] === '\n') { line++; ini = i + 1; }
        continue;
      }
      const t = { i, line, col: i - ini + 1 };
      const pon = (k, v, n, mas) => { Object.assign(t, { k, v, len: n, fin: i + n }, mas); out.push(t); i += n; };
      let m;
      if ((m = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(src.slice(i, i + 80)))) { pon('id', m[0], m[0].length); continue; }
      if ((m = /^(\d+\.\d+|\.\d+|\d+)([fFdDmM])?/.exec(src.slice(i, i + 40)))) {
        const s = (m[2] || '').toLowerCase();
        const nt = s === 'f' ? 'float' : s === 'd' || m[1].includes('.') ? 'double' : 'int';
        pon('num', nt === 'float' ? fr(+m[1]) : +m[1], m[0].length, { nt, raw: m[0] });
        continue;
      }
      if (c === '$' && src[i + 1] === '"') throw aun('$"texto {variable}"', { ...t, len: 2 });
      if (c === '"') {
        let j = i + 1, v = '';
        while (j < src.length && src[j] !== '"' && src[j] !== '\n') {
          if (src[j] === '\\') { j++; v += ({ n: '\n', t: '\t' })[src[j]] ?? src[j]; } else v += src[j];
          j++;
        }
        if (src[j] !== '"') throw fallo('CS1010', 'Newline in constant', { ...t, len: j - i }, 'Este texto se abre con comillas y no se cierra. Pon otras comillas (") donde termine.', { nota: 'string' });
        pon('str', v, j + 1 - i);
        continue;
      }
      if ("'“”‘’`".includes(c)) throw fallo('CS1056', `Unexpected character '${c}'`, { ...t, len: 1 }, 'En C#, los textos van entre comillas dobles y rectas: "así".', { nota: 'string' });
      const op = OPS.find(o => src.startsWith(o, i));
      if (op === '===' || op === '!==') throw fallo('CS1525', `Invalid expression term '='`, { ...t, len: 3 }, `En C# se compara con ${op.slice(0, 2)}, sin el tercer signo. Los tres son de JavaScript.`, { nota: 'comparar' });
      if (op) { pon('op', op, op.length); continue; }
      if ('+-*/%=<>!(){}[];:,.?&|^~'.includes(c)) { pon('op', c, 1); continue; }
      throw fallo('CS1056', `Unexpected character '${c}'`, { ...t, len: 1 }, `El signo «${c}» no se usa en C#. Bórralo o cámbialo.`);
    }
    out.push({ k: 'eof', v: '', i: src.length, fin: src.length, line, col: Math.max(1, src.length - ini + 1), len: 1 });
    return out;
  }

  // ---------- Análisis: de las piezas al árbol ----------
  function analiza(toks) {
    let p = 0;
    const t = () => toks[p], es = (v, d = 0) => toks[p + d] && toks[p + d].v === v && toks[p + d].k !== 'str';
    const prev = () => toks[p - 1] || toks[0];
    const finDe = k => ({ line: k.line, col: k.col + k.len, len: 1 });
    const come = v => es(v) ? toks[p++] : null;
    const pide = (v, code, msg, exp) => come(v) || (() => { throw fallo(code, msg, finDe(prev()), exp); })();
    const puntoYComa = () => pide(';', 'CS1002', '; expected', 'Falta un punto y coma (;) al final de esta instrucción. En C#, cada orden termina con uno.');
    const cierraPar = () => pide(')', 'CS1026', ') expected', 'Falta cerrar un paréntesis. Cuenta los que abres y los que cierras en esta línea.');
    const nombre = () => {
      if (t().k !== 'id') throw fallo('CS1001', 'Identifier expected', t(), 'Aquí hace falta un nombre: sin espacios y sin empezar por un número.');
      if (RESERVADAS.has(t().v)) throw fallo('CS1001', 'Identifier expected', t(), `«${t().v}» es una palabra de C# y no se puede usar como nombre. Elige otro.`);
      return toks[p++];
    };
    // Índice después de un tipo que empiece en i, o -1
    const saltaTipo = i => {
      const id = toks[i];
      if (!id || id.k !== 'id' || (RESERVADAS.has(id.v) && id.v !== 'void')) return -1;
      i++;
      while (toks[i].v === '.' && toks[i + 1].k === 'id') i += 2;
      if (toks[i].v === '<') { let j = saltaTipo(i + 1); while (j > 0 && toks[j].v === ',') j = saltaTipo(j + 1); if (j < 0 || toks[j].v !== '>') return -1; i = j + 1; }
      while (toks[i].v === '[' && toks[i + 1].v === ']') i += 2;
      return i;
    };
    const tipo = () => {
      const ini = p, f = saltaTipo(p);
      if (f < 0) throw fallo('CS1031', 'Type expected', t(), 'Aquí hace falta un tipo, como int, float, bool o string.');
      p = f;
      return { v: toks.slice(ini, f).map(x => x.v).join(''), tok: toks[ini] };
    };

    // --- Expresiones ---
    const BIN = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
    const expr = () => {
      const a = ternario();
      const o = t();
      if (o.k === 'op' && ['=', '+=', '-=', '*=', '/=', '%='].includes(o.v)) { p++; return { n: 'asigna', op: o.v, a, b: expr(), tok: o }; }
      return a;
    };
    const ternario = () => {
      const c = binaria(0);
      if (!es('?')) return c;
      const tok = toks[p++], a = expr();
      pide(':', 'CS1003', "Syntax error, ':' expected", 'A esta condición abreviada le falta la segunda parte: condición ? si : no.');
      return { n: 'tern', c, a, b: expr(), tok };
    };
    const binaria = nivel => {
      if (nivel === BIN.length) return unaria();
      let a = binaria(nivel + 1);
      while (t().k === 'op' && BIN[nivel].includes(t().v)) { const tok = toks[p++]; a = { n: 'bin', op: tok.v, a, b: binaria(nivel + 1), tok }; }
      return a;
    };
    const unaria = () => {
      const o = t();
      if (o.k === 'op' && ['!', '-', '+'].includes(o.v)) { p++; return { n: 'un', op: o.v, a: unaria(), tok: o }; }
      if (o.k === 'op' && ['++', '--'].includes(o.v)) { p++; return { n: 'inc', op: o.v, antes: true, a: unaria(), tok: o }; }
      if (es('(') && NUM.includes(toks[p + 1].v) && es(')', 2)) { p += 3; return { n: 'cast', t: toks[p - 2].v, a: unaria(), tok: o }; }
      return sufijo(primaria());
    };
    const args = () => {
      const l = [];
      if (!es(')')) do {
        if (es('ref') || es('out')) throw aun(t().v, t());
        l.push(expr());
      } while (come(','));
      cierraPar();
      return l;
    };
    const lista = () => { const l = []; while (!es('}')) { l.push(expr()); if (!come(',')) break; } pide('}', 'CS1513', '} expected', 'Falta la llave } que cierra esta lista de valores.'); return l; };
    const generico = n => {   // GetComponent<Renderer>()
      if (!es('<')) return n;
      const f = saltaTipo(p + 1);
      if (f > 0 && toks[f].v === '>' && toks[f + 1].v === '(') { p++; n.targ = tipo(); p++; }
      return n;
    };
    const sufijo = a => {
      for (;;) {
        const o = t();
        if (o.k !== 'op') return a;
        if (o.v === '.') {
          p++;
          if (t().k !== 'id') throw fallo('CS1001', 'Identifier expected', finDe(o), 'Después del punto falta el nombre de lo que quieres usar.');
          const m = toks[p++];
          a = generico({ n: 'miembro', a, v: m.v, tok: m });
        } else if (o.v === '(') { p++; a = { n: 'llama', f: a, args: args(), tok: a.tok }; }
        else if (o.v === '[') { p++; const i = expr(); pide(']', 'CS1003', "Syntax error, ']' expected", 'Falta cerrar el corchete ].'); a = { n: 'indice', a, i, tok: o }; }
        else if (o.v === '++' || o.v === '--') { p++; a = { n: 'inc', op: o.v, a, tok: o }; }
        else if (o.v === '?.' || o.v === '??') throw aun(o.v, o);
        else return a;
      }
    };
    const primaria = () => {
      const o = t();
      if (o.k === 'num') { p++; return { n: 'num', v: o.v, t: o.nt, tok: o }; }
      if (o.k === 'str') { p++; return { n: 'str', v: o.v, tok: o }; }
      if (es('(')) { p++; const a = expr(); cierraPar(); return { n: 'par', a, tok: o }; }
      if (es('{')) { p++; return { n: 'lista', l: lista(), tok: o }; }
      if (o.k === 'id') {
        if (o.v === 'true' || o.v === 'false') { p++; return { n: 'bool', v: o.v === 'true', tok: o }; }
        if (o.v === 'null') { p++; return { n: 'null', tok: o }; }
        if (o.v === 'this') { p++; return { n: 'this', tok: o }; }
        if (o.v === 'new') {
          p++;
          if (t().k !== 'id') throw aun('new sin tipo', o);
          const base = toks[p], f = saltaTipo(p);
          if (f > 0 && toks[f].v === '[') { const ti = tipo(); p++; const n = expr(); pide(']', 'CS1003', "Syntax error, ']' expected", 'Falta cerrar el corchete ].'); return { n: 'nuevoArray', t: ti, tam: n, tok: base }; }
          const ti = tipo();
          if (ti.v.endsWith('[]')) { pide('{', 'CS1514', '{ expected', 'Después de new tipo[] van los valores entre llaves.'); return { n: 'lista', t: ti, l: lista(), tok: base }; }
          pide('(', 'CS1526', 'A new expression requires (), [], or {} after type', `Después de new ${ti.v} van unos paréntesis con sus valores.`);
          return { n: 'nuevo', t: ti, args: args(), tok: base };
        }
        if (!RESERVADAS.has(o.v)) { p++; return generico({ n: 'id', v: o.v, tok: o }); }
      }
      if (o.k === 'eof') throw fallo('CS1733', 'Expected expression', finDe(prev()), 'El código se acaba a medias: falta escribir algo aquí.');
      throw fallo('CS1525', `Invalid expression term '${o.v}'`, o, o.v === ')' || o.v === ';' || o.v === ',' ? `Aquí falta un valor antes de «${o.v}».` : `No esperaba «${o.v}» en este sitio. Mira si sobra, o si falta algo justo antes.`);
    };

    // --- Instrucciones ---
    const bloque = () => {
      const tok = pide('{', 'CS1514', '{ expected', 'Aquí falta una llave { para abrir el bloque.');
      const l = [];
      while (!es('}')) {
        if (t().k === 'eof') throw fallo('CS1513', '} expected', finDe(prev()), `Falta una llave } por cerrar. Se abrió en la línea ${tok.line}.`);
        l.push(instr());
      }
      p++;
      return { n: 'bloque', l, tok, fin: prev() };
    };
    const declara = () => {
      const ti = tipo(), vars = [];
      do { const id = nombre(); vars.push({ id, ini: come('=') ? expr() : null }); } while (come(','));
      return { n: 'decl', t: ti, vars, tok: ti.tok };
    };
    const esDecl = () => { const f = saltaTipo(p); return f > 0 && toks[f].k === 'id' && !RESERVADAS.has(toks[f].v); };
    const simple = () => {
      if (esDecl()) return declara();
      const e = expr();
      if (!['asigna', 'inc', 'llama', 'nuevo'].includes(e.n)) throw fallo('CS0201', 'Only assignment, call, increment, decrement, await, and new object expressions can be used as a statement', e.tok, 'Esta línea no hace nada por sí sola: falta un = para guardar algo, o unos paréntesis para llamar a una función.');
      return { n: 'expr', e, tok: e.tok };
    };
    const cond = () => { pide('(', 'CS1003', "Syntax error, '(' expected", 'La condición va entre paréntesis.'); const e = expr(); cierraPar(); return e; };
    const instr = () => {
      const o = t();
      if (es('{')) return bloque();
      if (come(';')) return { n: 'bloque', l: [], tok: o };
      if (o.k === 'id') switch (o.v) {
        case 'if': {
          p++; const c = cond();
          if (es(';')) throw fallo('CS0642', 'Possible mistaken empty statement', t(), 'Sobra el punto y coma después del if: así la condición no controla nada.', { nota: 'if' });
          const a = instr();
          return { n: 'if', c, a, b: come('else') ? instr() : null, tok: o };
        }
        case 'else': throw fallo('CS1525', "Invalid expression term 'else'", o, 'Este else no tiene un if justo antes. Mira si sobra una llave } o un punto y coma.', { nota: 'if' });
        case 'while': { p++; const c = cond(); return { n: 'while', c, a: instr(), tok: o }; }
        case 'for': {
          p++; pide('(', 'CS1003', "Syntax error, '(' expected", 'Después de for van unos paréntesis con sus tres partes.');
          const i = es(';') ? null : simple(); puntoYComa();
          const c = es(';') ? null : expr(); puntoYComa();
          const s = es(')') ? null : simple(); cierraPar();
          return { n: 'for', i, c, s, a: instr(), tok: o };
        }
        case 'foreach': {
          p++; pide('(', 'CS1003', "Syntax error, '(' expected", 'Después de foreach van unos paréntesis.');
          const ti = tipo(), id = nombre();
          pide('in', 'CS1515', "'in' expected", 'Entre la variable y la lista va la palabra in: foreach (tipo cosa in lista).');
          const l = expr(); cierraPar();
          return { n: 'foreach', t: ti, id, l, a: instr(), tok: o };
        }
        case 'return': { p++; const e = es(';') ? null : expr(); puntoYComa(); return { n: 'return', e, tok: o }; }
        case 'break': case 'continue': p++; puntoYComa(); return { n: o.v, tok: o };
        case 'const': { p++; const d = declara(); puntoYComa(); return d; }
        case 'public': case 'private': throw fallo('CS0106', `The modifier '${o.v}' is not valid for this item`, o, `«${o.v}» solo se usa fuera de las funciones, en las variables de la clase. Aquí dentro, quítalo.`, { nota: 'public' });
        default: if (AUN_PALABRA[o.v]) throw aun(AUN_PALABRA[o.v], o);
      }
      const s = simple();
      puntoYComa();
      return s;
    };

    // --- La clase ---
    const usings = [];
    while (es('using')) { p++; const ini = p; while (t().k === 'id' || es('.')) p++; usings.push(toks.slice(ini, p).map(x => x.v).join('')); puntoYComa(); }
    const atributos = () => { const l = []; while (es('[')) { p++; while (!es(']') && t().k !== 'eof') { if (t().k === 'id') l.push(t().v); p++; } p++; } return l; };
    atributos();
    const mods = [];
    while (['public', 'private', 'static', 'abstract', 'partial', 'sealed'].includes(t().v)) mods.push(toks[p++].v);
    if (!es('class')) {
      if (t().k === 'eof') throw fallo('CS1513', 'No class found', t(), 'El archivo está vacío. Un script necesita su clase: public class Nombre : MonoBehaviour { }', { nota: 'script' });
      if (AUN_PALABRA[t().v]) throw aun(AUN_PALABRA[t().v], t());
      throw fallo('CS0116', 'A namespace cannot directly contain members such as fields, methods or statements', t(), 'Esto está fuera de la clase. Todo tu código va dentro de las llaves de public class … { }.', { nota: 'script' });
    }
    p++;
    const cls = nombre();
    let base = null;
    if (come(':')) base = tipo();
    const abre = pide('{', 'CS1514', '{ expected', 'Después del nombre de la clase falta abrir la llave {.');
    const campos = [], metodos = [];
    while (!es('}')) {
      if (t().k === 'eof') throw fallo('CS1513', '} expected', finDe(prev()), 'Falta una llave } por cerrar. Cada { necesita su }: mira la sangría para ver cuál se ha quedado abierta.', { nota: 'llaves' });
      const atr = atributos(), ms = [];
      while (['public', 'private', 'protected', 'static', 'const', 'readonly', 'override', 'virtual'].includes(t().v)) ms.push(toks[p++].v);
      if (AUN_PALABRA[t().v]) throw aun(AUN_PALABRA[t().v], t());
      if (es('class')) throw aun('Una clase dentro de otra', t());
      const f = saltaTipo(p);
      if (f < 0 || toks[f].k !== 'id' || RESERVADAS.has(toks[f].v)) {
        const o = t();
        if (['if', 'for', 'while', 'foreach', 'return'].includes(o.v) || o.k === 'id') throw fallo('CS1519', `Invalid token '${(toks[p + 1] || o).v}' in class, record, struct, or interface member declaration`, o, 'Esta instrucción está dentro de la clase, pero fuera de una función. Muévela dentro de Start o de Update, entre sus llaves.', { nota: 'llaves' });
        throw fallo('CS1519', `Invalid token '${o.v}' in class, record, struct, or interface member declaration`, o, `No esperaba «${o.v}» aquí. Suele pasar cuando sobra o falta una llave un poco más arriba.`, { nota: 'llaves' });
      }
      const ti = tipo(), id = nombre();
      if (es('(')) {
        p++;
        const ps = [];
        if (!es(')')) do { const pt = tipo(); ps.push({ t: pt, id: nombre() }); } while (come(','));
        cierraPar();
        metodos.push({ t: ti, id, ps, ms, cuerpo: bloque() });
      } else {
        if (es('{') || es('=>')) throw aun('Una propiedad propia', t());
        let n = id;
        for (;;) {
          campos.push({ t: ti, id: n, ms, atr, ini: come('=') ? expr() : null });
          if (!come(',')) break;
          n = nombre();
        }
        puntoYComa();
      }
    }
    p++;
    if (es('}')) throw fallo('CS1022', 'Type or namespace definition, or end-of-file expected', t(), 'Aquí sobra una llave }: la clase ya estaba cerrada.', { nota: 'llaves' });
    if (t().k !== 'eof') {
      if (es('class') || es('class', 1)) throw aun('Más de una clase en el mismo archivo', t());
      throw fallo('CS0116', 'A namespace cannot directly contain members such as fields, methods or statements', t(), 'Esto se ha quedado fuera de la clase. Puede que haya una llave } de más un poco antes.', { nota: 'llaves' });
    }
    return { cls, base, campos, metodos, usings, abre, cierra: prev() };
  }

  // ---------- «¿Querías decir…?» ----------
  function parecido(v, l) {
    const d = (a, b) => {
      const f = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) { let ant = f[0]; f[0] = i; for (let j = 1; j <= b.length; j++) { const x = f[j]; f[j] = Math.min(f[j] + 1, f[j - 1] + 1, ant + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = x; } }
      return f[b.length];
    };
    let mejor = null, n = Math.max(1, Math.floor(v.length / 3)) + .5;
    for (const c of new Set(l)) { const x = c.toLowerCase() === v.toLowerCase() ? 0 : d(v.toLowerCase(), c.toLowerCase()); if (c !== v && x < n) { n = x; mejor = c; } }
    return mejor;
  }

  // ---------- Valores como texto, igual que los escribe Unity ----------
  const num = v => Number.isFinite(v) ? String(+(+v).toPrecision(7)).replace('e', 'E') : v > 0 ? 'Infinity' : v < 0 ? '-Infinity' : 'NaN';
  const f2 = v => (Math.abs(v) < .005 ? 0 : v).toFixed(2);
  function texto(v, t) {
    if (v === null || v === undefined) return t === 'string' ? '' : 'null';
    if (t === 'bool') return v ? 'True' : 'False';
    if (t === 'int') return String(v);
    if (t === 'float' || t === 'double') return num(v);
    if (t === 'Vector3') return `(${f2(v.x)}, ${f2(v.y)}, ${f2(v.z)})`;
    if (t === 'Quaternion') return `(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)}, ${v.w.toFixed(5)})`;
    if (t === 'Color') return `RGBA(${v.r.toFixed(3)}, ${v.g.toFixed(3)}, ${v.b.toFixed(3)}, ${v.a.toFixed(3)})`;
    if (t.endsWith('[]')) return `${({ int: 'System.Int32', float: 'System.Single', bool: 'System.Boolean', string: 'System.String' })[t.slice(0, -2)] || 'UnityEngine.' + t.slice(0, -2)}[]`;
    if (v.go || v.nombre) return `${(v.go || v).nombre} (UnityEngine.${t})`;
    return String(v);
  }

  const BRK = 1, CNT = 2, RET = 3;
  const excepcion = (tipo, msg, es, nota) => Object.assign(new Error(msg), { cs: true, tipo, es, nota });

  // ---------- Comprobación de tipos y ejecución ----------
  function compila(src, api, archivo = 'Script.cs') {
    const errores = [], avisos = [];
    const mal = (...a) => { const e = fallo(...a); errores.push(e); return { t: '?', f: () => 0 }; };
    let ast;
    try { ast = analiza(lee(src)); } catch (e) {
      if (!(e instanceof Fallo)) throw e;
      return { ok: false, errores: [limpia(e)], avisos, clase: null };
    }
    const T = api.tipos;
    const esRef = t => t === 'null' || t.endsWith('[]') || t === 'string' || (T[t] && !T[t].struct && !T[t].enum);
    const esObjeto = t => !!T[t] && !!T[t].objeto;
    const DEF = t => t === 'bool' ? false : NUM.includes(t) ? 0 : t === 'string' ? null : T[t] && T[t].def ? T[t].def() : null;
    const conocidos = [...PRIM, ...Object.keys(T)];
    const tipoDe = (n, void_) => {
      const v = n.v.replace(/^UnityEngine\./, ''), b = v.replace(/(\[\])+$/, '');
      if (v === 'void') { if (void_) return v; mal('CS1547', "Keyword 'void' cannot be used in this context", n.tok, 'void solo se usa en funciones que no devuelven nada. Una variable necesita un tipo de dato.', { nota: 'funcion' }); return '?'; }
      if (/\[\]\[\]$/.test(v)) { errores.push(aun('Un array de arrays', n.tok)); return '?'; }
      if (PRIM.includes(b) || T[b] || b === 'object') return v;
      if (api.aun.includes(b.replace(/<.*/, ''))) { errores.push(aun(b, n.tok)); return '?'; }
      const JS = { let: 'let es de JavaScript', function: 'function es de JavaScript', String: 'en C# se escribe string, en minúscula', Float: 'se escribe float, en minúscula', Int: 'se escribe int, en minúscula', Bool: 'se escribe bool, en minúscula', boolean: 'en C# se escribe bool', number: 'en C# hay que elegir: int o float' };
      const q = parecido(b, conocidos);
      mal('CS0246', `The type or namespace name '${b}' could not be found (are you missing a using directive or an assembly reference?)`, n.tok, `No existe ningún tipo «${b}».${JS[b] ? ` Ojo: ${JS[b]}.` : q ? ` ¿Querías decir ${q}?` : ' Los básicos son int, float, bool y string.'}`, { nota: 'tipos' });
      return '?';
    };

    // --- Conversiones ---
    const nombreT = t => t === 'null' ? '<null>' : t.replace('float', 'float');
    function puede(e, a) {
      const de = e.t;
      if (de === a || de === '?' || a === '?' || a === 'object') return de !== 'void';
      if (a === 'float') return de === 'int';
      if (a === 'double') return de === 'int' || de === 'float';
      if (de === 'null') return esRef(a);
      if (a === 'bool') return esObjeto(de);
      if (T[a] && T[a].hijos) return T[a].hijos.includes(de);
      return false;
    }
    function convierte(e, a, tok) {
      if (e.lista) return arrayDe(e, a, tok);
      const de = e.t;
      if (de === a || de === '?' || a === '?') return e.f;
      if (puede(e, a)) {
        const f = e.f;
        if (a === 'float') return x => fr(f(x));
        if (a === 'object') return x => ({ caja: f(x), t: de });
        if (a === 'bool') return x => !!f(x);
        return f;
      }
      if (a === 'float' && de === 'double' && e.lit) mal('CS0664', "Literal of type double cannot be implicitly converted to type 'float'; use an 'F' suffix to create a literal of this type", tok, `A este número le falta la f: ${e.lit}f. Sin ella, C# lo toma por un double, otro tipo de decimal.`, { nota: 'float' });
      else if (NUM.includes(a) && NUM.includes(de)) mal('CS0266', `Cannot implicitly convert type '${de}' to '${a}'. An explicit conversion exists (are you missing a cast?)`, tok, a === 'int' ? `Un int solo guarda enteros y aquí llega un decimal. Usa float en la variable, o Mathf.RoundToInt para redondear.` : `Aquí llega un double y hace falta un ${a}. Pon una f detrás de los decimales.`, { nota: a === 'int' ? 'int' : 'float' });
      else mal('CS0029', `Cannot implicitly convert type '${nombreT(de)}' to '${nombreT(a)}'`, tok,
        a === 'bool' ? (e.asigna ? 'Aquí hay un solo =, que sirve para guardar. Para comparar se usan dos: ==.' : `Aquí hace falta algo que sea verdadero o falso, y hay un ${de}. Compáralo con algo: por ejemplo, valor > 0.`)
          : de === 'void' ? 'Esa función no devuelve nada, así que no hay valor que guardar.'
            : a === 'string' ? 'Aquí va un texto. Ponlo entre comillas, o únelo a otro texto con +.'
              : de === 'string' ? `Aquí va un ${a}, no un texto. Quita las comillas.` : `Esperaba un ${a} y le llega un ${de}. No son del mismo tipo.`, { nota: a === 'bool' && e.asigna ? 'comparar' : 'tipos' });
      return e.f;
    }
    const arrayDe = (e, a, tok) => {
      if (!a.endsWith('[]')) { if (a !== '?') mal('CS0622', 'Can only use array initializer expressions to assign to array types. Try using a new expression instead', tok, 'Las llaves con valores son para los arrays: el tipo tiene que llevar corchetes, como int[].', { nota: 'array' }); return () => null; }
      const fs = e.lista.map(x => convierte(X(x), a.slice(0, -2), x.tok));
      return x => fs.map(f => f(x));
    };

    // --- Ámbitos ---
    const campos = new Map(), metodos = new Map();
    let ambitos = [], ranuras = 0, enCampo = false, metodo = null, bucles = 0;
    const busca = n => { for (let i = ambitos.length - 1; i >= 0; i--) if (ambitos[i].has(n)) return ambitos[i].get(n); return null; };
    const local = (id, t, dado) => {
      if (busca(id.v)) mal('CS0128', `A local variable or function named '${id.v}' is already defined in this scope`, id, `Ya hay una variable «${id.v}» aquí. Si quieres cambiar su valor, no repitas el tipo: ${id.v} = …;`, { nota: 'variable' });
      const v = { t, r: ranuras++, dado };
      ambitos[ambitos.length - 1].set(id.v, v);
      return v;
    };
    const nul = (quien, campo) => () => {
      if (campo && campo.visible) return excepcion('UnassignedReferenceException', `The variable ${campo.nombre} of ${ast.cls.v} has not been assigned.\nYou probably need to assign the ${campo.nombre} variable of the ${ast.cls.v} script in the inspector.`, `La variable «${campo.nombre}» está vacía: en el Inspector pone None. Asígnale un objeto.`, 'referencia');
      return excepcion('NullReferenceException', 'Object reference not set to an instance of an object', `${quien ? `«${quien}»` : 'Lo que hay antes del punto'} está vacío (null), y no se le puede pedir nada.`, 'referencia');
    };

    const HERENCIA = ['transform', 'gameObject', 'name', 'tag', 'enabled'];
    const dir = () => [...ambitos.flatMap(a => [...a.keys()]), ...campos.keys(), ...metodos.keys(), ...HERENCIA, ...Object.keys(T), ...Object.keys(api.yo.metodos), 'true', 'false'];

    // Cada expresión da { t: tipo, f: función que la calcula, set: si se puede guardar en ella }
    function X(n) {
      switch (n.n) {
        case 'num': return { t: n.t, f: () => n.v, lit: n.tok.raw, cte: n.v };
        case 'str': return { t: 'string', f: () => n.v };
        case 'bool': return { t: 'bool', f: () => n.v, cte: n.v };
        case 'null': return { t: 'null', f: () => null };
        case 'this': return { t: 'MonoBehaviour', f: e => e.I };
        case 'par': { const a = X(n.a); return { ...a, set: undefined }; }
        case 'lista': {
          if (!n.t) return { t: '{}', lista: n.l, f: () => null };
          const t = tipoDe(n.t); return { t, f: arrayDe({ lista: n.l }, t, n.tok) };
        }
        case 'nuevoArray': {
          const t = tipoDe(n.t), tam = convierte(X(n.tam), 'int', n.tam.tok);
          return { t: t + '[]', f: e => Array.from({ length: tam(e) }, () => DEF(t)) };
        }
        case 'nuevo': {
          const t = tipoDe(n.t);
          if (t === '?') { n.args.forEach(X); return { t, f: () => 0 }; }
          const c = T[t] && T[t].ctor;
          if (!c) return mal('CS0143', `The type '${t}' has no constructors defined`, n.tok, `Un ${t} no se crea con new.`);
          const s = elige(c.map(k => ({ ...k, r: t })), n.args, n.tok, t, true);
          return s ? { t, f: s } : { t, f: DEF(t) ? () => DEF(t) : () => null };
        }
        case 'cast': {
          const a = X(n.a), t = n.t;
          if (a.t !== '?' && !NUM.includes(a.t)) return mal('CS0030', `Cannot convert type '${a.t}' to '${t}'`, n.tok, `(${t}) convierte entre números, y esto es un ${a.t}.`);
          return { t, f: t === 'int' ? e => Math.trunc(a.f(e)) | 0 : t === 'float' ? e => fr(a.f(e)) : a.f };
        }
        case 'id': return id(n);
        case 'miembro': return miembro(n);
        case 'indice': {
          const a = X(n.a), i = convierte(X(n.i), 'int', n.i.tok);
          if (a.t === '?') return a;
          if (!a.t.endsWith('[]')) return mal('CS0021', `Cannot apply indexing with [] to an expression of type '${a.t}'`, n.tok, `Los corchetes con un número son para los arrays, y esto es un ${a.t}.`, { nota: 'array' });
          const falta = nul(n.a.v, a.campo);
          const mira = e => {
            const l = a.f(e), k = i(e);
            if (!l) throw falta();
            if (k < 0 || k >= l.length) throw excepcion('IndexOutOfRangeException', 'Index was outside the bounds of the array.', l.length ? `Se pide el elemento ${k}, pero la lista tiene ${l.length}: van del 0 al ${l.length - 1}.` : `Se pide el elemento ${k}, pero la lista está vacía.`, 'indice');
            return [l, k];
          };
          return { t: a.t.slice(0, -2), var: true, campo: a.campo && { ...a.campo, nombre: a.campo.nombre }, nombre: `${n.a.v || 'lista'}[…]`, f: e => { const [l, k] = mira(e); return l[k]; }, set: (e, v) => { const [l, k] = mira(e); l[k] = v; } };
        }
        case 'llama': return llama(n);
        case 'tern': {
          const c = convierte(X(n.c), 'bool', n.c.tok), a = X(n.a), b = X(n.b);
          const t = puede(b, a.t) ? a.t : b.t, fa = convierte(a, t, n.a.tok), fb = convierte(b, t, n.b.tok);
          return { t, f: e => c(e) ? fa(e) : fb(e) };
        }
        case 'un': {
          const a = X(n.a);
          if (a.t === '?') return a;
          if (n.op === '!') { const f = convierte(a, 'bool', n.tok); return { t: 'bool', f: e => !f(e) }; }
          if (NUM.includes(a.t)) return n.op === '+' ? a : { t: a.t, lit: a.lit && '-' + a.lit, cte: a.cte === undefined ? undefined : -a.cte, f: e => { const v = -a.f(e); return a.t === 'int' ? v | 0 : v; } };
          if (a.t === 'Vector3' && n.op === '-') return { t: 'Vector3', f: e => { const v = a.f(e); return { x: -v.x, y: -v.y, z: -v.z }; } };
          return mal('CS0023', `Operator '${n.op}' cannot be applied to operand of type '${a.t}'`, n.tok, `No se puede poner «${n.op}» delante de un ${a.t}.`);
        }
        case 'inc': {
          const a = X(n.a);
          if (a.t === '?') return a;
          if (!guardable(a, n)) return { t: a.t, f: a.f };
          if (!NUM.includes(a.t)) return mal('CS0023', `Operator '${n.op}' cannot be applied to operand of type '${a.t}'`, n.tok, `${n.op} es para números, y esto es un ${a.t}.`);
          const d = n.op === '++' ? 1 : -1, an = anota(a, n);
          return { t: a.t, f: e => { const v = a.f(e), w = a.t === 'int' ? (v + d) | 0 : fr(v + d); a.set(e, w); an(e, w); return n.antes ? w : v; } };
        }
        case 'asigna': {
          const a = X(n.a);
          if (a.sinLeer) a.sinLeer();
          const b = X(n.b);
          if (!guardable(a, n)) return { t: a.t, f: a.f };
          let f;
          if (n.op === '=') f = convierte(b, a.t, n.b.tok);
          else {
            const r = opera(n.op[0], a, b, n.tok);
            f = convierte({ ...r, lit: undefined }, a.t, n.b.tok);
          }
          const an = anota(a, n);
          return { t: a.t, asigna: true, f: e => { const v = f(e); a.set(e, v); an(e, v); return v; } };
        }
        case 'bin': {
          if (n.op === '&&' || n.op === '||') {
            const a = convierte(X(n.a), 'bool', n.a.tok), b = convierte(X(n.b), 'bool', n.b.tok);
            return { t: 'bool', f: n.op === '&&' ? e => a(e) && b(e) : e => a(e) || b(e) };
          }
          return opera(n.op, X(n.a), X(n.b), n.tok);
        }
      }
      throw new Error('Nodo sin tratar: ' + n.n);
    }

    const anota = (a, n) => { const l = n.tok.line, nom = a.nombre; return nom ? (e, v) => { if (e.M.traza) e.M.valores.set(l, `${nom} = ${texto(v, a.t)}`); } : () => {}; };
    function guardable(a, n) {
      if (a.set) return true;
      if (a.t === '?') return false;
      if (a.copia) mal('CS1612', `Cannot modify the return value of '${a.copia}' because it is not a variable`, n.a.tok, `${a.copia.replace('.', '.').split('.').pop()} te da una copia, y cambiar solo una parte de la copia no serviría de nada. Asigna el Vector3 entero: transform.position = new Vector3(x, y, z);`, { nota: 'position' });
      else if (a.soloLee) mal('CS0200', `Property or indexer '${a.soloLee}' cannot be assigned to -- it is read only`, n.a.tok, `${a.soloLee} solo se puede leer: su valor lo decide Unity.`);
      else mal('CS0131', 'The left-hand side of an assignment must be a variable, property or indexer', n.a.tok, 'A la izquierda del = va el sitio donde se guarda, y a la derecha, el valor.', { nota: 'variable' });
      return false;
    }

    function opera(op, a, b, tok) {
      const A = a.t, B = b.t, fa = a.f, fb = b.f;
      if (A === '?' || B === '?') return { t: ['==', '!=', '<', '>', '<=', '>='].includes(op) ? 'bool' : '?', f: () => 0 };
      const noVale = () => mal('CS0019', `Operator '${op}' cannot be applied to operands of type '${nombreT(A)}' and '${nombreT(B)}'`, tok, `No se puede usar «${op}» entre un ${nombreT(A)} y un ${nombreT(B)}.${A === 'string' || B === 'string' ? ' Un texto solo se une con +.' : ''}`, { nota: 'operadores' });
      if (A === 'void' || B === 'void' || A === '{}' || B === '{}') return noVale();
      if (op === '+' && (A === 'string' || B === 'string')) return { t: 'string', f: e => { const x = texto(fa(e), A); return x + texto(fb(e), B); } };
      if (NUM.includes(A) && NUM.includes(B)) {
        const t = A === 'double' || B === 'double' ? 'double' : A === 'float' || B === 'float' ? 'float' : 'int';
        const r = t === 'float' ? fr : t === 'int' ? v => v | 0 : v => v;
        switch (op) {
          case '+': return { t, f: e => r(fa(e) + fb(e)) };
          case '-': return { t, f: e => r(fa(e) - fb(e)) };
          case '*': return { t, f: t === 'int' ? e => Math.imul(fa(e), fb(e)) : e => r(fa(e) * fb(e)) };
          case '/': case '%': {
            const cero = () => excepcion('DivideByZeroException', 'Attempted to divide by zero.', 'Se está dividiendo un entero entre cero, y eso no tiene resultado.', 'operadores');
            if (t === 'int' && b.cte === 0) return mal('CS0020', 'Division by constant zero', tok, 'No se puede dividir entre cero.', { nota: 'operadores' });
            const g = op === '/' ? (x, y) => x / y : (x, y) => x % y;
            return { t, f: t === 'int' ? e => { const x = fa(e), y = fb(e); if (!y) throw cero(); return Math.trunc(g(x, y)) | 0; } : e => r(g(fa(e), fb(e))) };
          }
          case '<': return { t: 'bool', f: e => fa(e) < fb(e) };
          case '>': return { t: 'bool', f: e => fa(e) > fb(e) };
          case '<=': return { t: 'bool', f: e => fa(e) <= fb(e) };
          case '>=': return { t: 'bool', f: e => fa(e) >= fb(e) };
          case '==': return { t: 'bool', f: e => fa(e) === fb(e) };
          case '!=': return { t: 'bool', f: e => fa(e) !== fb(e) };
        }
      }
      if (op === '==' || op === '!=') {
        const si = op === '==';
        if (A === 'Vector3' && B === 'Vector3') return { t: 'bool', f: e => { const u = fa(e), v = fb(e); return (Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z) < 1e-5) === si; } };
        if (A === 'Color' && B === 'Color') return { t: 'bool', f: e => { const u = fa(e), v = fb(e); return (Math.hypot(u.r - v.r, u.g - v.g, u.b - v.b, u.a - v.a) < 1e-5) === si; } };
        if ((A === B && A !== 'Quaternion') || (esRef(A) && esRef(B) && (A === 'null' || B === 'null'))) return { t: 'bool', f: e => ((fa(e) ?? null) === (fb(e) ?? null)) === si };
        return noVale();
      }
      const o = (api.operadores[op] || []).find(([x, y]) => puede(a, x) && puede(b, y) && (x === A || y === B));
      if (o) { const x = convierte(a, o[0], tok), y = convierte(b, o[1], tok); return { t: o[2], f: e => o[3](x(e), y(e)) }; }
      return noVale();
    }

    function id(n) {
      const v = n.v, l = busca(v);
      if (l) {
        const r = l.r;
        const x = { t: l.t, var: true, nombre: v, f: e => e.L[r], set: (e, w) => { e.L[r] = w; } };
        // Una variable local sin valor no se puede leer; si lo primero que se hace es guardar algo, no pasa nada
        if (!l.dado) {
          const err = fallo('CS0165', `Use of unassigned local variable '${v}'`, n.tok, `«${v}» todavía no tiene valor. Dale uno al crearla: ${l.t} ${v} = …;`, { nota: 'variable' });
          errores.push(err);
          x.sinLeer = () => { errores.splice(errores.indexOf(err), 1); l.dado = true; };
        }
        return x;
      }
      const c = campos.get(v);
      if (c) {
        if (enCampo) return mal('CS0236', `A field initializer cannot reference the non-static field, method, or property '${ast.cls.v}.${v}'`, n.tok, 'El valor inicial de una variable de la clase no puede usar otra. Dáselo dentro de Start.', { nota: 'start' });
        return { t: c.t, var: true, nombre: v, campo: c, f: e => e.I.f[v], set: (e, w) => { e.I.f[v] = w; } };
      }
      if (metodos.has(v) || api.yo.metodos[v]) return { t: '()', grupo: v, f: () => null };
      const p = api.yo.props[v];
      if (p) {
        if (enCampo) return mal('CS0236', `A field initializer cannot reference the non-static field, method, or property 'Component.${v}'`, n.tok, `«${v}» no se puede usar aquí todavía: el objeto aún no existe. Hazlo dentro de Start.`, { nota: 'start' });
        return { t: p.t, f: e => p.g(e.I), set: p.s && ((e, w) => p.s(e.I, w)), soloLee: v, prop: `Component.${v}` };
      }
      if (T[v]) return { t: 'tipo', tipo: v, f: () => null };
      if (api.aun.includes(v)) { errores.push(aun(v, n.tok)); return { t: '?', f: () => 0 }; }
      const JS = { console: 'En Unity se escribe en la consola con Debug.Log(…).', print: '', position: 'La posición es del Transform: transform.position.', deltaTime: 'Es Time.deltaTime.', KeyCode: '' };
      const q = parecido(v, dir());
      return mal('CS0103', `The name '${v}' does not exist in the current context`, n.tok, `No existe nada que se llame «${v}» aquí. ${JS[v] || (q ? `¿Querías decir ${q}? Las mayúsculas cuentan.` : 'Si es un texto, va entre comillas. Si es una variable, hay que crearla antes.')}`, { nota: 'variable' });
    }

    function miembro(n) {
      const a = X(n.a), v = n.v;
      if (a.t === '?') return a;
      if (a.sinLeer) { /* ya se ha avisado de que no tiene valor */ }
      if (a.t === 'tipo') {
        const T0 = T[a.tipo], s = T0.est && T0.est[v];
        if (s) return { t: s.t, f: s.g ? e => s.g(e) : () => s.v, soloLee: `${a.tipo}.${v}`, copia: T[s.t] && T[s.t].struct ? undefined : undefined };
        if (T0.estM && T0.estM[v]) return { t: '()', grupo: v, estatico: a.tipo, f: () => null };
        if ((T0.inst && T0.inst[v]) || (T0.instM && T0.instM[v])) {
          const min = a.tipo[0].toLowerCase() + a.tipo.slice(1);
          return mal('CS0120', `An object reference is required for the non-static field, method, or property '${a.tipo}.${v}'`, n.a.tok, `${a.tipo}, con mayúscula, es el tipo.${api.yo.props[min] ? ` El de este objeto se escribe en minúscula: ${min}.${v}.` : ' Hace falta uno concreto.'}`, { nota: 'transform' });
        }
        if ((T0.aun || []).includes(v)) { errores.push(aun(`${a.tipo}.${v}`, n.tok)); return { t: '?', f: () => 0 }; }
        const q = parecido(v, [...Object.keys(T0.est || {}), ...Object.keys(T0.estM || {})]);
        return mal('CS0117', `'${a.tipo}' does not contain a definition for '${v}'`, n.tok, `${a.tipo} no tiene nada que se llame «${v}».${q ? ` ¿Querías decir ${a.tipo}.${q}? Las mayúsculas cuentan.` : ''}`, { nota: a.tipo === 'KeyCode' || a.tipo === 'Input' ? 'input' : undefined });
      }
      if (a.t.endsWith('[]')) {
        const falta = nul(n.a.v, a.campo);
        if (v === 'Length') return { t: 'int', soloLee: 'Array.Length', f: e => { const l = a.f(e); if (!l) throw falta(); return l.length; } };
        return mal('CS1061', `'${a.t}' does not contain a definition for '${v}'`, n.tok, `Un array solo tiene Length, que dice cuántos elementos hay.${v === 'length' || v === 'Count' ? ' Se escribe con L mayúscula.' : ''}`, { nota: 'array' });
      }
      const D = T[a.t], p = D && D.inst && D.inst[v];
      if (p) {
        if (D.struct) {
          const f = e => p.g ? p.g(a.f(e)) : a.f(e)[v];
          if (p.g) return { t: p.t, f, soloLee: `${a.t}.${v}` };
          if (a.set && a.var) return { t: p.t, var: true, nombre: a.nombre && `${a.nombre}.${v}`, f, set: (e, w) => a.set(e, { ...a.f(e), [v]: w }) };
          return { t: p.t, f, copia: a.prop || a.copia || a.soloLee || a.t };
        }
        const falta = nul(n.a.v, a.campo);
        const o = e => { const x = a.f(e); if (x === null || x === undefined) throw falta(); return x; };
        return { t: p.t, f: e => p.g(o(e), e), set: p.s && ((e, w) => p.s(o(e), w, e)), soloLee: `${a.t}.${v}`, prop: `${a.t}.${v}`, nombre: undefined };
      }
      if (D && D.instM && D.instM[v]) return { t: '()', grupo: v, obj: a, objNombre: n.a.v, f: () => null };
      if (D && (D.aun || []).includes(v)) { errores.push(aun(`${a.t}.${v}`, n.tok)); return { t: '?', f: () => 0 }; }
      const q = D && parecido(v, [...Object.keys(D.inst || {}), ...Object.keys(D.instM || {})]);
      return mal('CS1061', `'${nombreT(a.t)}' does not contain a definition for '${v}' and no accessible extension method '${v}' accepting a first argument of type '${nombreT(a.t)}' could be found (are you missing a using directive or an assembly reference?)`, n.tok, `Un ${nombreT(a.t)} no tiene nada que se llame «${v}».${q ? ` ¿Querías decir ${q}? Las mayúsculas cuentan.` : ''}`);
    }

    // Elige, entre las formas de llamar a una función, la que encaja con lo que se le pasa
    function elige(formas, args, tok, nombre, ctor) {
      const xs = args.map(X);
      if (xs.some(x => x.t === '?')) return null;
      const n = formas.filter(s => xs.length <= s.a.length && xs.length >= s.a.length - (s.opt || 0));
      const s = n.find(k => xs.every((x, i) => x.t === k.a[i])) || n.find(k => xs.every((x, i) => puede(x, k.a[i])));
      const cuantos = [...new Set(formas.map(k => k.a.length))].sort().join(' o ');
      if (!n.length) {
        if (ctor) mal('CS1729', `'${nombre}' does not contain a constructor that takes ${xs.length} arguments`, tok, `${nombre} lleva ${cuantos} valores y aquí hay ${xs.length}.${nombre === 'Vector3' ? ' Los decimales van con punto, no con coma: 0.5f.' : ''}`, { nota: nombre === 'Vector3' ? 'vector3' : undefined });
        else mal('CS1501', `No overload for method '${nombre}' takes ${xs.length} arguments`, tok, `${nombre} necesita ${cuantos === '0' ? 'ir con los paréntesis vacíos' : `${cuantos} ${cuantos === '1' ? 'dato' : 'datos'} entre paréntesis`} y aquí hay ${xs.length}.`, { nota: 'parametro' });
        return null;
      }
      if (!s) {
        const k = n[0], i = xs.findIndex((x, j) => !puede(x, k.a[j]));
        const x = xs[i], a = k.a[i], tk = args[i].tok;
        if (a === 'float' && x.t === 'double' && x.lit) mal('CS1503', `Argument ${i + 1}: cannot convert from 'double' to 'float'`, tk, `A este número le falta la f: ${x.lit}f. Los decimales de Unity son float.`, { nota: 'float' });
        else mal('CS1503', `Argument ${i + 1}: cannot convert from '${nombreT(x.t)}' to '${nombreT(a)}'`, tk, `${nombre} espera aquí un ${a} y le llega un ${nombreT(x.t)}.`, { nota: 'parametro' });
        return null;
      }
      const fs = xs.map((x, i) => convierte(x, s.a[i], args[i].tok));
      const f = s.f;
      const g = e => f(fs.map(h => h(e)), e);
      g.r = s.r;
      return g;
    }

    function llama(n) {
      const g = X(n.f), nom = g.grupo;
      if (g.t === '?') { n.args.forEach(X); return g; }
      if (!nom) return mal('CS1955', `Non-invocable member '${n.f.v || g.t}' cannot be used like a method`, n.tok, `«${n.f.v || g.t}» no es una función: no lleva paréntesis.${g.t === 'tipo' ? ' Si querías crear uno, falta la palabra new delante.' : ''}`);
      if (enCampo && !g.estatico) return mal('CS0236', `A field initializer cannot reference the non-static field, method, or property '${nom}'`, n.tok, 'Aquí no se puede llamar a esa función. Hazlo dentro de Start.', { nota: 'start' });
      if (nom === 'GetComponent') {
        if (!n.f.targ) return mal('CS0411', "The type arguments for method 'Component.GetComponent<T>()' cannot be inferred from the usage. Try specifying the type arguments explicitly.", n.tok, 'Falta decir qué componente buscas, entre < y >: GetComponent<Renderer>().', { nota: 'getcomponent' });
        const t = tipoDe(n.f.targ);
        if (t === '?') return { t, f: () => 0 };
        if (!T[t].componente) return mal('CS0311', `The type '${t}' cannot be used as type parameter 'T' in the generic type or method 'GetComponent<T>()'`, n.f.targ.tok, `${t} no es un componente.`, { nota: 'getcomponent' });
        const o = g.obj ? g.obj.f : e => e.I.go, falta = nul(g.objNombre, g.obj && g.obj.campo);
        return { t, f: e => { const x = o(e); if (!x) throw falta(); return api.componente(x.go || x, t); } };
      }
      if (!g.obj && !g.estatico && metodos.has(nom)) {
        const m = metodos.get(nom), xs = n.args.map(X);
        if (xs.length !== m.ps.length) {
          if (xs.length < m.ps.length) return mal('CS7036', `There is no argument given that corresponds to the required parameter '${m.ps[xs.length].id.v}' of '${ast.cls.v}.${nom}(${m.ps.map(p => p.tt).join(', ')})'`, n.tok, `A ${nom} le falta un dato: «${m.ps[xs.length].id.v}», de tipo ${m.ps[xs.length].tt}.`, { nota: 'parametro' });
          return mal('CS1501', `No overload for method '${nom}' takes ${xs.length} arguments`, n.tok, `${nom} recibe ${m.ps.length} y aquí le das ${xs.length}.`, { nota: 'parametro' });
        }
        const fs = xs.map((x, i) => x.t === '?' || puede(x, m.ps[i].tt) ? convierte(x, m.ps[i].tt, n.args[i].tok) : (mal('CS1503', `Argument ${i + 1}: cannot convert from '${nombreT(x.t)}' to '${m.ps[i].tt}'`, n.args[i].tok, `${nom} espera aquí un ${m.ps[i].tt} y le llega un ${nombreT(x.t)}.`, { nota: 'parametro' }), x.f));
        return { t: m.tt, f: e => m.corre(e.I, e.M, fs.map(f => f(e))) };
      }
      let formas, obj = null;
      if (g.estatico) formas = T[g.estatico].estM[nom].map(s => ({ ...s, f: (a, e) => s.f(a, e) }));
      else if (g.obj) { obj = g.obj; formas = T[obj.t].instM[nom]; }
      else formas = api.yo.metodos[nom].map(s => ({ ...s, f: (a, e) => s.f(e.I, a, e) }));
      if (obj) {
        const falta = nul(g.objNombre, obj.campo);
        formas = formas.map(s => ({ ...s, f: (a, e) => { const o = obj.f(e); if (o === null || o === undefined) throw falta(); return s.f(o, a, e); } }));
      }
      const f = elige(formas, n.args, n.tok, nom);
      return f ? { t: f.r, f } : { t: '?', f: () => 0 };
    }

    // --- Instrucciones: cada una da una función que devuelve si hay que salir (break, continue, return) ---
    const conAmbito = f => { ambitos.push(new Map()); const r = f(); ambitos.pop(); return r; };
    const gasta = (n, f) => {
      const l = n.tok.line;
      return e => {
        const M = e.M;
        if (--M.gasto < 0) throw Object.assign(excepcion('BucleSinFin', `Infinite loop detected (line ${e.bucle || l})`, `El bucle de la línea ${e.bucle || l} no termina nunca. En Unity, el programa se quedaría colgado. Comprueba que algo de dentro acerca el final.`, 'while'), { linea: e.bucle || l });
        e.l = l;
        if (M.traza) M.traza.push(l);
        return f(e);
      };
    };
    function S(n) {
      switch (n.n) {
        case 'bloque': return conAmbito(() => {
          const l = n.l.map(S);
          return e => { for (let i = 0; i < l.length; i++) { const s = l[i](e); if (s) return s; } };
        });
        case 'decl': {
          let t = n.t.v === 'var' ? null : tipoDe(n.t);
          const l = n.vars.map(v => {
            const x = v.ini && X(v.ini);
            if (t === null) {
              if (!x || x.t === 'null' || x.lista) mal('CS0818', 'Implicitly-typed variables must be initialized', v.id, 'Con var hay que dar un valor al crearla, para que C# deduzca el tipo.');
              t = x && !x.lista ? x.t : '?';
            }
            const f = x && convierte(x, t, v.ini.tok), d = local(v.id, t, !!x), an = anota({ nombre: v.id.v, t }, n);
            return f ? e => { const w = f(e); e.L[d.r] = w; an(e, w); } : e => { e.L[d.r] = DEF(t); };
          });
          return gasta(n, e => { for (const f of l) f(e); });
        }
        case 'expr': { const f = X(n.e).f; return gasta(n, e => { f(e); }); }
        case 'if': {
          const c = convierte(X(n.c), 'bool', n.c.tok), a = conAmbito(() => S(n.a)), b = n.b && conAmbito(() => S(n.b));
          return gasta(n, e => c(e) ? a(e) : b ? b(e) : undefined);
        }
        case 'while': case 'for': return conAmbito(() => {
          const i = n.i && S(n.i), c = n.c && convierte(X(n.c), 'bool', n.c.tok), s = n.s && S(n.s);
          bucles++; const a = conAmbito(() => S(n.a)); bucles--;
          const l = n.tok.line, paso = gasta(n, () => {});
          return e => {
            if (i) i(e);
            const antes = e.bucle;
            for (;;) {
              e.bucle = l; paso(e);
              if (c && !c(e)) break;
              const r = a(e);
              if (r === BRK) break;
              if (r === RET) return r;
              if (s) s(e);
            }
            e.bucle = antes;
          };
        });
        case 'foreach': return conAmbito(() => {
          const l = X(n.l);
          if (l.t !== '?' && !l.t.endsWith('[]')) { mal('CS1579', `foreach statement cannot operate on variables of type '${l.t}' because '${l.t}' does not contain a public instance or extension definition for 'GetEnumerator'`, n.l.tok, `foreach recorre listas, y esto es un ${l.t}.`, { nota: 'for' }); return () => {}; }
          const et = l.t.slice(0, -2) || '?', t = n.t.v === 'var' ? et : tipoDe(n.t), cv = convierte({ t: et, f: e => e.it }, t, n.t.tok), v = local(n.id, t, true);
          bucles++; const a = conAmbito(() => S(n.a)); bucles--;
          const paso = gasta(n, () => {}), falta = nul(n.l.v, l.campo);
          return e => {
            const lista = l.f(e);
            if (!lista) throw falta();
            for (const x of lista) { paso(e); e.it = x; e.L[v.r] = cv(e); const r = a(e); if (r === BRK) break; if (r === RET) return r; }
          };
        });
        case 'break': case 'continue':
          if (!bucles) mal('CS0139', 'No enclosing loop out of which to break or continue', n.tok, `${n.n} solo se puede usar dentro de un bucle.`, { nota: 'for' });
          return gasta(n, () => n.n === 'break' ? BRK : CNT);
        case 'return': {
          if (!n.e) {
            if (metodo.tt !== 'void') mal('CS0126', `An object of a type convertible to '${metodo.tt}' is required`, n.tok, `Esta función tiene que devolver un ${metodo.tt}: escribe el valor después de return.`, { nota: 'return' });
            return gasta(n, () => RET);
          }
          const x = X(n.e);
          if (metodo.tt === 'void') { mal('CS0127', `Since '${ast.cls.v}.${metodo.id.v}()' returns void, a return keyword must not be followed by an object expression`, n.tok, 'Esta función es void: no devuelve nada. Cambia void por el tipo que devuelves.', { nota: 'return' }); return () => RET; }
          const f = convierte(x, metodo.tt, n.e.tok);
          return gasta(n, e => { e.r = f(e); return RET; });
        }
      }
      throw new Error('Instrucción sin tratar: ' + n.n);
    }
    const siempreVuelve = n => n.n === 'return' || (n.n === 'bloque' && n.l.some(siempreVuelve)) || (n.n === 'if' && n.b && siempreVuelve(n.a) && siempreVuelve(n.b)) || (n.n === 'while' && n.c.n === 'bool' && n.c.v);

    // --- Montaje de la clase ---
    if (ast.base && ast.base.v.replace('UnityEngine.', '') !== 'MonoBehaviour') {
      if (api.aun.includes(ast.base.v)) errores.push(aun(ast.base.v, ast.base.tok));
      else mal('CS0246', `The type or namespace name '${ast.base.v}' could not be found (are you missing a using directive or an assembly reference?)`, ast.base.tok, `¿Querías decir MonoBehaviour? Es lo que convierte una clase en un componente de Unity.`, { nota: 'monobehaviour' });
    }
    if (!ast.usings.includes('UnityEngine')) mal('CS0246', "The type or namespace name 'MonoBehaviour' could not be found (are you missing a using directive or an assembly reference?)", ast.cls, 'Falta la primera línea del archivo: using UnityEngine;. Sin ella, C# no conoce nada de Unity.', { nota: 'using' });
    for (const c of ast.campos) {
      const n = c.id.v;
      if (campos.has(n)) mal('CS0102', `The type '${ast.cls.v}' already contains a definition for '${n}'`, c.id, `Ya hay una variable «${n}» en esta clase.`, { nota: 'variable' });
      const visible = c.ms.includes('public') || c.atr.includes('SerializeField');
      if (c.ms.includes('static')) { errores.push(aun('static', c.id)); }
      campos.set(n, { nombre: n, t: tipoDe(c.t), visible: visible && !c.ms.includes('const') && !c.atr.includes('HideInInspector'), publica: c.ms.includes('public'), line: c.id.line, nodo: c });
    }
    const MAGIA = ['Awake', 'Start', 'Update', 'LateUpdate', 'FixedUpdate'];
    for (const m of ast.metodos) {
      const n = m.id.v;
      if (metodos.has(n)) mal('CS0111', `Type '${ast.cls.v}' already defines a member called '${n}' with the same parameter types`, m.id, `Ya hay una función «${n}». Junta lo que hacen las dos en una sola.`, { nota: 'funcion' });
      if (campos.has(n)) mal('CS0102', `The type '${ast.cls.v}' already contains a definition for '${n}'`, m.id, `«${n}» ya es el nombre de una variable.`);
      if (n === ast.cls.v) mal('CS0542', `'${n}': member names cannot be the same as their enclosing type`, m.id, 'Una función no puede llamarse igual que la clase.');
      m.tt = tipoDe(m.t, true);
      m.ps.forEach(p => { p.tt = tipoDe(p.t); });
      metodos.set(n, m);
      const q = !MAGIA.includes(n) && MAGIA.find(k => k.toLowerCase() === n.toLowerCase());
      if (q) avisos.push({ code: 'AVISO', line: m.id.line, col: m.id.col, len: n.length, msg: `'${n}' is never called by Unity`, es: `Unity busca una función que se llame exactamente ${q}. Con «${n}» no da error, pero no la ejecuta nunca.`, nota: q === 'Start' ? 'start' : 'update' });
      if (/^On(Collision|Trigger)/.test(n)) avisos.push({ code: 'AVISO', line: m.id.line, col: m.id.col, len: n.length, msg: `'${n}': physics not available in this simulator yet`, es: `${n} necesita físicas, que este simulador todavía no tiene. En Unity sí funcionará.` });
    }
    enCampo = true;
    for (const c of campos.values()) {
      ranuras = 0; ambitos = [new Map()];
      const i = c.nodo.ini;
      const f = i ? convierte(X(i), c.t, i.tok) : null;
      c.ini = f ? () => f({ L: [], M: { gasto: 1e5 } }) : () => c.t.endsWith('[]') && c.visible ? [] : c.t === 'string' && c.visible ? '' : DEF(c.t);
      delete c.nodo;
    }
    enCampo = false;
    for (const m of metodos.values()) {
      metodo = m; ranuras = 0; ambitos = [new Map()]; bucles = 0;
      const ps = m.ps.map(p => local(p.id, p.tt, true).r);
      const f = S(m.cuerpo);
      if (m.tt !== 'void' && m.tt !== '?' && !siempreVuelve(m.cuerpo)) mal('CS0161', `'${ast.cls.v}.${m.id.v}()': not all code paths return a value`, m.id, `Esta función promete un ${m.tt}, pero hay caminos por los que termina sin hacer return.`, { nota: 'return' });
      m.corre = (I, M, a) => {
        const e = { I, M, L: [], r: undefined, l: m.id.line };
        ps.forEach((r, i) => { e.L[r] = a[i]; });
        if (++M.hondo > 200) { M.hondo = 0; throw Object.assign(excepcion('StackOverflowException', 'The requested operation caused a stack overflow.', `${m.id.v} se llama a sí misma sin parar.`, 'funcion'), { linea: m.id.line }); }
        try { f(e); } catch (x) { if (x.cs && x.linea === undefined) x.linea = e.l; throw x; }
        M.hondo--;
        return e.r;
      };
    }
    errores.sort((a, b) => a.line - b.line || a.col - b.col);
    const nombre = ast.cls.v;
    if (nombre + '.cs' !== archivo) avisos.push({ code: 'AVISO', line: ast.cls.line, col: ast.cls.col, len: nombre.length, msg: `The file name '${archivo}' does not match the class name '${nombre}'`, es: `La clase se llama ${nombre} y el archivo, ${archivo}. En Unity conviene que coincidan: hay versiones que no dejan poner el script si no.`, nota: 'script' });
    return {
      ok: !errores.length, errores: errores.map(limpia), avisos,
      clase: errores.length ? null : { nombre, campos: [...campos.values()], metodos }
    };
  }
  const limpia = ({ code, msg, line, col, len, es, nota }) => ({ code, msg, line, col, len, es, nota });

  // ---------- Añadir código sin tocar el que ya hay ----------
  // donde: 'clase' (al principio, con las variables), 'final' (al final de la clase) o { en: 'Update', al: 'fin' | 'principio' }
  function inserta(src, donde, lineas) {
    let k;
    try { k = lee(src); } catch { return src; }
    const pareja = i => { let n = 0; for (let j = i; j < k.length; j++) { if (k[j].k === 'op' && k[j].v === '{') n++; if (k[j].k === 'op' && k[j].v === '}' && !--n) return j; } return -1; };
    const c = k.findIndex(t => t.v === 'class'), a = k.findIndex((t, i) => i > c && t.v === '{' && t.k === 'op');
    if (c < 0 || a < 0) return src;
    const mete = (i, l, sang) => {   // delante de la llave de cierre k[i]
      let j = k[i].i; while (j > 0 && ' \t'.includes(src[j - 1])) j--;
      const nl = src[j - 1] === '\n';
      // Si el bloque estaba vacío, se aprovecha su línea en blanco
      const vacia = nl && /\{[ \t]*\r?\n[ \t]*\r?\n$/.exec(src.slice(0, j));
      if (vacia) return src.slice(0, src.lastIndexOf('\n', j - 2) + 1) + l.map(x => (x ? sang + x : '')).join('\n') + '\n' + src.slice(j);
      return src.slice(0, j) + (nl ? '' : '\n') + l.map(x => (x ? sang + x : '')).join('\n') + '\n' + (nl ? src.slice(j) : sang.slice(4) + src.slice(k[i].i));
    };
    const S1 = '    ', S2 = '        ';
    if (donde === 'clase') return src.slice(0, k[a].fin) + '\n' + lineas.map(x => (x ? S1 + x : '')).join('\n') + (src[k[a].fin] === '\n' ? '' : '\n') + src.slice(k[a].fin);
    const fin = pareja(a);
    if (fin < 0) return src;
    if (donde === 'final') return mete(fin, ['', ...lineas], S1);
    const m = k.findIndex((t, i) => i > a && t.v === donde.en && k[i + 1].v === '(' && k[i - 1].k === 'id');
    if (m < 0) return mete(fin, ['', `void ${donde.en}()`, '{', ...lineas.map(x => (x ? S1 + x : '')), '}'], S1);
    const b = k.findIndex((t, i) => i > m && t.v === '{');
    if (donde.al === 'principio') return src.slice(0, k[b].fin) + '\n' + lineas.map(x => (x ? S2 + x : '')).join('\n') + src.slice(k[b].fin);
    return mete(pareja(b), lineas, S2);
  }

  root.CSharp = { compila, inserta, texto, lee, excepcion };
  if (typeof module !== 'undefined') module.exports = root.CSharp;
})(typeof window !== 'undefined' ? window : globalThis);
