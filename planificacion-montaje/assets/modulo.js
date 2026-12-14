// Montaje: lo que enseña el escritorio común (../../assets/escritorio/escritorio.js, donde se explica cada campo).
window.MODULO = {
  id: 'mont',
  nombre: 'Montaje',
  titulo: 'Planificación del montaje y postproducción',
  cap: 'var(--cap-montaje)',
  boot: 'montaje_ok',
  reels: true,
  // c: color de la carpeta (sacado de su presentación)
  temas: [
    { id: 'ut2', code: 'UT2', label: 'UT2 Planos y cortes', title: 'Planos, cortes y reglas del montaje', c: 'var(--cap)', span: 1120,
      desc: 'Escala de planos, transiciones, tiempo, espacio y ritmo, tipos de montaje y reglas de corte de Murch y Dmytryk.' },
    { id: 'premiere', code: 'PR1', label: 'Premiere paso a paso', title: 'Premiere Pro paso a paso', c: '#958aff', span: 1120,
      desc: 'Del proyecto vacío a la exportación: interfaz, importación, edición, efectos, keyframes, audio y subtítulos.' },
    { id: 'transiciones', code: 'PR2', label: 'Transiciones', title: 'Transiciones de vídeo y audio', c: '#afa6ff', span: 1120,
      desc: 'Cuándo usarlas, handles, modo A/B, Morph Cut, crossfades y fade handles.' }
  ].map(t => ({ ...t, lesson: `lessons/${t.id}.html`, deck: `slides/${t.id}/deck.html` })),
  accesos: [
    { title: 'Atajos de Premiere', go: ['premiere', 'chuleta'], icon: 'keys', note: 'Chuleta de teclado' },
    { title: 'Lista antes de entregar', go: ['premiere', 'control'], icon: 'check', note: 'Las casillas se guardan en tu navegador' },
    { title: 'Vídeos de referencia', go: ['ut2', 'videos'], icon: 'play', note: 'Match cut, elipsis, salto de eje…' },
    { title: 'Repaso de la UT2', go: ['ut2', 'repaso'], icon: 'question', note: 'Preguntas para comprobar' }
  ],
  apps: {
    kf: {
      name: 'Keyframes', icon: 'diamond', c: 'var(--cap)', hash: 'keyframes',
      style: '--x:250px;--y:30px;--w:980px;--h:660px',
      body: `<div class="doc kf-app">
        <p>Anima un rótulo con Position, Scale, Rotation y Opacity como en el panel Effect Controls de Premiere, y completa los retos.</p>
        <div class="tool-slot" data-tool="keyframes" data-text="MONTAJE"></div>
        <p><button type="button" class="kf-more" data-lesson="premiere" data-sec="efectos">Leer cómo se hace en Premiere</button></p>
      </div>`,
      open: win => window.Keyframes?.mount(win.querySelector('.tool-slot'))
    },
    ruleta: {
      name: 'Ruleta', title: 'Ruleta de escenas', icon: 'wheel', c: '#afa6ff',
      style: '--x:200px;--y:20px;--w:1080px;--h:700px',
      body: '<div class="rl" data-ruleta></div>',
      open: (win, arg) => window.Ruleta?.open(win.querySelector('[data-ruleta]'), arg),
      close: () => window.Ruleta?.pause()
    },
    leyes: {
      name: 'Normativa', title: 'Normativa y leyes', icon: 'law', c: '#7b6cff', hash: 'normativa',
      style: '--x:260px;--y:24px;--w:820px;--h:640px',
      body: '<div data-normativa></div>',
      open: win => window.Normativa.mount(win.querySelector('[data-normativa]'), { modulo: 'montaje' })
    }
  },
  onLesson: doc => doc.querySelectorAll('.tool-slot[data-tool="keyframes"]').forEach(s => window.Keyframes?.mount(s))
};
