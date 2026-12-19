import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import {
  getGameStatus,
  isTerminalStatus,
  getValidMoves,
  makeMove,
  getBestMove,
  formatMove,
} from '../../utils/chess';
import { BLACK_WHITE_PIECES, ChessPieceIcon, CaptureSliceAnimation } from './ChessPieces';
import soundEngine from '../../utils/soundEngine';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { MatchResult } from '../ui/ScoreDisplay';
import { UndoIcon, RefreshIcon, PlusIcon, FlipIcon, ChevronDownIcon } from '../ui/Icons';

export default function ChessGame({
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
  const [chess, setChess] = useState(() => new Chess());
  const [gameStatus, setGameStatus] = useState({ status: 'playing', turn: 'w' });
  const [moveHistory, setMoveHistory] = useState([]);
  const [localScores, setLocalScores] = useState({ white: 0, black: 0, draws: 0 });
  const [showResult, setShowResult] = useState(false);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [validMoves, setValidMoves] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [orientation, setOrientation] = useState(isMultiplayer && !isHost ? 'black' : 'white');
  const [promotionPending, setPromotionPending] = useState(null);
  const [revivalToast, setRevivalToast] = useState(null);
  const [captureAnim, setCaptureAnim] = useState(null);
  const [captureWaitPending, setCaptureWaitPending] = useState(false);

  const chessRef = useRef(chess);
  chessRef.current = chess;
  const captureAnimTimerRef = useRef(null);
  const captureWaitTokenRef = useRef(0);
  const lastMoveWasCaptureRef = useRef(false);

  // Clean up capture animation timer on unmount
  useEffect(() => {
    return () => {
      captureWaitTokenRef.current += 1;
      if (captureAnimTimerRef.current) {
        clearTimeout(captureAnimTimerRef.current);
      }
    };
  }, []);

  const scores = externalScores || localScores;

  const isGameOver = isTerminalStatus(gameStatus.status);
  const isWhiteTurn = chess.turn() === 'w';
  const isAITurn = mode === 'ai' && ((isHost && !isWhiteTurn) || (!isHost && isWhiteTurn));
  const isRemoteTurn = isMultiplayer && ((isHost && !isWhiteTurn) || (!isHost && isWhiteTurn));
  const isLocalTurn = !isAITurn && !isRemoteTurn;

  // Start shuffled Chess BGM when Chess mounts, stop on unmount
  useEffect(() => {
    soundEngine.startChessMusic();
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  const recordScore = useCallback((key) => {
    if (externalUpdateScores) {
      externalUpdateScores('chess', (prev) => ({
        [key]: (prev?.[key] ?? 0) + 1,
      }));
    } else {
      setLocalScores((prev) => ({
        ...prev,
        [key]: (prev[key] ?? 0) + 1,
      }));
    }
  }, [externalUpdateScores]);

  const handleMove = useCallback((move, fromRemote = false) => {
    const currentChess = chessRef.current;
    const nextChess = new Chess(currentChess.fen());
    const result = makeMove(nextChess, move);

    if (!result) return false;

    setChess(nextChess);
    setLastMove({ from: result.from, to: result.to });
    setMoveHistory((prev) => [...prev, { ...result, san: formatMove(result) }]);
    onMoveRecord?.({ move: result, timestamp: Date.now() });

    const status = getGameStatus(nextChess);
    setGameStatus(status);

    // Sound effects & capture slice animation for move, capture, promotion ("Here we go again"), check, and end states
    let animDonePromise = null;
    if (result.captured) {
      const capturedColor = result.color === 'w' ? 'b' : 'w';
      const capturedCode = `${capturedColor}${result.captured.toUpperCase()}`;
      const capturedSquare = result.flags?.includes('e')
        ? `${result.to[0]}${result.from[1]}`
        : result.to;
      const animId = Date.now();
      if (captureAnimTimerRef.current) {
        clearTimeout(captureAnimTimerRef.current);
      }
      lastMoveWasCaptureRef.current = true;
      setCaptureAnim({ id: animId, square: capturedSquare, pieceCode: capturedCode });
      setCaptureWaitPending(true);
      animDonePromise = new Promise((resolve) => {
        captureAnimTimerRef.current = setTimeout(() => {
          captureAnimTimerRef.current = null;
          setCaptureAnim((prev) => (prev?.id === animId ? null : prev));
          resolve();
        }, 1150);
      });
    } else {
      lastMoveWasCaptureRef.current = false;
    }

    if (result.promotion) {
      soundEngine.playHereWeGoAgain();
      const revivedName = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[result.promotion] || 'Piece';
      setRevivalToast(`Pawn revived as ${revivedName} — "Here we go again!"`);
      setTimeout(() => setRevivalToast(null), 2800);
    } else if (result.captured) {
      soundEngine.playSwordCapture();
    } else {
      soundEngine.playMove();
    }

    // Ensure the AI waits until the captured piece has been sliced, fallen, fully vanished, AND the sword sound finishes
    if (animDonePromise) {
      const waitToken = captureWaitTokenRef.current + 1;
      captureWaitTokenRef.current = waitToken;
      const soundDonePromise = !result.promotion ? soundEngine.waitForSwordEnd() : Promise.resolve();
      Promise.all([animDonePromise, soundDonePromise]).then(() => {
        if (captureWaitTokenRef.current === waitToken) {
          setCaptureWaitPending(false);
        }
      });
    }

    if (!fromRemote && isMultiplayer) {
      sendMove?.({ from: result.from, to: result.to, promotion: result.promotion });
    }

    if (status.status === 'checkmate') {
      const winner = status.winner;
      setShowResult(true);
      recordScore(winner);
      onGameEnd?.(winner);

      const humanColor = isHost ? 'white' : 'black';
      setTimeout(() => {
        if (mode === 'ai' || isMultiplayer) {
          if (winner === humanColor) {
            soundEngine.playWinCheer();
          } else {
            soundEngine.playGameOver();
          }
        } else {
          soundEngine.playWinCheer();
        }
      }, 220);
    } else if (isTerminalStatus(status.status)) {
      setShowResult(true);
      recordScore('draws');
      onGameEnd?.('draw');
      setTimeout(() => soundEngine.playDraw(), 180);
    } else if (status.status === 'check') {
      setTimeout(() => soundEngine.playCheck(), 140);
    }

    setSelectedSquare(null);
    setValidMoves([]);
    return true;
  }, [isHost, isMultiplayer, mode, onGameEnd, onMoveRecord, recordScore, sendMove]);

  const selectSquareForMoves = useCallback((square) => {
    const piece = chessRef.current.get(square);
    if (piece && piece.color === chessRef.current.turn()) {
      const moves = getValidMoves(chessRef.current, square);
      setSelectedSquare(square);
      setValidMoves(moves);
      return moves.length > 0;
    }
    setSelectedSquare(null);
    setValidMoves([]);
    return false;
  }, []);

  const attemptMove = useCallback((fromSquare, toSquare) => {
    const moves = getValidMoves(chessRef.current, fromSquare);
    const matching = moves.filter((m) => m.to === toSquare);
    if (matching.length === 0) return false;

    const isPromotion = matching.some((m) => m.promotion);
    if (isPromotion) {
      setPromotionPending({
        from: fromSquare,
        to: toSquare,
        color: chessRef.current.turn(),
      });
      setSelectedSquare(null);
      setValidMoves([]);
      return true;
    }

    return handleMove({ from: fromSquare, to: toSquare });
  }, [handleMove]);

  const handleSquareClick = useCallback(({ square }) => {
    if (isGameOver || !isLocalTurn || promotionPending) return;

    // Clicking the currently selected square deselects it
    if (selectedSquare === square) {
      setSelectedSquare(null);
      setValidMoves([]);
      return;
    }

    // If a square is already selected, first check if clicked square is a valid move target
    if (selectedSquare) {
      const isTarget = validMoves.some((m) => m.to === square);
      if (isTarget) {
        attemptMove(selectedSquare, square);
        return;
      }
    }

    // Otherwise select own piece (or clear selection)
    selectSquareForMoves(square);
  }, [attemptMove, isGameOver, isLocalTurn, promotionPending, selectSquareForMoves, selectedSquare, validMoves]);

  const handleCanDragPiece = useCallback(({ piece, square }) => {
    if (isGameOver || !isLocalTurn || promotionPending || !square) return false;
    return piece?.pieceType?.[0] === chessRef.current.turn();
  }, [isGameOver, isLocalTurn, promotionPending]);

  const handlePieceDrag = useCallback(({ square }) => {
    if (!square || isGameOver || !isLocalTurn || promotionPending) return;
    selectSquareForMoves(square);
  }, [isGameOver, isLocalTurn, promotionPending, selectSquareForMoves]);

  const handlePieceDrop = useCallback(({ sourceSquare, targetSquare }) => {
    if (!sourceSquare || !targetSquare || sourceSquare === targetSquare) {
      setSelectedSquare(null);
      setValidMoves([]);
      return false;
    }
    if (isGameOver || !isLocalTurn || promotionPending) return false;

    const moves = getValidMoves(chessRef.current, sourceSquare);
    const matching = moves.filter((m) => m.to === targetSquare);
    if (matching.length === 0) {
      setSelectedSquare(null);
      setValidMoves([]);
      return false;
    }

    if (matching.some((m) => m.promotion)) {
      setPromotionPending({
        from: sourceSquare,
        to: targetSquare,
        color: chessRef.current.turn(),
      });
      setSelectedSquare(null);
      setValidMoves([]);
      return false;
    }

    return handleMove({ from: sourceSquare, to: targetSquare });
  }, [handleMove, isGameOver, isLocalTurn, promotionPending]);

  const handlePromotion = useCallback((pieceType) => {
    if (!promotionPending) return;
    handleMove({
      from: promotionPending.from,
      to: promotionPending.to,
      promotion: pieceType,
    });
    setPromotionPending(null);
  }, [promotionPending, handleMove]);

  const handleRestart = useCallback(() => {
    const newChess = new Chess();
    setChess(newChess);
    setGameStatus({ status: 'playing', turn: 'w' });
    setMoveHistory([]);
    setSelectedSquare(null);
    setValidMoves([]);
    setLastMove(null);
    captureWaitTokenRef.current += 1;
    if (captureAnimTimerRef.current) {
      clearTimeout(captureAnimTimerRef.current);
      captureAnimTimerRef.current = null;
    }
    lastMoveWasCaptureRef.current = false;
    setCaptureAnim(null);
    setCaptureWaitPending(false);
    setShowResult(false);
    setPromotionPending(null);
    setRevivalToast(null);
    captureWaitTokenRef.current += 1;
    if (captureAnimTimerRef.current) {
      clearTimeout(captureAnimTimerRef.current);
      captureAnimTimerRef.current = null;
    }
    lastMoveWasCaptureRef.current = false;
    setCaptureAnim(null);
    setCaptureWaitPending(false);
    onNewMatch?.();
  }, [onNewMatch]);

  const handleNewGame = useCallback(() => {
    handleRestart();
  }, [handleRestart]);

  const handleUndo = useCallback(() => {
    if (isGameOver || isAITurn || isRemoteTurn) return;
    const stepsToUndo = mode === 'ai' ? 2 : 1;
    if (moveHistory.length < stepsToUndo) return;

    const newChess = new Chess();
    const newHistory = moveHistory.slice(0, -stepsToUndo);

    for (const move of newHistory) {
      makeMove(newChess, { from: move.from, to: move.to, promotion: move.promotion });
    }

    setChess(newChess);
    setMoveHistory(newHistory);
    setGameStatus(getGameStatus(newChess));
    setSelectedSquare(null);
    setValidMoves([]);
    setLastMove(
      newHistory.length > 0
        ? { from: newHistory[newHistory.length - 1].from, to: newHistory[newHistory.length - 1].to }
        : null
    );
    captureWaitTokenRef.current += 1;
    if (captureAnimTimerRef.current) {
      clearTimeout(captureAnimTimerRef.current);
      captureAnimTimerRef.current = null;
    }
    lastMoveWasCaptureRef.current = false;
    setCaptureAnim(null);
    setCaptureWaitPending(false);
    setShowResult(false);
    setPromotionPending(null);
  }, [isAITurn, isGameOver, isRemoteTurn, mode, moveHistory]);

  const handleFlipBoard = useCallback(() => {
    setOrientation((prev) => (prev === 'white' ? 'black' : 'white'));
  }, []);

  // Handle AI move (works during both 'playing' AND 'check', waiting for full capture vanish + sword audio)
  useEffect(() => {
    if (isAITurn && !isGameOver && !promotionPending && !captureWaitPending) {
      const delay = lastMoveWasCaptureRef.current ? 200 : 420;
      const timer = setTimeout(() => {
        const aiMove = getBestMove(chessRef.current, difficulty);
        if (aiMove) {
          handleMove(aiMove);
        }
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [isAITurn, isGameOver, difficulty, promotionPending, captureWaitPending, handleMove]);

  // Handle remote move
  useEffect(() => {
    if (remoteMove && !isGameOver && isRemoteTurn && !promotionPending) {
      handleMove(remoteMove, true);
    }
  }, [remoteMove, isGameOver, isRemoteTurn, promotionPending, handleMove]);

  const validMoveMap = useMemo(() => {
    const map = {};
    for (const m of validMoves) {
      map[m.to] = m;
    }
    return map;
  }, [validMoves]);

  const kingInCheckSquare = useMemo(() => {
    if (gameStatus.status !== 'check' && gameStatus.status !== 'checkmate') return null;
    const found = chess.findPiece({ type: 'k', color: chess.turn() });
    return Array.isArray(found) ? found[0] : found;
  }, [chess, gameStatus.status]);

  const capturedPieces = useMemo(() => {
    const whiteCaptured = []; // Black pieces captured by White
    const blackCaptured = []; // White pieces captured by Black
    for (const m of moveHistory) {
      if (m.captured) {
        const code = (m.color === 'w' ? 'b' : 'w') + m.captured.toUpperCase();
        if (m.color === 'w') whiteCaptured.push(code);
        else blackCaptured.push(code);
      }
    }
    return { whiteCaptured, blackCaptured };
  }, [moveHistory]);

  const renderSquare = useCallback(({ piece, square, children }) => {
    const isSelected = square === selectedSquare;
    const targetMove = validMoveMap[square];
    const isLast = lastMove && (square === lastMove.from || square === lastMove.to);
    const isCheckKing = square === kingInCheckSquare;
    const isCaptureTarget = Boolean(
      targetMove && (targetMove.captured || targetMove.flags?.includes('e') || piece)
    );

    return (
      <div className="relative w-full h-full flex items-center justify-center">
        {/* Highlight overlays beneath piece */}
        {isLast && (
          <div className="absolute inset-0 bg-cyan-400/20 pointer-events-none" />
        )}
        {isSelected && (
          <div className="absolute inset-0 ring-4 ring-inset ring-cyan-400 bg-cyan-400/30 shadow-[inset_0_0_16px_rgba(0,229,255,0.55)] pointer-events-none" />
        )}
        {isCheckKing && (
          <div className="absolute inset-0 ring-4 ring-inset ring-rose-500 bg-rose-500/45 animate-pulse pointer-events-none" />
        )}

        {/* Piece & notation children rendered by react-chessboard */}
        {children}

        {/* 6-Stage Sword Slice & Vanish animation on captured piece */}
        {captureAnim && captureAnim.square === square && (
          <CaptureSliceAnimation key={captureAnim.id} code={captureAnim.pieceCode} animId={captureAnim.id} />
        )}

        {/* Neon blue dot for every valid move (above piece for captures so it's always crystal clear) */}
        {targetMove && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            {isCaptureTarget ? (
              <div className="neon-capture-ring flex items-center justify-center">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00e5ff] shadow-[0_0_10px_#00e5ff]" />
              </div>
            ) : (
              <span className="neon-move-dot" />
            )}
          </div>
        )}
      </div>
    );
  }, [captureAnim, kingInCheckSquare, lastMove, selectedSquare, validMoveMap]);

  const whiteLabel = mode === 'ai' && !isHost ? 'Computer' : isMultiplayer && !isHost ? 'Opponent' : 'White';
  const blackLabel = mode === 'ai' && isHost ? 'Computer' : isMultiplayer && isHost ? 'Opponent' : 'Black';

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-xl mx-auto">
      {/* Score & Flip Bar */}
      <div className="w-full flex items-center justify-between bg-black/50 border border-white/15 rounded-2xl px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-white text-black flex items-center justify-center text-xl font-bold shadow">♔</span>
            <div>
              <p className="text-xs text-slate-400">{whiteLabel}</p>
              <p className="text-lg font-bold text-white leading-tight">{scores.white ?? 0}</p>
            </div>
          </div>

          <div className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-slate-300 text-xs font-mono">
            {scores.draws ?? 0} Draws
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <p className="text-xs text-slate-400">{blackLabel}</p>
              <p className="text-lg font-bold text-white leading-tight">{scores.black ?? 0}</p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-zinc-950 text-white border border-white/30 flex items-center justify-center text-xl font-bold shadow">♚</span>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleFlipBoard}
          leftIcon={<FlipIcon />}
          aria-label="Flip board"
        >
          Flip
        </Button>
      </div>

      {/* Turn / Check / Revival Banner */}
      {!isGameOver && (
        <div className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 flex items-center justify-between gap-2 ${
          isWhiteTurn
            ? 'bg-white text-black border-white shadow-lg shadow-white/10'
            : 'bg-zinc-950 text-white border-white/25 shadow-lg shadow-black/50'
        }`}>
          <div className="flex items-center gap-2.5">
            <span className="text-xl">{isWhiteTurn ? '♔' : '♚'}</span>
            <div>
              <span className={`text-xs uppercase tracking-wider font-semibold block ${isWhiteTurn ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Current Turn
              </span>
              <span className="text-base font-bold">
                {isWhiteTurn ? `${whiteLabel} (White)` : `${blackLabel} (Black)`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {gameStatus.status === 'check' && (
              <Badge variant="danger" size="md" dot dotColor="danger">Check!</Badge>
            )}
            {(isAITurn || isRemoteTurn) && (
              <Badge variant="primary" size="md" dot dotColor="primary">
                {isAITurn ? 'AI Thinking...' : 'Waiting...'}
              </Badge>
            )}
            {selectedSquare && validMoves.length > 0 && (
              <span className={`text-xs font-mono px-2 py-0.5 rounded-md ${isWhiteTurn ? 'bg-black/10 text-black' : 'bg-white/10 text-cyan-300'}`}>
                {validMoves.length} moves
              </span>
            )}
          </div>
        </div>
      )}

      {revivalToast && (
        <div className="w-full px-4 py-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-center text-sm font-semibold shadow-lg shadow-cyan-500/15 animate-fade-in">
          ⚡ {revivalToast}
        </div>
      )}

      {/* Captured by Black (Top when white orientation) */}
      {capturedPieces.blackCaptured.length > 0 && (
        <div className="w-full flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black/40 border border-white/10 min-h-[34px]">
          <span className="text-xs text-slate-400 mr-1.5">Black captured:</span>
          {capturedPieces.blackCaptured.map((code, i) => (
            <ChessPieceIcon key={i} code={code} className="w-5 h-5" />
          ))}
        </div>
      )}

      {/* Pure Black & White Chessboard */}
      <div className="w-full max-w-[480px] aspect-square mx-auto select-none">
        <Chessboard
          options={{
            id: 'arcade-monochrome-chessboard',
            position: chess.fen(),
            boardOrientation: orientation,
            pieces: BLACK_WHITE_PIECES,
            lightSquareStyle: { backgroundColor: '#ffffff' },
            darkSquareStyle: { backgroundColor: '#0a0a0b' },
            lightSquareNotationStyle: { color: '#18181b', fontWeight: 700, fontSize: '11px' },
            darkSquareNotationStyle: { color: '#e4e4e7', fontWeight: 700, fontSize: '11px' },
            dropSquareStyle: { boxShadow: 'inset 0 0 1px 4px #00e5ff' },
            boardStyle: {
              borderRadius: '14px',
              overflow: 'hidden',
              border: '2px solid rgba(255, 255, 255, 0.35)',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.7), 0 0 36px rgba(0, 229, 255, 0.12)',
            },
            showNotation: true,
            allowDragging: !isGameOver && isLocalTurn && !promotionPending,
            canDragPiece: handleCanDragPiece,
            onPieceDrag: handlePieceDrag,
            onPieceDrop: handlePieceDrop,
            onSquareClick: handleSquareClick,
            squareRenderer: renderSquare,
            animationDurationInMs: 180,
          }}
        />
      </div>

      {/* Captured by White */}
      {capturedPieces.whiteCaptured.length > 0 && (
        <div className="w-full flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black/40 border border-white/10 min-h-[34px]">
          <span className="text-xs text-slate-400 mr-1.5">White captured:</span>
          {capturedPieces.whiteCaptured.map((code, i) => (
            <ChessPieceIcon key={i} code={code} className="w-5 h-5" />
          ))}
        </div>
      )}

      {/* Pawn Promotion / Revival Modal */}
      {promotionPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <div className="bg-zinc-950 border border-white/25 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center">
            <h3 className="text-xl font-bold text-white mb-1">Revive a Piece</h3>
            <p className="text-xs text-cyan-300 mb-5">Your pawn reached the end — bring a champion back!</p>
            <div className="grid grid-cols-4 gap-3">
              {['q', 'r', 'b', 'n'].map((piece) => {
                const code = `${promotionPending.color}${piece.toUpperCase()}`;
                return (
                  <button
                    key={piece}
                    type="button"
                    onClick={() => handlePromotion(piece)}
                    className={`p-3 rounded-xl border transition-all hover:scale-105 ${
                      promotionPending.color === 'w'
                        ? 'bg-zinc-800 hover:bg-zinc-700 border-white/25'
                        : 'bg-zinc-200 hover:bg-white border-black/20'
                    }`}
                    aria-label={`Promote to ${piece}`}
                  >
                    <ChessPieceIcon code={code} className="w-12 h-12 mx-auto" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="w-full flex flex-wrap items-center justify-center gap-3">
        {!isMultiplayer && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUndo}
            disabled={moveHistory.length < (mode === 'ai' ? 2 : 1) || isGameOver || isAITurn}
            leftIcon={<UndoIcon />}
          >
            Undo
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={handleRestart}
          disabled={moveHistory.length === 0 && !isGameOver}
          leftIcon={<RefreshIcon />}
        >
          Restart
        </Button>
        <Button
          variant="monochrome"
          size="sm"
          onClick={handleNewGame}
          leftIcon={<PlusIcon />}
        >
          New Match
        </Button>
      </div>

      {showResult && (
        <MatchResult
          result={gameStatus.status === 'checkmate' ? gameStatus.winner : 'draw'}
          game="chess"
          mode={mode}
          isHost={isHost}
          onRematch={handleRestart}
          onNewGame={handleNewGame}
        />
      )}

      {/* Move History */}
      {moveHistory.length > 0 && (
        <details className="w-full bg-black/40 border border-white/10 rounded-xl overflow-hidden">
          <summary className="flex items-center justify-between p-3.5 cursor-pointer hover:bg-white/5 transition-colors">
            <span className="text-sm font-medium text-slate-200">Move History ({moveHistory.length})</span>
            <ChevronDownIcon />
          </summary>
          <div className="p-3 pt-0 space-y-1 max-h-44 overflow-y-auto font-mono text-sm">
            {moveHistory.map((move, index) => {
              const moveNumber = Math.floor(index / 2) + 1;
              const isWhiteMove = index % 2 === 0;
              return (
                <div key={index} className="flex items-center gap-3 py-1 px-2 rounded-lg hover:bg-white/5">
                  <span className="w-8 text-slate-500 text-right">{isWhiteMove ? `${moveNumber}.` : ''}</span>
                  <span className={`flex-1 ${isWhiteMove ? 'text-white font-semibold' : 'text-slate-300'}`}>
                    {move.san}
                  </span>
                  {move.captured && (
                    <span className="text-xs text-cyan-300">⚔ capture</span>
                  )}
                  {move.promotion && (
                    <span className="text-xs text-emerald-300">★ promoted</span>
                  )}
                </div>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}
