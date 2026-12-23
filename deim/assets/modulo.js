// DEIM: lo que enseña el escritorio común (../../assets/escritorio/escritorio.js, donde se explica cada campo).
window.MODULO = {
  id: 'deim',
  nombre: 'DEIM',
  titulo: 'Desarrollo de Entornos Interactivos Multidispositivo',
  cap: 'var(--cap-deim)',
  boot: 'deim_ok',
  reels: true,
  temas: [
    { id: 'codigo1', code: '01', label: 'p5.js', title: 'Fundamentos de programación en p5.js', c: 'var(--cap)', lesson: 'lessons/codigo1.html',
      span: 1120, deck: 'slides/ia-sketch.json', pptx: 'slides/ia-sketch.pptx',
      desc: 'Variables, operadores, condicionales, bucles, funciones y eventos, con ejemplos que puedes editar y ejecutar.' },
    { id: 'codigo2', code: '02', label: 'C#', title: 'Fundamentos de programación en C#', c: '#58c47f', lesson: 'lessons/codigo2.html',
      desc: 'Los mismos conceptos en el lenguaje de Unity, con la salida de consola de cada ejemplo.' },
    { id: 'unity1', code: '03', label: 'Unity', title: 'Fundamentos de Unity', c: '#7ed29c', lesson: 'lessons/unity1.html',
      desc: 'Interfaz, GameObjects, componentes, colisiones, prefabs y primeros scripts.' },
    { id: 'tareas', code: 'ta', label: 'Tareas', title: 'Tareas', c: '#a3dfb9', lesson: 'lessons/tareas.html',
      span: 1120, deck: 'slides/tarea1.json', pptx: 'slides/tarea1.pptx',
      desc: 'Práctica en p5.js, mecánica de un videojuego y primera guía del proyecto.' },
    { id: 'repo', code: '{ }', label: 'Códigos', title: 'Repositorio de códigos de Unity', c: '#58c47f', lesson: 'lessons/repo.html',
      desc: 'Movimiento, salto, cámara, recolectables y generadores listos para copiar o descargar.' },
    { id: 'refes', code: 'ref', label: 'Referencias', title: 'Referencias', c: '#7ed29c', lesson: 'lessons/refes.html',
      desc: 'Reels de creadores de arte interactivo, shaders y videojuegos.' },
    { id: 'guia', code: 'gu', label: 'Guía del módulo', title: 'Guía del módulo', c: '#c3ead1', span: 1120, deck: 'slides/guia.json', pptx: 'slides/guia.pptx',
      desc: 'Contenidos, objetivos, competencias, resultados de aprendizaje y lo que tiene que hacer tu proyecto.' }
  ],
  accesos: [
    { title: 'Scripts para Unity', go: ['repo', 'movimiento'], icon: 'code', note: 'Movimiento, salto y cámara' },
    { title: 'Un sketch con IA', go: ['codigo1', 'ejercicio-ia'], icon: 'play', note: 'Ejemplo en cuatro iteraciones' },
    { title: 'Colisiones y triggers', go: ['unity1', 'colisiones'], icon: 'grid', note: 'Cuándo se llama cada función' },
    { title: 'Repaso de p5.js', go: ['codigo1', 'repaso'], icon: 'question', note: 'Preguntas para comprobar' }
  ],
  apps: {
    // Simulador para aprender Unity. Se carga al abrirlo por primera vez; al cerrar la ventana, se para
    motor: {
      name: 'Motor', title: 'Motor: aprende Unity', icon: 'code', c: '#2fb565', hash: 'motor',
      style: '--x:8px;--y:8px;--w:1360px;--h:820px',
      body: '<iframe data-src="lessons/motor.html" allow="fullscreen; clipboard-write" title="Motor" style="display:block;width:100%;height:100%;border:0;background:#0d0d0d"></iframe>',
      open: win => {
        const f = win.querySelector('iframe');
        if (f.getAttribute('src')) return f.contentWindow?.reanudaMotor?.();
        f.addEventListener('load', () => f.contentWindow.addEventListener('pointerdown', () => win.dispatchEvent(new Event('pointerdown'))));
        f.src = f.dataset.src;
      },
      close: win => win.querySelector('iframe').contentWindow?.pausaMotor?.()
    },
    leyes: {
      name: 'Normativa', title: 'Normativa y leyes', icon: 'law', c: '#2fb565', hash: 'normativa',
      style: '--x:260px;--y:24px;--w:820px;--h:640px',
      body: '<div data-normativa></div>',
      open: win => window.Normativa.mount(win.querySelector('[data-normativa]'), { modulo: 'deim' })
    }
  },
  // Sketches, scripts y bloques de código de las lecciones
  onLesson: (doc, base) => window.Codigo.mount(doc, base)
};
