// Tests de repaso de los apuntes. En la lección va una lista con una pregunta por punto:
//   <ol class="repaso" data-key="tema">
//     <li><p>Pregunta</p><ul><li data-ok>La correcta</li><li>Otra</li></ul><p class="why">Explicación</p></li>
//   </ol>
// El módulo llama a window.Repaso.mount(doc) desde onLesson. Las respuestas se barajan en cada intento
// y el mejor resultado se guarda en este navegador.
window.Repaso = (() => {
  const key = id => `${window.MODULO?.id || 'web'}-test-${id}`;
  const get = id => { try { return Number(localStorage.getItem(key(id))) || 0; } catch { return 0; } };
  const set = (id, n) => { try { localStorage.setItem(key(id), n); } catch {} };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

  function build(list) {
    const id = list.dataset.key;
    const data = [...list.children].map(li => ({
      q: li.querySelector(':scope > p:not(.why)').innerHTML,
      why: li.querySelector(':scope > .why')?.innerHTML || '',
      opts: [...li.querySelectorAll(':scope > ul > li')].map(o => ({ html: o.innerHTML, ok: o.hasAttribute('data-ok') }))
    }));
    const foot = el('div', 'repaso-foot');
    foot.setAttribute('role', 'status');
    list.after(foot);

    function start() {
      let done = 0, hits = 0;
      const status = () => {
        const best = get(id);
        foot.innerHTML = done < data.length
          ? `<span>${done} / ${data.length} contestadas · ${hits} aciertos${best ? ` · mejor: ${best} / ${data.length}` : ''}</span>`
          : `<span><b>${hits} / ${data.length}</b> ${hits === data.length ? '¡Todo bien!' : hits >= data.length * 0.7 ? 'Bien. Repasa las que has fallado.' : 'Conviene repasar el tema y volver a intentarlo.'} Mejor resultado: ${best} / ${data.length}</span>`;
        if (done) {
          const again = el('button', '', 'Repetir');
          again.type = 'button';
          again.addEventListener('click', start);
          foot.appendChild(again);
        }
      };
      list.replaceChildren(...data.map(item => {
        const li = el('li'), q = el('p', 'q', item.q), box = el('div', 'opts'), why = el('p', 'why', item.why);
        why.hidden = true;
        shuffle([...item.opts]).forEach(o => {
          const b = el('button', 'opt', o.html);
          b.type = 'button';
          if (o.ok) b.dataset.ok = '';
          b.addEventListener('click', () => {
            if (li.dataset.done) return;
            li.dataset.done = o.ok ? 'bien' : 'mal';
            done++;
            if (o.ok) hits++;
            b.classList.add(o.ok ? 'ok' : 'ko');
            box.querySelector('[data-ok]').classList.add('ok');
            box.querySelectorAll('button').forEach(x => x.setAttribute('aria-disabled', 'true'));
            why.hidden = false;
            why.dataset.say = o.ok ? 'Correcto.' : 'No es esa.';
            if (done === data.length && hits > get(id)) set(id, hits);
            status();
          });
          box.appendChild(b);
        });
        li.append(q, box, why);
        return li;
      }));
      status();
    }
    start();
  }

  return { mount: root => root.querySelectorAll('ol.repaso[data-key]').forEach(build) };
})();
