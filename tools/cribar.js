// Para cribar los Reels: sirve la web en tu ordenador y cada vídeo lleva un botón «Quitar»
// que lo borra de su <módulo>/feed.json al momento.
//   node tools/cribar.js        y abre http://localhost:8790/isde/reels.html
// Solo escucha en tu equipo. En la web publicada el botón no aparece.
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const PUERTO = +process.env.PORT || 8790;
const CARPETAS = ['deim', 'isde', 'realizacion-tv', 'planificacion-montaje'];
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const quitados = new Map();   // para «Recuperar» mientras esto siga abierto

function cambia({ carpeta, url, quitar }) {
  if (!CARPETAS.includes(carpeta)) return false;
  const archivo = path.join(raiz, carpeta, 'feed.json');
  const lista = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  const clave = carpeta + ' ' + url;
  const i = lista.findIndex(e => e.url === url);
  if (quitar) {
    if (i < 0) return false;
    quitados.set(clave, { entrada: lista[i], i });
    lista.splice(i, 1);
  } else {
    const q = quitados.get(clave);
    if (!q || i >= 0) return false;
    lista.splice(q.i, 0, q.entrada);
  }
  fs.writeFileSync(archivo, lista.length ? '[\n' + lista.map(e => '  ' + JSON.stringify(e)).join(',\n') + '\n]\n' : '[]\n');
  console.log(quitar ? 'quitado   ' : 'recuperado', carpeta, url);
  return true;
}

http.createServer((req, res) => {
  const responde = (estado, cuerpo, tipo = 'text/plain') => { res.writeHead(estado, { 'Content-Type': tipo + '; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(cuerpo); };
  // Que ninguna otra página abierta en el navegador pueda mandar aquí
  const propios = [`localhost:${PUERTO}`, `127.0.0.1:${PUERTO}`];
  if (!propios.includes(req.headers.host)) return responde(403, 'No');
  const ruta = decodeURIComponent(req.url.split('?')[0]);

  if (ruta === '/__cribar') {
    if (req.method === 'GET') return responde(200, '{"cribar":true}', 'application/json');
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json' || req.headers.origin !== 'http://' + req.headers.host) return responde(403, 'No');
    let cuerpo = '';
    req.on('data', d => { cuerpo += d; if (cuerpo.length > 2000) req.destroy(); });
    req.on('end', () => {
      try { responde(cambia(JSON.parse(cuerpo)) ? 200 : 409, ''); } catch (e) { console.error(e.message); responde(500, 'Error'); }
    });
    return;
  }

  const archivo = path.join(raiz, ruta.endsWith('/') ? ruta + 'index.html' : ruta);
  if (!archivo.startsWith(raiz + path.sep) || ruta.includes('/.')) return responde(403, 'No');
  fs.readFile(archivo, (e, datos) => e ? responde(404, 'No está') : responde(200, datos, TIPOS[path.extname(archivo)] || 'application/octet-stream'));
}).listen(PUERTO, '127.0.0.1', () => console.log(`Cribar: http://localhost:${PUERTO}/isde/reels.html   (Ctrl+C para cerrar)`));
