import { render, screen, fireEvent, act } from '@testing-library/react';
import App from './App';
import ChessGame from './components/games/Chess';
import TicTacToe from './components/games/TicTacToe';
import LudoGame from './components/games/Ludo';
import * as tttUtils from './utils/tictactoe';
import soundEngine from './utils/soundEngine';
import youtubeBgm, { CHESS_YOUTUBE_TRACKS, TICTACTOE_YOUTUBE_TRACK } from './utils/youtubeBgm';
import { getLudoBoard, RAINBOW_COLORS } from './utils/ludoBoards';
import { createInitialLudoState, getValidTokenMoves, applyLudoMove } from './utils/ludoLogic';

beforeAll(() => {
  window.scrollTo = jest.fn();
  HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    clearRect: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    stroke: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    fillRect: jest.fn(),
    save: jest.fn(),
    restore: jest.fn(),
    createRadialGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
  }));
});

afterEach(() => {
  jest.restoreAllMocks();
  sessionStorage.clear();
});

test('renders BrainStroms menu with 50% default BGM, Tic Tac Toe, Chess, and Ludo cards', () => {
  render(<App />);
  expect(screen.getByText('BrainStroms')).toBeInTheDocument();
  expect(screen.getByText(/Choose Your Game/i)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /Tic Tac Toe/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /Monochrome Chess/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /Neon Ludo/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Mute sound effects/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Mute music/i })).toBeInTheDocument();
  expect(screen.getByText('50%')).toBeInTheDocument();
  expect(soundEngine.getState().musicVolume).toBe(0.5);
  expect(youtubeBgm.targetVolPercent()).toBe(38); // 3/4 of 50%
  expect(CHESS_YOUTUBE_TRACKS).toHaveLength(8);
  expect(TICTACTOE_YOUTUBE_TRACK.id).toBe('-RcPZdihrp4');
});

test('Tic Tac Toe starts Stranger Things BGM, plays move SFX, and cheers on win', () => {
  jest.useFakeTimers();
  const tttBgmSpy = jest.spyOn(soundEngine, 'startTicTacToeMusic').mockImplementation(() => {});
  const stopSpy = jest.spyOn(soundEngine, 'stopMusic').mockImplementation(() => {});
  const moveSpy = jest.spyOn(soundEngine, 'playMove').mockImplementation(() => {});
  const cheerSpy = jest.spyOn(soundEngine, 'playWinCheer').mockImplementation(() => {});

  const { unmount } = render(<TicTacToe mode="local" />);
  expect(tttBgmSpy).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: /Empty cell 1/i }));
  fireEvent.click(screen.getByRole('button', { name: /Empty cell 4/i }));
  fireEvent.click(screen.getByRole('button', { name: /Empty cell 2/i }));
  fireEvent.click(screen.getByRole('button', { name: /Empty cell 5/i }));
  fireEvent.click(screen.getByRole('button', { name: /Empty cell 3/i }));

  expect(moveSpy).toHaveBeenCalledTimes(5);
  act(() => { jest.advanceTimersByTime(250); });
  expect(cheerSpy).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/Player 1 \(X\) Wins!/i)).toBeInTheDocument();

  unmount();
  expect(stopSpy).toHaveBeenCalled();
  jest.useRealTimers();
});

