// Synthesized sound via the Web Audio API — no audio files. All sounds are
// short and generated on demand. Audio is created lazily on first user gesture
// so it never blocks load, and can be muted.

type SoundName =
  | "fire"
  | "shatter"
  | "thrust"
  | "saucer"
  | "death"
  | "extra"
  | "wave";

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private thrustOsc: OscillatorNode | null = null;
  private thrustGain: GainNode | null = null;
  private saucerOsc: OscillatorNode | null = null;
  private saucerGain: GainNode | null = null;

  // Call from a user gesture to unlock audio.
  resume() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext ||
          (window as any).webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
  }

  private now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  play(name: SoundName) {
    if (!this.ctx || !this.master) return;
    switch (name) {
      case "fire":
        this.blip(660, 0.08, "square", 0.18, 220);
        break;
      case "shatter":
        this.noise(0.18, 0.3);
        break;
      case "death":
        this.noise(0.5, 0.45, true);
        this.blip(140, 0.5, "sawtooth", 0.2, 40);
        break;
      case "extra":
        this.blip(880, 0.12, "triangle", 0.2);
        this.blip(1320, 0.12, "triangle", 0.15, 1320, 0.1);
        break;
      case "wave":
        this.blip(440, 0.15, "triangle", 0.18);
        this.blip(660, 0.15, "triangle", 0.15, 660, 0.12);
        break;
      case "saucer":
        this.blip(300, 0.2, "square", 0.12, 260);
        break;
    }
  }

  private blip(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    endFreq = freq,
    delay = 0
  ) {
    if (!this.ctx || !this.master) return;
    const t = this.now() + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq)
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, low = false) {
    if (!this.ctx || !this.master) return;
    const t = this.now();
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const filt = this.ctx.createBiquadFilter();
    filt.type = low ? "lowpass" : "bandpass";
    filt.frequency.value = low ? 400 : 1200;
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  // Continuous thrust rumble; call setThrust(true/false) each frame.
  setThrust(on: boolean) {
    if (!this.ctx || !this.master) return;
    if (on && !this.thrustOsc) {
      this.thrustOsc = this.ctx.createOscillator();
      this.thrustGain = this.ctx.createGain();
      this.thrustOsc.type = "sawtooth";
      this.thrustOsc.frequency.value = 70;
      this.thrustGain.gain.value = 0.0;
      this.thrustGain.gain.linearRampToValueAtTime(
        0.08,
        this.now() + 0.05
      );
      this.thrustOsc.connect(this.thrustGain);
      this.thrustGain.connect(this.master);
      this.thrustOsc.start();
    } else if (!on && this.thrustOsc) {
      const g = this.thrustGain!;
      const osc = this.thrustOsc;
      g.gain.cancelScheduledValues(this.now());
      g.gain.setValueAtTime(g.gain.value, this.now());
      g.gain.linearRampToValueAtTime(0, this.now() + 0.08);
      osc.stop(this.now() + 0.1);
      this.thrustOsc = null;
      this.thrustGain = null;
    }
  }

  // Continuous saucer presence hum.
  setSaucer(on: boolean) {
    if (!this.ctx || !this.master) return;
    if (on && !this.saucerOsc) {
      this.saucerOsc = this.ctx.createOscillator();
      this.saucerGain = this.ctx.createGain();
      this.saucerOsc.type = "square";
      this.saucerOsc.frequency.value = 55;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 8;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 20;
      lfo.connect(lfoGain);
      lfoGain.connect(this.saucerOsc.frequency);
      this.saucerGain.gain.value = 0.05;
      this.saucerOsc.connect(this.saucerGain);
      this.saucerGain.connect(this.master);
      this.saucerOsc.start();
      lfo.start();
    } else if (!on && this.saucerOsc) {
      this.saucerGain!.gain.linearRampToValueAtTime(0, this.now() + 0.1);
      this.saucerOsc.stop(this.now() + 0.12);
      this.saucerOsc = null;
      this.saucerGain = null;
    }
  }

  stopContinuous() {
    this.setThrust(false);
    this.setSaucer(false);
  }
}
