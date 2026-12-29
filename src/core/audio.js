(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Lightweight procedural Web Audio acoustic engine for subtle workshop feedback:
   * plucked spruce strings, brass gear clicks, tuning fork shimmer, and lamp switch.
   * Gracefully degrades to no-op if Web Audio is unavailable or blocked.
   */
  class AudioEngine {
    constructor(capabilities, events) {
      this.capabilities = capabilities;
      this.events = events;
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.unlocked = false;
    }

    unlock() {
      if (this.unlocked || !this.capabilities.webAudio) return;
      try {
        const AudioCtx = this.capabilities.audioContextCtor;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.28;
        this.masterGain.connect(this.ctx.destination);
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
          this.ctx.resume().catch(() => {});
        }
        this.unlocked = true;
        this.startMusic();
      } catch (_) {
        this.unlocked = false;
      }
    }

    startMusic() {
      if (!this._ready() || this._musicNodes) return;
      try {
        const now = this.ctx.currentTime;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(110, now); // A2 warm drone
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(164.81, now); // E3 fifth

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(320, now);

        gain.gain.setValueAtTime(0.035, now);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        osc1.start(now);
        osc2.start(now);
        this._musicNodes = { osc1, osc2, gain };
      } catch (_) {}
    }

    stopMusic() {
      if (!this._musicNodes) return;
      try {
        this._musicNodes.osc1.stop();
        this._musicNodes.osc2.stop();
      } catch (_) {}
      this._musicNodes = null;
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, now, 0.03);
      }
      this.events.emit('audio:mute', { muted: this.muted });
    }

    toggleMute() {
      this.unlock();
      this.setMuted(!this.muted);
      return this.muted;
    }

    _ready() {
      return !!(this.unlocked && this.ctx && !this.muted && this.masterGain);
    }

    playPluck(freq, volume) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 6, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 1.4), now + 1.1);

      const amp = Math.min(0.45, volume || 0.22);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 1.5);
      osc2.stop(now + 1.5);
    }

    playFork(freq) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const ovGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq || 440, now);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime((freq || 440) * 2.756, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      ovGain.gain.setValueAtTime(0.0001, now);
      ovGain.gain.linearRampToValueAtTime(0.045, now + 0.008);
      ovGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

      osc.connect(gain);
      overtone.connect(ovGain);
      ovGain.connect(this.masterGain);
      gain.connect(this.masterGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 2.45);
      overtone.stop(now + 0.5);
    }

    playBrassClick() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.055);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
    }

    playEnterChime() {
      if (!this._ready()) return;
      this.playPluck(196, 0.16);
      global.setTimeout(() => this.playPluck(293.66, 0.16), 90);
      global.setTimeout(() => this.playFork(440), 190);
    }

    playLaserViaduct() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    playPressureWarning() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(520, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  LG.AudioEngine = AudioEngine;
})(window);
