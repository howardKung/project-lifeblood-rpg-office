/**
 * Antigravity 4-Division Group HQ · Live Pixel-Art RPG Engine
 * Built upon the open-source MIT `pixel-agents-hq/pixel-agents` (10.8k⭐) sprite & tile architecture.
 *
 * Features:
 * - Authentic 16x16 pixel tilemap + 4-bitmask (N=1,E=2,S=4,W=8) 16x32 auto-tiling walls
 * - 23 bespoke layered 128x96 (24-frame) pixel character sheets (walk, type, read, seated)
 * - Animated 3-frame PC monitors (`PC_FRONT_ON_1..3`), furniture Y-depth sorting, & left-flip caching
 * - 2 interactive roaming office pets (`GitCat` & `Claudio`) with click-to-pet heart bubbles
 * - Obstacle-aware BFS grid pathfinding for breakroom/whiteboard visits
 * - 100% Live `state.json` + cross-division GitHub telemetry sync & Taiwan `Asia/Taipei` (UTC+8) clock
 */

const TILE = 16;
const MAP_COLS = 42;
const MAP_ROWS = 28;
const ASSET_BASE = 'assets/pixel-office';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 5 Named HQ & Division Rooms
const ROOMS = {
  all: { id: 'all', label: '全景總覽', color: '#94a3b8', cx: 21, cy: 14.5, zoom: null },
  hq: {
    id: 'hq',
    label: '👑 總裁＆總務中樞',
    shortLabel: 'HQ 總裁＆總務茶水區',
    color: '#f59e0b',
    x1: 15, y1: 2, x2: 26, y2: 11,
    cx: 20.5, cy: 6.8, zoom: 3.2,
    floor: 'hq_oak',
    wall: 'wall_warm',
  },
  cashflow: {
    id: 'cashflow',
    label: '💰 金流一部',
    shortLabel: '一部 · 生存金流工坊',
    color: '#fb923c',
    x1: 2, y1: 2, x2: 13, y2: 11,
    cx: 7.5, cy: 6.8, zoom: 3.2,
    floor: 'div1_walnut',
    wall: 'wall_warm',
  },
  stock: {
    id: 'stock',
    label: '📈 股市二部',
    shortLabel: '二部 · 台美股戰情廳',
    color: '#38bdf8',
    x1: 2, y1: 16, x2: 19, y2: 25,
    cx: 10.5, cy: 20.8, zoom: 3.0,
    floor: 'div2_navy',
    wall: 'wall_slate',
  },
  crypto: {
    id: 'crypto',
    label: '🪙 加密三部',
    shortLabel: '三部 · 24/7 加密防爆金庫',
    color: '#eab308',
    x1: 28, y1: 2, x2: 39, y2: 11,
    cx: 33.5, cy: 6.8, zoom: 3.2,
    floor: 'div3_obsidian',
    wall: 'wall_slate',
  },
  quant_lab: {
    id: 'quant_lab',
    label: '🧪 量化四部【隔離】',
    shortLabel: '四部 · 跨市場量化研究院 (100%隔離)',
    color: '#14b8a6',
    x1: 22, y1: 16, x2: 39, y2: 25,
    cx: 30.5, cy: 20.8, zoom: 3.0,
    floor: 'div4_cleanroom',
    wall: 'wall_quant',
  },
};

// Furniture sprite metadata (from pixel-agents manifests)
const FURNITURE_DEFS = {
  DESK_FRONT: { path: 'furniture/DESK/DESK_FRONT.png', w: 48, h: 32, fw: 3, fh: 2, bgTiles: 1, block: true },
  DESK_SIDE: { path: 'furniture/DESK/DESK_SIDE.png', w: 16, h: 64, fw: 1, fh: 4, bgTiles: 1, block: true },
  TABLE_FRONT: { path: 'furniture/TABLE_FRONT/TABLE_FRONT.png', w: 48, h: 64, fw: 3, fh: 4, bgTiles: 1, block: true },
  SMALL_TABLE_FRONT: { path: 'furniture/SMALL_TABLE/SMALL_TABLE_FRONT.png', w: 32, h: 32, fw: 2, fh: 2, bgTiles: 1, block: true },
  SMALL_TABLE_SIDE: { path: 'furniture/SMALL_TABLE/SMALL_TABLE_SIDE.png', w: 16, h: 48, fw: 1, fh: 3, bgTiles: 1, block: true },
  COFFEE_TABLE: { path: 'furniture/COFFEE_TABLE/COFFEE_TABLE.png', w: 32, h: 32, fw: 2, fh: 2, bgTiles: 1, block: true },
  PC_FRONT_OFF: { path: 'furniture/PC/PC_FRONT_OFF.png', w: 16, h: 32, fw: 1, fh: 1, surface: true, zBoost: 6 },
  PC_FRONT_ON_1: { path: 'furniture/PC/PC_FRONT_ON_1.png', w: 16, h: 32, fw: 1, fh: 1, surface: true, zBoost: 6 },
  PC_FRONT_ON_2: { path: 'furniture/PC/PC_FRONT_ON_2.png', w: 16, h: 32, fw: 1, fh: 1, surface: true, zBoost: 6 },
  PC_FRONT_ON_3: { path: 'furniture/PC/PC_FRONT_ON_3.png', w: 16, h: 32, fw: 1, fh: 1, surface: true, zBoost: 6 },
  PC_BACK: { path: 'furniture/PC/PC_BACK.png', w: 16, h: 32, fw: 1, fh: 1, surface: true, zBoost: 8 },
  PC_SIDE: { path: 'furniture/PC/PC_SIDE.png', w: 16, h: 32, fw: 1, fh: 1, surface: true, zBoost: 8 },
  COFFEE: { path: 'furniture/COFFEE/COFFEE.png', w: 16, h: 16, fw: 1, fh: 1, surface: true, zBoost: 8 },
  CUSHIONED_BENCH: { path: 'furniture/CUSHIONED_BENCH/CUSHIONED_BENCH.png', w: 16, h: 16, fw: 1, fh: 1, seat: true },
  WOODEN_BENCH: { path: 'furniture/WOODEN_BENCH/WOODEN_BENCH.png', w: 16, h: 16, fw: 1, fh: 1, seat: true },
  CUSHIONED_CHAIR_FRONT: { path: 'furniture/CUSHIONED_CHAIR/CUSHIONED_CHAIR_FRONT.png', w: 16, h: 16, fw: 1, fh: 1, seat: true },
  CUSHIONED_CHAIR_BACK: { path: 'furniture/CUSHIONED_CHAIR/CUSHIONED_CHAIR_BACK.png', w: 16, h: 16, fw: 1, fh: 1, seat: true, zBoost: 6 },
  CUSHIONED_CHAIR_SIDE: { path: 'furniture/CUSHIONED_CHAIR/CUSHIONED_CHAIR_SIDE.png', w: 16, h: 16, fw: 1, fh: 1, seat: true },
  WOODEN_CHAIR_FRONT: { path: 'furniture/WOODEN_CHAIR/WOODEN_CHAIR_FRONT.png', w: 16, h: 32, fw: 1, fh: 1, seat: true },
  WOODEN_CHAIR_BACK: { path: 'furniture/WOODEN_CHAIR/WOODEN_CHAIR_BACK.png', w: 16, h: 32, fw: 1, fh: 1, seat: true, zBoost: 6 },
  WOODEN_CHAIR_SIDE: { path: 'furniture/WOODEN_CHAIR/WOODEN_CHAIR_SIDE.png', w: 16, h: 32, fw: 1, fh: 1, seat: true },
  SOFA_FRONT: { path: 'furniture/SOFA/SOFA_FRONT.png', w: 32, h: 16, fw: 2, fh: 1, block: true },
  SOFA_BACK: { path: 'furniture/SOFA/SOFA_BACK.png', w: 32, h: 16, fw: 2, fh: 1, block: true, zBoost: 6 },
  SOFA_SIDE: { path: 'furniture/SOFA/SOFA_SIDE.png', w: 16, h: 32, fw: 1, fh: 2, block: true },
  DOUBLE_BOOKSHELF: { path: 'furniture/DOUBLE_BOOKSHELF/DOUBLE_BOOKSHELF.png', w: 32, h: 32, fw: 2, fh: 1, wallMount: true },
  BOOKSHELF: { path: 'furniture/BOOKSHELF/BOOKSHELF.png', w: 32, h: 16, fw: 2, fh: 1, block: true },
  WHITEBOARD: { path: 'furniture/WHITEBOARD/WHITEBOARD.png', w: 32, h: 32, fw: 2, fh: 1, wallMount: true },
  CLOCK: { path: 'furniture/CLOCK/CLOCK.png', w: 16, h: 32, fw: 1, fh: 1, wallMount: true },
  LARGE_PAINTING: { path: 'furniture/LARGE_PAINTING/LARGE_PAINTING.png', w: 32, h: 32, fw: 2, fh: 1, wallMount: true },
  SMALL_PAINTING: { path: 'furniture/SMALL_PAINTING/SMALL_PAINTING.png', w: 16, h: 32, fw: 1, fh: 1, wallMount: true },
  SMALL_PAINTING_2: { path: 'furniture/SMALL_PAINTING_2/SMALL_PAINTING_2.png', w: 16, h: 32, fw: 1, fh: 1, wallMount: true },
  HANGING_PLANT: { path: 'furniture/HANGING_PLANT/HANGING_PLANT.png', w: 16, h: 32, fw: 1, fh: 1, wallMount: true },
  LARGE_PLANT: { path: 'furniture/LARGE_PLANT/LARGE_PLANT.png', w: 32, h: 48, fw: 2, fh: 1, block: true },
  PLANT: { path: 'furniture/PLANT/PLANT.png', w: 16, h: 32, fw: 1, fh: 1, block: true },
  PLANT_2: { path: 'furniture/PLANT_2/PLANT_2.png', w: 16, h: 32, fw: 1, fh: 1, block: true },
  CACTUS: { path: 'furniture/CACTUS/CACTUS.png', w: 16, h: 32, fw: 1, fh: 1, block: true },
  BIN: { path: 'furniture/BIN/BIN.png', w: 16, h: 16, fw: 1, fh: 1, block: true },
};

