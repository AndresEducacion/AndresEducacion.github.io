// Datos del apartado de normativa (los pinta normativa.js).
// Para añadir una comunidad: una entrada más en `comunidades`, con la misma forma que `madrid`.
// Solo se escribe aquí lo comprobado en el boletín oficial; al revisar los enlaces, actualizar `revisado`.
(() => {
  const BOE = id => `https://www.boe.es/buscar/act.php?id=${id}`;
  const BOCM = (y, m, d, n) => `https://www.bocm.es/boletin/CM_Orden_BOCM/${y}/${m}/${d}/BOCM-${y}${m}${d}-${n}.PDF`;
  const D27 = BOCM('2025', '05', '22', 1);
  const O893 = 'https://www.comunidad.madrid/docs/assets/2024/02/27/o893_2022_consolidada.pdf';
  const O3536 = BOCM('2025', '08', '27', 5);

  window.NORMATIVA = {
    revisado: '12/12/2026',

    // Normas de toda España
    estatal: [
      { n: 'Ley Orgánica 2/2006, de Educación (LOE)', d: 'La ley general del sistema educativo, donde encaja la Formación Profesional.', u: BOE('BOE-A-2006-7899') },
      { n: 'Ley Orgánica 3/2022, de Formación Profesional', d: 'La ley de la FP: grados, fase de formación en empresa y módulos optativos.', u: BOE('BOE-A-2022-5139') },
      { n: 'Real Decreto 659/2023, ordenación del Sistema de FP', d: 'Desarrolla la ley: cómo se organizan y se evalúan las enseñanzas.', u: BOE('BOE-A-2023-16889') }
    ],

    // Lo estatal de cada módulo. Los resultados de aprendizaje (ra) son el texto oficial del real decreto.
    modulos: {
      deim: {
        sigla: 'DEIM', codigo: '1091', nombre: 'Desarrollo de entornos interactivos multidispositivo',
        ciclo: 'Técnico Superior en Animaciones 3D, Juegos y Entornos Interactivos', grado: 'Grado superior',
        titulo: [
          { n: 'Real Decreto 1583/2011', d: 'Crea el título: competencias, módulos, resultados de aprendizaje y criterios de evaluación.', u: BOE('BOE-A-2011-19532') },
          { n: 'Real Decreto 500/2024', d: 'Actualiza los títulos de grado superior, entre ellos este.', u: BOE('BOE-A-2024-10685') }
        ],
        fuente: 'Real Decreto 1583/2011',
        ra: [
          'Genera las aplicaciones de proyectos multimedia interactivos hasta su compilación final, relacionando las consecuencias de las decisiones tomadas en esta fase con la posibilidad de ulteriores desarrollos y actualizaciones de los proyectos.',
          'Implementa proyectos multimedia multidispositivo, teniendo en cuenta las especificaciones técnicas de cada tipo de dispositivo con el que se va a acceder al proyecto multimedia.',
          'Desarrolla aplicaciones interactivas de entretenimiento, permitiendo la interacción con los elementos 3D y la participación de varios usuarios finales simultáneamente.',
          'Implementa proyectos multimedia interactivos con comunicación con distintos dispositivos físicos externos que actúan como fuentes de información.',
          'Implementa un entorno de simulación y prueba para la revisión y verificación de las aplicaciones realizadas con un enfoque hacia un diseño para todos y una orientación multiplataforma y multidispositivos, garantizando el correcto funcionamiento bajo las condiciones iniciales especificadas para el proyecto antes de la puesta en producción.'
        ]
      },
      prtv: {
        sigla: 'PRTV', codigo: '0905', nombre: 'Procesos de realización en televisión',
        ciclo: 'Técnico Superior en Realización de Proyectos de Audiovisuales y Espectáculos', grado: 'Grado superior',
        titulo: [
          { n: 'Real Decreto 1680/2011', d: 'Crea el título: competencias, módulos, resultados de aprendizaje y criterios de evaluación.', u: BOE('BOE-A-2011-19599') },
          { n: 'Real Decreto 500/2024', d: 'Actualiza los títulos de grado superior, entre ellos este.', u: BOE('BOE-A-2024-10685') }
        ],
        fuente: 'Real Decreto 1680/2011',
        ra: [
          'Desarrolla el guion de trabajo para la realización, comprobando la duración y calidad del material audiovisual proveniente de preproducción.',
          'Controla, durante la realización o emisión del programa, la reproducción y emisión de piezas de vídeos, las fuentes utilizadas y las actuaciones artísticas, siguiendo la documentación técnica de realización, como minutados, guiones de trabajo y escaletas.',
          'Realiza programas de televisión en multicámara, valorando la implicación de todos los recursos humanos y técnicos que intervienen en el proceso y dirigiendo sus actuaciones según los requerimientos del proyecto.',
          'Coordina las actividades propias del plató de televisión durante los ensayos y la grabación, relacionando el cumplimiento de las funciones organizativas con la consecución de los objetivos de la realización del programa.',
          'Mezcla las fuentes, transiciones, incrustaciones y efectos durante la grabación o emisión del programa de televisión, mediante el mezclador, describiendo las características funcionales y operativas de los equipos que posibilitan el control de la calidad de la imagen.',
          'Realiza operaciones técnicas de apoyo a la realización, mediante la utilización de los equipos auxiliares ubicados en el control de realización del estudio de televisión, describiendo sus características funcionales y operativas.'
        ]
      },
      montaje: {
        sigla: 'Montaje', codigo: '0906', nombre: 'Planificación del montaje y postproducción de audiovisuales',
        ciclo: 'Técnico Superior en Realización de Proyectos de Audiovisuales y Espectáculos', grado: 'Grado superior',
        titulo: [
          { n: 'Real Decreto 1680/2011', d: 'Crea el título: competencias, módulos, resultados de aprendizaje y criterios de evaluación.', u: BOE('BOE-A-2011-19599') },
          { n: 'Real Decreto 500/2024', d: 'Actualiza los títulos de grado superior, entre ellos este.', u: BOE('BOE-A-2024-10685') }
        ],
        fuente: 'Real Decreto 1680/2011',
        ra: [
          'Evalúa las características comunicativas, expresivas y técnicas del proyecto de montaje a partir del análisis de su documentación, valorando las técnicas de montaje idóneas para la consecución de sus objetivos.',
          'Planifica el proceso de montaje y postproducción de un programa audiovisual, relacionando las características de las plataformas de edición y condicionantes del diseño para todos, con los objetivos técnicos del proyecto.',
          'Introduce los medios en el sistema de edición, valorando la disposición y la calidad técnica de los materiales y relacionándolos con la consecución de los requerimientos de calidad establecidos en el proyecto de montaje y postproducción audiovisual.',
          'Realiza los procesos de generación de efectos, tratamiento de imágenes, sonido, grafismo y preparación de medios, que sean necesarios para el montaje y postproducción de un producto audiovisual, especificando las características técnicas y operativas de las plataformas, sistemas y herramientas que se van a utilizar.',
          'Ordena los materiales de imagen, sonido e infográficos, según su contenido, aplicando criterios clasificatorios que faciliten su uso en las fases posteriores del proceso de montaje y postproducción de un producto audiovisual.'
        ]
      },
      isde: {
        sigla: 'ISDE', codigo: '', nombre: 'Instalaciones de sonorización de eventos',
        ciclo: 'Técnico en Vídeo Disc-jockey y Sonido', grado: 'Grado medio · módulo optativo',
        titulo: [
          { n: 'Real Decreto 556/2012', d: 'Crea el título del ciclo. Este módulo no está en él: es optativo y lo define cada comunidad.', u: BOE('BOE-A-2012-5239') },
          { n: 'Real Decreto 499/2024', d: 'Actualiza los títulos de grado medio y les añade la parte optativa.', u: BOE('BOE-A-2024-10684') }
        ]
      }
    },

    comunidades: {
      madrid: {
        nombre: 'Comunidad de Madrid',
        indice: 'https://www.comunidad.madrid/educacion/normativa-formacion-profesional',
        normas: [
          { n: 'Decreto 27/2025, ordenación de la FP', d: 'Organización, evaluación, calificaciones, convocatorias y promoción.', u: D27 },
          { n: 'Orden 893/2022, matrícula y evaluación', d: 'Faltas, anulación de matrícula y evaluación continua. Es anterior al Decreto 27/2025: si se contradicen, manda el decreto.', u: O893 }
        ],
        modulos: {
          deim: {
            horas: '210 h', curso: '2.º', semana: '7 h', ects: '12',
            normas: [
              { n: 'Decreto 54/2013', d: 'Plan de estudios del ciclo en Madrid.', u: BOCM('2013', '06', '21', 1) },
              { n: 'Decreto 103/2024', d: 'Cambia la distribución horaria: es la tabla vigente.', u: BOCM('2024', '11', '15', 2) }
            ]
          },
          prtv: {
            horas: '160 h', curso: '2.º', semana: '5 h', ects: '8',
            normas: [
              { n: 'Decreto 96/2012', d: 'Plan de estudios del ciclo en Madrid.', u: BOCM('2012', '09', '07', 3) },
              { n: 'Decreto 103/2024', d: 'Cambia la distribución horaria: es la tabla vigente.', u: BOCM('2024', '11', '15', 2) }
            ]
          },
          montaje: {
            horas: '200 h', curso: '1.º', semana: '6 h', ects: '11',
            normas: [
              { n: 'Decreto 96/2012', d: 'Plan de estudios del ciclo en Madrid.', u: BOCM('2012', '09', '07', 3) },
              { n: 'Decreto 103/2024', d: 'Cambia la distribución horaria: es la tabla vigente.', u: BOCM('2024', '11', '15', 2) }
            ]
          },
          isde: {
            codigo: 'CMO-171', horas: '50 o 90 h', curso: '1.º o 2.º', semana: '2 o 3 h',
            normas: [
              { n: 'Orden 3536/2025', d: 'Catálogo de módulos optativos: aquí está el currículo completo de este módulo (CMO-171).', u: O3536 },
              { n: 'Decreto 86/2016', d: 'Plan de estudios del ciclo en Madrid.', u: BOCM('2016', '09', '22', 1) },
              { n: 'Decreto 102/2024', d: 'Cambia la distribución horaria del ciclo.', u: BOCM('2024', '11', '15', 1) }
            ],
            fuente: 'Orden 3536/2025',
            ra: [
              'Reconoce elementos y equipos de las instalaciones de sonorización (en locales, recintos abiertos), identificando las partes que los componen y sus características más relevantes.',
              'Configura pequeñas instalaciones de sonorización, seleccionando equipos y elementos y relacionándolos con el tipo de instalación.',
              'Replantea pequeñas instalaciones de sonorización interpretando especificaciones y elaborando esquemas.',
              'Monta canalizaciones y cableado de instalaciones de sonorización, interpretando planos y esquemas y aplicando técnicas de montaje.',
              'Instala equipos de sonorización, interpretando documentación técnica y aplicando técnicas de montaje.',
              'Repara averías y disfunciones en instalaciones de sonorización, aplicando técnicas de detección y relacionando la disfunción con la causa que la produce.',
              'Cumple las normas de prevención de riesgos laborales y de protección ambiental, identificando los riesgos asociados, las medidas y equipos para prevenirlos.'
            ]
          }
        },
        // Preguntas habituales, cada una con el artículo de donde sale
        dudas: [
          { p: '¿Cómo se califica un módulo?', f: 'Decreto 27/2025, art. 46', u: D27,
            r: ['Con una nota del 1 al 10, sin decimales. Se aprueba con 5 o más.', 'La nota final del ciclo es la media de todos los módulos (y del proyecto intermodular, si lo hay), con dos decimales.'] },
          { p: '¿Cuántas veces puedo presentarme a un módulo?', f: 'Decreto 27/2025, art. 48', u: D27,
            r: ['Hay dos convocatorias cada año y un máximo de cuatro por módulo.', 'Se puede renunciar a una convocatoria o pedir la anulación de matrícula.'] },
          { p: '¿Cuándo paso a segundo?', f: 'Decreto 27/2025, art. 48', u: D27,
            r: ['Con todos los módulos de primero aprobados, o con pendientes que juntos no pasen de 9 horas semanales. El decreto remite además a las situaciones del artículo 34.4.'] },
          { p: '¿Puedo perder la evaluación continua?', f: 'Orden 893/2022, art. 43', u: O893,
            r: ['Sí, si superas el máximo de faltas que fija el plan de convivencia de tu centro. La programación de cada módulo dice cómo se te evalúa entonces.', 'Te tienen que avisar al llegar a la mitad de esas faltas, y la pérdida la resuelve la dirección. Puedes recurrirla en el plazo de un mes.', 'En las evaluaciones parciales apareces como «NE», pero sigues teniendo que asistir y se te evalúa en la final.'] },
          { p: '¿Me pueden anular la matrícula por faltas?', f: 'Orden 893/2022, art. 27', u: O893,
            r: ['En presencial, sí: con faltas sin justificar que sumen el 15 % de las horas en el centro de todos los módulos en que estés matriculado (sin contar pendientes, convalidados ni renunciados), o con 15 días lectivos seguidos sin justificar.', 'Antes te avisan y tienes 5 días hábiles para justificar. Cada justificante se entrega en los 2 días hábiles siguientes a tu vuelta.'] },
          { p: '¿Puedo ver mis exámenes y reclamar una nota?', f: 'Decreto 27/2025, art. 49', u: D27,
            r: ['Sí. Tienes derecho a conocer las decisiones sobre tu evaluación, a acceder a tus pruebas y a pedir revisión. El centro debe publicar los criterios de evaluación y calificación de cada módulo.'] }
        ],
        // Ejemplo de programación didáctica: NO es normativa. Cada centro y docente fija la suya cada curso.
        programacion: {
          pesos: { deim: [25, 25, 20, 20, 10], isde: [10, 15, 10, 15, 20, 15, 15] },
          minimos: {
            deim: [
              'RA1: el proyecto tiene que estar documentado, exportar y funcionar.',
              'RA2: al menos un proyecto documentado en una plataforma distinta de PC.',
              'RA3: interactividad real y que se pueda usar.',
              'RA4: el proyecto recibe datos reales o simulados de un dispositivo.',
              'RA5: pruebas documentadas y sin fallos críticos por corregir.'
            ]
          },
          bloques: [
            { h: 'Nota del módulo', l: ['40 % exámenes, 50 % trabajos y prácticas, 10 % actitud.', 'Hace falta al menos un 5 en exámenes y un 5 en trabajos, por separado, y superar todos los resultados de aprendizaje.'] },
            { h: 'Instrumentos', l: ['Exámenes teórico-prácticos: mínimo 5 sobre 10; por debajo no se redondea.', 'Prácticas y ejercicios: mínimo 5 en cada uno. Fuera de plazo, 0.', 'Trabajos individuales: solo se califican si cumplen forma, fecha y medio de entrega.', 'Trabajos en grupo: se evalúa el resultado y el trabajo en equipo.', 'Actitud: puntualidad, participación, interés, respeto y responsabilidad.', 'Actividades complementarias: asistencia obligatoria.'] },
            { h: 'Recuperación ordinaria', l: ['Examen teórico-práctico completo y entrega de todas las prácticas.', 'Mínimo 5 en cada parte; si una no llega, la nota máxima es 4.'] },
            { h: 'Recuperación extraordinaria (junio)', l: ['Examen final con todos los contenidos y prácticas pendientes en nueva fecha.', 'Mínimo 5 sobre 10 en teoría y en práctica; un 4,9 no se redondea.'] }
          ]
        }
      }
    }
  };
})();
