// Portadas y esquemas de las presentaciones. Cada figura es una lista de piezas sencillas (rectángulo, círculo,
// polígono y texto) en píxeles de diapositiva, así el visor web (assets/artdeck.js) la dibuja como SVG y
// tools/build-decks.js la convierte en formas editables de PowerPoint. Se usa con "fig" en los .json
// y con <div data-fig="nombre" data-tema="d|l|ud|ul"> en los deck.html.
(() => {
  const V = '#6D6CE6', V2 = '#8E8DF5', V3 = '#5857D6', AM = '#F4B63F', SL = '#3A3F58', INK = '#14151B', ON = '#F4F2EC';
  const TEMAS = {
    d: { fg: '#ECEAF4', soft: '#AEB1C6', card: '#1E2029', edge: '#343748', acc: '#A9A8FF', v: V, am: AM, sl: SL },
    l: { fg: '#17181F', soft: '#4B4E60', card: '#FBFAF6', edge: '#DAD7CC', acc: '#4A49C9', v: V3, am: AM, sl: '#C9C6D9' },
    ud: { fg: '#F6F3EC', soft: '#B9BCC9', card: '#262B3A', edge: '#3D4356', acc: '#F2B134', v: '#6B7590', am: '#F2B134', sl: '#3D4356' },
    ul: { fg: '#1B1F2B', soft: '#5B6070', card: '#FEFCF7', edge: '#E4E0D4', acc: '#C0392B', v: '#1B1F2B', am: '#F2B134', sl: '#C7C9D3' }
  };

  // ---- piezas ----
  const R = (x, y, w, h, fill, o) => ({ k: 'r', x, y, w, h, fill, ...o });
  const C = (cx, cy, r, fill, o) => ({ k: 'c', cx, cy, r, fill, ...o });
  const P = (pts, o) => ({ k: 'p', pts, ...o });
  const L = (x1, y1, x2, y2, stroke, o) => P([[x1, y1], [x2, y2]], { stroke, sw: 4, ...o });
  const T = (x, y, t, o) => ({ k: 't', x, y, t, size: 24, anchor: 'middle', ...o });
  const head = (x, y, ang, color, s = 14) => P([[x, y], [x - s * Math.cos(ang - .5), y - s * Math.sin(ang - .5)], [x - s * Math.cos(ang + .5), y - s * Math.sin(ang + .5)]], { fill: color, close: true });
  const arrow = (x1, y1, x2, y2, color, o) => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    return [L(x1, y1, x2 - 8 * Math.cos(a), y2 - 8 * Math.sin(a), color, o), head(x2, y2, a, color)];
  };
  // Caja con título y, debajo, una explicación corta
  const box = (p, x, y, w, h, title, sub, o = {}) => [
    R(x, y, w, h, o.fill || p.card, { stroke: o.stroke || p.edge, sw: 2, rx: 16 }),
    T(x + w / 2, y + (sub ? h / 2 - 17 : h / 2), title, { size: o.size || 28, bold: true, color: o.color || p.fg }),
    sub ? T(x + w / 2, y + h / 2 + 22, sub, { size: o.sub || 23, color: o.color || p.soft }) : []
  ];
  // Varias cajas en fila unidas por flechas
  const chain = (p, items, { w, y = 0, h = 130, total = 1664, both = false }) => {
    const gap = (total - items.length * w) / (items.length - 1);
    return items.map(([title, sub], i) => {
      const x = i * (w + gap);
      return [box(p, x, y, w, h, title, sub),
        i ? [arrow(x - gap + 8, y + h / 2, x - 8, y + h / 2, p.acc), both ? head(x - gap + 8, y + h / 2, Math.PI, p.acc) : []] : []];
    });
  };
  const wrap = (s, n) => s.split(' ').reduce((l, word) => {
    const last = l[l.length - 1];
    if (last && (last + ' ' + word).length <= n) l[l.length - 1] = last + ' ' + word;
    else l.push(word);
    return l;
  }, []);

  // Lienzo de p5.js de 400 × 400 dibujado a 480, con cinco pelotas
  const canvas = (p, balls, { bg = '#DCDCDC', labels, caption = [] } = {}) => [
    R(20, 0, 480, 480, bg, { stroke: p.edge, sw: 2 }),
    balls.map(([x, color, vx], i) => {
      const cx = 20 + x * 1.2, cy = (100 + i * 50) * 1.2;
      return [C(cx, cy, 18, color || '#6496FF'), vx ? arrow(cx + Math.sign(vx) * 24, cy, cx + vx * 1.2, cy, bg === '#000000' ? '#FFFFFF' : INK) : [],
        labels ? T(490, cy, labels[i], { size: 23, anchor: 'end', color: INK, mono: true }) : []];
    }),
    caption.map((c, i) => T(260, 512 + i * 32, c, { color: i ? p.soft : p.fg, size: 24 }))
  ];

  const clip = (x, y, w, h, fill, t, o = {}) => [R(x, y, w, h, fill, { rx: 8, ...o }), t ? T(x + w / 2, y + h / 2, t, { size: o.size || 22, bold: true, color: o.color || '#FFFFFF' }) : []];

  const F = {
    // ================= PORTADAS (820 × 560) =================
    'portada-deim': () => {
      // Una misma interfaz en tres pantallas
      const screen = (x, y, w, h, cols) => {
        const pad = 14, cw = (w - pad * (cols + 1)) / cols;
        return [R(x, y, w, h, '#1E2029', { stroke: '#8E8DF5', sw: 4, rx: 18 }),
          R(x + pad, y + pad, w - 2 * pad, 34, V, { rx: 8 }),
          Array.from({ length: cols }, (_, i) => [
            R(x + pad + i * (cw + pad), y + 62, cw, (h - 62 - 62) , SL, { rx: 8 })]),
          R(x + pad, y + h - 48, cw, 34, AM, { rx: 8 })];
      };
      return { w: 820, h: 560, el: [screen(0, 40, 560, 350, 3), R(230, 390, 100, 46, SL), R(170, 434, 220, 18, SL, { rx: 9 }),
        screen(470, 210, 240, 320, 2), screen(650, 290, 170, 270, 1)] };
    },
    'portada-p5': () => ({ w: 820, h: 560, el: [
      R(0, 0, 780, 560, '#1E2029', { stroke: '#343748', sw: 2, rx: 18 }),
      [0, 1, 2].map(i => C(32 + i * 32, 32, 9, [V, AM, SL][i])),
      [1, 2, 3, 4, 5].map(i => L(i * 130, 66, i * 130, 560, '#2B2E3B', { sw: 2 })),
      [1, 2, 3].map(i => L(0, 66 + i * 130, 780, 66 + i * 130, '#2B2E3B', { sw: 2 })),
      C(195, 262, 108, V), R(330, 310, 200, 160, AM, { rx: 10 }), P([[590, 110], [720, 340], [460, 340]], { fill: V2, close: true }),
      L(590, 456, 590, 456 - 1, ON), P([[600, 420], [600, 500], [622, 478], [640, 518], [662, 508], [644, 470], [674, 468]], { fill: ON, close: true }),
      T(520, 520, 'mouseX, mouseY', { size: 26, color: '#AEB1C6', mono: true })
    ] }),
    'portada-ia': () => {
      // La trayectoria de las pelotas y las cuatro iteraciones
      const rows = [[90, V, 130], [190, V2, 420], [290, AM, 260], [390, '#E86E8C', 600]];
      return { w: 820, h: 560, el: [
        R(0, 0, 790, 470, '#1E2029', { stroke: '#343748', sw: 2, rx: 18 }),
        rows.map(([y, color, x], i) => [L(36, y, 754, y, color, { sw: 3, dash: true }), C(x, y, 34, color),
          arrow(x + (i % 2 ? -46 : 46), y, x + (i % 2 ? -110 : 110), y, color)]),
        [1, 2, 3, 4].map((n, i) => clip(i * 200, 496, 186, 64, [V, V2, AM, SL][i], `Iteración ${n}`, { color: i === 2 ? INK : '#FFFFFF' }))
      ] };
    },
    'portada-isde': () => {
      const hs = [130, 250, 190, 330, 420, 300, 370, 220, 280, 160, 100];
      return { w: 820, h: 560, el: [
        hs.map((h, i) => [R(i * 48, 480 - h, 34, h, i === 4 ? AM : i % 3 ? V : V2, { rx: 8 })]),
        R(0, 496, 514, 14, SL, { rx: 7 }),
        R(560, 60, 250, 450, '#1E2029', { stroke: '#3A3F58', sw: 4, rx: 24 }),
        C(685, 170, 62, SL), C(685, 170, 24, AM), C(685, 370, 104, SL), C(685, 370, 70, V), C(685, 370, 28, '#1E2029')
      ] };
    },
    'portada-prtv': () => ({ w: 820, h: 560, el: [
      R(0, 0, 800, 420, '#1E2029', { stroke: '#8E8DF5', sw: 4, rx: 18 }),
      R(36, 32, 190, 44, '#D8434E', { rx: 8 }), T(131, 54, 'DIRECTO', { size: 24, bold: true, color: '#FFFFFF' }),
      C(740, 62, 30, AM), R(470, 110, 290, 180, SL, { rx: 10, stroke: V2, sw: 3 }),
      R(36, 286, 520, 56, V, { rx: 8 }), R(36, 346, 360, 34, ON, { rx: 6 }), R(0, 390, 800, 30, AM),
      [0, 1, 2].map(i => [R(i * 270, 448, 260, 112, '#1E2029', { stroke: '#343748', sw: 3, rx: 12 }),
        C(i * 270 + 30, 478, 9, i ? SL : '#D8434E'), R(i * 270 + 24, 522, 150 + i * 30, 18, [V, AM, SL][i], { rx: 6 })])
    ] }),
    'portada-transiciones': () => ({ w: 820, h: 560, el: [
      // Dos clips que se funden en el corte
      L(0, 196, 820, 196, '#3A3F58', { sw: 2 }), L(0, 386, 820, 386, '#3A3F58', { sw: 2 }),
      R(0, 90, 500, 96, V, { rx: 12 }), R(320, 90, 500, 96, AM),
      P([[320, 90], [500, 90], [500, 186], [320, 90]], { fill: V, close: true }), P([[320, 90], [500, 186], [320, 186]], { fill: V, close: true }),
      L(320, 90, 500, 186, ON, { sw: 5 }),
      R(0, 280, 560, 96, SL, { rx: 12 }), R(380, 280, 440, 96, '#5857D6', { rx: 12 }),
      P([[380, 376], [560, 280], [560, 376]], { fill: '#5857D6', close: true }),
      L(380, 376, 560, 280, ON, { sw: 5 }),
      L(410, 40, 410, 450, ON, { sw: 4 }), C(410, 40, 16, ON),
      T(410, 500, 'Cross Dissolve · Constant Power', { size: 28, color: '#AEB1C6' })
    ] }),

    // ================= DEIM =================
    'flujo-proyecto': p => ({ w: 1664, h: 200, el: [
      chain(p, [['Idea', 'qué quieres hacer'], ['Prototipo', 'una primera versión'], ['Test', 'se prueba con usuarios'], ['Publicación', 'llega al público']], { w: 350 }),
      P([[1051, 130], [1051, 162], [613, 162], [613, 142]], { stroke: p.am, sw: 4 }), head(613, 132, -Math.PI / 2, p.am),
      T(832, 188, 'si falla, se corrige y se vuelve a probar', { size: 22, color: p.soft })
    ] }),
    'multidispositivo': p => {
      const screen = (x, y, w, h, cols, name) => {
        const pad = 10, cw = (w - pad * (cols + 1)) / cols;
        return [R(x, y, w, h, p.card, { stroke: p.v, sw: 3, rx: 14 }), R(x + pad, y + pad, w - 2 * pad, 24, p.v, { rx: 6 }),
          Array.from({ length: cols }, (_, i) => [R(x + pad + i * (cw + pad), y + 44, cw, h - 44 - 44, p.sl, { rx: 6 })]),
          R(x + pad, y + h - 34, cw, 24, p.am, { rx: 6 }), T(x + w / 2, y + h + 26, name, { size: 23, color: p.soft })];
      };
      return { w: 560, h: 540, el: [screen(40, 0, 480, 250, 3, 'PC: tres columnas'), screen(40, 300, 280, 190, 2, 'Tablet: dos'), screen(390, 290, 130, 200, 1, 'Móvil: una')] };
    },
    'interaccion': p => ({ w: 1664, h: 150, el: chain(p, [['Alguien hace algo', 'clic, tecla, movimiento…'], ['El programa lo detecta', 'un evento'], ['Algo cambia', 'imagen, sonido o posición']], { w: 450 }) }),
    'externos': p => ({ w: 1664, h: 150, el: chain(p, [['Dispositivo externo', 'sensor, mando, placa…'], ['Comunicación', 'entradas, salidas y protocolo'], ['Tu aplicación', 'usa los datos recibidos']], { w: 450, both: true }) }),
    'niveles-nota': p => ({ w: 1664, h: 300, el: [
      [[0, 70, p.sl, '5', 'Conceptos básicos', 'y que funcione sin errores', p.fg],
        [564, 35, p.v, '9', '+ un elemento avanzado', 'que no se haya visto en clase', '#FFFFFF'],
        [1128, 0, p.am, '10', '+ claridad y exposición', 'lo explicas y respondes', INK]].map(([x, top, fill, n, a, b, color]) => [
        R(x, top, 536, 300 - top, fill, { rx: 18 }),
        T(x + 268, top + 62, n, { size: 72, bold: true, color, font: 'head' }),
        T(x + 268, 222, a, { size: 28, bold: true, color }), T(x + 268, 262, b, { size: 23, color })])
    ] }),
    'codigo-canvas': p => ({ w: 1300, h: 236, el: [
      R(0, 0, 600, 196, p.card, { stroke: p.edge, sw: 2, rx: 16 }),
      ['function draw() {', '  circle(200, 200, 80);', '}'].map((t, i) => T(40, 48 + i * 50, t, { size: 32, anchor: 'start', color: i === 1 ? p.acc : p.fg, mono: true })),
      T(300, 222, 'lo escribes…', { color: p.soft, size: 26 }), arrow(660, 98, 960, 98, p.acc, { sw: 7 }),
      R(1020, 0, 196, 196, '#DCDCDC'), C(1118, 98, 20, '#FFFFFF', { stroke: '#000000', sw: 2 }),
      T(1118, 222, '…y lo ves', { color: p.soft, size: 26 })
    ] }),
    'canvas-juntas': p => ({ w: 520, h: 560, el: canvas(p, [[50, 0, 50], [50, 0, 50], [50, 0, 50], [50, 0, 50], [50, 0, 50]], { caption: ['Las cinco comparten x y speed', 'van a la vez'] }) }),
    'canvas-bucle': p => ({ w: 520, h: 560, el: canvas(p, [[60], [190], [120], [230], [90]], { labels: [0, 1, 2, 3, 4].map(i => `i=${i}  y=${100 + i * 50}`), caption: ['Una vuelta del bucle, una pelota', 'y = 100 + i * 50'] }) }),
    'canvas-color': p => ({ w: 520, h: 560, el: [
      canvas(p, [[70, '#E8564E', 0], [385, '#4FC3A1', -50], [160, '#F4B63F', 0], [260, '#C77DFF', 0], [15, '#5AA9F4', 50]], { bg: '#000000', caption: ['Al tocar un borde', 'cambia de sentido y de color'] })
    ] }),
    'arrays': p => {
      const xs = [82, 240, 133, 310, 56], sp = [2, 4, 1, 3, 2];
      return { w: 520, h: 560, el: [
        [['i', 40], ['xs[i]', 150], ['speeds[i]', 290]].map(([t, x]) => T(x, 20, t, { bold: true, color: p.acc, mono: true })),
        xs.map((x, i) => { const y = 50 + i * 80; return [
          T(40, y + 32, String(i), { color: p.soft, mono: true }),
          clip(90, y, 120, 64, p.card, String(x), { color: p.fg, stroke: p.edge, sw: 2 }),
          clip(230, y, 120, 64, p.card, String(sp[i]), { color: p.fg, stroke: p.edge, sw: 2 }),
          C(390, y + 32, 18, '#6496FF'), arrow(414, y + 32, 414 + sp[i] * 24, y + 32, p.acc)]; }),
        T(260, 490, 'Mismo índice = misma pelota', { color: p.fg }), T(260, 524, 'valores de ejemplo', { size: 22, color: p.soft })
      ] };
    },
    'borde': p => ({ w: 1664, h: 200, el: [
      R(132, 40, 1400, 116, '#DCDCDC'),
      [[176, 'x = 15'], [1488, 'x = width − 15']].map(([cx, t]) => [C(cx, 98, 44, '#6496FF'),
        L(cx, 32, cx, 164, INK, { sw: 2, dash: true }), T(cx, 16, t, { color: p.fg, mono: true, size: 26 })]),
      L(132, 98, 176, 98, INK, { sw: 4 }), L(1488, 98, 1532, 98, INK, { sw: 4 }),
      T(132, 184, 'borde: 0', { anchor: 'start', color: p.soft }), T(1532, 184, 'borde: width (400)', { anchor: 'end', color: p.soft }),
      arrow(280, 80, 1380, 80, INK), arrow(1380, 122, 280, 122, INK),
      T(832, 58, 'radio = 15', { color: INK }), T(832, 144, 'al llegar: speed = -speed', { color: INK, mono: true })
    ] }),

    // ================= ISDE =================
    'cadena-sonido': p => ({ w: 1664, h: 200, el: [
      chain(p, [['Fuentes', 'micro, instrumento, DJ'], ['Mesa', 'mezcla y equilibra'], ['Procesado', 'EQ y dinámica'], ['Amplificación', 'da potencia'], ['Altavoces', 'PA y monitores']], { w: 280 }),
      T(832, 178, 'La señal va siempre en este sentido: si no suena, se revisa eslabón a eslabón.', { color: p.soft })
    ] }),

    // ================= PRTV =================
    'escaleta-tv': p => {
      const seg = [['Cabecera', 130], ['Saludo', 130], ['Sumario', 160], ['Portada', 220], ['Bloques temáticos', 520], ['Noticia final', 200], ['Despedida', 160], ['Salida', 130]];
      let x = 0;
      return { w: 1664, h: 200, el: [
        seg.map(([t, w], i) => { const at = x; x += w + 2; const hot = i === 3 || i === 5;
          return clip(at, 110, w, 90, i === 4 ? p.v : hot ? p.am : p.sl, t, { size: 22, color: i === 4 ? '#FFFFFF' : hot ? INK : p.fg }); }),
        P(Array.from({ length: 53 }, (_, i) => [648 + i * 10, 62 - 32 * Math.sin(i / 52 * Math.PI * 5)]), { stroke: p.acc, sw: 5 }),
        T(620, 62, 'interés: sube y baja', { anchor: 'end', color: p.soft })
      ] };
    },
    'formulas': p => ({ w: 1664, h: 200, el: [
      T(0, 45, 'Entradilla + VTR', { anchor: 'start', bold: true, color: p.fg }),
      clip(330, 0, 390, 90, p.v, 'Presentador: entradilla'), clip(726, 0, 938, 90, p.sl, 'VTR: la pieza grabada', { color: p.fg }),
      T(0, 155, 'DTO + colas + total', { anchor: 'start', bold: true, color: p.fg }),
      clip(330, 110, 300, 90, p.v, 'DTO: presentador'), clip(636, 110, 600, 90, p.sl, 'Colas: imágenes bajo su voz', { color: p.fg }), clip(1242, 110, 422, 90, p.am, 'Total: declaración', { color: INK })
    ] }),
    'grafismo': p => ({ w: 620, h: 420, el: [
      R(0, 0, 620, 420, '#232634', { stroke: p.edge, sw: 3, rx: 14 }),
      clip(20, 20, 260, 44, '#D8434E', 'Localizador', { size: 22 }),
      C(560, 56, 36, AM), T(560, 56, 'TV', { bold: true, color: INK }), T(560, 112, 'Identificativo', { size: 21, color: '#FFFFFF' }),
      clip(360, 140, 240, 140, SL, 'Ventana (PiP)', { stroke: V2, sw: 3 }),
      clip(20, 296, 400, 52, V, 'Rótulo de total'), R(0, 364, 620, 44, AM), T(310, 386, 'Barra o scroll  ▸▸▸', { bold: true, color: INK, size: 22 })
    ] }),
    'toma-montable': p => ({ w: 1664, h: 150, el: [
      T(0, 16, 'Una toma que se pueda montar:', { anchor: 'start', bold: true, color: p.fg }),
      clip(0, 46, 420, 90, p.sl, 'Fijo · 3–5 s', { color: p.fg }), clip(426, 46, 560, 90, p.v, 'Paneo o movimiento'),
      clip(992, 46, 420, 90, p.sl, 'Fijo · 3–5 s', { color: p.fg }), clip(1418, 46, 246, 90, p.am, '+ 5 s de cola', { color: INK })
    ] }),
    'pistas': p => ({ w: 600, h: 340, el: [
      [['Vídeo', 40], ['Canal 1', 130], ['Canal 2', 220]].map(([t, y]) => T(0, y + 35, t, { anchor: 'start', bold: true, color: p.fg, size: 22 })),
      [0, 1, 2].map(i => clip(100 + i * 122, 40, 118, 70, p.sl, 'recurso', { color: p.fg, size: 21 })), clip(466, 40, 134, 70, p.am, 'último', { color: INK, size: 21 }),
      R(100, 130, 68, 70, p.card, { stroke: p.edge, sw: 2, rx: 8 }), T(134, 165, '2 s', { size: 22, color: p.soft }),
      clip(172, 130, 110, 70, p.v, 'off', { size: 21 }), clip(286, 130, 110, 70, p.am, 'total', { color: INK, size: 21 }), clip(400, 130, 62, 70, p.v, 'off', { size: 21 }),
      clip(100, 220, 500, 70, p.sl, 'ambiente, por debajo', { color: p.fg, size: 21 }),
      L(466, 24, 600, 24, p.acc, { sw: 4 }), T(533, 8, 'coleo 2–3 s', { size: 21, color: p.acc }),
      T(300, 320, 'La voz va en el canal 1; el ambiente, en el 2', { size: 22, color: p.soft })
    ] }),
    'escaleta-num': p => ({ w: 1664, h: 160, el: [
      [['10', 0, p.sl], ['20', 280, p.sl], ['25', 560, p.am], ['30', 840, p.sl], ['40', 1120, p.sl], ['50', 1400, p.sl]].map(([n, x, f], i) =>
        clip(x, 0, 264, 100, f, i === 2 ? '25 · imprevisto' : `${n} · noticia`, { color: i === 2 ? INK : p.fg, size: 25 })),
      T(832, 140, 'Numerar de 10 en 10 deja hueco para que una noticia entre sin renumerar nada.', { color: p.soft })
    ] }),
    // Usa las filas de la tabla de la diapositiva: [perfil, función]
    'organigrama': (p, s) => {
      const r = s.rows, node = (x, y, w, row, fill, color) => [R(x, y, w, 150, fill || p.card, { stroke: p.edge, sw: 2, rx: 16 }),
        T(x + w / 2, y + 36, row[0], { size: 28, bold: true, color: color || p.fg }),
        wrap(row[1], 42).map((l, i) => T(x + w / 2, y + 86 + i * 32, l, { color: color || p.soft, size: 23 }))];
      const cx = [262, 832, 1402];
      return { w: 1664, h: 600, el: [
        node(552, 0, 560, r[0], p.v, '#FFFFFF'),
        L(832, 150, 832, 190, p.acc), L(cx[0], 190, cx[2], 190, p.acc), cx.map(x => L(x, 190, x, 240, p.acc)),
        ['Contenidos', 'Realización', 'Producción'].map((t, i) => T(cx[i] + 14, 215, t, { anchor: 'start', size: 22, bold: true, color: p.acc })),
        node(0, 240, 524, r[1]), node(570, 240, 524, r[3]), node(1140, 240, 524, r[5]),
        L(cx[0], 390, cx[0], 440, p.acc), L(cx[1], 390, cx[1], 440, p.acc),
        node(0, 440, 524, r[2]), node(570, 440, 524, r[4])
      ] };
    },

    // ================= MONTAJE: Premiere paso a paso =================
    'razor-ripple': p => ({ w: 1664, h: 130, el: [
      T(0, 16, 'Razor: parte el clip, nada se mueve', { anchor: 'start', color: p.soft }),
      clip(0, 44, 396, 80, p.v, 'clip (parte 1)'), clip(404, 44, 376, 80, p.v, 'clip (parte 2)'), L(400, 32, 400, 130, p.am, { sw: 6 }),
      T(884, 16, 'Ripple: acorta y el resto se desplaza', { anchor: 'start', color: p.soft }),
      clip(884, 44, 320, 80, p.v, 'clip 1'), clip(1210, 44, 300, 80, V2, 'clip 2'),
      R(1516, 44, 148, 80, p.card, { stroke: p.edge, sw: 3, dash: true, rx: 8 }), arrow(1640, 84, 1530, 84, p.am, { sw: 6 })
    ] }),
    'ducking': p => ({ w: 1664, h: 140, el: [
      T(0, 25, 'Voz', { anchor: 'start', bold: true, color: p.fg }), T(0, 100, 'Música', { anchor: 'start', bold: true, color: p.fg }),
      clip(430, 0, 320, 50, p.am, 'Dialogue', { color: INK }), clip(1060, 0, 360, 50, p.am, 'Dialogue', { color: INK }),
      P([[150, 74], [390, 74], [440, 128], [750, 128], [800, 74], [1020, 74], [1070, 128], [1420, 128], [1470, 74], [1664, 74]], { stroke: p.acc, sw: 6 }),
      [390, 440, 750, 800, 1020, 1070, 1420, 1470].map((x, i) => { const y = [74, 128, 128, 74][i % 4]; return P([[x, y - 11], [x + 11, y], [x, y + 11], [x - 11, y]], { fill: p.am, close: true }); })
    ] }),

    // ================= MONTAJE: transiciones =================
    'alineacion': p => ({ w: 1664, h: 130, el: [
      [['Center at Cut', -70], ['Start at Cut', 0], ['End at Cut', -140]].map(([t, dx], i) => {
        const x = i * 582;
        return [clip(x, 36, 246, 62, p.sl, 'A', { color: p.fg }), clip(x + 254, 36, 246, 62, p.sl, 'B', { color: p.fg }),
          R(x + 250 + dx, 26, 140, 82, V, { rx: 8 }), L(x + 250 + dx + 8, 100, x + 250 + dx + 132, 34, '#FFFFFF', { sw: 4 }),
          L(x + 250, 6, x + 250, 112, p.am, { sw: 5 }), T(x + 250, 126, t, { size: 23, bold: true, color: p.fg })];
      })
    ] }),
    'rolling': p => ({ w: 700, h: 110, el: [
      clip(0, 20, 346, 70, p.sl, 'A', { color: p.fg }), clip(354, 20, 346, 70, V, 'B'),
      L(350, 4, 350, 106, p.am, { sw: 6 }), arrow(344, 55, 270, 55, p.am, { sw: 6 }), arrow(356, 55, 430, 55, p.am, { sw: 6 })
    ] }),
    'slide-efecto': p => ({ w: 700, h: 110, el: [
      clip(0, 20, 346, 70, p.sl, 'A', { color: p.fg }), clip(354, 20, 346, 70, p.sl, 'B', { color: p.fg }),
      R(370, 12, 130, 86, V, { rx: 8 }), L(350, 4, 350, 106, p.am, { sw: 6 }),
      arrow(364, 55, 300, 55, p.fg, { sw: 6 }), arrow(506, 55, 580, 55, p.fg, { sw: 6 })
    ] }),
    ...Object.fromEntries([
      ['crossfade-gain', t => 1 - t], ['crossfade-power', t => Math.cos(t * Math.PI / 2)], ['crossfade-exp', t => Math.pow(1 - t, 2.6)]
    ].map(([name, f]) => [name, p => {
      const curve = g => Array.from({ length: 41 }, (_, i) => [20 + i * 11.5, 130 - 120 * g(i / 40)]);
      return { w: 500, h: 170, el: [
        L(20, 8, 20, 132, p.edge, { sw: 3 }), L(20, 132, 482, 132, p.edge, { sw: 3 }),
        P(curve(f), { stroke: p.v, sw: 6 }), P(curve(t => f(1 - t)), { stroke: AM, sw: 6 }),
        T(20, 156, 'sale', { anchor: 'start', size: 22, color: p.acc }), T(480, 156, 'entra', { anchor: 'end', size: 22, color: p.fg })
      ] };
    }])),

    // ================= MONTAJE: UT 2 =================
    'corte': p => ({ w: 460, h: 100, el: [R(0, 10, 228, 76, p.v, { rx: 6 }), R(232, 10, 228, 76, p.am, { rx: 6 })] }),
    'encadenado': p => ({ w: 460, h: 100, el: [R(0, 10, 300, 76, p.v, { rx: 6 }), R(160, 10, 300, 76, p.am, { rx: 6 }),
      P([[160, 10], [300, 86], [160, 86]], { fill: p.v, close: true }), L(160, 10, 300, 86, '#FFFFFF', { sw: 4 })] }),
    'fundido': p => ({ w: 460, h: 100, el: [R(0, 10, 190, 76, p.v, { rx: 6 }), R(270, 10, 190, 76, p.am, { rx: 6 }), R(190, 10, 80, 76, '#000000'),
      P([[120, 10], [190, 10], [190, 86]], { fill: '#000000', close: true }), P([[270, 10], [340, 10], [270, 86]], { fill: '#000000', close: true })] }),
    'ritmo-rapido': p => ({ w: 700, h: 44, el: Array.from({ length: 18 }, (_, i) => R(i * 39, 0, i % 3 ? 33 : 33, 44, i % 2 ? p.v : p.am, { rx: 4 })) }),
    'ritmo-lento': p => ({ w: 700, h: 44, el: [[0, 260], [266, 200], [472, 228]].map(([x, w], i) => R(x, 0, w, 44, i % 2 ? p.v : p.am, { rx: 4 })) }),
    'lineal': p => ({ w: 360, h: 100, el: [[1, 2, 3, 4].map((n, i) => clip(i * 92, 30, 84, 56, p.v, String(n))), arrow(0, 10, 360, 10, p.acc)] }),
    'invertido': p => ({ w: 360, h: 100, el: [[3, 1, 2, 4].map((n, i) => clip(i * 92, 30, 84, 56, i ? p.v : p.am, String(n), { color: i ? '#FFFFFF' : INK })),
      P([[134, 24], [134, 8], [42, 8], [42, 18]], { stroke: p.acc, sw: 4 }), head(42, 28, Math.PI / 2, p.acc)] }),
    'paralelo': p => ({ w: 360, h: 100, el: ['1950', '2000', '1950', '2000'].map((t, i) => clip(i * 92, 22 + (i % 2) * 8, 84, 56, i % 2 ? p.am : p.v, t, { color: i % 2 ? INK : '#FFFFFF', size: 21 })) }),
    'alterno': p => ({ w: 360, h: 100, el: [
      ['A', 'B', 'A', 'B'].map((t, i) => clip(i * 66, i % 2 ? 54 : 4, 60, 42, i % 2 ? p.am : p.v, t, { color: i % 2 ? INK : '#FFFFFF', size: 21 })),
      clip(284, 29, 76, 42, p.sl, 'A+B', { color: p.fg, size: 21 }), arrow(264, 50, 282, 50, p.acc)
    ] }),
    'angulo': p => {
      const cam = (deg, n) => {
        const a = (90 + deg) * Math.PI / 180, x = 260 + 250 * Math.cos(a), y = 130 + 250 * Math.sin(a);
        return [L(260, 130, x, y, p.sl, { sw: 3, dash: true }), C(x, y, 38, n === 1 ? p.v : p.am), T(x, y, `C${n}`, { bold: true, color: n === 1 ? '#FFFFFF' : INK }),
          ];
      };
      return { w: 520, h: 470, el: [
        C(260, 130, 70, p.card, { stroke: p.fg, sw: 4 }), T(260, 130, 'Sujeto', { bold: true, color: p.fg }),
        cam(0, 1), cam(-40, 2),
        P(Array.from({ length: 21 }, (_, i) => { const a = (90 - i * 2) * Math.PI / 180; return [260 + 150 * Math.cos(a), 130 + 150 * Math.sin(a)]; }), { stroke: p.acc, sw: 6 }),
        T(372, 280, '30–45°', { anchor: 'start', size: 32, bold: true, color: p.acc }),
        T(260, 448, 'Menos de eso parece un salto', { color: p.soft })
      ] };
    }
  };

  // ---- SVG para el visor ----
  const flat = a => a.flat(Infinity).filter(Boolean);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const n = v => Math.round(v * 10) / 10;
  const stroke = o => o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 2}"${o.dash ? ' stroke-dasharray="10 8"' : ''}` : '';
  const FONTS = { mono: "'JetBrains Mono','Courier New',monospace", head: "'Space Grotesk',Arial,sans-serif" };
  function build(name, tema = 'd', data) {
    if (!F[name]) return null;
    const fig = F[name](TEMAS[tema] || TEMAS.d, data);
    return { w: fig.w, h: fig.h, el: flat(fig.el) };
  }
  function svg(name, tema, data) {
    const fig = build(name, tema, data);
    if (!fig) return '';
    const body = fig.el.map(e => {
      if (e.k === 'r') return `<rect x="${n(e.x)}" y="${n(e.y)}" width="${n(e.w)}" height="${n(e.h)}" rx="${e.rx || 0}" fill="${e.fill}"${stroke(e)}/>`;
      if (e.k === 'c') return `<circle cx="${n(e.cx)}" cy="${n(e.cy)}" r="${n(e.r)}" fill="${e.fill}"${stroke(e)}/>`;
      if (e.k === 'p') return `<${e.close ? 'polygon' : 'polyline'} points="${e.pts.map(q => q.map(n).join(',')).join(' ')}" fill="${e.fill || 'none'}"${stroke(e)} stroke-linejoin="round"/>`;
      const font = e.mono ? FONTS.mono : e.font ? FONTS[e.font] : '';
      return `<text x="${n(e.x)}" y="${n(e.y)}" text-anchor="${e.anchor}" dominant-baseline="central" xml:space="preserve" fill="${e.color}" font-size="${e.size}" font-weight="${e.bold ? 700 : 400}"${font ? ` style="font-family:${font}"` : ''}>${esc(e.t)}</text>`;
    }).join('');
    return `<svg class="fig" viewBox="-4 -4 ${fig.w + 8} ${fig.h + 8}" preserveAspectRatio="xMidYMin meet" role="img" aria-label="${esc(fig.el.filter(e => e.k === 't').map(e => e.t).join(', ') || 'Ilustración')}">${body}</svg>`;
  }

  const api = { build, svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.Figuras = api;
})();
