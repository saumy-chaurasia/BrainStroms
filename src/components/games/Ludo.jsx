import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  RAINBOW_COLORS,
  RAINBOW_COLOR_MAP,
  getRandomDistinctColors,
  getLudoBoard,
  getTokenCoordinates,
} from '../../utils/ludoBoards';
import {
  createInitialLudoState,
  getValidTokenMoves,
  applyLudoMove,
  passTurn,
  chooseBestLudoMove,
} from '../../utils/ludoLogic';
import { SIGNAL_TYPES } from '../../utils/multiplayer';
import soundEngine from '../../utils/soundEngine';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { RefreshIcon, PlusIcon } from '../ui/Icons';

const DICE_PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/**
 * White 3D-style Dice with Black Dots + Tumble-Bounce Roll Animation (stays cleanly on tray)
 */
function WhiteDice({ value, rolling, accentColor, disabled, onRoll, label }) {
  const pips = DICE_PIPS[value || 6] || DICE_PIPS[6];

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Light tray surface */}
      <div
        className="w-28 h-28 rounded-2xl p-3 flex items-center justify-center border-2 transition-all"
        style={{
          background: 'linear-gradient(145deg, #f8fafc, #e2e8f0)',
          borderColor: disabled ? '#cbd5e1' : accentColor,
          boxShadow: disabled
            ? 'inset 0 2px 6px rgba(15,23,42,0.08)'
            : `inset 0 2px 8px rgba(15,23,42,0.08), 0 0 18px ${accentColor}44`,
        }}
      >
        <button
          type="button"
          onClick={onRoll}
          disabled={disabled || rolling}
          aria-label={label || 'Roll Dice'}
          className={`relative w-20 h-20 rounded-2xl p-3 border border-slate-300 transition-all duration-150 flex items-center justify-center focus:outline-none ${
            rolling
              ? 'dice-roll-tumble'
              : disabled
                ? 'opacity-75 cursor-not-allowed'
                : 'hover:scale-105 active:scale-95 cursor-pointer'
          }`}
          style={{
            background: 'linear-gradient(145deg, #ffffff 0%, #f1f5f9 75%, #e2e8f0 100%)',
            boxShadow:
              '0 10px 18px rgba(15, 23, 42, 0.22), inset 0 -3px 5px rgba(15, 23, 42, 0.12), inset 0 2px 4px #ffffff',
          }}
        >
          <div className="grid grid-cols-3 grid-rows-3 gap-1.5 w-full h-full">
            {Array.from({ length: 9 }).map((_, idx) => {
              const active = pips.includes(idx);
              return (
                <div key={idx} className="flex items-center justify-center">
                  {active && (
                    <span
                      className="w-3 h-3 rounded-full bg-slate-900"
                      style={{
                        boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.25), 0 1px 1px rgba(0,0,0,0.25)',
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </button>
      </div>

      <Button
        variant="primary"
        size="sm"
        onClick={onRoll}
        disabled={disabled || rolling}
        style={
          !disabled
            ? {
                background: accentColor,
                color: accentColor === '#FFE600' || accentColor === '#05FFA1' ? '#0f172a' : '#ffffff',
                boxShadow: `0 6px 16px ${accentColor}55`,
              }
            : undefined
        }
      >
        {rolling ? 'Rolling...' : label || 'Roll Dice'}
      </Button>
    </div>
  );
}

function ColorPickerScreen({ mode, onConfirm }) {
  const [p1Color, setP1Color] = useState('red');
  const [p2Color, setP2Color] = useState('blue');

  const p2Label = mode === 'ai' ? 'Computer (AI)' : 'Player 2';

  const selectP1 = (id) => {
    soundEngine.playClick();
    if (id === p2Color) {
      setP2Color(p1Color);
    }
    setP1Color(id);
  };

  const selectP2 = (id) => {
    soundEngine.playClick();
    if (id === p1Color) {
      setP1Color(p2Color);
    }
    setP2Color(id);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl animate-fade-in text-slate-900">
      <div className="text-center mb-6">
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-sky-100 text-sky-700 border border-sky-200 mb-3">
          2-Player Color Selection
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Choose Your Ludo Colors</h2>
        <p className="text-slate-500 text-sm mt-1">
          Pick distinct rainbow colors for the 1v1 Stadium match
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-6 mb-7">
        {/* Player 1 */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between mb-3">
            <span className="font-semibold text-slate-900">Player 1 (You)</span>
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-bold shadow-sm"
              style={{
                backgroundColor: RAINBOW_COLOR_MAP[p1Color].hex,
                color: p1Color === 'yellow' || p1Color === 'green' ? '#0f172a' : '#ffffff',
              }}
            >
              {RAINBOW_COLOR_MAP[p1Color].name}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {RAINBOW_COLORS.map((c) => {
              const selected = p1Color === c.id;
              const taken = p2Color === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectP1(c.id)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold transition-all flex flex-col items-center gap-1.5 ${
                    selected
                      ? 'bg-white border-slate-900 shadow-md scale-105 text-slate-900'
                      : taken
                        ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-55 hover:opacity-85'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full border border-black/15"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Player 2 / AI */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between mb-3">
            <span className="font-semibold text-slate-900">{p2Label}</span>
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-bold shadow-sm"
              style={{
                backgroundColor: RAINBOW_COLOR_MAP[p2Color].hex,
                color: p2Color === 'yellow' || p2Color === 'green' ? '#0f172a' : '#ffffff',
              }}
            >
              {RAINBOW_COLOR_MAP[p2Color].name}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {RAINBOW_COLORS.map((c) => {
              const selected = p2Color === c.id;
              const taken = p1Color === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectP2(c.id)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold transition-all flex flex-col items-center gap-1.5 ${
                    selected
                      ? 'bg-white border-slate-900 shadow-md scale-105 text-slate-900'
                      : taken
                        ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-55 hover:opacity-85'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full border border-black/15"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <Button
          variant="primary"
          size="lg"
          onClick={() => onConfirm([p1Color, p2Color])}
          className="min-w-[220px]"
        >
          Start 1v1 Ludo Match
        </Button>
      </div>
    </div>
  );
}

function buildPlayerConfigs({ mode, playerCount, colors, isMultiplayer, roster, fillWithAI }) {
  return Array.from({ length: playerCount }).map((_, idx) => {
    const colorId = colors[idx];
    if (mode === 'ai') {
      return {
        name: idx === 0 ? 'You' : `Bot ${idx}`,
        colorId,
        isAI: idx !== 0,
      };
    }
    if (isMultiplayer) {
      const isHumanSlot = roster ? idx < roster.length : true;
      return {
        name: isHumanSlot ? `Player ${idx + 1}` : `AI Bot ${idx + 1}`,
        colorId,
        isAI: fillWithAI && !isHumanSlot,
      };
    }
    return {
      name: `Player ${idx + 1}`,
      colorId,
      isAI: false,
    };
  });
}

const isLightColor = (hex) => hex === '#FFE600' || hex === '#05FFA1';

function LudoPinToken({
  x,
  y,
  scale = 1,
  pinSize = 18,
  colorHex,
  isSelectable,
  isBlockade,
  stackCount,
  showCount,
  onClick,
  gradientId,
}) {
  const light = isLightColor(colorHex);
  const ringY = pinSize * 0.56;
  const rx = pinSize * 0.5;
  const ry = pinSize * 0.3;
  // Teardrop / map-pin pointing straight down to (0, ringY - 1)
  const tipY = ringY;
  const headY = -pinSize * 0.52;
  const headR = pinSize * 0.68;
  const gemR = headR * 0.63;
  const borderCol = '#1e293b';

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      onClick={onClick}
      data-testid="ludo-pin-token"
      style={{
        cursor: isSelectable ? 'pointer' : 'default',
        transition: 'transform 110ms ease-out',
      }}
    >
      {/* Pulsing selection ring around the pin's ground ring */}
      {isSelectable && (
        <ellipse
          cx="0"
          cy={ringY}
          rx={rx + 7}
          ry={ry + 5}
          fill="none"
          stroke="#0f172a"
          strokeWidth="2.8"
          strokeDasharray="6 4"
        />
      )}

      {/* Blockade reinforcement ring */}
      {isBlockade && (
        <ellipse
          cx="0"
          cy={ringY}
          rx={rx + 4}
          ry={ry + 2.5}
          fill="none"
          stroke="#0f172a"
          strokeWidth="2.2"
          opacity="0.85"
        />
      )}

      {/* Ground target ring directly underneath the pin tip (matches Image 2) */}
      <ellipse
        cx="0"
        cy={ringY}
        rx={rx}
        ry={ry}
        fill="rgba(15, 23, 42, 0.08)"
        stroke={light ? '#713f12' : colorHex}
        strokeWidth={Math.max(2.2, pinSize * 0.14)}
      />
      <ellipse
        cx="0"
        cy={ringY}
        rx={rx}
        ry={ry}
        fill="none"
        stroke="rgba(15, 23, 42, 0.45)"
        strokeWidth="0.9"
      />

      {/* White glossy teardrop / map-pin body */}
      <path
        d={`
          M 0 ${tipY}
          C ${-pinSize * 0.2} ${tipY - pinSize * 0.34}, ${-headR} ${headY + headR * 0.65}, ${-headR} ${headY}
          A ${headR} ${headR} 0 1 1 ${headR} ${headY}
          C ${headR} ${headY + headR * 0.65}, ${pinSize * 0.2} ${tipY - pinSize * 0.34}, 0 ${tipY}
          Z
        `}
        fill={`url(#${gradientId})`}
        stroke={borderCol}
        strokeWidth={Math.max(1.5, pinSize * 0.09)}
        strokeLinejoin="round"
        filter="url(#lightBoardShadow)"
      />

      {/* Inner colored circular gem */}
      <circle
        cx="0"
        cy={headY}
        r={gemR}
        fill={colorHex}
        stroke={borderCol}
        strokeWidth={Math.max(1.1, pinSize * 0.06)}
      />

      {/* Subtle top specular highlight on the gem */}
      <ellipse
        cx={-gemR * 0.26}
        cy={headY - gemR * 0.28}
        rx={gemR * 0.28}
        ry={gemR * 0.16}
        fill="rgba(255,255,255,0.48)"
        transform={`rotate(-28 ${-gemR * 0.26} ${headY - gemR * 0.28})`}
      />

      {/* Stack counter badge when 2+ tokens share a cell */}
      {showCount && stackCount > 1 && (
        <text
          x="0"
          y={headY + pinSize * 0.18}
          textAnchor="middle"
          fill={light ? '#0f172a' : '#ffffff'}
          fontSize={Math.max(9, pinSize * 0.56)}
          fontWeight="900"
        >
          {stackCount}
        </text>
      )}
    </g>
  );
}

export default function LudoGame({
  mode = 'local',
  difficulty = 'medium',
  playerCount = 4,
  onGameEnd,
  onMoveRecord,
  onNewMatch,
  isMultiplayer = false,
  isHost = true,
  transport = null,
  roster = null,
  fillWithAI = false,
  startPayload = null,
  scores: externalScores,
  updateScores: externalUpdateScores,
}) {
  const requiresColorPicker = playerCount === 2 && !isMultiplayer && (mode === 'local' || mode === 'ai');

  const [pickedColors, setPickedColors] = useState(() => {
    if (requiresColorPicker) return null;
    if (startPayload?.colors) return startPayload.colors;
    return getRandomDistinctColors(playerCount);
  });

  const [gameState, setGameState] = useState(() => {
    if (!pickedColors) return null;
    const cfgs = buildPlayerConfigs({
      mode,
      playerCount,
      colors: pickedColors,
      isMultiplayer,
      roster,
      fillWithAI,
    });
    return createInitialLudoState(cfgs, playerCount);
  });

  const [rolling, setRolling] = useState(false);
  const [displayDice, setDisplayDice] = useState(6);
  const [statusBanner, setStatusBanner] = useState(null);
  const [captureBursts, setCaptureBursts] = useState([]);
  const [winParticles, setWinParticles] = useState([]);
  const [animatingToken, setAnimatingToken] = useState(null);
  const [localScores, setLocalScores] = useState({ wins: 0, losses: 0, matches: 0 });

  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const animatingRef = useRef(false);
  const autoMoveLockRef = useRef(null);
  const scores = externalScores || localScores;

  const board = useMemo(() => getLudoBoard(playerCount), [playerCount]);

  const localMpPlayerIndex = useMemo(() => {
    if (!isMultiplayer) return null;
    if (transport?.localPlayerIndex !== undefined) return transport.localPlayerIndex;
    return isHost ? 0 : 1;
  }, [isHost, isMultiplayer, transport]);

  useEffect(() => {
    soundEngine.startLudoMusic();
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  useEffect(() => {
    if (isMultiplayer && isHost && transport && pickedColors && gameState) {
      transport.send(SIGNAL_TYPES.GAME_STATE, {
        colors: pickedColors,
        state: gameState,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMultiplayer, isHost, transport]);

  const showToast = useCallback((msg, duration = 2200) => {
    setStatusBanner(msg);
    setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, duration);
  }, []);

  const triggerCaptureBurst = useCallback((coordsList) => {
    if (!coordsList || coordsList.length === 0) return;
    const bursts = coordsList.map((c, idx) => ({
      id: `${Date.now()}_${idx}`,
      x: c.x,
      y: c.y,
      color: RAINBOW_COLOR_MAP[c.colorId]?.hex || '#00D4FF',
    }));
    setCaptureBursts((prev) => [...prev, ...bursts]);
    setTimeout(() => {
      setCaptureBursts((prev) => prev.filter((b) => !bursts.some((n) => n.id === b.id)));
    }, 750);
  }, []);

  const triggerWinCelebration = useCallback((winnerColorHex) => {
    const particles = Array.from({ length: 34 }, (_, i) => ({
      id: i,
      left: `${5 + Math.random() * 90}%`,
      delay: `${Math.random() * 0.45}s`,
      color: i % 3 === 0 ? winnerColorHex : RAINBOW_COLORS[i % RAINBOW_COLORS.length].hex,
      size: 6 + Math.floor(Math.random() * 7),
    }));
    setWinParticles(particles);
  }, []);

  const recordOutcome = useCallback((winnerIdx) => {
    const winnerPlayer = stateRef.current?.players[winnerIdx];
    const winnerColor = RAINBOW_COLOR_MAP[winnerPlayer?.colorId]?.hex || '#00D4FF';
    triggerWinCelebration(winnerColor);

    const humanWon =
      mode === 'local'
        ? true
        : mode === 'ai'
          ? winnerIdx === 0
          : winnerIdx === localMpPlayerIndex;

    if (humanWon) {
      soundEngine.playWinCheer();
    } else {
      soundEngine.playGameOver();
    }

    if (externalUpdateScores) {
      externalUpdateScores('ludo', (prev) => ({
        wins: (prev?.wins ?? 0) + (humanWon ? 1 : 0),
        losses: (prev?.losses ?? 0) + (humanWon ? 0 : 1),
        matches: (prev?.matches ?? 0) + 1,
      }));
    } else {
      setLocalScores((prev) => ({
        wins: prev.wins + (humanWon ? 1 : 0),
        losses: prev.losses + (humanWon ? 0 : 1),
        matches: prev.matches + 1,
      }));
    }

    onGameEnd?.(
      mode === 'ai'
        ? (winnerIdx === 0 ? 'player1' : 'ai')
        : isMultiplayer
          ? (winnerIdx === localMpPlayerIndex ? 'player1' : 'opponent')
          : `player${winnerIdx + 1}`
    );
  }, [externalUpdateScores, isMultiplayer, localMpPlayerIndex, mode, onGameEnd, triggerWinCelebration]);

  const executeTokenMove = useCallback(async (tokenIndex, fromRemote = false) => {
    const cur = stateRef.current;
    if (!cur || cur.phase !== 'move' || animatingRef.current) return;

    const applied = applyLudoMove(cur, tokenIndex);
    if (!applied) return;

    const { nextState, moveMeta } = applied;
    animatingRef.current = true;

    if (!fromRemote && isMultiplayer && transport) {
      transport.send(SIGNAL_TYPES.MOVE, { kind: 'move', tokenIndex });
    }

    const movingPlayerIdx = moveMeta.playerIndex;
    for (let i = 0; i < moveMeta.steps.length; i++) {
      setAnimatingToken({
        playerIndex: movingPlayerIdx,
        tokenIndex,
        step: moveMeta.steps[i],
      });
      soundEngine.playLudoHop(i);
      // eslint-disable-next-line no-await-in-loop
      await new Promise((res) => setTimeout(res, 115));
    }

    setAnimatingToken(null);
    animatingRef.current = false;
    setGameState(nextState);
    onMoveRecord?.({ player: movingPlayerIdx, tokenIndex, dice: cur.diceValue, timestamp: Date.now() });

    if (moveMeta.capturedCoords.length > 0) {
      soundEngine.playElectricCapture();
      triggerCaptureBurst(moveMeta.capturedCoords);
      showToast('⚡ Knocked opponent back to base! Bonus roll!', 2400);
    } else if (moveMeta.reachedGoal) {
      soundEngine.playGoalReached();
      if (!moveMeta.won) showToast('★ Token reached center home! Bonus roll!', 2000);
    } else if (moveMeta.extraTurn) {
      showToast('🎲 Rolled a 6! Bonus roll!', 1800);
    }

    if (moveMeta.won) {
      recordOutcome(movingPlayerIdx);
    }
  }, [isMultiplayer, onMoveRecord, recordOutcome, showToast, transport, triggerCaptureBurst]);

  const executeDiceRoll = useCallback((forcedValue = null, fromRemote = false) => {
    const cur = stateRef.current;
    if (!cur || cur.phase !== 'roll' || rolling || animatingRef.current) return;

    const rolled = forcedValue ?? (Math.floor(Math.random() * 6) + 1);
    setRolling(true);
    soundEngine.playDiceRoll();

    if (!fromRemote && isMultiplayer && transport) {
      transport.send(SIGNAL_TYPES.MOVE, { kind: 'roll', diceValue: rolled });
    }

    let ticks = 0;
    const spinInterval = setInterval(() => {
      ticks += 1;
      setDisplayDice(Math.floor(Math.random() * 6) + 1);
      if (ticks >= 7) {
        clearInterval(spinInterval);
        setRolling(false);
        setDisplayDice(rolled);

        const activeState = stateRef.current;
        if (!activeState) return;
        const withDice = {
          ...activeState,
          diceValue: rolled,
          phase: 'move',
        };
        const valid = getValidTokenMoves(withDice, rolled);
        if (valid.length === 0) {
          setGameState(withDice);
          showToast(`${activeState.players[activeState.currentTurn].name} rolled ${rolled} — no valid moves`, 1400);
          setTimeout(() => {
            setGameState((latest) => (latest && latest.phase === 'move' ? passTurn(latest) : latest));
          }, 680);
        } else {
          setGameState(withDice);
        }
      }
    }, 55);
  }, [isMultiplayer, rolling, showToast, transport]);

  // Multiplayer messages
  useEffect(() => {
    if (!isMultiplayer || !transport) return undefined;
    return transport.subscribe((data) => {
      if (data.type === SIGNAL_TYPES.GAME_STATE && !isHost) {
        if (data.payload?.colors) setPickedColors(data.payload.colors);
        if (data.payload?.state) setGameState(data.payload.state);
      } else if (data.type === SIGNAL_TYPES.MOVE) {
        const p = data.payload;
        if (p?.kind === 'roll') {
          executeDiceRoll(p.diceValue, true);
        } else if (p?.kind === 'move') {
          executeTokenMove(p.tokenIndex, true);
        }
      } else if (data.type === SIGNAL_TYPES.REMATCH && data.payload?.colors) {
        const nextCfgs = buildPlayerConfigs({
          mode,
          playerCount,
          colors: data.payload.colors,
          isMultiplayer,
          roster,
          fillWithAI,
        });
        setPickedColors(data.payload.colors);
        setGameState(createInitialLudoState(nextCfgs, playerCount));
        setWinParticles([]);
        setStatusBanner(null);
      }
    });
  }, [executeDiceRoll, executeTokenMove, fillWithAI, isHost, isMultiplayer, mode, playerCount, roster, transport]);

  // Automated AI turns
  useEffect(() => {
    if (!gameState || gameState.phase === 'finished' || rolling || animatingRef.current) return;
    const currentPlayer = gameState.players[gameState.currentTurn];
    if (!currentPlayer?.isAI) return;
    if (isMultiplayer && !isHost) return;

    if (gameState.phase === 'roll') {
      const timer = setTimeout(() => {
        executeDiceRoll();
      }, 460);
      return () => clearTimeout(timer);
    }

    if (gameState.phase === 'move' && gameState.diceValue) {
      const valid = getValidTokenMoves(gameState, gameState.diceValue);
      if (valid.length === 0) return;
      const timer = setTimeout(() => {
        const best = chooseBestLudoMove(gameState, difficulty);
        if (best) executeTokenMove(best.tokenIndex);
      }, 420);
      return () => clearTimeout(timer);
    }
  }, [difficulty, executeDiceRoll, executeTokenMove, gameState, isHost, isMultiplayer, rolling]);

  const currentPlayer = gameState ? gameState.players[gameState.currentTurn] : null;
  const currentColor = currentPlayer ? RAINBOW_COLOR_MAP[currentPlayer.colorId] : RAINBOW_COLORS[0];
  const isHumanTurn = Boolean(
    gameState &&
      currentPlayer &&
      gameState.phase !== 'finished' &&
      !currentPlayer.isAI &&
      (!isMultiplayer || gameState.currentTurn === localMpPlayerIndex)
  );

  const validMoves = useMemo(() => {
    if (!gameState || gameState.phase !== 'move' || !isHumanTurn) return [];
    return getValidTokenMoves(gameState, gameState.diceValue);
  }, [gameState, isHumanTurn]);

  const validTokenSet = useMemo(
    () => new Set(validMoves.map((m) => m.tokenIndex)),
    [validMoves]
  );

  // Auto-move automatically when human player has only ONE valid piece/move option (e.g., only one piece out)
  useEffect(() => {
    if (!gameState || gameState.phase !== 'move' || !isHumanTurn || rolling || animatingRef.current) {
      return;
    }
    if (validMoves.length !== 1) return;

    const turnSig = `${gameState.turnNumber}_${gameState.currentTurn}_${gameState.diceValue}_${validMoves[0].tokenIndex}`;
    if (autoMoveLockRef.current === turnSig) return;
    autoMoveLockRef.current = turnSig;

    const timer = setTimeout(() => {
      executeTokenMove(validMoves[0].tokenIndex);
    }, 320);
    return () => clearTimeout(timer);
  }, [executeTokenMove, gameState, isHumanTurn, rolling, validMoves]);

  const positionedTokens = useMemo(() => {
    if (!gameState) return [];
    const groups = new Map();

    gameState.players.forEach((p) => {
      p.tokens.forEach((rawStep, tIdx) => {
        const effectiveStep =
          animatingToken &&
          animatingToken.playerIndex === p.index &&
          animatingToken.tokenIndex === tIdx
            ? animatingToken.step
            : rawStep;

        const pos = getTokenCoordinates(board, p.index, tIdx, effectiveStep);
        if (!groups.has(pos.nodeId)) groups.set(pos.nodeId, []);
        groups.get(pos.nodeId).push({
          playerIndex: p.index,
          tokenIndex: tIdx,
          colorId: p.colorId,
          step: effectiveStep,
          x: pos.x,
          y: pos.y,
          zone: pos.zone,
        });
      });
    });

    const result = [];
    groups.forEach((items) => {
      const countsByPlayer = {};
      items.forEach((it) => {
        countsByPlayer[it.playerIndex] = (countsByPlayer[it.playerIndex] || 0) + 1;
      });

      const n = items.length;
      const spread = n === 1 ? 0 : Math.min(12, board.cellRadius * 0.45);

      items.forEach((item, idx) => {
        let dx = 0;
        let dy = 0;
        if (n > 1 && item.zone !== 'base') {
          const ang = (idx * 2 * Math.PI) / n - Math.PI / 4;
          dx = Math.cos(ang) * spread;
          dy = Math.sin(ang) * spread;
        }
        result.push({
          ...item,
          drawX: item.x + dx,
          drawY: item.y + dy,
          scale: n > 1 && item.zone !== 'base' ? 0.78 : 1,
          isBlockade: item.zone === 'outer' && countsByPlayer[item.playerIndex] >= 2,
          stackCount: countsByPlayer[item.playerIndex],
        });
      });
    });

    // Natural 2.5D depth order so lower pins overlap higher pins cleanly
    result.sort((a, b) => a.drawY - b.drawY);
    return result;
  }, [animatingToken, board, gameState]);

  const handleStartWithPickedColors = useCallback((colors) => {
    setPickedColors(colors);
    const cfgs = buildPlayerConfigs({
      mode,
      playerCount,
      colors,
      isMultiplayer,
      roster,
      fillWithAI,
    });
    setGameState(createInitialLudoState(cfgs, playerCount));
    setWinParticles([]);
    setStatusBanner(null);
  }, [fillWithAI, isMultiplayer, mode, playerCount, roster]);

  const handleRestartMatch = useCallback(() => {
    soundEngine.playClick();
    autoMoveLockRef.current = null;
    if (requiresColorPicker) {
      setPickedColors(null);
      setGameState(null);
      setWinParticles([]);
      setStatusBanner(null);
      onNewMatch?.();
      return;
    }

    const nextColors = getRandomDistinctColors(playerCount);
    const cfgs = buildPlayerConfigs({
      mode,
      playerCount,
      colors: nextColors,
      isMultiplayer,
      roster,
      fillWithAI,
    });
    setPickedColors(nextColors);
    setGameState(createInitialLudoState(cfgs, playerCount));
    setWinParticles([]);
    setStatusBanner(null);
    if (isMultiplayer && isHost && transport) {
      transport.send(SIGNAL_TYPES.REMATCH, { colors: nextColors });
    }
    onNewMatch?.();
  }, [fillWithAI, isHost, isMultiplayer, mode, onNewMatch, playerCount, requiresColorPicker, roster, transport]);

  if (!pickedColors || !gameState) {
    return <ColorPickerScreen mode={mode} onConfirm={handleStartWithPickedColors} />;
  }

  // Sharp edge-to-edge square block dimensions (rx = 0, no curved vertices!)
  const squareSize = board.cellSize || (board.shape === 'cross' ? 1000 / 15 : board.cellRadius * 2);
  const squareRx = 0;
  const pinSize = Math.max(13, Math.min(22, squareSize * 0.38));

  const renderCenterGoal = () => {
    if (board.shape === 'cross') {
      const s = 1000 / 15;
      const left = 6 * s;
      const right = 9 * s;
      const top = 6 * s;
      const bottom = 9 * s;
      const cx = 500;
      const cy = 500;
      const wedges = [
        `${left},${bottom} ${right},${bottom} ${cx},${cy}`,
        `${left},${top} ${left},${bottom} ${cx},${cy}`,
        `${left},${top} ${right},${top} ${cx},${cy}`,
        `${right},${top} ${right},${bottom} ${cx},${cy}`,
      ];
      return (
        <g>
          {wedges.map((pts, i) => {
            const c = RAINBOW_COLOR_MAP[gameState.players[i].colorId];
            return (
              <polygon
                key={i}
                points={pts}
                fill={c.hex}
                stroke="#0f172a"
                strokeWidth="2"
              />
            );
          })}
          <circle cx={cx} cy={cy} r="24" fill="#ffffff" stroke="#0f172a" strokeWidth="2.8" />
          <text x={cx} y={cy + 7} textAnchor="middle" fill="#0f172a" fontSize="20" fontWeight="bold">★</text>
        </g>
      );
    }

    if (board.shape === 'stadium') {
      const cx = 500;
      const cy = 500;
      const half = squareSize / 2;
      const c0 = RAINBOW_COLOR_MAP[gameState.players[0].colorId];
      const c1 = RAINBOW_COLOR_MAP[gameState.players[1].colorId];
      return (
        <g>
          <polygon
            points={`${cx - half},${cy + half} ${cx + half},${cy + half} ${cx},${cy}`}
            fill={c0.hex}
            stroke="#0f172a"
            strokeWidth="2"
          />
          <polygon
            points={`${cx - half},${cy - half} ${cx + half},${cy - half} ${cx},${cy}`}
            fill={c1.hex}
            stroke="#0f172a"
            strokeWidth="2"
          />
          <polygon
            points={`${cx - half},${cy - half} ${cx - half},${cy + half} ${cx},${cy}`}
            fill="#e2e8f0"
            stroke="#0f172a"
            strokeWidth="1.8"
          />
          <polygon
            points={`${cx + half},${cy - half} ${cx + half},${cy + half} ${cx},${cy}`}
            fill="#e2e8f0"
            stroke="#0f172a"
            strokeWidth="1.8"
          />
          <circle cx={cx} cy={cy} r="17" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
          <text x={cx} y={cy + 5.5} textAnchor="middle" fill="#0f172a" fontSize="15" fontWeight="bold">★</text>
        </g>
      );
    }

    const cx = 500;
    const cy = 500;
    const r = board.rGoal || 82;
    const startRad = ((board.startAngleDeg ?? -90) * Math.PI) / 180;
    const stepRad = (2 * Math.PI) / playerCount;

    return (
      <g>
        {gameState.players.map((p, k) => {
          const a1 = startRad + (k - 0.5) * stepRad;
          const a2 = startRad + (k + 0.5) * stepRad;
          const x1 = cx + Math.cos(a1) * r;
          const y1 = cy + Math.sin(a1) * r;
          const x2 = cx + Math.cos(a2) * r;
          const y2 = cy + Math.sin(a2) * r;
          const c = RAINBOW_COLOR_MAP[p.colorId];
          return (
            <polygon
              key={k}
              points={`${cx},${cy} ${x1},${y1} ${x2},${y2}`}
              fill={c.hex}
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          );
        })}
        <circle cx={cx} cy={cy} r="20" fill="#ffffff" stroke="#0f172a" strokeWidth="2.8" />
        <text x={cx} y={cy + 6.5} textAnchor="middle" fill="#0f172a" fontSize="17" fontWeight="bold">★</text>
      </g>
    );
  };

  return (
    <div className="relative w-full max-w-6xl mx-auto flex flex-col gap-5">
      {/* Celebratory particles overlay on win */}
      {winParticles.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          {winParticles.map((pt) => (
            <span
              key={pt.id}
              className="absolute top-0 rounded-full animate-bounce"
              style={{
                left: pt.left,
                width: `${pt.size}px`,
                height: `${pt.size}px`,
                backgroundColor: pt.color,
                boxShadow: `0 0 12px ${pt.color}`,
                animationDuration: '1.2s',
                animationDelay: pt.delay,
                transform: `translateY(${15 + (pt.id % 6) * 14}vh)`,
              }}
            />
          ))}
        </div>
      )}

      {/* Light Theme Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/95 border border-slate-200 rounded-2xl px-4 py-3 shadow-sm text-slate-800">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200">
            {board.title}
          </span>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            {playerCount} Players
          </span>
          <span className="text-xs text-slate-500">
            Roll 6 to exit • ★ Safe Zones • Stack 2 for Blockade • Exact roll to Home
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-mono mr-1">
            W:{scores.wins ?? 0} L:{scores.losses ?? 0}
          </span>
          <Button variant="secondary" size="sm" onClick={handleRestartMatch} leftIcon={<RefreshIcon />} className="!bg-slate-100 !text-slate-800 !border-slate-300 hover:!bg-slate-200">
            Restart
          </Button>
          <Button variant="primary" size="sm" onClick={handleRestartMatch} leftIcon={<PlusIcon />}>
            New Match
          </Button>
        </div>
      </div>

      {/* Main Light-Theme Ludo Arena */}
      <div className="grid lg:grid-cols-[1fr_310px] gap-6 items-start">
        {/* Light Board SVG with Square Pathway Blocks */}
        <div className="relative w-full max-w-[660px] mx-auto aspect-square rounded-3xl p-2.5 sm:p-3.5 bg-white border-2 border-slate-200 shadow-[0_20px_50px_rgba(15,23,42,0.14)]">
          <svg
            viewBox="0 0 1000 1000"
            className="w-full h-full select-none"
            role="img"
            aria-label={`${board.title} Ludo Board`}
          >
            <defs>
              <filter id="lightBoardShadow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="rgba(15,23,42,0.28)" />
              </filter>
              <linearGradient id="ludoPinWhiteGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="60%" stopColor="#f1f5f9" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
            </defs>

            {/* Clean Light Board Surface */}
            <rect x="4" y="4" width="992" height="992" rx="28" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2.5" />

            {/* Subtle light blueprint grid lines */}
            <g stroke="rgba(15,23,42,0.05)" strokeWidth="1">
              {Array.from({ length: 19 }).map((_, i) => {
                const pos = ((i + 1) * 1000) / 20;
                return (
                  <g key={i}>
                    <line x1={pos} y1="8" x2={pos} y2="992" />
                    <line x1="8" y1={pos} x2="992" y2={pos} />
                  </g>
                );
              })}
            </g>

            {/* Solid Colored Connector Bars from Home Column straight into Central Home Polygon */}
            {board.homeColumns.map((col, pIdx) => {
              const pColor = RAINBOW_COLOR_MAP[gameState.players[pIdx].colorId];
              const innerHomeCell = col[col.length - 1];
              const goalCell = board.goals[pIdx];
              return (
                <line
                  key={`hc-connector-${pIdx}`}
                  x1={innerHomeCell.x}
                  y1={innerHomeCell.y}
                  x2={goalCell.x}
                  y2={goalCell.y}
                  stroke={pColor.hex}
                  strokeWidth={Math.max(8, squareSize * 0.22)}
                  strokeLinecap="square"
                />
              );
            })}

            {/* Enlarged Home Bases (Image 1 Style in Light Theme: Thick Colored Frame + Large White Interior + 4 Hollow Colored Rings) */}
            {board.bases.map((base, pIdx) => {
              const p = gameState.players[pIdx];
              const c = RAINBOW_COLOR_MAP[p.colorId];
              const light = isLightColor(c.hex);
              const isTurn = gameState.currentTurn === pIdx && gameState.phase !== 'finished';
              const isCross = board.shape === 'cross';
              const outerRx = isCross ? 0 : 28;
              const innerRx = isCross ? 18 : 22;
              const frameThick = Math.max(20, Math.round(base.width * 0.145));
              const innerTop = base.cy - base.height / 2 + (isCross ? frameThick * 0.78 : frameThick);
              const innerH = base.height - (isCross ? frameThick * 2.08 : frameThick * 2);
              const innerW = base.width - (isCross ? frameThick * 1.56 : frameThick * 2);
              const innerLeft = base.cx - innerW / 2;
              const ringR = Math.max(15, Math.min(34, innerW * 0.165));
              const ringStroke = Math.max(6, ringR * 0.34);

              return (
                <g key={`base-${pIdx}`}>
                  {/* Outer thick colored base block */}
                  <rect
                    x={base.cx - base.width / 2}
                    y={base.cy - base.height / 2}
                    width={base.width}
                    height={base.height}
                    rx={outerRx}
                    fill={c.hex}
                    stroke={isTurn ? '#0f172a' : 'rgba(15,23,42,0.28)'}
                    strokeWidth={isTurn ? 5 : 2}
                    filter={isTurn ? 'url(#lightBoardShadow)' : undefined}
                  />
                  {/* Large crisp white inner yard */}
                  <rect
                    x={innerLeft}
                    y={innerTop}
                    width={innerW}
                    height={innerH}
                    rx={innerRx}
                    fill="#ffffff"
                    stroke="rgba(15,23,42,0.12)"
                    strokeWidth="1.5"
                  />
                  {/* 4 spacious hollow colored ring slots */}
                  {base.slots.map((slot, sIdx) => (
                    <circle
                      key={`slot-${pIdx}-${sIdx}`}
                      cx={slot.x}
                      cy={slot.y}
                      r={ringR}
                      fill="#ffffff"
                      stroke={c.hex}
                      strokeWidth={ringStroke}
                    />
                  ))}
                  {/* Player name label: inside bottom colored band on 4P cross, cleanly underneath base on all other maps */}
                  <text
                    x={base.cx}
                    y={isCross ? base.cy + base.height / 2 - 26 : base.cy + base.height / 2 + 23}
                    textAnchor="middle"
                    fill={isCross ? (light ? '#0f172a' : '#ffffff') : '#0f172a'}
                    fontSize={isCross ? 19 : 18}
                    fontWeight="800"
                  >
                    {p.name}
                  </text>
                </g>
              );
            })}

            {/* Outer Loop SHARP-CORNERED SQUARE Blocks (stuck edge-to-edge, zero rx) */}
            {board.outer.map((cell) => {
              const isStart = cell.startOf >= 0;
              const startColor = isStart ? RAINBOW_COLOR_MAP[gameState.players[cell.startOf].colorId] : null;
              const isEntry = cell.homeEntryOf >= 0;
              const entryColor = isEntry ? RAINBOW_COLOR_MAP[gameState.players[cell.homeEntryOf].colorId] : null;
              const coloredFill = isStart ? startColor.hex : isEntry ? entryColor.hex : null;
              const lightColored = coloredFill ? isLightColor(coloredFill) : false;

              const fill = coloredFill
                ? coloredFill
                : cell.isSafe
                  ? '#e2e8f0'
                  : '#ffffff';
              const stroke = coloredFill
                ? '#334155'
                : cell.isSafe
                  ? '#64748b'
                  : '#64748b';

              const half = squareSize / 2;
              const rot = cell.angle || 0;

              return (
                <g
                  key={`outer-${cell.index}`}
                  transform={`translate(${cell.x}, ${cell.y}) rotate(${rot})`}
                  data-testid="ludo-outer-square"
                >
                  <rect
                    x={-half}
                    y={-half}
                    width={squareSize}
                    height={squareSize}
                    rx={squareRx}
                    ry={squareRx}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={coloredFill ? 1.8 : 1.5}
                    shapeRendering="geometricPrecision"
                  />
                  {/* Home entry tip cell: crisp sharp white square inset (matches Image 1) */}
                  {isEntry && (
                    <rect
                      x={-half * 0.42}
                      y={-half * 0.42}
                      width={squareSize * 0.42}
                      height={squareSize * 0.42}
                      rx="0"
                      fill="#ffffff"
                      stroke={lightColored ? '#334155' : 'none'}
                      strokeWidth={lightColored ? 1 : 0}
                    />
                  )}
                  {/* Safe zone star */}
                  {cell.isSafe && (
                    <text
                      x="0"
                      y={squareSize * 0.16}
                      textAnchor="middle"
                      fill={isStart ? (lightColored ? '#0f172a' : '#ffffff') : '#64748b'}
                      fontSize={Math.max(13, squareSize * 0.48)}
                      fontWeight="800"
                      transform={`rotate(${-rot})`}
                    >
                      ★
                    </text>
                  )}
                </g>
              );
            })}

            {/* Private Colored Home Column SHARP-CORNERED SQUARE Blocks (stuck edge-to-edge) */}
            {board.homeColumns.map((col, pIdx) => {
              const c = RAINBOW_COLOR_MAP[gameState.players[pIdx].colorId];
              const hcSize = squareSize;
              const half = hcSize / 2;
              return col.map((cell, cIdx) => (
                <g
                  key={`hc-${pIdx}-${cIdx}`}
                  transform={`translate(${cell.x}, ${cell.y}) rotate(${cell.angle || 0})`}
                  data-testid="ludo-home-square"
                >
                  <rect
                    x={-half}
                    y={-half}
                    width={hcSize}
                    height={hcSize}
                    rx={squareRx}
                    ry={squareRx}
                    fill={c.hex}
                    stroke="#334155"
                    strokeWidth="1.6"
                  />
                </g>
              ));
            })}

            {/* Center Finish Goal */}
            {renderCenterGoal()}

            {/* Animated Teardrop / Map-Pin Ludo Pieces (Image 2 style) */}
            {positionedTokens.map((tok) => {
              const c = RAINBOW_COLOR_MAP[tok.colorId];
              const isSelectable =
                isHumanTurn &&
                gameState.phase === 'move' &&
                tok.playerIndex === gameState.currentTurn &&
                validTokenSet.has(tok.tokenIndex);
              const baseBoost = tok.zone === 'base' ? 1.18 : 1;

              return (
                <LudoPinToken
                  key={`tok-${tok.playerIndex}-${tok.tokenIndex}`}
                  x={tok.drawX}
                  y={tok.drawY}
                  scale={tok.scale * baseBoost}
                  pinSize={pinSize}
                  colorHex={c.hex}
                  isSelectable={isSelectable}
                  isBlockade={tok.isBlockade}
                  stackCount={tok.stackCount}
                  showCount={tok.zone !== 'base'}
                  onClick={() => isSelectable && executeTokenMove(tok.tokenIndex)}
                  gradientId="ludoPinWhiteGrad"
                />
              );
            })}

            {/* Electric Capture Burst FX */}
            {captureBursts.map((b) => (
              <g key={b.id} transform={`translate(${b.x}, ${b.y})`} pointerEvents="none">
                <circle r="36" fill="none" stroke="#0284c7" strokeWidth="4" className="animate-ping" />
                <circle r="24" fill="none" stroke={b.color} strokeWidth="3.5" />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <line
                    key={deg}
                    x1="0"
                    y1="-14"
                    x2="0"
                    y2="-42"
                    stroke="#0ea5e9"
                    strokeWidth="3"
                    strokeLinecap="round"
                    transform={`rotate(${deg})`}
                  />
                ))}
              </g>
            ))}
          </svg>
        </div>

        {/* Right Light-Theme Control Column */}
        <div className="flex flex-col gap-4">
          {/* Active Turn & White 3D Dice Card */}
          <div
            className="rounded-2xl p-5 bg-white/95 border-2 shadow-lg flex flex-col items-center gap-4 text-center transition-all duration-300 text-slate-900"
            style={{
              borderColor: currentColor.hex,
              boxShadow: `0 10px 30px rgba(15,23,42,0.08), 0 0 20px ${currentColor.hex}22`,
            }}
          >
            {gameState.phase === 'finished' ? (
              <div className="space-y-3 py-2">
                <div className="text-5xl animate-bounce">🏆</div>
                <h3 className="text-2xl font-bold text-slate-900">
                  {gameState.players[gameState.winner].name} Wins!
                </h3>
                <p className="text-xs text-slate-600">
                  All 4 pieces reached the center home!
                </p>
                <Button variant="primary" size="md" onClick={handleRestartMatch} className="w-full">
                  Play Again
                </Button>
              </div>
            ) : (
              <>
                <div>
                  <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                    Current Turn
                  </span>
                  <div className="flex items-center justify-center gap-2 mt-1">
                    <span
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: currentColor.hex }}
                    />
                    <span
                      data-testid="ludo-current-turn"
                      className="text-xl font-bold text-slate-900"
                    >
                      {currentPlayer.name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {currentPlayer.isAI
                      ? 'AI is taking its turn...'
                      : !isHumanTurn
                        ? 'Waiting for remote player...'
                        : gameState.phase === 'roll'
                          ? 'Click the white dice to roll'
                          : validMoves.length === 1
                            ? `Rolled ${gameState.diceValue} — moving automatically...`
                            : validMoves.length > 1
                              ? `Rolled ${gameState.diceValue} — pick a piece to move!`
                              : `Rolled ${gameState.diceValue}`}
                  </p>
                </div>

                <WhiteDice
                  value={displayDice}
                  rolling={rolling}
                  accentColor={currentColor.hex}
                  disabled={!isHumanTurn || gameState.phase !== 'roll'}
                  onRoll={() => executeDiceRoll()}
                  label={gameState.phase === 'move' ? `Rolled ${gameState.diceValue}` : 'Roll Dice'}
                />

                {statusBanner && (
                  <div className="w-full px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold animate-fade-in">
                    {statusBanner}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Players & Progress */}
          <div className="rounded-2xl p-4 bg-white/95 border border-slate-200 shadow-sm space-y-2.5 text-slate-900">
            <h3 className="text-xs uppercase tracking-wider text-slate-500 font-semibold px-1">
              Players ({playerCount})
            </h3>
            {gameState.players.map((p) => {
              const c = RAINBOW_COLOR_MAP[p.colorId];
              const isTurn = gameState.currentTurn === p.index && gameState.phase !== 'finished';
              return (
                <div
                  key={p.index}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all ${
                    isTurn ? 'bg-slate-50 border-slate-400 shadow-sm' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full flex-shrink-0 border border-black/15"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {p.name}
                    </span>
                    {p.isAI && <Badge variant="outline" size="sm" className="!border-slate-300 !text-slate-600">AI</Badge>}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {p.tokens.map((st, idx) => (
                      <span
                        key={idx}
                        className="w-2.5 h-2.5 rounded-full border"
                        style={{
                          backgroundColor: st >= board.totalSteps ? c.hex : st >= 0 ? `${c.hex}66` : 'transparent',
                          borderColor: c.hex,
                        }}
                        title={
                          st >= board.totalSteps
                            ? 'Home'
                            : st >= 0
                              ? 'On Track'
                              : 'In Base'
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
