/**
 * BrainStroms Sound & Music Engine
 * - Uses real extracted & trimmed audio clips from /audio/*.mp3 for Game Over, 5 Sword Captures, Dice Roll, and "Here we go again"
 * - Uses real YouTube IFrame Player API (zero file bloat) for Chess (8 shuffled tracks w/ fade out/in) & Tic Tac Toe BGM
 * - Default BGM volume: 50%
 */

import youtubeBgm from './youtubeBgm';

const STORAGE_KEY = 'brainstroms-audio-settings-v3';

const REAL_SFX_URLS = {
  gameover: '/audio/gameover.mp3',
  here_we_go_again: '/audio/here_we_go_again.mp3',
  dice_roll: '/audio/dice_roll.mp3',
  sword_1: '/audio/sword_1.mp3',
  sword_2: '/audio/sword_2.mp3',
  sword_3: '/audio/sword_3.mp3',
  sword_4: '/audio/sword_4.mp3',
  sword_5: '/audio/sword_5.mp3',
};

const SWORD_KEYS = ['sword_1', 'sword_2', 'sword_3', 'sword_4', 'sword_5'];

const defaultSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  musicVolume: 0.5, // Default BGM at 50%
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultSettings };
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {
    return { ...defaultSettings };
  }
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxGain = null;
    this.noiseBuffer = null;
    this.buffers = {};
    this.loadingBuffers = {};
    this.settings = loadSettings();
    this.listeners = new Set();

    this.musicPlaying = false;
    this.musicMode = null;
    this.currentTrackTitle = null;
    this.lastSwordIdx = -1;
    this.unlocked = false;
    this.activeSwordCount = 0;
    this.swordWaiters = [];

    youtubeBgm.setEnabled(this.settings.musicEnabled);
    youtubeBgm.setVolume(this.settings.musicVolume);
    youtubeBgm.setListener((ytState) => {
      this.musicMode = ytState.mode;
      this.musicPlaying = ytState.playing;
      this.currentTrackTitle = ytState.currentTrackTitle;
      this.notify();
    });

    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.ensureContext();
        this.preloadRealSfx();
        youtubeBgm.ensurePlayingAfterGesture();
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors
    }
    this.notify();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  notify() {
    const state = this.getState();
    this.listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {}
    });
  }

  getState() {
    return {
      ...this.settings,
      volume: this.settings.musicVolume,
      unlocked: this.unlocked,
      musicPlaying: this.musicPlaying,
      musicMode: this.musicMode,
      currentTrackTitle: this.currentTrackTitle,
    };
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.applySfxGain();
      this.createNoiseBuffer();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        this.unlocked = true;
        this.notify();
      }).catch(() => {});
    } else if (!this.unlocked) {
      this.unlocked = true;
      this.notify();
    }

    return this.ctx;
  }

  applySfxGain() {
    if (!this.ctx || !this.sfxGain) return;
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxEnabled ? 0.95 : 0, this.ctx.currentTime, 0.015);
  }

  createNoiseBuffer() {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  async loadBuffer(key) {
    if (this.buffers[key]) return this.buffers[key];
    if (this.loadingBuffers[key]) return this.loadingBuffers[key];

    const url = REAL_SFX_URLS[key];
    const ctx = this.ensureContext();
    if (!url || !ctx || typeof fetch !== 'function') return null;

    const promise = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
      .then((decoded) => {
        if (decoded) this.buffers[key] = decoded;
        return decoded;
      })
      .catch(() => null);

    this.loadingBuffers[key] = promise;
    return promise;
  }

  preloadRealSfx() {
    Object.keys(REAL_SFX_URLS).forEach((key) => {
      this.loadBuffer(key);
    });
  }

  beginSwordPlayback() {
    this.activeSwordCount += 1;
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.activeSwordCount = Math.max(0, this.activeSwordCount - 1);
      if (this.activeSwordCount === 0 && this.swordWaiters.length > 0) {
        const waiters = this.swordWaiters;
        this.swordWaiters = [];
        waiters.forEach((fn) => {
          try {
            fn();
          } catch {}
        });
      }
    };
  }

  waitForSwordEnd(timeoutMs = 3500) {
    if (!this.settings.sfxEnabled || this.activeSwordCount === 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safety);
        resolve();
      };
      const safety = setTimeout(finish, timeoutMs);
      this.swordWaiters.push(finish);
    });
  }

  playRealClip(key, gainValue = 1.0) {
    if (!this.settings.sfxEnabled) return;
    const isSword = SWORD_KEYS.includes(key);
    const ctx = this.ensureContext();
    const cached = this.buffers[key];

    if (ctx && cached) {
      const src = ctx.createBufferSource();
      src.buffer = cached;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainValue, ctx.currentTime);
      src.connect(g);
      g.connect(this.sfxGain);
      if (isSword) {
        const markDone = this.beginSwordPlayback();
        const safety = setTimeout(markDone, Math.max(400, cached.duration * 1000 + 200));
        src.onended = () => {
          clearTimeout(safety);
          markDone();
        };
      }
      src.start(0);
      return;
    }

    // Fallback to HTML5 Audio + trigger buffer decode for next time
    this.loadBuffer(key).then((decoded) => {
      if (decoded && ctx && !cached) return;
    });

    if (typeof Audio !== 'undefined' && REAL_SFX_URLS[key]) {
      try {
        const audio = new Audio(REAL_SFX_URLS[key]);
        audio.volume = Math.min(1, gainValue);
        if (isSword) {
          const markDone = this.beginSwordPlayback();
          const safety = setTimeout(markDone, 3000);
          const finish = () => {
            clearTimeout(safety);
            markDone();
          };
          audio.addEventListener('ended', finish, { once: true });
          audio.addEventListener('error', finish, { once: true });
          const playPromise = audio.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(finish);
          }
        } else {
          audio.play().catch(() => {});
        }
      } catch {}
    }
  }

  setSfxEnabled(enabled) {
    this.settings.sfxEnabled = Boolean(enabled);
    this.applySfxGain();
    this.saveSettings();
  }

  setMusicEnabled(enabled) {
    this.settings.musicEnabled = Boolean(enabled);
    youtubeBgm.setEnabled(this.settings.musicEnabled);
    if (!this.settings.musicEnabled) {
      this.stopLudoAmbient();
    } else if (this.musicMode === 'ludo') {
      this.startLudoMusic();
    }
    this.saveSettings();
  }

  setVolume(vol) {
    this.settings.musicVolume = Math.max(0, Math.min(1, Number(vol)));
    youtubeBgm.setVolume(this.settings.musicVolume);
    if (this.ludoAmbientGain && this.ctx) {
      this.ludoAmbientGain.gain.setTargetAtTime(
        this.settings.musicEnabled ? this.settings.musicVolume * 0.14 * 0.75 : 0,
        this.ctx.currentTime,
        0.08
      );
    }
    this.saveSettings();
  }

  playTone({ freq = 440, endFreq = null, type = 'sine', start = 0, duration = 0.15, gain = 0.25, filterFreq = null }) {
    const ctx = this.ensureContext();
    if (!ctx || !freq) return;
    const t0 = ctx.currentTime + start;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.012, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, t0);
      osc.connect(filter);
      filter.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(this.sfxGain);

    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playNoise({ start = 0, duration = 0.2, gain = 0.2, filterType = 'bandpass', freq = 1000, endFreq = null, q = 1.5 }) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const t0 = ctx.currentTime + start;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    }
    filter.Q.setValueAtTime(q, t0);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.015, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);

    src.start(t0);
    src.stop(t0 + duration + 0.03);
  }

  playClick() {
    if (!this.settings.sfxEnabled) return;
    this.playNoise({ duration: 0.022, gain: 0.12, filterType: 'bandpass', freq: 1800, q: 1.5 });
  }

  /** Realistic wooden piece placement thud for any move */
  playMove() {
    if (!this.settings.sfxEnabled) return;
    // Wooden body thud + crisp surface tap
    this.playTone({ freq: 165, endFreq: 72, type: 'sine', duration: 0.075, gain: 0.42 });
    this.playNoise({ duration: 0.032, gain: 0.28, filterType: 'bandpass', freq: 950, q: 1.8 });
    this.playNoise({ start: 0.004, duration: 0.018, gain: 0.18, filterType: 'highpass', freq: 2200, q: 1.0 });
  }

  /** Crisp check alert */
  playCheck() {
    if (!this.settings.sfxEnabled) return;
    this.playTone({ freq: 659.25, type: 'triangle', start: 0, duration: 0.12, gain: 0.22 });
    this.playTone({ freq: 880, type: 'triangle', start: 0.09, duration: 0.18, gain: 0.24 });
  }

  /** Real sword/weapon sounds sliced from YouTube Shorts — different clip every capture */
  playSwordCapture() {
    if (!this.settings.sfxEnabled) return;
    let idx = Math.floor(Math.random() * SWORD_KEYS.length);
    if (idx === this.lastSwordIdx) {
      idx = (idx + 1) % SWORD_KEYS.length;
    }
    this.lastSwordIdx = idx;
    this.playRealClip(SWORD_KEYS[idx], 0.95);
  }

  /** Real "Game Over" audio clip from https://youtu.be/s5B188EFlvE */
  playGameOver() {
    if (!this.settings.sfxEnabled) return;
    this.playRealClip('gameover', 1.0);
  }

  /** Real "Here we go again" clip (with "ah shit" removed) from https://youtu.be/KOaeDHeJ80I */
  playHereWeGoAgain() {
    if (!this.settings.sfxEnabled) return;
    this.playRealClip('here_we_go_again', 1.0);
  }

  playImBack() {
    this.playHereWeGoAgain();
  }

  /** Crowd cheer + celebratory fanfare on win */
  playWinCheer() {
    if (!this.settings.sfxEnabled) return;
    const notes = [
      { freq: 523.25, start: 0.0, dur: 0.14 },
      { freq: 659.25, start: 0.12, dur: 0.14 },
      { freq: 783.99, start: 0.24, dur: 0.16 },
      { freq: 1046.5, start: 0.38, dur: 0.55 },
    ];
    notes.forEach((n) => {
      this.playTone({ freq: n.freq, type: 'triangle', start: n.start, duration: n.dur, gain: 0.22 });
    });

    const ctx = this.ensureContext();
    if (ctx && this.noiseBuffer) {
      [
        { start: 0.05, dur: 1.5, freq: 950, q: 0.8, gain: 0.24 },
        { start: 0.15, dur: 1.6, freq: 1750, q: 1.1, gain: 0.18 },
        { start: 0.25, dur: 1.3, freq: 2700, q: 1.4, gain: 0.12 },
      ].forEach((layer) => {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(layer.freq, ctx.currentTime + layer.start);
        filter.Q.setValueAtTime(layer.q, ctx.currentTime + layer.start);

        const g = ctx.createGain();
        const t0 = ctx.currentTime + layer.start;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(layer.gain, t0 + 0.25);
        g.gain.setValueAtTime(layer.gain * 0.9, t0 + layer.dur * 0.55);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + layer.dur);

        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start(t0);
        src.stop(t0 + layer.dur + 0.05);
      });

      for (let i = 0; i < 14; i++) {
        this.playNoise({
          start: 0.15 + i * 0.09 + Math.random() * 0.04,
          duration: 0.055,
          gain: 0.11,
          filterType: 'bandpass',
          freq: 1400 + Math.random() * 1200,
          q: 1.8,
        });
      }
    }
  }

  playDraw() {
    if (!this.settings.sfxEnabled) return;
    this.playTone({ freq: 440, type: 'triangle', start: 0, duration: 0.18, gain: 0.2 });
    this.playTone({ freq: 440, type: 'triangle', start: 0.18, duration: 0.28, gain: 0.18 });
  }

  /** Real dice roll sound from YouTube Shorts */
  playDiceRoll() {
    if (!this.settings.sfxEnabled) return;
    this.playRealClip('dice_roll', 0.95);
  }

  /** Snappy neon hop step per Ludo cell */
  playLudoHop(stepNum = 0) {
    if (!this.settings.sfxEnabled) return;
    const base = 360 + Math.min(stepNum, 6) * 28;
    this.playTone({ freq: base, endFreq: base * 1.28, type: 'sine', duration: 0.065, gain: 0.18 });
    this.playNoise({ duration: 0.018, gain: 0.09, filterType: 'highpass', freq: 2400, q: 1.2 });
  }

  /** Electric zap + burst when capturing an opponent Ludo piece */
  playElectricCapture() {
    if (!this.settings.sfxEnabled) return;
    this.playTone({ freq: 920, endFreq: 180, type: 'sawtooth', start: 0, duration: 0.22, gain: 0.24, filterFreq: 3200 });
    this.playTone({ freq: 1480, endFreq: 420, type: 'square', start: 0.03, duration: 0.18, gain: 0.12, filterFreq: 3800 });
    this.playNoise({ start: 0, duration: 0.24, gain: 0.28, filterType: 'bandpass', freq: 2800, endFreq: 900, q: 2.4 });
    this.playTone({ freq: 140, endFreq: 45, type: 'sine', start: 0.02, duration: 0.22, gain: 0.34 });
  }

  /** Chime when a Ludo token reaches the center home */
  playGoalReached() {
    if (!this.settings.sfxEnabled) return;
    this.playTone({ freq: 587.33, type: 'triangle', start: 0, duration: 0.12, gain: 0.22 });
    this.playTone({ freq: 783.99, type: 'triangle', start: 0.08, duration: 0.14, gain: 0.22 });
    this.playTone({ freq: 1174.66, type: 'sine', start: 0.16, duration: 0.26, gain: 0.24 });
  }

  startLudoMusic() {
    youtubeBgm.stop();
    this.musicMode = 'ludo';
    this.currentTrackTitle = 'Neon Space Ambient';
    if (!this.settings.musicEnabled) {
      this.musicPlaying = false;
      this.notify();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) {
      this.notify();
      return;
    }
    this.stopLudoAmbient();
    this.ludoAmbientGain = ctx.createGain();
    this.ludoAmbientGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.ludoAmbientGain.gain.linearRampToValueAtTime(this.settings.musicVolume * 0.14 * 0.75, ctx.currentTime + 1.2);
    this.ludoAmbientGain.connect(ctx.destination);

    // Gentle dark-space drone chord (C3, G3, D4)
    const freqs = [130.81, 196.0, 293.66];
    this.ludoAmbientOscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480 + idx * 140, ctx.currentTime);
      osc.connect(filter);
      filter.connect(this.ludoAmbientGain);
      osc.start();
      return osc;
    });

    this.musicPlaying = true;
    this.notify();
  }

  stopLudoAmbient() {
    if (this.ludoAmbientOscs) {
      this.ludoAmbientOscs.forEach((osc) => {
        try { osc.stop(); osc.disconnect(); } catch {}
      });
      this.ludoAmbientOscs = null;
    }
    if (this.ludoAmbientGain) {
      try { this.ludoAmbientGain.disconnect(); } catch {}
      this.ludoAmbientGain = null;
    }
  }

  startChessMusic() {
    this.stopLudoAmbient();
    this.preloadRealSfx();
    youtubeBgm.startChess();
  }

  startRebellionMusic() {
    this.startChessMusic();
  }

  nextChessTrack() {
    youtubeBgm.crossfadeToNextChess();
  }

  startTicTacToeMusic() {
    this.stopLudoAmbient();
    this.preloadRealSfx();
    youtubeBgm.startTicTacToe();
  }

  stopMusic() {
    this.stopLudoAmbient();
    this.musicMode = null;
    this.currentTrackTitle = null;
    this.musicPlaying = false;
    youtubeBgm.stop();
    this.notify();
  }
}

export const soundEngine = new SoundEngine();
export default soundEngine;
