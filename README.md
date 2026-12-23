# Portal educativo · FP Comunicación Audiovisual

Portal central con el material didáctico de cada módulo.

| Carpeta | Módulo |
|---|---|
| `deim/` | Desarrollo de Entornos Interactivos Multidispositivo |
| `isde/` | Instalaciones de Sonorización de Eventos |
| `realizacion-tv/` | Procesos de Realización de Televisión |
| `laboratorio-de-mezcla/` | Laboratorio de mezcla |
| `planificacion-montaje/` | Planificación del montaje y postproducción |

`index.html` es el portal (Three.js, guardado localmente en `assets/vendor/`; no hay build ni dependencias).
## Módulos como escritorio

Montaje, ISDE, DEIM y PRTV se ven como un sistema operativo (escritorio con ventanas en el ordenador, apps en el móvil). El motor es común y vive en `assets/escritorio/`; cada módulo solo tiene un `index.html` mínimo y un `assets/modulo.js` con sus temas, accesos directos y programas propios (los campos están explicados al principio de `assets/escritorio/escritorio.js`). Las lecciones son HTML con solo contenido, y las presentaciones pueden ser un `deck.html` o un `.json`.

Para las lecciones con programación (DEIM), `assets/escritorio/codigo.js` y `codigo.css` añaden los ejemplos de p5.js que se editan y ejecutan en la página (`<figure class="p5">`), los scripts desplegables (`<details class="code-file" data-file="codes/…">`), el botón «Copiar» y el coloreado con Prism. El módulo que los use los carga en su `index.html` y los monta desde `onLesson` en su `assets/modulo.js`.

En PRTV, las herramientas interactivas de la UT2 están en `realizacion-tv/assets/ut2.js` y `ut2.css`, y el simulador de `lessons/cabina.html` se abre como el programa «Cabina» (es la única página de un escritorio que sigue usando `site.css`).

El material es atemporal y vale para cualquier centro: sin horas, calendario, normativa autonómica ni criterios de calificación. Todo eso vive aparte, en `normativa/`.

Los tests de repaso van en la propia lección, como una lista `<ol class="repaso" data-key="tema">` (formato explicado en `assets/escritorio/repaso.js`); el módulo carga ese archivo y llama a `Repaso.mount` desde `onLesson`. El banco de montaje de ISDE (`isde/lessons/banco.html`) es un juego en una página aparte que el escritorio abre como programa: la lógica de señal y los niveles están en `isde/assets/banco/motor.js` (cada nivel es una entrada de `LEVELS` con sus aparatos, objetivos y, si arranca montado, su `setup` con las averías; `node tools/probar-niveles.js` comprueba que todos se pueden ganar), el editor de nodos en `juego.js` y el audio en `sonido.js` (canciones en `audio/`, que se van repartiendo entre los niveles, de Telefunken Live From The Lab, solo para uso educativo y no comercial; créditos en `audio/CREDITS.md`). Se juega en ordenador y en móvil.

## Mesa de mezclas de ISDE

Simulador de mesa digital inspirado en la X32 (`isde/lessons/mesa.html`), que el escritorio abre como el programa «Mesa» (`isde/index.html#mesa`). No es oficial ni usa marcas. La superficie, la pantalla con sus seis encoders y los botones siguen la distribución del manual de la X32 Compact, con el tema oscuro del sistema «consola» de la web (`assets/consola/tokens.css`). El código está en `isde/assets/mesa/`: `estado.js` (el modelo de la mesa, escenas y escala de faders), `practicas.js` (la parte de aprender: el paso a paso y los casos reales, cada uno con su escena de partida), `fuentes.js` (instrumentos y voces generados por código, para cuando no hay grabación), `audio.js` y `procesos.js` (motor Web Audio; puerta y compresor en un AudioWorklet), `interfaz.js` (la superficie) y `aprender.js` (el panel «Aprender», que recibe de la interfaz lo que necesita de la mesa). `letra.css` solo la carga la mesa normal: tamaños de letra (nada por debajo de 11 px), modo proyector (una zona cada vez, al 150 %) y cuatro faders a la vez en el móvil. Al añadir un paso o un caso, añade su solución a `tools/probar-mesa.js` y ejecuta `node tools/probar-mesa.js`.

