// Los capítulos y los informes de errores del simulador. No toca la página: se comprueba con tools/probar-motor.js.
//
// Un paso:
//   que      la situación, en una o dos frases          tarea    lo que hay que hacer (una sola cosa)
//   mira     dónde hacerlo: escena, game, script, hierarchy, inspector, project, console, play, stop, step, fps, guardar, nombre
//   antes    (p, h) prepara el proyecto al llegar: h.mete(archivo, dónde, líneas) añade código sin tocar el que ya hay
//   revisa   c => [[¿está bien?, lo que se pide, qué ha pasado si no], …]. El paso se cumple cuando todo está bien
//   porque   lo que se aprende, al cumplirlo (texto o función)
//   pistas   [una pregunta, dónde mirar]   sol  la solución, para la tercera pista
//   notas    páginas del cuaderno que se escriben al cumplirlo (cuaderno.js)
//   resuelve (p, ui) lo resuelve; lo usan el test y los proyectos de ejemplo
// En `c`: p (proyecto), m (motor, ya compilado), ui (lo que se ha hecho en el editor), sim(opciones), src(archivo), obj(nombre), val(objeto, script), memo
(root => {
  const U = root.Unity || require('./unity.js'), CS = root.CSharp || require('./csharp.js');
  const P = 'Protagonista.cs', R = 'Recoger.cs';
  const n1 = v => String(+v.toFixed(2)).replace('-0', '0').replace(/^0(\.\d+)$/, '0$1');
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const sinCom = s => (s || '').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
  const veces = (s, re) => (sinCom(s).match(re) || []).length;
  const busca = (p, n) => p.objetos.find(o => o.nombre === n);
  const pon = (p, a, b, archivo = P) => { const s = p.archivos[archivo]; if (!s.includes(a)) throw new Error(`No encuentro «${a}» en ${archivo}:\n${s}`); p.archivos[archivo] = s.replace(a, () => b); };
  const otros = p => p.objetos.filter(o => o.malla === 'cube' && o.nombre !== 'Cube');
  const monedas = p => p.objetos.filter(o => /^Moneda/.test(o.nombre));
  const comp = (o, s) => o && o.comp.find(c => c.script === s);
  const crea = (p, nombre, malla, mas) => { const o = U.objeto(U.nuevoId(p), nombre, malla, mas); p.objetos.push(o); return o; };
  const h = { mete: (p, a, d, l) => { p.archivos[a] = CS.inserta(p.archivos[a] === undefined ? U.PLANTILLA(a.replace('.cs', '')) : p.archivos[a], d, l); } };
  const giro = c => { let g = 0; for (let i = 1; i < c.length; i++) { const a = c[i - 1].q, b = c[i].q; g += 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w))) * 180 / Math.PI; } return g; };
  const recorre = (c, op) => { const r = c.sim(op); return r.fin('Cube').x - r.ini('Cube').x; };
  const iguales = l => Math.max(...l) - Math.min(...l) < .06 * Math.max(...l.map(Math.abs), .01);
  const tresFps = (c, f) => [30, 60, 144].map(fps => f(c, { seg: 2, fps }));

  const MONEDA = { malla: 'cylinder', rot: [90, 0, 0], esc: [.7, .05, .7], color: '#ffc400' };
  const ROTADOR = `using UnityEngine;

public class Rotador : MonoBehaviour
{
    // TODO: en mi ordenador giraba perfecto
    void Update()
    {
        transform.Rotate(0f, 2f, 0f, Space.World);
    }
}
`;
  const OLA = `using UnityEngine;

public class Ola : MonoBehaviour
{
    public Transform[] cubos;
    public float velocidad = 2f;
    public float amplitud = 2.5f;

    void Update()
    {
        for (int i = 0; i < 1; i++)
        {
            float z = Mathf.Sin(Time.time * velocidad) * amplitud;
            cubos[i].position = new Vector3(cubos[i].position.x, 0.5f, z);
        }
    }
}
`;
  const RECOGER = `using UnityEngine;

public class Recoger : MonoBehaviour
{
    public GameObject moneda;

    void Update()
    {
        float distancia = Vector3.Distance(transform.position, moneda.transform.position);

        if (distancia < 1f)
        {
            // TODO: esconde la moneda
        }
    }
}
`;
  // Lleva a Cube por encima de cada moneda y después adonde se diga
  const ruta = (p, luego = []) => {
    const l = monedas(p).map(o => o.nombre);
    return m => { const i = m.fotograma, g = n => m.gos.find(x => x.nombre === n), k = i / 10;
      if (!Number.isInteger(k) || !k) return;
      if (k <= l.length) U.ponP(g('Cube'), U.mundoP(g(l[k - 1]))); else for (const [a, f] of luego) if (k === l.length + a) f(m, g); };
  };
  const alaSalida = (m, g) => U.ponP(g('Cube'), U.mundoP(g('Salida')));

  // ==================================================================================================
  const CAPITULOS = [
    {
      id: 'c1', titulo: 'El cubo por defecto', resumen: 'Play, Stop, Hierarchy e Inspector', seccion: ['unity1', 'interfaz'],
      llevas: ['Una escena se compone de GameObjects.', 'Cada GameObject es un contenedor de componentes, y todos tienen un Transform.', 'Lo que cambias con el juego en marcha se pierde al parar.'],
      piensa: 'Si un GameObject es solo un contenedor, ¿qué componentes tendría una lámpara? ¿Y una puerta?',
      pasos: [
        { que: 'Alguien dejó este proyecto a medias: un suelo, una cámara, una luz y un cubo gris. Vamos a convertirlo en un juego.', tarea: 'Pulsa **Play** para ver qué hace.', mira: 'play',
          revisa: c => [[c.ui.play, 'El juego se ha puesto en marcha', 'Todavía no has pulsado Play.']],
          porque: 'No pasa nada, y es correcto. **Un GameObject no hace nada por sí solo**: alguien tiene que programarlo. De eso va todo esto.',
          pistas: ['¿Dónde está el botón de reproducir de cualquier programa?', 'Arriba, en el centro: el triángulo.'], notas: ['play', 'escena'], resuelve: (p, ui) => { ui.play = 1; } },
        { que: 'La interfaz se ha teñido: es la señal de que el juego está corriendo.', tarea: 'Vuelve a pulsar el botón para **parar**.', mira: 'play',
          revisa: c => [[c.ui.stop || c.ui.parado, 'El juego está parado', 'El juego sigue en marcha.']],
          porque: 'Se construye con el juego **parado** y se prueba en **Play**. Vas a ir de un modo al otro todo el rato.',
          pistas: ['¿Qué botón está encendido?', 'El mismo de antes: ahora sirve para parar.'], resuelve: (p, ui) => { ui.stop = 1; } },
        { que: 'Ha aparecido la **Hierarchy**: la lista de todo lo que hay en la escena.', tarea: 'Selecciona **Cube** en la lista.', mira: 'hierarchy',
          revisa: c => [[c.ui.sel === 'Cube', 'Cube está seleccionado', c.ui.sel ? `Has seleccionado ${c.ui.sel}. Busca Cube.` : 'No hay nada seleccionado.']],
          porque: 'Todo lo que hay en la lista es un **GameObject**: también la cámara y la luz. Se puede seleccionar aquí o tocándolo en la escena.',
          pistas: ['¿Qué nombre tiene el protagonista?', 'Es el último de la lista de la izquierda.'], notas: ['gameobject'], resuelve: (p, ui) => { ui.sel = 'Cube'; } },
        { que: 'A la derecha está el **Inspector**: los componentes de lo que tienes seleccionado. Cube está hundido en el suelo hasta la mitad.', tarea: 'En **Transform**, pon la **Y** de Position a `0.5`.', mira: 'inspector',
          revisa: c => { const o = c.obj('Cube'); return [[o && Math.abs(o.pos[1] - .5) < .06, 'Cube apoya en el suelo (Y = 0.5)', o ? `La Y está en ${n1(o.pos[1])}.${o.pos[1] > .55 ? ' Ahora flota.' : ' Sigue hundido.'}` : 'No encuentro a Cube.']]; },
          porque: 'La posición marca el **centro** del cubo. Mide 1 de alto, así que para apoyarse necesita estar a 0.5: la mitad.',
          pistas: ['El cubo mide 1. ¿A qué altura está su centro cuando toca el suelo?', 'Inspector → Transform → Position → la casilla Y. También puedes arrastrar la letra.'], notas: ['transform', 'componente'], resuelve: p => { busca(p, 'Cube').pos[1] = .5; } },
        { que: 'Con el juego en marcha también se puede tocar el Inspector. Tiene trampa.', tarea: 'Pulsa **Play**, cambia la posición de Cube en el Inspector y **para**.', mira: 'inspector',
          revisa: c => [[c.ui.tocaPlay, 'Has cambiado algo con el juego en marcha', 'Aún no has cambiado nada durante el Play.'], [c.ui.tocaPlay && c.ui.stopTrasTocar, 'Has parado y has visto qué ocurre', 'Ahora para el juego y mira a Cube.']],
          porque: 'Cube vuelve a su sitio. **Lo que cambias en Play se pierde al parar.** Sirve para probar sin miedo; si algo te gusta, apúntalo y repítelo con el juego parado.',
          pistas: ['¿En qué orden: Play, cambiar, parar?', 'Con la interfaz teñida, arrastra la X de Position. Luego pulsa el botón de parar.'], notas: ['pierde'], resuelve: (p, ui) => { ui.tocaPlay = ui.stopTrasTocar = 1; } },
        { que: 'Ese gris es el color de «todavía no lo he pensado».', tarea: 'Elige un **color** para Cube en su **Mesh Renderer**.', mira: 'inspector',
          revisa: c => [[c.obj('Cube') && c.obj('Cube').color !== '#c8c8c8', 'Cube tiene color propio', 'Cube sigue gris.']],
          porque: 'El **Transform** dice dónde está; el **Renderer**, cómo se ve. Cada componente se ocupa de una sola cosa.',
          pistas: ['¿Qué componente se encarga de dibujar?', 'Inspector → Mesh Renderer → Color.'], notas: ['renderer'], resuelve: p => { busca(p, 'Cube').color = '#ff5a00'; } }
      ]
    },
    {
      id: 'c2', titulo: 'Tiene voz', resumen: 'Scripts, Start y la Console', seccion: ['unity1', 'script'],
      llevas: ['Un script es un componente más: no hace nada hasta que se lo pones a un GameObject.', '`Start` se ejecuta una vez, al empezar.', '`Debug.Log` escribe en la Console: es tu manera de preguntarle cosas al código.'],
      piensa: '¿Qué escribirías en la Console para saber si una parte de tu código se está ejecutando?',
      pasos: [
        { que: 'Para que Cube haga algo hay que escribirle un **script**. Vive en la carpeta Assets, en **Project**.', tarea: 'En **Project**, pulsa **+ Script** y llámalo `Protagonista`.', mira: 'project',
          revisa: c => { const l = Object.keys(c.p.archivos); return [[l.includes(P), 'Existe el script Protagonista', l.length ? `Has creado ${l.join(', ')}. Tiene que llamarse Protagonista, con P mayúscula.` : 'Aún no hay ningún script.']]; },
          porque: 'Ya trae lo mínimo: la línea `using UnityEngine;`, una **clase** con el nombre del archivo y dos funciones vacías, `Start` y `Update`.',
          pistas: ['¿En qué panel están los archivos?', 'Abajo, pestaña Project, botón «+ Script».'], notas: ['script', 'monobehaviour', 'using'], resuelve: p => { p.archivos[P] = U.PLANTILLA('Protagonista'); } },
        { que: 'El script existe, pero no es de nadie. Es un componente: hay que ponérselo a un objeto.', tarea: 'Con Cube seleccionado, pulsa **Add Component** y elige `Protagonista`.', mira: 'inspector',
          revisa: c => [[comp(c.obj('Cube'), 'Protagonista'), 'Cube tiene el componente Protagonista', (() => { const o = c.p.objetos.find(x => comp(x, 'Protagonista')); return o ? `Se lo has puesto a ${o.nombre}. Selecciona Cube y repite.` : 'Cube todavía no lo tiene.'; })()]],
          porque: 'Mismo script, muchos objetos: se lo puedes poner a varios y cada uno llevará **su propia copia** de los valores.',
          pistas: ['¿Dónde se ven los componentes de un objeto?', 'Abajo del todo en el Inspector. También puedes arrastrar el archivo desde Project hasta el nombre de Cube.'], notas: ['addcomponent'], resuelve: p => { busca(p, 'Cube').comp.push({ script: 'Protagonista', on: true, val: {} }); } },
        { que: 'Hay una línea nueva dentro de `Start`, con el texto vacío.', tarea: 'Escribe entre las comillas lo primero que dirá Cube. **Guarda** (Ctrl+S) y dale a Play.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Start' }, ['Debug.Log("");  // TODO: ¿qué dice?']),
          revisa: c => { const r = c.sim({ seg: .2 }), d = r.dichos.filter(x => x.trim()); return [[d.length, 'Cube dice algo al empezar', 'El texto sigue vacío, o no se ha guardado.'], [c.ui.play, 'Lo has probado en Play', 'Falta darle a Play para leerlo en la Console.']]; },
          porque: '`Debug.Log` escribe en la **Console**. Sale una sola vez porque `Start` se ejecuta **una sola vez**, cuando el objeto empieza a existir.',
          pistas: ['¿Qué hay entre las dos comillas?', 'Escribe entre " y ". Un punto junto al nombre del archivo avisa de que falta guardar.'], sol: 'Debug.Log("Hola. Sí, tú.");', notas: ['start', 'debuglog', 'guardar'], resuelve: (p, ui) => { pon(p, 'Debug.Log("");', 'Debug.Log("Hola");'); ui.play = 1; } },
        { que: 'Quien dejó esto a medias escribió otra línea… y tenía prisa. Con un error, Unity no deja entrar en Play.', tarea: 'Lee el error y **arréglalo**.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Start' }, ['Debug.Log("Me falta algo al final")']),
          revisa: c => { const r = c.sim({ seg: .2 }); return [[r.ok, 'El código compila', 'Todavía hay un error.'], [r.dichos.some(x => x.includes('falta algo')), 'La línea nueva también habla', 'La línea ha desaparecido. No la borres: arréglala.']]; },
          porque: 'Cada instrucción termina en **punto y coma**. El primer número entre paréntesis del error es la **línea**: es lo primero que hay que mirar.',
          pistas: ['Compárala con la línea de arriba: ¿qué tiene una y no la otra?', 'Mira el final de la línea subrayada.'], sol: 'Debug.Log("Me falta algo al final");', notas: ['puntoycoma', 'leererror'], resuelve: p => pon(p, 'al final")', 'al final");') },
        { que: 'Un texto que se usa varias veces se guarda en una **variable**: un nombre para un valor.', tarea: 'Crea en `Start` una variable `string nombre` con un nombre, y escribe en la Console `"Me llamo " + nombre`.', mira: 'script',
          revisa: c => { const r = c.sim({ seg: .2 }), m = /string\s+(\w+)\s*=\s*"([^"]+)"/.exec(sinCom(c.src(P))); return [[m, 'Hay una variable de tipo string con un texto', 'No veo ninguna. Se escribe: string nombre = "…";'], [m && r.dichos.some(x => x.includes(m[2]) && x.trim() !== m[2]), 'La Console dice una frase con ese nombre', m ? `Ningún mensaje une una frase con «${m[2]}». Únelos con +.` : 'Falta la variable.']]; },
          porque: 'Con texto, el **+ une**. Fíjate: `nombre` va **sin comillas** porque es la variable; con comillas sería la palabra «nombre».',
          pistas: ['¿Qué va primero: crear la variable o usarla?', 'Son dos líneas: una crea la variable y otra es un Debug.Log.'], sol: 'string nombre = "Cube";\nDebug.Log("Me llamo " + nombre);', notas: ['variable', 'string', 'comentario'], resuelve: p => h.mete(p, P, { en: 'Start' }, ['string nombre = "Cube";', 'Debug.Log("Me llamo " + nombre);']) }
      ]
    },
    {
      id: 'c3', titulo: 'Ponme en mi sitio', resumen: 'Vector3, números y la f', seccion: ['unity1', 'especificas'],
      llevas: ['Una posición es un `Vector3`: X derecha, Y arriba, Z hacia el fondo.', '`int` para contar y `float` para medir, con su `f`.', 'El código de `Start` manda sobre la posición que tuviera el objeto en la escena.'],
      piensa: '¿Qué guardarías en un `int` y qué en un `float` si programaras una carrera?',
      pasos: [
        { que: 'Mover a Cube a mano está bien. Que se coloque por código está mejor.', tarea: 'Cambia el primer número para que Cube empiece a la izquierda, en **X = -5**. Guarda y prueba.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Start' }, ['transform.position = new Vector3(0f, 0.5f, 0f);']),
          revisa: c => { const f = c.sim({ seg: .1 }).fin('Cube'); return [[Math.abs(f.x + 5) < .1, 'Cube empieza en X = -5', `Empieza en X = ${n1(f.x)}.${Math.abs(f.x - 5) < .1 ? ' Te falta el signo menos.' : ''}`], [Math.abs(f.y - .5) < .1, 'Sigue apoyado en el suelo', `La Y ha cambiado a ${n1(f.y)}.`]]; },
          porque: '`new Vector3(x, y, z)` fabrica una posición y el `=` se la da al Transform. Ocurre al pulsar Play: en la escena parada, Cube sigue donde lo dejaste.',
          pistas: ['¿Cuál de los tres números es la X?', 'Van en orden: X, Y, Z. Para la izquierda, en negativo.'], sol: 'transform.position = new Vector3(-5f, 0.5f, 0f);', notas: ['vector3', 'position'], resuelve: p => pon(p, 'Vector3(0f, 0.5f, 0f)', 'Vector3(-5f, 0.5f, 0f)') },
        { que: 'X va a los lados e Y, arriba y abajo. Queda una.', tarea: 'Aleja a Cube **hacia el fondo**: pon la **Z** en `2`.', mira: 'script',
          revisa: c => { const f = c.sim({ seg: .1 }).fin('Cube'); return [[Math.abs(f.z - 2) < .1, 'Cube está más al fondo (Z = 2)', `La Z está en ${n1(f.z)}.${f.z < -.1 ? ' En negativo se acerca a la cámara.' : ''}`]]; },
          porque: 'En Unity, **Y es arriba y Z es el fondo**. Ojo si vienes de otro programa 3D: en algunos, como Blender, la que va hacia arriba es la Z.',
          pistas: ['¿Qué número queda por tocar?', 'El tercero.'], sol: 'transform.position = new Vector3(-5f, 0.5f, 2f);', notas: ['ejes'], resuelve: p => pon(p, '0.5f, 0f);', '0.5f, 2f);') },
        { que: 'Otra línea heredada. El número está bien; la forma de escribirlo, no.', tarea: 'Arregla el error de `altura`.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Start', al: 'principio' }, ['float altura = 0.5;']),
          revisa: c => [[c.m.ok, 'El código compila', 'Todavía hay un error.'], [/float\s+altura\s*=\s*0?\.5f/i.test(sinCom(c.src(P))), 'altura sigue siendo un float con 0.5', 'altura tiene que seguir siendo un float que valga 0.5.']],
          porque: 'Los decimales de Unity son `float` y llevan una **f** detrás. Sin ella, C# entiende un `double`, otro tipo de decimal más grande, y no los mezcla sin permiso.',
          pistas: ['¿Qué llevan detrás los demás decimales del archivo?', 'Justo después del 5 y antes del punto y coma.'], sol: 'float altura = 0.5f;', notas: ['float', 'int', 'tipos'], resuelve: p => pon(p, 'altura = 0.5;', 'altura = 0.5f;') },
        { que: 'Una variable que nadie usa no sirve de nada.', tarea: 'En el `new Vector3`, cambia el `0.5f` por la variable `altura`.', mira: 'script',
          revisa: c => { const f = c.sim({ seg: .1 }).fin('Cube'); return [[/Vector3\s*\([^)]*\baltura\b/.test(sinCom(c.src(P))), 'El Vector3 usa altura', 'El Vector3 todavía no menciona altura.'], [Math.abs(f.y - .5) < .1, 'Cube está a la misma altura', `La Y sale ${n1(f.y)}. ¿Has puesto altura en el segundo lugar?`]]; },
          porque: 'Hace lo mismo que antes, pero ahora el número **tiene nombre**. `altura` se entiende; `0.5f` hay que adivinarlo.',
          pistas: ['¿En cuál de los tres huecos va la altura?', 'En el segundo. Sin comillas y sin f: es un nombre, no un número.'], sol: 'transform.position = new Vector3(-5f, altura, 2f);', resuelve: p => pon(p, '-5f, 0.5f,', '-5f, altura,') },
        { que: 'La última sorpresa de los números. Piensa cuánto es 7 entre 2 y luego dale a Play.', tarea: 'Haz que la Console diga **3.5**, sin escribir el resultado a mano.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Start' }, ['Debug.Log(7 / 2);']),
          revisa: c => { const r = c.sim({ seg: .1 }); return [[r.dichos.some(x => /3\.5\b/.test(x)), 'La Console dice 3.5', r.dichos.includes('3') ? 'Dice 3: sigue dividiendo entre enteros.' : 'No veo ningún 3.5.'], [/7f?(\.0f)?\s*\/\s*2/.test(sinCom(c.src(P))), 'Lo calcula con una división', 'Tiene que salir de dividir 7 entre 2.']]; },
          porque: 'Entre dos `int`, C# **tira los decimales**: 7 / 2 es 3. Basta con que uno sea `float` para que cuente bien. Es un fallo muy común, y no da ningún aviso.',
          pistas: ['¿De qué tipo es un 7 sin nada detrás?', 'Ponle una f a uno de los dos números.'], sol: 'Debug.Log(7f / 2);', notas: ['operadores'], resuelve: p => pon(p, '7 / 2', '7f / 2f') }
      ]
    },
    {
      id: 'c4', titulo: 'Se mueve', resumen: 'Update y los fotogramas', seccion: ['unity1', 'ciclo'], pausa: 'Prueba combinaciones de Translate y Rotate. Con dos líneas salen espirales, órbitas y algún mareo.',
      llevas: ['`Update` se ejecuta en cada fotograma.', 'Moverse es cambiar un poco la posición, muchas veces.', '`Translate` y `Rotate` usan los ejes del propio objeto.'],
      piensa: 'En animación pones dos fotogramas clave y el programa rellena. ¿Quién decide aquí cada fotograma?',
      pasos: [
        { que: '`Start` ocurre una vez. `Update`, no. He dejado un mensaje dentro para que lo veas.', tarea: 'Dale a **Play**, mira la Console unos segundos y **para**.', mira: 'play',
          antes: p => h.mete(p, P, { en: 'Update' }, ['Debug.Log("fotograma " + Time.frameCount);']),
          revisa: c => [[c.ui.play, 'Lo has visto en marcha', 'Dale a Play.'], [c.ui.play && c.ui.stop, 'Has parado', 'Ahora para y mira cuántos mensajes hay.']],
          porque: '`Update` se ejecuta **una vez por fotograma**: unas 60 por segundo. Por eso todo lo que se mueve va aquí. Los pilotos junto al código lo enseñan: Start se enciende una vez y Update no para.',
          pistas: ['¿Cuántos mensajes salen por segundo?', 'Play, esperar, parar. Nada más.'], notas: ['update', 'fotograma'], resuelve: (p, ui) => { ui.play = ui.stop = 1; } },
        { que: 'Si en cada fotograma Cube avanza un poquito, el ojo ve movimiento. Es animación, pero escrita.', tarea: 'Borra el `Debug.Log` de `Update` y pon `0.02f` en el primer hueco de `Translate`.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Update' }, ['transform.Translate(0f, 0f, 0f);']),
          revisa: c => { const r = c.sim({ seg: 1 }), d = r.fin('Cube').x - r.ini('Cube').x; return [[d > .2, 'Cube avanza hacia la derecha', d < -.2 ? 'Va hacia la izquierda.' : 'Cube no se mueve en X.'], [r.dichos.length < 20, 'La Console está tranquila', 'La Console sigue llenándose: queda el Debug.Log en Update.']]; },
          porque: '`Translate` **suma** a la posición que ya tiene. 0.02 por 60 fotogramas son 1.2 unidades cada segundo.',
          pistas: ['¿Qué hueco es la X?', 'transform.Translate(x, y, z). Borra también la línea del fotograma.'], sol: 'transform.Translate(0.02f, 0f, 0f);', notas: ['translate'], resuelve: p => { pon(p, 'Debug.Log("fotograma " + Time.frameCount);', ''); pon(p, 'Translate(0f, 0f, 0f)', 'Translate(0.02f, 0f, 0f)'); } },
        { que: 'Míralo de cerca. **Pause** congela el juego y **Step** avanza un solo fotograma.', tarea: 'En Play, pulsa **Pause** y después **Step** al menos tres veces.', mira: 'step',
          revisa: c => [[(c.ui.step || 0) >= 3, 'Has avanzado tres fotogramas a mano', `Llevas ${c.ui.step || 0} de 3.`]],
          porque: 'Cada Step es **un** Update. Las siluetas son posiciones de hace un momento, como el papel cebolla: si están igual de separadas, la velocidad es constante.',
          pistas: ['¿Qué dos botones hay junto a Play?', 'Primero Play, luego las dos barras y luego el botón de la derecha.'], notas: ['step'], resuelve: (p, ui) => { ui.step = 3; } },
        { que: 'Cube siempre va hacia la derecha. Ya sabes cómo cambiarlo.', tarea: 'Haz que avance **hacia el fondo** en vez de hacia la derecha.', mira: 'script',
          revisa: c => { const r = c.sim({ seg: 1 }), a = r.ini('Cube'), b = r.fin('Cube'); return [[b.z - a.z > .2, 'Avanza hacia el fondo', b.z - a.z < -.2 ? 'Viene hacia la cámara: cambia el signo.' : 'No se mueve en Z.'], [Math.abs(b.x - a.x) < .05, 'Ya no va hacia los lados', 'También se mueve en X.']]; },
          porque: 'Un vector de movimiento es una **dirección** y una **cantidad** a la vez. Con dos huecos llenos, iría en diagonal.',
          pistas: ['¿Qué eje es el fondo?', 'Pasa el 0.02f al tercer hueco y deja el primero en 0f.'], sol: 'transform.Translate(0f, 0f, 0.02f);', resuelve: p => pon(p, 'Translate(0.02f, 0f, 0f)', 'Translate(0f, 0f, 0.02f)') },
        { que: 'Hay una línea nueva: `Rotate`, que gira en grados. Ahora los dos movimientos ocurren a la vez.', tarea: 'Pon `1f` en el hueco de la **Y** de `Rotate` y observa el recorrido.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Update' }, ['transform.Rotate(0f, 0f, 0f);']),
          revisa: c => { const r = c.sim({ seg: 1 }), g = giro(r.camino.Cube); return [[g > 5, 'Cube gira', 'Cube no gira.'], [Math.abs(r.fin('Cube').y - r.ini('Cube').y) < .1, 'Gira como una peonza, sobre la Y', 'Se está tumbando: has llenado otro hueco de Rotate.']]; },
          porque: 'Va en círculo sin que nadie le haya pedido un círculo. `Translate` usa **los ejes del propio objeto**: «adelante» es hacia donde mira, y cada vez mira a otro lado.',
          pistas: ['Una peonza, ¿sobre qué eje gira?', 'El segundo hueco: el eje que va de abajo arriba.'], sol: 'transform.Rotate(0f, 1f, 0f);', notas: ['rotate', 'local'], resuelve: p => pon(p, 'Rotate(0f, 0f, 0f)', 'Rotate(0f, 1f, 0f)') },
        { que: 'Bonito, pero el juego pide otra cosa.', tarea: 'Quita el giro y haz que avance **hacia la derecha**. Esta vez, sin ayuda.', mira: 'script',
          revisa: c => { const r = c.sim({ seg: 1 }), a = r.ini('Cube'), b = r.fin('Cube'); return [[giro(r.camino.Cube) < 1, 'Ya no gira', 'Sigue girando.'], [b.x - a.x > .2, 'Avanza hacia la derecha', 'No avanza hacia la derecha.'], [Math.abs(b.z - a.z) < .05, 'Va recto', 'Se desvía hacia el fondo o hacia la cámara.']]; },
          porque: 'Leer código también es saber qué quitar. Si dudas, pon `//` delante de la línea: queda como comentario y la puedes recuperar.',
          pistas: ['¿Qué línea sobra y cuál hay que cambiar?', 'Borra Rotate. En Translate, el 0.02f vuelve al primer hueco.'], sol: 'transform.Translate(0.02f, 0f, 0f);', resuelve: p => { pon(p, 'transform.Rotate(0f, 1f, 0f);', ''); pon(p, 'Translate(0f, 0f, 0.02f)', 'Translate(0.02f, 0f, 0f)'); } }
      ]
    },
    {
      id: 'c5', titulo: 'En el otro ordenador va más rápido', resumen: 'Time.deltaTime', seccion: ['unity1', 'especificas'],
      llevas: ['Los ordenadores no van a los mismos fotogramas por segundo.', 'Multiplicar por `Time.deltaTime` convierte «por fotograma» en «por segundo».', 'Todo lo que cambia poco a poco en `Update` lo necesita.'],
      piensa: '¿Qué otras cosas de un juego deberían ir «por segundo» y no «por fotograma»?',
      pasos: [
        { que: 'Un ordenador lento dibuja 30 fotogramas por segundo; una pantalla rápida, 144. Este selector los imita.', tarea: 'En Play, cambia entre **30, 60 y 144** fps y compara la velocidad de Cube.', mira: 'fps',
          revisa: c => { const n = c.ui.fps ? c.ui.fps.size : 0; return [[n >= 2, 'Has probado al menos dos velocidades', `Has probado ${n}. Cambia de número con el juego en marcha.`]]; },
          porque: c => { const d = tresFps(c, recorre).map(n1); return `El mismo código recorre en 2 segundos: **${d[0]}** a 30 fps, **${d[1]}** a 60 y **${d[2]}** a 144. Quien tenga mejor ordenador, corre más. En un juego, eso es un desastre.`; },
          pistas: ['¿Dónde pone 30, 60 y 144?', 'Junto a los botones de Play, en las ayudas del simulador.'], notas: ['fps'], resuelve: (p, ui) => { ui.fps = new Set([30, 144]); } },
        { que: '`Time.deltaTime` son los segundos que han pasado desde el fotograma anterior: mucho si va lento, poco si va rápido.', tarea: 'Multiplica el avance por `Time.deltaTime`.', mira: 'script',
          revisa: c => { const d = tresFps(c, recorre); return [[Math.max(...d) > .01, 'Cube sigue avanzando', 'Ya no se mueve hacia la derecha.'], [iguales(d) && Math.max(...d) > .01, 'Recorre lo mismo a 30, 60 y 144 fps', `Recorre ${d.map(n1).join(', ')}: depende del ordenador.`]]; },
          porque: 'Va a la misma velocidad en cualquier ordenador. Ahora es muy lento, y tiene sentido: 0.02 ya no es «por fotograma», es **por segundo**.',
          pistas: ['¿Qué número dice cuánto avanza?', 'Solo hay que añadir una multiplicación en el primer hueco: 0.02f * …'], sol: 'transform.Translate(0.02f * Time.deltaTime, 0f, 0f);', notas: ['deltatime'], resuelve: p => pon(p, 'Translate(0.02f, 0f, 0f)', 'Translate(0.02f * Time.deltaTime, 0f, 0f)') },
        { que: 'Como el número ya va en unidades por segundo, se puede calcular en vez de tantear.', tarea: 'Haz que Cube recorra **6 unidades en 2 segundos**.', mira: 'script',
          revisa: c => { const d = tresFps(c, recorre); return [[Math.abs(d[1] - 6) < .3, 'Recorre 6 unidades en 2 segundos', `Recorre ${n1(d[1])}.`], [iguales(d), 'Es igual en todos los ordenadores', 'Vuelve a depender de los fotogramas: falta Time.deltaTime.']]; },
          porque: 'Velocidad = distancia / tiempo: 6 / 2 = **3 unidades por segundo**. Una unidad de Unity se suele tomar como un metro.',
          pistas: ['Si en 2 segundos son 6, ¿cuántas en uno?', 'Cambia 0.02f por ese número. Los enteros también admiten la f.'], sol: 'transform.Translate(3f * Time.deltaTime, 0f, 0f);', resuelve: p => pon(p, '0.02f * Time', '3f * Time') },
        { que: 'Ha aparecido una **Moneda** con su propio script, `Rotador`. Tiene el mismo problema.', tarea: 'Abre `Rotador` y haz que gire a **120 grados por segundo** en cualquier ordenador.', mira: 'script', abre: 'Rotador.cs',
          antes: p => { p.archivos['Rotador.cs'] = ROTADOR; if (!busca(p, 'Moneda')) crea(p, 'Moneda', null, { ...MONEDA, pos: [3, .7, -1.5], comp: [{ script: 'Rotador', on: true, val: {} }] }); },
          revisa: c => { const g = [30, 60, 144].map(fps => giro(c.sim({ seg: 1, fps }).camino.Moneda || [])); return [[iguales(g) && g[1] > 1, 'Gira igual en todos los ordenadores', g[1] < 1 ? 'La moneda no gira.' : `En un segundo gira ${g.map(x => Math.round(x) + '°').join(', ')} a 30, 60 y 144 fps.`], [Math.abs(g[1] - 120) < 6, 'Gira 120 grados por segundo', `Gira ${Math.round(g[1])} grados por segundo.`]]; },
          porque: 'La misma idea vale para girar, crecer, cambiar de color o descontar tiempo. **Si pasa poco a poco en Update, lleva deltaTime.**',
          pistas: ['¿Qué número marca cuánto gira?', 'Cambia el 2f por 120f y multiplícalo como antes. Deja Space.World donde está.'], sol: 'transform.Rotate(0f, 120f * Time.deltaTime, 0f, Space.World);', resuelve: p => pon(p, '2f, 0f, Space', '120f * Time.deltaTime, 0f, Space', 'Rotador.cs') }
      ]
    },
    {
      id: 'c6', titulo: '¿Quién manda aquí?', resumen: 'Variables públicas e Inspector', seccion: ['unity1', 'publicas'],
      llevas: ['Una variable `public` aparece en el Inspector.', 'El valor del Inspector manda sobre el del código.', 'Se ajusta en Play y se escribe al parar.'],
      piensa: 'Si trabajaras con alguien que no programa, ¿qué variables le dejarías a mano en el Inspector?',
      pasos: [
        { que: 'Para cambiar la velocidad hay que abrir el código. Se puede sacar al Inspector.', tarea: 'Crea en la clase, **encima de Start**, `public float velocidad = 3f;` y úsala en `Translate` en lugar del `3f`.', mira: 'script',
          revisa: c => { const v = c.val('Cube', 'Protagonista'), hay = v && typeof v.velocidad === 'number'; const a = hay ? recorre(c, { valores: { 'Protagonista.velocidad': 2 } }) : 0, b = hay ? recorre(c, { valores: { 'Protagonista.velocidad': 4 } }) : 0; return [[hay, 'velocidad aparece en el Inspector', /float\s+velocidad/.test(sinCom(c.src(P))) ? 'La variable existe, pero no es pública o está dentro de una función.' : 'No hay ninguna variable velocidad de tipo float.'], [hay && a > .5 && Math.abs(b / a - 2) < .1, 'El movimiento depende de ella', 'Cambiar velocidad no cambia el movimiento: Translate no la usa.']]; },
          porque: 'Mira el Inspector: el componente tiene una casilla nueva, **Velocidad**. Una variable de la clase vive tanto como el objeto; una creada dentro de una función desaparece al terminar.',
          pistas: ['¿Dentro de qué llaves va, y fuera de cuáles?', 'Justo después de la primera llave {, antes del comentario de Start.'], sol: 'public float velocidad = 3f;\n…\ntransform.Translate(velocidad * Time.deltaTime, 0f, 0f);', notas: ['public', 'ambito'], resuelve: p => { h.mete(p, P, 'clase', ['public float velocidad = 3f;', '']); pon(p, 'Translate(3f *', 'Translate(velocidad *'); } },
        { que: 'Ahora se puede ajustar sin tocar el código.', tarea: 'Con el juego parado, cambia **Velocidad** en el Inspector.', mira: 'inspector',
          revisa: c => { const v = c.val('Cube', 'Protagonista') || {}, i = c.ini('Protagonista', 'velocidad'); return [[v.velocidad !== undefined && v.velocidad !== i, 'El Inspector tiene un valor distinto al del código', `Los dos valen ${n1(i ?? 0)}.`]]; },
          porque: 'El código dice una cosa y el Inspector, otra. Guarda esa contradicción para el siguiente paso.',
          pistas: ['¿Dónde ha aparecido la casilla?', 'Selecciona Cube y baja en el Inspector hasta Protagonista (Script).'], notas: ['inspector'], resuelve: p => { busca(p, 'Cube').comp[0].val.velocidad = 5; } },
        { que: 'La pregunta del millón: si dicen cosas distintas, ¿a quién hace caso Cube?', tarea: 'Cambia el valor de `velocidad` **en el código** a `20f`, guarda y dale a Play.', mira: 'script', memo: c => ({ v: (c.val('Cube', 'Protagonista') || {}).velocidad }),
          revisa: c => { const i = c.ini('Protagonista', 'velocidad'); return [[i === 20, 'En el código pone 20', `En el código pone ${n1(i ?? 0)}.`], [c.ui.play, 'Lo has probado', 'Dale a Play y fíjate en si va más rápido.']]; },
          porque: 'No va más rápido. **El valor del Inspector manda**: el del código solo se usa la primera vez, al poner el componente. Cuando cambies un número y «no haga caso», mira el Inspector.',
          pistas: ['¿Qué línea crea la variable?', 'public float velocidad = 20f; y Ctrl+S.'], sol: 'public float velocidad = 20f;', notas: ['manda'], resuelve: (p, ui) => { p.archivos[P] = p.archivos[P].replace(/velocidad = [\d.]+f/, 'velocidad = 20f'); ui.play = 1; } },
        { que: 'Se puede pedir al componente que vuelva a leer el código.', tarea: 'En el Inspector, abre el menú **⋮** de Protagonista y elige **Reset**.', mira: 'inspector',
          revisa: c => { const v = c.val('Cube', 'Protagonista') || {}; return [[v.velocidad === c.ini('Protagonista', 'velocidad'), 'Inspector y código vuelven a coincidir', `El Inspector dice ${n1(v.velocidad ?? 0)} y el código, ${n1(c.ini('Protagonista', 'velocidad') ?? 0)}.`]]; },
          porque: '**Reset** devuelve todas las variables del componente a lo que dice el código. Todas: si tenías otras ajustadas, también las pierdes.',
          pistas: ['¿Dónde estaría el menú de un componente?', 'Los tres puntos, a la derecha del nombre Protagonista (Script).'], notas: ['reset'], resuelve: p => { busca(p, 'Cube').comp[0].val = {}; } },
        { que: 'A 20 no hay quien juegue. Busca una velocidad que se sienta bien: esta decisión es tuya.', tarea: 'Prueba velocidades en el Inspector **durante el Play**, para y escribe la que más te guste.', mira: 'inspector',
          revisa: c => { const v = (c.val('Cube', 'Protagonista') || {}).velocidad; return [[c.ui.tocaPlay, 'Has probado valores en marcha', 'Pulsa Play y cambia Velocidad mientras corre.'], [v >= 1 && v <= 12 && c.ui.stop, 'Has guardado la tuya con el juego parado', v > 12 ? `Con ${n1(v)} es difícil de controlar. Prueba entre 1 y 12.` : v < 1 ? `Con ${n1(v)} casi no se mueve. Prueba entre 1 y 12.` : 'Para el juego y escríbela: la de Play se ha perdido.']]; },
          porque: 'Así se ajusta un juego: probar en marcha, apuntar, parar y escribir. A esto se le llama *game feel*, y no sale de una fórmula.',
          pistas: ['¿Qué pasaba con lo que cambias en Play?', 'Play → arrastra la palabra Velocidad → recuerda el número → para → escríbelo.'], resuelve: (p, ui) => { ui.tocaPlay = ui.stop = 1; busca(p, 'Cube').comp[0].val.velocidad = 5; } }
      ]
    },
    {
      id: 'c7', titulo: 'Coge el mando', resumen: 'if, bool y teclado', seccion: ['codigo2', 'control'], pausa: 'Ya se mueve con el teclado. Da una vuelta por el plano y decide si la velocidad te convence.',
      llevas: ['`if` ejecuta un bloque solo si la condición es verdadera.', '`GetKey` es mientras la mantienes; `GetKeyDown`, una vez al pulsar.', '`=` guarda y `==` compara.'],
      piensa: 'Para disparar, ¿GetKey o GetKeyDown? ¿Y para acelerar un coche?',
      pasos: [
        { que: 'Cube se va solo. Hay un `if` nuevo que pregunta si la tecla **D** está pulsada, y no tiene nada dentro.', tarea: 'Mueve la línea de `Translate` **dentro de las llaves** del `if`.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Update' }, ['if (Input.GetKey(KeyCode.D))', '{', '    // TODO: moverse solo si se pulsa la D', '}']),
          revisa: c => { const q = recorre(c, { seg: 1 }), d = recorre(c, { seg: 1, teclas: ['KeyD'] }); return [[Math.abs(q) < .05, 'Sin pulsar nada, se queda quieto', 'Se sigue moviendo solo: Translate está fuera del if.'], [d > .3, 'Con la D, va a la derecha', 'Con la D no se mueve.']]; },
          porque: 'Un `if` comprueba si algo es **verdadero** (`true`) o **falso** (`false`). Como está en `Update`, la pregunta se repite en cada fotograma.',
          pistas: ['¿Qué línea tiene que depender de la tecla?', 'Corta la línea de Translate y pégala entre { y }.'], sol: 'if (Input.GetKey(KeyCode.D))\n{\n    transform.Translate(velocidad * Time.deltaTime, 0f, 0f);\n}', notas: ['if', 'bool', 'input', 'llaves'], resuelve: p => { pon(p, 'transform.Translate(velocidad * Time.deltaTime, 0f, 0f);', ''); pon(p, '// TODO: moverse solo si se pulsa la D', 'transform.Translate(velocidad * Time.deltaTime, 0f, 0f);'); } },
        { que: 'Va, pero no vuelve.', tarea: 'Añade otro `if` para que la tecla **A** lo lleve a la **izquierda**.', mira: 'script',
          revisa: c => { const a = recorre(c, { seg: 1, teclas: ['KeyA'] }), d = recorre(c, { seg: 1, teclas: ['KeyD'] }); return [[a < -.3, 'Con la A, va a la izquierda', a > .3 ? 'La A lo lleva a la derecha: falta un signo menos.' : 'Con la A no se mueve.'], [d > .3, 'Con la D sigue yendo a la derecha', 'La D ha dejado de funcionar.']]; },
          porque: 'Para ir al revés basta con un **menos**: `-velocidad`. Copiar un bloque y cambiarlo es normal; cuando lo hagas tres veces, busca una forma mejor.',
          pistas: ['¿Qué cambia entre ir a un lado y al otro?', 'Copia el if entero, cambia la tecla y pon -velocidad.'], sol: 'if (Input.GetKey(KeyCode.A))\n{\n    transform.Translate(-velocidad * Time.deltaTime, 0f, 0f);\n}', resuelve: p => h.mete(p, P, { en: 'Update' }, ['if (Input.GetKey(KeyCode.A))', '{', '    transform.Translate(-velocidad * Time.deltaTime, 0f, 0f);', '}']) },
        { que: 'La barra espaciadora debería decir «¡Hop!» una vez. Pruébala: si la mantienes, no para.', tarea: 'Haz que salga **un solo** «¡Hop!» por pulsación, aunque la mantengas.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Update' }, ['if (Input.GetKey(KeyCode.Space))', '{', '    Debug.Log("¡Hop!");', '}']),
          revisa: c => { const n = c.sim({ seg: 1, teclas: ['Space'] }).dichos.length - c.sim({ seg: 1 }).dichos.length; return [[n === 1, 'Una pulsación, un mensaje', n < 1 ? 'Con el espacio no sale nada.' : `Al mantenerla un segundo salen ${n}.`]]; },
          porque: '`GetKey` es verdadero **mientras** está pulsada; `GetKeyDown`, solo en el fotograma en que **baja**. Saltar, disparar o abrir un menú van con GetKeyDown.',
          pistas: ['¿La pregunta es «está pulsada» o «se acaba de pulsar»?', 'Hay una función casi igual, terminada en Down.'], sol: 'if (Input.GetKeyDown(KeyCode.Space))', notas: ['getkeydown'], resuelve: p => pon(p, 'GetKey(KeyCode.Space)', 'GetKeyDown(KeyCode.Space)') },
        { que: 'Otra herencia, ahora en `Start`. Quería **comparar** y ha hecho otra cosa.', tarea: 'Arregla la condición para que pregunte si `vidas` **es igual** a 3.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Start' }, ['int vidas = 3;', 'if (vidas = 3)', '{', '    Debug.Log("Todo en orden");', '}']),
          revisa: c => [[c.m.ok, 'El código compila', 'Todavía hay un error.'], [c.sim({ seg: .1 }).dichos.includes('Todo en orden') && /vidas\s*==\s*3/.test(sinCom(c.src(P))), 'Compara con 3 y entra en el if', 'Tiene que comparar vidas con 3 y escribir «Todo en orden».']],
          porque: '`=` **guarda** un valor; `==` **pregunta** si son iguales. También hay `!=` (distinto), `<`, `>`, `<=` y `>=`.',
          pistas: ['¿Qué hace un solo =?', 'Dentro de los paréntesis del if, son dos.'], sol: 'if (vidas == 3)', notas: ['comparar'], resuelve: p => pon(p, 'vidas = 3)', 'vidas == 3)') },
        { que: 'Dos `if` para moverse es mucho. `Input.GetAxis("Horizontal")` da un número entre -1 y 1: izquierda, nada, derecha.', tarea: 'Sustituye los dos `if` de A y D por **una** línea de `Translate` con `Input.GetAxis("Horizontal")`.', mira: 'script',
          revisa: c => { const d = recorre(c, { seg: 1, teclas: ['KeyD'] }), a = recorre(c, { seg: 1, teclas: ['KeyA'] }), v = (c.val('Cube', 'Protagonista') || {}).velocidad || 1; return [[/GetAxis(Raw)?\s*\(\s*"Horizontal"\s*\)/.test(sinCom(c.src(P))), 'Usa el eje Horizontal', 'No veo Input.GetAxis("Horizontal").'], [d > .3 && a < -.3, 'Funciona en los dos sentidos', d <= .3 && a >= -.3 ? 'No se mueve con A ni con D.' : 'Solo funciona hacia un lado, o va al revés.'], [d < v * 1.05, 'Va a la velocidad correcta', 'Va más rápido de la cuenta: quedan los if antiguos.']]; },
          porque: 'Una línea, cuatro teclas (también las flechas) y además un mando. Y arranca con suavidad: `GetAxis` tarda un instante en llegar a 1.',
          pistas: ['Si el eje vale -1, ¿qué le pasa a velocidad al multiplicarla?', 'Es una multiplicación más: eje * velocidad * Time.deltaTime.'], sol: 'transform.Translate(Input.GetAxis("Horizontal") * velocidad * Time.deltaTime, 0f, 0f);', notas: ['getaxis'], resuelve: p => { p.archivos[P] = p.archivos[P].replace(/if \(Input\.GetKey\(KeyCode\.[AD]\)\)\s*\{[^}]*\}\s*/g, ''); h.mete(p, P, { en: 'Update' }, ['transform.Translate(Input.GetAxis("Horizontal") * velocidad * Time.deltaTime, 0f, 0f);']); } },
        { que: 'Falta el otro eje, `"Vertical"`: las teclas W y S.', tarea: 'Haz que **W** lo lleve hacia el fondo y **S** hacia la cámara.', mira: 'script',
          revisa: c => { const z = t => { const r = c.sim({ seg: 1, teclas: [t] }); return [r.fin('Cube').z - r.ini('Cube').z, r.fin('Cube').y - r.ini('Cube').y]; }, w = z('KeyW'), s = z('KeyS'); return [[w[0] > .3, 'Con W va hacia el fondo', w[1] > .3 ? 'Con W sube: el valor está en la Y, no en la Z.' : w[0] < -.3 ? 'Con W viene hacia la cámara: está al revés.' : 'Con W no se mueve.'], [s[0] < -.3, 'Con S viene hacia la cámara', 'Con S no se acerca.'], [recorre(c, { seg: 1, teclas: ['KeyD'] }) > .3, 'A y D siguen funcionando', 'Se ha perdido el movimiento horizontal.']]; },
          porque: 'Ya es jugable. «Vertical» es el eje **del mando**, no el de la escena: tú decides que mueva la Z.',
          pistas: ['¿Qué hueco de Translate es el fondo?', 'Pon la misma multiplicación en el tercer hueco, con "Vertical".'], sol: 'float h = Input.GetAxis("Horizontal");\nfloat v = Input.GetAxis("Vertical");\ntransform.Translate(h * velocidad * Time.deltaTime, 0f, v * velocidad * Time.deltaTime);', resuelve: p => pon(p, 'Time.deltaTime, 0f, 0f);', 'Time.deltaTime, 0f, Input.GetAxis("Vertical") * velocidad * Time.deltaTime);') }
      ]
    },
    {
      id: 'c8', titulo: 'No te salgas del plano', resumen: 'Límites, Clamp y &&', seccion: ['unity1', 'getcomponent'],
      llevas: ['**Scene** es el taller y **Game**, lo que ve la cámara.', '`Mathf.Clamp` encierra un número entre un mínimo y un máximo.', '`&&` exige que se cumplan todas las condiciones; `||`, al menos una.'],
      piensa: '¿Qué más se puede encerrar entre un mínimo y un máximo? Piensa en la vida o en el volumen.',
      pasos: [
        { que: 'Nada impide a Cube salir de cuadro. Vamos a buscarlo.', tarea: 'En Play, llévalo **fuera de la vista** por la derecha. Luego abre la pestaña **Scene** y encuéntralo.', mira: 'escena',
          revisa: c => [[c.ui.lejos, 'Cube se ha salido del suelo', 'Todavía no ha salido del suelo. Mantén la D o la flecha derecha.'], [c.ui.lejos && c.ui.sceneEnPlay, 'Lo has visto desde Scene', 'Con el juego en marcha, cambia a la pestaña Scene.']],
          porque: '**Game** es lo que ve la Main Camera: lo que verá quien juegue. **Scene** es tu taller, con una cámara libre. Los objetos existen aunque nadie los mire.',
          pistas: ['Si la cámara no lo ve, ¿desde dónde se puede mirar?', 'Las pestañas Scene y Game están encima de la imagen. Arrastra para girar y usa la rueda para alejarte.'], notas: ['scenegame'], resuelve: (p, ui) => { ui.lejos = ui.sceneEnPlay = 1; } },
        { que: 'Hay un `if` que detecta cuándo se pasa de 6, pero no hace nada.', tarea: 'Dentro del `if`, devuélvelo a **X = 6** sin cambiar su Y ni su Z.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Update' }, ['if (transform.position.x > 6f)', '{', '    // TODO: devuélvelo a x = 6', '}']),
          revisa: c => { const op = { seg: 5, teclas: ['KeyD'], valores: { 'Protagonista.velocidad': 6 } }, r = c.sim(op), f = r.fin('Cube'), z = c.sim({ ...op, coloca: { Cube: [0, .5, -1] } }).fin('Cube'); return [[f.x > 5.5 && f.x < 6.3, 'Se detiene en 6', f.x >= 6.3 ? `Llega hasta ${n1(f.x)}.` : `Se queda en ${n1(f.x)}.`], [Math.abs(z.z + 1) < .1 && Math.abs(z.y - .5) < .1, 'Conserva su Y y su Z', 'Al llegar al borde, da un salto: usa transform.position.y y transform.position.z.']]; },
          porque: 'No se puede cambiar solo la X con `transform.position.x = 6f;`: Unity da el error CS1612. Hay que darle un **Vector3 entero**, con la Y y la Z que ya tenía.',
          pistas: ['¿Cómo se coloca un objeto en una posición? Lo hiciste en Start.', 'new Vector3(6f, …, …), y en los otros dos huecos, su propia posición.'], sol: 'transform.position = new Vector3(6f, transform.position.y, transform.position.z);', resuelve: p => pon(p, '// TODO: devuélvelo a x = 6', 'transform.position = new Vector3(6f, transform.position.y, transform.position.z);') },
        { que: 'Con cuatro bordes harían falta cuatro `if`. `Mathf.Clamp(valor, mínimo, máximo)` hace dos de golpe. Lo he puesto con unos límites enormes.', tarea: 'Ajusta los límites para que la X quede entre **-6 y 6**, y borra el `if` de antes.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Update' }, ['float x = Mathf.Clamp(transform.position.x, -100f, 100f);', 'transform.position = new Vector3(x, transform.position.y, transform.position.z);']),
          revisa: c => { const f = t => c.sim({ seg: 5, teclas: [t], valores: { 'Protagonista.velocidad': 6 } }).fin('Cube').x, d = f('KeyD'), a = f('KeyA'); return [[d > 5.5 && d < 6.3, 'Se detiene en 6 por la derecha', `Por la derecha llega a ${n1(d)}.`], [a < -5.5 && a > -6.3, 'Se detiene en -6 por la izquierda', `Por la izquierda llega a ${n1(a)}.`], [!/if\s*\(\s*transform\.position\.x\s*>/.test(sinCom(c.src(P))), 'El if antiguo ya no está', 'Queda el if de antes: ya no hace falta.']]; },
          porque: '`Clamp` devuelve el valor si está dentro, y el límite si se pasa. Es una función que **devuelve** algo: por eso se guarda en `x`.',
          pistas: ['¿Qué significan los dos números de Clamp?', 'Primero el mínimo, luego el máximo: -6f y 6f.'], sol: 'float x = Mathf.Clamp(transform.position.x, -6f, 6f);', notas: ['clamp', 'mathf'], resuelve: p => { p.archivos[P] = p.archivos[P].replace(/if \(transform\.position\.x > 6f\)\s*\{[^}]*\}\s*/, ''); pon(p, '-100f, 100f', '-6f, 6f'); } },
        { que: 'Por delante y por detrás se sigue cayendo.', tarea: 'Limita también la **Z**, entre **-3 y 3**.', mira: 'script',
          revisa: c => { const f = t => c.sim({ seg: 5, teclas: [t], valores: { 'Protagonista.velocidad': 6 } }).fin('Cube'), w = f('KeyW'), s = f('KeyS'), d = f('KeyD'); return [[w.z > 2.5 && w.z < 3.3, 'Se detiene en 3 por el fondo', `Por el fondo llega a ${n1(w.z)}.`], [s.z < -2.5 && s.z > -3.3, 'Se detiene en -3 por delante', `Por delante llega a ${n1(s.z)}.`], [d.x > 5.5 && d.x < 6.3, 'La X sigue limitada', `En X llega a ${n1(d.x)}.`]]; },
          porque: 'Has repetido una idea en otro eje sin que nadie te diera la línea. Eso es programar.',
          pistas: ['¿Qué necesitas igual que con la x?', 'Una variable z con su Clamp, y usarla en el tercer hueco del Vector3.'], sol: 'float z = Mathf.Clamp(transform.position.z, -3f, 3f);\ntransform.position = new Vector3(x, transform.position.y, z);', resuelve: p => { pon(p, 'transform.position = new Vector3(x, transform.position.y, transform.position.z);', 'float z = Mathf.Clamp(transform.position.z, -3f, 3f);\n        transform.position = new Vector3(x, transform.position.y, z);'); } },
        { que: 'Un detalle: Cube cambia de color cerca del borde derecho. `GetComponent` busca otro componente del mismo objeto, aquí el Renderer.', tarea: 'Haz que cambie solo en la **esquina del fondo**: cuando X pase de 5 **y además** Z pase de 2.', mira: 'script',
          antes: p => h.mete(p, P, { en: 'Update' }, ['', 'Renderer r = GetComponent<Renderer>();', 'if (transform.position.x > 5f)', '{', '    r.material.color = Color.red;', '}', 'else', '{', '    r.material.color = Color.white;', '}']),
          revisa: c => { const k = (x, z) => c.sim({ seg: .2, coloca: { Cube: [x, .5, z] } }).fin('Cube').color, centro = k(0, 0); return [[k(5.7, 2.7) !== centro, 'En la esquina cambia de color', 'En la esquina no cambia.'], [k(5.7, 0) === centro, 'En el borde derecho, lejos de la esquina, no', 'Cambia en todo el borde derecho: falta la condición de la Z.'], [k(0, 2.7) === centro, 'En el fondo, lejos de la esquina, tampoco', 'Cambia en todo el fondo. ¿Has usado || en vez de &&?']]; },
          porque: '`&&` se lee «y»: tienen que cumplirse **las dos**. `||` se lee «o»: con una basta. Cambia `Color.white` por el color que quieras: ahora manda el código.',
          pistas: ['¿Tienen que cumplirse las dos cosas, o basta con una?', 'Dentro del mismo paréntesis: condición && condición.'], sol: 'if (transform.position.x > 5f && transform.position.z > 2f)', notas: ['logicos', 'getcomponent', 'else'], resuelve: p => pon(p, 'if (transform.position.x > 5f)', 'if (transform.position.x > 5f && transform.position.z > 2f)') }
      ]
    },
    {
      id: 'c9', titulo: 'Cube (1), (2) y (3)', resumen: 'Copias, arrays y bucles', seccion: ['codigo2', 'bucles'], pausa: 'Añade más cubos a la lista y juega con Velocidad y Amplitud. Con diez parece una ola de verdad.',
      llevas: ['Duplicar un objeto copia también sus componentes; después, cada uno va por su cuenta.', 'Un array guarda muchos valores del mismo tipo y empieza a contar en **0**.', '`for` repite un bloque; con `.Length` sirve para listas de cualquier tamaño.'],
      piensa: '¿Qué ventaja tiene una lista frente a cubo1, cubo2, cubo3…?',
      pasos: [
        { que: 'Un juego necesita obstáculos, y tenemos un cubo. Duplicar es gratis.', tarea: 'Selecciona Cube, pulsa **Ctrl+D** y dale a **Play**. Mueve a Cube.', mira: 'hierarchy',
          revisa: c => { const l = otros(c.p); return [[l.length >= 1, 'Hay una copia', 'Aún no hay ninguna copia de Cube.'], [l.length >= 1 && c.ui.play, 'La has visto en marcha', 'Dale a Play y mueve a Cube.']]; },
          porque: 'Se mueven a la vez porque la copia se lleva **todos los componentes**, incluido el script que lee el teclado. Son dos objetos independientes haciendo lo mismo.',
          pistas: ['¿Qué atajo duplica en casi cualquier programa?', 'Ctrl+D con Cube seleccionado, o el botón Duplicar de la Hierarchy.'], notas: ['duplicar'], resuelve: (p, ui) => { const o = U.clona(busca(p, 'Cube')); o.id = U.nuevoId(p); o.nombre = 'Cube (1)'; p.objetos.push(o); ui.play = 1; } },
        { que: 'Un obstáculo no debería obedecer al teclado.', tarea: 'En **Cube (1)**, quita los scripts (menú **⋮ → Remove Component**) y colócalo en **X = -2.5, Y = 0.5**.', mira: 'inspector',
          revisa: c => { const o = otros(c.p)[0]; return [[o && !o.comp.length, 'La copia ya no tiene scripts', o ? `Todavía tiene ${o.comp.map(k => k.script).join(', ')}.` : 'No encuentro la copia.'], [o && Math.abs(o.pos[0] + 2.5) < .3 && Math.abs(o.pos[1] - .5) < .1, 'Está en su sitio', o ? `Está en X = ${n1(o.pos[0])}, Y = ${n1(o.pos[1])}.` : ''], [comp(c.obj('Cube'), 'Protagonista'), 'Cube conserva el suyo', 'Le has quitado el script a Cube. Vuelve a ponérselo con Add Component.']]; },
          porque: 'Quitarle un componente a la copia **no afecta al original**. Lo mismo con sus valores: cada uno guarda los suyos.',
          pistas: ['¿Cuál tienes seleccionado ahora mismo?', 'Selecciona Cube (1). El menú ⋮ está junto al nombre de cada script.'], resuelve: p => { const o = otros(p)[0]; o.comp = []; o.pos = [-2.5, .5, 0]; } },
        { que: 'Ahora sí: esta copia está limpia y es un buen molde. Cámbiale el color si quieres que se distinga.', tarea: 'Duplícala hasta tener **tres obstáculos**, separados en X: por ejemplo **-2.5, 0 y 2.5**.', mira: 'hierarchy',
          revisa: c => { const l = otros(c.p), xs = l.map(o => o.pos[0]).sort((a, b) => a - b), ok = xs.every((x, i) => !i || x - xs[i - 1] >= 1.4); return [[l.length >= 3, 'Hay tres obstáculos', `Hay ${l.length}.`], [l.length >= 3 && ok, 'Están separados', 'Dos están demasiado juntos: deja al menos 1.5 entre ellos.'], [l.every(o => !o.comp.length), 'Ninguno lleva scripts', 'Alguna copia lleva scripts: la has sacado de Cube.']]; },
          porque: 'Duplicar desde el que ya está bien ahorra trabajo. Unity tiene algo mejor para esto, los **prefabs**, que llegarán en otra versión.',
          pistas: ['¿Cuál conviene duplicar: Cube o Cube (1)?', 'Cube (1), dos veces. Luego cambia la X de cada copia.'], resuelve: p => { for (const x of [0, 2.5]) { const o = U.clona(otros(p)[0]); o.id = U.nuevoId(p); o.nombre = U.nombreLibre(p, 'Cube (1)'); o.pos = [x, .5, 0]; p.objetos.push(o); } } },
        { que: 'Hay un objeto vacío, **Obstaculos**, con un script: `Ola`. Tiene una lista de cubos sin rellenar: un **array**.', tarea: 'En el Inspector de Obstaculos, pon **Cubos** a tamaño **3** y asigna los tres obstáculos.', mira: 'inspector', elige: 'Obstaculos', abre: 'Ola.cs',
          antes: p => { p.archivos['Ola.cs'] = OLA; if (!busca(p, 'Obstaculos')) crea(p, 'Obstaculos', null, { comp: [{ script: 'Ola', on: true, val: {} }] }); },
          revisa: c => { const v = (c.val('Obstaculos', 'Ola') || {}).cubos || [], ids = v.filter(Boolean).map(x => x.ref), cu = c.obj('Cube'); return [[v.length >= 3, 'La lista tiene tres huecos', `Tiene ${v.length}.`], [ids.length >= 3 && ids.length === v.length, 'No queda ninguno vacío', `Hay ${v.length - ids.length} en None.`], [ids.length && new Set(ids).size === ids.length && !ids.includes(cu && cu.id), 'Son tres obstáculos distintos', ids.includes(cu && cu.id) ? 'Has metido a Cube en la lista: es el protagonista, no un obstáculo.' : 'Hay alguno repetido.']]; },
          porque: 'Un **array** es una lista de valores del mismo tipo. Se cuenta desde **cero**: con tres elementos, son el 0, el 1 y el 2.',
          pistas: ['¿Dónde se ven las variables públicas de un script?', 'Cambia el número junto a Cubos y elige un objeto en cada hueco, o arrástralos desde la Hierarchy.'], notas: ['array', 'referencia', 'vacio'], resuelve: p => { busca(p, 'Obstaculos').comp[0].val.cubos = otros(p).map(o => ({ ref: o.id })); } },
        { que: 'Dale a Play: solo se mueve el primero. El `for` da **una** vuelta, porque `i` solo puede valer 0.', tarea: 'Cambia la condición del `for` para que recorra **toda la lista**, tenga los cubos que tenga.', mira: 'script', abre: 'Ola.cs',
          revisa: c => { const r = c.sim({ seg: 1 }), q = otros(c.p).filter(o => { const l = r.camino[o.nombre].map(k => k.z); return Math.max(...l) - Math.min(...l) < .5; }), s = sinCom(c.src('Ola.cs')); return [[!r.fallos.length, 'Sin errores en marcha', r.fallos[0] && r.fallos[0].es], [!q.length, 'Se mueven todos', `Quietos: ${q.map(o => o.nombre).join(', ')}.`], [/\.Length/.test(s) || /foreach/.test(s), 'Vale para cualquier cantidad', 'Funciona con tres, pero si añades otro cubo se quedará fuera. Usa cubos.Length.']]; },
          porque: 'Tres partes: **empieza** en 0; **sigue** mientras i sea menor que la cantidad; **suma** uno en cada vuelta. Con `<` y `Length` nunca te pasas del último.',
          pistas: ['¿Quién sabe cuántos cubos hay en la lista?', 'cubos.Length es la cantidad. Va en lugar del 1.'], sol: 'for (int i = 0; i < cubos.Length; i++)', notas: ['for', 'length'], resuelve: p => pon(p, 'i < 1', 'i < cubos.Length', 'Ola.cs') },
        { que: 'Suben y bajan a la vez, como un muro. `Mathf.Sin` da un vaivén entre -1 y 1 con el tiempo.', tarea: 'Súmale `i` al tiempo, dentro del paréntesis de `Sin`, para que cada cubo vaya **a destiempo**.', mira: 'script', abre: 'Ola.cs',
          revisa: c => { const r = c.sim({ seg: 1.5 }), l = otros(c.p).map(o => r.fin(o.nombre).z), junta = l.some((z, i) => l.some((y, j) => j > i && Math.abs(z - y) < .05)); return [[!r.fallos.length && l.some(z => Math.abs(z) > .1), 'Los obstáculos se mueven', 'Han dejado de moverse.'], [!junta, 'Cada uno va a su ritmo', 'Hay cubos que siguen yendo a la par.']]; },
          porque: 'En cada vuelta `i` vale otra cosa: 0, 1, 2. Con el mismo código, cada cubo hace algo distinto. Es el truco detrás de casi todo el arte generativo.',
          pistas: ['¿Qué valor es distinto en cada vuelta?', 'Time.time * velocidad + i, todo dentro de Sin( ).'], sol: 'float z = Mathf.Sin(Time.time * velocidad + i) * amplitud;', notas: ['sin'], resuelve: p => pon(p, 'Time.time * velocidad)', 'Time.time * velocidad + i)', 'Ola.cs') }
      ]
    },
    {
      id: 'c10', titulo: 'Algo que recoger', resumen: 'Referencias, distancias y funciones', seccion: ['codigo2', 'funciones'],
      llevas: ['Una referencia pública conecta un objeto con otro: si pone None, hay que asignarla.', '`SetActive(false)` esconde un objeto y para sus scripts.', 'Una función le pone nombre a un trozo de código y se puede reutilizar.'],
      piensa: '¿Qué trozos de tu código se repiten? ¿Qué nombre les pondrías?',
      pasos: [
        { que: 'Hay tres monedas y un script nuevo en Cube: `Recoger`. Necesita saber **qué** moneda vigilar.', tarea: 'Dale a **Play** y lee el error. Después, para y asigna **Moneda** en el Inspector de Cube.', mira: 'inspector', elige: 'Cube', abre: R,
          antes: p => { p.archivos[R] = RECOGER; if (!p.archivos['Rotador.cs']) p.archivos['Rotador.cs'] = ROTADOR.replace('2f, 0f', '120f * Time.deltaTime, 0f'); [['Moneda', 3, -1.5], ['Moneda (1)', -3.7, 1.8], ['Moneda (2)', 1.2, 2]].forEach(([n, x, z]) => { if (!busca(p, n)) crea(p, n, null, { ...MONEDA, pos: [x, .7, z], comp: [{ script: 'Rotador', on: true, val: {} }] }); }); const c = busca(p, 'Cube'); if (!comp(c, 'Recoger')) c.comp.push({ script: 'Recoger', on: true, val: {} }); },
          revisa: c => { const v = (c.val('Cube', 'Recoger') || {}).moneda, o = v && c.p.objetos.find(x => x.id === v.ref); return [[o && /^Moneda/.test(o.nombre), 'Recoger tiene asignada una moneda', o ? `Has asignado ${o.nombre}.` : 'En el Inspector pone None.'], [o && !c.sim({ seg: .2 }).fallos.length, 'Ya no hay errores en marcha', 'Sigue habiendo errores al ejecutar.']]; },
          porque: '`UnassignedReferenceException` significa «me hablas de algo que no me has dado». El código está bien: **falta conectar**. Es, con diferencia, el error más visto en Unity.',
          pistas: ['¿Qué pone en la casilla Moneda del componente Recoger?', 'Elige Moneda en la lista de esa casilla, o arrástrala desde la Hierarchy.'], notas: ['referencia', 'excepcion'], resuelve: p => { comp(busca(p, 'Cube'), 'Recoger').val.moneda = { ref: busca(p, 'Moneda').id }; } },
        { que: '`Vector3.Distance` mide lo que separa dos puntos. El `if` ya sabe cuándo Cube está cerca.', tarea: 'Dentro del `if`, **esconde** la moneda con `SetActive(false)`.', mira: 'script', abre: R,
          revisa: c => { const v = (c.val('Cube', 'Recoger') || {}).moneda, o = v && c.p.objetos.find(x => x.id === v.ref); if (!o) return [[false, 'Hay una moneda asignada', 'La casilla Moneda está vacía.']]; const a = c.sim({ seg: .3, coloca: { Cube: [o.pos[0], .5, o.pos[2]] } }), b = c.sim({ seg: .3 }); return [[a.fin(o.nombre) && !a.fin(o.nombre).activo, 'Desaparece al tocarla', a.fin('Cube').activo ? 'Cube pasa por encima y la moneda sigue ahí.' : 'Has escondido a Cube: tiene que ser moneda.SetActive.'], [b.fin(o.nombre).activo, 'De lejos, sigue en su sitio', 'Desaparece sin tocarla: la línea está fuera del if.']]; },
          porque: 'Un objeto desactivado ni se ve ni ejecuta su `Update`. No se ha borrado: se puede volver a activar, y eso nos vendrá bien.',
          pistas: ['¿A quién hay que esconder?', 'moneda.SetActive(…); y dentro, false.'], sol: 'moneda.SetActive(false);', notas: ['setactive', 'distance'], resuelve: p => pon(p, '// TODO: esconde la moneda', 'moneda.SetActive(false);', R) },
        { que: 'Medir si algo está cerca hará falta también con los obstáculos y la salida. Mejor una **función** propia. He dejado una, `Cerca`, que siempre dice que no.', tarea: 'Haz que `Cerca` devuelva si la distancia a `otro` es menor que 1, y usa `Cerca(moneda.transform)` en el `if`.', mira: 'script', abre: R,
          antes: p => h.mete(p, R, 'final', ['// Dice si otro objeto está a menos de una unidad', 'bool Cerca(Transform otro)', '{', '    return false;  // TODO', '}']),
          revisa: c => { const s = sinCom(c.src(R)), v = (c.val('Cube', 'Recoger') || {}).moneda, o = (v && c.p.objetos.find(x => x.id === v.ref)) || monedas(c.p)[0], a = c.sim({ seg: .3, coloca: { Cube: [o.pos[0], .5, o.pos[2]] } }), b = c.sim({ seg: .3 }); return [[/if\s*\(\s*Cerca\s*\(/.test(s), 'El if pregunta con Cerca(…)', 'El if todavía no usa Cerca.'], [!a.fin(o.nombre).activo && b.fin(o.nombre).activo, 'La moneda se recoge igual que antes', a.fin(o.nombre).activo ? 'Ya no se recoge: ¿Cerca sigue devolviendo false?' : 'Desaparece sin tocarla.'], [veces(s, /Vector3\.Distance/g) === 1, 'La distancia se calcula en un solo sitio', 'Hay dos Vector3.Distance: borra la línea antigua de Update.']]; },
          porque: '`bool Cerca(Transform otro)` se lee: «Cerca **recibe** un Transform y **devuelve** verdadero o falso». `return` entrega el resultado. Dentro, `otro` es lo que le pases cada vez.',
          pistas: ['Una comparación ya vale verdadero o falso. ¿Hace falta un if dentro?', 'return Vector3.Distance(transform.position, otro.position) < 1f;'], sol: 'bool Cerca(Transform otro)\n{\n    return Vector3.Distance(transform.position, otro.position) < 1f;\n}', notas: ['funcion', 'parametro', 'return'], resuelve: p => { pon(p, 'return false;  // TODO', 'return Vector3.Distance(transform.position, otro.position) < 1f;', R); p.archivos[R] = p.archivos[R].replace(/\s*float distancia = [^\n]*\n/, '\n'); pon(p, 'if (distancia < 1f)', 'if (Cerca(moneda.transform))', R); } },
        { que: 'Una moneda sabe a poco. He añadido una lista `monedas`, un contador `puntos` y un bucle con tres tareas pendientes.', tarea: 'Completa las **tres líneas** del bucle, borra el `if` antiguo y la variable `moneda`, y asigna las monedas en el Inspector.', mira: 'script', abre: R, elige: 'Cube',
          antes: p => { h.mete(p, R, 'clase', ['public GameObject[] monedas;', 'int puntos = 0;', '']); h.mete(p, R, { en: 'Update' }, ['', 'for (int i = 0; i < monedas.Length; i++)', '{', '    if (monedas[i].activeSelf && Cerca(monedas[i].transform))', '    {', '        // TODO 1: esconde monedas[i]', '        // TODO 2: suma 1 a puntos', '        // TODO 3: escribe los puntos en la Console', '    }', '}']); },
          revisa: c => { const l = monedas(c.p), v = (c.val('Cube', 'Recoger') || {}).monedas || [], ids = v.filter(Boolean).map(x => x.ref), llenas = l.length > 0 && l.every(o => ids.includes(o.id)) && ids.length === v.length, r = c.sim({ seg: .3 + l.length / 6, cada: ruta(c.p) }), quedan = l.filter(o => r.fin(o.nombre).activo), dice = r.dichos.some(t => new RegExp(`(^|\\D)${l.length}(\\D|$)`).test(t)); return [[llenas, 'La lista tiene todas las monedas', `Hay ${ids.length} de ${l.length} asignadas${v.length > ids.length ? ', y huecos en None' : ''}.`], [llenas && !r.fallos.length, 'Sin errores en marcha', r.fallos[0] ? r.fallos[0].es : 'Asigna primero las monedas.'], [llenas && !quedan.length, 'Se recogen todas', `Siguen ahí: ${quedan.map(o => o.nombre).join(', ')}.`], [dice, `La Console cuenta hasta ${l.length}`, veces(c.src(R), /\bmoneda\b/g) ? 'La cuenta no cuadra. ¿Queda el if antiguo, que esconde una moneda sin sumarla?' : 'No veo el total en la Console: ¿sumas y escribes puntos?']]; },
          porque: '`puntos++` suma uno. Va **en la clase** y no en `Update`, porque ahí volvería a cero en cada fotograma. Y `activeSelf` evita contar dos veces la misma.',
          pistas: ['Ya sabes hacer las tres cosas por separado: ¿en qué pasos las hiciste?', 'SetActive, puntos++ y Debug.Log. Usa monedas[i], con su número.'], sol: 'monedas[i].SetActive(false);\npuntos++;\nDebug.Log("Puntos: " + puntos);', notas: ['contador', 'indice'], resuelve: p => { pon(p, '// TODO 1: esconde monedas[i]', 'monedas[i].SetActive(false);', R); pon(p, '// TODO 2: suma 1 a puntos', 'puntos++;', R); pon(p, '// TODO 3: escribe los puntos en la Console', 'Debug.Log("Puntos: " + puntos);', R); p.archivos[R] = p.archivos[R].replace(/\s*if \(Cerca\(moneda\.transform\)\)\s*\{[^}]*\}/, '').replace(/\s*public GameObject moneda;/, ''); comp(busca(p, 'Cube'), 'Recoger').val.monedas = monedas(p).map(o => ({ ref: o.id })); } },
        { que: 'Los obstáculos no molestan a nadie. Hay una lista `obstaculos` y una función `Volver` vacía.', tarea: 'Haz que `Volver` lleve a Cube a su **posición inicial**, y que se llame al estar **cerca de un obstáculo**. Asigna la lista.', mira: 'script', abre: R, elige: 'Cube',
          antes: p => { h.mete(p, R, 'clase', ['public Transform[] obstaculos;']); h.mete(p, R, 'final', ['void Volver()', '{', '    // TODO: a la casilla de salida', '}']); },
          revisa: c => { const l = otros(c.p), v = (c.val('Cube', 'Recoger') || {}).obstaculos || [], ids = v.filter(Boolean).map(x => x.ref), llenas = l.length > 0 && l.every(o => ids.includes(o.id)) && ids.length === v.length; const peor = l.filter(o => { const r = c.sim({ seg: .5, cada: m => { if (m.fotograma === 10) { const g = n => m.gos.find(x => x.nombre === n); U.ponP(g('Cube'), U.mundoP(g(o.nombre))); } } }); return dist(r.fin('Cube'), r.ini('Cube')) > .6; }); const r = c.sim({ seg: .3 }); return [[llenas, 'La lista tiene todos los obstáculos', `Hay ${ids.length} de ${l.length} asignados.`], [!r.fallos.length, 'Sin errores en marcha', r.fallos[0] && r.fallos[0].es], [llenas && !peor.length, 'Al chocar, vuelve al principio', peor.length === l.length ? 'Choca y no pasa nada, o vuelve a otro sitio distinto del que marca Start.' : `No reacciona con: ${peor.map(o => o.nombre).join(', ')}.`]]; },
          porque: 'La misma función `Cerca` sirve para monedas y obstáculos: **se escribe una vez y se usa donde haga falta**. Y leer `Volver();` se entiende sin mirar qué hay dentro.',
          pistas: ['¿Qué bucle de este archivo se parece a lo que necesitas?', 'Otro for en Update, con if (Cerca(obstaculos[i])). En Volver, la misma línea de posición que en Start.'], sol: '// En Update\nfor (int i = 0; i < obstaculos.Length; i++)\n{\n    if (Cerca(obstaculos[i]))\n    {\n        Volver();\n    }\n}\n\n// En Volver\ntransform.position = new Vector3(-5f, 0.5f, 2f);', resuelve: p => { pon(p, '// TODO: a la casilla de salida', 'transform.position = new Vector3(-5f, 0.5f, 2f);', R); h.mete(p, R, { en: 'Update' }, ['', 'for (int i = 0; i < obstaculos.Length; i++)', '{', '    if (Cerca(obstaculos[i]))', '    {', '        Volver();', '    }', '}']); comp(busca(p, 'Cube'), 'Recoger').val.obstaculos = otros(p).map(o => ({ ref: o.id })); } }
      ]
    },
    {
      id: 'c11', titulo: 'Se puede ganar', resumen: 'Condición de victoria y reinicio', seccion: ['unity1', 'publicas'],
      llevas: ['Un `bool` sirve para recordar si algo ya ha pasado.', 'Reiniciar es devolver **todos** los valores a como estaban.', 'Un juego terminado, aunque sea pequeño, vale más que uno enorme a medias.'],
      piensa: '¿Qué cambiarías primero para que tu juego fuera más divertido? ¿Y para que lo entendiera alguien sin que se lo expliques?',
      pasos: [
        { que: 'Falta un final. Hay un disco verde, **Salida**, y un `if` esperando.', tarea: 'Asigna **Salida** en el Inspector de Cube y haz que la Console celebre algo al llegar.', mira: 'script', abre: R, elige: 'Cube',
          antes: p => { if (!busca(p, 'Salida')) crea(p, 'Salida', 'cylinder', { pos: [5.5, .05, 0], esc: [1.4, .05, 1.4], color: '#2fb565' }); h.mete(p, R, 'clase', ['public Transform salida;']); h.mete(p, R, { en: 'Update' }, ['', 'if (Cerca(salida))', '{', '    // TODO: celébralo en la Console', '}']); },
          revisa: c => { const v = (c.val('Cube', 'Recoger') || {}).salida, s = c.obj('Salida'), a = c.sim({ seg: .5, coloca: { Cube: s ? s.pos : [0, 0, 0] } }), b = c.sim({ seg: .5 }); return [[v && s && v.ref === s.id, 'Salida está asignada', 'La casilla Salida pone None.'], [!b.fallos.length && a.dichos.length > b.dichos.length, 'Al llegar, la Console dice algo', 'Al llegar a la salida no sale ningún mensaje nuevo.']]; },
          porque: 'Funciona, pero lo grita **en cada fotograma** mientras estés encima. Ya sabes de quién es la culpa: de `Update`.',
          pistas: ['Son dos cosas: una en el Inspector y otra en el código.', 'Un Debug.Log dentro del if. La lista de Salida está en el componente Recoger.'], sol: 'Debug.Log("¡Has ganado!");', resuelve: p => { pon(p, '// TODO: celébralo en la Console', 'Debug.Log("¡Has ganado!");', R); comp(busca(p, 'Cube'), 'Recoger').val.salida = { ref: busca(p, 'Salida').id }; } },
        { que: 'Hay que recordar que ya se ha ganado. Para eso está `ganado`, un `bool` que empieza en `false`.', tarea: 'Celebra solo si **todavía no** se ha ganado y, al hacerlo, pon `ganado` a `true`.', mira: 'script', abre: R,
          antes: p => h.mete(p, R, 'clase', ['bool ganado = false;']),
          revisa: c => { const s = c.obj('Salida'), n = c.sim({ seg: 1, coloca: { Cube: s ? s.pos : [0, 0, 0] } }).dichos.length - c.sim({ seg: 1 }).dichos.length; return [[n === 1, 'Se celebra una sola vez', n < 1 ? 'No sale el mensaje. ¿Has puesto ganado a true antes de comprobarlo?' : `Sale ${n} veces en un segundo.`]]; },
          porque: '`!ganado` se lee «no ganado»: el signo **!** da la vuelta a un bool. Este patrón, comprobar y marcar, aparece en todos los juegos: puertas, diálogos, logros.',
          pistas: ['¿Con qué signo se dice «no»?', 'if (!ganado && Cerca(salida)), y dentro, ganado = true;'], sol: 'if (!ganado && Cerca(salida))\n{\n    ganado = true;\n    Debug.Log("¡Has ganado!");\n}', notas: ['bandera'], resuelve: p => { pon(p, 'if (Cerca(salida))', 'if (!ganado && Cerca(salida))', R); pon(p, 'Debug.Log("¡Has ganado!");', 'ganado = true;\n            Debug.Log("¡Has ganado!");', R); } },
        { que: 'Se puede ir directo a la salida. Así las monedas no sirven de nada.', tarea: 'Exige también tener **todas** las monedas para ganar.', mira: 'script', abre: R,
          revisa: c => { const s = c.obj('Salida'), l = monedas(c.p).length, a = c.sim({ seg: 1, coloca: { Cube: s ? s.pos : [0, 0, 0] } }).dichos.length - c.sim({ seg: 1 }).dichos.length, r = c.sim({ seg: 1 + l / 6, cada: ruta(c.p, [[2, alaSalida]]) }), n = r.logs.filter(x => x.nivel === 'log' && x.f > (l + 2) * 10).length; return [[a === 0, 'Sin monedas, no se gana', 'Se puede ganar sin recogerlas.'], [n === 1, 'Con todas, sí', n ? `El mensaje sale ${n} veces.` : 'Con todas las monedas tampoco se gana. Compara puntos con monedas.Length.']]; },
          porque: 'Las reglas de un juego son **condiciones**. Con `monedas.Length` en vez de un 3, puedes añadir más y la regla sigue valiendo.',
          pistas: ['¿Qué dos números tienen que ser iguales?', 'Otro && con puntos == monedas.Length.'], sol: 'if (!ganado && puntos == monedas.Length && Cerca(salida))', resuelve: p => pon(p, '!ganado && Cerca(salida)', '!ganado && puntos == monedas.Length && Cerca(salida)', R) },
        { que: 'Para volver a jugar hay que parar y darle a Play. La tecla **R** ya devuelve a Cube, pero nada más.', tarea: 'Al pulsar R, que vuelvan también las **monedas**, y que `puntos` y `ganado` empiecen de cero.', mira: 'script', abre: R,
          antes: p => h.mete(p, R, { en: 'Update' }, ['', 'if (Input.GetKeyDown(KeyCode.R))', '{', '    Volver();', '    // TODO: monedas visibles, puntos a 0 y ganado a false', '}']),
          revisa: c => { const l = monedas(c.p), n = l.length; let vivas = null, ini = null; const pulsa = (m, g) => m.tecla('KeyR', true), mira = (m, g) => { vivas = l.filter(o => g(o.nombre).activo).length; ini = U.mundoP(g('Cube')); }, otra = l.map((o, i) => [5 + i, (m, g) => U.ponP(g('Cube'), U.mundoP(g(o.nombre)))]), r = c.sim({ seg: (2 * n + 9) / 6, cada: ruta(c.p, [[2, alaSalida], [3, pulsa], [4, mira], ...otra, [6 + n, alaSalida]]) }), t = (n + 6 + n) * 10, g2 = r.logs.filter(x => x.nivel === 'log' && x.f > t).length; return [[ini && dist(ini, r.ini('Cube')) < .6, 'Cube vuelve al principio', 'Cube no vuelve al pulsar R.'], [vivas === n, 'Vuelven las monedas', `Con R aparecen ${vivas ?? 0} de ${n}.`], [g2 === 1, 'Se puede ganar otra vez', g2 ? `En la segunda partida el mensaje sale ${g2} veces.` : 'En la segunda partida no se gana: revisa puntos y ganado.']]; },
          porque: 'Olvidar un valor al reiniciar es una fuente inagotable de fallos raros. La pregunta útil es: **¿qué ha cambiado desde el principio?**',
          pistas: ['¿Qué tres cosas cambian durante una partida?', 'Un for con monedas[i].SetActive(true), y dos asignaciones.'], sol: 'for (int i = 0; i < monedas.Length; i++)\n{\n    monedas[i].SetActive(true);\n}\npuntos = 0;\nganado = false;', notas: ['reinicio'], resuelve: p => pon(p, '// TODO: monedas visibles, puntos a 0 y ganado a false', 'for (int i = 0; i < monedas.Length; i++)\n            {\n                monedas[i].SetActive(true);\n            }\n            puntos = 0;\n            ganado = false;', R) },
        { que: 'El proyecto se llama `SinTitulo_final_v2_BUENO`. Eso no se le hace a un juego.', tarea: 'Ponle **nombre** al proyecto, arriba a la izquierda.', mira: 'nombre',
          revisa: c => [[c.p.nombre.trim().length > 1 && !/^sin ?t[ií]tulo/i.test(c.p.nombre), 'El juego tiene nombre', 'Sigue sin título.']],
          porque: 'Ponerle nombre es decidir de qué va. Si no se te ocurre, piensa en qué hace quien juega, no en qué aspecto tiene.',
          pistas: ['¿Dónde pone SinTitulo?', 'Arriba a la izquierda. Pulsa y escribe.'], resuelve: p => { p.nombre = 'Cubismo'; } },
        { que: 'Ya no queda nada pendiente. Solo falta jugarlo.', tarea: 'Dale a Play y **gana la partida**: todas las monedas y a la salida.', mira: 'game',
          revisa: c => [[c.ui.ganado, 'Has terminado tu propio juego', 'Recoge todas las monedas sin tocar los obstáculos y entra en el disco verde.']],
          porque: 'Has escrito un juego: tiene protagonista, reglas, obstáculos, objetivo y final. Descárgalo y móntalo en Unity: **el código es el mismo**.',
          pistas: ['¿Es muy difícil? El Inspector es tuyo.', 'Baja la Velocidad de Ola, o la Amplitud. Las teclas son WASD o las flechas.'], resuelve: (p, ui) => { ui.ganado = 1; } }
      ]
    }
  ];

  // ==================================================================================================
  // Informes de errores: casos sueltos contados por quien prueba el juego. Cada uno trae su propio proyecto.
  const S = (n, campos, start, update) => `using UnityEngine;\n\npublic class ${n} : MonoBehaviour\n{\n${campos ? campos.map(x => '    ' + x).join('\n') + '\n\n' : ''}${start ? `    void Start()\n    {\n${start.map(x => (x ? '        ' + x : '')).join('\n')}\n    }\n\n` : ''}    void Update()\n    {\n${update.map(x => (x ? '        ' + x : '')).join('\n')}\n    }\n}\n`;
  const caso = (archivos, puesto = {}, mas) => { const p = U.proyectoNuevo(); p.nombre = 'Informe'; const c = busca(p, 'Cube'); c.pos = [-5, .5, 0]; c.color = '#7ed29c'; for (const [n, s] of Object.entries(archivos)) { p.archivos[n + '.cs'] = s; if (puesto[n] !== null) c.comp.push({ script: n, on: true, val: puesto[n] || {} }); } if (mas) mas(p); return p; };
  const INFORMES = [
    { id: 'i1', tras: 2, titulo: 'Ni se inmuta', quien: 'Compañera de mesa', cuenta: 'He escrito el script, lo he guardado y no hay ningún error. Le doy a Play y el cubo ni se inmuta.', metas: 'Que Cube gire al darle a Play, sin cambiar el código.',
      proyecto: () => caso({ Peonza: S('Peonza', null, null, ['transform.Rotate(0f, 90f * Time.deltaTime, 0f);']) }, { Peonza: null }),
      revisa: c => { const g = giro(c.sim({ seg: 1 }).camino.Cube || []), o = c.p.objetos.find(x => comp(x, 'Peonza') && x.nombre !== 'Cube'); return [[g > 30, 'Cube gira', o ? `El script está en ${o.nombre}, no en Cube.` : 'Cube sigue quieto. El código es correcto: mira qué componentes tiene.']]; },
      porque: 'El script existía, pero **no estaba en ningún objeto**. Ante un «no hace nada» sin errores, lo primero es mirar el Inspector: ¿está puesto?, ¿tiene la casilla marcada?',
      pistas: ['¿Qué componentes tiene Cube?', 'Selecciona Cube y usa Add Component.'], nota: 'addcomponent', resuelve: p => busca(p, 'Cube').comp.push({ script: 'Peonza', on: true, val: {} }) },
    { id: 'i2', tras: 3, titulo: 'No me deja tocar la X', quien: 'Alguien de otro grupo', cuenta: 'Solo quiero que empiece en X = 3. La línea se entiende perfectamente y Unity me la subraya igual.', metas: 'Que Cube empiece en X = 3, a la misma altura que tenía.',
      proyecto: () => caso({ Colocar: S('Colocar', null, ['transform.position.x = 3f;'], ['']) }),
      revisa: c => { if (!c.m.ok) return [[false, 'El código compila', 'Todavía hay un error.']]; const f = c.sim({ seg: .1 }).fin('Cube'); return [[true, 'El código compila', ''], [Math.abs(f.x - 3) < .05, 'Empieza en X = 3', `Empieza en X = ${n1(f.x)}.`], [Math.abs(f.y - .5) < .05, 'No cambia de altura', `Su Y ha pasado a ${n1(f.y)}.`]]; },
      porque: '`transform.position` te da una **copia** del Vector3. Cambiar la X de la copia no movería nada, así que C# lo prohíbe. Se asigna el vector entero.',
      pistas: ['¿Qué hay que darle a position: un número o un Vector3?', 'new Vector3(3f, transform.position.y, transform.position.z)'], nota: 'position', resuelve: p => pon(p, 'transform.position.x = 3f;', 'transform.position = new Vector3(3f, transform.position.y, transform.position.z);', 'Colocar.cs') },
    { id: 'i3', tras: 5, titulo: 'En el del aula sale disparado', quien: 'Quien prueba el juego en clase', cuenta: 'En mi portátil va bien y en el ordenador del aula sale disparado. Es el mismo archivo, lo juro.', metas: 'Que recorra lo mismo en cualquier ordenador, a unas 3 unidades por segundo.',
      proyecto: () => caso({ Avanza: S('Avanza', ['public float velocidad = 0.05f;'], null, ['transform.Translate(velocidad, 0f, 0f);']) }),
      revisa: c => { const d = tresFps(c, recorre); return [[iguales(d) && d[1] > .01, 'Recorre lo mismo a 30, 60 y 144 fps', `En 2 segundos recorre ${d.map(n1).join(', ')}.`], [Math.abs(d[1] - 6) < 1.5, 'Va a unas 3 unidades por segundo', `Va a ${n1(d[1] / 2)}. Ojo: el Inspector tiene su propio valor.`]]; },
      porque: 'Avanzaba **por fotograma**. Al añadir `Time.deltaTime`, la velocidad pasa a ser por segundo y hay que subirla… también en el Inspector, que es el que manda.',
      pistas: ['¿Qué cambia de un ordenador a otro?', 'Multiplica por Time.deltaTime y luego ajusta Velocidad en el Inspector.'], nota: 'deltatime', resuelve: p => { pon(p, 'Translate(velocidad,', 'Translate(velocidad * Time.deltaTime,', 'Avanza.cs'); busca(p, 'Cube').comp[0].val.velocidad = 3; } },
    { id: 'i4', tras: 6, titulo: 'He subido la velocidad y sigue igual', quien: 'Compañero de proyecto', cuenta: 'He puesto la velocidad a 6 en el código, he guardado, he vuelto a guardar por si acaso y sigue a paso de tortuga.', metas: 'Que Cube avance a 6 unidades por segundo.',
      proyecto: () => caso({ Avanza: S('Avanza', ['public float velocidad = 6f;'], null, ['transform.Translate(velocidad * Time.deltaTime, 0f, 0f);']) }, { Avanza: { velocidad: .5 } }),
      revisa: c => { const d = recorre(c, { seg: 1 }); return [[Math.abs(d - 6) < .3, 'Avanza a 6 por segundo', `Avanza a ${n1(d)}.`]]; },
      porque: 'El componente ya tenía un **0.5 guardado en el Inspector**, y ese es el que cuenta. Se arregla escribiendo 6 ahí o con Reset.',
      pistas: ['¿Dónde más está escrita la velocidad?', 'Selecciona Cube y mira el componente Avanza.'], nota: 'manda', resuelve: p => { busca(p, 'Cube').comp[0].val.velocidad = 6; } },
    { id: 'i5', tras: 6, titulo: 'Lo dejé perfecto', quien: 'Quien monta el nivel', cuenta: 'Coloqué el cubo en X = 3 con el juego en marcha, quedó perfecto, paré para enseñarlo y se borró todo. ¿Se ha roto?', metas: 'Que Cube esté en X = 3 y siga ahí después de parar.',
      proyecto: () => caso({ Peonza: S('Peonza', null, null, ['transform.Rotate(0f, 90f * Time.deltaTime, 0f);']) }),
      revisa: c => [[Math.abs(c.obj('Cube').pos[0] - 3) < .1, 'Cube está en X = 3 con el juego parado', `Está en X = ${n1(c.obj('Cube').pos[0])}.${c.ui.tocaPlay ? ' Lo has movido durante el Play, y eso se pierde.' : ''}`]],
      porque: 'No se rompe nada: al parar, la escena **vuelve a como estaba**. Se coloca con el juego parado. Que la interfaz se tiña en Play es justo para avisar.',
      pistas: ['¿De qué color estaba la interfaz cuando lo movió?', 'Con el juego parado, cambia la X en el Transform.'], nota: 'pierde', resuelve: p => { busca(p, 'Cube').pos[0] = 3; } },
    { id: 'i6', tras: 9, titulo: 'La consola en rojo', quien: 'Quien programa la ola', cuenta: 'Funciona, se mueven todos… pero la consola se llena de rojo sin parar. ¿Lo dejo así?', metas: 'Que se muevan los tres cubos sin ningún error.',
      proyecto: () => caso({ Ola: OLA.replace('i < 1', 'i <= cubos.Length').replace('velocidad)', 'velocidad + i)') }, { Ola: null }, p => { for (const x of [-2, 0, 2]) crea(p, U.nombreLibre(p, 'Cube'), 'cube', { pos: [x, .5, 0], color: '#58c47f' }); crea(p, 'Obstaculos', null, { comp: [{ script: 'Ola', on: true, val: { cubos: otros(p).map(o => ({ ref: o.id })) } }] }); }),
      revisa: c => { const r = c.sim({ seg: 1 }), q = otros(c.p).filter(o => { const l = r.camino[o.nombre].map(k => k.z); return Math.max(...l) - Math.min(...l) < .5; }); return [[!r.fallos.length, 'No hay errores en marcha', r.fallos[0] && r.fallos[0].es], [!q.length, 'Se mueven los tres', `Quietos: ${q.map(o => o.nombre).join(', ')}.`]]; },
      porque: 'Con `<=` el bucle da **una vuelta de más** y pide el elemento 3, que no existe: son el 0, el 1 y el 2. «Funciona» y «no da errores» no son lo mismo.',
      pistas: ['Con tres elementos, ¿cuál es el número del último?', 'Mira el signo de la condición del for.'], nota: 'indice', resuelve: p => pon(p, 'i <= cubos', 'i < cubos', 'Ola.cs') },
    { id: 'i7', tras: 9, titulo: 'Se queda colgado', quien: 'Alguien con prisa', cuenta: 'Quería que el cubo llegara a X = 3 al empezar. Le doy a Play y Unity se queda pensando para siempre. He tenido que cerrarlo.', metas: 'Que Cube llegue a X = 3 (más o menos) sin que se cuelgue nada.',
      proyecto: () => caso({ Llegar: S('Llegar', null, ['while (transform.position.x < 3f)', '{', '    transform.Translate(-0.1f, 0f, 0f);', '}'], ['']) }),
      revisa: c => { const r = c.sim({ seg: .1 }), f = r.fin('Cube'); return [[!r.fallos.length, 'El bucle termina', 'El bucle sigue sin acabar nunca.'], [f && Math.abs(f.x - 3) < .3, 'Llega a X = 3', f ? `Se queda en X = ${n1(f.x)}.` : '']]; },
      porque: 'Con cada vuelta se **alejaba** de 3, así que la condición no dejaba de cumplirse. Algo de dentro del bucle tiene que acercar el final. En Unity no hay red: guarda antes de probar un `while`.',
      pistas: ['En cada vuelta, ¿se acerca a 3 o se aleja?', 'Mira el signo de Translate.'], nota: 'while', resuelve: p => pon(p, '-0.1f', '0.1f', 'Llegar.cs') }
  ];

  // ---------- Modo libre: ejemplos cortos para abrir y cambiar ----------
  const EJEMPLOS = [
    { id: 'vacio', titulo: 'Proyecto vacío', que: 'Un suelo, un cubo y todo por hacer.', proyecto: () => { const p = U.proyectoNuevo(); p.nombre = 'Mi proyecto'; busca(p, 'Cube').pos[1] = .5; return p; } },
    { id: 'orbita', titulo: 'Órbita', que: 'Sin y Cos juntos dibujan un círculo. Cambia el radio, o usa radios distintos para X y Z.', proyecto: () => caso({ Orbita: S('Orbita', ['public float radio = 3f;', 'public float velocidad = 1.5f;'], null, ['float x = Mathf.Cos(Time.time * velocidad) * radio;', 'float z = Mathf.Sin(Time.time * velocidad) * radio;', 'transform.position = new Vector3(x, 0.5f, z);']) }) },
    { id: 'latido', titulo: 'Latido', que: 'Un vaivén aplicado al tamaño. Prueba con Mathf.Abs para que rebote.', proyecto: () => caso({ Latido: S('Latido', ['public float ritmo = 4f;', 'public float fuerza = 0.2f;'], null, ['float t = 1f + Mathf.Sin(Time.time * ritmo) * fuerza;', 'transform.localScale = new Vector3(t, t, t);']) }) },
    { id: 'arcoiris', titulo: 'Arcoíris', que: 'HSVToRGB recorre los colores con un solo número entre 0 y 1.', proyecto: () => caso({ Arcoiris: S('Arcoiris', ['public float velocidad = 0.2f;'], null, ['Renderer r = GetComponent<Renderer>();', 'r.material.color = Color.HSVToRGB(Mathf.Repeat(Time.time * velocidad, 1f), 0.8f, 1f);', 'transform.Rotate(20f * Time.deltaTime, 45f * Time.deltaTime, 0f);']) }) },
    { id: 'perseguir', titulo: 'Te sigue', que: 'Una esfera persigue a Cube, que se mueve con WASD. MoveTowards avanza sin pasarse.', proyecto: () => caso({ Mover: S('Mover', ['public float velocidad = 5f;'], null, ['float h = Input.GetAxis("Horizontal");', 'float v = Input.GetAxis("Vertical");', 'transform.Translate(h * velocidad * Time.deltaTime, 0f, v * velocidad * Time.deltaTime);']), Perseguir: S('Perseguir', ['public Transform objetivo;', 'public float velocidad = 2f;'], null, ['transform.position = Vector3.MoveTowards(transform.position, objetivo.position, velocidad * Time.deltaTime);']) }, { Perseguir: null }, p => crea(p, 'Fantasma', 'sphere', { pos: [4, .5, 2], color: '#ff6f9f', comp: [{ script: 'Perseguir', on: true, val: { objetivo: { ref: busca(p, 'Cube').id } } }] })) },
    { id: 'baile', titulo: 'Coreografía', que: 'Una lista de cubos y un for. Duplica un cubo, añádelo a la lista y se une al baile.', proyecto: () => caso({ Baile: S('Baile', ['public Transform[] cubos;', 'public float ritmo = 3f;', 'public float desfase = 0.5f;'], null, ['for (int i = 0; i < cubos.Length; i++)', '{', '    float y = 0.5f + Mathf.Abs(Mathf.Sin(Time.time * ritmo + i * desfase)) * 2f;', '    cubos[i].position = new Vector3(i * 1.5f - 5f, y, 0f);', '    cubos[i].Rotate(0f, 90f * Time.deltaTime, 0f);', '}']) }, { Baile: null }, p => { for (let i = 0; i < 7; i++) crea(p, U.nombreLibre(p, 'Cube'), 'cube', { pos: [i * 1.5 - 3.5, .5, 0], color: ['#2fb565', '#58c47f', '#7ed29c', '#a3dfb9', '#ffc400', '#ff9a3c', '#ff5a00'][i] }); crea(p, 'Coreografia', null, { comp: [{ script: 'Baile', on: true, val: { cubos: p.objetos.filter(o => o.malla === 'cube').map(o => ({ ref: o.id })) } }] }); }) }
  ];

  // ---------- Contexto para comprobar un paso ----------
  function contexto(p, ui = {}, memo, m) {
    m = m || new U.Motor(p);
    const guardadas = new Map();
    return {
      p, ui, memo, m,
      sim: op => { const k = op.cada ? null : JSON.stringify(op); if (k && guardadas.has(k)) return guardadas.get(k); const r = U.simula(p, op); if (k) guardadas.set(k, r); return r; },
      src: a => p.archivos[a] || '',
      obj: n => busca(p, n),
      val: (o, s) => { const c = comp(busca(p, o), s); return c && c.val; },
      ini: (s, v) => { const k = m.clases[s], f = k && k.campos.find(x => x.nombre === v); return f && f.ini(); }
    };
  }
  // Devuelve [{ ok, t, mal }]. Si el código no compila, lo primero es eso
  function revisa(paso, c) {
    try {
      const l = paso.revisa(c);
      return l.map(([ok, t, mal]) => ({ ok: !!ok, t, mal: mal || '' }));
    } catch (e) {
      if (!c.m.ok) return [{ ok: false, t: 'El código compila', mal: 'Primero hay que arreglar el error: hasta entonces, nada se puede probar.' }];
      return [{ ok: false, t: 'Todo lo necesario está en la escena', mal: 'Falta algún objeto o script de los pasos anteriores. Mira si se ha borrado o ha cambiado de nombre; si no, «Rehacer el paso» lo prepara de nuevo.', e }];
    }
  }
  const cumple = l => l.length > 0 && l.every(x => x.ok);
  // Un proyecto de ejemplo, resuelto hasta el principio de ese paso
  function ejemplo(cap, paso = 0) {
    const p = U.proyectoNuevo();
    CAPITULOS.slice(0, cap + 1).forEach((c, i) => c.pasos.forEach((s, j) => {
      if (i === cap && j >= paso) return;
      if (s.antes) s.antes(p);
      new U.Motor(p);
      s.resuelve(p, {});
    }));
    new U.Motor(p);
    return p;
  }

  root.Capitulos = { CAPITULOS, INFORMES, EJEMPLOS, contexto, revisa, cumple, ejemplo };
  if (typeof module !== 'undefined') module.exports = root.Capitulos;
})(typeof window !== 'undefined' ? window : globalThis);