// Exact workstation assignments for all 23 Group Agents
// dir: 'up' faces monitor PC_FRONT_ON on desk north of seat; 'down' faces south behind desk with PC_BACK; 'right'/'left' sits at cluster table
const AGENT_SEATS = {
  // === HQ Executive Suite & Lounge (x: 15..26, y: 2..11) ===
  boss:                { col: 18, row: 4,  dir: 'down',  deskCol: 17, deskRow: 5, pcType: 'back', room: 'hq' },
  commander:           { col: 18, row: 9,  dir: 'up',    deskCol: 17, deskRow: 7, pcType: 'front', room: 'hq' },
  office_steward:      { col: 23, row: 9,  dir: 'up',    deskCol: 22, deskRow: 7, pcType: 'front', room: 'hq' },
  strategy_calibrator: { col: 24, row: 4,  dir: 'left',  noDesk: true, room: 'hq' }, // sits at HQ lounge sofa reviewing postmortems!

  // === Div 1: Survival Cashflow Studio (x: 2..13, y: 2..11) ===
  pain_hunter:            { col: 5,  row: 6,  dir: 'up', deskCol: 4, deskRow: 4, pcType: 'front', room: 'cashflow' },
  indie_hacker_builder:   { col: 10, row: 6,  dir: 'up', deskCol: 9, deskRow: 4, pcType: 'front', room: 'cashflow' },
  monetization_architect: { col: 5,  row: 10, dir: 'up', deskCol: 4, deskRow: 8, pcType: 'front', room: 'cashflow' },
  ruthless_critic:        { col: 10, row: 10, dir: 'up', deskCol: 9, deskRow: 8, pcType: 'front', room: 'cashflow' },

  // === Div 2: Alpha Stock Trading Floor (x: 2..19, y: 16..25) ===
  paper_fund_manager:    { col: 5,  row: 20, dir: 'up',    deskCol: 4,  deskRow: 18, pcType: 'front', room: 'stock' },
  chief_risk_officer:    { col: 10, row: 20, dir: 'up',    deskCol: 9,  deskRow: 18, pcType: 'front', room: 'stock' },
  news_social_radar:     { col: 5,  row: 24, dir: 'up',    deskCol: 4,  deskRow: 22, pcType: 'front', room: 'stock' },
  macro_etf_strategist:  { col: 10, row: 24, dir: 'up',    deskCol: 9,  deskRow: 22, pcType: 'front', room: 'stock' },
  supply_chain_scout:    { col: 13, row: 20, dir: 'right', noDesk: true, room: 'stock' }, // Warroom cluster table left
  chip_momentum_tracker: { col: 17, row: 20, dir: 'left',  noDesk: true, room: 'stock' }, // Warroom cluster table right

  // === Div 3: Crypto 24/7 Alpha Vault (x: 28..39, y: 2..11) ===
  crypto_paper_trader:       { col: 31, row: 6,  dir: 'up', deskCol: 30, deskRow: 4, pcType: 'front', room: 'crypto' },
  crypto_risk_officer:       { col: 36, row: 6,  dir: 'up', deskCol: 35, deskRow: 4, pcType: 'front', room: 'crypto' },
  crypto_macro_onchain:      { col: 31, row: 10, dir: 'up', deskCol: 30, deskRow: 8, pcType: 'front', room: 'crypto' },
  crypto_derivatives_sniper: { col: 36, row: 10, dir: 'up', deskCol: 35, deskRow: 8, pcType: 'front', room: 'crypto' },

  // === Div 4: Isolated Quant Strategy Lab (x: 22..39, y: 16..25) ===
  quant_alpha_architect:         { col: 26, row: 20, dir: 'up', deskCol: 25, deskRow: 18, pcType: 'front', room: 'quant_lab' },
  cross_market_data_engineer:    { col: 31, row: 20, dir: 'up', deskCol: 30, deskRow: 18, pcType: 'front', room: 'quant_lab' },
  quant_devil_auditor:           { col: 36, row: 20, dir: 'up', deskCol: 35, deskRow: 18, pcType: 'front', room: 'quant_lab' },
  regime_microstructure_analyst: { col: 28, row: 24, dir: 'up', deskCol: 27, deskRow: 22, pcType: 'front', room: 'quant_lab' },
  forward_paper_verifier:        { col: 34, row: 24, dir: 'up', deskCol: 33, deskRow: 22, pcType: 'front', room: 'quant_lab' },
};

// Stroll POI waypoints for idle/coffee walks (Quant Lab agents stay strictly inside Div 4 cleanroom!)
const STROLL_TARGETS = {
  general: [
    { col: 22, row: 5, dir: 'right', label: '☕ 品嚐總部手沖咖啡' },
    { col: 21, row: 4, dir: 'up', label: '🖼️ 欣賞總部榮譽畫廊' },
    { col: 7, row: 3, dir: 'up', label: '📋 查看一部冷啟動白板' },
    { col: 15, row: 14, dir: 'right', label: '🚶 總部中央長廊巡視' },
    { col: 26, row: 14, dir: 'left', label: '🚶 跨部門走廊交流' },
    { col: 15, row: 18, dir: 'up', label: '📊 檢視二部交易大盤' },
    { col: 33, row: 3, dir: 'up', label: '🛡️ 巡檢三部防爆冷錢包' },
  ],
  quant_isolated: [
    { col: 24, row: 18, dir: 'up', label: '🔒 氣密隔離區白板驗算' },
    { col: 24, row: 23, dir: 'right', label: '🧪 檢查 14 關反作弊遙測' },
    { col: 38, row: 23, dir: 'up', label: '📚 查閱無未來函數文獻' },
  ],
};

// ── Engine State ────────────────────────────────────────────────
const assets = {
  floors: {},
  walls: {},
  furniture: {},
  flipped: {},
  chars: {},
  pets: {},
};

const world = {
  floorGrid: Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(null)),
  wallGrid: Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(null)),
  blockedGrid: Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(false)),
  furnitureList: [],
  deskMonitors: {}, // agentId -> furniture item ref
  entities: [],     // agents
  pets: [],         // gitcat & claudio
  hearts: [],       // floating click heart particles
};

const appState = {
  officeData: null,
  div1: null,
  div2: null,
  div3: null,
  div4: null,
  selectedAgentId: 'commander',
  hoveredAgentId: null,
  activeRoom: 'all',
  followAgent: false,
  nightMode: false,
  showBubbles: true,
  activeTab: 'agent',
};

const camera = {
  x: (MAP_COLS * TILE) / 2,
  y: (MAP_ROWS * TILE) / 2,
  zoom: 2.2,
  targetX: null,
  targetY: null,
  targetZoom: null,
  dragging: false,
  dragStartX: 0,
  dragStartY: 0,
  camStartX: 0,
  camStartY: 0,
  movedPx: 0,
};

// ── Image Loading & Flipping Helpers ────────────────────────────
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getFlippedCanvas(key, img, sx, sy, sw, sh) {
  const cacheKey = `${key}:${sx},${sy},${sw},${sh}`;
  if (assets.flipped[cacheKey]) return assets.flipped[cacheKey];
  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const cx = c.getContext('2d');
  cx.imageSmoothingEnabled = false;
  cx.translate(sw, 0);
  cx.scale(-1, 1);
  cx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  assets.flipped[cacheKey] = c;
  return c;
}

async function loadAllAssets() {
  const tasks = [];

  for (const fl of ['hq_oak', 'lounge_tile', 'div1_walnut', 'div2_navy', 'div3_obsidian', 'div4_cleanroom', 'hall_corridor', 'checker_lab']) {
    tasks.push(loadImage(`${ASSET_BASE}/floors/${fl}.png`).then((im) => { assets.floors[fl] = im; }));
  }
  for (const wl of ['wall_0', 'wall_slate', 'wall_warm', 'wall_quant']) {
    tasks.push(loadImage(`${ASSET_BASE}/walls/${wl}.png`).then((im) => { assets.walls[wl] = im; }));
  }
  for (const [fid, def] of Object.entries(FURNITURE_DEFS)) {
    tasks.push(loadImage(`${ASSET_BASE}/${def.path}`).then((im) => { assets.furniture[fid] = im; }));
  }
  for (const aid of Object.keys(AGENT_SEATS)) {
    tasks.push(loadImage(`${ASSET_BASE}/chars/${aid}.png`).then((im) => { assets.chars[aid] = im; }));
  }
  for (const pid of ['gitcat', 'claudio']) {
    tasks.push(loadImage(`${ASSET_BASE}/pets/${pid}/pet.png`).then((im) => { assets.pets[pid] = im; }));
  }

  await Promise.all(tasks);
}

