import { useState, useCallback, useEffect, useRef } from 'react';
import { useGameSession } from './hooks/useSessionStorage';
import { sendDataChannelMessage, SIGNAL_TYPES } from './utils/multiplayer';
import soundEngine from './utils/soundEngine';
import LiveBackground from './components/ui/LiveBackground';
import AudioBar from './components/ui/AudioBar';
import TicTacToe from './components/games/TicTacToe';
import ChessGame from './components/games/Chess';
import LudoGame from './components/games/Ludo';
import MultiplayerLobby from './components/multiplayer/MultiplayerLobby';
import Card, { CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from './components/ui/Card';
import Button from './components/ui/Button';
import Badge from './components/ui/Badge';
import { ScoreDisplay, GameHistory } from './components/ui/ScoreDisplay';
import Modal from './components/ui/Modal';
import { BackIcon, ArrowRightIcon } from './components/ui/Icons';

const GameIcon = ({ game }) => (game === 'tictactoe' ? '❌⭕' : game === 'chess' ? '♔♚' : '🎲');

const LUDO_BOARD_OPTIONS = [
  { count: 2, title: '2 Players', board: 'Neon Stadium', desc: 'Fast 1v1 dual-lane oval arena + manual color picker', badge: 'Color Picker' },
  { count: 3, title: '3 Players', board: 'Tri-Star Y-Board', desc: '120° symmetrical 3-arm arena • auto rainbow colors', badge: 'Triangular' },
  { count: 4, title: '4 Players', board: 'Classic Cross', desc: 'Traditional 52-cell 4-arm cross • auto rainbow colors', badge: 'Classic' },
  { count: 5, title: '5 Players', board: 'Pentagon Star', desc: '72° symmetrical 5-arm star • auto rainbow colors', badge: 'Pentagonal' },
  { count: 6, title: '6 Players', board: 'Hexagonal Arena', desc: '60° symmetrical 6-arm hex • auto rainbow colors', badge: 'Hexagonal' },
];

function GameSelection({ onSelectGame, session }) {
  return (
    <div className="w-full max-w-6xl mx-auto">
      <header className="text-center mb-10 sm:mb-12 animate-in">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-cyan-500/15 border border-cyan-400/25 rounded-full text-cyan-300 text-sm font-medium mb-5">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span>Interactive Sound • Live Arena</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3">
          Choose Your Game
        </h1>
        <p className="text-slate-300 text-base sm:text-lg max-w-2xl mx-auto">
          Play against tactical AI, challenge friends locally, or connect online in real time.
        </p>
      </header>

      <div className="grid md:grid-cols-3 gap-6">
        <Card hover className="h-full flex flex-col" onClick={() => { soundEngine.playClick(); onSelectGame('tictactoe'); }}>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Tic Tac Toe</CardTitle>
              <Badge variant="primary">Classic</Badge>
            </div>
            <CardDescription>
              Fast 3×3 strategy with minimax AI, move SFX, cheers, and game-over audio.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-center">
            <div className="flex items-center justify-center my-4">
              <div className="grid grid-cols-3 gap-2 w-36 h-36 p-2.5 rounded-2xl bg-black/40 border border-white/10">
                {['X', '', 'O', '', 'X', '', 'O', '', 'X'].map((val, i) => (
                  <div
                    key={i}
                    className={`flex items-center justify-center text-2xl font-extrabold rounded-lg ${
                      val === 'X'
                        ? 'bg-[#FF2A6D]/15 border border-[#FF2A6D]/60 neon-x-glow shadow-[0_0_12px_rgba(255,42,109,0.4)]'
                        : val === 'O'
                          ? 'bg-[#00E5FF]/15 border border-[#00E5FF]/60 neon-o-glow shadow-[0_0_12px_rgba(0,229,255,0.4)]'
                          : 'bg-white/5 border border-white/5'
                    }`}
                  >
                    {val}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="primary" className="w-full" size="lg" silent>
              Play Tic Tac Toe
            </Button>
          </CardFooter>
        </Card>

        <Card hover className="h-full flex flex-col" onClick={() => { soundEngine.playClick(); onSelectGame('chess'); }}>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Monochrome Chess</CardTitle>
              <Badge variant="success">Black & White</Badge>
            </div>
            <CardDescription>
              Black & white board, neon-blue move dots, varied sword captures, pawn revivals, and 8 shuffled themes.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-center">
            <div className="flex items-center justify-center my-4">
              <div className="grid grid-cols-8 gap-0 w-36 h-36 relative rounded-lg overflow-hidden border border-white/30 shadow-xl">
                {Array(64).fill(0).map((_, i) => (
                  <div
                    key={i}
                    className={`${(Math.floor(i / 8) + i) % 2 === 0 ? 'bg-white' : 'bg-zinc-950'} aspect-square`}
                  />
                ))}
                <div className="absolute inset-0 grid grid-cols-8 gap-0 text-sm leading-none pointer-events-none">
                  <span className="col-start-1 row-start-1 flex items-center justify-center text-white drop-shadow-[0_0_2px_#000]">♜</span>
                  <span className="col-start-2 row-start-1 flex items-center justify-center text-white drop-shadow-[0_0_2px_#000]">♞</span>
                  <span className="col-start-3 row-start-1 flex items-center justify-center text-white drop-shadow-[0_0_2px_#000]">♝</span>
                  <span className="col-start-4 row-start-1 flex items-center justify-center text-white drop-shadow-[0_0_2px_#000]">♛</span>
                  <span className="col-start-5 row-start-1 flex items-center justify-center text-white drop-shadow-[0_0_2px_#000]">♚</span>
                  <span className="col-start-6 row-start-1 flex items-center justify-center text-white drop-shadow-[0_0_2px_#000]">♝</span>
                  <span className="col-start-7 row-start-1 flex items-center justify-center text-white drop-shadow-[0_0_2px_#000]">♞</span>
                  <span className="col-start-8 row-start-1 flex items-center justify-center text-white drop-shadow-[0_0_2px_#000]">♜</span>
                  <span className="col-start-5 row-start-5 flex items-center justify-center">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#00e5ff] shadow-[0_0_8px_#00e5ff]" />
                  </span>
                  <span className="col-start-5 row-start-6 flex items-center justify-center">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#00e5ff] shadow-[0_0_8px_#00e5ff]" />
                  </span>
                  <span className="col-start-5 row-start-7 flex items-center justify-center text-black drop-shadow-[0_0_2px_#fff]">♙</span>
                  <span className="col-start-5 row-start-8 flex items-center justify-center text-black drop-shadow-[0_0_2px_#fff]">♔</span>
                </div>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="monochrome" className="w-full" size="lg" silent>
              Play Chess
            </Button>
          </CardFooter>
        </Card>

        <Card hover className="h-full flex flex-col" onClick={() => { soundEngine.playClick(); onSelectGame('ludo'); }}>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Neon Ludo</CardTitle>
              <Badge variant="info">2–6 Players</Badge>
            </div>
            <CardDescription>
              Dynamic geometric boards (Stadium, Tri-Star, Cross, Pentagon, Hexagon) with 6 rainbow neon colors.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-center">
            <div className="flex items-center justify-center my-4">
              <svg viewBox="0 0 120 120" className="w-36 h-36 rounded-2xl bg-black/50 border border-white/15 p-2">
                <polygon
                  points="60,12 104,36 104,84 60,108 16,84 16,36"
                  fill="none"
                  stroke="#00D4FF"
                  strokeWidth="2.5"
                  strokeOpacity="0.65"
                />
                {[
                  { x: 60, y: 18, c: '#FF2A6D' },
                  { x: 98, y: 40, c: '#FF8C00' },
                  { x: 98, y: 80, c: '#FFE600' },
                  { x: 60, y: 102, c: '#05FFA1' },
                  { x: 22, y: 80, c: '#00D4FF' },
                  { x: 22, y: 40, c: '#B026FF' },
                ].map((pt, idx) => (
                  <g key={idx}>
                    <line x1={pt.x} y1={pt.y} x2="60" y2="60" stroke={pt.c} strokeWidth="2" strokeOpacity="0.55" />
                    <circle cx={pt.x} cy={pt.y} r="7" fill={pt.c} />
                  </g>
                ))}
                <circle cx="60" cy="60" r="11" fill="#06080f" stroke="#ffffff" strokeWidth="2" />
                <text x="60" y="64" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold">★</text>
              </svg>
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="primary" className="w-full" size="lg" silent>
              Play Ludo
            </Button>
          </CardFooter>
        </Card>
      </div>

      {(session.history.length > 0 || session.scores.tictactoe.player1 > 0 || session.scores.chess.white > 0 || (session.scores.ludo?.matches ?? 0) > 0) && (
        <div className="mt-10 animate-in">
          <h2 className="text-xl font-bold text-white mb-4 text-center">Session Stats</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Tic Tac Toe</CardTitle>
              </CardHeader>
              <CardContent>
                <ScoreDisplay scores={session.scores.tictactoe} game="tictactoe" compact />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Chess</CardTitle>
              </CardHeader>
              <CardContent>
                <ScoreDisplay scores={session.scores.chess} game="chess" compact />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Neon Ludo</CardTitle>
              </CardHeader>
              <CardContent>
                <ScoreDisplay scores={session.scores.ludo || { wins: 0, losses: 0, matches: 0 }} game="ludo" compact />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function GameScreen({
  game,
  mode,
  difficulty,
  ludoPlayerCount,
  session,
  setCurrentGame,
  updateScores,
  recordMove,
  finishMatch,
  setMultiplayerRoom,
  resetScores,
  clearHistory,
  onBackToMenu,
}) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showClearHistoryConfirm, setShowClearHistoryConfirm] = useState(false);
  const [showNewMatchConfirm, setShowNewMatchConfirm] = useState(false);
  const [matchKey, setMatchKey] = useState(0);

  // Multiplayer runtime state
  const [mpActive, setMpActive] = useState(false);
  const [mpHost, setMpHost] = useState(true);
  const [mpMeta, setMpMeta] = useState(null);
  const [remoteMove, setRemoteMove] = useState(null);
  const dataChannelRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const transportRef = useRef(null);

  useEffect(() => {
    return () => {
      if (transportRef.current) {
        try { transportRef.current.close(); } catch {}
      }
      if (dataChannelRef.current) {
        try { dataChannelRef.current.close(); } catch {}
      }
      if (peerConnectionRef.current) {
        try { peerConnectionRef.current.close(); } catch {}
      }
    };
  }, []);

  const handleGameEnd = useCallback((result) => {
    finishMatch(result);
  }, [finishMatch]);

  const handleMoveRecord = useCallback((move) => {
    recordMove(move);
  }, [recordMove]);

  const handleNewMatch = useCallback(() => {
    setCurrentGame(game, mode, difficulty);
    setMatchKey((k) => k + 1);
  }, [game, mode, difficulty, setCurrentGame]);

  const handleResetScores = useCallback(() => {
    resetScores(game);
    setShowResetConfirm(false);
  }, [resetScores, game]);

  const handleClearHistory = useCallback(() => {
    clearHistory();
    setShowClearHistoryConfirm(false);
  }, [clearHistory]);

  const handleConfirmNewMatch = useCallback(() => {
    handleNewMatch();
    setShowNewMatchConfirm(false);
  }, [handleNewMatch]);

  const handleStartMultiplayer = useCallback((roomCode, isHostRole, peerId, channel, pc, meta = {}) => {
    dataChannelRef.current = channel;
    peerConnectionRef.current = pc || null;
    transportRef.current = meta.transport || null;
    setMpHost(isHostRole);
    setMpMeta(meta);

    if (channel && game !== 'ludo') {
      channel.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === SIGNAL_TYPES.MOVE) {
            setRemoteMove(data.payload?.move);
          } else if (data.type === SIGNAL_TYPES.REMATCH) {
            setRemoteMove(null);
            setMatchKey((k) => k + 1);
          }
        } catch (err) {
          console.error('Multiplayer message parse error:', err);
        }
      };
    }

    setMultiplayerRoom(roomCode, isHostRole, peerId);
    setMpActive(true);
  }, [game, setMultiplayerRoom]);

  const sendMultiplayerMove = useCallback((move) => {
    if (dataChannelRef.current) {
      sendDataChannelMessage(dataChannelRef.current, SIGNAL_TYPES.MOVE, { move });
    }
  }, []);

  if (mode === 'multiplayer' && !mpActive) {
    return (
      <div className="w-full max-w-4xl mx-auto py-4">
        <MultiplayerLobby
          game={game}
          maxPlayers={game === 'ludo' ? ludoPlayerCount : 2}
          difficulty={difficulty}
          onStartGame={handleStartMultiplayer}
          onBack={onBackToMenu}
        />
      </div>
    );
  }

  const displayScores = game === 'tictactoe'
    ? mode === 'ai'
      ? { player1: session.scores.tictactoe.player1, ai: session.scores.tictactoe.ai, draws: session.scores.tictactoe.draws }
      : { player1: session.scores.tictactoe.player1, player2: session.scores.tictactoe.player2, draws: session.scores.tictactoe.draws }
    : game === 'chess'
      ? { white: session.scores.chess.white, black: session.scores.chess.black, draws: session.scores.chess.draws }
      : (session.scores.ludo || { wins: 0, losses: 0, matches: 0 });

  const effectiveLudoPlayers = mode === 'multiplayer' && mpMeta?.targetPlayers
    ? mpMeta.targetPlayers
    : ludoPlayerCount;

  return (
    <div className="w-full max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6 gap-3">
        <Button
          variant="ghost"
          onClick={onBackToMenu}
          leftIcon={<BackIcon />}
          aria-label="Back to BrainStroms"
        >
          Back to BrainStroms
        </Button>
        <h1 className="text-xl sm:text-2xl font-bold text-white text-center">
          {game === 'tictactoe' ? 'Tic Tac Toe' : game === 'chess' ? 'Monochrome Chess' : 'Ludo Arena'}
        </h1>
        <div className="flex items-center gap-2">
          <Badge variant={mode === 'ai' ? 'primary' : mode === 'local' ? 'success' : 'info'} size="sm">
            {mode === 'ai' ? 'VS AI' : mode === 'local' ? 'Local' : 'Online'}
          </Badge>
          {mode === 'ai' && <Badge variant="outline" size="sm">{difficulty}</Badge>}
        </div>
      </div>

      {game === 'tictactoe' && (
        <TicTacToe
          key={`ttt-${mode}-${difficulty}-${matchKey}`}
          mode={mode}
          difficulty={difficulty}
          onGameEnd={handleGameEnd}
          onMoveRecord={handleMoveRecord}
          onNewMatch={() => setCurrentGame(game, mode, difficulty)}
          isMultiplayer={mode === 'multiplayer'}
          isHost={mode === 'multiplayer' ? mpHost : true}
          sendMove={sendMultiplayerMove}
          remoteMove={remoteMove}
          scores={displayScores}
          updateScores={updateScores}
        />
      )}

      {game === 'chess' && (
        <ChessGame
          key={`chess-${mode}-${difficulty}-${matchKey}`}
          mode={mode}
          difficulty={difficulty}
          onGameEnd={handleGameEnd}
          onMoveRecord={handleMoveRecord}
          onNewMatch={() => setCurrentGame(game, mode, difficulty)}
          isMultiplayer={mode === 'multiplayer'}
          isHost={mode === 'multiplayer' ? mpHost : true}
          sendMove={sendMultiplayerMove}
          remoteMove={remoteMove}
          scores={displayScores}
          updateScores={updateScores}
        />
      )}

      {game === 'ludo' && (
        <LudoGame
          key={`ludo-${mode}-${difficulty}-${effectiveLudoPlayers}-${matchKey}`}
          mode={mode}
          difficulty={difficulty}
          playerCount={effectiveLudoPlayers}
          onGameEnd={handleGameEnd}
          onMoveRecord={handleMoveRecord}
          onNewMatch={() => setCurrentGame(game, mode, difficulty)}
          isMultiplayer={mode === 'multiplayer'}
          isHost={mode === 'multiplayer' ? mpHost : true}
          transport={mpMeta?.transport || null}
          roster={mpMeta?.roster || null}
          fillWithAI={Boolean(mpMeta?.fillWithAI)}
          startPayload={mpMeta?.startPayload || null}
          scores={displayScores}
          updateScores={updateScores}
        />
      )}

      <div className="mt-8 grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Match Scores</CardTitle>
            </CardHeader>
            <CardContent>
              <ScoreDisplay scores={displayScores} game={game} />
            </CardContent>
            <CardFooter>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowNewMatchConfirm(true)}>
                  New Match
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowResetConfirm(true)}>
                  Reset Scores
                </Button>
              </div>
            </CardFooter>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle>Game History</CardTitle>
            </CardHeader>
            <CardContent>
              <GameHistory history={session.history} game={game} />
            </CardContent>
            <CardFooter>
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => setShowClearHistoryConfirm(true)}
                disabled={session.history.filter((h) => h.game === game).length === 0}
              >
                Clear History
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>

      <Modal
        isOpen={showNewMatchConfirm}
        onClose={() => setShowNewMatchConfirm(false)}
        title="New Match?"
        description="Start a fresh match? Current board state will reset."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowNewMatchConfirm(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleConfirmNewMatch}>New Match</Button>
          </>
        }
      />

      <Modal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        title="Reset Scores?"
        description="This will reset all scores for this game. This cannot be undone."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowResetConfirm(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleResetScores}>Reset Scores</Button>
          </>
        }
      />

      <Modal
        isOpen={showClearHistoryConfirm}
        onClose={() => setShowClearHistoryConfirm(false)}
        title="Clear History?"
        description="This will permanently delete all game history. This cannot be undone."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowClearHistoryConfirm(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleClearHistory}>Clear History</Button>
          </>
        }
      />
    </div>
  );
}