test('Monochrome Chess shows neon blue dots, plays real sword SFX on capture, and starts Chess BGM', () => {
  const musicStartSpy = jest.spyOn(soundEngine, 'startChessMusic').mockImplementation(() => {});
  const musicStopSpy = jest.spyOn(soundEngine, 'stopMusic').mockImplementation(() => {});
  const moveSpy = jest.spyOn(soundEngine, 'playMove').mockImplementation(() => {});
  const clipSpy = jest.spyOn(soundEngine, 'playRealClip').mockImplementation(() => {});

  const { container, unmount } = render(<ChessGame mode="local" />);
  expect(musicStartSpy).toHaveBeenCalledTimes(1);

  const e2 = container.querySelector('[data-square="e2"]');
  const e3 = container.querySelector('[data-square="e3"]');
  const e4 = container.querySelector('[data-square="e4"]');
  const d5 = container.querySelector('[data-square="d5"]');
  const d7 = container.querySelector('[data-square="d7"]');
  expect(e4.style.backgroundColor).toBe('rgb(255, 255, 255)');
  expect(e3.style.backgroundColor).toBe('rgb(10, 10, 11)');

  fireEvent.click(e2);
  expect(e3.querySelector('.neon-move-dot')).toBeInTheDocument();
  expect(e4.querySelector('.neon-move-dot')).toBeInTheDocument();

  fireEvent.click(e4);
  expect(moveSpy).toHaveBeenCalledTimes(1);

  fireEvent.click(d7);
  expect(d5.querySelector('.neon-move-dot')).toBeInTheDocument();
  fireEvent.click(d5);
  expect(moveSpy).toHaveBeenCalledTimes(2);

  fireEvent.click(e4);
  expect(d5.querySelector('.neon-capture-ring')).toBeInTheDocument();
  fireEvent.click(d5);
  expect(clipSpy).toHaveBeenCalledWith(expect.stringMatching(/^sword_[1-5]$/), expect.any(Number));
  // 6-stage capture slice & vanish animation (4 fragments) renders on captured square
  const sliceOverlay = d5.querySelector('[data-testid="chess-capture-slice"]');
  expect(sliceOverlay).toBeInTheDocument();
  expect(sliceOverlay.querySelectorAll('.slice-frag')).toHaveLength(4);

  unmount();
  expect(musicStopSpy).toHaveBeenCalledTimes(1);
});

test('Chess pawn promotion triggers revival modal and real "Here we go again" clip', () => {
  jest.spyOn(soundEngine, 'startChessMusic').mockImplementation(() => {});
  jest.spyOn(soundEngine, 'stopMusic').mockImplementation(() => {});
  const clipSpy = jest.spyOn(soundEngine, 'playRealClip').mockImplementation(() => {});
  jest.spyOn(soundEngine, 'playMove').mockImplementation(() => {});

  const { container } = render(<ChessGame mode="local" />);

  const clickSquare = (sq) => {
    const el = container.querySelector(`[data-square="${sq}"]`);
    expect(el).toBeInTheDocument();
    fireEvent.click(el);
  };

  clickSquare('e2'); clickSquare('e4');
  clickSquare('d7'); clickSquare('d5');
  clickSquare('e4'); clickSquare('d5');
  clickSquare('c7'); clickSquare('c6');
  clickSquare('d5'); clickSquare('c6');
  clickSquare('e7'); clickSquare('e5');
  clickSquare('c6'); clickSquare('b7');
  clickSquare('e5'); clickSquare('e4');
  clickSquare('b7'); clickSquare('a8');

  expect(screen.getByText(/Revive a Piece/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Promote to q/i }));

  expect(clipSpy).toHaveBeenCalledWith('here_we_go_again', expect.any(Number));
  expect(screen.getByText(/Here we go again!/i)).toBeInTheDocument();
});

test('Tic Tac Toe AI victory triggers real Game Over clip and sword variants never repeat back-to-back', () => {
  jest.useFakeTimers();
  jest.spyOn(soundEngine, 'startTicTacToeMusic').mockImplementation(() => {});
  jest.spyOn(soundEngine, 'stopMusic').mockImplementation(() => {});
  jest.spyOn(soundEngine, 'playMove').mockImplementation(() => {});
  const clipSpy = jest.spyOn(soundEngine, 'playRealClip').mockImplementation(() => {});
  jest
    .spyOn(tttUtils, 'getBestMove')
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(4)
    .mockReturnValueOnce(8);

  render(<TicTacToe mode="ai" difficulty="hard" />);

  fireEvent.click(screen.getByRole('button', { name: /Empty cell 2/i }));
  act(() => { jest.advanceTimersByTime(500); });
  fireEvent.click(screen.getByRole('button', { name: /Empty cell 3/i }));
  act(() => { jest.advanceTimersByTime(500); });
  fireEvent.click(screen.getByRole('button', { name: /Empty cell 4/i }));
  act(() => { jest.advanceTimersByTime(700); });

  expect(screen.getByText(/Game Over — AI Wins!/i)).toBeInTheDocument();
  expect(clipSpy).toHaveBeenCalledWith('gameover', expect.any(Number));
  jest.useRealTimers();

  const chosen = [];
  for (let i = 0; i < 10; i++) {
    soundEngine.playSwordCapture();
    chosen.push(soundEngine.lastSwordIdx);
    if (i > 0) {
      expect(chosen[i]).not.toBe(chosen[i - 1]);
    }
  }
});

