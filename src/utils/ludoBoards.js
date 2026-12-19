/**
 * Dynamic Ludo Board Geometries & Pathway Graphs (2, 3, 4, 5, and 6 Players)
 * Normalized 1000 x 1000 SVG coordinate space.
 * Each player count generates a distinct geometric board and mathematically verified pathway.
 */

export const RAINBOW_COLORS = [
  { id: 'red', name: 'Red', hex: '#FF2A6D', glow: 'rgba(255, 42, 109, 0.7)' },
  { id: 'orange', name: 'Orange', hex: '#FF8C00', glow: 'rgba(255, 140, 0, 0.7)' },
  { id: 'yellow', name: 'Yellow', hex: '#FFE600', glow: 'rgba(255, 230, 0, 0.7)' },
  { id: 'green', name: 'Green', hex: '#05FFA1', glow: 'rgba(5, 255, 161, 0.7)' },
  { id: 'blue', name: 'Blue', hex: '#00D4FF', glow: 'rgba(0, 212, 255, 0.7)' },
  { id: 'violet', name: 'Violet', hex: '#B026FF', glow: 'rgba(176, 38, 255, 0.7)' },
];

export const RAINBOW_COLOR_MAP = Object.fromEntries(RAINBOW_COLORS.map((c) => [c.id, c]));