function ModeSelection({ game, onSelectMode, onBack }) {
  return (
    <div className="w-full max-w-2xl mx-auto animate-in">
      <div className="mb-6">
        <Button variant="ghost" onClick={onBack} leftIcon={<BackIcon />} aria-label="Back to game selection">
          Back
        </Button>
      </div>
      <div className="text-center mb-8">
        <div className="text-5xl mb-3">{GameIcon({ game })}</div>
        <h1 className="text-3xl font-bold text-white mb-2">
          {game === 'tictactoe' ? 'Tic Tac Toe' : game === 'chess' ? 'Monochrome Chess' : 'Neon Ludo'}
        </h1>
        <p className="text-slate-400">Choose how you want to play</p>
      </div>

      <div className="space-y-4">
        <button
          type="button"
          onClick={() => { soundEngine.playClick(); onSelectMode('ai'); }}
          className="w-full text-left p-5 bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-white/10 hover:border-cyan-400/40 hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-2xl">🤖</div>
            <div className="text-left flex-1">
              <h3 className="text-lg font-semibold text-white">VS Computer</h3>
              <p className="text-slate-400 text-sm">
                {game === 'ludo'
                  ? 'Play solo against 1 to 5 smart tactical AI bots'
                  : 'Challenge tactical AI with 3 difficulty levels'}
              </p>
            </div>
            <ArrowRightIcon />
          </div>
        </button>

        <button
          type="button"
          onClick={() => { soundEngine.playClick(); onSelectMode('local'); }}
          className="w-full text-left p-5 bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-white/10 hover:border-emerald-400/40 hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-2xl">👥</div>
            <div className="text-left flex-1">
              <h3 className="text-lg font-semibold text-white">Local Multiplayer</h3>
              <p className="text-slate-400 text-sm">
                {game === 'ludo'
                  ? 'Pass and play on the same device for 2 to 6 players'
                  : 'Pass and play together on the same device'}
              </p>
            </div>
            <ArrowRightIcon />
          </div>
        </button>

        <button
          type="button"
          onClick={() => { soundEngine.playClick(); onSelectMode('multiplayer'); }}
          className="w-full text-left p-5 bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-white/10 hover:border-indigo-400/40 hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-400/25 flex items-center justify-center text-2xl">🌐</div>
            <div className="text-left flex-1">
              <h3 className="text-lg font-semibold text-white">Online Multiplayer</h3>
              <p className="text-slate-400 text-sm">
                {game === 'ludo'
                  ? 'Real-time room-based play for 2 to 6 players'
                  : 'Play across tabs via room code or shareable link'}
              </p>
            </div>
            <ArrowRightIcon />
          </div>
        </button>
      </div>
    </div>
  );
}

