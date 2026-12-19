/**
 * Real YouTube BGM Controller (Zero local music file bloat)
 * Uses official YouTube IFrame Player API with dual slots for smooth fade-out / fade-in transitions.
 */

export const CHESS_YOUTUBE_TRACKS = [
  { id: 'TZE9gVF1QbA', title: 'Game of Thrones — Main Title' },
  { id: 'MvEKGxyJ9Vg', title: 'House of the Dragon — Theme' },
  { id: 'rYelEUVQ50g', title: 'Westworld — Main Title' },
  { id: 'p_ygvX0xarw', title: 'Pacific Rim — Main Theme' },
  { id: 'LlgWqcHXD8w', title: 'Succession — Main Title' },
  { id: 'EIEqXWHPf88', title: 'The Crown — Main Title' },
  { id: 'QJHPlKPOc78', title: 'Light of the Seven' },
  { id: 'JuSsvM8B4Jc', title: 'Interstellar — Cornfield Chase' },
];

export const TICTACTOE_YOUTUBE_TRACK = {
  id: '-RcPZdihrp4',
  title: 'Stranger Things — Main Theme',
};

function shuffleIndices(count, avoidFirst = -1) {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (count > 1 && arr[0] === avoidFirst) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

const MAX_TRACK_SECONDS = 90; // 1.5 minutes max per BGM play
const BGM_VOLUME_SCALE = 0.75; // 3/4 of previous music volume

class YouTubeBgmManager {
  constructor() {
    this.apiPromise = null;
    this.players = [null, null];
    this.readyFlags = [false, false];
    this.fadeTimers = [null, null];
    this.monitorTimer = null;

    this.activeSlot = 0;
    this.mode = null; // 'chess' | 'tictactoe' | null
    this.enabled = true;
    this.volume = 0.5; // Default 50%
    this.playing = false;
    this.isTransitioning = false;
    this.currentTrack = null;

    this.chessQueue = [];
    this.lastChessIdx = -1;
    this.onStateChange = null;
  }

  setListener(fn) {
    this.onStateChange = fn;
  }

  emit() {
    this.onStateChange?.({
      mode: this.mode,
      playing: this.playing,
      currentTrackTitle: this.currentTrack?.title || null,
    });
  }

  ensureContainer() {
    if (typeof document === 'undefined') return null;
    let host = document.getElementById('arcade-yt-bgm-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'arcade-yt-bgm-host';
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText =
        'position:fixed;left:-9999px;top:-9999px;width:240px;height:135px;opacity:0.001;pointer-events:none;overflow:hidden;';
      const s0 = document.createElement('div');
      s0.id = 'arcade-yt-slot-0';
      const s1 = document.createElement('div');
      s1.id = 'arcade-yt-slot-1';
      host.appendChild(s0);
      host.appendChild(s1);
      document.body.appendChild(host);
    }
    return host;
  }

  loadApi() {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return Promise.resolve(null);
    }
    if (window.YT && window.YT.Player) {
      return Promise.resolve(window.YT);
    }
    if (this.apiPromise) return this.apiPromise;

    this.apiPromise = new Promise((resolve) => {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === 'function') {
          try { prevReady(); } catch {}
        }
        resolve(window.YT);
      };

      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        tag.onerror = () => resolve(null);
        document.head.appendChild(tag);
      }
    });

    return this.apiPromise;
  }

  async ensurePlayers() {
    const YT = await this.loadApi();
    if (!YT || !YT.Player) return false;
    this.ensureContainer();

    const makeSlot = (slot) =>
      new Promise((resolve) => {
        if (this.players[slot] && this.readyFlags[slot]) {
          resolve(this.players[slot]);
          return;
        }
        if (this.players[slot]) {
          resolve(this.players[slot]);
          return;
        }
        this.players[slot] = new YT.Player(`arcade-yt-slot-${slot}`, {
          width: '200',
          height: '120',
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              this.readyFlags[slot] = true;
              try {
                this.players[slot].setVolume(0);
              } catch {}
              resolve(this.players[slot]);
            },
            onStateChange: (event) => {
              if (slot !== this.activeSlot) return;
              if (event.data === YT.PlayerState.PLAYING) {
                this.playing = true;
                this.emit();
              } else if (event.data === YT.PlayerState.ENDED) {
                this.handleTrackEnded();
              }
            },
            onError: () => {
              if (slot === this.activeSlot && this.enabled && this.mode === 'chess') {
                this.crossfadeToNextChess();
              }
            },
          },
        });
      });

    await Promise.all([makeSlot(0), makeSlot(1)]);
    return true;
  }

  targetVolPercent() {
    return this.enabled ? Math.round(this.volume * 100 * BGM_VOLUME_SCALE) : 0;
  }

  clearFade(slot) {
    if (this.fadeTimers[slot]) {
      clearInterval(this.fadeTimers[slot]);
      this.fadeTimers[slot] = null;
    }
  }

  fadeSlot(slot, fromVol, toVol, durationMs = 2000, onDone = null) {
    this.clearFade(slot);
    const player = this.players[slot];
    if (!player || !this.readyFlags[slot]) {
      onDone?.();
      return;
    }

    const steps = Math.max(1, Math.round(durationMs / 60));
    let step = 0;

    try {
      player.setVolume(Math.max(0, Math.min(100, Math.round(fromVol))));
    } catch {}

    this.fadeTimers[slot] = setInterval(() => {
      step += 1;
      const ratio = Math.min(1, step / steps);
      const val = fromVol + (toVol - fromVol) * ratio;
      try {
        player.setVolume(Math.max(0, Math.min(100, Math.round(val))));
      } catch {}

      if (ratio >= 1) {
        this.clearFade(slot);
        onDone?.();
      }
    }, 60);
  }

  pickNextChessTrack() {
    if (this.chessQueue.length === 0) {
      this.chessQueue = shuffleIndices(CHESS_YOUTUBE_TRACKS.length, this.lastChessIdx);
    }
    const idx = this.chessQueue.shift();
    this.lastChessIdx = idx;
    return CHESS_YOUTUBE_TRACKS[idx];
  }

  startMonitor() {
    if (this.monitorTimer) clearInterval(this.monitorTimer);
    this.monitorTimer = setInterval(() => {
      if (!this.enabled || !this.mode || this.isTransitioning) return;
      const player = this.players[this.activeSlot];
      if (!player || !this.readyFlags[this.activeSlot]) return;

      try {
        const dur = player.getDuration?.() || 0;
        const cur = player.getCurrentTime?.() || 0;
        const effectiveCap = dur > 8 ? Math.min(dur, MAX_TRACK_SECONDS) : MAX_TRACK_SECONDS;
        if (cur >= effectiveCap - 3.0) {
          if (this.mode === 'chess') {
            this.crossfadeToNextChess();
          } else if (this.mode === 'tictactoe') {
            this.crossfadeLoopTicTacToe();
          }
        }
      } catch {}
    }, 450);
  }

  stopMonitor() {
    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
      this.monitorTimer = null;
    }
  }

  handleTrackEnded() {
    if (!this.enabled || !this.mode || this.isTransitioning) return;
    if (this.mode === 'chess') {
      this.crossfadeToNextChess();
    } else if (this.mode === 'tictactoe') {
      this.crossfadeLoopTicTacToe();
    }
  }

  playInSlot(slot, track, fadeInMs = 1800) {
    const player = this.players[slot];
    if (!player || !this.readyFlags[slot]) return;
    try {
      player.unMute?.();
      player.setVolume(0);
      player.loadVideoById({
        videoId: track.id,
        startSeconds: 0,
        endSeconds: MAX_TRACK_SECONDS,
      });
      player.playVideo?.();
      this.fadeSlot(slot, 0, this.targetVolPercent(), fadeInMs);
    } catch {}
  }

  crossfadeToNextChess() {
    if (this.isTransitioning || this.mode !== 'chess' || !this.enabled) return;
    this.isTransitioning = true;

    const oldSlot = this.activeSlot;
    const newSlot = oldSlot === 0 ? 1 : 0;
    const nextTrack = this.pickNextChessTrack();

    this.activeSlot = newSlot;
    this.currentTrack = nextTrack;
    this.emit();

    const oldVol = (() => {
      try { return this.players[oldSlot]?.getVolume?.() ?? this.targetVolPercent(); } catch { return this.targetVolPercent(); }
    })();

    // Fade out old track smoothly while fading in next random track
    this.fadeSlot(oldSlot, oldVol, 0, 2200, () => {
      try { this.players[oldSlot]?.stopVideo?.(); } catch {}
    });

    this.playInSlot(newSlot, nextTrack, 2200);
    setTimeout(() => {
      this.isTransitioning = false;
    }, 2400);
  }

  crossfadeLoopTicTacToe() {
    if (this.isTransitioning || this.mode !== 'tictactoe' || !this.enabled) return;
    this.isTransitioning = true;

    const oldSlot = this.activeSlot;
    const newSlot = oldSlot === 0 ? 1 : 0;
    this.activeSlot = newSlot;
    this.currentTrack = TICTACTOE_YOUTUBE_TRACK;

    const oldVol = (() => {
      try { return this.players[oldSlot]?.getVolume?.() ?? this.targetVolPercent(); } catch { return this.targetVolPercent(); }
    })();

    this.fadeSlot(oldSlot, oldVol, 0, 1800, () => {
      try { this.players[oldSlot]?.stopVideo?.(); } catch {}
    });

    this.playInSlot(newSlot, TICTACTOE_YOUTUBE_TRACK, 1800);
    setTimeout(() => {
      this.isTransitioning = false;
    }, 2000);
  }

  async startChess() {
    const switching = this.mode !== 'chess';
    this.mode = 'chess';
    if (!this.enabled) {
      this.emit();
      return;
    }
    if (!switching && this.playing) return;

    const ok = await this.ensurePlayers();
    if (!ok || this.mode !== 'chess' || !this.enabled) return;

    const track = this.pickNextChessTrack();
    this.currentTrack = track;
    this.playing = true;
    this.emit();

    const other = this.activeSlot === 0 ? 1 : 0;
    try { this.players[other]?.stopVideo?.(); } catch {}
    this.playInSlot(this.activeSlot, track, 1600);
    this.startMonitor();
  }

  async startTicTacToe() {
    const switching = this.mode !== 'tictactoe';
    this.mode = 'tictactoe';
    if (!this.enabled) {
      this.emit();
      return;
    }
    if (!switching && this.playing) return;

    const ok = await this.ensurePlayers();
    if (!ok || this.mode !== 'tictactoe' || !this.enabled) return;

    this.currentTrack = TICTACTOE_YOUTUBE_TRACK;
    this.playing = true;
    this.emit();

    const other = this.activeSlot === 0 ? 1 : 0;
    try { this.players[other]?.stopVideo?.(); } catch {}
    this.playInSlot(this.activeSlot, TICTACTOE_YOUTUBE_TRACK, 1400);
    this.startMonitor();
  }

  ensurePlayingAfterGesture() {
    if (!this.enabled || !this.mode) return;
    const player = this.players[this.activeSlot];
    if (!player || !this.readyFlags[this.activeSlot]) return;
    try {
      const state = player.getPlayerState?.();
      // If unstarted (-1), cued (5), or paused (2), nudge play after user interaction
      if (state === -1 || state === 2 || state === 5) {
        player.unMute?.();
        player.setVolume(this.targetVolPercent());
        player.playVideo?.();
      }
    } catch {}
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.pauseBoth();
    } else if (this.mode === 'chess') {
      this.startChess();
    } else if (this.mode === 'tictactoe') {
      this.startTicTacToe();
    }
    this.emit();
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol)));
    if (this.enabled && !this.isTransitioning) {
      const player = this.players[this.activeSlot];
      if (player && this.readyFlags[this.activeSlot]) {
        try {
          player.setVolume(this.targetVolPercent());
        } catch {}
      }
    }
  }

  pauseBoth() {
    this.stopMonitor();
    this.clearFade(0);
    this.clearFade(1);
    this.isTransitioning = false;
    this.playing = false;
    this.players.forEach((p, i) => {
      if (p && this.readyFlags[i]) {
        try {
          p.setVolume(0);
          p.pauseVideo?.();
        } catch {}
      }
    });
  }

  stop() {
    this.mode = null;
    this.currentTrack = null;
    this.stopMonitor();
    this.clearFade(0);
    this.clearFade(1);
    this.isTransitioning = false;
    this.playing = false;
    this.players.forEach((p, i) => {
      if (p && this.readyFlags[i]) {
        try {
          p.setVolume(0);
          p.stopVideo?.();
        } catch {}
      }
    });
    this.emit();
  }
}

export const youtubeBgm = new YouTubeBgmManager();
export default youtubeBgm;