export function getRandomDistinctColors(count) {
  const pool = [...RAINBOW_COLORS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((c) => c.id);
}

/**
 * 2-Player Board: Sharp-Grid Dual-Lane Arena (Flush edge-to-edge square blocks)
 * 28-cell outer loop (fast 1v1 combat) + 5-cell home columns + central split goal.
 * Route invariants preserved: loopLength=28, startIndices=[0,14], homeEntryIndices=[25,11], safeIndices=[0,4,14,18]
 */
function build2PlayerBoard() {
  const S = 66;
  const cell = (col, row) => ({
    x: 500 + col * S,
    y: 500 + row * S,
    angle: 0,
  });

  // Exact 28-cell outer loop lying strictly on an integer square grid (zero gaps, sharp 90° edges):
  // Left rail going UP (9 cells): col=-1, row=4..-4 (indices 0..8)
  // Top U-cap going RIGHT (5 cells): (-1,-5), (-1,-6), (0,-6), (1,-6), (1,-5) (indices 9..13; 11 is Top home entry)
  // Right rail going DOWN (9 cells): col=+1, row=-4..4 (indices 14..22)
  // Bottom U-cap going LEFT (5 cells): (1,5), (1,6), (0,6), (-1,6), (-1,5) (indices 23..27; 25 is Bottom home entry)
  const outer = [];
  for (let row = 4; row >= -4; row--) outer.push(cell(-1, row));
  outer.push(cell(-1, -5), cell(-1, -6), cell(0, -6), cell(1, -6), cell(1, -5));
  for (let row = -4; row <= 4; row++) outer.push(cell(1, row));
  outer.push(cell(1, 5), cell(1, 6), cell(0, 6), cell(-1, 6), cell(-1, 5));

  const startIndices = [0, 14];
  const homeEntryIndices = [25, 11];
  const safeIndices = [0, 4, 14, 18]; // Start squares + central mid-lane duel stars

  // 5-cell home columns flush down col 0 meeting the central goal box
  const homeColumns = [
    [5, 4, 3, 2, 1].map((row) => cell(0, row)),
    [-5, -4, -3, -2, -1].map((row) => cell(0, row)),
  ];

  const goals = [
    { x: 500, y: 500 + S * 0.25 },
    { x: 500, y: 500 - S * 0.25 },
  ];

  const baseSize = 296;
  const slotOff = 68;
  const bases = [
    {
      cx: 205,
      cy: 720,
      width: baseSize,
      height: baseSize,
      shape: 'stadium',
      slots: [
        { x: 205 - slotOff, y: 720 - slotOff },
        { x: 205 + slotOff, y: 720 - slotOff },
        { x: 205 - slotOff, y: 720 + slotOff },
        { x: 205 + slotOff, y: 720 + slotOff },
      ],
    },
    {
      cx: 795,
      cy: 280,
      width: baseSize,
      height: baseSize,
      shape: 'stadium',
      slots: [
        { x: 795 - slotOff, y: 280 - slotOff },
        { x: 795 + slotOff, y: 280 - slotOff },
        { x: 795 - slotOff, y: 280 + slotOff },
        { x: 795 + slotOff, y: 280 + slotOff },
      ],
    },
  ];

  return {
    playerCount: 2,
    shape: 'stadium',
    title: '1v1 Neon Stadium',
    cellSize: S,
    cellRadius: S / 2,
    outer: outer.map((pt, i) => ({
      ...pt,
      index: i,
      isSafe: safeIndices.includes(i),
      startOf: startIndices.indexOf(i),
      homeEntryOf: homeEntryIndices.indexOf(i),
    })),
    startIndices,
    homeEntryIndices,
    safeIndices,
    homeColumns,
    goals,
    bases,
    loopLength: outer.length,
    homeColumnLength: 5,
    totalSteps: 25 + 5 + 1,
  };
}

/**
 * 4-Player Classic Cross Board (15 x 15 standard Ludo grid)
 */
function build4PlayerBoard() {
  const step = 1000 / 15;
  const cell = (col, row) => ({
    x: (col + 0.5) * step,
    y: (row + 0.5) * step,
  });

  // Exact 52-cell clockwise outer loop starting at Bottom-Left arm's start cell (col=6, row=13)
  const outerCoords = [
    // Player 0 (Bottom, going up col 6)
    [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
    // Left arm bottom row going left
    [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    // Left tip
    [0, 7],
    // Left arm top row going right (index 13 is Player 1 start)
    [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
    // Top arm left col going up
    [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
    // Top tip
    [7, 0],
    // Top arm right col going down (index 26 is Player 2 start)
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
    // Right arm top row going right
    [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
    // Right tip
    [14, 7],
    // Right arm bottom row going left (index 39 is Player 3 start)
    [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
    // Bottom arm right col going down
    [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
    // Bottom tip
    [7, 14],
    // Bottom arm left bottom corner (index 51 -> wraps to index 0)
    [6, 14],
  ];

  const outer = outerCoords.map(([c, r]) => cell(c, r));
  const startIndices = [0, 13, 26, 39];
  const homeEntryIndices = [50, 11, 24, 37];
  const safeIndices = [0, 8, 13, 21, 26, 34, 39, 47];

  const homeColumns = [
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]].map(([c, r]) => cell(c, r)),
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]].map(([c, r]) => cell(c, r)),
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]].map(([c, r]) => cell(c, r)),
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]].map(([c, r]) => cell(c, r)),
  ];

  const goals = [
    { x: 500, y: 558 },
    { x: 442, y: 500 },
    { x: 500, y: 442 },
    { x: 558, y: 500 },
  ];

  const makeBase = (colStart, rowStart) => {
    const cx = (colStart + 3) * step;
    const cy = (rowStart + 3) * step;
    const d = 1.15 * step;
    return {
      cx,
      cy,
      width: 6 * step,
      height: 6 * step,
      shape: 'square',
      slots: [
        { x: cx - d, y: cy - d - 8 },
        { x: cx + d, y: cy - d - 8 },
        { x: cx - d, y: cy + d - 8 },
        { x: cx + d, y: cy + d - 8 },
      ],
    };
  };

  const bases = [
    makeBase(0, 9), // Bottom-Left (Player 0)
    makeBase(0, 0), // Top-Left (Player 1)
    makeBase(9, 0), // Top-Right (Player 2)
    makeBase(9, 9), // Bottom-Right (Player 3)
  ];

  return {
    playerCount: 4,
    shape: 'cross',
    title: 'Classic 4-Arm Cross',
    cellSize: step,
    cellRadius: step * 0.5,
    outer: outer.map((pt, i) => ({
      ...pt,
      index: i,
      isSafe: safeIndices.includes(i),
      startOf: startIndices.indexOf(i),
      homeEntryOf: homeEntryIndices.indexOf(i),
    })),
    startIndices,
    homeEntryIndices,
    safeIndices,
    homeColumns,
    goals,
    bases,
    loopLength: 52,
    homeColumnLength: 5,
    totalSteps: 56,
  };
}

/**
 * Symmetrical N-Arm Radial Polygon Board (3 = Triangle/Y, 5 = Pentagon Star, 6 = Hexagon)
 * Every square block has side length S, sharp 90° corners, and sits strictly flush edge-to-edge:
 * - 4 cells going outward on the arm's left lane (coming from previous bridge)
 * - 1 tip center cell (home entry for arm k)
 * - 4 cells going inward on arm k's right lane (cell #1 here is player k's Start cell)
 * - 4 symmetrical bridge cells edge-to-edge across the sector to arm k+1
 * Total = 13 cells per arm (exact same route topology & indices as before!)
 */
