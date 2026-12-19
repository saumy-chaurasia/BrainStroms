import { useState, useEffect, useCallback } from 'react';
import {
  createEmptyBoard,
  makeMove,
  getGameStatus,
  getBestMove,
  PLAYER_X,
  PLAYER_O,
} from '../../utils/tictactoe';
import soundEngine from '../../utils/soundEngine';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { MatchResult } from '../ui/ScoreDisplay';
import Modal from '../ui/Modal';
import { UndoIcon, RefreshIcon, PlusIcon } from '../ui/Icons';

export default function TicTacToe({
  mode = 'local',
  difficulty = 'medium',
  onGameEnd,
  onMoveRecord,
  onNewMatch,
  isMultiplayer = false,
  isHost = true,
  sendMove,
  remoteMove,
  scores: externalScores,
  updateScores: externalUpdateScores,
}) {
  const [board, setBoard] = useState(createEmptyBoard);
  const [currentPlayer, setCurrentPlayer] = useState(PLAYER_X);
  const [gameStatus, setGameStatus] = useState({ status: 'playing' });
  const [winningLine, setWinningLine] = useState(null);
  const [moveHistory, setMoveHistory] = useState([]);
  const [showResult, setShowResult] = useState(false);
  const [lastMove, setLastMove] = useState(null);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const [localScores, setLocalScores] = useState({ player1: 0, player2: 0, draws: 0, ai: 0 });

  const scores = externalScores || localScores;

  const isAITurn = mode === 'ai' && currentPlayer === PLAYER_O;
  const isRemoteTurn = isMultiplayer && ((isHost && currentPlayer === PLAYER_O) || (!isHost && currentPlayer === PLAYER_X));

  useEffect(() => {
    soundEngine.startTicTacToeMusic();
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  const player1Name = isMultiplayer ? (isHost ? 'You (X)' : 'Opponent (X)') : 'Player 1';
  const player2Name = mode === 'ai' ? 'Computer' : isMultiplayer ? (isHost ? 'Opponent (O)' : 'You (O)') : 'Player 2';

  const recordScore = useCallback((winnerKey) => {
    if (externalUpdateScores) {
      externalUpdateScores('tictactoe', (prev) => ({
        [winnerKey]: (prev?.[winnerKey] ?? 0) + 1,
      }));
    } else {
      setLocalScores((prev) => ({
        ...prev,
        [winnerKey]: (prev[winnerKey] ?? 0) + 1,
      }));
    }
  }, [externalUpdateScores]);

  const applyMove = useCallback((index, fromRemote = false) => {
    if (board[index] !== null || gameStatus.status !== 'playing') return;

    const newBoard = makeMove(board, index, currentPlayer);
    const status = getGameStatus(newBoard);

    setBoard(newBoard);
    setLastMove(index);
    setMoveHistory((prev) => [...prev, { player: currentPlayer, index, board: newBoard }]);
    onMoveRecord?.({ player: currentPlayer, index, timestamp: Date.now() });

    soundEngine.playMove();

    if (!fromRemote && isMultiplayer) {
      sendMove?.(index);
    }

    if (status.status === 'won') {
      setGameStatus(status);
      setWinningLine(status.line);
      setShowResult(true);
      const winner = status.winner === PLAYER_X ? 'player1' : (mode === 'ai' ? 'ai' : 'player2');
      recordScore(winner);
      onGameEnd?.(winner);

      const localSymbol = isHost ? PLAYER_X : PLAYER_O;
      setTimeout(() => {
        if (mode === 'ai') {
          if (status.winner === PLAYER_X) soundEngine.playWinCheer();
          else soundEngine.playGameOver();
        } else if (isMultiplayer) {
          if (status.winner === localSymbol) soundEngine.playWinCheer();
          else soundEngine.playGameOver();
        } else {
          soundEngine.playWinCheer();
        }
      }, 150);
    } else if (status.status === 'draw') {
      setGameStatus(status);
      setShowResult(true);
      recordScore('draws');
      onGameEnd?.('draw');
      setTimeout(() => soundEngine.playDraw(), 150);
    } else {
      setGameStatus(status);
      setCurrentPlayer((prev) => (prev === PLAYER_X ? PLAYER_O : PLAYER_X));
    }
  }, [board, currentPlayer, gameStatus.status, isHost, isMultiplayer, mode, onGameEnd, onMoveRecord, recordScore, sendMove]);

  const handleCellClick = useCallback((index) => {
    if (isAITurn || isRemoteTurn) return;
    applyMove(index, false);
  }, [applyMove, isAITurn, isRemoteTurn]);

  // AI move
  useEffect(() => {
    if (isAITurn && gameStatus.status === 'playing') {
      const timer = setTimeout(() => {
        const aiMove = getBestMove(board, PLAYER_O, difficulty);
        if (aiMove !== null) {
          applyMove(aiMove, false);
        }
      }, 420);
      return () => clearTimeout(timer);
    }
  }, [isAITurn, board, difficulty, gameStatus.status, applyMove]);

  // Remote move
  useEffect(() => {
    if (remoteMove !== null && remoteMove !== undefined && gameStatus.status === 'playing' && isRemoteTurn) {
      applyMove(remoteMove, true);
    }
  }, [remoteMove, gameStatus.status, isRemoteTurn, applyMove]);

  const handleRestart = useCallback(() => {
    setBoard(createEmptyBoard());
    setCurrentPlayer(PLAYER_X);
    setGameStatus({ status: 'playing' });
    setWinningLine(null);
    setMoveHistory([]);
    setLastMove(null);
    setShowResult(false);
    onNewMatch?.();
  }, [onNewMatch]);

  const handleConfirmRestart = useCallback(() => {
    handleRestart();
    setShowRestartConfirm(false);
  }, [handleRestart]);

  const handleUndo = useCallback(() => {
    if (isAITurn || isRemoteTurn || isMultiplayer || gameStatus.status !== 'playing') return;
    const stepsToUndo = mode === 'ai' ? 2 : 1;
    if (moveHistory.length < stepsToUndo) return;

    const newHistory = moveHistory.slice(0, -stepsToUndo);
    const lastState = newHistory[newHistory.length - 1];

    setBoard(lastState ? lastState.board : createEmptyBoard());
    setCurrentPlayer(lastState ? (lastState.player === PLAYER_X ? PLAYER_O : PLAYER_X) : PLAYER_X);
    setGameStatus(lastState ? getGameStatus(lastState.board) : { status: 'playing' });
    setMoveHistory(newHistory);
    setLastMove(lastState ? lastState.index : null);
    setWinningLine(null);
    setShowResult(false);
  }, [gameStatus.status, isAITurn, isMultiplayer, isRemoteTurn, mode, moveHistory]);

  const getCellClass = (index) => {
    const value = board[index];
    const isWinning = winningLine?.includes(index);
    const isLast = lastMove === index;

    if (value === PLAYER_X) {
      return `game-cell-x ${isWinning ? 'ring-4 ring-[#FF2A6D] shadow-[0_0_28px_rgba(255,42,109,0.85)]' : ''} ${isLast ? 'scale-[1.04]' : ''}`;
    }
    if (value === PLAYER_O) {
      return `game-cell-o ${isWinning ? 'ring-4 ring-[#00E5FF] shadow-[0_0_28px_rgba(0,229,255,0.85)]' : ''} ${isLast ? 'scale-[1.04]' : ''}`;
    }
    return `game-cell-empty ${isLast ? 'bg-white/10' : ''}`;
  };

  const getCurrentPlayerName = () => (currentPlayer === PLAYER_X ? player1Name : player2Name);

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-md mx-auto">
      {/* Scoreboard */}
      <div className="w-full flex items-center justify-between bg-white/5 border border-white/10 rounded-2xl px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl font-extrabold neon-x-glow">X</span>
          <div>
            <p className="text-xs text-slate-400">{player1Name}</p>
            <p className="text-lg font-bold text-white leading-tight">{scores?.player1 ?? 0}</p>
          </div>
        </div>

        <div className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-slate-300 text-xs font-mono">
          {scores?.draws ?? 0} Draws
        </div>

        <div className="flex items-center gap-2.5">
          <div className="text-right">
            <p className="text-xs text-slate-400">{player2Name}</p>
            <p className="text-lg font-bold text-white leading-tight">
              {mode === 'ai' ? (scores?.ai ?? 0) : (scores?.player2 ?? 0)}
            </p>
          </div>
          <span className="text-2xl font-extrabold neon-o-glow">O</span>
        </div>
      </div>

      {/* Turn Indicator */}
      {gameStatus.status === 'playing' && (
        <div className={`w-full p-3.5 rounded-xl border transition-all duration-300 ${
          currentPlayer === PLAYER_X
            ? 'bg-[#FF2A6D]/10 border-[#FF2A6D]/45 shadow-[0_0_20px_rgba(255,42,109,0.2)]'
            : 'bg-[#00E5FF]/10 border-[#00E5FF]/45 shadow-[0_0_20px_rgba(0,229,255,0.2)]'
        }`}>
          <div className="flex items-center justify-center gap-2">
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">Turn:</span>
            <span className={`text-lg font-bold ${
              currentPlayer === PLAYER_X ? 'neon-x-glow' : 'neon-o-glow'
            }`}>
              {getCurrentPlayerName()} ({currentPlayer})
            </span>
            {(isAITurn || isRemoteTurn) && (
              <Badge variant="info" size="sm" dot dotColor="info">
                {isAITurn ? 'Thinking...' : 'Opponent...'}
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* 3x3 Board */}
      <div className="relative p-3 bg-slate-900/85 border border-white/15 rounded-2xl shadow-2xl shadow-black/60">
        <div className="grid grid-cols-3 gap-2.5">
          {board.map((cell, index) => (
            <button
              key={index}
              type="button"
              onClick={() => handleCellClick(index)}
              disabled={cell !== null || gameStatus.status !== 'playing' || isAITurn || isRemoteTurn}
              className={getCellClass(index)}
              aria-label={cell ? `${cell} at position ${index + 1}` : `Empty cell ${index + 1}`}
            >
              {cell}
            </button>
          ))}
        </div>

        {winningLine && (
          <svg
            className="absolute inset-3 pointer-events-none w-[calc(100%-1.5rem)] h-[calc(100%-1.5rem)]"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <line
              x1={(winningLine[0] % 3) * 33.33 + 16.67}
              y1={Math.floor(winningLine[0] / 3) * 33.33 + 16.67}
              x2={(winningLine[2] % 3) * 33.33 + 16.67}
              y2={Math.floor(winningLine[2] / 3) * 33.33 + 16.67}
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
              style={{
                filter:
                  board[winningLine[0]] === PLAYER_X
                    ? 'drop-shadow(0 0 8px #FF2A6D)'
                    : 'drop-shadow(0 0 8px #00E5FF)',
              }}
              className={board[winningLine[0]] === PLAYER_X ? 'text-[#ff5e93]' : 'text-[#7df9ff]'}
            />
          </svg>
        )}
      </div>

      {/* Controls */}
      <div className="w-full flex flex-wrap items-center justify-center gap-3">
        {!isMultiplayer && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUndo}
            disabled={moveHistory.length < (mode === 'ai' ? 2 : 1) || gameStatus.status !== 'playing' || isAITurn}
            leftIcon={<UndoIcon />}
          >
            Undo
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => (moveHistory.length > 0 && gameStatus.status === 'playing' ? setShowRestartConfirm(true) : handleRestart())}
          leftIcon={<RefreshIcon />}
        >
          Restart
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={handleRestart}
          leftIcon={<PlusIcon />}
        >
          New Match
        </Button>
      </div>

      {showResult && (
        <MatchResult
          result={gameStatus.status === 'won' ? (gameStatus.winner === PLAYER_X ? 'player1' : mode === 'ai' ? 'ai' : 'player2') : 'draw'}
          game="tictactoe"
          mode={mode}
          isHost={isHost}
          onRematch={handleRestart}
        />
      )}

      <Modal
        isOpen={showRestartConfirm}
        onClose={() => setShowRestartConfirm(false)}
        title="Restart Game?"
        description="This will restart the current game. Your progress will be lost."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowRestartConfirm(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleConfirmRestart}>Restart</Button>
          </>
        }
      />
    </div>
  );
}
