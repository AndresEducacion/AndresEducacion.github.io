// ISDE: lo que enseña el escritorio común (../../assets/escritorio/escritorio.js, donde se explica cada campo).
window.MODULO = {
  id: 'isde',
  nombre: 'ISDE',
  titulo: 'Instalaciones de Sonorización de Eventos',
  cap: 'var(--cap-isde)',
  boot: 'isde_ok',
  temas: [
    { id: 'sonido1', code: '01', label: 'Acústica', title: 'Fundamentos de acústica', c: 'var(--cap)', lesson: 'lessons/sonido1.html',
      desc: 'Elementos de un sistema de sonido, fundamentos físicos, decibelios, reverberación y efecto del ambiente.' },
    { id: 'sonido2', code: '02', label: 'Previo, EQ y dinámica', title: 'Preamp, EQ, compresor y puerta de ruido', c: '#6b9bf5', lesson: 'lessons/sonido2.html',
      desc: 'Lo básico para controlar cada canal de una mesa de mezclas, con la Behringer X32 Compact de ejemplo.' },
    { id: 'referencias', code: 'ref', label: 'Referencias', title: 'Referencias', c: '#94b6f8', lesson: 'lessons/referencias.html',
      desc: 'Reels de artistas y técnicos de sonido: directo, síntesis y producción.' },
    { id: 'guia', code: 'gu', label: 'Guía del módulo', title: 'Guía del módulo', c: '#bcd1fb', span: 1120, deck: 'slides/guia.json', pptx: 'slides/guia.pptx',
      desc: 'Contenidos, objetivos, competencias, resultados de aprendizaje y lo imprescindible.' }
  ],
  accesos: [
    { title: 'Cables y conectores', go: ['sonido1', 'elementos'], icon: 'plug', note: 'Qué es cada elemento y cómo se conecta' },
    { title: 'Tipos de filtro', go: ['sonido2', 'eq'], icon: 'wave', note: 'Ecualización: bandas, parámetros y curvas' },
    { title: 'Orden en la mesa', go: ['sonido2', 'x32'], icon: 'faders', note: 'Gain, gate, EQ y compresor' },
    { title: 'Vídeos sobre Fourier', go: ['sonido1', 'referencias'], icon: 'play', note: 'Del tiempo a la frecuencia' }
  ],
  apps: {
    leyes: {
      name: 'Normativa', title: 'Normativa y leyes', icon: 'law', c: '#3d7bf0', hash: 'normativa',
      style: '--x:260px;--y:24px;--w:820px;--h:640px',
      body: '<div data-normativa></div>',
      open: win => window.Normativa.mount(win.querySelector('[data-normativa]'), { modulo: 'isde' })
    }
  },
  // Las publicaciones de Instagram las dibuja su propio script, que solo se carga si la lección las lleva
  onLesson: doc => {
    if (!doc.querySelector('.instagram-media')) return;
    if (window.instgrm) return window.instgrm.Embeds.process();
    const s = document.createElement('script');
    s.src = 'https://www.instagram.com/embed.js';
    s.async = true;
    document.head.appendChild(s);
  }
};
