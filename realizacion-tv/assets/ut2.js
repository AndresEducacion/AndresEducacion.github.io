// Herramientas interactivas de la UT2 (lessons/ut2.html). El escritorio las monta al abrir la lección:
//   onLesson: doc => window.UT2.mount(doc)
window.UT2 = (() => {
/* =========================================================
   DATOS
   ========================================================= */
const TIMELINE = [
  { y: "1948", s: "Primer boletín", t: "Douglas Edwards with the News (CBS)", d: "Un breve boletín de 10 minutos con alguna ilustración visual (fotografías o dibujos). Hasta entonces las noticias se leían «al modo radiofónico»." },
  { y: "1953", s: "Guerra de Corea", t: "Llegan las imágenes filmadas", d: "La información sobre la guerra de Corea generaliza el uso de imágenes filmadas al modo cinematográfico, con sonido en directo o con <strong>colas</strong> con locución." },
  { y: "1950–60", s: "Se fija el noticiario", t: "Características básicas del noticiario", d: "Relato del locutor desde el estudio, imágenes de sucesos, entrevistas, sonidos ambiente y rótulos de personajes y escenarios. En <strong>1963</strong> TVE establece el noticiario de 30 minutos." },
  { y: "1970", s: "Magacines y flases", t: "Nuevos formatos", d: "Aparece el <strong>magacine de actualidad</strong> (actuaciones, entrevistas, tertulias) y, de ahí, los talk shows. Se impone la fórmula de avances, sumarios, boletines y flases (1 a 5 minutos). Nacen también las revistas de actualidad." },
  { y: "1975–80", s: "Periodismo electrónico", t: "ENG", d: "Se desarrolla el <strong>ENG</strong>: imagen instantánea, equipos más ligeros, conexión en directo con la emisora central, imagen y sonido sincronizados en el mismo soporte (una pista para locución y otra para ambiente) y reutilización del soporte." },
  { y: "1980", s: "Vuelta al directo", t: "El directo desplaza al estudio", d: "Apoyándose en el ENG, la mirada vuelve al directo, que trata de desplazar a los relatos desde el estudio." },
  { y: "1985", s: "Postproducción e infografía", t: "Los noticiarios se espectacularizan", d: "Se generaliza la postproducción y los sistemas de infografía. Los noticiarios, tradicionalmente sobrios, incorporan efectos, manipulación de la imagen, gráficos y movimientos de cámara." },
  { y: "1990", s: "Cadenas privadas", t: "Competencia y satélite", d: "Nuevas orientaciones: tecnología digital, transmisión por satélite y espectacularidad; en contenidos, resurgimiento del periodismo de opinión, de denuncia, sucesos y prensa rosa." }
];

const CLASSES = [
  { k: "Periodicidad", d: `<h4>Por su periodicidad o frecuencia de emisión</h4>
    <ul class="clean"><li><strong>Diarios:</strong> producción con cierta rutina, buscan proximidad y actualidad. Piezas breves (1–2 minutos) agrupadas en secciones.</li>
    <li><strong>No diarios</strong> (semanales, quincenales, irregulares): admiten temas que exceden los límites de la noticia; equilibrio entre información y opinión.</li>
    <li><strong>Especiales:</strong> por su carácter intempestivo (directo con máxima actualidad) o por su circunstancia excepcional (viajes políticos, grandes eventos sociales y deportivos).</li></ul>` },
  { k: "Contenido", d: `<h4>Por su contenido temático</h4>
    <p>Subgéneros que se identifican con el periodismo tradicional:</p>
    <div class="chips"><span class="tag">Boletines</span><span class="tag">Avances</span><span class="tag">Noticiarios</span><span class="tag">Meteorología</span><span class="tag">Información general</span><span class="tag">Reportajes</span><span class="tag">Info-show / magacines</span><span class="tag">Entrevistas</span><span class="tag">Debates</span><span class="tag">Información política</span><span class="tag">Transmisiones parlamentarias</span><span class="tag">Acontecimientos especiales</span></div>` },
  { k: "Formato", d: `<h4>Por su formato o estilo de presentación</h4>
    <div class="chips"><span class="tag">Pieza o noticia</span><span class="tag">Reportaje</span><span class="tag">Entrevista</span><span class="tag">Declaraciones</span><span class="tag">Encuesta</span><span class="tag">Directo a cámara</span><span class="tag">Rueda de prensa</span><span class="tag">Conferencia</span><span class="tag">Actos culturales</span><span class="tag">Espectáculos</span><span class="tag">Conexiones en directo</span><span class="tag">Colas o mudos</span><span class="tag">Fotomontajes</span><span class="tag">Títulos</span><span class="tag">Gráficos</span></div>` },
  { k: "Lugar", d: `<h4>Por su lugar de producción</h4>
    <p>Entre el estudio y el exterior. La máxima aspiración informativa es relatar los hechos desde el escenario del acontecimiento, aunque no siempre es posible.</p>
    <p><strong>Fórmula mixta:</strong> el presentador, desde el estudio, entrevista al protagonista o dialoga con el corresponsal en un plató externo (pantalla partida en dos).</p>` },
  { k: "Modalidad", d: `<h4>Por su modalidad de producción</h4>
    <ul class="clean"><li><strong>En estudio, en directo:</strong> desde el estudio principal, uno secundario (corresponsalía) o desplazado (unidad móvil). Propio de los diarios.</li>
    <li><strong>En estudio, en diferido (pregrabado):</strong> por estrategia de producción (ocupación del plató, calendario de presentadores, presentadores nuevos…), aunque la realización sea como en directo.</li>
    <li><strong>En exteriores:</strong> una cámara (plano secuencia) si la producción es sencilla; unidad móvil con varias cámaras si es compleja; y realización monocámara con registro plano a plano para editar, por economía.</li></ul>` }
];

const MEDIOS = [
  { i: "🎙️", t: "Estudios de informativos", d: "La sala de control tiene monitores, controladores del <strong>apuntador electrónico (autocue)</strong> instalado en las cámaras de los locutores y mezcladores con gran número de fuentes. Dos o tres cámaras más, a veces una <em>cabeza caliente</em> para el plano de entrada; portátiles en la mesa, videowall y auriculares (pinganillos) para recibir órdenes." },
  { i: "📡", t: "Reporterismo gráfico (ENG / SNG)", d: "Desde los 90, el ENG se suma a las telecomunicaciones por satélite con enlaces transportables: el <strong>SNG</strong> (Satellite News Gathering). Se prescinde cada vez más de la iluminación artificial (como mucho una antorcha), jugando con ganancia y obturación." },
  { i: "🚐", t: "Producción electrónica ligera (PEL)", d: "Unidades móviles ligeras con un máximo de tres cámaras, mezclador y equipamiento de audio." },
  { i: "✂️", t: "Edición", d: "Salas de edición con tituladores, generadores de efectos y locutorios directos para incorporar locuciones en off. Se deja atrás la edición «al corte», donde había que planificar las transiciones." },
  { i: "🎬", t: "Postproducción y grafismo", d: "Condicionados por la preproducción: cabeceras, logos y cortinillas fijas para toda una serie, con aplicaciones de capas, 3D, chroma, animaciones y gráficos." },
  { i: "🗄️", t: "Archivo y documentación", d: "Recurso fundamental: puede argumentar visualmente un alto porcentaje de las noticias del día, cuando no hay imágenes actuales. Exige un sistema analítico que identifique cada plano por referencias genéricas, específicas y personales." }
];

const EVAL = [
  { i: "📖", t: "Contenido temático", d: "La historia y los personajes condicionan escenario (sobre todo en entrevistas), momento del día, ambiente y composición. Importa más en estudio que en exteriores." },
  { i: "📺", t: "Programa de destino", d: "Impone el estilo del subgénero o de la fórmula de programa, con criterios unificadores. Muy habitual en informativos." },
  { i: "⏱️", t: "Duración", d: "Marca el número mínimo de tomas: un exceso complica la edición y un defecto obliga a repetir o alargar planos. Para una pieza de 1'30\", grabar un mínimo de 3' o 4' solo de recursos." },
  { i: "🎥", t: "Características formales", d: "Anticipar imagen y sonido: encuadre, composición, iluminación, movimientos y tipo de micro (mano, solapa, ambientes, mudos)." },
  { i: "📋", t: "Orden del relato", d: "Se graba sin guion, pero conviene una relación de secuencias con el orden de rodaje para simplificar la edición." }
];

const STYLES = [
  { k: "Pieza o noticia", d: "Registro de unos hechos durante su desarrollo, con imagen y sonido. Incluye testimonio de los protagonistas y puede llevar imágenes de archivo como contexto.", c: ["Plano master + planos recurso, detalles e identificación (lugar, hora).", "Entradillas y testimonios con encuadre corto y fijo.", "Se completa en montaje con rótulos y firma del reportero.", "Proceso: registro → redactar y locutar → esqueleto (off + declaraciones) → tapar con planos de 3 s (fijos) o 5 s (movimiento)."] },
  { k: "Reportaje", d: "Profundiza la noticia (periodismo interpretativo), narra la realidad sin ficción ni dramatización (si no, sería docudrama o telefilme) y es original en el tratamiento.", c: ["Puede apoyarse en entrevista, encuesta, animación…"] },
  { k: "Entrevista", d: "Depende del destino: noticiario, reportaje, magacine…", c: ["Para noticiarios: grabar introducción y luego preguntas y respuestas con alternancia visual de ambos sujetos.", "Si va dentro de la noticia, sobra el entrevistador: respuestas en el mismo plano, corto.", "Se repite la pregunta hasta lograr el <strong>total</strong> (la frase contundente). Truco: repetirla para que mire a nuestro periodista y quede mirando a nuestra cámara."] },
  { k: "Declaraciones", d: "Variante de la entrevista donde no se puede interrogar hasta obtener la frase idónea: el personaje da testimonio sobre un hecho.", c: ["Plano fijo, corto y frontal.", "El redactor junto a la cámara y es quien sujeta el micro (para que se vea el cubilete).", "No se suelen tomar recursos.", "Varios cortes del mismo entrevistado se separan con blancos de unos pocos frames."] },
  { k: "Encuesta", d: "Opinión de la calle: declaraciones de gente anónima (sin rotular) con preguntas sencillas en distintos ambientes.", c: ["Respuestas cortas y espontáneas.", "Variedad en la mirada de cada plano para facilitar el montaje."] },
  { k: "Directo a cámara", d: "El redactor se dirige al objetivo para relatar los hechos y dar testimonio de su presencia. Es cuando firma la noticia.", c: ["Plano medio ante fondo representativo.", "Fijo (no más de 15 s) o con panorámica/zoom con principio y fin."] },
  { k: "Rueda de prensa", d: "Fuente primordial de los informativos por la frecuencia de sus convocatorias.", c: ["Una cámara, plano corto o más largo, fijo.", "Recursos del público y periodistas al comienzo, al final o cuando el redactor tenga ya su total.", "Audio con micro en pie, o por línea.", "Tomar el TC para indicar al redactor el momento del corte; si está lejos, sincronizar el código de tiempo con su reloj."] },
  { k: "Actos culturales", d: "Cobertura de espectáculos (estrenos), conferencias, simposios… Suele haber photocall donde pasan los personajes más relevantes para hacer declaraciones o posar.", c: ["Algunos planos recurso."] },
  { k: "Deportes", d: "Cobertura para apoyar una retransmisión (resúmenes) o para facilitar imágenes al noticiario.", c: ["Declaraciones en banquillo, campo y previos; ambiente de entrenamientos y vestuarios.", "Plano master, primeros planos para seguir al jugador y recursos (público, marcador) en los momentos de menos interés."] },
  { k: "Toros", d: "Acontecimiento que reclama cobertura informativa por una cogida o una tarde de triunfo.", c: ["Recursos en los momentos previos y plano de la tablilla.", "Plano master de cada lidia (salida del toro, banderillas, capote, picadores, muleta, estoque, arrastre).", "Se puede interrumpir el master para grabar reacciones del público."] },
  { k: "Directos o conexiones", d: "Dos casos: la cámara se suma a la unidad móvil como unidad de apoyo, o transmite por radiofrecuencia (sistema ENG) la señal en vivo.", c: ["Con la unidad móvil: según el realizador, o como apoyo sin control de éste.", "Por RF: micro-transmisor con doble circuito para recibir el retorno de programa; hoy, un móvil con cascos."] },
  { k: "Mudos o colas", d: "Sucesión de imágenes montadas que apoyan la voz en off del redactor-presentador. Llevan solo el canal 2 (ambiente).", c: ["Los mudos suelen ser los momentos previos a reuniones o ruedas de prensa, en que el gabinete deja grabar unos minutos.", "Deben ser todo planos buenos por la falta de tiempo."] },
  { k: "Fotomontajes", d: "En desuso. Captación con cámara de fotografías, libros, planos o mapas.", c: ["Grabar perpendicular al objeto, con iluminación uniforme, plano fijo y evitando reflejos (polarizador).", "Se usa para cierres, unas colas con música: una despedida."] }
];

const FORMATS = [
  { l: "A", t: "Noticiarios: la información diaria", d: `<p>Máxima actualidad, emisión regular y cierta serialización de la producción. Piezas de 1–2 minutos agrupadas por secciones y jerarquizadas por importancia. Incluye noticiarios, sumarios, avances, boletines y flases.</p>
    <ul class="clean"><li><strong>Noticiarios:</strong> desde flases de segundos hasta 30 min en prime time o 120 min en magacines matinales. Estructura en bloques que alternan estudio, noticias pregrabadas y conexiones. Pueden ser <em>locales</em>, <em>generalistas</em> (≈25 min) o <em>temáticos</em>.</li>
    <li><strong>Sumarios:</strong> no son un formato sino un segmento con los titulares; suele repetirse al final como resumen. Con ritmo, locución y sintonía.</li>
    <li><strong>Avances:</strong> sencillos, desde la propia redacción convertida en plató; rara vez llevan imágenes; también autopromoción.</li>
    <li><strong>Boletines:</strong> breves, de los primeros años; sustituidos por el avance.</li>
    <li><strong>Flases:</strong> noticias importantes de última hora, de carácter excepcional; pueden interrumpir la programación y no llevar imágenes.</li>
    <li><strong>Información meteorológica:</strong> se independiza por su complejidad (grafismo, Meteosat); se pregraba con chroma o se hace en directo con pantallas táctiles.</li></ul>` },
  { l: "B", t: "Entrevista", d: `<p>Formato de máxima rentabilidad: bajo coste y máximo rendimiento de los medios televisivos. Se articula sobre la dialéctica de los interlocutores: <strong>plano y contraplano</strong> (tiro cruzado). El escenario importa y a veces conviene exteriores. Propia de los <strong>perfiles</strong>: entrevista informal en el lugar de trabajo del personaje para naturalizarlo.</p>` },
  { l: "C", t: "Reportaje", d: `<p>Narración informativa de antecedentes, circunstancias y consecuencias previsibles de un hecho, desde distintas perspectivas. Estructura lineal (cronológica) y doble articulación subjetivo (testimonios) / objetivo (reportero). Se acerca al documental: más preparación, rodaje prolongado, calidad de imagen y peso del montaje. De 15 a 60 minutos.</p>
    <ul class="clean"><li><strong>Noticia-reportaje:</strong> noticia con rasgos de reportaje; es fácil colar opinión interesada.</li>
    <li><strong>Reportaje de actualidad</strong> (10–15 min): antecedentes y consecuencias con opinión de expertos; ej. Informe Semanal. Protagonismo de totales, sonido ambiente y off del periodista.</li>
    <li><strong>Gran reportaje</strong> (45–55 min): mayor extensión y desvinculación de la actualidad. Cabecera, pregenérico, introducción, desarrollo y conclusión.</li>
    <li><strong>Reportaje de investigación:</strong> plazos imprevisibles; no se sabe cuándo (ni si) estará listo para emisión.</li></ul>` },
  { l: "D", t: "Revista de actualidad", d: `<p>Varios reportajes no muy largos que amplían las noticias de la semana, presentados por un locutor-presentador (a menudo periodista de prestigio). Tres modelos: <strong>generalista</strong>, <strong>monográfico</strong> y <strong>de debate</strong>. Se hace con realización monocámara en exteriores más postproducción. Con invitados, tertulias y entrevistas acaba convirtiéndose en magacine.</p>` },
  { l: "E", t: "Magacine de actualidad", d: `<p>Nace como ampliación de los noticiarios matinales con invitados; suma personajes populares, secciones de servicio y artísticas. Bloques independientes y heterogéneos cohesionados por el <strong>presentador estrella</strong>. Grabación continua en estudio, multicámara, con conexiones en directo y bloques pregrabados. Escenografía sencilla. Entre 30 y 180 minutos.</p>` },
  { l: "F", t: "Géneros dialogísticos: del debate a la tertulia", d: `<p>Conversación entre dos o más personas sobre un tema sin que haya de alcanzarse un acuerdo. Uno de los tres pilares de la programación, junto a los largometrajes y los concursos.</p>
    <ul class="clean"><li><strong>Debate:</strong> desde dos personas enfrentadas con moderador hasta grupos afines con público y llamadas.</li>
    <li><strong>Coloquio:</strong> intervinientes colectivos; imprescindible el moderador-conductor, que organiza turnos y representa a la cadena. Suele haber motivadores (documentales, reportajes).</li>
    <li><strong>Tertulia:</strong> intervinientes fijos; prevalece el punto de vista sobre la polémica; suelen ser personas famosas.</li></ul>` },
  { l: "G", t: "Información parlamentaria e institucional", d: `<p>Programas cuyo contenido principal es la actividad parlamentaria e institucional, desde retransmisiones hasta revistas resumidas con reportajes y entrevistas. El desinterés de la audiencia (salvo grandes comparecencias) lo hace casi inexistente.</p>` },
  { l: "H", t: "Informativos especiales", d: `<p>Producciones cuya emisión no sigue una regularidad, sino que se incorporan a la programación como respuesta a un hecho ocasional.</p>` },
  { l: "I", t: "Docudrama", d: `<p>Género que sintetiza ficción e información: documental con personajes reales más relato de ficción a partir de una historia real, reconstruida con actores.</p>
    <p>Rodaje en escenarios naturales, actores profesionales o no, mezcla de real y ficción, naturalismo interpretativo, efecto visual de reportaje, sonido directo y voz en off, y planteamiento didáctico con carácter ejemplificador. Exige intensa documentación previa al guion.</p>` },
  { l: "J", t: "Sucesos o reality shows", d: `<p>Variaciones del documental y el reportaje (testimonial, historias de vida, docudrama…) sobre sucesos: emergencias, diagnósticos médicos, sentencias judiciales, violencia… Formato muy próximo al magacine de actualidad.</p>` }
];

const RUNDOWN = [
  { t: "Cabecera", d: "Elementos icónico-sonoros constantes durante, al menos, una temporada. Breve, con escasos créditos (nombre del programa y logo de la emisora) y banda sonora original. Delimita el conjunto y da unidad al programa; suele estar generada con infografía." },
  { t: "Saludo del presentador", d: "Sentado ante una mesa que lo deja visible desde la cintura, mira a cámara y saluda en directo de forma breve para pasar al sumario o a la noticia principal. Está institucionalizado el plano medio o <em>busto parlante</em> (<em>talking head</em>)." },
  { t: "Sumario o titulares", d: "Más que un índice, es un mecanismo para provocar interés y atención (predomina la función conativa sobre la informativa). Puede ser preproducido (colas con gráficos) o en directo. A veces incluye algún total. La locución es siempre en directo." },
  { t: "Noticia de portada", d: "La información más importante abre el informativo tras los saludos y titulares. Tratamiento más complejo y extenso: una noticia-reportaje en la que el presentador y uno o más redactores entrevistan a los protagonistas." },
  { t: "Bloques temáticos", d: "El bloque central. Número y temática variables, con algunos elementos fijos. <strong>No siguen orden jerárquico</strong> para no dar la sensación de interés decreciente: alternan noticias de mucha fuerza con otras menores, en esquema ondulante. Ojo al significado añadido al poner dos noticias contiguas." },
  { t: "Noticia final", d: "Responde a la espectacularidad o a la narratividad: una noticia impactante o, como en la narrativa clásica, una ligera, simpática o cultural para un final feliz. El telediario no termina con una tragedia salvo que sea inevitable." },
  { t: "Despedida", d: "El presentador cierra el discurso unitario con una despedida y un emplazamiento a las siguientes ediciones. Saludo y despedida subrayan la concepción del noticiero como discurso cerrado y estructurado narrativamente." },
  { t: "Cabecera de salida", d: "Comparte elementos con la de entrada; al final suelen incluirse algunos elementos de autoría del noticiario, aunque escasos comparados con una serie de ficción." }
];

const FORMULAS = [
  { k: "Entradilla + VTR", s: true, p: ["Entradilla", "VTR"], d: "El conductor hace la entradilla y se lanza la pieza ya editada." },
  { k: "Colas", s: true, p: ["Colas"], d: "Imágenes montadas sobre la voz del presentador." },
  { k: "Entradilla + Total", s: true, p: ["Entradilla", "Total"], d: "El conductor introduce y solo hay las declaraciones de alguien." },
  { k: "Entradilla + DTO", s: true, p: ["Entradilla", "DTO"], d: "El conductor hace la entradilla y da paso al periodista que continúa con el directo." },
  { k: "DTO + Colas + Total", p: ["DTO", "Colas", "Total"], d: "Conexión en directo, imágenes montadas y testimonio." },
  { k: "DTO + VTR", p: ["DTO", "VTR"], d: "El directo del enviado cede a la pieza grabada." },
  { k: "Entradilla + Colas + VTR", p: ["Entradilla", "Colas", "VTR"], d: "Presentación, colas de contexto y pieza." },
  { k: "Colas + Entradilla + VTR", p: ["Colas", "Entradilla", "VTR"], d: "Se abre con imágenes y después se introduce la pieza." },
  { k: "Total + Entradilla + VTR", p: ["Total", "Entradilla", "VTR"], d: "Se abre con una declaración impactante antes de la pieza." },
  { k: "Total + DTO", p: ["Total", "DTO"], d: "Una declaración seguida del directo." }
];

const TV = [
  { k: "total", n: "Rótulo de total", d: "<strong>Totales:</strong> identifican a las personas que hablan en pantalla. Las personalidades se rotulan con la <em>función</em> que desempeñan para el sentido de la noticia." },
  { k: "pres", n: "Rótulo del presentador", d: "<strong>Presentadores</strong> del informativo en directo. Los rótulos de <em>reporteros</em> se colocan al principio o al final de la pieza (y del cámara o montador si las imágenes son importantes) o durante su intervención si aparecen." },
  { k: "loc", n: "Localizador / DIRECTO", d: "<strong>Localizadores:</strong> indican fecha y lugar de lo que vemos. Caso particular: el indicador de transmisión en directo, que suele incluir esa palabra." },
  { k: "id", n: "Identificativo (mosca)", d: "<strong>Identificativos:</strong> logo de un programa concreto que aparece a lo largo del mismo; parecido a la mosca, pero solo para ese programa." },
  { k: "scroll", n: "Barra informativa / scroll", d: "<strong>Barra informativa o scroll:</strong> soporte textual horizontal en la parte inferior, típico de las cadenas de noticias. La velocidad se ajusta al tiempo medio de lectura del televidente." },
  { k: "pip", n: "Ventana (PiP)", d: "<strong>Ventanas (picture in picture):</strong> dos cuadros simultáneos en pantalla, presentador y corresponsal, unos segundos antes de entrar o salir de la noticia. También se conocen como <em>dúplex</em>, <em>tríplex</em> o «gafas»." }
];

const CHECK = [
  "Prever la estructura de la noticia para saber qué planos grabar.",
  "Encuadre: elegir qué parte de la realidad mostrar y dejar fuera lo irrelevante.",
  "Grabar en orden lógico (cronológico o temático) para facilitar la edición.",
  "Cantidad suficiente: 25–30 planos buenos por minuto y mínimo 3 min de material (mejor 4–8 min).",
  "Grabar siempre planos recurso para no depender del archivo.",
  "Cámara SIEMPRE sobre trípode (hombro solo si es inevitable: recursos en rueda de prensa o totales).",
  "Cámara frontal y a la altura de la mirada; con niños, animales o personas bajas, a su altura (sin picados ni contrapicados).",
  "Totales: entrevistado frontal al redactor, un poco ladeado respecto a la cámara; se ven los dos ojos.",
  "Que se vea el logo en la esponja o cubilete del micro y no el brazo del periodista (planos cortos).",
  "Entrevistado separado del fondo (nunca fondos lisos); en baterías de totales, variar mirada y fondo.",
  "Todo tipo de planos: generales, cortos y detalles, para dar ritmo.",
  "Paneos: 3–5 s fijo – movimiento – 3–5 s fijo. No abusar del zoom.",
  "Dejar colas de 5 s después de cada plano antes de pulsar «stop».",
  "Sonido: canal 1 para totales, entradilla y off; canal 2 para ambiente (siempre en recursos).",
  "En entradillas y totales silenciar el canal 2 y evitar ambientes ruidosos.",
  "Revisar la grabación en el mismo lugar para comprobar imagen y sonido."
];

const PROD = [
  { y: "1", s: "Consejo de redacción", t: "Reunión del consejo de redacción", d: `<p>Participan redactores y reporteros, realizador o ayudante, editor (decide el contenido) y director si es distinto del editor. Se deciden los temas y se establece la <strong>escaleta</strong>.</p>
    <p>Fuentes: noticias ya emitidas aún vigentes · temas relevantes que se cubrirán (en directo, pieza, totales o colas) · contribuciones de delegaciones · envíos por satélite y noticias de agencia.</p>
    <p>El realizador construye la escaleta con el formato de cada noticia, el paso de cada una, las ráfagas y los intermedios.</p>` },
  { y: "2", s: "Reparto de temas", t: "Reparto de temas", d: `<p>A cada redactor se le asignan una o varias noticias (pieza, totales o colas). Si hay imágenes que filmar, se reservan equipos <strong>ENG</strong> y personal de cámara.</p>
    <p><strong>Producción de informativos</strong> gestiona transporte, permisos y espacios para directos (aparcamientos, zonas acotadas), necesidades especiales (practicables, grúas, cámara-car) y el enlace con el estudio (microondas, DSNG, redes de repetidores).</p>
    <p>Las noticias de satélite se visionan en bruto con sonido ambiente junto al teletipo; las agencias envían una relación de imágenes y funcionan por suscripción. El meteorólogo recopila la información y los diseñadores crean mapas y animaciones.</p>` },
  { y: "3", s: "Redacción y edición", t: "Redacción y edición de las noticias", d: `<p>Se añade la locución del redactor y se monta imagen y sonido para crear piezas, totales o colas sin locución. Si se usa cinta, cada noticia va en una distinta.</p>
    <ul class="clean"><li>Al principio: unos segundos de <strong>barras</strong>, una <strong>cuenta atrás</strong> y un segundo de negro.</li>
    <li>Antes de la locución: <strong>2 s</strong> de imagen y sonido ambiente (por la tracción de los VTR).</li>
    <li>Al final: <strong>coleo de 2–3 s</strong> como mínimo.</li>
    <li>Se editan <strong>sin rótulos</strong>; se impresionan en directo.</li></ul>` },
  { y: "4", s: "Control de calidad", t: "Control de calidad y duración", d: `<p>Se refleja en el <strong>parte de emisión</strong> que cumplimenta un ayudante de realización: como mínimo duración y pie, y opcionalmente TC, CTL, coleo y printer (ver más abajo).</p>` },
  { y: "5", s: "Momentos previos", t: "Momentos previos a la emisión", d: `<p>Se cierran los elementos: los ayudantes redactan los partes, se preparan los rótulos con la información de la secretaría de redacción y se termina de montar la mayoría de vídeos. Un <strong>ayudante de guardia</strong> acaba los partes pendientes y lleva al control los de las noticias que terminan después de empezar el informativo.</p>
    <p>Un par de minutos antes: maquillaje de presentadores, prueba de sonido, reproducción de vídeo y conexiones en directo.</p>` },
  { y: "6", s: "Emisión en directo", t: "Emisión en directo", d: `<p>Al menos <strong>dos minutos antes</strong>, todo el personal ocupa sus puestos. El control de continuidad da la cuenta atrás: avisos a –2 min, –1 min, –30 s, –20 s y cuenta de 10 s.</p>
    <ul class="clean"><li>Coordinación de cámaras, sonido e iluminación en plató.</li><li>Lanzar los vídeos.</li><li>Insertar rótulos.</li><li>Mezcla de imagen (conmutación) y de sonido.</li></ul>
    <p>El ayudante <strong>canta el parte</strong>: línea y audios («vamos a línea 2 con dos audios», «línea 3 con audio 2» en unas colas), tiempo a –20 y –10 s con pie y coleo. En colas, que no tienen pie, cuenta atrás segundo a segundo a partir de 10 s. Truco: anotar en el parte en qué momento quedan 20 y 10 s.</p>` },
  { y: "7", s: "Fin de emisión", t: "Fin de la emisión", d: `<p>Se devuelve el control a <strong>continuidad</strong>, que da paso al siguiente bloque de programación.</p>` }
];

const ROLES = [
  { n: "Director/a de informativos", on: false, d: "Diseña todos los informativos de una cadena y es su máximo responsable. Generalmente no aparece en pantalla." },
  { n: "Jefe/a de redacción", on: false, d: "A veces productor/a ejecutivo/a. Responsable de la producción y realización «a pie de obra». En EE. UU. es la figura más importante." },
  { n: "Director/a de informativo", on: true, d: "Uno por informativo, normalmente cuando el responsable (que debería ser el editor) es además presentador: él presenta y el editor decide en la emisión." },
  { n: "Editores/as", on: false, d: "Responsables de cada informativo en concreto; cada informativo tiene uno/a." },
  { n: "Redactores · reporteros · periodistas", on: true, d: "Cubren las noticias concretas y son responsables de ellas." },
  { n: "Realizador/a de programa en directo", on: false, d: "Responsable de la emisión en directo." },
  { n: "Ayudantes de producción", on: false, d: "Se encargan de que estén dispuestos los medios para cubrir las noticias (cámaras, coches…), con medios propios o presupuesto para alquilar." },
  { n: "Ayudantes de realización", on: false, d: "Junto al realizador. En directo suele haber dos como mínimo, cantando tiempos y poniendo rótulos; en la preparación hay otros que hacen partes y controlan la escaleta." }
];

const GLOSS = [
  ["ENG", "Electronic News Gathering: captación electrónica de noticias con equipos portátiles ligeros."],
  ["SNG", "Satellite News Gathering: enlaces de satélite transportables para el reporterismo gráfico."],
  ["Total", "Declaración contundente de un personaje que se incluye como corte en una pieza (10–20 s)."],
  ["Colas", "Imágenes montadas sobre la voz del presentador, con el ambiente en el canal 2."],
  ["Pieza", "Formato elemental del informativo diario: noticia ya editada con off, recursos, totales y gráficos."],
  ["Entradilla", "Directo a cámara del redactor en el lugar de los hechos (máx. 15 s en plano fijo)."],
  ["Paso de locutor", "Introducción de cada pieza; equivale a la entradilla de una noticia escrita."],
  ["Escaleta", "Documento primario de trabajo: orden y estructura de los contenidos del informativo."],
  ["Parte", "Ficha de cada noticia con duración, pie, coleo, TC y printer, usada en el control."],
  ["Pie", "Últimas palabras de la locución de una noticia (con las tres últimas suele bastar)."],
  ["Coleo", "Segundos de imagen y sonido tras el pie. Si no existe, hay «capón»."],
  ["Capón", "Final abrupto de la locución y la imagen por falta de coleo (caponazo si es extremo)."],
  ["Tapar / asfaltar", "Cubrir con planos recurso los espacios de la voz en off; asfaltar es hacerlo deprisa."],
  ["Printer", "Generador de caracteres; también la anotación del momento en que entra cada rótulo."],
  ["Chroma key", "Incrustar una imagen sobre un fondo azul o verde detrás de personas u objetos."],
  ["Cabeza caliente", "Cámara robotizada/grúa que da plano de entrada y movimiento en ráfagas y cabeceras."],
  ["Autocue", "Apuntador electrónico instalado en las cámaras para que los locutores lean el texto."],
  ["Dúplex / tríplex", "Ventanas simultáneas de presentador y corresponsales en pantalla (PiP)."],
  ["Mosca", "Logo de la cadena que permanece en pantalla; el identificativo es el del programa."],
  ["Plano master", "Plano de registro continuo de la acción, al que se añaden insertos y recursos."]
];

const QUIZ = [
  { q: "¿Cuánto debe durar, aproximadamente, un total o declaración?", o: ["2–5 segundos", "10–20 segundos", "30–45 segundos", "1 minuto"], a: 1, e: "Un total dura entre 10 y 20 s y debe ser conciso y claro." },
  { q: "¿Qué lleva el canal 2 en la grabación de una noticia?", o: ["Totales, entradilla y off", "Solo música", "El sonido ambiente", "La cuenta atrás"], a: 2, e: "Canal 1: totales, entradilla y off. Canal 2: sonido ambiente." },
  { q: "¿Qué niveles de referencia se recomiendan para canal 1 y canal 2?", o: ["−12 dB y −20 dB", "−20 dB y −12 dB", "0 dB y −6 dB", "−6 dB y −6 dB"], a: 0, e: "El canal 1 (voz) tendrá mayor nivel que el 2 (ambiente): −12 dB y −20 dB." },
  { q: "Las colas son…", o: ["Una entrevista con preguntas y respuestas", "Imágenes montadas sobre las que el presentador lee un texto", "Un plano fijo del redactor al terminar", "Los créditos finales"], a: 1, e: "Colas: sucesión de imágenes montadas con el presentador leyendo sobre ellas." },
  { q: "¿Cuál es la duración máxima recomendada de una entradilla en plano fijo?", o: ["5 segundos", "15 segundos", "30 segundos", "1 minuto"], a: 1, e: "No más de 15 s en plano fijo." },
  { q: "En la estructura de un telediario, ¿qué se recomienda para los bloques temáticos?", o: ["Ordenar siempre de más a menos importante", "Alternar noticias de mucha y poca fuerza en esquema ondulante", "Poner siempre las tragedias al final", "Colocar solo noticias locales"], a: 1, e: "No hay orden jerárquico para no transmitir un interés decreciente; se alterna." },
  { q: "¿Qué es un «capón»?", o: ["Un rótulo mal colocado", "Un tipo de entrevista", "El final abrupto de la locución e imagen por falta de coleo", "Una cámara de apoyo"], a: 2, e: "Si no hay coleo, se acaba abruptamente la locución y la imagen: capón." },
  { q: "¿Qué color de fondo se usa en chroma key y por qué?", o: ["Rojo, por contraste", "Azul o verde, porque no están presentes en la piel", "Blanco, por la luz", "Negro, por el contraste"], a: 1, e: "El azul (y en menor medida el verde) no aparece en la piel de las personas." },
  { q: "¿Cuántos planos buenos se recomiendan para una noticia de 1 minuto?", o: ["5–10", "25–30", "60–80", "Uno master"], a: 1, e: "25/30 planos buenos y un mínimo de 3 minutos de material (mejor 4–8)." },
  { q: "El «parte de emisión» incluye como mínimo…", o: ["Duración y pie", "Nombre del cámara y fecha", "Presupuesto y transporte", "Solo el código de tiempo"], a: 0, e: "Como mínimo duración y pie; opcionalmente TC, CTL, coleo y printer." }
];

function mount(root) {
if (!root.querySelector("#quiz")) return;
/* =========================================================
   UTILIDADES
   ========================================================= */
const $ = (s, r = root) => r.querySelector(s);
const $$ = (s, r = root) => [...r.querySelectorAll(s)];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } }
};
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/* ---------- Pestañas genéricas ---------- */
function mountTabs(tabsEl, panelEl, items, render, extraClass = "tab") {
  items.forEach((it, i) => {
    const b = document.createElement("button");
    b.className = extraClass; b.type = "button"; b.setAttribute("role", "tab");
    b.innerHTML = it.btn; b.addEventListener("click", () => select(i));
    tabsEl.appendChild(b);
  });
  function select(i) {
    $$("[role=tab]", tabsEl).forEach((b, j) => b.setAttribute("aria-selected", i === j));
    panelEl.innerHTML = render(items[i], i);
    panelEl.style.animation = "none"; panelEl.offsetHeight; panelEl.style.animation = "";
  }
  select(0);
  return select;
}