function buildPolygonBoard(playerCount) {
  const configs = {
    3: {
      shape: 'triangle',
      title: '3-Player Neon Tri-Star',
      cellSize: 54,
      rGoal: 72,
      baseRadius: 345,
      baseBoxSize: 224,
      startAngle: Math.PI / 2, // Bottom arm first, then Top-Left, Top-Right
    },
    5: {
      shape: 'pentagon',
      title: '5-Player Pentagon Star',
      cellSize: 38,
      rGoal: 86,
      baseRadius: 372,
      baseBoxSize: 178,
      startAngle: -Math.PI / 2, // Top arm first, evenly 72 deg apart
    },
    6: {
      shape: 'hexagon',
      title: '6-Player Hexagonal Arena',
      cellSize: 34,
      rGoal: 92,
      baseRadius: 386,
      baseBoxSize: 152,
      startAngle: -Math.PI / 2, // Top arm first, evenly 60 deg apart
    },
  };

  const cfg = configs[playerCount];
  const S = cfg.cellSize;
  const alpha = Math.PI / playerCount;
  // Exact inner radius so 4 bridge squares of side S fit flush (5 intervals of S) between adjacent arms
  const rInner = (S * (2.5 + Math.cos(alpha))) / Math.sin(alpha);
  const rOuter = rInner + 3 * S;
  const center = { x: 500, y: 500 };

  const armVec = (k) => {
    const theta = cfg.startAngle + (k * 2 * Math.PI) / playerCount;
    const ux = Math.cos(theta);
    const uy = Math.sin(theta);
    // Outward unit vector u, clockwise-right perpendicular t (screen coords y-down)
    const tx = -uy;
    const ty = ux;
    return { theta, ux, uy, tx, ty };
  };

  const ptAt = (v, r, lat = 0) => ({
    x: center.x + v.ux * r + v.tx * lat,
    y: center.y + v.uy * r + v.ty * lat,
    angle: (v.theta * 180) / Math.PI + 90,
  });

  const outer = [];
  const startIndices = [];
  const homeEntryIndices = [];
  const safeIndices = [];
  const homeColumns = [];
  const goals = [];
  const bases = [];

  for (let k = 0; k < playerCount; k++) {
    const v = armVec(k);
    const vNext = armVec((k + 1) % playerCount);

    // Outward left lane (4 cells, flush edge-to-edge)
    const rStepsOut = [rInner, rInner + S, rInner + 2 * S, rInner + 3 * S];
    rStepsOut.forEach((r) => outer.push(ptAt(v, r, -S)));

    // Tip center = home entry for player k (flush between left & right tip cells)
    const entryIdx = outer.length;
    homeEntryIndices.push(entryIdx);
    outer.push(ptAt(v, rOuter, 0));

    // Inward right lane (4 cells, flush edge-to-edge; idx 1 is player k Start + Safe)
    const rStepsIn = [rInner + 3 * S, rInner + 2 * S, rInner + S, rInner];
    rStepsIn.forEach((r, idx) => {
      const cellIdx = outer.length;
      if (idx === 1) {
        startIndices.push(cellIdx);
        safeIndices.push(cellIdx);
      }
      outer.push(ptAt(v, r, S));
    });

    // Safe star on left-outward lane (same relative index: entryIdx - 2)
    const armLeftStarIdx = entryIdx - 2;
    safeIndices.push(armLeftStarIdx);

    // 4 symmetrical flush bridge cells from arm k inner-right to arm k+1 inner-left
    const pStart = ptAt(v, rInner, S);
    const pEnd = ptAt(vNext, rInner, -S);
    const bridgeAngle = (Math.atan2(pEnd.y - pStart.y, pEnd.x - pStart.x) * 180) / Math.PI;
    for (let b = 1; b <= 4; b++) {
      const t = b / 5;
      const mx = pStart.x + (pEnd.x - pStart.x) * t;
      const my = pStart.y + (pEnd.y - pStart.y) * t;
      outer.push({ x: mx, y: my, angle: bridgeAngle });
    }

    // 5-cell Home column flush down the center of arm k
    const colCells = [];
    for (let h = 0; h < 5; h++) {
      const r = rInner + (2 - h) * S;
      colCells.push(ptAt(v, r, 0));
    }
    homeColumns.push(colCells);

    // Central goal point inside the central polygon
    goals.push(ptAt(v, cfg.rGoal * 0.56, 0));

    // Enlarged base pod centered cleanly in sector between arm k and arm k+1
    const baseTheta = cfg.startAngle + ((k + 0.5) * 2 * Math.PI) / playerCount;
    const bx = center.x + Math.cos(baseTheta) * cfg.baseRadius;
    const by = center.y + Math.sin(baseTheta) * cfg.baseRadius;
    const slotOff = cfg.baseBoxSize * 0.21;
    bases.push({
      cx: bx,
      cy: by,
      width: cfg.baseBoxSize,
      height: cfg.baseBoxSize,
      angleDeg: (baseTheta * 180) / Math.PI + 90,
      shape: 'pod',
      slots: [
        { x: bx - slotOff, y: by - slotOff },
        { x: bx + slotOff, y: by - slotOff },
        { x: bx - slotOff, y: by + slotOff },
        { x: bx + slotOff, y: by + slotOff },
      ],
    });
  }

  const loopLength = outer.length;
  const outerSteps = (homeEntryIndices[0] - startIndices[0] + loopLength) % loopLength;

  return {
    playerCount,
    shape: cfg.shape,
    title: cfg.title,
    cellSize: S,
    cellRadius: S / 2,
    rGoal: cfg.rGoal,
    startAngleDeg: (cfg.startAngle * 180) / Math.PI,
    outer: outer.map((pt, i) => ({
      ...pt,
      index: i,
      isSafe: safeIndices.includes(i),
      startOf: startIndices.indexOf(i),
      homeEntryOf: homeEntryIndices.indexOf(i),
    })),
    startIndices,
    homeEntryIndices,
    safeIndices,
    homeColumns,
    goals,
    bases,
    loopLength,
    homeColumnLength: 5,
    totalSteps: outerSteps + 5 + 1,
  };
}

