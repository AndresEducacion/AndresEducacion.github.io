// Lo que cada persona hace bien y lo que tiene que mejorar. Sin puntos ni comparaciones con nadie:
// se cuenta por destreza, se explica cómo hacerlo y se guarda solo en este navegador.
(() => {
  // Cada destreza: qué es, cómo hacerlo bien y el tema donde se repasa
  const SKILLS = {
    canal: ['Cerrar el canal antes de tocar su cable', 'Antes de enchufar o desenchufar algo que entra en la mesa, pulsa Mute en su canal o deja el fader y el envío a cero. Ábrelo cuando el cable ya esté puesto.', 'Cableado y conexiones'],
    entrada: ['Apagar antes de tocar la entrada de un amplificador', 'Antes de mover el cable que entra en la etapa o en el monitor, apaga ese aparato. Enciéndelo cuando el cable esté puesto.', 'Altavoces y potencia'],
    altavoz: ['No tocar un altavoz con señal', 'Antes de mover un Speakon, apaga la etapa o baja el general y comprueba que ese altavoz está en silencio.', 'Altavoces y potencia'],
    orden: ['Encender y apagar en orden', 'Para encender, primero la mesa y al final los amplificadores. Para apagar, al revés.', 'Averías y seguridad'],
    phantom: ['Cambiar la phantom con el canal cerrado', 'Pulsa Mute en el canal, cambia los 48 V y vuelve a abrirlo.', 'Cableado y conexiones'],
    conexion: ['Elegir bien cada conexión', 'Sigue la señal: sale de una salida, entra en una entrada y los conectores coinciden. Un micro pasa por la mesa antes de llegar a un amplificador.', 'Cableado y conexiones'],
    ganancia: ['Ajustar la ganancia sin saturar', 'Sube la ganancia mirando el medidor y para antes del rojo. El volumen de la sala se da con los faders.', 'Preamp, EQ, compresor y puerta de ruido'],
    acople: ['Evitar el acople', 'Sube el envío a monitor poco a poco. Si pita, baja ese envío o la ganancia, y no mandes al monitor micros que no hagan falta.', 'Fundamentos de acústica'],
    directo: ['Mantener la sala sonando', 'En directo, silencia solo el canal que vayas a tocar y deja lo demás como está.', 'Averías y seguridad'],
    filtro: ['Filtrar sin estropear la fuente', 'Mueve el filtro hasta que desaparezca el ruido y para ahí. Si la fuente pierde cuerpo o brillo, te has pasado: compara con y sin filtro.', 'Preamp, EQ, compresor y puerta de ruido']
  };
  const KEY = 'isde-banco-progreso';

  const tally = () => ({ skills: {}, hints: [] });
  // why vacío: maniobra bien hecha
  function add(t, id, why = '') {
    if (!id) return;
    const s = t.skills[id] ||= { ok: 0, mal: 0, why: [] };
    if (!why) return void s.ok++;
    s.mal++;
    if (!s.why.includes(why)) s.why.push(why);
  }
  const mistakes = t => Object.values(t.skills).reduce((n, s) => n + s.mal, 0);

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const write = data => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };
  // Guarda el último intento de un nivel y devuelve el anterior
  function save(id, t) {
    const data = read(), before = data[id];
    const skills = Object.fromEntries(Object.entries(t.skills).map(([k, s]) => [k, [s.ok, s.mal]]));
    data[id] = { veces: (before?.veces || 0) + 1, skills, pistas: t.hints.length };
    write(data);
    return before;
  }
  const failed = entry => Object.values(entry.skills).reduce((n, [, mal]) => n + mal, 0);
  const times = n => n === 1 ? '1 vez' : `${n} veces`;
  const things = n => n === 1 ? '1 cosa que corregir' : `${n} cosas que corregir`;
  const advice = id => `<p class="how">${SKILLS[id][1]}</p><p class="topic">Repasa el tema «${SKILLS[id][2]}».</p>`;

  // El informe al terminar un nivel
  function report(t, before) {
    const all = Object.entries(t.skills);
    const bad = all.filter(([, s]) => s.mal).sort((a, b) => b[1].mal - a[1].mal);
    const good = all.filter(([, s]) => !s.mal);
    const n = mistakes(t);
    const past = before ? `<p class="past">La vez anterior: ${failed(before) ? things(failed(before)) : 'nada que corregir'}. Esta: ${n ? things(n) : 'nada que corregir'}.</p>` : '';
    return `${past}<h3>Qué mejorar</h3>${bad.length
      ? `<ul class="report">${bad.map(([id, s]) => `<li class="fix"><b>${SKILLS[id][0]}</b><span>${times(s.mal)}</span>${s.why.map(w => `<p>${w}</p>`).join('')}${advice(id)}</li>`).join('')}</ul>`
      : '<p>Ninguna maniobra de riesgo ni conexión equivocada.</p>'}
      ${good.length ? `<h3>Lo que te sale bien</h3><ul class="report">${good.map(([id, s]) => `<li class="good"><b>${SKILLS[id][0]}</b><span>${s.ok} de ${s.ok}</span></li>`).join('')}</ul>` : ''}
      ${t.hints.length ? `<h3>Dónde pediste pista</h3><ul class="report">${[...new Set(t.hints)].map(h => `<li><p>${h}</p></li>`).join('')}</ul>` : ''}`;
  }

  // La pantalla de progreso: el último intento de cada nivel
  function page(levels) {
    const data = read();
    const done = levels.filter(l => data[l.id]);
    const sum = {};
    for (const l of done) for (const [id, [ok, mal]] of Object.entries(data[l.id].skills)) {
      const s = sum[id] ||= { ok: 0, mal: 0 };
      s.ok += ok;
      s.mal += mal;
    }
    // Primero lo que peor va
    const rows = Object.entries(sum).filter(([id]) => SKILLS[id]).sort((a, b) => a[1].ok / (a[1].ok + a[1].mal) - b[1].ok / (b[1].ok + b[1].mal));
    const level = l => {
      const e = data[l.id];
      const state = !e ? 'Sin terminar' : `${failed(e) ? things(failed(e)) : 'Sin errores'}${e.pistas ? ` · ${e.pistas} ${e.pistas === 1 ? 'pista' : 'pistas'}` : ''} · jugado ${times(e.veces)}`;
      return `<li><b>${l.name}</b><span>${state}</span></li>`;
    };
    return `<h2>Mi progreso</h2>
      <p>${done.length} de ${levels.length} niveles terminados. Cuenta el último intento de cada uno. Se guarda solo en este navegador.</p>
      ${rows.length ? `<h3>Por destreza</h3><ul class="report">${rows.map(([id, s]) => `<li class="${s.mal ? 'fix' : 'good'}"><b>${SKILLS[id][0]}</b><span>${s.ok} de ${s.ok + s.mal} bien</span>
        <i class="bar"><i style="width:${Math.round(100 * s.ok / (s.ok + s.mal))}%"></i></i>${s.mal ? advice(id) : ''}</li>`).join('')}</ul>` : ''}
      <h3>Por nivel</h3><ul class="report">${levels.map(level).join('')}</ul>`;
  }

  // Como la primera vez: sin progreso ni ajustes guardados en este navegador
  const reset = () => { try { [KEY, 'isde-banco-sonido', 'isde-banco-estrellas'].forEach(k => localStorage.removeItem(k)); } catch {} };
  const api = { SKILLS, tally, add, mistakes, save, read, reset, failed, things, report, page };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.Progreso = api;
})();
