// ISDE: lo que enseña el escritorio común (../../assets/escritorio/escritorio.js, donde se explica cada campo).
window.MODULO = {
  id: 'isde',
  nombre: 'ISDE',
  titulo: 'Instalaciones de Sonorización de Eventos',
  cap: 'var(--cap-isde)',
  boot: 'isde_ok',
  reels: true,
  temas: [
    { id: 'sonido1', code: '01', label: 'Acústica', title: 'Fundamentos de acústica', c: 'var(--cap)', lesson: 'lessons/sonido1.html', deck: 'slides/sonido1.json', pptx: 'slides/sonido1.pptx',
      desc: 'Elementos de un sistema de sonido, fundamentos físicos, decibelios, reverberación y efecto del ambiente.' },
    { id: 'sonido2', code: '02', label: 'Previo, EQ y dinámica', title: 'Preamp, EQ, compresor y puerta de ruido', c: '#6b9bf5', lesson: 'lessons/sonido2.html', deck: 'slides/sonido2.json', pptx: 'slides/sonido2.pptx',
      desc: 'Lo básico para controlar cada canal de una mesa de mezclas, con la Behringer X32 Compact de ejemplo.' },
    { id: 'conexiones', code: '03', label: 'Cableado y conexiones', title: 'Cableado y conexiones', c: '#4f86f2', lesson: 'lessons/conexiones.html', deck: 'slides/conexiones.json', pptx: 'slides/conexiones.pptx',
      desc: 'Niveles de señal, cables balanceados, conectores, cajas de inyección, phantom y manguera.' },
    { id: 'altavoces', code: '04', label: 'Altavoces y potencia', title: 'Altavoces y potencia', c: '#7ca8f6', lesson: 'lessons/altavoces.html', deck: 'slides/altavoces.json', pptx: 'slides/altavoces.pptx',
      desc: 'Tipos de altavoz, vías, activos y pasivos, impedancia, potencia y cobertura.' },
    { id: 'montaje', code: '05', label: 'Montaje y prueba', title: 'Planos, rider y prueba de sonido', c: '#5f93f4', lesson: 'lessons/montaje.html', deck: 'slides/montaje.json', pptx: 'slides/montaje.pptx',
      desc: 'Rider, lista de canales, planos, orden de montaje, prueba de sonido y acoples.' },
    { id: 'averias', code: '06', label: 'Averías y seguridad', title: 'Averías y seguridad', c: '#8ab1f7', lesson: 'lessons/averias.html', deck: 'slides/averias.json', pptx: 'slides/averias.pptx',
      desc: 'Cómo localizar fallos, electricidad, cargas, protección del oído y medio ambiente.' },
    { id: 'referencias', code: 'ref', label: 'Referencias', title: 'Referencias', c: '#a9c4f9', lesson: 'lessons/referencias.html',
      desc: 'Reels de artistas y técnicos de sonido: directo, síntesis y producción.' },
    { id: 'guia', code: 'gu', label: 'Guía del módulo', title: 'Guía del módulo', c: '#bcd1fb', span: 1120, deck: 'slides/guia.json', pptx: 'slides/guia.pptx',
      desc: 'Contenidos, objetivos, competencias, resultados de aprendizaje y lo imprescindible.' }
  ],
  accesos: [
    { title: 'Cables y conectores', go: ['conexiones', 'conectores'], icon: 'plug', note: 'Qué lleva cada uno y dónde se usa' },
    { title: 'Tipos de filtro', go: ['sonido2', 'eq'], icon: 'wave', note: 'Ecualización: bandas, parámetros y curvas' },
    { title: 'Orden en la mesa', go: ['sonido2', 'x32'], icon: 'faders', note: 'Gain, gate, EQ y compresor' },
    { title: 'Antes de abrir puertas', go: ['montaje', 'lista'], icon: 'check', note: 'Lista de comprobación del montaje' },
    { title: 'Síntomas de avería', go: ['averias', 'sintomas'], icon: 'question', note: 'No suena, zumba, distorsiona…' },
    { title: 'Vídeos sobre Fourier', go: ['sonido1', 'referencias'], icon: 'play', note: 'Del tiempo a la frecuencia' }
  ],
  apps: {
    // El simulador es una página aparte: se carga la primera vez que se abre y se queda como se dejó
    banco: {
      name: 'Banco', title: 'Banco de montaje', icon: 'faders', c: '#3d7bf0', hash: 'banco',
      style: '--x:40px;--y:16px;--w:1240px;--h:760px',
      body: '<iframe data-src="lessons/banco.html" allow="fullscreen" title="Banco de montaje" style="display:block;width:100%;height:100%;border:0;background:#1c1e25"></iframe>',
      open: win => {
        const f = win.querySelector('iframe');
        if (f.getAttribute('src')) return f.contentWindow?.reanudaBanco?.();
        // Un clic dentro del simulador también trae la ventana al frente
        f.addEventListener('load', () => f.contentWindow.addEventListener('pointerdown', () => win.dispatchEvent(new Event('pointerdown'))));
        f.src = f.dataset.src;
      },
      close: win => win.querySelector('iframe').contentWindow?.pausaBanco?.()
    },
    mesa: {
      name: 'Mesa', title: 'Mesa de mezclas', icon: 'mixer', c: '#3d7bf0', hash: 'mesa',
      style: '--x:8px;--y:8px;--w:1360px;--h:820px',
      body: '<iframe data-src="lessons/mesa.html" allow="fullscreen; autoplay" title="Mesa de mezclas" style="display:block;width:100%;height:100%;border:0;background:#0f1115"></iframe>',
      open: win => {
        const f = win.querySelector('iframe');
        if (f.getAttribute('src')) return f.contentWindow?.reanudaMesa?.();
        f.addEventListener('load', () => f.contentWindow.addEventListener('pointerdown', () => win.dispatchEvent(new Event('pointerdown'))));
        f.src = f.dataset.src;
      },
      close: win => win.querySelector('iframe').contentWindow?.pausaMesa?.()
    },
    leyes: {
      name: 'Normativa', title: 'Normativa y leyes', icon: 'law', c: '#3d7bf0', hash: 'normativa',
      style: '--x:260px;--y:24px;--w:820px;--h:640px',
      body: '<div data-normativa></div>',
      open: win => window.Normativa.mount(win.querySelector('[data-normativa]'), { modulo: 'isde' })
    }
  },
  // Tests de repaso y esquemas de los apuntes
  onLesson: doc => {
    window.Repaso.mount(doc);
    doc.querySelectorAll('div[data-fig]').forEach(d => { d.innerHTML = window.Figuras.svg(d.dataset.fig, 'l'); });
  }
};
