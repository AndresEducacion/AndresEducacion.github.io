// Genera un .pptx por cada <modulo>/slides/*.json, con el mismo diseño que el visor web (el de las diapositivas de Montaje).
// Uso (desde la raíz del repo):  npm --prefix tools install   y luego   node tools/build-decks.js [ruta/al.json ...]
// El visor web (assets/artdeck.js) lee los mismos JSON, así que el contenido se escribe una sola vez.
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');
const JSZip = require('jszip');
const Figuras = require('../assets/figuras.js');

const ROOT = path.resolve(__dirname, '..');
// Colores de las diapositivas de Montaje, en sus versiones oscura y clara (ver .js-slide en assets/artdeck.css)
const DARK = { bg: '14151B', fg: 'ECEAF4', acc: 'A9A8FF', soft: 'AEB1C6', card: '1E2029', edge: '343748', band: '1E2029', dot: '5857D6', foot: '8F93AB' };
const LIGHT = { bg: 'F4F2EC', fg: '17181F', acc: '4A49C9', soft: '4B4E60', card: 'FBFAF6', edge: 'DAD7CC', band: 'E7E4DA', dot: '4A49C9', foot: '4B4E60' };
const HEAD = 'Space Grotesk', BODY = 'DM Sans', MONO = 'JetBrains Mono';
// 10 × 5.625 pulgadas: 1920 px del visor = 10 pulgadas
const X = 0.667, CW = 10 - 2 * X, TOP = 1.58, BOTTOM = 4.98, RADIUS = 0.07;
const px = v => v / 192;

