export type SoundEffect =
  | 'jump'
  | 'doubleJump'
  | 'land'
  | 'dash'
  | 'crystal'
  | 'comboUp'
  | 'overchargeStart'
  | 'overchargeEnd'
  | 'shatter'
  | 'collision'
  | 'gameOver'
  | 'riftWarning'
  | 'anchorActivate'
  | 'weaveDrawTick'
  | 'weaveSuccess'
  | 'weaveFail';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private noiseBuffer: AudioBuffer | null = null;
  private pulseAccum = 0;
  private pulseStep = 0;

  constructor(initialEnabled = true) {
    this.enabled = initialEnabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.pulseAccum = 0;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  resetPulse(): void {
    this.pulseAccum = 0;
    this.pulseStep = 0;
  }

  suspend(): void {
    try {
      this.pulseAccum = 0;
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } catch {
      // Ignore Web Audio suspend errors
    }
  }

  unlock(): void {
    if (!this.enabled) return;
    try {
      if (!this.ctx && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore Web Audio errors so gameplay never breaks
    }
  }

  play(effect: SoundEffect, comboMultiplier = 1): void {
    if (!this.enabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const jitter = 0.97 + Math.random() * 0.06;

      switch (effect) {
        case 'jump':
          this.playTone(ctx, now, 340 * jitter, 640 * jitter, 0.13, 'triangle', 0.14);
          break;
        case 'doubleJump':
          this.playTone(ctx, now, 540 * jitter, 980 * jitter, 0.15, 'sine', 0.14);
          this.playTone(ctx, now + 0.035, 810 * jitter, 1220 * jitter, 0.13, 'triangle', 0.09);
          break;
        case 'land':
          this.playTone(ctx, now, 165 * jitter, 92, 0.085, 'triangle', 0.09);
          this.playNoiseBurst(ctx, now, 0.055, 650, 0.045);
          break;
        case 'dash':
          this.playNoiseBurst(ctx, now, 0.15, 1650, 0.15);
          this.playTone(ctx, now, 720 * jitter, 280, 0.18, 'sawtooth', 0.095);
          break;
        case 'crystal': {
          const pitchBoost = (1 + (comboMultiplier - 1) * 0.09) * jitter;
          this.playTone(ctx, now, 880 * pitchBoost, 1340 * pitchBoost, 0.11, 'sine', 0.125);
          break;
        }
        case 'comboUp':
          this.playTone(ctx, now, 660, 880, 0.09, 'triangle', 0.12);
          this.playTone(ctx, now + 0.06, 880, 1175, 0.12, 'triangle', 0.13);
          break;
        case 'overchargeStart':
          this.playTone(ctx, now, 330, 660, 0.22, 'sawtooth', 0.1);
          this.playTone(ctx, now + 0.08, 495, 990, 0.25, 'triangle', 0.14);
          this.playTone(ctx, now + 0.16, 660, 1320, 0.3, 'sine', 0.15);
          break;
        case 'overchargeEnd':
          this.playTone(ctx, now, 720, 340, 0.28, 'sine', 0.11);
          break;
        case 'shatter':
          // Crisp crystalline glass-crack noise + dual harmonic ping distinct from normal pickup
          this.playNoiseBurst(ctx, now, 0.16, 2600, 0.16);
          this.playTone(ctx, now, 1360 * jitter, 520, 0.13, 'triangle', 0.13);
          this.playTone(ctx, now + 0.025, 1840 * jitter, 920, 0.1, 'sine', 0.09);
          break;
        case 'collision':
          this.playNoiseBurst(ctx, now, 0.2, 500, 0.2);
          this.playTone(ctx, now, 210, 75, 0.24, 'sawtooth', 0.15);
          break;
        case 'gameOver':
          this.playTone(ctx, now, 440, 392, 0.16, 'triangle', 0.13);
          this.playTone(ctx, now + 0.15, 392, 330, 0.18, 'triangle', 0.12);
          this.playTone(ctx, now + 0.32, 330, 220, 0.32, 'sine', 0.13);
          break;
        case 'riftWarning':
          this.playTone(ctx, now, 392, 587, 0.22, 'sine', 0.1);
          this.playTone(ctx, now + 0.1, 523, 784, 0.24, 'triangle', 0.08);
          break;
        case 'anchorActivate': {
          const stepMult = 1 + Math.max(0, comboMultiplier - 1) * 0.18;
          this.playTone(ctx, now, 660 * stepMult, 990 * stepMult, 0.14, 'sine', 0.14);
          this.playTone(ctx, now + 0.02, 990 * stepMult, 1320 * stepMult, 0.12, 'triangle', 0.08);
          break;
        }
        case 'weaveDrawTick':
          this.playTone(ctx, now, 780 * jitter, 920 * jitter, 0.045, 'sine', 0.032);
          break;
        case 'weaveSuccess':
          this.playTone(ctx, now, 523.25, 783.99, 0.18, 'triangle', 0.12);
          this.playTone(ctx, now + 0.07, 659.25, 1046.5, 0.22, 'sine', 0.13);
          this.playTone(ctx, now + 0.14, 783.99, 1318.5, 0.28, 'sine', 0.13);
          break;
        case 'weaveFail':
          this.playTone(ctx, now, 310, 220, 0.18, 'triangle', 0.1);
          break;
      }
    } catch {
      // Never allow audio failures to interrupt gameplay
    }
  }

  /**
   * Subtle speed-reactive rhythmic background pulse during active gameplay.
   * Respects mute state, user-gesture unlock, and reducedMotion accessibility.
   */
  tickPulse(dt: number, speedLevel: number, overchargeActive: boolean, reducedMotion: boolean): void {
    if (!this.enabled || reducedMotion) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const beatInterval = Math.max(0.27, 0.44 - (speedLevel - 1) * 0.018);
    this.pulseAccum += dt;
    if (this.pulseAccum < beatInterval) return;
    this.pulseAccum -= beatInterval;

    try {
      const now = ctx.currentTime;
      const pattern = overchargeActive ? [196, 247, 294, 392] : [130.8, 164.8, 196, 164.8];
      const baseFreq = pattern[this.pulseStep % pattern.length];
      this.pulseStep = (this.pulseStep + 1) % pattern.length;

      // Soft, non-fatiguing low pulse underneath SFX
      this.playTone(
        ctx,
        now,
        baseFreq,
        baseFreq * 0.96,
        0.14,
        overchargeActive ? 'triangle' : 'sine',
        overchargeActive ? 0.042 : 0.028
      );
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterFreq: number,
    volume: number
  ): void {
    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 0.3);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(1.4, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  dispose(): void {
    try {
      if (this.ctx) {
        void this.ctx.close();
        this.ctx = null;
      }
    } catch {
      this.ctx = null;
    }
  }
}
