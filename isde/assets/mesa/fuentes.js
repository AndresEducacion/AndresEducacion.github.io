// Fuentes de la mesa hechas con código: dos compases a 100 pulsos por minuto, en bucle. Cada una sale normalizada
// a pico 1; el nivel de verdad lo pone la mesa (Estado.SOURCES). No necesitan la página: se prueban con node.
(() => {
  const BEAT = .6, LENGTH = 8 * BEAT;
  const TAU = Math.PI * 2;

  // Azar repetible, para que cada fuente suene igual siempre
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 0x6D2B79F5 >>> 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296 * 2 - 1;
    };
  }
  function peak(x) {
    let m = 0;
    for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
    return m;
  }
  function normalize(x, to = 1) {
    const m = peak(x);
    if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= to / m;
    return x;
  }
  // Suma un golpe en el instante t (en pulsos); lo que se sale del bucle vuelve al principio
  function add(out, sr, beat, hit, level = 1) {
    const start = Math.round(beat * BEAT * sr);
    for (let i = 0; i < hit.length; i++) out[(start + i) % out.length] += hit[i] * level;
  }
  const make = (sr, secs, fn) => {
    const x = new Float32Array(Math.round(secs * sr));
    const edge = sr * .004;
    for (let i = 0; i < x.length; i++) x[i] = fn(i / sr, i) * Math.min(1, (x.length - i) / edge);
    return normalize(x);
  };

  // ---------- Percusión ----------
  const kick = sr => {
    let phase = 0;
    return make(sr, .32, t => {
      phase += TAU * (48 + 90 * Math.exp(-t * 28)) / sr;
      return Math.sin(phase) * Math.exp(-t * 14) * Math.min(1, t / .002) + Math.sin(TAU * 1800 * t) * Math.exp(-t * 350) * .18;
    });
  };
  const snare = sr => {
    const rnd = random(2);
    let last = 0;
    return make(sr, .26, t => {
      const w = rnd(), h = w - last * .6;
      last = w;
      return h * Math.exp(-t * 20) * .7 + Math.sin(TAU * 190 * t) * Math.exp(-t * 28) * .6;
    });
  };
  const hat = sr => {
    const rnd = random(3);
    let a = 0, b = 0;
    return make(sr, .09, t => {
      const w = rnd(), h = w - 2 * a + b;
      b = a; a = w;
      return h * Math.exp(-t * 55);
    });
  };
  const tom = (sr, f) => {
    let phase = 0;
    const rnd = random(f);
    return make(sr, .4, t => {
      phase += TAU * f * (1 + .5 * Math.exp(-t * 20)) / sr;
      return Math.sin(phase) * Math.exp(-t * 9) + rnd() * Math.exp(-t * 80) * .2;
    });
  };
  const crash = sr => {
    const rnd = random(5);
    let last = 0;
    return make(sr, 1.8, t => {
      const w = rnd(), h = w - last;
      last = w;
      return h * Math.exp(-t * 2.4);
    });
  };
  const KICKS = [0, 2, 2.5, 4, 6, 6.5], SNARES = [1, 3, 5, 7];
  const HATS = Array.from({ length: 16 }, (_, i) => i / 2);
  const play = (out, sr, beats, hit, level) => beats.forEach(b => add(out, sr, b, hit, level));

  // ---------- Cuerdas, teclas y bajo ----------
  // Cuerda pulsada (Karplus-Strong)
  function pluck(sr, f, secs, seed) {
    const rnd = random(seed), ring = new Float32Array(Math.max(2, Math.round(sr / f)));
    for (let i = 0; i < ring.length; i++) ring[i] = rnd();
    let p = 0;
    return make(sr, secs, () => {
      const v = ring[p], next = (p + 1) % ring.length;
      ring[p] = (v + ring[next]) * .498;
      p = next;
      return v;
    });
  }
  const bassNote = (sr, f) => {
    let low = 0;
    return make(sr, .52, t => {
      const saw = 2 * ((t * f) % 1) - 1;
      low += (saw - low) * .06;
      return (low + Math.sin(TAU * f * t) * .7) * Math.min(1, t / .006) * Math.exp(-t * 3);
    });
  };
  const padChord = (sr, notes, detune) => make(sr, BEAT * 4, t => {
    let v = 0;
    for (const f of notes) for (let h = 1; h <= 5; h++) v += Math.sin(TAU * f * h * (1 + detune) * t) / (h * h);
    return v * Math.min(1, t / .09) * Math.min(1, (BEAT * 4 - t) / .25) * (1 + .12 * Math.sin(TAU * 3 * t));
  });

  // ---------- Voces ----------
  // Una fuente de pulsos (la glotis) pasada por tres resonancias (los formantes) que cambian con la vocal
  const VOWELS = { a: [800, 1150, 2900], e: [400, 1700, 2600], i: [300, 2250, 3000], o: [450, 800, 2830], u: [325, 700, 2530] };
  function sung(sr, f, secs, vowel, seed, vibrato = .011) {
    const rnd = random(seed);
    const formants = VOWELS[vowel].map((freq, n) => {
      const w = TAU * freq / sr, q = freq / (70 + n * 40), alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
      return { b: alpha / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - alpha) / a0, x1: 0, x2: 0, y1: 0, y2: 0, g: [1, .6, .25][n] };
    });
    let phase = 0;
    return make(sr, secs, t => {
      phase = (phase + f * (1 + vibrato * Math.sin(TAU * 5.4 * t) * Math.min(1, t * 2.5)) / sr) % 1;
      const src = 1 - 2 * phase + rnd() * .03;
      let out = 0;
      for (const r of formants) {
        const y = r.b * (src - r.x2) - r.a1 * r.y1 - r.a2 * r.y2;
        r.x2 = r.x1; r.x1 = src; r.y2 = r.y1; r.y1 = y;
        out += y * r.g;
      }
      return out * Math.min(1, t / .04) * Math.min(1, (secs - t) / .09);
    });
  }
  // Frase cantada: [pulso, duración en pulsos, nota, vocal]
  const PHRASE = [[0, .9, 220, 'a'], [1, .9, 261.6, 'o'], [2, 1.4, 293.7, 'e'], [4, .5, 329.6, 'i'], [4.5, .5, 293.7, 'a'], [5, 1, 261.6, 'o'], [6, 1.2, 220, 'a']];
  const melody = (out, sr, notes, ratio, seed, vowel) => notes.forEach(([b, len, f, v], n) => add(out, sr, b, sung(sr, f * ratio, len * BEAT, vowel || v, seed + n), 1 - (n % 3) * .12));

  const RECIPES = {
    bombo(out, sr) {
      play(out, sr, KICKS, kick(sr), 1);
      // Lo que se cuela en su micrófono: caja y charles, 18 dB por debajo
      const bleed = new Float32Array(out.length);
      play(bleed, sr, SNARES, snare(sr), 1);
      play(bleed, sr, [.5, 1.5, 3.5, 4.5, 5.5, 7.5], hat(sr), .4);
      normalize(bleed, Math.pow(10, -18 / 20));
      for (let i = 0; i < out.length; i++) out[i] += bleed[i];
    },
    caja(out, sr) { play(out, sr, SNARES, snare(sr), 1); play(out, sr, KICKS, kick(sr), .1); play(out, sr, HATS, hat(sr), .05); },
    charles(out, sr) { HATS.forEach(b => add(out, sr, b, hat(sr), b % 1 ? .55 : 1)); play(out, sr, SNARES, snare(sr), .06); },
    tom1(out, sr) { play(out, sr, [7.25, 7.5], tom(sr, 150), 1); play(out, sr, SNARES, snare(sr), .08); },
    tom2(out, sr) { play(out, sr, [7.75], tom(sr, 98), 1); play(out, sr, KICKS, kick(sr), .09); },
    aereo(out, sr) { add(out, sr, 0, crash(sr), .8); play(out, sr, HATS, hat(sr), .5); play(out, sr, SNARES, snare(sr), .55); play(out, sr, KICKS, kick(sr), .35); },
    bajo(out, sr) {
      [55, 55, 65.4, 55, 73.4, 73.4, 65.4, 49].forEach((f, b) => add(out, sr, b, bassNote(sr, f), 1));
      play(out, sr, [2.5, 6.5], bassNote(sr, 82.4), .7);
    },
    guitarra(out, sr) {
      const chords = [[220, 261.6, 329.6, 440], [174.6, 261.6, 349.2, 440]];
      [.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5].forEach(b => chords[b < 4 ? 0 : 1].forEach((f, n) => add(out, sr, b + n * .02, pluck(sr, f, .45, 10 + n), .8)));
    },
    acustica(out, sr) {
      const arp = [[110, 220, 261.6, 329.6], [87.3, 174.6, 220, 261.6]];
      for (let i = 0; i < 16; i++) add(out, sr, i / 2, pluck(sr, arp[i < 8 ? 0 : 1][[0, 1, 2, 3, 2, 1, 2, 3][i % 8]], .7, 30 + i), i % 2 ? .7 : 1);
    },
    tecladoL(out, sr) { add(out, sr, 0, padChord(sr, [220, 261.6, 329.6], -.002)); add(out, sr, 4, padChord(sr, [174.6, 220, 261.6], -.002)); },
    tecladoR(out, sr) { add(out, sr, 0, padChord(sr, [261.6, 329.6, 440], .002)); add(out, sr, 4, padChord(sr, [220, 261.6, 349.2], .002)); },
    voz(out, sr) { melody(out, sr, PHRASE, 1, 100); },
    coro1(out, sr) { melody(out, sr, PHRASE.slice(3), 1.26, 200, 'u'); },
    coro2(out, sr) { melody(out, sr, PHRASE.slice(3), 1.5, 300, 'o'); },
    presentador(out, sr) {
      const rnd = random(400), v = 'aeoiaueo';
      [0, .35, .7, 1.05, 1.55, 1.9, 2.25, 3.6, 3.95, 4.3, 4.75, 5.1, 5.45, 5.8].forEach((b, n) =>
        add(out, sr, b, sung(sr, 118 + 22 * rnd(), BEAT * .32, v[n % v.length], 400 + n, 0), .75 + .25 * rnd()));
    },
    ambiente(out, sr) {
      const rnd = random(500);
      let a = 0, b = 0;
      for (let i = 0; i < out.length; i++) {
        a += (rnd() - a) * .09; b += (a - b) * .2;
        out[i] = b * (.7 + .3 * Math.sin(TAU * i / out.length * 3));
      }
      for (let n = 0; n < 24; n++) add(out, sr, Math.abs(rnd()) * 8, hat(sr), .05 + .06 * Math.abs(rnd()));
    }
  };

  function generate(key, sr = 48000) {
    const out = new Float32Array(Math.round(LENGTH * sr));
    RECIPES[key](out, sr);
    return normalize(out);
  }

  const api = { generate, normalize, peak, LENGTH, BEAT, KEYS: Object.keys(RECIPES) };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Fuentes = api;
})();