El panel «Aprender» tiene dos partes. **Paso a paso**: 14 unidades desde cero (la mesa, faders y capas, Solo, previo, puerta, EQ, compresor, pan y Main, monitores, efectos, DCA y mute groups, entradas y ruteo, matrices, y escenas); cada paso pide una sola acción, señala el control y se da por hecho solo. **Casos reales**: 23 problemas contados como pasan en un ensayo o un directo, sin decir qué tocar; se comprueban a petición, con pistas opcionales y una explicación al resolverlos. Están escritos para quien no ha estado en un directo: cada ficha dice quién habla, qué pasa, las metas que hay que cumplir, el camino del sonido y las palabras que hacen falta.

Además de la lista hay dos tipos de caso. **Caso sorpresa**: una, dos o tres averías al azar de `FAULTS` (`practicas.js`), con un código de cinco caracteres que da siempre el mismo caso; el código depende del orden de esa lista, así que las averías nuevas van al final y el test recorre todas las combinaciones. **Caso de clase**: en «Modo profe», «Preparar un caso» guarda la mesa buena, la compara con la estropeada (`E.compare`, que mira lo que suena y no los botones), pide el enunciado y descarga un archivo que se abre desde «Casos reales». **Mi progreso** agrupa lo hecho por destrezas (`SKILL_OF`) y dice qué costó más, sin notas. En la unidad de escenas, Save y Load usan posiciones de prueba (`ui.slots`) que no tocan las propias.

Al abrirse pregunta por dónde empezar. El índice agrupa las unidades en tres etapas, señala por dónde seguir y tiene un glosario («Palabras»). Los pasos de ganancia, puerta y compresor llevan un dibujo en vivo, «Mantén pulsado: oír como estaba» compara con el punto de partida y cada unidad termina con lo que te llevas y una pregunta para pensar, que no puntúa. La mesa recuerda por qué paso ibas en cada unidad («Seguir donde lo dejaste») y cada unidad tiene «Ir a un paso» para entrar por cualquiera, con la mesa preparada como si ya se hubieran hecho los anteriores (las soluciones están en `P.HOW`, en `practicas.js`, y las usa el test). Los desplegables son propios (`lista()` en `interfaz.js`), con el mismo aspecto que las teclas.

La banda que suena es un tramo en bucle de un multipista de TELEFUNKEN, con cuatro canciones a elegir en la barra de arriba (`isde/assets/mesa/audio/`, ver su `CREDITS.md`; para añadir otra, una carpeta con las 14 pistas y una línea en `SONGS` de `estado.js`). Son solo para uso educativo y no comercial; sin ellos, la mesa usa las fuentes generadas. También suenan mientras se descarga la canción si tarda más de un segundo: arriba se ve el porcentaje y las pistas entran todas juntas (`loadBand` en `audio.js`).

Además de la mezcla, la mesa tiene dos cosas que se calculan aparte. **Acople**: el caso «Un pitido en el monitor» pone un camino de un bus a un micro (`s.ring` en `estado.js`, solo lo rellena el caso) con dos frecuencias de refuerzo; el motor lo hace sonar de verdad (un retardo de 8 ms, dos filtros y un limitador, en `audio.js`) y `ringMargin` calcula la ganancia de la vuelta con las mismas fórmulas de filtro que Web Audio (`biquadDb`). Se encuentra con la pestaña **RTA** de Meters, un analizador de espectro de la tira seleccionada. **DCA y mute groups**: 8 DCA (capa «DCA 1-8») y 6 mute groups (pantalla Mute Grp); cada canal los tiene asignados desde su Home (`c.dca`, `c.mg`), y lo que le llega de ellos lo dan `E.effFader` y `E.muted`, que usan el motor, la interfaz y los casos. Si falla la carga de las grabaciones, suena la fuente generada y el crédito de arriba lo dice (`Motor.degraded()`).