// ── Build Campus Architecture, Furniture & Workstations ─────────
function buildCampusMap() {
  // 1. Central Grand Corridor (rows 12..15, cols 2..39) + Vertical Connectors
  for (let r = 12; r <= 15; r++) {
    for (let c = 1; c <= 40; c++) {
      world.floorGrid[r][c] = 'hall_corridor';
    }
  }
  // Vertical promenade corridors between top rooms (cols 14 and 27) and bottom rooms (cols 20..21)
  for (let r = 2; r <= 12; r++) {
    world.floorGrid[r][14] = 'hall_corridor';
    world.floorGrid[r][27] = 'hall_corridor';
  }
  for (let r = 15; r <= 25; r++) {
    world.floorGrid[r][20] = 'hall_corridor';
    world.floorGrid[r][21] = 'hall_corridor';
  }

  // Outer perimeter walls enclosing the entire HQ campus (cols 1..40, rows 1..26)
  for (let c = 1; c <= 40; c++) {
    world.wallGrid[1][c] = 'wall_slate';
    world.wallGrid[26][c] = 'wall_slate';
  }
  for (let r = 1; r <= 26; r++) {
    world.wallGrid[r][1] = 'wall_slate';
    world.wallGrid[r][40] = 'wall_slate';
  }

  // 2. Carve & wall the 5 Division Wings
  const wingList = [ROOMS.cashflow, ROOMS.hq, ROOMS.crypto, ROOMS.stock, ROOMS.quant_lab];
  for (const rm of wingList) {
    // Interior floor
    for (let r = rm.y1; r <= rm.y2; r++) {
      for (let c = rm.x1; c <= rm.x2; c++) {
        world.floorGrid[r][c] = rm.floor;
      }
    }
    // Special HQ Coffee Lounge sub-floor (east half of HQ room: cols 21..26, rows 2..6)
    if (rm.id === 'hq') {
      for (let r = 2; r <= 6; r++) {
        for (let c = 21; c <= 26; c++) {
          world.floorGrid[r][c] = 'lounge_tile';
        }
      }
    }
    // Special Div 4 Cleanroom Airlock checkerboard entrance (cols 22..24, rows 16..17)
    if (rm.id === 'quant_lab') {
      for (let r = 16; r <= 17; r++) {
        for (let c = 22; c <= 24; c++) {
          world.floorGrid[r][c] = 'checker_lab';
        }
      }
    }

    // Room bounding walls
    const wStyle = rm.wall;
    const northRow = rm.y1 - 1;
    const southRow = rm.y2 + 1;
    const westCol = rm.x1 - 1;
    const eastCol = rm.x2 + 1;

    for (let c = westCol; c <= eastCol; c++) {
      world.wallGrid[northRow][c] = wStyle;
      world.wallGrid[southRow][c] = wStyle;
    }
    for (let r = northRow; r <= southRow; r++) {
      world.wallGrid[r][westCol] = wStyle;
      world.wallGrid[r][eastCol] = wStyle;
    }

    // Doorways opening into the Central Grand Corridor!
    if (rm.y2 < 13) {
      // Top-row wings: south wall opens to corridor at row = rm.y2 + 1 (row 12)
      const doorMid = Math.floor((rm.x1 + rm.x2) / 2);
      world.wallGrid[southRow][doorMid] = null;
      world.wallGrid[southRow][doorMid + 1] = null;
      world.floorGrid[southRow][doorMid] = 'hall_corridor';
      world.floorGrid[southRow][doorMid + 1] = 'hall_corridor';
    } else {
      // Bottom-row wings: north wall opens to corridor at row = rm.y1 - 1 (row 15)
      if (rm.id === 'quant_lab') {
        // Div 4 has a single narrow 1-tile Cleanroom Airlock Door at col 23!
        world.wallGrid[northRow][23] = null;
        world.floorGrid[northRow][23] = 'checker_lab';
      } else {
        const doorMid = Math.floor((rm.x1 + rm.x2) / 2);
        world.wallGrid[northRow][doorMid] = null;
        world.wallGrid[northRow][doorMid + 1] = null;
        world.floorGrid[northRow][doorMid] = 'hall_corridor';
        world.floorGrid[northRow][doorMid + 1] = 'hall_corridor';
      }
    }
  }

  // Mark walls & void as blocked for pathfinding
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (world.wallGrid[r][c] || !world.floorGrid[r][c]) {
        world.blockedGrid[r][c] = true;
      }
    }
  }

  // 3. Helper to place furniture
  const addFurn = (type, col, row, opts = {}) => {
    const flip = type.endsWith(':left');
    const baseType = flip ? type.slice(0, -5) : type;
    const def = FURNITURE_DEFS[baseType];
    if (!def) return null;

    let drawY = row * TILE;
    let zY = (row + def.fh) * TILE;
    if (def.wallMount) {
      // Mounted on north wall face
      drawY = row * TILE - 12;
      zY = (row + 1) * TILE + 1;
    } else if (def.surface) {
      // Placed on top of desk surface
      drawY = row * TILE - 8;
      zY = (row + 2) * TILE + (def.zBoost || 4);
    } else {
      drawY = (row + def.fh) * TILE - def.h;
      zY = (row + def.fh - (def.bgTiles || 0) * 0.35) * TILE + (def.zBoost || 0);
    }

    const item = {
      type: baseType,
      flip,
      col,
      row,
      x: col * TILE,
      y: drawY,
      w: def.w,
      h: def.h,
      zY,
      agentId: opts.agentId || null,
    };
    world.furnitureList.push(item);

    if (def.block && !def.wallMount && !def.surface) {
      for (let dr = 0; dr < def.fh; dr++) {
        for (let dc = 0; dc < def.fw; dc++) {
          if (row + dr < MAP_ROWS && col + dc < MAP_COLS) {
            world.blockedGrid[row + dr][col + dc] = true;
          }
        }
      }
    }
    return item;
  };

  // 4. Build all Agent Workstations automatically from AGENT_SEATS
  for (const [aid, seat] of Object.entries(AGENT_SEATS)) {
    if (!seat.noDesk) {
      addFurn('DESK_FRONT', seat.deskCol, seat.deskRow);
      if (seat.pcType === 'back') {
        addFurn('PC_BACK', seat.deskCol + 1, seat.deskRow, { agentId: aid });
        addFurn('COFFEE', seat.deskCol + 2, seat.deskRow + 1);
        addFurn('CUSHIONED_CHAIR_FRONT', seat.col, seat.row);
      } else {
        const mon = addFurn('PC_FRONT_ON_1', seat.deskCol + 1, seat.deskRow, { agentId: aid });
        world.deskMonitors[aid] = mon;
        addFurn('CUSHIONED_BENCH', seat.col, seat.row);
      }
    }
    // Keep occupied seats unwalkable for others
    world.blockedGrid[seat.row][seat.col] = true;
  }

  // 5. Decorate Each Room with Wall Art, Bookshelves, Whiteboards, Sofas & Plants!

  // --- HQ Executive Suite & Coffee Lounge (x: 15..26, y: 2..11) ---
  addFurn('LARGE_PAINTING', 17, 1);
  addFurn('CLOCK', 20, 1);
  addFurn('SMALL_PAINTING', 23, 1);
  addFurn('HANGING_PLANT', 15, 1);
  addFurn('HANGING_PLANT', 26, 1);
  // HQ Coffee & Sofa Lounge (cols 22..26, rows 3..6)
  addFurn('SMALL_TABLE_FRONT', 24, 2);
  addFurn('COFFEE', 24, 2);
  addFurn('COFFEE_TABLE', 22, 4);
  addFurn('COFFEE', 22, 4);
  addFurn('SOFA_FRONT', 22, 3);
  addFurn('SOFA_SIDE:left', 24, 4); // strategy_calibrator sits here!
  addFurn('LARGE_PLANT', 15, 10);
  addFurn('PLANT_2', 26, 10);

  // --- Div 1: Survival Cashflow Indie Studio (x: 2..13, y: 2..11) ---
  addFurn('WHITEBOARD', 4, 1);
  addFurn('DOUBLE_BOOKSHELF', 7, 1);
  addFurn('CLOCK', 10, 1);
  addFurn('HANGING_PLANT', 2, 1);
  addFurn('HANGING_PLANT', 13, 1);
  addFurn('PLANT', 2, 10);
  addFurn('CACTUS', 13, 10);
  addFurn('BIN', 3, 6);

  // --- Div 2: Alpha Stock Trading Floor (x: 2..19, y: 16..25) ---
  addFurn('WHITEBOARD', 4, 15);
  addFurn('CLOCK', 7, 15);
  addFurn('LARGE_PAINTING', 14, 15);
  addFurn('DOUBLE_BOOKSHELF', 17, 15);
  addFurn('HANGING_PLANT', 2, 15);
  // Warroom 4-screen Cluster Table for supply_chain_scout (13,20) & chip_momentum_tracker (17,20)
  addFurn('TABLE_FRONT', 14, 19);
  addFurn('WOODEN_CHAIR_SIDE', 13, 20);
  addFurn('WOODEN_CHAIR_SIDE:left', 17, 20);
  addFurn('WOODEN_CHAIR_SIDE', 13, 22);
  addFurn('WOODEN_CHAIR_SIDE:left', 17, 22);
  addFurn('PC_SIDE', 14, 19);
  addFurn('PC_SIDE:left', 16, 19);
  addFurn('PC_SIDE', 14, 21);
  addFurn('PC_SIDE:left', 16, 21);
  addFurn('LARGE_PLANT', 18, 24);
  addFurn('PLANT_2', 2, 24);

  // --- Div 3: Crypto 24/7 Alpha Vault (x: 28..39, y: 2..11) ---
  addFurn('DOUBLE_BOOKSHELF', 30, 1);
  addFurn('CLOCK', 33, 1);
  addFurn('WHITEBOARD', 35, 1);
  addFurn('HANGING_PLANT', 28, 1);
  addFurn('HANGING_PLANT', 39, 1);
  addFurn('CACTUS', 28, 10);
  addFurn('PLANT', 39, 10);
  addFurn('SMALL_TABLE_SIDE', 28, 5);
  addFurn('COFFEE', 28, 6);

  // --- Div 4: 100% Isolated Quant Strategy Cleanroom (x: 22..39, y: 16..25) ---
  addFurn('WHITEBOARD', 25, 15);
  addFurn('WHITEBOARD', 29, 15);
  addFurn('CLOCK', 33, 15);
  addFurn('DOUBLE_BOOKSHELF', 36, 15);
  addFurn('PLANT_2', 39, 17);
  addFurn('BIN', 23, 24);

  // --- Central Grand Corridor Touches ---
  addFurn('PLANT', 14, 12);
  addFurn('PLANT', 27, 12);
  addFurn('WOODEN_BENCH', 17, 13);
  addFurn('WOODEN_BENCH', 18, 13);
}

