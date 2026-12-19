import { Chess } from 'chess.js';

/**
 * Chess Game Logic
 * Wrapper around chess.js with clean helpers and fast tactical AI
 */

export const PIECE_SYMBOLS = {
  k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙',
  K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟',
};

export const PIECE_NAMES = {
  k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn',
};

export const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export function createChessGame() {
  return new Chess();
}

export function getGameStatus(chess) {
  if (chess.isCheckmate()) {
    return { status: 'checkmate', winner: chess.turn() === 'w' ? 'black' : 'white' };
  }
  if (chess.isDraw()) {
    if (chess.isStalemate()) return { status: 'stalemate' };
    if (chess.isThreefoldRepetition()) return { status: 'repetition' };
    if (chess.isInsufficientMaterial()) return { status: 'insufficient_material' };
    if (chess.isFiftyMoveRule()) return { status: 'fifty_move_rule' };
    return { status: 'draw' };
  }
  if (chess.isCheck()) {
    return { status: 'check', turn: chess.turn() };
  }
  return { status: 'playing', turn: chess.turn() };
}

export function isTerminalStatus(status) {
  return ['checkmate', 'draw', 'stalemate', 'repetition', 'insufficient_material', 'fifty_move_rule'].includes(status);
}

export function getValidMoves(chess, square) {
  return chess.moves({ square, verbose: true });
}

export function makeMove(chess, move) {
  try {
    return chess.move(move);
  } catch {
    return null;
  }
}

function evaluateBoard(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw()) return 0;

  let score = 0;
  const board = chess.board();
  const center = new Set(['d4', 'e4', 'd5', 'e5']);
  const extendedCenter = new Set(['c3', 'd3', 'e3', 'f3', 'c4', 'f4', 'c5', 'f5', 'c6', 'd6', 'e6', 'f6']);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      let val = PIECE_VALUES[sq.type] || 0;
      const squareName = coordsToSquare(c, r);
      if (center.has(squareName)) val += 25;
      else if (extendedCenter.has(squareName)) val += 10;

      // Pawn advancement bonus
      if (sq.type === 'p') {
        val += sq.color === 'w' ? (6 - r) * 8 : (r - 1) * 8;
      }

      score += sq.color === 'w' ? val : -val;
    }
  }

  return score;
}

function minimax(chess, depth, alpha, beta, maximizingWhite) {
  if (depth === 0 || chess.isGameOver()) {
    return evaluateBoard(chess);
  }

  const moves = chess.moves({ verbose: true });
  // Order captures and promotions first for faster alpha-beta pruning
  moves.sort((a, b) => ((b.captured ? 10 : 0) + (b.promotion ? 9 : 0)) - ((a.captured ? 10 : 0) + (a.promotion ? 9 : 0)));

  if (maximizingWhite) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = minimax(chess, depth - 1, alpha, beta, false);
      chess.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = minimax(chess, depth - 1, alpha, beta, true);
      chess.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function getBestMove(chess, difficulty = 'medium') {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  if (difficulty === 'easy') {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const isWhite = chess.turn() === 'w';
  const depth = difficulty === 'hard' ? 2 : 1;

  const scoredMoves = moves.map((move) => {
    chess.move(move);
    const score = minimax(chess, depth - 1, -Infinity, Infinity, !isWhite);
    chess.undo();
    return { move, score };
  });

  scoredMoves.sort((a, b) => (isWhite ? b.score - a.score : a.score - b.score));

  if (difficulty === 'medium') {
    const topPool = scoredMoves.slice(0, Math.min(3, scoredMoves.length));
    return topPool[Math.floor(Math.random() * topPool.length)].move;
  }

  // Pick among equally best top moves so games aren't identical
  const bestScore = scoredMoves[0].score;
  const tiedBest = scoredMoves.filter((m) => Math.abs(m.score - bestScore) <= 5);
  return tiedBest[Math.floor(Math.random() * tiedBest.length)].move;
}

export function formatMove(move) {
  return move.san;
}

export function getTurnColor(chess) {
  return chess.turn() === 'w' ? 'white' : 'black';
}

export function squareToCoords(square) {
  const file = square.charCodeAt(0) - 97;
  const rank = 8 - parseInt(square[1], 10);
  return { file, rank };
}

export function coordsToSquare(file, rank) {
  return String.fromCharCode(97 + file) + (8 - rank);
}
