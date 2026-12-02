// Toad Jumper — 100% self-made audio via the Web Audio API.
// No external samples, no generated audio files: every sound is synthesized
// here at runtime (SFX + a looping chiptune music bed).

const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v === "1"; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v ? "1" : "0"); } catch {} },
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicEnabled = LS.get("leukerbad_source_v3_music", true);
    this.sfxEnabled = LS.get("leukerbad_source_v3_sfx", true);
    this._noiseBuf = null;
    this._musicTimer = null;
    this._step = 0;
    this._nextNoteTime = 0;
    this._tempo = 116; // bpm
    this._started = false;
  }

  // Must be called from a user gesture (click / key / touch) to unlock audio.
  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? 0.32 : 0.0001;
    this.musicGain.connect(this.master);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxEnabled ? 0.9 : 0.0001;
    this.sfxGain.connect(this.master);

    // shared white-noise buffer
    const n = this.ctx.sampleRate * 1.0;
    this._noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const data = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  }

  get _t() { return this.ctx ? this.ctx.currentTime : 0; }

  // ---- low-level helpers ----
  _tone({ freq = 440, start = 0, dur = 0.2, type = "square", vol = 0.3, attack = 0.005, release = 0.06, glideTo = null, dest = null }) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, glideTo), start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + attack);
    g.gain.setValueAtTime(vol, Math.max(start + attack, start + dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(dest || this.sfxGain);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  _noise({ start = 0, dur = 0.2, vol = 0.3, type = "lowpass", freq = 1200, q = 1, dest = null }) {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f); f.connect(g); g.connect(dest || this.sfxGain);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  // ---- SFX ----
  sfx(name) {
    if (!this.ctx || !this.sfxEnabled) return;
    const t = this._t + 0.001;
    switch (name) {
      case "hop":
        this._tone({ freq: 360, glideTo: 720, start: t, dur: 0.12, type: "square", vol: 0.22, release: 0.05 });
        this._tone({ freq: 540, glideTo: 980, start: t + 0.01, dur: 0.10, type: "triangle", vol: 0.14 });
        break;
      case "collect": // firefly
        [880, 1175, 1568].forEach((f, i) =>
          this._tone({ freq: f, start: t + i * 0.05, dur: 0.12, type: "triangle", vol: 0.2 }));
        break;
      case "combo":
        [988, 1319, 1760, 2093].forEach((f, i) =>
          this._tone({ freq: f, start: t + i * 0.04, dur: 0.1, type: "square", vol: 0.16 }));
        break;
      case "shield":
        this._tone({ freq: 300, glideTo: 900, start: t, dur: 0.3, type: "sine", vol: 0.25 });
        this._tone({ freq: 600, glideTo: 1400, start: t + 0.05, dur: 0.3, type: "triangle", vol: 0.15 });
        break;
      case "home":
        [659, 784, 988, 1319].forEach((f, i) =>
          this._tone({ freq: f, start: t + i * 0.07, dur: 0.16, type: "square", vol: 0.22 }));
        break;
      case "levelup":
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) =>
          this._tone({ freq: f, start: t + i * 0.09, dur: 0.2, type: "square", vol: 0.22 }));
        break;
      case "splash":
        this._noise({ start: t, dur: 0.35, vol: 0.35, type: "lowpass", freq: 900, q: 0.7 });
        this._tone({ freq: 420, glideTo: 120, start: t, dur: 0.3, type: "sine", vol: 0.18 });
        break;
      case "crash":
        this._noise({ start: t, dur: 0.3, vol: 0.5, type: "lowpass", freq: 500, q: 1 });
        this._tone({ freq: 200, glideTo: 60, start: t, dur: 0.3, type: "sawtooth", vol: 0.25 });
        break;
      case "lifelost":
        this._tone({ freq: 440, glideTo: 110, start: t, dur: 0.5, type: "triangle", vol: 0.28 });
        break;
      case "gameover":
        [392, 330, 262, 196].forEach((f, i) =>
          this._tone({ freq: f, start: t + i * 0.18, dur: 0.32, type: "triangle", vol: 0.26 }));
        break;
      case "click":
        this._tone({ freq: 660, start: t, dur: 0.07, type: "square", vol: 0.18 });
        break;
    }
  }

  // ---- Music: looping cheerful chiptune ----
  // Pentatonic-ish melody over a bouncy bass. Scheduled with a lookahead clock.
  startMusic() {
    if (!this.ctx) return;
    if (this._musicTimer) return;
    this._step = 0;
    this._nextNoteTime = this._t + 0.08;
    this._musicTimer = setInterval(() => this._scheduler(), 25);
  }
  stopMusic() {
    if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
  }
  _scheduler() {
    if (!this.ctx) return;
    const secPerStep = 60 / this._tempo / 2; // 8th notes
    while (this._nextNoteTime < this._t + 0.12) {
      this._playStep(this._step, this._nextNoteTime, secPerStep);
      this._nextNoteTime += secPerStep;
      this._step = (this._step + 1) % 32;
    }
  }
  _playStep(step, when, dur) {
    if (!this.musicEnabled) return;
    const dg = this.musicGain;
    // Bass line (root notes), 32 steps = 4 bars
    const bass = [
      130.81, 0, 130.81, 0, 196.00, 0, 196.00, 0,
      146.83, 0, 146.83, 0, 174.61, 0, 174.61, 0,
      130.81, 0, 130.81, 0, 196.00, 0, 196.00, 0,
      174.61, 0, 196.00, 0, 220.00, 0, 246.94, 0,
    ];
    // Melody (C major pentatonic) — 0 = rest
    const mel = [
      523.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 0,
      587.33, 0, 698.46, 587.33, 0, 523.25, 0, 0,
      523.25, 0, 659.25, 783.99, 880.00, 0, 783.99, 659.25,
      587.33, 659.25, 783.99, 0, 1046.50, 0, 783.99, 0,
    ];
    const b = bass[step];
    if (b) this._tone({ freq: b, start: when, dur: dur * 1.9, type: "triangle", vol: 0.5, attack: 0.01, release: 0.08, dest: dg });
    const m = mel[step];
    if (m) {
      this._tone({ freq: m, start: when, dur: dur * 1.3, type: "square", vol: 0.32, attack: 0.008, release: 0.06, dest: dg });
      this._tone({ freq: m * 2, start: when, dur: dur * 0.9, type: "triangle", vol: 0.08, dest: dg });
    }
    // light hat every step
    if (step % 2 === 0)
      this._noise({ start: when, dur: 0.03, vol: 0.05, type: "highpass", freq: 7000, dest: dg });
  }

  // ---- toggles ----
  setMusic(on) {
    this.musicEnabled = on; LS.set("leukerbad_source_v3_music", on);
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(on ? 0.32 : 0.0001, this._t, 0.05);
    if (on) this.startMusic();
  }
  setSfx(on) {
    this.sfxEnabled = on; LS.set("leukerbad_source_v3_sfx", on);
    if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(on ? 0.9 : 0.0001, this._t, 0.05);
  }
}

export const Sound = new SoundEngine();
