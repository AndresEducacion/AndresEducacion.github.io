// Las prácticas guiadas. Cada una tiene su escena de partida y una lista de pasos que se comprueban solos
// mirando el estado de la mesa. Un paso «sticky» queda hecho una vez conseguido (seleccionar, escuchar…);
// los demás tienen que seguir cumpliéndose para dar la práctica por buena.
// Al añadir una práctica, añade su solución a tools/probar-mesa.js.
(() => {
  const E = typeof module !== 'undefined' ? require('./estado.js') : window.Estado;
  const db = v => E.fmtDb(v);
  const sel = (s, t, i) => s.sel.t === t && s.sel.i === i;

  const KICK = 0, BASS = 3, VOX = 7;

  // Con un canal seleccionado, los faders de entrada vuelven a ser la mezcla de sala: hay que avisarlo
  const notSending = s => s.sof && sel(s, 'bus', 0) ? '' : 'Ahora los faders de la izquierda no son envíos al Bus 1: pulsa Select en el Bus 1 con Sends on Fader encendido.';

  // Umbral correcto para la puerta del bombo: por encima de lo que se cuela y por debajo del golpe
  function gateWindow(s) {
    const hit = E.inputPeak(s, KICK);
    return [hit - E.SOURCES.bombo.bleed + 2, hit - 8];   // tocando, no todos los golpes llegan igual de fuertes
  }
  function gateProblem(s) {
    const g = s.channels[KICK].gate, [min, max] = gateWindow(s);
    if (E.clipping(s, KICK)) return 'El bombo está recortando en la entrada: baja primero su Gain.';
    if (g.thr < min) return `Lo que se cuela de la caja (unos ${db(min - 2)}) supera el Threshold y abre la puerta: súbelo.`;
    if (g.thr > max) return `Con el Threshold en ${db(g.thr)} la puerta se come el golpe o ni siquiera abre: bájalo.`;
    if (g.range < 10) return 'Con tan poco Range la puerta apenas atenúa. Súbelo.';
    if (g.hold + g.rel > 700) return 'Con un Hold y un Release tan largos la puerta no llega a cerrarse entre golpe y golpe.';
    return '';
  }

  const LIST = [
    {
      id: 'ganancia', title: 'Gain staging',
      goal: 'Deja la voz con picos entre −18 y −12 dBFS, sin recortar.',
      lesson: { tema: 'sonido2', sec: 'preamp', label: 'Sonido 2 · Preamp' },
      setup() {
        const s = E.blank();
        s.channels.forEach((c, i) => { c.mute = i !== VOX; });
        s.channels[VOX].gain = 0;
        s.channels[VOX].fader = E.OFF;
        return s;
      },
      steps: [
        { text: 'Pulsa **Select** en el canal 8, **Voz**. El resto está silenciado para que la oigas sola.', sticky: true, look: ['sel-ch-7'],
          hint: 'Select está arriba de cada fader. El canal 8 es el último de la capa Inputs 1-8.',
          check: s => sel(s, 'ch', VOX) },
        { text: 'Sube el **Gain** (arriba, en Preamp) hasta que los picos queden entre −18 y −12 dBFS.',
          look: ['gain'],
          hint: 'Arrastra el mando Gain hacia arriba y mira el número de pico. Parte de muy abajo: un micrófono da poca señal.',
          check: s => { const pk = E.inputPeak(s, VOX); return pk >= -18 && pk <= -12; },
          why: s => {
            const pk = E.inputPeak(s, VOX);
            if (pk > 0) return 'Está recortando: la señal llega al tope digital y se deforma. Baja el Gain.';
            if (pk > -12) return `Los picos están en ${E.fmtDb(pk, ' dBFS')}: queda poco margen hasta el recorte. Baja un poco.`;
            if (pk < -18) return `Los picos están en ${E.fmtDb(pk, ' dBFS')}: aún llega floja.`;
            return '';
          } },
        { text: 'Ahora sube el **fader** de la voz a la zona de 0 dB. El Gain ajusta lo que entra; el fader, cuánto va a la mezcla.',
          look: ['fader-ch-7'],
          hint: '0 dB (unity) está a tres cuartos del recorrido. Con doble clic en el fader va solo.',
          check: s => { const c = s.channels[VOX]; return !c.mute && c.fader >= -5 && c.fader <= 5; },
          why: s => s.channels[VOX].mute ? 'El canal de la voz está en Mute.' : '' }
      ]
    },
    {
      id: 'bombo', title: 'Limpia el bombo',
      goal: 'Bombo con todos sus graves y la puerta abriendo solo con sus golpes.',
      lesson: { tema: 'sonido2', sec: 'gate', label: 'Sonido 2 · Puerta de ruido' },
      setup() {
        const s = E.blank();
        s.channels[KICK].lowcut = { on: true, f: 160 };
        s.sel = { t: 'ch', i: VOX };
        return s;
      },
      steps: [
        { text: 'Selecciona el canal 1, **Bombo**, y pulsa su **Solo** para escucharlo sin el resto.', sticky: true, look: ['sel-ch-0', 'solo-ch-0'],
          hint: 'Select elige el canal que editas; Solo lo manda a tus auriculares.',
          check: s => sel(s, 'ch', KICK) && s.channels[KICK].solo },
        { text: 'Alguien ha dejado puesto el **Low Cut** y le está quitando los graves. Desactívalo.',
          look: ['lowcut-btn'],
          hint: 'En Preamp, el botón Low Cut.',
          check: s => !s.channels[KICK].lowcut.on },
        { text: 'Activa la puerta: botón **Gate**.',
          look: ['gate-btn'],
          hint: 'La sección Gate tiene su botón y su mando de Threshold. View abre todos sus parámetros.',
          check: s => s.channels[KICK].gate.on },
        { text: 'Ajusta el **Threshold** para que la puerta se abra en cada golpe y se cierre entre ellos.',
          look: ['gate-thr', 'gate-view'],
          hint: 'Pulsa View en Gate: verás el nivel que entra y la marca del umbral. Ponla entre el golpe y la caja que se cuela.',
          check: s => s.channels[KICK].gate.on && !gateProblem(s),
          why: s => s.channels[KICK].gate.on ? gateProblem(s) : '' },
        { text: 'Quita el **Solo** para volver a la mezcla de sala.',
          look: ['solo-ch-0', 'clear-solo'],
          hint: 'Puedes pulsar otra vez Solo, o Clear Solo encima del fader Main.',
          check: (s, memo) => !!memo.done[0] && !E.anySolo(s) }
      ]
    },
    {
      id: 'monitor', title: 'Mezcla de monitor',
      goal: 'En el Bus 1, una mezcla para quien canta: mucha voz y menos bajo, sin mover la mezcla de sala.',
      lesson: { tema: 'montaje', sec: 'prueba', label: 'Montaje · Prueba de sonido' },
      setup() {
        const s = E.blank();
        s.sel = { t: 'ch', i: KICK };
        return s;
      },
      steps: [
        { text: 'Pulsa **Select** en el **Bus 1** (Mon voz), en los faders de la derecha.', sticky: true,
          look: ['sel-bus-0'],
          hint: 'La capa de la derecha tiene que ser Bus 1-8.',
          check: s => sel(s, 'bus', 0) },
        { text: 'Activa **Sends on Fader**: los faders de la izquierda pasan a ser los envíos a ese bus.', sticky: true,
          look: ['sof'],
          hint: 'El botón está entre los dos grupos de faders.',
          check: s => s.sof && sel(s, 'bus', 0) },
        { text: 'Pulsa **Solo** en el Bus 1 para escuchar lo que va a oír quien canta.', sticky: true,
          look: ['solo-bus-0'],
          hint: 'Sin Solo estás oyendo la sala, no el monitor.',
          check: s => s.buses[0].solo },
        { text: 'Sube el envío de la **voz** (canal 8) hasta −10 dB o más.',
          look: ['fader-ch-7'],
          hint: 'Con Sends on Fader activo, mueve el fader del canal 8.',
          check: s => s.channels[VOX].sends[0] >= -10 && !s.buses[0].mute && s.buses[0].fader > -20,
          why: s => s.buses[0].mute || s.buses[0].fader <= -20 ? 'El máster del Bus 1 está en Mute o muy bajo: no va a llegar nada al monitor.' : s.channels[VOX].sends[0] < -10 ? notSending(s) : '' },
        { text: 'Añade el **bajo** (canal 4) para que se oiga, pero al menos 6 dB por debajo de la voz.',
          look: ['fader-ch-3'],
          hint: 'El bajo ayuda a afinar; si tapa la voz, no sirve.',
          check: s => { const v = s.channels[VOX].sends[0], b = s.channels[BASS].sends[0]; return v >= -10 && b >= -40 && b <= v - 6; },
          why: s => {
            const v = s.channels[VOX].sends[0], b = s.channels[BASS].sends[0];
            if (b < -40 && notSending(s)) return notSending(s);
            return b > E.OFF && b > v - 6 ? `El bajo (${db(b)}) está demasiado cerca de la voz (${db(v)}).` : b > E.OFF && b < -40 ? 'El bajo está tan bajo que no se va a oír.' : '';
          } },
        { text: 'Apaga **Sends on Fader** y comprueba que la mezcla de sala sigue como estaba.',
          look: ['sof'],
          hint: 'Los faders vuelven a enseñar la mezcla del Main. No deberían haber cambiado.',
          check: (s, memo) => !!memo.done[1] && !s.sof && s.channels[VOX].sends[0] > E.OFF && !E.mixDiff(s, memo.snapshot).length }
      ],
      // Aviso en cualquier momento si la sala se ha movido
      warn: (s, memo) => {
        const d = E.mixDiff(s, memo.snapshot);
        return d.length ? `Ojo, has cambiado la mezcla de sala: ${d.slice(0, 2).join('; ')}${d.length > 2 ? '…' : ''}. Devuélvelo a como estaba.` : '';
      }
    }
  ];
  // Las que llegan con las siguientes fases, para que se vea el recorrido entero
  const LATER = ['DCA', 'Mute group', 'Caza el problema'];

  // Prepara una práctica: su escena y lo que hay que recordar de ella
  function start(p) {
    const state = p.setup();
    return { state, memo: { done: [], snapshot: E.mixSnapshot(state) } };
  }
  // Mira el estado y dice qué pasos están hechos
  function evaluate(p, s, memo) {
    const ok = p.steps.map((step, i) => {
      const now = (step.sticky && memo.done[i]) || !!step.check(s, memo);
      memo.done[i] = now;
      return now;
    });
    const current = ok.indexOf(false);
    return { ok, current, solved: current < 0, why: current < 0 ? '' : p.steps[current].why?.(s, memo) || '', warn: p.warn?.(s, memo) || '' };
  }

  const api = { LIST, LATER, start, evaluate, gateWindow };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Practicas = api;
})();
