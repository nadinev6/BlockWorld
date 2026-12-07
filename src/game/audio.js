class SoundEffects {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this.ensureContext();
  }

  tone(type, startFreq, endFreq, duration, volume = 0.12, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration + 0.02);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  playPlace() {
    this.tone('triangle', 320, 540, 0.09, 0.14);
  }

  playErase() {
    this.tone('sine', 380, 160, 0.11, 0.12);
  }

  playJump(gravity) {
    const base = gravity < 0.5 ? 280 : 220;
    this.tone('sine', base, base * 2.1, 0.14, 0.1);
  }

  playBounce() {
    this.tone('triangle', 190, 760, 0.24, 0.16);
  }

  playStar() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.tone('sine', freq, freq, 0.2, 0.11, idx * 0.055);
    });
  }

  playChime() {
    this.tone('sine', 660, 880, 0.13, 0.08);
  }

  playFriendSound(kind) {
    switch (kind) {
      case 'pup':
        // Playful double yip!
        this.tone('triangle', 460, 680, 0.08, 0.13, 0);
        this.tone('triangle', 520, 760, 0.09, 0.13, 0.11);
        break;
      case 'cat':
        // Cute rising-falling meow chirp
        this.tone('sine', 540, 860, 0.12, 0.11, 0);
        this.tone('sine', 860, 620, 0.14, 0.1, 0.11);
        break;
      case 'unicorn':
        // Magical sparkle arpeggio
        [659, 880, 1175, 1319].forEach((f, i) => {
          this.tone('sine', f, f * 1.03, 0.16, 0.09, i * 0.045);
        });
        break;
      case 'dragon':
        // Friendly playful dragon warble
        this.tone('sawtooth', 210, 310, 0.12, 0.07, 0);
        this.tone('triangle', 310, 180, 0.16, 0.09, 0.1);
        break;
      case 'fireTruck':
        // Cheerful toy wee-woo blip
        this.tone('sine', 680, 920, 0.12, 0.1, 0);
        this.tone('sine', 920, 660, 0.14, 0.1, 0.12);
        break;
      case 'princess':
        // Twinkling royal bell
        this.tone('sine', 784, 988, 0.12, 0.09, 0);
        this.tone('sine', 1175, 1175, 0.18, 0.09, 0.09);
        break;
      case 'knight':
        // Heroic horn two-note fanfare
        this.tone('triangle', 392, 392, 0.09, 0.11, 0);
        this.tone('triangle', 587, 587, 0.18, 0.12, 0.1);
        break;
      case 'snowman':
        // Crisp frosty jingle
        this.tone('sine', 1046, 1318, 0.09, 0.08, 0);
        this.tone('sine', 1568, 1568, 0.14, 0.08, 0.08);
        break;
      case 'cloudBuddy':
        // Airy soft boop-whoosh
        this.tone('sine', 420, 740, 0.18, 0.09, 0);
        break;
      case 'spaceRover':
        // Cute sci-fi bleep-bloop
        this.tone('square', 620, 980, 0.07, 0.05, 0);
        this.tone('square', 980, 520, 0.08, 0.05, 0.08);
        this.tone('square', 780, 1180, 0.09, 0.05, 0.16);
        break;
      case 'chest':
        // Treasure coin clink
        this.tone('sine', 987, 1319, 0.1, 0.1, 0);
        this.tone('sine', 1319, 1760, 0.16, 0.1, 0.07);
        break;
      default:
        this.playChime();
        break;
    }
  }
}

export const sfx = new SoundEffects();