// ── BFS Grid Pathfinding ────────────────────────────────────────
function findPath(startCol, startRow, goalCol, goalRow, seatCol, seatRow) {
  if (startCol === goalCol && startRow === goalRow) return [];
  const q = [[startCol, startRow]];
  const visited = new Set([`${startCol},${startRow}`]);
  const parent = new Map();
  const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];

  while (q.length > 0) {
    const [cx, cy] = q.shift();
    if (cx === goalCol && cy === goalRow) {
      const path = [];
      let cur = `${goalCol},${goalRow}`;
      while (parent.has(cur)) {
        const [px, py] = cur.split(',').map(Number);
        path.push({ col: px, row: py });
        cur = parent.get(cur);
      }
      path.reverse();
      return path;
    }
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 1 || ny < 1 || nx >= MAP_COLS - 1 || ny >= MAP_ROWS - 1) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      const isOwnSeat = nx === seatCol && ny === seatRow;
      const isGoal = nx === goalCol && ny === goalRow;
      if (world.blockedGrid[ny][nx] && !isOwnSeat && !isGoal) continue;
      visited.add(key);
      parent.set(key, `${cx},${cy}`);
      q.push([nx, ny]);
    }
  }
  return [];
}

// ── Sync Entities & Pets with `state.json` ──────────────────────
function syncEntitiesFromState(agentsData) {
  const existingMap = new Map(world.entities.map((e) => [e.id, e]));
  const nextEntities = [];

  agentsData.forEach((ag, idx) => {
    const seat = AGENT_SEATS[ag.id] || { col: 19 + (idx % 4), row: 13, dir: 'down', room: 'hq' };
    let ent = existingMap.get(ag.id);
    if (!ent) {
      ent = {
        id: ag.id,
        x: seat.col * TILE,
        y: seat.row * TILE,
        col: seat.col,
        row: seat.row,
        seat,
        dir: seat.dir,
        mode: 'seated', // 'seated' | 'walking_out' | 'strolling' | 'walking_back'
        path: [],
        strollTimer: 6 + (idx * 3.7) % 26,
        animTime: idx * 0.43,
        bubbleText: '',
        bubbleTimer: (idx * 2.3) % 14,
      };
    }
    ent.meta = ag;
    ent.bubbleText = summarizeBubble(ag);
    nextEntities.push(ent);
  });

  world.entities = nextEntities;

  // Initialize 2 office pets once
  if (world.pets.length === 0) {
    world.pets = [
      {
        id: 'gitcat',
        name: 'GitCat 招財黑貓',
        x: 21 * TILE,
        y: 6 * TILE,
        col: 21,
        row: 6,
        dir: 'down',
        moving: false,
        path: [],
        waitTimer: 2.5,
        animTime: 0,
        homeCols: [16, 26],
        homeRows: [3, 14],
      },
      {
        id: 'claudio',
        name: 'Claudio 總部萌寵',
        x: 16 * TILE,
        y: 14 * TILE,
        col: 16,
        row: 14,
        dir: 'right',
        moving: false,
        path: [],
        waitTimer: 4.0,
        animTime: 1.1,
        homeCols: [6, 32],
        homeRows: [12, 15],
      },
    ];
  }
}

function summarizeBubble(ag) {
  if (ag.isBoss) return '👑 滿月三線齊發＋新辦公室驗收';
  const t = (ag.currentTask || '').replace(/^【[^】]+】/, '').trim();
  if (!t) return ag.role || '待命中';
  return t.length > 24 ? `${t.slice(0, 24)}…` : t;
}

// ── Simulation Update Loop (60fps) ──────────────────────────────
function updateSimulation(dt) {
  if (REDUCED_MOTION) return;

  const walkSpeed = 38; // px per sec

  for (const ent of world.entities) {
    ent.animTime += dt;
    ent.bubbleTimer += dt;
    const st = ent.meta?.status || 'idle';

    if (ent.mode === 'seated') {
      ent.strollTimer -= dt;
      // Idle/done agents stroll often; working agents occasionally grab coffee
      const shouldStroll = ent.strollTimer <= 0 && !ent.meta?.isBoss;
      if (shouldStroll) {
        const pool = ent.seat.room === 'quant_lab' ? STROLL_TARGETS.quant_isolated : STROLL_TARGETS.general;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const path = findPath(ent.col, ent.row, pick.col, pick.row, ent.seat.col, ent.seat.row);
        if (path.length > 0 && path.length <= 28) {
          ent.path = path;
          ent.strollGoal = pick;
          ent.mode = 'walking_out';
        } else {
          ent.strollTimer = st === 'working' ? 28 + Math.random() * 25 : 10 + Math.random() * 14;
        }
      }
    } else if (ent.mode === 'walking_out' || ent.mode === 'walking_back') {
      stepAlongPath(ent, walkSpeed * dt);
      if (ent.path.length === 0) {
        if (ent.mode === 'walking_out') {
          ent.mode = 'strolling';
          ent.dir = ent.strollGoal?.dir || 'down';
          ent.pauseTimer = 4.5 + Math.random() * 4.5;
        } else {
          ent.mode = 'seated';
          ent.x = ent.seat.col * TILE;
          ent.y = ent.seat.row * TILE;
          ent.col = ent.seat.col;
          ent.row = ent.seat.row;
          ent.dir = ent.seat.dir;
          ent.strollTimer = st === 'working' ? 32 + Math.random() * 28 : 12 + Math.random() * 16;
        }
      }
    } else if (ent.mode === 'strolling') {
      ent.pauseTimer -= dt;
      if (ent.pauseTimer <= 0) {
        const backPath = findPath(ent.col, ent.row, ent.seat.col, ent.seat.row, ent.seat.col, ent.seat.row);
        if (backPath.length > 0) {
          ent.path = backPath;
          ent.mode = 'walking_back';
        } else {
          ent.mode = 'seated';
          ent.x = ent.seat.col * TILE;
          ent.y = ent.seat.row * TILE;
          ent.col = ent.seat.col;
          ent.row = ent.seat.row;
          ent.dir = ent.seat.dir;
          ent.strollTimer = 20;
        }
      }
    }

    // Animate monitor screen on desk (`PC_FRONT_ON_1..3`) when agent is seated & working
    const mon = world.deskMonitors[ent.id];
    if (mon) {
      if (ent.mode === 'seated' && (st === 'working' || st === 'meeting')) {
        const fIdx = (Math.floor(ent.animTime * 4) % 3) + 1;
        mon.type = `PC_FRONT_ON_${fIdx}`;
      } else {
        mon.type = 'PC_FRONT_ON_1';
      }
    }
  }

  // Update Pets
  for (const pet of world.pets) {
    pet.animTime += dt;
    if (pet.path.length > 0) {
      pet.moving = true;
      stepAlongPath(pet, 26 * dt);
      if (pet.path.length === 0) {
        pet.moving = false;
        pet.waitTimer = 3 + Math.random() * 5;
      }
    } else {
      pet.moving = false;
      pet.waitTimer -= dt;
      if (pet.waitTimer <= 0) {
        const gc = pet.homeCols[0] + Math.floor(Math.random() * (pet.homeCols[1] - pet.homeCols[0] + 1));
        const gr = pet.homeRows[0] + Math.floor(Math.random() * (pet.homeRows[1] - pet.homeRows[0] + 1));
        if (!world.blockedGrid[gr]?.[gc]) {
          const p = findPath(pet.col, pet.row, gc, gr, -1, -1);
          if (p.length > 0 && p.length <= 16) pet.path = p;
        }
        pet.waitTimer = 3 + Math.random() * 5;
      }
    }
  }

  // Floating Hearts
  for (let i = world.hearts.length - 1; i >= 0; i--) {
    const h = world.hearts[i];
    h.y -= 18 * dt;
    h.life -= dt;
    if (h.life <= 0) world.hearts.splice(i, 1);
  }

  // Smooth Camera Interpolation
  if (appState.followAgent) {
    const target = world.entities.find((e) => e.id === appState.selectedAgentId);
    if (target) {
      camera.targetX = target.x + 8;
      camera.targetY = target.y + 4;
    }
  }
  if (camera.targetX !== null) {
    camera.x += (camera.targetX - camera.x) * Math.min(1, dt * 8);
    camera.y += (camera.targetY - camera.y) * Math.min(1, dt * 8);
    if (!appState.followAgent && Math.hypot(camera.targetX - camera.x, camera.targetY - camera.y) < 0.5) {
      camera.x = camera.targetX;
      camera.y = camera.targetY;
      camera.targetX = null;
      camera.targetY = null;
    }
  }
  if (camera.targetZoom !== null) {
    camera.zoom += (camera.targetZoom - camera.zoom) * Math.min(1, dt * 8);
    if (Math.abs(camera.targetZoom - camera.zoom) < 0.01) {
      camera.zoom = camera.targetZoom;
      camera.targetZoom = null;
    }
  }
}

