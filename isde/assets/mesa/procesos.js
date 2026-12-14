// Puerta de ruido y compresor de la mesa (AudioWorklet). Se hacen aquí, y no con DynamicsCompressorNode, porque
// ese nodo añade ganancia y retardo por su cuenta: aquí el único make-up es el que mueve quien mezcla.
const toDb = x => x > 1e-6 ? 20 * Math.log10(x) : -120;
const toLin = db => Math.pow(10, db / 20);
// Cuánto se acerca cada muestra al destino para tardar unos «ms» milisegundos
const speed = ms => 1 - Math.exp(-1 / (Math.max(.1, ms) * .001 * sampleRate));
const REPORT = 1024;

class Process extends AudioWorkletProcessor {
  constructor(options, defaults) {
    super();
    this.p = defaults;
    this.n = 0;
    this.gr = 0;       // la mayor reducción desde el último aviso, en dB
    this.sent = -1;
    this.port.onmessage = e => Object.assign(this.p, e.data);
  }
  report(samples, open) {
    this.n += samples;
    if (this.n < REPORT) return;
    const gr = Math.round(this.gr * 10) / 10;
    if (gr !== this.sent) this.port.postMessage({ gr, open });
    this.sent = gr;
    this.n = 0;
    this.gr = 0;
  }
}

registerProcessor('mesa-gate', class extends Process {
  constructor(o) {
    super(o, { on: false, thr: -40, range: 40, att: 1, hold: 80, rel: 150 });
    this.env = 0;
    this.g = 1;
    this.wait = 0;
  }
  process(inputs, outputs) {
    const out = outputs[0][0], input = inputs[0][0], p = this.p;
    if (!input) { out.fill(0); return true; }
    if (!p.on) { out.set(input); this.g = 1; this.report(out.length, true); return true; }
    const thr = toLin(p.thr), floor = toLin(-p.range), up = speed(p.att), down = speed(p.rel / 3), fall = 1 - speed(8), hold = p.hold * .001 * sampleRate;
    for (let i = 0; i < out.length; i++) {
      const x = input[i];
      this.env = Math.max(Math.abs(x), this.env * fall);
      let target = floor;
      if (this.env > thr) { this.wait = hold; target = 1; }
      else if (this.wait > 0) { this.wait--; target = 1; }
      this.g += (target - this.g) * (target > this.g ? up : down);
      out[i] = x * this.g;
    }
    this.gr = Math.max(this.gr, -toDb(this.g));
    this.report(out.length, this.g > .7);
    return true;
  }
});

registerProcessor('mesa-comp', class extends Process {
  constructor(o) {
    super(o, { on: false, thr: -20, ratio: 3, att: 10, hold: 10, rel: 150, makeup: 0 });
    this.env = 0;
    this.wait = 0;
  }
  process(inputs, outputs) {
    const out = outputs[0][0], input = inputs[0][0], p = this.p;
    if (!input) { out.fill(0); return true; }
    if (!p.on) { out.set(input); this.env = 0; this.report(out.length, false); return true; }
    const up = speed(p.att), down = speed(p.rel), hold = p.hold * .001 * sampleRate, slope = 1 - 1 / p.ratio, makeup = toLin(p.makeup);
    for (let i = 0; i < out.length; i++) {
      const x = input[i], a = Math.abs(x);
      // Sube con el Attack; antes de bajar con el Release, aguanta el Hold
      if (a > this.env) { this.env += (a - this.env) * up; this.wait = hold; }
      else if (this.wait > 0) this.wait--;
      else this.env += (a - this.env) * down;
      const over = toDb(this.env) - p.thr;
      const gr = over > 0 ? over * slope : 0;
      if (gr > this.gr) this.gr = gr;
      out[i] = x * toLin(-gr) * makeup;
    }
    this.report(out.length, false);
    return true;
  }
});