/* =========================================================
   1. LÍNEA DEL TIEMPO
   ========================================================= */
function mountTimeline(el, panel, items) {
  items.forEach((it, i) => {
    const b = document.createElement("button");
    b.className = "tl-item"; b.type = "button"; b.setAttribute("role", "tab");
    b.innerHTML = `<span class="tl-dot"></span><span class="tl-year">${it.y}</span><span class="tl-short">${it.s}</span>`;
    b.addEventListener("click", () => sel(i));
    el.appendChild(b);
  });
  function sel(i) {
    $$(".tl-item", el).forEach((b, j) => { b.classList.toggle("active", i === j); b.setAttribute("aria-selected", i === j); });
    const it = items[i];
    panel.innerHTML = `<h4>${it.y} · ${it.t}</h4><p style="margin:0">${it.d}</p>`;
    panel.style.animation = "none"; panel.offsetHeight; panel.style.animation = "";
  }
  sel(0);
}
mountTimeline($("#timeline"), $("#timelinePanel"), TIMELINE);
mountTimeline($("#prodTimeline"), $("#prodPanel"), PROD.map(p => ({ y: "Paso " + p.y, s: p.s, t: p.t, d: p.d })));

/* ---------- 2. Clasificación ---------- */
mountTabs($("#classTabs"), $("#classPanel"), CLASSES.map(c => ({ btn: c.k, d: c.d })), it => it.d);

