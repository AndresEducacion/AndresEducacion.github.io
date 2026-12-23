// La parte de aprender: el índice, el paso a paso, los casos reales, la bienvenida y lo que se señala en la mesa.
// Los textos y las comprobaciones están en practicas.js. La crea interfaz.js, que le pasa lo que necesita de la mesa (X).
window.Aprender = X => {
  const E = window.Estado, P = window.Practicas, M = window.Motor;
  const { $, $$, el, btn, press, store, ui, say, render, showZone, powerOn, powerLabel, setPractice, zoned, projecting, redraw, openCaseFile } = X;
  let practice = null;                  // el ejercicio abierto: { kind: 'unit' | 'case', p, memo, at, hints, verdict }
  const done = new Set(store.get('hechas', []));
  const progress = store.get('avance', {});   // por dónde va cada unidad sin terminar: { id: número de paso }
  const jumpOpen = new Set();                 // unidades con la lista de pasos desplegada en el índice
  const reports = store.get('informe', {});   // cómo fue cada caso la última vez que se resolvió: { id: { tries, hints, misses } }
  let learnTab = store.get('pestana', 'units');
  let surpriseOpen = false;
  let infoOpen = false;                 // el «+ info» del caso: cerrado al empezar, para quien quiera más reto

  // ---------- Aprender: paso a paso y casos reales ----------
  // **negrita** del texto de los pasos, sin usar innerHTML
  const rich = (tag, cls, text) => {
    const n = el(tag, cls);
    text.split('**').forEach((part, i) => n.append(i % 2 ? el('b', '', part) : part));
    return n;
  };
  const plain = text => text.replaceAll('**', '');
  const LISTS = { unit: P.UNITS, case: P.CASES };
  const doneKey = (kind, p) => kind + ':' + p.id;
  const mark = () => {
    if (practice.p.code || practice.p.own) return;   // los casos sorpresa y los de clase no cuentan en el índice
    const key = doneKey(practice.kind, practice.p);
    if (done.has(key)) return;
    done.add(key);
    store.set('hechas', [...done]);
  };
  // Todo lo que cambia el sonido: sirve para saber si se ha tocado algo desde que se comprobó o desde que empezó
  const sound = s => JSON.stringify([s.channels, s.buses, s.main, s.mc, s.dca, s.mg, s.fx, s.mtx]);

  // Se acuerda de por dónde va cada unidad para poder seguir donde se dejó
  const remember = () => {
    if (practice.kind !== 'unit') return;
    if (practice.finished || !practice.at) delete progress[practice.p.id];
    else progress[practice.p.id] = practice.at;
    store.set('avance', progress);
  };
  // «at»: el paso por el que se entra. La mesa queda como si se hubieran hecho los anteriores
  function openPractice(kind, p, at = 0) {
    if (!practice) X.park();
    const started = P.start(p);
    practice = { kind, p, memo: started.memo, at: 0, hints: 0, verdict: null, finished: false, jumped: 0, tries: 0, misses: new Set(), report: null };
    X.S = started.state;
    infoOpen = false;
    Object.assign(ui, { tab: 'home', page: 'overview', band: 0, sends: 0, bank: 0, fx: 0, guided: false, teacher: false, meters: 'bars', slots: [], loaded: false, phone: matchMedia('(max-width: 600px)').matches });
    if (kind === 'unit' && at > 0 && at < p.steps.length) {
      P.skipTo(p, at, X.S, started.memo, ui);
      practice.at = practice.jumped = at;
    }
    remember();
    redraw();
    $('#practice').scrollTop = 0;
  }
  function closePractice() {
    practice = null;
    X.unpark();
    redraw();
  }
  function goTo(at) {
    practice.at = at;
    practice.finished = false;
    remember();
    Object.assign(ui, { guided: false, teacher: false });
    render();
    $('#practice').scrollTop = 0;
  }
  function next() {
    const { p, memo, at } = practice;
    memo.done[at] = true;
    if (at < p.steps.length - 1) return goTo(at + 1);
    practice.finished = true;
    mark();
    remember();
    render();
  }
  function check() {
    if (!practice) return;
    if (practice.kind === 'unit') P.stepDone(practice.p, practice.at, X.S, practice.memo, ui);
    else if (practice.verdict && !practice.verdict.solved && practice.verdict.at !== sound(X.S)) practice.verdict = null;
  }
  function verifyCase() {
    const { p, misses, hints } = practice, verdict = practice.verdict = { ...P.verify(p, X.S, practice.memo), at: sound(X.S) };
    practice.tries++;
    if (verdict.solved) {
      practice.report = { tries: practice.tries, hints, misses: [...misses] };
      mark();
      if (!p.code && !p.own) { reports[p.id] = practice.report; store.set('informe', reports); }
    } else verdict.marks.forEach((ok, i) => { if (ok === false) misses.add(i); });
    render();
    reveal($('#practice .result'));
  }
  // Desplaza solo el panel hasta que se vea lo nuevo, sin mover la página que lo contiene
  function reveal(node) {
    if (!node) return;
    const host = $('#practice'), a = node.getBoundingClientRect(), b = host.getBoundingClientRect(), bar = 64;
    if (a.bottom > b.bottom - bar) host.scrollTop += Math.min(a.bottom - b.bottom + bar, a.top - b.top - 8);
    else if (a.top < b.top) host.scrollTop += a.top - b.top - 8;
  }
  // Pares «palabra: qué es», solos o dentro de un desplegable
  const wordList = words => {
    const list = el('dl', 'words');
    words.forEach(([term, text]) => list.append(el('dt', '', term), el('dd', '', text)));
    return list;
  };
  const glossary = (title, words) => {
    const d = el('details', 'who');
    d.append(el('summary', '', title), wordList(words));
    return d;
  };
  function lessonLink(l) {
    const b = btn('link', 'Repasar: ' + l.label, () => {
      // Dentro del escritorio se abre Apuntes; abierta sola, se va al módulo
      if (window.frameElement) {
        const a = parent.document.createElement('button');
        a.dataset.lesson = l.tema;
        a.dataset.sec = l.sec;
        parent.document.body.append(a);
        a.click();
        a.remove();
      } else location.href = `../index.html#apuntes/${l.tema}/${l.sec}`;
    });
    return b;
  }

  // La primera unidad o el primer caso sin hacer: por ahí se sigue
  const nextUp = kind => LISTS[kind].find(p => !done.has(doneKey(kind, p)));
  // El índice: dos formas de aprender y las palabras a mano
  function paintIndex(host) {
    host.append(el('h2', '', 'Aprender'));
    const tabs = el('div', 'learn-tabs');
    [['units', 'Paso a paso'], ['cases', 'Casos reales'], ['words', 'Palabras'], ['mine', 'Mi progreso']].forEach(([id, label]) => {
      const b = btn('key', label, () => { learnTab = id; store.set('pestana', id); render(); });
      press(b, learnTab === id);
      tabs.append(b);
    });
    if (learnTab === 'words') {
      host.append(tabs, el('p', 'note', 'Las palabras de la mesa, explicadas sin rodeos.'), wordList(P.WORDS));
      return;
    }
    if (learnTab === 'mine') { host.append(tabs); return paintProgress(host); }
    const units = learnTab !== 'cases', kind = units ? 'unit' : 'case';
    host.append(tabs, el('p', 'note', units
      ? 'Desde cero, una cosa cada vez. La mesa te señala dónde está cada control.'
      : 'Problemas como los de un ensayo o un concierto. Alguien te cuenta qué pasa; tú lo arreglas en la mesa y pulsas Comprobar. Si te atascas, hay pistas.'));
    if (!units) {
      const who = glossary('Antes de empezar: quién es quién', [
        ['Tú', 'Estás en la mesa y decides qué se oye y dónde.'],
        ['El escenario', 'Donde está la banda.'],
        ['La sala', 'Donde está el público. Oye los altavoces grandes (el Main).'],
        ['Los monitores', 'Altavoces del escenario para que quien toca se oiga (los Buses).'],
        ['Los auriculares', 'Solo los oyes tú (botón Solo).']
      ]);
      who.open = !P.CASES.some(c => done.has(doneKey('case', c)));
      host.append(who);
    }
    if (!units) host.append(surpriseBox());
    const upNext = nextUp(kind);
    const card = p => {
      const n = LISTS[kind].indexOf(p), ok = done.has(doneKey(kind, p)), li = el('li');
      const left = units && !ok ? progress[p.id] || 0 : 0;            // el paso por el que se dejó
      const b = btn('card', '', () => openPractice(kind, p, left));
      b.append(el('small', '', (units ? `${n + 1} · ${p.steps.length} pasos` : `Caso ${n + 1} · ${p.topic}`)
        + (ok ? ' · ✓ hecho' : left ? ` · vas por el paso ${left + 1}` : p === upNext ? ' · sigue por aquí' : '')),
        el('b', '', p.title), el('span', '', left ? `Sigues donde lo dejaste: ${plain(p.steps[left].text)}` : p.goal));
      b.classList.toggle('done', ok);
      b.classList.toggle('next', p === upNext || !!left);
      li.append(b);
      if (units) li.append(stepList(p, left));
      return li;
    };
    // Entrar por cualquier paso, para retomar una clase donde se dejó: la mesa queda preparada como si ya se hubieran hecho los anteriores
    const stepList = (p, left) => {
      const d = el('details', 'jump'), ol = el('ol', 'jump-list');
      d.append(el('summary', '', 'Ir a un paso'));
      p.steps.forEach((st, i) => {
        const b = btn('jump-step', '', () => openPractice('unit', p, i));
        b.append(el('i', '', String(i + 1)), el('span', '', plain(st.text)));
        b.classList.toggle('here', i === left && left > 0);
        const li = el('li');
        li.append(b);
        ol.append(li);
      });
      d.append(ol);
      d.open = jumpOpen.has(p.id);
      d.addEventListener('toggle', () => { d.open ? jumpOpen.add(p.id) : jumpOpen.delete(p.id); });
      return d;
    };
    const groups = units ? P.STAGES.map(g => [g.title, P.UNITS.filter(u => g.units.includes(u.id))]) : [['', P.CASES]];
    for (const [title, items] of groups) {
      const list = el('ol', 'cards');
      list.append(...items.map(card));
      if (title) host.append(el('h3', 'stage', title));
      host.append(list);
    }
    host.append(el('p', 'note', 'Tu mesa se guarda al entrar en un ejercicio y vuelve al salir.'));
  }
  // Casos que no están en la lista: los que salen al azar y los que prepara quien da clase
  function surpriseBox() {
    const d = el('details', 'who surprise'), sizes = el('div', 'row'), form = el('form', 'row'), code = el('input'), wrong = el('p', 'why');
    d.append(el('summary', '', 'Caso sorpresa y casos de clase'), el('p', 'note', 'Averías al azar. Con el mismo código sale el mismo caso, para resolverlo a la vez toda la clase.'));
    [[1, 'Una avería'], [2, 'Dos'], [3, 'Tres']].forEach(([n, label]) => sizes.append(btn('key', label, () => openPractice('case', P.surprise(P.randomCode(n))))));
    code.placeholder = 'Código';
    code.maxLength = 7;
    code.setAttribute('aria-label', 'Código del caso sorpresa');
    code.autocomplete = 'off';
    code.spellcheck = false;
    const go = btn('key', 'Abrir', () => {});
    go.type = 'submit';
    wrong.hidden = true;
    form.append(code, go);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const c = P.surprise(code.value);
      if (c) return openPractice('case', c);
      wrong.textContent = 'Ese código no existe. Son cinco letras o números: revisa que esté bien copiado.';
      wrong.hidden = false;
    });
    d.append(sizes, form, wrong, btn('key', 'Abrir un caso de clase', openCaseFile, 'Abre un archivo de caso preparado en Modo profe.'));
    d.open = surpriseOpen;
    d.addEventListener('toggle', () => { surpriseOpen = d.open; });
    return d;
  }
  // Mi progreso: por destrezas, qué está hecho, qué costó y qué repasar. Sin notas
  function paintProgress(host) {
    host.append(el('p', 'note', 'Lo que has practicado, por temas. Solo se guarda en este navegador.'));
    for (const [id, name] of P.SKILLS) {
      const list = el('ul', 'prog'), again = [];
      for (const kind of ['unit', 'case']) for (const p of LISTS[kind].filter(x => x.skill === id)) {
        const ok = done.has(doneKey(kind, p)), left = kind === 'unit' && !ok ? progress[p.id] || 0 : 0, r = ok && kind === 'case' && reports[p.id];
        const info = r ? P.report(p, r) : null, li = el('li', ok ? 'ok' : '');
        if (info?.review) again.push(p);
        const b = btn('prog-item', '', () => openPractice(kind, p, left));
        b.append(el('b', '', p.title), el('small', '', (kind === 'unit' ? 'Paso a paso' : 'Caso') + (ok ? ' · hecho' : left ? ` · vas por el paso ${left + 1}` : ' · sin hacer')));
        if (info) b.append(el('small', '', info.how + (info.misses.length ? ` Costó más: ${info.misses.join('; ').toLowerCase()}.` : '')));
        li.append(b);
        list.append(li);
      }
      host.append(el('h3', 'stage', name), list);
      // Un solo enlace por tema aunque varios casos lleven al mismo sitio
      const links = new Map(again.map(p => [p.lesson.tema + p.lesson.sec, p.lesson]));
      links.forEach(l => host.append(lessonLink(l)));
    }
  }
  // Lo que viene después de acabar: la siguiente unidad o el siguiente caso
  function nextButton(box) {
    const code = practice.p.code;
    if (code) box.append(btn('btn main', 'Otro caso sorpresa', () => openPractice('case', P.surprise(P.randomCode(P.comboOf(code).length)))));
    if (code || practice.p.own) return;
    const list = LISTS[practice.kind], after = list[list.indexOf(practice.p) + 1], kind = practice.kind;
    if (after) box.append(btn('btn main', 'Siguiente: ' + after.title, () => openPractice(kind, after)));
  }
  function paintUnit(host) {
    const { p, memo, at } = practice, st = p.steps[at];
    host.append(btn('link back', '‹ Índice', closePractice), el('h2', '', p.title));
    if (practice.finished) {
      const box = el('div', 'solved'), recap = el('ul', 'recap'), think = el('details', 'think');
      recap.append(...p.recap.map(t => el('li', '', t)));
      think.append(el('summary', '', 'Ver una respuesta'), el('p', '', p.think[1]));
      box.append(el('b', '', '✓ Unidad completada'), el('h3', '', 'Lo que te llevas'), recap, el('h3', '', 'Para pensar'), el('p', '', p.think[0]), think);
      nextButton(box);
      const foot = el('div', 'row');
      foot.append(btn('key', 'Repetir', () => openPractice('unit', p)), lessonLink(p.lesson));
      host.append(box, compareButton(), foot);
      return;
    }
    // Un punto por paso: se puede volver a los ya hechos
    const dots = el('div', 'dots');
    p.steps.forEach((_, i) => {
      const b = btn('dot', '', () => goTo(i));
      b.setAttribute('aria-label', 'Paso ' + (i + 1));
      b.disabled = i > 0 && !memo.done[i - 1] && i !== at;
      b.classList.toggle('ok', !!memo.done[i]);
      b.classList.toggle('now', i === at);
      dots.append(b);
    });
    const card = el('div', 'step-card');
    card.append(el('small', '', `Paso ${at + 1} de ${p.steps.length}`), rich('p', 'what', st.text), rich('p', 'why-for', st.note));
    if (practice.jumped === at) card.append(el('p', 'jump-note', 'Entras por aquí: la mesa está preparada como si ya hubieras hecho los pasos anteriores.'));
    const ok = st.info || memo.done[at];
    if (!st.info) {
      // Con el medidor dibujado debajo, repetir los picos en texto sobra
      const why = !ok && st.meter?.kind !== 'level' && st.feedback?.(X.S);
      card.append(ok ? el('p', 'done-mark', '✓ Hecho') : why ? el('p', 'why', why) : el('p', 'todo', 'Hazlo en la mesa: está señalado.'));
    }
    const nav = el('div', 'row');
    const back = btn('key', '‹ Anterior', () => goTo(at - 1));
    back.disabled = !at;
    const forward = btn(ok ? 'btn main' : 'key', at === p.steps.length - 1 ? 'Terminar' : 'Siguiente ›', next);
    forward.disabled = !ok;
    nav.append(back, forward);
    if (st.meter) card.append(drawMeter(P.readMeter(st.meter, X.S)));
    card.append(nav);
    if (!ok) card.append(btn('link', 'Saltar este paso', next));
    host.append(dots, card);
    if (changedSince()) host.append(compareButton());
    host.append(lessonLink(p.lesson));
  }
  // La ficha de un caso, de arriba abajo: quién lo cuenta, qué pasa, qué hay que conseguir, por dónde va y qué significa
  function paintCase(host) {
    const { p, verdict, hints } = practice, n = P.CASES.indexOf(p);
    const says = (p.voices || [[p.who, p.says]]).map(([who, text]) => {
      const q = el('blockquote', 'says');
      q.append(el('p', '', text.startsWith('¡') ? text : `«${text}»`), el('small', '', who));
      return q;
    });
    const goals = el('ul', 'goals');
    P.goalNames(p).forEach((name, i) => {
      const state = verdict?.marks[i];
      const li = el('li', state === true ? 'ok' : state === false ? 'no' : '', name);
      if (state != null) li.setAttribute('aria-label', (state ? 'Conseguido: ' : 'Falta: ') + name);
      goals.append(li);
    });
    host.append(btn('link back', '‹ Índice', closePractice), el('small', 'kicker', n < 0 ? p.topic : `Caso ${n + 1} · ${p.topic}`), el('h2', '', p.title),
      ...says, el('p', 'story', p.story), el('h3', 'case-h', 'Lo que tienes que conseguir'), goals);

    if (verdict?.solved) {
      const box = el('div', 'solved result');
      box.append(el('b', '', '✓ Resuelto'), el('h3', '', 'Qué pasaba'), el('p', '', p.after[0]), el('h3', '', 'En un concierto de verdad'), el('p', '', p.after[1]), ...reportLines(p));
      nextButton(box);
      host.append(box);
    } else if (verdict) host.append(el('p', 'why result', verdict.why));

    const route = el('ol', 'route');
    p.path.forEach(node => route.append(el('li', '', node)));
    const info = el('details', 'more'), head = el('summary');
    head.append(el('b', '', '+ info'), el('small', '', '¿Quieres más reto? No lo abras.'));
    info.append(head);
    if (p.meter) info.append(el('h3', 'case-h', 'Qué está pasando ahora'), drawMeter(P.readMeter(p.meter, X.S)));
    info.append(el('h3', 'case-h', 'Por dónde va el sonido'), route);
    if (p.words.length) info.append(el('h3', 'case-h', 'Palabras'), wordList(p.words));
    info.open = infoOpen;
    info.addEventListener('toggle', () => { infoOpen = info.open; });
    host.append(info);
    p.hints.slice(0, hints).forEach((h, i) => host.append(el('p', 'hint', `Pista ${i + 1}. ${h}`)));

    if (changedSince()) host.append(compareButton());
    const foot = el('div', 'row');
    foot.append(btn('key', 'Repetir', () => openPractice('case', p), 'Vuelve a empezar el caso.'));
    if (p.lesson) foot.append(lessonLink(p.lesson));
    host.append(foot);
    if (!verdict?.solved) {
      // Siempre a mano, aunque la ficha sea larga
      const actions = el('div', 'row case-actions');
      const hint = btn('key', hints < p.hints.length ? `Pedir pista (${hints + 1} de ${p.hints.length})` : 'No hay más pistas', () => {
        practice.hints++;
        render();
        reveal($$('#practice .hint').pop());
      });
      hint.disabled = hints >= p.hints.length;
      actions.append(btn('btn main', 'Comprobar', verifyCase));
      if (p.hints.length) actions.append(hint);
      host.append(actions);
    }
  }
  // Cómo ha ido, al resolverlo: cuántas comprobaciones y pistas, qué faltaba y qué repasar
  function reportLines(p) {
    if (!practice.report) return [];
    const r = P.report(p, practice.report), out = [el('h3', '', 'Cómo ha ido'), el('p', '', r.how)];
    if (r.misses.length) {
      const list = el('ul', 'recap');
      r.misses.forEach(m => list.append(el('li', '', m)));
      out.push(el('p', '', 'Lo que faltaba al comprobar:'), list);
    }
    if (r.review && p.lesson) out.push(el('p', '', `Te vendrá bien repasar ${p.lesson.label}: tienes el enlace debajo.`));
    return out;
  }
  // ¿Se ha tocado algo que suene desde que empezó el ejercicio?
  const changedSince = () => !!practice && sound(practice.memo.start) !== sound(X.S);
  // El dibujo que toca ahora, si el paso o el caso tienen uno
  function currentMeter() {
    const m = practice && (practice.kind === 'unit' ? !practice.finished && practice.p.steps[practice.at].meter : practice.p.meter);
    return m ? P.readMeter(m, X.S) : null;
  }
  // Mientras se mantiene pulsado suena la mesa del principio; al soltar, la tuya. No cambia nada
  function compareButton() {
    const b = btn('key compare', 'Mantén pulsado: oír como estaba', () => {}, 'Comparar: mientras lo mantienes pulsado suena la mesa como estaba al empezar. Tus ajustes no se tocan.');
    let on = false;
    const hear = old => {
      if (old === on || !practice) return;
      on = old;
      b.classList.toggle('on', old);
      b.textContent = old ? 'Sonando como estaba…' : 'Mantén pulsado: oír como estaba';
      M.sync(old ? practice.memo.start : X.S);
    };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (!M.on()) powerOn().then(powerLabel); hear(true); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(t, () => hear(false));
    for (const t of ['keydown', 'keyup']) b.addEventListener(t, e => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) hear(t === 'keydown');
    });
    return b;
  }
  // El dibujo en vivo: una escala con la zona buena y dónde estás, o la curva del compresor
  function drawMeter(m) {
    const box = el('figure', 'gauge tone-' + m.tone), pct = v => E.clamp((v - m.min) / (m.max - m.min) * 100, 0, 100) + '%';
    const at = (cls, v, text) => { const n = el('span', cls, text); n.style.left = pct(v); return n; };
    const zone = ([a, b], cls) => { const n = el('i', cls); n.style.left = pct(a); n.style.width = `calc(${pct(b)} - ${pct(a)})`; return n; };
    if (m.kind === 'comp') {
      const x = v => (v - m.min) / (m.max - m.min) * 200, y = v => 100 - (E.clamp(v, m.min, m.max) - m.min) / (m.max - m.min) * 100;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 200 100');
      svg.setAttribute('aria-hidden', 'true');
      const line = (cls, points) => {
        const n = document.createElementNS(svg.namespaceURI, 'polyline');
        n.setAttribute('class', cls);
        n.setAttribute('points', points.map(([a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(' '));
        svg.append(n);
      };
      line('same', [[m.min, m.min], [m.max, m.max]]);
      if (m.on) line('thr', [[m.thr, m.min], [m.thr, m.max]]);
      line('curve', [m.min, m.on ? m.thr : 0, m.max].map(v => [v, P.compOut(m, v)]));
      if (m.peak !== null) {
        const dot = document.createElementNS(svg.namespaceURI, 'circle');
        dot.setAttribute('cx', x(m.peak));
        dot.setAttribute('cy', y(P.compOut(m, m.peak)));
        dot.setAttribute('r', 4);
        svg.append(dot);
      }
      box.append(svg, el('div', 'axis', 'Hacia la derecha, lo que entra; hacia arriba, lo que sale'));
    } else {
      const bar = el('div', 'scale');
      if (m.kind === 'level') {
        bar.append(zone([-18, -12], 'good'), zone([0, m.max], 'clip'));
        if (m.peak !== null) bar.append(at('you', m.peak));
      } else if (m.kind === 'ring') {
        bar.append(zone([m.min, -3], 'good'), zone([0, m.max], 'clip'));
        if (m.worst !== null) bar.append(at('you', m.worst));
      } else bar.append(zone(m.zone, 'good'), at('ref', m.bleed), at('ref', m.hit), at('you', m.thr));
      const labels = el('div', 'scale-labels');
      if (m.kind === 'level') labels.append(at('', -18, '−18'), at('', -12, '−12'), at('', 0, '0'));
      else if (m.kind === 'ring') labels.append(at('', -3, 'margen'), at('', 0, 'pita'));
      else labels.append(at('', m.bleed, 'la caja'), at('', m.hit, 'el bombo'));
      box.append(bar, labels);
    }
    const value = m.kind === 'level' ? (m.peak === null ? '' : `Picos en ${E.fmtDb(m.peak, ' dBFS')}. `)
      : m.kind === 'gate' ? `Umbral en ${E.fmtDb(m.thr)}. ` : m.kind === 'ring' && m.worst !== null ? `Lo que da la vuelta, en ${E.fmtDb(m.worst)}: a partir de 0 dB, pita. ` : '';
    box.append(el('figcaption', '', value + m.text + '.'));
    return box;
  }

  let practiceKey = '';
  function paintPractice() {
    const host = $('#practice'), now = practice;
    const st = now?.kind === 'unit' ? now.p.steps[now.at] : null;
    const key = JSON.stringify([now?.kind, now?.p.id, now?.at, now?.memo.done, now?.hints, now?.verdict?.why, now?.verdict?.solved, now?.verdict?.marks,
      now?.finished, st?.feedback?.(X.S), done.size, learnTab, currentMeter(), changedSince()]);
    if (key !== practiceKey) {
      practiceKey = key;
      const top = host.scrollTop;
      host.textContent = '';
      if (!now) paintIndex(host);
      else (now.kind === 'unit' ? paintUnit : paintCase)(host);
      host.scrollTop = top;
    }
    paintTask();
  }
  // Con el panel fuera de la vista (móvil, o cerrado), lo que toca hacer va en una franja sobre la ayuda
  let taskKey = '';
  function paintTask() {
    const host = $('#task'), show = !!practice && !$('#practice').offsetWidth;
    host.hidden = !show;
    if (!show) { taskKey = ''; return; }
    const { kind, p, at, memo, verdict, finished } = practice;
    const st = kind === 'unit' ? p.steps[at] : null, ok = st && (st.info || memo.done[at]);
    const text = kind === 'unit'
      ? (finished ? '✓ Unidad completada' : `${at + 1}/${p.steps.length} · ${ok && !st.info ? '✓ ' : ''}${plain(st.text)}`)
      : (verdict ? (verdict.solved ? '✓ Resuelto' : verdict.why) : `${p.title}. ${p.goal}`);
    const meter = kind === 'unit' ? currentMeter() : null;
    const key = [kind, p.id, at, ok, finished, text, JSON.stringify(meter)].join('|');
    if (key === taskKey) return;
    taskKey = key;
    host.textContent = '';
    host.append(el('p', '', text));
    if (meter) host.append(drawMeter(meter));
    if (kind === 'unit' && ok && !finished) host.append(btn('btn main', 'Siguiente', next));
    if (kind === 'case' && !verdict?.solved) host.append(btn('btn main', 'Comprobar', verifyCase));
    host.append(btn('key', 'Ver', () => zoned() ? showZone('practice') : setPractice(true)));
  }

  // Señala en la mesa dónde está lo que pide el paso (o la última pista de un caso)
  function paintLooks() {
    $$('.look').forEach(n => n.classList.remove('look'));
    if (!practice) return;
    const { kind, p, at, memo, hints, verdict, finished } = practice;
    let keys = [];
    if (kind === 'unit') {
      if (!finished && (p.steps[at].info || !memo.done[at])) keys = p.steps[at].look || [];
    } else if (hints >= p.hints.length && !verdict?.solved) keys = p.look;
    for (const entry of keys) {
      // «a|b»: el primero que exista; así un mando de la pantalla cae en su View si la página no está abierta
      let found = [], key = '';
      for (key of entry.split('|')) {
        found = $$(`[data-at="${key}"]`);
        if (found.length) break;
      }
      // Si el canal está en otra capa, se señala el botón de la capa
      const m = !found.length && key.match(/^(?:sel|solo|fader)-(ch|bus|dca|fx|mtx)-(\d+)$/);
      if (m) found = $$(`[data-at="${m[1] === 'ch' ? 'layer-in-' + Math.floor(m[2] / 8) : m[1] === 'fx' ? 'layer-in-fx' : 'layer-grp-' + m[1] + (m[1] === 'bus' && m[2] > 7 ? 2 : '')}"]`);
      for (const n of found) {
        n.classList.add('look');
        // En el móvil puede estar en las otras cuatro tiras: se señala el botón que las enseña
        const strips = n.closest('.strips[data-half]'), half = strips && ([...strips.children].indexOf(n.closest('.strip')) > 3 ? 1 : 0);
        if (strips && +strips.dataset.half !== half) $(`#${strips.closest('.bank').id} .half .key:nth-child(${half + 1})`)?.classList.add('look');
        // En una pantalla pequeña puede estar en otra zona: se señala también su botón
        if (zoned() && !n.offsetParent) {
          const zone = n.closest('.channel') ? 'strip' : n.closest('.screen') ? 'screen' : !n.closest('.surface') ? '' : projecting() && n.closest('#bank-grp') ? 'groups' : 'faders';
          if (zone && !(zone === 'faders' && document.body.dataset.zone === 'groups' && !n.closest('#bank-in'))) $(`.zones button[data-zone="${zone}"]`).classList.add('look');
        }
      }
    }
  }

  // ---------- Bienvenida: por dónde empezar. El mismo clic enciende el sonido ----------
  function welcome() {
    const box = $('#welcome'), pending = P.UNITS.find(u => progress[u.id] > 0 && !done.has(doneKey('unit', u)));
    const unit = pending || nextUp('unit'), left = pending ? progress[pending.id] : 0, started = done.size > 0 || !!pending;
    const go = after => () => {
      box.hidden = true;
      powerOn().then(powerLabel);
      after();
    };
    const open = tab => {
      learnTab = tab;
      store.set('pestana', tab);
      setPractice(true);
      if (zoned()) showZone('practice');
    };
    const choice = (cls, title, text, after) => {
      const b = btn('choice ' + cls, '', go(after));
      b.append(el('b', '', title), el('span', '', text));
      return b;
    };
    const card = el('div', 'welcome-card');
    card.append(el('h2', '', started ? '¿Por dónde sigues?' : '¿Por dónde empiezas?'),
      el('p', '', 'Dentro de la mesa hay una banda tocando. Ponte los auriculares o sube un poco el volumen.'),
      choice('first', started && unit ? 'Seguir: ' + unit.title : 'Empezar desde cero',
        left ? `Vas por el paso ${left + 1} de ${unit.steps.length}. Sigues donde lo dejaste.`
          : unit ? `Paso a paso, una cosa cada vez: ${unit.goal.toLowerCase().replace(/\.$/, '')}.` : 'Repasa cualquier unidad del paso a paso.',
        () => { open('units'); if (unit) openPractice('unit', unit, left); }),
      choice('', 'Resolver un caso real', 'Alguien te cuenta qué falla y tú lo arreglas en la mesa.', () => open('cases')),
      choice('', 'Tocar a mi aire', 'La mesa entera, sin guion.', () => {}));
    box.textContent = '';
    box.append(card);
    box.hidden = false;
    card.querySelector('.choice').focus({ preventScroll: true });
  }

  return { get practice() { return practice; }, open: openPractice, check, welcome, paint() { paintPractice(); paintLooks(); } };
};
