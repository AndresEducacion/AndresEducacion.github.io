// Pinta la consulta de normativa (datos.js) dentro de cualquier elemento: la página normativa/ o una ventana del escritorio.
// window.Normativa.mount(el, { modulo, onModulo })
window.Normativa = (() => {
  const D = window.NORMATIVA;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CLAVE = 'normativa-comunidad';
  const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
  const guardar = v => { try { localStorage.setItem(CLAVE, v); } catch {} };

  const enlace = (u, texto) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(texto)}</a>`;
  const normas = lista => `<ul class="nv-normas">${lista.map(x => `<li>${enlace(x.u, x.n)}<span>${esc(x.d)}</span></li>`).join('')}</ul>`;

  function moduloHTML(id, com) {
    const m = D.modulos[id];
    const local = com?.modulos[id];
    const codigo = local?.codigo || m.codigo;
    const ra = local?.ra || m.ra;
    const fuente = local?.fuente || m.fuente;
    const datos = local
      ? [['Duración', local.horas], ['Curso', local.curso], ['A la semana', local.semana], ['Créditos ECTS', local.ects]].filter(d => d[1])
      : [];
    return `<section class="nv-card">
      <p class="nv-k">${esc(m.sigla)}${codigo ? ' · ' + esc(codigo) : ''} · ${esc(m.grado)}</p>
      <h2>${esc(m.nombre)}</h2>
      <p class="nv-ciclo">Ciclo: ${esc(m.ciclo)}</p>
      ${datos.length ? `<dl class="nv-datos">${datos.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${local?.ects ? '<p class="nv-ciclo">Los créditos ECTS también existen en la FP de grado superior: sirven para pedir que te reconozcan parte de estos estudios si después haces un grado universitario. Cuánto se reconoce depende del grado y de la universidad.</p>' : ''}
      ${ra ? `<details><summary>Resultados de aprendizaje (${ra.length}), texto oficial · ${esc(fuente)}</summary><ol class="nv-ra">${ra.map(t => `<li>${esc(t)}</li>`).join('')}</ol></details>`
        : '<p class="nv-aviso">Es un módulo optativo: su currículo depende de cada comunidad.</p>'}
      <h3>El título (toda España)</h3>${normas(m.titulo)}
      ${local ? `<h3>En ${esc(com.nombre)}</h3>${normas(local.normas)}` : ''}
    </section>`;
  }

  function programacionHTML(com, id) {
    const p = com.programacion;
    if (!p) return '';
    const con = id ? [id].filter(k => p.pesos[k]) : Object.keys(p.pesos);
    const pesos = con.map(k => `<h4>Peso de cada resultado · ${esc(D.modulos[k].sigla)}</h4>
      <p class="nv-pesos">${p.pesos[k].map((v, i) => `<span><b>RA${i + 1}</b> ${v} %</span>`).join('')}</p>
      ${p.minimos?.[k] ? `<h4>Para superarlos · ${esc(D.modulos[k].sigla)}</h4><ul>${p.minimos[k].map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`).join('');
    return `<section class="nv-especial">
      <p class="nv-k">Apartado especial · no es normativa</p>
      <h2>Ejemplo de programación (${esc(com.nombre)})</h2>
      <p>Criterios de una programación didáctica concreta, como referencia. Cada centro fija los suyos cada curso: los que valen para ti son los de la programación de tu módulo.</p>
      <details><summary>Ver criterios de calificación y recuperación</summary>
        ${pesos}
        ${p.bloques.map(b => `<h4>${esc(b.h)}</h4><ul>${b.l.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`).join('')}
      </details>
    </section>`;
  }

  function mount(el, opts = {}) {
    if (el.dataset.nv) return;
    el.dataset.nv = 1;
    el.classList.add('nv');
    let modulo = D.modulos[opts.modulo] ? opts.modulo : '';
    let comunidad = leer();
    if (comunidad !== 'otra' && !D.comunidades[comunidad]) comunidad = Object.keys(D.comunidades)[0];

    const opcion = (v, t, sel) => `<option value="${v}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`;
    el.innerHTML = `<div class="nv-in">
      <div class="nv-importante" role="note"><b>Muy importante</b>Esto es un ejemplo, no la programación de ningún centro concreto. Para saber cómo se imparte, se evalúa y se recupera tu módulo, acude siempre a su programación didáctica.</div>
      <div class="nv-filtros">
        <label>Módulo<select data-nv="modulo">${opcion('', 'Todos', modulo)}${Object.entries(D.modulos).map(([k, m]) => opcion(k, `${m.sigla} · ${m.nombre}`, modulo)).join('')}</select></label>
        <label>Comunidad<select data-nv="comunidad">${Object.entries(D.comunidades).map(([k, c]) => opcion(k, c.nombre, comunidad)).join('')}${opcion('otra', 'Otra (solo lo estatal)', comunidad)}</select></label>
      </div>
      <div data-nv="cuerpo"></div>
      <p class="nv-pie">Resumen para orientarte, revisado el ${esc(D.revisado)}. Las normas cambian: lo que vale es el texto del boletín oficial. Si dudas, pregunta a tu tutor o tutora.</p>
    </div>`;

    const cuerpo = el.querySelector('[data-nv="cuerpo"]');
    const pintar = () => {
      const com = D.comunidades[comunidad];
      cuerpo.innerHTML = `
        ${modulo ? moduloHTML(modulo, com) : Object.keys(D.modulos).map(k => moduloHTML(k, com)).join('')}
        <section class="nv-card"><h2>Leyes de la FP (toda España)</h2>${normas(D.estatal)}</section>
        ${com ? `<section class="nv-card"><h2>${esc(com.nombre)}</h2>${normas(com.normas)}<p>${enlace(com.indice, 'Toda la normativa de FP de la comunidad →')}</p></section>
        <section class="nv-card"><h2>Dudas habituales</h2><p class="nv-ciclo">Según las normas de ${esc(com.nombre)}.</p>
          ${com.dudas.map(q => `<details><summary>${esc(q.p)}</summary>${q.r.map(t => `<p>${esc(t)}</p>`).join('')}<p class="nv-fuente">${enlace(q.u, q.f)}</p></details>`).join('')}
        </section>
        ${programacionHTML(com, modulo)}`
          : '<section class="nv-card"><h2>Tu comunidad</h2><p>De momento solo está la Comunidad de Madrid. La evaluación, las faltas y las horas de cada módulo las regula cada comunidad: búscalas en su boletín oficial.</p></section>'}`;
    };

    el.addEventListener('change', e => {
      const campo = e.target.dataset.nv;
      if (campo === 'modulo') { modulo = e.target.value; opts.onModulo?.(modulo); }
      else if (campo === 'comunidad') { comunidad = e.target.value; guardar(comunidad); }
      else return;
      pintar();
    });
    pintar();
    return { ver: id => { modulo = D.modulos[id] ? id : ''; el.querySelector('[data-nv="modulo"]').value = modulo; pintar(); } };
  }

  return { mount };
})();
