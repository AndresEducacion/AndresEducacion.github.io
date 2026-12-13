// Sonido del banco de montaje: las tres fuentes en bucle, sonando solo por donde la señal llega,
// y los efectos del juego. Cada nivel lleva una canción distinta (ver audio/CREDITS.md).
window.Sonido = (() => {
  // Una canción por nivel. La voz va al micro, la batería al micro aéreo y el bajo al bajo
  const tf = (slug, style, title, bass = true) => ({
    style, title,
    mic: [`../assets/banco/audio/${slug}/voz.mp3`, 1.6],
    con: [`../assets/banco/audio/${slug}/bateria.mp3`, .8],
    bass: bass ? [`../assets/banco/audio/${slug}/bajo.mp3`, .8] : null
  });
  const SONGS = [
    tf('soul', 'Soul', 'Allen Stone, «Naturally»', false),
    tf('rnb', 'R&B', 'Moorea Masa & Swatkins, «Honey»'),
    tf('rock', 'Rock', 'Jeffery John Band, «Pull Yourself Together»'),
    tf('funk', 'Funk', 'Bernard Purdie & Friends, «It’s Your Thing»'),
    tf('reggae', 'Reggae', 'Will Evans and Rising Tide, «Me and My Crew»'),
    tf('hiphop', 'Hip hop', 'Dom McLennon, «First Offering»'),
    tf('ska', 'Ska', 'Catbite, «Bad Influence»'),
    tf('fusion', 'Fusión', 'Escaper, «Galaxy»'),
    tf('folk', 'Folk', 'Mipso, «People Change»')
  ];
  const SOURCES = ['mic', 'con', 'bass'];
  const SPEAKERS = { pal: [-.75, 1], par: [.75, 1], mon: [0, .55] };
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ctx, master, fx, on = true, last = null, wanted = 0, playing = null, turn = 0, sources = [];
  const gains = {}, inputs = {}, buffers = new Map();
  try { on = localStorage.getItem('isde-banco-sonido') !== 'no'; } catch {}

  const gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };

  function build() {
    ctx = new Ctx();
    // Un compresor al final evita que el conjunto sature
    const limit = ctx.createDynamicsCompressor();
    limit.connect(ctx.destination);
    master = gain(on ? .8 : 0, limit);
    fx = gain(on ? .5 : 0, ctx.destination);
    const buses = Object.fromEntries(Object.entries(SPEAKERS).map(([id, [pan, level]]) => {
      let end = master;
      if (ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = pan; end.connect(master); }
      return [id, gain(level * .6, end)];
    }));
    // Recorte para cuando la ganancia está pasada
    const curve = Float32Array.from({ length: 1024 }, (_, i) => Math.max(-.35, Math.min(.35, (i / 512 - 1) * 6)));
    for (const id of SOURCES) {
      const input = inputs[id] = ctx.createGain();
      const dist = ctx.createWaveShaper();
      dist.curve = curve;
      input.connect(dist);
      gains[id] = {};
      for (const spk in SPEAKERS) {
        const clean = gain(0, buses[spk]), dirty = gain(0, buses[spk]);
        input.connect(clean);
        dist.connect(dirty);
        gains[id][spk] = [clean, dirty];
      }
    }
    if (last) set(last);
    song(wanted);
  }

  // Sin el audio se juega igual, solo que en silencio
  function load(url) {
    if (!buffers.has(url)) buffers.set(url, fetch(url)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(data => new Promise((ok, ko) => ctx.decodeAudioData(data, ok, ko)))
      .catch(() => { buffers.delete(url); return null; }));
    return buffers.get(url);
  }

  // Cambia la canción. Las tres pistas arrancan a la vez para que no se desfasen
  function song(i) {
    wanted = i;
    if (!ctx || playing === i) return;
    playing = i;
    // Si se cambia de nivel dos veces seguidas, solo arranca la última petición
    const mine = ++turn;
    sources.forEach(s => s.stop());
    sources = [];
    const s = SONGS[i];
    Promise.all(SOURCES.map(id => s[id] && load(s[id][0]))).then(list => {
      if (turn !== mine) return;
      const at = ctx.currentTime + .05;
      SOURCES.forEach((id, k) => {
        if (!list[k]) return;
        inputs[id].gain.value = s[id][1];
        const src = ctx.createBufferSource();
        src.buffer = list[k];
        src.loop = true;
        src.connect(inputs[id]);
        src.start(at);
        sources.push(src);
      });
    });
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
    for (const id in gains) for (const spk in SPEAKERS) {
      const x = v[spk].find(x => x.id === id);
      const [clean, dirty] = gains[id][spk];
      clean.gain.setTargetAtTime(x && !x.clip ? x.vol : 0, ctx.currentTime, .05);
      dirty.gain.setTargetAtTime(x && x.clip ? x.vol : 0, ctx.currentTime, .05);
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
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .35)),
    lose: () => [392, 311, 233].forEach((f, i) => tone(f, i * .18, .4, 'sawtooth', .18))
  };
  const sfx = name => { if (ctx && on) SFX[name]?.(); };

  // El pitido del acople, que crece mientras dura
  let ring = null;
  function howl(want) {
    if (!ctx || !!ring === !!want) return;
    if (!want) { ring.stop(); ring = null; return; }
    ring = ctx.createOscillator();
    const g = ctx.createGain();
    ring.frequency.value = 2400;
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