/* ---------- 3. Medios y evaluación (tarjetas expandibles) ---------- */
function mountCards(el, items) {
  items.forEach(it => {
    const b = document.createElement("button");
    b.className = "mini"; b.type = "button"; b.setAttribute("aria-expanded", "false");
    b.innerHTML = `<span class="ico">${it.i}</span><strong>${it.t}</strong><span class="more">Ver más +</span><span class="body">${it.d}</span>`;
    b.addEventListener("click", () => b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") !== "true"));
    el.appendChild(b);
  });
}
mountCards($("#mediosGrid"), MEDIOS);
mountCards($("#evalGrid"), EVAL);

/* ---------- 4. Estilos de pieza ---------- */
(function () {
  const chips = $("#styleChips"), panel = $("#stylePanel");
  STYLES.forEach((s, i) => {
    const b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.textContent = s.k; b.setAttribute("aria-pressed", "false");
    b.onclick = () => pick(i);
    chips.appendChild(b);
  });
  function pick(i) {
    $$(".chip", chips).forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    const s = STYLES[i];
    panel.innerHTML = `<h4>${s.k}</h4><p>${s.d}</p><ul class="clean">${s.c.map(x => `<li>${x}</li>`).join("")}</ul>`;
    panel.style.animation = "none"; panel.offsetHeight; panel.style.animation = "";
  }
  pick(0);
})();

/* ---------- 5. Acordeón de formatos ---------- */
(function () {
  const host = $("#formatAcc");
  FORMATS.forEach((f, i) => {
    const d = document.createElement("div");
    d.className = "acc-item" + (i === 0 ? " open" : "");
    d.innerHTML = `<button class="acc-btn" type="button" aria-expanded="${i === 0}"><span class="letter">${f.l}</span><span>${f.t}</span><span class="chev">▾</span></button><div class="acc-body">${f.d}</div>`;
    const btn = $("button", d);
    btn.onclick = () => { const o = d.classList.toggle("open"); btn.setAttribute("aria-expanded", o); };
    host.appendChild(d);
  });
})();

/* ---------- 6. Estructura del telediario ---------- */
(function () {
  const list = $("#rdList"), panel = $("#rdPanel");
  let cur = 0;
  RUNDOWN.forEach((r, i) => {
    const b = document.createElement("button");
    b.className = "rd-step"; b.type = "button"; b.setAttribute("role", "tab");
    b.innerHTML = `<span class="n">${i + 1}</span><span>${r.t}</span>`;
    b.onclick = () => go(i);
    list.appendChild(b);
  });
  function go(i) {
    cur = (i + RUNDOWN.length) % RUNDOWN.length;
    $$(".rd-step", list).forEach((b, j) => { b.classList.toggle("active", j === cur); b.setAttribute("aria-selected", j === cur); });
    const r = RUNDOWN[cur];
    panel.innerHTML = `<h4>${cur + 1}. ${r.t}</h4><p style="margin:0">${r.d}</p>`;
    panel.style.animation = "none"; panel.offsetHeight; panel.style.animation = "";
  }
  $("#rdPrev").onclick = () => go(cur - 1);
  $("#rdNext").onclick = () => go(cur + 1);
  go(0);
})();

/* ---------- Fórmulas de formato ---------- */
(function () {
  const chips = $("#formulaChips"), panel = $("#formulaPanel");
  FORMULAS.forEach((f, i) => {
    const b = document.createElement("button");
    b.className = "chip" + (f.s ? " simple" : ""); b.type = "button"; b.textContent = f.k; b.setAttribute("aria-pressed", "false");
    b.onclick = () => pick(i);
    chips.appendChild(b);
  });
  function pick(i) {
    $$(".chip", chips).forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    const f = FORMULAS[i];
    panel.innerHTML = `<h4>${f.k} <span class="tag">${f.s ? "Sencillo" : "Combinado"}</span></h4>
      <div class="formula">${f.p.map(x => `<span class="tok">${x}</span>`).join('<span class="plus">+</span>')}</div>
      <p style="margin:0" class="muted">${f.d}</p>`;
  }
  pick(0);
})();

/* ---------- 7. Pantalla de grafismo ---------- */
(function () {
  const host = $("#tvToggles"), info = $("#tvInfo");
  TV.forEach(t => {
    const b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.textContent = t.n; b.setAttribute("aria-pressed", "false");
    b.onclick = () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on);
      $(`.ov[data-k="${t.k}"]`).classList.toggle("on", on);
      info.innerHTML = on ? t.d : '<span class="muted">Activa un elemento de la derecha para ver su definición.</span>';
    };
    host.appendChild(b);
  });
})();