function stepAlongPath(actor, stepPx) {
  if (actor.path.length === 0) return;
  const next = actor.path[0];
  const tx = next.col * TILE;
  const ty = next.row * TILE;
  const dx = tx - actor.x;
  const dy = ty - actor.y;
  const dist = Math.hypot(dx, dy);

  if (Math.abs(dx) > Math.abs(dy)) {
    actor.dir = dx >= 0 ? 'right' : 'left';
  } else if (Math.abs(dy) > 0.1) {
    actor.dir = dy >= 0 ? 'down' : 'up';
  }

  if (dist <= stepPx) {
    actor.x = tx;
    actor.y = ty;
    actor.col = next.col;
    actor.row = next.row;
    actor.path.shift();
  } else {
    actor.x += (dx / dist) * stepPx;
    actor.y += (dy / dist) * stepPx;
  }
}

// ── Pixel-Perfect Canvas Renderer ───────────────────────────────
function renderOffice(ctx, viewW, viewH) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Background void
  ctx.fillStyle = appState.nightMode ? '#090b10' : '#11141d';
  ctx.fillRect(0, 0, viewW, viewH);

  const z = camera.zoom;
  const offsetX = Math.round(viewW / 2 - camera.x * z);
  const offsetY = Math.round(viewH / 2 - camera.y * z);

  ctx.translate(offsetX, offsetY);
  ctx.scale(z, z);

  // 1. Draw Floor Tiles (16x16)
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      const flName = world.floorGrid[r][c];
      if (!flName) continue;
      const img = assets.floors[flName];
      if (img) {
        ctx.drawImage(img, c * TILE, r * TILE, TILE, TILE);
      }
    }
  }

  // Subtle floor zone borders & cleanroom hazard stripe for Div 4
  ctx.fillStyle = 'rgba(20, 184, 166, 0.20)';
  ctx.fillRect(22 * TILE, 16 * TILE, 3 * TILE, 2);

  // 2. Collect Y-Sorted Renderables: Auto-Tiled 3D Walls + Furniture + Characters + Pets
  const drawables = [];

  // 2a. 4-Bitmask Auto-Tiled Walls (`N=1, E=2, S=4, W=8` on 64x128 sheet -> 4x4 of 16x32)
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      const wStyle = world.wallGrid[r][c];
      if (!wStyle) continue;
      const sheet = assets.walls[wStyle] || assets.walls.wall_0;
      if (!sheet) continue;
      let mask = 0;
      if (r > 0 && world.wallGrid[r - 1][c]) mask |= 1;
      if (c < MAP_COLS - 1 && world.wallGrid[r][c + 1]) mask |= 2;
      if (r < MAP_ROWS - 1 && world.wallGrid[r + 1][c]) mask |= 4;
      if (c > 0 && world.wallGrid[r][c - 1]) mask |= 8;

      const sx = (mask % 4) * 16;
      const sy = Math.floor(mask / 4) * 32;
      drawables.push({
        zY: (r + 1) * TILE,
        draw: () => {
          ctx.drawImage(sheet, sx, sy, 16, 32, c * TILE, (r - 1) * TILE, 16, 32);
        },
      });
    }
  }

  // 2b. Furniture sprites
  for (const f of world.furnitureList) {
    const img = assets.furniture[f.type];
    if (!img) continue;
    drawables.push({
      zY: f.zY,
      draw: () => {
        if (f.flip) {
          const fc = getFlippedCanvas(`furn:${f.type}`, img, 0, 0, f.w, f.h);
          ctx.drawImage(fc, f.x, f.y, f.w, f.h);
        } else {
          ctx.drawImage(img, f.x, f.y, f.w, f.h);
        }
      },
    });
  }

  // 2c. 23 Group Agents (`128x96` sheet: 8 cols x 3 rows of 16x32)
  for (const ent of world.entities) {
    const sheet = assets.chars[ent.id];
    if (!sheet) continue;

    const isSelected = ent.id === appState.selectedAgentId;
    const isHovered = ent.id === appState.hoveredAgentId;
    const st = ent.meta?.status || 'idle';

    // Determine direction row & animation frame column (0..7)
    const dirRow = ent.dir === 'up' ? 1 : ent.dir === 'down' ? 0 : 2;
    const flipLeft = ent.dir === 'left';

    let frameCol = 1; // standing neutral
    if (ent.mode === 'walking_out' || ent.mode === 'walking_back') {
      const cycle = [0, 1, 2, 1];
      frameCol = cycle[Math.floor(ent.animTime * 7.5) % 4];
    } else if (ent.mode === 'seated') {
      if (st === 'working' || st === 'boss') {
        frameCol = 3 + (Math.floor(ent.animTime * 5.5) % 2); // type1, type2
      } else if (st === 'meeting' || st === 'done') {
        frameCol = 5 + (Math.floor(ent.animTime * 2.2) % 2); // read1, read2
      } else {
        frameCol = 7; // seated relaxed
      }
    } else {
      // Strolling pause
      frameCol = 5 + (Math.floor(ent.animTime * 2) % 2);
    }

    const sx = frameCol * 16;
    const sy = dirRow * 32;
    const sitOffsetY = ent.mode === 'seated' ? 3 : 0;
    const drawX = Math.round(ent.x);
    const drawY = Math.round(ent.y - 16 + sitOffsetY);
    const zY = ent.y + TILE + (ent.mode === 'seated' ? 2 : 0.5);

    drawables.push({
      zY,
      draw: () => {
        // Soft pixel shadow under feet
        ctx.fillStyle = isSelected ? 'rgba(245, 158, 11, 0.55)' : 'rgba(0, 0, 0, 0.32)';
        ctx.fillRect(drawX + 3, Math.round(ent.y + 12), 10, 3);

        if (isSelected || isHovered) {
          ctx.strokeStyle = isSelected ? '#f59e0b' : '#38bdf8';
          ctx.lineWidth = 1;
          ctx.strokeRect(drawX - 1, drawY + 2, 18, 30);
        }

        if (flipLeft) {
          const fc = getFlippedCanvas(`char:${ent.id}`, sheet, sx, sy, 16, 32);
          ctx.drawImage(fc, drawX, drawY, 16, 32);
        } else {
          ctx.drawImage(sheet, sx, sy, 16, 32, drawX, drawY, 16, 32);
        }
      },
    });
  }

  // 2d. Roaming Office Pets (`96x96` sheet)
  for (const pet of world.pets) {
    const sheet = assets.pets[pet.id];
    if (!sheet) continue;
    const f = Math.floor(pet.animTime * (pet.moving ? 7 : 2.5)) % 3;
    let sx = 0, sy = 0, sw = 16, sh = 32, flip = false;

    if (pet.moving && (pet.dir === 'right' || pet.dir === 'left')) {
      sx = f * 32;
      sy = 64;
      sw = 32;
      sh = 32;
      flip = pet.dir === 'left';
    } else if (pet.dir === 'up') {
      sx = (pet.moving ? f : 3 + f) * 16;
      sy = 32;
    } else {
      sx = (pet.moving ? f : 3 + f) * 16;
      sy = 0;
    }

    const px = Math.round(pet.x - (sw === 32 ? 8 : 0));
    const py = Math.round(pet.y - 14);
    drawables.push({
      zY: pet.y + TILE,
      draw: () => {
        if (flip) {
          const fc = getFlippedCanvas(`pet:${pet.id}`, sheet, sx, sy, sw, sh);
          ctx.drawImage(fc, px, py, sw, sh);
        } else {
          ctx.drawImage(sheet, sx, sy, sw, sh, px, py, sw, sh);
        }
      },
    });
  }

  // Sort by Y-depth & execute pixel draws
  drawables.sort((a, b) => a.zY - b.zY);
  for (const d of drawables) d.draw();

  // 3. Night / Evening Cozy Warm Lamp Lighting Overlay
  if (appState.nightMode) {
    ctx.fillStyle = 'rgba(10, 16, 34, 0.34)';
    ctx.fillRect(0, 0, MAP_COLS * TILE, MAP_ROWS * TILE);
    // Warm desk monitor & lounge lamp pools
    for (const ent of world.entities) {
      if (ent.mode === 'seated') {
        const grad = ctx.createRadialGradient(ent.x + 8, ent.y, 2, ent.x + 8, ent.y, 34);
        grad.addColorStop(0, 'rgba(251, 191, 36, 0.16)');
        grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(ent.x - 28, ent.y - 34, 72, 72);
      }
    }
  }

  ctx.restore();

  // 4. Crisp High-DPI Screen-Space Labels, Room Signboards & Speech Bubbles
  renderScreenSpaceOverlays(ctx, offsetX, offsetY, z);
}

