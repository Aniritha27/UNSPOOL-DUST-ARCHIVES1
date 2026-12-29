/**
 * AudioEngine
 * Procedural Web Audio API synthesizer for Unspool: Dust Archives.
 * Generates UI clicks, brass spool rotation, alignment chimes, victory chord,
 * and a subtle ambient archive drone.
 */
export class AudioEngine {
  /**
   * @param {Object} [options]
   * @param {boolean} [options.enabled=true]
   * @param {number} [options.volume=0.6] - Master volume in [0, 1].
   */
  constructor(options = {}) {
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.ambientNodes = [];
    this.isAmbientPlaying = false;

    this.enabled = options.enabled ?? true;
    this.volume = this._clamp(options.volume ?? 0.6, 0, 1);
    this.ambientVolume = this._clamp(options.ambientVolume ?? 0.5, 0, 1);
  }

  /**
   * Lazily create and unlock the AudioContext on first user gesture.
   */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    if (this.enabled && !this.isAmbientPlaying) {
      this.startAmbient();
    }
  }

  /**
   * Enable or disable audio output.
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? this.volume : 0,
        now,
        0.04
      );
    }

    if (this.enabled && this.ctx && !this.isAmbientPlaying) {
      this.startAmbient();
    }
  }

  /**
   * Toggle mute state.
   * @returns {boolean} New enabled state.
   */
  toggleMute() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  /**
   * Set master volume level [0..1].
   * @param {number} value
   */
  setVolume(value) {
    this.volume = this._clamp(Number(value), 0, 1);
    if (this.masterGain && this.ctx && this.enabled) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.03);
    }
  }

  /**
   * Set ambient drone volume level [0..1].
   * @param {number} value
   */
  setAmbientVolume(value) {
    this.ambientVolume = this._clamp(Number(value), 0, 1);
    if (this.ambientGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(
        Math.max(0.0001, this.ambientVolume * 0.28),
        now,
        0.05
      );
    }
  }

  /**
   * Start subtle ancient-archive ambient drone.
   */
  startAmbient() {
    if (!this.ctx || !this.masterGain || this.isAmbientPlaying) return;

    const now = this.ctx.currentTime;
    const ambientGain = this.ctx.createGain();
    ambientGain.gain.setValueAtTime(0.0001, now);
    ambientGain.gain.exponentialRampToValueAtTime(0.14, now + 2.5);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(210, now);
    filter.Q.setValueAtTime(1.2, now);

    // Subtle slow filter breathing
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(0.09, now);
    lfoGain.gain.setValueAtTime(65, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    // Two warm detuned low oscillators
    const oscA = this.ctx.createOscillator();
    oscA.type = "triangle";
    oscA.frequency.setValueAtTime(55, now); // A1

    const oscB = this.ctx.createOscillator();
    oscB.type = "sine";
    oscB.frequency.setValueAtTime(82.41, now); // E2

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(ambientGain);
    ambientGain.connect(this.masterGain);

    oscA.start(now);
    oscB.start(now);
    lfo.start(now);

    this.ambientGain = ambientGain;
    this.ambientNodes = [oscA, oscB, lfo];
    this.isAmbientPlaying = true;
  }

  /**
   * Subtle mechanical UI button click.
   */
  playClick() {
    if (!this._ready()) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.055);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.065);
  }

  /**
   * Tactile brass spool rotation sound.
   */
  playRotate() {
    if (!this._ready()) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(520, now);
    filter.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Soft resonant brass chime when a fragment aligns correctly.
   */
  playAlign() {
    if (!this._ready()) return;

    const now = this.ctx.currentTime;
    const freqs = [440, 659.25]; // A4, E5

    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.03);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.03);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.03 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now + idx * 0.03);
      osc.stop(now + 0.58);
    });
  }

  /**
   * Warm harmonic chord when the archive is unspooled (victory).
   */
  playVictory() {
    if (!this._ready()) return;

    const now = this.ctx.currentTime;
    const chord = [220, 277.18, 329.63, 440, 554.37]; // A major resonant spread

    chord.forEach((freq, idx) => {
      const start = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = idx < 2 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.8);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc.stop(start + 1.85);
    });
  }

  _ready() {
    if (!this.enabled) return false;
    this.unlock();
    return Boolean(this.ctx && this.masterGain);
  }

  _clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }
}
