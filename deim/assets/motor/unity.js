// La parte de Unity que tiene el simulador: los tipos que se pueden usar desde C#, la escena y el ciclo de vida.
// Todo está en coordenadas de Unity (mano izquierda: X derecha, Y arriba, Z hacia el fondo); vista.js las convierte al dibujar.
// No toca la página, así que se puede probar con node (tools/probar-motor.js).
//
// Un proyecto es un objeto que se guarda tal cual en JSON:
//   { nombre, objetos: [{ id, nombre, activo, tag, padre, malla, pos, rot, esc, color, comp: [{ script, on, val }] }], archivos: { 'X.cs': código } }
//   malla: cube, sphere, plane, cylinder, camera, light o null (objeto vacío). Las referencias se guardan como { ref: id }.
(root => {
  const CSharp = root.CSharp || require('./csharp.js');
  const fr = Math.fround, RAD = Math.PI / 180;
  const V = (x, y, z) => ({ x: fr(x), y: fr(y), z: fr(z) });
  const C = (r, g, b, a = 1) => ({ r, g, b, a });

  // ---------- Vectores y giros ----------
  const suma = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
  const resta = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
  const por = (a, n) => V(a.x * n, a.y * n, a.z * n);
  const largo = a => Math.hypot(a.x, a.y, a.z);
  const Q = (x, y, z, w) => ({ x, y, z, w });
  const qpor = (a, b) => Q(a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z);
  const qinv = q => Q(-q.x, -q.y, -q.z, q.w);
  const qnorm = q => { const n = Math.hypot(q.x, q.y, q.z, q.w) || 1; return Q(q.x / n, q.y / n, q.z / n, q.w / n); };
  const gira = (q, v) => { const r = qpor(qpor(q, Q(v.x, v.y, v.z, 0)), qinv(q)); return V(r.x, r.y, r.z); };
  const eje = (x, y, z, g) => { const s = Math.sin(g * RAD / 2); return Q(x * s, y * s, z * s, Math.cos(g * RAD / 2)); };
  // Unity gira primero en Z, luego en X y luego en Y
  const euler = (x, y, z) => qpor(qpor(eje(0, 1, 0, y), eje(1, 0, 0, x)), eje(0, 0, 1, z));
  const aEuler = q => {
    const { x, y, z, w } = q, s = 2 * (w * x - y * z), g = v => { const n = v / RAD; return Math.abs(n) < 1e-4 ? 0 : n; };
    if (Math.abs(s) > .99999) return { x: s > 0 ? 90 : -90, y: g(Math.atan2(-2 * (x * z - w * y), 1 - 2 * (y * y + z * z))), z: 0 };
    return { x: g(Math.asin(s)), y: g(Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y))), z: g(Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))) };
  };

  // ---------- Colores ----------
  const deHex = h => C(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
  const aHex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
  const hsv = (h, s, v) => { const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return C(f(5), f(3), f(1)); };

  // ---------- El Transform, con padres ----------
  const mundoQ = g => g.padre ? qpor(mundoQ(g.padre), g.q) : g.q;
  const mundoS = g => { if (!g.padre) return g.s; const s = mundoS(g.padre); return V(g.s.x * s.x, g.s.y * s.y, g.s.z * s.z); };
  const mundoP = g => {
    if (!g.padre) return g.p;
    const s = mundoS(g.padre), p = V(g.p.x * s.x, g.p.y * s.y, g.p.z * s.z);
    return suma(mundoP(g.padre), gira(mundoQ(g.padre), p));
  };
  const ponP = (g, v) => {
    if (!g.padre) { g.p = v; return; }
    const s = mundoS(g.padre), p = gira(qinv(mundoQ(g.padre)), resta(v, mundoP(g.padre)));
    g.p = V(p.x / (s.x || 1), p.y / (s.y || 1), p.z / (s.z || 1));
  };
  const ponQ = (g, q) => { g.q = qnorm(g.padre ? qpor(qinv(mundoQ(g.padre)), q) : q); };
  const activo = g => g.activo && (!g.padre || activo(g.padre));

  // ---------- Los tipos que se pueden usar en C# ----------
  const F = 'float', V3 = 'Vector3';
  const mat = f => [{ a: [F], r: F, f: ([a]) => fr(f(a)) }];
  const TECLAS = { Space: 'Space', Return: 'Enter', Escape: 'Escape', Tab: 'Tab', LeftShift: 'ShiftLeft', RightShift: 'ShiftRight', LeftControl: 'ControlLeft',
    UpArrow: 'ArrowUp', DownArrow: 'ArrowDown', LeftArrow: 'ArrowLeft', RightArrow: 'ArrowRight' };
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') TECLAS[l] = 'Key' + l;
  for (let i = 0; i < 10; i++) TECLAS['Alpha' + i] = 'Digit' + i;
  const deTexto = s => { const t = { space: 'Space', return: 'Enter', escape: 'Escape', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }; return t[s] || (/^[a-z]$/.test(s) ? 'Key' + s.toUpperCase() : /^\d$/.test(s) ? 'Digit' + s : s); };
  const tecla = cual => [{ a: ['KeyCode'], r: 'bool', f: ([k], e) => e.M.teclas[cual].has(k) }, { a: ['string'], r: 'bool', f: ([k], e) => e.M.teclas[cual].has(deTexto(k)) }];
  const ejeDe = (n, M, crudo) => {
    if (n !== 'Horizontal' && n !== 'Vertical') throw CSharp.excepcion('ArgumentException', `Input Axis ${n} is not setup.\n To change the input settings use: Edit -> Settings -> Input`, `No hay ningún eje «${n}». Los que se usan casi siempre son "Horizontal" y "Vertical", con mayúscula.`, 'getaxis');
    return crudo ? M.crudo(n) : M.ejes[n];
  };
  const escribe = nivel => [{ a: ['object'], r: 'void', f: ([x], e) => e.M.log(nivel, CSharp.texto(x.caja, x.t === 'null' ? 'object' : x.t) || (x.t === 'null' ? 'Null' : ''), e.l, e.I) }];
  const COLORES = { red: C(1, 0, 0), green: C(0, 1, 0), blue: C(0, 0, 1), white: C(1, 1, 1), black: C(0, 0, 0), yellow: C(1, .92156863, .01568628), cyan: C(0, 1, 1), magenta: C(1, 0, 1), gray: C(.5, .5, .5), grey: C(.5, .5, .5), clear: C(0, 0, 0, 0) };
  const cte = (t, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { t, v }]));
  const deObjeto = { name: { t: 'string', g: o => (o.go || o).nombre, s: (o, v) => { (o.go || o).nombre = v; } }, tag: { t: 'string', g: o => (o.go || o).tag, s: (o, v) => { (o.go || o).tag = v; } } };
  const deComponente = { ...deObjeto, transform: { t: 'Transform', g: o => (o.go || o).tr }, gameObject: { t: 'GameObject', g: o => o.go || o } };
  const comunes = { GetComponent: [], CompareTag: [{ a: ['string'], r: 'bool', f: (o, [t]) => (o.go || o).tag === t }] };
  const mueve = (o, v, mundo) => ponP(o.go, suma(mundoP(o.go), mundo ? v : gira(mundoQ(o.go), v)));
  const rota = (o, x, y, z, mundo) => { const q = euler(x, y, z); o.go.q = qnorm(mundo ? (() => { const w = mundoQ(o.go); return o.go.padre ? qpor(qinv(mundoQ(o.go.padre)), qpor(q, w)) : qpor(q, w); })() : qpor(o.go.q, q)); };
  const mira = (o, v) => {
    const d = resta(v, mundoP(o.go)), n = largo(d);
    if (n > 1e-6) ponQ(o.go, euler(-Math.asin(d.y / n) / RAD, Math.atan2(d.x, d.z) / RAD, 0));
  };

  const tipos = {
    Vector3: {
      struct: true, def: () => V(0, 0, 0),
      ctor: [{ a: [F, F, F], f: ([x, y, z]) => V(x, y, z) }, { a: [F, F], f: ([x, y]) => V(x, y, 0) }, { a: [], f: () => V(0, 0, 0) }],
      est: cte(V3, { zero: V(0, 0, 0), one: V(1, 1, 1), up: V(0, 1, 0), down: V(0, -1, 0), left: V(-1, 0, 0), right: V(1, 0, 0), forward: V(0, 0, 1), back: V(0, 0, -1) }),
      estM: {
        Distance: [{ a: [V3, V3], r: F, f: ([a, b]) => fr(largo(resta(a, b))) }],
        Lerp: [{ a: [V3, V3, F], r: V3, f: ([a, b, t]) => suma(a, por(resta(b, a), Math.min(1, Math.max(0, t)))) }],
        MoveTowards: [{ a: [V3, V3, F], r: V3, f: ([a, b, m]) => { const d = resta(b, a), n = largo(d); return n <= m || !n ? b : suma(a, por(d, m / n)); } }]
      },
      inst: { x: { t: F }, y: { t: F }, z: { t: F }, magnitude: { t: F, g: v => fr(largo(v)) }, normalized: { t: V3, g: v => { const n = largo(v); return n > 1e-5 ? por(v, 1 / n) : V(0, 0, 0); } } },
      aun: ['Normalize', 'sqrMagnitude', 'Dot', 'Cross', 'Angle', 'SmoothDamp', 'ClampMagnitude', 'Slerp']
    },
    Quaternion: {
      struct: true, def: () => Q(0, 0, 0, 1),
      est: cte('Quaternion', { identity: Q(0, 0, 0, 1) }),
      estM: { Euler: [{ a: [F, F, F], r: 'Quaternion', f: ([x, y, z]) => euler(x, y, z) }, { a: [V3], r: 'Quaternion', f: ([v]) => euler(v.x, v.y, v.z) }] },
      inst: { x: { t: F }, y: { t: F }, z: { t: F }, w: { t: F }, eulerAngles: { t: V3, g: q => { const e = aEuler(q), p = v => (v + 360) % 360; return V(p(e.x), p(e.y), p(e.z)); } } },
      aun: ['Lerp', 'Slerp', 'LookRotation', 'AngleAxis', 'RotateTowards', 'Inverse']
    },
    Color: {
      struct: true, def: () => C(0, 0, 0, 0),
      ctor: [{ a: [F, F, F], f: ([r, g, b]) => C(r, g, b) }, { a: [F, F, F, F], f: ([r, g, b, a]) => C(r, g, b, a) }],
      est: cte('Color', COLORES),
      estM: {
        Lerp: [{ a: ['Color', 'Color', F], r: 'Color', f: ([a, b, t]) => { t = Math.min(1, Math.max(0, t)); const m = k => a[k] + (b[k] - a[k]) * t; return C(m('r'), m('g'), m('b'), m('a')); } }],
        HSVToRGB: [{ a: [F, F, F], r: 'Color', f: ([h, s, v]) => hsv(h, s, v) }]
      },
      inst: { r: { t: F }, g: { t: F }, b: { t: F }, a: { t: F } }
    },
    Transform: {
      objeto: true, componente: true,
      inst: {
        ...deComponente,
        position: { t: V3, g: o => mundoP(o.go), s: (o, v) => ponP(o.go, v) },
        localPosition: { t: V3, g: o => o.go.p, s: (o, v) => { o.go.p = v; } },
        rotation: { t: 'Quaternion', g: o => mundoQ(o.go), s: (o, q) => ponQ(o.go, q) },
        localRotation: { t: 'Quaternion', g: o => o.go.q, s: (o, q) => { o.go.q = qnorm(q); } },
        eulerAngles: { t: V3, g: o => tipos.Quaternion.inst.eulerAngles.g(mundoQ(o.go)), s: (o, v) => ponQ(o.go, euler(v.x, v.y, v.z)) },
        localScale: { t: V3, g: o => o.go.s, s: (o, v) => { o.go.s = v; } },
        forward: { t: V3, g: o => gira(mundoQ(o.go), V(0, 0, 1)) }, right: { t: V3, g: o => gira(mundoQ(o.go), V(1, 0, 0)) }, up: { t: V3, g: o => gira(mundoQ(o.go), V(0, 1, 0)) },
        parent: { t: 'Transform', g: o => o.go.padre ? o.go.padre.tr : null }
      },
      instM: {
        ...comunes,
        Translate: [{ a: [V3], r: 'void', f: (o, [v]) => mueve(o, v) }, { a: [V3, 'Space'], r: 'void', f: (o, [v, s]) => mueve(o, v, s === 'World') },
          { a: [F, F, F], r: 'void', f: (o, [x, y, z]) => mueve(o, V(x, y, z)) }, { a: [F, F, F, 'Space'], r: 'void', f: (o, [x, y, z, s]) => mueve(o, V(x, y, z), s === 'World') }],
        Rotate: [{ a: [V3], r: 'void', f: (o, [v]) => rota(o, v.x, v.y, v.z) }, { a: [V3, 'Space'], r: 'void', f: (o, [v, s]) => rota(o, v.x, v.y, v.z, s === 'World') },
          { a: [F, F, F], r: 'void', f: (o, [x, y, z]) => rota(o, x, y, z) }, { a: [F, F, F, 'Space'], r: 'void', f: (o, [x, y, z, s]) => rota(o, x, y, z, s === 'World') }],
        LookAt: [{ a: ['Transform'], r: 'void', f: (o, [t]) => { if (t) mira(o, mundoP(t.go)); } }, { a: [V3], r: 'void', f: (o, [v]) => mira(o, v) }]
      },
      aun: ['SetParent', 'GetChild', 'childCount', 'RotateAround', 'TransformDirection', 'TransformPoint', 'localEulerAngles', 'lossyScale', 'root', 'Find']
    },
    GameObject: {
      objeto: true,
      inst: { ...deComponente, activeSelf: { t: 'bool', g: o => o.activo }, activeInHierarchy: { t: 'bool', g: o => activo(o) } },
      instM: { ...comunes, SetActive: [{ a: ['bool'], r: 'void', f: (o, [v]) => { o.activo = v; } }] },
      estM: { Find: [{ a: ['string'], r: 'GameObject', f: ([n], e) => e.M.gos.find(g => g.nombre === n && activo(g)) || null }], FindWithTag: [{ a: ['string'], r: 'GameObject', f: ([n], e) => e.M.gos.find(g => g.tag === n && activo(g)) || null }] },
      aun: ['AddComponent', 'CreatePrimitive', 'FindGameObjectsWithTag', 'SendMessage']
    },
    Renderer: { objeto: true, componente: true, hijos: ['MeshRenderer'], inst: { ...deComponente, material: { t: 'Material', g: o => o.go.mat }, enabled: { t: 'bool', g: o => o.go.visible, s: (o, v) => { o.go.visible = v; } } }, instM: comunes },
    MeshRenderer: { objeto: true, componente: true, inst: { ...deComponente, material: { t: 'Material', g: o => o.go.mat }, enabled: { t: 'bool', g: o => o.go.visible, s: (o, v) => { o.go.visible = v; } } }, instM: comunes },
    Material: { objeto: true, inst: { color: { t: 'Color', g: o => o.go.color, s: (o, c) => { o.go.color = c; } } }, aun: ['SetColor', 'SetFloat', 'mainTexture'] },
    MonoBehaviour: { objeto: true, inst: { ...deComponente, enabled: { t: 'bool', g: o => o.on, s: (o, v) => { o.on = v; } } }, instM: comunes },
    Time: { est: { deltaTime: { t: F, g: e => e.M.dt }, time: { t: F, g: e => fr(e.M.tiempo) }, frameCount: { t: 'int', g: e => e.M.fotograma }, fixedDeltaTime: { t: F, g: () => fr(.02) } }, aun: ['timeScale', 'unscaledDeltaTime', 'realtimeSinceStartup'] },
    Input: { estM: { GetKey: tecla('puestas'), GetKeyDown: tecla('bajan'), GetKeyUp: tecla('suben'), GetAxis: [{ a: ['string'], r: F, f: ([n], e) => ejeDe(n, e.M) }], GetAxisRaw: [{ a: ['string'], r: F, f: ([n], e) => ejeDe(n, e.M, true) }] }, aun: ['GetMouseButton', 'GetMouseButtonDown', 'mousePosition', 'GetButton', 'GetButtonDown', 'anyKey', 'anyKeyDown', 'GetTouch'] },
    KeyCode: { enum: true, def: () => 'None', est: cte('KeyCode', { None: 'None', ...TECLAS }) },
    Space: { enum: true, est: cte('Space', { Self: 'Self', World: 'World' }) },
    Debug: { estM: { Log: escribe('log'), LogWarning: escribe('aviso'), LogError: escribe('error') }, aun: ['DrawLine', 'DrawRay', 'Break'] },
    Random: {
      est: { value: { t: F, g: e => fr(e.M.azar()) } },
      estM: { Range: [{ a: ['int', 'int'], r: 'int', f: ([a, b], e) => b > a ? a + Math.floor(e.M.azar() * (b - a)) : a }, { a: [F, F], r: F, f: ([a, b], e) => fr(a + e.M.azar() * (b - a)) }], ColorHSV: [{ a: [], r: 'Color', f: (_, e) => hsv(e.M.azar(), e.M.azar(), e.M.azar()) }] },
      aun: ['insideUnitSphere', 'insideUnitCircle', 'InitState']
    },
    Mathf: {
      est: { PI: { t: F, v: fr(Math.PI) }, Deg2Rad: { t: F, v: fr(RAD) }, Rad2Deg: { t: F, v: fr(1 / RAD) }, Infinity: { t: F, v: Infinity } },
      estM: {
        Sin: mat(Math.sin), Cos: mat(Math.cos), Tan: mat(Math.tan), Sqrt: mat(Math.sqrt), Floor: mat(Math.floor), Ceil: mat(Math.ceil), Round: mat(Math.round),
        Sign: mat(v => v < 0 ? -1 : 1), Clamp01: mat(v => Math.min(1, Math.max(0, v))),
        Abs: [{ a: ['int'], r: 'int', f: ([a]) => Math.abs(a) }, { a: [F], r: F, f: ([a]) => Math.abs(a) }],
        Min: [{ a: ['int', 'int'], r: 'int', f: ([a, b]) => Math.min(a, b) }, { a: [F, F], r: F, f: ([a, b]) => Math.min(a, b) }],
        Max: [{ a: ['int', 'int'], r: 'int', f: ([a, b]) => Math.max(a, b) }, { a: [F, F], r: F, f: ([a, b]) => Math.max(a, b) }],
        Clamp: [{ a: ['int', 'int', 'int'], r: 'int', f: ([v, a, b]) => v < a ? a : v > b ? b : v }, { a: [F, F, F], r: F, f: ([v, a, b]) => v < a ? a : v > b ? b : v }],
        Pow: [{ a: [F, F], r: F, f: ([a, b]) => fr(a ** b) }], Atan2: [{ a: [F, F], r: F, f: ([a, b]) => fr(Math.atan2(a, b)) }],
        Lerp: [{ a: [F, F, F], r: F, f: ([a, b, t]) => fr(a + (b - a) * Math.min(1, Math.max(0, t))) }],
        MoveTowards: [{ a: [F, F, F], r: F, f: ([a, b, m]) => Math.abs(b - a) <= m ? b : fr(a + Math.sign(b - a) * m) }],
        PingPong: [{ a: [F, F], r: F, f: ([t, l]) => { const r = ((t % (2 * l)) + 2 * l) % (2 * l); return fr(l - Math.abs(r - l)); } }],
        Repeat: [{ a: [F, F], r: F, f: ([t, l]) => fr(((t % l) + l) % l) }],
        RoundToInt: [{ a: [F], r: 'int', f: ([a]) => Math.round(a) }], FloorToInt: [{ a: [F], r: 'int', f: ([a]) => Math.floor(a) }], CeilToInt: [{ a: [F], r: 'int', f: ([a]) => Math.ceil(a) }]
      },
      aun: ['PerlinNoise', 'SmoothDamp', 'SmoothStep', 'LerpAngle', 'InverseLerp', 'DeltaAngle']
    }
  };
  const api = {
    tipos,
    aun: ['Vector2', 'Vector4', 'Rigidbody', 'Rigidbody2D', 'Collider', 'Collider2D', 'BoxCollider', 'SphereCollider', 'Collision', 'Collision2D', 'AudioSource', 'AudioClip', 'Animator', 'Camera', 'Light', 'Sprite', 'SpriteRenderer', 'Physics', 'Physics2D',
      'List', 'Dictionary', 'IEnumerator', 'StartCoroutine', 'WaitForSeconds', 'Instantiate', 'Destroy', 'SceneManager', 'ScriptableObject', 'Text', 'TextMeshProUGUI', 'Button', 'Canvas', 'Cursor', 'Application', 'PlayerPrefs', 'ParticleSystem', 'LineRenderer', 'AnimationCurve', 'Invoke', 'InvokeRepeating', 'FindObjectOfType', 'Ray', 'RaycastHit', 'Screen', 'UnityEvent', 'char', 'long', 'byte'],
    operadores: {
      '+': [[V3, V3, V3, suma]], '-': [[V3, V3, V3, resta]], '/': [[V3, F, V3, (a, n) => por(a, 1 / n)]],
      '*': [[V3, F, V3, por], [F, V3, V3, (n, a) => por(a, n)], ['Color', F, 'Color', (c, n) => C(c.r * n, c.g * n, c.b * n, c.a * n)], ['Quaternion', 'Quaternion', 'Quaternion', qpor], ['Quaternion', V3, V3, gira]]
    },
    yo: {   // lo que un script puede usar directamente, porque es un MonoBehaviour
      props: { transform: { t: 'Transform', g: I => I.go.tr }, gameObject: { t: 'GameObject', g: I => I.go }, name: { t: 'string', g: I => I.go.nombre, s: (I, v) => { I.go.nombre = v; } }, tag: { t: 'string', g: I => I.go.tag, s: (I, v) => { I.go.tag = v; } }, enabled: { t: 'bool', g: I => I.on, s: (I, v) => { I.on = v; } } },
      metodos: { GetComponent: [], CompareTag: [{ a: ['string'], r: 'bool', f: (I, [t]) => I.go.tag === t }], print: [{ a: ['object'], r: 'void', f: (I, a, e) => tipos.Debug.estM.Log[0].f(a, e) }] }
    },
    componente: (g, t) => t === 'Transform' ? g.tr : g.dibuja ? g.rend : null
  };

  // ---------- El proyecto ----------
  const clona = o => JSON.parse(JSON.stringify(o));
  const MALLAS = ['cube', 'sphere', 'plane', 'cylinder', 'camera', 'light', null];
  const objeto = (id, nombre, malla, mas = {}) => ({ id, nombre, activo: true, tag: 'Untagged', padre: null, malla, pos: [0, 0, 0], rot: [0, 0, 0], esc: [1, 1, 1], color: '#c8c8c8', comp: [], ...mas });
  const nuevoId = p => p.objetos.reduce((m, o) => Math.max(m, o.id), 0) + 1;
  // «Cube», «Cube (1)», «Cube (2)»…
  function nombreLibre(p, n) {
    const usados = new Set(p.objetos.map(o => o.nombre)), base = n.replace(/ \(\d+\)$/, '');
    if (!usados.has(n)) return n;
    for (let i = 1; ; i++) if (!usados.has(`${base} (${i})`)) return `${base} (${i})`;
  }
  const PLANTILLA = n => `using UnityEngine;\n\npublic class ${n} : MonoBehaviour\n{\n    // Se ejecuta una vez, al empezar\n    void Start()\n    {\n        \n    }\n\n    // Se ejecuta en cada fotograma\n    void Update()\n    {\n        \n    }\n}\n`;
  const proyectoNuevo = () => ({
    nombre: 'SinTitulo_final_v2_BUENO',
    objetos: [
      objeto(1, 'Main Camera', 'camera', { tag: 'MainCamera', pos: [0, 8.5, -9], rot: [45, 0, 0] }),
      objeto(2, 'Directional Light', 'light', { pos: [0, 3, 0], rot: [50, -30, 0] }),
      objeto(3, 'Suelo', 'plane', { esc: [1.5, 1, .8], color: '#8d8d8d' }),
      objeto(4, 'Cube', 'cube', { tag: 'Player' })
    ],
    archivos: {}
  });

  // Comprueba un proyecto importado y se queda solo con lo que entiende. Devuelve null si no lo es.
  function valida(x) {
    try {
      if (!x || !Array.isArray(x.objetos) || typeof x.archivos !== 'object' || x.objetos.length > 300) return null;
      const n3 = (v, d) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) ? v.map(Number) : d;
      const ids = new Set();
      const p = { nombre: String(x.nombre || 'Sin título').slice(0, 60), objetos: [], archivos: {} };
      for (const [k, v] of Object.entries(x.archivos).slice(0, 60)) if (/^[\p{L}_][\p{L}\p{N}_]*\.cs$/u.test(k) && typeof v === 'string' && v.length < 1e5) p.archivos[k] = v;
      const val = v => v === null || ['number', 'boolean', 'string'].includes(typeof v) ? v : Array.isArray(v) ? v.slice(0, 200).map(val) : typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k, n]) => ['x', 'y', 'z', 'w', 'r', 'g', 'b', 'a', 'ref'].includes(k) && Number.isFinite(n))) : null;
      for (const o of x.objetos) {
        if (!Number.isInteger(o.id) || ids.has(o.id) || !MALLAS.includes(o.malla ?? null)) return null;
        ids.add(o.id);
        p.objetos.push(objeto(o.id, String(o.nombre || 'GameObject').slice(0, 60), o.malla ?? null, {
          activo: o.activo !== false, tag: String(o.tag || 'Untagged').slice(0, 30), padre: Number.isInteger(o.padre) ? o.padre : null,
          pos: n3(o.pos, [0, 0, 0]), rot: n3(o.rot, [0, 0, 0]), esc: n3(o.esc, [1, 1, 1]), color: /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#c8c8c8',
          comp: (Array.isArray(o.comp) ? o.comp : []).slice(0, 20).filter(c => c && p.archivos[c.script + '.cs'] !== undefined).map(c => ({ script: String(c.script), on: c.on !== false, val: Object.fromEntries(Object.entries(c.val && typeof c.val === 'object' ? c.val : {}).slice(0, 60).map(([k, v]) => [k, val(v)])) }))
        }));
      }
      for (const o of p.objetos) { if (!ids.has(o.padre)) o.padre = null; let k = o, n = 0; while (k && k.padre) { k = p.objetos.find(q => q.id === k.padre); if (++n > 50) return null; } }
      return p;
    } catch { return null; }
  }

  // Valores guardados del Inspector ↔ valores de C#
  const esRefT = t => t === 'GameObject' || (tipos[t] && tipos[t].componente);
  const EDITABLES = ['int', 'float', 'bool', 'string', 'Vector3', 'Color', 'GameObject', 'Transform', 'Renderer', 'MeshRenderer', 'KeyCode'];
  const seVe = c => c.visible && EDITABLES.includes(c.t.replace('[]', ''));
  const guarda = (v, t) => t.endsWith('[]') ? (v || []).map(x => guarda(x, t.slice(0, -2))) : esRefT(t) ? null : clona(v ?? null);
  const vale = (v, t) => {
    if (t.endsWith('[]')) return Array.isArray(v) && v.every(x => vale(x, t.slice(0, -2)));
    if (esRefT(t)) return v === null || (v && 'ref' in v);
    if (t === 'int') return Number.isInteger(v);
    if (t === 'float') return typeof v === 'number';
    if (t === 'bool') return typeof v === 'boolean';
    if (t === 'string' || t === 'KeyCode') return typeof v === 'string';
    return !!v && typeof v === 'object' && (t === V3 ? 'x' in v : 'r' in v);
  };

  // ---------- El motor: compila el proyecto y lo pone en marcha ----------
  class Motor {
    constructor(p, op = {}) {
      this.p = p;
      this.op = op;
      this.traza = null; this.valores = new Map();
      this.vivo = false;
      this.compila();
    }
    // Compila todos los archivos. Como en Unity, un error en cualquiera impide entrar en Play
    compila() {
      this.clases = {}; this.errores = []; this.avisos = [];
      for (const [archivo, src] of Object.entries(this.p.archivos)) {
        const r = CSharp.compila(src, api, archivo);
        r.errores.forEach(e => this.errores.push({ ...e, archivo }));
        r.avisos.forEach(e => this.avisos.push({ ...e, archivo }));
        if (r.clase) this.clases[archivo.replace(/\.cs$/, '')] = r.clase;
      }
      this.ok = !this.errores.length;
      if (this.ok) this.p.objetos.forEach(o => o.comp.forEach(c => this.pone(c)));
      return this.ok;
    }
    // Las variables visibles que ya tienen valor en el Inspector lo conservan: el del código solo cuenta la primera vez
    pone(c) {
      const k = this.clases[c.script];
      if (!k) return;
      const v = {};
      for (const f of k.campos) if (seVe(f)) v[f.nombre] = f.nombre in c.val && vale(c.val[f.nombre], f.t) ? c.val[f.nombre] : guarda(f.ini(), f.t);
      c.val = v;
    }
    reset(c) { c.val = {}; this.pone(c); }

    play() {
      if (!this.ok) return false;
      const p = this.p;
      this.gos = p.objetos.map(o => {
        const g = { id: o.id, nombre: o.nombre, activo: o.activo, tag: o.tag, malla: o.malla, dibuja: !!o.malla && o.malla !== 'camera' && o.malla !== 'light', visible: true,
          p: V(...o.pos), q: euler(...o.rot), s: V(...o.esc), color: deHex(o.color), padreId: o.padre };
        g.tr = { go: g }; g.rend = { go: g }; g.mat = { go: g };
        return g;
      });
      this.gos.forEach(g => { g.padre = this.gos.find(x => x.id === g.padreId) || null; });
      const real = (v, t) => {
        if (t.endsWith('[]')) return (v || []).map(x => real(x, t.slice(0, -2)));
        if (!esRefT(t)) return clona(v);
        const g = v && this.gos.find(x => x.id === v.ref);
        return !g ? null : t === 'GameObject' ? g : api.componente(g, t);
      };
      p.objetos.forEach((o, i) => {
        this.gos[i].comps = o.comp.filter(c => this.clases[c.script]).map(c => {
          const k = this.clases[c.script], I = { go: this.gos[i], on: c.on, k, c, f: {}, archivo: c.script + '.cs' };
          for (const f of k.campos) I.f[f.nombre] = seVe(f) && f.nombre in c.val ? real(c.val[f.nombre], f.t) : f.ini();
          return I;
        });
      });
      this.real = real;
      this.tiempo = 0; this.fotograma = 0; this.dt = 0; this.resto = 0;
      this.teclas = { puestas: new Set(), bajan: new Set(), suben: new Set() };
      this.ejes = { Horizontal: 0, Vertical: 0 };
      this.semilla = this.op.semilla ?? (Math.random() * 2 ** 31 | 0);
      this.vivo = true; this.roto = null;
      return true;
    }
    stop() { this.vivo = false; this.gos = null; }
    azar() { let t = this.semilla += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }

    tecla(code, baja) {
      if (!this.vivo) return;
      const t = this.teclas;
      if (baja) { if (!t.puestas.has(code)) t.bajan.add(code); t.puestas.add(code); } else if (t.puestas.delete(code)) t.suben.add(code);
    }
    crudo(n) {
      const h = c => c.some(k => this.teclas.puestas.has(k)) ? 1 : 0;
      return n === 'Horizontal' ? h(['KeyD', 'ArrowRight']) - h(['KeyA', 'ArrowLeft']) : h(['KeyW', 'ArrowUp']) - h(['KeyS', 'ArrowDown']);
    }
    log(nivel, txt, linea, I, mas) { this.op.log && this.op.log({ nivel, txt, linea, archivo: I && I.archivo, go: I && I.go.id, quien: I && I.go.nombre, ...mas }); }

    // Llama a una función del script si existe. Un error corta esa función, pero el juego sigue, como en Unity
    llama(I, m) {
      const f = I.k.metodos.get(m);
      if (!f || f.ps.length || this.roto) return;
      this.gasto = 200000; this.hondo = 0;
      const tz = this.traza;
      if (tz && this.deTraza && !this.deTraza(I)) this.traza = null;   // solo se sigue el script que está abierto
      try { f.corre(I, this, []); } catch (x) {
        if (!x.cs) throw x;
        this.log('error', `${x.tipo}: ${x.message}`, x.linea, I, { es: x.es, nota: x.nota, tipo: x.tipo });
        if (x.tipo === 'BucleSinFin') { this.roto = x; I.on = false; }
      }
      this.traza = tz;
    }
    // Un fotograma. dt son los segundos que han pasado desde el anterior
    tick(dt) {
      if (!this.vivo || this.roto) return;
      this.dt = fr(dt); this.fotograma++;
      if (this.fotograma > 1) this.tiempo += dt;
      if (this.traza) { this.traza.length = 0; this.valores.clear(); }
      for (const n of ['Horizontal', 'Vertical']) {   // GetAxis llega a 1 poco a poco, y vuelve igual
        const c = this.crudo(n), v = this.ejes[n], m = 3 * dt;
        const base = c && Math.sign(c) === -Math.sign(v) ? 0 : v;
        this.ejes[n] = fr(Math.abs(c - base) <= m ? c : base + Math.sign(c - base) * m);
      }
      const todos = f => { for (const g of this.gos) for (const I of g.comps) if (activo(g) && (I.on || (f === 'Awake'))) { if (f === 'Awake' || f === 'Start') { const k = 'ya' + f; if (I[k]) continue; I[k] = true; } this.llama(I, f); } };
      todos('Awake'); todos('Start');
      this.resto += dt;
      for (let n = 0; this.resto >= .02 && n < 10; n++) { this.resto -= .02; todos('FixedUpdate'); }
      todos('Update'); todos('LateUpdate');
      this.teclas.bajan.clear(); this.teclas.suben.clear();
    }

    // Lo que hay que dibujar ahora mismo, en coordenadas del mundo
    escena() {
      const l = this.vivo ? this.gos : enEscena(this.p);
      return l.map(g => ({ id: g.id, nombre: g.nombre, malla: g.malla, ve: activo(g) && g.visible !== false, p: mundoP(g), q: mundoQ(g), s: mundoS(g), color: g.color }));
    }
  }
  const enEscena = p => {
    const l = p.objetos.map(o => ({ id: o.id, nombre: o.nombre, malla: o.malla, activo: o.activo, p: V(...o.pos), q: euler(...o.rot), s: V(...o.esc), color: deHex(o.color), padreId: o.padre }));
    l.forEach(g => { g.padre = l.find(x => x.id === g.padreId) || null; });
    return l;
  };

  // Prueba el proyecto aparte, sin tocar el de quien juega. Sirve para comprobar los pasos por lo que ocurre, no por cómo está escrito.
  //   seg, fps, teclas: ['KeyD'], coloca: { Cube: [x, y, z] } (después de Start), valores: { 'Script.variable': valor }, cada: función por fotograma
  function simula(p, { seg = 1, fps = 60, teclas = [], coloca, valores, cada } = {}) {
    const logs = [], q = clona(p);
    const m = new Motor(q, { semilla: 7, log: l => logs.push({ ...l, f: m.fotograma }) });
    const r = { ok: m.ok, errores: m.errores, logs, m, camino: {} };
    if (!m.ok) return r;
    if (valores) for (const o of q.objetos) for (const c of o.comp) for (const k in valores) { const [s, v] = k.split('.'); if (s === c.script && v in c.val) c.val[v] = valores[k]; }
    m.play();
    teclas.forEach(t => m.tecla(t, true));
    const go = n => m.gos.find(g => g.nombre === n);
    for (let i = 0; i < Math.round(seg * fps) + 1; i++) {
      m.tick(i ? 1 / fps : 0);
      if (!i && coloca) for (const n in coloca) if (go(n)) ponP(go(n), V(...coloca[n]));
      for (const g of m.gos) (r.camino[g.nombre] ||= []).push({ ...mundoP(g), q: mundoQ(g), giro: aEuler(mundoQ(g)).y, activo: activo(g), color: aHex(g.color) });
      if (cada) cada(m, i);
      if (m.roto) break;
    }
    r.fallos = logs.filter(l => l.nivel === 'error');
    r.dichos = logs.filter(l => l.nivel !== 'error').map(l => l.txt);
    r.go = go;
    r.ini = n => r.camino[n] && r.camino[n][0];
    r.fin = n => r.camino[n] && r.camino[n].at(-1);
    return r;
  }

  root.Unity = { Motor, simula, api, proyectoNuevo, objeto, nuevoId, nombreLibre, PLANTILLA, valida, clona, seVe, esRefT, guarda, V, euler, aEuler, gira, qpor, deHex, aHex, mundoP, mundoQ, ponP, enEscena, activo, suma, qnorm, qinv, mundoS, eje, EDITABLES };
  if (typeof module !== 'undefined') module.exports = root.Unity;
})(typeof window !== 'undefined' ? window : globalThis);