// **negrita** y `código` -> runs de pptxgenjs
function runs(text, base) {
  const { acc, ...opts } = base;
  return String(text).split(/(\*\*.+?\*\*|`.+?`)/).filter(Boolean).map(part => {
    if (part.startsWith('**')) return { text: part.slice(2, -2), options: { ...opts, bold: true } };
    if (part.startsWith('`')) return { text: part.slice(1, -1), options: { ...opts, fontFace: MONO, color: acc } };
    return { text: part, options: { ...opts } };
  });
}
const plain = s => String(s).replace(/\*\*|`/g, '');
// Altura aproximada de un texto: suficiente para repartir el espacio vertical
const lines = (s, w, pt) => Math.max(1, Math.ceil(plain(s).length * pt * 0.5 / 72 / w));
const lh = pt => pt * 1.3 / 72;

function listHeight(items, w, pt) {
  return items.reduce((h, it) => h + lines(it, w - 0.2, pt) * lh(pt) + 0.08, 0.05);
}

function card(pres, slide, c, box, name) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { ...box, rectRadius: RADIUS, fill: { color: c.card }, line: { color: c.edge, width: 1 }, objectName: name });
}

// Portadas y esquemas de assets/figuras.js como formas de PowerPoint, ajustados a la caja y arriba. Devuelve su alto
function addFigure(pres, slide, fig, box) {
  if (!fig || box.h <= 0) return 0;
  const k = Math.min(box.w / px(fig.w), box.h / px(fig.h));
  const u = v => px(v) * k;
  const ox = box.x + (box.w - u(fig.w)) / 2, oy = box.y;
  const color = c => c.replace('#', '').toUpperCase();
  const paint = e => ({
    ...(e.fill && e.fill !== 'none' ? { fill: { color: color(e.fill) } } : {}),
    ...(e.stroke ? { line: { color: color(e.stroke), width: Math.max(0.5, (e.sw || 2) * 0.375 * k), ...(e.dash ? { dashType: 'dash' } : {}) } } : {})
  });
  fig.el.forEach(e => {
    if (e.k === 'r') {
      const w = u(e.w), h = u(e.h);
      slide.addShape(e.rx ? pres.shapes.ROUNDED_RECTANGLE : pres.shapes.RECTANGLE, { x: ox + u(e.x), y: oy + u(e.y), w, h, ...paint(e), ...(e.rx ? { rectRadius: Math.min(u(e.rx), w / 2, h / 2) } : {}) });
    } else if (e.k === 'c') slide.addShape(pres.shapes.OVAL, { x: ox + u(e.cx - e.r), y: oy + u(e.cy - e.r), w: u(2 * e.r), h: u(2 * e.r), ...paint(e) });
    else if (e.k === 'p') {
      const xs = e.pts.map(q => q[0]), ys = e.pts.map(q => q[1]);
      const x0 = Math.min(...xs), y0 = Math.min(...ys);
      slide.addShape(pres.shapes.CUSTOM_GEOMETRY, {
        x: ox + u(x0), y: oy + u(y0), w: Math.max(u(Math.max(...xs) - x0), 0.001), h: Math.max(u(Math.max(...ys) - y0), 0.001),
        points: [...e.pts.map(([a, b]) => ({ x: u(a - x0), y: u(b - y0) })), ...(e.close ? [{ close: true }] : [])], ...paint(e)
      });
    } else {
      const w = u(e.t.length * e.size * (e.mono ? 0.62 : 0.6) + 16), h = u(e.size * 1.4);
      const x = ox + u(e.x) - (e.anchor === 'middle' ? w / 2 : e.anchor === 'end' ? w : 0);
      slide.addText(e.t, { x, y: oy + u(e.y) - h / 2, w, h, margin: 0, wrap: false, valign: 'middle', isTextBox: true, bold: !!e.bold,
        align: e.anchor === 'middle' ? 'center' : e.anchor === 'end' ? 'right' : 'left',
        fontFace: e.mono ? MONO : e.font === 'head' ? HEAD : BODY, fontSize: Math.round(e.size * 0.375 * k * 10) / 10, color: color(e.color) });
    }
  });
  return u(fig.h);
}

// Lista dentro de un bloque: viñetas (o números) nativas de PowerPoint
function addList(slide, c, items, { x, y, w, h, pt, ordered }) {
  const paras = [];
  items.forEach((it, k) => {
    const rs = runs(it, { fontSize: pt, color: c.fg, acc: c.acc, fontFace: BODY });
    rs[0].options.bullet = ordered ? { type: 'number', numberStartAt: k + 1 } : { characterCode: '25AA', indent: 12 };
    rs[0].options.paraSpaceAfter = 5;
    if (k < items.length - 1) rs[rs.length - 1].options.breakLine = true;
    paras.push(...rs);
  });
  slide.addText(paras, { x, y, w, h, valign: 'top', margin: 0, isTextBox: true, objectName: 'Lista' });
}

// Lista suelta: una ficha por punto, con un cuadrado o el número en un círculo. Devuelve la altura que ocupa
function addCards(pres, slide, c, items, { y, max, cols, ordered, width }) {
  const gapX = px(32), cw = (width - gapX * (cols - 1)) / cols;
  const per = Math.ceil(items.length / cols);
  const mark = ordered ? px(46) : px(24), left = 0.14 + mark + 0.11;
  const layout = (pt, pad, gap) => {
    const rows = Array.from({ length: per }, (_, r) => Math.max(...Array.from({ length: cols }, (_, k) => {
      const it = items[k * per + r];
      return it === undefined ? 0 : Math.max(mark + 0.12, lines(it, cw - left - 0.3, pt) * lh(pt) + pad);
    })));
    return { pt, gap, rows, h: rows.reduce((a, b) => a + b + gap, -gap) };
  };
  let l = layout(13, 0.2, 0.09);
  for (const [pt, pad, gap] of [[12.5, 0.16, 0.07], [12, 0.12, 0.06], [11, 0.1, 0.05], [10.5, 0.08, 0.04]]) {
    if (l.h <= max) break;
    l = layout(pt, pad, gap);
  }
  items.forEach((it, i) => {
    const k = Math.floor(i / per), r = i % per;
    const x = X + k * (cw + gapX), top = y + l.rows.slice(0, r).reduce((a, b) => a + b + l.gap, 0), h = l.rows[r];
    card(pres, slide, c, { x, y: top, w: cw, h }, `Ficha ${i + 1}`);
    const my = top + (h - mark) / 2;
    if (ordered) slide.addText(String(i + 1), { shape: pres.shapes.OVAL, x: x + 0.14, y: my, w: mark, h: mark, fill: { color: c.dot }, color: 'F4F2EC', fontFace: BODY, fontSize: 10, bold: true, align: 'center', valign: 'middle', margin: 0, objectName: `Número ${i + 1}` });
    else slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.14, y: my, w: mark, h: mark, rectRadius: 0.03, fill: { color: c.dot }, objectName: `Marca ${i + 1}` });
    slide.addText(runs(it, { fontSize: l.pt, color: c.fg, acc: c.acc, fontFace: BODY }), { x: x + left, y: top, w: cw - left - 0.12, h, margin: 0, valign: 'middle', isTextBox: true, objectName: `Punto ${i + 1}` });
  });
  return l.h;
}

function build(file) {
  const rel = path.relative(ROOT, file);
  const deck = JSON.parse(fs.readFileSync(file, 'utf8'));

  const pres = new pptxgen();
  pres.layout = 'LAYOUT_16x9';
  pres.author = 'Andrés Vidal Martín Martín';
  pres.title = deck.title;
  pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };

  const foot = c => ({ text: { text: deck.title, options: { x: X, y: 5.1, w: 6.5, h: 0.22, fontFace: BODY, fontSize: 9, color: c.foot, margin: 0 } } });
  const kicker = (c, y) => ({ placeholder: { options: { name: 'kicker', type: 'body', x: X, y, w: CW / 1.2, h: 0.25, fontFace: BODY, fontSize: 10, bold: true, color: c.acc, charSpacing: 2, margin: 0 }, text: '' } });
  const title = (c, o) => ({ placeholder: { options: { name: 'title', type: 'title', x: X, fontFace: HEAD, bold: true, color: c.fg, align: 'left', margin: 0, ...o }, text: '' } });
  const long = (deck.slides.find(s => s.type === 'cover')?.title || '').length > 36;

  pres.defineSlideMaster({
    title: 'PORTADA',
    background: { color: DARK.bg },
    objects: [
      kicker(DARK, 0.667),
      title(DARK, { y: 1.2, w: 4.4, h: 2.5, fontSize: long ? 30 : 40, valign: 'bottom' }),
      { placeholder: { options: { name: 'sub', type: 'body', x: X, y: 3.9, w: 4.4, h: 0.9, fontFace: BODY, fontSize: 13.5, color: DARK.soft, valign: 'top', margin: 0 }, text: '' } }
    ]
  });
  for (const [name, c] of [['OSCURA', DARK], ['CLARA', LIGHT]]) {
    pres.defineSlideMaster({
      title: name,
      background: { color: c.bg },
      slideNumber: { x: 8.73, y: 5.1, w: 0.6, h: 0.22, fontFace: BODY, fontSize: 9, color: c.foot, align: 'right' },
      objects: [foot(c), kicker(c, 0.55), title(c, { y: 0.86, w: CW, h: 0.55, fontSize: 25, valign: 'top' })]
    });
  }

  deck.slides.forEach((s, i) => {
    if (s.type === 'cover') {
      const slide = pres.addSlide({ masterName: 'PORTADA' });
      slide.addText(plain(s.k || '').toUpperCase(), { placeholder: 'kicker' });
      slide.addText(plain(s.title), { placeholder: 'title', fit: 'shrink' });
      if (s.text) slide.addText(plain(s.text), { placeholder: 'sub' });
      addFigure(pres, slide, s.fig && Figuras.build(s.fig, 'd'), { x: px(1000), y: px(230), w: px(820), h: px(560) });
      return;
    }
    // Claras y oscuras se alternan; el código y los cierres van siempre en oscuro (igual que en el visor)
    const light = i % 2 === 0 && !s.code && s.type !== 'big';
    const c = light ? LIGHT : DARK;
    const slide = pres.addSlide({ masterName: light ? 'CLARA' : 'OSCURA' });
    if (s.k) slide.addText(plain(s.k).toUpperCase(), { placeholder: 'kicker' });
    slide.addText(plain(s.title || ''), { placeholder: 'title' });

    let y = TOP;
    const noteH = s.note ? lines(s.note, CW - 0.4, 11.5) * lh(11.5) + 0.28 : 0;
    const bottom = BOTTOM - (noteH ? noteH + 0.15 : 0);

    for (const key of ['lead', 'text']) {
      if (!s[key]) continue;
      const pt = 13, h = lines(s[key], CW, pt) * lh(pt) + 0.06;
      slide.addText(runs(s[key], { fontSize: pt, color: c.soft, acc: c.acc, fontFace: BODY }), { x: X, y, w: CW, h, margin: 0, valign: 'top', isTextBox: true, objectName: 'Entradilla' });
      y += h + 0.14;
    }

    // "side" deja una columna a la derecha para el esquema
    const fig = s.fig && Figuras.build(s.fig, light ? 'l' : 'd', s);
    const main = fig && s.side ? CW - px(s.side) - px(32) : CW;
    const bodyTop = y;
    // Sitio que hay que dejar libre si el esquema va debajo
    const reserve = fig && !s.side ? Math.min(CW * fig.h / fig.w, 1.1) + 0.05 : 0;

    if (s.stats) {
      const n = s.stats.length, gap = px(32), cw = (main - gap * (n - 1)) / n;
      s.stats.forEach((st, k) => {
        const x = X + k * (cw + gap);
        card(pres, slide, c, { x, y, w: cw, h: 1.2 }, 'Dato');
        slide.addText(plain(st.v), { x: x + 0.19, y: y + 0.16, w: cw - 0.38, h: 0.55, fontFace: HEAD, bold: true, fontSize: 30, color: c.acc, margin: 0, isTextBox: true });
        slide.addText(plain(st.l), { x: x + 0.19, y: y + 0.77, w: cw - 0.38, h: 0.3, fontFace: BODY, fontSize: 11, color: c.soft, margin: 0, isTextBox: true });
      });
      y += 1.2 + 0.17;
    }

    if (s.items) y += addCards(pres, slide, c, s.items, { y, max: bottom - y - reserve, cols: s.cols || 1, ordered: s.ordered, width: main }) + 0.17;

    if (s.groups) {
      const n = s.groups.length, gap = px(32), cw = (main - gap * (n - 1)) / n;
      let pt = 12.5;
      const need = () => Math.max(...s.groups.map(g => listHeight(g.items, cw - 0.38, pt))) + 0.8;
      while (pt > 10.5 && need() > bottom - y - reserve) pt -= 0.5;
      const h = Math.min(bottom - y - reserve, need());
      s.groups.forEach((g, k) => {
        const x = X + k * (cw + gap);
        card(pres, slide, c, { x, y, w: cw, h }, 'Bloque');
        slide.addText(plain(g.h), { x: x + 0.19, y: y + 0.18, w: cw - 0.38, h: 0.3, fontFace: HEAD, bold: true, fontSize: 13.5, color: c.acc, margin: 0, isTextBox: true });
        addList(slide, c, g.items, { x: x + 0.19, y: y + 0.6, w: cw - 0.38, h: h - 0.72, pt, ordered: g.ordered });
      });
      y += h + 0.17;
    }

    if (s.head && !s.solo) {
      const pt = s.rows.length > 5 ? 11 : 12;
      const colW = s.head.length === 3 ? [1.4, main - 2.4, 1.0] : [main > 7 ? 2.4 : 1.6, main - (main > 7 ? 2.4 : 1.6)];
      if (s.head.length === 3 && s.head[2].length > 6) colW.splice(0, 3, 1.4, 2.2, main - 3.6);
      const border = [{ type: 'none' }, { type: 'none' }, { pt: 1, color: c.edge }, { type: 'none' }];
      const rows = [
        s.head.map(t => ({ text: plain(t), options: { fontFace: BODY, fontSize: pt, bold: true, color: c.fg, fill: { color: c.band }, border } })),
        ...s.rows.map(r => r.map((t, k) => ({ text: runs(t, { fontSize: pt, color: c.fg, acc: c.acc, fontFace: BODY, bold: k === 0 }), options: { border } })))
      ];
      slide.addTable(rows, { x: X, y, w: main, colW, margin: [5, 7, 5, 7], valign: 'top', objectName: 'Tabla' });
      y += s.rows.reduce((h, r) => h + Math.max(...r.map((t, k) => lines(t, colW[k] - 0.2, pt))) * lh(pt) + 0.14, lh(pt) + 0.14) + 0.17;
    }

    if (s.code) {
      const n = s.code.split('\n').length;
      const avail = bottom - y;
      let pt = 11.5;
      const longest = Math.max(...s.code.split('\n').map(l => l.length));
      while (pt > 7.5 && (n * lh(pt) * 0.95 + 0.34 > avail || longest * pt * 0.6 / 72 > main - 0.42)) pt -= 0.5;
      const h = Math.min(avail, n * lh(pt) * 0.95 + 0.34);
      card(pres, slide, c, { x: X, y, w: main, h }, 'Fondo del código');
      slide.addText(s.code, { x: X + 0.21, y: y + 0.14, w: main - 0.42, h: h - 0.28, fontFace: MONO, fontSize: pt, color: c.fg, valign: 'top', margin: 0, lineSpacingMultiple: 0.95, isTextBox: true, objectName: 'Código' });
      y += h + 0.17;
    }

    if (fig && s.side) addFigure(pres, slide, fig, { x: X + main + px(32), y: bodyTop, w: px(s.side), h: bottom - bodyTop });
    else if (fig) {
      if (bottom - y < 0.6) console.warn('  poco sitio para el esquema:', rel, i + 1, (bottom - y).toFixed(2));
      y += addFigure(pres, slide, fig, { x: X, y, w: CW, h: bottom - y }) + 0.12;
    }

    if (s.note) {
      const top = Math.min(y, BOTTOM - noteH);
      slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: X, y: top, w: CW, h: noteH, rectRadius: RADIUS, fill: { color: c.band }, objectName: 'Fondo de la nota' });
      slide.addText(runs(s.note, { fontSize: 11.5, color: c.fg, acc: c.acc, fontFace: BODY }), { x: X + 0.19, y: top, w: CW - 0.38, h: noteH, margin: 0, valign: 'middle', isTextBox: true, objectName: 'Nota' });
    }
  });

  // Arreglos sobre el XML de pptxgenjs:
  // - escribe un <a:pPr> por cada run, y el de los runs con formato anula la viñeta del párrafo: se deja solo el primero;
  // - pone startAt en cada punto numerado y la numeración vuelve a empezar: se deja solo en el primero de cada cuadro de texto.
  const firstOnly = re => xml => { let seen = false; return xml.replace(re, t => seen ? '' : (seen = true, t)); };
  const firstPPr = firstOnly(/<a:pPr\b[^>]*?(?:\/>|>[\s\S]*?<\/a:pPr>)/g);
  const firstStart = xml => { let seen = false; return xml.replace(/ startAt="\d+"/g, t => seen ? '' : (seen = true, t)); };
  const out = file.replace(/\.json$/, '.pptx');
  return pres.write({ outputType: 'nodebuffer' })
    .then(JSZip.loadAsync)
    .then(async zip => {
      for (const name of Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) {
        zip.file(name, (await zip.file(name).async('string'))
          .replace(/<a:p>([\s\S]*?)<\/a:p>/g, (_, inner) => `<a:p>${firstPPr(inner)}</a:p>`)
          .replace(/<p:txBody>[\s\S]*?<\/p:txBody>/g, firstStart));
      }
      fs.writeFileSync(out, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
      console.log('✓', rel.replace(/\.json$/, '.pptx'));
    });
}

function findDecks(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'tools') return [];
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return findDecks(p);
    return path.basename(dir) === 'slides' && e.name.endsWith('.json') ? [p] : [];
  });
}

const files = process.argv.length > 2 ? process.argv.slice(2).map(f => path.resolve(f)) : findDecks(ROOT);
Promise.all(files.map(build)).catch(e => { console.error(e); process.exit(1); });
