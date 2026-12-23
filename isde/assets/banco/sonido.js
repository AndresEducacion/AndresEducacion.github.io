// Sonido del banco de montaje: las fuentes en bucle, sonando solo por donde la señal llega,
// y los efectos del juego. Cada nivel lleva una canción distinta (ver audio/CREDITS.md).
window.Sonido = (() => {
  // Una canción por nivel. La voz va al micro, la batería al micro aéreo y el bajo al bajo
  const tf = (slug, style, title, bass = true) => ({
    slug, style, title,
    mic: [`../assets/banco/audio/${slug}/voz.mp3`, 1.6],
    con: [`../assets/banco/audio/${slug}/bateria.mp3`, .8],
    bass: bass ? [`../assets/banco/audio/${slug}/bajo.mp3`, .8] : null
  });
  // Las canciones con guitarra y con la batería por micros son las que ya usa la mesa (ver ../mesa/audio/CREDITS.md)
  const jjb = (slug, title) => {
    const at = name => `../assets/mesa/audio/${slug}/${name}.mp3`;
    return { slug, style: 'Rock', title: `Jeffery John Band, «${title}»`, mic: [at('voz'), 1.8], con: [at('aereo'), 1.5], bass: [at('bajo'), .45], gtr: [at('guitarra'), 1.6],
      mic2: [at('coro1'), .9], bombo: [at('bombo'), .8], caja: [at('caja'), .6], tom: [at('tom1'), .8] };
  };
  const SONGS = [
    tf('soul', 'Soul', 'Allen Stone, «Naturally»', false),
    tf('rnb', 'R&B', 'Moorea Masa & Swatkins, «Honey»'),
    tf('rock', 'Rock', 'Jeffery John Band, «Pull Yourself Together»'),
    tf('funk', 'Funk', 'Bernard Purdie & Friends, «It’s Your Thing»'),
    tf('reggae', 'Reggae', 'Will Evans and Rising Tide, «Me and My Crew»'),
    tf('hiphop', 'Hip hop', 'Dom McLennon, «First Offering»'),
    tf('ska', 'Ska', 'Catbite, «Bad Influence»'),
    tf('fusion', 'Fusión', 'Escaper, «Galaxy»'),
    tf('folk', 'Folk', 'Mipso, «People Change»'),
    jjb('chase', 'Chase The Blues Away'),
    jjb('devil', 'Devil Of Doubt'),
    jjb('anybody', 'Anybody Out There')
  ];
  const SOURCES = ['mic', 'con', 'bass', 'gtr', 'mic2', 'bombo', 'caja', 'tom'];   // las pistas de cada canción
  const SPEAKERS = { pal: [-.75, 1], par: [.75, 1], mon: [0, .55], mon2: [.3, .55] };
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ctx, master, fx, on = true, last = null, wanted = [0], playing = '', turn = 0, sources = [], buses, curve, growl;
  const lines = {}, beds = {}, buffers = new Map();
  // La puerta de ruido y el compresor son los mismos de la mesa. Si el navegador no puede cargarla, se juega mirando el panel
  const PROCESSES = '../assets/mesa/procesos.js?v=20261214f';
  let processes = null;
  // Los ruidos que hay que filtrar, en bucles de dos segundos. Los graves salen de las frecuencias que dice el motor
  const tones = (kind, t) => window.Motor.NOISE[kind].tones.reduce((y, [f, a]) => y + a * Math.sin(2 * Math.PI * f * t), 0);
  const NOISES = {
    golpes: t => { const k = t % (2 / 3); return tones('golpes', k) * Math.exp(-k * 12); },
    retumbe: t => tones('retumbe', t) * (.75 + .25 * Math.sin(2 * Math.PI * 1.5 * t)),
    soplido: (t, state) => {
      const white = Math.random() - .5, high = white - state.last;
      state.last = white;
      return high * .09;
    }
  };
  function bed(kind) {
    if (beds[kind]) return beds[kind];
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0), state = { last: 0 };
    for (let i = 0; i < data.length; i++) data[i] = NOISES[kind](i / ctx.sampleRate, state);
    return beds[kind] = buffer;
  }
  try { on = localStorage.getItem('isde-banco-sonido') !== 'no'; } catch {}

  const gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };

  function build() {
    ctx = new Ctx();
    // Un compresor al final evita que el conjunto sature
    const limit = ctx.createDynamicsCompressor();
    limit.connect(ctx.destination);
    master = gain(on ? .8 : 0, limit);
    fx = gain(on ? .5 : 0, ctx.destination);
    buses = Object.fromEntries(Object.entries(SPEAKERS).map(([id, [pan, level]]) => {
      let end = master;
      if (ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = pan; end.connect(master); }
      return [id, gain(level * .6, end)];
    }));
    // Recorte para cuando la ganancia está pasada
    curve = Float32Array.from({ length: 1024 }, (_, i) => Math.max(-.35, Math.min(.35, (i / 512 - 1) * 6)));
    // Un altavoz pequeño no da 40 Hz: los ruidos graves se notan porque lo hacen distorsionar. Como eso depende de su
    // fuerza, al filtrarlos se van apagando poco a poco también en un portátil
    growl = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; return Math.max(-1, Math.min(1, .4 * x + 2 * x ** 3)); });
    if (last) set(last);
    song(...wanted);
  }

  // El canal de una fuente: se monta la primera vez que hace falta
  function line(id) {
    if (lines[id]) return lines[id];
    const input = ctx.createGain(), post = ctx.createGain();
    const filter = type => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = type === 'highpass' ? 10 : ctx.sampleRate / 2;
      f.Q.value = -3;
      return f;
    };
    const pre = gain(1, input);   // aquí se intercalan la puerta y el compresor cuando hacen falta: ver process
    const join = (...list) => list.reduce((a, b) => (a.connect(b), b));
    // Dos etapas de cada tipo para poder llegar a 24 dB por octava
    const chain = ['highpass', 'highpass', 'lowpass', 'lowpass'].map(filter);
    // Lo que trae la fuente de más o de menos, y la banda del ecualizador. Con cero dB no hacen nada
    const [tone, eq] = [0, 0].map(() => { const f = ctx.createBiquadFilter(); f.type = 'peaking'; f.gain.value = 0; return f; });
    join(input, tone, ...chain, eq, post);
    // Los ruidos graves pasan por una copia del corta graves, y el soplido, por los mismos filtros que la fuente
    const low = ['highpass', 'highpass'].map(filter), rough = ctx.createWaveShaper();
    rough.curve = growl;
    join(...low, rough, post);
    const noise = {};
    for (const kind in NOISES) {
      const src = ctx.createBufferSource();
      noise[kind] = gain(0, kind === 'soplido' ? chain[0] : low[0]);
      src.buffer = bed(kind);
      src.loop = true;
      src.connect(noise[kind]);
      src.start();
    }
    const dist = ctx.createWaveShaper();
    dist.curve = curve;
    post.connect(dist);
    const gains = {};
    for (const spk in SPEAKERS) {
      gains[spk] = [gain(0, buses[spk]), gain(0, buses[spk])];
      post.connect(gains[spk][0]);
      dist.connect(gains[spk][1]);
    }
    return lines[id] = { pre, input, tone, eq, highs: [chain[0], low[0]], highs2: [chain[1], low[1]], lows: [chain[2]], lows2: [chain[3]], noise, gains };
  }

  // Sin el audio se juega igual, solo que en silencio
  function load(url) {
    if (!buffers.has(url)) buffers.set(url, fetch(url)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(data => new Promise((ok, ko) => ctx.decodeAudioData(data, ok, ko)))
      .catch(() => { buffers.delete(url); return null; }));
    return buffers.get(url);
  }

  // Cambia la canción. Las pistas arrancan a la vez para que no se desfasen; «ids» son las fuentes del nivel: solo se
  // descargan esas
  function song(i, ids = SOURCES) {
    wanted = [i, ids];
    const key = [i, ...ids].join();
    if (!ctx || playing === key) return;
    playing = key;
    // Si se cambia de nivel dos veces seguidas, solo arranca la última petición
    const mine = ++turn;
    sources.forEach(s => s.stop());
    sources = [];
    const s = SONGS[i];
    Promise.all(SOURCES.map(id => ids.includes(id) && s[id] && load(s[id][0]))).then(list => {
      if (turn !== mine) return;
      const at = ctx.currentTime + .05;
      SOURCES.forEach((id, k) => {
        if (!list[k]) return;
        line(id).input.gain.value = s[id][1];
        const src = ctx.createBufferSource();
        src.buffer = list[k];
        src.loop = true;
        src.connect(line(id).pre);
        src.start(at);
        sources.push(src);
      });
    });
  }

  // La puerta y el compresor van antes que nada para comparar con el nivel de la grabación, que es el que está medido en el motor.
  // Abre en una décima de milisegundo: con una entera, un tom pierde el golpe de la baqueta.
  // Cada uno se monta la primera vez que se enciende: los canales que no lo usan no pasan por él
  function process(id, kind) {
    const l = lines[id];
    if (l[kind]) return l[kind];
    if (!processes) processes = ctx.audioWorklet ? ctx.audioWorklet.addModule(PROCESSES).then(() => { processes.ready = true; if (last) set(last); }).catch(() => {}) : Promise.resolve();
    if (!processes.ready) return null;
    l[kind] = new AudioWorkletNode(ctx, 'mesa-' + kind, { outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' });
    const path = [l.pre, l.gate, l.comp, l.input].filter(Boolean);
    path.slice(0, -1).forEach((node, i) => { node.disconnect(); node.connect(path[i + 1]); });
    return l[kind];
  }

  // Se llama desde un clic: los navegadores no dejan sonar nada antes
  function unlock() {
    if (!Ctx) return;
    if (!ctx) build();
    if (ctx.state === 'suspended') ctx.resume();
  }

  // Volumen de cada fuente en cada altavoz, según lo que dice el motor
  function set(v) {
    last = v;
    if (!ctx) return;
    const to = (param, value) => param.setTargetAtTime(value, ctx.currentTime, .05);
    for (const list of Object.values(v.spk)) list.forEach(x => line(x.id));
    for (const id in lines) {
      const { highs, highs2, lows, lows2, noise, gains } = lines[id];
      const { hpf, lpf, slope } = v.fil?.[id] || { hpf: 0, lpf: 0, slope: 12 };
      const top = ctx.sampleRate / 2, steep = slope === 24;
      // El Q de estos filtros va en decibelios: estos valores dan la curva de Butterworth de 12 y de 24
      for (const [first, second, freq, off] of [[highs, highs2, hpf, 10], [lows, lows2, lpf, top]]) {
        for (const f of first) { to(f.frequency, freq ? Math.min(freq, top) : off); to(f.Q, steep ? -5.3 : -3); }
        for (const f of second) { to(f.frequency, freq && steep ? Math.min(freq, top) : off); to(f.Q, steep ? 2.3 : -3); }
      }
      const { bands: [band], tone: from } = v.eq?.[id] || { bands: [] };
      for (const [node, b] of [[lines[id].eq, band], [lines[id].tone, from]]) {
        to(node.gain, b ? b.g : 0);
        if (b) { to(node.frequency, b.f); to(node.Q, b.q); }
      }
      const door = v.gate?.[id], gate = (door?.on || lines[id].gate) && process(id, 'gate');
      if (gate) gate.port.postMessage(door?.on ? { on: true, thr: door.t, range: 60, att: .1, hold: door.r / 2, rel: door.r / 2 } : { on: false });
      const c = v.comp?.[id], works = !!c && (c.m > 0 || c.gr > 0), comp = (works || lines[id].comp) && process(id, 'comp');
      if (comp) comp.port.postMessage(works ? { on: true, thr: c.t, ratio: c.r, att: 10, hold: 10, rel: 150, makeup: c.m } : { on: false });
      // El ruido suena siempre que la fuente lo traiga: quien lo apaga es el filtro
      for (const kind in noise) to(noise[kind].gain, v.din?.[id]?.includes(kind) ? 1 : 0);
      for (const spk in SPEAKERS) {
        const x = v.spk[spk]?.find(x => x.id === id), [clean, dirty] = gains[spk];
        to(clean.gain, x && !x.clip ? x.vol : 0);
        to(dirty.gain, x && x.clip ? x.vol : 0);
      }
    }
  }

  function tone(freq, start, length, type = 'triangle', level = .3, to) {
    const t = ctx.currentTime + start;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(.001, t + length);
    o.connect(g).connect(fx);
    o.start(t);
    o.stop(t + length);
  }
  function noise(length, level) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buffer;
    g.gain.value = level;
    src.connect(g).connect(fx);
    src.start();
  }
  const SFX = {
    plug: () => { tone(520, 0, .05, 'square', .12); tone(880, .04, .07, 'square', .1); },
    unplug: () => tone(660, 0, .09, 'square', .1, 300),
    no: () => { tone(150, 0, .12, 'sawtooth', .2); tone(120, .12, .16, 'sawtooth', .2); },
    tick: () => tone(1200, 0, .025, 'square', .07),
    power: () => tone(90, 0, .16, 'sine', .5, 180),
    pop: () => { noise(.3, .9); tone(130, 0, .3, 'sine', .8, 40); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .35))
  };
  const sfx = name => { if (ctx && on) SFX[name]?.(); };

  // El pitido del acople, que crece mientras dura. «want» es su frecuencia: cambia si cambia el punto delicado
  let ring = null;
  function howl(want) {
    if (!ctx) return;
    if (ring && want) return void ring.frequency.setTargetAtTime(want, ctx.currentTime, .05);
    if (!!ring === !!want) return;
    if (!want) { ring.stop(); ring = null; return; }
    ring = ctx.createOscillator();
    const g = ctx.createGain();
    ring.frequency.value = want;
    g.gain.setValueAtTime(.001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.06, ctx.currentTime + 1.2);
    ring.connect(g).connect(fx);
    ring.start();
  }

  function toggle() {
    on = !on;
    try { localStorage.setItem('isde-banco-sonido', on ? 'si' : 'no'); } catch {}
    if (ctx) { master.gain.value = on ? .8 : 0; fx.gain.value = on ? .5 : 0; }
    return on;
  }
  const pause = () => ctx?.suspend();
  const resume = () => { if (ctx && !document.hidden) ctx.resume(); };
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume());

  return { unlock, set, sfx, song, howl, toggle, pause, resume, SONGS, get on() { return on; } };
})();