function renderScreenSpaceOverlays(ctx, offsetX, offsetY, z) {
  ctx.save();

  // Room Header Signboards
  const wingRooms = [ROOMS.cashflow, ROOMS.hq, ROOMS.crypto, ROOMS.stock, ROOMS.quant_lab];
  for (const rm of wingRooms) {
    const sx = offsetX + ((rm.x1 + rm.x2 + 1) / 2) * TILE * z;
    const sy = offsetY + (rm.y1 - 0.75) * TILE * z;
    const text = rm.shortLabel;
    ctx.font = '700 11px "Space Grotesk", "Noto Sans TC", sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 18;
    const bh = 20;

    ctx.fillStyle = 'rgba(15, 18, 26, 0.86)';
    roundRect(ctx, sx - bw / 2, sy - bh / 2, bw, bh, 5);
    ctx.fill();
    ctx.strokeStyle = rm.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#f3f4f6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, sx, sy + 0.5);
  }

  // Div 4 Cleanroom Airlock Floor Warning Badge
  if (z >= 1.7) {
    const ax = offsetX + 23.5 * TILE * z;
    const ay = offsetY + 15.6 * TILE * z;
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    const lbl = '🔒 AIRLOCK · 100% ISOLATED';
    const lw = ctx.measureText(lbl).width + 10;
    ctx.fillStyle = 'rgba(13, 38, 38, 0.9)';
    roundRect(ctx, ax - lw / 2, ay - 8, lw, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#5eead4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, ax, ay);
  }

  // Agent Nameplates & Rotating Live Speech Bubbles
  for (let i = 0; i < world.entities.length; i++) {
    const ent = world.entities[i];
    const ag = ent.meta || {};
    const sx = offsetX + (ent.x + 8) * z;
    const footY = offsetY + (ent.y + 16) * z;
    const headY = offsetY + (ent.y - 14) * z;
    const isSelected = ent.id === appState.selectedAgentId;
    const isHovered = ent.id === appState.hoveredAgentId;

    // Nameplate below feet (shown when zoom >= 1.8 or hovered/selected)
    if (z >= 1.75 || isSelected || isHovered) {
      const nameStr = ag.name || ent.id;
      ctx.font = `${isSelected ? '700' : '600'} 10.5px "Noto Sans TC", sans-serif`;
      const nw = ctx.measureText(nameStr).width + 14;
      ctx.fillStyle = isSelected ? 'rgba(245, 158, 11, 0.95)' : 'rgba(15, 18, 26, 0.82)';
      roundRect(ctx, sx - nw / 2, footY + 1, nw, 16, 4);
      ctx.fill();

      // Status indicator dot
      const dotColor =
        ag.status === 'working' || ag.isBoss ? '#10b981' :
        ag.status === 'meeting' ? '#f59e0b' :
        ag.status === 'idle' ? '#38bdf8' : '#94a3b8';
      ctx.fillStyle = isSelected ? '#11141d' : dotColor;
      ctx.beginPath();
      ctx.arc(sx - nw / 2 + 5.5, footY + 9, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSelected ? '#11141d' : '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(nameStr, sx - nw / 2 + 10.5, footY + 9.5);
    }

    // Speech Bubble above head: always show for selected/hovered/strolling, or staggered 4-at-a-time live pulse
    const pulseSlot = Math.floor((Date.now() / 4200)) % 6 === (i % 6);
    const showThisBubble =
      appState.showBubbles &&
      (isSelected || isHovered || ent.mode === 'strolling' || pulseSlot);

    if (showThisBubble) {
      const text = ent.mode === 'strolling' && ent.strollGoal
        ? ent.strollGoal.label
        : ent.bubbleText;
      if (text) {
        ctx.font = '600 10.5px "Noto Sans TC", sans-serif';
        const tw = ctx.measureText(text).width;
        const bw = tw + 14;
        const bh = 20;
        const by = headY - 14;

        ctx.fillStyle = isSelected ? '#fef3c7' : 'rgba(255, 255, 255, 0.95)';
        roundRect(ctx, sx - bw / 2, by - bh / 2, bw, bh, 5);
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#d97706' : '#1e293b';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Speech tail triangle
        ctx.beginPath();
        ctx.moveTo(sx - 4, by + bh / 2);
        ctx.lineTo(sx + 4, by + bh / 2);
        ctx.lineTo(sx, by + bh / 2 + 5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, sx, by + 0.5);
      }
    }
  }

  // Pet Heart Bubbles
  for (const h of world.hearts) {
    const hx = offsetX + h.x * z;
    const hy = offsetY + h.y * z;
    ctx.font = '700 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(244, 63, 94, ${Math.max(0, Math.min(1, h.life))})`;
    ctx.fillText('♥', hx, hy);
  }

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ── Live Data Fetching (`state.json` + Cross-Division Telemetry) ─
async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function refreshAllTelemetry() {
  const bust = Date.now();
  const [st, d1, d2, d3, d4] = await Promise.all([
    fetchJsonSafe(`state.json?t=${bust}`),
    fetchJsonSafe(`https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/div1_traffic.json?t=${bust}`),
    fetchJsonSafe(`https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/portfolio.json?t=${bust}`),
    fetchJsonSafe(`https://raw.githubusercontent.com/howardKung/crypto-alpha-warroom/main/crypto_portfolio.json?t=${bust}`),
    fetchJsonSafe(`https://raw.githubusercontent.com/howardKung/quant-strategy-lab/main/forward_sandbox/ledger.json?t=${bust}`),
  ]);

  if (st) {
    appState.officeData = st;
    syncEntitiesFromState(st.agents || []);
  }
  if (d1) appState.div1 = d1;
  if (d2) appState.div2 = d2;
  if (d3) appState.div3 = d3;
  if (d4) appState.div4 = d4;

  renderTopTelemetry();
  renderInspector();
}

// ── UI Rendering: Top Telemetry, Taiwan Clock & Right Inspector ─
function startTaiwanClock() {
  const el = document.getElementById('twClock');
  const tick = () => {
    const now = new Date();
    const fmt = new Intl.DateTimeFormat('zh-TW', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);
    if (el) el.textContent = fmt;
  };
  tick();
  setInterval(tick, 1000);
}

function fmtMoney(n) {
  return 'NT$' + Number(n || 0).toLocaleString('en-US');
}

function renderTopTelemetry() {
  const q = appState.officeData?.quota || {};
  const rem = q.remaining ?? 100;
  const qEl = document.getElementById('valQuota');
  if (qEl) {
    qEl.textContent = `${rem}%`;
    qEl.className = `val ${rem >= 30 ? 'val-teal' : 'val-amber'}`;
  }

  if (appState.div2?.summary) {
    const s2 = appState.div2.summary;
    const pct = Number(s2.totalReturnPct || 0);
    const el2 = document.getElementById('valDiv2');
    if (el2) {
      el2.textContent = `${fmtMoney(s2.navTwd)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`;
      el2.className = `val ${pct >= 0 ? 'val-up' : 'val-down'}`;
    }
  }

  if (appState.div3?.summary) {
    const s3 = appState.div3.summary;
    const alpha = Number(s3.alphaVsBtcPct || 0);
    const el3 = document.getElementById('valDiv3');
    if (el3) {
      el3.textContent = `${fmtMoney(s3.navTwd)} (vs BTC +${alpha.toFixed(1)}%)`;
      el3.className = 'val val-amber';
    }
  }

  if (appState.div4) {
    const count = (appState.div4.activeProbationStrategies || []).length;
    const el4 = document.getElementById('valDiv4');
    if (el4) el4.textContent = `${count}/4 市場沙盒運行`;
  }

  if (appState.div1?.apify) {
    const el1 = document.getElementById('valDiv1');
    if (el1) el1.textContent = `${appState.div1.apify.liveCount || 5} APIs + SEO Hub`;
  }
}

function renderInspector() {
  const container = document.getElementById('inspectorBody');
  if (!container || !appState.officeData) return;

  const agents = appState.officeData.agents || [];
  const reports = appState.officeData.reports || [];

  if (appState.activeTab === 'agent') {
    const sel = agents.find((a) => a.id === appState.selectedAgentId) || agents[0];
    if (!sel) return;

    const divLabels = {
      hq: '👑 集團總部＆總務處',
      cashflow: '💰 第一事業部 · 金流戰隊',
      stock: '📈 第二事業部 · 股市戰情部',
      crypto: '🪙 第三事業部 · 加密戰情部',
      quant_lab: '🧪 第四事業部 · 量化研究院 (100%隔離)',
    };

    let html = `
      <div class="agent-hero-card">
        <div class="agent-hero-top">
          <div class="sprite-avatar-box"><canvas id="avatarPreviewCanvas" width="16" height="32"></canvas></div>
          <div class="agent-meta">
            <h2>${escapeHtml(sel.name)}</h2>
            <div class="agent-role-line">${escapeHtml(sel.role || '')}</div>
            <div class="badge-row">
              <span class="mini-badge">${escapeHtml(divLabels[sel.division] || sel.division)}</span>
              <span class="mini-badge">${escapeHtml(sel.brainTier || '⚡ FLASH')}</span>
            </div>
          </div>
        </div>
        <div class="agent-task-box">${escapeHtml(sel.currentTask || '待命中')}</div>
        <div class="agent-stats-grid">
          <div class="stat-cell"><div class="k">當前狀態</div><div class="v">${escapeHtml((sel.status || 'idle').toUpperCase())}</div></div>
          <div class="stat-cell"><div class="k">完成任務</div><div class="v">${Number(sel.tasksCompleted || 0)} 件</div></div>
          <div class="stat-cell"><div class="k">可用額度</div><div class="v">${Number(sel.quota ?? 100)}%</div></div>
        </div>
      </div>
    `;

    // Grouped Roster
    const groups = [
      ['hq', '👑 總裁室 ＆ 直屬幕僚'],
      ['cashflow', '💰 第一事業部：生存金流戰隊'],
      ['stock', '📈 第二事業部：Alpha 股市戰情'],
      ['crypto', '🪙 第三事業部：24/7 加密戰情'],
      ['quant_lab', '🧪 第四事業部：量化研究院【隔離】'],
    ];

    for (const [gKey, gTitle] of groups) {
      const members = agents.filter((a) => a.division === gKey);
      if (!members.length) continue;
      html += `<div class="roster-group-title"><span>${gTitle}</span><span>${members.length} 人</span></div>`;
      for (const m of members) {
        const dotCls =
          m.status === 'working' || m.isBoss ? 'status-working' :
          m.status === 'meeting' ? 'status-meeting' :
          m.status === 'idle' ? 'status-idle' : 'status-done';
        html += `
          <div class="roster-item ${m.id === sel.id ? 'selected' : ''}" data-agent-id="${escapeHtml(m.id)}">
            <div class="roster-left">
              <span class="status-dot ${dotCls}"></span>
              <div>
                <div class="roster-name">${escapeHtml(m.name)}</div>
                <div class="roster-sub">${escapeHtml(m.role || '')}</div>
              </div>
            </div>
            <span class="mini-badge tabular">#${Number(m.tasksCompleted || 0)}</span>
          </div>
        `;
      }
    }

    container.innerHTML = html;

    // Draw crisp 2x pixel portrait of selected agent
    const avCanvas = document.getElementById('avatarPreviewCanvas');
    const sheet = assets.chars[sel.id];
    if (avCanvas && sheet) {
      const acx = avCanvas.getContext('2d');
      acx.imageSmoothingEnabled = false;
      acx.clearRect(0, 0, 16, 32);
      acx.drawImage(sheet, 16, 0, 16, 32, 0, 0, 16, 32);
    }

    container.querySelectorAll('.roster-item').forEach((el) => {
      el.addEventListener('click', () => {
        const aid = el.getAttribute('data-agent-id');
        focusOnAgent(aid);
      });
    });
  } else if (appState.activeTab === 'feed') {
    container.innerHTML = reports.slice(0, 25).map((r) => `
      <article class="report-card">
        <div class="report-head">
          <span class="report-author">${escapeHtml(r.agentName || r.agentId || '系統打卡')}</span>
          <span class="report-time">${escapeHtml(r.time || '')}</span>
        </div>
        <div class="report-body">${escapeHtml(r.summary || '')}</div>
      </article>
    `).join('');
  } else if (appState.activeTab === 'hq') {
    const q = appState.officeData.quota || {};
    const live = q.live || {};
    const gw = live.buckets?.geminiWeekly || {};
    const g5 = live.buckets?.gemini5h || {};

    container.innerHTML = `
      <div class="quota-panel-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>🔋 集團真實算力額度監控</strong>
          <span class="tabular" style="color:var(--accent-emerald);font-weight:700;">${q.remaining ?? 100}% / 100%</span>
        </div>
        <div class="quota-bar-track"><div class="quota-bar-fill" style="width:${q.remaining ?? 100}%"></div></div>
        <div style="font-size:11px;color:var(--text-muted);display:grid;gap:4px;">
          <div>5h 滾動額度：<span class="tabular" style="color:var(--text-primary)">${g5.pct ?? 100}%</span>（防線 ≥5%）</div>
          <div>週額度剩餘：<span class="tabular" style="color:var(--text-primary)">${gw.pct ?? 100}%</span>（防線 ≥10%）</div>
          <div>下次週重置：<span class="tabular">${escapeHtml(live.primaryResetTime || '-')}</span></div>
          <div>最後同步：<span class="tabular">${escapeHtml(live.syncedAt || appState.officeData.lastUpdated || '-')}</span></div>
        </div>
      </div>

      <div class="roster-group-title"><span>🌐 集團四大事業部公開戰情網</span></div>
      <div class="portal-links-grid">
        <a class="portal-card" href="https://howardkung.github.io/signalstack-revops-os/" target="_blank" rel="noopener">
          <div>
            <div class="p-title">💰 第一事業部 · SignalStack 金流總門戶</div>
            <div class="p-desc">Zero-PII B2B 信號情報即時預覽 ＆ Apify / Gumroad 漏斗</div>
          </div>
          <span>↗</span>
        </a>
        <a class="portal-card" href="https://howardkung.github.io/alpha-stock-warroom/" target="_blank" rel="noopener">
          <div>
            <div class="p-title">📈 第二事業部 · 台美股百萬實盤模擬網</div>
            <div class="p-desc">即時淨值、5 大嚴格移動停利風控與 12 大題材候選池</div>
          </div>
          <span>↗</span>
        </a>
        <a class="portal-card" href="https://howardkung.github.io/crypto-alpha-warroom/" target="_blank" rel="noopener">
          <div>
            <div class="p-title">🪙 第三事業部 · 24/7 加密百萬模擬戰情網</div>
            <div class="p-desc">每 20 分鐘自動結算、62.7% 防爆現金與零槓桿風控</div>
          </div>
          <span>↗</span>
        </a>
        <a class="portal-card" href="https://howardkung.github.io/quant-strategy-lab/" target="_blank" rel="noopener">
          <div>
            <div class="p-title">🧪 第四事業部 · 跨市場量化策略研究院</div>
            <div class="p-desc">100% 物理隔離 · 14 關反作弊終審與 $0 前向試營運沙盒</div>
          </div>
          <span>↗</span>
        </a>
        <a class="portal-card" href="org-chart.html">
          <div>
            <div class="p-title">🏛️ 集團 23 人完整組織編制圖</div>
            <div class="p-desc">三級腦力分級（PRO / FLASH / 0-額度自動化）職掌一覽</div>
          </div>
          <span>→</span>
        </a>
      </div>

      <div class="quota-panel-card" style="font-size:11px;color:var(--text-muted);">
        <strong style="color:var(--text-secondary);">🎨 開源像素基底致謝 (MIT License)</strong>
        <div>本辦公室採用 GitHub 熱門開源專案 <code>pixel-agents-hq/pixel-agents</code> (10.8k⭐, MIT) 像素家具、寵物與多層角色紙娃娃引擎客製打造。舊版頁面保留於 <a href="legacy3d.html" style="color:var(--accent-teal);">legacy3d.html</a> 與 <a href="classic2d.html" style="color:var(--accent-teal);">classic2d.html</a>。</div>
      </div>
    `;
  }
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Camera & Canvas Interaction ─────────────────────────────────
function fitCampusCamera(viewW, viewH) {
  const worldW = MAP_COLS * TILE;
  const worldH = MAP_ROWS * TILE;
  const fitZ = Math.min((viewW - 36) / worldW, (viewH - 36) / worldH);
  // Snap to crisp pixel-friendly zoom step
  const clamped = Math.max(1.25, Math.min(4.5, Math.round(fitZ * 4) / 4));
  camera.targetX = worldW / 2;
  camera.targetY = worldH / 2;
  camera.targetZoom = clamped;
}

function focusOnRoom(roomId, canvas) {
  appState.activeRoom = roomId;
  appState.followAgent = false;
  updateFollowBtn();
  document.querySelectorAll('.room-btn').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-room') === roomId);
  });

  if (roomId === 'all') {
    fitCampusCamera(canvas.clientWidth, canvas.clientHeight);
    return;
  }
  const rm = ROOMS[roomId];
  if (!rm) return;
  camera.targetX = rm.cx * TILE;
  camera.targetY = rm.cy * TILE;
  camera.targetZoom = rm.zoom || 3.0;
}

function focusOnAgent(agentId) {
  appState.selectedAgentId = agentId;
  const ent = world.entities.find((e) => e.id === agentId);
  if (ent) {
    camera.targetX = ent.x + 8;
    camera.targetY = ent.y + 4;
    if (camera.zoom < 2.6) camera.targetZoom = 3.0;
  }
  if (appState.activeTab !== 'agent') {
    setActiveInspectorTab('agent');
  } else {
    renderInspector();
  }
}

function setActiveInspectorTab(tab) {
  appState.activeTab = tab;
  document.querySelectorAll('.insp-tab').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tab);
  });
  renderInspector();
}