const BOARD_CACHE = {};

export function getLudoBoard(playerCount) {
  const count = Math.max(2, Math.min(6, Number(playerCount) || 4));
  if (BOARD_CACHE[count]) return BOARD_CACHE[count];

  let board;
  if (count === 2) board = build2PlayerBoard();
  else if (count === 4) board = build4PlayerBoard();
  else board = buildPolygonBoard(count);

  // Normalize totalSteps from actual outer loop delta
  const outerSteps =
    (board.homeEntryIndices[0] - board.startIndices[0] + board.loopLength) % board.loopLength;
  board.outerSteps = outerSteps;
  board.totalSteps = outerSteps + board.homeColumnLength + 1;

  BOARD_CACHE[count] = board;
  return board;
}

/**
 * Resolve exact SVG coordinates and board node ID for any player token at progress `step`.
 * step === -1        -> in home base (slot = tokenIdx)
 * 0 <= step <= outerSteps -> on shared outer loop (returns { nodeId: 'outer_X', outerIndex: X, isSafe })
 * outerSteps < step <= outerSteps + 5 -> on player's private home column
 * step === totalSteps -> in central finish goal
 */
export function getTokenCoordinates(board, playerIndex, tokenIndex, step) {
  if (step < 0) {
    const slot = board.bases[playerIndex].slots[tokenIndex];
    return { x: slot.x, y: slot.y, nodeId: `base_${playerIndex}_${tokenIndex}`, zone: 'base', isSafe: true };
  }
  if (step <= board.outerSteps) {
    const outerIndex = (board.startIndices[playerIndex] + step) % board.loopLength;
    const cell = board.outer[outerIndex];
    return {
      x: cell.x,
      y: cell.y,
      nodeId: `outer_${outerIndex}`,
      outerIndex,
      zone: 'outer',
      isSafe: cell.isSafe,
    };
  }
  if (step < board.totalSteps) {
    const colIdx = step - board.outerSteps - 1;
    const cell = board.homeColumns[playerIndex][colIdx];
    return {
      x: cell.x,
      y: cell.y,
      nodeId: `home_${playerIndex}_${colIdx}`,
      zone: 'homeCol',
      isSafe: true,
    };
  }
  const goal = board.goals[playerIndex];
  return {
    x: goal.x,
    y: goal.y,
    nodeId: `goal_${playerIndex}`,
    zone: 'goal',
    isSafe: true,
  };
}
