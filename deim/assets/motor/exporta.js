// Llevarse el proyecto a Unity: los scripts tal cual y uno más, para el editor, que monta la escena con sus objetos y sus valores.
// No toca la página: devuelve texto y bytes.
(root => {
  const U = root.Unity || require('./unity.js');
  const f = n => { const s = String(+(+n).toFixed(4)); return s + 'f'; };
  const v3 = a => `new Vector3(${a.map(f).join(', ')})`;
  const txt = s => JSON.stringify(String(s)).replace(/[\u2028\u2029]/g, ' ');
  const col = h => { const c = U.deHex(h); return `new Color(${[c.r, c.g, c.b].map(f).join(', ')})`; };

  function montar(p) {
    const m = new U.Motor(U.clona(p)), L = [], id = o => 'o' + o.id;
    const PRIM = { cube: 'Cube', sphere: 'Sphere', plane: 'Plane', cylinder: 'Cylinder' };
    for (const o of m.p.objetos) {
      const v = id(o);
      L.push(PRIM[o.malla] ? `GameObject ${v} = GameObject.CreatePrimitive(PrimitiveType.${PRIM[o.malla]});` : `GameObject ${v} = new GameObject();`);
      L.push(`${v}.name = ${txt(o.nombre)};`);
      if (PRIM[o.malla]) L.push(`Pinta(${v}, ${col(o.color)});`);
      if (o.malla === 'camera') L.push(`Camera c${o.id} = ${v}.AddComponent<Camera>();`, `c${o.id}.clearFlags = CameraClearFlags.SolidColor;`, `c${o.id}.backgroundColor = new Color(0.19f, 0.25f, 0.31f);`, `${v}.AddComponent<AudioListener>();`);
      if (o.malla === 'light') L.push(`Light l${o.id} = ${v}.AddComponent<Light>();`, `l${o.id}.type = LightType.Directional;`, `l${o.id}.shadows = LightShadows.Soft;`);
      if (['MainCamera', 'Player', 'Respawn', 'Finish', 'EditorOnly', 'GameController'].includes(o.tag)) L.push(`${v}.tag = ${txt(o.tag)};`);
      L.push('');
    }
    for (const o of m.p.objetos) {
      const v = id(o);
      if (o.padre) L.push(`${v}.transform.SetParent(o${o.padre}.transform, false);`);
      L.push(`${v}.transform.localPosition = ${v3(o.pos)};`, `${v}.transform.localRotation = Quaternion.Euler(${o.rot.map(f).join(', ')});`, `${v}.transform.localScale = ${v3(o.esc)};`);
    }
    L.push('');
    let n = 0;
    const PROP = { int: 'intValue', float: 'floatValue', bool: 'boolValue', string: 'stringValue', Vector3: 'vector3Value', Color: 'colorValue', KeyCode: 'intValue' };
    const valor = (x, t) => {
      if (U.esRefT(t)) { const o = x && m.p.objetos.find(q => q.id === x.ref); return !o ? 'null' : t === 'GameObject' ? id(o) : t === 'Transform' ? id(o) + '.transform' : `${id(o)}.GetComponent<${t}>()`; }
      if (t === 'float') return f(x);
      if (t === 'string') return txt(x);
      if (t === 'Vector3') return v3([x.x, x.y, x.z]);
      if (t === 'Color') return `new Color(${[x.r, x.g, x.b, x.a ?? 1].map(f).join(', ')})`;
      if (t === 'KeyCode') return `(int)KeyCode.${Object.entries(U.api.tipos.KeyCode.est).find(([, e]) => e.v === x)?.[0] || 'None'}`;
      return String(x);
    };
    for (const o of m.p.objetos) for (const c of o.comp) {
      const k = m.clases[c.script];
      if (!k) continue;
      const s = 's' + ++n;
      L.push(`SerializedObject ${s} = new SerializedObject(${id(o)}.AddComponent<${k.nombre}>());`);
      for (const x of k.campos) if (U.seVe(x) && x.nombre in c.val) {
        const t = x.t.replace('[]', ''), pr = U.esRefT(t) ? 'objectReferenceValue' : PROP[t], de = `${s}.FindProperty(${txt(x.nombre)})`, y = c.val[x.nombre];
        if (x.t.endsWith('[]')) { L.push(`${de}.arraySize = ${y.length};`); y.forEach((e, i) => L.push(`${de}.GetArrayElementAtIndex(${i}).${pr} = ${valor(e, t)};`)); } else L.push(`${de}.${pr} = ${valor(y, t)};`);
      }
      if (!c.on) L.push(`${s}.FindProperty("m_Enabled").boolValue = false;`);
      L.push(`${s}.ApplyModifiedPropertiesWithoutUndo();`);
    }
    m.p.objetos.filter(o => !o.activo).forEach(o => L.push(`${id(o)}.SetActive(false);`));
    return `// Monta en una escena nueva el proyecto que hiciste en el simulador.
// Tiene que estar en una carpeta llamada Editor. En Unity: menú Herramientas > Montar escena.
using UnityEngine;
using UnityEditor;
using UnityEditor.SceneManagement;

public static class MontarEscena
{
    [MenuItem("Herramientas/Montar escena")]
    static void Montar()
    {
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        EditorSceneManager.NewScene(NewSceneSetup.EmptyScene);

${L.map(l => (l ? '        ' + l : '')).join('\n')}
        EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());
        Debug.Log("Escena montada. Guárdala con Ctrl+S.");
    }

    static void Pinta(GameObject go, Color color)
    {
        // El material depende de si el proyecto usa URP o el render integrado
        Shader s = Shader.Find("Universal Render Pipeline/Lit");
        if (UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline == null || s == null) s = Shader.Find("Standard");
        Material m = new Material(s);
        m.color = color;
        if (!AssetDatabase.IsValidFolder("Assets/Materiales")) AssetDatabase.CreateFolder("Assets", "Materiales");
        AssetDatabase.CreateAsset(m, AssetDatabase.GenerateUniqueAssetPath("Assets/Materiales/" + go.name + ".mat"));
        go.GetComponent<Renderer>().sharedMaterial = m;
    }
}
`;
  }

  const LEEME = p => `${p.nombre}

Cómo llevarlo a Unity
1. Crea un proyecto 3D nuevo.
2. Copia el contenido de la carpeta Assets de este .zip dentro de la carpeta Assets de tu proyecto.
3. Espera a que compile. En el menú de arriba aparece Herramientas > Montar escena.
4. Guarda la escena y dale a Play. Haz clic en Game antes de usar el teclado.

Si el teclado no responde y la consola habla de "Input System":
Edit > Project Settings > Player > Active Input Handling > Both. Unity se reinicia.
`;

  // ---------- Un .zip sin comprimir ----------
  const TABLA = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = TABLA[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  function zip(archivos) {
    const cod = new TextEncoder(), partes = [], indice = [];
    let pos = 0;
    const num = l => { const b = new Uint8Array(l.reduce((n, [t]) => n + t, 0)), d = new DataView(b.buffer); let i = 0; for (const [t, v] of l) { t === 2 ? d.setUint16(i, v, true) : d.setUint32(i, v, true); i += t; } return b; };
    for (const [nombre, t] of Object.entries(archivos)) {
      const n = cod.encode(nombre), b = cod.encode(t), c = crc(b), com = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, b.length], [4, b.length], [2, n.length], [2, 0]];
      partes.push(num([[4, 0x04034b50], ...com]), n, b);
      indice.push(num([[4, 0x02014b50], [2, 20], ...com, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n);
      pos += 30 + n.length + b.length;
    }
    const tam = indice.reduce((n, b) => n + b.length, 0), c = Object.keys(archivos).length;
    const todo = [...partes, ...indice, num([[4, 0x06054b50], [2, 0], [2, 0], [2, c], [2, c], [4, tam], [4, pos], [2, 0]])];
    const r = new Uint8Array(todo.reduce((n, b) => n + b.length, 0));
    let i = 0;
    for (const b of todo) { r.set(b, i); i += b.length; }
    return r;
  }
  function paquete(p) {
    const a = { 'LEEME.txt': LEEME(p), 'Assets/Editor/MontarEscena.cs': montar(p) };
    for (const [n, s] of Object.entries(p.archivos)) a['Assets/Scripts/' + n] = s;
    return zip(a);
  }
  root.Exporta = { montar, zip, paquete };
  if (typeof module !== 'undefined') module.exports = root.Exporta;
})(typeof window !== 'undefined' ? window : globalThis);
