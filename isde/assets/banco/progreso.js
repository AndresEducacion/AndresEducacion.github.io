// Lo que cada persona hace bien y lo que tiene que mejorar. Sin puntos ni comparaciones con nadie:
// se cuenta por destreza, se explica cómo hacerlo y se guarda solo en este navegador.
(() => {
  // Cada destreza: qué es, cómo hacerlo bien y el tema donde se repasa (con su sitio en los apuntes)
  const SKILLS = {
    canal: ['Cerrar el canal antes de tocar su cable', 'Antes de enchufar o desenchufar algo que entra en la mesa, pulsa Mute en su canal o deja el fader y el envío a cero. Ábrelo cuando el cable ya esté puesto.', 'Orden de montaje', 'montaje', 'orden'],
    entrada: ['Apagar antes de tocar la entrada de un amplificador', 'Antes de mover el cable que entra en la etapa o en el monitor, apaga ese aparato. Enciéndelo cuando el cable esté puesto.', 'Orden de montaje', 'montaje', 'orden'],
    altavoz: ['No tocar un altavoz con señal', 'Antes de mover un Speakon, apaga la etapa o baja el general y comprueba que ese altavoz está en silencio.', 'Orden de montaje', 'montaje', 'orden'],
    orden: ['Encender y apagar en orden', 'Para encender, primero la mesa y al final los amplificadores. Para apagar, al revés.', 'Orden de montaje', 'montaje', 'orden'],
    phantom: ['Cambiar la phantom con el canal cerrado', 'Pulsa Mute en el canal, cambia los 48 V y vuelve a abrirlo.', 'Caja de inyección y alimentación phantom', 'conexiones', 'di'],
    conexion: ['Elegir bien cada conexión', 'Sigue la señal: sale de una salida, entra en una entrada y los conectores coinciden. Un micro pasa por la mesa antes de llegar a un amplificador.', 'Niveles de señal', 'conexiones', 'niveles'],
    ganancia: ['Ajustar la ganancia sin saturar', 'Sube la ganancia mirando el medidor y para antes del rojo. El volumen de la sala se da con los faders.', 'Preamp', 'sonido2', 'preamp'],
    acople: ['Evitar el acople', 'Sube el envío a monitor poco a poco. Si pita, baja ese envío o la ganancia, y no mandes al monitor micros que no hagan falta.', 'Acoples', 'montaje', 'acoples'],
    directo: ['Mantener la sala sonando', 'En directo, silencia solo el canal que vayas a tocar y deja lo demás como está.', 'Cómo buscar una avería', 'averias', 'metodo'],
    filtro: ['Filtrar sin estropear la fuente', 'Mueve el filtro hasta que desaparezca el ruido y para ahí. Si la fuente pierde cuerpo o brillo, te has pasado: compara con y sin filtro.', 'Ecualización', 'sonido2', 'eq'],
    eq: ['Ecualizar lo justo', 'Busca la zona que molesta, bájala solo hasta que deje de molestar y estrecha la banda si se lleva algo más. En directo, busca bajando y no subiendo.', 'Ecualización', 'sonido2', 'eq'],
    puerta: ['Poner una puerta sin perder nada', 'Primero la ganancia. Después sube el umbral hasta que calle lo que se cuela y para ahí. Si faltan golpes, bájalo; si se cortan los finales, alarga el cierre.', 'Puerta de ruido', 'sonido2', 'gate'],
    compresor: ['Comprimir lo justo', 'Baja el umbral hasta que el compresor frene solo lo más fuerte, aprieta poco y recupera con la salida lo que ha bajado. Si todo suena igual de fuerte, te has pasado. Si la fuente no tiene altibajos, déjala sin compresor.', 'Compresión', 'sonido2', 'compresion']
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
  // Los últimos intentos de un nivel, del más antiguo al último. Lo guardado antes de llevar esta cuenta tiene uno
  const LAST = 5;
  const tries = e => !e ? [] : Array.isArray(e.ultimos) && e.ultimos.length ? e.ultimos : [{ skills: e.skills, pistas: e.pistas }];
  // Guarda el último intento de un nivel y devuelve el anterior
  function save(id, t) {
    const data = read(), before = data[id];
    const skills = Object.fromEntries(Object.entries(t.skills).map(([k, s]) => [k, [s.ok, s.mal]]));
    const now = { skills, pistas: t.hints.length };
    data[id] = { veces: (before?.veces || 0) + 1, ...now, ultimos: [...tries(before), now].slice(-LAST) };
    write(data);
    return before;
  }
  // El nivel que se ha dejado a medias: por qué parte iba, cómo estaba el sistema y el registro del intento.
  // Va en otra clave porque en la del progreso todo lo que hay cuenta como terminado
  const HALF = 'isde-banco-a-medias';
  const halves = () => { try { return JSON.parse(localStorage.getItem(HALF)) || {}; } catch { return {}; } };
  const keep = (id, data) => {
    const all = halves();
    if (data) all[id] = data;
    else if (all[id]) delete all[id];
    else return;
    try { localStorage.setItem(HALF, JSON.stringify(all)); } catch {}
  };
  const failed = entry => Object.values(entry.skills).reduce((n, [, mal]) => n + mal, 0);
  const times = n => n === 1 ? '1 vez' : `${n} veces`;
  const things = n => n === 1 ? '1 cosa que corregir' : `${n} cosas que corregir`;
  const advice = id => `<p class="how">${SKILLS[id][1]}</p><p class="topic"><button type="button" class="link" data-tema="${SKILLS[id][3]}" data-sec="${SKILLS[id][4]}">Repasar: ${SKILLS[id][2]}</button></p>`;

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

  // Cómo va una destreza: sus fallos en el primer intento que se recuerda de cada nivel repetido y en el último
  function trend(data, levels, id) {
    let was = 0, now = 0, seen = false;
    for (const l of levels) {
      const list = tries(data[l.id]);
      if (list.length < 2 || !list.some(t => t.skills[id])) continue;
      seen = true;
      was += list[0].skills[id]?.[1] || 0;
      now += list.at(-1).skills[id]?.[1] || 0;
    }
    if (!seen || (!was && !now)) return '';
    const text = now < was ? 'Va a mejor' : now > was ? 'Esta vez ha costado más' : 'Sigue igual';
    return `<p class="trend">${text}: en los niveles repetidos, ${was} ${was === 1 ? 'fallo' : 'fallos'} al principio y ${now} en el último intento.</p>`;
  }
  // Qué conviene hacer ahora: { level, text }. Primero, repetir donde más falla la destreza que más cuesta
  function advise(data, levels) {
    const done = levels.filter(l => data[l.id]), sum = {};
    for (const l of done) for (const [id, [, mal]] of Object.entries(data[l.id].skills)) if (SKILLS[id]) sum[id] = (sum[id] || 0) + mal;
    const [id, mal] = Object.entries(sum).sort((a, b) => b[1] - a[1])[0] || [];
    const most = f => done.reduce((a, b) => f(b) > f(a) ? b : a);
    if (mal) {
      const l = most(l => data[l.id].skills[id]?.[1] || 0);
      return { level: levels.indexOf(l), text: `Repite «${l.name}» para practicar esto: ${SKILLS[id][0][0].toLowerCase()}${SKILLS[id][0].slice(1)}.` };
    }
    const next = levels.findIndex(l => !data[l.id]);
    if (next >= 0) return done.length ? { level: next, text: `No queda nada que corregir. Sigue con «${levels[next].name}».` } : null;
    const l = most(l => data[l.id].pistas);
    return data[l.id].pistas ? { level: levels.indexOf(l), text: `Repite «${l.name}» sin pedir pistas.` } : null;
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
    const plan = advise(data, levels);
    return `<h2>Mi progreso</h2>
      <p>${done.length} de ${levels.length} niveles terminados. Cuenta el último intento de cada uno. Se guarda solo en este navegador.</p>
      ${plan ? `<h3>Qué hacer ahora</h3><p class="plan">${plan.text}</p><button type="button" class="btn" data-go="${plan.level}">Abrir el nivel</button>` : ''}
      ${rows.length ? `<h3>Por destreza</h3><ul class="report">${rows.map(([id, s]) => `<li class="${s.mal ? 'fix' : 'good'}"><b>${SKILLS[id][0]}</b><span>${s.ok} de ${s.ok + s.mal} bien</span>
        <i class="bar"><i style="width:${Math.round(100 * s.ok / (s.ok + s.mal))}%"></i></i>${trend(data, levels, id)}${s.mal ? advice(id) : ''}</li>`).join('')}</ul>` : ''}
      <h3>Por nivel</h3><ul class="report">${levels.map(level).join('')}</ul>`;
  }

  // Como la primera vez: sin progreso ni ajustes guardados en este navegador
  const reset = () => { try { [KEY, HALF, 'isde-banco-sonido', 'isde-banco-estrellas'].forEach(k => localStorage.removeItem(k)); } catch {} };
  const api = { trend, advise, tries, SKILLS, tally, add, mistakes, save, read, halves, keep, reset, failed, things, report, page };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.Progreso = api;
})();