/* ---------- Calculadora de material ---------- */
(function () {
  const r = $("#calcDur"), lab = $("#calcDurLabel"), out = $("#calcOut");
  function upd() {
    const s = +r.value, min = s / 60;
    lab.textContent = `${Math.floor(s / 60)}'${String(s % 60).padStart(2, "0")}"`;
    const lo = Math.round(25 * min), hi = Math.round(30 * min);
    out.innerHTML = `Planos buenos: <b>${lo}–${hi}</b><br>Material mínimo: <b>${mmss(s * 3)}</b> (3×)<br>Recomendado: <b>${mmss(s * 4)}–${mmss(s * 8)}</b> (4–8×)`;
  }
  r.oninput = upd; upd();
})();

/* ---------- Mezclador ---------- */
(function () {
  const c1 = $("#ch1"), c2 = $("#ch2"), l1 = $("#ch1Label"), l2 = $("#ch2Label"), m1 = $("#m1"), m2 = $("#m2"), st = $("#mixStatus");
  const pct = v => (1 + v / 40) * 100;
  function upd() {
    const a = +c1.value, b = +c2.value;
    l1.textContent = a + " dB"; l2.textContent = b + " dB";
    m1.style.width = pct(a) + "%"; m2.style.width = pct(b) + "%";
    let ok = true, msg = "";
    if (b >= a) { ok = false; msg = "El ambiente tapa a la voz: el canal 2 debe tener un nivel menor que el canal 1."; }
    else if (a - b < 6) { ok = false; msg = "El ambiente compite con el off. Baja el canal 2 o sube el 1."; }
    else if (a < -18) { ok = false; msg = "La voz queda muy baja. La referencia del canal 1 es −12 dB."; }
    else if (a > -6) { ok = false; msg = "Nivel de voz demasiado alto, riesgo de saturación."; }
    else { msg = "Correcto: voz clara sobre un ambiente estable y más bajo."; }
    st.className = "status " + (ok ? "ok" : "bad"); st.textContent = msg;
  }
  c1.oninput = c2.oninput = upd; upd();
})();

