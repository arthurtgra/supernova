import { AUDIO } from "./config.ts";
import { readFlag, writeFlag } from "./save.ts";

/** Pentatônica maior: qualquer combinação de notas soa bem. */
const SCALE = [0, 2, 4, 7, 9];
const MUTED = "supernova:mudo";

/** Todo o som é sintetizado na hora; não há arquivo de áudio. */
export class Sound {
  #context: BaseAudioContext | null = null;
  #output: GainNode | null = null;
  #noise: AudioBuffer | null = null;
  #sleep = 0;
  #beat = 0;
  #muted = readFlag(MUTED);

  get muted(): boolean {
    return this.#muted;
  }

  toggle(): boolean {
    this.#muted = !this.#muted;
    writeFlag(MUTED, this.#muted);
    if (this.#muted) this.#suspend();
    else this.unlock();
    return this.#muted;
  }

  /** Chamar em um toque: antes disso o navegador não deixa tocar nada. */
  unlock(): void {
    if (this.#muted) return;
    if (!this.#context) {
      if (typeof AudioContext === "undefined") return;
      this.attach(new AudioContext({ latencyHint: "interactive" }));
    }
    this.#keepAwake();
  }

  attach(context: BaseAudioContext): void {
    this.#context = context;
    const output = context.createGain();
    output.gain.value = AUDIO.volume;
    // Segura os picos quando muitas fusões soam juntas.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    output.connect(limiter).connect(context.destination);
    this.#output = output;

    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.#noise = noise;
  }

  /** Página escondida ou jogo parado: o áudio também descansa. */
  #suspend(): void {
    clearTimeout(this.#sleep);
    if (this.#context instanceof AudioContext) void this.#context.suspend();
  }
  hide(): void {
    this.#suspend();
  }
  #keepAwake(): void {
    if (!(this.#context instanceof AudioContext)) return;
    if (this.#context.state !== "running") void this.#context.resume();
    clearTimeout(this.#sleep);
    this.#sleep = window.setTimeout(() => this.#suspend(), AUDIO.idleMs);
  }

  /** Momento de tocar, ou `null` sem som. */
  #start(): number | null {
    if (this.#muted || !this.#context) return null;
    this.#keepAwake();
    return this.#context.currentTime + 0.005;
  }

  launch(): void {
    const at = this.#start();
    if (at === null) return;
    this.#tone("triangle", 190, 420, at, 0.09, 0.16);
  }

  /** Peças maiores soam mais graves e cheias; o combo sobe a escala. */
  fusion(kind: number, multiplier: number): void {
    const at = this.#start();
    if (at === null) return;
    const degree = AUDIO.kinds - kind + (multiplier - 1) * 2;
    const length = 0.3 + kind * 0.08;
    this.#bell(degree, at, length, 0.26);
    if (multiplier > 1) this.#bell(degree + 2, at + 0.06, length, 0.16);
    if (kind >= 4) this.#tone("sine", 130, 42, at, 0.16 + kind * 0.05, 0.1 * (kind - 2));
    if (kind >= 5) {
      for (let i = 1; i <= kind - 3; i++) this.#bell(degree + i * 2, at + i * 0.075, 0.7, 0.17);
      this.#hiss(at, 0.5, 0.1, "highpass", 5000, 2500);
    }
  }

  decay(): void {
    const at = this.#start();
    if (at === null) return;
    this.#tone("sawtooth", 700, 90, at, 0.3, 0.1);
    this.#hiss(at, 0.35, 0.22, "bandpass", 2400, 300);
  }

  /** Sucção, silêncio curto e explosão. */
  supernova(implosion: number): void {
    const at = this.#start();
    if (at === null) return;
    this.#hiss(at, implosion, 0.3, "bandpass", 200, 4000, true);
    this.#tone("sine", 90, 700, at, implosion, 0.2, true);
    const boom = at + implosion + 0.04;
    this.#tone("sine", 120, 26, boom, 1.7, 0.34);
    this.#hiss(boom, 2.2, 0.24, "lowpass", 3800, 70);
    for (let i = 0; i < 8; i++) this.#bell(i, boom + 0.35 + i * 0.085, 1.3, 0.2);
  }

  record(): void {
    const at = this.#start();
    if (at === null) return;
    for (const [i, degree] of [5, 7, 8, 10].entries()) this.#bell(degree, at + i * 0.1, 0.8, 0.24);
  }

  gameOver(): void {
    const at = this.#start();
    if (at === null) return;
    for (const [i, degree] of [5, 3, 1, -2].entries()) this.#bell(degree, at + i * 0.17, 0.7, 0.24);
    this.#hiss(at, 1.4, 0.25, "lowpass", 1400, 90);
  }

  /** Batida de coração enquanto algo está além do limite; acelera com o perigo, de 0 a 1. */
  danger(level: number, now: number): void {
    if (now < this.#beat) return;
    const at = this.#start();
    if (at === null) return;
    this.#beat = now + 620 - 330 * level;
    this.#tone("sine", 95, 48, at, 0.13, 0.5);
    this.#tone("sine", 80, 42, at + 0.14, 0.13, 0.32);
  }

  #bell(degree: number, at: number, length: number, level: number): void {
    const octave = Math.floor(degree / SCALE.length);
    const note = SCALE[degree - octave * SCALE.length]!;
    const pitch = AUDIO.root * 2 ** (octave + note / 12);
    this.#tone("sine", pitch, pitch, at, length, level);
    this.#tone("triangle", pitch * 2, pitch * 2, at, length * 0.5, level * 0.3);
    this.#tone("sine", pitch * 3.01, pitch * 3.01, at, length * 0.22, level * 0.2);
  }

  #tone(
    type: OscillatorType, from: number, to: number,
    at: number, length: number, level: number, rising = false,
  ): void {
    const oscillator = this.#context!.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
    oscillator.connect(this.#envelope(at, length, level, rising));
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }

  #hiss(
    at: number, length: number, level: number,
    type: BiquadFilterType, from: number, to: number, rising = false,
  ): void {
    const source = this.#context!.createBufferSource();
    source.buffer = this.#noise;
    source.loop = true;
    const filter = this.#context!.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    source.connect(filter).connect(this.#envelope(at, length, level, rising));
    source.start(at);
    source.stop(at + length + 0.02);
  }

  /** Ataque curto e queda exponencial; `rising` inverte, para a sucção. */
  #envelope(at: number, length: number, level: number, rising: boolean): GainNode {
    const gain = this.#context!.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + (rising ? length : 0.006));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length + (rising ? 0.015 : 0));
    gain.connect(this.#output!);
    return gain;
  }
}

/** Vibração, onde existe. Segue o botão de som. */
export function vibrate(sound: Sound, pattern: number | number[]): void {
  if (!sound.muted) navigator.vibrate?.(pattern);
}