**Entradas y ruteo**: hay 32 entradas físicas (`s.inputs`: 16 locales y 16 en una caja de escenario), cada una con lo que tiene enchufado (`src`, que fija el nivel, y `feed`, lo que suena), y cada canal dice cuál recibe (`c.in`; −1, ninguna). Se cambia en la pantalla Routing o en el Config del canal. Las escenas guardadas antes del ruteo se abren igual (`unpack`). Para no gastar procesador, el motor solo monta los canales a los que les llega algo y crea cada envío la primera vez que se usa.

Tiene 32 canales, 16 buses, Main LR, Channel Strip, ruteo de entradas, Sends on Fader, DCA, mute groups, cuatro efectos de envío, seis matrices, escenas en JSON y la parte de aprender. Los buses 13 a 16 son la entrada de los efectos (Hall, Plate o Delay), que vuelven a la sala por FX Returns; cada bus es PRE o POST fader. Las matrices reciben el Main y los buses, y se escuchan con su Solo. Las reverbs se calculan en `audio.js`, sin archivos de sonido, y cada efecto solo se monta cuando se usa. Una escena guardada antes de los efectos que ya usaba esos buses se abre con el efecto callado, para que suene igual. Las simplificaciones respecto a la mesa real se ven dentro, en «Diferencias».

## Motor de DEIM

Simulador para aprender Unity escribiendo C# (`deim/lessons/motor.html`), que el escritorio abre como el programa «Motor» (`deim/index.html#motor`). No es oficial ni usa marcas. Cuenta cómo se hace un videojuego a partir del cubo por defecto, que se llama Cube y opina de todo. Tiene 11 capítulos (59 pasos), 7 informes de errores para arreglar y un modo libre con ejemplos.

