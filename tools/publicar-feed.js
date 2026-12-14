// Pasa a los Reels de la web lo que has marcado en el organizador de Instagram (igStractorApp).
//
// En el organizador: marca la publicación como «útil» y ponle de etiqueta el módulo (deim, isde, prtv o montaje),
// o módulo y tema (isde:sonido2). Una línea de las notas que empiece por «web:» sale como texto del vídeo.
// Después:
//   node tools/publicar-feed.js --prueba     enseña lo que cambiaría, sin escribir
//   node tools/publicar-feed.js              escribe los <módulo>/feed.json (luego se revisan y se suben con git)
//
// La base de datos se abre solo para leer. De ella sale a la web únicamente la dirección, la cuenta de Instagram,
// el tema y las líneas «web:»; ni el resto de las notas ni el pie de foto.
// Las entradas escritas a mano en feed.json se respetan; las que vienen del organizador llevan "ig": true y
// desaparecen de la web si les quitas la etiqueta o dejan de ser útiles.
// Si el organizador no está en ../../igStractorApp, se indica con la variable IGSTRACTOR.
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const organizador = process.env.IGSTRACTOR || path.resolve(raiz, '../../igStractorApp');
const prueba = process.argv.includes('--prueba');
const MODULOS = { deim: 'deim', isde: 'isde', prtv: 'realizacion-tv', montaje: 'planificacion-montaje' };

const Database = require(path.join(organizador, 'node_modules', 'better-sqlite3'));
const db = new Database(path.join(organizador, 'data', 'igstractor.db'), { readonly: true, fileMustExist: true });

const filas = db.prepare(`
  SELECT i.ig_url, i.username, i.notes, t.name AS tag
  FROM items i JOIN item_tags it ON it.item_id = i.id JOIN tags t ON t.id = it.tag_id
  WHERE i.status = 'useful'
  ORDER BY i.ig_timestamp DESC`).all();

// La dirección limpia, sin los parámetros de seguimiento que pueda traer
function limpia(url) {
  const m = url.match(/instagram\.com\/(?:[\w.]+\/)?(reel|p|tv)\/([\w-]+)/);
  return m ? `https://www.instagram.com/${m[1]}/${m[2]}/` : null;
}
const codigo = url => (url.match(/instagram\.com\/(?:[\w.]+\/)?(?:reel|p|tv)\/([\w-]+)/) || [])[1] || url;

function temasDe(carpeta) {
  const ventana = {};
  new Function('window', fs.readFileSync(path.join(raiz, carpeta, 'assets', 'modulo.js'), 'utf8'))(ventana);
  return new Set(ventana.MODULO.temas.map(t => t.id));
}

for (const [etiqueta, carpeta] of Object.entries(MODULOS)) {
  const temas = temasDe(carpeta);
  const nuevas = new Map();
  for (const f of filas) {
    const [mod, tema] = f.tag.split(':').map(s => s.trim());
    const url = mod === etiqueta && limpia(f.ig_url);
    if (!url) continue;
    if (tema && !temas.has(tema)) console.warn(`  aviso: «${f.tag}» no es un tema de ${etiqueta} (hay: ${[...temas].join(', ')})`);
    const nota = (f.notes || '').split('\n').filter(l => /^\s*web:/i.test(l)).map(l => l.replace(/^\s*web:\s*/i, '')).join(' ').trim();
    const e = nuevas.get(url) || { url, ig: true };
    if (f.username) e.autor = f.username;
    if (tema && temas.has(tema)) e.tema = tema;
    if (nota) e.nota = nota;
    nuevas.set(url, e);
  }

  const archivo = path.join(raiz, carpeta, 'feed.json');
  const antes = fs.existsSync(archivo) ? JSON.parse(fs.readFileSync(archivo, 'utf8')) : [];
  const aMano = antes.filter(e => !e.ig);
  const yaEstan = new Set(aMano.map(e => codigo(e.url)));
  // Lo último que se ha guardado en Instagram sale primero
  const lista = [...[...nuevas.values()].filter(e => !yaEstan.has(codigo(e.url))), ...aMano];

  const texto = lista.length ? '[\n' + lista.map(e => '  ' + JSON.stringify(e)).join(',\n') + '\n]\n' : '[]\n';
  const viejo = new Set(antes.map(e => e.url)), ahora = new Set(lista.map(e => e.url));
  const mas = lista.filter(e => !viejo.has(e.url)).length, menos = antes.filter(e => !ahora.has(e.url)).length;
  const cambia = JSON.stringify(antes) !== JSON.stringify(lista);
  console.log(`${etiqueta.padEnd(8)} ${String(lista.length).padStart(3)} vídeos  +${mas} −${menos}${cambia ? '' : '  (sin cambios)'}`);
  if (cambia && !prueba) fs.writeFileSync(archivo, texto);
}
if (prueba) console.log('Prueba: no se ha escrito nada.');