/* ---------- 10. Escaleta: flash ---------- */
(function () {
  const btn = $("#addFlash"), tb = $("#escaleta tbody");
  btn.onclick = () => {
    const tr = document.createElement("tr");
    tr.className = "new";
    tr.innerHTML = `<td class="n">35</td><td>Cámara 2</td><td>Banda «ÚLTIMA HORA»</td><td>Editor</td><td>Sí</td><td>Flash (sin imágenes)</td>`;
    tb.insertBefore(tr, tb.children[3]);
    btn.disabled = true; btn.textContent = "Ver: el 35 cabe entre el 30 y el 40 sin renumerar";
  };
})();

/* ---------- Simulador de control ---------- */
(function () {
  const DUR = 30, log = $("#simLog"), time = $("#simTime"), bar = $("#simBar"), lab = $("#simLabel");
  const go = $("#simGo"), reset = $("#simReset");
  let t0 = null, raf = null, fired = new Set();
  const EVENTS = [
    [0, "Realizador", "Prevenido vídeo… dentro vídeo.", true],
    [0, "Ayudante", "Iremos a línea 2 con dos audios.", false],
    [10, "Ayudante", "Veinte… (quedan 20″ para el pie)", false],
    [20, "Ayudante", "Diez… (quedan 10″ para el pie)", false],
    [27, "Ayudante", "«Se reunirán mañana» — pie.", false],
    [27.5, "Ayudante", "Colea 3.", false],
    [30, "Realizador", "Dentro cámara uno con Pedro.", true]
  ];
  function line(sec, who, text, real) {
    const d = document.createElement("div");
    d.innerHTML = `<span class="tc">${mmss(sec)}</span><span class="who ${real ? "real" : ""}">${who}:</span> ${text}`;
    log.appendChild(d);
  }
  function tick(now) {
    const el = (now - t0) / 1000 * 2; // 2× para que la demo dure ~15 s
    EVENTS.forEach((e, i) => { if (!fired.has(i) && el >= e[0]) { fired.add(i); line(Math.min(el, DUR), e[1], e[2], e[3]); } });
    time.textContent = mmss(Math.max(0, DUR - el));
    bar.style.width = Math.min(100, el / DUR * 100) + "%";
    if (el < DUR + 0.2) raf = requestAnimationFrame(tick);
    else { lab.textContent = "Pieza terminada"; go.disabled = false; }
  }
  function clear() { cancelAnimationFrame(raf); log.innerHTML = ""; fired = new Set(); time.textContent = mmss(DUR); bar.style.width = "0"; lab.textContent = "Pieza lista en línea 2"; go.disabled = false; }
  go.onclick = () => { clear(); go.disabled = true; lab.textContent = "En el aire · línea 2"; t0 = performance.now(); raf = requestAnimationFrame(tick); };
  reset.onclick = clear;
  clear();
})();

