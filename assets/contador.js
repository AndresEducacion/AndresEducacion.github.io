// Contador de visitas con GoatCounter: sin cookies ni datos personales.
// Para activarlo, escribe en CODIGO el de la cuenta (lo de delante en «tucodigo.goatcounter.com»).
// Mientras esté vacío no carga nada ni sale ninguna petición. En local GoatCounter no cuenta.
(() => {
  const CODIGO = 'andresvidalmartinmartin';
  if (!CODIGO) return;
  // Las apps del escritorio (Mesa, Reels, Banco…) son páginas dentro de un marco: que también cuenten
  window.goatcounter = { allow_frame: true };
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = `https://${CODIGO}.goatcounter.com/count`;
  document.head.append(s);
  // Los apuntes y las presentaciones se abren sin cambiar de página: el escritorio avisa con esto
  let ultima = '';
  window.contar = que => {
    const path = location.pathname + '#' + que.split('/').slice(0, 2).join('/');
    if (path === ultima) return;
    ultima = path;
    const enviar = () => window.goatcounter.count?.({ path });
    if (window.goatcounter.count) enviar();
    else s.addEventListener('load', enviar, { once: true });
  };
})();
