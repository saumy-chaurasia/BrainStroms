/**
 * Tic Tac Toe Game Logic
 * Pure functions for game state management
 */

export const PLAYER_X = 'X';
export const PLAYER_O = 'O';
export const EMPTY = null;

export const WINNING_COMBINATIONS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
  [0, 4, 8], [2, 4, 6], // Diagonals
];

export function createEmptyBoard() {
  return Array(9).fill(EMPTY);
}

export function checkWinner(board) {
  for (const [a, b, c] of WINNING_COMBINATIONS) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  return null;
}

export function checkDraw(board) {
  return board.every(cell => cell !== EMPTY) && !checkWinner(board);
}

export function getGameStatus(board) {
  const winResult = checkWinner(board);
  if (winResult) return { status: 'won', winner: winResult.winner, line: winResult.line };
  if (checkDraw(board)) return { status: 'draw' };
  return { status: 'playing' };
}

export function makeMove(board, index, player) {
  if (board[index] !== EMPTY) return board;
  const newBoard = [...board];
  newBoard[index] = player;
  return newBoard;
}

export function getAvailableMoves(board) {
  return board.map((cell, index) => cell === EMPTY ? index : -1).filter(index => index !== -1);
}

/**
 * Minimax algorithm for AI opponent
 * @param {Array} board - Current board state
 * @param {string} aiPlayer - AI player ('X' or 'O')
 * @param {string} humanPlayer - Human player ('X' or 'O')
 * @param {number} depth - Current depth
 * @param {boolean} isMaximizing - Whether maximizing
 * @returns {number} - Best score
 */
function minimax(board, aiPlayer, humanPlayer, depth, isMaximizing) {
  const status = getGameStatus(board);
  
  if (status.status === 'won') {
    return status.winner === aiPlayer ? 10 - depth : depth - 10;
  }
  if (status.status === 'draw') return 0;

  const availableMoves = getAvailableMoves(board);
  
  if (isMaximizing) {
    let bestScore = -Infinity;
    for (const move of availableMoves) {
      const newBoard = makeMove(board, move, aiPlayer);
      const score = minimax(newBoard, aiPlayer, humanPlayer, depth + 1, false);
      bestScore = Math.max(score, bestScore);
    }
    return bestScore;
  } else {
    let bestScore = Infinity;
    for (const move of availableMoves) {
      const newBoard = makeMove(board, move, humanPlayer);
      const score = minimax(newBoard, aiPlayer, humanPlayer, depth + 1, true);
      bestScore = Math.min(score, bestScore);
    }
    return bestScore;
  }
}

export function getBestMove(board, aiPlayer, difficulty = 'medium') {
  const humanPlayer = aiPlayer === PLAYER_X ? PLAYER_O : PLAYER_X;
  const availableMoves = getAvailableMoves(board);
  
  if (availableMoves.length === 0) return null;
  
  // Easy: Random move
  if (difficulty === 'easy') {
    return availableMoves[Math.floor(Math.random() * availableMoves.length)];
  }
  
  // Medium: 70% optimal, 30% random
  if (difficulty === 'medium' && Math.random() < 0.3) {
    return availableMoves[Math.floor(Math.random() * availableMoves.length)];
  }
  
  // Hard: Always optimal (minimax)
  let bestScore = -Infinity;
  let bestMove = availableMoves[0];
  
  for (const move of availableMoves) {
    const newBoard = makeMove(board, move, aiPlayer);
    const score = minimax(newBoard, aiPlayer, humanPlayer, 0, false);
    
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  
  return bestMove;
}

export function getRandomMove(board) {
  const availableMoves = getAvailableMoves(board);
  if (availableMoves.length === 0) return null;
  return availableMoves[Math.floor(Math.random() * availableMoves.length)];
}