/* ---------- 11. Roles ---------- */
(function () {
  const host = $("#roles"), tabs = $("#roleTabs");
  ROLES.forEach(r => {
    const d = document.createElement("div");
    d.className = "mini role"; d.dataset.on = r.on ? "on" : "off";
    d.innerHTML = `<span class="badge ${r.on ? "on" : "off"}">${r.on ? "En pantalla" : "No suele aparecer"}</span><strong style="padding-right:5.5rem">${r.n}</strong><span class="body">${r.d}</span>`;
    host.appendChild(d);
  });
  $$(".tab", tabs).forEach(b => b.onclick = () => {
    $$(".tab", tabs).forEach(x => x.setAttribute("aria-selected", x === b));
    $$(".role", host).forEach(c => c.style.display = (b.dataset.f === "all" || c.dataset.on === b.dataset.f) ? "" : "none");
  });
})();

/* ---------- 12. Glosario ---------- */
(function () {
  const host = $("#flips");
  GLOSS.forEach(([t, d]) => {
    const b = document.createElement("button");
    b.className = "flip"; b.type = "button";
    b.innerHTML = `<div class="flip-in"><div class="face front"><span>${t}<small>Pulsa para ver</small></span></div><div class="face back">${d}</div></div>`;
    b.onclick = () => b.classList.toggle("on");
    host.appendChild(b);
  });
})();