El código está en `deim/assets/motor/`: `csharp.js` (lee, comprueba y ejecuta un subconjunto de C#, sin `eval` y con los códigos de error reales), `unity.js` (el motor: objetos, Transform, Input, Time y el ciclo Awake/Start/Update, con las coordenadas de Unity), `capitulos.js` (los pasos, las comprobaciones, los informes y los ejemplos), `cuaderno.js` (el glosario, los errores y los hallazgos), `guion.js` (**todas las frases de Cube**, para cambiarlas sin tocar nada más), `editor.js`, `vista.js` (Three.js), `interfaz.js` y `exporta.js` (el zip para montarlo en Unity).

Cada paso lleva su tarea, sus comprobaciones con el motivo de cada fallo (`revisa`), la explicación que sale al resolverlo (`porque`), dos pistas, la solución y las notas del cuaderno que desbloquea. Al añadir o cambiar un paso, escribe también su solución en `resuelve` y ejecuta `node tools/probar-motor.js`: comprueba que ningún paso empieza hecho y que todos se resuelven con su solución. El progreso y el cuaderno se guardan en el navegador (`deim-motor-…`). Las simplificaciones respecto a Unity se ven dentro, en «Diferencias».

## Reels

Cada módulo tiene su selección de vídeos cortos en `<módulo>/reels.html`, con un modo **Scroll** (un vídeo por pantalla) y un modo **Selección** (en rejilla). En el escritorio es la app «Reels» (`reels: true` en `assets/modulo.js`). El motor común es `assets/feed/` y la lista de cada módulo, `<módulo>/feed.json` (formato al principio de `assets/feed/feed.js`). Los reels de Instagram se tocan para verlos (algunos solo se abren en Instagram); los de YouTube y los vídeos propios arrancan solos, en silencio.

Para añadir desde el organizador de Instagram: marca la publicación como útil, etiquétala con el módulo (`deim`, `isde`, `prtv`, `montaje`, o con tema, `isde:sonido2`) y ejecuta:

```bash
node tools/publicar-feed.js
```

## Normativa

`normativa/` es la consulta de leyes para el alumnado: por módulo y por comunidad, con enlaces al BOE y al boletín autonómico, las dudas habituales y, marcado aparte como ejemplo (no es normativa), los criterios de una programación. Los datos están en `normativa/datos.js`; para añadir una comunidad basta otra entrada en `comunidades`. La misma consulta se abre como programa dentro de los módulos que son escritorio. Las normas cambian: al revisar los enlaces hay que actualizar la fecha `revisado`.

## Resto de secciones

`assets/site.css` y `assets/site.js` son un estilo y un comportamiento comunes; la cabina de PRTV usa la hoja de estilo. El laboratorio de mezcla ya no los usa: es una página autónoma (`laboratorio-de-mezcla/index.html`) con diseño de «hardware de bolsillo», su propio estilo dentro del archivo y modo claro u oscuro según el sistema. La hoja común es una interfaz de Notion en modo oscuro con la estética del portal. Cada sección se identifica con una clase en `<body>`:

| Clase | Sección | Color | Icono |
|---|---|---|---|
| `m-deim` | DEIM | `#2aff6b` | escena de editor: cubo y cursor |
| `m-isde` | ISDE | `#3ec5ff` | line array colgado de una truss |
| `m-prtv` | PRTV | `#ff5c5c` | cámara de hombro sobre trípode |
| `m-lab` | Laboratorio de mezcla | `#ffb020` | potenciómetros y faders |
| `m-mont` | Planificación del montaje | `#9b7bff` | monitores y línea de tiempo |

La clase fija el acento (`--acc`) y el icono (`--icon`, una máscara SVG lineal). El icono lo usan la marca de la barra superior y el icono de la cabecera, y `site.js` genera con él el favicon de la página. Cada página lleva además un favicon estático igual, por si no se ejecuta JavaScript.

`assets/escritorio/apuntes.css` incluye pasos numerados, teclas, esquemas de Timeline, escala de planos y listas de control que se guardan en el navegador. En las lecciones de Montaje, los `<div class="tool-slot" data-tool="…">` marcan dónde van las herramientas interactivas de cada lección; mientras están vacíos no se ven. La primera es `planificacion-montaje/assets/keyframes.js`, un simulador de Effect Controls que rellena los huecos `data-tool="keyframes"` (el texto del rótulo se elige con `data-text`).

La app Ruleta de Montaje (`planificacion-montaje/assets/ruleta.js`) recoge escenas de YouTube y sortea cuál se ve en clase. Los envíos pasan por [ntfy.sh](https://ntfy.sh), que los guarda 12 horas; no hace falta cuenta.

## Presentaciones

Cada presentación se escribe una sola vez en `<módulo>/slides/<nombre>.json`. La web la muestra con el visor de `assets/site.js` (`<div class="deck" data-src="slides/guia.json">`) y ofrece descargar el `.pptx` con el mismo nombre, que se genera así:

```bash
npm --prefix tools install
node tools/build-decks.js
```

Sin argumentos regenera todas; también se le puede pasar la ruta de un JSON concreto. Cada diapositiva admite `k` (antetítulo), `title`, `lead`/`text`, `items` (con `cols` y `ordered`), `groups`, `head` + `rows` (tabla), `stats`, `code` y `note`, y `type` puede ser `cover` o `big`. Dentro del texto, `**negrita**` y `` `código` ``.

Las portadas y los esquemas están en `assets/figuras.js`, una sola vez para la web y para el `.pptx`. En un `.json`, una diapositiva los pide con `"fig": "nombre"` (debajo del contenido); con `"side": ancho` van a la derecha y con `"solo": true` sustituyen a la tabla. En un `deck.html` se piden con `<div data-fig="nombre" data-tema="d">`.

## Probar en local

El portal usa módulos ES, así que no funciona abriendo el archivo con doble clic. Desde esta carpeta:

```bash
python -m http.server 8765
```

y abrir <http://localhost:8765>.

## Visitas

`assets/contador.js` cuenta las visitas con [GoatCounter](https://www.goatcounter.com), sin cookies. Está apagado hasta que se escriba en `CODIGO` el de la cuenta; las cifras se ven en `https://<código>.goatcounter.com`. Cada página que se ve lo carga en su `<head>` (las que solo redirigen, no), y el escritorio anota además qué apuntes y presentaciones se abren. Al crear una página nueva, añade la etiqueta.

## Publicar en GitHub Pages

1. Subir el contenido al repo `AndresEducacion.github.io` (rama `main`).
2. En Settings → Pages, elegir "Deploy from a branch" → `main` / raíz.
3. Se publica en `https://andreseducacion.github.io/`.

La carpeta `referencias/` contiene solo imágenes de inspiración y no hace falta publicarla.