function showToast(msg) {
  const el = document.getElementById('officeToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('visible');
  clearTimeout(showToast._tid);
  showToast._tid = setTimeout(() => el.classList.remove('visible'), 2400);
}

function updateFollowBtn() {
  const btn = document.getElementById('btnFollow');
  if (btn) btn.classList.toggle('active', appState.followAgent);
}

function screenToWorld(clientX, clientY, canvas) {
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  const offsetX = Math.round(canvas.clientWidth / 2 - camera.x * camera.zoom);
  const offsetY = Math.round(canvas.clientHeight / 2 - camera.y * camera.zoom);
  return {
    wx: (sx - offsetX) / camera.zoom,
    wy: (sy - offsetY) / camera.zoom,
  };
}

function findHitEntity(wx, wy) {
  // Check pets first!
  for (const pet of world.pets) {
    if (wx >= pet.x - 6 && wx <= pet.x + 22 && wy >= pet.y - 14 && wy <= pet.y + 18) {
      return { kind: 'pet', pet };
    }
  }
  // Check characters (top-down reverse Y so front character wins)
  const sorted = [...world.entities].sort((a, b) => b.y - a.y);
  for (const ent of sorted) {
    if (wx >= ent.x - 3 && wx <= ent.x + 19 && wy >= ent.y - 18 && wy <= ent.y + 18) {
      return { kind: 'agent', ent };
    }
  }
  return null;
}

function bindEvents(canvas) {
  const viewport = document.getElementById('canvasViewport');

  viewport.addEventListener('pointerdown', (e) => {
    camera.dragging = true;
    camera.movedPx = 0;
    camera.dragStartX = e.clientX;
    camera.dragStartY = e.clientY;
    camera.camStartX = camera.x;
    camera.camStartY = camera.y;
    camera.targetX = null;
    camera.targetY = null;
    viewport.setPointerCapture(e.pointerId);
  });

  viewport.addEventListener('pointermove', (e) => {
    const { wx, wy } = screenToWorld(e.clientX, e.clientY, canvas);
    if (camera.dragging) {
      const dx = e.clientX - camera.dragStartX;
      const dy = e.clientY - camera.dragStartY;
      camera.movedPx = Math.hypot(dx, dy);
      if (camera.movedPx > 3 && appState.followAgent) {
        appState.followAgent = false;
        updateFollowBtn();
      }
      camera.x = camera.camStartX - dx / camera.zoom;
      camera.y = camera.camStartY - dy / camera.zoom;
      return;
    }

    const hit = findHitEntity(wx, wy);
    appState.hoveredAgentId = hit?.kind === 'agent' ? hit.ent.id : null;
    viewport.style.cursor = hit ? 'pointer' : 'grab';
  });

  viewport.addEventListener('pointerup', (e) => {
    const wasClick = camera.movedPx < 6;
    camera.dragging = false;
    if (!wasClick) return;

    const { wx, wy } = screenToWorld(e.clientX, e.clientY, canvas);
    const hit = findHitEntity(wx, wy);
    if (hit?.kind === 'pet') {
      world.hearts.push({ x: hit.pet.x + 8, y: hit.pet.y - 14, life: 1.4 });
      showToast(hit.pet.id === 'gitcat' ? '🐱 摸了摸 GitCat 招財黑貓！喵～好運算力 +100%' : '🐶 摸了摸 Claudio 總部萌寵！汪～團隊士氣滿滿！');
    } else if (hit?.kind === 'agent') {
      focusOnAgent(hit.ent.id);
      const stage = document.getElementById('workspaceStage');
      if (window.innerWidth <= 960 && stage.classList.contains('drawer-collapsed')) {
        stage.classList.remove('drawer-collapsed');
      }
    }
  });

  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    const nextZ = Math.max(1.1, Math.min(5.5, camera.zoom * factor));
    camera.targetZoom = null;
    camera.zoom = Math.round(nextZ * 20) / 20;
  }, { passive: false });

  // Room camera buttons
  document.querySelectorAll('.room-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      focusOnRoom(btn.getAttribute('data-room'), canvas);
    });
  });

  // Toolbar controls
  document.getElementById('btnZoomIn')?.addEventListener('click', () => {
    camera.targetZoom = Math.min(5.5, Math.round((camera.zoom + 0.5) * 2) / 2);
  });
  document.getElementById('btnZoomOut')?.addEventListener('click', () => {
    camera.targetZoom = Math.max(1.1, Math.round((camera.zoom - 0.5) * 2) / 2);
  });
  document.getElementById('btnFit')?.addEventListener('click', () => {
    focusOnRoom('all', canvas);
  });
  document.getElementById('btnFollow')?.addEventListener('click', () => {
    appState.followAgent = !appState.followAgent;
    updateFollowBtn();
    if (appState.followAgent) showToast('🎯 鏡頭已鎖定跟隨當前選中成員');
  });
  document.getElementById('btnBubbles')?.addEventListener('click', (e) => {
    appState.showBubbles = !appState.showBubbles;
    e.currentTarget.classList.toggle('active', appState.showBubbles);
  });
  document.getElementById('btnNight')?.addEventListener('click', (e) => {
    appState.nightMode = !appState.nightMode;
    e.currentTarget.classList.toggle('active', appState.nightMode);
    showToast(appState.nightMode ? '🌙 已切換至深夜戰情檯燈模式' : '☀️ 已切換至明亮工作室模式');
  });
  document.getElementById('btnToggleDrawer')?.addEventListener('click', () => {
    document.getElementById('workspaceStage')?.classList.toggle('drawer-collapsed');
    setTimeout(() => resizeCanvas(canvas), 230);
  });

  // Inspector tabs
  document.querySelectorAll('.insp-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveInspectorTab(btn.getAttribute('data-tab'));
    });
  });

  window.addEventListener('resize', () => resizeCanvas(canvas));
}

function resizeCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w === 0 || h === 0) return;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ── Bootstrap ───────────────────────────────────────────────────
async function boot() {
  startTaiwanClock();
  const canvas = document.getElementById('officeCanvas');
  if (window.innerWidth <= 960) {
    document.getElementById('workspaceStage')?.classList.add('drawer-collapsed');
  }
  resizeCanvas(canvas);
  buildCampusMap();

  await Promise.all([loadAllAssets(), refreshAllTelemetry()]);

  const bCanvas = document.getElementById('brandBossCanvas');
  if (bCanvas && assets.chars.boss) {
    const bcx = bCanvas.getContext('2d');
    bcx.imageSmoothingEnabled = false;
    bcx.drawImage(assets.chars.boss, 16, 4, 16, 22, 0, 0, 16, 22);
  }

  // Auto-select夜間檯燈氛圍 if Taiwan local hour is 20:00~05:59, or keep bright by default?
  // Keep bright cozy pixel studio by default so Boss sees crisp artwork immediately, with 1-click toggle!
  fitCampusCamera(canvas.clientWidth, canvas.clientHeight);
  camera.x = camera.targetX ?? camera.x;
  camera.y = camera.targetY ?? camera.y;
  camera.zoom = camera.targetZoom ?? camera.zoom;

  bindEvents(canvas);

  let lastTs = performance.now();
  const ctx = canvas.getContext('2d');
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    updateSimulation(dt);
    renderOffice(ctx, canvas.clientWidth, canvas.clientHeight);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Poll live telemetry every 30s ($0 cost)
  setInterval(refreshAllTelemetry, 30000);
}

window.addEventListener('DOMContentLoaded', boot);