/* ---------- 14. Quiz ---------- */
(function () {
  const host = $("#quiz");
  let i = 0, score = 0, answered = false;
  function render() {
    if (i >= QUIZ.length) return end();
    const q = QUIZ[i]; answered = false;
    host.innerHTML = `<div class="quiz-top"><span>Pregunta ${i + 1} de ${QUIZ.length}</span><span>Aciertos: ${score}</span></div>
      <div class="meter" style="margin:0 0 1.4rem"><i style="width:${i / QUIZ.length * 100}%;background:var(--signal)"></i></div>
      <q>${q.q}</q><div class="opts">${q.o.map((o, k) => `<button class="opt" type="button" data-k="${k}">${o}</button>`).join("")}</div>
      <div id="qx"></div>`;
    $$(".opt", host).forEach(b => b.onclick = () => answer(+b.dataset.k));
  }
  function answer(k) {
    if (answered) return; answered = true;
    const q = QUIZ[i], ok = k === q.a; if (ok) score++;
    $$(".opt", host).forEach((b, j) => { b.disabled = true; if (j === q.a) b.classList.add("right"); else if (j === k) b.classList.add("wrong"); });
    $("#qx").innerHTML = `<div class="note explain ${ok ? "" : "warn"}"><strong>${ok ? "¡Correcto!" : "No exactamente."}</strong> ${q.e}</div>
      <div class="quiz-actions"><button class="btn primary" id="qNext" type="button">${i === QUIZ.length - 1 ? "Ver resultado" : "Siguiente →"}</button></div>`;
    $("#qNext").onclick = () => { i++; render(); };
    $("#qNext").focus({ preventScroll: true });
  }
  function end() {
    const best = Math.max(+store.get("ut2-best") || 0, score); store.set("ut2-best", best);
    const msg = score >= 9 ? "¡Excelente! Dominas la unidad." : score >= 6 ? "Buen trabajo. Repasa los puntos fallados." : "Conviene repasar la presentación y volver a intentarlo.";
    host.innerHTML = `<div class="result"><div class="score">${score} / ${QUIZ.length}</div><p>${msg}</p><p class="muted">Mejor resultado en este navegador: ${best} / ${QUIZ.length}</p>
      <div style="display:flex;gap:.7rem;justify-content:center;flex-wrap:wrap"><button class="btn primary" id="qAgain" type="button">Repetir test</button><button class="btn" id="qDeck" type="button">Repasar en la presentación</button></div></div>`;
    $("#qAgain").onclick = () => { i = 0; score = 0; render(); };
    $("#qDeck").onclick = () => $(".deck-link")?.click();
  }
  render();
})();

/* ---------- Flechas izquierda/derecha dentro de grupos de pestañas ---------- */
$$(".ut2").forEach(sec => sec.addEventListener("keydown", e => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const t = e.target.closest("[role=tab]"); if (!t) return;
  const group = [...t.parentElement.querySelectorAll("[role=tab]")], i = group.indexOf(t);
  const n = group[(i + (e.key === "ArrowRight" ? 1 : -1) + group.length) % group.length];
  n.focus(); n.click(); e.preventDefault();
}));
}

return { mount };
})();
