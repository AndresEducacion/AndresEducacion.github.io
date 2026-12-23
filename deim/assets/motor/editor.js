// El editor de código: un textarea con el texto coloreado detrás, números de línea, sugerencias, errores subrayados y las líneas que se ejecutan.
//   Editor.crea(contenedor, { cambia(texto), guarda(), palabra(texto, línea), tipos() }) → { abre, valor, errores, sigue, va, foco, mete }
(() => {
  const CLAVES = 'using public private void class if else for foreach while return new true false null int float double bool string var in break continue this'.split(' ');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const RE = /(\/\/.*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?)|(\b\d+(?:\.\d+)?f?\b|\.\d+f?\b)|([\p{L}_][\p{L}\p{N}_]*)/gu;
  function color(s) {
    let out = '', i = 0;
    for (const m of s.matchAll(RE)) {
      out += esc(s.slice(i, m.index)); i = m.index + m[0].length;
      const c = m[1] ? (/TODO/.test(m[1]) ? 'k-todo' : 'k-com') : m[2] ? 'k-str' : m[3] ? 'k-num' : CLAVES.includes(m[4]) ? 'k-cla' : /^\s*\(/.test(s.slice(i)) ? 'k-fun' : /^\p{Lu}/u.test(m[4]) ? 'k-tip' : '';
      out += c ? `<span class="${c}">${esc(m[0])}</span>` : esc(m[0]);
    }
    return out + esc(s.slice(i));
  }

  function crea(cont, op) {
    cont.innerHTML = '<div class="ed-num" aria-hidden="true"></div><div class="ed-caja"><div class="ed-fondo" aria-hidden="true"></div><pre class="ed-color" aria-hidden="true"></pre><textarea class="ed-txt" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" wrap="off" aria-label="Código del script"></textarea><div class="ed-sug" role="listbox" hidden></div><span class="ed-regla" aria-hidden="true">0000000000</span></div>';
    const q = s => cont.querySelector(s), num = q('.ed-num'), caja = q('.ed-caja'), fondo = q('.ed-fondo'), pre = q('.ed-color'), ta = q('.ed-txt'), sug = q('.ed-sug'), regla = q('.ed-regla');
    let errs = [], marcadas = null, nuevas = [], lista = [], cual = 0, desde = 0;
    const medida = () => ({ w: regla.getBoundingClientRect().width / 10 || 7.8, h: parseFloat(getComputedStyle(ta).lineHeight) || 20 });
    const lineas = () => ta.value.split('\n');
    const donde = (p = ta.selectionStart) => { const a = ta.value.slice(0, p).split('\n'); return { l: a.length, c: a.at(-1).length + 1 }; };

    function pinta() {
      const l = lineas(), { w, h } = medida();
      pre.innerHTML = color(ta.value) + '\n';
      const vivos = errs.filter(e => l[e.line - 1] === e.fila);   // si la línea ha cambiado, el subrayado ya no vale
      const malas = new Set(vivos.map(e => e.line));
      num.innerHTML = l.map((_, i) => `<i class="${malas.has(i + 1) ? 'mal' : ''}${marcadas && marcadas.has(i + 1) ? ' va' : nuevas.includes(l[i]) ? ' nu' : ''}">${i + 1}</i>`).join('');
      fondo.innerHTML = [...(marcadas || [])].map(([n, v]) => `<b class="va" style="top:${(n - 1) * h}px">${v && l[n - 1] !== undefined ? `<em style="left:${(l[n - 1].length + 2) * w}px">${esc(v)}</em>` : ''}</b>`).join('')
        + vivos.map(e => `<s style="top:${e.line * h - 4}px;left:${(e.col - 1) * w}px;width:${Math.max(1, e.len) * w}px"></s>`).join('');
      mueve();
    }
    function mueve() { const t = `translate(${-ta.scrollLeft}px,${-ta.scrollTop}px)`; pre.style.transform = fondo.style.transform = t; num.style.transform = `translateY(${-ta.scrollTop}px)`; }
    // Con execCommand se conserva el deshacer del navegador
    const mete = (txt, atras = 0) => {
      ta.focus();
      if (!document.execCommand('insertText', false, txt)) { ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }
      if (atras) ta.selectionStart = ta.selectionEnd = ta.selectionStart - atras;
    };

    // ---------- Sugerencias ----------
    const PALABRAS = window.Cuaderno.PALABRAS, tipos = window.Unity.api.tipos;
    const PROP = { transform: 'Transform', gameObject: 'GameObject', material: 'Material', color: 'Color', position: 'Vector3', localPosition: 'Vector3', localScale: 'Vector3', eulerAngles: 'Vector3', rotation: 'Quaternion' };
    const claves = o => Object.keys(o || {});
    function miembros(antes) {
      const m = /([\p{L}_][\p{L}\p{N}_]*)(\[[^\]]*\])?\.$/u.exec(antes);
      if (!m) return [];
      const [, n, ix] = m, T = tipos[n];
      if (T && (T.est || T.estM) && n !== 'Transform') return [...claves(T.estM), ...claves(T.est)];
      const d = new RegExp(`([\\p{L}_][\\p{L}\\p{N}_]*)(\\[\\])?\\s+${n}\\b`, 'u').exec(ta.value);
      let t = PROP[n] || (d && d[1]);
      if (!PROP[n] && d && d[2] && !ix) return ['Length'];
      t = tipos[t];
      return t ? [...claves(t.inst), ...claves(t.instM)] : [];
    }
    function sugiere() {
      const p = ta.selectionStart, antes = ta.value.slice(0, p), fila = antes.slice(antes.lastIndexOf('\n') + 1);
      if (p !== ta.selectionEnd || /\/\//.test(fila) || (fila.match(/"/g) || []).length % 2) return cierra();
      const pal = /[\p{L}_][\p{L}\p{N}_]*$/u.exec(antes), w = pal ? pal[0] : '', base = antes.slice(0, p - w.length), punto = /\.$/.test(base) && !/\d\.$/.test(base);
      if (!punto && w.length < 2) return cierra();
      const todo = punto ? miembros(base) : [...CLAVES, ...claves(tipos), 'transform', 'gameObject', 'GetComponent', ...new Set([...ta.value.matchAll(/[\p{L}_][\p{L}\p{N}_]{2,}/gu)].filter(m => m.index !== p - w.length).map(m => m[0]))];
      const b = w.toLowerCase();
      lista = [...new Set(todo)].filter(x => x.toLowerCase().startsWith(b) && x !== w).slice(0, 7);
      if (!lista.length) return cierra();
      cual = 0; desde = p - w.length;
      pintaSug();
    }
    function pintaSug() {
      const { w, h } = medida(), d = donde(desde), que = (PALABRAS[lista[cual]] || {}).que;
      sug.innerHTML = lista.map((x, i) => `<button type="button" role="option" tabindex="-1" aria-selected="${i === cual}">${esc(x)}</button>`).join('') + (que ? `<p>${esc(que)}</p>` : '');
      sug.hidden = false;
      const y = d.l * h - ta.scrollTop + 4, alto = sug.offsetHeight;
      sug.style.left = Math.max(0, Math.min(caja.clientWidth - sug.offsetWidth - 4, (d.c - 1) * w - ta.scrollLeft)) + 'px';
      sug.style.top = (y + alto > caja.clientHeight ? Math.max(0, y - alto - h - 6) : y) + 'px';
      [...sug.querySelectorAll('button')].forEach((b, i) => b.addEventListener('pointerdown', e => { e.preventDefault(); cual = i; acepta(); }));
    }
    const cierra = () => { sug.hidden = true; lista = []; };
    function acepta() { const x = lista[cual]; ta.selectionStart = desde; cierra(); mete(x); cierra(); }

    ta.addEventListener('input', e => { pinta(); op.cambia(ta.value); if (e.inputType !== 'insertFromPaste') sugiere(); });
    ta.addEventListener('scroll', () => { mueve(); if (!sug.hidden) cierra(); });
    ta.addEventListener('blur', () => setTimeout(cierra, 100));
    ta.addEventListener('click', () => {
      cierra();
      if (ta.selectionStart !== ta.selectionEnd) return;
      const p = ta.selectionStart, s = ta.value;
      let a = p, b = p;
      while (a > 0 && /[\p{L}\p{N}_]/u.test(s[a - 1])) a--;
      while (b < s.length && /[\p{L}\p{N}_]/u.test(s[b])) b++;
      const w = s.slice(a, b) || (/(&&|\|\||==|!=|\+\+|--|\+=|-=)/.exec(s.slice(Math.max(0, p - 2), p + 2)) || [])[0] || (s[p] || '').trim() || (s[p - 1] || '').trim();
      op.palabra(w, donde().l);
    });
    ta.addEventListener('keydown', e => {
      if (!sug.hidden && lista.length) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cual = (cual + (e.key === 'ArrowDown' ? 1 : lista.length - 1)) % lista.length; pintaSug(); return; }
        if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); acepta(); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cierra(); return; }
      }
      const p = ta.selectionStart, s = ta.value, fila = s.slice(s.lastIndexOf('\n', p - 1) + 1, p);
      if (e.key === 'Escape') { ta.dataset.sale = '1'; return; }   // Esc y luego Tab: salir del editor con el teclado
      if (e.key === 'Tab' && !ta.dataset.sale) {
        e.preventDefault();
        if (e.shiftKey) { const n = /^ {1,4}/.exec(fila); if (n) { ta.selectionStart = p - fila.length; ta.selectionEnd = p - fila.length + n[0].length; document.execCommand('delete'); } } else mete(' '.repeat(4 - fila.length % 4));
      } else if (e.key === 'Enter' && !e.ctrlKey) {
        e.preventDefault();
        const sang = /^\s*/.exec(fila)[0], abre = /\{\s*$/.test(fila);
        if (abre && s[p] === '}') mete(`\n${sang}    \n${sang}`, sang.length + 1); else mete('\n' + sang + (abre ? '    ' : ''));
      } else if (e.key === '}' && /^\s{4,}$/.test(fila) && p === ta.selectionEnd) {
        e.preventDefault(); ta.selectionStart = p - 4; mete('}');
      } else if (e.key === '{' && p === ta.selectionEnd && /^\s*$/.test(s.slice(p).split('\n')[0])) { e.preventDefault(); mete('{}', 1); }
      else if (/^[)\]}"]$/.test(e.key) && s[p] === e.key && p === ta.selectionEnd && e.key !== '}') { e.preventDefault(); ta.selectionStart = ta.selectionEnd = p + 1; }
      else if (e.key === '}' && s[p] === '}' && s[p - 1] === '{') { e.preventDefault(); ta.selectionStart = ta.selectionEnd = p + 1; }
      if (e.key !== 'Shift') delete ta.dataset.sale;
    });
    new ResizeObserver(pinta).observe(caja);
    document.fonts && document.fonts.ready.then(pinta);

    return {
      abre(txt) { if (ta.value !== txt) ta.value = txt; ta.scrollTop = ta.scrollLeft = 0; marcadas = null; cierra(); pinta(); },
      valor: () => ta.value,
      // Las líneas que acaba de añadir un paso, señaladas en el margen hasta que se cambian
      nuevas(l) { nuevas = l; pinta(); const f = lineas(), i = f.findIndex(x => l.includes(x)); if (i >= 0) this.asoma(Math.min(f.length, i + Math.min(l.length, 6))); },
      errores(l) { const f = lineas(); errs = l.map(e => ({ ...e, fila: f[e.line - 1] })); pinta(); },
      // Map(línea → «nombre = valor»), o null para dejar de seguir la ejecución
      sigue(m) { if (!m && !marcadas) return; marcadas = m; pinta(); },
      va(l, c = 1) {
        const f = lineas(), { h } = medida(), p = f.slice(0, l - 1).reduce((n, x) => n + x.length + 1, 0) + c - 1;
        ta.focus({ preventScroll: true }); ta.selectionStart = ta.selectionEnd = Math.min(p, ta.value.length);
        ta.scrollTop = Math.max(0, (l - 1) * h - ta.clientHeight / 2.5); mueve();
      },
      asoma(l) { const { h } = medida(), y = (l - 1) * h; if (y < ta.scrollTop || y > ta.scrollTop + ta.clientHeight - h * 2) { ta.scrollTop = Math.max(0, y - ta.clientHeight / 3); mueve(); } },
      mete, foco: () => ta.focus(), el: ta, lee: ro => { ta.readOnly = ro; }
    };
  }
  window.Editor = { crea, color, esc };
})();
