import { useEffect, useState } from 'react';
import soundEngine from '../../utils/soundEngine';

export default function AudioBar({ onHomeClick, currentGame, showHomeButton = false }) {
  const [audio, setAudio] = useState(() => soundEngine.getState());

  useEffect(() => {
    return soundEngine.subscribe(setAudio);
  }, []);

  const bgmPercent = Math.round((audio.musicVolume ?? 0.5) * 100);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#080b14]/80 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onHomeClick?.();
          }}
          className="flex items-center gap-2.5 text-left group focus:outline-none min-w-0"
          title={showHomeButton ? 'Return to BrainStroms' : 'BrainStroms'}
        >
          <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-sm shadow-lg shadow-cyan-500/25 group-hover:scale-105 transition-transform flex-shrink-0">
            🎮
          </span>
          <span className="font-bold tracking-tight text-white text-base sm:text-lg whitespace-nowrap">
            BrainStroms
          </span>
          {currentGame && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/10 text-cyan-300 border border-cyan-400/20 whitespace-nowrap">
              {currentGame === 'chess'
                ? '♔ Monochrome Chess'
                : currentGame === 'ludo'
                  ? '🎲 Neon Ludo'
                  : '❌ Tic Tac Toe'}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {audio.musicMode && audio.currentTrackTitle && (
            <div className="hidden lg:inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-500/15 text-cyan-200 border border-cyan-400/25 max-w-[260px]">
              <span
                className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                  audio.musicEnabled && audio.musicPlaying ? 'bg-cyan-400 animate-ping' : 'bg-slate-500'
                }`}
              />
              <span className="truncate">{audio.currentTrackTitle}</span>
              {audio.musicMode === 'chess' && audio.musicEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    soundEngine.nextChessTrack();
                  }}
                  className="text-[11px] px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white flex-shrink-0"
                  title="Fade to next random track"
                  aria-label="Next Chess BGM track"
                >
                  Next ⏭
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.ensureContext();
              soundEngine.setSfxEnabled(!audio.sfxEnabled);
              if (!audio.sfxEnabled) {
                setTimeout(() => soundEngine.playClick(), 20);
              }
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all whitespace-nowrap ${
              audio.sfxEnabled
                ? 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
            }`}
            aria-label={audio.sfxEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
          >
            {audio.sfxEnabled ? '🔊 SFX On' : '🔇 SFX Off'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.ensureContext();
              soundEngine.setMusicEnabled(!audio.musicEnabled);
              soundEngine.playClick();
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all whitespace-nowrap ${
              audio.musicEnabled
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35 hover:bg-cyan-500/30'
                : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
            }`}
            aria-label={audio.musicEnabled ? 'Mute music' : 'Enable music'}
          >
            {audio.musicEnabled ? '🎵 BGM On' : '🎵 BGM Off'}
          </button>

          <div className="hidden sm:flex items-center gap-1.5 pl-1">
            <span className="text-[11px] font-mono text-slate-400 w-8 text-right">{bgmPercent}%</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={audio.musicVolume ?? 0.5}
              onChange={(e) => soundEngine.setVolume(parseFloat(e.target.value))}
              className="w-16 accent-cyan-400 cursor-pointer"
              aria-label="BGM volume"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
