// La vista 3D (Scene y Game) con Three.js. Es el único archivo que convierte las coordenadas de Unity a las de Three.js:
//   posición (x, y, z) → (x, y, -z)     giro (x, y, z, w) → (-x, -y, z, w)
// Recibe una lista de objetos ya calculada (Motor.escena()) y la dibuja; no sabe nada de C# ni de capítulos.
import * as T from '../../../assets/vendor/three.module.min.js';

const EJES = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, -1)];
const TINTE = [0xf0565b, 0x4fd07a, 0x5b95ff];
const aP = (o, p) => o.position.set(p.x, p.y, -p.z);
const aQ = (o, q) => o.quaternion.set(-q.x, -q.y, q.z, q.w);

function crea(cont, op) {
  const R = new T.WebGLRenderer({ antialias: true });
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  const lienzo = R.domElement;
  lienzo.setAttribute('aria-hidden', 'true');
  cont.prepend(lienzo);

  const S = new T.Scene(), taller = new T.Group(), cosas = new T.Group(), ayudas = new T.Group();
  S.add(cosas, taller, ayudas);
  const FONDO = { scene: new T.Color(0x24272a), game: new T.Color(0x31414f) };
  const rejilla = new T.GridHelper(40, 40, 0x5a5f63, 0x3a3e41);
  rejilla.position.y = -.03;
  taller.add(rejilla);
  const cielo = new T.HemisphereLight(0xdfeaf5, 0x5c5a55, 1.5), sol = new T.DirectionalLight(0xfff4e2, 2.2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 });
  sol.shadow.bias = -.0004; sol.shadow.normalBias = .02;
  S.add(cielo, sol, sol.target);

  const GEO = { cube: new T.BoxGeometry(1, 1, 1), sphere: new T.SphereGeometry(.5, 32, 20), plane: new T.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), cylinder: new T.CylinderGeometry(.5, .5, 2, 40) };
  const BORDE = Object.fromEntries(Object.entries(GEO).map(([k, g]) => [k, new T.EdgesGeometry(g, 25)]));

  // ---------- Cámaras ----------
  const camS = new T.PerspectiveCamera(50, 1, .05, 3000), camG = new T.PerspectiveCamera(60, 1, .05, 3000);
  const orb = { a: .62, b: .62, d: 12.5, c: new T.Vector3(0, .3, 0) };
  const orbita = () => {
    orb.b = Math.max(-1.5, Math.min(1.5, orb.b)); orb.d = Math.max(.6, Math.min(900, orb.d));
    camS.position.set(orb.c.x + orb.d * Math.cos(orb.b) * Math.sin(orb.a), orb.c.y + orb.d * Math.sin(orb.b), orb.c.z + orb.d * Math.cos(orb.b) * Math.cos(orb.a));
    camS.lookAt(orb.c); camS.updateMatrixWorld();
  };
  orbita();

  // ---------- Los objetos ----------
  const mallas = new Map();
  function icono(tipo) {
    const g = new T.Group(), m = new T.LineBasicMaterial({ color: tipo === 'camera' ? 0xcfd4d8 : 0xffd75e });
    if (tipo === 'camera') {
      const a = .5, l = .9, v = [[-a, -a * .6, -l], [a, -a * .6, -l], [a, a * .6, -l], [-a, a * .6, -l]].map(p => new T.Vector3(...p)), o = new T.Vector3();
      g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(v.flatMap((p, i) => [o, p, p, v[(i + 1) % 4]])), m));
    } else {
      g.add(new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(.25)), m));
      g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints([0, 1, 2, 3].flatMap(i => { const x = Math.cos(i * 1.57) * .2, y = Math.sin(i * 1.57) * .2; return [new T.Vector3(x, y, -.3), new T.Vector3(x, y, -1.1)]; })), m));
    }
    const toca = new T.Mesh(new T.SphereGeometry(.45), new T.MeshBasicMaterial({ visible: false }));
    g.add(toca);
    return g;
  }
  function pinta(l) {
    const vistos = new Set();
    for (const o of l) {
      let m = mallas.get(o.id);
      if (m && m.userData.malla !== o.malla) { cosas.remove(m); mallas.delete(o.id); m = null; }
      if (!m) {
        if (o.malla === 'camera' || o.malla === 'light') m = icono(o.malla);
        else if (o.malla) { m = new T.Mesh(GEO[o.malla], new T.MeshStandardMaterial({ roughness: .72 })); m.castShadow = o.malla !== 'plane'; m.receiveShadow = true; }
        else m = new T.Group();
        m.userData = { id: o.id, malla: o.malla };
        m.traverse(x => { x.userData.id = o.id; });
        mallas.set(o.id, m); cosas.add(m);
      }
      vistos.add(o.id);
      aP(m, o.p); aQ(m, o.q);
      if (o.malla === 'camera' || o.malla === 'light') m.visible = estado.modo === 'scene' && o.ve;
      else { m.scale.set(o.s.x || 1e-4, o.s.y || 1e-4, o.s.z || 1e-4); m.visible = o.ve; }
      if (m.material) m.material.color.setRGB(o.color.r, o.color.g, o.color.b, T.SRGBColorSpace);
    }
    for (const [id, m] of mallas) if (!vistos.has(id)) { cosas.remove(m); if (m.material) m.material.dispose(); mallas.delete(id); }
    const luz = l.find(o => o.malla === 'light' && o.ve);
    sol.visible = !!luz;
    if (luz) { const d = new T.Vector3(0, 0, -1).applyQuaternion(mallas.get(luz.id).quaternion); sol.position.copy(d).multiplyScalar(-30); sol.target.position.set(0, 0, 0); }
    const cam = l.find(o => o.malla === 'camera' && o.ve);
    if (cam) { aP(camG, cam.p); aQ(camG, cam.q); camG.updateMatrixWorld(); }
    estado.hayCamara = !!cam;
  }

  // ---------- Selección y asas de mover, rotar y escalar ----------
  const marco = new T.LineSegments(BORDE.cube, new T.LineBasicMaterial({ color: 0xff7a2e }));
  marco.matrixAutoUpdate = false;
  const asas = new T.Group();
  taller.add(marco, asas);
  const plano = i => new T.MeshBasicMaterial({ color: TINTE[i], depthTest: false, transparent: true, opacity: .95 });
  const juego = {};
  const hacia = (o, i) => { o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), EJES[i]); return o; };
  for (const h of ['mover', 'rotar', 'escalar']) {
    const g = juego[h] = new T.Group();
    for (let i = 0; i < 3; i++) {
      const e = new T.Group(), m = plano(i);
      const pon = (geo, y = 0, invisible) => { const x = new T.Mesh(geo, invisible ? new T.MeshBasicMaterial({ visible: false }) : m); x.position.y = y; x.renderOrder = 10; x.userData.eje = i; e.add(x); };
      if (h === 'rotar') { pon(new T.TorusGeometry(1, .018, 8, 64).rotateX(Math.PI / 2)); pon(new T.TorusGeometry(1, .09, 6, 40).rotateX(Math.PI / 2), 0, true); }
      else {
        pon(new T.CylinderGeometry(.018, .018, 1, 8), .5);
        if (h === 'mover') pon(new T.ConeGeometry(.07, .22, 16), 1.08); else pon(new T.BoxGeometry(.13, .13, .13), 1.05);
        pon(new T.CylinderGeometry(.11, .11, 1.1, 8), .68, true);
      }
      g.add(hacia(e, i));
    }
    asas.add(g);
  }
  const rayo = new T.Raycaster(), raton = new T.Vector2();
  const apunta = e => { const b = lienzo.getBoundingClientRect(); raton.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); rayo.setFromCamera(raton, estado.modo === 'game' ? camG : camS); };
  const enPantalla = (v, c = camS) => { const p = v.clone().project(c); return new T.Vector2((p.x + 1) / 2 * lienzo.clientWidth, (1 - p.y) / 2 * lienzo.clientHeight); };

  // ---------- Ratón y dedos ----------
  const dedos = new Map();
  let gesto = null;
  lienzo.addEventListener('contextmenu', e => e.preventDefault());
  lienzo.addEventListener('pointerdown', e => {
    lienzo.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, e);
    gesto = { x: e.clientX, y: e.clientY, movido: false, panea: e.button > 0 || e.shiftKey, x0: e.clientX, y0: e.clientY };
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; gesto.sep = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); gesto.panea = true; return; }
    if (estado.modo !== 'scene' || e.button || !asas.visible) return;
    apunta(e);
    const t = rayo.intersectObjects(juego[estado.herr].children, true)[0];
    if (!t) return;
    const i = t.object.userData.eje, o = asas.position.clone(), d = EJES[i].clone().applyQuaternion(asas.quaternion);
    const c = enPantalla(o);
    if (estado.herr === 'rotar') {
      const r = t.point.clone().sub(o), tg = d.clone().cross(r).negate();
      gesto.vec = enPantalla(t.point.clone().addScaledVector(tg, .2)).sub(enPantalla(t.point)).divideScalar(.2 * 57.2958);
    } else gesto.vec = enPantalla(o.clone().add(d)).sub(c);
    gesto.eje = i;
    op.arrastra(i, 0, 'ini', estado.herr);
  });
  lienzo.addEventListener('pointermove', e => {
    if (!gesto || !dedos.has(e.pointerId)) return;
    dedos.set(e.pointerId, e);
    const dx = e.clientX - gesto.x, dy = e.clientY - gesto.y;
    if (Math.hypot(e.clientX - gesto.x0, e.clientY - gesto.y0) > 4) gesto.movido = true;
    if (!gesto.movido) return;
    gesto.x = e.clientX; gesto.y = e.clientY;
    if (gesto.eje !== undefined) {
      const n = gesto.vec.lengthSq();
      if (n > .5 || estado.herr === 'rotar') op.arrastra(gesto.eje, ((e.clientX - gesto.x0) * gesto.vec.x + (e.clientY - gesto.y0) * gesto.vec.y) / Math.max(n, .02), 'mueve', estado.herr);
      return;
    }
    if (estado.modo !== 'scene') return;
    if (dedos.size === 2) { const [a, b] = [...dedos.values()], s = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gesto.sep) orb.d *= gesto.sep / s; gesto.sep = s; }
    if (gesto.panea) {
      const k = orb.d * .0016 / Math.max(1, dedos.size), x = new T.Vector3().setFromMatrixColumn(camS.matrixWorld, 0), y = new T.Vector3().setFromMatrixColumn(camS.matrixWorld, 1);
      orb.c.addScaledVector(x, -dx * k).addScaledVector(y, dy * k);
    } else { orb.a -= dx * .007; orb.b += dy * .007; }
    orbita(); op.sucio();
  });
  const suelta = e => {
    dedos.delete(e.pointerId);
    if (!gesto) return;
    if (gesto.eje !== undefined) op.arrastra(gesto.eje, 0, 'fin', estado.herr);
    else if (!gesto.movido && e.type === 'pointerup' && !e.button) {
      apunta(e);
      const t = rayo.intersectObjects(cosas.children.filter(m => m.visible), true).find(x => x.object.isMesh);
      op.toca(t ? t.object.userData.id : null);
    }
    if (!dedos.size) gesto = null;
  };
  lienzo.addEventListener('pointerup', suelta);
  lienzo.addEventListener('pointercancel', suelta);
  lienzo.addEventListener('wheel', e => { if (estado.modo !== 'scene') return; e.preventDefault(); orb.d *= Math.exp(e.deltaY * .0012); orbita(); op.sucio(); }, { passive: false });

  // ---------- Papel cebolla y flecha ----------
  const siluetas = [], flecha = new T.ArrowHelper(new T.Vector3(1, 0, 0), new T.Vector3(), 1, 0xffc400, .25, .16);
  flecha.line.material.depthTest = flecha.cone.material.depthTest = false;
  flecha.visible = false;
  ayudas.add(flecha);

  const estado = { modo: 'scene', herr: 'mover', hayCamara: true };
  let an = 0, al = 0;
  function mide() {
    const w = cont.clientWidth, h = cont.clientHeight;
    if (!w || !h || (w === an && h === al)) return;
    an = w; al = h;
    R.setSize(w, h, false);
    // En una pantalla vertical se abre el ángulo, para que el juego quepa a lo ancho como en una de 3:2
    const abre = (v, a) => a >= 1.5 ? v : 2 * Math.atan(Math.tan(v * Math.PI / 360) * 1.5 / a) * 180 / Math.PI;
    camS.fov = abre(50, w / h); camG.fov = abre(60, w / h);
    for (const c of [camS, camG]) { c.aspect = w / h; c.updateProjectionMatrix(); }
  }
  new ResizeObserver(() => { mide(); op.sucio(); }).observe(cont);

  // op: { modo, sel, herr, siluetas: [{ malla, p, q, s }], flecha: { p, v } }
  function dibuja(l, o) {
    Object.assign(estado, { modo: o.modo, herr: o.herr });
    mide();
    pinta(l);
    const game = o.modo === 'game';
    taller.visible = !game;
    S.background = FONDO[game ? 'game' : 'scene'];
    const s = !game && mallas.get(o.sel), dato = s && l.find(x => x.id === o.sel);
    marco.visible = !!(s && s.visible && BORDE[s.userData.malla]);
    if (marco.visible) { marco.geometry = BORDE[s.userData.malla]; s.updateMatrix(); marco.matrix.copy(s.matrix); }
    asas.visible = !!s;
    if (s) {
      aP(asas, dato.p);
      if (o.herr === 'mover') asas.quaternion.identity(); else aQ(asas, dato.q);
      asas.scale.setScalar(Math.max(.05, camS.position.distanceTo(asas.position) * .13));
      for (const h in juego) juego[h].visible = h === o.herr;
      asas.updateMatrixWorld(true);
    }
    const sil = (o.siluetas || []).filter(x => BORDE[x.malla]);
    while (siluetas.length < sil.length) { const x = new T.LineSegments(BORDE.cube, new T.LineBasicMaterial({ color: 0xffffff, transparent: true })); siluetas.push(x); ayudas.add(x); }
    siluetas.forEach((x, i) => { const d = sil[i]; x.visible = !!d; if (!d) return; x.geometry = BORDE[d.malla]; aP(x, d.p); aQ(x, d.q); x.scale.set(d.s.x, d.s.y, d.s.z); x.material.opacity = .08 + .42 * i / sil.length; });
    flecha.visible = !!o.flecha;
    if (o.flecha) { const v = new T.Vector3(o.flecha.v.x, o.flecha.v.y, -o.flecha.v.z), n = v.length(); aP(flecha, o.flecha.p); flecha.setDirection(v.normalize()); flecha.setLength(Math.min(3, .8 + n * .25), .25, .16); }
    R.render(S, game ? camG : camS);
    return !game || estado.hayCamara;
  }
  return {
    dibuja,
    encuadra(p, r = 1) { orb.c.set(p.x, p.y, -p.z); orb.d = Math.max(4, r * 5); orbita(); op.sucio(); },
    inicio() { Object.assign(orb, { a: .62, b: .62, d: 12.5 }); orb.c.set(0, .3, 0); orbita(); op.sucio(); },
    // Dónde cae en la pantalla un punto de la escena, para poner encima el bocadillo de Cube
    pantalla(p) { const c = estado.modo === 'game' ? camG : camS, v = new T.Vector3(p.x, p.y, -p.z).project(c); return { x: (v.x + 1) / 2 * cont.clientWidth, y: (1 - v.y) / 2 * cont.clientHeight, ve: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }; }
  };
}
window.Vista = { crea };
