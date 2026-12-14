// PRTV: lo que enseña el escritorio común (../../assets/escritorio/escritorio.js, donde se explica cada campo).
window.MODULO = {
  id: 'prtv',
  nombre: 'PRTV',
  titulo: 'Procesos de Realización de Televisión',
  cap: 'var(--cap-prtv)',
  boot: 'prtv_ok',
  reels: true,
  temas: [
    { id: 'ut2', code: 'UT2', label: 'Informativos', title: 'Emisión de piezas de vídeo y fuentes en informativos', c: 'var(--cap)', lesson: 'lessons/ut2.html',
      span: 1120, deck: 'slides/ut2.json', pptx: 'slides/ut2.pptx',
      desc: 'Géneros informativos, formatos de pieza, grafismo, grabación, escaleta y emisión en directo, con herramientas para practicar y un test.' }
  ],
  accesos: [
    { title: 'El telediario', go: ['ut2', 'telediario'], icon: 'slides', note: 'Estructura, colas y totales' },
    { title: 'Grafismo en pantalla', go: ['ut2', 'grafismo'], icon: 'grid', note: 'Pantalla de pruebas' },
    { title: 'Glosario', go: ['ut2', 'glosario'], icon: 'book', note: 'Tarjetas para repasar' },
    { title: 'Test de la UT2', go: ['ut2', 'autoevaluacion'], icon: 'question', note: 'Diez preguntas' }
  ],
  apps: {
    // El simulador es una página aparte: se carga la primera vez que se abre y se queda como se dejó
    cabina: {
      name: 'Cabina', title: 'Cabina de realización', icon: 'camera', c: '#ff6f9f', hash: 'cabina',
      style: '--x:40px;--y:16px;--w:1240px;--h:760px',
      body: '<iframe data-src="lessons/cabina.html" title="Cabina de realización" style="display:block;width:100%;height:100%;border:0;background:#191919"></iframe>',
      open: win => {
        const f = win.querySelector('iframe');
        if (f.getAttribute('src')) return;
        // Un clic dentro del simulador también trae la ventana al frente
        f.addEventListener('load', () => f.contentWindow.addEventListener('pointerdown', () => win.dispatchEvent(new Event('pointerdown'))));
        f.src = f.dataset.src;
      },
      close: win => win.querySelector('iframe').contentWindow?.pausaCabina?.()
    },
    leyes: {
      name: 'Normativa', title: 'Normativa y leyes', icon: 'law', c: '#ff6f9f', hash: 'normativa',
      style: '--x:260px;--y:24px;--w:820px;--h:640px',
      body: '<div data-normativa></div>',
      open: win => window.Normativa.mount(win.querySelector('[data-normativa]'), { modulo: 'prtv' })
    }
  },
  // Línea del tiempo, pantalla de grafismo, mezclador, simulador de tiempos, glosario y test
  onLesson: doc => window.UT2.mount(doc)
};