test('Ludo generates 5 distinct non-overlapping geometric boards (2-6 players) with valid pathways', () => {
  const expectedShapes = { 2: 'stadium', 3: 'triangle', 4: 'cross', 5: 'pentagon', 6: 'hexagon' };
  expect(RAINBOW_COLORS.map((c) => c.hex)).toEqual([
    '#FF2A6D', '#FF8C00', '#FFE600', '#05FFA1', '#00D4FF', '#B026FF',
  ]);

  for (const count of [2, 3, 4, 5, 6]) {
    const board = getLudoBoard(count);
    expect(board.shape).toBe(expectedShapes[count]);
    expect(board.startIndices).toHaveLength(count);
    expect(board.homeEntryIndices).toHaveLength(count);
    expect(board.homeColumns).toHaveLength(count);
    expect(board.bases).toHaveLength(count);

    for (let p = 0; p < count; p++) {
      expect((board.startIndices[p] + board.outerSteps) % board.loopLength).toBe(board.homeEntryIndices[p]);
    }
  }
});

test('Ludo rules enforce roll-6 exit, capture extra turn, blockade protection, and exact roll home', () => {
  const board = getLudoBoard(2);
  let state = createInitialLudoState(
    [
      { name: 'P1', colorId: 'red', isAI: false },
      { name: 'P2', colorId: 'blue', isAI: false },
    ],
    2
  );

  // Rolling 4 from base yields 0 valid moves
  expect(getValidTokenMoves(state, 4)).toHaveLength(0);
  // Rolling 6 from base allows all 4 tokens to spawn
  expect(getValidTokenMoves(state, 6)).toHaveLength(4);

  // Exact roll required near home
  state.players[0].tokens[0] = board.totalSteps - 2;
  expect(getValidTokenMoves(state, 3).some((m) => m.tokenIndex === 0)).toBe(false);
  expect(getValidTokenMoves(state, 2).some((m) => m.tokenIndex === 0 && m.reachedGoal)).toBe(true);

  // Lone opponent on non-safe tile gets captured & grants extra turn
  state.players[0].tokens = [1, -1, -1, -1];
  // Put P2 token at P1's outer index for step 3 (start 0 + 3 = outer 3, which is non-safe; P2 start is 14 -> step = (3 - 14 + 28) = 17)
  state.players[1].tokens = [17, -1, -1, -1];
  state.diceValue = 2;
  state.phase = 'move';
  const capRes = applyLudoMove(state, 0);
  expect(capRes.moveMeta.captures).toHaveLength(1);
  expect(capRes.nextState.players[1].tokens[0]).toBe(-1);
  expect(capRes.nextState.currentTurn).toBe(0); // Extra turn!

  // 2 stacked P2 tokens form a blockade and cannot be captured or passed
  state.players[1].tokens = [17, 17, -1, -1];
  expect(getValidTokenMoves(state, 2).some((m) => m.tokenIndex === 0)).toBe(false);
  expect(getValidTokenMoves(state, 4).some((m) => m.tokenIndex === 0)).toBe(false);
});

