// La parte de aprender. Dos cosas distintas:
//   UNITS  el paso a paso: cada unidad es una escena de partida y pasos de una sola acción, que se comprueban solos.
//   CASES  casos reales: un problema contado, sin decir qué tocar; se comprueba cuando quien practica lo pide.
// Las comprobaciones miran el estado de la mesa (s) y, en el paso a paso, qué se está viendo (ui).
// Al añadir un paso o un caso, añade su solución a tools/probar-mesa.js.
(() => {
  const E = typeof module !== 'undefined' ? require('./estado.js') : window.Estado;
  const db = v => E.fmtDb(v);
  const sel = (s, t, i) => s.sel.t === t && s.sel.i === i;
  const between = (v, a, b) => v >= a && v <= b;

  const KICK = 0, SNARE = 1, OH = 2, BASS = 3, GTR = 4, VOX = 7, HAT = 8, HORNS = 13, HOST = 14, EXTRA = 16;
  const DRUMS = [KICK, SNARE, OH, HAT, 9, 10], VOICES = [VOX, 11, 12];   // la batería (6 canales) y las voces (voz y dos coros)

  // Umbral correcto para la puerta del bombo: por encima de lo que se cuela y por debajo del golpe.
  // Tocando, no todos los golpes llegan igual de fuertes: de ahí el margen de arriba
  function gateWindow(s) {
    const hit = E.inputPeak(s, KICK);
    return [hit - E.SOURCES.bombo.bleed + 2, hit - 8];
  }
  function gateProblem(s) {
    const g = s.channels[KICK].gate, [min, max] = gateWindow(s);
    if (E.clipping(s, KICK)) return 'El bombo está recortando en la entrada: baja primero su Gain.';
    if (g.thr < min) return `Lo que se cuela de la caja (unos ${db(min - 2)}) supera el Threshold y abre la puerta: súbelo.`;
    if (g.thr > max) return `Con el Threshold en ${db(g.thr)} la puerta se come golpes o ni siquiera abre: bájalo.`;
    if (g.range < 10) return 'Con tan poco Range la puerta apenas atenúa. Súbelo.';
    if (g.hold + g.rel > 700) return 'Con un Hold y un Release tan largos la puerta no llega a cerrarse entre golpe y golpe.';
    return '';
  }
  // Para la ganancia: dónde están los picos y hacia dónde hay que ir
  const gainAdvice = i => s => {
    const pk = E.inputPeak(s, i);
    if (pk <= E.OFF) return 'No llega señal: mira si necesita 48V.';
    if (pk > 0) return 'Está recortando: baja el Gain.';
    if (pk > -12) return `Picos en ${E.fmtDb(pk, ' dBFS')}: un poco menos.`;
    if (pk < -18) return `Picos en ${E.fmtDb(pk, ' dBFS')}: un poco más.`;
    return '';
  };
  const goodGain = (s, i) => between(E.inputPeak(s, i), -18, -12);
  // Acople: por qué todavía pita, y si la EQ de un canal le quita cuerpo o brillo en una zona ancha
  const ringWhy = s => {
    const w = E.ringMargin(s).worst;
    return w > 0 ? 'Sigue silbando: lo que da la vuelta gana fuerza en cada ciclo. El RTA enseña en qué frecuencia.'
      : 'Ya no se dispara, pero está al límite: cada sílaba deja un eco metálico. Dale algo más de margen.';
  };
  const dulled = c => c.eq.on && c.eq.bands.some(b => b.type === 'hcut' ? b.f < 9000 : b.type === 'lcut' ? b.f > 200 : b.g < -3 && b.q < 2.5);

  // ---------- Paso a paso ----------
  // Un paso: qué hacer (una sola cosa), para qué, dónde está y cuándo se da por hecho
  const step = (text, note, look, check, feedback) => ({ text, note, look, check, feedback });
  // Un paso que solo se lee: se pasa con «Siguiente»
  const info = (text, note, look = []) => ({ text, note, look, info: true });

  const fresh = change => () => {
    const s = E.blank();
    s.sel = { t: 'main', i: 0 };
    change?.(s);
    return s;
  };
  // Los pasos que se repiten en varias unidades
  const pick = (i, name, note = 'Select elige el canal que vas a editar arriba, en el Channel Strip.') =>
    step(`Pulsa **Select** en el canal ${i + 1}, **${name}**.`, note, ['sel-ch-' + i], s => sel(s, 'ch', i));
  const soloOn = (i, name) =>
    step(`Pulsa **Solo** en ${name} para oírlo sin el resto.`, 'Solo va a tus auriculares. Lo que oye el público no cambia.', ['solo-ch-' + i], s => s.channels[i].solo);
  const soloOff = step('Quita el Solo para volver a oír toda la banda.', 'Es lo primero que se olvida: si oyes raro, mira si queda algún Solo.', ['clear-solo'], s => !E.anySolo(s));

  const UNITS = [
    {
      id: 'conocer', title: 'Conoce la mesa', goal: 'Qué es cada zona y cómo se elige lo que vas a tocar.',
      lesson: { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' },
      setup: fresh(),
      steps: [
        info('Una mesa de mezclas junta lo que llega de cada micrófono o instrumento y lo reparte a los altavoces.',
          'Aquí hay una banda tocando unos compases en bucle: cada instrumento entra por su propio canal.'),
        step('Pulsa **¿Qué es cada zona?**, arriba. Lee el dibujo y pulsa en cualquier sitio para cerrarlo.', 'Es el mapa de la mesa. En el móvil no está (cada zona tiene ya su pestaña): pasa al siguiente.', ['guide-btn'], (s, ui) => ui.guided || ui.phone),
        info('Abajo a la izquierda están los **Inputs**: un fader por cada micrófono o línea que entra.', 'Cada columna es un canal, con su nombre y su color.', ['bank-in']),
        info('En el centro, los **Buses**: mezclas aparte, sobre todo para los monitores del escenario.', 'Quien toca puede oír una mezcla distinta de la que oye el público.', ['bank-grp']),
        info('A la derecha, el **Main**: la mezcla que sale por los altavoces de la sala.', 'Es la última parada de todo lo que oye el público.', ['bank-main']),
        pick(VOX, 'Voz'),
        info('Arriba, el **Channel Strip** ya edita la voz: lo que toques ahí afecta solo a ese canal.', 'En la mesa real hay un solo juego de mandos para todos los canales: por eso primero se elige.', ['strip-area']),
        pick(KICK, 'Bombo', 'Fíjate en el rótulo de arriba: ahora los mandos son los del bombo.'),
        info('La **pantalla** enseña por dentro el canal elegido, y los seis mandos de debajo cambian lo que se ve en ella.', 'En Home, el recorrido va en el orden en que la señal atraviesa el canal.', ['screen-area'])
      ]
    },
    {
      id: 'fader', title: 'Fader, Mute y capas', goal: 'Subir, bajar, silenciar y llegar a los canales 9 a 16.',
      lesson: { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' },
      setup: fresh(s => { s.sel = { t: 'ch', i: VOX }; }),
      steps: [
        step('Baja el **fader** de la voz (canal 8) hasta abajo del todo.', 'El fader decide cuánto de ese canal va a la sala. Abajo del todo es −∞: nada.', ['fader-ch-7'], s => s.channels[VOX].fader <= -80),
        step('Súbelo hasta **0 dB**. Con doble clic va solo.', '0 dB, o «unity», es el punto en el que el fader ni suma ni resta.', ['fader-ch-7'], s => between(s.channels[VOX].fader, -1, 1)),
        step('Pulsa **Mute** en la voz.', 'Silencia el canal sin mover el fader: la mezcla queda donde estaba.', ['fader-ch-7'], s => s.channels[VOX].mute),
        step('Pulsa **Mute** otra vez para que vuelva.', 'Con el botón encendido, el canal está callado.', ['fader-ch-7'], s => !s.channels[VOX].mute),
        step('Pulsa la capa **Inputs 9-16**.', 'Hay más canales que faders: las capas cambian qué controlan los mismos ocho.', ['layer-in-1'], s => s.layerL === 1),
        step('Ahora el sexto fader es el canal 14, **Metales**. Bájalo del todo.', 'El fader es el mismo de antes, pero controla otro canal.', ['fader-ch-13'], s => s.channels[HORNS].fader <= -80),
        step('Vuelve a la capa **Inputs 1-8**.', 'Antes de tocar un fader, mira en qué capa estás.', ['layer-in-0'], s => s.layerL === 0)
      ]
    },
    {
      id: 'solo', title: 'Escuchar: Solo y medidores', goal: 'Saber qué entra y oír una sola cosa.',
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' },
      setup: fresh(),
      steps: [
        info('La barra junto a cada fader es su **medidor**: cuánto está entrando. El cuadro rojo avisa de recorte.', 'Antes de buscar un fallo, mira si el medidor se mueve: te dice si la señal llega a la mesa.', ['bank-in']),
        step('Pulsa **Solo** en el bombo (canal 1).', 'Ahora en tus auriculares solo suena el bombo.', ['solo-ch-0'], s => s.channels[KICK].solo),
        step('Sin quitar ese, pulsa también **Solo** en la voz.', 'Los Solo se suman: oyes todos los que estén puestos.', ['solo-ch-7'], s => s.channels[KICK].solo && s.channels[VOX].solo),
        step('Quítalos todos de golpe con **Clear Solo**, encima del fader Main.', 'Si ese botón está encendido, queda algún Solo puesto, quizá en una capa que no ves.', ['clear-solo'], s => !E.anySolo(s)),
        info('El Solo nunca cambia lo que sale por la sala.', 'Puedes revisar cualquier canal en mitad de una actuación sin que nadie lo note.')
      ]
    },
    {
      id: 'previo', title: 'Gain y previo', goal: 'Lo primero que se ajusta: cuánto entra a la mesa.',
      lesson: { tema: 'sonido2', sec: 'preamp', label: 'Sonido 2 · Preamp' },
      setup: fresh(s => {
        s.channels.forEach((c, i) => { c.mute = i !== VOX && i !== BASS; });
        s.channels[VOX].gain = 0;
        s.channels[VOX].lowcut.f = 40;
      }),
      steps: [
        pick(VOX, 'Voz', 'El resto de la banda está silenciada, menos el bajo.'),
        step('Sube el **Gain** (arriba, en Preamp) hasta que los picos queden entre −18 y −12 dBFS.', 'El Gain ajusta lo que entra. El número de pico está en la pantalla, junto a «Input».', ['gain'], s => goodGain(s, VOX), gainAdvice(VOX)),
        step('Ahora pásate a propósito: sube el **Gain** hasta que se encienda el cuadro rojo.', 'Eso es recortar: la señal choca con el tope digital y se deforma. Escúchalo.', ['gain'], s => E.clipping(s, VOX)),
        step('Devuélvelo a la zona buena, entre −18 y −12 dBFS.', 'Ese margen aguanta que alguien cante más fuerte que en la prueba.', ['gain'], s => goodGain(s, VOX), gainAdvice(VOX)),
        pick(BASS, 'Bajo', 'El bajo entra por una caja de inyección activa, que necesita corriente para funcionar.'),
        step('Pulsa **48V** para quitarlo y mira el medidor del bajo.', 'Sin alimentación phantom no llega nada: un fallo muy típico con condensadores y cajas activas.', ['p48'], s => !s.channels[BASS].p48),
        step('Vuelve a poner **48V**.', 'Buena costumbre: bajar el fader antes de ponerlo o quitarlo, por el golpe que puede sonar.', ['p48'], s => s.channels[BASS].p48),
        pick(VOX, 'Voz'),
        step('Activa **Low Cut**.', 'Quita los graves que la voz no necesita: golpes en el micro, retumbe del escenario.', ['lowcut-btn'], s => s.channels[VOX].lowcut.on),
        step('Gira **Frequency** hasta unos 100 o 150 Hz.', 'Todo lo que queda por debajo se atenúa.', ['lowcut-freq'], s => between(s.channels[VOX].lowcut.f, 90, 160)),
        info('El botón **Ø** invierte la polaridad del canal.', 'Solo hace falta cuando dos micros de la misma fuente se cancelan, como los dos de una caja.', ['phase'])
      ]
    },
    {
      id: 'puerta', title: 'Puerta de ruido', goal: 'Que un micro solo se abra cuando suena lo suyo.',
      lesson: { tema: 'sonido2', sec: 'gate', label: 'Sonido 2 · Puerta de ruido' },
      setup: fresh(),
      steps: [
        pick(KICK, 'Bombo'),
        soloOn(KICK, 'el bombo'),
        step('Activa la puerta: botón **Gate**.', 'Una puerta cierra el canal cuando la señal baja de un umbral, para que no se cuele lo de al lado.', ['gate-btn'], s => s.channels[KICK].gate.on),
        step('Pulsa **View** en Gate para verla por dentro.', 'En la pantalla: el nivel que entra, la raya del umbral y si está abierta o cerrada.', ['gate-view'], (s, ui) => ui.tab === 'home' && ui.page === 'gate' && sel(s, 'ch', KICK)),
        step('Baja el **Threshold** a −50 dB o menos.', 'El umbral queda tan bajo que hasta la caja que se cuela abre la puerta: no está haciendo nada.', ['gate-thr'], s => s.channels[KICK].gate.thr <= -50),
        step('Ahora súbelo a −10 dB o más.', 'Umbral demasiado alto: ni los golpes del bombo consiguen abrirla.', ['gate-thr'], s => s.channels[KICK].gate.thr >= -10),
        step('Déjalo entre −30 y −22 dB.', 'Por encima de lo que se cuela y por debajo del golpe: abre con cada golpe y se cierra entre ellos.', ['gate-thr'], s => between(s.channels[KICK].gate.thr, ...gateWindow(s)), gateProblem),
        step('En la pantalla, baja **Range** a unos 20 dB.', 'Range es cuánto se atenúa con la puerta cerrada. Con menos Range suena más natural.', ['enc-gate-range|gate-view'], s => between(s.channels[KICK].gate.range, 15, 25)),
        step('Sube **Release** a 800 ms o más.', 'Tarda tanto en cerrarse que no le da tiempo entre golpe y golpe.', ['enc-gate-release|gate-view'], s => s.channels[KICK].gate.rel >= 800),
        step('Devuelve **Release** a un valor entre 80 y 300 ms.', 'Corto para cerrar a tiempo, pero no tanto como para cortar el golpe.', ['enc-gate-release|gate-view'], s => between(s.channels[KICK].gate.rel, 80, 300)),
        soloOff
      ]
    },
    {
      id: 'eq', title: 'Ecualizador', goal: 'Cambiar el tono: qué frecuencia, cuánto y cómo de ancha.',
      lesson: { tema: 'sonido2', sec: 'eq', label: 'Sonido 2 · EQ' },
      setup: fresh(),
      steps: [
        pick(VOX, 'Voz'),
        soloOn(VOX, 'la voz'),
        step('Pulsa **View** en Equalizer para ver la curva.', 'De izquierda a derecha, de graves a agudos. Hacia arriba suma y hacia abajo quita.', ['eq-view'], (s, ui) => ui.tab === 'home' && ui.page === 'eq' && sel(s, 'ch', VOX)),
        step('Elige la banda **Low Mid**.', 'Hay cuatro bandas. Los mandos Q, Freq y Gain mueven la elegida.', ['eq-view'], (s, ui) => ui.band === 1),
        step('Baja su **Gain** a −6 dB.', 'Gain es cuánto se sube o se baja esa zona.', ['eq-gain'], s => s.channels[VOX].eq.bands[1].g <= -5),
        step('Pon su **Freq** alrededor de 400 Hz.', 'Freq es dónde actúa. Por ahí suelen estar el sonido a caja y el embarrado.', ['eq-freq'], s => between(s.channels[VOX].eq.bands[1].f, 320, 520)),
        step('Sube **Q** a 3 o más y mira la curva.', 'Q alta es un corte estrecho, para algo concreto. Q baja es ancha, para dar forma.', ['eq-q'], s => s.channels[VOX].eq.bands[1].q >= 3),
        step('Elige ahora la banda **High**.', 'La de los agudos: brillo y aire.', ['eq-view'], (s, ui) => ui.band === 3),
        step('Sube su **Gain** 3 dB o más.', 'Un poco de agudos ayuda a que se entienda la letra. Demasiado, y sisea.', ['eq-gain'], s => s.channels[VOX].eq.bands[3].g >= 3),
        step('Pulsa **EQ** para apagarla.', 'Así se compara con el sonido sin tocar.', ['eq-btn'], s => !s.channels[VOX].eq.on),
        step('Vuelve a encenderla.', 'Si no suena mejor que antes, sobra.', ['eq-btn'], s => s.channels[VOX].eq.on),
        step('Elige la banda **Low**.', 'La de abajo del todo.', ['eq-view'], (s, ui) => ui.band === 0),
        step('Pulsa **Mode** hasta que marque **LCut**.', 'Mode cambia la forma del filtro: campana (PEQ), estantería (LShv, HShv) o corte (LCut, HCut).', ['eq-view'], s => s.channels[VOX].eq.bands[0].type === 'lcut'),
        soloOff
      ]
    },
    {
      id: 'compresor', title: 'Compresor', goal: 'Que lo fuerte no se dispare.',
      lesson: { tema: 'sonido2', sec: 'compresion', label: 'Sonido 2 · Compresión' },
      setup: fresh(),
      steps: [
        pick(VOX, 'Voz'),
        soloOn(VOX, 'la voz'),
        step('En Dynamics, activa **Compressor**.', 'Un compresor baja automáticamente lo que supera un nivel.', ['comp-btn'], s => s.channels[VOX].dyn.on),
        step('Pulsa **View** en Dynamics.', 'La pantalla dice cuántos dB está reduciendo en cada momento.', ['dyn-view'], (s, ui) => ui.tab === 'home' && ui.page === 'dyn' && sel(s, 'ch', VOX)),
        step('Baja el **Threshold** a −25 dB o menos.', 'El umbral dice a partir de dónde empieza a actuar. Mira subir la reducción.', ['comp-thr'], s => s.channels[VOX].dyn.thr <= -25),
        step('En la pantalla, pon **Ratio** en 4:1.', 'Con 4:1, de cada 4 dB que pasan del umbral solo sale 1.', ['enc-dyn-ratio|dyn-view'], s => s.channels[VOX].dyn.ratio === 4),
        step('Ahora sube **Ratio** a 20:1 o más y escucha.', 'Tanta compresión aplasta: es casi un limitador.', ['enc-dyn-ratio|dyn-view'], s => s.channels[VOX].dyn.ratio >= 20),
        step('Vuelve a 3:1 o 4:1.', 'Lo habitual para una voz.', ['enc-dyn-ratio|dyn-view'], s => between(s.channels[VOX].dyn.ratio, 2.5, 4)),
        step('Sube **Attack** a 30 ms o más.', 'Attack es lo que tarda en actuar. Lento deja pasar el principio de cada sílaba.', ['enc-dyn-attack|dyn-view'], s => s.channels[VOX].dyn.att >= 30),
        step('Sube **Gain** (el make-up) entre 3 y 8 dB.', 'Al comprimir se pierde volumen: el make-up lo devuelve.', ['enc-dyn-gain|dyn-view'], s => between(s.channels[VOX].dyn.makeup, 3, 8)),
        soloOff
      ]
    },
    {
      id: 'sala', title: 'Pan y Main', goal: 'Por dónde sale cada canal a la sala.',
      lesson: { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' },
      setup: fresh(),
      steps: [
        pick(GTR, 'Guitarra'),
        soloOn(GTR, 'la guitarra'),
        step('Gira **Pan** todo a la izquierda.', 'Pan reparte el canal entre los altavoces izquierdo y derecho.', ['pan'], s => s.channels[GTR].pan <= -90),
        step('Vuelve al centro.', 'Con doble clic en el mando va solo.', ['pan'], s => Math.abs(s.channels[GTR].pan) <= 5),
        step('Pulsa **Main LR Bus** para apagarlo.', 'El canal deja de ir a la sala, aunque su fader siga arriba.', ['lr-btn'], s => !s.channels[GTR].lr),
        info('La sigues oyendo porque tiene Solo, pero el público ya no.', 'Por eso, cuando algo «se oye en cascos pero no en sala», este botón es de lo primero que se mira.', ['lr-btn']),
        step('Vuelve a encender **Main LR Bus**.', 'Encendido: va a la sala.', ['lr-btn'], s => s.channels[GTR].lr),
        soloOff,
        step('Baja el fader del **Main** a −10 dB.', 'Baja toda la sala a la vez, sin tocar el equilibrio entre canales.', ['fader-main-0'], s => between(s.main.fader, -16, -8)),
        step('Devuelve el **Main** a 0 dB.', 'Lo normal es dejarlo en 0 y mezclar con los canales.', ['fader-main-0'], s => between(s.main.fader, -1, 1))
      ]
    },
    {
      id: 'monitores', title: 'Monitores: Sends on Fader', goal: 'Hacer una mezcla aparte sin mover la de la sala.',
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' },
      setup: fresh(s => { s.sel = { t: 'ch', i: KICK }; }),
      steps: [
        step('Pulsa **Select** en el **Bus 1** (Mon voz).', 'El Bus 1 alimenta el monitor de quien canta.', ['sel-bus-0'], s => sel(s, 'bus', 0)),
        step('Pulsa **Solo** en el Bus 1.', 'Para oír en tus auriculares lo que va a oír quien canta. Ahora mismo, silencio.', ['solo-bus-0'], s => s.buses[0].solo),
        step('Pulsa **Sends on Fader**.', 'Los faders de la izquierda dejan de ser la sala: ahora son lo que cada canal manda a ese bus.', ['sof'], s => s.sof && sel(s, 'bus', 0)),
        step('Sube la **voz** (canal 8) a −5 dB o más.', 'Lo primero que necesita quien canta es oírse.', ['fader-ch-7'], s => s.channels[VOX].sends[0] >= -5),
        step('Sube un poco el **bombo** (canal 1), entre −20 y −10 dB.', 'Lo justo para no perder el pulso, sin tapar la voz.', ['fader-ch-0'], s => between(s.channels[KICK].sends[0], -20, -10)),
        info('En la sala no ha cambiado nada.', 'Cada bus es una mezcla independiente. Los envíos a los monitores salen antes del fader del canal.'),
        step('Apaga **Sends on Fader**.', 'Los faders vuelven a enseñar la sala, tal como estaba.', ['sof'], s => !s.sof),
        step('Quita el Solo del Bus 1.', 'Y vuelves a oír la sala.', ['solo-bus-0', 'clear-solo'], s => !E.anySolo(s))
      ]
    },
    {
      id: 'efectos', title: 'Reverb y otros efectos', goal: 'Dar espacio a una voz sin perderla.',
      lesson: { tema: 'sonido1', sec: 'rt60', label: 'Sonido 1 · Tiempo de reverberación' },
      setup: fresh(),
      steps: [
        info('Un efecto de envío trabaja con una **copia**. El canal manda un poco de su sonido a un bus, el bus entra en el efecto y el efecto vuelve a la sala por su propio fader.',
          'La voz original sigue su camino de siempre. Lo que añades es la reverb, y decides cuánta.'),
        step('Pulsa **Effects**, a la derecha de la pantalla.', 'Hay cuatro efectos. El dibujo enseña lo que añade cada uno detrás de un golpe seco.', ['cat-effects'], (s, ui) => ui.tab === 'effects'),
        info('**FX 1** es una reverb de sala (Hall). Le entra lo que llega al **bus 13**.', 'Cada efecto tiene su bus: del 13 al 16.', ['screen-area']),
        pick(VOX, 'Voz', 'Vas a mandar a la reverb solo la voz.'),
        step('Pulsa **Mix Bus Sends** y, en la pantalla, **Bus 13-16**.', 'Son los envíos de la voz a los cuatro efectos.', ['sends-bank-3|sends-view'], (s, ui) => ui.tab === 'home' && ui.page === 'sends' && ui.sends === 3),
        step('Sube el envío al **Bus 13** hasta unos −6 dB.', 'La voz empieza a tener una sala alrededor.', ['enc-sends-bus 13|sends-view'], s => between(s.channels[VOX].sends[E.FXBUS], -12, 0)),
        step('Pulsa la capa **FX Returns**, a la izquierda.', 'Por ahí vuelven los efectos. FX 1L y FX 1R son los dos lados del primero y se mueven juntos.', ['layer-in-fx'], s => s.layerL === 'fx'),
        step('Baja el retorno **FX 1** a unos −10 dB.', 'Este fader decide cuánta reverb hay en la sala, sin tocar la voz.', ['fader-fx-0'], s => between(s.fx[0].fader, -16, -6)),
        step('Vuelve a **Effects** y sube **Decay** a más de 4 segundos.', 'Es lo que tarda en apagarse. Así suena una iglesia, y las palabras se montan unas sobre otras.', ['enc-fx-decay|cat-effects'], s => s.fx[0].decay >= 4),
        step('Déjalo entre 1 y 2 segundos.', 'La voz tiene espacio y la letra se sigue entendiendo.', ['enc-fx-decay|cat-effects'], s => between(s.fx[0].decay, 1, 2)),
        step('Pulsa **Mute** en el retorno FX 1.', 'Se hace entre canciones: quien habla no debe sonar con reverb.', ['fader-fx-0'], s => s.fx[0].mute),
        step('Quita ese Mute para la canción siguiente.', 'Vuelve la reverb tal como la dejaste.', ['fader-fx-0'], s => !s.fx[0].mute),
        info('Los envíos a los efectos salen **después** del fader (POST).', 'Si bajas la voz, su reverb baja con ella. En un monitor interesa lo contrario, y por eso esos envíos son PRE.')
      ]
    },
    {
      id: 'grupos', title: 'DCA y Mute Groups', goal: 'Mover o callar varios canales a la vez.',
      lesson: { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' },
      setup: fresh(),
      steps: [
        info('Mover seis faders de la batería uno a uno es lento. Un **DCA** es un fader que los mueve todos a la vez.', 'No tiene sonido propio: solo manda sobre los canales que le asignes.'),
        pick(KICK, 'Bombo', 'Los grupos se asignan canal a canal, desde su pantalla Home.'),
        step('En la pantalla, fila **DCA**, pulsa el **1**.', 'Así el bombo pasa a depender del DCA 1.', ['grp-dca-0'], s => s.channels[KICK].dca[0]),
        pick(SNARE, 'Caja'),
        step('Pulsa también el **1** en la fila DCA.', 'Ya hay dos canales en el mismo DCA.', ['grp-dca-0'], s => s.channels[SNARE].dca[0]),
        step('Pulsa la capa **DCA 1-8**, a la derecha, junto a los buses.', 'Esos ocho faders pasan a ser los DCA.', ['layer-grp-dca'], s => s.layerR === 'dca'),
        step('Baja el fader del **DCA 1** a unos −10 dB.', 'Bombo y caja bajan a la vez. El fader de cada uno no se ha movido: el del DCA se suma al suyo.', ['fader-dca-0'], s => between(s.dca[0].fader, -14, -6)),
        step('Pulsa **Mute** en el DCA 1.', 'Calla de golpe a todos sus canales.', ['fader-dca-0'], s => s.dca[0].mute),
        step('Quita el Mute y devuelve el DCA 1 a 0 dB.', 'Un DCA se deja a 0 dB, listo para cuando haga falta.', ['fader-dca-0'], s => !s.dca[0].mute && between(s.dca[0].fader, -1, 1)),
        pick(VOX, 'Voz', 'Ahora, los Mute Groups.'),
        step('En la fila **Mute**, pulsa el **1**.', 'La voz pasa a formar parte del Mute Group 1.', ['grp-mg-0'], s => s.channels[VOX].mg[0]),
        pick(GTR, 'Guitarra'),
        step('Pulsa también el **1** en la fila Mute.', 'Un Mute Group calla a todos los canales que tiene dentro.', ['grp-mg-0'], s => s.channels[GTR].mg[0]),
        step('Pulsa **Mute Grp**, a la derecha de la pantalla.', 'Aquí están los seis botones de los grupos.', ['cat-mute'], (s, ui) => ui.tab === 'mute'),
        step('Pulsa **MUTE GROUP 1**.', 'La voz y la guitarra se callan de golpe; bombo y caja siguen sonando.', ['mg-on-0'], s => s.mg[0].on),
        info('Cada canal conserva su propio Mute: el grupo no lo toca.', 'Por eso, al volver a pulsar el botón, todo queda como estaba.'),
        step('Pulsa **MUTE GROUP 1** otra vez para devolverlos.', 'Vuelve a sonar todo.', ['mg-on-0'], s => !s.mg[0].on)
      ]
    },
    {
      id: 'ruteo', title: 'Entradas y ruteo', goal: 'Decidir qué conector llega a cada canal.',
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' },
      setup: fresh(s => { s.inputs[17] = { name: 'Voz extra', src: 'presentador', feed: 'fs-voz' }; }),
      steps: [
        info('Un canal no es un conector. El micro se enchufa en una **entrada** y el **ruteo** dice a qué canal llega.',
          'Hoy hay un micro más. Se ha enchufado en la toma 2 de la caja de escenario, porque la mesa ya tiene sus conectores ocupados.'),
        step('Pulsa **Routing**, a la derecha de la pantalla.', 'Cada fila es un canal, con la entrada que recibe al lado.', ['cat-routing'], (s, ui) => ui.tab === 'routing'),
        info('**Local** son los conectores de la mesa. **Caja**, los de la caja de escenario.', 'La caja se pone junto a la banda y manda todos sus micros a la mesa por un solo cable de red.', ['screen-area']),
        step('Pulsa **CH 17-24** para ver los canales libres.', 'La banda ocupa los canales 1 a 16.', ['route-2|cat-routing'], (s, ui) => ui.tab === 'routing' && ui.bank === 2),
        step('En la fila del canal 17, elige **Caja 2 · Voz extra**.', 'El micro no se ha movido: solo has cambiado a qué canal llega.', ['patch-ch-16|route-2|cat-routing'], s => s.channels[EXTRA].in === 17),
        step('Pulsa la capa **Inputs 17-24**.', 'Así tienes delante el fader del canal 17.', ['layer-in-2'], s => s.layerL === 2),
        pick(EXTRA, 'Canal 17', 'Es un canal nuevo: hay que prepararlo desde el principio.'),
        step('Sube el **Gain** hasta que los picos queden entre −18 y −12 dBFS.', 'Como con cualquier micro, primero la entrada.', ['gain'], s => goodGain(s, EXTRA), gainAdvice(EXTRA)),
        step('Sube su **fader** hasta unos −6 dB.', 'Ahora la voz extra se suma a la sala.', ['fader-ch-16'], s => between(s.channels[EXTRA].fader, -10, -2)),
        info('Una misma entrada puede llegar a dos canales a la vez.', 'Por ejemplo, la voz en un canal para la sala y en otro para los monitores, cada uno con su EQ.', ['screen-area'])
      ]
    },
    {
      id: 'matrices', title: 'Matrices: otra zona', goal: 'Mandar la mezcla de la sala a otro sitio.',
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' },
      setup: fresh(s => { s.sel = { t: 'ch', i: KICK }; s.mtx[0].name = 'Vestíbulo'; }),
      steps: [
        info('Una **matriz** es una mezcla de mezclas: recibe el Main o los buses, ya hechos, y los manda a otro sitio.', 'Sirve para un vestíbulo, una emisión o una grabación, cada uno con su volumen.'),
        step('Pulsa **Select** en el **Main**.', 'Vas a mandar la mezcla de la sala entera.', ['sel-main-0'], s => sel(s, 'main', 0)),
        step('En la pantalla Home, pulsa **Sends**.', 'Un canal manda a los buses. El Main y los buses mandan a las matrices.', ['page-sends|cat-home'], (s, ui) => ui.tab === 'home' && ui.page === 'sends' && s.sel.t === 'main'),
        step('Sube **Mtx 1** hasta 0 dB.', 'La mezcla ya llega a la matriz del vestíbulo.', ['enc-sends-mtx 1|page-sends|sel-main-0'], s => between(s.main.mtx[0], -3, 3)),
        step('Pulsa la capa **Mtx 1-6 Main C**, a la derecha.', 'Ahí están los faders de las seis matrices.', ['layer-grp-mtx'], s => s.layerR === 'mtx'),
        step('Pulsa **Solo** en la matriz 1.', 'Oyes lo que se oye en el vestíbulo.', ['solo-mtx-0'], s => s.mtx[0].solo),
        step('Baja su fader a unos −10 dB.', 'En el vestíbulo suena más bajo. En la sala no ha cambiado nada.', ['fader-mtx-0'], s => between(s.mtx[0].fader, -16, -6)),
        soloOff,
        info('A una matriz también se le puede mandar un bus suelto.', 'Por ejemplo, para que una emisión lleve la mezcla de la sala y, además, un micro de ambiente.')
      ]
    },
    {
      id: 'escenas', scenes: true, title: 'Guardar la mesa', goal: 'Escenas y la mesa escrita.',
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' },
      setup: fresh(),
      steps: [
        step('Baja el fader de la voz a −6 dB o menos.', 'Un cambio cualquiera, para que haya algo que guardar.', ['fader-ch-7'], s => s.channels[VOX].fader <= -6),
        step('Pulsa **Scenes**, a la derecha de la pantalla.', 'Una escena es una foto de toda la mesa.', ['cat-scenes'], (s, ui) => ui.tab === 'scenes'),
        step('Pulsa **Save** en la posición 1. Antes puedes ponerle un nombre.', 'Son posiciones de prueba: solo existen en esta unidad y tus escenas no se tocan.', ['scene-save-0|cat-scenes'],
          (s, ui) => !!ui.slots?.some(x => x && x.escena.channels[VOX].fader <= -6 && x.escena.main.fader > -60)),
        step('Ahora descoloca la mesa: baja el fader del **Main** hasta abajo del todo.', 'Como si alguien la hubiera tocado en el descanso: ya no se oye nada en la sala.', ['fader-main-0'], s => s.main.fader <= -60),
        step('Recupérala: pulsa **Load** en la posición que guardaste.', 'Vuelve todo a la vez: el Main, el fader de la voz y lo demás.', ['scene-load-0|cat-scenes'],
          (s, ui) => !!ui.loaded && s.main.fader > -60 && s.channels[VOX].fader <= -6),
        info('En tu mesa tienes seis posiciones que se guardan en este navegador. **Exportar JSON** la descarga en un archivo.', 'El archivo sirve para llevarla a otro ordenador o para entregarla.', ['screen-area']),
        step('Pulsa **Modo profe**, arriba, y mira la mesa escrita. Luego cierra la ventana.', 'Sirve para revisar de un vistazo todo lo que hay tocado, o para entregarlo.', ['teacher-btn'], (s, ui) => ui.teacher)
      ]
    }
  ];

  // ---------- Casos reales ----------
  // Escritos para quien no ha estado nunca en un directo. Cada uno dice:
  //   who y says  quién te habla y qué te dice        story  qué está pasando, sin jerga
  //   goals       lo que hay que conseguir, en orden; cada meta lleva sus comprobaciones [bien, qué se nota si no]
  //   path        el camino que recorre el sonido, para saber dónde buscar
  //   words       las palabras que hacen falta para entenderlo
  // «allow» son los canales que se pueden tocar (null: todos) y «keep», cómo se llama la meta de no estropear el resto
  function collateral(s, start, allow) {
    if (!allow) return '';
    if (Math.abs(s.main.fader - start.main.fader) > 3 || s.main.mute !== start.main.mute) return 'Has cambiado el Main, y eso lo nota toda la sala. Devuélvelo a como estaba.';
    for (let i = 0; i < s.channels.length; i++) {
      if (allow.includes(i)) continue;
      const c = s.channels[i], w = start.channels[i];
      if (Math.abs(c.fader - w.fader) > 3 || c.mute !== w.mute || c.lr !== w.lr || c.in !== w.in || Math.abs(E.effFader(s, i) - E.effFader(start, i)) > 3 || E.muted(s, i) !== E.muted(start, i))
        return `Has cambiado el canal ${i + 1} (${c.name}), que no tenía ningún problema. Devuélvelo a como estaba.`;
    }
    return '';
  }
  const inRoom = c => !c.mute && c.lr && c.fader > -20;
  // El grupo (DCA o Mute Group) que más canales de `want` tiene; cuáles le faltan y cuáles sobran
  function groupOf(s, kind, want) {
    const has = n => s.channels.map((c, i) => c[kind][n] ? i : -1).filter(i => i >= 0);
    let n = 0, count = 0;
    (kind === 'dca' ? s.dca : s.mg).forEach((_, k) => { const c = has(k).filter(i => want.includes(i)).length; if (c > count) { count = c; n = k; } });
    return { n, count, missing: want.filter(i => !s.channels[i][kind][n]), extra: has(n).filter(i => !want.includes(i)) };
  }
  const BAND = Array.from({ length: HOST }, (_, i) => i), s0 = E.blank();   // los canales de la banda y la mesa de partida
  // Una puerta que no molesta a una voz: apagada, o que apenas atenúa
  const softGate = s => !s.channels[VOX].gate.on || s.channels[VOX].gate.range <= 6;
  const canales = (s, list) => list.map(i => `canal ${i + 1} (${s.channels[i].name})`).join(', ');
  const MAINS = [KICK, SNARE, OH, BASS, GTR, 5, 6, VOX];
  // Los dos aparatos que se repiten en varios casos
  const W_LAYERS = ['Capas', 'Hay 32 canales y 8 faders: los botones Inputs 1-8, 9-16, 17-24 y 25-32 cambian cuáles tienes delante. La banda ocupa los 16 primeros.'];
  const W_LOWCUT = ['Low Cut', 'Filtro que quita lo más grave de un canal, por debajo de la frecuencia que elijas.'];

  const CASES = [
    {
      id: 'bajo', title: 'El bajo no suena', topic: 'El sonido no llega',
      goal: 'Encontrar dónde se pierde el sonido del bajo.',
      who: 'Quien toca el bajo, desde el escenario', says: 'Estoy tocando y el cable está puesto. ¿Por qué no se me oye?',
      story: 'Empieza el ensayo y por los altavoces suena toda la banda menos el bajo. Tú estás en la mesa: te toca encontrar en qué punto del camino se pierde.',
      path: ['Bajo', 'Caja de inyección', 'Canal 4', 'Main', 'Altavoces'],
      words: [
        ['Medidor', 'La barrita que hay junto a cada fader. Si la del canal 4 no se mueve, a la mesa no le llega nada.'],
        ['Caja de inyección (DI)', 'La cajita que conecta el bajo con la mesa. La de este ensayo es «activa»: necesita corriente para funcionar.'],
        ['48V (phantom)', 'Corriente que la mesa manda por el propio cable a los aparatos que la necesitan.']
      ],
      setup: fresh(s => { s.channels[BASS].p48 = false; }),
      allow: [BASS], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['El bajo llega a la mesa', [[s => E.inputPeak(s, BASS) > E.OFF, 'Todavía no llega nada: el medidor del canal 4 no se mueve.']]],
        ['Llega con un volumen normal', [[s => between(E.inputPeak(s, BASS), -24, -6), 'Ya llega, pero con un volumen raro: revisa el Gain del canal 4.']]],
        ['Se oye por los altavoces de la sala', [[s => inRoom(s.channels[BASS]), 'Llega a la mesa, pero no está saliendo por los altavoces.']]]
      ],
      hints: ['Mira el medidor del canal 4. ¿Se mueve? Si no, el problema está antes de la mesa.', 'El cable está bien y el bajo también. ¿Qué más necesita la caja de inyección para funcionar?', 'Pulsa Select en el canal 4 y enciende el botón 48V, arriba, en Preamp.'],
      look: ['sel-ch-3', 'p48'],
      after: ['La caja de inyección necesitaba corriente y la mesa no se la estaba dando: el botón 48V del canal 4 estaba apagado.', 'Sigue el sonido en orden: ¿está tocando?, ¿llega a la mesa (medidor)?, ¿sale de ella? El punto donde se pierde te dice dónde mirar.'],
      lesson: { tema: 'averias', sec: 'metodo', label: 'Averías · Método' }
    },
    {
      id: 'voz-sala', title: 'El público no oye la voz', topic: 'De la mesa a la sala',
      goal: 'Que la voz salga por los altavoces del público.',
      who: 'Una persona del público', says: 'Se oye toda la música, pero a quien canta no.',
      story: 'En la mesa parece que todo está bien: el medidor de la voz se mueve, su fader está subido y no tiene Mute. Aun así, la voz no sale por los altavoces.',
      path: ['Micro de voz', 'Canal 8', 'Main LR Bus', 'Main', 'Altavoces'],
      words: [
        ['Sala', 'Donde está el público. Oye lo que sale por los altavoces grandes.'],
        ['Main', 'La mezcla que va a esos altavoces. Su fader está a la derecha del todo.'],
        ['Main LR Bus', 'Un botón de cada canal: decide si ese canal entra o no en la mezcla de la sala.']
      ],
      setup: fresh(s => { s.channels[VOX].lr = false; }),
      allow: [VOX], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['La voz se oye por los altavoces de la sala', [[s => inRoom(s.channels[VOX]), 'La voz entra en la mesa, pero sigue sin salir por los altavoces.']]]
      ],
      hints: ['La voz llega a la mesa. El fallo está entre su canal y los altavoces.', 'Estar subido no basta: cada canal tiene que estar enviado a la mezcla de la sala.', 'Pulsa Select en el canal 8 y enciende Main LR Bus, arriba a la derecha, en Bus Mixes.'],
      look: ['sel-ch-7', 'lr-btn'],
      after: ['El canal de la voz no estaba enviado al Main, así que daba igual cuánto subieras su fader.', 'Pasa mucho al reutilizar los ajustes de otro día. Antes de una actuación, comprueba que cada canal llegue a la sala.'],
      lesson: { tema: 'averias', sec: 'sintomas', label: 'Averías · Síntomas' }
    },
    {
      id: 'cascos', title: 'En los cascos solo oigo una cosa', topic: 'Lo que oyes tú',
      goal: 'Volver a oír en tus auriculares lo mismo que el público.',
      who: 'Tú, con los auriculares puestos', says: 'Solo oigo un platillo, chis, chis. ¿Dónde está el resto de la banda?',
      story: 'Estás en mitad del ensayo. Desde la sala te confirman que ellos oyen a toda la banda: lo raro pasa solo en tus auriculares. Ese platillo de la batería es el canal «Charles».',
      path: ['Canales', 'Botón Solo', 'Tus auriculares'],
      words: [
        ['Auriculares (cascos)', 'Lo que escuchas tú en la mesa. Nadie más oye lo que suena ahí.'],
        ['Solo', 'Botón que manda un canal, él solo, a tus auriculares para revisarlo. El público no se entera.'],
        ['Clear Solo', 'Botón que quita todos los Solo de golpe. Si está encendido, es que queda alguno puesto.'],
        W_LAYERS
      ],
      setup: fresh(s => { s.channels[HAT].solo = true; }),
      allow: [], keep: 'El público no nota ningún cambio',
      goals: [
        ['En tus auriculares vuelve a sonar toda la banda', [[s => !E.anySolo(s), 'En los auriculares sigue sonando solo una parte.']]]
      ],
      hints: ['Si en la sala suena bien, el problema es solo de lo que escuchas tú.', 'Algún canal se ha quedado puesto para escucharlo aparte, quizá uno que ahora no ves.', 'Mira el botón Clear Solo, encima del fader Main: si está encendido, púlsalo.'],
      look: ['clear-solo'],
      after: ['Alguien dejó puesto el Solo del canal 9, que está en la capa Inputs 9-16 y por eso no se veía.', 'Si Clear Solo está encendido, lo que oyes en los cascos no es lo que oye el público.'],
      lesson: { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' }
    },
    {
      id: 'distorsion', title: 'La voz suena rota', topic: 'Cuánto entra a la mesa',
      goal: 'Quitar la distorsión sin que la voz se quede floja.',
      who: 'Una persona del público', says: 'Cuando canta fuerte suena como un altavoz roto.',
      story: 'Alguien ya intentó arreglarlo bajando el fader de la voz. Ahora suena igual de rota, pero más floja.',
      path: ['Micro de voz', 'Gain (entrada)', 'Canal 8', 'Fader', 'Altavoces'],
      words: [
        ['Gain', 'El primer mando del canal: cuánto se amplifica lo que llega del micro.'],
        ['Recortar (distorsionar)', 'Si entra demasiado, la mesa corta las puntas del sonido y se rompe. El cuadrito rojo del medidor avisa.'],
        ['Fader', 'Cuánto de ese canal mandas a la sala. Actúa después del Gain, así que no arregla lo que ya entra roto.'],
        ['dBFS', 'La escala de los medidores. 0 es el tope; los números negativos están por debajo. Lo cómodo es entre −18 y −12.']
      ],
      setup: fresh(s => { s.channels[VOX].gain = 52; s.channels[VOX].fader = -15; }),
      allow: [VOX], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['La voz deja de sonar rota', [[s => !E.clipping(s, VOX), 'Sigue recortando: la voz se rompe al entrar, antes del fader.']]],
        ['Entra con el volumen correcto (picos entre −18 y −12 dBFS)', [[s => goodGain(s, VOX), s => 'Ya no se rompe, pero la entrada no está en su sitio. ' + gainAdvice(VOX)(s)]]],
        ['Vuelve a oírse bien en la sala (fader cerca de 0 dB)', [[s => between(s.channels[VOX].fader, -6, 6) && inRoom(s.channels[VOX]), 'Ya suena limpia, pero en la sala ha quedado muy floja o muy fuerte: ajusta su fader cerca de 0 dB.']]]
      ],
      hints: ['Mira el medidor del canal 8: se pone rojo en la entrada. El problema está al principio del camino.', 'Lo que entra lo controla el Gain, no el fader.', 'Select en el canal 8, baja el Gain hasta picos de −18 a −12 dBFS y luego sube su fader hasta cerca de 0 dB.'],
      look: ['sel-ch-7', 'gain', 'fader-ch-7'],
      after: ['El Gain estaba tan alto que la voz se rompía nada más entrar. El fader, que va después, solo la hacía sonar rota más flojo.', 'Los volúmenes se ajustan de la entrada a la salida: primero el Gain y luego el fader.'],
      lesson: { tema: 'sonido2', sec: 'preamp', label: 'Sonido 2 · Preamp' }
    },
    {
      id: 'guitarra', title: 'La guitarra tapa a la voz', topic: 'El equilibrio de la mezcla',
      goal: 'Que se entienda la letra sin que la guitarra desaparezca.',
      who: 'Alguien de tu equipo, desde el fondo de la sala', says: 'No se entiende la letra: la guitarra está por encima de todo.',
      story: 'La voz ya está bien ajustada, así que no hay que tocarla. Lo que pasa es que otro instrumento suena mucho más fuerte de lo que debe.',
      path: ['Cada canal', 'Su fader', 'Main', 'Altavoces', 'Público'],
      words: [
        ['Mezcla', 'Lo fuerte que suena cada instrumento comparado con los demás. Se hace con los faders.'],
        ['0 dB', 'La marca de referencia del fader. Un canal por encima de ella está reforzado.']
      ],
      setup: fresh(s => { s.channels[GTR].fader = 9; }),
      allow: [GTR], keep: 'La voz y los demás siguen como estaban',
      goals: [
        ['La guitarra deja de tapar la voz', [[s => s.channels[GTR].fader <= 1, 'La guitarra sigue por encima de la voz.']]],
        ['La guitarra se sigue oyendo', [[s => inRoom(s.channels[GTR]), 'Te has pasado: ahora la guitarra ha desaparecido.']]]
      ],
      hints: ['Antes de subir la voz, piensa si lo que pasa es que sobra otra cosa.', 'Mira los faders: hay uno mucho más arriba que los demás.', 'Baja el fader del canal 5 (Guitarra) hasta un valor entre 0 y −6 dB.'],
      look: ['fader-ch-4'],
      after: ['El fader de la guitarra estaba muy alto.', 'Suele ser mejor bajar lo que sobra que subir lo que falta: si todo va subiendo, al final no queda margen.'],
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' }
    },
    {
      id: 'monitor', title: '«No me oigo»', topic: 'El altavoz de quien canta',
      goal: 'Que quien canta se oiga en el escenario.',
      who: 'Quien canta, desde el escenario', says: 'No me oigo nada por mi monitor.',
      story: 'El público oye bien a la banda, pero quien canta no escucha su propia voz, y así cuesta mucho afinar. Delante de sus pies tiene un altavoz solo para esa persona, con su propia mezcla. Prepárasela: su voz bien clara y un poco de bajo para seguir el ritmo, sin que la tape.',
      path: ['Cada canal', 'Envío', 'Bus 1', 'Monitor', 'Quien canta'],
      words: [
        ['Monitor', 'El altavoz del suelo del escenario que apunta a quien toca o canta, para que se oiga. El público no lo escucha.'],
        ['Bus 1 (Mon voz)', 'La mezcla que suena en ese monitor. Es independiente de la de la sala.'],
        ['Envío', 'Cuánto de cada canal metes en esa mezcla. Puedes poner mucha voz y poco bajo, aunque en la sala sea distinto.'],
        ['Sends on Fader', 'Botón que convierte los faders de la izquierda en esos envíos. Primero hay que elegir el Bus 1 con su Select.']
      ],
      setup: fresh(s => {
        s.sel = { t: 'ch', i: KICK };
        s.buses[0].mute = true;
        s.channels[VOX].sends[0] = -30;
        s.channels[BASS].sends[0] = 0;
        s.channels[KICK].sends[0] = -12;
      }),
      allow: [], keep: 'El público no nota ningún cambio',
      goals: [
        ['El monitor está encendido y suena', [[s => !s.buses[0].mute && s.buses[0].fader > -20, 'Por ese monitor sigue sin salir nada.']]],
        ['Quien canta oye su voz con claridad', [[s => s.channels[VOX].sends[0] >= -10, 'Quien canta sigue oyéndose muy poco.']]],
        ['El bajo se oye, pero claramente por debajo de la voz', [
          [s => s.channels[BASS].sends[0] <= s.channels[VOX].sends[0] - 6, 'Ahora te dice que el bajo le tapa la voz.'],
          [s => s.channels[BASS].sends[0] >= -40, 'Has quitado el bajo del todo, y lo necesita para seguir el ritmo.']
        ]]
      ],
      hints: ['Empieza por el final del camino: ¿el Bus 1 está abierto? Mira su botón Mute, abajo, en «buses».', 'La mezcla del monitor no son los faders de la sala: son los envíos al Bus 1.', 'Quita el Mute del Bus 1, pulsa su Select, enciende Sends on Fader, sube la voz (canal 8) a unos −3 dB y baja el bajo (canal 4) a unos −15 dB.'],
      look: ['sel-bus-0', 'sof', 'fader-ch-7', 'fader-ch-3'],
      after: ['El monitor estaba silenciado (Mute en el Bus 1) y además su mezcla estaba al revés: mucho bajo y casi nada de voz.', 'La mezcla de un monitor se hace para quien lo escucha, preguntándole, y sin mover la de la sala.'],
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' }
    },
    {
      id: 'acople', title: 'Un pitido en el monitor', topic: 'Acoples',
      goal: 'Quitar el silbido del monitor sin que quien canta se quede sin oírse.',
      who: 'Quien canta, desde el escenario', says: '¡Ese pitido! Cada vez que me suben la voz en mi monitor se pone a silbar.',
      story: 'Quien canta tiene su monitor en el suelo, justo delante del micro. Con la voz alta ahí, el micro recoge lo que sale del monitor y lo manda otra vez al monitor: el sonido da vueltas y crece hasta pitar. Tienes que cortarlo, pero sin quitarle el monitor: necesita oírse.',
      path: ['Voz', 'Micro', 'Canal 8', 'Envío', 'Bus 1', 'Monitor', 'Micro (otra vez)'],
      words: [
        ['Acople (realimentación)', 'El sonido del altavoz vuelve a entrar por el micro, se amplifica otra vez y el ciclo crece hasta pitar. Ocurre en una frecuencia concreta.'],
        ['RTA', 'Analizador que dibuja cuánta señal hay en cada frecuencia, de graves a agudos. Un acople sale como una raya mucho más alta que el resto. Está en Meters.'],
        ['Corte estrecho (notch)', 'Un corte de EQ con la Q alta: quita una frecuencia muy concreta sin tocar el resto de la voz.']
      ],
      setup: fresh(s => {
        s.sel = { t: 'bus', i: 0 };
        s.ring = { bus: 0, ch: VOX, k: -35, modes: [{ f: 2800, g: 14, q: 12 }, { f: 1000, g: 8, q: 10 }] };
        s.channels[VOX].sends[0] = -3;
        s.channels[BASS].sends[0] = -15;
      }),
      allow: [VOX], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['El silbido desaparece', [[s => E.ringMargin(s).worst <= -3, ringWhy]]],
        ['Quien canta se sigue oyendo en su monitor', [[s => !s.buses[0].mute && s.buses[0].fader > -20 && s.channels[VOX].sends[0] >= -8,
          'Has dejado el monitor casi sin voz para que no pite, y así quien canta no se oye. Hay que cortar la frecuencia que silba, no el volumen.']]],
        ['La voz sigue sonando natural', [
          [s => inRoom(s.channels[VOX]), 'La voz ya no está saliendo por los altavoces de la sala.'],
          [s => goodGain(s, VOX), s => 'Has quitado el silbido bajando la entrada de la voz, y ahora llega floja a la mesa. ' + gainAdvice(VOX)(s)],
          [s => !dulled(s.channels[VOX]), 'La EQ de la voz le quita cuerpo o brillo en una zona ancha. Para un silbido vale más un corte estrecho (Q alta) justo en su frecuencia.']
        ]]
      ],
      hints: ['Un silbido que crece solo es un acople: el monitor suena, el micro lo recoge y vuelve a entrar. Solo se dispara en una frecuencia concreta.',
        'Con el Bus 1 seleccionado, pulsa Meters y luego RTA: la raya más alta es la frecuencia que silba, y el «Pico» te dice cuál es.',
        'Select en el canal 8 y, en su EQ, elige una banda (High Mid) y ponla en esa frecuencia, con Q de 6 o más y Gain de −8 dB. Si aún queda un eco más grave, baja un poco el envío de la voz al Bus 1 o corta también esa frecuencia.'],
      look: ['sel-bus-0', 'cat-meters', 'meters-rta', 'sel-ch-7', 'eq-view'],
      after: ['Había un acople hacia 2,8 kHz, y otro más flojo hacia 1 kHz: el monitor volvía al micro y se amplificaba. Un corte estrecho en esas frecuencias quita el silbido y deja la voz casi como estaba.',
        'En un montaje se hace antes de abrir puertas: se sube el monitor hasta que asoma el primer pitido y se corta esa frecuencia. Así queda margen para el directo. Acercar el micro y colocar bien el monitor ayuda aún más.'],
      lesson: { tema: 'montaje', sec: 'acoples', label: 'Montaje · Acoples' }
    },
    {
      id: 'bombo', title: 'El bombo suena a cartón', topic: 'Limpiar un micro',
      goal: 'Un bombo con pegada y sin otros tambores colándose.',
      who: 'Quien toca la batería', says: 'Mi bombo suena a cartón, no tiene golpe. Y por su micro se cuela la caja.',
      story: 'El bombo es el tambor grande que se toca con el pie, y tiene que sonar grave y contundente. A su lado está la caja, otro tambor: su sonido entra también por el micro del bombo y lo ensucia todo.',
      path: ['Bombo', 'Micro', 'Low Cut', 'Puerta (Gate)', 'Altavoces'],
      words: [
        ['Graves', 'Los sonidos más bajos: los que notas en el pecho.'],
        W_LOWCUT,
        ['Puerta (Gate)', 'Cierra el micro cuando lo que llega es flojo y lo abre con los golpes fuertes.'],
        ['Threshold', 'El umbral de la puerta: por encima, se abre; por debajo, se cierra.']
      ],
      setup: fresh(s => { s.channels[KICK].lowcut = { on: true, f: 160 }; }),
      allow: [KICK], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['El bombo recupera sus graves', [[s => !s.channels[KICK].lowcut.on || s.channels[KICK].lowcut.f <= 40, 'Sigue sin pegada: algo le está quitando los graves.']]],
        ['Entre golpe y golpe no se cuela la caja', [
          [s => s.channels[KICK].gate.on, 'Entre golpe y golpe se sigue colando la caja.'],
          [s => !gateProblem(s), gateProblem]
        ]],
        ['El bombo se oye en la sala', [[s => inRoom(s.channels[KICK]), 'El bombo ya no está saliendo por los altavoces.']]]
      ],
      hints: ['Son dos problemas distintos: uno de tono (le faltan graves) y otro de ruido entre golpes.', 'En el canal 1 hay un filtro puesto que sobra, y una herramienta apagada que sirve para cerrar el micro.', 'Select en el canal 1, apaga Low Cut, enciende Gate y deja su Threshold entre −30 y −22 dB.'],
      look: ['sel-ch-0', 'lowcut-btn', 'gate-btn', 'gate-thr'],
      after: ['Un Low Cut a 160 Hz le estaba quitando los graves al bombo, y la puerta estaba apagada.', 'Antes de reforzar graves para «dar cuerpo», comprueba que no haya nada quitándolos.'],
      lesson: { tema: 'sonido2', sec: 'gate', label: 'Sonido 2 · Puerta de ruido' }
    },
    {
      id: 'barro', title: 'No se entiende lo que canta', topic: 'El tono de la voz',
      goal: 'Una voz clara, en la que se entiendan las palabras.',
      who: 'Una persona del público', says: 'Suena como si cantara metiendo la cabeza en una caja.',
      story: 'La voz se oye de sobra: el problema no es el volumen, es el tono. Suena gorda y turbia, y las palabras se emborronan.',
      path: ['Micro de voz', 'Low Cut', 'Ecualizador', 'Canal 8', 'Altavoces'],
      words: [
        ['Graves y agudos', 'Los sonidos bajos y los altos. Lo que hace que se entiendan las palabras está arriba, en los agudos.'],
        ['Ecualizador (EQ)', 'Sube o baja una zona concreta de graves o agudos. La curva de la pantalla enseña qué está haciendo.'],
        W_LOWCUT
      ],
      setup: fresh(s => {
        const b = s.channels[VOX].eq.bands;
        b[0].g = 6;
        Object.assign(b[1], { f: 280, g: 10, q: .7 });
      }),
      allow: [VOX], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['Desaparece el retumbe de abajo (Low Cut)', [[s => s.channels[VOX].lowcut.on && between(s.channels[VOX].lowcut.f, 80, 180), 'Todavía queda retumbe por debajo de la voz.']]],
        ['Deja de sonar a caja (ecualizador)', [[s => { const e = s.channels[VOX].eq; return !e.on || (e.bands[1].g <= 1 && e.bands[0].g <= 1); }, 'Sigue sonando turbia: algo está reforzando los graves.']]],
        ['La voz se oye en la sala', [[s => inRoom(s.channels[VOX]), 'La voz ya no está saliendo por los altavoces.']]]
      ],
      hints: ['Selecciona la voz y abre la curva del ecualizador (View, en Equalizer). ¿Ves alguna montaña?', 'Hay demasiado en la zona grave. Además, por debajo de unos 100 Hz la voz no aporta nada.', 'Enciende Low Cut entre 100 y 150 Hz y baja a 0 dB (o menos) las bandas Low y Low Mid.'],
      look: ['sel-ch-7', 'eq-view', 'lowcut-btn'],
      after: ['El ecualizador estaba reforzando mucho los graves de la voz y el Low Cut estaba apagado.', 'Con las voces casi siempre se arregla antes quitando que añadiendo.'],
      lesson: { tema: 'sonido2', sec: 'eq', label: 'Sonido 2 · EQ' }
    },
    {
      id: 'saltos', title: 'La voz pega saltos', topic: 'Volumen que sube y baja',
      goal: 'Que lo muy fuerte se controle solo.',
      who: 'Alguien de tu equipo, desde la sala', says: 'En las estrofas casi no se oye y en el estribillo te deja sin oídos.',
      story: 'Quien canta cambia muchísimo de volumen. No puedes pasarte la canción subiendo y bajando el fader: hace falta una herramienta que lo haga sola.',
      path: ['Micro de voz', 'Compresor', 'Canal 8', 'Altavoces'],
      words: [
        ['Compresor', 'Baja automáticamente lo que pasa de cierto volumen, y deja igual lo demás.'],
        ['Threshold', 'El volumen a partir del cual empieza a actuar.'],
        ['Ratio', 'Cuánto frena. Con 3:1, de cada 3 dB que se pasan del umbral solo sale 1.'],
        ['Make-up (Gain del compresor)', 'Volumen que se devuelve después, porque al comprimir se pierde un poco.']
      ],
      setup: fresh(s => { Object.assign(s.channels[VOX].dyn, { thr: 0, ratio: 1.3 }); }),
      allow: [VOX], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['El compresor está actuando sobre la voz', [
          [s => s.channels[VOX].dyn.on, 'Los saltos de volumen siguen ahí.'],
          [s => between(s.channels[VOX].dyn.thr, -34, -14), 'El Threshold no está donde toca: el compresor no llega a actuar, o actúa todo el rato.']
        ]],
        ['Frena los picos sin aplastar la voz', [
          [s => between(s.channels[VOX].dyn.ratio, 2, 8), 'Con ese Ratio frena demasiado poco o demasiado para una voz.'],
          [s => s.channels[VOX].dyn.makeup <= 9, 'Demasiado make-up: has subido también el ruido y es fácil que acople (que pite).']
        ]],
        ['La voz se oye en la sala', [[s => inRoom(s.channels[VOX]), 'La voz ya no está saliendo por los altavoces.']]]
      ],
      hints: ['Hay una herramienta que baja sola lo que se pasa. Está en Dynamics.', 'Encender no basta: el Threshold tiene que quedar por debajo de los momentos fuertes. Mira en la pantalla cuánto reduce.', 'Select en el canal 8, enciende Compressor, pon el Threshold entre −30 y −18 dB y el Ratio en 3:1 o 4:1.'],
      look: ['sel-ch-7', 'comp-btn', 'comp-thr', 'dyn-view'],
      after: ['Faltaba un compresor: ahora los momentos fuertes se frenan solos.', 'Ayuda mucho, pero no sustituye a usar bien el micro: acercarse y alejarse también controla el volumen.'],
      lesson: { tema: 'sonido2', sec: 'compresion', label: 'Sonido 2 · Compresión' }
    },
    {
      id: 'presentacion', title: 'Sale quien presenta', topic: 'Un cambio en directo',
      goal: 'Callar a la banda y abrir el micro de presentación.',
      who: 'Desde la organización', says: '¡Sale ya quien presenta! Que se le oiga, y que no se cuele nada de la banda.',
      story: 'La banda acaba de terminar la canción, pero sus micros siguen abiertos: cualquier golpe o comentario saldría por los altavoces. Quien presenta habla por el micro del canal 15.',
      path: ['Micro de presentación', 'Canal 15', 'Main', 'Altavoces'],
      words: [
        ['Micro abierto', 'Un micro que ahora mismo está saliendo por los altavoces.'],
        ['Mute', 'Calla un canal sin mover su fader, para recuperarlo igual después.'],
        ['Main', 'La mezcla de la sala. Si la cierras, tampoco se oirá a quien presenta.'],
        W_LAYERS
      ],
      setup: fresh(),
      allow: null,
      goals: [
        ['Ningún micro de la banda está abierto (canales 1 a 14)', [[s => s.channels.slice(0, HOST).every((c, i) => E.muted(s, i) || E.effFader(s, i) <= -60 || !c.lr), 'Todavía hay micros de la banda abiertos.']]],
        ['La sala sigue encendida', [[s => !s.main.mute && s.main.fader > -20, 'Has cerrado la sala entera: así tampoco se oye a quien presenta.']]],
        ['A quien presenta se le oye', [[s => between(E.effFader(s, HOST), -8, 8) && !E.muted(s, HOST) && s.channels[HOST].lr, 'A quien presenta todavía no se le oye como debe: mira el canal 15.']]]
      ],
      hints: ['No todos los canales están en los ocho faders que ves: hay que mirar las dos capas.', 'Hay que callar los canales 1 a 14, uno a uno, sin tocar el Main.', 'Mute en los canales 1 a 8, pasa a Inputs 9-16, Mute del 9 al 14 y sube el fader del canal 15 a 0 dB.'],
      look: ['layer-in-1', 'fader-ch-14'],
      after: ['Había que callar los catorce canales de la banda y subir el de presentación, que estaba abajo y en la segunda capa.', 'Aquí también valía meter los catorce canales en un Mute Group y pulsarlo: en la mesa real es lo habitual. Y tener guardada una escena de presentación ahorra carreras.'],
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' }
    },
    {
      id: 'dca', title: 'Bajar la batería de un golpe', topic: 'Grupos',
      goal: 'Mover toda la batería con un solo fader, sin tocar el fader de cada canal.',
      who: 'Quien dirige el concierto', says: 'En la balada la batería tiene que bajar un poco, toda a la vez y sin que se descuadre.',
      story: 'La batería entra por seis canales: bombo, caja, aéreo, charles y dos toms. Bajarla tocando seis faders es lento y descuadra el equilibrio entre ellos. Con un DCA se baja de una vez y, al terminar, los seis faders siguen donde estaban.',
      path: ['Seis canales de batería', 'DCA', 'Fader de cada canal', 'Main', 'Altavoces'],
      words: [
        ['DCA', 'Fader que mueve a la vez a todos los canales que tiene asignados. Se suma al fader de cada canal, y su Mute los calla.'],
        ['Asignar', 'Meter un canal en un grupo. Se hace en el Home de cada canal, en las filas DCA y Mute.'],
        W_LAYERS
      ],
      setup: fresh(),
      allow: DRUMS, keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['Los seis canales de la batería están en un mismo DCA', [[s => groupOf(s, 'dca', DRUMS).missing.length === 0, s => {
          const g = groupOf(s, 'dca', DRUMS);
          return g.count ? `El DCA ${g.n + 1} todavía no tiene: ${canales(s, g.missing)}. Se asignan canal a canal, en Home, fila DCA.`
            : 'Ningún canal de la batería está todavía en un DCA. Se asignan canal a canal, en Home, fila DCA.';
        }]]],
        ['Solo la batería está en ese DCA', [[s => groupOf(s, 'dca', DRUMS).extra.length === 0, s => `En ese DCA hay canales que no son de la batería: ${canales(s, groupOf(s, 'dca', DRUMS).extra)}.`]]],
        ['La batería baja unos 10 dB de una vez', [
          [s => !s.dca[groupOf(s, 'dca', DRUMS).n].mute, 'No se trata de callarla: quita el Mute del DCA.'],
          [s => between(s.dca[groupOf(s, 'dca', DRUMS).n].fader, -16, -6), s => s.dca[groupOf(s, 'dca', DRUMS).n].fader > -6
            ? 'El DCA apenas baja la batería: llévalo hacia −10 dB.' : 'Has bajado la batería demasiado: se pedía bajarla unos 10 dB, no quitarla.']
        ]],
        ['El equilibrio entre los canales de la batería no se ha tocado', [[s => DRUMS.every(i => Math.abs(s.channels[i].fader - E.blank().channels[i].fader) <= 1),
          s => `Has movido el fader de ${canales(s, DRUMS.filter(i => Math.abs(s.channels[i].fader - E.blank().channels[i].fader) > 1))}: de eso se encarga el DCA. Devuélvelo a como estaba.`]]]
      ],
      hints: ['Un DCA es un fader que manda sobre varios canales. Hay que meter los seis de la batería en el mismo DCA y bajar solo ese.',
        'Select en un canal de la batería y, en su Home, pulsa 1 en la fila DCA. Repite con bombo, caja y aéreo; el charles y los toms están en Inputs 9-16.',
        'Con los seis dentro, pulsa la capa DCA 1-8 y baja el fader del DCA 1 a unos −10 dB. No toques los faders de cada canal.'],
      look: ['grp-dca-0', 'layer-grp-dca', 'fader-dca-0'],
      after: ['Con un solo fader ha bajado la batería entera y el equilibrio entre sus canales sigue igual: el fader del DCA se suma al de cada uno.',
        'En un directo los DCA se preparan antes de abrir puertas: batería, coros, metales… Así, durante el concierto, se mueven grupos en vez de canales sueltos.'],
      lesson: { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' }
    },
    {
      id: 'mutegrp', title: 'Callar las voces entre actuaciones', topic: 'Grupos',
      goal: 'Preparar un botón que calle todos los micros de voz, y usarlo.',
      who: 'Quien coordina el escenario', says: 'Entre una actuación y otra se cuelan voces por los micros. ¿Puedes callarlos todos con un solo botón?',
      story: 'La banda hace una pausa y quienes cantan se quedan hablando delante de los micros: la voz y los dos coros. Callarlos uno a uno es lento y siempre se olvida alguno. Un Mute Group los calla juntos, sin tocar el Mute de cada canal.',
      path: ['Voz, Coro 1 y Coro 2', 'Mute Group', 'Mute del canal', 'Main'],
      words: [
        ['Mute Group', 'Botón que calla a la vez a todos los canales que tiene asignados. Cada canal conserva su propio Mute y su fader.'],
        ['Asignar', 'Meter un canal en un grupo. Se hace en el Home de cada canal, en las filas DCA y Mute.'],
        W_LAYERS
      ],
      setup: fresh(),
      allow: VOICES, keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['La voz y los dos coros están en un mismo Mute Group', [[s => groupOf(s, 'mg', VOICES).missing.length === 0, s => {
          const g = groupOf(s, 'mg', VOICES);
          return g.count ? `El Mute Group ${g.n + 1} todavía no tiene: ${canales(s, g.missing)}. Se asignan en Home, fila Mute.`
            : 'Ningún micro de voz está todavía en un Mute Group. Se asignan canal a canal, en Home, fila Mute.';
        }]]],
        ['Solo ellos están en ese grupo', [[s => groupOf(s, 'mg', VOICES).extra.length === 0, s => `En ese grupo hay canales que no son de voz: ${canales(s, groupOf(s, 'mg', VOICES).extra)}.`]]],
        ['El grupo está activado: las voces quedan calladas', [
          [s => s.mg[groupOf(s, 'mg', VOICES).n].on, 'El grupo está preparado, pero las voces siguen abiertas: pulsa su botón en Mute Grp.'],
          [s => VOICES.every(i => !s.channels[i].mute), 'Has callado con el Mute de cada canal: tiene que hacerlo el grupo, para que se pueda devolver con un solo botón.']
        ]]
      ],
      hints: ['Un Mute Group calla a la vez a todos los canales que tiene dentro. Primero hay que meter ahí las voces y luego pulsar su botón.',
        'Select en la voz (canal 8) y, en Home, pulsa 1 en la fila Mute. Los coros son los canales 12 y 13, en Inputs 9-16.',
        'Con los tres dentro, pulsa Mute Grp, a la derecha de la pantalla, y después MUTE GROUP 1. No pulses el Mute de cada canal.'],
      look: ['grp-mg-0', 'cat-mute', 'mg-on-0'],
      after: ['Las tres voces se han callado con un solo botón, y el Mute y el fader de cada canal siguen como estaban: al pulsarlo otra vez, todo vuelve.',
        'Es lo habitual entre actuaciones: un Mute Group para las voces y otro para los instrumentos. Así no se queda ningún micro abierto.'],
      lesson: { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' }
    },
    {
      id: 'callado', title: 'No suena nadie', topic: 'Más allá del canal',
      goal: 'Que vuelva a sonar la banda, con cada canal como estaba.',
      who: 'Alguien de tu equipo, a tu lado', says: 'La banda está tocando y no suena nadie. Pulso el Mute de los canales y no vuelven.',
      story: 'Los medidores se mueven, así que a la mesa le llega todo. El Main está abierto. Y aun así, silencio: algo calla a toda la banda a la vez, y no es el Mute de cada canal.',
      path: ['Canales 1 a 14', 'Mute del canal', 'Mute Group', 'Main', 'Altavoces'],
      words: [
        ['Mute Group', 'Botón que calla a la vez a todos los canales que tiene asignados. Cada canal conserva su propio Mute y su fader.'],
        ['Mute', 'Calla un canal. En la mesa se enciende también cuando lo que lo calla es un grupo.']
      ],
      setup: fresh(s => { for (let i = 0; i < HOST; i++) s.channels[i].mg[0] = true; Object.assign(s.mg[0], { on: true, name: 'Banda' }); }),
      allow: BAND, keep: 'El Main y los micros que no se usan siguen como estaban',
      goals: [
        ['Vuelve a sonar toda la banda (canales 1 a 14)', [[s => BAND.every(i => !E.muted(s, i)), s => {
          const off = BAND.filter(i => E.muted(s, i));
          return s.mg.some(g => g.on) ? 'Siguen callados. Mira qué más puede callar a un canal, aparte de su Mute.' : `Todavía está callado: ${canales(s, off.slice(0, 3))}. ¿Tiene puesto su Mute?`;
        }]]],
        ['Cada canal suena con su volumen de antes', [[s => BAND.every(i => Math.abs(E.effFader(s, i) - s0.channels[i].fader) <= 3), 'Suenan, pero has movido algún fader por el camino, y ese no era el problema.']]]
      ],
      hints: ['Si callan todos a la vez, busca algo que mande sobre todos a la vez.', 'Abre el Home de cualquier canal: en la fila Mute se ve si está en un grupo.', 'Pulsa Mute Grp, a la derecha de la pantalla, y apaga MUTE GROUP 1. Si has puesto el Mute de algún canal, quítalo.'],
      look: ['cat-mute', 'mg-on-0'],
      after: ['Un Mute Group con los catorce canales se había quedado encendido. Pulsar el Mute de cada canal no lo quita: al contrario, añade otro.', 'Cuando algo no suena, revisa en orden: su Mute, los grupos a los que pertenece, su envío a la sala y el Main.'],
      lesson: { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' }
    },
    {
      id: 'lado', title: 'Solo se oye por un lado', topic: 'Pan y público',
      goal: 'Que la guitarra se oiga en toda la sala.',
      who: 'Una persona del público, a la derecha de la sala', says: 'Desde aquí la guitarra no se oye. Y a quienes están al otro lado les suena de sobra.',
      story: 'La sala tiene un altavoz a cada lado. Quien está pegado a uno casi no oye el otro, así que lo que sale solo por la izquierda se pierde para media sala.',
      path: ['Guitarra', 'Canal 5', 'Pan', 'Main (izquierda y derecha)', 'Dos altavoces'],
      words: [
        ['Pan', 'Reparte un canal entre los altavoces izquierdo y derecho. En el centro sale por los dos igual.'],
        ['Fader', 'Cuánto de ese canal mandas a la sala, sin cambiar por qué lado sale.']
      ],
      setup: fresh(s => { s.channels[GTR].pan = -100; }),
      allow: [GTR], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['La guitarra sale por los dos altavoces', [[s => Math.abs(s.channels[GTR].pan) <= 50, s => `La guitarra sigue saliendo casi solo por el altavoz ${s.channels[GTR].pan < 0 ? 'izquierdo' : 'derecho'}: a media sala no le llega.`]]],
        ['Suena con el volumen que tenía', [[s => inRoom(s.channels[GTR]) && between(s.channels[GTR].fader, -7, 4), 'Ya se reparte, pero su volumen ha cambiado: devuelve el fader cerca de donde estaba (−1 dB).']]]
      ],
      hints: ['Subir el volumen no ayuda: a un lado le sobraría y al otro le seguiría faltando.', 'Hay un mando que decide por qué altavoz sale cada canal. Está en Bus Mixes.', 'Select en el canal 5 y lleva Pan / Bal cerca del centro: hasta 50 por cualquiera de los dos lados vale.'],
      look: ['sel-ch-4', 'pan'],
      after: ['El Pan de la guitarra estaba en el extremo izquierdo. Quien estaba a la derecha no podía oírla.', 'En directo se abre el estéreo con prudencia: en unos auriculares todo el mundo está en el centro, pero en una sala casi nadie.'],
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' }
    },
    {
      id: 'delgada', title: 'La voz suena a teléfono', topic: 'El tono de la voz',
      goal: 'Devolverle el cuerpo a la voz sin tocar su volumen.',
      who: 'Quien canta, tras oírse en una grabación', says: 'Mi voz suena como por teléfono. ¿Dónde está lo grave?',
      story: 'La voz llega bien y con buen volumen, pero suena fina y lejana. La primera idea suele ser subirla. Antes, mira qué le está haciendo su propio canal.',
      path: ['Micro de voz', 'Low Cut', 'Ecualizador', 'Canal 8', 'Altavoces'],
      words: [
        W_LOWCUT,
        ['Ecualizador (EQ)', 'Sube o baja una zona concreta de graves o agudos. La curva de la pantalla enseña qué está haciendo.'],
        ['Cuerpo', 'La parte grave de una voz, más o menos entre 100 y 300 Hz. Si falta, suena fina.']
      ],
      setup: fresh(s => {
        const c = s.channels[VOX];
        c.lowcut = { on: true, f: 400 };
        Object.assign(c.eq.bands[1], { f: 300, g: -12, q: .6 });
      }),
      allow: [VOX], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['El Low Cut deja pasar el cuerpo de la voz', [[s => !s.channels[VOX].lowcut.on || s.channels[VOX].lowcut.f <= 150, s => `El Low Cut está en ${E.hz(s.channels[VOX].lowcut.f)}: quita mucho más que el retumbe.`]]],
        ['El ecualizador no le quita ni le añade de más', [
          [s => E.eqDb({ ...s.channels[VOX], lowcut: { on: false } }, 300) >= -4, 'Sigue hundida hacia 300 Hz: mira la curva del ecualizador.'],
          [s => E.eqDb({ ...s.channels[VOX], lowcut: { on: false } }, 300) <= 5, 'Ahora sobra: con tanto refuerzo en los graves suena turbia.']
        ]],
        ['La voz suena en la sala con el volumen de antes', [[s => inRoom(s.channels[VOX]) && between(s.channels[VOX].fader, -4, 4), 'El tono ya está, pero el fader de la voz se ha movido: no hacía falta.']]]
      ],
      hints: ['No le falta volumen: le falta una parte del sonido. Busca quién se la quita.', 'Hay dos culpables en su canal: un filtro que empieza demasiado arriba y un hueco en la curva del ecualizador.', 'Select en el canal 8. Baja la frecuencia del Low Cut a unos 100 Hz y sube a 0 dB el Gain de la banda Low Mid.'],
      look: ['sel-ch-7', 'lowcut-freq', 'eq-view'],
      after: ['El Low Cut estaba en 400 Hz y además el ecualizador hundía los 300 Hz. Entre los dos se llevaban el cuerpo de la voz.', 'Cuando un canal suena raro, revísalo de principio a fin antes de subir el fader: quizá solo hay que deshacer algo.'],
      lesson: { tema: 'sonido2', sec: 'eq', label: 'Sonido 2 · EQ' }
    },
    {
      id: 'cortada', title: 'Se come las palabras', topic: 'Cuando la puerta sobra',
      goal: 'Que las frases de la voz lleguen enteras.',
      who: 'Una persona del público', says: 'Se come el principio de las frases. Y cuando canta flojito, desaparece.',
      story: 'Alguien quiso limpiar el micro de la voz con una puerta de ruido. En un bombo funciona muy bien, pero una voz tiene sílabas suaves, y la puerta no sabe distinguirlas del ruido.',
      path: ['Micro de voz', 'Puerta (Gate)', 'Canal 8', 'Altavoces'],
      words: [
        ['Puerta (Gate)', 'Cierra el micro cuando lo que llega es flojo y lo abre cuando pasa del umbral.'],
        ['Threshold', 'El umbral: por debajo, la puerta se cierra.'],
        ['Attack', 'Lo que tarda en abrirse. Si es lento, se pierde el principio de cada palabra.']
      ],
      setup: fresh(s => { Object.assign(s.channels[VOX].gate, { on: true, thr: -18, range: 60, att: 100, hold: 10, rel: 60 }); }),
      allow: [VOX], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['Las sílabas suaves también pasan', [[s => softGate(s) || s.channels[VOX].gate.thr <= E.inputPeak(s, VOX) - 24, 'La puerta sigue cerrándose con las sílabas suaves: su Threshold está demasiado cerca del volumen de la voz.']]],
        ['Las frases empiezan enteras', [[s => softGate(s) || s.channels[VOX].gate.att <= 20, 'La puerta tarda tanto en abrirse (Attack) que se pierde el principio de cada frase.']]],
        ['La voz entra bien y se oye en la sala', [
          [s => goodGain(s, VOX), s => 'Has cambiado la entrada de la voz, y no era el problema. ' + gainAdvice(VOX)(s)],
          [s => inRoom(s.channels[VOX]), 'La voz ya no está saliendo por los altavoces.']
        ]]
      ],
      hints: ['Algo abre y cierra el micro de la voz. Mira su piloto G mientras canta.', '¿De verdad hace falta una puerta en esta voz? Si la quitas, ¿molesta algo?', 'Select en el canal 8 y apaga Gate. Si prefieres dejarla, baja su Threshold a −40 dB o menos y su Attack por debajo de 20 ms.'],
      look: ['sel-ch-7', 'gate-btn', 'gate-thr'],
      after: ['La puerta tenía el umbral casi a la altura de la voz y tardaba mucho en abrirse, así que recortaba palabras.', 'En una voz principal casi nunca se pone puerta: se nota más lo que corta que lo que limpia. Mejor bajar el fader cuando no canta.'],
      lesson: { tema: 'sonido2', sec: 'gate', label: 'Sonido 2 · Puerta de ruido' }
    },
    {
      id: 'cadacual', title: 'Cada cual, su mezcla', topic: 'Dos monitores a la vez',
      goal: 'Dejar dos monitores con lo que pide cada persona.',
      who: 'Desde el escenario, quien toca el bajo y quien canta', says: 'En el monitor del bajo quiero oír el bombo. En el de la voz, solo la voz.',
      story: 'Ahora mismo es justo al revés: por el monitor de la voz sale el bombo y por el del bajo, la voz. Son dos mezclas distintas y ninguna es la de la sala.',
      path: ['Cada canal', 'Un envío para cada bus', 'Bus 1 y Bus 2', 'Dos monitores'],
      words: [
        ['Envío', 'Cuánto de cada canal metes en una mezcla. Cada canal tiene uno para cada bus.'],
        ['Sends on Fader', 'Botón que convierte los faders en envíos al bus que tengas seleccionado.']
      ],
      setup: fresh(s => { s.channels[KICK].sends[0] = -3; s.channels[VOX].sends[1] = -3; }),
      allow: [], keep: 'El público no nota ningún cambio',
      goals: [
        ['Por el monitor del bajo (Bus 2) se oye el bombo', [
          [s => !s.buses[1].mute && s.buses[1].fader > -20, 'El Bus 2 está cerrado: por ese monitor no sale nada.'],
          [s => s.channels[KICK].sends[1] >= -10, 'Quien toca el bajo sigue sin oír el bombo.']
        ]],
        ['En ese monitor, la voz no lo tapa', [[s => s.channels[VOX].sends[1] <= s.channels[KICK].sends[1] - 6, 'En el monitor del bajo la voz sigue sonando tanto como el bombo.']]],
        ['Por el monitor de la voz (Bus 1) se oye la voz', [
          [s => !s.buses[0].mute && s.buses[0].fader > -20, 'El Bus 1 está cerrado: por ese monitor no sale nada.'],
          [s => s.channels[VOX].sends[0] >= -10, 'Quien canta sigue sin oírse.']
        ]],
        ['En ese monitor no hay nada más', [[s => s.channels.every((c, i) => i === VOX || c.sends[0] <= -40), s => `Por el monitor de la voz también sale: ${canales(s, s.channels.map((c, i) => i !== VOX && c.sends[0] > -40 ? i : -1).filter(i => i >= 0))}.`]]]
      ],
      hints: ['Son dos buses: hay que hacer primero una mezcla y luego la otra.', 'Con un bus seleccionado y Sends on Fader encendido, los faders son lo que cada canal manda a ese bus.', 'Select en el Bus 2 y Sends on Fader: bombo (canal 1) a −3 dB y voz (canal 8) abajo. Después, Select en el Bus 1: voz a −3 dB y bombo abajo del todo.'],
      look: ['sel-bus-1', 'sof', 'sel-bus-0'],
      after: ['Los envíos estaban cambiados. Cada bus tiene su propia mezcla, así que arreglar uno no arregla el otro.', 'Antes de mover nada, repite en voz alta lo que ha pedido cada persona y a qué bus corresponde: la mayoría de los líos de monitores empiezan ahí.'],
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' }
    },
    {
      id: 'toma', title: 'El micro está en otra toma', topic: 'El sonido no llega',
      goal: 'Que la voz vuelva a entrar por su canal, con todo lo que ya tenía ajustado.',
      who: 'Quien monta el escenario, por el intercomunicador', says: 'Se ha roto el conector 8 de la mesa. He pasado la voz a la toma 3 de la caja de escenario.',
      story: 'El canal 8 está bien, pero sigue esperando la voz por el conector roto. Ahí están ya su EQ, su compresor y su mezcla de monitor: rehacerlo todo en otro canal llevaría un rato.',
      path: ['Micro de voz', 'Toma 3 de la caja', 'Ruteo', 'Canal 8', 'Altavoces'],
      words: [
        ['Toma', 'Cada uno de los conectores donde se enchufa un micro.'],
        ['Caja de escenario', 'Una caja con conectores que se pone junto a la banda y manda todo a la mesa por un solo cable.'],
        ['Ruteo (Routing)', 'Lo que dice qué entrada llega a cada canal.']
      ],
      setup: fresh(s => {
        Object.assign(s.inputs[18], s.inputs[VOX]);
        s.inputs[VOX] = { name: 'Rota', src: 'libre', feed: 'gen' };
        const c = s.channels[VOX];
        c.lowcut.on = c.dyn.on = true;
        c.sends[0] = -3;
      }),
      allow: [VOX], keep: 'Los demás canales siguen como estaban',
      goals: [
        ['La voz llega a su canal, el 8', [[s => s.channels[VOX].in === 18, s => s.channels[VOX].in === VOX ? 'El canal 8 sigue conectado a la entrada rota: su medidor no se mueve.' : 'Al canal 8 ya le llega otra entrada, pero no es la de la voz.'],
          [s => E.inputPeak(s, VOX) > E.OFF, 'El canal 8 no recibe señal.']]],
        ['El público la oye como antes', [[s => between(E.inputPeak(s, VOX), -24, -6), 'Ya llega, pero con un volumen raro: revisa el Gain del canal 8.'], [s => inRoom(s.channels[VOX]) && between(s.channels[VOX].fader, -8, 6), 'La voz llega a la mesa, pero no se oye bien en la sala: mira su Mute, su fader y su envío.']]],
        ['Quien canta se sigue oyendo en su monitor', [[s => s.channels[VOX].sends[0] >= -10, 'Has perdido el envío de la voz a su monitor (Bus 1).']]]
      ],
      hints: ['El micro funciona y el canal también. Falla lo que los une.', 'En la mesa, la pantalla Routing dice qué entrada recibe cada canal.', 'Pulsa Routing y, en la fila del canal 8, elige Caja 3.'],
      look: ['cat-routing', 'patch-ch-7'],
      after: ['El canal 8 escuchaba un conector roto. Al darle la entrada nueva, la voz ha vuelto con su EQ, su compresor y su monitor.', 'Canal y conector son cosas distintas: si cambia el cable, se cambia el ruteo y la mezcla no se toca.'],
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' }
    },
    {
      id: 'cueva', title: 'Parece que canta en una cueva', topic: 'Efectos',
      goal: 'Que la letra se entienda y la voz conserve algo de espacio.',
      who: 'Una persona del público', says: 'Parece que canta dentro de una cueva. No entiendo ni una palabra.',
      story: 'La voz entra bien y su canal está bien ajustado. Lo que sobra viene de una reverb que alguien puso para una balada y se quedó así.',
      path: ['Canal 8', 'Envío al bus 13', 'Efecto FX 1', 'Retorno', 'Main y altavoces'],
      words: [
        ['Reverb', 'La cola que deja un sonido en un sitio cerrado. La mesa la fabrica con un efecto.'],
        ['Decay', 'Los segundos que tarda en apagarse esa cola.'],
        ['Retorno', 'El fader por el que un efecto vuelve a la sala. Está en la capa FX Returns.']
      ],
      setup: fresh(s => { s.channels[VOX].sends[E.FXBUS] = 0; s.fx[0].fader = 6; s.fx[0].decay = 5; }),
      allow: [VOX], keep: 'El resto de la banda sigue como estaba',
      goals: [
        ['La voz se oye por delante de su reverb', [[s => E.wet(s, VOX, 0) <= -6, 'La reverb sigue sonando tan fuerte como la voz, o más.'], [s => inRoom(s.channels[VOX]) && E.effFader(s, VOX) > -8, 'Ahora lo que falta es la voz: su canal está demasiado bajo.']]],
        ['Cada frase se apaga antes de la siguiente', [[s => s.fx[0].decay <= 2.5 || E.wet(s, VOX, 0) <= E.OFF, 'La cola todavía dura tanto que una frase tapa a la siguiente: mira Decay, en Effects.']]],
        ['La voz conserva algo de espacio', [[s => E.wet(s, VOX, 0) >= -30, 'Has quitado la reverb del todo y la voz se ha quedado seca. Deja un poco.']]]
      ],
      hints: ['El problema no está en el canal de la voz, sino en algo que se le añade después.', 'La reverb es el efecto FX 1. Tiene un retorno en la capa FX Returns y sus ajustes en Effects.', 'Baja el retorno FX 1 a unos −10 dB y, en Effects, deja Decay entre 1 y 2 segundos.'],
      look: ['layer-in-fx', 'fader-fx-0', 'cat-effects', 'enc-fx-decay|cat-effects'],
      after: ['Había dos cosas a la vez: demasiada reverb y una cola de 5 segundos, que juntaba unas palabras con otras.', 'Los efectos se revisan en cada canción: lo que va bien en una balada emborrona un tema rápido.'],
      lesson: { tema: 'sonido1', sec: 'rt60', label: 'Sonido 1 · Tiempo de reverberación' }
    },
    {
      id: 'vestibulo', title: 'En el vestíbulo no se oye', topic: 'Otras zonas',
      goal: 'Que la mezcla de la sala llegue también al vestíbulo.',
      who: 'Quien atiende la puerta', says: 'Aquí fuera no sale nada por los altavoces y la gente cree que no hemos empezado.',
      story: 'Los altavoces del vestíbulo están encendidos y cuelgan de la matriz 2. En la sala todo suena bien, así que allí no puede cambiar nada.',
      path: ['Canales', 'Main', 'Envío a la matriz 2', 'Fader de la matriz 2', 'Altavoces del vestíbulo'],
      words: [
        ['Matriz', 'Una mezcla de mezclas: recibe el Main o los buses y los manda a otro sitio.'],
        ['Main', 'La mezcla que va a los altavoces del público. Desde su página Sends se manda a las matrices.']
      ],
      setup: fresh(s => { s.sel = { t: 'ch', i: VOX }; s.mtx[1].name = 'Vestíbulo'; s.layerR = 'mtx'; }),
      allow: [], keep: 'La sala sigue como estaba',
      goals: [
        ['La mezcla llega a la matriz del vestíbulo', [[s => s.main.mtx[1] > -40, 'A la matriz 2 no le llega nada: su medidor no se mueve.']]],
        ['Se oye a un volumen normal', [[s => between(E.mainToMtx(s, 1), -20, 3), s => E.mainToMtx(s, 1) > 3 ? 'En el vestíbulo suena más fuerte que en la sala.' : 'Llega, pero casi no se oye: revisa el envío, el fader y el Mute de la matriz 2.']]]
      ],
      hints: ['El fader de la matriz 2 está bien. Mira si le llega algo.', 'Una matriz solo suena si alguien le manda una mezcla. La de la sala es el Main.', 'Select en el Main, página Sends, y sube Mtx 2 hasta cerca de 0 dB.'],
      look: ['sel-main-0', 'page-sends', 'enc-sends-mtx 2|sel-main-0'],
      after: ['La matriz estaba lista, pero el Main no le mandaba nada.', 'Cada zona cuelga de su propia matriz: así se sube o se baja el vestíbulo sin que lo note la sala.'],
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' }
    },
    {
      id: 'prueba', title: 'Prueba de sonido desde cero', topic: 'Todo junto',
      goal: 'Dejar los ocho primeros canales listos para tocar.',
      who: 'La banda, desde el escenario', says: 'Ya está todo montado. ¿Probamos?',
      story: 'Antes de un concierto se revisa, canal por canal, que cada micro llegue a la mesa con buen volumen y se oiga en la sala: es la prueba de sonido. La mesa está a cero y te toca a ti.',
      path: ['Micro', '48V', 'Gain', 'Fader', 'Main', 'Altavoces'],
      words: [
        ['Canal', 'Cada columna de la mesa: un micrófono o un instrumento.'],
        ['48V (phantom)', 'Corriente que necesitan algunos aparatos. Aquí, los micros aéreos (canal 3) y la caja del bajo (canal 4).'],
        ['Gain', 'Cuánto se amplifica lo que entra. Se ajusta mirando el pico: entre −18 y −12 dBFS.'],
        ['Fader', 'Cuánto de cada canal va a la sala. Para empezar, cerca de 0 dB.']
      ],
      setup: fresh(s => {
        s.channels.forEach((c, i) => {
          if (i > VOX) { c.mute = true; return; }
          Object.assign(c, { gain: 0, fader: E.OFF, p48: false });
        });
      }),
      allow: null,
      goals: [
        ['A la mesa le llegan todos los instrumentos', [[s => s.channels[OH].p48 && s.channels[BASS].p48, 'Hay algún canal al que no llega nada: ¿quién necesita corriente?']]],
        ['Canales 1 a 8 con buen volumen de entrada (picos entre −18 y −12 dBFS)', MAINS.map(i => [s => goodGain(s, i), s => `Canal ${i + 1} (${s.channels[i].name}): el volumen de entrada aún no está en su sitio. ${gainAdvice(i)(s)}`])],
        ['Canales 1 a 8 se oyen en la sala', MAINS.map(i => [s => inRoom(s.channels[i]), s => `Canal ${i + 1} (${s.channels[i].name}): todavía no se oye en la sala.`])],
        ['Todo listo: Main abierto y ningún Solo puesto', [
          [s => !s.main.mute && s.main.fader > -20, 'El Main está cerrado o casi.'],
          [s => !E.anySolo(s), 'Queda algún Solo puesto.']
        ]]
      ],
      hints: ['El orden de siempre: primero la corriente (48V), luego el Gain canal a canal y al final los faders.', 'Aéreos y bajo necesitan 48V. En cada canal, pulsa Select y gira el Gain hasta que el pico quede entre −18 y −12 dBFS.', 'Repite en los ocho canales: Select, Gain mirando el pico y fader arriba, cerca de 0 dB. Al terminar, que no quede ningún Solo.'],
      look: ['sel-ch-0', 'gain', 'fader-ch-0'],
      after: ['Has hecho una prueba de sonido completa: corriente, volumen de entrada y mezcla.', 'Al terminar se guarda la escena: si alguien toca algo, siempre puedes volver.'],
      lesson: { tema: 'montaje', sec: 'canales', label: 'Montaje · Lista de canales' }
    },
    {
      id: 'herencia', title: 'La mesa de otro montaje', topic: 'Revisar en orden',
      goal: 'Encontrar lo que quedó puesto y dejar la mesa lista.',
      who: 'Quien usó la mesa antes', says: 'La dejé lista. No hace falta que mires nada.',
      story: 'Hay que mirarlo todo. La mesa guarda lo que se hizo en el montaje anterior y aquí quedan cuatro restos: uno en tus auriculares, uno en un grupo, uno en el reparto de la sala y otro en un monitor.',
      path: ['Solo', 'DCA y grupos', 'Canales', 'Buses', 'Main'],
      words: [
        ['Solo', 'Escuchar un canal en tus auriculares. Si se queda puesto, no oyes la sala.'],
        ['DCA', 'Fader que mueve a la vez a todos los canales que tiene asignados.'],
        ['Envío', 'Cuánto de cada canal metes en una mezcla. Cada canal tiene uno para cada bus.']
      ],
      setup: fresh(s => {
        s.channels[BASS].solo = true;
        for (const i of DRUMS) s.channels[i].dca[0] = true;
        Object.assign(s.dca[0], { name: 'Batería', fader: -30 });
        s.channels[GTR].pan = 100;
        s.channels[VOX].sends[0] = -3;
        s.channels[GTR].sends[0] = 5;
      }),
      allow: [...DRUMS, GTR], keep: 'Lo que estaba bien sigue como estaba',
      goals: [
        ['Oyes la sala, no un canal suelto', [[s => !E.anySolo(s), 'En tus auriculares sigue sonando solo una parte: queda algún Solo puesto.']]],
        ['La batería vuelve a su volumen', [[s => DRUMS.every(i => !E.muted(s, i) && Math.abs(E.effFader(s, i) - s0.channels[i].fader) <= 4), 'La batería no está en su volumen. Los faders de sus canales no se han movido: mira qué más los controla.']]],
        ['La guitarra se oye en los dos lados de la sala', [[s => Math.abs(s.channels[GTR].pan) <= 50 && inRoom(s.channels[GTR]), 'La guitarra solo sale por un altavoz.']]],
        ['En el monitor de la voz manda la voz', [
          [s => !s.buses[0].mute && s.buses[0].fader > -20 && s.channels[VOX].sends[0] >= -10, 'Por el monitor de la voz (Bus 1) no se oye bien la voz.'],
          [s => s.channels[GTR].sends[0] <= s.channels[VOX].sends[0] - 6, 'En el monitor de la voz (Bus 1) la guitarra la tapa.']
        ]]
      ],
      hints: ['No busques al azar: empieza por lo que oyes tú, sigue por los grupos, luego los canales y acaba en los buses.', 'Hay un Solo en el bajo, un DCA muy abajo, un Pan en el extremo y un envío demasiado alto.', 'Clear Solo. DCA 1 a 0 dB (capa DCA 1-8). Pan de la guitarra (canal 5) cerca del centro. Y, con el Bus 1 y Sends on Fader, la guitarra a −15 dB o menos.'],
      look: ['clear-solo', 'fader-dca-0', 'sel-ch-4', 'sel-bus-0'],
      after: ['Quedaban un Solo, el DCA de la batería a −30 dB, la guitarra en un extremo y su envío al monitor por encima de la voz.', 'Una mesa compartida se revisa siempre, o se carga una escena de partida conocida. Tardas dos minutos y te ahorras sorpresas delante del público.'],
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' }
    }
  ];

  // ---------- Destrezas: para agrupar «Mi progreso» ----------
  const SKILLS = [['senal', 'Entradas, previo y escucha'], ['dinamica', 'Puerta y compresor'], ['eq', 'Ecualización'], ['mezcla', 'Mezcla, Main y escenas'], ['monitores', 'Monitores'], ['grupos', 'Grupos'], ['efectos', 'Efectos y matrices']];
  const SKILL_OF = {
    senal: 'solo previo ruteo bajo toma cascos distorsion prueba', dinamica: 'puerta compresor bombo saltos cortada', eq: 'eq barro delgada',
    mezcla: 'conocer fader sala escenas voz-sala guitarra presentacion lado herencia', monitores: 'monitores monitor acople cadacual', grupos: 'grupos dca mutegrp callado', efectos: 'efectos cueva matrices vestibulo'
  };
  for (const [skill, ids] of Object.entries(SKILL_OF)) for (const x of [...UNITS, ...CASES]) if (ids.split(' ').includes(x.id)) x.skill = skill;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  // Cómo ha ido un caso, en palabras y sin nota. r: { tries, hints, misses: [número de meta] }
  function report(c, r) {
    const names = goalNames(c), misses = (r.misses || []).map(i => names[i]).filter(Boolean);
    return {
      how: r.tries <= 1 && !r.hints ? 'Lo has resuelto a la primera comprobación y sin pistas.'
        : `Lo has resuelto con ${plural(r.tries, 'comprobación', 'comprobaciones')} y ${r.hints ? plural(r.hints, 'pista', 'pistas') : 'sin pistas'}.`,
      misses,
      review: misses.length > 0 || r.hints > 1
    };
  }

  // ---------- Caso sorpresa ----------
  // Averías que se pueden juntar. Las que comparten «zone» no salen a la vez y las que tienen «alone» salen siempre solas, porque
  // taparían a las demás. El orden de la lista forma parte del código: las nuevas, siempre al final.
  const room = (i, name) => [s => !E.muted(s, i) && s.channels[i].lr && E.effFader(s, i) > -25, `${name} todavía no se oye en la sala.`];
  const L_X32 = { tema: 'sonido2', sec: 'x32', label: 'Sonido 2 · La mesa' }, L_PRE = { tema: 'sonido2', sec: 'preamp', label: 'Sonido 2 · Preamp' },
    L_EQ = { tema: 'sonido2', sec: 'eq', label: 'Sonido 2 · EQ' }, L_GATE = { tema: 'sonido2', sec: 'gate', label: 'Sonido 2 · Puerta de ruido' }, L_TEST = { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' };
  const FAULTS = [
    { id: 'bajo', zone: 'bajo', on: [BASS], who: 'Quien toca el bajo', says: 'Estoy tocando y no se me oye.', break: s => { s.channels[BASS].p48 = false; }, fix: s => { s.channels[BASS].p48 = true; },
      goal: ['El bajo llega y se oye en la sala', [[s => between(E.inputPeak(s, BASS), -24, -6), 'El bajo no llega a la mesa con un volumen normal: mira su medidor.'], room(BASS, 'El bajo')]],
      hints: ['El bajo: mira si su medidor se mueve.', 'El bajo (canal 4) no llega a la mesa.', 'Canal 4: enciende 48V.'], look: ['sel-ch-3', 'p48'], cause: 'la caja de inyección del bajo no tenía 48V', lesson: L_PRE },
    { id: 'rota', zone: 'voz', on: [VOX], who: 'Una persona del público', says: 'La voz suena rota cuando sube.', break: s => { s.channels[VOX].gain = 52; }, fix: s => { s.channels[VOX].gain = 28; },
      goal: ['La voz suena limpia y con buen volumen', [[s => goodGain(s, VOX), s => 'La entrada de la voz no está en su sitio. ' + gainAdvice(VOX)(s)], room(VOX, 'La voz')]],
      hints: ['La voz: si se rompe, busca dónde es demasiado fuerte.', 'La voz (canal 8) recorta en la entrada.', 'Canal 8: baja el Gain hasta picos entre −18 y −12 dBFS.'], look: ['sel-ch-7', 'gain'], cause: 'el Gain de la voz estaba tan alto que recortaba', lesson: L_PRE },
    { id: 'sin-lr', zone: 'voz', on: [VOX], who: 'Alguien de tu equipo, desde la sala', says: 'Aquí no se oye la voz.', break: s => { s.channels[VOX].lr = false; }, fix: s => { s.channels[VOX].lr = true; },
      goal: ['La voz se oye en la sala', [room(VOX, 'La voz')]],
      hints: ['La voz: llega a la mesa, pero no sale de ella.', 'La voz (canal 8) no tiene puesto el camino hacia la sala.', 'Canal 8: enciende Main LR Bus.'], look: ['sel-ch-7', 'lr-btn'], cause: 'la voz no estaba enviada al Main', lesson: L_X32 },
    { id: 'telefono', zone: 'voz', on: [VOX], who: 'Una persona del público', says: 'La voz suena como por teléfono.', break: s => { s.channels[VOX].lowcut = { on: true, f: 400 }; }, fix: s => { s.channels[VOX].lowcut.f = 100; },
      goal: ['La voz recupera el cuerpo', [[s => E.eqDb(s.channels[VOX], 250) >= -4, 'A la voz le siguen faltando graves.'], [s => E.eqDb(s.channels[VOX], 250) <= 5, 'Ahora a la voz le sobran graves.'], room(VOX, 'La voz')]],
      hints: ['La voz: no le falta volumen, le falta una parte.', 'Un filtro del canal 8 empieza demasiado arriba.', 'Canal 8: baja el Low Cut a unos 100 Hz.'], look: ['sel-ch-7', 'lowcut-freq'], cause: 'el Low Cut de la voz estaba en 400 Hz', lesson: L_EQ },
    { id: 'cortes', zone: 'voz', on: [VOX], who: 'Una persona del público', says: 'A la voz se le cortan las palabras.', break: s => { Object.assign(s.channels[VOX].gate, { on: true, thr: -18, range: 60 }); }, fix: s => { s.channels[VOX].gate.on = false; },
      goal: ['La voz llega entera', [[s => softGate(s) || s.channels[VOX].gate.thr <= E.inputPeak(s, VOX) - 24, 'La voz se sigue cortando en las sílabas suaves.'], room(VOX, 'La voz')]],
      hints: ['La voz: algo abre y cierra su micro.', 'La puerta del canal 8 se cierra cuando no debe.', 'Canal 8: apaga Gate o baja mucho su Threshold.'], look: ['sel-ch-7', 'gate-btn'], cause: 'la voz tenía una puerta con el umbral demasiado alto', lesson: L_GATE },
    { id: 'tapa', zone: 'guitarra', on: [GTR], who: 'Alguien de tu equipo, desde la sala', says: 'La guitarra lo tapa todo.', break: s => { s.channels[GTR].fader = 9; }, fix: s => { s.channels[GTR].fader = -2; },
      goal: ['La guitarra se oye sin tapar', [[s => E.effFader(s, GTR) <= 2, 'La guitarra sigue por encima de todo.'], room(GTR, 'La guitarra')]],
      hints: ['La guitarra: compara su fader con los demás.', 'El fader del canal 5 está muy arriba.', 'Canal 5: baja el fader a unos 0 dB o algo menos.'], look: ['fader-ch-4'], cause: 'el fader de la guitarra estaba en +9 dB', lesson: L_TEST },
    { id: 'un-lado', zone: 'guitarra', on: [GTR], who: 'Una persona del público, a la derecha', says: 'Desde aquí no se oye la guitarra.', break: s => { s.channels[GTR].pan = -100; }, fix: s => { s.channels[GTR].pan = 0; },
      goal: ['La guitarra se oye en los dos lados', [[s => Math.abs(s.channels[GTR].pan) <= 50, 'La guitarra sigue saliendo casi solo por un altavoz.'], room(GTR, 'La guitarra')]],
      hints: ['La guitarra: hay quien la oye y quien no, según dónde esté.', 'El canal 5 sale por un solo altavoz.', 'Canal 5: lleva el Pan cerca del centro.'], look: ['sel-ch-4', 'pan'], cause: 'la guitarra tenía el Pan en un extremo', lesson: L_TEST },
    { id: 'carton', zone: 'bombo', on: [KICK], who: 'Quien toca la batería', says: 'El bombo suena a caja de cartón.', break: s => { s.channels[KICK].lowcut = { on: true, f: 300 }; }, fix: s => { s.channels[KICK].lowcut.on = false; },
      goal: ['El bombo recupera sus graves', [[s => E.eqDb(s.channels[KICK], 60) >= -4, 'Al bombo le siguen faltando graves.'], room(KICK, 'El bombo')]],
      hints: ['El bombo: le falta justo lo que lo hace bombo.', 'Un filtro del canal 1 le quita los graves.', 'Canal 1: apaga el Low Cut.'], look: ['sel-ch-0', 'lowcut-btn'], cause: 'el bombo tenía un Low Cut a 300 Hz', lesson: L_EQ },
    { id: 'medio-piano', zone: 'teclado', on: [5], who: 'Quien toca el teclado', says: 'Solo se oye la mitad de mi teclado.', break: s => { s.channels[5].mute = true; }, fix: s => { s.channels[5].mute = false; },
      goal: ['Se oyen los dos lados del teclado', [room(5, 'El lado izquierdo del teclado')]],
      hints: ['El teclado ocupa dos canales: compáralos.', 'El canal 6 está callado.', 'Canal 6: quita el Mute.'], look: ['sel-ch-5'], cause: 'el canal izquierdo del teclado tenía el Mute puesto', lesson: L_X32 },
    { id: 'metales', zone: 'metales', on: [HORNS], who: 'La sección de metales', says: 'Estamos tocando y no salimos por ningún lado.', break: s => { s.channels[HORNS].mg[2] = true; s.mg[2].on = true; }, fix: s => { s.mg[2].on = false; },
      goal: ['Los metales se oyen en la sala', [room(HORNS, 'La sección de metales')]],
      hints: ['Los metales: están en la segunda capa.', 'Al canal 14 lo calla algo que no es su Mute.', 'Pulsa Mute Grp y apaga MUTE GROUP 3.'], look: ['layer-in-1', 'cat-mute', 'mg-on-2'], cause: 'un Mute Group encendido callaba los metales', lesson: L_X32 },
    { id: 'coros', zone: 'coros', on: [11, 12], who: 'Quienes hacen los coros', says: 'Cantamos y nadie nos oye.', break: s => { for (const i of [11, 12]) s.channels[i].dca[1] = true; Object.assign(s.dca[1], { name: 'Coros', fader: -40 }); }, fix: s => { s.dca[1].fader = 0; },
      goal: ['Se oyen los dos coros', [[s => [11, 12].every(i => !E.muted(s, i) && s.channels[i].lr && Math.abs(E.effFader(s, i) - s0.channels[i].fader) <= 5), 'Los coros no están en su volumen: mira qué controla esos canales además de su fader.']]],
      hints: ['Los coros: sus faders están bien. ¿Quién más los mueve?', 'Los canales 12 y 13 están en un DCA muy bajo.', 'Capa DCA 1-8: sube el DCA 2 a 0 dB.'], look: ['fader-dca-1'], cause: 'el DCA de los coros estaba a −40 dB', lesson: L_X32 },
    { id: 'monitor', zone: 'monitor', on: [], who: 'Quien canta', says: 'Por mi monitor no sale nada.', break: s => { s.channels[VOX].sends[0] = -3; s.buses[0].mute = true; }, fix: s => { s.buses[0].mute = false; },
      goal: ['Quien canta se oye en su monitor', [[s => !s.buses[0].mute && s.buses[0].fader > -20 && s.channels[VOX].sends[0] >= -10 && !E.muted(s, VOX), 'Por el monitor de la voz (Bus 1) sigue sin oírse la voz.']]],
      hints: ['El monitor de quien canta es un bus: empieza por el final del camino.', 'El Bus 1 está cerrado.', 'Bus 1: quita el Mute.'], look: ['sel-bus-0'], cause: 'el Bus 1, el monitor de la voz, tenía el Mute puesto', lesson: L_TEST },
    { id: 'main', zone: 'main', alone: true, on: null, who: 'Alguien de tu equipo, desde la sala', says: 'Aquí no se oye absolutamente nada.', break: s => { s.main.mute = true; }, fix: s => { s.main.mute = false; },
      goal: ['La banda se oye en la sala', [[s => !s.main.mute && s.main.fader > -10, 'En la sala sigue sin oírse nada.'], [s => BAND.every(i => !E.muted(s, i) && s.channels[i].lr && E.effFader(s, i) > -30), 'Ya hay sonido, pero has dejado callado algún canal.']]],
      hints: ['Si no suena nada, busca el punto por el que pasa todo.', 'Todos los canales acaban en el Main.', 'Main: quita el Mute.'], look: ['fader-main-0'], cause: 'el Main tenía el Mute puesto', lesson: L_X32 },
    { id: 'solo', zone: 'solo', alone: true, on: null, who: 'Tú, con los auriculares puestos', says: 'El público oye a toda la banda y yo solo oigo la caja.', break: s => { s.channels[SNARE].solo = true; }, fix: s => { s.channels[SNARE].solo = false; },
      goal: ['Vuelves a oír lo mismo que la sala', [[s => !E.anySolo(s), 'Sigues oyendo solo una parte.'], [s => BAND.every(i => !E.muted(s, i)) && !s.main.mute, 'Tú ya lo oyes, pero has callado algo en la sala.']]],
      hints: ['Al público no le pasa nada: es lo que te llega a ti.', 'Hay un botón que manda un solo canal a tus auriculares.', 'Pulsa Clear Solo.'], look: ['clear-solo'], cause: 'la caja tenía el Solo puesto', lesson: L_X32 }
  ];
  // Todas las combinaciones permitidas de una, dos o tres averías: listas de posiciones en FAULTS
  const COMBOS = [];
  (function add(list, from) {
    if (list.length) COMBOS.push(list);
    if (list.length === 3 || (list.length && FAULTS[list[0]].alone)) return;
    for (let i = from; i < FAULTS.length; i++) {
      if (list.length && (FAULTS[i].alone || list.some(k => FAULTS[k].zone === FAULTS[i].zone))) continue;
      add([...list, i], i + 1);
    }
  })([], 0);
  // El código: qué averías lleva, en cuatro letras, y una quinta que detecta las erratas. Sin I, O, 0 ni 1, que se confunden
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', MIX = 0x9A5C3;
  const checkOf = n => ABC[(n % 31 + (n >> 10)) % 32];
  function codeOf(combo) {
    const n = combo.reduce((t, i) => t | 1 << i, 0) ^ MIX;
    return [15, 10, 5, 0].map(k => ABC[n >> k & 31]).join('') + checkOf(n);
  }
  function comboOf(code) {
    const c = String(code).toUpperCase().replace(/[\s-]/g, ''), at = [...c].map(x => ABC.indexOf(x));
    if (c.length !== 5 || at.includes(-1)) return null;
    const n = at[0] << 15 | at[1] << 10 | at[2] << 5 | at[3];
    if (checkOf(n) !== c[4]) return null;
    const mask = n ^ MIX;
    return COMBOS.find(k => k.reduce((t, i) => t | 1 << i, 0) === mask) || null;
  }
  // Un código al azar con tantas averías como se pidan
  const randomCode = (size, random = Math.random) => { const l = COMBOS.filter(c => c.length === size); return codeOf(l[Math.floor(random() * l.length)]); };
  function surprise(code) {
    const combo = comboOf(code);
    if (!combo) return null;
    const list = combo.map(i => FAULTS[i]), free = list[0].alone, tag = codeOf(combo), join = k => list.map(f => f.hints[k]).join(' ');
    const causes = list.map(f => f.cause);
    return {
      id: 'sorpresa-' + tag, code: tag, faults: list, independent: true, title: 'Caso sorpresa', topic: `Código ${tag}`,
      goal: list.length === 1 ? 'Encontrar la avería y arreglarla.' : `Encontrar las ${list.length} averías y arreglarlas.`,
      voices: list.map(f => [f.who, f.says]), who: list[0].who, says: list[0].says,
      story: list.length === 1 ? 'Hay una avería. Te cuentan lo que se nota, no de dónde viene.' : `Hay ${list.length} averías a la vez, y no tienen que ver entre sí. Te cuentan lo que se nota, no de dónde viene.`,
      path: ['Micro', 'Previo', 'Filtros, puerta y EQ', 'Mute y fader', 'Buses o Main', 'Altavoces'], words: [],
      setup: fresh(s => list.forEach(f => f.break(s))),
      allow: free ? null : list.flatMap(f => f.on), keep: free ? '' : 'Lo que estaba bien sigue como estaba',
      goals: list.map(f => f.goal), hints: [join(0), join(1), join(2)], look: list.flatMap(f => f.look),
      after: [`Lo que pasaba: ${causes.join('; ')}.`, 'Ir en orden ahorra tiempo: ¿llega a la mesa?, ¿qué le hace su canal?, ¿lo calla o lo mueve un grupo?, ¿sale por donde debe?'],
      lesson: list[0].lesson
    };
  }

  // ---------- Casos hechos por quien da clase ----------
  // file: lo que devuelve E.unpackCase. Se da por resuelto cuando la mesa suena como la buena, sea cual sea el camino
  function fromFile({ text, good, broken }) {
    const was = E.inWords(E.compare(broken, good));
    return {
      id: 'propio', own: true, title: text.title, topic: 'Caso de clase', goal: text.title, who: text.who || 'En el montaje', says: text.says, story: text.story,
      path: ['Entrada', 'Canal', 'Buses y grupos', 'Main', 'Altavoces'], words: [],
      setup: () => Object.assign(E.copy(broken), { sel: { t: 'main', i: 0 } }), allow: null,
      goals: [['La mesa suena como tiene que sonar', [[s => !E.compare(s, good).length, s => {
        const left = E.inWords(E.compare(s, good));
        return `Todavía hay algo distinto en ${left.slice(0, 3).join('; ')}${left.length > 3 ? `, y en ${left.length - 3} sitios más` : ''}.`;
      }]]]],
      hints: text.hints, look: [],
      after: ['Lo que había cambiado: ' + was.join('; ') + '.', 'Puede haber más de un camino: se comprueba cómo queda sonando la mesa, no qué botones has tocado.']
    };
  }

  // ---------- Dibujos en vivo ----------
  // Qué pasa con lo que se está girando: qué dibujo acompaña a cada paso (según el mando que pide) y a cada caso
  const level = { kind: 'level', ch: VOX }, gate = { kind: 'gate', ch: KICK }, comp = { kind: 'comp', ch: VOX };
  const STEP_METERS = { previo: { gain: level }, puerta: { 'gate-thr': gate }, compresor: { 'comp-thr': comp, 'enc-dyn-ratio|dyn-view': comp, 'enc-dyn-gain|dyn-view': comp } };
  for (const u of UNITS) for (const st of u.steps) if (!st.info && STEP_METERS[u.id]?.[st.look[0]]) st.meter = STEP_METERS[u.id][st.look[0]];
  const CASE_METERS = { distorsion: level, bombo: gate, saltos: comp, acople: { kind: 'ring', ch: VOX } };
  for (const c of CASES) if (CASE_METERS[c.id]) c.meter = CASE_METERS[c.id];

  // Los números de cada dibujo y lo que significan ahora mismo. tone: ok, warn o bad
  function readMeter(m, s) {
    const c = s.channels[m.ch], peak = E.inputPeak(s, m.ch), silent = peak <= E.OFF;
    const round = v => Math.round(v * 10) / 10;
    if (m.kind === 'level') {
      const [tone, text] = silent ? ['bad', 'No llega nada a la mesa'] : peak > 0 ? ['bad', 'Recorta: se está rompiendo']
        : peak > -12 ? ['warn', 'Un poco alta: queda poco margen'] : peak < -18 ? ['warn', 'Un poco baja'] : ['ok', 'En su sitio'];
      return { kind: m.kind, peak: silent ? null : round(peak), min: -48, max: 12, zone: [-18, -12], tone, text };
    }
    if (m.kind === 'gate') {
      const zone = gateWindow(s), bleed = zone[0] - 2, thr = c.gate.thr;
      const [tone, text] = !c.gate.on ? ['warn', 'La puerta está apagada: entra todo'] : thr < bleed ? ['bad', 'Se cuela la caja y la puerta no cierra']
        : thr < zone[0] ? ['warn', 'Muy cerca de lo que se cuela'] : thr <= zone[1] ? ['ok', 'Abre con el bombo y cierra entre golpes']
        : thr < peak ? ['warn', 'Los golpes flojos se quedan fuera'] : ['bad', 'No la abre ni el bombo'];
      return { kind: m.kind, thr: round(thr), bleed: round(bleed), hit: round(peak), min: -50, max: 0, zone, tone, text };
    }
    if (m.kind === 'ring') {
      const w = E.ringMargin(s)?.worst ?? E.OFF, quiet = w <= E.OFF;
      const [tone, text] = quiet ? ['warn', 'El monitor no suena: no pita, pero quien canta tampoco se oye'] : w > 0 ? ['bad', 'Pita: lo que da la vuelta gana fuerza']
        : w > -3 ? ['warn', 'Al límite: no se dispara, pero deja un eco metálico'] : ['ok', 'Con margen: no pita'];
      return { kind: m.kind, worst: quiet ? null : round(w), min: -24, max: 8, tone, text };
    }
    const d = c.dyn, cut = d.on && !silent && peak > d.thr ? (peak - d.thr) * (1 - 1 / d.ratio) : 0;
    const [tone, text] = !d.on ? ['warn', 'El compresor está apagado'] : cut < 1 ? ['warn', 'Todavía no actúa: nada supera el umbral']
      : cut > 14 ? ['bad', `Quita unos ${Math.round(cut)} dB en los picos: aplasta`] : ['ok', `Quita unos ${Math.round(cut)} dB en los picos`];
    return { kind: m.kind, on: d.on, thr: round(d.thr), ratio: d.ratio, makeup: round(d.makeup), peak: silent ? null : round(peak), min: -48, max: 12, tone, text };
  }
  // Lo que sale del compresor para una entrada dada (en dB): la línea del dibujo
  const compOut = (m, db) => (m.on && db > m.thr ? m.thr + (db - m.thr) / m.ratio : db) + (m.on ? m.makeup : 0);

  // ---------- Itinerario, cierre de cada unidad y glosario ----------
  const STAGES = [
    { title: 'Conocer la mesa', units: ['conocer', 'fader', 'solo'] },
    { title: 'Dar forma a cada sonido', units: ['previo', 'puerta', 'eq', 'compresor'] },
    { title: 'Repartirlo y guardarlo', units: ['sala', 'monitores', 'efectos', 'grupos', 'ruteo', 'matrices', 'escenas'] }
  ];
  // Al acabar: lo que te llevas y una situación para pensar (la respuesta se abre aparte; no puntúa)
  const CLOSE = {
    conocer: [['Cada micro o línea entra por su canal.', 'Select elige qué canal editan los mandos de arriba.', 'El Main es la sala; los buses, mezclas aparte.'],
      'Giras un mando y no cambia lo que esperabas. ¿Qué miras primero?', 'El rótulo de arriba del Channel Strip: dice qué canal estás editando. Si no es el tuyo, pulsa Select en el que sí.'],
    fader: [['El fader decide cuánto de un canal llega a la sala. En 0 dB ni suma ni resta.', 'Mute calla el canal sin perder la posición del fader.', 'Las capas cambian qué canales tienes en los ocho faders.'],
      'Buscas el fader de los metales y no aparece. ¿Dónde está?', 'Es el canal 14, así que está en la capa Inputs 9-16. Antes de dar por perdido un canal, cambia de capa.'],
    solo: [['El medidor dice si la señal llega a la mesa.', 'Solo manda un canal a tus auriculares y a nadie más.', 'Clear Solo quita todos de golpe.'],
      'En plena actuación quieres revisar el micro del bombo. ¿Puedes sin que se note?', 'Sí: Solo en su canal. El público no se entera. Después, Clear Solo.'],
    previo: [['El Gain es lo primero: picos entre −18 y −12 dBFS.', 'Si recorta, se rompe al entrar y el fader no lo arregla.', '48V para micros de condensador y cajas activas. Low Cut quita los graves que sobran.'],
      'La voz suena rota y bajas su fader. ¿Se arregla?', 'No. El fader va después de la entrada: suena igual de rota, pero más floja. Hay que bajar el Gain.'],
    puerta: [['La puerta cierra el canal cuando la señal no llega al Threshold.', 'El umbral va por encima de lo que se cuela y por debajo del golpe.', 'Release es lo que tarda en cerrarse; Range, cuánto atenúa.'],
      'Con la puerta puesta se pierden los golpes suaves del bombo. ¿Qué haces?', 'Bajar un poco el Threshold, sin llegar al nivel en el que se cuela la caja.'],
    eq: [['Freq dice dónde, Gain cuánto y Q cómo de ancho.', 'Suele sonar más natural quitar lo que sobra que subir lo que falta.', 'Apaga y enciende la EQ para comparar.'],
      'La voz suena «a caja». ¿Subes o bajas, y por dónde empiezas?', 'Baja una banda alrededor de 400 Hz y mueve Freq hasta que el oído diga dónde está.'],
    compresor: [['Lo que pasa del Threshold sale reducido según el Ratio.', 'Un Attack lento deja pasar el principio de cada sílaba.', 'El make-up devuelve el volumen que se pierde.'],
      'Quien canta pasa del susurro al grito. ¿Fader o compresor?', 'El compresor para los saltos rápidos. El fader, para el nivel general de la canción.'],
    sala: [['Pan reparte el canal entre izquierda y derecha.', 'Main LR Bus decide si el canal va a la sala.', 'El fader del Main sube o baja todo a la vez.'],
      'Un canal se oye en tus auriculares con Solo, pero no en la sala. ¿Qué revisas?', 'Su Mute, su fader, el botón Main LR Bus y el Main.'],
    monitores: [['Cada bus es una mezcla independiente.', 'Con Sends on Fader, los faders pasan a ser envíos.', 'Apágalo antes de seguir mezclando la sala.'],
      'Quien toca el bajo pide oírse más en su monitor. ¿Subes su fader?', 'El de la sala, no: activa Sends on Fader con su bus seleccionado y sube ahí el envío del bajo.'],
    efectos: [['El canal manda una copia al efecto y el efecto vuelve por su propio fader.', 'El retorno decide cuánta reverb hay; Decay, cuánto dura.', 'Entre canciones, Mute en el retorno.'],
      'La voz suena lejos y no se entiende. ¿Subes su fader?', 'Primero mira cuánta reverb lleva: el envío es POST, así que al subir el fader sube también la reverb. Baja el retorno.'],
    matrices: [['Una matriz recibe mezclas ya hechas, no canales.', 'Se alimenta desde la página Sends del Main o de un bus.', 'Cada zona tiene su volumen, aparte del de la sala.'],
      'Bajas el Main y el vestíbulo también se queda bajo. ¿Por qué?', 'Porque el envío a la matriz sale después del fader del Main. La zona sigue lo que haga la sala.'],
    grupos: [['Un DCA es un fader que mueve a la vez a todos sus canales; se suma al de cada uno.', 'Un Mute Group calla de golpe a todos los suyos sin tocar su Mute.', 'Los canales se asignan desde su Home, en las filas DCA y Mute.'],
      'Quieres bajar toda la batería en la balada. ¿Seis faders o un DCA?', 'Un DCA: asignas los seis canales una vez y, durante el concierto, mueves uno. El equilibrio entre ellos no se descuadra.'],
    ruteo: [['La entrada es el conector; el canal, lo que procesa su sonido.', 'El ruteo dice qué entrada llega a cada canal.', 'Al cambiar la entrada, el canal conserva sus ajustes.'],
      'Han enchufado la guitarra en la toma del bajo y al revés. ¿Qué es más rápido, cambiar los cables o la mesa?', 'La mesa: en Routing cambias las entradas de esos dos canales y nadie tiene que salir al escenario. Luego revisa el Gain y el 48V de los dos.'],
    escenas: [['Una escena es una foto de toda la mesa.', 'Guarda al terminar la prueba de sonido.', 'El Modo profe escribe la mesa para revisarla.'],
      'Alguien toca la mesa en el descanso. ¿Cómo vuelves a lo de antes?', 'Cargando la escena que guardaste al acabar la prueba.']
  };
  for (const u of UNITS) [u.recap, ...u.think] = CLOSE[u.id];

  // Glosario: las palabras de los casos y las que salen en el paso a paso, sin repetir
  const EXTRA_WORDS = [
    ['Gate (puerta de ruido)', 'Cierra el canal cuando la señal baja de un nivel, para que no se cuele lo de al lado.'],
    ['Threshold (umbral)', 'El nivel a partir del cual actúan la puerta o el compresor.'],
    ['Range', 'Cuánto atenúa la puerta cuando está cerrada.'],
    ['Attack', 'Lo que tarda en actuar.'],
    ['Release', 'Lo que tarda en soltar.'],
    ['Ratio', 'Cuánto reduce el compresor. Con 4:1, de cada 4 dB que pasan del umbral sale 1.'],
    ['Make-up', 'Ganancia que devuelve el volumen que quita el compresor.'],
    ['EQ (ecualizador)', 'Sube o baja zonas de graves, medios o agudos.'],
    ['Q', 'Lo ancha que es la zona que toca una banda de EQ.'],
    ['Pan', 'Reparte un canal entre los altavoces izquierdo y derecho.'],
    ['Bus', 'Una mezcla aparte, por ejemplo la de un monitor.'],
    ['Sends on Fader', 'Modo en el que los faders controlan lo que cada canal manda a un bus.'],
    ['Ruteo (Routing)', 'Lo que decide qué entrada física llega a cada canal.'],
    ['Entrada', 'El conector donde se enchufa un micro o un instrumento.'],
    ['Reverb', 'La cola que deja un sonido en un sitio cerrado. En la mesa es un efecto.'],
    ['Delay', 'Efecto que repite el sonido, como un eco.'],
    ['Decay', 'Los segundos que tarda en apagarse una reverb.'],
    ['Pre Delay', 'La pausa entre el sonido y el comienzo de su reverb.'],
    ['PRE y POST fader', 'Si un envío sale antes del fader del canal (no le afecta) o después (sube y baja con él).'],
    ['Matriz', 'Mezcla de mezclas: recibe el Main o los buses y los manda a otro sitio.'],
    ['Escena', 'Todos los ajustes de la mesa guardados de golpe.'],
    ['Mute', 'Silencia un canal sin mover su fader.'],
    ['DCA', 'Fader que mueve a la vez a todos los canales que tiene asignados.'],
    // Estas sustituyen a las de los casos, que hablan de su situación concreta
    ['Medidor', 'La barrita que hay junto a cada fader: enseña cuánta señal está entrando.'],
    ['Main', 'La mezcla que va a los altavoces del público. Su fader está a la derecha del todo.'],
    ['Capas', 'Hay más canales que faders: los botones de capa cambian cuáles tienes delante.'],
    ['Caja de inyección (DI)', 'La cajita que conecta un instrumento, como el bajo, con la mesa. Las activas necesitan corriente.']
  ];
  const WORDS = [];
  // «Puerta (Gate)» y «Gate (puerta de ruido)» son la misma: basta con que coincida uno de los nombres
  const names = term => term.toLowerCase().split(/[()]/).map(n => n.trim()).filter(Boolean);
  for (const word of [...EXTRA_WORDS, ...CASES.flatMap(c => c.words)])
    if (!word[0].startsWith('Bus 1') && !WORDS.some(w => names(w[0]).some(n => names(word[0]).includes(n)))) WORDS.push(word);
  WORDS.sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true }));

  // ---------- Cómo se hace cada paso ----------
  // Lo que haría quien practica en cada paso de cada unidad (null: solo se lee). Sirve para entrar a mitad de una unidad
  // con la mesa preparada como si ya se hubieran hecho los anteriores, y para que tools/probar-mesa.js compruebe que
  // cada paso se da por hecho al hacerlo. Al añadir un paso, añade aquí su solución.
  const pickS = (t, i) => s => { s.sel = { t, i }; };
  const inCh = (i, change) => s => change(s.channels[i], s);
  const showPage = (tab, page) => (s, ui) => Object.assign(ui, { tab, page });
  const bandN = n => (s, ui) => { ui.band = n; };
  const gateSet = (k, v) => inCh(KICK, c => { c.gate[k] = v; });
  const dynSet = (k, v) => inCh(VOX, c => { c.dyn[k] = v; });
  const eqSet = (n, k, v) => inCh(VOX, c => { c.eq.bands[n][k] = v; });
  const clearSolo = E.clearSolo;
  const HOW = {
    conocer: [null, (s, ui) => { ui.guided = true; }, null, null, null, pickS('ch', VOX), null, pickS('ch', KICK), null],
    fader: [inCh(VOX, c => { c.fader = E.OFF; }), inCh(VOX, c => { c.fader = 0; }), inCh(VOX, c => { c.mute = true; }), inCh(VOX, c => { c.mute = false; }),
      s => { s.layerL = 1; }, inCh(HORNS, c => { c.fader = E.OFF; }), s => { s.layerL = 0; }],
    solo: [null, inCh(KICK, c => { c.solo = true; }), inCh(VOX, c => { c.solo = true; }), clearSolo, null],
    previo: [pickS('ch', VOX), inCh(VOX, c => { c.gain = 27; }), inCh(VOX, c => { c.gain = 55; }), inCh(VOX, c => { c.gain = 27; }), pickS('ch', BASS),
      inCh(BASS, c => { c.p48 = false; }), inCh(BASS, c => { c.p48 = true; }), pickS('ch', VOX), inCh(VOX, c => { c.lowcut.on = true; }), inCh(VOX, c => { c.lowcut.f = 120; }), null],
    puerta: [pickS('ch', KICK), inCh(KICK, c => { c.solo = true; }), gateSet('on', true), showPage('home', 'gate'), gateSet('thr', -60), gateSet('thr', -5), gateSet('thr', -26),
      gateSet('range', 20), gateSet('rel', 1000), gateSet('rel', 150), clearSolo],
    eq: [pickS('ch', VOX), inCh(VOX, c => { c.solo = true; }), showPage('home', 'eq'), bandN(1), eqSet(1, 'g', -6), eqSet(1, 'f', 400), eqSet(1, 'q', 4), bandN(3), eqSet(3, 'g', 4),
      inCh(VOX, c => { c.eq.on = false; }), inCh(VOX, c => { c.eq.on = true; }), bandN(0), eqSet(0, 'type', 'lcut'), clearSolo],
    compresor: [pickS('ch', VOX), inCh(VOX, c => { c.solo = true; }), dynSet('on', true), showPage('home', 'dyn'), dynSet('thr', -28), dynSet('ratio', 4), dynSet('ratio', 20),
      dynSet('ratio', 3), dynSet('att', 40), dynSet('makeup', 5), clearSolo],
    sala: [pickS('ch', GTR), inCh(GTR, c => { c.solo = true; }), inCh(GTR, c => { c.pan = -100; }), inCh(GTR, c => { c.pan = 0; }), inCh(GTR, c => { c.lr = false; }), null,
      inCh(GTR, c => { c.lr = true; }), clearSolo, s => { s.main.fader = -10; }, s => { s.main.fader = 0; }],
    monitores: [pickS('bus', 0), s => { s.buses[0].solo = true; }, s => { s.sof = true; }, inCh(VOX, c => { c.sends[0] = -3; }), inCh(KICK, c => { c.sends[0] = -15; }),
      null, s => { s.sof = false; }, clearSolo],
    grupos: [null, pickS('ch', KICK), inCh(KICK, c => { c.dca[0] = true; }), pickS('ch', SNARE), inCh(SNARE, c => { c.dca[0] = true; }), s => { s.layerR = 'dca'; },
      s => { s.dca[0].fader = -10; }, s => { s.dca[0].mute = true; }, s => { s.dca[0].mute = false; s.dca[0].fader = 0; }, pickS('ch', VOX), inCh(VOX, c => { c.mg[0] = true; }),
      pickS('ch', GTR), inCh(GTR, c => { c.mg[0] = true; }), showPage('mute', 'overview'), s => { s.mg[0].on = true; }, null, s => { s.mg[0].on = false; }],
    efectos: [null, showPage('effects', 'overview'), null, pickS('ch', VOX), (s, ui) => Object.assign(ui, { tab: 'home', page: 'sends', sends: 3 }), inCh(VOX, c => { c.sends[E.FXBUS] = -6; }),
      s => { s.layerL = 'fx'; }, s => { s.fx[0].fader = -10; }, s => { s.fx[0].decay = 4.5; }, s => { s.fx[0].decay = 1.5; }, s => { s.fx[0].mute = true; }, s => { s.fx[0].mute = false; }, null],
    matrices: [null, pickS('main', 0), showPage('home', 'sends'), s => { s.main.mtx[0] = 0; }, s => { s.layerR = 'mtx'; }, s => { s.mtx[0].solo = true; }, s => { s.mtx[0].fader = -10; }, clearSolo, null],
    ruteo: [null, showPage('routing', 'overview'), null, (s, ui) => { ui.bank = 2; }, inCh(EXTRA, c => { c.in = 17; }), s => { s.layerL = 2; }, pickS('ch', EXTRA),
      inCh(EXTRA, c => { c.gain = 29; }), inCh(EXTRA, c => { c.fader = -6; }), null],
    escenas: [inCh(VOX, c => { c.fader = -10; }), showPage('scenes', 'overview'), (s, ui) => { ui.slots = [E.pack(s)]; }, s => { s.main.fader = E.OFF; },
      (s, ui) => { Object.assign(s, E.unpack(ui.slots[0])); ui.loaded = true; }, null, (s, ui) => { ui.teacher = true; }]
  };

  // Prepara una unidad o un caso: su escena y lo que hay que recordar de ella
  function start(p) {
    const state = p.setup();
    return { state, memo: { done: [], start: E.copy(state) } };
  }
  // Entra en la unidad por el paso «at»: la mesa queda como si se hubieran hecho los anteriores
  function skipTo(unit, at, state, memo, ui) {
    HOW[unit.id].slice(0, at).forEach((how, i) => { how?.(state, ui); memo.done[i] = true; });
    memo.start = E.copy(state);
  }
  // ¿Está hecho el paso i? Una vez conseguido, queda hecho
  function stepDone(unit, i, s, memo, ui = {}) {
    const st = unit.steps[i];
    if (!st.info && !memo.done[i] && st.check(s, ui)) memo.done[i] = true;
    return !!memo.done[i];
  }
  // Las metas de un caso tal como se enseñan, con la de no estropear el resto al final
  const goalNames = c => [...c.goals.map(g => g[0]), ...(c.keep ? [c.keep] : [])];
  // Comprueba un caso. Las metas van en orden: tras la primera sin cumplir, las demás quedan pendientes (null),
  // porque no tiene sentido dar por buena «se oye en la sala» si todavía no llega a la mesa. Las averías de un caso
  // sorpresa no dependen unas de otras (independent): se marcan todas
  function verify(c, s, memo) {
    let why = '';
    const marks = c.goals.map(([, checks]) => {
      if (why && !c.independent) return null;
      const bad = checks.find(([ok]) => !ok(s));
      if (!bad) return true;
      why ||= typeof bad[1] === 'function' ? bad[1](s) : bad[1];
      return false;
    });
    const damage = collateral(s, memo.start, c.allow);
    if (c.keep) marks.push(!damage);
    return { solved: !why && !damage, why: why || damage, marks };
  }

  const api = { UNITS, CASES, STAGES, WORDS, HOW, start, skipTo, stepDone, goalNames, verify, SKILLS, report, FAULTS, COMBOS, codeOf, comboOf, randomCode, surprise, fromFile, gateWindow, readMeter, compOut };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Practicas = api;
})();
