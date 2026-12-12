// Piezas de programación para las lecciones que se leen en Apuntes: sketches de p5.js, scripts desplegables,
// botón «Copiar» y coloreado con Prism (si la página lo carga). Lo usa el módulo que lo necesite desde su onLesson:
//   onLesson: (doc, base) => window.Codigo.mount(doc, base)
// Todo va dentro de una función para no crear más nombre global que Codigo.
window.Codigo = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const LANGS = { csharp: 'C#', javascript: 'JavaScript', js: 'JavaScript' };
  const highlight = el => window.Prism?.highlightElement(el);
  const langOf = pre => {
    const m = (pre.querySelector('code')?.className || '').match(/language-(\w+)/);
    return m ? LANGS[m[1]] || m[1] : 'Texto';
  };

  function addCopy(pre) {
    if (!navigator.clipboard || pre.classList.contains('console')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'copy';
    b.textContent = 'Copiar';
    b.addEventListener('click', () => {
      navigator.clipboard.writeText(pre.querySelector('code')?.textContent ?? pre.textContent).then(() => {
        b.textContent = 'Copiado';
        b.classList.add('ok');
        setTimeout(() => { b.textContent = 'Copiar'; b.classList.remove('ok'); }, 1500);
      });
    });
    pre.appendChild(b);
  }
  // El botón va en una envoltura para que no se desplace con el código ni entre en lo que colorea Prism
  function prepareBlock(pre) {
    if (!pre.classList.contains('console')) pre.dataset.lang = langOf(pre);
    const code = pre.querySelector('code[class*="language-"]');
    if (code) highlight(code);
    addCopy(pre);
  }

  // <details class="code-file" data-file="…">: carga el archivo de código la primera vez que se abre
  function mountFile(det, base) {
    const url = new URL(det.dataset.file, base).href;
    const lang = det.dataset.lang || 'csharp';
    det.addEventListener('toggle', async () => {
      if (!det.open || det.querySelector('pre')) return;
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.className = 'language-' + lang;
      code.textContent = 'Cargando…';
      pre.appendChild(code);
      det.appendChild(pre);
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(r.status);
        code.textContent = await r.text();
      } catch {
        code.textContent = 'No se ha podido cargar el archivo.';
      }
      prepareBlock(pre);
      const a = document.createElement('a');
      a.className = 'btn';
      a.href = url;
      a.download = '';
      a.textContent = 'Descargar ' + url.split('/').pop();
      det.appendChild(a);
    });
  }

  // <figure class="p5" data-w="400" data-h="400" [data-sketch="ID"]><script type="text/plain">código</script></figure>
  // Con data-sketch se incrusta el editor de p5.js con ese sketch de la cuenta del profesor.
  // Sin él, muestra el código editable junto al sketch en marcha. Ctrl+Enter o «Ejecutar» lo vuelve a lanzar.
  // p5.js llama a setup() desde una promesa: sus errores llegan por unhandledrejection, los de draw() por onerror.
  const P5_SRC = 'https://cdn.jsdelivr.net/npm/p5@1.11.11/lib/p5.min.js';
  const P5_HEAD = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:transparent;color:#888;font:13px ui-monospace,monospace;overflow:hidden}body{display:flex;align-items:center;justify-content:center}main{display:contents}canvas{display:block;max-width:100%!important;max-height:100%!important;width:auto!important;height:auto!important}</style><script>function rep(m,l){parent.postMessage({p5err:String(m),line:l},'*')}onerror=function(m,s,l){rep(m,l)};onunhandledrejection=function(e){var r=e.reason||{},n=String(r.stack||'').match(/srcdoc:(\\d+)/);rep(r.message||r,n?+n[1]:0)}</script><script src="${P5_SRC}"></script></head><body><script>\n`;
  const P5_OFFSET = P5_HEAD.split('\n').length - 1;
  const P5_USER = 'AndresEducacion';

  // Un solo oyente para los errores de todos los sketches que haya en pantalla
  addEventListener('message', e => {
    if (!e.data?.p5err) return;
    const fig = [...document.querySelectorAll('figure.p5')].find(f => f.querySelector('.p5-stage iframe')?.contentWindow === e.source);
    if (!fig) return;
    const err = fig.querySelector('.p5-err');
    const line = e.data.line - P5_OFFSET;
    err.textContent = `Error${line > 0 ? ` en la línea ${line}` : ''}: ${e.data.p5err}`;
    err.hidden = false;
  });

  function dedent(s) {
    const lines = s.replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
    const pad = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
    return lines.map(l => l.slice(pad)).join('\n');
  }

  function p5Head(text) {
    const head = document.createElement('div');
    head.className = 'p5-head';
    head.innerHTML = `<b>p5.js</b><span>${text}</span>`;
    return head;
  }

  function mountEditor(fig, sketch) {
    const url = sketch.startsWith('http') ? sketch : `https://editor.p5js.org/${P5_USER}/sketches/${sketch}`;
    const box = document.createElement('div');
    box.className = 'p5-editor';
    if (fig.dataset.eh) box.style.setProperty('--eh', `${fig.dataset.eh}px`);
    const frame = document.createElement('iframe');
    frame.src = url;
    frame.title = 'Editor de p5.js';
    frame.loading = 'lazy';
    frame.allow = 'fullscreen; clipboard-write';
    box.appendChild(frame);
    const bar = document.createElement('div');
    bar.className = 'p5-bar';
    bar.innerHTML = `<span class="gap">Puedes editar el código aquí, pero no se guarda: para conservar tus cambios, ábrelo y guarda una copia en tu cuenta.</span><a href="${esc(url)}" target="_blank" rel="noopener">Abrir en el editor ↗</a>`;
    const cap = fig.querySelector('figcaption');
    fig.prepend(p5Head('Editor de p5.js · pulsa ▶ para ejecutar'), box, bar);
    if (cap) fig.appendChild(cap);
  }

  function mountP5(fig) {
    const src = fig.querySelector('script[type="text/plain"]');
    if (fig.dataset.sketch) {
      src?.remove();
      mountEditor(fig, fig.dataset.sketch);
      return;
    }
    if (!src) return;
    const original = dedent(src.textContent);
    src.remove();
    const w = +fig.dataset.w || 400, h = +fig.dataset.h || 400;

    const pre = document.createElement('pre');
    const code = document.createElement('code');
    code.className = 'language-javascript';
    code.spellcheck = false;
    code.setAttribute('contenteditable', 'plaintext-only');
    code.setAttribute('aria-label', 'Código del sketch (editable)');
    code.textContent = original;
    pre.appendChild(code);
    const left = document.createElement('div');
    left.className = 'p5-code';
    left.appendChild(pre);

    const stage = document.createElement('div');
    stage.className = 'p5-stage';
    stage.style.setProperty('--ar', `${w} / ${h}`);
    const out = document.createElement('div');
    out.className = 'p5-out';
    out.appendChild(stage);

    const bar = document.createElement('div');
    bar.className = 'p5-bar';
    bar.innerHTML = `<button type="button" data-run>▶ Ejecutar</button><button type="button" data-reset>Restaurar</button><span class="gap"></span>${fig.dataset.editor ? `<a href="${esc(fig.dataset.editor)}" target="_blank" rel="noopener">Abrir en el editor ↗</a>` : ''}`;
    const err = document.createElement('p');
    err.className = 'p5-err';
    err.hidden = true;

    const cap = fig.querySelector('figcaption');
    // Los botones y el error van pegados al código, encima del resultado
    fig.prepend(p5Head('Vista previa · edita el código y pulsa Ctrl+Enter'), left, bar, err, out);
    if (cap) fig.appendChild(cap);
    highlight(code);
    addCopy(pre);

    let frame = null;
    const run = () => {
      err.hidden = true;
      frame?.remove();
      frame = document.createElement('iframe');
      frame.title = 'Resultado del sketch';
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.srcdoc = P5_HEAD + code.textContent.replace(/<\/script/gi, '<\\/script') + '\n</script></body></html>';
      stage.appendChild(frame);
    };

    bar.querySelector('[data-run]').addEventListener('click', () => { highlight(code); run(); });
    bar.querySelector('[data-reset]').addEventListener('click', () => { code.textContent = original; highlight(code); run(); });
    code.addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
      else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); }
    });
    code.addEventListener('blur', () => highlight(code));

    // El sketch solo arranca cuando la figura entra en pantalla
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); run(); } }, { rootMargin: '200px' });
      io.observe(fig);
    } else run();
  }

  function mount(root, base = location.href) {
    root.querySelectorAll('pre').forEach(prepareBlock);
    root.querySelectorAll('details.code-file[data-file]').forEach(det => mountFile(det, base));
    root.querySelectorAll('figure.p5').forEach(mountP5);
  }

  return { mount };
})();
