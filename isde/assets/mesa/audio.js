// Motor de audio: construye la mesa con nodos de Web Audio y la pone como diga el estado (Motor.sync).
//
// Cada canal:  fuente → Gain → Ø → tope digital → Low Cut → Gate → EQ (4 bandas) → Dynamics
//              (con «PRE EQ», Dynamics va antes de la EQ) → Mute → fader → Pan → Main LR
// Los envíos salen después del Mute: antes del fader en los buses PRE y después en los POST; el Solo del canal, antes del Mute (PFL);
// el Solo de un bus, un retorno o una matriz, después de su fader. Con algún Solo puesto se oye eso en lugar de la sala.
// Los buses 13 a 16 entran además en los efectos, que vuelven a la sala por su retorno. Las matrices reciben el Main y los
// buses después de su fader y no van a la sala: se oyen con su Solo.
//
// Solo se montan los canales a los que les llega algo, y cada envío, efecto y matriz, cuando se usa por primera vez: con 32 canales y 16 buses,
// montarlo todo costaría el doble de procesador.
window.Motor = (() => {
  const E = window.Estado, F = window.Fuentes;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const WORKLET = '../assets/mesa/procesos.js?v=20261214f';
  const lin = db => db <= E.OFF ? 0 : Math.pow(10, db / 20);
  const BIQUAD = { peq: 'peaking', lshv: 'lowshelf', hshv: 'highshelf', lcut: 'highpass', hcut: 'lowpass' };

  let ctx = null, ready = null, state = null, t0 = 0, volume = .8, worklets = true;
  let channels = [], buses = [], fx = [], mtx = [], main = null, out = null, ring = null, mc = null;
  // Escucha de control (Monitor y Dim) y Talkback. No forman parte de la escena
  let monitorGain = 1, talk = null, talkCfg = null;
  // Lo más alto que llega a pitar un acople, a la entrada del micro: así suena fuerte pero no hace daño
  const RING_CAP = .005;
  const buffers = new Map();   // audio ya generado o cargado
  const files = [];            // archivo propio puesto en cada entrada (no se guarda)
  const loading = new Map();   // loops que se están descargando
  let song = E.SONGS[0].key, turn = 0, changing = false, filling = false, degraded = false;   // degraded: no se ha podido cargar alguna grabación
  // Lo que se lleva descargado de cada loop: { id: [bytes, total] }. Se vacía al acabar
  const got = new Map();
  // Con qué nombre se guarda un loop: el de la banda es distinto en cada canción
  const tag = key => E.LOOPS[key]?.track ? key + '@' + song : key;
  const sample = new Float32Array(2048);

  const set = (param, v) => param.setTargetAtTime(v, ctx.currentTime, .012);
  const gain = (to, v = 1) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const analyser = from => { const a = ctx.createAnalyser(); a.fftSize = 2048; from.connect(a); return a; };

  // ---------- Filtros ----------
  function setFilter(node, type, f, g, q) {
    node.type = type;
    node.frequency.value = Math.min(f, node.context.sampleRate / 2 - 100);
    node.gain.value = g;
    // En los cortes, la Q va en dB: −3 es la curva plana de 12 dB por octava
    node.Q.value = type === 'highpass' || type === 'lowpass' ? -3 : q;
  }
  function setBands(nodes, c) {
    setFilter(nodes[0], c.lowcut.on ? 'highpass' : 'peaking', c.lowcut.f, 0, 1);
    c.eq.bands.forEach((b, n) => setFilter(nodes[n + 1], c.eq.on ? BIQUAD[b.type] : 'peaking', b.f, c.eq.on ? b.g : 0, b.q));
  }
  // La curva de EQ (con el Low Cut) para dibujarla. No hace falta que la mesa esté encendida
  let meter = null;
  function curve(c, freqs) {
    if (!meter) {
      const off = new OfflineAudioContext(1, 1, 48000);
      meter = Array.from({ length: 5 }, () => off.createBiquadFilter());
    }
    setBands(meter, c);
    const total = new Float32Array(freqs.length), mag = new Float32Array(freqs.length), phase = new Float32Array(freqs.length);
    for (const node of meter) {
      node.getFrequencyResponse(freqs, mag, phase);
      for (let i = 0; i < freqs.length; i++) total[i] += 20 * Math.log10(mag[i] || 1e-6);
    }
    return total;
  }

  // ---------- Montaje de la mesa ----------
  function process(name) {
    if (!worklets) return { node: gain(null), send() {}, gr: 0, open: true };
    const node = new AudioWorkletNode(ctx, name, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' });
    let last = '';
    const box = { node, gr: 0, open: true, send(p) { const j = JSON.stringify(p); if (j !== last) { last = j; node.port.postMessage(p); } } };
    node.port.onmessage = e => { box.gr = e.data.gr; box.open = e.data.open; };
    return box;
  }

  function buildChannel() {
    const input = gain(null), level = gain(null), pre = gain(null), phase = gain(null);
    // Entrada del acople: lo que el micro recoge de un monitor entra después de la fuente y antes del Gain
    const fb = gain(pre, 0);
    ring.out.connect(fb);
    const clip = ctx.createWaveShaper();
    clip.curve = new Float32Array([-1, 1]);   // todo lo que pasa de 0 dBFS se recorta
    const filters = Array.from({ length: 5 }, () => ctx.createBiquadFilter());
    const gate = process('mesa-gate'), comp = process('mesa-comp'), post = gain(null);
    input.connect(level).connect(pre).connect(phase).connect(clip).connect(filters[0]).connect(gate.node);
    const mute = gain(null), fader = gain(null, 0), pan = ctx.createStereoPanner(), lr = gain(main.sum), solo = gain(out.solo, 0);
    post.connect(mute);
    post.connect(solo);
    mute.connect(fader).connect(pan).connect(lr);
    const mono = gain(mc.sum, 0);
    fader.connect(mono);
    return { input, level, pre, phase, filters, gate, comp, post, mute, fader, pan, lr, solo, sends: [], mono, fb, an: analyser(clip), src: null, key: '', order: null };
  }
  // Coloca la dinámica antes o después de la EQ
  function route(ch, pre) {
    if (ch.order === pre) return;
    ch.order = pre;
    const [, ...eq] = ch.filters;
    const chain = pre ? [ch.gate.node, ch.comp.node, ...eq, ch.post] : [ch.gate.node, ...eq, ch.comp.node, ch.post];
    for (let i = 0; i < chain.length - 1; i++) chain[i].disconnect(), chain[i].connect(chain[i + 1]);
  }

  // ---------- Efectos ----------
  // La respuesta de una sala inventada: ruido que se apaga en `decay` segundos (60 dB) y pierde agudos por el camino.
  // Hall tarda un poco en llenarse y tiene primeros rebotes sueltos; Plate entra densa y brillante desde el principio
  function impulse(type, decay) {
    const rate = ctx.sampleRate, n = Math.ceil(rate * Math.min(5.5, decay * 1.1 + .05)), out = ctx.createBuffer(2, n, rate), hall = type === 'hall';
    for (let c = 0; c < 2; c++) {
      const d = out.getChannelData(c);
      let seed = 7919 * (c + 1), low = 0;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
      const fall = Math.pow(10, -3 / (decay * rate)), rise = hall ? rate * .06 : rate * .004;
      let env = 1;
      for (let i = 0; i < n; i++) {
        const t = i / n, k = hall ? .55 - .42 * t : .85 - .4 * t;
        low += k * (rand() - low);
        d[i] = low * env * Math.min(1, i / rise);
        env *= fall;
      }
      if (hall) for (const [ms, g] of [[11, .7], [19, -.55], [27, .5], [41, -.4], [53, .32]]) d[Math.round((ms + c * 3.7) * rate / 1000)] += g;
      for (let i = 0, end = Math.round(rate * .02); i < end; i++) d[n - 1 - i] *= i / end;   // sin corte brusco al final
    }
    return out;
  }
  // Un efecto: de su bus, por los filtros y el efecto, al retorno. Se monta la primera vez que algo entra en su bus
  function buildFx(n) {
    const input = gain(null), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), ret = gain(main.sum, 0), solo = gain(out.solo, 0);
    hp.type = 'highpass'; lp.type = 'lowpass';
    hp.Q.value = lp.Q.value = -3;
    input.channelCount = 1;
    input.channelCountMode = 'explicit';
    buses[E.FXBUS + n].fader.connect(input).connect(hp).connect(lp);
    ret.connect(solo);
    return { hp, lp, ret, solo, an: analyser(ret), kind: '', core: null, ir: '', timer: 0 };
  }
  function setFx(x, c) {
    const kind = c.type === 'delay' ? 'delay' : 'reverb';
    if (x.kind !== kind) {
      x.lp.disconnect();
      x.core?.out.disconnect();
      clearTimeout(x.timer);
      x.kind = kind;
      x.ir = '';
      if (kind === 'reverb') {
        const pre = ctx.createDelay(.3), conv = ctx.createConvolver();
        x.lp.connect(pre).connect(conv).connect(x.ret);
        x.core = { pre, conv, out: conv };
      } else {
        // Los ecos alternan: el primero por la izquierda, el siguiente por la derecha…
        const l = ctx.createDelay(1.1), r = ctx.createDelay(1.1), toR = gain(r, 0), toL = gain(l, 0), merge = ctx.createChannelMerger(2);
        x.lp.connect(l).connect(toR);
        r.connect(toL);
        l.connect(merge, 0, 0);
        r.connect(merge, 0, 1);
        merge.connect(x.ret);
        x.core = { l, r, toR, toL, out: merge };
      }
    }
    set(x.hp.frequency, c.lcut);
    set(x.lp.frequency, c.hcut);
    set(x.ret.gain, c.mute ? 0 : lin(c.fader));
    set(x.solo.gain, c.solo ? 1 : 0);
    if (kind === 'delay') {
      for (const d of [x.core.l, x.core.r]) d.delayTime.setTargetAtTime(c.time / 1000, ctx.currentTime, .06);
      for (const g of [x.core.toL, x.core.toR]) set(g.gain, c.feed / 100);
      return;
    }
    set(x.core.pre.delayTime, c.pre / 1000);
    // Cambiar la sala obliga a calcularla otra vez: la primera, ya; al girar el mando, cuando se para
    const ir = c.type + ' ' + c.decay, first = !x.ir;
    if (ir === x.ir) return;
    x.ir = ir;
    clearTimeout(x.timer);
    const make = () => { x.core.conv.buffer = impulse(c.type, c.decay); };
    if (first) make(); else x.timer = setTimeout(make, 120);
  }
  function buildMtx() {
    const s = gain(null), fader = gain(null, 0), solo = gain(out.solo, 0);
    s.channelCount = 1;
    s.channelCountMode = 'explicit';
    s.connect(fader).connect(solo);
    return { sum: s, fader, solo, an: analyser(fader), from: new Map() };
  }

  function build() {
    ctx = new Ctx();
    // Salida de escucha: la sala, o los Solo; y al final el volumen de quien está practicando
    const master = gain(null, volume), ceiling = ctx.createWaveShaper();
    ceiling.curve = new Float32Array([-1, 1]);
    master.connect(ceiling).connect(ctx.destination);
    out = { master, room: gain(master), phones: gain(master, 0) };
    // El Solo pasa por el control de Monitor antes de llegar a los auriculares
    out.mon = gain(out.phones, monitorGain);
    out.solo = gain(out.mon);

    // Bus Mono/Center: el altavoz central de la sala
    const msum = gain(null), mcf = gain(out.room);
    msum.channelCount = 1;
    msum.channelCountMode = 'explicit';
    msum.connect(mcf);
    mc = { sum: msum, fader: mcf, an: analyser(mcf) };

    const sum = gain(null), mfader = gain(null);
    sum.channelCount = 2;
    sum.channelCountMode = 'explicit';
    sum.connect(mfader);
    mfader.connect(out.room);
    const split = ctx.createChannelSplitter(2);
    mfader.connect(split);
    const an = [0, 1].map(i => { const a = ctx.createAnalyser(); a.fftSize = 2048; split.connect(a, i); return a; });
    main = { sum, fader: mfader, an, solo: null };

    // Solo del Main y medidor del bus de Solo
    main.solo = gain(out.solo, 0);
    mfader.connect(main.solo);
    out.meter = analyser(out.solo);

    buses = Array.from({ length: E.NBUS }, () => {
      const s = gain(null), fader = gain(null), solo = gain(out.solo, 0);
      s.connect(fader).connect(solo);
      return { sum: s, fader, solo, an: analyser(fader) };
    });

    // Acople: el sonido de un bus vuelve a un micro por el aire (unos 8 ms), la sala refuerza dos frecuencias y, si la
    // vuelta no pierde nada, crece hasta el tope. Los canales y buses lo conectan solo cuando una escena lo pide (sync)
    const sum2 = gain(null), delay = ctx.createDelay(.05), modes = [0, 1].map(() => ctx.createBiquadFilter()), cap = ctx.createWaveShaper();
    delay.delayTime.value = .008;
    cap.curve = Float32Array.from({ length: 2049 }, (_, i) => RING_CAP * Math.tanh((i / 1024 - 1) / RING_CAP));
    sum2.connect(delay).connect(modes[0]).connect(modes[1]).connect(cap);
    for (const m of modes) { m.type = 'peaking'; m.gain.value = 0; }
    ring = { modes, out: cap };
    for (const b of buses) { b.fb = gain(sum2, 0); b.fader.connect(b.fb); }
  }

  // ---------- Fuentes ----------
  function toBuffer(data, rate = ctx.sampleRate) {
    const b = ctx.createBuffer(1, data.length, rate);
    b.getChannelData(0).set(data);
    return b;
  }
  function synth(key) {
    if (key === 'linea') key = 'acustica';
    if (!buffers.has(key)) buffers.set(key, toBuffer(F.generate(key, ctx.sampleRate)));
    return buffers.get(key);
  }
  // Un loop de la web o un archivo propio: se lleva a mono y a pico 1, como las fuentes generadas
  async function decode(bytes, decoder = ctx) {
    const audio = await decoder.decodeAudioData(bytes);
    const mono = new Float32Array(audio.length);
    for (let c = 0; c < audio.numberOfChannels; c++) {
      const data = audio.getChannelData(c);
      for (let i = 0; i < mono.length; i++) mono[i] += data[i] / audio.numberOfChannels;
    }
    return toBuffer(F.normalize(mono), audio.sampleRate);
  }
  // Descarga contando lo que llega, para poder decir cuánto falta
  async function download(r, id) {
    const total = +r.headers.get('content-length');
    if (!r.body || !total) return r.arrayBuffer();
    const reader = r.body.getReader(), parts = [], count = [0, total];
    got.set(id, count);
    for (let x; !(x = await reader.read()).done;) { parts.push(x.value); count[0] += x.value.length; }
    return new Blob(parts).arrayBuffer();
  }
  async function fetchLoop(url, id) {
    got.set(id, [0, 0]);
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.status);
    // A 32 kHz: un minuto largo de catorce pistas cabe así en bastante menos memoria
    return decode(await download(r, id), new OfflineAudioContext(1, 1, 32000));
  }
  function loop(key) {
    const id = tag(key);
    if (buffers.has(id)) return buffers.get(id);
    if (!loading.has(id)) loading.set(id, fetchLoop(E.loopOf(key, song).url, id)
      .then(buffer => { buffers.set(id, buffer); return buffer; })
      .finally(() => { loading.delete(id); if (!loading.size) got.clear(); }));
    return loading.get(id);
  }
  // Cuánto se lleva descargado, de 0 a 100, o null si no hay nada pendiente. Lo que aún no dice su tamaño cuenta como uno medio
  function progress() {
    if (!loading.size) return null;
    const all = [...got.values()], known = all.filter(x => x[1]), mean = known.reduce((t, x) => t + x[1], 0) / known.length || 1;
    return Math.min(99, Math.floor(100 * all.reduce((t, x) => t + x[0], 0) / all.reduce((t, x) => t + (x[1] || mean), 0)));
  }
  // start y len: el trozo que se repite (todo el audio si no se dice)
  function play(ch, buffer, { start = 0, len = buffer.duration } = {}) {
    if (ch.src) { ch.src.stop(); ch.src.disconnect(); }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = start;
    src.loopEnd = start + len;
    src.connect(ch.input);
    // Todas parten del mismo reloj para que los compases cuadren
    const when = Math.max(t0, ctx.currentTime + .02);
    src.start(when, start + (when - t0) % len);
    ch.src = src;
  }
  function halt(ch) {
    if (ch.src) { ch.src.stop(); ch.src.disconnect(); ch.src = null; }
    ch.key = '';
  }
  // Pone en el canal i lo que haya en la entrada física que tiene asignada
  async function source(i) {
    const n = state.channels[i].in, c = state.inputs[n], ch = channels[i];
    if (!c || (c.src === 'libre' && !files[n])) return halt(ch);
    // Mientras se carga la canción, sus pistas esperan para entrar todas a la vez; si tarda, suenan las fuentes generadas
    const wait = changing && !files[n] && !!E.LOOPS[c.feed]?.track;
    if (wait && !filling) return halt(ch);
    const key = files[n] ? `file:${n}:${files[n].name}` : wait || c.feed === 'gen' ? 'gen:' + c.src : tag(c.feed);
    if (ch.key === key) return;
    ch.key = key;
    let buffer, region;
    try {
      buffer = files[n] ? files[n].buffer : c.feed === 'gen' || wait ? synth(c.src) : await loop(c.feed);
      if (!files[n] && !wait) region = E.loopOf(c.feed, song);
    } catch {
      if (E.LOOPS[c.feed]) degraded = true;   // sin la grabación, suena la fuente generada
      buffer = synth(c.src);
    }
    if (ch.key === key) play(ch, buffer, region);
  }

  async function setSong(key) {
    if (key === song) return;
    song = key;
    degraded = false;
    if (!channels.length) return;
    for (const ch of channels) {
      if (ch?.key.includes('@')) halt(ch);
    }
    // Se sueltan las otras canciones: cada una ocupa mucha memoria
    for (const id of buffers.keys()) if (id.includes('@') && !id.endsWith('@' + key)) buffers.delete(id);
    return loadBand();
  }
  // Carga las pistas de la canción y las hace entrar juntas. Si en menos de un segundo no han llegado, mientras tanto
  // suenan las fuentes generadas: se puede tocar la mesa desde el principio
  async function loadBand() {
    const mine = ++turn;
    changing = true;
    const slow = setTimeout(() => { if (mine === turn && changing) { filling = true; sync(state); } }, 900);
    await Promise.allSettled(state.inputs.filter(c => E.LOOPS[c.feed]?.track).map(c => loop(c.feed)));
    clearTimeout(slow);
    if (mine !== turn) return;
    changing = filling = false;
    t0 = ctx.currentTime + .25;
    sync(state);
  }

  // ---------- Poner la mesa como diga el estado ----------
  function sync(s) {
    state = s;
    if (!channels.length) return;
    const soloing = E.anySolo(s);
    set(out.room.gain, soloing ? 0 : 1);
    set(out.phones.gain, soloing ? 1 : 0);
    set(main.fader.gain, s.main.mute ? 0 : lin(s.main.fader));
    set(main.solo.gain, s.main.solo ? 1 : 0);
    set(mc.fader.gain, s.mc.mute ? 0 : lin(s.mc.fader));
    s.buses.forEach((b, i) => {
      set(buses[i].fader.gain, b.mute ? 0 : lin(b.fader));
      set(buses[i].solo.gain, b.solo ? 1 : 0);
    });
    s.fx.forEach((c, n) => {
      if (!fx[n] && s.channels.some(x => x.sends[E.FXBUS + n] > E.OFF)) fx[n] = buildFx(n);
      if (fx[n]) setFx(fx[n], c);
    });
    s.mtx.forEach((c, n) => {
      [s.main, ...s.buses].forEach((x, k) => {
        const db = x.mtx[n];
        if (!mtx[n]?.from.has(k)) {
          if (db <= E.OFF) return;
          mtx[n] ||= buildMtx();
          const g = gain(mtx[n].sum, 0);
          (k ? buses[k - 1] : main).fader.connect(g);
          mtx[n].from.set(k, g);
        }
        set(mtx[n].from.get(k).gain, lin(db));
      });
      if (!mtx[n]) return;
      set(mtx[n].fader.gain, c.mute ? 0 : lin(c.fader));
      set(mtx[n].solo.gain, c.solo ? 1 : 0);
    });
    const r = s.ring;
    if (r) r.modes.forEach((m, n) => { const f = ring.modes[n]; f.frequency.value = m.f; f.gain.value = m.g; f.Q.value = m.q; });
    buses.forEach((b, i) => set(b.fb.gain, r?.bus === i ? lin(r.k) : 0));
    s.inputs.forEach((x, n) => { if (x.feed !== 'gen') files[n] = null; });
    s.channels.forEach((c, i) => {
      if (!channels[i] && (E.wired(s, i) || files[c.in])) channels[i] = buildChannel();
      const ch = channels[i];
      if (!ch) return;
      set(ch.fb.gain, r?.ch === i ? 1 : 0);
      source(i);
      set(ch.level.gain, lin(E.rawPeak(s, i)));
      set(ch.pre.gain, lin(c.gain));
      set(ch.phase.gain, c.phase ? -1 : 1);
      setBands(ch.filters, c);
      ch.gate.send(c.gate);
      ch.comp.send({ on: c.dyn.on, thr: c.dyn.thr, ratio: c.dyn.ratio, att: c.dyn.att, hold: c.dyn.hold, rel: c.dyn.rel, makeup: c.dyn.makeup });
      route(ch, c.dyn.pre);
      set(ch.mute.gain, E.muted(s, i) ? 0 : 1);   // su Mute, el de un DCA o el de un Mute Group
      set(ch.fader.gain, lin(E.effFader(s, i)));   // su fader más el de sus DCA
      set(ch.pan.pan, c.pan / 100);
      set(ch.lr.gain, c.lr ? 1 : 0);
      set(ch.solo.gain, c.solo ? 1 : 0);
      set(ch.mono.gain, c.mono ? lin(c.mlevel) : 0);
      c.sends.forEach((db, n) => {
        if (!ch.sends[n]) {
          if (db <= E.OFF) return;
          ch.sends[n] = gain(buses[n].sum, 0);
        }
        // PRE o POST: el envío sale del Mute o del fader
        const post = s.buses[n].post;
        if (ch.sends[n].post !== post) {
          if (ch.sends[n].post !== undefined) (post ? ch.mute : ch.fader).disconnect(ch.sends[n]);
          (post ? ch.fader : ch.mute).connect(ch.sends[n]);
          ch.sends[n].post = post;
        }
        set(ch.sends[n].gain, lin(db));
      });
    });
  }

  // ---------- Encender, parar y medir ----------
  function power(s) {
    state = s;
    if (!ready) ready = (async () => {
      build();
      try { await ctx.audioWorklet.addModule(WORKLET); }
      catch { worklets = false; }
      // Los procesos se crean cuando el worklet ya está cargado
      channels = state.channels.map(() => null);   // los monta sync
      t0 = ctx.currentTime + .25;
      loadBand();   // sin esperarla: la mesa ya responde
      sync(state);
      paintTalk();
      return { worklets };
    })();
    ctx.resume();
    return ready;
  }
  const db = an => {
    an.getFloatTimeDomainData(sample);
    let m = 0;
    for (let i = 0; i < sample.length; i++) m = Math.max(m, Math.abs(sample[i]));
    return m > 1e-5 ? 20 * Math.log10(m) : E.OFF;
  };
  function levels() {
    if (!ctx || ctx.state !== 'running' || !channels.length) return null;
    return {
      ch: channels.map(c => c ? db(c.an) : E.OFF), bus: buses.map(b => db(b.an)),
      fx: state.fx.map((_, n) => fx[n] ? db(fx[n].an) : E.OFF), mtx: state.mtx.map((_, n) => mtx[n] ? db(mtx[n].an) : E.OFF), main: main.an.map(db),
      solo: E.anySolo(state) ? db(out.meter) : E.OFF, mc: db(mc.an),
      gate: channels.map(c => c ? { gr: c.gate.gr, open: c.gate.open } : { gr: 0, open: true }), comp: channels.map(c => c ? c.comp.gr : 0)
    };
  }

  // ---------- Talkback ----------
  // No usa el micrófono del ordenador: una voz fingida (tres sílabas) que se repite mientras se habla
  function voice() {
    const rate = ctx.sampleRate, data = new Float32Array(Math.round(rate * 1.5));
    const syllables = [[.05, .2, 140], [.32, .26, 125], [.72, .34, 112]];
    const formants = f => [[700, 1], [1200, .6], [2600, .25]].reduce((t, [c, a]) => t + a * Math.exp(-(((f - c) / 220) ** 2)), .06);
    for (const [at, len, hz] of syllables) {
      const from = Math.round(at * rate), n = Math.round(len * rate);
      for (let i = 0; i < n; i++) {
        const env = Math.min(1, i / (rate * .02), (n - i) / (rate * .05));
        let v = 0;
        for (let h = 1; h <= 24; h++) v += formants(h * hz) / Math.sqrt(h) * Math.sin(2 * Math.PI * h * hz * i / rate);
        data[from + i] = v * env;
      }
    }
    return toBuffer(F.normalize(data));
  }
  function paintTalk() {
    if (!channels.length || !talkCfg) return;
    if (!talk) {
      const level = gain(null, 0), src = ctx.createBufferSource();
      src.buffer = voice();
      src.loop = true;
      src.connect(level);
      src.start();
      talk = { level, buses: buses.map(b => { const g = gain(b.sum, 0); level.connect(g); return g; }), main: gain(main.sum, 0) };
      level.connect(talk.main);
    }
    set(talk.level.gain, talkCfg.on ? lin(talkCfg.level - 12) : 0);
    talk.buses.forEach((g, i) => set(g.gain, talkCfg.buses[i] ? 1 : 0));
    set(talk.main.gain, talkCfg.main ? 1 : 0);
  }

  // ---------- Grabar la mezcla de sala (el pendrive de la mesa) ----------
  function record() {
    if (!ctx || ctx.state !== 'running' || !channels.length || !window.MediaRecorder) return null;
    const dest = ctx.createMediaStreamDestination(), chunks = [];
    main.fader.connect(dest);
    mc.fader.connect(dest);
    const rec = new MediaRecorder(dest.stream);
    rec.ondataavailable = e => chunks.push(e.data);
    rec.start();
    return () => new Promise(done => {
      rec.onstop = () => {
        main.fader.disconnect(dest);
        mc.fader.disconnect(dest);
        done(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })));
      };
      rec.stop();
    });
  }

  // Espectro (para el RTA) de lo que está seleccionado: un canal después de su EQ, un bus o el Main
  let spec = null, specFrom = null;
  function spectrum(sel) {
    if (!ctx || ctx.state !== 'running' || !channels.length || sel.t === 'dca') return null;
    const node = sel.t === 'ch' ? channels[sel.i]?.post : sel.t === 'bus' ? buses[sel.i].fader : sel.t === 'fx' ? fx[sel.i]?.ret : sel.t === 'mtx' ? mtx[sel.i]?.fader : main.fader;
    if (!node) return null;
    if (!spec) {
      spec = ctx.createAnalyser();
      spec.fftSize = 8192;
      spec.smoothingTimeConstant = .7;
      spec.minDecibels = -120;
      spec.data = new Float32Array(spec.frequencyBinCount);
    }
    if (node !== specFrom) { specFrom?.disconnect(spec); node.connect(spec); specFrom = node; }
    spec.getFloatFrequencyData(spec.data);
    return { data: spec.data, rate: ctx.sampleRate };
  }

  return {
    power, sync, levels, curve, spectrum, record,
    monitor(v) { monitorGain = v; if (out) set(out.mon.gain, v); },
    talk(cfg) { talkCfg = cfg; if (ctx) paintTalk(); },
    setSong, song: () => song, degraded: () => degraded, progress, filling: () => filling,
    on: () => !!ctx && ctx.state === 'running',
    pause: () => ctx?.suspend(),
    resume: () => ctx?.resume(),
    volume(v) { volume = v; if (out) set(out.master.gain, v); },
    // El archivo se pone en una entrada física: suena por todos los canales que la tengan asignada
    async useFile(n, file) {
      const buffer = await decode(await file.arrayBuffer());
      files[n] = { name: file.name, buffer };
      for (const ch of channels) if (ch?.key.startsWith('file:')) ch.key = '';
      sync(state);
    },
    dropFile(n) { files[n] = null; },
    fileName: n => files[n]?.name || ''
  };
})();