function PlayerCountSelection({ mode, onSelectCount, onBack }) {
  return (
    <div className="w-full max-w-2xl mx-auto animate-in">
      <div className="mb-6">
        <Button variant="ghost" onClick={onBack} leftIcon={<BackIcon />} aria-label="Back to mode selection">
          Back
        </Button>
      </div>
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Select Player Count</h1>
        <p className="text-slate-400">
          {mode === 'ai'
            ? 'You + 1 to 5 AI opponents — each player count builds a unique board'
            : 'Each player count unlocks a custom geometric Ludo board & pathway'}
        </p>
      </div>

      <div className="space-y-3">
        {LUDO_BOARD_OPTIONS.map((opt) => (
          <button
            key={opt.count}
            type="button"
            onClick={() => { soundEngine.playClick(); onSelectCount(opt.count); }}
            className="w-full text-left p-4 sm:p-5 bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-white/10 hover:border-cyan-400/45 hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-xl font-extrabold text-cyan-300">
                {opt.count}P
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    {opt.title} — {opt.board}
                  </h3>
                  <Badge variant={opt.count === 2 && mode !== 'multiplayer' ? 'primary' : 'outline'} size="sm">
                    {opt.count === 2 && mode === 'multiplayer' ? 'Auto Colors' : opt.badge}
                  </Badge>
                </div>
                <p className="text-slate-400 text-sm mt-0.5">{opt.desc}</p>
              </div>
              <ArrowRightIcon />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function DifficultySelection({ onSelectDifficulty }) {
  const levels = [
    { id: 'easy', emoji: '😊', desc: 'Casual play, great for warming up', accent: 'bg-emerald-500/15 border-emerald-400/25' },
    { id: 'medium', emoji: '🤔', desc: 'Balanced tactics with smart surprises', accent: 'bg-amber-500/15 border-amber-400/25' },
    { id: 'hard', emoji: '😤', desc: 'Sharp tactical evaluation — brings the heat', accent: 'bg-rose-500/15 border-rose-400/25' },
  ];

  return (
    <div className="w-full max-w-2xl mx-auto animate-in">
      <div className="mb-6">
        <Button variant="ghost" onClick={() => onSelectDifficulty('back')} leftIcon={<BackIcon />} aria-label="Back to previous step">
          Back
        </Button>
      </div>
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Select Difficulty</h1>
        <p className="text-slate-400">Choose your AI opponent level</p>
      </div>

      <div className="space-y-4">
        {levels.map((diff) => (
          <button
            key={diff.id}
            type="button"
            onClick={() => { soundEngine.playClick(); onSelectDifficulty(diff.id); }}
            className="w-full text-left p-5 bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-white/10 hover:border-cyan-400/40 hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center text-2xl ${diff.accent}`}>
                {diff.emoji}
              </div>
              <div className="text-left flex-1">
                <h3 className="text-lg font-semibold text-white capitalize">{diff.id}</h3>
                <p className="text-slate-400 text-sm">{diff.desc}</p>
              </div>
              <ArrowRightIcon />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const {
    session,
    setCurrentGame,
    clearCurrentGame,
    updateScores,
    recordMove,
    finishMatch,
    setMultiplayerRoom,
    clearMultiplayer,
    resetScores,
    clearHistory,
  } = useGameSession();

  const [currentView, setCurrentView] = useState('menu');
  const [selectedGame, setSelectedGame] = useState(null);
  const [selectedMode, setSelectedMode] = useState(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState('medium');
  const [ludoPlayerCount, setLudoPlayerCount] = useState(4);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomCode = params.get('room');
    const game = params.get('game');
    const playersParam = parseInt(params.get('players'), 10);

    if (roomCode && game) {
      setSelectedGame(game);
      setSelectedMode('multiplayer');
      if (playersParam >= 2 && playersParam <= 6) {
        setLudoPlayerCount(playersParam);
      }
      setCurrentView('game');
    }
  }, []);

  const handleGameSelect = useCallback((game) => {
    setSelectedGame(game);
    clearCurrentGame();
    setCurrentView('mode');
  }, [clearCurrentGame]);

  const handleModeSelect = useCallback((mode) => {
    setSelectedMode(mode);
    if (selectedGame === 'ludo') {
      setCurrentView('playerCount');
      return;
    }
    if (mode === 'ai') {
      setCurrentView('difficulty');
    } else {
      setSelectedDifficulty('medium');
      setCurrentGame(selectedGame, mode, 'medium');
      setCurrentView('game');
    }
  }, [selectedGame, setCurrentGame]);

  const handlePlayerCountSelect = useCallback((count) => {
    setLudoPlayerCount(count);
    if (selectedMode === 'ai') {
      setCurrentView('difficulty');
    } else {
      setSelectedDifficulty('medium');
      setCurrentGame('ludo', selectedMode, 'medium');
      setCurrentView('game');
    }
  }, [selectedMode, setCurrentGame]);

  const handleDifficultySelect = useCallback((difficulty) => {
    if (difficulty === 'back') {
      setCurrentView(selectedGame === 'ludo' ? 'playerCount' : 'mode');
    } else {
      setSelectedDifficulty(difficulty);
      setCurrentGame(selectedGame, 'ai', difficulty);
      setCurrentView('game');
    }
  }, [selectedGame, setCurrentGame]);

  const handleBackToMenu = useCallback(() => {
    soundEngine.stopMusic();
    clearCurrentGame();
    clearMultiplayer();
    setCurrentView('menu');
    setSelectedGame(null);
    setSelectedMode(null);
    window.history.replaceState({}, document.title, window.location.pathname);
  }, [clearCurrentGame, clearMultiplayer]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentView]);

  const backgroundTheme = currentView === 'game' && selectedGame === 'chess' ? 'chess' : 'arcade';

  return (
    <div className="min-h-screen relative flex flex-col">
      <LiveBackground theme={backgroundTheme} />
      <AudioBar
        onHomeClick={handleBackToMenu}
        currentGame={currentView === 'game' ? selectedGame : null}
        showHomeButton={currentView !== 'menu'}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 sm:py-12 flex flex-col justify-center">
        {currentView === 'menu' && (
          <GameSelection onSelectGame={handleGameSelect} session={session} />
        )}

        {currentView === 'mode' && (
          <ModeSelection
            game={selectedGame}
            onSelectMode={handleModeSelect}
            onBack={handleBackToMenu}
          />
        )}

        {currentView === 'playerCount' && (
          <PlayerCountSelection
            mode={selectedMode}
            onSelectCount={handlePlayerCountSelect}
            onBack={() => setCurrentView('mode')}
          />
        )}

        {currentView === 'difficulty' && (
          <DifficultySelection onSelectDifficulty={handleDifficultySelect} />
        )}

        {currentView === 'game' && (
          <GameScreen
            game={selectedGame}
            mode={selectedMode}
            difficulty={selectedDifficulty}
            ludoPlayerCount={ludoPlayerCount}
            session={session}
            setCurrentGame={setCurrentGame}
            updateScores={updateScores}
            recordMove={recordMove}
            finishMatch={finishMatch}
            setMultiplayerRoom={setMultiplayerRoom}
            resetScores={resetScores}
            clearHistory={clearHistory}
            onBackToMenu={handleBackToMenu}
          />
        )}
      </main>
    </div>
  );
}