test('Ludo enforces strict color-picker rule: 2P shows picker, 3-6P auto-assigns distinct random colors, square blocks, and auto-move', async () => {
  jest.spyOn(soundEngine, 'startLudoMusic').mockImplementation(() => {});
  jest.spyOn(soundEngine, 'stopMusic').mockImplementation(() => {});
  const clipSpy = jest.spyOn(soundEngine, 'playRealClip').mockImplementation(() => {});

  // 2-player Local -> shows manual color picker
  const { container: c2p, unmount: unmount2p } = render(<LudoGame mode="local" playerCount={2} />);
  expect(screen.getByText(/Choose Your Ludo Colors/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Start 1v1 Ludo Match/i }));
  expect(screen.getByRole('img', { name: /1v1 Neon Stadium Ludo Board/i })).toBeInTheDocument();
  // Square pathway blocks are rendered (not circle path blocks)
  expect(c2p.querySelectorAll('[data-testid="ludo-outer-square"]').length).toBe(28);
  expect(c2p.querySelectorAll('[data-testid="ludo-home-square"]').length).toBe(10);
  unmount2p();

  // 5-player Local -> skips color picker, renders Pentagon Star board immediately with square blocks
  const { container: c5p, unmount: unmount5p } = render(<LudoGame mode="local" playerCount={5} />);
  expect(screen.queryByText(/Choose Your Ludo Colors/i)).not.toBeInTheDocument();
  expect(screen.getByRole('img', { name: /5-Player Pentagon Star Ludo Board/i })).toBeInTheDocument();
  expect(c5p.querySelectorAll('[data-testid="ludo-outer-square"]').length).toBe(65);
  unmount5p();

  // 6-player AI -> skips color picker, renders Hexagonal Arena board immediately
  const { unmount: unmount6p } = render(<LudoGame mode="ai" difficulty="hard" playerCount={6} />);
  expect(screen.queryByText(/Choose Your Ludo Colors/i)).not.toBeInTheDocument();
  expect(screen.getByRole('img', { name: /6-Player Hexagonal Arena Ludo Board/i })).toBeInTheDocument();
  unmount6p();

  // Verify dice roll plays the real dice_roll audio clip & auto-moves when only 1 piece option is available
  jest.useFakeTimers();
  jest.spyOn(soundEngine, 'playLudoHop').mockImplementation(() => {});
  // First roll = 6 (spawns 1st piece manually), second roll = 3 (only 1 piece out -> auto-moves!)
  const randSpy = jest.spyOn(Math, 'random').mockReturnValue(0.99); // produces 6
  const { container: cAuto } = render(<LudoGame mode="local" playerCount={2} />);
  fireEvent.click(screen.getByRole('button', { name: /Start 1v1 Ludo Match/i }));
  fireEvent.click(screen.getAllByRole('button', { name: /Roll Dice/i })[0]);
  act(() => { jest.advanceTimersByTime(500); });
  expect(clipSpy).toHaveBeenCalledWith('dice_roll', expect.any(Number));
  // Click first token to spawn it out of base (extra turn granted because rolled 6)
  const clickableTokens = cAuto.querySelectorAll('g[style*="cursor: pointer"]');
  expect(clickableTokens.length).toBe(4);
  await act(async () => {
    fireEvent.click(clickableTokens[0]);
    jest.advanceTimersByTime(300);
  });

  // Now Player 1 has ONLY 1 piece out; roll a 2 (Math.random = 0.2 -> 2)
  randSpy.mockReturnValue(0.2);
  fireEvent.click(screen.getAllByRole('button', { name: /Roll Dice/i })[0]);
  await act(async () => {
    for (let i = 0; i < 6; i++) {
      jest.advanceTimersByTime(100);
      await Promise.resolve();
    }
  });
  // Auto-move kicks in automatically without clicking the token
  expect(screen.getByText(/moving automatically/i)).toBeInTheDocument();
  await act(async () => {
    for (let i = 0; i < 12; i++) {
      jest.advanceTimersByTime(100);
      await Promise.resolve();
    }
  });
  // Turn automatically passed to Player 2 after auto-move completed
  expect(screen.getByTestId('ludo-current-turn')).toHaveTextContent('Player 2');
  jest.useRealTimers();
});
