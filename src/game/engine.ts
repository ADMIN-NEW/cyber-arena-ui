import { SoundEngine } from './audio';
import {
  ARENA_HEIGHT,
  ARENA_MAP_LIST,
  ARENA_WIDTH,
  type ArenaMapId,
  BOTS_ENABLED,
  COOP_MAX_PLAYERS,
  DEFAULT_COMPANION_PROGRESS,
  DEFAULT_DAILY_REWARDS,
  DEFAULT_KOPUS_PROGRESS,
  DEFAULT_PERMANENT_UPGRADES,
  DEFAULT_VEHICLE_PROGRESS,
  DUEL_COVER_OBSTACLES,
  EVENT_COOLDOWN_MS,
  EVENT_TOTAL_WAVES,
  FIGHTER_CLASSES,
  KOPUS_CLASSES,
  RANK_BANNER_CROP_SPECS,
  RANK_BANNER_SHEET_PATH,
  RANK_TIERS,
  SNOWY_GIFT_LAST_HIT_RP,
  SNOWY_GIFT_LAST_HIT_TON,
  SNOWY_GIFT_MAX_HP,
  SNOWY_GIFT_PARTICIPANT_RP,
  SNOWY_GIFT_PARTICIPANT_TON,
  SNOWY_GIFT_TOP3_RP,
  SNOWY_GIFT_TOP3_TON,
  VEHICLE_CLASSES,
  WAVE_TRANSITION_SECONDS,
} from './constants';
import { firebaseService } from './firebase';
import { ObjectPool, type Poolable } from './pools';
import { getGlbVehicleSpriteCanvas, preloadVehicleGlbs } from './vehicleGlb';
import { getProcessedVehicleSprite, preloadVehicleSprites } from './vehicleSprites';
import {
  acknowledgeCyberFalconBadge,
  applyBentleyCaseSpinResult,
  applyCompanionCaseSpinResult,
  applyCompanionCoinBonus,
  applyCompanionHpRegen,
  applyCompanionRpBonus,
  applyPlasmaWolfShieldDamage,
  applyPlayerDamage,
  applySignedRpDelta,
  applyWaveClearRegen,
  canTankCrushEnemy,
  clampFrameDeltaTime,
  claimAccountWelcomeBonus,
  claimBonusPassCycleReward,
  claimDailyRewardProgress,
  computeClampedRemoteVelocity,
  computeCyberEntryStep,
  computeCyberTrailMarkAlpha,
  computeDuelRewards,
  computeHardcoreMatchRpDelta,
  computeKillRp,
  computeRunScore,
  computeTonDropAmount,
  computeWaveClearRp,
  computeWheelKinematicsStep,
  createInitialPlayerStats,
  dampAngleExp,
  dampExp,
  decayPerFrame60,
  evaluateNewPersonalRecord,
  evaluatePubgRankRewards,
  findFirstObstacleRayHit,
  generateEventWavePlan,
  generateWavePlan,
  getCompanionBuffs,
  getCompanionDef,
  getCoopSpawnPoint,
  DEFAULT_ARENA_MAP_PROGRESS,
  getRankForPoints,
  getVehicleStats,
  grantConquerorCompanion,
  hasActiveZavoyevatel,
  isEventAvailable,
  loadSavedProgress,
  normalizeAngleDelta,
  normalizeArenaMapProgress,
  normalizeCompanionProgress,
  normalizeDailyRewards,
  normalizeKopusProgress,
  normalizeRedeemedCodes,
  normalizeVehicleProgress,
  purchaseOrEquipArenaMap,
  purchaseOrEquipCompanion,
  purchaseOrEquipKopus,
  purchaseOrEquipVehicle,
  purchaseOrExchangeSupercar,
  purchasePermanentUpgrade,
  purchaseProFighter,
  registerComboKill,
  resolveCircleVsObstacles,
  rollEventRewards,
  sanitizeNickname,
  saveProgress,
  shouldKeepZavoyevatelStatus,
  stepPlasmaWolfShieldRecharge,
  tickComboTimer,
  unequipVehicle,
  upgradeKopusArmor,
  upgradeVehicleLevel,
} from './rules';
import type {
  ArenaMapProgress,
  ArenaObstacle,
  BentleyCaseItemDef,
  CompanionCaseItemDef,
  CompanionId,
  CompanionProgress,
  CoopAllyHud,
  CoopEnemySync,
  CoopPlayerSync,
  CoopRoomState,
  DailyRewardsProgress,
  DailyRewardStepDef,
  DuelOpponentHud,
  DuelRoomState,
  DuelSummary,
  EnemyType,
  EventCompletionSummary,
  FighterClassId,
  GameMode,
  GameState,
  GraphicsMode,
  HudSnapshot,
  KopusId,
  KopusProgress,
  NewRecordBannerData,
  PermanentUpgradeId,
  PlayerStats,
  RankBannerKey,
  RankUpEvent,
  RunSummary,
  SavedProgress,
  SnowyGiftDamageEntry,
  SnowyGiftMeta,
  SnowyGiftRoomPlayerSync,
  SnowyGiftVictorySummary,
  UpgradeCashbackResult,
  VehicleId,
  VehicleProgress,
  WavePlan,
  WeaponKind,
} from './types';

interface Particle extends Poolable {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
  kind: 'spark' | 'ring' | 'shard';
  angle: number;
  vAngle: number;
}

interface PlayerBullet extends Poolable {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  life: number;
  color: string;
  pierceLeft: number;
  homing: boolean;
  chainLeft: number;
  isCannonShell: boolean;
  splashRadius: number;
  fromPartner: boolean;
  visualOnly: boolean;
  hitIds: number[];
}

interface EnemyBullet extends Poolable {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  life: number;
  color: string;
}

interface TonCoin extends Poolable {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseValue: number;
  life: number;
  phase: number;
  magnetized: boolean;
}

interface GiftBoxDrop extends Poolable {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  phase: number;
  magnetized: boolean;
}

interface TrackMark extends Poolable {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
}

interface Snowflake {
  x: number;
  y: number;
  z: number;
  speedY: number;
  driftPhase: number;
  size: number;
  alpha: number;
}

interface FloatingText extends Poolable {
  x: number;
  y: number;
  z: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface BeamEffect extends Poolable {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  life: number;
  maxLife: number;
}

interface DashGhost extends Poolable {
  x: number;
  y: number;
  angle: number;
  classId: FighterClassId;
  color: string;
  life: number;
  maxLife: number;
}

interface Enemy extends Poolable {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  damage: number;
  color: string;
  tonBase: number;
  hitFlash: number;
  aiState: 'move' | 'windup' | 'attack' | 'cooldown' | 'dying';
  stateTimer: number;
  windupDuration: number;
  attackCooldown: number;
  aimAngle: number;
  orbitSign: number;
  deathTimer: number;
  hasToken: boolean;
  hasSantaHat: boolean;
  crushCooldown: number;
  netTargetX: number;
  netTargetY: number;
  netTargetAngle: number;
}

interface VehicleCyberTrailMark {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  phase: number;
  boost: boolean;
}

interface SnowyRemoteActor {
  active: boolean;
  uid: string;
  shortId: string;
  nickname: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  lastSnapshotMs: number;
  angle: number;
  targetAngle: number;
  hullAngle: number;
  targetHullAngle: number;
  prevHullAngle: number;
  wheelSpin: number;
  wheelSteer: number;
  wheelDrift: number;
  equippedFighter: FighterClassId;
  kopusId: KopusId;
  kopusLevel: number;
  equippedVehicle: VehicleId | null;
  vehicleLevel: number;
  winterTheme: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  rankPoints: number;
  rankTier: number;
  isZavoyevatel: boolean;
  lastShootSeq: number;
  lastUpdatedAt: number;
  trailPoints: Array<{ x: number; y: number; life: number; maxLife: number }>;
  trailHead: number;
  trailSampleTimer: number;
  trailMovedDist: number;
  vTrailPoints: Array<{ x: number; y: number; life: number; maxLife: number }>;
  vTrailHead: number;
  vTrailSampleTimer: number;
  vTrailMovedDist: number;
  vCyberMarks: VehicleCyberTrailMark[];
  vCyberMarkHead: number;
  vCyberMarkDist: number;
  vCyberMarkTimer: number;
  vCyberMarkPhase: number;
}

interface CoopRemoteActor {
  active: boolean;
  uid: string;
  nickname: string;
  slotIndex: number;
  kills: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  lastSnapshotMs: number;
  angle: number;
  targetAngle: number;
  hullAngle: number;
  targetHullAngle: number;
  prevHullAngle: number;
  wheelSpin: number;
  wheelSteer: number;
  wheelDrift: number;
  equippedFighter: FighterClassId;
  equippedVehicle: VehicleId | null;
  vehicleLevel: number;
  winterTheme: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  downed: boolean;
  reviveProgress: number;
  assistReviveProgress: number;
  rankPoints: number;
  rankTier: number;
  isZavoyevatel: boolean;
  lastShootSeq: number;
  lastUpdatedAt: number;
  vTrailPoints: Array<{ x: number; y: number; life: number; maxLife: number }>;
  vTrailHead: number;
  vTrailSampleTimer: number;
  vTrailMovedDist: number;
  vCyberMarks: VehicleCyberTrailMark[];
  vCyberMarkHead: number;
  vCyberMarkDist: number;
  vCyberMarkTimer: number;
  vCyberMarkPhase: number;
}

interface DepthRenderItem {
  y: number;
  kind:
    | 'coin'
    | 'gift'
    | 'enemy'
    | 'partner'
    | 'remote'
    | 'coop_remote'
    | 'snowy_remote'
    | 'obstacle'
    | 'player'
    | 'pbullet'
    | 'ebullet'
    | 'ghost';
  index: number;
}

interface ProjPoint {
  x: number;
  y: number;
  s: number;
}

export interface EngineCallbacks {
  onStateChange: (state: GameState) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onEventComplete: (summary: EventCompletionSummary) => void;
  onDuelComplete?: (summary: DuelSummary) => void;
  onSnowyGiftComplete?: (summary: SnowyGiftVictorySummary) => void;
  onStatsChange: (stats: PlayerStats, tonBalance: number) => void;
  onProgressChange: (progress: SavedProgress, fromCloud?: boolean) => void;
}

const GLOW_COLORS = [
  '#00f5ff',
  '#ff2a85',
  '#ffd500',
  '#FFE600',
  '#fbbf24',
  '#fb7185',
  '#39ff14',
  '#38bdf8',
  '#c084fc',
  '#ff6b2b',
  '#ef4444',
  '#a5f3fc',
  '#ffffff',
] as const;

const CAM_DIST_3D = 1120;
const Y_TILT_3D = 0.72;
const DEPTH_SLOPE_3D = 0.46;
const Z_LIFT_3D = 0.94;

// Precomputed unit polygon shapes for zero-GC 2D & 3D rendering
const SHIP_SHAPES: Record<FighterClassId, ReadonlyArray<readonly [number, number]>> = {
  uchburchak: [
    [20, 0],
    [-14, 14],
    [-8, 0],
    [-14, -14],
  ],
  tortburchak: [
    [16, -12],
    [16, 12],
    [-14, 15],
    [-14, -15],
  ],
  oltiburchak: Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 6;
    const r = i === 0 ? 21 : 15;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  }),
  romb: [
    [22, 0],
    [0, 14],
    [-18, 0],
    [0, -14],
  ],
  yulduz: Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5;
    const r = i % 2 === 0 ? 20 : 9;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  }),
  tank: [
    [22, -14],
    [22, 14],
    [-22, 16],
    [-22, -16],
  ],
};

// Detailed Tank sub-polygons (for multi-part 2D & 3D rendering)
const TANK_TREAD_LEFT: ReadonlyArray<readonly [number, number]> = [
  [24, -22],
  [24, -13],
  [-24, -13],
  [-24, -22],
];
const TANK_TREAD_RIGHT: ReadonlyArray<readonly [number, number]> = [
  [24, 13],
  [24, 22],
  [-24, 22],
  [-24, 13],
];
const TANK_HULL_PTS: ReadonlyArray<readonly [number, number]> = [
  [20, -12],
  [25, -7],
  [25, 7],
  [20, 12],
  [-20, 13],
  [-23, -13],
];
const TANK_TURRET_PTS: ReadonlyArray<readonly [number, number]> = [
  [12, -9],
  [12, 9],
  [-4, 12],
  [-13, 8],
  [-13, -8],
  [-4, -12],
];
const TANK_BARREL_PTS: ReadonlyArray<readonly [number, number]> = [
  [36, -3],
  [36, 3],
  [10, 3.8],
  [10, -3.8],
];

const ENEMY_SHAPES: Record<EnemyType, ReadonlyArray<readonly [number, number]>> = {
  chaser: [
    [1, 0],
    [-0.8, 0.78],
    [-0.35, 0],
    [-0.8, -0.78],
  ],
  sniper: [
    [1.1, 0],
    [0, 0.85],
    [-1, 0],
    [0, -0.85],
  ],
  charger: [
    [1, -0.55],
    [1, 0.55],
    [-0.9, 0.9],
    [-0.9, -0.9],
  ],
  orbiter: Array.from({ length: 5 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 5;
    return [Math.cos(a), Math.sin(a)] as const;
  }),
  boss: Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 8;
    const r = i % 2 === 0 ? 1 : 0.82;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  }),
  snowman: Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 10;
    return [Math.cos(a) * 0.92, Math.sin(a) * 0.92] as const;
  }),
  frost_drone: Array.from({ length: 12 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 12;
    const r = i % 2 === 0 ? 1.08 : 0.52;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  }),
  gift_pinata: [
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ],
  santa_boss: Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 8;
    const r = i % 2 === 0 ? 1.05 : 0.86;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  }),
  snowy_gift_boss: [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ],
};

const DRONE_SHAPE: ReadonlyArray<readonly [number, number]> = [
  [13, 0],
  [-9, 8],
  [-4, 0],
  [-9, -8],
];

const UNIT_SQUARE_SHAPE: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

const TREE_BASE_PTS: ReadonlyArray<readonly [number, number]> = [
  [0, -24],
  [21, 16],
  [-21, 16],
];

// Festive arena edge & corner props (placed along outer zones so center combat stays clean)
const FESTIVE_TREES: ReadonlyArray<readonly [number, number, number]> = [
  [115, 115, 1.15],
  [ARENA_WIDTH - 115, 115, 1.15],
  [115, ARENA_HEIGHT - 115, 1.1],
  [ARENA_WIDTH - 115, ARENA_HEIGHT - 115, 1.1],
  [550, 92, 0.95],
  [1650, 92, 0.95],
  [550, ARENA_HEIGHT - 92, 0.95],
  [1650, ARENA_HEIGHT - 92, 0.95],
  [92, 500, 0.9],
  [ARENA_WIDTH - 92, 500, 0.9],
  [92, 1000, 0.9],
  [ARENA_WIDTH - 92, 1000, 0.9],
];

const FESTIVE_CRATES: ReadonlyArray<readonly [number, number, string]> = [
  [175, 145, '#ef4444'],
  [ARENA_WIDTH - 175, 145, '#ffd500'],
  [175, ARENA_HEIGHT - 145, '#39ff14'],
  [ARENA_WIDTH - 175, ARENA_HEIGHT - 145, '#00f5ff'],
  [615, 112, '#ffd500'],
  [1585, 112, '#ef4444'],
];

interface ArenaMapVisualPalette {
  outerBg: string;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  floor2d: string;
  floor3d: string;
  gridColor2d: string;
  gridColor3d: string;
  subGrid3d: string;
  beacon3d: string;
  wallBackColor: string;
  wallSideColor: string;
  wallBodyFill: string;
  pillarBaseFill: string;
  pillarTopFill: string;
  grateFill: string;
  grateBorder: string;
  grateGrill: string;
}

const ARENA_MAP_PALETTES: Record<ArenaMapId, ArenaMapVisualPalette> = {
  kiber_taktik: {
    outerBg: '#060914',
    skyTop: '#04060d',
    skyMid: '#070b18',
    skyBot: '#0b1024',
    floor2d: '#0b1222',
    floor3d: 'rgba(11, 18, 34, 0.94)',
    gridColor2d: 'rgba(0, 245, 255, 0.14)',
    gridColor3d: 'rgba(0, 245, 255, 0.16)',
    subGrid3d: 'rgba(255, 42, 133, 0.11)',
    beacon3d: 'rgba(0, 245, 255, 0.34)',
    wallBackColor: '#00f5ff',
    wallSideColor: '#ff2a85',
    wallBodyFill: '#0f172a',
    pillarBaseFill: '#0b1326',
    pillarTopFill: '#0d1730',
    grateFill: 'rgba(10, 14, 26, 0.72)',
    grateBorder: 'rgba(0, 245, 255, 0.25)',
    grateGrill: 'rgba(0, 245, 255, 0.42)',
  },
  qishki_neon: {
    outerBg: '#10243e',
    skyTop: '#0b1a30',
    skyMid: '#132b4a',
    skyBot: '#1d436e',
    floor2d: '#1b385c',
    floor3d: 'rgba(27, 56, 92, 0.94)',
    gridColor2d: 'rgba(219, 234, 254, 0.24)',
    gridColor3d: 'rgba(219, 234, 254, 0.26)',
    subGrid3d: 'rgba(186, 230, 253, 0.18)',
    beacon3d: 'rgba(224, 242, 254, 0.48)',
    wallBackColor: '#38bdf8',
    wallSideColor: '#e0f2fe',
    wallBodyFill: '#1e3a5f',
    pillarBaseFill: '#172e4d',
    pillarTopFill: '#244775',
    grateFill: 'rgba(219, 234, 254, 0.16)',
    grateBorder: 'rgba(186, 230, 253, 0.48)',
    grateGrill: 'rgba(224, 242, 254, 0.65)',
  },
  tungi_asfalt: {
    outerBg: '#06080d',
    skyTop: '#040509',
    skyMid: '#090c14',
    skyBot: '#141720',
    floor2d: '#090d16',
    floor3d: 'rgba(9, 13, 22, 0.96)',
    gridColor2d: 'rgba(0, 245, 255, 0.10)',
    gridColor3d: 'rgba(0, 245, 255, 0.11)',
    subGrid3d: 'rgba(251, 191, 36, 0.14)',
    beacon3d: 'rgba(251, 191, 36, 0.42)',
    wallBackColor: '#fbbf24',
    wallSideColor: '#00f5ff',
    wallBodyFill: '#18181b',
    pillarBaseFill: '#18181b',
    pillarTopFill: '#27272a',
    grateFill: 'rgba(24, 24, 27, 0.85)',
    grateBorder: 'rgba(251, 191, 36, 0.32)',
    grateGrill: 'rgba(251, 191, 36, 0.48)',
  },
  muzli_qala: {
    outerBg: '#051c2c',
    skyTop: '#041422',
    skyMid: '#08293f',
    skyBot: '#0c3f5e',
    floor2d: '#0c4a6e',
    floor3d: 'rgba(12, 74, 110, 0.94)',
    gridColor2d: 'rgba(125, 211, 252, 0.22)',
    gridColor3d: 'rgba(125, 211, 252, 0.24)',
    subGrid3d: 'rgba(56, 189, 248, 0.18)',
    beacon3d: 'rgba(186, 230, 253, 0.45)',
    wallBackColor: '#38bdf8',
    wallSideColor: '#94a3b8',
    wallBodyFill: '#1e293b',
    pillarBaseFill: '#1e293b',
    pillarTopFill: '#334155',
    grateFill: 'rgba(8, 47, 73, 0.85)',
    grateBorder: 'rgba(56, 189, 248, 0.42)',
    grateGrill: 'rgba(186, 230, 253, 0.58)',
  },
  oltin_zavoyevatel: {
    outerBg: '#0d0a04',
    skyTop: '#080602',
    skyMid: '#130e04',
    skyBot: '#211806',
    floor2d: '#14110a',
    floor3d: 'rgba(20, 17, 10, 0.96)',
    gridColor2d: 'rgba(255, 230, 0, 0.18)',
    gridColor3d: 'rgba(255, 230, 0, 0.2)',
    subGrid3d: 'rgba(251, 191, 36, 0.16)',
    beacon3d: 'rgba(255, 230, 0, 0.48)',
    wallBackColor: '#FFE600',
    wallSideColor: '#f59e0b',
    wallBodyFill: '#211a08',
    pillarBaseFill: '#1c1607',
    pillarTopFill: '#2e240b',
    grateFill: 'rgba(28, 22, 8, 0.88)',
    grateBorder: 'rgba(255, 230, 0, 0.42)',
    grateGrill: 'rgba(255, 230, 0, 0.62)',
  },
};

export class CyberArenaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  public readonly sound = new SoundEngine();

  private rafId = 0;
  private lastTime = 0;
  private resizeObserver: ResizeObserver | null = null;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private needsStaticRender = true;
  private modalOpen = false;

  private glowSprites = new Map<string, HTMLCanvasElement>();
  private rankBannerCanvases = new Map<RankBannerKey, HTMLCanvasElement>();
  private skyGrad3D: CanvasGradient | null = null;
  private skyGradMapCache = new Map<ArenaMapId, CanvasGradient>();
  private lowHpVignetteGrad: CanvasGradient | null = null;
  private silverHeadGrad2D: CanvasGradient | null = null;
  private redHeadGrad2D: CanvasGradient | null = null;
  private bannerSheenGradWhite: CanvasGradient | null = null;
  private bannerSheenGradGold: CanvasGradient | null = null;
  private bannerScrimUnitGrad: CanvasGradient | null = null;

  // State machine & persistent settings
  private gameState: GameState = 'title';
  private playerId = '';
  private nickname = '';
  private welcomeBonusClaimed = false;
  private selectedClass: FighterClassId = 'uchburchak';
  private ownedFighters: FighterClassId[] = ['uchburchak'];
  private permanentUpgrades: Record<PermanentUpgradeId, number> = {
    ...DEFAULT_PERMANENT_UPGRADES,
  };
  private kopus: KopusProgress = normalizeKopusProgress(DEFAULT_KOPUS_PROGRESS);
  private uc = 0;
  private adminUcUpdatedAt = 0;
  private vehicles: VehicleProgress = normalizeVehicleProgress(DEFAULT_VEHICLE_PROGRESS);
  private companions: CompanionProgress = normalizeCompanionProgress(DEFAULT_COMPANION_PROGRESS);
  private arenaMaps: ArenaMapProgress = normalizeArenaMapProgress(DEFAULT_ARENA_MAP_PROGRESS);
  private selectedArenaMap: ArenaMapId = 'kiber_taktik';
  private carIdCount = 0;
  private adminCarIdUpdatedAt = 0;
  private bentleyCaseSpins = 0;
  private bentleyCaseCycleId = 1;
  private bonusPassClaimedCycles: number[] = [];
  private claimedRankTiers: string[] = [];
  private dailyRewards: DailyRewardsProgress = normalizeDailyRewards(DEFAULT_DAILY_REWARDS);
  private redeemedCodes: Record<string, number> = {};
  private isZavoyevatel = false;
  private zavoyevatelUntil = 0;
  private zavoyevatelGrantedByAdmin = false;
  private zavoyevatelCount = 0;
  private zavoyevatelLastCycleId = 0;
  private seasonNumber = 1;
  private graphicsMode: GraphicsMode = '2d';
  private winterTheme = true;
  private rankPoints = 0;
  private eventNextAvailableAt = 0;
  private adminVisible = true;
  private adminHiddenFromLeaderboard = false;
  private adminEconomyUpdatedAt = 0;
  private adminRankUpdatedAt = 0;
  private adminResetAt = 0;
  private gameMode: GameMode = 'arena';
  private stats: PlayerStats = createInitialPlayerStats('uchburchak');

  private totalTonLifetime = 0;
  private bestWave = 0;
  private bestScore = 0;
  private runScore = 0;
  private scoreRecordAlertedThisRun = false;
  private newRecordBanner: NewRecordBannerData | null = null;
  private newRecordBannerTimer = 0;
  private readonly CYBER_ENTRY_DURATION = 0.9;
  private cyberEntryTimer = 0;
  private realWins = 0;
  private matchesPlayed = 0;

  // Supercar [F] Active Combat Ability ("MAXSUS QOBILIYAT")
  private vehicleAbilityCooldownTimer = 0;
  private vehicleAbilityActiveTimer = 0;
  private readonly VEHICLE_ABILITY_COOLDOWN = 12;
  private readonly VEHICLE_ABILITY_DURATION = 4.0;

  // Companion Active Ability Timers (Plasma Wolf 12s recharge & Spark/Falcon pulse VFX)
  private companionShieldCooldown = 0;
  private companionRegenPulseTimer = 0;

  // Temporary ZAVOYEVATEL Golden Trail (#FFE600) zero-GC ring buffer
  private goldenTrailPoints: Array<{ x: number; y: number; life: number; maxLife: number }> =
    Array.from({ length: 26 }, () => ({ x: 0, y: 0, life: 0, maxLife: 0.45 }));
  private goldenTrailHead = 0;
  private goldenTrailSampleTimer = 0;
  private goldenTrailSparkTimer = 0;
  private goldenTrailMovedDist = 0;

  // Real-time 3D wheel spin, front steering & boost/turn drift kinematics (local vehicle)
  private playerWheelSpin = 0;
  private playerWheelSteer = 0;
  private playerWheelDrift = 0;
  private playerPrevHullAngle = -Math.PI / 2;

  // Hypercar LVL 3+ flickering & smoothly fading cyber trail marks ("izlar") — fixed zero-GC pool
  private vehicleCyberMarks: VehicleCyberTrailMark[] = Array.from({ length: 40 }, () => ({
    x: 0,
    y: 0,
    angle: 0,
    life: 0,
    maxLife: 1.05,
    phase: 0,
    boost: false,
  }));
  private vehicleCyberMarkHead = 0;
  private vehicleCyberMarkDist = 0;
  private vehicleCyberMarkTimer = 0;
  private vehicleCyberMarkPhase = 0;

  // Hypercar LVL 4 Mach Speed Trail ring buffer
  private vehicleTrailPoints: Array<{ x: number; y: number; life: number; maxLife: number }> =
    Array.from({ length: 24 }, () => ({ x: 0, y: 0, life: 0, maxLife: 0.42 }));
  private vehicleTrailHead = 0;
  private vehicleTrailSampleTimer = 0;
  private vehicleTrailSparkTimer = 0;
  private vehicleTrailMovedDist = 0;

  // Snowy Gift Timed Boss Mode (5,000,000 HP)
  private snowyGiftRoundId = 0;
  private snowyGiftHp = SNOWY_GIFT_MAX_HP;
  private snowyGiftMaxHp = SNOWY_GIFT_MAX_HP;
  private snowyGiftPersonalDamage = 0;
  private snowyGiftPendingDamage = 0;
  private snowyGiftSyncTimer = 0;
  private snowyGiftTopDamageers: SnowyGiftDamageEntry[] = [];
  private snowyGiftFinished = false;
  private snowyGiftWaveTimer = 0;
  private snowyGiftAttackSpawnTimer = 0;
  private snowyGiftRoomUnsub: (() => void) | null = null;
  private snowyGiftRoomJoined = false;
  private snowyGiftRoomSyncTimer = 0;
  private snowyGiftLastPushedShootSeq = 0;
  private snowyRemoteActors: Map<string, SnowyRemoteActor> = new Map();
  private snowyRemoteActiveList: SnowyRemoteActor[] = [];

  // Co-op Multiplayer state
  private coopRoomCode: string | null = null;
  private coopIsHost = false;
  private coopLocalUid = '';
  private coopUnsubRoom: (() => void) | null = null;
  private coopUnsubHits: (() => void) | null = null;
  private coopPlayerSyncTimer = 0;
  private coopWorldSyncTimer = 0;
  private coopShootSeq = 0;
  private coopLastShootAngle = -Math.PI / 2;
  private coopLastWeaponKind: WeaponKind = 'dual_laser';
  private coopRemoteEnemiesRemaining = 0;
  private localDowned = false;
  private localDownedTimer = 0;
  private localReviveProgress = 0;
  private coopReviveCompleteSeq = 0;
  private coopReviveTargetUid: string | null = null;
  private lastSeenReviveCompleteSeq = 0;
  private coopAssistReviveProgress = 0;
  private coopLocalSlotIndex = 0;
  private coopSpawnApplied = false;
  private coopRemoteActors: Map<string, CoopRemoteActor> = new Map();
  private coopRemoteActiveList: CoopRemoteActor[] = [];
  private remotePlayer = {
    active: false,
    uid: '',
    nickname: 'Sherik',
    x: ARENA_WIDTH / 2 + 80,
    y: ARENA_HEIGHT / 2,
    targetX: ARENA_WIDTH / 2 + 80,
    targetY: ARENA_HEIGHT / 2,
    vx: 0,
    vy: 0,
    lastSnapshotMs: 0,
    angle: -Math.PI / 2,
    targetAngle: -Math.PI / 2,
    hullAngle: -Math.PI / 2,
    targetHullAngle: -Math.PI / 2,
    equippedFighter: 'uchburchak' as FighterClassId,
    equippedVehicle: null as VehicleId | null,
    vehicleLevel: 1,
    winterTheme: true,
    hp: 100,
    maxHp: 100,
    shield: 0,
    maxShield: 50,
    downed: false,
    reviveProgress: 0,
    rankPoints: 0,
    rankTier: 1,
    isZavoyevatel: false,
    lastShootSeq: -1,
    lastUpdatedAt: 0,
    vTrailPoints: Array.from({ length: 18 }, () => ({ x: 0, y: 0, life: 0, maxLife: 0.4 })),
    vTrailHead: 0,
    vTrailSampleTimer: 0,
    vTrailMovedDist: 0,
    prevHullAngle: -Math.PI / 2,
    wheelSpin: 0,
    wheelSteer: 0,
    wheelDrift: 0,
    vCyberMarks: Array.from({ length: 22 }, () => ({
      x: 0,
      y: 0,
      angle: 0,
      life: 0,
      maxLife: 1.0,
      phase: 0,
      boost: false,
    })) as VehicleCyberTrailMark[],
    vCyberMarkHead: 0,
    vCyberMarkDist: 0,
    vCyberMarkTimer: 0,
    vCyberMarkPhase: 0,
  };

  // 1v1 PvP Duel state
  private duelId: string | null = null;
  private duelLocalUid = '';
  private duelUnsubRoom: (() => void) | null = null;
  private duelUnsubHits: (() => void) | null = null;
  private duelPlayerSyncTimer = 0;
  private duelFinished = false;
  private duelRemoteDead = false;

  // Run counters
  private wave = 1;
  private wavePlan: WavePlan = generateWavePlan(1);
  private spawnQueue: EnemyType[] = [];
  private spawnTimer = 0;
  private waveTransitionTimer = 0;
  private waveBannerTimer = 0;
  private waveBannerText: string | null = null;
  private waveBannerSubtext: string | null = null;
  private waveBannerKind: 'start' | 'transition' | 'boss' = 'start';
  private rankUpBanner: RankUpEvent | null = null;
  private rankUpBannerTimer = 0;
  private nextEnemyId = 1;

  private tonBalance = 0;
  private runTonEarned = 0;
  private runRpEarned = 0;
  private rankPointsBeforeRun = 0;
  private bossClearedThisRun = false;
  private giftBoxesCollected = 0;
  private kills = 0;
  private combo = 1;
  private comboKills = 0;
  private maxCombo = 1;
  private comboTimer = 0;
  private autoAim = true;

  // Player & Tank physics
  private px = ARENA_WIDTH / 2;
  private py = ARENA_HEIGHT / 2;
  private pvx = 0;
  private pvy = 0;
  private pAngle = -Math.PI / 2;
  private tankHullAngle = -Math.PI / 2;
  private tankTrackPhase = 0;
  private tankTrackSpawnDist = 0;
  private ghostHp = 100;
  private fireTimer = 0;
  private dashTimer = 0;
  private dashGhostTimer = 0;
  private dashCooldownTimer = 0;
  private dashBufferTimer = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private invulnTimer = 0;
  private playerHitFlash = 0;
  private squashX = 1;
  private squashY = 1;
  private recoilOffset = 0;

  // AI Partner ("AI Sherik")
  private partnerX = ARENA_WIDTH / 2 - 90;
  private partnerY = ARENA_HEIGHT / 2 - 70;
  private partnerVx = 0;
  private partnerVy = 0;
  private partnerAngle = 0;
  private partnerFireTimer = 0;
  private partnerOrbitPhase = 0;

  // Camera & Juice
  private camX = ARENA_WIDTH / 2;
  private camY = ARENA_HEIGHT / 2;
  private trauma = 0;
  private shakeX = 0;
  private shakeY = 0;
  private hitstopTimer = 0;
  private ambientTime = 0;
  private titleSparkTimer = 0;
  private hudSyncTimer = 0;
  private activeAttackTokens = 0;

  // Pre-allocated scratch buffers for zero-GC 3D rendering
  private depthQueue: DepthRenderItem[] = [];
  private pScratchA: ProjPoint = { x: 0, y: 0, s: 1 };
  private pScratchB: ProjPoint = { x: 0, y: 0, s: 1 };
  private pScratchC: ProjPoint = { x: 0, y: 0, s: 1 };
  private pScratchD: ProjPoint = { x: 0, y: 0, s: 1 };
  private polyTopPts: Array<{ x: number; y: number }> = Array.from({ length: 12 }, () => ({
    x: 0,
    y: 0,
  }));
  private polyBotPts: Array<{ x: number; y: number }> = Array.from({ length: 12 }, () => ({
    x: 0,
    y: 0,
  }));

  // Input state
  private keysHeld = new Set<string>();
  private mouseDown = false;
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private hasMouseMoved = false;
  private virtualMoveX = 0;
  private virtualMoveY = 0;

  // Object pools (zero GC during 60/144fps loop)
  private particles = new ObjectPool<Particle>(450, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 16,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    size: 3,
    color: '#00f5ff',
    drag: 0.94,
    kind: 'spark',
    angle: 0,
    vAngle: 0,
  }));

  private playerBullets = new ObjectPool<PlayerBullet>(220, () => ({
    active: false,
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    vx: 0,
    vy: 0,
    damage: 10,
    radius: 5,
    life: 1,
    color: '#00f5ff',
    pierceLeft: 0,
    homing: false,
    chainLeft: 0,
    isCannonShell: false,
    splashRadius: 0,
    fromPartner: false,
    visualOnly: false,
    hitIds: [],
  }));

  private enemyBullets = new ObjectPool<EnemyBullet>(180, () => ({
    active: false,
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    vx: 0,
    vy: 0,
    damage: 12,
    radius: 6,
    life: 2,
    color: '#ff2a85',
  }));

  private enemies = new ObjectPool<Enemy>(90, () => ({
    active: false,
    id: 0,
    type: 'chaser',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    hp: 20,
    maxHp: 20,
    radius: 16,
    speed: 120,
    damage: 14,
    color: '#ff6b2b',
    tonBase: 2,
    hitFlash: 0,
    aiState: 'move',
    stateTimer: 0,
    windupDuration: 0.45,
    attackCooldown: 1.5,
    aimAngle: 0,
    orbitSign: 1,
    deathTimer: 0,
    hasToken: false,
    hasSantaHat: false,
    crushCooldown: 0,
    netTargetX: 0,
    netTargetY: 0,
    netTargetAngle: 0,
  }));

  private coins = new ObjectPool<TonCoin>(180, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    baseValue: 2,
    life: 18,
    phase: 0,
    magnetized: false,
  }));

  private giftBoxes = new ObjectPool<GiftBoxDrop>(40, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 28,
    phase: 0,
    magnetized: false,
  }));

  private trackMarks = new ObjectPool<TrackMark>(90, () => ({
    active: false,
    x: 0,
    y: 0,
    angle: 0,
    life: 0,
    maxLife: 1.6,
  }));

  private snowflakes: Snowflake[] = Array.from({ length: 85 }, () => ({
    x: Math.random() * 1440,
    y: Math.random() * 900,
    z: 10 + Math.random() * 120,
    speedY: 36 + Math.random() * 56,
    driftPhase: Math.random() * Math.PI * 2,
    size: 1.6 + Math.random() * 2.6,
    alpha: 0.35 + Math.random() * 0.55,
  }));

  private floatingTexts = new ObjectPool<FloatingText>(80, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 28,
    vy: -45,
    text: '',
    color: '#ffd500',
    life: 0.8,
    maxLife: 0.8,
    scale: 1,
  }));

  private beams = new ObjectPool<BeamEffect>(64, () => ({
    active: false,
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 0,
    color: '#00f5ff',
    width: 3,
    life: 0.16,
    maxLife: 0.16,
  }));

  private dashGhosts = new ObjectPool<DashGhost>(24, () => ({
    active: false,
    x: 0,
    y: 0,
    angle: 0,
    classId: 'uchburchak',
    color: '#00f5ff',
    life: 0.2,
    maxLife: 0.2,
  }));

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('2D Canvas context unavailable');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    const saved = loadSavedProgress();
    this.playerId = saved.playerId;
    this.nickname = saved.nickname;
    this.welcomeBonusClaimed = saved.welcomeBonusClaimed;
    this.totalTonLifetime = saved.totalTon;
    this.uc = Math.max(0, Math.floor(saved.uc ?? 0));
    this.adminUcUpdatedAt = saved.adminUcUpdatedAt ?? 0;
    this.bestWave = saved.bestWave;
    this.bestScore = Math.max(0, Math.floor(saved.bestScore ?? 0));
    this.realWins = Math.max(0, Math.floor(saved.realWins ?? 0));
    this.matchesPlayed = Math.max(this.realWins, Math.floor(saved.matchesPlayed ?? 0));
    this.ownedFighters = saved.ownedFighters;
    this.selectedClass = saved.equippedFighter;
    this.permanentUpgrades = { ...saved.permanentUpgrades };
    this.kopus = normalizeKopusProgress(saved.kopus);
    this.vehicles = normalizeVehicleProgress(saved.vehicles);
    this.companions = normalizeCompanionProgress(saved.companions);
    this.arenaMaps = normalizeArenaMapProgress(saved.arenaMaps);
    this.selectedArenaMap = this.arenaMaps.equipped;
    this.carIdCount = Math.max(0, Math.floor(saved.carIdCount ?? 0));
    this.adminCarIdUpdatedAt = saved.adminCarIdUpdatedAt ?? 0;
    this.bentleyCaseSpins = Math.max(0, Math.floor(saved.bentleyCaseSpins ?? 0));
    this.bentleyCaseCycleId = Math.max(1, Math.floor(saved.bentleyCaseCycleId ?? 1));
    this.bonusPassClaimedCycles = Array.isArray(saved.bonusPassClaimedCycles)
      ? [...saved.bonusPassClaimedCycles]
      : [];
    this.claimedRankTiers = Array.isArray(saved.claimedRankTiers) ? [...saved.claimedRankTiers] : [];
    this.dailyRewards = normalizeDailyRewards(saved.dailyRewards);
    this.redeemedCodes = normalizeRedeemedCodes(saved.redeemedCodes);
    this.isZavoyevatel = Boolean(saved.isZavoyevatel);
    this.zavoyevatelUntil = saved.zavoyevatelUntil ?? 0;
    this.zavoyevatelGrantedByAdmin = Boolean(saved.zavoyevatelGrantedByAdmin);
    this.zavoyevatelCount = Math.max(0, Math.floor(saved.zavoyevatelCount ?? 0));
    this.zavoyevatelLastCycleId = Math.max(0, Math.floor(saved.zavoyevatelLastCycleId ?? 0));
    this.seasonNumber = Math.max(1, saved.seasonNumber ?? 1);
    this.graphicsMode = saved.graphicsMode;
    this.winterTheme = saved.winterTheme;
    this.rankPoints = saved.rankPoints;
    this.eventNextAvailableAt = saved.eventNextAvailableAt;
    this.adminVisible = typeof saved.adminVisible === 'boolean' ? saved.adminVisible : true;
    this.adminHiddenFromLeaderboard = Boolean(saved.adminHiddenFromLeaderboard);
    this.adminEconomyUpdatedAt = saved.adminEconomyUpdatedAt ?? 0;
    this.adminRankUpdatedAt = saved.adminRankUpdatedAt ?? 0;
    this.adminResetAt = saved.adminResetAt ?? 0;
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;

    this.buildGlowSprites();
    this.buildBannerSprites();
    this.buildCachedGradients();
    preloadVehicleSprites();
    preloadVehicleGlbs();
    this.handleResize();
    this.bindEvents();
  }

  private buildCachedGradients(): void {
    const halfL = 33;
    const sGrad = this.ctx.createLinearGradient(halfL - 6, 0, halfL + 26, 0);
    sGrad.addColorStop(0, 'rgba(224,242,254,0.42)');
    sGrad.addColorStop(1, 'rgba(255,255,255,0)');
    this.silverHeadGrad2D = sGrad;

    const rGrad = this.ctx.createLinearGradient(halfL - 6, 0, halfL + 26, 0);
    rGrad.addColorStop(0, 'rgba(254,243,199,0.42)');
    rGrad.addColorStop(1, 'rgba(255,255,255,0)');
    this.redHeadGrad2D = rGrad;

    // Unit-width [-0.5 .. 0.5] banner sheen gradients (scaled in render loop with zero allocation)
    const sheenW = this.ctx.createLinearGradient(-50, 0, 50, 0);
    sheenW.addColorStop(0, 'rgba(255,255,255,0)');
    sheenW.addColorStop(0.5, 'rgba(255,255,255,0.34)');
    sheenW.addColorStop(1, 'rgba(255,255,255,0)');
    this.bannerSheenGradWhite = sheenW;

    const sheenG = this.ctx.createLinearGradient(-50, 0, 50, 0);
    sheenG.addColorStop(0, 'rgba(255,255,255,0)');
    sheenG.addColorStop(0.5, 'rgba(255, 250, 190, 0.46)');
    sheenG.addColorStop(1, 'rgba(255,255,255,0)');
    this.bannerSheenGradGold = sheenG;

    // Unit-width [0 .. 100] banner text scrim gradient
    const scrim = this.ctx.createLinearGradient(0, 0, 100, 0);
    scrim.addColorStop(0, 'rgba(4, 7, 18, 0.74)');
    scrim.addColorStop(0.75, 'rgba(4, 7, 18, 0.52)');
    scrim.addColorStop(1, 'rgba(4, 7, 18, 0.08)');
    this.bannerScrimUnitGrad = scrim;
  }

  private buildGlowSprites(): void {
    for (const color of GLOW_COLORS) {
      const size = 64;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      if (!octx) continue;
      const half = size / 2;
      const grad = octx.createRadialGradient(half, half, 1, half, half, half);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.22, color);
      grad.addColorStop(0.55, this.hexToRgba(color, 0.35));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = grad;
      octx.fillRect(0, 0, size, size);
      this.glowSprites.set(color, off);
    }
  }

  private buildBannerSprites(): void {
    const img = new Image();
    img.src = RANK_BANNER_SHEET_PATH;
    img.onload = () => {
      const keys: RankBannerKey[] = ['toj', 'as', 'as_master', 'as_dominator', 'zavoyevatel'];
      for (const key of keys) {
        const spec = RANK_BANNER_CROP_SPECS[key];
        const scale = 2;
        const cw = spec.cropW * scale;
        const ch = spec.cropH * scale;
        const off = document.createElement('canvas');
        off.width = cw;
        off.height = ch;
        const octx = off.getContext('2d');
        if (!octx) continue;

        octx.drawImage(
          img,
          spec.cropX,
          spec.cropY,
          spec.cropW,
          spec.cropH,
          0,
          0,
          cw,
          ch
        );

        const imgData = octx.getImageData(0, 0, cw, ch);
        const data = imgData.data;
        const rcx = (spec.ringCenterX - spec.cropX) * scale;
        const rcy = (spec.ringCenterY - spec.cropY) * scale;
        const innerHoleR = 14.5 * scale;

        for (let py = 0; py < ch; py++) {
          for (let px = 0; px < cw; px++) {
            const idx = (py * cw + px) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const lum = Math.max(r, g, b);
            const sat = lum - Math.min(r, g, b);
            const dist = Math.hypot(px - rcx, py - rcy);

            if (dist < innerHoleR && lum < 52) {
              data[idx + 3] = 0;
              continue;
            }
            if (lum < 26 && sat < 24) {
              data[idx + 3] = 0;
            } else if (lum < 68 && sat < 36) {
              const t = (lum - 26) / 42;
              data[idx + 3] = Math.round(Math.max(0, Math.min(1, t)) * 255);
            }
          }
        }
        octx.putImageData(imgData, 0, 0);
        this.rankBannerCanvases.set(key, off);
      }
    };
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  private handleResize = (): void => {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
    const h = Math.max(320, Math.floor(rect?.height ?? window.innerHeight));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    const sky = this.ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#04060d');
    sky.addColorStop(0.45, '#070b18');
    sky.addColorStop(1, '#0b1024');
    this.skyGrad3D = sky;
    this.skyGradMapCache.clear();
    const vig = this.ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.28,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(255, 42, 133, 0)');
    vig.addColorStop(1, 'rgba(255, 42, 133, 1)');
    this.lowHpVignetteGrad = vig;
    this.needsStaticRender = true;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        const modalOpen = Boolean(document.querySelector('[role="dialog"]'));
        if (!modalOpen) {
          e.preventDefault();
          this.sound.unlock();
          this.startNewRun(this.selectedClass);
        }
      }
      return;
    }

    if (code === 'KeyM') {
      e.preventDefault();
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'playing') {
        e.preventDefault();
        this.setPaused(true);
        return;
      } else if (this.gameState === 'paused') {
        const settingsOpen = Boolean(document.querySelector('[data-settings-modal="true"]'));
        if (!settingsOpen) {
          e.preventDefault();
          this.setPaused(false);
        }
        return;
      }
    }

    if (this.gameState !== 'playing') return;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!wasHeld) {
      if (code === 'Space') {
        this.dashBufferTimer = 0.14;
      } else if (code === 'KeyE') {
        this.triggerNova();
      } else if (code === 'KeyF') {
        this.triggerVehicleAbility();
      } else if (code === 'KeyQ') {
        this.toggleAutoAim();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private clearInputs = (): void => {
    this.keysHeld.clear();
    this.mouseDown = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.mouseScreenX = e.clientX;
    this.mouseScreenY = e.clientY;
    this.hasMouseMoved = true;
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.sound.unlock();
    if (this.gameState !== 'playing') return;
    if (e.button === 0) {
      this.mouseDown = true;
      this.mouseScreenX = e.clientX;
      this.mouseScreenY = e.clientY;
      this.hasMouseMoved = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.dashBufferTimer = 0.14;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.gameState === 'playing') {
      e.preventDefault();
    }
  };

  private bindEvents(): void {
    this.resizeObserver = new ResizeObserver(this.handleResize);
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  public destroy(): void {
    this.cleanupCoop();
    this.cleanupDuel();
    this.cleanupSnowyGiftRoom();
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.sound.destroy();
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  public startLoop(): void {
    this.sound.attachSfxUnlockListeners();
    this.lastTime = performance.now();
    this.emitHud();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = clampFrameDeltaTime(rawDt);
      if (!this.modalOpen && (this.gameState === 'playing' || this.gameState === 'title')) {
        this.update(dt);
        this.render();
      } else if (this.needsStaticRender) {
        this.needsStaticRender = false;
        this.render();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    this.needsStaticRender = true;
  }

  private persistProgress(): SavedProgress {
    const progress: SavedProgress = {
      playerId: this.playerId,
      shortId: this.playerId,
      nickname: this.nickname,
      welcomeBonusClaimed: this.welcomeBonusClaimed,
      totalTon: this.totalTonLifetime,
      uc: this.uc,
      bestWave: this.bestWave,
      bestScore: this.bestScore,
      realWins: this.realWins,
      matchesPlayed: Math.max(this.matchesPlayed, this.realWins),
      ownedFighters: this.ownedFighters,
      equippedFighter: this.selectedClass,
      permanentUpgrades: { ...this.permanentUpgrades },
      kopus: normalizeKopusProgress(this.kopus),
      vehicles: normalizeVehicleProgress(this.vehicles),
      companions: normalizeCompanionProgress(this.companions),
      arenaMaps: normalizeArenaMapProgress(this.arenaMaps),
      carIdCount: this.carIdCount,
      bentleyCaseSpins: this.bentleyCaseSpins,
      bentleyCaseCycleId: this.bentleyCaseCycleId,
      bonusPassClaimedCycles: [...this.bonusPassClaimedCycles],
      claimedRankTiers: [...this.claimedRankTiers],
      dailyRewards: normalizeDailyRewards(this.dailyRewards),
      redeemedCodes: normalizeRedeemedCodes(this.redeemedCodes),
      isZavoyevatel: this.isZavoyevatel,
      zavoyevatelUntil: this.zavoyevatelUntil,
      zavoyevatelGrantedByAdmin: this.zavoyevatelGrantedByAdmin,
      zavoyevatelCount: this.zavoyevatelCount,
      zavoyevatelLastCycleId: this.zavoyevatelLastCycleId,
      seasonNumber: this.seasonNumber,
      graphicsMode: this.graphicsMode,
      winterTheme: this.winterTheme,
      rankPoints: this.rankPoints,
      eventNextAvailableAt: this.eventNextAvailableAt,
      adminVisible: this.adminVisible,
      adminHiddenFromLeaderboard: this.adminHiddenFromLeaderboard,
      adminEconomyUpdatedAt: this.adminEconomyUpdatedAt,
      adminUcUpdatedAt: this.adminUcUpdatedAt,
      adminCarIdUpdatedAt: this.adminCarIdUpdatedAt,
      adminRankUpdatedAt: this.adminRankUpdatedAt,
      adminResetAt: this.adminResetAt,
      updatedAt: Date.now(),
    };
    saveProgress(progress);
    this.callbacks.onProgressChange(progress);
    return progress;
  }

  public getSavedSummary(): SavedProgress {
    return {
      playerId: this.playerId,
      shortId: this.playerId,
      nickname: this.nickname,
      welcomeBonusClaimed: this.welcomeBonusClaimed,
      totalTon: this.totalTonLifetime,
      uc: this.uc,
      bestWave: this.bestWave,
      bestScore: this.bestScore,
      realWins: this.realWins,
      matchesPlayed: Math.max(this.matchesPlayed, this.realWins),
      ownedFighters: this.ownedFighters,
      equippedFighter: this.selectedClass,
      permanentUpgrades: { ...this.permanentUpgrades },
      kopus: normalizeKopusProgress(this.kopus),
      vehicles: normalizeVehicleProgress(this.vehicles),
      companions: normalizeCompanionProgress(this.companions),
      arenaMaps: normalizeArenaMapProgress(this.arenaMaps),
      carIdCount: this.carIdCount,
      bentleyCaseSpins: this.bentleyCaseSpins,
      bentleyCaseCycleId: this.bentleyCaseCycleId,
      bonusPassClaimedCycles: [...this.bonusPassClaimedCycles],
      claimedRankTiers: [...this.claimedRankTiers],
      dailyRewards: normalizeDailyRewards(this.dailyRewards),
      redeemedCodes: normalizeRedeemedCodes(this.redeemedCodes),
      isZavoyevatel: this.isZavoyevatel,
      zavoyevatelUntil: this.zavoyevatelUntil,
      zavoyevatelGrantedByAdmin: this.zavoyevatelGrantedByAdmin,
      zavoyevatelCount: this.zavoyevatelCount,
      zavoyevatelLastCycleId: this.zavoyevatelLastCycleId,
      seasonNumber: this.seasonNumber,
      graphicsMode: this.graphicsMode,
      winterTheme: this.winterTheme,
      rankPoints: this.rankPoints,
      eventNextAvailableAt: this.eventNextAvailableAt,
      adminVisible: this.adminVisible,
      adminHiddenFromLeaderboard: this.adminHiddenFromLeaderboard,
      adminEconomyUpdatedAt: this.adminEconomyUpdatedAt,
      adminUcUpdatedAt: this.adminUcUpdatedAt,
      adminCarIdUpdatedAt: this.adminCarIdUpdatedAt,
      adminRankUpdatedAt: this.adminRankUpdatedAt,
      adminResetAt: this.adminResetAt,
      updatedAt: Date.now(),
    };
  }

  public setAccountNickname(rawName: string): { progress: SavedProgress; bonusGranted: number } {
    const current = this.getSavedSummary();
    const res = claimAccountWelcomeBonus(current, rawName);
    if (!res.progress.nickname) {
      return { progress: current, bonusGranted: 0 };
    }
    this.nickname = res.progress.nickname;
    this.welcomeBonusClaimed = res.progress.welcomeBonusClaimed;
    this.totalTonLifetime = res.progress.totalTon;
    const saved = this.persistProgress();
    if (res.bonusGranted > 0) {
      this.sound.playShopPurchase();
    }
    void firebaseService.writeProgressImmediate(saved);
    this.emitHud();
    return { progress: saved, bonusGranted: res.bonusGranted };
  }

  public applyCloudProgress(merged: SavedProgress): void {
    this.playerId = merged.playerId;
    this.nickname = merged.nickname;
    this.welcomeBonusClaimed = merged.welcomeBonusClaimed;
    this.totalTonLifetime = merged.totalTon;
    this.uc = Math.max(0, Math.floor(merged.uc ?? 0));
    this.bestWave = merged.bestWave;
    this.bestScore = Math.max(0, Math.floor(merged.bestScore ?? 0));
    this.realWins = Math.max(0, Math.floor(merged.realWins ?? 0));
    this.matchesPlayed = Math.max(this.realWins, Math.floor(merged.matchesPlayed ?? 0));
    this.ownedFighters = [...merged.ownedFighters];
    this.selectedClass = merged.equippedFighter;
    this.permanentUpgrades = { ...merged.permanentUpgrades };
    this.kopus = normalizeKopusProgress(merged.kopus);
    this.vehicles = normalizeVehicleProgress(merged.vehicles);
    this.companions = normalizeCompanionProgress(merged.companions);
    this.arenaMaps = normalizeArenaMapProgress(merged.arenaMaps);
    this.selectedArenaMap = this.arenaMaps.equipped;
    this.carIdCount = Math.max(0, Math.floor(merged.carIdCount ?? 0));
    this.bentleyCaseSpins = Math.max(0, Math.floor(merged.bentleyCaseSpins ?? 0));
    this.bentleyCaseCycleId = Math.max(1, Math.floor(merged.bentleyCaseCycleId ?? 1));
    this.bonusPassClaimedCycles = Array.isArray(merged.bonusPassClaimedCycles)
      ? [...merged.bonusPassClaimedCycles]
      : [];
    this.claimedRankTiers = Array.isArray(merged.claimedRankTiers)
      ? [...merged.claimedRankTiers]
      : [];
    this.dailyRewards = normalizeDailyRewards(merged.dailyRewards);
    this.redeemedCodes = normalizeRedeemedCodes(merged.redeemedCodes);
    this.isZavoyevatel = Boolean(merged.isZavoyevatel);
    this.zavoyevatelUntil = merged.zavoyevatelUntil ?? 0;
    this.zavoyevatelGrantedByAdmin = Boolean(merged.zavoyevatelGrantedByAdmin);
    this.zavoyevatelCount = Math.max(0, Math.floor(merged.zavoyevatelCount ?? 0));
    this.zavoyevatelLastCycleId = Math.max(0, Math.floor(merged.zavoyevatelLastCycleId ?? 0));
    this.seasonNumber = Math.max(1, merged.seasonNumber ?? 1);
    this.graphicsMode = merged.graphicsMode;
    this.winterTheme = merged.winterTheme;
    this.rankPoints = merged.rankPoints;
    this.eventNextAvailableAt = merged.eventNextAvailableAt;
    this.adminVisible = typeof merged.adminVisible === 'boolean' ? merged.adminVisible : true;
    this.adminHiddenFromLeaderboard = Boolean(merged.adminHiddenFromLeaderboard);
    this.adminEconomyUpdatedAt = merged.adminEconomyUpdatedAt ?? 0;
    this.adminUcUpdatedAt = merged.adminUcUpdatedAt ?? 0;
    this.adminCarIdUpdatedAt = merged.adminCarIdUpdatedAt ?? 0;
    this.adminRankUpdatedAt = merged.adminRankUpdatedAt ?? 0;
    this.adminResetAt = merged.adminResetAt ?? 0;
    this.enforceZavoyevatelEligibility();

    if (this.gameState === 'title') {
      this.stats = createInitialPlayerStats(
        this.selectedClass,
        this.permanentUpgrades,
        this.kopus,
        this.vehicles
      );
      this.ghostHp = this.stats.hp;
    }
    const normalizedSaved = this.getSavedSummary();
    saveProgress(normalizedSaved);
    this.callbacks.onProgressChange(normalizedSaved, true);
    this.needsStaticRender = true;
    this.emitHud();
  }

  public applyTonDelta(deltaTon: number, adminTimestamp?: number): SavedProgress {
    this.totalTonLifetime = Math.max(0, Math.floor(this.totalTonLifetime + deltaTon));
    if (typeof adminTimestamp === 'number' && adminTimestamp > this.adminEconomyUpdatedAt) {
      this.adminEconomyUpdatedAt = adminTimestamp;
    }
    if (deltaTon > 0) {
      this.sound.playShopPurchase();
    }
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.emitHud();
    return saved;
  }

  public setTotalTonAbsolute(nextTon: number, adminTimestamp?: number): SavedProgress {
    this.totalTonLifetime = Math.max(0, Math.floor(nextTon));
    if (typeof adminTimestamp === 'number' && adminTimestamp > this.adminEconomyUpdatedAt) {
      this.adminEconomyUpdatedAt = adminTimestamp;
    }
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.emitHud();
    return saved;
  }

  public applyUcDelta(deltaUc: number, adminTimestamp?: number): SavedProgress {
    this.uc = Math.max(0, Math.floor(this.uc + deltaUc));
    if (typeof adminTimestamp === 'number' && adminTimestamp > this.adminUcUpdatedAt) {
      this.adminUcUpdatedAt = adminTimestamp;
    }
    if (deltaUc > 0) {
      this.sound.playShopPurchase();
    }
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.needsStaticRender = true;
    this.emitHud();
    return saved;
  }

  public setUcAbsolute(nextUc: number, adminTimestamp?: number): SavedProgress {
    this.uc = Math.max(0, Math.floor(nextUc));
    if (typeof adminTimestamp === 'number' && adminTimestamp > this.adminUcUpdatedAt) {
      this.adminUcUpdatedAt = adminTimestamp;
    }
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.needsStaticRender = true;
    this.emitHud();
    return saved;
  }

  public setCarIdCountAbsolute(nextCarId: number, adminTimestamp?: number): SavedProgress {
    const prev = this.carIdCount;
    this.carIdCount = Math.max(0, Math.floor(nextCarId));
    if (typeof adminTimestamp === 'number' && adminTimestamp > this.adminCarIdUpdatedAt) {
      this.adminCarIdUpdatedAt = adminTimestamp;
    }
    if (this.carIdCount > prev) {
      this.sound.playShopPurchase();
    }
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.needsStaticRender = true;
    this.emitHud();
    return saved;
  }

  public setRankPointsAbsolute(nextRp: number, adminTimestamp?: number): SavedProgress {
    const prevRp = this.rankPoints;
    this.rankPoints = Math.max(0, Math.floor(nextRp));
    if (typeof adminTimestamp === 'number' && adminTimestamp > this.adminRankUpdatedAt) {
      this.adminRankUpdatedAt = adminTimestamp;
    }
    if (this.rankPoints > prevRp) {
      this.checkRankUpProgress(prevRp);
    } else {
      this.enforceZavoyevatelEligibility();
    }
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.needsStaticRender = true;
    this.emitHud();
    return saved;
  }

  public setZavoyevatelStatus(
    isZav: boolean,
    untilMs = 0,
    adminTimestamp?: number,
    grantedByAdmin?: boolean,
    extra?: { conquerorCount?: number; cycleId?: number; skipCloudWrite?: boolean }
  ): SavedProgress {
    this.isZavoyevatel = Boolean(isZav);
    this.zavoyevatelUntil = isZav ? untilMs : 0;
    this.zavoyevatelGrantedByAdmin = isZav ? Boolean(grantedByAdmin ?? true) : false;
    if (isZav) {
      if (typeof extra?.conquerorCount === 'number' && Number.isFinite(extra.conquerorCount)) {
        this.zavoyevatelCount = Math.max(this.zavoyevatelCount, Math.floor(extra.conquerorCount));
      } else if (
        typeof extra?.cycleId === 'number' &&
        extra.cycleId > this.zavoyevatelLastCycleId
      ) {
        this.zavoyevatelCount = Math.max(1, this.zavoyevatelCount + 1);
      }
      if (typeof extra?.cycleId === 'number' && extra.cycleId > this.zavoyevatelLastCycleId) {
        this.zavoyevatelLastCycleId = Math.floor(extra.cycleId);
      }
    }
    if (typeof adminTimestamp === 'number' && adminTimestamp > this.adminRankUpdatedAt) {
      this.adminRankUpdatedAt = adminTimestamp;
    }
    if (!this.isZavoyevatel) {
      this.clearGoldenTrail();
    } else {
      this.sound.playShopPurchase();
    }
    const saved = this.persistProgress();
    if (!extra?.skipCloudWrite) {
      void firebaseService.writeProgressImmediate(saved);
    }
    this.needsStaticRender = true;
    this.emitHud();
    return saved;
  }

  public applySeasonRollover(seasonNum: number): SavedProgress {
    this.seasonNumber = Math.max(this.seasonNumber, Math.floor(seasonNum));
    const saved = this.persistProgress();
    this.needsStaticRender = true;
    this.emitHud();
    return saved;
  }

  public applySeasonReset(
    seasonNum: number,
    newRp: number,
    options?: {
      preserveZava?: boolean;
      zavoyevatelUntil?: number;
      conquerorCount?: number;
      cycleId?: number;
      grantedByAdmin?: boolean;
      skipCloudWrite?: boolean;
    }
  ): SavedProgress {
    this.seasonNumber = Math.max(1, Math.floor(seasonNum));
    this.rankPoints = Math.max(0, Math.floor(newRp));
    if (options?.preserveZava) {
      this.isZavoyevatel = true;
      this.zavoyevatelUntil = Math.max(0, Math.floor(options.zavoyevatelUntil ?? 0));
      if (typeof options.grantedByAdmin === 'boolean') {
        this.zavoyevatelGrantedByAdmin = options.grantedByAdmin;
      }
      if (typeof options.conquerorCount === 'number' && Number.isFinite(options.conquerorCount)) {
        this.zavoyevatelCount = Math.max(this.zavoyevatelCount, Math.floor(options.conquerorCount));
      }
      if (typeof options.cycleId === 'number' && options.cycleId > this.zavoyevatelLastCycleId) {
        this.zavoyevatelLastCycleId = Math.floor(options.cycleId);
      }
    } else {
      this.isZavoyevatel = false;
      this.zavoyevatelUntil = 0;
      this.zavoyevatelGrantedByAdmin = false;
      this.clearGoldenTrail();
    }
    this.claimedRankTiers = [];
    const saved = this.persistProgress();
    if (!options?.skipCloudWrite) {
      void firebaseService.writeProgressImmediate(saved);
    }
    this.needsStaticRender = true;
    this.emitHud();
    return saved;
  }

  public setAdminVisibility(visible: boolean, hiddenFromLeaderboard?: boolean): SavedProgress {
    this.adminVisible = visible;
    if (typeof hiddenFromLeaderboard === 'boolean') {
      this.adminHiddenFromLeaderboard = hiddenFromLeaderboard;
    }
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.emitHud();
    return saved;
  }

  public applyAdminAccountReset(resetTimestamp: number = Date.now()): SavedProgress {
    this.totalTonLifetime = 0;
    this.uc = 0;
    this.rankPoints = 0;
    this.bestWave = 0;
    this.bestScore = 0;
    this.runScore = 0;
    this.scoreRecordAlertedThisRun = false;
    this.newRecordBanner = null;
    this.newRecordBannerTimer = 0;
    this.realWins = 0;
    this.matchesPlayed = 0;
    this.ownedFighters = ['uchburchak'];
    this.selectedClass = 'uchburchak';
    this.permanentUpgrades = { ...DEFAULT_PERMANENT_UPGRADES };
    this.kopus = normalizeKopusProgress(DEFAULT_KOPUS_PROGRESS);
    this.vehicles = normalizeVehicleProgress(DEFAULT_VEHICLE_PROGRESS);
    this.companions = normalizeCompanionProgress(DEFAULT_COMPANION_PROGRESS);
    this.arenaMaps = normalizeArenaMapProgress(DEFAULT_ARENA_MAP_PROGRESS);
    this.selectedArenaMap = 'kiber_taktik';
    this.carIdCount = 0;
    this.bentleyCaseSpins = 0;
    this.bentleyCaseCycleId = 1;
    this.bonusPassClaimedCycles = [];
    this.claimedRankTiers = [];
    this.dailyRewards = { ...DEFAULT_DAILY_REWARDS };
    this.redeemedCodes = {};
    this.isZavoyevatel = false;
    this.zavoyevatelUntil = 0;
    this.zavoyevatelGrantedByAdmin = false;
    this.zavoyevatelCount = 0;
    this.zavoyevatelLastCycleId = 0;
    this.clearGoldenTrail();
    this.clearVehicleTrail();
    if (resetTimestamp > this.adminEconomyUpdatedAt) {
      this.adminEconomyUpdatedAt = resetTimestamp;
    }
    if (resetTimestamp > this.adminUcUpdatedAt) {
      this.adminUcUpdatedAt = resetTimestamp;
    }
    if (resetTimestamp > this.adminCarIdUpdatedAt) {
      this.adminCarIdUpdatedAt = resetTimestamp;
    }
    if (resetTimestamp > this.adminRankUpdatedAt) {
      this.adminRankUpdatedAt = resetTimestamp;
    }
    if (resetTimestamp > this.adminResetAt) {
      this.adminResetAt = resetTimestamp;
    }
    if (this.gameState === 'title') {
      this.stats = createInitialPlayerStats(
        this.selectedClass,
        this.permanentUpgrades,
        this.kopus,
        this.vehicles
      );
      this.ghostHp = this.stats.hp;
    }
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.needsStaticRender = true;
    this.emitHud();
    return saved;
  }

  private enforceZavoyevatelEligibility(): void {
    if (!this.isZavoyevatel) return;
    if (!shouldKeepZavoyevatelStatus(this.getSavedSummary())) {
      this.isZavoyevatel = false;
      this.zavoyevatelUntil = 0;
      this.zavoyevatelGrantedByAdmin = false;
      this.clearGoldenTrail();
    }
  }

  public setGraphicsMode(mode: GraphicsMode): void {
    if (this.graphicsMode === mode) return;
    this.graphicsMode = mode;
    this.needsStaticRender = true;
    this.persistProgress();
    this.emitHud();
  }

  public setWinterTheme(enabled: boolean): void {
    if (this.winterTheme === enabled) return;
    this.winterTheme = enabled;
    this.needsStaticRender = true;
    this.persistProgress();
    this.emitHud();
  }

  public buyOrEquipProFighter(fighterId: FighterClassId): boolean {
    const current = this.getSavedSummary();
    const res = purchaseProFighter(fighterId, current);
    if (!res.ok) return false;

    this.totalTonLifetime = res.progress.totalTon;
    this.ownedFighters = res.progress.ownedFighters;
    this.selectedClass = res.progress.equippedFighter;
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.needsStaticRender = true;

    this.persistProgress();
    this.sound.playShopPurchase();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return true;
  }

  public buyOrEquipKopusArmor(kopusId: KopusId): boolean {
    const current = this.getSavedSummary();
    const res = purchaseOrEquipKopus(kopusId, current);
    if (!res.ok) return false;

    this.totalTonLifetime = res.progress.totalTon;
    this.kopus = normalizeKopusProgress(res.progress.kopus);
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.needsStaticRender = true;

    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.sound.playShopPurchase();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return true;
  }

  public upgradeKopusArmorItem(kopusId: KopusId): UpgradeCashbackResult {
    const current = this.getSavedSummary();
    const res = upgradeKopusArmor(kopusId, current);
    if (!res.ok) {
      return {
        ok: false,
        progress: current,
        cost: res.cost,
        currency: 'TON',
        discountPct: 0,
        cashbackAmount: 0,
        netCost: res.cost,
        newLevel: res.newLevel,
        error: 'Kopusni kuchaytirish uchun yetarli TON yo‘q yoki maksimal darajaga yetgan.',
      };
    }

    const preBalance = Math.max(0, Math.floor(current.totalTon));
    this.totalTonLifetime = res.progress.totalTon;
    this.kopus = normalizeKopusProgress(res.progress.kopus);
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.needsStaticRender = true;

    const saved = this.persistProgress();
    void firebaseService.commitAtomicUpgradeCashback({
      savedProgress: saved,
      currency: 'TON',
      preBalance,
      postBalance: saved.totalTon,
    });
    this.sound.playShopPurchase();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return {
      ok: true,
      progress: saved,
      cost: res.cost,
      currency: 'TON',
      discountPct: res.discountPct,
      cashbackAmount: res.cashbackAmount,
      netCost: res.netCost,
      newLevel: res.newLevel,
    };
  }

  public buyOrEquipVehicleItem(
    vehicleId: VehicleId,
    activeCycleId = 1
  ): { ok: boolean; error?: string } {
    const current = this.getSavedSummary();
    const res = purchaseOrEquipVehicle(vehicleId, current, activeCycleId);
    if (!res.ok) return { ok: false, error: res.error };

    this.uc = Math.max(0, Math.floor(res.progress.uc ?? this.uc));
    this.vehicles = normalizeVehicleProgress(res.progress.vehicles);
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.needsStaticRender = true;

    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.sound.playShopPurchase();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return { ok: true };
  }

  public unequipVehicleItem(): boolean {
    const current = this.getSavedSummary();
    const next = unequipVehicle(current);
    this.vehicles = normalizeVehicleProgress(next.vehicles);
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.clearVehicleTrail();
    this.needsStaticRender = true;

    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return true;
  }

  public upgradeVehicleItem(vehicleId: VehicleId): UpgradeCashbackResult {
    const current = this.getSavedSummary();
    const res = upgradeVehicleLevel(vehicleId, current);
    if (!res.ok) {
      return {
        ok: false,
        progress: current,
        cost: res.costUc,
        currency: 'UC',
        discountPct: 0,
        cashbackAmount: 0,
        netCost: res.costUc,
        newLevel: res.newLevel,
        error: res.error,
      };
    }

    const preBalance = Math.max(0, Math.floor(current.uc ?? 0));
    this.uc = Math.max(0, Math.floor(res.progress.uc ?? this.uc));
    this.vehicles = normalizeVehicleProgress(res.progress.vehicles);
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.needsStaticRender = true;

    const saved = this.persistProgress();
    void firebaseService.commitAtomicUpgradeCashback({
      savedProgress: saved,
      currency: 'UC',
      preBalance,
      postBalance: this.uc,
    });
    this.sound.playShopPurchase();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return {
      ok: true,
      progress: saved,
      cost: res.costUc,
      currency: 'UC',
      discountPct: res.discountPct,
      cashbackAmount: res.cashbackAmount,
      netCost: res.netCost,
      newLevel: res.newLevel,
    };
  }

  public spinBentleyCase(
    wonItem: BentleyCaseItemDef,
    activeCycleId = 1
  ): {
    ok: boolean;
    costUc: number;
    grantedTon: number;
    grantedCarId: number;
    unlockedVehicleId: VehicleId | null;
    duplicateCompensationTon: number;
    error?: string;
  } {
    const current = this.getSavedSummary();
    const res = applyBentleyCaseSpinResult(current, wonItem, activeCycleId);
    if (!res.ok) {
      return {
        ok: false,
        costUc: res.costUc,
        grantedTon: 0,
        grantedCarId: 0,
        unlockedVehicleId: null,
        duplicateCompensationTon: 0,
        error: res.error,
      };
    }

    this.uc = Math.max(0, Math.floor(res.progress.uc ?? this.uc));
    this.totalTonLifetime = Math.max(0, Math.floor(res.progress.totalTon ?? this.totalTonLifetime));
    this.carIdCount = Math.max(0, Math.floor(res.progress.carIdCount ?? this.carIdCount));
    this.bentleyCaseSpins = Math.max(0, Math.floor(res.progress.bentleyCaseSpins ?? 0));
    this.bentleyCaseCycleId = Math.max(1, Math.floor(res.progress.bentleyCaseCycleId ?? activeCycleId));
    this.vehicles = normalizeVehicleProgress(res.progress.vehicles);

    if (res.unlockedVehicleId) {
      this.stats = createInitialPlayerStats(
        this.selectedClass,
        this.permanentUpgrades,
        this.kopus,
        this.vehicles
      );
      this.ghostHp = this.stats.hp;
      this.needsStaticRender = true;
    }

    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return {
      ok: true,
      costUc: res.costUc,
      grantedTon: res.wonTon,
      grantedCarId: res.wonCarId,
      unlockedVehicleId: res.unlockedVehicleId,
      duplicateCompensationTon: res.duplicateConverted ? res.wonTon : 0,
    };
  }

  public playBentleyTickSound(pitchRatio = 0): void {
    this.sound.playRouletteTick(pitchRatio);
  }

  public playBentleyWinSound(isRare: boolean): void {
    this.sound.playBentleyWin(isRare);
  }

  public buyOrEquipCompanion(companionId: CompanionId): {
    ok: boolean;
    action: 'equipped' | 'unlocked' | 'error';
    error?: string;
  } {
    const current = this.getSavedSummary();
    const res = purchaseOrEquipCompanion(companionId, current);
    if (!res.ok) {
      return { ok: false, action: 'error', error: res.error };
    }
    this.uc = Math.max(0, Math.floor(res.progress.uc ?? this.uc));
    this.companions = normalizeCompanionProgress(res.progress.companions);
    this.needsStaticRender = true;
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.sound.playShopPurchase();
    this.emitHud();
    return { ok: true, action: res.action };
  }

  public setArenaMap(mapId: ArenaMapId): void {
    if (this.arenaMaps.owned.includes(mapId)) {
      this.arenaMaps.equipped = mapId;
      this.selectedArenaMap = mapId;
      this.needsStaticRender = true;
      const saved = this.persistProgress();
      void firebaseService.writeProgressImmediate(saved);
      this.emitHud();
    }
  }

  public getSelectedArenaMap(): ArenaMapId {
    return this.selectedArenaMap;
  }

  public buyOrEquipArenaMap(mapId: ArenaMapId): {
    ok: boolean;
    action: 'equipped' | 'unlocked' | 'error';
    error?: string;
  } {
    const current = this.getSavedSummary();
    const res = purchaseOrEquipArenaMap(mapId, current);
    if (!res.ok) {
      return { ok: false, action: 'error', error: res.error };
    }
    this.uc = Math.max(0, Math.floor(res.progress.uc ?? this.uc));
    this.arenaMaps = normalizeArenaMapProgress(res.progress.arenaMaps);
    this.selectedArenaMap = this.arenaMaps.equipped;
    this.needsStaticRender = true;
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.sound.playShopPurchase();
    this.emitHud();
    return { ok: true, action: res.action };
  }

  public spinCompanionCase(wonItem: CompanionCaseItemDef): {
    ok: boolean;
    costUc: number;
    grantedTon: number;
    grantedUc: number;
    unlockedCompanionId: CompanionId | null;
    duplicateCompensationTon: number;
    summaryText: string;
    error?: string;
  } {
    const current = this.getSavedSummary();
    const res = applyCompanionCaseSpinResult(current, wonItem);
    if (!res.ok) {
      return {
        ok: false,
        costUc: res.costUc,
        grantedTon: 0,
        grantedUc: 0,
        unlockedCompanionId: null,
        duplicateCompensationTon: 0,
        summaryText: '',
        error: res.error,
      };
    }

    this.uc = Math.max(0, Math.floor(res.progress.uc ?? this.uc));
    this.totalTonLifetime = Math.max(0, Math.floor(res.progress.totalTon ?? this.totalTonLifetime));
    this.companions = normalizeCompanionProgress(res.progress.companions);
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.emitHud();
    return {
      ok: true,
      costUc: res.costUc,
      grantedTon: res.wonTon,
      grantedUc: res.wonUc,
      unlockedCompanionId: res.unlockedCompanionId,
      duplicateCompensationTon: res.duplicateConverted ? res.wonTon : 0,
      summaryText: res.summaryText,
    };
  }

  public grantConquerorCompanion(cycleId = 1): boolean {
    const current = this.getSavedSummary();
    const res = grantConquerorCompanion(current, cycleId);
    const prevCycle = current.companions?.cyberFalconUnlockedCycleId ?? null;
    const nextCycle = res.progress.companions?.cyberFalconUnlockedCycleId ?? null;
    if (!res.newlyGranted && prevCycle === nextCycle) {
      return false;
    }
    this.companions = normalizeCompanionProgress(res.progress.companions);
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    if (res.newlyGranted) {
      this.sound.playBentleyWin(true);
    }
    this.emitHud();
    return res.newlyGranted;
  }

  public claimCyberFalconBadge(): SavedProgress {
    const current = this.getSavedSummary();
    const next = acknowledgeCyberFalconBadge(current);
    this.companions = normalizeCompanionProgress(next.companions);
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.sound.playShopPurchase();
    this.emitHud();
    return saved;
  }

  public buyOrExchangeSupercar(
    vehicleId: VehicleId,
    method: 'uc' | 'ton' | 'car_id' | 'equip'
  ): { ok: boolean; error?: string } {
    const current = this.getSavedSummary();
    const res = purchaseOrExchangeSupercar(vehicleId, method, current);
    if (!res.ok) return { ok: false, error: res.error };

    this.uc = Math.max(0, Math.floor(res.progress.uc ?? this.uc));
    this.totalTonLifetime = Math.max(0, Math.floor(res.progress.totalTon ?? this.totalTonLifetime));
    this.carIdCount = Math.max(0, Math.floor(res.progress.carIdCount ?? this.carIdCount));
    this.vehicles = normalizeVehicleProgress(res.progress.vehicles);
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.needsStaticRender = true;

    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.sound.playShopPurchase();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return { ok: true };
  }

  public claimBonusPassReward(cycleId: number): { ok: boolean; bonusTon: number; error?: string } {
    const current = this.getSavedSummary();
    const res = claimBonusPassCycleReward(current, cycleId);
    if (!res.ok) return { ok: false, bonusTon: 0, error: res.error };

    this.totalTonLifetime = res.progress.totalTon;
    this.bonusPassClaimedCycles = [...(res.progress.bonusPassClaimedCycles ?? [])];
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.sound.playEventChestOpen();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return { ok: true, bonusTon: res.bonusTon };
  }

  public buyPermanentUpgrade(upgradeId: PermanentUpgradeId): UpgradeCashbackResult {
    const current = this.getSavedSummary();
    const res = purchasePermanentUpgrade(upgradeId, current);
    if (!res.ok) {
      return {
        ok: false,
        progress: current,
        cost: res.cost,
        currency: 'TON',
        discountPct: 0,
        cashbackAmount: 0,
        netCost: res.cost,
        error: 'Kuchaytirish uchun yetarli TON yo‘q yoki maksimal darajaga yetgan.',
      };
    }

    const preBalance = Math.max(0, Math.floor(current.totalTon));
    this.totalTonLifetime = res.progress.totalTon;
    this.permanentUpgrades = { ...res.progress.permanentUpgrades };
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.needsStaticRender = true;

    const saved = this.persistProgress();
    void firebaseService.commitAtomicUpgradeCashback({
      savedProgress: saved,
      currency: 'TON',
      preBalance,
      postBalance: saved.totalTon,
    });
    this.sound.playShopPurchase();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return {
      ok: true,
      progress: saved,
      cost: res.cost,
      currency: 'TON',
      discountPct: res.discountPct,
      cashbackAmount: res.cashbackAmount,
      netCost: res.netCost,
    };
  }

  public claimDailyReward(nowMs: number = Date.now()): {
    ok: boolean;
    claimedStep: DailyRewardStepDef;
    nextStreakDay: number;
    error?: string;
  } {
    const current = this.getSavedSummary();
    const res = claimDailyRewardProgress(current, nowMs);
    if (!res.ok) {
      return {
        ok: false,
        claimedStep: res.claimedStep,
        nextStreakDay: res.nextStreakDay,
        error: res.error,
      };
    }

    this.totalTonLifetime = res.progress.totalTon;
    this.uc = Math.max(0, Math.floor(res.progress.uc ?? this.uc));
    this.dailyRewards = normalizeDailyRewards(res.progress.dailyRewards);

    const saved = this.persistProgress();
    void firebaseService.commitDailyRewardClaim({
      claimedProgress: saved,
      currency: res.claimedStep.currency,
      amount: res.claimedStep.amount,
    });
    this.sound.playEventChestOpen();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return {
      ok: true,
      claimedStep: res.claimedStep,
      nextStreakDay: res.nextStreakDay,
    };
  }

  public applyRedeemedPromoProgress(nextProgress: SavedProgress): SavedProgress {
    this.totalTonLifetime = Math.max(0, Math.floor(nextProgress.totalTon ?? this.totalTonLifetime));
    this.uc = Math.max(0, Math.floor(nextProgress.uc ?? this.uc));
    this.kopus = normalizeKopusProgress(nextProgress.kopus);
    this.vehicles = normalizeVehicleProgress(nextProgress.vehicles);
    this.carIdCount = Math.max(0, Math.floor(nextProgress.carIdCount ?? this.carIdCount));
    this.bentleyCaseSpins = Math.max(
      0,
      Math.floor(nextProgress.bentleyCaseSpins ?? this.bentleyCaseSpins)
    );
    this.bentleyCaseCycleId = Math.max(
      1,
      Math.floor(nextProgress.bentleyCaseCycleId ?? this.bentleyCaseCycleId)
    );
    this.bonusPassClaimedCycles = Array.isArray(nextProgress.bonusPassClaimedCycles)
      ? [...nextProgress.bonusPassClaimedCycles]
      : [...this.bonusPassClaimedCycles];
    this.redeemedCodes = normalizeRedeemedCodes(nextProgress.redeemedCodes);
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles
    );
    this.ghostHp = this.stats.hp;
    this.needsStaticRender = true;

    const saved = this.persistProgress();
    firebaseService.cancelPendingSync();
    this.sound.playEventChestOpen();
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    return saved;
  }

  public startNewRun(classId?: FighterClassId, fromUserGesture = true): void {
    this.cleanupCoop();
    this.cleanupDuel();
    this.cleanupSnowyGiftRoom();
    this.launchRun('arena', classId, fromUserGesture);
  }

  public startEventRun(fromUserGesture = true): boolean {
    const now = Date.now();
    if (!isEventAvailable(this.eventNextAvailableAt, now)) {
      return false;
    }
    this.cleanupCoop();
    this.cleanupDuel();
    this.cleanupSnowyGiftRoom();
    // Lock Event immediately for 6 hours upon entering (strictly one-time play per 6h)
    this.eventNextAvailableAt = now + EVENT_COOLDOWN_MS;
    this.persistProgress();
    this.launchRun('event', this.selectedClass, fromUserGesture);
    return true;
  }

  public startSnowyGiftRun(
    meta: SnowyGiftMeta,
    personalDamage = 0,
    topDamageers: SnowyGiftDamageEntry[] = [],
    fromUserGesture = true
  ): boolean {
    if (meta.status !== 'open' || meta.currentHp <= 0) {
      return false;
    }
    this.cleanupCoop();
    this.cleanupDuel();
    this.cleanupSnowyGiftRoom();
    this.snowyGiftRoundId = meta.roundId;
    this.snowyGiftHp = Math.max(1, Math.min(meta.maxHp, meta.currentHp));
    this.snowyGiftMaxHp = Math.max(1, meta.maxHp);
    this.snowyGiftPersonalDamage = Math.max(0, Math.round(personalDamage));
    this.snowyGiftPendingDamage = 0;
    this.snowyGiftSyncTimer = 0;
    this.snowyGiftTopDamageers = topDamageers.slice(0, 5);
    this.snowyGiftFinished = false;
    this.snowyGiftWaveTimer = 4.5;
    this.snowyGiftAttackSpawnTimer = 0;
    this.coopShootSeq = 0;
    this.coopLastWeaponKind = FIGHTER_CLASSES[this.selectedClass].weaponKind;
    this.snowyGiftRoomSyncTimer = 0;
    this.snowyGiftLastPushedShootSeq = 0;

    this.launchRun('snowy_gift', this.selectedClass, fromUserGesture);

    const uidSeed = firebaseService.getUid() || this.playerId || 'player';
    let seedHash = 0;
    for (let i = 0; i < uidSeed.length; i++) {
      seedHash = (seedHash * 31 + uidSeed.charCodeAt(i)) >>> 0;
    }
    const spawnAngle = ((seedHash % 360) * Math.PI) / 180;
    const spawnRadius = 115 + (seedHash % 50);
    this.px = Math.max(
      90,
      Math.min(ARENA_WIDTH - 90, ARENA_WIDTH / 2 + Math.cos(spawnAngle) * spawnRadius)
    );
    this.py = Math.max(
      90,
      Math.min(ARENA_HEIGHT - 90, ARENA_HEIGHT / 2 + 115 + Math.sin(spawnAngle) * spawnRadius * 0.55)
    );
    this.pAngle = Math.atan2(ARENA_HEIGHT / 2 - 120 - this.py, ARENA_WIDTH / 2 - this.px);
    this.tankHullAngle = this.pAngle;
    this.camX = this.px;
    this.camY = this.py;

    this.snowyGiftRoomJoined = true;
    this.snowyGiftRoomUnsub = firebaseService.subscribeSnowyGiftPlayers((players) => {
      this.syncExternalSnowyGiftPlayers(players);
    });
    void firebaseService.joinSnowyGiftRoom(this.buildSnowyGiftPlayerPayload());
    this.emitHud();
    return true;
  }

  private buildSnowyGiftPlayerPayload(): SnowyGiftRoomPlayerSync {
    const rankInfo = getRankForPoints(this.rankPoints, this.isZavoyevatel);
    return {
      uid: firebaseService.getUid() || `local_${this.playerId}`,
      shortId: this.playerId || '0000',
      nickname: sanitizeNickname(this.nickname) || `Jangchi-${this.playerId || '0000'}`,
      x: Math.round(this.px),
      y: Math.round(this.py),
      angle: Number(this.pAngle.toFixed(3)),
      hullAngle: Number(this.tankHullAngle.toFixed(3)),
      equippedFighter: this.stats.classId,
      kopusId: this.stats.kopusId,
      kopusLevel: this.stats.kopusLevel,
      equippedVehicle: this.stats.equippedVehicle,
      vehicleLevel: this.stats.vehicleLevel,
      winterTheme: this.winterTheme,
      hp: Math.max(0, Math.round(this.stats.hp)),
      maxHp: Math.max(1, Math.round(this.stats.maxHp)),
      shield: Math.max(0, Math.round(this.stats.shield)),
      maxShield: Math.max(1, Math.round(this.stats.maxShield)),
      shootSeq: this.coopShootSeq,
      shootAngle: Number(this.coopLastShootAngle.toFixed(3)),
      weaponKind: this.coopLastWeaponKind,
      rankPoints: this.rankPoints,
      rankTier: rankInfo.current.tier,
      isZavoyevatel: this.isZavoyevatel,
      updatedAt: Date.now(),
    };
  }

  public syncExternalSnowyGiftPlayers(players: SnowyGiftRoomPlayerSync[]): void {
    if (this.gameMode !== 'snowy_gift' || this.gameState === 'title') {
      return;
    }
    const selfUid = firebaseService.getUid();
    const prevCount = this.snowyRemoteActiveList.length;

    for (const actor of this.snowyRemoteActors.values()) {
      actor.active = false;
    }

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p || !p.uid || p.uid === selfUid) continue;

      let actor = this.snowyRemoteActors.get(p.uid);
      const isNew = !actor;
      const incomingVehicle: VehicleId | null =
        p.equippedVehicle && p.equippedVehicle in VEHICLE_CLASSES ? p.equippedVehicle : null;
      const incomingVehicleLv = Math.max(1, Math.min(4, Math.floor(p.vehicleLevel || 1)));
      const nowPerfMs = performance.now();
      if (!actor) {
        actor = {
          active: true,
          uid: p.uid,
          shortId: p.shortId || '0000',
          nickname: sanitizeNickname(p.nickname) || `Jangchi-${p.shortId || '0000'}`,
          x: p.x,
          y: p.y,
          targetX: p.x,
          targetY: p.y,
          vx: 0,
          vy: 0,
          lastSnapshotMs: nowPerfMs,
          angle: p.angle,
          targetAngle: p.angle,
          hullAngle: p.hullAngle,
          targetHullAngle: p.hullAngle,
          prevHullAngle: p.hullAngle,
          wheelSpin: 0,
          wheelSteer: 0,
          wheelDrift: 0,
          equippedFighter: p.equippedFighter in FIGHTER_CLASSES ? p.equippedFighter : 'uchburchak',
          kopusId: p.kopusId in KOPUS_CLASSES ? p.kopusId : 'standart_qalqon',
          kopusLevel: Math.max(1, Math.min(5, Math.floor(p.kopusLevel || 1))),
          equippedVehicle: incomingVehicle,
          vehicleLevel: incomingVehicleLv,
          winterTheme: Boolean(p.winterTheme),
          hp: Math.max(0, p.hp),
          maxHp: Math.max(1, p.maxHp),
          shield: Math.max(0, p.shield),
          maxShield: Math.max(1, p.maxShield),
          rankPoints: Math.max(0, Math.floor(p.rankPoints || 0)),
          rankTier: Math.max(1, Math.min(10, Math.floor(p.rankTier || 1))),
          isZavoyevatel: Boolean(p.isZavoyevatel) || p.rankTier === 10,
          lastShootSeq: p.shootSeq ?? 0,
          lastUpdatedAt: p.updatedAt ?? Date.now(),
          trailPoints: Array.from({ length: 16 }, () => ({ x: 0, y: 0, life: 0, maxLife: 0.4 })),
          trailHead: 0,
          trailSampleTimer: 0,
          trailMovedDist: 0,
          vTrailPoints: Array.from({ length: 16 }, () => ({ x: 0, y: 0, life: 0, maxLife: 0.38 })),
          vTrailHead: 0,
          vTrailSampleTimer: 0,
          vTrailMovedDist: 0,
          vCyberMarks: Array.from({ length: 18 }, () => ({
            x: 0,
            y: 0,
            angle: 0,
            life: 0,
            maxLife: 1.0,
            phase: 0,
            boost: false,
          })),
          vCyberMarkHead: 0,
          vCyberMarkDist: 0,
          vCyberMarkTimer: 0,
          vCyberMarkPhase: 0,
        };
        this.snowyRemoteActors.set(p.uid, actor);
      } else {
        const elapsedSec = (nowPerfMs - actor.lastSnapshotMs) / 1000;
        const vel = computeClampedRemoteVelocity(
          actor.targetX,
          actor.targetY,
          p.x,
          p.y,
          elapsedSec,
          actor.vx,
          actor.vy
        );
        actor.active = true;
        actor.shortId = p.shortId || actor.shortId;
        actor.nickname = sanitizeNickname(p.nickname) || actor.nickname;
        actor.targetX = p.x;
        actor.targetY = p.y;
        actor.vx = vel.vx;
        actor.vy = vel.vy;
        actor.lastSnapshotMs = nowPerfMs;
        if (vel.snapped) {
          actor.x = p.x;
          actor.y = p.y;
        }
        actor.targetAngle = p.angle;
        actor.targetHullAngle = p.hullAngle;
        actor.equippedFighter =
          p.equippedFighter in FIGHTER_CLASSES ? p.equippedFighter : actor.equippedFighter;
        actor.kopusId = p.kopusId in KOPUS_CLASSES ? p.kopusId : actor.kopusId;
        actor.kopusLevel = Math.max(1, Math.min(5, Math.floor(p.kopusLevel || 1)));
        actor.equippedVehicle = incomingVehicle;
        actor.vehicleLevel = incomingVehicleLv;
        actor.winterTheme = Boolean(p.winterTheme);
        actor.hp = Math.max(0, p.hp);
        actor.maxHp = Math.max(1, p.maxHp);
        actor.shield = Math.max(0, p.shield);
        actor.maxShield = Math.max(1, p.maxShield);
        actor.rankPoints = Math.max(0, Math.floor(p.rankPoints || 0));
        actor.rankTier = Math.max(1, Math.min(10, Math.floor(p.rankTier || 1)));
        actor.isZavoyevatel = Boolean(p.isZavoyevatel) || actor.rankTier === 10;
        actor.lastUpdatedAt = p.updatedAt ?? Date.now();

        if (typeof p.shootSeq === 'number' && p.shootSeq > actor.lastShootSeq) {
          this.spawnRemoteShotVisual(
            actor.x,
            actor.y,
            p.shootAngle,
            p.weaponKind,
            actor.equippedFighter
          );
        }
        actor.lastShootSeq = p.shootSeq ?? actor.lastShootSeq;
      }

      if (isNew) {
        actor.x = p.x;
        actor.y = p.y;
        actor.angle = p.angle;
        actor.hullAngle = p.hullAngle;
        actor.prevHullAngle = p.hullAngle;
      }
    }

    this.snowyRemoteActiveList.length = 0;
    for (const [uid, actor] of this.snowyRemoteActors.entries()) {
      if (actor.active) {
        this.snowyRemoteActiveList.push(actor);
      } else {
        this.snowyRemoteActors.delete(uid);
      }
    }

    if (prevCount !== this.snowyRemoteActiveList.length) {
      this.emitHud();
    }
  }

  private updateSnowyGiftMultiplayerRuntime(dt: number): void {
    const nowPerfMs = performance.now();
    for (let i = 0; i < this.snowyRemoteActiveList.length; i++) {
      const actor = this.snowyRemoteActiveList[i];
      const prevX = actor.x;
      const prevY = actor.y;
      const sincePacket = (nowPerfMs - actor.lastSnapshotMs) / 1000;
      if (sincePacket < 0.12) {
        actor.targetX = Math.max(36, Math.min(ARENA_WIDTH - 36, actor.targetX + actor.vx * dt));
        actor.targetY = Math.max(36, Math.min(ARENA_HEIGHT - 36, actor.targetY + actor.vy * dt));
      } else {
        actor.vx = decayPerFrame60(actor.vx, 0.78, dt);
        actor.vy = decayPerFrame60(actor.vy, 0.78, dt);
      }

      actor.x = dampExp(actor.x, actor.targetX, 18, dt);
      actor.y = dampExp(actor.y, actor.targetY, 18, dt);
      actor.angle = dampAngleExp(actor.angle, actor.targetAngle, 20, dt);
      actor.hullAngle = dampAngleExp(actor.hullAngle, actor.targetHullAngle, 20, dt);

      const moved = Math.hypot(actor.x - prevX, actor.y - prevY);
      const safeDt = Math.max(dt, 0.004);
      const stepVx = (actor.x - prevX) / safeDt;
      const stepVy = (actor.y - prevY) / safeDt;
      const stepSpeed = Math.hypot(stepVx, stepVy);
      if (actor.equippedVehicle) {
        const wheelKin = computeWheelKinematicsStep({
          vx: stepVx,
          vy: stepVy,
          hullAngle: actor.hullAngle,
          prevHullAngle: actor.prevHullAngle,
          dt,
          currentSpinAngle: actor.wheelSpin,
          currentSteerAngle: actor.wheelSteer,
          currentDriftIntensity: actor.wheelDrift,
          boosting: stepSpeed > 440,
        });
        actor.wheelSpin = wheelKin.spinAngle;
        actor.wheelSteer = wheelKin.steerAngle;
        actor.wheelDrift = wheelKin.driftIntensity;
      } else {
        actor.wheelSteer = 0;
        actor.wheelDrift = 0;
      }
      actor.prevHullAngle = actor.hullAngle;

      actor.trailMovedDist += moved;
      actor.vTrailMovedDist += moved;
      for (let k = 0; k < actor.trailPoints.length; k++) {
        if (actor.trailPoints[k].life > 0) {
          actor.trailPoints[k].life = Math.max(0, actor.trailPoints[k].life - dt);
        }
      }
      if (hasActiveZavoyevatel(actor.isZavoyevatel, actor.rankTier)) {
        actor.trailSampleTimer += dt;
        if (actor.trailSampleTimer >= 0.032 && actor.trailMovedDist >= 1.5) {
          actor.trailSampleTimer = 0;
          actor.trailMovedDist = 0;
          const pt = actor.trailPoints[actor.trailHead];
          pt.x = actor.x;
          pt.y = actor.y;
          pt.maxLife = 0.4;
          pt.life = 0.4;
          actor.trailHead = (actor.trailHead + 1) % actor.trailPoints.length;
        }
      }

      for (let k = 0; k < actor.vCyberMarks.length; k++) {
        if (actor.vCyberMarks[k].life > 0) {
          actor.vCyberMarks[k].life = Math.max(0, actor.vCyberMarks[k].life - dt);
        }
      }
      if (actor.equippedVehicle && actor.vehicleLevel >= 3 && stepSpeed >= 26) {
        actor.vCyberMarkDist += moved;
        actor.vCyberMarkTimer += dt;
        if (actor.vCyberMarkDist >= 11 && actor.vCyberMarkTimer >= 0.026) {
          actor.vCyberMarkDist = 0;
          actor.vCyberMarkTimer = 0;
          const mark = actor.vCyberMarks[actor.vCyberMarkHead];
          mark.x = actor.x;
          mark.y = actor.y;
          mark.angle = actor.hullAngle;
          mark.maxLife = stepSpeed > 440 ? 1.15 : 0.98;
          mark.life = mark.maxLife;
          mark.phase = (actor.vCyberMarkPhase * 0.37) % 1;
          mark.boost = stepSpeed > 440;
          actor.vCyberMarkPhase++;
          actor.vCyberMarkHead = (actor.vCyberMarkHead + 1) % actor.vCyberMarks.length;
        }
      }

      for (let k = 0; k < actor.vTrailPoints.length; k++) {
        if (actor.vTrailPoints[k].life > 0) {
          actor.vTrailPoints[k].life = Math.max(0, actor.vTrailPoints[k].life - dt);
        }
      }
      if (actor.equippedVehicle && actor.vehicleLevel >= 4) {
        actor.vTrailSampleTimer += dt;
        if (actor.vTrailSampleTimer >= 0.03 && actor.vTrailMovedDist >= 1.5) {
          actor.vTrailSampleTimer = 0;
          actor.vTrailMovedDist = 0;
          const pt = actor.vTrailPoints[actor.vTrailHead];
          pt.x = actor.x;
          pt.y = actor.y;
          pt.maxLife = 0.38;
          pt.life = 0.38;
          actor.vTrailHead = (actor.vTrailHead + 1) % actor.vTrailPoints.length;
        }
      }
    }

    this.snowyGiftRoomSyncTimer += dt;
    const shotChanged = this.coopShootSeq !== this.snowyGiftLastPushedShootSeq;
    if (!this.snowyGiftFinished && (shotChanged || this.snowyGiftRoomSyncTimer >= 0.065)) {
      this.snowyGiftRoomSyncTimer = 0;
      this.snowyGiftLastPushedShootSeq = this.coopShootSeq;
      firebaseService.pushSnowyGiftPlayerState(this.buildSnowyGiftPlayerPayload());
    }
  }

  private cleanupSnowyGiftRoom(): void {
    if (this.snowyGiftRoomUnsub) {
      this.snowyGiftRoomUnsub();
      this.snowyGiftRoomUnsub = null;
    }
    if (this.snowyGiftRoomJoined) {
      this.snowyGiftRoomJoined = false;
      void firebaseService.leaveSnowyGiftRoom();
    }
    this.snowyRemoteActors.clear();
    this.snowyRemoteActiveList.length = 0;
    this.snowyGiftRoomSyncTimer = 0;
    this.snowyGiftLastPushedShootSeq = 0;
  }

  public syncExternalSnowyGiftState(
    meta: SnowyGiftMeta | null,
    topDamageers: SnowyGiftDamageEntry[],
    selfUid: string
  ): void {
    if (this.gameMode !== 'snowy_gift' || this.gameState === 'title') {
      return;
    }
    this.snowyGiftTopDamageers = topDamageers.slice(0, 5);
    const mine = topDamageers.find((d) => d.uid === selfUid);
    if (mine && mine.damage > this.snowyGiftPersonalDamage) {
      this.snowyGiftPersonalDamage = mine.damage;
    }
    if (!meta) return;

    if (meta.roundId === this.snowyGiftRoundId) {
      const serverHp = Math.max(0, Math.min(meta.maxHp, meta.currentHp));
      // Keep local display aligned smoothly with server authoritative HP
      this.snowyGiftHp = serverHp;
      this.snowyGiftMaxHp = meta.maxHp;
      for (const en of this.enemies.items) {
        if (en.active && en.type === 'snowy_gift_boss') {
          en.hp = serverHp;
          en.maxHp = meta.maxHp;
          break;
        }
      }

      if ((meta.status === 'closed' || meta.currentHp <= 0) && !this.snowyGiftFinished) {
        this.completeSnowyGiftFromServer(meta, topDamageers, selfUid);
        return;
      }
    } else if (meta.status === 'closed' && !this.snowyGiftFinished) {
      this.completeSnowyGiftFromServer(meta, topDamageers, selfUid);
      return;
    }

    this.emitHud();
  }

  public startCoopRun(
    roomCode: string,
    isHost: boolean,
    localUid: string,
    fromUserGesture = true
  ): void {
    this.cleanupCoop();
    this.cleanupDuel();
    this.cleanupSnowyGiftRoom();
    this.coopRoomCode = roomCode;
    this.coopIsHost = isHost;
    this.coopLocalUid = localUid;
    this.coopPlayerSyncTimer = 0;
    this.coopWorldSyncTimer = 0;
    this.coopShootSeq = 0;
    this.coopLastWeaponKind = FIGHTER_CLASSES[this.selectedClass].weaponKind;
    this.coopRemoteEnemiesRemaining = 0;
    this.localDowned = false;
    this.localDownedTimer = 0;
    this.localReviveProgress = 0;
    this.coopReviveCompleteSeq = 0;
    this.coopReviveTargetUid = null;
    this.lastSeenReviveCompleteSeq = 0;
    this.coopAssistReviveProgress = 0;
    this.coopLocalSlotIndex = isHost ? 0 : 1;
    this.coopSpawnApplied = false;
    this.coopRemoteActors.clear();
    this.coopRemoteActiveList.length = 0;
    this.remotePlayer.active = false;
    this.remotePlayer.lastShootSeq = -1;

    this.launchRun('coop', this.selectedClass, fromUserGesture);

    // Space players cleanly around arena center based on initial slot
    const initSpawn = getCoopSpawnPoint(this.coopLocalSlotIndex);
    this.px = initSpawn.x;
    this.py = initSpawn.y;
    this.camX = this.px;
    this.camY = this.py;

    if (!isHost) {
      // Guest relies on Host for enemy wave spawning
      this.spawnQueue.length = 0;
      this.enemies.clear();
    }

    this.coopUnsubRoom = firebaseService.subscribeCoopRoom(roomCode, (room) => {
      this.handleCoopRoomUpdate(room);
    });
    if (isHost) {
      this.coopUnsubHits = firebaseService.subscribeCoopEnemyHits(roomCode, (hit) => {
        if (this.gameState !== 'playing' || this.gameMode !== 'coop') return;
        for (const en of this.enemies.items) {
          if (en.active && en.id === hit.enemyId && en.aiState !== 'dying') {
            this.damageEnemy(en, hit.damage, false);
            break;
          }
        }
      });
    }

    this.pushLocalCoopPlayerState();
    this.emitHud();
  }

  private cleanupCoop(): void {
    if (this.coopUnsubRoom) {
      this.coopUnsubRoom();
      this.coopUnsubRoom = null;
    }
    if (this.coopUnsubHits) {
      this.coopUnsubHits();
      this.coopUnsubHits = null;
    }
    if (this.coopRoomCode) {
      void firebaseService.leaveCoopRoom(this.coopRoomCode, this.coopIsHost);
    }
    this.coopRoomCode = null;
    this.coopIsHost = false;
    this.coopRemoteActors.clear();
    this.coopRemoteActiveList.length = 0;
    this.coopSpawnApplied = false;
    this.remotePlayer.active = false;
    this.localDowned = false;
    this.localReviveProgress = 0;
  }

  public startDuelRun(
    duelId: string,
    isChallenger: boolean,
    localUid: string,
    opponentHint?: {
      uid: string;
      nickname: string;
      equippedFighter: FighterClassId;
      rankPoints: number;
      rankTier?: number;
    },
    fromUserGesture = true
  ): void {
    this.cleanupCoop();
    this.cleanupDuel();
    this.cleanupSnowyGiftRoom();

    this.duelId = duelId;
    this.duelLocalUid = localUid;
    this.duelPlayerSyncTimer = 0;
    this.duelFinished = false;
    this.duelRemoteDead = false;
    this.coopShootSeq = 0;
    this.coopLastWeaponKind = FIGHTER_CLASSES[this.selectedClass].weaponKind;
    this.localDowned = false;
    this.localReviveProgress = 0;

    const oppX = ARENA_WIDTH / 2 + (isChallenger ? 360 : -360);
    const oppY = ARENA_HEIGHT / 2;
    this.remotePlayer.active = Boolean(opponentHint);
    this.remotePlayer.uid = opponentHint?.uid ?? '';
    this.remotePlayer.nickname = opponentHint?.nickname
      ? sanitizeNickname(opponentHint.nickname) || 'Raqib'
      : 'Raqib';
    this.remotePlayer.equippedFighter = opponentHint?.equippedFighter ?? 'uchburchak';
    this.remotePlayer.equippedVehicle = null;
    this.remotePlayer.vehicleLevel = 1;
    this.remotePlayer.x = oppX;
    this.remotePlayer.y = oppY;
    this.remotePlayer.targetX = oppX;
    this.remotePlayer.targetY = oppY;
    this.remotePlayer.vx = 0;
    this.remotePlayer.vy = 0;
    this.remotePlayer.lastSnapshotMs = performance.now();
    this.remotePlayer.vTrailMovedDist = 0;
    this.remotePlayer.angle = isChallenger ? Math.PI : 0;
    this.remotePlayer.targetAngle = this.remotePlayer.angle;
    this.remotePlayer.hullAngle = this.remotePlayer.angle;
    this.remotePlayer.targetHullAngle = this.remotePlayer.angle;
    this.remotePlayer.hp = 100;
    this.remotePlayer.maxHp = 100;
    this.remotePlayer.shield = 50;
    this.remotePlayer.maxShield = 50;
    this.remotePlayer.downed = false;
    this.remotePlayer.rankPoints = opponentHint?.rankPoints ?? 0;
    this.remotePlayer.rankTier =
      opponentHint?.rankTier ?? getRankForPoints(opponentHint?.rankPoints ?? 0).current.tier;
    this.remotePlayer.lastShootSeq = -1;

    this.launchRun('duel', this.selectedClass, fromUserGesture);

    this.px = ARENA_WIDTH / 2 + (isChallenger ? -360 : 360);
    this.py = ARENA_HEIGHT / 2;
    this.pAngle = isChallenger ? 0 : Math.PI;
    this.tankHullAngle = this.pAngle;
    this.camX = this.px;
    this.camY = this.py;

    this.spawnQueue.length = 0;
    this.enemies.clear();
    this.coins.clear();
    this.giftBoxes.clear();
    this.waveBannerTimer = 2.0;
    this.waveBannerKind = 'start';
    this.waveBannerText = '1v1 DUEL BOSHLANDI!';
    this.waveBannerSubtext = 'Raqibni mag‘lub eting · +250 TON va +180 RP!';

    this.duelUnsubRoom = firebaseService.subscribeDuelRoom(duelId, (room) => {
      this.handleDuelRoomUpdate(room);
    });
    this.duelUnsubHits = firebaseService.subscribeDuelHits(duelId, (hit) => {
      if (this.gameState !== 'playing' || this.gameMode !== 'duel' || this.duelFinished) return;
      this.damagePlayer(hit.damage);
    });

    this.pushLocalDuelPlayerState();
    this.emitHud();
  }

  private cleanupDuel(): void {
    if (this.duelUnsubRoom) {
      this.duelUnsubRoom();
      this.duelUnsubRoom = null;
    }
    if (this.duelUnsubHits) {
      this.duelUnsubHits();
      this.duelUnsubHits = null;
    }
    if (this.duelId) {
      void firebaseService.leaveDuelRoom(this.duelId);
    }
    this.duelId = null;
    this.duelRemoteDead = false;
    if (this.gameMode === 'duel') {
      this.remotePlayer.active = false;
    }
  }

  private handleDuelRoomUpdate(room: DuelRoomState | null): void {
    if (this.gameMode !== 'duel' || this.gameState === 'title' || this.duelFinished) return;
    if (!room) return;

    const players = room.players ?? {};
    let oppEntry = null;
    for (const [uid, p] of Object.entries(players)) {
      if (uid !== this.duelLocalUid && p) {
        oppEntry = p;
        break;
      }
    }

    if (oppEntry) {
      const firstJoin = !this.remotePlayer.active;
      const nowPerfMs = performance.now();
      const vel = firstJoin
        ? { vx: 0, vy: 0, snapped: true }
        : computeClampedRemoteVelocity(
            this.remotePlayer.targetX,
            this.remotePlayer.targetY,
            oppEntry.x,
            oppEntry.y,
            (nowPerfMs - this.remotePlayer.lastSnapshotMs) / 1000,
            this.remotePlayer.vx,
            this.remotePlayer.vy
          );
      this.remotePlayer.active = true;
      this.remotePlayer.uid = oppEntry.uid;
      this.remotePlayer.nickname = sanitizeNickname(oppEntry.nickname) || 'Raqib';
      this.remotePlayer.targetX = oppEntry.x;
      this.remotePlayer.targetY = oppEntry.y;
      this.remotePlayer.vx = vel.vx;
      this.remotePlayer.vy = vel.vy;
      this.remotePlayer.lastSnapshotMs = nowPerfMs;
      this.remotePlayer.targetAngle = oppEntry.angle;
      this.remotePlayer.targetHullAngle = oppEntry.hullAngle;
      if (firstJoin || vel.snapped) {
        this.remotePlayer.x = oppEntry.x;
        this.remotePlayer.y = oppEntry.y;
        this.remotePlayer.angle = oppEntry.angle;
        this.remotePlayer.hullAngle = oppEntry.hullAngle;
      }
      this.remotePlayer.equippedFighter =
        oppEntry.equippedFighter in FIGHTER_CLASSES ? oppEntry.equippedFighter : 'uchburchak';
      this.remotePlayer.equippedVehicle =
        oppEntry.equippedVehicle && oppEntry.equippedVehicle in VEHICLE_CLASSES
          ? oppEntry.equippedVehicle
          : null;
      this.remotePlayer.vehicleLevel = Math.max(1, Math.min(4, Math.floor(oppEntry.vehicleLevel || 1)));
      this.remotePlayer.winterTheme = Boolean(oppEntry.winterTheme);
      this.remotePlayer.hp = Math.max(0, oppEntry.hp);
      this.remotePlayer.maxHp = Math.max(1, oppEntry.maxHp);
      this.remotePlayer.shield = Math.max(0, oppEntry.shield);
      this.remotePlayer.maxShield = Math.max(1, oppEntry.maxShield);
      this.remotePlayer.downed = Boolean(oppEntry.dead);
      this.duelRemoteDead = Boolean(oppEntry.dead) || oppEntry.hp <= 0;
      const oppRp =
        typeof oppEntry.rankPoints === 'number' && Number.isFinite(oppEntry.rankPoints)
          ? Math.max(0, Math.floor(oppEntry.rankPoints))
          : 0;
      this.remotePlayer.rankPoints = oppRp;
      this.remotePlayer.rankTier =
        typeof oppEntry.rankTier === 'number' && Number.isFinite(oppEntry.rankTier)
          ? Math.max(1, Math.min(10, Math.floor(oppEntry.rankTier)))
          : getRankForPoints(oppRp, Boolean(oppEntry.isZavoyevatel)).current.tier;
      this.remotePlayer.isZavoyevatel =
        Boolean(oppEntry.isZavoyevatel) || this.remotePlayer.rankTier === 10;
      this.remotePlayer.lastUpdatedAt = oppEntry.updatedAt ?? Date.now();

      if (
        typeof oppEntry.shootSeq === 'number' &&
        this.remotePlayer.lastShootSeq >= 0 &&
        oppEntry.shootSeq > this.remotePlayer.lastShootSeq
      ) {
        this.spawnRemoteShotVisual(
          this.remotePlayer.x,
          this.remotePlayer.y,
          oppEntry.shootAngle,
          oppEntry.weaponKind,
          this.remotePlayer.equippedFighter
        );
      }
      this.remotePlayer.lastShootSeq = oppEntry.shootSeq ?? 0;

      if (this.duelRemoteDead && !this.duelFinished) {
        this.finishDuelRun(true);
        return;
      }
    }

    if (room.status === 'finished' && room.winnerUid && !this.duelFinished) {
      this.finishDuelRun(room.winnerUid === this.duelLocalUid);
    }
  }

  private pushLocalDuelPlayerState(deadOverride = false): void {
    if (!this.duelId || !this.duelLocalUid) return;
    firebaseService.pushDuelPlayerState(this.duelId, {
      uid: this.duelLocalUid,
      nickname: this.nickname || `O‘yinchi-${this.duelLocalUid.slice(-4)}`,
      x: Math.round(this.px),
      y: Math.round(this.py),
      angle: Number(this.pAngle.toFixed(3)),
      hullAngle: Number(this.tankHullAngle.toFixed(3)),
      equippedFighter: this.stats.classId,
      equippedVehicle: this.stats.equippedVehicle,
      vehicleLevel: this.stats.vehicleLevel,
      winterTheme: this.winterTheme,
      hp: deadOverride ? 0 : Math.round(this.stats.hp),
      maxHp: Math.round(this.stats.maxHp),
      shield: deadOverride ? 0 : Math.round(this.stats.shield),
      maxShield: Math.round(this.stats.maxShield),
      shootSeq: this.coopShootSeq,
      shootAngle: Number(this.coopLastShootAngle.toFixed(3)),
      weaponKind: this.coopLastWeaponKind,
      rankPoints: this.rankPoints,
      rankTier: getRankForPoints(this.rankPoints, this.isZavoyevatel).current.tier,
      isZavoyevatel: this.isZavoyevatel,
      dead: deadOverride || this.stats.hp <= 0,
      updatedAt: Date.now(),
    });
  }

  private updateDuelRuntime(dt: number): void {
    if (this.remotePlayer.active) {
      const prevX = this.remotePlayer.x;
      const prevY = this.remotePlayer.y;
      const sincePacket = (performance.now() - this.remotePlayer.lastSnapshotMs) / 1000;
      if (sincePacket < 0.11) {
        this.remotePlayer.targetX = Math.max(
          36,
          Math.min(ARENA_WIDTH - 36, this.remotePlayer.targetX + this.remotePlayer.vx * dt)
        );
        this.remotePlayer.targetY = Math.max(
          36,
          Math.min(ARENA_HEIGHT - 36, this.remotePlayer.targetY + this.remotePlayer.vy * dt)
        );
      } else {
        this.remotePlayer.vx = decayPerFrame60(this.remotePlayer.vx, 0.78, dt);
        this.remotePlayer.vy = decayPerFrame60(this.remotePlayer.vy, 0.78, dt);
      }

      this.remotePlayer.x = dampExp(this.remotePlayer.x, this.remotePlayer.targetX, 20, dt);
      this.remotePlayer.y = dampExp(this.remotePlayer.y, this.remotePlayer.targetY, 20, dt);
      const rpColRadius = this.remotePlayer.equippedFighter === 'tank' ? 28 : 20;
      const rpResolved = resolveCircleVsObstacles(
        this.remotePlayer.x,
        this.remotePlayer.y,
        this.remotePlayer.vx,
        this.remotePlayer.vy,
        rpColRadius,
        DUEL_COVER_OBSTACLES
      );
      this.remotePlayer.x = rpResolved.x;
      this.remotePlayer.y = rpResolved.y;
      this.remotePlayer.angle = dampAngleExp(
        this.remotePlayer.angle,
        this.remotePlayer.targetAngle,
        22,
        dt
      );
      this.remotePlayer.hullAngle = dampAngleExp(
        this.remotePlayer.hullAngle,
        this.remotePlayer.targetHullAngle,
        22,
        dt
      );

      this.tickRemoteVehicleTrail(dt, prevX, prevY);
    }

    this.duelPlayerSyncTimer += dt;
    if (this.duelPlayerSyncTimer >= 0.05) {
      this.duelPlayerSyncTimer = 0;
      this.pushLocalDuelPlayerState();
    }
  }

  private handleCoopRoomUpdate(room: CoopRoomState | null): void {
    if (this.gameMode !== 'coop' || this.gameState === 'title') return;
    if (!room) {
      if (this.coopRemoteActiveList.length > 0 || this.remotePlayer.active) {
        this.coopRemoteActors.clear();
        this.coopRemoteActiveList.length = 0;
        this.remotePlayer.active = false;
        const ft = this.floatingTexts.acquire();
        ft.x = this.px;
        ft.y = this.py - 36;
        ft.z = 42;
        ft.vy = -34;
        ft.text = 'Jamoa xonasi yopildi';
        ft.color = '#fb7185';
        ft.life = 1.6;
        ft.maxLife = 1.6;
        ft.scale = 1;
        this.emitHud();
      }
      return;
    }

    const prevCount = this.coopRemoteActiveList.length;
    for (const actor of this.coopRemoteActors.values()) {
      actor.active = false;
    }

    const players = room.players ?? {};
    const nowPerfMs = performance.now();

    for (const [uid, partnerEntry] of Object.entries(players)) {
      if (!partnerEntry || !partnerEntry.uid) continue;

      if (uid === this.coopLocalUid) {
        if (typeof partnerEntry.slotIndex === 'number' && Number.isFinite(partnerEntry.slotIndex)) {
          const nextSlot = Math.max(0, Math.min(COOP_MAX_PLAYERS - 1, Math.floor(partnerEntry.slotIndex)));
          if (!this.coopSpawnApplied) {
            const oldPt = getCoopSpawnPoint(this.coopLocalSlotIndex);
            this.coopLocalSlotIndex = nextSlot;
            if (Math.hypot(this.px - oldPt.x, this.py - oldPt.y) < 32) {
              const targetPt = getCoopSpawnPoint(nextSlot);
              this.px = targetPt.x;
              this.py = targetPt.y;
              this.camX = targetPt.x;
              this.camY = targetPt.y;
            }
            this.coopSpawnApplied = true;
          } else {
            this.coopLocalSlotIndex = nextSlot;
          }
        }
        continue;
      }

      let actor = this.coopRemoteActors.get(uid);
      const isNew = !actor;
      const incomingVehicle: VehicleId | null =
        partnerEntry.equippedVehicle && partnerEntry.equippedVehicle in VEHICLE_CLASSES
          ? partnerEntry.equippedVehicle
          : null;
      const incomingVehicleLv = Math.max(1, Math.min(4, Math.floor(partnerEntry.vehicleLevel || 1)));
      const partnerRp =
        typeof partnerEntry.rankPoints === 'number' && Number.isFinite(partnerEntry.rankPoints)
          ? Math.max(0, Math.floor(partnerEntry.rankPoints))
          : 0;
      const partnerTier =
        typeof partnerEntry.rankTier === 'number' && Number.isFinite(partnerEntry.rankTier)
          ? Math.max(1, Math.min(10, Math.floor(partnerEntry.rankTier)))
          : getRankForPoints(partnerRp, Boolean(partnerEntry.isZavoyevatel)).current.tier;
      const slotIdx =
        typeof partnerEntry.slotIndex === 'number' && Number.isFinite(partnerEntry.slotIndex)
          ? Math.max(0, Math.min(COOP_MAX_PLAYERS - 1, Math.floor(partnerEntry.slotIndex)))
          : partnerEntry.uid === room.hostUid
          ? 0
          : 1;
      const killsCount =
        typeof partnerEntry.kills === 'number' && Number.isFinite(partnerEntry.kills)
          ? Math.max(0, Math.floor(partnerEntry.kills))
          : 0;

      if (!actor) {
        actor = {
          active: true,
          uid,
          nickname: sanitizeNickname(partnerEntry.nickname) || 'Sherik',
          slotIndex: slotIdx,
          kills: killsCount,
          x: partnerEntry.x,
          y: partnerEntry.y,
          targetX: partnerEntry.x,
          targetY: partnerEntry.y,
          vx: 0,
          vy: 0,
          lastSnapshotMs: nowPerfMs,
          angle: partnerEntry.angle,
          targetAngle: partnerEntry.angle,
          hullAngle: partnerEntry.hullAngle,
          targetHullAngle: partnerEntry.hullAngle,
          prevHullAngle: partnerEntry.hullAngle,
          wheelSpin: 0,
          wheelSteer: 0,
          wheelDrift: 0,
          equippedFighter:
            partnerEntry.equippedFighter in FIGHTER_CLASSES
              ? partnerEntry.equippedFighter
              : 'uchburchak',
          equippedVehicle: incomingVehicle,
          vehicleLevel: incomingVehicleLv,
          winterTheme: Boolean(partnerEntry.winterTheme),
          hp: partnerEntry.hp,
          maxHp: Math.max(1, partnerEntry.maxHp),
          shield: partnerEntry.shield,
          maxShield: Math.max(1, partnerEntry.maxShield),
          downed: Boolean(partnerEntry.downed),
          reviveProgress: partnerEntry.reviveProgress ?? 0,
          assistReviveProgress: 0,
          rankPoints: partnerRp,
          rankTier: partnerTier,
          isZavoyevatel: Boolean(partnerEntry.isZavoyevatel) || partnerTier === 10,
          lastShootSeq: partnerEntry.shootSeq ?? 0,
          lastUpdatedAt: partnerEntry.updatedAt ?? Date.now(),
          vTrailPoints: Array.from({ length: 18 }, () => ({ x: 0, y: 0, life: 0, maxLife: 0.4 })),
          vTrailHead: 0,
          vTrailSampleTimer: 0,
          vTrailMovedDist: 0,
          vCyberMarks: Array.from({ length: 22 }, () => ({
            x: 0,
            y: 0,
            angle: 0,
            life: 0,
            maxLife: 1.0,
            phase: 0,
            boost: false,
          })),
          vCyberMarkHead: 0,
          vCyberMarkDist: 0,
          vCyberMarkTimer: 0,
          vCyberMarkPhase: 0,
        };
        this.coopRemoteActors.set(uid, actor);
      } else {
        const elapsedSec = (nowPerfMs - actor.lastSnapshotMs) / 1000;
        const vel = computeClampedRemoteVelocity(
          actor.targetX,
          actor.targetY,
          partnerEntry.x,
          partnerEntry.y,
          elapsedSec,
          actor.vx,
          actor.vy
        );
        actor.active = true;
        actor.nickname = sanitizeNickname(partnerEntry.nickname) || actor.nickname;
        actor.slotIndex = slotIdx;
        actor.kills = killsCount;
        actor.targetX = partnerEntry.x;
        actor.targetY = partnerEntry.y;
        actor.vx = vel.vx;
        actor.vy = vel.vy;
        actor.lastSnapshotMs = nowPerfMs;
        actor.targetAngle = partnerEntry.angle;
        actor.targetHullAngle = partnerEntry.hullAngle;
        if (vel.snapped) {
          actor.x = partnerEntry.x;
          actor.y = partnerEntry.y;
          actor.angle = partnerEntry.angle;
          actor.hullAngle = partnerEntry.hullAngle;
        }
        actor.equippedFighter =
          partnerEntry.equippedFighter in FIGHTER_CLASSES
            ? partnerEntry.equippedFighter
            : actor.equippedFighter;
        actor.equippedVehicle = incomingVehicle;
        actor.vehicleLevel = incomingVehicleLv;
        actor.winterTheme = Boolean(partnerEntry.winterTheme);
        actor.hp = partnerEntry.hp;
        actor.maxHp = Math.max(1, partnerEntry.maxHp);
        actor.shield = partnerEntry.shield;
        actor.maxShield = Math.max(1, partnerEntry.maxShield);
        actor.downed = Boolean(partnerEntry.downed);
        actor.reviveProgress = partnerEntry.reviveProgress ?? 0;
        actor.rankPoints = partnerRp;
        actor.rankTier = partnerTier;
        actor.isZavoyevatel = Boolean(partnerEntry.isZavoyevatel) || partnerTier === 10;
        actor.lastUpdatedAt = partnerEntry.updatedAt ?? Date.now();

        if (
          typeof partnerEntry.shootSeq === 'number' &&
          partnerEntry.shootSeq > actor.lastShootSeq
        ) {
          this.spawnRemoteShotVisual(
            actor.x,
            actor.y,
            partnerEntry.shootAngle,
            partnerEntry.weaponKind,
            actor.equippedFighter
          );
        }
        actor.lastShootSeq = partnerEntry.shootSeq ?? actor.lastShootSeq;
      }

      if (isNew) {
        actor.x = partnerEntry.x;
        actor.y = partnerEntry.y;
        actor.angle = partnerEntry.angle;
        actor.hullAngle = partnerEntry.hullAngle;
        actor.prevHullAngle = partnerEntry.hullAngle;
      }
    }

    this.coopRemoteActiveList.length = 0;
    for (const [uid, actor] of this.coopRemoteActors.entries()) {
      if (actor.active) {
        this.coopRemoteActiveList.push(actor);
      } else {
        const ft = this.floatingTexts.acquire();
        ft.x = this.px;
        ft.y = this.py - 36;
        ft.z = 42;
        ft.vy = -34;
        ft.text = `${actor.nickname} chiqdi`;
        ft.color = '#fb7185';
        ft.life = 1.4;
        ft.maxLife = 1.4;
        ft.scale = 1;
        this.coopRemoteActors.delete(uid);
      }
    }
    this.coopRemoteActiveList.sort((a, b) => a.slotIndex - b.slotIndex);

    // Keep legacy remotePlayer mirrored with primary ally for compatibility
    const leadAlly = this.coopRemoteActiveList[0] ?? null;
    this.remotePlayer.active = Boolean(leadAlly);
    if (leadAlly) {
      this.remotePlayer.uid = leadAlly.uid;
      this.remotePlayer.nickname = leadAlly.nickname;
      this.remotePlayer.x = leadAlly.x;
      this.remotePlayer.y = leadAlly.y;
      this.remotePlayer.downed = leadAlly.downed;
      this.remotePlayer.hp = leadAlly.hp;
      this.remotePlayer.maxHp = leadAlly.maxHp;
      this.remotePlayer.shield = leadAlly.shield;
      this.remotePlayer.maxShield = leadAlly.maxShield;
    }

    if (prevCount !== this.coopRemoteActiveList.length) {
      this.emitHud();
    }

    // Guest reconciles shared enemies & wave state from Host
    if (!this.coopIsHost && room.hostState) {
      const hs = room.hostState;
      this.coopRemoteEnemiesRemaining = hs.enemiesRemaining ?? 0;

      if (hs.wave > this.wave) {
        const regen = applyWaveClearRegen(this.stats, this.wave);
        this.stats = regen.stats;
        this.ghostHp = Math.max(this.ghostHp, this.stats.hp);
        this.wave = hs.wave;
        this.wavePlan = generateWavePlan(this.wave, this.winterTheme);
        this.waveBannerTimer = 2.0;
        this.waveBannerKind = this.wavePlan.isBossWave ? 'boss' : 'transition';
        this.waveBannerText = `${this.wave}-TO'LQIN BOSHLANDI!`;
        this.waveBannerSubtext = this.wavePlan.isBossWave
          ? 'KIBER-BOSS MAYDONDA!'
          : `+${regen.hpRestored} Jon · +${regen.shieldRestored} Qalqon`;
        this.sound.playWaveClear();
      }

      if (
        hs.reviveTargetUid === this.coopLocalUid &&
        typeof hs.reviveCompleteSeq === 'number' &&
        hs.reviveCompleteSeq > this.lastSeenReviveCompleteSeq
      ) {
        this.lastSeenReviveCompleteSeq = hs.reviveCompleteSeq;
        if (this.localDowned) {
          this.completeLocalRevive();
        }
      }

      const incomingList = Array.isArray(hs.enemies) ? hs.enemies : [];
      const seenIds = new Set<number>();
      for (const se of incomingList) {
        seenIds.add(se.id);
        let found: Enemy | null = null;
        for (const en of this.enemies.items) {
          if (en.active && en.id === se.id) {
            found = en;
            break;
          }
        }
        if (found) {
          found.netTargetX = se.x;
          found.netTargetY = se.y;
          found.netTargetAngle = se.angle;
          found.hp = se.hp;
          found.maxHp = se.maxHp;
          found.aiState = se.aiState;
          found.hasSantaHat = se.hasSantaHat;
          if (Math.hypot(se.x - found.x, se.y - found.y) > 220) {
            found.x = se.x;
            found.y = se.y;
          }
        } else if (se.aiState !== 'dying') {
          const created = this.spawnSyncedEnemy(se);
          created.netTargetX = se.x;
          created.netTargetY = se.y;
          created.netTargetAngle = se.angle;
        }
      }

      for (const en of this.enemies.items) {
        if (en.active && !seenIds.has(en.id) && en.aiState !== 'dying') {
          this.spawnBurst(en.x, en.y, en.color, 10, 220);
          en.active = false;
        }
      }
    }
  }

  private spawnSyncedEnemy(se: CoopEnemySync): Enemy {
    const en = this.enemies.acquire();
    en.id = se.id;
    en.type = se.type;
    en.x = se.x;
    en.y = se.y;
    en.netTargetX = se.x;
    en.netTargetY = se.y;
    en.angle = se.angle;
    en.netTargetAngle = se.angle;
    en.vx = 0;
    en.vy = 0;
    en.hp = se.hp;
    en.maxHp = Math.max(1, se.maxHp);
    en.aiState = se.aiState;
    en.hasSantaHat = se.hasSantaHat;
    en.hitFlash = 0;
    en.stateTimer = 0;
    en.deathTimer = 0;
    en.hasToken = false;
    en.crushCooldown = 0;

    if (se.type === 'boss' || se.type === 'santa_boss') {
      en.radius = se.type === 'santa_boss' ? 44 : 42;
      en.color = se.type === 'santa_boss' ? '#ef4444' : '#ff2a85';
      en.tonBase = 35;
      en.damage = 22;
    } else if (se.type === 'charger') {
      en.radius = 21;
      en.color = '#ffd500';
      en.tonBase = 7;
      en.damage = 20;
    } else if (se.type === 'sniper') {
      en.radius = 17;
      en.color = '#ff2a85';
      en.tonBase = 5;
      en.damage = 14;
    } else if (se.type === 'snowman') {
      en.radius = 17;
      en.color = '#a5f3fc';
      en.tonBase = 5;
      en.damage = 10;
    } else if (se.type === 'frost_drone') {
      en.radius = 18;
      en.color = '#38bdf8';
      en.tonBase = 6;
      en.damage = 13;
    } else if (se.type === 'orbiter') {
      en.radius = 18;
      en.color = '#c084fc';
      en.tonBase = 7;
      en.damage = 14;
    } else {
      en.radius = 15;
      en.color = '#ff6b2b';
      en.tonBase = 4;
      en.damage = 10;
    }
    return en;
  }

  private spawnRemoteShotVisual(
    rx: number,
    ry: number,
    angle: number,
    weaponKind: WeaponKind,
    fighterId: FighterClassId
  ): void {
    const cls = FIGHTER_CLASSES[fighterId] ?? FIGHTER_CLASSES.uchburchak;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    if (weaponKind === 'railgun') {
      const startX = rx + cos * 20;
      const startY = ry + sin * 20;
      let endX = startX + cos * 720;
      let endY = startY + sin * 720;
      if (this.gameMode === 'duel') {
        const obHit = findFirstObstacleRayHit(startX, startY, endX, endY, 3, DUEL_COVER_OBSTACLES);
        if (obHit) {
          endX = obHit.x;
          endY = obHit.y;
          this.spawnBurst(obHit.x, obHit.y, cls.color, 6, 190);
        }
      }
      const beam = this.beams.acquire();
      beam.x1 = startX;
      beam.y1 = startY;
      beam.x2 = endX;
      beam.y2 = endY;
      beam.color = cls.color;
      beam.width = 5;
      beam.life = 0.18;
      beam.maxLife = 0.18;
      return;
    }
    const count = weaponKind === 'shotgun' ? 3 : weaponKind === 'dual_laser' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i - (count - 1) / 2) * 0.14;
      const a = angle + offset;
      const b = this.playerBullets.acquire();
      b.x = rx + Math.cos(a) * 18;
      b.y = ry + Math.sin(a) * 18;
      b.prevX = b.x;
      b.prevY = b.y;
      b.vx = Math.cos(a) * 820;
      b.vy = Math.sin(a) * 820;
      b.damage = 0;
      b.radius = weaponKind === 'cannon_aoe' ? 8 : 4.8;
      b.life = 0.75;
      b.color = cls.color;
      b.pierceLeft = 0;
      b.homing = false;
      b.chainLeft = 0;
      b.isCannonShell = weaponKind === 'cannon_aoe';
      b.splashRadius = 0;
      b.fromPartner = true;
      b.visualOnly = true;
      b.hitIds.length = 0;
    }
  }

  private completeLocalRevive(): void {
    this.localDowned = false;
    this.localDownedTimer = 0;
    this.localReviveProgress = 0;
    this.invulnTimer = 1.6;
    this.stats = {
      ...this.stats,
      hp: Math.max(25, Math.round(this.stats.maxHp * 0.45)),
      shield: Math.round(this.stats.maxShield * 0.5),
    };
    this.ghostHp = this.stats.hp;
    this.sound.playWaveClear();
    this.spawnBurst(this.px, this.py, '#39ff14', 18, 280);
    const ft = this.floatingTexts.acquire();
    ft.x = this.px;
    ft.y = this.py - 30;
    ft.z = 44;
    ft.vy = -42;
    ft.text = 'SHERIK JONLANTIRDI!';
    ft.color = '#39ff14';
    ft.life = 1.3;
    ft.maxLife = 1.3;
    ft.scale = 1.15;
    this.emitHud();
  }

  private pushLocalCoopPlayerState(): void {
    if (!this.coopRoomCode || !this.coopLocalUid) return;
    firebaseService.pushCoopPlayerState(this.coopRoomCode, {
      uid: this.coopLocalUid,
      playerId: this.playerId,
      nickname: this.nickname || `O‘yinchi-${this.playerId || this.coopLocalUid.slice(-4)}`,
      x: Math.round(this.px),
      y: Math.round(this.py),
      angle: Number(this.pAngle.toFixed(3)),
      hullAngle: Number(this.tankHullAngle.toFixed(3)),
      equippedFighter: this.stats.classId,
      equippedVehicle: this.stats.equippedVehicle,
      vehicleLevel: this.stats.vehicleLevel,
      winterTheme: this.winterTheme,
      hp: Math.round(this.stats.hp),
      maxHp: Math.round(this.stats.maxHp),
      shield: Math.round(this.stats.shield),
      maxShield: Math.round(this.stats.maxShield),
      downed: this.localDowned,
      reviveProgress: Number(this.localReviveProgress.toFixed(2)),
      shootSeq: this.coopShootSeq,
      shootAngle: Number(this.coopLastShootAngle.toFixed(3)),
      weaponKind: this.coopLastWeaponKind,
      rankPoints: this.rankPoints,
      rankTier: getRankForPoints(this.rankPoints, this.isZavoyevatel).current.tier,
      isZavoyevatel: this.isZavoyevatel,
      isAdmin: firebaseService.isShortIdAdmin(this.playerId),
      adminVisible: this.adminVisible,
      slotIndex: this.coopLocalSlotIndex,
      kills: this.kills,
      updatedAt: Date.now(),
    });
  }

  private pushCoopHostWorldState(): void {
    if (!this.coopRoomCode || !this.coopIsHost) return;
    const syncedEnemies: CoopEnemySync[] = [];
    for (const en of this.enemies.items) {
      if (!en.active) continue;
      syncedEnemies.push({
        id: en.id,
        type: en.type,
        x: Math.round(en.x),
        y: Math.round(en.y),
        hp: Math.max(0, Math.round(en.hp)),
        maxHp: Math.round(en.maxHp),
        angle: Number(en.angle.toFixed(3)),
        aiState: en.aiState,
        hasSantaHat: en.hasSantaHat,
      });
      if (syncedEnemies.length >= 36) break;
    }

    firebaseService.pushCoopHostWorld(this.coopRoomCode, {
      wave: this.wave,
      enemiesRemaining: this.spawnQueue.length + this.countAliveEnemies(),
      enemies: syncedEnemies,
      reviveTargetUid: this.coopReviveTargetUid,
      reviveCompleteSeq: this.coopReviveCompleteSeq,
      updatedAt: Date.now(),
    });
  }

  public abortEventToSummary(): void {
    if (this.gameMode === 'event' && (this.gameState === 'playing' || this.gameState === 'paused')) {
      this.finishEventRun(false);
    } else {
      this.returnToTitle();
    }
  }

  private launchRun(mode: GameMode, classId?: FighterClassId, fromUserGesture = true): void {
    if (fromUserGesture) {
      this.sound.unlock();
    }
    this.gameMode = mode;
    const cls = classId ?? this.selectedClass;
    this.selectedClass = cls;
    this.stats = createInitialPlayerStats(
      cls,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles,
      this.companions
    );
    this.ghostHp = this.stats.hp;
    this.companionShieldCooldown = 0;
    this.companionRegenPulseTimer = 0;

    this.wave = 1;
    this.tonBalance = 0;
    this.runTonEarned = 0;
    this.runRpEarned = 0;
    this.rankPointsBeforeRun = this.rankPoints;
    this.bossClearedThisRun = false;
    this.giftBoxesCollected = 0;
    this.kills = 0;
    this.combo = 1;
    this.comboKills = 0;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.activeAttackTokens = 0;
    this.waveTransitionTimer = 0;

    this.px = ARENA_WIDTH / 2;
    this.py = ARENA_HEIGHT / 2;
    this.pvx = 0;
    this.pvy = 0;
    this.pAngle = -Math.PI / 2;
    this.tankHullAngle = -Math.PI / 2;
    this.tankTrackPhase = 0;
    this.tankTrackSpawnDist = 0;
    this.camX = this.px;
    this.camY = this.py;

    this.partnerX = this.px - 95;
    this.partnerY = this.py - 65;
    this.partnerVx = 0;
    this.partnerVy = 0;

    this.fireTimer = 0;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.dashBufferTimer = 0;
    this.vehicleAbilityCooldownTimer = 0;
    this.vehicleAbilityActiveTimer = 0;
    this.invulnTimer = 1.15;
    this.playerHitFlash = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.rankUpBanner = null;
    this.rankUpBannerTimer = 0;
    this.runScore = 0;
    this.scoreRecordAlertedThisRun = false;
    this.newRecordBanner = null;
    this.newRecordBannerTimer = 0;
    this.cyberEntryTimer = this.CYBER_ENTRY_DURATION;

    this.clearAllPools();
    this.clearGoldenTrail();
    this.clearVehicleTrail();
    this.clearInputs();
    this.beginWave(1, true);

    this.setState('playing');
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
  }

  private clearAllPools(): void {
    this.particles.clear();
    this.playerBullets.clear();
    this.enemyBullets.clear();
    this.enemies.clear();
    this.coins.clear();
    this.giftBoxes.clear();
    this.trackMarks.clear();
    this.floatingTexts.clear();
    this.beams.clear();
    this.dashGhosts.clear();
  }

  private beginWave(waveNum: number, showInitialBanner = false): void {
    this.wave = waveNum;
    if (this.gameMode === 'snowy_gift') {
      this.spawnQueue = [];
      this.wavePlan = {
        wave: 1,
        isBossWave: true,
        totalEnemies: 1,
        hpMultiplier: 1,
        speedMultiplier: 1,
        spawnInterval: 0.45,
        maxConcurrent: 1,
        entries: [{ type: 'snowy_gift_boss', count: 1 }],
      };
      this.spawnEnemy('snowy_gift_boss');
      this.spawnTimer = 0.5;
      this.waveBannerTimer = 2.4;
      this.waveBannerKind = 'boss';
      this.waveBannerText = 'SNOWY GIFT BOSHLANDI!';
      this.waveBannerSubtext = '5,000,000 HP Qutini yorib, ulkan sovg‘a yuting!';
      return;
    }

    const isEvent = this.gameMode === 'event';
    this.wavePlan = isEvent
      ? generateEventWavePlan(waveNum)
      : generateWavePlan(waveNum, this.winterTheme);
    this.spawnQueue = [];
    for (const entry of this.wavePlan.entries) {
      for (let i = 0; i < entry.count; i++) {
        this.spawnQueue.push(entry.type);
      }
    }
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      if (this.spawnQueue[i] === 'boss' || this.spawnQueue[i] === 'santa_boss') continue;
      const j = Math.floor(Math.random() * (i + 1));
      if (this.spawnQueue[j] === 'boss' || this.spawnQueue[j] === 'santa_boss') continue;
      const tmp = this.spawnQueue[i];
      this.spawnQueue[i] = this.spawnQueue[j];
      this.spawnQueue[j] = tmp;
    }

    this.spawnTimer = 0.35;
    if (isEvent) {
      this.waveBannerTimer = 2.0;
      this.waveBannerKind = this.wavePlan.isBossWave ? 'boss' : 'start';
      this.waveBannerText =
        waveNum === 3
          ? 'QORBOBO BOSS MAYDONDA!'
          : `QISHKI EVENT · ${waveNum}/${EVENT_TOTAL_WAVES}-BOSQICH`;
      this.waveBannerSubtext =
        waveNum === 3
          ? "Sovg'a Qutisi va Katta TON Jackpot uchun kurashing!"
          : "RP berilmaydi · Faqat TON va Sovg'a Qutisi yig'ing!";
    } else if (showInitialBanner) {
      this.waveBannerTimer = 1.8;
      this.waveBannerKind = this.wavePlan.isBossWave ? 'boss' : 'start';
      this.waveBannerText = `${waveNum}-TO'LQIN BOSHLANDI!`;
      this.waveBannerSubtext = this.wavePlan.isBossWave ? 'KIBER-BOSS MAYDONDA!' : null;
    } else if (this.wavePlan.isBossWave) {
      this.waveBannerTimer = 1.9;
      this.waveBannerKind = 'boss';
      this.waveBannerText = `${waveNum}-TO'LQIN · KIBER-BOSS!`;
      this.waveBannerSubtext = 'Barcha kuchlarni ishga soling!';
    }

    this.runScore = computeRunScore({
      wave: waveNum,
      kills: this.kills,
      runTonEarned: this.runTonEarned,
    });
    const waveRecordEval = evaluateNewPersonalRecord({
      gameMode: this.gameMode,
      wave: waveNum,
      prevBestWave: this.bestWave,
      runScore: this.runScore,
      prevBestScore: this.bestScore,
      scoreAlertedThisRun: true,
    });
    if (waveRecordEval.shouldPersistImmediate || waveRecordEval.nextBestWave > this.bestWave) {
      this.bestWave = waveRecordEval.nextBestWave;
      this.bestScore = Math.max(this.bestScore, waveRecordEval.nextBestScore);
      if (waveRecordEval.banner) {
        this.newRecordBanner = waveRecordEval.banner;
        this.newRecordBannerTimer = 2.8;
        this.sound.playWaveClear();
      }
      const saved = this.persistProgress();
      void firebaseService.writeProgressImmediate(saved);
    }
  }

  public setPaused(paused: boolean): void {
    if (paused && this.gameState === 'playing') {
      this.clearInputs();
      this.setState('paused');
    } else if (!paused && this.gameState === 'paused') {
      this.clearInputs();
      this.setState('playing');
    }
  }

  public returnToTitle(): void {
    this.cleanupCoop();
    this.cleanupDuel();
    this.cleanupSnowyGiftRoom();
    this.clearInputs();
    this.clearAllPools();
    this.clearGoldenTrail();
    this.snowyGiftPendingDamage = 0;
    this.snowyGiftFinished = false;
    this.gameMode = 'arena';
    this.waveTransitionTimer = 0;
    this.waveBannerTimer = 0;
    this.waveBannerText = null;
    this.waveBannerSubtext = null;
    this.rankUpBanner = null;
    this.rankUpBannerTimer = 0;
    this.cyberEntryTimer = 0;
    this.newRecordBanner = null;
    this.newRecordBannerTimer = 0;
    this.runScore = 0;
    this.scoreRecordAlertedThisRun = false;
    this.setState('title');
    this.emitHud();
  }

  public toggleAutoAim(): boolean {
    this.autoAim = !this.autoAim;
    this.emitHud();
    return this.autoAim;
  }

  public toggleMute(): boolean {
    const muted = this.sound.toggleMute();
    this.emitHud();
    return muted;
  }

  public setMuted(muted: boolean): boolean {
    this.sound.setMuted(muted);
    this.emitHud();
    return this.sound.isMuted();
  }

  public toggleBgm(): boolean {
    const enabled = this.sound.toggleBgm();
    this.emitHud();
    return enabled;
  }

  public setVirtualMove(dx: number, dy: number): void {
    this.virtualMoveX = dx;
    this.virtualMoveY = dy;
  }

  public triggerDash(): void {
    if (this.gameState === 'playing') {
      this.dashBufferTimer = 0.14;
    }
  }

  public triggerNova(): void {
    if (this.gameState !== 'playing') return;
    if (this.stats.novaCharges <= 0) return;

    this.stats = { ...this.stats, novaCharges: this.stats.novaCharges - 1 };
    this.sound.playNova();
    this.trauma = Math.min(1, this.trauma + 0.65);
    this.hitstopTimer = 0.055;

    const ring = this.particles.acquire();
    ring.x = this.px;
    ring.y = this.py;
    ring.z = 12;
    ring.vx = 0;
    ring.vy = 0;
    ring.vz = 0;
    ring.life = 0.42;
    ring.maxLife = 0.42;
    ring.size = this.stats.novaRadius;
    ring.color = '#c084fc';
    ring.drag = 1;
    ring.kind = 'ring';
    ring.angle = 0;
    ring.vAngle = 0;

    this.spawnBurst(this.px, this.py, '#c084fc', 26, 480);
    this.spawnBurst(this.px, this.py, '#ffd500', 14, 340);

    const rSq = this.stats.novaRadius * this.stats.novaRadius;
    for (const eb of this.enemyBullets.items) {
      if (!eb.active) continue;
      const dx = eb.x - this.px;
      const dy = eb.y - this.py;
      if (dx * dx + dy * dy <= rSq) {
        eb.active = false;
        this.spawnBurst(eb.x, eb.y, '#ff2a85', 3, 140);
      }
    }

    for (const en of this.enemies.items) {
      if (!en.active || en.aiState === 'dying') continue;
      const dx = en.x - this.px;
      const dy = en.y - this.py;
      const distSq = dx * dx + dy * dy;
      if (distSq <= rSq) {
        const dist = Math.max(1, Math.sqrt(distSq));
        en.vx += (dx / dist) * 520;
        en.vy += (dy / dist) * 520;
        this.damageEnemy(en, this.stats.novaDamage, true);
      }
    }

    if (
      this.gameMode === 'duel' &&
      this.remotePlayer.active &&
      !this.duelRemoteDead &&
      this.duelId
    ) {
      const dx = this.remotePlayer.x - this.px;
      const dy = this.remotePlayer.y - this.py;
      if (dx * dx + dy * dy <= rSq) {
        const pvpNovaDmg = Math.max(14, Math.round(this.stats.novaDamage * 0.35));
        firebaseService.pushDuelHit(this.duelId, this.remotePlayer.uid, pvpNovaDmg);
        this.spawnBurst(this.remotePlayer.x, this.remotePlayer.y, '#c084fc', 12, 240);
      }
    }

    this.emitHud();
  }

  public triggerVehicleAbility(): void {
    if (this.gameState !== 'playing' || this.localDowned) return;
    const vid = this.stats.equippedVehicle;
    if (vid !== 'bentley_gt_speed' && vid !== 'bentley_bentayga_v8') return;
    if (this.vehicleAbilityCooldownTimer > 0) return;

    this.vehicleAbilityCooldownTimer = this.VEHICLE_ABILITY_COOLDOWN;
    this.vehicleAbilityActiveTimer = this.VEHICLE_ABILITY_DURATION;

    const vDef = VEHICLE_CLASSES[vid];
    const lvl = Math.max(1, this.stats.vehicleLevel);
    const shockRadius = vid === 'bentley_bentayga_v8' ? 275 : 235;
    const shockDmg = (vid === 'bentley_bentayga_v8' ? 115 : 95) + lvl * 45;
    const shieldGain = (vid === 'bentley_bentayga_v8' ? 50 : 38) + lvl * 18;

    this.stats = {
      ...this.stats,
      shield: Math.min(this.stats.maxShield, this.stats.shield + shieldGain),
      hp: Math.min(this.stats.maxHp, this.stats.hp + Math.round(this.stats.maxHp * 0.12)),
    };
    this.invulnTimer = Math.max(this.invulnTimer, 0.75);

    this.sound.playVehicleAbility();
    this.trauma = Math.min(1, this.trauma + 0.55);

    const ring = this.particles.acquire();
    ring.x = this.px;
    ring.y = this.py;
    ring.z = 14;
    ring.vx = 0;
    ring.vy = 0;
    ring.vz = 0;
    ring.life = 0.45;
    ring.maxLife = 0.45;
    ring.size = shockRadius;
    ring.color = vDef.accentColor;
    ring.drag = 1;
    ring.kind = 'ring';
    ring.angle = 0;
    ring.vAngle = 0;

    this.spawnBurst(this.px, this.py, vDef.accentColor, 24, 440);
    this.spawnBurst(this.px, this.py, vDef.trailSecondaryColor, 14, 320);

    const ft = this.floatingTexts.acquire();
    ft.x = this.px;
    ft.y = this.py - 36;
    ft.vy = -52;
    ft.text = vDef.abilityName || 'MAXSUS QOBILIYAT';
    ft.color = vDef.accentColor;
    ft.life = 1.25;
    ft.maxLife = 1.25;
    ft.scale = 1.15;

    const rSq = shockRadius * shockRadius;
    for (const eb of this.enemyBullets.items) {
      if (!eb.active) continue;
      const dx = eb.x - this.px;
      const dy = eb.y - this.py;
      if (dx * dx + dy * dy <= rSq) {
        eb.active = false;
        this.spawnBurst(eb.x, eb.y, vDef.accentColor, 3, 130);
      }
    }

    for (const en of this.enemies.items) {
      if (!en.active || en.aiState === 'dying') continue;
      const dx = en.x - this.px;
      const dy = en.y - this.py;
      const distSq = dx * dx + dy * dy;
      if (distSq <= rSq) {
        const dist = Math.max(1, Math.sqrt(distSq));
        en.vx += (dx / dist) * 580;
        en.vy += (dy / dist) * 580;
        this.damageEnemy(en, shockDmg, true);
      }
    }

    if (
      this.gameMode === 'duel' &&
      this.remotePlayer.active &&
      !this.duelRemoteDead &&
      this.duelId
    ) {
      const dx = this.remotePlayer.x - this.px;
      const dy = this.remotePlayer.y - this.py;
      if (dx * dx + dy * dy <= rSq) {
        const pvpShockDmg = Math.max(12, Math.round(shockDmg * 0.25));
        firebaseService.pushDuelHit(this.duelId, this.remotePlayer.uid, pvpShockDmg);
        this.spawnBurst(this.remotePlayer.x, this.remotePlayer.y, vDef.accentColor, 10, 220);
      }
    }

    this.emitHud();
  }

  private setState(next: GameState): void {
    this.gameState = next;
    this.needsStaticRender = true;
    document.body.dataset.state = next;
    this.callbacks.onStateChange(next);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    if (this.graphicsMode === '2d') {
      return {
        x: this.camX - this.width / 2 + sx,
        y: this.camY - this.height / 2 + sy,
      };
    }

    const dx = sx - this.width * 0.5;
    const dy = sy - this.height * 0.5;
    const ry = (dy * CAM_DIST_3D) / Math.max(120, Y_TILT_3D * CAM_DIST_3D + DEPTH_SLOPE_3D * dy);
    const depth = Math.max(280, CAM_DIST_3D - ry * DEPTH_SLOPE_3D);
    const scale = CAM_DIST_3D / depth;
    const rx = dx / scale;
    return {
      x: this.camX + rx,
      y: this.camY + ry,
    };
  }

  private projectPoint(wx: number, wy: number, wz: number, out: ProjPoint): ProjPoint {
    if (this.graphicsMode === '2d') {
      out.x = this.width * 0.5 + this.shakeX + (wx - this.camX);
      out.y = this.height * 0.5 + this.shakeY + (wy - this.camY);
      out.s = 1;
      return out;
    }
    const rx = wx - this.camX;
    const ry = wy - this.camY;
    const depth = Math.max(280, CAM_DIST_3D - ry * DEPTH_SLOPE_3D);
    const scale = CAM_DIST_3D / depth;
    out.x = this.width * 0.5 + this.shakeX + rx * scale;
    out.y = this.height * 0.5 + this.shakeY + (ry * Y_TILT_3D - wz * Z_LIFT_3D) * scale;
    out.s = scale;
    return out;
  }

  private update(dt: number): void {
    this.ambientTime += dt;

    if (this.gameState === 'title') {
      this.camX = ARENA_WIDTH / 2 + Math.sin(this.ambientTime * 0.28) * 160;
      this.camY = ARENA_HEIGHT / 2 + Math.cos(this.ambientTime * 0.21) * 110;
      this.partnerOrbitPhase += dt * 1.8;
      if (this.shouldRenderSnow()) {
        this.updateSnowflakes(dt);
      }
      this.titleSparkTimer += dt;
      if (this.titleSparkTimer >= 0.125) {
        this.titleSparkTimer = Math.min(0.125, this.titleSparkTimer - 0.125);
        const p = this.particles.acquire();
        p.x = this.camX + (Math.random() - 0.5) * this.width;
        p.y = this.camY + (Math.random() - 0.5) * this.height;
        p.z = 8 + Math.random() * 48;
        p.vx = (Math.random() - 0.5) * 30;
        p.vy = -20 - Math.random() * 35;
        p.vz = 14 + Math.random() * 18;
        p.life = 1.4;
        p.maxLife = 1.4;
        p.size = 2 + Math.random() * 2;
        p.color = this.winterTheme
          ? Math.random() > 0.45
            ? '#a5f3fc'
            : '#ffd500'
          : Math.random() > 0.5
          ? '#00f5ff'
          : '#ff2a85';
        p.drag = 0.99;
        p.kind = 'spark';
        p.angle = 0;
        p.vAngle = 0;
      }
      this.updateVisualPools(dt);
      return;
    }

    if (this.gameState !== 'playing') {
      return;
    }

    if (this.shouldRenderSnow()) {
      this.updateSnowflakes(dt);
    }

    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.playerHitFlash = Math.max(0, this.playerHitFlash - dt);
    this.ghostHp = dampExp(this.ghostHp, this.stats.hp, 4.5, dt);
    this.squashX = dampExp(this.squashX, 1, 14, dt);
    this.squashY = dampExp(this.squashY, 1, 14, dt);
    this.recoilOffset = dampExp(this.recoilOffset, 0, 16, dt);

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
      if (this.waveBannerTimer <= 0 && this.waveTransitionTimer <= 0) {
        this.waveBannerText = null;
        this.waveBannerSubtext = null;
      }
    }

    if (this.cyberEntryTimer > 0) {
      const entryStep = computeCyberEntryStep(this.cyberEntryTimer, this.CYBER_ENTRY_DURATION, dt);
      this.cyberEntryTimer = entryStep.nextTimer;
      if (!entryStep.active) {
        this.emitHud();
      }
    }

    if (this.newRecordBannerTimer > 0) {
      this.newRecordBannerTimer = Math.max(0, this.newRecordBannerTimer - dt);
      if (this.newRecordBannerTimer <= 0) {
        this.newRecordBanner = null;
        this.emitHud();
      }
    }

    if (this.rankUpBannerTimer > 0) {
      this.rankUpBannerTimer = Math.max(0, this.rankUpBannerTimer - dt);
      if (this.rankUpBannerTimer <= 0) {
        this.rankUpBanner = null;
        this.emitHud();
      }
    }

    this.updateVisualPools(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    const comboNext = tickComboTimer(this.comboKills, this.comboTimer, dt);
    this.comboKills = comboNext.comboKills;
    this.combo = comboNext.combo;
    this.comboTimer = comboNext.timer;

    this.updatePlayer(dt);
    this.updateVehicleTrail(dt);
    this.updateGoldenTrail(dt);
    if (this.gameMode === 'duel') {
      this.updateDuelRuntime(dt);
      this.updatePlayerBullets(dt);
      const lookAheadX = Math.cos(this.pAngle) * 55;
      const lookAheadY = Math.sin(this.pAngle) * 55;
      const marginX = this.graphicsMode === '3d' ? Math.min(ARENA_WIDTH * 0.35, this.width * 0.35) : this.width / 2;
      const marginY = this.graphicsMode === '3d' ? Math.min(ARENA_HEIGHT * 0.35, this.height * 0.35) : this.height / 2;
      const minCamX = Math.min(ARENA_WIDTH / 2, marginX);
      const maxCamX = Math.max(ARENA_WIDTH / 2, ARENA_WIDTH - marginX);
      const minCamY = Math.min(ARENA_HEIGHT / 2, marginY);
      const maxCamY = Math.max(ARENA_HEIGHT / 2, ARENA_HEIGHT - marginY);
      const targetCamX = Math.max(minCamX, Math.min(maxCamX, this.px + lookAheadX));
      const targetCamY = Math.max(minCamY, Math.min(maxCamY, this.py + lookAheadY));
      this.camX = dampExp(this.camX, targetCamX, 8.5, dt);
      this.camY = dampExp(this.camY, targetCamY, 8.5, dt);
      this.hudSyncTimer += dt;
      if (this.hudSyncTimer >= 0.08) {
        this.hudSyncTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.gameMode === 'coop') {
      this.updateCoopRuntime(dt);
    }
    this.updateSpawner(dt);
    this.updateEnemies(dt);
    this.updatePlayerBullets(dt);
    this.updateEnemyBullets(dt);
    this.updateCoins(dt);

    this.runScore = computeRunScore({
      wave: this.wave,
      kills: this.kills,
      runTonEarned: this.runTonEarned,
    });
    const liveRecordEval = evaluateNewPersonalRecord({
      gameMode: this.gameMode,
      wave: this.wave,
      prevBestWave: this.bestWave,
      runScore: this.runScore,
      prevBestScore: this.bestScore,
      scoreAlertedThisRun: this.scoreRecordAlertedThisRun,
    });
    if (liveRecordEval.newScoreRecord && liveRecordEval.banner) {
      this.scoreRecordAlertedThisRun = true;
      this.bestScore = liveRecordEval.nextBestScore;
      this.newRecordBanner = liveRecordEval.banner;
      this.newRecordBannerTimer = 2.6;
      this.sound.playWaveClear();
      const saved = this.persistProgress();
      void firebaseService.writeProgressImmediate(saved);
      this.emitHud();
    } else if (liveRecordEval.nextBestScore > this.bestScore) {
      this.bestScore = liveRecordEval.nextBestScore;
    }

    // Smooth camera follow clamped strictly inside arena bounds
    const lookAheadX = Math.cos(this.pAngle) * 55;
    const lookAheadY = Math.sin(this.pAngle) * 55;
    const marginX = this.graphicsMode === '3d' ? Math.min(ARENA_WIDTH * 0.35, this.width * 0.35) : this.width / 2;
    const marginY = this.graphicsMode === '3d' ? Math.min(ARENA_HEIGHT * 0.35, this.height * 0.35) : this.height / 2;
    const minCamX = Math.min(ARENA_WIDTH / 2, marginX);
    const maxCamX = Math.max(ARENA_WIDTH / 2, ARENA_WIDTH - marginX);
    const minCamY = Math.min(ARENA_HEIGHT / 2, marginY);
    const maxCamY = Math.max(ARENA_HEIGHT / 2, ARENA_HEIGHT - marginY);
    const targetCamX = Math.max(minCamX, Math.min(maxCamX, this.px + lookAheadX));
    const targetCamY = Math.max(minCamY, Math.min(maxCamY, this.py + lookAheadY));
    this.camX = dampExp(this.camX, targetCamX, 8.5, dt);
    this.camY = dampExp(this.camY, targetCamY, 8.5, dt);

    if (this.gameMode === 'snowy_gift') {
      this.updateSnowyGiftMultiplayerRuntime(dt);
      this.snowyGiftSyncTimer += dt;
      if (this.snowyGiftSyncTimer >= 0.35) {
        this.snowyGiftSyncTimer = 0;
        if (this.snowyGiftPendingDamage > 0 && !this.snowyGiftFinished) {
          void this.flushSnowyGiftDamage();
        }
      }
      this.hudSyncTimer += dt;
      if (this.hudSyncTimer >= 0.08) {
        this.hudSyncTimer = 0;
        this.emitHud();
      }
      return;
    }

    // Seamless wave transition (Host runs authoritative wave progression in Co-op)
    const canAdvanceWave = this.gameMode !== 'coop' || this.coopIsHost;
    if (!canAdvanceWave) {
      this.hudSyncTimer += dt;
      if (this.hudSyncTimer >= 0.08) {
        this.hudSyncTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.waveTransitionTimer > 0) {
      this.waveTransitionTimer = Math.max(0, this.waveTransitionTimer - dt);
      if (this.waveTransitionTimer <= 0) {
        this.waveBannerText = null;
        this.waveBannerSubtext = null;
        this.waveBannerTimer = 0;
        this.beginWave(this.wave + 1, false);
        this.emitHud();
      }
    } else {
      const aliveEnemies = this.countAliveEnemies();
      if (this.spawnQueue.length === 0 && aliveEnemies === 0) {
        for (const coin of this.coins.items) {
          if (coin.active) coin.magnetized = true;
        }
        for (const box of this.giftBoxes.items) {
          if (box.active) box.magnetized = true;
        }

        const isEvent = this.gameMode === 'event';
        const baseClearBonus = isEvent ? 120 + this.wave * 80 : 10 + this.wave * 3;
        const clearBonus = applyCompanionCoinBonus(baseClearBonus, this.companions.equipped);
        this.tonBalance += clearBonus;
        this.runTonEarned += clearBonus;
        this.totalTonLifetime += clearBonus;

        if (!isEvent && this.wave % 5 === 0) {
          this.bossClearedThisRun = true;
          this.realWins += 1;
        }

        let rpGain = 0;
        if (!isEvent) {
          if (this.rankPointsBeforeRun >= 3700 || this.rankPoints >= 3700) {
            if (this.wave % 5 === 0) {
              rpGain = computeHardcoreMatchRpDelta({
                currentRp: this.rankPoints,
                won: true,
                baseGain: 10 + Math.min(5, Math.floor(this.wave / 5)),
              });
            }
          } else {
            rpGain = computeWaveClearRp(this.wave, this.gameMode);
          }
          if (rpGain > 0) {
            rpGain = applyCompanionRpBonus(rpGain, this.companions.equipped);
          }
        }
        if (rpGain > 0) {
          const prevRp = this.rankPoints;
          this.rankPoints = applySignedRpDelta(prevRp, rpGain);
          this.runRpEarned += rpGain;
          this.checkRankUpProgress(prevRp);
        }

        // Event victory after clearing Wave 3
        if (isEvent && this.wave >= EVENT_TOTAL_WAVES) {
          this.finishEventRun(true);
          return;
        }

        const regen = applyWaveClearRegen(this.stats, this.wave);
        this.stats = regen.stats;
        this.ghostHp = Math.max(this.ghostHp, this.stats.hp);
        const saved = this.persistProgress();
        if (!isEvent && this.wave % 5 === 0) {
          void firebaseService.writeProgressImmediate(saved);
        }
        this.sound.playWaveClear();

        // Healing / wave-clear energy ring & floating cue
        const ring = this.particles.acquire();
        ring.x = this.px;
        ring.y = this.py;
        ring.z = 14;
        ring.vx = 0;
        ring.vy = 0;
        ring.vz = 0;
        ring.life = 0.55;
        ring.maxLife = 0.55;
        ring.size = 150;
        ring.color = '#39ff14';
        ring.drag = 1;
        ring.kind = 'ring';
        ring.angle = 0;
        ring.vAngle = 0;

        if (regen.hpRestored > 0 || regen.shieldRestored > 0) {
          const ft = this.floatingTexts.acquire();
          ft.x = this.px;
          ft.y = this.py - 28;
          ft.z = 42;
          ft.vy = -38;
          ft.text = `+${regen.hpRestored} JON · +${regen.shieldRestored} QALQON`;
          ft.color = '#39ff14';
          ft.life = 1.25;
          ft.maxLife = 1.25;
          ft.scale = 1.05;
        }

        const nextWave = this.wave + 1;
        this.waveTransitionTimer = WAVE_TRANSITION_SECONDS;
        this.waveBannerTimer = WAVE_TRANSITION_SECONDS;
        this.waveBannerKind = 'transition';
        if (isEvent) {
          this.waveBannerText = `${this.wave}-BOSQICH YAKUNLANDI! ${nextWave}-BOSQICHGA O'TILDI...`;
          this.waveBannerSubtext =
            nextWave === EVENT_TOTAL_WAVES
              ? `DIQQAT: QORBOBO BOSS YAQINLASHMOQDA! · +${clearBonus} TON`
              : `+${clearBonus} TON · Sovg'a Qutilarini yig'ing!`;
        } else {
          this.waveBannerText = `${this.wave}-TO'LQIN YAKUNLANDI! ${nextWave}-TO'LQINGA O'TILDI...`;
          const rpPart = rpGain > 0 ? ` · +${rpGain} RP` : '';
          this.waveBannerSubtext =
            nextWave % 5 === 0
              ? `DIQQAT: ${this.winterTheme ? 'QORBOBO BOSS' : 'KIBER-BOSS'} YAQINLASHMOQDA! · +${clearBonus} TON${rpPart}`
              : `+${clearBonus} TON${rpPart} · +${regen.hpRestored} Jon · +${regen.shieldRestored} Qalqon`;
        }

        this.callbacks.onStatsChange(this.stats, this.tonBalance);
        this.emitHud();
      }
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateCoopRuntime(dt: number): void {
    const nowPerfMs = performance.now();
    // Smoothly interpolate all active remote teammates (up to 4 allies) with bounded prediction
    for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
      const rp = this.coopRemoteActiveList[i];
      const prevX = rp.x;
      const prevY = rp.y;
      const sincePacket = (nowPerfMs - rp.lastSnapshotMs) / 1000;
      if (sincePacket < 0.11) {
        rp.targetX = Math.max(36, Math.min(ARENA_WIDTH - 36, rp.targetX + rp.vx * dt));
        rp.targetY = Math.max(36, Math.min(ARENA_HEIGHT - 36, rp.targetY + rp.vy * dt));
      } else {
        rp.vx = decayPerFrame60(rp.vx, 0.78, dt);
        rp.vy = decayPerFrame60(rp.vy, 0.78, dt);
      }

      rp.x = dampExp(rp.x, rp.targetX, 18, dt);
      rp.y = dampExp(rp.y, rp.targetY, 18, dt);
      rp.angle = dampAngleExp(rp.angle, rp.targetAngle, 20, dt);
      rp.hullAngle = dampAngleExp(rp.hullAngle, rp.targetHullAngle, 20, dt);

      this.tickRemoteVehicleTrail(dt, prevX, prevY, rp);
    }

    const anyAliveRemote = this.coopRemoteActiveList.some((a) => !a.downed);

    // Revive logic when local player is downed
    if (this.localDowned) {
      this.localDownedTimer -= dt;
      let anyAliveNearby = false;
      for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
        const a = this.coopRemoteActiveList[i];
        if (!a.downed && Math.hypot(a.x - this.px, a.y - this.py) <= 115) {
          anyAliveNearby = true;
          break;
        }
      }
      if (anyAliveNearby) {
        this.localReviveProgress = Math.min(1, this.localReviveProgress + dt / 2.0);
        if (this.localReviveProgress >= 1) {
          this.completeLocalRevive();
        }
      } else {
        this.localReviveProgress = Math.max(0, this.localReviveProgress - dt * 0.35);
      }

      if (this.localDownedTimer <= 0 || (this.coopRemoteActiveList.length > 0 && !anyAliveRemote)) {
        this.localDowned = false;
        this.handleGameOver();
        return;
      }
    } else {
      // Assist reviving nearest downed teammate within 115px
      let closestDowned: CoopRemoteActor | null = null;
      let bestDist = 115;
      for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
        const a = this.coopRemoteActiveList[i];
        if (!a.downed) {
          a.assistReviveProgress = 0;
          continue;
        }
        const d = Math.hypot(a.x - this.px, a.y - this.py);
        if (d <= bestDist) {
          bestDist = d;
          closestDowned = a;
        }
      }

      for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
        const a = this.coopRemoteActiveList[i];
        if (!a.downed) continue;
        if (a === closestDowned) {
          a.assistReviveProgress = Math.min(1, a.assistReviveProgress + dt / 2.0);
          if (a.assistReviveProgress >= 1) {
            a.assistReviveProgress = 0;
            if (this.coopIsHost) {
              this.coopReviveTargetUid = a.uid;
              this.coopReviveCompleteSeq++;
            }
            this.spawnBurst(a.x, a.y, '#39ff14', 16, 260);
          }
        } else {
          a.assistReviveProgress = Math.max(0, a.assistReviveProgress - dt * 0.4);
        }
      }
      this.coopAssistReviveProgress = closestDowned ? closestDowned.assistReviveProgress : 0;
    }

    // ~18Hz (55ms) player state broadcast
    this.coopPlayerSyncTimer += dt;
    if (this.coopPlayerSyncTimer >= 0.055) {
      this.coopPlayerSyncTimer = 0;
      this.pushLocalCoopPlayerState();
    }

    // ~18Hz (55ms) Host authoritative enemy & wave broadcast
    if (this.coopIsHost) {
      this.coopWorldSyncTimer += dt;
      if (this.coopWorldSyncTimer >= 0.055) {
        this.coopWorldSyncTimer = 0;
        this.pushCoopHostWorldState();
      }
    }
  }

  private updatePlayer(dt: number): void {
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
    this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
    this.vehicleAbilityCooldownTimer = Math.max(0, this.vehicleAbilityCooldownTimer - dt);
    this.vehicleAbilityActiveTimer = Math.max(0, this.vehicleAbilityActiveTimer - dt);
    this.fireTimer = Math.max(0, this.fireTimer - dt);

    if (!this.localDowned && this.stats.hp > 0) {
      const compId = this.stats.equippedCompanion ?? this.companions.equipped;
      const compBuffs = getCompanionBuffs(compId);

      // Spark Drone (+2% HP/s) & Cyber Falcon (+1.5% HP/s) passive auto-regeneration
      if (compBuffs.hpRegenPctPerSec > 0 && this.stats.hp < this.stats.maxHp) {
        const regen = applyCompanionHpRegen(
          this.stats.hp,
          this.stats.maxHp,
          compBuffs.hpRegenPctPerSec,
          dt
        );
        if (regen.healed > 0) {
          this.stats.hp = regen.hp;
          this.ghostHp = Math.max(this.ghostHp, this.stats.hp);
          this.companionRegenPulseTimer += dt;
          if (this.companionRegenPulseTimer >= 1.15) {
            this.companionRegenPulseTimer = 0;
            const pulseRing = this.particles.acquire();
            pulseRing.x = this.px;
            pulseRing.y = this.py;
            pulseRing.z = 12;
            pulseRing.vx = 0;
            pulseRing.vy = 0;
            pulseRing.vz = 0;
            pulseRing.life = 0.55;
            pulseRing.maxLife = 0.55;
            pulseRing.size = 54;
            pulseRing.color = compId === 'cyber_falcon' ? '#FFE600' : '#39ff14';
            pulseRing.drag = 1;
            pulseRing.kind = 'ring';
            pulseRing.angle = 0;
            pulseRing.vAngle = 0;
            this.spawnBurst(
              this.px,
              this.py,
              compId === 'cyber_falcon' ? '#FFE600' : '#00f5ff',
              3,
              75
            );
          }
        }
      } else {
        this.companionRegenPulseTimer = 0;
      }

      // Plasma Wolf (Epik): Auto-rechargeable 50 Energy Shield after 12 seconds
      if (
        (this.stats.companionShieldMax ?? 0) > 0 &&
        (this.stats.companionShield ?? 0) < (this.stats.companionShieldMax ?? 0)
      ) {
        const recharge = stepPlasmaWolfShieldRecharge(
          this.stats.companionShield ?? 0,
          this.stats.companionShieldMax ?? 0,
          this.companionShieldCooldown,
          dt
        );
        this.stats.companionShield = recharge.shield;
        this.companionShieldCooldown = recharge.cooldown;
        if (recharge.rechargedJustNow) {
          const ring = this.particles.acquire();
          ring.x = this.px;
          ring.y = this.py;
          ring.z = 14;
          ring.vx = 0;
          ring.vy = 0;
          ring.vz = 0;
          ring.life = 0.55;
          ring.maxLife = 0.55;
          ring.size = 66;
          ring.color = '#c084fc';
          ring.drag = 1;
          ring.kind = 'ring';
          ring.angle = 0;
          ring.vAngle = 0;
          this.spawnBurst(this.px, this.py, '#c084fc', 12, 200);
          const ft = this.floatingTexts.acquire();
          ft.x = this.px;
          ft.y = this.py - 28;
          ft.z = 42;
          ft.vy = -44;
          ft.text = 'PLAZMA QALQON ZARYADLANDI!';
          ft.color = '#c084fc';
          ft.life = 1.15;
          ft.maxLife = 1.15;
          ft.scale = 1.02;
          this.emitHud();
        }
      }
    }

    if (this.localDowned) {
      this.pvx *= Math.pow(0.05, dt);
      this.pvy *= Math.pow(0.05, dt);
      this.px = Math.max(40, Math.min(ARENA_WIDTH - 40, this.px + this.pvx * dt));
      this.py = Math.max(40, Math.min(ARENA_HEIGHT - 40, this.py + this.pvy * dt));
      if (this.gameMode === 'duel') {
        const colRadius = this.stats.classId === 'tank' ? 28 : 20;
        const resolved = resolveCircleVsObstacles(
          this.px,
          this.py,
          this.pvx,
          this.pvy,
          colRadius,
          DUEL_COVER_OBSTACLES
        );
        this.px = Math.max(40, Math.min(ARENA_WIDTH - 40, resolved.x));
        this.py = Math.max(40, Math.min(ARENA_HEIGHT - 40, resolved.y));
        this.pvx = resolved.vx;
        this.pvy = resolved.vy;
      }
      const downedWheel = computeWheelKinematicsStep({
        vx: this.pvx,
        vy: this.pvy,
        hullAngle: this.tankHullAngle,
        prevHullAngle: this.playerPrevHullAngle,
        dt,
        currentSpinAngle: this.playerWheelSpin,
        currentSteerAngle: this.playerWheelSteer,
        currentDriftIntensity: this.playerWheelDrift,
        boosting: false,
      });
      this.playerWheelSpin = downedWheel.spinAngle;
      this.playerWheelSteer = downedWheel.steerAngle;
      this.playerWheelDrift = downedWheel.driftIntensity;
      this.playerPrevHullAngle = this.tankHullAngle;
      return;
    }

    let mx = this.virtualMoveX;
    let my = this.virtualMoveY;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) my -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) my += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) mx -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) mx += 1;

    const mLen = Math.hypot(mx, my);
    if (mLen > 1) {
      mx /= mLen;
      my /= mLen;
    }

    const activeSpeedMult = this.vehicleAbilityActiveTimer > 0 ? 1.45 : 1;

    if (this.dashBufferTimer > 0 && this.dashCooldownTimer <= 0 && this.dashTimer <= 0) {
      this.dashBufferTimer = 0;
      this.dashTimer = 0.16;
      this.dashCooldownTimer = this.stats.dashCooldown;
      this.invulnTimer = Math.max(this.invulnTimer, 0.22);
      if (mLen > 0.1) {
        this.dashDirX = mx;
        this.dashDirY = my;
      } else {
        this.dashDirX = Math.cos(this.pAngle);
        this.dashDirY = Math.sin(this.pAngle);
      }
      this.squashX = 1.32;
      this.squashY = 0.72;
      this.sound.playDash();
      this.spawnBurst(this.px, this.py, FIGHTER_CLASSES[this.stats.classId].color, 10, 220);
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = this.stats.speed * activeSpeedMult * 3.15;
      this.pvx = this.dashDirX * dashSpeed;
      this.pvy = this.dashDirY * dashSpeed;

      this.dashGhostTimer += dt;
      if (this.dashGhostTimer >= 0.022) {
        this.dashGhostTimer -= 0.022;
        const g = this.dashGhosts.acquire();
        g.x = this.px;
        g.y = this.py;
        g.angle = this.stats.classId === 'tank' ? this.tankHullAngle : this.pAngle;
        g.classId = this.stats.classId;
        g.color = FIGHTER_CLASSES[this.stats.classId].color;
        g.life = 0.22;
        g.maxLife = 0.22;
      }
    } else {
      this.dashGhostTimer = 0.022;
      const targetVx = mx * this.stats.speed * activeSpeedMult;
      const targetVy = my * this.stats.speed * activeSpeedMult;
      this.pvx = dampExp(this.pvx, targetVx, 16, dt);
      this.pvy = dampExp(this.pvy, targetVy, 16, dt);
    }

    const prevPx = this.px;
    const prevPy = this.py;
    const pad = this.stats.classId === 'tank' ? 42 : 36;
    this.px = Math.max(pad, Math.min(ARENA_WIDTH - pad, this.px + this.pvx * dt));
    this.py = Math.max(pad, Math.min(ARENA_HEIGHT - pad, this.py + this.pvy * dt));
    if (this.gameMode === 'duel') {
      const colRadius = this.stats.classId === 'tank' ? 28 : 20;
      const resolved = resolveCircleVsObstacles(
        this.px,
        this.py,
        this.pvx,
        this.pvy,
        colRadius,
        DUEL_COVER_OBSTACLES
      );
      this.px = Math.max(pad, Math.min(ARENA_WIDTH - pad, resolved.x));
      this.py = Math.max(pad, Math.min(ARENA_HEIGHT - pad, resolved.y));
      this.pvx = resolved.vx;
      this.pvy = resolved.vy;
    }

    if (this.stats.classId === 'tank' || this.stats.equippedVehicle) {
      const movedDist = Math.hypot(this.px - prevPx, this.py - prevPy);
      if (mLen > 0.08 || this.dashTimer > 0) {
        const desiredHull = this.dashTimer > 0
          ? Math.atan2(this.dashDirY, this.dashDirX)
          : Math.atan2(my, mx);
        const diff = normalizeAngleDelta(desiredHull - this.tankHullAngle);
        this.tankHullAngle += Math.max(-dt * 9, Math.min(dt * 9, diff));
      }
      if (this.stats.equippedVehicle) {
        const wheelKin = computeWheelKinematicsStep({
          vx: this.pvx,
          vy: this.pvy,
          hullAngle: this.tankHullAngle,
          prevHullAngle: this.playerPrevHullAngle,
          dt,
          currentSpinAngle: this.playerWheelSpin,
          currentSteerAngle: this.playerWheelSteer,
          currentDriftIntensity: this.playerWheelDrift,
          boosting: this.dashTimer > 0 || this.vehicleAbilityActiveTimer > 0,
        });
        this.playerWheelSpin = wheelKin.spinAngle;
        this.playerWheelSteer = wheelKin.steerAngle;
        this.playerWheelDrift = wheelKin.driftIntensity;
      }
      this.playerPrevHullAngle = this.tankHullAngle;
      if (movedDist > 0.2 && this.stats.classId === 'tank' && !this.stats.equippedVehicle) {
        this.tankTrackPhase += movedDist * 0.24;
        this.tankTrackSpawnDist += movedDist;
        if (this.tankTrackSpawnDist >= 22) {
          this.tankTrackSpawnDist = 0;
          const tm = this.trackMarks.acquire();
          tm.x = this.px;
          tm.y = this.py;
          tm.angle = this.tankHullAngle;
          tm.life = 1.6;
          tm.maxLife = 1.6;
        }
      }
    }

    let shouldFire = false;

    if (this.autoAim) {
      if (this.gameMode === 'duel' && this.remotePlayer.active && !this.duelRemoteDead) {
        this.pAngle = Math.atan2(this.remotePlayer.y - this.py, this.remotePlayer.x - this.px);
        shouldFire = true;
      } else {
        const target = this.findNearestEnemy(this.px, this.py, 2400);
        if (target) {
          this.pAngle = Math.atan2(target.y - this.py, target.x - this.px);
          shouldFire = true;
        } else if (mLen > 0.1) {
          this.pAngle = Math.atan2(my, mx);
        } else if (this.hasMouseMoved) {
          const wPos = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
          this.pAngle = Math.atan2(wPos.y - this.py, wPos.x - this.px);
          shouldFire = this.mouseDown;
        }
      }
    } else if (this.hasMouseMoved) {
      const wPos = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
      this.pAngle = Math.atan2(wPos.y - this.py, wPos.x - this.px);
      shouldFire = this.mouseDown;
    } else if (mLen > 0.1) {
      this.pAngle = Math.atan2(my, mx);
    }

    if (shouldFire && this.fireTimer <= 0) {
      this.firePlayerWeapon();
    }
  }

  private firePlayerWeapon(): void {
    const cls = FIGHTER_CLASSES[this.stats.classId];
    this.fireTimer = cls.fireInterval / this.stats.fireRateMultiplier;
    this.coopShootSeq++;
    this.coopLastShootAngle = this.pAngle;
    this.coopLastWeaponKind = cls.weaponKind;
    const dmg = cls.damage * this.stats.damageMultiplier;
    const cos = Math.cos(this.pAngle);
    const sin = Math.sin(this.pAngle);
    const perpX = -sin;
    const perpY = cos;

    this.recoilOffset =
      cls.weaponKind === 'railgun' || cls.weaponKind === 'shotgun' || cls.weaponKind === 'cannon_aoe'
        ? 6
        : 3;
    this.sound.playWeaponFire(cls.weaponKind);

    if (cls.weaponKind === 'dual_laser') {
      for (const side of [-9, 9]) {
        const b = this.playerBullets.acquire();
        b.x = this.px + cos * 18 + perpX * side;
        b.y = this.py + sin * 18 + perpY * side;
        b.prevX = b.x;
        b.prevY = b.y;
        b.vx = cos * 980;
        b.vy = sin * 980;
        b.damage = dmg;
        b.radius = 5;
        b.life = 1.05;
        b.color = cls.color;
        b.pierceLeft = 0;
        b.homing = false;
        b.chainLeft = 0;
        b.isCannonShell = false;
        b.splashRadius = 0;
        b.fromPartner = false;
        b.visualOnly = false;
        b.hitIds.length = 0;
      }
      this.spawnBurst(this.px + cos * 20, this.py + sin * 20, cls.color, 3, 160);
    } else if (cls.weaponKind === 'shotgun') {
      const pellets = 5;
      const spread = 0.42;
      for (let i = 0; i < pellets; i++) {
        const a = this.pAngle - spread / 2 + (spread / (pellets - 1)) * i;
        const b = this.playerBullets.acquire();
        b.x = this.px + Math.cos(a) * 18;
        b.y = this.py + Math.sin(a) * 18;
        b.prevX = b.x;
        b.prevY = b.y;
        b.vx = Math.cos(a) * 760;
        b.vy = Math.sin(a) * 760;
        b.damage = dmg;
        b.radius = 6;
        b.life = 0.56;
        b.color = cls.color;
        b.pierceLeft = 0;
        b.homing = false;
        b.chainLeft = 0;
        b.isCannonShell = false;
        b.splashRadius = 0;
        b.fromPartner = false;
        b.visualOnly = false;
        b.hitIds.length = 0;
      }
      this.trauma = Math.min(1, this.trauma + 0.14);
      this.spawnBurst(this.px + cos * 20, this.py + sin * 20, cls.color, 7, 260);
    } else if (cls.weaponKind === 'railgun') {
      const startX = this.px + cos * 22;
      const startY = this.py + sin * 22;
      const range = 920;
      const rawEndX = startX + cos * range;
      const rawEndY = startY + sin * range;
      let maxBeamT = 1;
      if (this.gameMode === 'duel') {
        const obHit = findFirstObstacleRayHit(
          startX,
          startY,
          rawEndX,
          rawEndY,
          3,
          DUEL_COVER_OBSTACLES
        );
        if (obHit) {
          maxBeamT = obHit.t;
          this.spawnBurst(obHit.x, obHit.y, cls.color, 8, 220);
          this.spawnBurst(obHit.x, obHit.y, '#ffe600', 4, 150);
        }
      }
      const endX = startX + cos * range * maxBeamT;
      const endY = startY + sin * range * maxBeamT;

      const beam = this.beams.acquire();
      beam.x1 = startX;
      beam.y1 = startY;
      beam.x2 = endX;
      beam.y2 = endY;
      beam.color = cls.color;
      beam.width = 6;
      beam.life = 0.22;
      beam.maxLife = 0.22;

      let hits = 0;
      for (const en of this.enemies.items) {
        if (!en.active || en.aiState === 'dying') continue;
        const t = Math.max(
          0,
          Math.min(maxBeamT, ((en.x - startX) * cos + (en.y - startY) * sin) / range)
        );
        const cx = startX + cos * range * t;
        const cy = startY + sin * range * t;
        const distSq = (en.x - cx) * (en.x - cx) + (en.y - cy) * (en.y - cy);
        if (distSq <= (en.radius + 10) * (en.radius + 10)) {
          this.damageEnemy(en, dmg, true);
          this.spawnBurst(en.x, en.y, cls.color, 8, 280);
          hits++;
          if (hits >= 6) break;
        }
      }
      if (
        this.gameMode === 'duel' &&
        this.remotePlayer.active &&
        !this.duelRemoteDead &&
        this.duelId
      ) {
        const rp = this.remotePlayer;
        const rpR = rp.equippedFighter === 'tank' ? 24 : 18;
        const rawT = ((rp.x - startX) * cos + (rp.y - startY) * sin) / range;
        if (rawT >= 0 && rawT <= maxBeamT) {
          const t = Math.max(0, Math.min(maxBeamT, rawT));
          const cx = startX + cos * range * t;
          const cy = startY + sin * range * t;
          const distSq = (rp.x - cx) * (rp.x - cx) + (rp.y - cy) * (rp.y - cy);
          if (distSq <= (rpR + 10) * (rpR + 10)) {
            const pvpRailDmg = Math.max(8, Math.round(dmg * 0.28));
            firebaseService.pushDuelHit(this.duelId, rp.uid, pvpRailDmg);
            this.sound.playEnemyHit();
            this.spawnBurst(rp.x, rp.y, cls.color, 9, 280);
          }
        }
      }

      this.trauma = Math.min(1, this.trauma + 0.22);
      this.spawnBurst(startX, startY, '#ffffff', 6, 200);
    } else if (cls.weaponKind === 'chain_lightning') {
      const b = this.playerBullets.acquire();
      b.x = this.px + cos * 18;
      b.y = this.py + sin * 18;
      b.prevX = b.x;
      b.prevY = b.y;
      b.vx = cos * 900;
      b.vy = sin * 900;
      b.damage = dmg;
      b.radius = 6;
      b.life = 0.9;
      b.color = cls.color;
      b.pierceLeft = 0;
      b.homing = false;
      b.chainLeft = 3;
      b.isCannonShell = false;
      b.splashRadius = 0;
      b.fromPartner = false;
      b.visualOnly = false;
      b.hitIds.length = 0;
      this.spawnBurst(b.x, b.y, cls.color, 4, 150);
    } else if (cls.weaponKind === 'cannon_aoe') {
      const muzzleX = this.px + cos * 36;
      const muzzleY = this.py + sin * 36;
      const b = this.playerBullets.acquire();
      b.x = muzzleX;
      b.y = muzzleY;
      b.prevX = muzzleX;
      b.prevY = muzzleY;
      b.vx = cos * 780;
      b.vy = sin * 780;
      b.damage = dmg;
      b.radius = 9.5;
      b.life = 1.25;
      b.color = cls.color;
      b.pierceLeft = 0;
      b.homing = false;
      b.chainLeft = 0;
      b.isCannonShell = true;
      b.splashRadius = 122;
      b.fromPartner = false;
      b.visualOnly = false;
      b.hitIds.length = 0;
      this.trauma = Math.min(1, this.trauma + 0.14);
      this.spawnBurst(muzzleX, muzzleY, '#ffd500', 8, 260);
      this.spawnBurst(muzzleX, muzzleY, '#00f5ff', 4, 180);
    } else {
      for (const offset of [-0.22, 0.22]) {
        const a = this.pAngle + offset;
        const b = this.playerBullets.acquire();
        b.x = this.px + Math.cos(a) * 16;
        b.y = this.py + Math.sin(a) * 16;
        b.prevX = b.x;
        b.prevY = b.y;
        b.vx = Math.cos(a) * 560;
        b.vy = Math.sin(a) * 560;
        b.damage = dmg;
        b.radius = 5.5;
        b.life = 1.6;
        b.color = cls.color;
        b.pierceLeft = 0;
        b.homing = true;
        b.chainLeft = 0;
        b.isCannonShell = false;
        b.splashRadius = 0;
        b.fromPartner = false;
        b.visualOnly = false;
        b.hitIds.length = 0;
      }
      this.spawnBurst(this.px + cos * 16, this.py + sin * 16, cls.color, 4, 150);
    }

    // Built-in Supercar "OTISHMA" twin armored hood blasters when Bentley GT or Bentayga V8 is equipped
    const eqVid = this.stats.equippedVehicle;
    if (eqVid === 'bentley_gt_speed' || eqVid === 'bentley_bentayga_v8') {
      const vDef = VEHICLE_CLASSES[eqVid];
      const vLvl = Math.max(1, this.stats.vehicleLevel);
      const podDmg = Math.max(8, dmg * (0.28 + 0.08 * vLvl));
      for (const side of [-11, 11]) {
        const sb = this.playerBullets.acquire();
        sb.x = this.px + cos * 22 + perpX * side;
        sb.y = this.py + sin * 22 + perpY * side;
        sb.prevX = sb.x;
        sb.prevY = sb.y;
        sb.vx = cos * 1060;
        sb.vy = sin * 1060;
        sb.damage = podDmg;
        sb.radius = eqVid === 'bentley_bentayga_v8' ? 5.2 : 4.5;
        sb.life = 0.85;
        sb.color = vDef.accentColor;
        sb.pierceLeft = vLvl >= 4 ? 1 : 0;
        sb.homing = false;
        sb.chainLeft = 0;
        sb.isCannonShell = false;
        sb.splashRadius = 0;
        sb.fromPartner = false;
        sb.visualOnly = false;
        sb.hitIds.length = 0;
      }
    }
  }

  private updatePartner(dt: number): void {
    if (!BOTS_ENABLED || this.stats.partnerLevel <= 0) return;
    const lvl = this.stats.partnerLevel;
    this.partnerOrbitPhase += dt * (1.5 + lvl * 0.18);
    this.partnerFireTimer = Math.max(0, this.partnerFireTimer - dt);

    let desiredAngle = this.partnerOrbitPhase;
    const nearestThreat = this.findNearestEnemy(this.px, this.py, 450);
    if (nearestThreat) {
      const threatAngle = Math.atan2(nearestThreat.y - this.py, nearestThreat.x - this.px);
      desiredAngle = threatAngle + Math.PI * 0.68 * Math.sin(this.partnerOrbitPhase * 0.6);
    }

    const desiredX = Math.max(
      50,
      Math.min(ARENA_WIDTH - 50, this.px + Math.cos(desiredAngle) * 105)
    );
    const desiredY = Math.max(
      50,
      Math.min(ARENA_HEIGHT - 50, this.py + Math.sin(desiredAngle) * 105)
    );

    const dx = desiredX - this.partnerX;
    const dy = desiredY - this.partnerY;
    const spring = 7.5 + lvl * 0.7;
    this.partnerVx = dampExp(this.partnerVx, dx * spring, 10, dt);
    this.partnerVy = dampExp(this.partnerVy, dy * spring, 10, dt);
    this.partnerX += this.partnerVx * dt;
    this.partnerY += this.partnerVy * dt;

    const target = this.findNearestEnemy(this.partnerX, this.partnerY, 720);
    if (target) {
      const dist = Math.hypot(target.x - this.partnerX, target.y - this.partnerY);
      const leadT = dist / 820;
      const aimX = target.x + target.vx * leadT * 0.55;
      const aimY = target.y + target.vy * leadT * 0.55;
      this.partnerAngle = Math.atan2(aimY - this.partnerY, aimX - this.partnerX);

      if (this.partnerFireTimer <= 0 && !this.localDowned) {
        const interval = Math.max(0.14, 0.44 - (lvl - 1) * 0.042);
        this.partnerFireTimer = interval;
        const dmg = 11 + (lvl - 1) * 6;
        const shots = lvl >= 4 ? 2 : 1;

        for (let i = 0; i < shots; i++) {
          const offsetAngle = shots === 2 ? (i === 0 ? -0.06 : 0.06) : 0;
          const a = this.partnerAngle + offsetAngle;
          const b = this.playerBullets.acquire();
          b.x = this.partnerX + Math.cos(a) * 14;
          b.y = this.partnerY + Math.sin(a) * 14;
          b.prevX = b.x;
          b.prevY = b.y;
          b.vx = Math.cos(a) * 840;
          b.vy = Math.sin(a) * 840;
          b.damage = dmg;
          b.radius = 4.2;
          b.life = 0.95;
          b.color = lvl >= 3 ? '#ffd500' : '#00f5ff';
          b.pierceLeft = 0;
          b.homing = false;
          b.chainLeft = 0;
          b.isCannonShell = false;
          b.splashRadius = 0;
          b.fromPartner = true;
          b.visualOnly = false;
          b.hitIds.length = 0;
        }
        this.sound.playPartnerShot();
      }
    } else {
      this.partnerAngle = Math.atan2(this.partnerVy, this.partnerVx) || this.partnerOrbitPhase;
    }
  }

  private updateSpawner(dt: number): void {
    if (this.gameMode === 'coop' && !this.coopIsHost) return;
    if (this.waveTransitionTimer > 0 || this.spawnQueue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;

    const alive = this.countAliveEnemies();
    if (alive >= this.wavePlan.maxConcurrent) {
      this.spawnTimer = 0.25;
      return;
    }

    const type = this.spawnQueue.shift();
    if (!type) return;
    this.spawnEnemy(type);
    this.spawnTimer = this.wavePlan.spawnInterval;
  }

  private spawnEnemy(type: EnemyType): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = 480 + Math.random() * 240;
    const sx =
      type === 'snowy_gift_boss'
        ? ARENA_WIDTH / 2
        : Math.max(50, Math.min(ARENA_WIDTH - 50, this.px + Math.cos(angle) * dist));
    const sy =
      type === 'snowy_gift_boss'
        ? ARENA_HEIGHT / 2 - 120
        : Math.max(50, Math.min(ARENA_HEIGHT - 50, this.py + Math.sin(angle) * dist));

    const en = this.enemies.acquire();
    en.id = this.nextEnemyId++;
    en.type = type;
    en.x = sx;
    en.y = sy;
    en.vx = 0;
    en.vy = 0;
    en.angle = type === 'snowy_gift_boss' ? 0 : Math.atan2(this.py - sy, this.px - sx);
    en.hitFlash = 0;
    en.aiState = 'move';
    en.stateTimer = 0;
    en.deathTimer = 0;
    en.hasToken = false;
    en.crushCooldown = 0;
    en.hasSantaHat =
      type === 'snowman' ||
      type === 'santa_boss' ||
      (this.winterTheme && type !== 'gift_pinata' && type !== 'snowy_gift_boss');
    en.orbitSign = Math.random() > 0.5 ? 1 : -1;

    const hpMult = this.wavePlan.hpMultiplier;
    const spdMult = this.wavePlan.speedMultiplier;
    const isEvent = this.gameMode === 'event';

    if (type === 'chaser') {
      en.maxHp = Math.round(24 * hpMult);
      en.radius = 15;
      en.speed = (this.wave === 1 ? 132 : 172) * spdMult;
      en.damage = this.wave === 1 ? 7 : 11;
      en.color = '#ff6b2b';
      en.tonBase = 4;
      en.windupDuration = 0.3;
      en.attackCooldown = 1.2;
    } else if (type === 'snowman') {
      en.maxHp = Math.round(28 * hpMult);
      en.radius = 17;
      en.speed = (this.wave === 1 ? 118 : 148) * spdMult;
      en.damage = this.wave === 1 ? 7 : 11;
      en.color = '#a5f3fc';
      en.tonBase = isEvent ? 30 : 5;
      en.windupDuration = 0.45;
      en.attackCooldown = 2.1;
    } else if (type === 'frost_drone') {
      en.maxHp = Math.round(38 * hpMult);
      en.radius = 18;
      en.speed = 148 * spdMult;
      en.damage = 14;
      en.color = '#38bdf8';
      en.tonBase = isEvent ? 36 : 6;
      en.windupDuration = 0.48;
      en.attackCooldown = 1.75;
    } else if (type === 'gift_pinata') {
      en.maxHp = Math.round(72 * hpMult);
      en.radius = 22;
      en.speed = 112 * spdMult;
      en.damage = 6;
      en.color = '#ffd500';
      en.tonBase = 95;
      en.windupDuration = 0.55;
      en.attackCooldown = 2.6;
    } else if (type === 'sniper') {
      en.maxHp = Math.round(36 * hpMult);
      en.radius = 17;
      en.speed = 135 * spdMult;
      en.damage = 15;
      en.color = '#ff2a85';
      en.tonBase = 5;
      en.windupDuration = 0.5;
      en.attackCooldown = 1.9;
    } else if (type === 'charger') {
      en.maxHp = Math.round(62 * hpMult);
      en.radius = 21;
      en.speed = 130 * spdMult;
      en.damage = 22;
      en.color = '#ffd500';
      en.tonBase = 7;
      en.windupDuration = 0.58;
      en.attackCooldown = 2.1;
    } else if (type === 'orbiter') {
      en.maxHp = Math.round(48 * hpMult);
      en.radius = 18;
      en.speed = 168 * spdMult;
      en.damage = 14;
      en.color = '#c084fc';
      en.tonBase = 7;
      en.windupDuration = 0.38;
      en.attackCooldown = 1.65;
    } else if (type === 'santa_boss') {
      en.maxHp = Math.round((isEvent ? 660 : 500) * hpMult);
      en.radius = 44;
      en.speed = 114 * spdMult;
      en.damage = 22;
      en.color = '#ef4444';
      en.tonBase = isEvent ? 140 : 42;
      en.windupDuration = 0.62;
      en.attackCooldown = 1.72;
    } else if (type === 'snowy_gift_boss') {
      en.maxHp = this.snowyGiftMaxHp;
      en.radius = 64;
      en.speed = 46;
      en.damage = 18;
      en.color = '#38bdf8';
      en.tonBase = 0;
      en.windupDuration = 0.72;
      en.attackCooldown = 2.35;
    } else {
      en.maxHp = Math.round(460 * hpMult);
      en.radius = 42;
      en.speed = 112 * spdMult;
      en.damage = 25;
      en.color = '#ff2a85';
      en.tonBase = 35;
      en.windupDuration = 0.65;
      en.attackCooldown = 1.85;
    }
    en.hp = type === 'snowy_gift_boss' ? Math.max(1, this.snowyGiftHp) : en.maxHp;

    const ring = this.particles.acquire();
    ring.x = sx;
    ring.y = sy;
    ring.z = 8;
    ring.vx = 0;
    ring.vy = 0;
    ring.vz = 0;
    ring.life = 0.35;
    ring.maxLife = 0.35;
    ring.size = en.radius * 2.4;
    ring.color = en.color;
    ring.drag = 1;
    ring.kind = 'ring';
    ring.angle = 0;
    ring.vAngle = 0;
  }

  private maxTokens(): number {
    return 2 + Math.min(3, Math.floor(this.wave / 2));
  }

  private releaseToken(en: Enemy): void {
    if (en.hasToken) {
      en.hasToken = false;
      this.activeAttackTokens = Math.max(0, this.activeAttackTokens - 1);
    }
  }

  private updateEnemies(dt: number): void {
    const isTank = this.stats.classId === 'tank';
    const playerCollisionRadius = isTank ? 24 : 16;

    // Guest interpolates synced enemy snapshots from Host smoothly up to 144 FPS
    if (this.gameMode === 'coop' && !this.coopIsHost) {
      for (const en of this.enemies.items) {
        if (!en.active) continue;
        en.hitFlash = Math.max(0, en.hitFlash - dt);
        en.x = dampExp(en.x, en.netTargetX, 15, dt);
        en.y = dampExp(en.y, en.netTargetY, 15, dt);
        en.angle = dampAngleExp(en.angle, en.netTargetAngle, 18, dt);
        if (!this.localDowned && en.aiState !== 'dying') {
          const cDist = Math.hypot(this.px - en.x, this.py - en.y);
          if (cDist < en.radius + playerCollisionRadius) {
            this.damagePlayer(en.damage);
          }
        }
      }
      return;
    }

    for (const en of this.enemies.items) {
      if (!en.active) continue;

      if (en.aiState === 'dying') {
        en.deathTimer -= dt;
        en.angle += dt * 12;
        en.x += en.vx * dt;
        en.y += en.vy * dt;
        en.vx = decayPerFrame60(en.vx, 0.9, dt);
        en.vy = decayPerFrame60(en.vy, 0.9, dt);
        if (en.deathTimer <= 0) {
          en.active = false;
        }
        continue;
      }

      en.hitFlash = Math.max(0, en.hitFlash - dt);
      en.stateTimer = Math.max(0, en.stateTimer - dt);
      en.crushCooldown = Math.max(0, en.crushCooldown - dt);

      // In Co-op, target whichever alive player (among up to 5) is closest
      let targetX = this.px;
      let targetY = this.py;
      let bestDist = this.localDowned ? Infinity : Math.hypot(this.px - en.x, this.py - en.y);
      if (this.gameMode === 'coop') {
        for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
          const ally = this.coopRemoteActiveList[i];
          if (ally.downed) continue;
          const remoteDist = Math.hypot(ally.x - en.x, ally.y - en.y);
          if (remoteDist < bestDist) {
            bestDist = remoteDist;
            targetX = ally.x;
            targetY = ally.y;
          }
        }
      }
      const dx = targetX - en.x;
      const dy = targetY - en.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / dist;
      const ny = dy / dist;

      if (en.type === 'chaser') {
        const weave = Math.sin(this.ambientTime * 4.5 + en.id) * 0.38;
        const dirX = nx - ny * weave;
        const dirY = ny + nx * weave;
        en.vx = dampExp(en.vx, dirX * en.speed, 8, dt);
        en.vy = dampExp(en.vy, dirY * en.speed, 8, dt);
        en.angle = Math.atan2(dy, dx);
      } else if (en.type === 'snowman') {
        const weave = Math.sin(this.ambientTime * 3.4 + en.id) * 0.32;
        en.vx = dampExp(en.vx, (nx - ny * weave) * en.speed, 7, dt);
        en.vy = dampExp(en.vy, (ny + nx * weave) * en.speed, 7, dt);
        en.angle = Math.sin(this.ambientTime * 5 + en.id) * 0.14;

        if (en.aiState === 'move' && en.stateTimer <= 0 && dist < 410 && this.wave >= 2 && this.activeAttackTokens < this.maxTokens()) {
          en.hasToken = true;
          this.activeAttackTokens++;
          en.aiState = 'windup';
          en.stateTimer = en.windupDuration;
          en.aimAngle = Math.atan2(dy, dx);
        } else if (en.aiState === 'windup' && en.stateTimer <= 0) {
          this.spawnEnemyBullet(en.x, en.y, Math.atan2(dy, dx), 340, en.damage, '#a5f3fc', 6);
          this.releaseToken(en);
          en.aiState = 'move';
          en.stateTimer = en.attackCooldown;
        }
      } else if (en.type === 'frost_drone') {
        const radial = dist > 270 ? 0.72 : dist < 190 ? -0.65 : 0;
        const tangX = -ny * en.orbitSign;
        const tangY = nx * en.orbitSign;
        en.vx = dampExp(en.vx, (nx * radial + tangX) * en.speed, 7, dt);
        en.vy = dampExp(en.vy, (ny * radial + tangY) * en.speed, 7, dt);
        en.angle += dt * 3.8;

        if (en.aiState === 'move' && en.stateTimer <= 0 && dist < 520 && this.activeAttackTokens < this.maxTokens()) {
          en.hasToken = true;
          this.activeAttackTokens++;
          en.aiState = 'windup';
          en.stateTimer = en.windupDuration;
          en.aimAngle = Math.atan2(dy, dx);
          this.sound.playTelegraph();
        } else if (en.aiState === 'windup' && en.stateTimer <= 0) {
          const base = Math.atan2(dy, dx);
          this.spawnEnemyBullet(en.x, en.y, base - 0.12, 415, en.damage, '#38bdf8', 5.8);
          this.spawnEnemyBullet(en.x, en.y, base + 0.12, 415, en.damage, '#38bdf8', 5.8);
          this.releaseToken(en);
          en.aiState = 'move';
          en.stateTimer = en.attackCooldown;
        }
      } else if (en.type === 'gift_pinata') {
        const away = dist < 170 ? -0.9 : dist > 380 ? 0.6 : 0.1;
        const tangX = -ny * en.orbitSign;
        const tangY = nx * en.orbitSign;
        en.vx = dampExp(en.vx, (nx * away + tangX * 0.9) * en.speed, 5, dt);
        en.vy = dampExp(en.vy, (ny * away + tangY * 0.9) * en.speed, 5, dt);
        en.angle += dt * 2.2;
      } else if (en.type === 'sniper') {
        if (en.aiState === 'move') {
          let moveFactor = 0;
          if (dist > 350) moveFactor = 1;
          else if (dist < 240) moveFactor = -0.85;
          const strafeX = -ny * en.orbitSign * 0.55;
          const strafeY = nx * en.orbitSign * 0.55;
          en.vx = dampExp(en.vx, (nx * moveFactor + strafeX) * en.speed, 6, dt);
          en.vy = dampExp(en.vy, (ny * moveFactor + strafeY) * en.speed, 6, dt);
          en.angle = Math.atan2(dy, dx);

          if (en.stateTimer <= 0 && dist < 560 && this.activeAttackTokens < this.maxTokens()) {
            en.hasToken = true;
            this.activeAttackTokens++;
            en.aiState = 'windup';
            en.stateTimer = en.windupDuration;
            en.aimAngle = Math.atan2(dy, dx);
            this.sound.playTelegraph();
          }
        } else if (en.aiState === 'windup') {
          en.vx = decayPerFrame60(en.vx, 0.85, dt);
          en.vy = decayPerFrame60(en.vy, 0.85, dt);
          en.aimAngle = Math.atan2(dy, dx);
          en.angle = en.aimAngle;
          if (en.stateTimer <= 0) {
            this.spawnEnemyBullet(en.x, en.y, en.aimAngle, 460, en.damage, '#ff2a85', 6.5);
            this.releaseToken(en);
            en.aiState = 'move';
            en.stateTimer = en.attackCooldown;
          }
        }
      } else if (en.type === 'charger') {
        if (en.aiState === 'move') {
          en.vx = dampExp(en.vx, nx * en.speed, 6, dt);
          en.vy = dampExp(en.vy, ny * en.speed, 6, dt);
          en.angle = Math.atan2(dy, dx);
          if (en.stateTimer <= 0 && dist < 350 && this.activeAttackTokens < this.maxTokens()) {
            en.hasToken = true;
            this.activeAttackTokens++;
            en.aiState = 'windup';
            en.stateTimer = en.windupDuration;
            en.aimAngle = Math.atan2(dy, dx);
            this.sound.playTelegraph();
          }
        } else if (en.aiState === 'windup') {
          en.vx = decayPerFrame60(en.vx, 0.8, dt);
          en.vy = decayPerFrame60(en.vy, 0.8, dt);
          en.angle = en.aimAngle;
          if (en.stateTimer <= 0) {
            en.aiState = 'attack';
            en.stateTimer = 0.34;
            en.vx = Math.cos(en.aimAngle) * 650;
            en.vy = Math.sin(en.aimAngle) * 650;
            this.spawnBurst(en.x, en.y, '#ffd500', 8, 220);
          }
        } else if (en.aiState === 'attack') {
          if (en.stateTimer <= 0) {
            this.releaseToken(en);
            en.aiState = 'move';
            en.stateTimer = en.attackCooldown;
          }
        }
      } else if (en.type === 'orbiter') {
        const radial = dist > 260 ? 0.65 : dist < 200 ? -0.65 : 0;
        const tangX = -ny * en.orbitSign;
        const tangY = nx * en.orbitSign;
        en.vx = dampExp(en.vx, (nx * radial + tangX) * en.speed, 7, dt);
        en.vy = dampExp(en.vy, (ny * radial + tangY) * en.speed, 7, dt);
        en.angle += dt * 3.5;

        if (en.aiState === 'move' && en.stateTimer <= 0 && dist < 480 && this.activeAttackTokens < this.maxTokens()) {
          en.hasToken = true;
          this.activeAttackTokens++;
          en.aiState = 'windup';
          en.stateTimer = en.windupDuration;
          en.aimAngle = Math.atan2(dy, dx);
        } else if (en.aiState === 'windup' && en.stateTimer <= 0) {
          const base = Math.atan2(dy, dx);
          this.spawnEnemyBullet(en.x, en.y, base - 0.14, 390, en.damage, '#c084fc', 6);
          this.spawnEnemyBullet(en.x, en.y, base + 0.14, 390, en.damage, '#c084fc', 6);
          this.releaseToken(en);
          en.aiState = 'move';
          en.stateTimer = en.attackCooldown;
        }
      } else if (en.type === 'snowy_gift_boss') {
        const hoverTargetX = ARENA_WIDTH / 2 + Math.sin(this.ambientTime * 0.55) * 140;
        const hoverTargetY = ARENA_HEIGHT / 2 - 40 + Math.cos(this.ambientTime * 0.42) * 85;
        en.vx = dampExp(en.vx, (hoverTargetX - en.x) * 1.4, 3.5, dt);
        en.vy = dampExp(en.vy, (hoverTargetY - en.y) * 1.4, 3.5, dt);
        en.angle = Math.sin(this.ambientTime * 1.3) * 0.12;

        if (en.aiState === 'move' && en.stateTimer <= 0) {
          en.aiState = 'windup';
          en.stateTimer = en.windupDuration;
          en.aimAngle = Math.atan2(dy, dx);
          this.sound.playTelegraph();
        } else if (en.aiState === 'windup' && en.stateTimer <= 0) {
          const ringCount = 12;
          for (let i = 0; i < ringCount; i++) {
            const a = this.ambientTime * 0.9 + (Math.PI * 2 * i) / ringCount;
            const col = i % 2 === 0 ? '#38bdf8' : '#ffd500';
            this.spawnEnemyBullet(en.x, en.y, a, 290, en.damage, col, 7.5);
          }
          const base = Math.atan2(dy, dx);
          for (const off of [-0.16, 0, 0.16]) {
            this.spawnEnemyBullet(en.x, en.y, base + off, 390, en.damage, '#a5f3fc', 6.8);
          }
          en.aiState = 'move';
          en.stateTimer = en.attackCooldown;
        }
      } else {
        en.vx = dampExp(en.vx, nx * en.speed, 4, dt);
        en.vy = dampExp(en.vy, ny * en.speed, 4, dt);
        en.angle += dt * 1.4;

        const isSantaBoss = en.type === 'santa_boss';
        if (en.aiState === 'move' && en.stateTimer <= 0) {
          en.aiState = 'windup';
          en.stateTimer = en.windupDuration;
          en.aimAngle = Math.atan2(dy, dx);
          this.sound.playTelegraph();
        } else if (en.aiState === 'windup' && en.stateTimer <= 0) {
          const ringCount = isSantaBoss ? 12 : 10;
          for (let i = 0; i < ringCount; i++) {
            const a = en.angle + (Math.PI * 2 * i) / ringCount;
            const col = isSantaBoss ? (i % 2 === 0 ? '#ef4444' : '#a5f3fc') : '#ff2a85';
            this.spawnEnemyBullet(en.x, en.y, a, 320, en.damage, col, 8);
          }
          const base = Math.atan2(dy, dx);
          for (const off of [-0.18, 0, 0.18]) {
            this.spawnEnemyBullet(en.x, en.y, base + off, 430, en.damage, '#ffd500', 7.5);
          }
          en.aiState = 'move';
          en.stateTimer = en.attackCooldown;
        }
      }

      en.x = Math.max(en.radius + 16, Math.min(ARENA_WIDTH - en.radius - 16, en.x + en.vx * dt));
      en.y = Math.max(en.radius + 16, Math.min(ARENA_HEIGHT - en.radius - 16, en.y + en.vy * dt));

      const cDist = Math.hypot(this.px - en.x, this.py - en.y);
      if (cDist < en.radius + playerCollisionRadius) {
        if (isTank && canTankCrushEnemy(en.type, en.hp)) {
          // Tank PRO automatically crushes small enemies on contact!
          this.trauma = Math.min(1, this.trauma + 0.14);
          this.spawnBurst(en.x, en.y, '#ffd500', 10, 260);
          this.damageEnemy(en, Math.max(en.hp + 20, 140), true);
        } else if (isTank) {
          const pushX = (en.x - this.px) / Math.max(1, cDist);
          const pushY = (en.y - this.py) / Math.max(1, cDist);
          en.vx += pushX * 360;
          en.vy += pushY * 360;
          if (en.crushCooldown <= 0) {
            en.crushCooldown = 0.45;
            this.damageEnemy(en, 55, true);
          }
          if (this.dashTimer <= 0) {
            this.damagePlayer(Math.max(4, Math.round(en.damage * 0.45)));
          }
        } else {
          this.damagePlayer(en.damage);
          const pushX = (en.x - this.px) / Math.max(1, cDist);
          const pushY = (en.y - this.py) / Math.max(1, cDist);
          en.vx += pushX * 260;
          en.vy += pushY * 260;
        }
      }
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    color: string,
    radius: number
  ): void {
    const eb = this.enemyBullets.acquire();
    eb.x = x;
    eb.y = y;
    eb.prevX = x;
    eb.prevY = y;
    eb.vx = Math.cos(angle) * speed;
    eb.vy = Math.sin(angle) * speed;
    eb.damage = damage;
    eb.radius = radius;
    eb.life = 2.6;
    eb.color = color;
  }

  private triggerCannonExplosion(
    x: number,
    y: number,
    directDamage: number,
    splashRadius: number,
    directEnemyId: number
  ): void {
    this.sound.playCannonExplosion();
    this.trauma = Math.min(1, this.trauma + 0.22);

    const ring = this.particles.acquire();
    ring.x = x;
    ring.y = y;
    ring.z = 16;
    ring.vx = 0;
    ring.vy = 0;
    ring.vz = 0;
    ring.life = 0.34;
    ring.maxLife = 0.34;
    ring.size = splashRadius;
    ring.color = '#ffd500';
    ring.drag = 1;
    ring.kind = 'ring';
    ring.angle = 0;
    ring.vAngle = 0;

    this.spawnBurst(x, y, '#ffd500', 14, 340);
    this.spawnBurst(x, y, '#ff6b2b', 10, 260);

    const rSq = splashRadius * splashRadius;
    const splashDmg = directDamage * 0.72;
    for (const other of this.enemies.items) {
      if (!other.active || other.aiState === 'dying' || other.id === directEnemyId) continue;
      const dx = other.x - x;
      const dy = other.y - y;
      if (dx * dx + dy * dy <= rSq) {
        const dist = Math.max(1, Math.hypot(dx, dy));
        other.vx += (dx / dist) * 240;
        other.vy += (dy / dist) * 240;
        this.damageEnemy(other, splashDmg, true);
      }
    }
  }

  private updatePlayerBullets(dt: number): void {
    for (const b of this.playerBullets.items) {
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        continue;
      }

      b.prevX = b.x;
      b.prevY = b.y;

      if (b.homing) {
        if (this.gameMode === 'duel' && this.remotePlayer.active && !this.duelRemoteDead) {
          const desiredAngle = Math.atan2(this.remotePlayer.y - b.y, this.remotePlayer.x - b.x);
          const curAngle = Math.atan2(b.vy, b.vx);
          const diff = normalizeAngleDelta(desiredAngle - curAngle);
          const speed = Math.hypot(b.vx, b.vy);
          const nextAngle = curAngle + Math.max(-dt * 8.5, Math.min(dt * 8.5, diff));
          b.vx = Math.cos(nextAngle) * speed;
          b.vy = Math.sin(nextAngle) * speed;
        } else {
          const target = this.findNearestEnemy(b.x, b.y, 440);
          if (target) {
            const desiredAngle = Math.atan2(target.y - b.y, target.x - b.x);
            const curAngle = Math.atan2(b.vy, b.vx);
            const diff = normalizeAngleDelta(desiredAngle - curAngle);
            const speed = Math.hypot(b.vx, b.vy);
            const nextAngle = curAngle + Math.max(-dt * 8.5, Math.min(dt * 8.5, diff));
            b.vx = Math.cos(nextAngle) * speed;
            b.vy = Math.sin(nextAngle) * speed;
          }
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < 0 || b.x > ARENA_WIDTH || b.y < 0 || b.y > ARENA_HEIGHT) {
        b.active = false;
        continue;
      }

      if (this.gameMode === 'duel') {
        const obHit = findFirstObstacleRayHit(
          b.prevX,
          b.prevY,
          b.x,
          b.y,
          b.radius * 0.55,
          DUEL_COVER_OBSTACLES
        );
        if (obHit) {
          this.spawnBurst(obHit.x, obHit.y, b.color, b.isCannonShell ? 10 : 5, 190);
          this.spawnBurst(obHit.x, obHit.y, '#ffe600', 2, 120);
          if (b.isCannonShell) {
            const ring = this.particles.acquire();
            ring.x = obHit.x;
            ring.y = obHit.y;
            ring.z = 16;
            ring.vx = 0;
            ring.vy = 0;
            ring.vz = 0;
            ring.life = 0.24;
            ring.maxLife = 0.24;
            ring.size = Math.max(68, b.splashRadius * 0.75);
            ring.color = '#ffd500';
            ring.drag = 1;
            ring.kind = 'ring';
            ring.angle = 0;
            ring.vAngle = 0;
          }
          b.active = false;
          continue;
        }
      }

      if (b.visualOnly) {
        continue;
      }

      if (
        this.gameMode === 'duel' &&
        this.remotePlayer.active &&
        !this.duelRemoteDead &&
        this.duelId
      ) {
        const rp = this.remotePlayer;
        const rpRadius = (rp.equippedFighter === 'tank' ? 24 : 18) + b.radius;
        const dx = rp.x - b.x;
        const dy = rp.y - b.y;
        if (dx * dx + dy * dy <= rpRadius * rpRadius) {
          const pvpBulletDmg = Math.max(4, Math.round(b.damage * 0.25));
          firebaseService.pushDuelHit(this.duelId, rp.uid, pvpBulletDmg);
          this.sound.playEnemyHit();
          this.spawnBurst(b.x, b.y, b.color, b.isCannonShell ? 12 : 5, 190);
          if (b.isCannonShell) {
            const ring = this.particles.acquire();
            ring.x = b.x;
            ring.y = b.y;
            ring.z = 16;
            ring.vx = 0;
            ring.vy = 0;
            ring.vz = 0;
            ring.life = 0.28;
            ring.maxLife = 0.28;
            ring.size = Math.max(85, b.splashRadius);
            ring.color = '#ffd500';
            ring.drag = 1;
            ring.kind = 'ring';
            ring.angle = 0;
            ring.vAngle = 0;
          }
          b.active = false;
          continue;
        }
      }

      for (const en of this.enemies.items) {
        if (!en.active || en.aiState === 'dying') continue;
        if (b.hitIds.includes(en.id)) continue;

        const dx = en.x - b.x;
        const dy = en.y - b.y;
        const hitR = en.radius + b.radius;
        if (dx * dx + dy * dy <= hitR * hitR) {
          b.hitIds.push(en.id);
          if (this.gameMode === 'coop' && !this.coopIsHost && this.coopRoomCode) {
            en.hitFlash = 0.08;
            this.sound.playEnemyHit();
            firebaseService.pushCoopEnemyHit(this.coopRoomCode, en.id, Math.round(b.damage));
          } else {
            this.damageEnemy(en, b.damage, b.isCannonShell);
          }
          this.spawnBurst(b.x, b.y, b.color, 4, 150);

          if (b.isCannonShell) {
            if (this.gameMode !== 'coop' || this.coopIsHost) {
              this.triggerCannonExplosion(b.x, b.y, b.damage, b.splashRadius, en.id);
            }
            b.active = false;
            break;
          }

          if (b.chainLeft > 0) {
            this.triggerChainLightning(en, b.damage * 0.78, b.chainLeft, b.hitIds);
            b.active = false;
            break;
          }

          if (b.pierceLeft > 0) {
            b.pierceLeft--;
          } else {
            b.active = false;
            break;
          }
        }
      }
    }
  }

  private triggerChainLightning(
    sourceEnemy: Enemy,
    damage: number,
    chains: number,
    visitedIds: number[]
  ): void {
    let current: Enemy = sourceEnemy;
    for (let c = 0; c < chains; c++) {
      let best: Enemy | null = null;
      let bestDistSq = 250 * 250;
      for (const candidate of this.enemies.items) {
        if (!candidate.active || candidate.aiState === 'dying') continue;
        if (visitedIds.includes(candidate.id)) continue;
        const dx = candidate.x - current.x;
        const dy = candidate.y - current.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = candidate;
        }
      }
      if (!best) break;
      visitedIds.push(best.id);

      const arc = this.beams.acquire();
      arc.x1 = current.x;
      arc.y1 = current.y;
      arc.x2 = best.x;
      arc.y2 = best.y;
      arc.color = '#38bdf8';
      arc.width = 3.5;
      arc.life = 0.16;
      arc.maxLife = 0.16;

      this.damageEnemy(best, damage, false);
      this.spawnBurst(best.x, best.y, '#38bdf8', 5, 160);
      current = best;
    }
  }

  private updateEnemyBullets(dt: number): void {
    for (const eb of this.enemyBullets.items) {
      if (!eb.active) continue;
      eb.life -= dt;
      if (eb.life <= 0) {
        eb.active = false;
        continue;
      }
      eb.prevX = eb.x;
      eb.prevY = eb.y;
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;

      if (eb.x < 0 || eb.x > ARENA_WIDTH || eb.y < 0 || eb.y > ARENA_HEIGHT) {
        eb.active = false;
        continue;
      }

      const dx = this.px - eb.x;
      const dy = this.py - eb.y;
      const hitR = (this.stats.classId === 'tank' ? 20 : 14) + eb.radius;
      if (dx * dx + dy * dy <= hitR * hitR) {
        eb.active = false;
        this.spawnBurst(eb.x, eb.y, eb.color, 6, 170);
        this.damagePlayer(eb.damage);
      }
    }
  }

  private damageEnemy(en: Enemy, amount: number, heavy: boolean): void {
    if (this.gameMode === 'coop' && !this.coopIsHost && this.coopRoomCode) {
      en.hitFlash = 0.08;
      firebaseService.pushCoopEnemyHit(this.coopRoomCode, en.id, Math.round(amount));
      return;
    }

    if (en.type === 'snowy_gift_boss') {
      if (this.snowyGiftFinished) return;
      const dmg = Math.max(1, Math.round(amount));
      this.snowyGiftPersonalDamage += dmg;
      this.snowyGiftPendingDamage += dmg;
      this.snowyGiftHp = Math.max(0, this.snowyGiftHp - dmg);
      en.hp = Math.max(1, this.snowyGiftHp);
      en.hitFlash = 0.08;
      this.sound.playEnemyHit();
      if (this.snowyGiftHp <= 0) {
        void this.flushSnowyGiftDamage();
      }
      return;
    }

    en.hp -= amount;
    en.hitFlash = 0.08;

    if (en.hp <= 0) {
      this.releaseToken(en);
      en.aiState = 'dying';
      en.deathTimer = 0.22;
      this.kills++;

      const nextCombo = registerComboKill(this.comboKills, this.stats.comboDuration);
      this.comboKills = nextCombo.comboKills;
      this.combo = nextCombo.combo;
      this.comboTimer = nextCombo.timer;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      const isBoss = en.type === 'boss' || en.type === 'santa_boss';
      const isIce = this.winterTheme || en.type === 'snowman' || en.type === 'frost_drone';

      // Competitive Rank Points below 3,700 RP; >=3,700 RP uses hardcore boss/PvP match delta
      const rawKillRp =
        this.rankPointsBeforeRun < 3700 && this.rankPoints < 3700
          ? computeKillRp(en.type, this.combo, this.gameMode)
          : 0;
      const rpGain = rawKillRp > 0 ? applyCompanionRpBonus(rawKillRp, this.companions.equipped) : 0;
      if (rpGain > 0) {
        const prevRp = this.rankPoints;
        this.rankPoints += rpGain;
        this.runRpEarned += rpGain;
        this.checkRankUpProgress(prevRp);
      }

      this.sound.playEnemyShatter(heavy || isBoss);
      this.trauma = Math.min(1, this.trauma + (isBoss ? 0.55 : heavy ? 0.18 : 0.09));
      if (isBoss || heavy) {
        this.hitstopTimer = isBoss ? 0.065 : 0.032;
      }

      this.spawnBurst(en.x, en.y, en.color, isBoss ? 34 : 16, isBoss ? 420 : 280);
      this.spawnBurst(en.x, en.y, isIce ? '#a5f3fc' : '#ffffff', isBoss ? 14 : 6, 220);

      const isEvent = this.gameMode === 'event';
      const coinCount =
        en.type === 'santa_boss'
          ? 14
          : isBoss
          ? 10
          : en.type === 'gift_pinata'
          ? 5
          : isEvent
          ? 3
          : en.type === 'charger' || en.type === 'orbiter'
          ? 2
          : 1;

      for (let i = 0; i < coinCount; i++) {
        const coin = this.coins.acquire();
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 140;
        coin.x = en.x;
        coin.y = en.y;
        coin.vx = Math.cos(a) * spd;
        coin.vy = Math.sin(a) * spd;
        coin.baseValue = isBoss ? (isEvent ? 65 : 4) : en.type === 'gift_pinata' ? 45 : en.tonBase;
        coin.life = 22;
        coin.phase = Math.random() * Math.PI * 2;
        coin.magnetized = false;
      }

      // Drop collectible Winter Gift Boxes in Event mode
      if (isEvent) {
        const boxDrops =
          en.type === 'santa_boss'
            ? 3
            : en.type === 'gift_pinata'
            ? 1
            : Math.random() < 0.22
            ? 1
            : 0;
        for (let i = 0; i < boxDrops; i++) {
          const box = this.giftBoxes.acquire();
          const a = Math.random() * Math.PI * 2;
          const spd = 70 + Math.random() * 110;
          box.x = en.x;
          box.y = en.y;
          box.vx = Math.cos(a) * spd;
          box.vy = Math.sin(a) * spd;
          box.life = 28;
          box.phase = Math.random() * Math.PI * 2;
          box.magnetized = false;
        }
      }
    } else {
      this.sound.playEnemyHit();
    }
  }

  private damagePlayer(amount: number): void {
    if (this.gameState !== 'playing' || this.localDowned) return;
    if (this.gameMode !== 'duel' && this.invulnTimer > 0) return;

    let incomingAmount = amount;
    if ((this.stats.companionShield ?? 0) > 0) {
      const compBuffs = getCompanionBuffs(this.stats.equippedCompanion ?? this.companions.equipped);
      const wolfShield = applyPlasmaWolfShieldDamage(
        this.stats.companionShield ?? 0,
        this.companionShieldCooldown,
        compBuffs.shieldRechargeSec || 12,
        incomingAmount
      );
      if (wolfShield.absorbed > 0) {
        this.stats = {
          ...this.stats,
          companionShield: wolfShield.nextShield,
        };
        this.companionShieldCooldown = wolfShield.nextCooldown;
        this.spawnBurst(this.px, this.py, '#c084fc', 10, 210);
        incomingAmount = wolfShield.remainingDamage;
        if (incomingAmount <= 0) {
          this.invulnTimer = this.gameMode === 'duel' ? 0.04 : 0.48;
          this.playerHitFlash = 0.1;
          this.trauma = Math.min(1, this.trauma + 0.14);
          this.sound.playPlayerHurt();
          this.emitHud();
          return;
        }
      }
    }

    const result = applyPlayerDamage(
      this.stats.hp,
      this.stats.shield,
      incomingAmount,
      this.stats.armorReductionPct
    );
    this.stats = {
      ...this.stats,
      hp: result.hp,
      shield: result.shield,
    };
    this.comboKills = result.comboKills;
    this.combo = result.combo;
    this.comboTimer = 0;

    this.invulnTimer = this.gameMode === 'duel' ? 0.04 : 0.65;
    this.playerHitFlash = 0.16;
    this.trauma = Math.min(1, this.trauma + (result.hullHit ? 0.42 : 0.22));
    this.hitstopTimer = this.gameMode === 'duel' ? 0 : 0.04;
    this.sound.playPlayerHurt();
    this.spawnBurst(this.px, this.py, result.hullHit ? '#ff2a85' : '#39ff14', 12, 240);

    if (this.stats.hp <= 0) {
      if (this.gameMode === 'duel') {
        this.finishDuelRun(false);
      } else if (
        this.gameMode === 'coop' &&
        this.coopRemoteActiveList.some((a) => !a.downed)
      ) {
        this.localDowned = true;
        this.localDownedTimer = 14;
        this.localReviveProgress = 0;
        this.pushLocalCoopPlayerState();
        this.emitHud();
      } else {
        this.handleGameOver();
      }
    } else {
      this.emitHud();
    }
  }

  private finishDuelRun(won: boolean): void {
    if (this.duelFinished) return;
    this.duelFinished = true;
    const duelId = this.duelId ?? '';
    const oppName = this.remotePlayer.nickname || 'Raqib';
    const oppFighter = this.remotePlayer.equippedFighter;

    if (duelId) {
      if (!won) {
        this.pushLocalDuelPlayerState(true);
        if (this.remotePlayer.uid) {
          void firebaseService.finishDuelMatch(duelId, this.remotePlayer.uid);
        }
      } else if (this.duelLocalUid) {
        void firebaseService.finishDuelMatch(duelId, this.duelLocalUid);
      }
    }

    this.cleanupDuel();
    this.clearInputs();

    const rpBefore = this.rankPoints;
    const rawDuel = computeDuelRewards(won, rpBefore);
    const rewardTon = applyCompanionCoinBonus(rawDuel.rewardTon, this.companions.equipped);
    const rewardRp =
      rawDuel.rewardRp > 0
        ? applyCompanionRpBonus(rawDuel.rewardRp, this.companions.equipped)
        : rawDuel.rewardRp;
    this.totalTonLifetime += rewardTon;
    this.rankPoints = applySignedRpDelta(rpBefore, rewardRp);
    this.runRpEarned = rewardRp;
    this.matchesPlayed += 1;
    if (won) {
      this.realWins += 1;
    }
    if (rewardRp > 0) {
      this.checkRankUpProgress(rpBefore);
    } else {
      this.enforceZavoyevatelEligibility();
    }

    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    if (won) {
      this.sound.playWaveClear();
      this.sound.playShopPurchase();
    } else {
      this.sound.playEnemyShatter(true);
    }

    this.setState('gameover');
    this.emitHud();
    this.callbacks.onDuelComplete?.({
      duelId,
      won,
      opponentNickname: oppName,
      opponentFighter: oppFighter,
      rewardTon,
      rewardRp,
      rankPointsBefore: rpBefore,
      rankPointsAfter: this.rankPoints,
      totalTonLifetime: this.totalTonLifetime,
    });
  }

  private finishEventRun(victory: boolean): void {
    this.clearInputs();
    const now = Date.now();
    const currentSaved = this.getSavedSummary();
    const { summary, nextProgress } = rollEventRewards(
      this.giftBoxesCollected,
      victory,
      this.runTonEarned,
      this.kills,
      currentSaved,
      now
    );

    this.totalTonLifetime = nextProgress.totalTon;
    this.permanentUpgrades = { ...nextProgress.permanentUpgrades };
    this.eventNextAvailableAt = nextProgress.eventNextAvailableAt;
    this.stats = createInitialPlayerStats(
      this.selectedClass,
      this.permanentUpgrades,
      this.kopus,
      this.vehicles,
      this.companions
    );
    this.ghostHp = this.stats.hp;
    this.companionShieldCooldown = 0;
    this.companionRegenPulseTimer = 0;

    this.matchesPlayed += 1;
    this.persistProgress();
    this.sound.playEventChestOpen();
    this.setState('gameover');
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
    this.callbacks.onEventComplete(summary);
  }

  private handleGameOver(): void {
    if (this.gameMode === 'duel') {
      this.finishDuelRun(false);
      return;
    }
    if (this.gameMode === 'event') {
      this.finishEventRun(false);
      return;
    }
    if (this.gameMode === 'snowy_gift') {
      if (this.snowyGiftPendingDamage > 0 && !this.snowyGiftFinished) {
        void this.flushSnowyGiftDamage();
      }
    }

    const modeForSummary = this.gameMode;
    this.cleanupCoop();
    this.cleanupSnowyGiftRoom();
    this.clearInputs();
    this.clearGoldenTrail();
    this.clearVehicleTrail();
    this.sound.playEnemyShatter(true);
    if (
      (modeForSummary === 'arena' || modeForSummary === 'coop') &&
      this.rankPointsBeforeRun >= 3700 &&
      !this.bossClearedThisRun
    ) {
      const lossDelta = computeHardcoreMatchRpDelta({
        currentRp: this.rankPoints,
        won: false,
        baseLoss: this.wave <= 2 ? 40 : 30,
      });
      this.rankPoints = applySignedRpDelta(this.rankPoints, lossDelta);
      this.runRpEarned += lossDelta;
      this.enforceZavoyevatelEligibility();
    }

    this.runScore = computeRunScore({
      wave: this.wave,
      kills: this.kills,
      runTonEarned: this.runTonEarned,
    });
    const isCompetitiveEnd = modeForSummary !== 'snowy_gift';
    const isNewBestWave = modeForSummary !== 'snowy_gift' && this.wave > this.bestWave;
    if (isNewBestWave) {
      this.bestWave = this.wave;
    }
    if (isCompetitiveEnd && this.runScore > this.bestScore) {
      this.bestScore = this.runScore;
    }
    this.cyberEntryTimer = 0;
    this.newRecordBanner = null;
    this.newRecordBannerTimer = 0;
    this.matchesPlayed += 1;
    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);

    const summary: RunSummary = {
      classId: this.stats.classId,
      gameMode: modeForSummary,
      waveReached: this.wave,
      bestWave: this.bestWave,
      kills: this.kills,
      maxCombo: this.maxCombo,
      runTonEarned: this.runTonEarned,
      totalTonLifetime: this.totalTonLifetime,
      isNewBestWave,
      rankPointsBefore: this.rankPointsBeforeRun,
      rankPointsEarned: this.runRpEarned,
      rankPointsAfter: this.rankPoints,
    };

    this.setState('gameover');
    this.emitHud();
    this.callbacks.onGameOver(summary);
  }

  private async flushSnowyGiftDamage(): Promise<void> {
    if (this.snowyGiftFinished || this.snowyGiftPendingDamage <= 0 || !this.snowyGiftRoundId) {
      return;
    }
    const delta = this.snowyGiftPendingDamage;
    this.snowyGiftPendingDamage = 0;

    const res = await firebaseService.dealSnowyGiftDamage({
      roundId: this.snowyGiftRoundId,
      damageDelta: delta,
      playerShortId: this.playerId,
      playerNickname: this.nickname,
    });
    if (!res) {
      this.snowyGiftPendingDamage += delta;
      return;
    }
    if (res.personalDamage > this.snowyGiftPersonalDamage) {
      this.snowyGiftPersonalDamage = res.personalDamage;
    }
    this.snowyGiftHp = Math.max(0, res.remainingHp);

    if (res.finishedSummary && !this.snowyGiftFinished) {
      this.snowyGiftFinished = true;
      this.cleanupSnowyGiftRoom();
      this.clearInputs();
      this.clearGoldenTrail();
      this.clearVehicleTrail();
      this.sound.playEventChestOpen();
      this.sound.playWaveClear();
      this.spawnBurst(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 40, '#ffd500', 42, 460);
      this.spawnBurst(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 40, '#38bdf8', 30, 380);
      this.setState('gameover');
      this.emitHud();
      this.callbacks.onSnowyGiftComplete?.(res.finishedSummary);
    }
  }

  private completeSnowyGiftFromServer(
    meta: SnowyGiftMeta,
    topDamageers: SnowyGiftDamageEntry[],
    selfUid: string
  ): void {
    if (this.snowyGiftFinished) return;
    this.snowyGiftFinished = true;
    this.snowyGiftPendingDamage = 0;
    this.snowyGiftHp = 0;

    const sorted = topDamageers
      .slice()
      .sort((a, b) => b.damage - a.damage || a.updatedAt - b.updatedAt);
    const mineIdx = sorted.findIndex((e) => e.uid === selfUid);
    const topRank = mineIdx >= 0 && mineIdx < 3 ? mineIdx + 1 : null;
    const isFinalBlow = Boolean(meta.winnerUid && meta.winnerUid === selfUid);
    const personalDamage = Math.max(
      this.snowyGiftPersonalDamage,
      mineIdx >= 0 ? sorted[mineIdx].damage : 0
    );

    let rewardTon = 0;
    let rewardRp = 0;
    if (isFinalBlow) {
      rewardTon = SNOWY_GIFT_LAST_HIT_TON;
      rewardRp = SNOWY_GIFT_LAST_HIT_RP;
    } else if (topRank !== null) {
      rewardTon = SNOWY_GIFT_TOP3_TON;
      rewardRp = SNOWY_GIFT_TOP3_RP;
    } else if (personalDamage >= 50_000) {
      rewardTon = SNOWY_GIFT_PARTICIPANT_TON;
      rewardRp = SNOWY_GIFT_PARTICIPANT_RP;
    }
    if (rewardTon > 0) {
      rewardTon = applyCompanionCoinBonus(rewardTon, this.companions.equipped);
    }
    if (rewardRp > 0) {
      rewardRp = applyCompanionRpBonus(rewardRp, this.companions.equipped);
    }

    this.cleanupSnowyGiftRoom();
    this.clearInputs();
    this.clearGoldenTrail();
    this.clearVehicleTrail();
    this.sound.playEventChestOpen();
    this.setState('gameover');
    this.emitHud();
    this.callbacks.onSnowyGiftComplete?.({
      roundId: meta.roundId,
      winnerNickname: meta.winnerNickname || 'Chempion',
      winnerShortId: meta.winnerShortId || '----',
      personalDamage,
      isFinalBlow,
      topRank,
      rewardTon,
      rewardRp,
      topDamageers: sorted.slice(0, 5),
      nextOpenAt: meta.nextOpenAt,
      broadcastMessage:
        meta.broadcastMessage ||
        `SNOWY GIFT YORILDI! ${meta.winnerNickname || 'Chempion'} so'nggi zarbani berdi!`,
    });
  }

  private updateCoins(dt: number): void {
    const magnetRadiusSq = this.stats.pickupRadius * this.stats.pickupRadius;
    const rankBonusPct = getRankForPoints(this.rankPoints).current.tonBonusPct;

    for (const c of this.coins.items) {
      if (!c.active) continue;
      c.life -= dt;
      c.phase += dt * 5;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }

      const dx = this.px - c.x;
      const dy = this.py - c.y;
      const distSq = dx * dx + dy * dy;

      if (distSq <= magnetRadiusSq || c.magnetized) {
        c.magnetized = true;
        const dist = Math.max(1, Math.sqrt(distSq));
        const pullSpeed = 580 + (this.stats.pickupRadius - Math.min(this.stats.pickupRadius, dist)) * 1.4;
        c.vx = (dx / dist) * pullSpeed;
        c.vy = (dy / dist) * pullSpeed;
      } else {
        c.vx *= Math.pow(0.08, dt);
        c.vy *= Math.pow(0.08, dt);
      }

      c.x = Math.max(20, Math.min(ARENA_WIDTH - 20, c.x + c.vx * dt));
      c.y = Math.max(20, Math.min(ARENA_HEIGHT - 20, c.y + c.vy * dt));

      if (distSq <= 28 * 28) {
        c.active = false;
        const baseGained = computeTonDropAmount(c.baseValue, this.combo, rankBonusPct);
        const gained = applyCompanionCoinBonus(baseGained, this.companions.equipped);
        this.tonBalance += gained;
        this.runTonEarned += gained;
        this.totalTonLifetime += gained;

        this.persistProgress();

        this.sound.playTonPickup(this.combo);
        this.spawnBurst(c.x, c.y, '#ffd500', 5, 140);

        const ft = this.floatingTexts.acquire();
        ft.x = c.x;
        ft.y = c.y - 10;
        ft.z = 32;
        ft.vy = -52;
        ft.text = this.combo > 1 ? `+${gained} TON x${this.combo}!` : `+${gained} TON`;
        ft.color = this.combo >= 5 ? '#00f5ff' : '#ffd500';
        ft.life = 0.85;
        ft.maxLife = 0.85;
        ft.scale = this.combo >= 5 ? 1.15 : 1;
      }
    }

    // Collectible Gift Boxes (Event mode)
    for (const box of this.giftBoxes.items) {
      if (!box.active) continue;
      box.life -= dt;
      box.phase += dt * 4;
      if (box.life <= 0) {
        box.active = false;
        continue;
      }
      const dx = this.px - box.x;
      const dy = this.py - box.y;
      const distSq = dx * dx + dy * dy;

      if (distSq <= magnetRadiusSq * 1.25 || box.magnetized) {
        box.magnetized = true;
        const dist = Math.max(1, Math.sqrt(distSq));
        box.vx = (dx / dist) * 600;
        box.vy = (dy / dist) * 600;
      } else {
        box.vx *= Math.pow(0.08, dt);
        box.vy *= Math.pow(0.08, dt);
      }

      box.x = Math.max(24, Math.min(ARENA_WIDTH - 24, box.x + box.vx * dt));
      box.y = Math.max(24, Math.min(ARENA_HEIGHT - 24, box.y + box.vy * dt));

      if (distSq <= 34 * 34) {
        box.active = false;
        this.giftBoxesCollected++;
        this.sound.playGiftPickup();
        this.spawnBurst(box.x, box.y, '#ffd500', 10, 220);
        this.spawnBurst(box.x, box.y, '#ef4444', 6, 160);

        const ft = this.floatingTexts.acquire();
        ft.x = box.x;
        ft.y = box.y - 12;
        ft.z = 38;
        ft.vy = -56;
        ft.text = "+1 SOVG'A QUTISI!";
        ft.color = '#ffd500';
        ft.life = 1.05;
        ft.maxLife = 1.05;
        ft.scale = 1.15;
        this.emitHud();
      }
    }
  }

  private updateSnowflakes(dt: number): void {
    const w = this.width + 60;
    const h = this.height + 60;
    for (let i = 0; i < this.snowflakes.length; i++) {
      const sf = this.snowflakes[i];
      sf.driftPhase += dt * 1.8;
      sf.y += sf.speedY * dt;
      sf.x += Math.sin(sf.driftPhase) * 24 * dt;
      if (sf.y > h) {
        sf.y = -14;
        sf.x = Math.random() * w;
      }
      if (sf.x < -30) sf.x = w - 10;
      else if (sf.x > w) sf.x = -20;
    }
  }

  private updateVisualPools(dt: number): void {
    for (const tm of this.trackMarks.items) {
      if (!tm.active) continue;
      tm.life -= dt;
      if (tm.life <= 0) tm.active = false;
    }

    for (const p of this.particles.items) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.kind !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z = Math.max(0, p.z + p.vz * dt);
        p.vz -= 45 * dt;
        const dragFactor = Math.pow(p.drag, dt * 60);
        p.vx *= dragFactor;
        p.vy *= dragFactor;
        p.angle += p.vAngle * dt;
      }
    }

    for (const ft of this.floatingTexts.items) {
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.z += 22 * dt;
    }

    for (const beam of this.beams.items) {
      if (!beam.active) continue;
      beam.life -= dt;
      if (beam.life <= 0) beam.active = false;
    }

    for (const g of this.dashGhosts.items) {
      if (!g.active) continue;
      g.life -= dt;
      if (g.life <= 0) g.active = false;
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles.acquire();
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      p.x = x;
      p.y = y;
      p.z = 14 + Math.random() * 14;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd;
      p.vz = 30 + Math.random() * 90;
      p.life = 0.25 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.size = 2.2 + Math.random() * 3.5;
      p.color = color;
      p.drag = 0.91;
      p.kind = Math.random() > 0.35 ? 'spark' : 'shard';
      p.angle = a;
      p.vAngle = (Math.random() - 0.5) * 14;
    }
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): Enemy | null {
    let best: Enemy | null = null;
    let bestSq = maxRange * maxRange;
    for (const en of this.enemies.items) {
      if (!en.active || en.aiState === 'dying') continue;
      const dx = en.x - x;
      const dy = en.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestSq) {
        bestSq = dSq;
        best = en;
      }
    }
    return best;
  }

  private countAliveEnemies(): number {
    let c = 0;
    for (const en of this.enemies.items) {
      if (en.active && en.aiState !== 'dying') c++;
    }
    return c;
  }

  private emitHud(): void {
    let isBossActive = false;
    let bossHpRatio = 0;
    let bossLabel = 'KIBER-BOSS';
    if (this.gameMode === 'snowy_gift') {
      isBossActive = true;
      bossHpRatio = Math.max(0, Math.min(1, this.snowyGiftHp / Math.max(1, this.snowyGiftMaxHp)));
      bossLabel = 'SNOWY GIFT QUTISI (5M HP)';
    } else {
      for (const en of this.enemies.items) {
        if (en.active && (en.type === 'boss' || en.type === 'santa_boss') && en.aiState !== 'dying') {
          isBossActive = true;
          bossHpRatio = Math.max(0, en.hp / en.maxHp);
          bossLabel = en.type === 'santa_boss' ? 'QORBOBO BOSS' : 'KIBER-BOSS';
          break;
        }
      }
    }

    const coopAllies: CoopAllyHud[] =
      this.gameMode === 'coop'
        ? this.coopRemoteActiveList.map((a) => ({
            uid: a.uid,
            nickname: a.nickname,
            classId: a.equippedFighter,
            hp: Math.round(a.hp),
            maxHp: Math.round(a.maxHp),
            shield: Math.round(a.shield),
            maxShield: Math.round(a.maxShield),
            downed: a.downed,
            reviveProgress: a.assistReviveProgress,
            kills: a.kills,
            slotIndex: a.slotIndex,
          }))
        : [];
    const coopAlly: CoopAllyHud | null = coopAllies[0] ?? null;

    const duelOpponent: DuelOpponentHud | null =
      this.gameMode === 'duel' && this.remotePlayer.active
        ? {
            uid: this.remotePlayer.uid,
            nickname: this.remotePlayer.nickname,
            classId: this.remotePlayer.equippedFighter,
            hp: Math.round(this.remotePlayer.hp),
            maxHp: Math.round(this.remotePlayer.maxHp),
            shield: Math.round(this.remotePlayer.shield),
            maxShield: Math.round(this.remotePlayer.maxShield),
            rankPoints: this.remotePlayer.rankPoints,
            rankTier: this.remotePlayer.rankTier,
          }
        : null;

    const remainingCount =
      this.gameMode === 'coop' && !this.coopIsHost
        ? Math.max(this.coopRemoteEnemiesRemaining, this.countAliveEnemies())
        : this.spawnQueue.length + this.countAliveEnemies();

    this.callbacks.onHudUpdate({
      hp: Math.round(this.stats.hp),
      maxHp: Math.round(this.stats.maxHp),
      ghostHp: Math.round(this.ghostHp),
      shield: Math.round(this.stats.shield),
      maxShield: Math.round(this.stats.maxShield),
      armorReductionPct: this.stats.armorReductionPct,
      kopusId: this.stats.kopusId,
      kopusLevel: this.stats.kopusLevel,
      wave: this.wave,
      enemiesRemaining: remainingCount,
      tonBalance: Math.round(this.tonBalance),
      runTonEarned: Math.round(this.runTonEarned),
      totalTonLifetime: Math.round(this.totalTonLifetime),
      ucBalance: Math.round(this.uc),
      bestWave: this.bestWave,
      bestScore: this.bestScore,
      runScore: this.runScore,
      realWins: this.realWins,
      combo: this.combo,
      comboKills: this.comboKills,
      comboRatio: this.stats.comboDuration > 0 ? Math.max(0, Math.min(1, this.comboTimer / this.stats.comboDuration)) : 0,
      dashRatio: this.stats.dashCooldown > 0 ? Math.max(0, Math.min(1, 1 - this.dashCooldownTimer / this.stats.dashCooldown)) : 1,
      novaCharges: this.stats.novaCharges,
      maxNovaCharges: this.stats.maxNovaCharges,
      partnerLevel: 0,
      autoAim: this.autoAim,
      muted: this.sound.isMuted(),
      bgmEnabled: this.sound.isBgmEnabled(),
      graphicsMode: this.graphicsMode,
      winterTheme: this.winterTheme,
      gameMode: this.gameMode,
      giftBoxesCollected: this.giftBoxesCollected,
      rankPoints: this.rankPoints,
      runRpEarned: this.runRpEarned,
      isZavoyevatel: this.isZavoyevatel,
      isBossActive,
      bossHpRatio,
      bossLabel,
      snowyGiftHp: this.snowyGiftHp,
      snowyGiftMaxHp: this.snowyGiftMaxHp,
      snowyGiftPersonalDmg: this.snowyGiftPersonalDamage,
      snowyGiftTopDamageers: this.snowyGiftTopDamageers,
      snowyGiftPlayersCount:
        this.gameMode === 'snowy_gift' ? 1 + this.snowyRemoteActiveList.length : 1,
      waveBannerText: this.waveBannerText,
      waveBannerSubtext: this.waveBannerSubtext,
      waveBannerKind: this.waveBannerKind,
      rankUpBanner: this.rankUpBanner,
      newRecordBanner: this.newRecordBanner,
      cyberEntryProgress:
        this.cyberEntryTimer > 0
          ? Math.max(0, Math.min(1, 1 - this.cyberEntryTimer / this.CYBER_ENTRY_DURATION))
          : 1,
      localDowned: this.localDowned,
      localReviveProgress: this.localReviveProgress,
      coopRoomCode: this.coopRoomCode,
      coopAlly,
      coopAllies,
      coopPlayerCount:
        this.gameMode === 'coop' ? 1 + this.coopRemoteActiveList.length : 1,
      coopMaxPlayers: COOP_MAX_PLAYERS,
      coopLocalKills: this.kills,
      duelId: this.duelId,
      duelOpponent,
      playerId: this.playerId,
      playerNickname: this.nickname,
      equippedFighter: this.stats.classId,
      equippedVehicle: this.stats.equippedVehicle,
      vehicleLevel: this.stats.vehicleLevel,
      equippedCompanion: this.companions.equipped,
      companionShield: Math.round(this.stats.companionShield ?? 0),
      companionShieldMax: Math.round(this.stats.companionShieldMax ?? 0),
      companionShieldCooldown: Number(this.companionShieldCooldown.toFixed(1)),
      companionAbilityActive:
        this.companions.equipped === 'spark_drone'
          ? this.stats.hp < this.stats.maxHp
          : this.companions.equipped === 'plasma_wolf'
          ? (this.stats.companionShield ?? 0) > 0
          : true,
      vehicleAbilityRatio:
        this.VEHICLE_ABILITY_COOLDOWN > 0
          ? Math.max(0, Math.min(1, 1 - this.vehicleAbilityCooldownTimer / this.VEHICLE_ABILITY_COOLDOWN))
          : 1,
      vehicleAbilityActiveRatio:
        this.VEHICLE_ABILITY_DURATION > 0
          ? Math.max(0, Math.min(1, this.vehicleAbilityActiveTimer / this.VEHICLE_ABILITY_DURATION))
          : 0,
      speedKmh: Math.round(Math.hypot(this.pvx, this.pvy) * 0.42),
    });
  }

  private checkRankUpProgress(prevRp: number): void {
    const res = evaluatePubgRankRewards(prevRp, this.rankPoints, this.claimedRankTiers);
    this.claimedRankTiers = res.nextClaimedTiers;
    const ev = res.event;
    if (!ev) return;

    if (res.totalBonusTon > 0) {
      this.tonBalance += res.totalBonusTon;
      this.runTonEarned += res.totalBonusTon;
      this.totalTonLifetime += res.totalBonusTon;
    }
    if (ev.shieldBoost > 0 || ev.damageBoostPct > 0) {
      this.stats = {
        ...this.stats,
        maxShield: this.stats.maxShield + ev.shieldBoost,
        shield: this.stats.shield + ev.shieldBoost,
        damageMultiplier:
          ev.damageBoostPct > 0
            ? +(this.stats.damageMultiplier * (1 + ev.damageBoostPct / 100)).toFixed(3)
            : this.stats.damageMultiplier,
      };
    }

    this.rankUpBanner = ev;
    this.rankUpBannerTimer = 4.6;
    this.sound.playWaveClear();
    this.sound.playShopPurchase();

    const ring = this.particles.acquire();
    ring.x = this.px;
    ring.y = this.py;
    ring.z = 16;
    ring.vx = 0;
    ring.vy = 0;
    ring.vz = 0;
    ring.life = 0.7;
    ring.maxLife = 0.7;
    ring.size = 185;
    ring.color = ev.tier >= 6 ? '#ffd500' : '#00f5ff';
    ring.drag = 1;
    ring.kind = 'ring';
    ring.angle = 0;
    ring.vAngle = 0;

    this.spawnBurst(this.px, this.py, '#ffd500', 24, 340);

    const ft = this.floatingTexts.acquire();
    ft.x = this.px;
    ft.y = this.py - 40;
    ft.z = 52;
    ft.vy = -44;
    ft.text = ev.titleUnlocked
      ? '★ ZAVOYEVATEL ★'
      : `YANGI UNVON: ${ev.rankName}!`;
    ft.color = '#ffd500';
    ft.life = 1.9;
    ft.maxLife = 1.9;
    ft.scale = 1.18;

    const saved = this.persistProgress();
    void firebaseService.writeProgressImmediate(saved);
    this.callbacks.onStatsChange(this.stats, this.tonBalance);
    this.emitHud();
  }

  // ==================== RENDERING (2D CLASSIC & 3D PERSPECTIVE) ====================
  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const shakeMag = this.trauma * this.trauma * 15;
    this.shakeX = (Math.random() * 2 - 1) * shakeMag;
    this.shakeY = (Math.random() * 2 - 1) * shakeMag;

    if (this.graphicsMode === '3d') {
      this.renderScene3D(ctx);
    } else {
      this.renderScene2D(ctx);
    }

    if (this.shouldRenderSnow()) {
      this.renderSnowflakes(ctx);
    }

    // Critical low-HP peripheral vignette (cached gradient scaled by pulse alpha for zero per-frame GC)
    if (this.gameState === 'playing' && this.stats.hp / this.stats.maxHp <= 0.3 && this.lowHpVignetteGrad) {
      const pulse = 0.22 + Math.sin(this.ambientTime * 7) * 0.1;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = this.lowHpVignetteGrad;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    // Fast Auto-Completing Cyberpunk Entry Scan / Pulse (0.9s deltaTime smooth)
    if (this.gameState === 'playing' && this.cyberEntryTimer > 0) {
      const progress = Math.max(0, Math.min(1, 1 - this.cyberEntryTimer / this.CYBER_ENTRY_DURATION));
      const fadeOut = progress < 0.72 ? 1 : Math.max(0, (1 - progress) / 0.28);
      const scanY = progress * (this.height + 40) - 20;
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const maxRadius = Math.hypot(cx, cy) * 0.85;
      const ringRadius = 26 + progress * maxRadius;

      ctx.save();
      // Subtle translucent cyan-navy veil that fades cleanly away
      ctx.globalAlpha = 0.24 * fadeOut;
      ctx.fillStyle = '#04091a';
      ctx.fillRect(0, 0, this.width, this.height);

      // Expanding neon cyber ring centered on player arena
      ctx.globalAlpha = 0.65 * fadeOut;
      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.38 * fadeOut;
      ctx.strokeStyle = '#ffe600';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      // Horizontal neon laser scan sweep
      const scanGrad = ctx.createLinearGradient(0, scanY - 46, 0, scanY + 6);
      scanGrad.addColorStop(0, 'rgba(0, 245, 255, 0)');
      scanGrad.addColorStop(0.75, 'rgba(0, 245, 255, 0.22)');
      scanGrad.addColorStop(1, 'rgba(255, 230, 0, 0.78)');
      ctx.globalAlpha = fadeOut;
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanY - 46, this.width, 52);

      ctx.fillStyle = '#00f5ff';
      ctx.fillRect(0, scanY, this.width, 2);
      ctx.restore();
    }
  }

  private renderSnowflakes(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (let i = 0; i < this.snowflakes.length; i++) {
      const sf = this.snowflakes[i];
      if (sf.x > this.width + 20 || sf.y > this.height + 20) continue;
      ctx.globalAlpha = sf.alpha;
      ctx.fillStyle = i % 4 === 0 ? '#a5f3fc' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sf.x, sf.y, sf.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSantaHat2D(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Red cone tilted playfully
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(1, -15);
    ctx.lineTo(9, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White fur trim
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-9.5, -3.5, 19, 4.6, 2.3);
    ctx.fill();

    // White pom-pom
    ctx.beginPath();
    ctx.arc(1.5, -15.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSantaHat3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    wz: number,
    scale = 1
  ): void {
    const pBase = this.projectPoint(wx, wy, wz, this.pScratchA);
    this.drawSantaHat2D(ctx, pBase.x, pBase.y, scale * pBase.s);
  }

  private getArenaPalette(): ArenaMapVisualPalette {
    return ARENA_MAP_PALETTES[this.selectedArenaMap] ?? ARENA_MAP_PALETTES.kiber_taktik;
  }

  private shouldRenderSnow(): boolean {
    return (
      this.selectedArenaMap === 'qishki_neon' ||
      this.selectedArenaMap === 'muzli_qala' ||
      (this.winterTheme && this.selectedArenaMap === 'kiber_taktik')
    );
  }

  private shouldRenderFestiveProps(): boolean {
    return (
      this.winterTheme &&
      (this.selectedArenaMap === 'kiber_taktik' || this.selectedArenaMap === 'qishki_neon')
    );
  }

  private getSkyGradientForMap(mapTheme: ArenaMapId): CanvasGradient {
    let cached = this.skyGradMapCache.get(mapTheme);
    if (!cached) {
      const palette = ARENA_MAP_PALETTES[mapTheme] ?? ARENA_MAP_PALETTES.kiber_taktik;
      cached = this.ctx.createLinearGradient(0, 0, 0, Math.max(320, this.height));
      cached.addColorStop(0, palette.skyTop);
      cached.addColorStop(0.48, palette.skyMid);
      cached.addColorStop(1, palette.skyBot);
      this.skyGradMapCache.set(mapTheme, cached);
    }
    return cached;
  }

  // -------------------- CLASSIC 2D MODE --------------------
  private renderScene2D(ctx: CanvasRenderingContext2D): void {
    const palette = this.getArenaPalette();
    ctx.fillStyle = palette.outerBg;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.translate(
      Math.round(this.width / 2 - this.camX + this.shakeX),
      Math.round(this.height / 2 - this.camY + this.shakeY)
    );

    this.renderCyberGrid2D(ctx);
    this.renderArenaBorders2D(ctx);
    if (this.shouldRenderFestiveProps()) {
      this.renderFestiveProps2D(ctx);
    }
    if (this.gameMode === 'duel' && this.gameState !== 'title') {
      this.renderDuelObstacles2D(ctx);
    }

    if (this.gameState === 'title') {
      this.renderTitleShowcase2D(ctx);
      this.renderParticles2D(ctx);
      ctx.restore();
      return;
    }

    this.renderTrackMarks2D(ctx);
    this.renderCoins2D(ctx);
    this.renderGiftBoxes2D(ctx);
    this.renderDashGhosts2D(ctx);
    this.renderTelegraphs2D(ctx);
    this.renderBeams2D(ctx);
    this.renderPlayerBullets2D(ctx);
    this.renderEnemyBullets2D(ctx);
    this.renderEnemies2D(ctx);
    if (this.gameMode === 'coop' && this.coopRemoteActiveList.length > 0) {
      this.renderCoopRemotePlayers2D(ctx);
    } else if (this.gameMode === 'duel' && this.remotePlayer.active) {
      this.renderRemotePlayer2D(ctx);
    }
    if (this.gameMode === 'snowy_gift' && this.snowyRemoteActiveList.length > 0) {
      this.renderSnowyRemotePlayers2D(ctx);
    }
    this.drawVehicleTrail2D(ctx);
    this.drawGoldenTrail2D(ctx);
    this.renderPlayer2D(ctx);
    this.renderParticles2D(ctx);
    this.renderFloatingTexts2D(ctx);

    ctx.restore();
  }

  private renderDuelObstacles2D(ctx: CanvasRenderingContext2D): void {
    const palette = this.getArenaPalette();
    ctx.save();
    for (let i = 0; i < DUEL_COVER_OBSTACLES.length; i++) {
      const ob = DUEL_COVER_OBSTACLES[i];
      const left = ob.x - ob.w * 0.5;
      const top = ob.y - ob.h * 0.5;
      const accent = ob.kind === 'pillar' ? palette.wallBackColor : ob.kind === 'wall' ? palette.wallSideColor : '#38bdf8';

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.fillRect(left + 6, top + 8, ob.w, ob.h);

      // Base cover block
      ctx.fillStyle = ob.kind === 'pillar' ? palette.pillarTopFill : palette.wallBodyFill;
      ctx.strokeStyle = accent;
      ctx.lineWidth = ob.kind === 'pillar' ? 2.6 : 2;
      ctx.fillRect(left, top, ob.w, ob.h);
      ctx.strokeRect(left, top, ob.w, ob.h);

      if (ob.kind === 'crate') {
        // Cyberpunk steel crate X-brace + corner bolts
        ctx.strokeStyle = this.hexToRgba(accent, 0.42);
        ctx.lineWidth = 1.6;
        ctx.strokeRect(left + 6, top + 6, ob.w - 12, ob.h - 12);
        ctx.beginPath();
        ctx.moveTo(left + 8, top + 8);
        ctx.lineTo(left + ob.w - 8, top + ob.h - 8);
        ctx.moveTo(left + ob.w - 8, top + 8);
        ctx.lineTo(left + 8, top + ob.h - 8);
        ctx.stroke();

        ctx.fillStyle = accent;
        const inset = 9;
        for (const [bx, by] of [
          [left + inset, top + inset],
          [left + ob.w - inset, top + inset],
          [left + inset, top + ob.h - inset],
          [left + ob.w - inset, top + ob.h - inset],
        ]) {
          ctx.beginPath();
          ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (ob.kind === 'wall') {
        // Tactical concrete cover plate with inner seam
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(left + 5, top + 5, Math.max(4, ob.w - 10), Math.max(4, ob.h - 10));
        ctx.strokeStyle = this.hexToRgba(accent, 0.55);
        ctx.lineWidth = 1.4;
        if (ob.w >= ob.h) {
          ctx.beginPath();
          ctx.moveTo(left + 10, ob.y);
          ctx.lineTo(left + ob.w - 10, ob.y);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(ob.x, top + 10);
          ctx.lineTo(ob.x, top + ob.h - 10);
          ctx.stroke();
        }
      } else {
        // Armored central tactical pillar core
        ctx.fillStyle = palette.pillarBaseFill;
        ctx.fillRect(left + 10, top + 10, ob.w - 20, ob.h - 20);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(left + 10, top + 10, ob.w - 20, ob.h - 20);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(ob.x, ob.y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderCyberGrid2D(ctx: CanvasRenderingContext2D): void {
    const gridStep = 80;
    const left = Math.max(0, Math.floor((this.camX - this.width / 2) / gridStep) * gridStep);
    const right = Math.min(ARENA_WIDTH, this.camX + this.width / 2 + gridStep);
    const top = Math.max(0, Math.floor((this.camY - this.height / 2) / gridStep) * gridStep);
    const bottom = Math.min(ARENA_HEIGHT, this.camY + this.height / 2 + gridStep);

    const mapTheme: ArenaMapId = this.selectedArenaMap ?? 'kiber_taktik';
    const palette = this.getArenaPalette();

    ctx.save();
    // 1. Base terrain fill based on selectedArenaMap
    ctx.fillStyle = palette.floor2d;
    ctx.fillRect(left, top, right - left, bottom - top);

    // 2. Distinct terrain markings, ice plates, road lanes, cracks, or obsidian gold emblems
    if (mapTheme === 'qishki_neon') {
      // Alternating frosted ice tiles + bright packed snow patches
      ctx.fillStyle = 'rgba(219, 234, 254, 0.14)';
      for (let x = Math.floor(left / 160) * 160; x <= right; x += 160) {
        for (let y = Math.floor(top / 160) * 160; y <= bottom; y += 160) {
          if (((x / 160 + y / 160) & 1) === 0) {
            ctx.fillRect(x + 4, y + 4, 152, 152);
          }
          const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const frac = seed - Math.floor(seed);
          if (frac > 0.32) {
            ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
            ctx.beginPath();
            ctx.ellipse(
              x + 80 + (frac - 0.5) * 45,
              y + 80 + (frac * 0.7 - 0.35) * 45,
              46 + frac * 30,
              26 + frac * 18,
              frac * Math.PI,
              0,
              Math.PI * 2
            );
            ctx.fill();
            ctx.fillStyle = 'rgba(219, 234, 254, 0.14)';
          }
        }
      }
    } else if (mapTheme === 'tungi_asfalt') {
      // Wet asphalt reflection strips + golden highway dashed lane markings + cyan side edges
      const laneStep = 240;
      const laneStart = Math.max(0, Math.floor(left / laneStep) * laneStep);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
      for (let x = laneStart; x <= right; x += laneStep) {
        ctx.fillRect(x + 20, top, 200, bottom - top);
      }
      // Cyan road borders
      ctx.fillStyle = 'rgba(0, 245, 255, 0.28)';
      for (let x = laneStart; x <= right; x += laneStep) {
        ctx.fillRect(x + 18, top, 3, bottom - top);
      }
      // Gold dashed road lane lines
      ctx.fillStyle = 'rgba(251, 191, 36, 0.52)';
      const dashTop = Math.floor(top / 80) * 80;
      for (let x = laneStart; x <= right; x += laneStep) {
        for (let y = dashTop; y <= bottom; y += 80) {
          ctx.fillRect(x + 117, y + 12, 6, 44);
        }
      }
      // Warm streetlamp glow pools
      for (let x = Math.floor(left / 480) * 480 + 120; x <= right; x += 480) {
        for (let y = Math.floor(top / 480) * 480 + 120; y <= bottom; y += 480) {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.10)';
          ctx.beginPath();
          ctx.arc(x, y, 88, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (mapTheme === 'muzli_qala') {
      // Deep translucent glacier floor (#082f49 / #0c4a6e) + ice cracks & frost mist
      const tile = 160;
      const tLeft = Math.floor(left / tile) * tile;
      const tTop = Math.floor(top / tile) * tile;
      ctx.fillStyle = 'rgba(8, 47, 73, 0.72)';
      for (let x = tLeft; x <= right; x += tile) {
        for (let y = tTop; y <= bottom; y += tile) {
          if (((x / tile + y / tile) & 1) === 0) {
            ctx.fillRect(x, y, tile, tile);
          }
        }
      }
      // Frost mist blooms
      for (let x = Math.floor(left / 320) * 320 + 160; x <= right; x += 320) {
        for (let y = Math.floor(top / 320) * 320 + 160; y <= bottom; y += 320) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.12)';
          ctx.beginPath();
          ctx.arc(x, y, 92, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Crystalline ice cracks
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = Math.floor(left / 240) * 240; x <= right; x += 240) {
        for (let y = Math.floor(top / 240) * 240; y <= bottom; y += 240) {
          ctx.moveTo(x + 30, y + 40);
          ctx.lineTo(x + 95, y + 75);
          ctx.lineTo(x + 150, y + 60);
          ctx.moveTo(x + 95, y + 75);
          ctx.lineTo(x + 120, y + 145);
        }
      }
      ctx.stroke();
    } else if (mapTheme === 'oltin_zavoyevatel') {
      // Luxury obsidian floor with glowing gold championship octagon, spotlight pools & crown motifs
      const cx = ARENA_WIDTH / 2;
      const cy = ARENA_HEIGHT / 2;
      // Central championship ring
      ctx.strokeStyle = 'rgba(255, 230, 0, 0.34)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 290, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 210, 0, Math.PI * 2);
      ctx.stroke();

      // Central Crown Emblem etched on obsidian
      ctx.fillStyle = 'rgba(255, 230, 0, 0.13)';
      ctx.strokeStyle = 'rgba(255, 230, 0, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 72, cy + 44);
      ctx.lineTo(cx - 88, cy - 32);
      ctx.lineTo(cx - 38, cy + 6);
      ctx.lineTo(cx, cy - 58);
      ctx.lineTo(cx + 38, cy + 6);
      ctx.lineTo(cx + 88, cy - 32);
      ctx.lineTo(cx + 72, cy + 44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold spotlight circles & minor crown diamonds
      for (let x = Math.floor(left / 320) * 320 + 160; x <= right; x += 320) {
        for (let y = Math.floor(top / 320) * 320 + 160; y <= bottom; y += 320) {
          ctx.fillStyle = 'rgba(255, 230, 0, 0.08)';
          ctx.beginPath();
          ctx.arc(x, y, 64, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x, y - 22);
          ctx.lineTo(x + 22, y);
          ctx.lineTo(x, y + 22);
          ctx.lineTo(x - 22, y);
          ctx.closePath();
          ctx.stroke();
        }
      }
    } else if (this.winterTheme) {
      // Classic Kiber Taktik subtle snow flecks when winterTheme is enabled
      ctx.fillStyle = 'rgba(165, 243, 252, 0.04)';
      for (let x = left; x <= right; x += 160) {
        for (let y = top; y <= bottom; y += 160) {
          const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const frac = seed - Math.floor(seed);
          if (frac > 0.5) {
            ctx.beginPath();
            ctx.ellipse(x + 40, y + 40, 36, 22, frac * Math.PI, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // 3. Grid line styling
    ctx.lineWidth = 1;
    ctx.strokeStyle = palette.gridColor2d;
    ctx.beginPath();
    for (let x = left; x <= right; x += gridStep) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let y = top; y <= bottom; y += gridStep) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();

    // 4. Metallic drainage grates & recessed tile nodes
    const major = 320;
    const mLeft = Math.max(0, Math.floor(left / major) * major);
    const mTop = Math.max(0, Math.floor(top / major) * major);

    ctx.lineWidth = 1.5;
    for (let x = mLeft; x <= right; x += major) {
      for (let y = mTop; y <= bottom; y += major) {
        ctx.fillStyle = palette.grateFill;
        ctx.fillRect(x - 14, y - 14, 28, 28);
        ctx.strokeStyle = palette.grateBorder;
        ctx.strokeRect(x - 14, y - 14, 28, 28);

        ctx.strokeStyle = palette.grateGrill;
        ctx.beginPath();
        ctx.moveTo(x - 10, y - 6);
        ctx.lineTo(x + 10, y - 6);
        ctx.moveTo(x - 10, y);
        ctx.lineTo(x + 10, y);
        ctx.moveTo(x - 10, y + 6);
        ctx.lineTo(x + 10, y + 6);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private renderArenaBorders2D(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    const mapTheme: ArenaMapId = this.selectedArenaMap ?? 'kiber_taktik';
    const palette = this.getArenaPalette();

    // 1. Realistic barrier walls with metallic/concrete trim
    ctx.fillStyle = palette.wallBodyFill;
    ctx.fillRect(0, 0, ARENA_WIDTH, 18);
    ctx.fillRect(0, ARENA_HEIGHT - 18, ARENA_WIDTH, 18);
    ctx.fillRect(0, 0, 18, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - 18, 0, 18, ARENA_HEIGHT);

    // 2. Map-themed perimeter neon rim lighting & corner/fortress pillars
    if (mapTheme === 'qishki_neon') {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 5;
      ctx.strokeRect(6, 6, ARENA_WIDTH - 12, ARENA_HEIGHT - 12);

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.setLineDash([32, 24]);
      ctx.strokeRect(10, 10, ARENA_WIDTH - 20, ARENA_HEIGHT - 20);
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    } else if (mapTheme === 'tungi_asfalt') {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4.5;
      ctx.strokeRect(6, 6, ARENA_WIDTH - 12, ARENA_HEIGHT - 12);

      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([28, 22]);
      ctx.strokeRect(11, 11, ARENA_WIDTH - 22, ARENA_HEIGHT - 22);
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    } else if (mapTheme === 'muzli_qala') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.strokeRect(6, 6, ARENA_WIDTH - 12, ARENA_HEIGHT - 12);

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.setLineDash([22, 18]);
      ctx.strokeRect(11, 11, ARENA_WIDTH - 22, ARENA_HEIGHT - 22);
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

      // Steel Fortress Wall Pillars along border
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.5;
      for (let x = 0; x <= ARENA_WIDTH; x += 550) {
        ctx.fillRect(x - 16, -6, 32, 32);
        ctx.strokeRect(x - 16, -6, 32, 32);
        ctx.fillRect(x - 16, ARENA_HEIGHT - 26, 32, 32);
        ctx.strokeRect(x - 16, ARENA_HEIGHT - 26, 32, 32);
      }
    } else if (mapTheme === 'oltin_zavoyevatel') {
      ctx.strokeStyle = '#FFE600';
      ctx.lineWidth = 5.5;
      ctx.strokeRect(6, 6, ARENA_WIDTH - 12, ARENA_HEIGHT - 12);

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(12, 12, ARENA_WIDTH - 24, ARENA_HEIGHT - 24);

      ctx.strokeStyle = 'rgba(255, 230, 0, 0.62)';
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

      // Gold-trimmed championship pillars along border
      ctx.fillStyle = '#2e240b';
      ctx.strokeStyle = '#FFE600';
      ctx.lineWidth = 2.5;
      for (let x = 0; x <= ARENA_WIDTH; x += 550) {
        ctx.fillRect(x - 18, -8, 36, 36);
        ctx.strokeRect(x - 18, -8, 36, 36);
        ctx.fillRect(x - 18, ARENA_HEIGHT - 28, 36, 36);
        ctx.strokeRect(x - 18, ARENA_HEIGHT - 28, 36, 36);
      }
    } else {
      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(6, 6, ARENA_WIDTH - 12, ARENA_HEIGHT - 12);

      ctx.strokeStyle = 'rgba(0, 245, 255, 0.45)';
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }
    ctx.restore();
  }

  private renderFestiveProps2D(ctx: CanvasRenderingContext2D): void {
    // Cyber-pine trees
    for (let i = 0; i < FESTIVE_TREES.length; i++) {
      const [tx, ty, sc] = FESTIVE_TREES[i];
      if (Math.abs(tx - this.camX) > this.width && Math.abs(ty - this.camY) > this.height) continue;

      this.drawGlow(ctx, tx, ty, '#39ff14', 44 * sc, 0.22);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(sc, sc);

      ctx.fillStyle = 'rgba(6, 28, 18, 0.9)';
      ctx.strokeStyle = '#39ff14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();

      // Ornaments
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-9, -6, 2.8, 0, Math.PI * 2);
      ctx.arc(10, 5, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffd500';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Festive Gift Crates
    for (let i = 0; i < FESTIVE_CRATES.length; i++) {
      const [bx, by, col] = FESTIVE_CRATES[i];
      if (Math.abs(bx - this.camX) > this.width && Math.abs(by - this.camY) > this.height) continue;

      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = '#12182b';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeRect(-13, -13, 26, 26);

      ctx.fillStyle = '#ffd500';
      ctx.fillRect(-2.5, -13, 5, 26);
      ctx.fillRect(-13, -2.5, 26, 5);
      ctx.restore();
    }
  }

  private renderTrackMarks2D(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const tm of this.trackMarks.items) {
      if (!tm.active) continue;
      const alpha = (tm.life / tm.maxLife) * 0.35;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(tm.x, tm.y);
      ctx.rotate(tm.angle);
      ctx.fillStyle = '#ffd500';
      ctx.fillRect(-5, -20, 10, 5);
      ctx.fillRect(-5, 15, 10, 5);
      ctx.restore();
    }
    ctx.restore();
  }

  private renderTitleShowcase2D(ctx: CanvasRenderingContext2D): void {
    const cls = FIGHTER_CLASSES[this.selectedClass];
    const isDesktop = this.width >= 900;
    const cx = this.camX + (isDesktop ? this.width * 0.22 : this.width * 0.2);
    const cy = this.camY - (isDesktop ? 30 : this.height * 0.34);
    const shipScale = isDesktop ? 2.1 : 1.25;
    const ringRadius = isDesktop ? 96 : 56;

    const vStats = getVehicleStats(this.vehicles);
    const showcaseColor = vStats.def ? vStats.def.accentColor : cls.color;

    this.drawGlow(ctx, cx, cy, showcaseColor, isDesktop ? 180 : 105, 0.34);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.ambientTime * 0.35);
    ctx.strokeStyle = this.hexToRgba(showcaseColor, 0.35);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (vStats.def) {
      const demoHull = this.ambientTime * 0.42 - Math.PI / 2;
      const demoAim = demoHull + Math.sin(this.ambientTime * 1.15) * 0.42;
      this.drawHypercar2D(
        ctx,
        cx,
        cy,
        demoHull,
        demoAim,
        vStats.def.id,
        vStats.level,
        shipScale * 0.98,
        false,
        0
      );
    } else if (this.selectedClass === 'tank') {
      this.drawTank2D(
        ctx,
        cx,
        cy,
        -Math.PI / 2,
        this.ambientTime * 0.55 - Math.PI / 2,
        cls.color,
        shipScale * 0.9,
        false,
        0
      );
    } else {
      this.drawFighterShape2D(
        ctx,
        cx,
        cy,
        this.ambientTime * 0.7 - Math.PI / 2,
        this.selectedClass,
        cls.color,
        shipScale,
        false
      );
    }

    if (this.winterTheme) {
      this.drawSantaHat2D(ctx, cx, cy - 12 * shipScale, shipScale * 0.78);
    }

    this.drawCompanionHolo2D(
      ctx,
      cx,
      cy,
      isDesktop ? 108 : 64,
      -this.ambientTime * 1.9,
      this.companions.equipped,
      isDesktop ? 1.1 : 0.84,
      1,
      this.companions.equipped === 'plasma_wolf'
    );

    const titleRankInfo = getRankForPoints(this.rankPoints, this.isZavoyevatel);
    if (titleRankInfo.bannerKey) {
      const idStr = this.playerId ? ` #${this.playerId}` : '';
      const np = this.nickname ? `${this.nickname}${idStr}` : undefined;
      this.drawFloatingRankBanner2D(
        ctx,
        cx,
        cy - (isDesktop ? 106 : 68),
        titleRankInfo.bannerKey,
        this.selectedClass,
        titleRankInfo.shortName,
        np,
        isDesktop ? 1.15 : 0.92,
        1
      );
    }
  }

  private clearVehicleTrail(): void {
    for (let i = 0; i < this.vehicleTrailPoints.length; i++) {
      this.vehicleTrailPoints[i].life = 0;
    }
    this.vehicleTrailHead = 0;
    this.vehicleTrailSampleTimer = 0;
    this.vehicleTrailSparkTimer = 0;
    this.vehicleTrailMovedDist = 0;

    for (let i = 0; i < this.vehicleCyberMarks.length; i++) {
      this.vehicleCyberMarks[i].life = 0;
    }
    this.vehicleCyberMarkHead = 0;
    this.vehicleCyberMarkDist = 0;
    this.vehicleCyberMarkTimer = 0;
    this.vehicleCyberMarkPhase = 0;

    this.playerWheelSpin = 0;
    this.playerWheelSteer = 0;
    this.playerWheelDrift = 0;
    this.playerPrevHullAngle = this.tankHullAngle;

    for (let i = 0; i < this.remotePlayer.vCyberMarks.length; i++) {
      this.remotePlayer.vCyberMarks[i].life = 0;
    }
    this.remotePlayer.vCyberMarkHead = 0;
    this.remotePlayer.vCyberMarkDist = 0;
    this.remotePlayer.vCyberMarkTimer = 0;
    this.remotePlayer.wheelSpin = 0;
    this.remotePlayer.wheelSteer = 0;
    this.remotePlayer.wheelDrift = 0;
    this.remotePlayer.prevHullAngle = this.remotePlayer.hullAngle;
  }

  private getVehicleTrailRgb(vid: VehicleId): { primary: string; secondary: string } {
    if (vid === 'kumush_hypercar') {
      return { primary: '56, 189, 248', secondary: '226, 232, 240' };
    }
    if (vid === 'bentley_gt_speed') {
      return { primary: '132, 204, 22', secondary: '245, 184, 0' };
    }
    if (vid === 'bentley_bentayga_v8') {
      return { primary: '168, 85, 247', secondary: '0, 240, 255' };
    }
    return { primary: '239, 68, 68', secondary: '251, 191, 36' };
  }

  private tickRemoteVehicleTrail(
    dt: number,
    prevX: number,
    prevY: number,
    rp: CoopRemoteActor | typeof this.remotePlayer = this.remotePlayer
  ): void {
    const moved = Math.hypot(rp.x - prevX, rp.y - prevY);
    const safeDt = Math.max(dt, 0.004);
    const stepVx = (rp.x - prevX) / safeDt;
    const stepVy = (rp.y - prevY) / safeDt;
    const stepSpeed = Math.hypot(stepVx, stepVy);

    if (rp.equippedVehicle && !rp.downed) {
      const wheelKin = computeWheelKinematicsStep({
        vx: stepVx,
        vy: stepVy,
        hullAngle: rp.hullAngle,
        prevHullAngle: rp.prevHullAngle,
        dt,
        currentSpinAngle: rp.wheelSpin,
        currentSteerAngle: rp.wheelSteer,
        currentDriftIntensity: rp.wheelDrift,
        boosting: stepSpeed > 440,
      });
      rp.wheelSpin = wheelKin.spinAngle;
      rp.wheelSteer = wheelKin.steerAngle;
      rp.wheelDrift = wheelKin.driftIntensity;
    } else {
      rp.wheelSteer = 0;
      rp.wheelDrift = 0;
    }
    rp.prevHullAngle = rp.hullAngle;

    for (let k = 0; k < rp.vCyberMarks.length; k++) {
      if (rp.vCyberMarks[k].life > 0) {
        rp.vCyberMarks[k].life = Math.max(0, rp.vCyberMarks[k].life - dt);
      }
    }
    if (rp.equippedVehicle && rp.vehicleLevel >= 3 && !rp.downed && stepSpeed >= 26) {
      rp.vCyberMarkDist += moved;
      rp.vCyberMarkTimer += dt;
      if (rp.vCyberMarkDist >= 11 && rp.vCyberMarkTimer >= 0.026) {
        rp.vCyberMarkDist = 0;
        rp.vCyberMarkTimer = 0;
        const mark = rp.vCyberMarks[rp.vCyberMarkHead];
        mark.x = rp.x;
        mark.y = rp.y;
        mark.angle = rp.hullAngle;
        mark.maxLife = stepSpeed > 440 ? 1.15 : 0.98;
        mark.life = mark.maxLife;
        mark.phase = (rp.vCyberMarkPhase * 0.37) % 1;
        mark.boost = stepSpeed > 440;
        rp.vCyberMarkPhase++;
        rp.vCyberMarkHead = (rp.vCyberMarkHead + 1) % rp.vCyberMarks.length;
      }
    }

    for (let k = 0; k < rp.vTrailPoints.length; k++) {
      if (rp.vTrailPoints[k].life > 0) {
        rp.vTrailPoints[k].life = Math.max(0, rp.vTrailPoints[k].life - dt);
      }
    }
    if (!rp.equippedVehicle || rp.vehicleLevel < 4 || rp.downed) return;
    rp.vTrailMovedDist += moved;
    rp.vTrailSampleTimer += dt;
    if (rp.vTrailSampleTimer >= 0.026 && rp.vTrailMovedDist >= 1.5) {
      rp.vTrailSampleTimer = 0;
      rp.vTrailMovedDist = 0;
      const pt = rp.vTrailPoints[rp.vTrailHead];
      pt.x = rp.x;
      pt.y = rp.y;
      pt.maxLife = 0.4;
      pt.life = 0.4;
      rp.vTrailHead = (rp.vTrailHead + 1) % rp.vTrailPoints.length;
    }
  }

  private updateVehicleTrail(dt: number): void {
    for (let i = 0; i < this.vehicleCyberMarks.length; i++) {
      if (this.vehicleCyberMarks[i].life > 0) {
        this.vehicleCyberMarks[i].life = Math.max(0, this.vehicleCyberMarks[i].life - dt);
      }
    }
    for (let i = 0; i < this.vehicleTrailPoints.length; i++) {
      if (this.vehicleTrailPoints[i].life > 0) {
        this.vehicleTrailPoints[i].life = Math.max(0, this.vehicleTrailPoints[i].life - dt);
      }
    }
    const vid = this.stats.equippedVehicle;
    if (!vid || this.stats.vehicleLevel < 3 || this.gameState !== 'playing' || this.localDowned) {
      return;
    }
    const speed = Math.hypot(this.pvx, this.pvy);
    const isBoosting = this.dashTimer > 0 || this.vehicleAbilityActiveTimer > 0;
    if (speed < 24 && !isBoosting) {
      return;
    }

    // LVL 3+ pooled flickering & smoothly fading cyber trail marks ("yonib-o‘chib yoqalib qolsin")
    this.vehicleCyberMarkDist += speed * dt;
    this.vehicleCyberMarkTimer += dt;
    if (this.vehicleCyberMarkDist >= 11 && this.vehicleCyberMarkTimer >= 0.024) {
      this.vehicleCyberMarkDist = 0;
      this.vehicleCyberMarkTimer = 0;
      const mark = this.vehicleCyberMarks[this.vehicleCyberMarkHead];
      mark.x = this.px;
      mark.y = this.py;
      mark.angle = this.tankHullAngle;
      mark.maxLife = isBoosting ? 1.25 : 1.05;
      mark.life = mark.maxLife;
      mark.phase = (this.vehicleCyberMarkPhase * 0.37) % 1;
      mark.boost = isBoosting;
      this.vehicleCyberMarkPhase++;
      this.vehicleCyberMarkHead = (this.vehicleCyberMarkHead + 1) % this.vehicleCyberMarks.length;
    }

    // LVL 4+ continuous Mach energy ribbon
    if (this.stats.vehicleLevel >= 4) {
      this.vehicleTrailMovedDist += speed * dt;
      this.vehicleTrailSampleTimer += dt;
      if (this.vehicleTrailSampleTimer >= 0.02 && this.vehicleTrailMovedDist >= 1.2) {
        this.vehicleTrailSampleTimer = 0;
        this.vehicleTrailMovedDist = 0;
        const pt = this.vehicleTrailPoints[this.vehicleTrailHead];
        pt.x = this.px;
        pt.y = this.py;
        pt.maxLife = isBoosting ? 0.5 : 0.4;
        pt.life = pt.maxLife;
        this.vehicleTrailHead = (this.vehicleTrailHead + 1) % this.vehicleTrailPoints.length;
      }
    }

    // Neon trail sparks (subtle at LVL 3, intense at LVL 4)
    const sparkInterval = this.stats.vehicleLevel >= 4 ? 0.042 : 0.075;
    this.vehicleTrailSparkTimer += dt;
    if (this.vehicleTrailSparkTimer >= sparkInterval) {
      this.vehicleTrailSparkTimer = Math.min(sparkInterval, this.vehicleTrailSparkTimer - sparkInterval);
      const vDef = VEHICLE_CLASSES[vid];
      const p = this.particles.acquire();
      p.x = this.px + (Math.random() - 0.5) * 18;
      p.y = this.py + (Math.random() - 0.5) * 18;
      p.z = 6 + Math.random() * 10;
      p.vx = -this.pvx * 0.14 + (Math.random() - 0.5) * 40;
      p.vy = -this.pvy * 0.14 + (Math.random() - 0.5) * 40;
      p.vz = 10 + Math.random() * 16;
      p.life = this.stats.vehicleLevel >= 4 ? 0.34 : 0.28;
      p.maxLife = p.life;
      p.size = this.stats.vehicleLevel >= 4 ? 2.4 + Math.random() * 1.8 : 1.9 + Math.random() * 1.4;
      p.color = Math.random() > 0.35 ? vDef.trailColor : vDef.trailSecondaryColor;
      p.drag = 0.94;
      p.kind = 'spark';
      p.angle = 0;
      p.vAngle = 0;
    }
  }

  private drawVehicleCyberMarks2D(
    ctx: CanvasRenderingContext2D,
    marks: VehicleCyberTrailMark[],
    head: number,
    vid: VehicleId
  ): void {
    const len = marks.length;
    const { primary, secondary } = this.getVehicleTrailRgb(vid);
    ctx.save();
    ctx.lineCap = 'round';
    for (let k = 0; k < len; k++) {
      const m = marks[(head - 1 - k + len) % len];
      if (m.life <= 0) continue;
      const { alpha, flashIntensity, fade } = computeCyberTrailMarkAlpha(
        m.life,
        m.maxLife,
        this.ambientTime,
        m.phase
      );
      if (alpha <= 0.015) continue;

      const cos = Math.cos(m.angle);
      const sin = Math.sin(m.angle);
      const perpX = -sin;
      const perpY = cos;
      const halfSeg = m.boost ? 9.5 : 7.5;
      const rearBack = -16;
      const cx = m.x + cos * rearBack;
      const cy = m.y + sin * rearBack;
      const trackHalfW = 11.5;

      for (let side = -1; side <= 1; side += 2) {
        const sx = cx + perpX * trackHalfW * side;
        const sy = cy + perpY * trackHalfW * side;
        const x0 = sx - cos * halfSeg;
        const y0 = sy - sin * halfSeg;
        const x1 = sx + cos * halfSeg;
        const y1 = sy + sin * halfSeg;

        // Outer neon cyber bloom
        ctx.strokeStyle = `rgba(${primary}, ${(0.62 * alpha).toFixed(3)})`;
        ctx.lineWidth = Math.max(2.2, (m.boost ? 8.5 : 6.6) * (0.45 + 0.55 * fade));
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // Crisp hot inner flicker core ("yonib-o‘chib")
        if (flashIntensity > 0.34) {
          ctx.strokeStyle = `rgba(${secondary}, ${(0.88 * alpha).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.1, 2.7 * fade);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }

      // Subtle center cyber pulse bar on bright flash frames
      if (flashIntensity > 0.62) {
        ctx.strokeStyle = `rgba(${secondary}, ${(0.45 * alpha).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 1.8 * fade);
        ctx.beginPath();
        ctx.moveTo(cx - perpX * (trackHalfW - 3), cy - perpY * (trackHalfW - 3));
        ctx.lineTo(cx + perpX * (trackHalfW - 3), cy + perpY * (trackHalfW - 3));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawVehicleCyberMarks3D(
    ctx: CanvasRenderingContext2D,
    marks: VehicleCyberTrailMark[],
    head: number,
    vid: VehicleId
  ): void {
    const len = marks.length;
    const { primary, secondary } = this.getVehicleTrailRgb(vid);
    ctx.save();
    ctx.lineCap = 'round';
    for (let k = 0; k < len; k++) {
      const m = marks[(head - 1 - k + len) % len];
      if (m.life <= 0) continue;
      const { alpha, flashIntensity, fade } = computeCyberTrailMarkAlpha(
        m.life,
        m.maxLife,
        this.ambientTime,
        m.phase
      );
      if (alpha <= 0.015) continue;

      const cos = Math.cos(m.angle);
      const sin = Math.sin(m.angle);
      const perpX = -sin;
      const perpY = cos;
      const halfSeg = m.boost ? 9.5 : 7.5;
      const cx = m.x - cos * 16;
      const cy = m.y - sin * 16;
      const trackHalfW = 11.5;

      for (let side = -1; side <= 1; side += 2) {
        const sx = cx + perpX * trackHalfW * side;
        const sy = cy + perpY * trackHalfW * side;
        const pA = this.projectPoint(sx - cos * halfSeg, sy - sin * halfSeg, 2.5, this.pScratchA);
        const pB = this.projectPoint(sx + cos * halfSeg, sy + sin * halfSeg, 2.5, this.pScratchB);

        ctx.strokeStyle = `rgba(${primary}, ${(0.64 * alpha).toFixed(3)})`;
        ctx.lineWidth = Math.max(2.0, (m.boost ? 8.2 : 6.4) * (0.45 + 0.55 * fade) * pA.s);
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();

        if (flashIntensity > 0.34) {
          ctx.strokeStyle = `rgba(${secondary}, ${(0.88 * alpha).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.0, 2.5 * fade * pA.s);
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  private drawVehicleTrailPoints2D(
    ctx: CanvasRenderingContext2D,
    pts: Array<{ x: number; y: number; life: number; maxLife: number }>,
    head: number,
    vid: VehicleId
  ): void {
    const len = pts.length;
    const { primary: primaryRgb, secondary: secondaryRgb } = this.getVehicleTrailRgb(vid);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 0; k < len - 1; k++) {
      const idxA = (head - 1 - k + len) % len;
      const idxB = (head - 2 - k + len) % len;
      const a = pts[idxA];
      const b = pts[idxB];
      if (a.life <= 0 || b.life <= 0) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > 105) continue;
      const ratio = Math.min(a.life / a.maxLife, b.life / b.maxLife);
      ctx.strokeStyle = `rgba(${primaryRgb}, ${0.58 * ratio})`;
      ctx.lineWidth = Math.max(2.5, 16 * ratio);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${secondaryRgb}, ${0.46 * ratio})`;
      ctx.lineWidth = Math.max(1.2, 5.5 * ratio);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawVehicleTrailPoints3D(
    ctx: CanvasRenderingContext2D,
    pts: Array<{ x: number; y: number; life: number; maxLife: number }>,
    head: number,
    vid: VehicleId
  ): void {
    const len = pts.length;
    const { primary: primaryRgb } = this.getVehicleTrailRgb(vid);
    ctx.save();
    ctx.lineCap = 'round';
    for (let k = 0; k < len - 1; k++) {
      const idxA = (head - 1 - k + len) % len;
      const idxB = (head - 2 - k + len) % len;
      const a = pts[idxA];
      const b = pts[idxB];
      if (a.life <= 0 || b.life <= 0) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > 105) continue;
      const pA = this.projectPoint(a.x, a.y, 7, this.pScratchA);
      const pB = this.projectPoint(b.x, b.y, 7, this.pScratchB);
      const ratio = Math.min(a.life / a.maxLife, b.life / b.maxLife);
      ctx.strokeStyle = `rgba(${primaryRgb}, ${0.58 * ratio})`;
      ctx.lineWidth = Math.max(2.5, 14 * ratio * pA.s);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawVehicleTrail2D(ctx: CanvasRenderingContext2D): void {
    if (!this.stats.equippedVehicle) return;
    if (this.stats.vehicleLevel >= 3) {
      this.drawVehicleCyberMarks2D(
        ctx,
        this.vehicleCyberMarks,
        this.vehicleCyberMarkHead,
        this.stats.equippedVehicle
      );
    }
    if (this.stats.vehicleLevel >= 4) {
      this.drawVehicleTrailPoints2D(
        ctx,
        this.vehicleTrailPoints,
        this.vehicleTrailHead,
        this.stats.equippedVehicle
      );
    }
  }

  private drawVehicleTrail3D(ctx: CanvasRenderingContext2D): void {
    if (this.stats.equippedVehicle) {
      if (this.stats.vehicleLevel >= 3) {
        this.drawVehicleCyberMarks3D(
          ctx,
          this.vehicleCyberMarks,
          this.vehicleCyberMarkHead,
          this.stats.equippedVehicle
        );
      }
      if (this.stats.vehicleLevel >= 4) {
        this.drawVehicleTrailPoints3D(
          ctx,
          this.vehicleTrailPoints,
          this.vehicleTrailHead,
          this.stats.equippedVehicle
        );
      }
    }

    if (
      this.gameMode === 'duel' &&
      this.remotePlayer.active &&
      this.remotePlayer.equippedVehicle &&
      !this.remotePlayer.downed
    ) {
      if (this.remotePlayer.vehicleLevel >= 3) {
        this.drawVehicleCyberMarks3D(
          ctx,
          this.remotePlayer.vCyberMarks,
          this.remotePlayer.vCyberMarkHead,
          this.remotePlayer.equippedVehicle
        );
      }
      if (this.remotePlayer.vehicleLevel >= 4) {
        this.drawVehicleTrailPoints3D(
          ctx,
          this.remotePlayer.vTrailPoints,
          this.remotePlayer.vTrailHead,
          this.remotePlayer.equippedVehicle
        );
      }
    }

    if (this.gameMode === 'coop') {
      for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
        const rp = this.coopRemoteActiveList[i];
        if (!rp.equippedVehicle || rp.downed) continue;
        if (rp.vehicleLevel >= 3) {
          this.drawVehicleCyberMarks3D(ctx, rp.vCyberMarks, rp.vCyberMarkHead, rp.equippedVehicle);
        }
        if (rp.vehicleLevel >= 4) {
          this.drawVehicleTrailPoints3D(ctx, rp.vTrailPoints, rp.vTrailHead, rp.equippedVehicle);
        }
      }
    }

    if (this.gameMode === 'snowy_gift') {
      for (let i = 0; i < this.snowyRemoteActiveList.length; i++) {
        const rp = this.snowyRemoteActiveList[i];
        if (!rp.equippedVehicle) continue;
        if (rp.vehicleLevel >= 3) {
          this.drawVehicleCyberMarks3D(ctx, rp.vCyberMarks, rp.vCyberMarkHead, rp.equippedVehicle);
        }
        if (rp.vehicleLevel >= 4) {
          this.drawVehicleTrailPoints3D(ctx, rp.vTrailPoints, rp.vTrailHead, rp.equippedVehicle);
        }
      }
    }
  }

  private clearGoldenTrail(): void {
    for (let i = 0; i < this.goldenTrailPoints.length; i++) {
      this.goldenTrailPoints[i].life = 0;
    }
    this.goldenTrailHead = 0;
    this.goldenTrailSampleTimer = 0;
    this.goldenTrailSparkTimer = 0;
    this.goldenTrailMovedDist = 0;
  }

  private updateGoldenTrail(dt: number): void {
    for (let i = 0; i < this.goldenTrailPoints.length; i++) {
      if (this.goldenTrailPoints[i].life > 0) {
        this.goldenTrailPoints[i].life = Math.max(0, this.goldenTrailPoints[i].life - dt);
      }
    }
    if (!this.isZavoyevatel || this.gameState !== 'playing' || this.localDowned) {
      return;
    }
    const speed = Math.hypot(this.pvx, this.pvy);
    if (speed < 28 && this.dashTimer <= 0) {
      return;
    }
    this.goldenTrailMovedDist += speed * dt;
    this.goldenTrailSampleTimer += dt;
    if (this.goldenTrailSampleTimer >= 0.022 && this.goldenTrailMovedDist >= 1.2) {
      this.goldenTrailSampleTimer = 0;
      this.goldenTrailMovedDist = 0;
      const pt = this.goldenTrailPoints[this.goldenTrailHead];
      pt.x = this.px;
      pt.y = this.py;
      pt.maxLife = this.dashTimer > 0 ? 0.52 : 0.42;
      pt.life = pt.maxLife;
      this.goldenTrailHead = (this.goldenTrailHead + 1) % this.goldenTrailPoints.length;
    }
    this.goldenTrailSparkTimer += dt;
    if (this.goldenTrailSparkTimer >= 0.045) {
      this.goldenTrailSparkTimer = Math.min(0.045, this.goldenTrailSparkTimer - 0.045);
      const p = this.particles.acquire();
      p.x = this.px + (Math.random() - 0.5) * 14;
      p.y = this.py + (Math.random() - 0.5) * 14;
      p.z = 8 + Math.random() * 14;
      p.vx = -this.pvx * 0.12 + (Math.random() - 0.5) * 38;
      p.vy = -this.pvy * 0.12 + (Math.random() - 0.5) * 38;
      p.vz = 14 + Math.random() * 20;
      p.life = 0.36;
      p.maxLife = 0.36;
      p.size = 2.6 + Math.random() * 1.8;
      p.color = Math.random() > 0.3 ? '#FFE600' : '#fffbeb';
      p.drag = 0.94;
      p.kind = 'spark';
      p.angle = 0;
      p.vAngle = 0;
    }
  }

  private drawGoldenTrail2D(ctx: CanvasRenderingContext2D): void {
    if (!this.isZavoyevatel) return;
    const len = this.goldenTrailPoints.length;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 0; k < len - 1; k++) {
      const idxA = (this.goldenTrailHead - 1 - k + len) % len;
      const idxB = (this.goldenTrailHead - 2 - k + len) % len;
      const a = this.goldenTrailPoints[idxA];
      const b = this.goldenTrailPoints[idxB];
      if (a.life <= 0 || b.life <= 0) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > 95) continue;
      const ratio = Math.min(a.life / a.maxLife, b.life / b.maxLife);
      ctx.strokeStyle = `rgba(255, 230, 0, ${0.58 * ratio})`;
      ctx.lineWidth = Math.max(2, 13 * ratio);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 251, 235, ${0.42 * ratio})`;
      ctx.lineWidth = Math.max(1, 4.5 * ratio);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGoldenTrail3D(ctx: CanvasRenderingContext2D): void {
    if (!this.isZavoyevatel) return;
    const len = this.goldenTrailPoints.length;
    ctx.save();
    ctx.lineCap = 'round';
    for (let k = 0; k < len - 1; k++) {
      const idxA = (this.goldenTrailHead - 1 - k + len) % len;
      const idxB = (this.goldenTrailHead - 2 - k + len) % len;
      const a = this.goldenTrailPoints[idxA];
      const b = this.goldenTrailPoints[idxB];
      if (a.life <= 0 || b.life <= 0) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > 95) continue;
      const pA = this.projectPoint(a.x, a.y, 10, this.pScratchA);
      const pB = this.projectPoint(b.x, b.y, 10, this.pScratchB);
      const ratio = Math.min(a.life / a.maxLife, b.life / b.maxLife);
      ctx.strokeStyle = `rgba(255, 230, 0, ${0.62 * ratio})`;
      ctx.lineWidth = Math.max(2, 12 * ratio * pA.s);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private resolveRemoteRankBanner(
    rankPoints: number,
    isZav: boolean,
    explicitTier?: number
  ): { bannerKey?: RankBannerKey; label: string } {
    if (hasActiveZavoyevatel(isZav, explicitTier)) {
      return { bannerKey: 'zavoyevatel', label: 'ZAVOYEVATEL' };
    }
    const byPoints = getRankForPoints(rankPoints, false);
    if (byPoints.bannerKey) {
      return { bannerKey: byPoints.bannerKey, label: byPoints.shortName };
    }
    if (typeof explicitTier === 'number' && explicitTier >= 6 && explicitTier <= 9) {
      const def = RANK_TIERS.find((t) => t.tier === explicitTier);
      if (def?.bannerKey) {
        return { bannerKey: def.bannerKey, label: def.name };
      }
    }
    return { bannerKey: undefined, label: byPoints.shortName };
  }

  private drawFloatingRankBanner2D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    bannerKey: RankBannerKey,
    fighterId: FighterClassId,
    rankLabel: string,
    nameplate?: string,
    scale = 1,
    alpha = 1
  ): void {
    const stripCanvas = this.rankBannerCanvases.get(bannerKey);
    if (!stripCanvas) {
      if (bannerKey === 'zavoyevatel') {
        this.drawGlobalChampionTitle2D(ctx, x, y, scale);
      }
      return;
    }

    const spec = RANK_BANNER_CROP_SPECS[bannerKey];
    const fighterDef = FIGHTER_CLASSES[fighterId] ?? FIGHTER_CLASSES.uchburchak;
    const isZav = bannerKey === 'zavoyevatel';

    const bobY = Math.sin(this.ambientTime * 3.1 + x * 0.015) * 2.1 * scale;
    const pulse = 1 + Math.sin(this.ambientTime * 3.6) * 0.022;
    const baseH = isZav ? 34 : 26;
    const drawW = ((baseH * spec.cropW) / spec.cropH) * scale * pulse;
    const drawH = baseH * scale * pulse;
    const drawY = y + bobY;

    this.drawGlow(ctx, x, drawY, spec.accentHex, drawW * 0.92, 0.28 * alpha);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, drawY);

    // Subtle swaying aura behind crown / laurel ends for royal & cosmic tiers
    if (isZav || bannerKey === 'as_dominator') {
      ctx.save();
      ctx.rotate(Math.sin(this.ambientTime * 2.6) * 0.024);
      ctx.drawImage(stripCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    } else {
      ctx.drawImage(stripCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
    }

    // Ring geometry inside the cropped banner strip
    const ringX = -drawW / 2 + ((spec.ringCenterX - spec.cropX) / spec.cropW) * drawW;
    const ringY = -drawH / 2 + ((spec.ringCenterY - spec.cropY) / spec.cropH) * drawH;
    const ringR = Math.max(6.5, drawH * (isZav ? 0.215 : 0.285));

    // Clipped diagonal sheen sweep across ribbon body
    const ribbonLeft = ringX + ringR * 0.65;
    const ribbonW = drawW / 2 - ribbonLeft - 2 * scale;
    if (ribbonW > 12) {
      const sheenCycle = (this.ambientTime * 0.62 + (x % 3) * 0.35) % 2.5;
      if (sheenCycle < 1.15) {
        const progress = sheenCycle / 1.15;
        const sx = -drawW * 0.45 + progress * (drawW * 1.15);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-drawW * 0.42, -drawH * 0.36, drawW * 0.86, drawH * 0.72, 6 * scale);
        ctx.clip();
        ctx.translate(sx, 0);
        ctx.transform(1, 0, -0.35, 1, 0, 0);
        const sheenW = drawW * 0.22;
        const unitSheen = isZav ? this.bannerSheenGradGold : this.bannerSheenGradWhite;
        if (unitSheen) {
          ctx.save();
          ctx.scale(sheenW / 100, 1);
          ctx.fillStyle = unitSheen;
          ctx.fillRect(-50, -drawH / 2, 100, drawH);
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Dark backing disk + breathing fighter avatar inside left circular ring
    const breathe = 1 + Math.sin(this.ambientTime * 3.8) * 0.055;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 9, 20, 0.92)';
    ctx.beginPath();
    ctx.arc(ringX, ringY, ringR * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Mini fighter symbol scaled cleanly inside ring
    ctx.translate(ringX, ringY);
    const iconScale = (ringR * 0.56 * breathe) / 14;
    if (fighterId === 'tank') {
      ctx.fillStyle = fighterDef.color;
      ctx.fillRect(-10 * iconScale, -7 * iconScale, 20 * iconScale, 14 * iconScale);
      ctx.fillStyle = '#0b1426';
      ctx.beginPath();
      ctx.arc(0, 0, 5.2 * iconScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = fighterDef.color;
      ctx.lineWidth = Math.max(1.2, 2.2 * iconScale);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(13 * iconScale, 0);
      ctx.stroke();
    } else {
      const pts = SHIP_SHAPES[fighterId] ?? SHIP_SHAPES.uchburchak;
      ctx.rotate(-Math.PI / 2 + Math.sin(this.ambientTime * 2.1) * 0.12);
      ctx.fillStyle = '#0b1426';
      ctx.strokeStyle = fighterDef.color;
      ctx.lineWidth = Math.max(1.4, 2.1 * iconScale);
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const px = pts[i][0] * 0.72 * iconScale;
        const py = pts[i][1] * 0.72 * iconScale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Rotating neon/gold rim light arcs + twinkling 4-point star glints around ring
    const rimRot = this.ambientTime * 2.9;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = spec.accentHex;
    ctx.lineWidth = Math.max(1.3, 1.7 * scale);
    ctx.beginPath();
    ctx.arc(ringX, ringY, ringR * 1.12, rimRot, rimRot + Math.PI * 0.72);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ringX, ringY, ringR * 1.12, rimRot + Math.PI, rimRot + Math.PI * 1.55);
    ctx.stroke();

    for (let g = 0; g < 3; g++) {
      const ga = rimRot * 0.55 + (g * Math.PI * 2) / 3;
      const glintPulse = 0.45 + 0.55 * Math.sin(this.ambientTime * 5.2 + g * 2.1);
      const gx = ringX + Math.cos(ga) * ringR * 1.18;
      const gy = ringY + Math.sin(ga) * ringR * 1.18;
      const gs = (2.1 + glintPulse * 2.2) * scale;
      ctx.fillStyle = g === 0 ? '#ffffff' : spec.accentHex;
      ctx.globalAlpha = alpha * (0.45 + glintPulse * 0.55);
      ctx.beginPath();
      ctx.moveTo(gx, gy - gs);
      ctx.lineTo(gx + gs * 0.32, gy - gs * 0.32);
      ctx.lineTo(gx + gs, gy);
      ctx.lineTo(gx + gs * 0.32, gy + gs * 0.32);
      ctx.lineTo(gx, gy + gs);
      ctx.lineTo(gx - gs * 0.32, gy + gs * 0.32);
      ctx.lineTo(gx - gs, gy);
      ctx.lineTo(gx - gs * 0.32, gy - gs * 0.32);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Theme-matched floating particles (frost bubbles, embers, golden stars)
    for (let p = 0; p < 4; p++) {
      const phase = (this.ambientTime * 0.72 + p * 0.26) % 1;
      const pAlpha = Math.sin(phase * Math.PI) * 0.85 * alpha;
      const px = -drawW * 0.08 + p * (drawW * 0.14) + Math.sin(phase * 5 + p) * 2.5 * scale;
      const py = drawH * 0.28 - phase * drawH * 0.78;
      const pr = (1.5 + (p % 2) * 0.8) * scale;
      ctx.save();
      ctx.globalAlpha = pAlpha;
      if (spec.particleTheme === 'frost') {
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = Math.max(1, 1.1 * scale);
        ctx.beginPath();
        ctx.arc(px, py, pr + 0.7 * scale, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p % 2 === 0 ? '#ffffff' : spec.secondaryHex;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Soft translucent text backdrop + crisp Uzbek rank title & player name/ID inside ribbon
    const textLeft = ringX + ringR * 1.48;
    const textMaxW = Math.max(24, drawW / 2 - textLeft - 4 * scale);
    const textCenterX = textLeft + textMaxW * 0.45;
    const boxH = nameplate ? drawH * 0.56 : drawH * 0.4;

    ctx.save();
    if (this.bannerScrimUnitGrad) {
      const scrimLeft = textLeft - 2 * scale;
      ctx.save();
      ctx.translate(scrimLeft, 0);
      ctx.scale(Math.max(0.1, textMaxW / 100), 1);
      ctx.fillStyle = this.bannerScrimUnitGrad;
      ctx.beginPath();
      ctx.roundRect(0, -boxH / 2, 100, boxH, 3.5 * scale);
      ctx.fill();
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const titleY = nameplate ? -drawH * 0.115 : 0;
    const titleSize = Math.max(7.2, (rankLabel.length > 9 ? 7.6 : 8.8) * scale);
    ctx.font = `900 ${titleSize.toFixed(1)}px "Chakra Petch", "Plus Jakarta Sans", sans-serif`;
    ctx.strokeStyle = '#040712';
    ctx.lineWidth = Math.max(2.4, 2.8 * scale);
    ctx.strokeText(rankLabel.toUpperCase(), textCenterX, titleY, textMaxW - 4 * scale);
    ctx.fillStyle = isZav ? '#FFE600' : '#ffffff';
    ctx.fillText(rankLabel.toUpperCase(), textCenterX, titleY, textMaxW - 4 * scale);

    if (nameplate) {
      const subSize = Math.max(6.4, 7.1 * scale);
      ctx.font = `700 ${subSize.toFixed(1)}px "Plus Jakarta Sans", sans-serif`;
      ctx.strokeStyle = '#040712';
      ctx.lineWidth = Math.max(2, 2.3 * scale);
      ctx.strokeText(nameplate, textCenterX, drawH * 0.14, textMaxW - 4 * scale);
      ctx.fillStyle = isZav ? '#fef08a' : '#f1f5f9';
      ctx.fillText(nameplate, textCenterX, drawH * 0.14, textMaxW - 4 * scale);
    }
    ctx.restore();

    ctx.restore();
  }

  private drawFloatingRankBanner3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    z: number,
    bannerKey: RankBannerKey,
    fighterId: FighterClassId,
    rankLabel: string,
    nameplate?: string,
    scale = 1,
    alpha = 1
  ): void {
    const p = this.projectPoint(wx, wy, z, this.pScratchA);
    this.drawFloatingRankBanner2D(
      ctx,
      p.x,
      p.y,
      bannerKey,
      fighterId,
      rankLabel,
      nameplate,
      scale * Math.max(0.84, p.s),
      alpha
    );
  }

  private drawGlobalChampionTitle2D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale = 1
  ): void {
    const pulse = 1 + Math.sin(this.ambientTime * 4.2) * 0.035;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * pulse, scale * pulse);
    ctx.font = '900 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    this.drawGlow(ctx, 0, 0, '#FFE600', 54, 0.36);
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 4.2;
    const label = '★ ZAVOYEVATEL ★';
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = '#FFE600';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  private drawGlobalChampionTitle3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    z: number,
    scale = 1
  ): void {
    const p = this.projectPoint(wx, wy, z, this.pScratchA);
    this.drawGlobalChampionTitle2D(ctx, p.x, p.y, scale * Math.max(0.84, p.s));
  }

  private drawCompanionEmblemVector(
    ctx: CanvasRenderingContext2D,
    companionId: CompanionId,
    color: string,
    accentColor: string,
    shieldActive: boolean
  ): void {
    if (shieldActive && companionId === 'plasma_wolf') {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (companionId === 'plasma_wolf') {
      ctx.fillStyle = '#1b1033';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(-2, -4);
      ctx.lineTo(2, -4);
      ctx.lineTo(7, -9);
      ctx.lineTo(9, 2);
      ctx.lineTo(0, 10);
      ctx.lineTo(-9, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(-3.5, 0, 1.5, 0, Math.PI * 2);
      ctx.arc(3.5, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (companionId === 'crystal_lion') {
      ctx.fillStyle = '#0c1932';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 - Math.PI / 2;
        const r = i % 2 === 0 ? 11 : 7.2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, -1, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (companionId === 'cyber_falcon') {
      ctx.fillStyle = '#220f1c';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(12, -2);
      ctx.lineTo(5, 4);
      ctx.lineTo(0, 11);
      ctx.lineTo(-5, 4);
      ctx.lineTo(-12, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -1.5, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Spark Drone (Starter)
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(9, 6);
      ctx.moveTo(9, -6);
      ctx.lineTo(-9, 6);
      ctx.stroke();

      ctx.fillStyle = '#081a2e';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const r = 7.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCompanionHolo2D(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    orbitRadius: number,
    phase: number,
    companionId: CompanionId,
    scale = 1,
    alpha = 1,
    shieldActive = false
  ): void {
    const def = getCompanionDef(companionId);
    const glowHex =
      def.id === 'cyber_falcon'
        ? '#FFE600'
        : def.id === 'plasma_wolf'
        ? '#c084fc'
        : def.id === 'crystal_lion'
        ? '#38bdf8'
        : '#00f5ff';
    const bob = Math.sin(this.ambientTime * 4.2) * 3.5 * scale;
    const hx = cx + Math.cos(phase) * orbitRadius;
    const hy = cy + Math.sin(phase) * orbitRadius + bob;

    ctx.save();
    ctx.globalAlpha = alpha;
    this.drawGlow(ctx, hx, hy, glowHex, 24 * scale, 0.44 * alpha);

    ctx.translate(hx, hy);
    ctx.scale(scale, scale);
    this.drawCompanionEmblemVector(ctx, def.id, def.color, def.accentColor, shieldActive);
    ctx.restore();
  }

  private drawCompanionHolo3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    baseZ: number,
    orbitRadius: number,
    phase: number,
    companionId: CompanionId,
    scale = 1,
    alpha = 1,
    shieldActive = false
  ): void {
    const def = getCompanionDef(companionId);
    const glowHex =
      def.id === 'cyber_falcon'
        ? '#FFE600'
        : def.id === 'plasma_wolf'
        ? '#c084fc'
        : def.id === 'crystal_lion'
        ? '#38bdf8'
        : '#00f5ff';
    const hz = baseZ + 12 + Math.sin(this.ambientTime * 4.2) * 5 * scale;
    const p = this.projectPoint(
      wx + Math.cos(phase) * orbitRadius,
      wy + Math.sin(phase) * orbitRadius,
      hz,
      this.pScratchB
    );

    ctx.save();
    ctx.globalAlpha = alpha;
    this.drawGlow(ctx, p.x, p.y, glowHex, 24 * scale * p.s, 0.45 * alpha);

    ctx.translate(p.x, p.y);
    ctx.scale(scale * p.s, scale * p.s);
    this.drawCompanionEmblemVector(ctx, def.id, def.color, def.accentColor, shieldActive);
    ctx.restore();
  }

  private drawGlow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    color: string,
    radius: number,
    alpha: number
  ): void {
    const sprite = this.glowSprites.get(color) ?? this.glowSprites.get('#00f5ff');
    if (!sprite) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  private drawTank2D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    hullAngle: number,
    turretAngle: number,
    color: string,
    scale = 1,
    hitFlash = false,
    recoil = 0
  ): void {
    // 1. Caterpillar Treads & Sloped Armor Hull
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hullAngle);
    ctx.scale(scale, scale);

    for (const tread of [TANK_TREAD_LEFT, TANK_TREAD_RIGHT]) {
      ctx.fillStyle = hitFlash ? '#ffffff' : '#0b101d';
      ctx.strokeStyle = hitFlash ? '#ffffff' : '#64748b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < tread.length; i++) {
        if (i === 0) ctx.moveTo(tread[i][0], tread[i][1]);
        else ctx.lineTo(tread[i][0], tread[i][1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Animated caterpillar cleats
      const yTop = tread[0][1];
      ctx.strokeStyle = hitFlash ? '#ffffff' : '#ffd500';
      ctx.lineWidth = 1.4;
      const offset = ((this.tankTrackPhase % 8) + 8) % 8;
      ctx.beginPath();
      for (let tx = -20 + offset; tx <= 20; tx += 8) {
        ctx.moveTo(tx, yTop + 1);
        ctx.lineTo(tx, yTop + 8);
      }
      ctx.stroke();
    }

    // Sloped armored chassis
    ctx.fillStyle = hitFlash ? '#ffffff' : '#111827';
    ctx.strokeStyle = hitFlash ? '#ffffff' : color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < TANK_HULL_PTS.length; i++) {
      if (i === 0) ctx.moveTo(TANK_HULL_PTS[i][0], TANK_HULL_PTS[i][1]);
      else ctx.lineTo(TANK_HULL_PTS[i][0], TANK_HULL_PTS[i][1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reactive neon side energy strips
    ctx.strokeStyle = hitFlash ? '#ffffff' : '#00f5ff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, -9.5);
    ctx.lineTo(15, -9.5);
    ctx.moveTo(-14, 9.5);
    ctx.lineTo(15, 9.5);
    ctx.stroke();

    ctx.restore();

    // 2. Independently Rotating Main Cannon Barrel & Turret Dome
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turretAngle);
    ctx.scale(scale, scale);

    // Barrel with recoil kick
    ctx.save();
    ctx.translate(-recoil, 0);
    ctx.fillStyle = hitFlash ? '#ffffff' : '#1e293b';
    ctx.strokeStyle = hitFlash ? '#ffffff' : color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < TANK_BARREL_PTS.length; i++) {
      if (i === 0) ctx.moveTo(TANK_BARREL_PTS[i][0], TANK_BARREL_PTS[i][1]);
      else ctx.lineTo(TANK_BARREL_PTS[i][0], TANK_BARREL_PTS[i][1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing muzzle tip
    ctx.fillStyle = '#00f5ff';
    ctx.fillRect(32, -3.5, 5, 7);
    ctx.restore();

    // Armored turret
    ctx.fillStyle = hitFlash ? '#ffffff' : '#0b1326';
    ctx.strokeStyle = hitFlash ? '#ffffff' : color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < TANK_TURRET_PTS.length; i++) {
      if (i === 0) ctx.moveTo(TANK_TURRET_PTS[i][0], TANK_TURRET_PTS[i][1]);
      else ctx.lineTo(TANK_TURRET_PTS[i][0], TANK_TURRET_PTS[i][1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reactor core hatch
    ctx.fillStyle = hitFlash ? '#ffffff' : color;
    ctx.beginPath();
    ctx.arc(-1, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawFighterShape2D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    classId: FighterClassId,
    color: string,
    scale = 1,
    hitFlash = false
  ): void {
    if (classId === 'tank') {
      this.drawTank2D(ctx, x, y, angle, angle, color, scale, hitFlash, 0);
      return;
    }
    const pts = SHIP_SHAPES[classId];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    ctx.fillStyle = hitFlash ? '#ffffff' : '#090d1a';
    ctx.strokeStyle = hitFlash ? '#ffffff' : color;
    ctx.lineWidth = 2.4;

    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hitFlash ? '#ffffff' : color;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawHypercar2D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    hullAngle: number,
    aimAngle: number,
    vehicleId: VehicleId,
    level: number,
    scale = 1,
    hitFlash = false,
    recoil = 0,
    wheelSpin = 0,
    wheelSteer = 0,
    driftIntensity = 0
  ): void {
    const isSilver = vehicleId === 'kumush_hypercar';
    const isBentleyGt = vehicleId === 'bentley_gt_speed';
    const isBentayga = vehicleId === 'bentley_bentayga_v8';
    const def = VEHICLE_CLASSES[vehicleId];
    const neon = hitFlash ? '#ffffff' : level >= 4 ? def.trailSecondaryColor : def.accentColor;
    const ringRgb = isSilver
      ? '56, 189, 248'
      : isBentleyGt
      ? '132, 204, 22'
      : isBentayga
      ? '168, 85, 247'
      : '255, 42, 85';
    const sprite = getProcessedVehicleSprite(vehicleId);
    const L = 66;
    const halfL = L * 0.5;
    const spriteW = sprite ? L * sprite.aspectRatio : isSilver || isBentayga ? 36 : 34;
    const halfW = spriteW * 0.5;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hullAngle);
    ctx.scale(scale, scale);

    // 1. Soft ground shadow under hypercar stance
    if (!hitFlash) {
      ctx.fillStyle = 'rgba(2, 6, 15, 0.52)';
      ctx.beginPath();
      ctx.ellipse(-1, 0, halfL + 2.5, halfW + 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Korpus & Star-Level Aero Underglow / Armor Blades (LVL 1..4)
    if (level >= 2 && !hitFlash) {
      ctx.strokeStyle = `rgba(${ringRgb}, ${level >= 4 ? 0.68 : 0.4})`;
      ctx.lineWidth = level >= 4 ? 3.2 : 1.9;
      ctx.beginPath();
      ctx.roundRect(-halfL - 1.5, -halfW + 1, L + 3, spriteW - 2, 9);
      ctx.stroke();
    }

    if (level >= 2) {
      // Kiber-Korpus tactical side-skirt armor blades
      ctx.strokeStyle = hitFlash ? '#ffffff' : neon;
      ctx.lineWidth = level >= 4 ? 2.1 : 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -halfW + 0.5);
      ctx.lineTo(14, -halfW + 0.5);
      ctx.moveTo(-14, halfW - 0.5);
      ctx.lineTo(14, halfW - 0.5);
      ctx.stroke();
    }

    // 3. Headlight forward beam projection & taillight emission behind wheels
    if (!hitFlash) {
      const headGrad = isSilver || isBentleyGt ? this.silverHeadGrad2D : this.redHeadGrad2D;
      if (headGrad) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = headGrad;
        ctx.beginPath();
        ctx.moveTo(halfL - 6, -9.5);
        ctx.lineTo(halfL + 25, -16);
        ctx.lineTo(halfL + 25, -3);
        ctx.lineTo(halfL - 6, -5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(halfL - 6, 9.5);
        ctx.lineTo(halfL + 25, 16);
        ctx.lineTo(halfL + 25, 3);
        ctx.lineTo(halfL - 6, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Subtle wheelspin / drift heat-glow pulses beside rear tires during boost or sharp turns
    if (driftIntensity > 0.22 && !hitFlash) {
      const driftAlpha = Math.min(0.62, driftIntensity * 0.65);
      ctx.save();
      ctx.strokeStyle = `rgba(${ringRgb}, ${driftAlpha.toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-24, -halfW + 2);
      ctx.lineTo(-10, -halfW + 2);
      ctx.moveTo(-24, halfW - 2);
      ctx.lineTo(-10, halfW - 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Direct Three.js GLTFLoader .glb Render (with spinning wheels, Korpus Armor, JANGCHI Turret & LVL 4 Flames)
    const glbCanvas = getGlbVehicleSpriteCanvas(
      vehicleId,
      '2d',
      level,
      hullAngle,
      aimAngle,
      recoil,
      hitFlash,
      this.ambientTime,
      wheelSpin,
      wheelSteer,
      driftIntensity
    );
    if (glbCanvas) {
      const glbBoxSize = 86;
      ctx.drawImage(glbCanvas, -glbBoxSize * 0.5, -glbBoxSize * 0.5, glbBoxSize, glbBoxSize);
      ctx.restore();
      return;
    }

    // Fallback while .glb streams: 1:1 Cropped Top-Down Reference Sprite OR 1:1 Vector
    if (sprite && !hitFlash) {
      ctx.save();
      ctx.rotate(Math.PI / 2); // Map photo top (-Y) onto forward +X heading
      ctx.drawImage(sprite.canvas, -halfW, -halfL, spriteW, L);
      ctx.restore();
    } else {
      const bodyBase = hitFlash
        ? '#ffffff'
        : isSilver
        ? '#e2e8f0'
        : isBentleyGt
        ? '#65a30d'
        : isBentayga
        ? '#1e1b4b'
        : '#b91c1c';
      const bodyDark = hitFlash ? '#ffffff' : '#0f172a';

      // Spinning & steering wheels inside wheel wells (fallback vector)
      const treadPhase = ((wheelSpin * 2.4) % 4 + 4) % 4;
      const wheelSpecs: ReadonlyArray<readonly [number, number, boolean]> = [
        [15.5, -halfW + 2.75, true],
        [15.5, halfW - 2.75, true],
        [-16.5, -halfW + 2.25, false],
        [-16.5, halfW - 2.25, false],
      ];
      for (const [wx, wy, isFront] of wheelSpecs) {
        ctx.save();
        ctx.translate(wx, wy);
        if (isFront && Math.abs(wheelSteer) > 0.01) {
          ctx.rotate(wheelSteer);
        }
        ctx.fillStyle = bodyDark;
        ctx.fillRect(-5.2, -1.9, 10.4, 3.8);
        if (!hitFlash) {
          ctx.fillStyle = driftIntensity > 0.35 ? neon : '#64748b';
          for (let tx = -4 + treadPhase; tx <= 4.2; tx += 4) {
            ctx.fillRect(tx - 0.65, -1.65, 1.3, 3.3);
          }
        }
        ctx.restore();
      }

      // Main sculpted hull matching 1:1 photo silhouette
      ctx.fillStyle = bodyBase;
      ctx.strokeStyle = neon;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (isSilver) {
        ctx.moveTo(31, -4.5);
        ctx.lineTo(33, 0);
        ctx.lineTo(31, 4.5);
        ctx.lineTo(23, 14);
        ctx.lineTo(9, 14);
        ctx.lineTo(2, 12);
        ctx.lineTo(-10, 15.5);
        ctx.lineTo(-27, 15);
        ctx.lineTo(-31, 9);
        ctx.lineTo(-31, -9);
        ctx.lineTo(-27, -15);
        ctx.lineTo(-10, -15.5);
        ctx.lineTo(2, -12);
        ctx.lineTo(9, -14);
        ctx.lineTo(23, -14);
      } else if (isBentleyGt || isBentayga) {
        ctx.moveTo(32, -8);
        ctx.lineTo(33.5, 0);
        ctx.lineTo(32, 8);
        ctx.lineTo(22, 14.5);
        ctx.lineTo(-24, 15.5);
        ctx.lineTo(-31, 12);
        ctx.lineTo(-31, -12);
        ctx.lineTo(-24, -15.5);
        ctx.lineTo(22, -14.5);
      } else {
        ctx.moveTo(33, 0);
        ctx.lineTo(26, 13.5);
        ctx.lineTo(9, 14.5);
        ctx.lineTo(-11, 16);
        ctx.lineTo(-29, 14.5);
        ctx.lineTo(-32, 8);
        ctx.lineTo(-32, -8);
        ctx.lineTo(-29, -14.5);
        ctx.lineTo(-11, -16);
        ctx.lineTo(9, -14.5);
        ctx.lineTo(26, -13.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!hitFlash) {
        if (isSilver) {
          // Dark front grille + quad round headlights + teardrop copper interior glass + dorsal scoop
          ctx.fillStyle = '#334155';
          ctx.fillRect(24, -8, 4.5, 16);
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.ellipse(2, 0, 14, 8.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#c2410c';
          ctx.lineWidth = 1.3;
          ctx.strokeRect(-2, -4.5, 8.5, 9);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-15, -2.8, 10, 5.6);
          ctx.fillStyle = '#e0f2fe';
          for (const hy of [-9.5, -6.8, 6.8, 9.5]) {
            ctx.beginPath();
            ctx.arc(27, hy, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(-29, -16, 4.5, 32);
        } else if (isBentleyGt || isBentayga) {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(25, -9, 5, 18);
          ctx.fillStyle = isBentayga ? '#312e81' : '#0f172a';
          ctx.beginPath();
          ctx.roundRect(isBentayga ? -22 : -18, -10.5, isBentayga ? 28 : 22, 21, 4);
          ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          for (const hy of [-10.5, 10.5]) {
            ctx.beginPath();
            ctx.arc(28, hy, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Matte black central stealth wedge + 10 red V12 pods + Y LED fangs + rear wing
          ctx.fillStyle = '#090d16';
          ctx.beginPath();
          ctx.moveTo(31, 0);
          ctx.lineTo(15, 7.2);
          ctx.lineTo(-16, 8);
          ctx.lineTo(-25, 6);
          ctx.lineTo(-25, -6);
          ctx.lineTo(-16, -8);
          ctx.lineTo(15, -7.2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          for (let lx = -11; lx >= -23; lx -= 3) {
            ctx.fillRect(lx - 1.1, -6.2, 2.2, 2.2);
            ctx.fillRect(lx - 1.1, 4.0, 2.2, 2.2);
          }
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(29.5, -8.5);
          ctx.lineTo(25.5, -11.5);
          ctx.moveTo(29.5, 8.5);
          ctx.lineTo(25.5, 11.5);
          ctx.stroke();
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(-30, -16, 4.5, 32);
        }
      }
    }

    // 5. Taillight glow clusters matching rear photo layout
    if (!hitFlash) {
      ctx.fillStyle = '#ff2a44';
      if (isSilver) {
        for (const ty of [-11.5, -9, 9, 11.5]) {
          ctx.beginPath();
          ctx.arc(-halfL + 3.5, ty, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillRect(-halfL + 2, -12, 2.4, 4.2);
        ctx.fillRect(-halfL + 2, 7.8, 2.4, 4.2);
      }
    }

    // 6. LVL 4 (4★) Dual Quad / Triple Mach Afterburner Flames
    if (level >= 4 && !hitFlash) {
      const jetLen = 11 + Math.sin(this.ambientTime * 28) * 4;
      ctx.fillStyle = def.trailSecondaryColor;
      const exhaustOffsets = isSilver ? [-2.2, 2.2] : isBentleyGt ? [-9, 9] : [-2.4, 0, 2.4];
      for (const ey of exhaustOffsets) {
        ctx.beginPath();
        ctx.moveTo(-halfL + 1, ey - 1.7);
        ctx.lineTo(-halfL - jetLen, ey);
        ctx.lineTo(-halfL + 1, ey + 1.7);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 7. Integrated JANGCHI Dorsal Tactical Weapon Turret (tracks aimAngle cleanly)
    const relAim = aimAngle - hullAngle;
    const kick = recoil * 0.55;
    ctx.save();
    ctx.translate(-3, 0);
    ctx.rotate(relAim);

    // Compact low-profile armored turret mount + twin barrels
    ctx.fillStyle = hitFlash ? '#ffffff' : isSilver ? '#1e293b' : '#090d16';
    ctx.strokeStyle = neon;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(2 - kick, -3.2, 17, 2.1, 0.8);
    ctx.roundRect(2 - kick, 1.1, 17, 2.1, 0.8);
    ctx.fill();
    ctx.stroke();

    // Glowing muzzle rail tips
    ctx.fillStyle = hitFlash ? '#ffffff' : def.accentColor;
    ctx.fillRect(17 - kick, -3.1, 2.4, 1.9);
    ctx.fillRect(17 - kick, 1.2, 2.4, 1.9);

    // Sleek hexagonal turret dome
    ctx.fillStyle = hitFlash ? '#ffffff' : isSilver ? '#334155' : '#18181b';
    ctx.strokeStyle = neon;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(2.5, 5.2);
    ctx.lineTo(-5.5, 4.4);
    ctx.lineTo(-6.8, 0);
    ctx.lineTo(-5.5, -4.4);
    ctx.lineTo(2.5, -5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = neon;
    ctx.beginPath();
    ctx.arc(-0.5, 0, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  private drawHypercar3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    hullAngle: number,
    aimAngle: number,
    vehicleId: VehicleId,
    level: number,
    scale = 1,
    hitFlash = false,
    alpha = 1,
    wheelSpin = 0,
    wheelSteer = 0,
    driftIntensity = 0,
    recoil = 0
  ): void {
    const isSilver = vehicleId === 'kumush_hypercar';
    const isBentleyGt = vehicleId === 'bentley_gt_speed';
    const isBentayga = vehicleId === 'bentley_bentayga_v8';
    const def = VEHICLE_CLASSES[vehicleId];
    const neon = level >= 4 ? def.trailSecondaryColor : def.accentColor;
    const ringRgb = isSilver
      ? '56, 189, 248'
      : isBentleyGt
      ? '132, 204, 22'
      : isBentayga
      ? '168, 85, 247'
      : '255, 42, 85';

    // 0. True 3D Three.js GLTFLoader .glb Render (perspective-matched, spinning wheels, Korpus armor, JANGCHI turret & LVL 4 flames)
    const glbCanvas3d = getGlbVehicleSpriteCanvas(
      vehicleId,
      this.gameState === 'title' ? 'showcase_3d' : '3d',
      level,
      hullAngle,
      aimAngle,
      recoil,
      hitFlash,
      this.ambientTime,
      wheelSpin,
      wheelSteer,
      driftIntensity
    );
    if (glbCanvas3d) {
      const pCar = this.projectPoint(wx, wy, 10, this.pScratchA);
      const sz = 104 * scale * pCar.s;
      ctx.save();
      ctx.globalAlpha = alpha;
      if ((level >= 2 || driftIntensity > 0.28) && !hitFlash) {
        const ringAlpha = Math.min(0.85, (level >= 4 ? 0.58 : level >= 2 ? 0.35 : 0.15) + driftIntensity * 0.25);
        ctx.strokeStyle = `rgba(${ringRgb}, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = (level >= 4 ? 2.6 : 1.6) + driftIntensity * 0.9;
        const pRing = this.projectPoint(wx, wy, 2, this.pScratchB);
        const rx = 38 * scale * pRing.s;
        ctx.beginPath();
        ctx.ellipse(pRing.x, pRing.y, rx, rx * Y_TILT_3D, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.drawImage(glbCanvas3d, pCar.x - sz * 0.5, pCar.y - sz * 0.52, sz, sz);
      ctx.restore();
      return;
    }

    const bodyFill = isSilver
      ? '#cbd5e1'
      : isBentleyGt
      ? '#65a30d'
      : isBentayga
      ? '#1e1b4b'
      : '#991b1b';
    const cos = Math.cos(hullAngle);
    const sin = Math.sin(hullAngle);

    // 1. 4 Extruded Wheel/Tire Assemblies inside Wheel Wells with live steering & spin feedback (z = 0..8)
    const wheelPts: ReadonlyArray<readonly [number, number]> = [
      [5.5, -2.2],
      [5.5, 2.2],
      [-5.5, 2.2],
      [-5.5, -2.2],
    ];
    const spokePulse = Math.abs(Math.sin(wheelSpin * 2.5));
    const wheelEdgeColor = hitFlash
      ? '#ffffff'
      : driftIntensity > 0.35
      ? neon
      : spokePulse > 0.55
      ? '#94a3b8'
      : '#334155';
    for (const [ox, oy, isFront] of [
      [17 * scale, -13.2 * scale, true],
      [17 * scale, 13.2 * scale, true],
      [-17 * scale, -13.5 * scale, false],
      [-17 * scale, 13.5 * scale, false],
    ] as ReadonlyArray<readonly [number, number, boolean]>) {
      const wheelWx = wx + ox * cos - oy * sin;
      const wheelWy = wy + ox * sin + oy * cos;
      this.drawPolygonPrism3D(
        ctx,
        wheelWx,
        wheelWy,
        isFront ? hullAngle + wheelSteer : hullAngle,
        0,
        8,
        scale,
        wheelPts,
        wheelEdgeColor,
        '#060911',
        hitFlash,
        alpha,
        0
      );
    }

    // 2. Matte-Black Lower Aero Splitter & Rear Diffuser Chassis (z = 2..6)
    const splitterPts: ReadonlyArray<readonly [number, number]> = [
      [34, 0],
      [27, 15],
      [-28, 15.5],
      [-33, 10],
      [-33, -10],
      [-28, -15.5],
      [27, -15],
    ];
    this.drawPolygonPrism3D(
      ctx,
      wx,
      wy,
      hullAngle,
      2,
      6,
      scale,
      splitterPts,
      level >= 2 ? neon : '#334155',
      '#06080f',
      hitFlash,
      alpha,
      0
    );

    // 3. Main Sculpted Hypercar Body Extrusion (z = 6..14)
    const hullPts: ReadonlyArray<readonly [number, number]> = isSilver
      ? [
          [32, 0],
          [24, 14],
          [6, 13],
          [-13, 15.5],
          [-30, 12.5],
          [-30, -12.5],
          [-13, -15.5],
          [6, -13],
          [24, -14],
        ]
      : [
          [33, 0],
          [25, 14],
          [-12, 16],
          [-30, 14],
          [-30, -14],
          [-12, -16],
          [25, -14],
        ];
    this.drawPolygonPrism3D(
      ctx,
      wx,
      wy,
      hullAngle,
      6,
      14,
      scale,
      hullPts,
      neon,
      bodyFill,
      hitFlash,
      alpha,
      0
    );

    // 4. Perspective-Projected 1:1 Reference Top-Down Artwork onto Roof/Deck Plane (z = 14)
    const sprite = getProcessedVehicleSprite(vehicleId);
    const L = 66 * scale;
    const halfL = L * 0.5;
    const spriteW = (sprite ? L * sprite.aspectRatio : (isSilver ? 36 : 34) * scale);
    const halfW = spriteW * 0.5;

    if (sprite && !hitFlash) {
      const pO = this.projectPoint(wx, wy, 14, this.pScratchB);
      const pU = this.projectPoint(wx + cos * halfL, wy + sin * halfL, 14, this.pScratchC);
      const pV = this.projectPoint(wx - sin * halfW, wy + cos * halfW, 14, this.pScratchD);
      const ux = (pU.x - pO.x) / halfL;
      const uy = (pU.y - pO.y) / halfL;
      const vx = (pV.x - pO.x) / halfW;
      const vy = (pV.y - pO.y) / halfW;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pO.x, pO.y);
      ctx.transform(ux, uy, vx, vy, 0, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(sprite.canvas, -halfW, -halfL, spriteW, L);
      ctx.restore();
    } else {
      const cabinPts: ReadonlyArray<readonly [number, number]> = [
        [15, 0],
        [7, 7.8],
        [-11, 7.8],
        [-20, 4.5],
        [-20, -4.5],
        [-11, -7.8],
        [7, -7.8],
      ];
      this.drawPolygonPrism3D(
        ctx,
        wx,
        wy,
        hullAngle,
        14,
        21,
        scale,
        cabinPts,
        isSilver ? '#f8fafc' : '#ef4444',
        '#090e1a',
        hitFlash,
        alpha,
        0
      );
    }

    // 5. Elevated 3D Rear Wing Airfoil (z = 16..19)
    const wingPts: ReadonlyArray<readonly [number, number]> = [
      [-26, -15.5],
      [-31, -15.5],
      [-31, 15.5],
      [-26, 15.5],
    ];
    this.drawPolygonPrism3D(
      ctx,
      wx,
      wy,
      hullAngle,
      16,
      19,
      scale,
      wingPts,
      level >= 3 ? neon : isSilver ? '#f8fafc' : '#ef4444',
      isSilver ? '#cbd5e1' : '#7f1d1d',
      hitFlash,
      alpha,
      0
    );

    // 6. Rotating 3D JANGCHI Dorsal Combat Turret + Barrels (z = 16..24, aimAngle)
    const barrelPts: ReadonlyArray<readonly [number, number]> = [
      [19, -2.4],
      [19, 2.4],
      [2, 2.4],
      [2, -2.4],
    ];
    const turretPts: ReadonlyArray<readonly [number, number]> = [
      [6.5, 0],
      [2.5, 5.2],
      [-5.5, 4.4],
      [-6.8, 0],
      [-5.5, -4.4],
      [2.5, -5.2],
    ];
    const tx = wx - 3 * scale * cos;
    const ty = wy - 3 * scale * sin;
    this.drawPolygonPrism3D(
      ctx,
      tx,
      ty,
      aimAngle,
      17,
      21,
      scale,
      barrelPts,
      isSilver ? '#38bdf8' : '#fbbf24',
      '#1e293b',
      hitFlash,
      alpha,
      0
    );
    this.drawPolygonPrism3D(
      ctx,
      tx,
      ty,
      aimAngle,
      15,
      23,
      scale,
      turretPts,
      neon,
      isSilver ? '#334155' : '#18181b',
      hitFlash,
      alpha,
      2.6 * scale
    );
  }

  private renderPlayer2D(ctx: CanvasRenderingContext2D): void {
    const cls = FIGHTER_CLASSES[this.stats.classId];
    const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 24) % 2 === 0;
    const isTank = this.stats.classId === 'tank';
    const hasVehicle = Boolean(this.stats.equippedVehicle);
    const drawX =
      isTank || hasVehicle ? this.px : this.px - Math.cos(this.pAngle) * this.recoilOffset;
    const drawY =
      isTank || hasVehicle ? this.py : this.py - Math.sin(this.pAngle) * this.recoilOffset;

    const glowColor =
      this.stats.equippedVehicle ? VEHICLE_CLASSES[this.stats.equippedVehicle].color : cls.color;
    this.drawGlow(ctx, drawX, drawY, glowColor, isTank || hasVehicle ? 74 : 54, blink ? 0.25 : 0.6);

    if (this.stats.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(57, 255, 20, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(drawX, drawY, isTank || hasVehicle ? 36 : 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.scale(this.squashX, this.squashY);
    ctx.translate(-drawX, -drawY);
    if (!blink || this.playerHitFlash > 0) {
      if (this.stats.equippedVehicle) {
        this.drawHypercar2D(
          ctx,
          drawX,
          drawY,
          this.tankHullAngle,
          this.pAngle,
          this.stats.equippedVehicle,
          this.stats.vehicleLevel,
          1.12,
          this.playerHitFlash > 0,
          this.recoilOffset,
          this.playerWheelSpin,
          this.playerWheelSteer,
          this.playerWheelDrift
        );
      } else if (isTank) {
        this.drawTank2D(
          ctx,
          drawX,
          drawY,
          this.tankHullAngle,
          this.pAngle,
          cls.color,
          1.05,
          this.playerHitFlash > 0,
          this.recoilOffset
        );
      } else {
        this.drawFighterShape2D(
          ctx,
          drawX,
          drawY,
          this.pAngle,
          this.stats.classId,
          cls.color,
          1.05,
          this.playerHitFlash > 0
        );
      }
    }
    ctx.restore();

    if (this.winterTheme && (!blink || this.playerHitFlash > 0)) {
      this.drawSantaHat2D(ctx, drawX, drawY - (isTank ? 11 : 13), isTank ? 1.0 : 0.85);
    }

    this.drawCompanionHolo2D(
      ctx,
      drawX,
      drawY,
      isTank ? 50 : 42,
      -this.ambientTime * 2.3,
      this.companions.equipped,
      0.94,
      blink ? 0.5 : 1,
      (this.stats.companionShield ?? 0) > 0
    );

    const localRankInfo = getRankForPoints(this.rankPoints, this.isZavoyevatel);
    if (localRankInfo.bannerKey) {
      const idStr = this.playerId ? ` #${this.playerId}` : '';
      const np = this.nickname ? `${this.nickname}${idStr}` : undefined;
      this.drawFloatingRankBanner2D(
        ctx,
        drawX,
        drawY - (isTank ? 62 : 55),
        localRankInfo.bannerKey,
        this.stats.classId,
        localRankInfo.shortName,
        np,
        1.0,
        blink ? 0.55 : 1
      );
    }
  }

  private renderPartner2D(ctx: CanvasRenderingContext2D): void {
    if (!BOTS_ENABLED || this.stats.partnerLevel <= 0) return;
    const lvl = this.stats.partnerLevel;
    const color = lvl >= 3 ? '#ffd500' : '#00f5ff';
    this.drawGlow(ctx, this.partnerX, this.partnerY, color, 34, 0.55);

    ctx.save();
    ctx.translate(this.partnerX, this.partnerY);

    if (lvl >= 2) {
      ctx.save();
      ctx.rotate(this.ambientTime * 2.5);
      ctx.strokeStyle = this.hexToRgba(color, 0.45);
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(this.partnerAngle);
    ctx.fillStyle = '#070b18';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, 8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (this.winterTheme) {
      this.drawSantaHat2D(ctx, this.partnerX, this.partnerY - 10, 0.65);
    }
  }

  private renderRemotePlayer2D(ctx: CanvasRenderingContext2D): void {
    const rp = this.remotePlayer;
    const cls = FIGHTER_CLASSES[rp.equippedFighter] ?? FIGHTER_CLASSES.uchburchak;
    const isTank = rp.equippedFighter === 'tank';

    this.drawGlow(ctx, rp.x, rp.y, cls.color, isTank ? 66 : 50, rp.downed ? 0.25 : 0.55);

    if (rp.shield > 0 && !rp.downed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(57, 255, 20, 0.52)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, isTank ? 34 : 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (rp.downed) {
      ctx.save();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (this.coopAssistReviveProgress > 0) {
        ctx.strokeStyle = '#39ff14';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.coopAssistReviveProgress);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (rp.equippedVehicle && rp.vehicleLevel >= 3 && !rp.downed) {
      this.drawVehicleCyberMarks2D(ctx, rp.vCyberMarks, rp.vCyberMarkHead, rp.equippedVehicle);
    }
    if (rp.equippedVehicle && rp.vehicleLevel >= 4 && !rp.downed) {
      this.drawVehicleTrailPoints2D(ctx, rp.vTrailPoints, rp.vTrailHead, rp.equippedVehicle);
    }

    ctx.save();
    ctx.globalAlpha = rp.downed ? 0.5 : 1;
    if (rp.equippedVehicle) {
      this.drawHypercar2D(
        ctx,
        rp.x,
        rp.y,
        rp.hullAngle,
        rp.angle,
        rp.equippedVehicle,
        rp.vehicleLevel,
        1.1,
        false,
        0,
        rp.wheelSpin,
        rp.wheelSteer,
        rp.wheelDrift
      );
    } else if (isTank) {
      this.drawTank2D(ctx, rp.x, rp.y, rp.hullAngle, rp.angle, cls.color, 1.04, false, 0);
    } else {
      this.drawFighterShape2D(ctx, rp.x, rp.y, rp.angle, rp.equippedFighter, cls.color, 1.04, false);
    }
    ctx.restore();

    if (rp.winterTheme) {
      this.drawSantaHat2D(ctx, rp.x, rp.y - (isTank ? 11 : 13), isTank ? 0.95 : 0.8);
    }

    const remoteBanner = this.resolveRemoteRankBanner(rp.rankPoints, rp.isZavoyevatel, rp.rankTier);

    // Teammate Nickname + mini HP bar + animated rank banner
    ctx.save();
    if (!remoteBanner.bannerKey) {
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#06080f';
      ctx.fillText(rp.nickname, rp.x + 1, rp.y - 31);
      ctx.fillStyle = rp.downed ? '#fb7185' : '#a5f3fc';
      ctx.fillText(rp.nickname, rp.x, rp.y - 32);
    }
    ctx.fillStyle = 'rgba(6, 8, 15, 0.85)';
    ctx.fillRect(rp.x - 22, rp.y - 26, 44, 4);
    ctx.fillStyle = rp.downed ? '#fb7185' : '#39ff14';
    ctx.fillRect(rp.x - 22, rp.y - 26, 44 * Math.max(0, Math.min(1, rp.hp / rp.maxHp)), 4);
    ctx.restore();

    if (remoteBanner.bannerKey) {
      this.drawFloatingRankBanner2D(
        ctx,
        rp.x,
        rp.y - (isTank ? 60 : 54),
        remoteBanner.bannerKey,
        rp.equippedFighter,
        remoteBanner.label,
        rp.nickname,
        0.94,
        rp.downed ? 0.55 : 1
      );
    }
  }

  private renderCoopRemotePlayers2D(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
      this.renderSingleRemoteActor2D(ctx, this.coopRemoteActiveList[i], this.coopRemoteActiveList[i].assistReviveProgress);
    }
  }

  private renderSingleRemoteActor2D(
    ctx: CanvasRenderingContext2D,
    rp: CoopRemoteActor | typeof this.remotePlayer,
    assistProgress: number
  ): void {
    const cls = FIGHTER_CLASSES[rp.equippedFighter] ?? FIGHTER_CLASSES.uchburchak;
    const isTank = rp.equippedFighter === 'tank';

    this.drawGlow(ctx, rp.x, rp.y, cls.color, isTank ? 66 : 50, rp.downed ? 0.25 : 0.55);

    if (rp.shield > 0 && !rp.downed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(57, 255, 20, 0.52)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, isTank ? 34 : 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (rp.downed) {
      ctx.save();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (assistProgress > 0) {
        ctx.strokeStyle = '#39ff14';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * assistProgress);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (rp.equippedVehicle && rp.vehicleLevel >= 3 && !rp.downed) {
      this.drawVehicleCyberMarks2D(ctx, rp.vCyberMarks, rp.vCyberMarkHead, rp.equippedVehicle);
    }
    if (rp.equippedVehicle && rp.vehicleLevel >= 4 && !rp.downed) {
      this.drawVehicleTrailPoints2D(ctx, rp.vTrailPoints, rp.vTrailHead, rp.equippedVehicle);
    }

    ctx.save();
    ctx.globalAlpha = rp.downed ? 0.5 : 1;
    if (rp.equippedVehicle) {
      this.drawHypercar2D(
        ctx,
        rp.x,
        rp.y,
        rp.hullAngle,
        rp.angle,
        rp.equippedVehicle,
        rp.vehicleLevel,
        1.1,
        false,
        0,
        rp.wheelSpin,
        rp.wheelSteer,
        rp.wheelDrift
      );
    } else if (isTank) {
      this.drawTank2D(ctx, rp.x, rp.y, rp.hullAngle, rp.angle, cls.color, 1.04, false, 0);
    } else {
      this.drawFighterShape2D(ctx, rp.x, rp.y, rp.angle, rp.equippedFighter, cls.color, 1.04, false);
    }
    ctx.restore();

    if (rp.winterTheme) {
      this.drawSantaHat2D(ctx, rp.x, rp.y - (isTank ? 11 : 13), isTank ? 0.95 : 0.8);
    }

    const remoteBanner = this.resolveRemoteRankBanner(rp.rankPoints, rp.isZavoyevatel, rp.rankTier);

    ctx.save();
    if (!remoteBanner.bannerKey) {
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#06080f';
      ctx.fillText(rp.nickname, rp.x + 1, rp.y - 31);
      ctx.fillStyle = rp.downed ? '#fb7185' : '#a5f3fc';
      ctx.fillText(rp.nickname, rp.x, rp.y - 32);
    }
    ctx.fillStyle = 'rgba(6, 8, 15, 0.85)';
    ctx.fillRect(rp.x - 22, rp.y - 26, 44, 4);
    ctx.fillStyle = rp.downed ? '#fb7185' : '#39ff14';
    ctx.fillRect(rp.x - 22, rp.y - 26, 44 * Math.max(0, Math.min(1, rp.hp / rp.maxHp)), 4);
    ctx.restore();

    if (remoteBanner.bannerKey) {
      this.drawFloatingRankBanner2D(
        ctx,
        rp.x,
        rp.y - (isTank ? 60 : 54),
        remoteBanner.bannerKey,
        rp.equippedFighter,
        remoteBanner.label,
        rp.nickname,
        0.94,
        rp.downed ? 0.55 : 1
      );
    }
  }

  private renderSnowyRemotePlayers2D(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.snowyRemoteActiveList.length; i++) {
      const rp = this.snowyRemoteActiveList[i];
      const cls = FIGHTER_CLASSES[rp.equippedFighter] ?? FIGHTER_CLASSES.uchburchak;
      const kopusDef = KOPUS_CLASSES[rp.kopusId] ?? KOPUS_CLASSES.standart_qalqon;
      const isTank = rp.equippedFighter === 'tank';

      if (rp.equippedVehicle && rp.vehicleLevel >= 3) {
        this.drawVehicleCyberMarks2D(ctx, rp.vCyberMarks, rp.vCyberMarkHead, rp.equippedVehicle);
      }
      if (rp.equippedVehicle && rp.vehicleLevel >= 4) {
        this.drawVehicleTrailPoints2D(ctx, rp.vTrailPoints, rp.vTrailHead, rp.equippedVehicle);
      }

      if (hasActiveZavoyevatel(rp.isZavoyevatel, rp.rankTier)) {
        const len = rp.trailPoints.length;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let k = 0; k < len - 1; k++) {
          const idxA = (rp.trailHead - 1 - k + len) % len;
          const idxB = (rp.trailHead - 2 - k + len) % len;
          const a = rp.trailPoints[idxA];
          const b = rp.trailPoints[idxB];
          if (a.life <= 0 || b.life <= 0) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) > 100) continue;
          const ratio = Math.min(a.life / a.maxLife, b.life / b.maxLife);
          ctx.strokeStyle = `rgba(255, 230, 0, ${0.5 * ratio})`;
          ctx.lineWidth = Math.max(2, 11 * ratio);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      this.drawGlow(ctx, rp.x, rp.y, cls.color, isTank ? 64 : 48, 0.5);

      if (rp.shield > 0) {
        ctx.save();
        ctx.strokeStyle = kopusDef.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, isTank ? 35 : 27, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (rp.equippedVehicle) {
        this.drawHypercar2D(
          ctx,
          rp.x,
          rp.y,
          rp.hullAngle,
          rp.angle,
          rp.equippedVehicle,
          rp.vehicleLevel,
          1.08,
          false,
          0,
          rp.wheelSpin,
          rp.wheelSteer,
          rp.wheelDrift
        );
      } else if (isTank) {
        this.drawTank2D(ctx, rp.x, rp.y, rp.hullAngle, rp.angle, cls.color, 1.0, false, 0);
      } else {
        this.drawFighterShape2D(ctx, rp.x, rp.y, rp.angle, rp.equippedFighter, cls.color, 1.0, false);
      }

      if (rp.winterTheme || this.winterTheme) {
        this.drawSantaHat2D(ctx, rp.x, rp.y - (isTank ? 11 : 13), isTank ? 0.92 : 0.78);
      }

      const nameplate = `${rp.nickname} #${rp.shortId}`;
      const snowyBanner = this.resolveRemoteRankBanner(rp.rankPoints, rp.isZavoyevatel, rp.rankTier);

      ctx.save();
      if (!snowyBanner.bannerKey) {
        ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#06080f';
        ctx.fillText(nameplate, rp.x + 1, rp.y - 34);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(nameplate, rp.x, rp.y - 35);
      }

      ctx.fillStyle = 'rgba(6, 8, 15, 0.85)';
      ctx.fillRect(rp.x - 22, rp.y - 29, 44, 4);
      ctx.fillStyle = '#39ff14';
      ctx.fillRect(rp.x - 22, rp.y - 29, 44 * Math.max(0, Math.min(1, rp.hp / rp.maxHp)), 4);

      ctx.font = '700 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = kopusDef.color;
      ctx.fillText(`Kopus Lv.${rp.kopusLevel}`, rp.x, rp.y + (isTank ? 36 : 30));
      ctx.restore();

      if (snowyBanner.bannerKey) {
        this.drawFloatingRankBanner2D(
          ctx,
          rp.x,
          rp.y - (isTank ? 62 : 56),
          snowyBanner.bannerKey,
          rp.equippedFighter,
          snowyBanner.label,
          nameplate,
          0.92,
          1
        );
      }
    }
  }

  private renderDashGhosts2D(ctx: CanvasRenderingContext2D): void {
    for (const g of this.dashGhosts.items) {
      if (!g.active) continue;
      const alpha = (g.life / g.maxLife) * 0.45;
      ctx.save();
      ctx.globalAlpha = alpha;
      this.drawFighterShape2D(ctx, g.x, g.y, g.angle, g.classId, g.color, 0.95, false);
      ctx.restore();
    }
  }

  private renderTelegraphs2D(ctx: CanvasRenderingContext2D): void {
    for (const en of this.enemies.items) {
      if (!en.active || en.aiState !== 'windup') continue;
      const progress = 1 - en.stateTimer / Math.max(0.01, en.windupDuration);
      ctx.save();
      if (en.type === 'sniper') {
        ctx.strokeStyle = `rgba(255, 42, 133, ${0.28 + progress * 0.65})`;
        ctx.lineWidth = 1.5 + progress * 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(en.x, en.y);
        ctx.lineTo(en.x + Math.cos(en.aimAngle) * 650, en.y + Math.sin(en.aimAngle) * 650);
        ctx.stroke();
      } else if (en.type === 'charger') {
        ctx.translate(en.x, en.y);
        ctx.rotate(en.aimAngle);
        ctx.fillStyle = `rgba(255, 213, 0, ${0.1 + progress * 0.16})`;
        ctx.strokeStyle = `rgba(255, 213, 0, ${0.4 + progress * 0.5})`;
        ctx.lineWidth = 1.5;
        ctx.fillRect(0, -en.radius, 240, en.radius * 2);
        ctx.strokeRect(0, -en.radius, 240, en.radius * 2);
      } else if (en.type === 'boss' || en.type === 'santa_boss' || en.type === 'snowy_gift_boss') {
        ctx.strokeStyle =
          en.type === 'santa_boss'
            ? `rgba(239, 68, 68, ${0.38 + progress * 0.55})`
            : en.type === 'snowy_gift_boss'
            ? `rgba(56, 189, 248, ${0.42 + progress * 0.55})`
            : `rgba(255, 42, 133, ${0.35 + progress * 0.55})`;
        ctx.lineWidth = en.type === 'snowy_gift_boss' ? 3.2 : 2.5;
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.radius + 18 + (1 - progress) * 28, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderEnemies2D(ctx: CanvasRenderingContext2D): void {
    for (const en of this.enemies.items) {
      if (!en.active) continue;
      const dyingScale = en.aiState === 'dying' ? Math.max(0.05, en.deathTimer / 0.22) : 1;
      const flash = en.hitFlash > 0 || en.aiState === 'dying';
      const isBoss = en.type === 'boss' || en.type === 'santa_boss' || en.type === 'snowy_gift_boss';

      if (en.aiState !== 'dying') {
        this.drawGlow(ctx, en.x, en.y, en.color, en.radius * 2.1, isBoss ? 0.55 : 0.4);
      }

      if (en.type === 'snowman') {
        ctx.save();
        ctx.translate(en.x, en.y);
        ctx.rotate(en.angle);
        ctx.scale(dyingScale, dyingScale);

        // Snowman base body
        ctx.fillStyle = flash ? '#ffffff' : '#e0f2fe';
        ctx.strokeStyle = flash ? '#ffffff' : '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 3, en.radius * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Upper head
        ctx.beginPath();
        ctx.arc(0, -en.radius * 0.45, en.radius * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Carrot nose & eyes
        if (!flash) {
          ctx.fillStyle = '#ff6b2b';
          ctx.beginPath();
          ctx.moveTo(0, -en.radius * 0.45);
          ctx.lineTo(8, -en.radius * 0.38);
          ctx.lineTo(0, -en.radius * 0.31);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#06080f';
          ctx.beginPath();
          ctx.arc(-3.5, -en.radius * 0.58, 1.7, 0, Math.PI * 2);
          ctx.arc(3.5, -en.radius * 0.58, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (en.type === 'snowy_gift_boss') {
        ctx.save();
        ctx.translate(en.x, en.y);
        ctx.rotate(en.angle);
        const pulse = 1 + Math.sin(this.ambientTime * 3.5) * 0.04;
        ctx.scale(pulse, pulse);

        const s = en.radius * 0.88;
        // Outer icy aura ring
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, en.radius + 14, this.ambientTime, this.ambientTime + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Gift cube body
        ctx.fillStyle = flash ? '#ffffff' : '#0b203a';
        ctx.strokeStyle = flash ? '#ffffff' : '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeRect(-s, -s, s * 2, s * 2);

        if (!flash) {
          // Gold & crimson festive cross ribbons
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-10, -s, 20, s * 2);
          ctx.fillRect(-s, -10, s * 2, 20);
          ctx.fillStyle = '#FFE600';
          ctx.fillRect(-4, -s, 8, s * 2);
          ctx.fillRect(-s, -4, s * 2, 8);

          // Crowned icy bow at top
          ctx.strokeStyle = '#FFE600';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(-14, -s - 8, 12, 7, -0.35, 0, Math.PI * 2);
          ctx.ellipse(14, -s - 8, 12, 7, 0.35, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (en.type === 'gift_pinata') {
        ctx.save();
        ctx.translate(en.x, en.y);
        ctx.rotate(en.angle);
        const pulse = 1 + Math.sin(this.ambientTime * 6 + en.id) * 0.08;
        ctx.scale(dyingScale * pulse, dyingScale * pulse);

        const s = en.radius * 0.92;
        ctx.fillStyle = flash ? '#ffffff' : '#991b1b';
        ctx.strokeStyle = flash ? '#ffffff' : '#ffd500';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeRect(-s, -s, s * 2, s * 2);

        if (!flash) {
          ctx.fillStyle = '#ffd500';
          ctx.fillRect(-3.5, -s, 7, s * 2);
          ctx.fillRect(-s, -3.5, s * 2, 7);
        }
        ctx.restore();
      } else {
        const pts = ENEMY_SHAPES[en.type];
        ctx.save();
        ctx.translate(en.x, en.y);
        ctx.rotate(en.angle);
        ctx.scale(dyingScale, dyingScale);

        ctx.fillStyle = flash ? '#ffffff' : en.type === 'santa_boss' ? '#2a0812' : '#0b0e1c';
        ctx.strokeStyle = flash ? '#ffffff' : en.color;
        ctx.lineWidth = isBoss ? 3.2 : 2.2;

        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const vx = pts[i][0] * en.radius;
          const vy = pts[i][1] * en.radius;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = flash ? '#ffffff' : en.type === 'santa_boss' ? '#ffd500' : en.color;
        ctx.beginPath();
        ctx.arc(0, 0, isBoss ? 12 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (en.hasSantaHat && en.aiState !== 'dying') {
        const hatScale = isBoss ? 1.75 : en.type === 'snowman' ? 0.88 : 0.72;
        this.drawSantaHat2D(ctx, en.x, en.y - en.radius * 0.85, hatScale);
      }

      if (en.aiState !== 'dying' && !isBoss && en.hp < en.maxHp) {
        const bw = en.radius * 2;
        const ratio = Math.max(0, en.hp / en.maxHp);
        ctx.fillStyle = 'rgba(6, 8, 15, 0.85)';
        ctx.fillRect(en.x - bw / 2, en.y - en.radius - 10, bw, 4);
        ctx.fillStyle = en.color;
        ctx.fillRect(en.x - bw / 2, en.y - en.radius - 10, bw * ratio, 4);
      }
    }
  }

  private renderPlayerBullets2D(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.lineCap = 'round';
    for (const b of this.playerBullets.items) {
      if (!b.active) continue;
      this.drawGlow(ctx, b.x, b.y, b.color, b.radius * (b.isCannonShell ? 4.2 : 3.2), 0.7);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.radius * 1.4;
      ctx.beginPath();
      ctx.moveTo(b.prevX, b.prevY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.fillStyle = b.isCannonShell ? '#ffd500' : '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * (b.isCannonShell ? 0.75 : 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderEnemyBullets2D(ctx: CanvasRenderingContext2D): void {
    for (const eb of this.enemyBullets.items) {
      if (!eb.active) continue;
      this.drawGlow(ctx, eb.x, eb.y, eb.color, eb.radius * 3.2, 0.7);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = eb.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private renderBeams2D(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const b of this.beams.items) {
      if (!b.active) continue;
      const alpha = b.life / b.maxLife;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * 2.4;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = b.width * 0.75;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderCoins2D(ctx: CanvasRenderingContext2D): void {
    for (const c of this.coins.items) {
      if (!c.active) continue;
      const pulse = 1 + Math.sin(c.phase) * 0.14;
      const blink = c.life < 3.5 && Math.floor(c.life * 10) % 2 === 0;
      if (blink) continue;

      this.drawGlow(ctx, c.x, c.y, '#ffd500', 20, 0.5);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(-1.8, -1.8, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderGiftBoxes2D(ctx: CanvasRenderingContext2D): void {
    for (const box of this.giftBoxes.items) {
      if (!box.active) continue;
      const pulse = 1 + Math.sin(box.phase) * 0.15;
      const blink = box.life < 4 && Math.floor(box.life * 10) % 2 === 0;
      if (blink) continue;

      this.drawGlow(ctx, box.x, box.y, '#ffd500', 26, 0.55);
      ctx.save();
      ctx.translate(box.x, box.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#b91c1c';
      ctx.strokeStyle = '#ffd500';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);

      ctx.fillStyle = '#ffd500';
      ctx.fillRect(-2.4, -10, 4.8, 20);
      ctx.fillRect(-10, -2.4, 20, 4.8);
      ctx.restore();
    }
  }

  private renderParticles2D(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const p of this.particles.items) {
      if (!p.active) continue;
      const t = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'ring') {
        const radius = p.size * (1 - t);
        ctx.globalAlpha = t * 0.85;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * t;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, radius), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'shard') {
        ctx.save();
        ctx.globalAlpha = t;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        ctx.restore();
      } else {
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * t, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderFloatingTexts2D(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts.items) {
      if (!ft.active) continue;
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#06080f';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  // -------------------- 2.5D / PSEUDO-3D PERSPECTIVE MODE --------------------
  private renderScene3D(ctx: CanvasRenderingContext2D): void {
    const mapTheme: ArenaMapId = this.selectedArenaMap ?? 'kiber_taktik';
    const palette = this.getArenaPalette();

    // Map-themed cyber sky gradient (cached per map & viewport height)
    ctx.fillStyle = this.getSkyGradientForMap(mapTheme);
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle deep parallax sub-grid layer at z = -85
    this.renderParallaxSubGrid3D(ctx);

    // Main Arena Floor Deck at z = 0
    this.renderArenaFloor3D(ctx);

    const sideColor = palette.wallSideColor;
    const backColor = palette.wallBackColor;

    // Back & Side Extruded 3D Walls + Exterior & Perimeter Glowing Pillars
    this.renderExtrudedPillar3D(ctx, -90, -70, 32, 165, sideColor);
    this.renderExtrudedPillar3D(ctx, ARENA_WIDTH + 90, -70, 32, 165, sideColor);
    this.renderExtrudedWall3D(ctx, 0, 0, ARENA_WIDTH, 0, 58, backColor, true);
    this.renderExtrudedWall3D(ctx, 0, 0, 0, ARENA_HEIGHT, 54, sideColor, false);
    this.renderExtrudedWall3D(ctx, ARENA_WIDTH, 0, ARENA_WIDTH, ARENA_HEIGHT, 54, sideColor, false);

    // Back wall pillars
    this.renderExtrudedPillar3D(ctx, 0, 0, 26, 118, backColor);
    this.renderExtrudedPillar3D(ctx, 550, 0, 20, 92, backColor);
    this.renderExtrudedPillar3D(ctx, 1100, 0, 24, 108, sideColor);
    this.renderExtrudedPillar3D(ctx, 1650, 0, 20, 92, backColor);
    this.renderExtrudedPillar3D(ctx, ARENA_WIDTH, 0, 26, 118, backColor);

    // Side wall pillars
    this.renderExtrudedPillar3D(ctx, 0, 500, 20, 88, sideColor);
    this.renderExtrudedPillar3D(ctx, 0, 1000, 20, 88, sideColor);
    this.renderExtrudedPillar3D(ctx, ARENA_WIDTH, 500, 20, 88, sideColor);
    this.renderExtrudedPillar3D(ctx, ARENA_WIDTH, 1000, 20, 88, sideColor);

    if (this.shouldRenderFestiveProps()) {
      this.renderFestiveProps3D(ctx);
    }

    if (this.gameState === 'title') {
      this.renderTitleShowcase3D(ctx);
      this.renderParticles3D(ctx);
      this.renderExtrudedWall3D(ctx, 0, ARENA_HEIGHT, ARENA_WIDTH, ARENA_HEIGHT, 38, backColor, true);
      return;
    }

    // Ground Telegraphs, Tank Track Marks & Dynamic Drop Shadows on z = 0
    this.renderTrackMarks3D(ctx);
    this.renderTelegraphs3D(ctx);
    this.renderGroundShadows3D(ctx);
    this.renderBeams3D(ctx);
    this.drawVehicleTrail3D(ctx);
    this.drawGoldenTrail3D(ctx);

    // Painter-sorted volumetric entities (far-to-near along world Y)
    this.renderDepthSortedEntities3D(ctx);

    this.renderParticles3D(ctx);
    this.renderFloatingTexts3D(ctx);

    // Front perimeter laser wall + pillars
    this.renderExtrudedWall3D(ctx, 0, ARENA_HEIGHT, ARENA_WIDTH, ARENA_HEIGHT, 38, backColor, true);
    this.renderExtrudedPillar3D(ctx, 0, ARENA_HEIGHT, 26, 98, backColor);
    this.renderExtrudedPillar3D(ctx, 550, ARENA_HEIGHT, 18, 68, backColor);
    this.renderExtrudedPillar3D(ctx, 1100, ARENA_HEIGHT, 22, 76, sideColor);
    this.renderExtrudedPillar3D(ctx, 1650, ARENA_HEIGHT, 18, 68, backColor);
    this.renderExtrudedPillar3D(ctx, ARENA_WIDTH, ARENA_HEIGHT, 26, 98, backColor);
  }

  private renderParallaxSubGrid3D(ctx: CanvasRenderingContext2D): void {
    const palette = this.getArenaPalette();
    const step = 320;
    const z = -85;
    const pA = this.pScratchA;
    const pB = this.pScratchB;

    ctx.save();
    ctx.strokeStyle = palette.subGrid3d;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -320; x <= ARENA_WIDTH + 320; x += step) {
      this.projectPoint(x, -200, z, pA);
      this.projectPoint(x, ARENA_HEIGHT + 200, z, pB);
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
    }
    for (let y = -160; y <= ARENA_HEIGHT + 160; y += step) {
      this.projectPoint(-320, y, z, pA);
      this.projectPoint(ARENA_WIDTH + 320, y, z, pB);
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private renderArenaFloor3D(ctx: CanvasRenderingContext2D): void {
    const mapTheme: ArenaMapId = this.selectedArenaMap ?? 'kiber_taktik';
    const palette = this.getArenaPalette();
    const tl = this.projectPoint(0, 0, 0, this.pScratchA);
    const tr = this.projectPoint(ARENA_WIDTH, 0, 0, this.pScratchB);
    const br = this.projectPoint(ARENA_WIDTH, ARENA_HEIGHT, 0, this.pScratchC);
    const bl = this.projectPoint(0, ARENA_HEIGHT, 0, this.pScratchD);

    // Arena deck plate
    ctx.save();
    ctx.fillStyle = palette.floor3d;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();

    const pA = this.pScratchA;
    const pB = this.pScratchB;
    const pC = this.pScratchC;
    const pD = this.pScratchD;

    // Distinct 3D map-specific floor terrain markings
    if (mapTheme === 'qishki_neon') {
      // Frosted packed snow plates & ice highlights
      ctx.fillStyle = 'rgba(219, 234, 254, 0.16)';
      for (let x = 110; x < ARENA_WIDTH - 110; x += 330) {
        for (let y = 110; y < ARENA_HEIGHT - 110; y += 330) {
          this.projectPoint(x, y, 0, pA);
          this.projectPoint(x + 180, y, 0, pB);
          this.projectPoint(x + 180, y + 140, 0, pC);
          this.projectPoint(x, y + 140, 0, pD);
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.lineTo(pC.x, pC.y);
          ctx.lineTo(pD.x, pD.y);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (mapTheme === 'tungi_asfalt') {
      // Wet asphalt cyan lane edges & golden dashed road stripes
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 220; x < ARENA_WIDTH; x += 440) {
        this.projectPoint(x, 0, 0, pA);
        this.projectPoint(x, ARENA_HEIGHT, 0, pB);
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 440; x < ARENA_WIDTH; x += 440) {
        for (let y = 40; y < ARENA_HEIGHT - 40; y += 110) {
          this.projectPoint(x, y, 0, pA);
          this.projectPoint(x, y + 55, 0, pB);
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
        }
      }
      ctx.stroke();

      // Streetlamp warm pools on wet asphalt
      ctx.fillStyle = 'rgba(251, 191, 36, 0.11)';
      for (let x = 330; x < ARENA_WIDTH; x += 550) {
        for (let y = 330; y < ARENA_HEIGHT; y += 440) {
          this.projectPoint(x, y, 0, pA);
          const rx = 56 * pA.s;
          ctx.beginPath();
          ctx.ellipse(pA.x, pA.y, rx, rx * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (mapTheme === 'muzli_qala') {
      // Deep glacier tiles + ice cracks + frost mist
      ctx.fillStyle = 'rgba(8, 47, 73, 0.52)';
      for (let x = 0; x < ARENA_WIDTH; x += 330) {
        for (let y = 0; y < ARENA_HEIGHT; y += 330) {
          if (((x / 330 + y / 330) & 1) === 0) {
            this.projectPoint(x, y, 0, pA);
            this.projectPoint(Math.min(ARENA_WIDTH, x + 330), y, 0, pB);
            this.projectPoint(Math.min(ARENA_WIDTH, x + 330), Math.min(ARENA_HEIGHT, y + 330), 0, pC);
            this.projectPoint(x, Math.min(ARENA_HEIGHT, y + 330), 0, pD);
            ctx.beginPath();
            ctx.moveTo(pA.x, pA.y);
            ctx.lineTo(pB.x, pB.y);
            ctx.lineTo(pC.x, pC.y);
            ctx.lineTo(pD.x, pD.y);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
      // Glacier ice cracks
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 160; x < ARENA_WIDTH - 160; x += 440) {
        for (let y = 160; y < ARENA_HEIGHT - 160; y += 330) {
          this.projectPoint(x, y, 0, pA);
          this.projectPoint(x + 95, y + 48, 0, pB);
          this.projectPoint(x + 165, y + 25, 0, pC);
          this.projectPoint(x + 125, y + 115, 0, pD);
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.lineTo(pC.x, pC.y);
          ctx.moveTo(pB.x, pB.y);
          ctx.lineTo(pD.x, pD.y);
        }
      }
      ctx.stroke();
    } else if (mapTheme === 'oltin_zavoyevatel') {
      // Gold championship centerpiece ring & crown emblem on obsidian floor
      const cx = ARENA_WIDTH / 2;
      const cy = ARENA_HEIGHT / 2;
      const cProj = this.projectPoint(cx, cy, 0, pA);
      ctx.strokeStyle = 'rgba(255, 230, 0, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cProj.x, cProj.y, 260 * cProj.s, 145 * cProj.s, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cProj.x, cProj.y, 175 * cProj.s, 96 * cProj.s, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Gold spotlight pools across obsidian floor
      ctx.fillStyle = 'rgba(255, 230, 0, 0.08)';
      for (let x = 330; x < ARENA_WIDTH; x += 550) {
        for (let y = 330; y < ARENA_HEIGHT; y += 440) {
          this.projectPoint(x, y, 0, pB);
          const rx = 52 * pB.s;
          ctx.beginPath();
          ctx.ellipse(pB.x, pB.y, rx, rx * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Perspective Grid Lines
    const step = 110;
    ctx.lineWidth = 1;
    ctx.strokeStyle = palette.gridColor3d;
    ctx.beginPath();
    for (let x = 0; x <= ARENA_WIDTH; x += step) {
      this.projectPoint(x, 0, 0, pA);
      this.projectPoint(x, ARENA_HEIGHT, 0, pB);
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
    }
    for (let y = 0; y <= ARENA_HEIGHT; y += step) {
      this.projectPoint(0, y, 0, pA);
      this.projectPoint(ARENA_WIDTH, y, 0, pB);
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
    }
    ctx.stroke();

    // Glowing floor intersection beacons / crystals / gold nodes
    const major = 330;
    ctx.fillStyle = palette.beacon3d;
    for (let x = major; x < ARENA_WIDTH; x += major) {
      for (let y = major; y < ARENA_HEIGHT; y += major) {
        this.projectPoint(x, y, 0, pA);
        if (pA.x < -20 || pA.x > this.width + 20 || pA.y < -20 || pA.y > this.height + 20) continue;
        const sz = 4.8 * pA.s;
        ctx.fillRect(pA.x - sz, pA.y - sz * 0.6, sz * 2, sz * 1.2);
      }
    }
    ctx.restore();
  }

  private renderFestiveProps3D(ctx: CanvasRenderingContext2D): void {
    // 3D Cyber-pine trees along perimeter
    for (let i = 0; i < FESTIVE_TREES.length; i++) {
      const [tx, ty, sc] = FESTIVE_TREES[i];
      if (Math.abs(tx - this.camX) > this.width * 1.1 && Math.abs(ty - this.camY) > this.height * 1.1) {
        continue;
      }
      this.renderDropShadow3D(ctx, tx, ty, 24 * sc, 'rgba(0, 0, 0, 0.55)');
      // 3 stacked pine prism tiers
      this.drawPolygonPrism3D(ctx, tx, ty, 0, 4, 30 * sc, sc, TREE_BASE_PTS, '#39ff14', '#062c1c', false, 1, 0);
      this.drawPolygonPrism3D(ctx, tx, ty, 0, 26 * sc, 52 * sc, sc * 0.72, TREE_BASE_PTS, '#a5f3fc', '#093828', false, 1, 0);
      this.drawPolygonPrism3D(ctx, tx, ty, 0, 48 * sc, 68 * sc, sc * 0.45, TREE_BASE_PTS, '#39ff14', '#0c4430', false, 1, 0);

      const star = this.projectPoint(tx, ty, 74 * sc, this.pScratchA);
      ctx.save();
      ctx.fillStyle = '#ffd500';
      ctx.beginPath();
      ctx.arc(star.x, star.y, 4.5 * star.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3D Gift-box crates
    for (let i = 0; i < FESTIVE_CRATES.length; i++) {
      const [bx, by, col] = FESTIVE_CRATES[i];
      if (Math.abs(bx - this.camX) > this.width * 1.1 && Math.abs(by - this.camY) > this.height * 1.1) {
        continue;
      }
      this.renderDropShadow3D(ctx, bx, by, 15, 'rgba(0, 0, 0, 0.55)');
      this.drawPolygonPrism3D(ctx, bx, by, 0, 0, 22, 13, UNIT_SQUARE_SHAPE, col, '#18142b', false, 1, 3);
    }
  }

  private renderTrackMarks3D(ctx: CanvasRenderingContext2D): void {
    const p = this.pScratchA;
    ctx.save();
    for (const tm of this.trackMarks.items) {
      if (!tm.active) continue;
      this.projectPoint(tm.x, tm.y, 0, p);
      ctx.save();
      ctx.globalAlpha = (tm.life / tm.maxLife) * 0.35;
      ctx.translate(p.x, p.y);
      ctx.rotate(tm.angle);
      ctx.fillStyle = '#ffd500';
      const w = 8 * p.s;
      const h = 4 * p.s;
      ctx.fillRect(-w * 0.5, -16 * p.s, w, h);
      ctx.fillRect(-w * 0.5, 12 * p.s, w, h);
      ctx.restore();
    }
    ctx.restore();
  }

  private renderExtrudedWall3D(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    wallHeight: number,
    color: string,
    isHorizontal: boolean
  ): void {
    const mapTheme: ArenaMapId = this.selectedArenaMap ?? 'kiber_taktik';
    const b1 = this.projectPoint(x1, y1, 0, this.pScratchA);
    const b2 = this.projectPoint(x2, y2, 0, this.pScratchB);
    const t1 = this.projectPoint(x1, y1, wallHeight, this.pScratchC);
    const t2 = this.projectPoint(x2, y2, wallHeight, this.pScratchD);

    ctx.save();
    ctx.fillStyle = this.hexToRgba(color, mapTheme === 'kiber_taktik' ? 0.09 : 0.16);
    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.closePath();
    ctx.fill();

    const ribCount = isHorizontal ? 8 : 6;
    ctx.strokeStyle = this.hexToRgba(color, 0.42);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 1; i < ribCount; i++) {
      const f = i / ribCount;
      const rx = x1 + (x2 - x1) * f;
      const ry = y1 + (y2 - y1) * f;
      const rb = this.projectPoint(rx, ry, 0, this.pScratchA);
      const rt = this.projectPoint(rx, ry, wallHeight, this.pScratchB);
      ctx.moveTo(rb.x, rb.y);
      ctx.lineTo(rt.x, rt.y);
    }
    ctx.stroke();

    this.projectPoint(x1, y1, 0, b1);
    this.projectPoint(x2, y2, 0, b2);
    this.projectPoint(x1, y1, wallHeight, t1);
    this.projectPoint(x2, y2, wallHeight, t2);

    ctx.strokeStyle = this.hexToRgba(color, 0.65);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.stroke();

    if (mapTheme === 'qishki_neon') {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.setLineDash([24, 24]);
      ctx.beginPath();
      ctx.moveTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (mapTheme === 'tungi_asfalt') {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.stroke();

      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([28, 22]);
      ctx.beginPath();
      ctx.moveTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderExtrudedPillar3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    halfSize: number,
    heightZ: number,
    color: string
  ): void {
    const palette = this.getArenaPalette();
    this.drawPolygonPrism3D(
      ctx,
      wx,
      wy,
      0,
      0,
      16,
      halfSize * 1.32,
      UNIT_SQUARE_SHAPE,
      color,
      palette.pillarBaseFill,
      false,
      1.0,
      0
    );
    this.drawPolygonPrism3D(
      ctx,
      wx,
      wy,
      0,
      16,
      heightZ,
      halfSize,
      UNIT_SQUARE_SHAPE,
      color,
      palette.pillarTopFill,
      false,
      1.0,
      7.5
    );
  }

  private drawPolygonPrism3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    angle: number,
    zBottom: number,
    zTop: number,
    scale: number,
    localPts: ReadonlyArray<readonly [number, number]>,
    neonColor: string,
    bodyFill: string,
    hitFlash: boolean,
    alpha = 1,
    coreRadius = 4.4 * scale
  ): void {
    const count = Math.min(12, localPts.length);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const p = this.pScratchA;

    for (let i = 0; i < count; i++) {
      const lx = localPts[i][0] * scale;
      const ly = localPts[i][1] * scale;
      const rx = wx + lx * cos - ly * sin;
      const ry = wy + lx * sin + ly * cos;

      this.projectPoint(rx, ry, zBottom, p);
      this.polyBotPts[i].x = p.x;
      this.polyBotPts[i].y = p.y;

      this.projectPoint(rx, ry, zTop, p);
      this.polyTopPts[i].x = p.x;
      this.polyTopPts[i].y = p.y;
    }

    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = hitFlash ? 'rgba(255,255,255,0.75)' : bodyFill;
    ctx.strokeStyle = hitFlash ? '#ffffff' : this.hexToRgba(neonColor, 0.52);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      ctx.beginPath();
      ctx.moveTo(this.polyBotPts[i].x, this.polyBotPts[i].y);
      ctx.lineTo(this.polyBotPts[next].x, this.polyBotPts[next].y);
      ctx.lineTo(this.polyTopPts[next].x, this.polyTopPts[next].y);
      ctx.lineTo(this.polyTopPts[i].x, this.polyTopPts[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.strokeStyle = hitFlash ? '#ffffff' : this.hexToRgba(neonColor, 0.45);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      if (i === 0) ctx.moveTo(this.polyBotPts[i].x, this.polyBotPts[i].y);
      else ctx.lineTo(this.polyBotPts[i].x, this.polyBotPts[i].y);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = hitFlash ? '#ffffff' : '#090e1d';
    ctx.strokeStyle = hitFlash ? '#ffffff' : neonColor;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      if (i === 0) ctx.moveTo(this.polyTopPts[i].x, this.polyTopPts[i].y);
      else ctx.lineTo(this.polyTopPts[i].x, this.polyTopPts[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (coreRadius > 0) {
      this.projectPoint(wx, wy, zTop + 4, p);
      ctx.fillStyle = hitFlash ? '#ffffff' : neonColor;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, coreRadius * p.s, coreRadius * 0.72 * p.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawTank3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    baseZ: number,
    hullAngle: number,
    turretAngle: number,
    color: string,
    scale: number,
    hitFlash: boolean,
    alpha = 1
  ): void {
    // 1. Extruded Left & Right Caterpillar Treads (z = baseZ..baseZ+10)
    this.drawPolygonPrism3D(ctx, wx, wy, hullAngle, baseZ, baseZ + 10, scale, TANK_TREAD_LEFT, '#94a3b8', '#0f172a', hitFlash, alpha, 0);
    this.drawPolygonPrism3D(ctx, wx, wy, hullAngle, baseZ, baseZ + 10, scale, TANK_TREAD_RIGHT, '#94a3b8', '#0f172a', hitFlash, alpha, 0);

    // 2. Heavy Sloped Armored Hull (z = baseZ+4..baseZ+19)
    this.drawPolygonPrism3D(ctx, wx, wy, hullAngle, baseZ + 4, baseZ + 19, scale, TANK_HULL_PTS, color, '#111827', hitFlash, alpha, 0);

    // 3. Rotating Main Cannon Barrel (z = baseZ+21..baseZ+27)
    this.drawPolygonPrism3D(ctx, wx, wy, turretAngle, baseZ + 21, baseZ + 27, scale, TANK_BARREL_PTS, '#00f5ff', '#1e293b', hitFlash, alpha, 0);

    // 4. Armored Rotating Turret Dome (z = baseZ+18..baseZ+31)
    this.drawPolygonPrism3D(ctx, wx, wy, turretAngle, baseZ + 18, baseZ + 31, scale, TANK_TURRET_PTS, color, '#0b1326', hitFlash, alpha, 4.5 * scale);
  }

  private renderDropShadow3D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    radius: number,
    tint = 'rgba(0, 0, 0, 0.65)'
  ): void {
    const p = this.projectPoint(wx, wy, 0, this.pScratchA);
    ctx.save();
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius * p.s, radius * 0.56 * p.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderTitleShowcase3D(ctx: CanvasRenderingContext2D): void {
    const cls = FIGHTER_CLASSES[this.selectedClass];
    const isDesktop = this.width >= 900;
    const cx = this.camX + (isDesktop ? 230 : 60);
    const cy = this.camY - (isDesktop ? 20 : 120);
    const shipScale = isDesktop ? 2.0 : 1.3;
    const hoverZ = 24 + Math.sin(this.ambientTime * 3) * 5;

    const vStats3d = getVehicleStats(this.vehicles);
    const showcaseColor3d = vStats3d.def ? vStats3d.def.accentColor : cls.color;

    this.renderDropShadow3D(ctx, cx, cy, 38 * shipScale, 'rgba(0, 0, 0, 0.7)');
    const floorP = this.projectPoint(cx, cy, 0, this.pScratchA);
    this.drawGlow(ctx, floorP.x, floorP.y, showcaseColor3d, isDesktop ? 160 : 95, 0.34);

    ctx.save();
    ctx.strokeStyle = this.hexToRgba(showcaseColor3d, 0.45);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const ringR = isDesktop ? 98 : 60;
    ctx.ellipse(floorP.x, floorP.y, ringR * floorP.s, ringR * 0.65 * floorP.s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const shipP = this.projectPoint(cx, cy, hoverZ, this.pScratchA);
    this.drawGlow(ctx, shipP.x, shipP.y, showcaseColor3d, isDesktop ? 150 : 90, 0.3);
    if (vStats3d.def) {
      const demoHull3d = this.ambientTime * 0.42 - Math.PI / 2;
      const demoAim3d = demoHull3d + Math.sin(this.ambientTime * 1.15) * 0.42;
      this.drawHypercar3D(
        ctx,
        cx,
        cy,
        demoHull3d,
        demoAim3d,
        vStats3d.def.id,
        vStats3d.level,
        shipScale * 0.94,
        false,
        1
      );
      if (this.winterTheme) {
        this.drawSantaHat3D(ctx, cx, cy, 34, shipScale * 0.65);
      }
    } else if (this.selectedClass === 'tank') {
      this.drawTank3D(
        ctx,
        cx,
        cy,
        4,
        -Math.PI / 2,
        this.ambientTime * 0.55 - Math.PI / 2,
        cls.color,
        shipScale * 0.88,
        false,
        1
      );
      if (this.winterTheme) {
        this.drawSantaHat3D(ctx, cx, cy, 38, shipScale * 0.65);
      }
    } else {
      this.drawPolygonPrism3D(
        ctx,
        cx,
        cy,
        this.ambientTime * 0.7 - Math.PI / 2,
        hoverZ - 14,
        hoverZ + 12,
        shipScale,
        SHIP_SHAPES[this.selectedClass],
        cls.color,
        '#0b1428',
        false,
        1
      );
      if (this.winterTheme) {
        this.drawSantaHat3D(ctx, cx, cy, hoverZ + 16, shipScale * 0.65);
      }
    }

    this.drawCompanionHolo3D(
      ctx,
      cx,
      cy,
      34,
      isDesktop ? 112 : 66,
      -this.ambientTime * 1.9,
      this.companions.equipped,
      isDesktop ? 1.08 : 0.84,
      1,
      this.companions.equipped === 'plasma_wolf'
    );

    const title3dRankInfo = getRankForPoints(this.rankPoints, this.isZavoyevatel);
    if (title3dRankInfo.bannerKey) {
      const idStr = this.playerId ? ` #${this.playerId}` : '';
      const np = this.nickname ? `${this.nickname}${idStr}` : undefined;
      this.drawFloatingRankBanner3D(
        ctx,
        cx,
        cy,
        this.selectedClass === 'tank' ? 96 : hoverZ + 82,
        title3dRankInfo.bannerKey,
        this.selectedClass,
        title3dRankInfo.shortName,
        np,
        isDesktop ? 1.12 : 0.9
      );
    }
  }

  private renderTelegraphs3D(ctx: CanvasRenderingContext2D): void {
    const pA = this.pScratchA;
    const pB = this.pScratchB;
    for (const en of this.enemies.items) {
      if (!en.active || en.aiState !== 'windup') continue;
      const progress = 1 - en.stateTimer / Math.max(0.01, en.windupDuration);
      ctx.save();
      if (en.type === 'sniper') {
        this.projectPoint(en.x, en.y, 6, pA);
        this.projectPoint(
          en.x + Math.cos(en.aimAngle) * 650,
          en.y + Math.sin(en.aimAngle) * 650,
          6,
          pB
        );
        ctx.strokeStyle = `rgba(255, 42, 133, ${0.32 + progress * 0.6})`;
        ctx.lineWidth = 1.6 + progress * 1.4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
      } else if (en.type === 'charger') {
        const cos = Math.cos(en.aimAngle);
        const sin = Math.sin(en.aimAngle);
        const px = -sin * en.radius;
        const py = cos * en.radius;
        const c1 = this.projectPoint(en.x + px, en.y + py, 2, this.pScratchA);
        const c2 = this.projectPoint(en.x - px, en.y - py, 2, this.pScratchB);
        const c3 = this.projectPoint(en.x + cos * 240 - px, en.y + sin * 240 - py, 2, this.pScratchC);
        const c4 = this.projectPoint(en.x + cos * 240 + px, en.y + sin * 240 + py, 2, this.pScratchD);
        ctx.fillStyle = `rgba(255, 213, 0, ${0.14 + progress * 0.18})`;
        ctx.strokeStyle = `rgba(255, 213, 0, ${0.45 + progress * 0.5})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.lineTo(c3.x, c3.y);
        ctx.lineTo(c4.x, c4.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (en.type === 'boss' || en.type === 'santa_boss' || en.type === 'snowy_gift_boss') {
        this.projectPoint(en.x, en.y, 4, pA);
        const r = (en.radius + 18 + (1 - progress) * 28) * pA.s;
        ctx.strokeStyle =
          en.type === 'santa_boss'
            ? `rgba(239, 68, 68, ${0.42 + progress * 0.52})`
            : en.type === 'snowy_gift_boss'
            ? `rgba(56, 189, 248, ${0.42 + progress * 0.55})`
            : `rgba(255, 42, 133, ${0.4 + progress * 0.55})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(pA.x, pA.y, r, r * Y_TILT_3D, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderGroundShadows3D(ctx: CanvasRenderingContext2D): void {
    this.renderDropShadow3D(
      ctx,
      this.px,
      this.py,
      this.stats.classId === 'tank' || this.stats.equippedVehicle ? 34 : 24,
      'rgba(0, 0, 0, 0.72)'
    );
    if (this.gameMode === 'duel' && this.remotePlayer.active) {
      this.renderDropShadow3D(
        ctx,
        this.remotePlayer.x,
        this.remotePlayer.y,
        this.remotePlayer.equippedFighter === 'tank' || this.remotePlayer.equippedVehicle ? 34 : 24,
        'rgba(0, 0, 0, 0.72)'
      );
    }
    if (this.gameMode === 'duel') {
      for (let i = 0; i < DUEL_COVER_OBSTACLES.length; i++) {
        const ob = DUEL_COVER_OBSTACLES[i];
        this.renderDropShadow3D(
          ctx,
          ob.x + 8,
          ob.y + 8,
          Math.max(ob.w, ob.h) * 0.55,
          'rgba(0, 0, 0, 0.52)'
        );
      }
    }
    if (this.gameMode === 'coop') {
      for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
        const actor = this.coopRemoteActiveList[i];
        this.renderDropShadow3D(
          ctx,
          actor.x,
          actor.y,
          actor.equippedFighter === 'tank' || actor.equippedVehicle ? 34 : 24,
          'rgba(0, 0, 0, 0.72)'
        );
      }
    }
    if (this.gameMode === 'snowy_gift') {
      for (let i = 0; i < this.snowyRemoteActiveList.length; i++) {
        const actor = this.snowyRemoteActiveList[i];
        this.renderDropShadow3D(
          ctx,
          actor.x,
          actor.y,
          actor.equippedFighter === 'tank' || actor.equippedVehicle ? 34 : 24,
          'rgba(0, 0, 0, 0.68)'
        );
      }
    }

    for (const en of this.enemies.items) {
      if (!en.active || en.aiState === 'dying') continue;
      this.renderDropShadow3D(ctx, en.x, en.y, en.radius * 1.08, 'rgba(0, 0, 0, 0.65)');
    }

    for (const c of this.coins.items) {
      if (!c.active) continue;
      this.renderDropShadow3D(ctx, c.x, c.y, 7, 'rgba(0, 0, 0, 0.5)');
    }

    for (const box of this.giftBoxes.items) {
      if (!box.active) continue;
      this.renderDropShadow3D(ctx, box.x, box.y, 11, 'rgba(0, 0, 0, 0.55)');
    }

    for (const b of this.playerBullets.items) {
      if (!b.active) continue;
      this.renderDropShadow3D(ctx, b.x, b.y, b.radius * 0.9, 'rgba(0, 0, 0, 0.45)');
    }

    for (const eb of this.enemyBullets.items) {
      if (!eb.active) continue;
      this.renderDropShadow3D(ctx, eb.x, eb.y, eb.radius * 0.95, 'rgba(0, 0, 0, 0.5)');
    }
  }

  private renderBeams3D(ctx: CanvasRenderingContext2D): void {
    const pA = this.pScratchA;
    const pB = this.pScratchB;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const b of this.beams.items) {
      if (!b.active) continue;
      const alpha = b.life / b.maxLife;
      this.projectPoint(b.x1, b.y1, 20, pA);
      this.projectPoint(b.x2, b.y2, 20, pB);

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * 2.4 * ((pA.s + pB.s) * 0.5);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = b.width * 0.75 * ((pA.s + pB.s) * 0.5);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderDepthSortedEntities3D(ctx: CanvasRenderingContext2D): void {
    const q = this.depthQueue;
    q.length = 0;

    const coins = this.coins.items;
    for (let i = 0; i < coins.length; i++) {
      if (coins[i].active) q.push({ y: coins[i].y, kind: 'coin', index: i });
    }
    const boxes = this.giftBoxes.items;
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].active) q.push({ y: boxes[i].y, kind: 'gift', index: i });
    }
    const ghosts = this.dashGhosts.items;
    for (let i = 0; i < ghosts.length; i++) {
      if (ghosts[i].active) q.push({ y: ghosts[i].y - 1, kind: 'ghost', index: i });
    }
    const enemies = this.enemies.items;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].active) q.push({ y: enemies[i].y, kind: 'enemy', index: i });
    }
    const pBullets = this.playerBullets.items;
    for (let i = 0; i < pBullets.length; i++) {
      if (pBullets[i].active) q.push({ y: pBullets[i].y, kind: 'pbullet', index: i });
    }
    const eBullets = this.enemyBullets.items;
    for (let i = 0; i < eBullets.length; i++) {
      if (eBullets[i].active) q.push({ y: eBullets[i].y, kind: 'ebullet', index: i });
    }
    if (this.gameMode === 'duel' && this.remotePlayer.active) {
      q.push({ y: this.remotePlayer.y, kind: 'remote', index: 0 });
    }
    if (this.gameMode === 'duel') {
      for (let i = 0; i < DUEL_COVER_OBSTACLES.length; i++) {
        const ob = DUEL_COVER_OBSTACLES[i];
        q.push({ y: ob.y + ob.h * 0.45, kind: 'obstacle', index: i });
      }
    }
    if (this.gameMode === 'coop') {
      for (let i = 0; i < this.coopRemoteActiveList.length; i++) {
        q.push({ y: this.coopRemoteActiveList[i].y, kind: 'coop_remote', index: i });
      }
    }
    if (this.gameMode === 'snowy_gift') {
      for (let i = 0; i < this.snowyRemoteActiveList.length; i++) {
        q.push({ y: this.snowyRemoteActiveList[i].y, kind: 'snowy_remote', index: i });
      }
    }
    q.push({ y: this.py, kind: 'player', index: 0 });

    q.sort((a, b) => a.y - b.y);

    for (let i = 0; i < q.length; i++) {
      const item = q[i];
      if (item.kind === 'coin') {
        this.renderSingleCoin3D(ctx, coins[item.index]);
      } else if (item.kind === 'gift') {
        this.renderSingleGiftBox3D(ctx, boxes[item.index]);
      } else if (item.kind === 'ghost') {
        this.renderSingleGhost3D(ctx, ghosts[item.index]);
      } else if (item.kind === 'enemy') {
        this.renderSingleEnemy3D(ctx, enemies[item.index]);
      } else if (item.kind === 'pbullet') {
        this.renderSinglePlayerBullet3D(ctx, pBullets[item.index]);
      } else if (item.kind === 'ebullet') {
        this.renderSingleEnemyBullet3D(ctx, eBullets[item.index]);
      } else if (item.kind === 'obstacle') {
        const ob = DUEL_COVER_OBSTACLES[item.index];
        if (ob) {
          this.renderDuelObstacle3D(ctx, ob);
        }
      } else if (item.kind === 'remote') {
        this.renderRemotePlayer3D(ctx);
      } else if (item.kind === 'coop_remote') {
        const actor = this.coopRemoteActiveList[item.index];
        if (actor) {
          this.renderRemoteActor3D(ctx, actor, item.index);
        }
      } else if (item.kind === 'snowy_remote') {
        const actor = this.snowyRemoteActiveList[item.index];
        if (actor) {
          this.renderSingleSnowyRemote3D(ctx, actor, item.index);
        }
      } else {
        this.renderPlayer3D(ctx);
      }
    }
  }

  private renderDuelObstacle3D(ctx: CanvasRenderingContext2D, ob: ArenaObstacle): void {
    const palette = this.getArenaPalette();
    const hw = ob.w * 0.5;
    const hh = ob.h * 0.5;
    const zBot = 0;
    const zTop = ob.height3d;
    const neonColor =
      ob.kind === 'pillar'
        ? palette.wallBackColor
        : ob.kind === 'wall'
        ? palette.wallSideColor
        : '#38bdf8';
    const bodyFill = ob.kind === 'pillar' ? palette.pillarBaseFill : palette.wallBodyFill;
    const topFill = ob.kind === 'pillar' ? palette.pillarTopFill : '#111a2e';

    const corners: ReadonlyArray<readonly [number, number]> = [
      [ob.x - hw, ob.y - hh],
      [ob.x + hw, ob.y - hh],
      [ob.x + hw, ob.y + hh],
      [ob.x - hw, ob.y + hh],
    ];
    const p = this.pScratchA;
    for (let i = 0; i < 4; i++) {
      this.projectPoint(corners[i][0], corners[i][1], zBot, p);
      this.polyBotPts[i].x = p.x;
      this.polyBotPts[i].y = p.y;
      this.projectPoint(corners[i][0], corners[i][1], zTop, p);
      this.polyTopPts[i].x = p.x;
      this.polyTopPts[i].y = p.y;
    }

    ctx.save();
    // Side walls (front-facing bottom/left/right visible faces)
    ctx.fillStyle = bodyFill;
    ctx.strokeStyle = this.hexToRgba(neonColor, 0.45);
    ctx.lineWidth = 1.25;
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      ctx.beginPath();
      ctx.moveTo(this.polyBotPts[i].x, this.polyBotPts[i].y);
      ctx.lineTo(this.polyBotPts[next].x, this.polyBotPts[next].y);
      ctx.lineTo(this.polyTopPts[next].x, this.polyTopPts[next].y);
      ctx.lineTo(this.polyTopPts[i].x, this.polyTopPts[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Top armored cap
    ctx.fillStyle = topFill;
    ctx.strokeStyle = neonColor;
    ctx.lineWidth = ob.kind === 'pillar' ? 2.4 : 1.9;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      if (i === 0) ctx.moveTo(this.polyTopPts[i].x, this.polyTopPts[i].y);
      else ctx.lineTo(this.polyTopPts[i].x, this.polyTopPts[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Detail overlay on top cap
    if (ob.kind === 'crate') {
      ctx.strokeStyle = this.hexToRgba(neonColor, 0.5);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(this.polyTopPts[0].x, this.polyTopPts[0].y);
      ctx.lineTo(this.polyTopPts[2].x, this.polyTopPts[2].y);
      ctx.moveTo(this.polyTopPts[1].x, this.polyTopPts[1].y);
      ctx.lineTo(this.polyTopPts[3].x, this.polyTopPts[3].y);
      ctx.stroke();
    } else if (ob.kind === 'pillar') {
      this.projectPoint(ob.x, ob.y, zTop + 2, p);
      ctx.fillStyle = neonColor;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 9 * p.s, 9 * Y_TILT_3D * p.s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Glowing horizontal band along front face of tactical wall (edge 2 -> 3)
      const bandZ = zTop * 0.55;
      const b1 = this.projectPoint(corners[3][0], corners[3][1], bandZ, this.pScratchA);
      const b2 = this.projectPoint(corners[2][0], corners[2][1], bandZ, this.pScratchB);
      ctx.strokeStyle = this.hexToRgba(neonColor, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderSingleCoin3D(ctx: CanvasRenderingContext2D, c: TonCoin): void {
    const blink = c.life < 3.5 && Math.floor(c.life * 10) % 2 === 0;
    if (blink) return;
    const hoverZ = 14 + Math.sin(c.phase) * 4;
    const pMid = this.projectPoint(c.x, c.y, hoverZ, this.pScratchA);
    const rx = 7.5 * pMid.s;

    this.drawGlow(ctx, pMid.x, pMid.y, '#ffd500', 19 * pMid.s, 0.5);
    ctx.save();
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(pMid.x, pMid.y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(pMid.x - rx * 0.25, pMid.y - rx * 0.25, 2.3 * pMid.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderSingleGiftBox3D(ctx: CanvasRenderingContext2D, box: GiftBoxDrop): void {
    const blink = box.life < 4 && Math.floor(box.life * 10) % 2 === 0;
    if (blink) return;
    const hoverZ = 10 + Math.sin(box.phase) * 4;
    const p = this.projectPoint(box.x, box.y, hoverZ + 9, this.pScratchA);
    this.drawGlow(ctx, p.x, p.y, '#ffd500', 26 * p.s, 0.55);
    this.drawPolygonPrism3D(
      ctx,
      box.x,
      box.y,
      box.phase * 0.3,
      hoverZ,
      hoverZ + 18,
      11,
      UNIT_SQUARE_SHAPE,
      '#ffd500',
      '#b91c1c',
      false,
      1,
      3.5
    );
  }

  private renderSingleGhost3D(ctx: CanvasRenderingContext2D, g: DashGhost): void {
    const alpha = (g.life / g.maxLife) * 0.4;
    this.drawPolygonPrism3D(
      ctx,
      g.x,
      g.y,
      g.angle,
      12,
      24,
      0.95,
      SHIP_SHAPES[g.classId],
      g.color,
      '#0b1326',
      false,
      alpha
    );
  }

  private renderSingleEnemy3D(ctx: CanvasRenderingContext2D, en: Enemy): void {
    const dyingScale = en.aiState === 'dying' ? Math.max(0.08, en.deathTimer / 0.22) : 1;
    const flash = en.hitFlash > 0 || en.aiState === 'dying';
    const isBoss = en.type === 'boss' || en.type === 'santa_boss' || en.type === 'snowy_gift_boss';
    const baseZ = en.type === 'snowy_gift_boss' ? 8 : isBoss ? 14 : 10;
    const topZ = en.type === 'snowy_gift_boss' ? 76 : isBoss ? 56 : en.type === 'charger' || en.type === 'gift_pinata' ? 34 : 26;

    if (en.aiState !== 'dying') {
      const gp = this.projectPoint(en.x, en.y, (baseZ + topZ) * 0.5, this.pScratchA);
      this.drawGlow(ctx, gp.x, gp.y, en.color, en.radius * 2.0 * gp.s, isBoss ? 0.55 : 0.4);
    }

    if (en.type === 'snowman') {
      this.drawPolygonPrism3D(
        ctx,
        en.x,
        en.y,
        en.angle,
        4,
        21,
        en.radius * 0.85 * dyingScale,
        ENEMY_SHAPES.snowman,
        '#a5f3fc',
        '#bae6fd',
        flash,
        1,
        0
      );
      this.drawPolygonPrism3D(
        ctx,
        en.x,
        en.y,
        en.angle,
        21,
        35,
        en.radius * 0.62 * dyingScale,
        ENEMY_SHAPES.snowman,
        '#e0f2fe',
        '#e0f2fe',
        flash,
        1,
        3.5 * dyingScale
      );
    } else if (en.type === 'snowy_gift_boss') {
      this.drawPolygonPrism3D(
        ctx,
        en.x,
        en.y,
        en.angle,
        baseZ,
        topZ,
        en.radius * 0.88 * dyingScale,
        ENEMY_SHAPES.snowy_gift_boss,
        '#38bdf8',
        '#0b203a',
        flash,
        1,
        0
      );
      this.drawPolygonPrism3D(
        ctx,
        en.x,
        en.y,
        en.angle,
        topZ - 8,
        topZ + 8,
        en.radius * 0.94 * dyingScale,
        ENEMY_SHAPES.snowy_gift_boss,
        '#FFE600',
        '#991b1b',
        flash,
        1,
        11 * dyingScale
      );
    } else {
      this.drawPolygonPrism3D(
        ctx,
        en.x,
        en.y,
        en.angle,
        baseZ,
        topZ,
        en.radius * dyingScale,
        ENEMY_SHAPES[en.type],
        en.color,
        en.type === 'gift_pinata' ? '#7f1d1d' : en.type === 'santa_boss' ? '#2c0713' : isBoss ? '#1c0b22' : '#121528',
        flash,
        1,
        (isBoss ? 10 : 4.2) * dyingScale
      );
    }

    if (en.hasSantaHat && en.aiState !== 'dying') {
      const hatZ = en.type === 'snowman' ? 37 : topZ + 4;
      const hatScale = isBoss ? 1.65 : en.type === 'snowman' ? 0.85 : 0.7;
      this.drawSantaHat3D(ctx, en.x, en.y, hatZ, hatScale);
    }

    if (en.aiState !== 'dying' && !isBoss && en.hp < en.maxHp) {
      const hpPos = this.projectPoint(en.x, en.y, topZ + 22, this.pScratchA);
      const bw = en.radius * 2 * hpPos.s;
      const ratio = Math.max(0, en.hp / en.maxHp);
      ctx.fillStyle = 'rgba(6, 8, 15, 0.88)';
      ctx.fillRect(hpPos.x - bw / 2, hpPos.y - 2, bw, 4);
      ctx.fillStyle = en.color;
      ctx.fillRect(hpPos.x - bw / 2, hpPos.y - 2, bw * ratio, 4);
    }
  }

  private renderPlayer3D(ctx: CanvasRenderingContext2D): void {
    const cls = FIGHTER_CLASSES[this.stats.classId];
    const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 24) % 2 === 0;
    const isTank = this.stats.classId === 'tank';
    const hasVehicle = Boolean(this.stats.equippedVehicle);
    const drawX = isTank || hasVehicle ? this.px : this.px - Math.cos(this.pAngle) * this.recoilOffset;
    const drawY = isTank || hasVehicle ? this.py : this.py - Math.sin(this.pAngle) * this.recoilOffset;
    const hoverZ = isTank || hasVehicle ? 0 : 16 + Math.sin(this.ambientTime * 4.5) * 2.5;
    const glowColor = this.stats.equippedVehicle
      ? VEHICLE_CLASSES[this.stats.equippedVehicle].color
      : cls.color;

    const gp = this.projectPoint(drawX, drawY, hoverZ + 12, this.pScratchA);
    this.drawGlow(ctx, gp.x, gp.y, glowColor, (isTank || hasVehicle ? 72 : 52) * gp.s, blink ? 0.25 : 0.6);

    if (this.stats.shield > 0) {
      const sp = this.projectPoint(drawX, drawY, hoverZ + 8, this.pScratchA);
      ctx.save();
      ctx.strokeStyle = 'rgba(57, 255, 20, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const sr = (isTank || hasVehicle ? 36 : 28) * sp.s;
      ctx.ellipse(sp.x, sp.y, sr, sr * Y_TILT_3D, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (!blink || this.playerHitFlash > 0) {
      const avgScale = 1.06 * ((this.squashX + this.squashY) * 0.5);
      if (this.stats.equippedVehicle) {
        this.drawHypercar3D(
          ctx,
          drawX,
          drawY,
          this.tankHullAngle,
          this.pAngle,
          this.stats.equippedVehicle,
          this.stats.vehicleLevel,
          avgScale * 1.06,
          this.playerHitFlash > 0,
          1,
          this.playerWheelSpin,
          this.playerWheelSteer,
          this.playerWheelDrift,
          this.recoilOffset
        );
        if (this.winterTheme) {
          this.drawSantaHat3D(ctx, drawX, drawY, 32, 0.9);
        }
      } else if (isTank) {
        this.drawTank3D(
          ctx,
          drawX,
          drawY,
          0,
          this.tankHullAngle,
          this.pAngle,
          cls.color,
          avgScale,
          this.playerHitFlash > 0,
          1
        );
        if (this.winterTheme) {
          this.drawSantaHat3D(ctx, drawX, drawY, 35, 0.95);
        }
      } else {
        this.drawPolygonPrism3D(
          ctx,
          drawX,
          drawY,
          this.pAngle,
          hoverZ - 4,
          hoverZ + 14,
          avgScale,
          SHIP_SHAPES[this.stats.classId],
          cls.color,
          '#0c1830',
          this.playerHitFlash > 0,
          1
        );
        if (this.winterTheme) {
          this.drawSantaHat3D(ctx, drawX, drawY, hoverZ + 16, 0.85);
        }
      }
    }

    this.drawCompanionHolo3D(
      ctx,
      drawX,
      drawY,
      isTank ? 24 : hoverZ + 12,
      isTank ? 52 : 44,
      -this.ambientTime * 2.3,
      this.companions.equipped,
      0.94,
      blink ? 0.5 : 1,
      (this.stats.companionShield ?? 0) > 0
    );

    const local3dRankInfo = getRankForPoints(this.rankPoints, this.isZavoyevatel);
    if (local3dRankInfo.bannerKey) {
      const idStr = this.playerId ? ` #${this.playerId}` : '';
      const np = this.nickname ? `${this.nickname}${idStr}` : undefined;
      this.drawFloatingRankBanner3D(
        ctx,
        drawX,
        drawY,
        isTank ? 76 : hoverZ + 62,
        local3dRankInfo.bannerKey,
        this.stats.classId,
        local3dRankInfo.shortName,
        np,
        1.0,
        blink ? 0.55 : 1
      );
    }
  }

  private renderRemotePlayer3D(ctx: CanvasRenderingContext2D): void {
    this.renderRemoteActor3D(ctx, this.remotePlayer, 1.2);
  }

  private renderRemoteActor3D(
    ctx: CanvasRenderingContext2D,
    rp: CoopRemoteActor | typeof this.remotePlayer,
    phaseIdx = 0
  ): void {
    const cls = FIGHTER_CLASSES[rp.equippedFighter] ?? FIGHTER_CLASSES.uchburchak;
    const isTank = rp.equippedFighter === 'tank';
    const hoverZ = isTank ? 0 : 16 + Math.sin(this.ambientTime * 4.5 + phaseIdx) * 2.5;
    const gp = this.projectPoint(rp.x, rp.y, hoverZ + 12, this.pScratchA);
    this.drawGlow(ctx, gp.x, gp.y, cls.color, (isTank ? 64 : 48) * gp.s, rp.downed ? 0.25 : 0.55);

    if (rp.shield > 0 && !rp.downed) {
      const sp = this.projectPoint(rp.x, rp.y, hoverZ + 8, this.pScratchA);
      ctx.save();
      ctx.strokeStyle = 'rgba(57, 255, 20, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const sr = (isTank ? 36 : 28) * sp.s;
      ctx.ellipse(sp.x, sp.y, sr, sr * Y_TILT_3D, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (rp.downed) {
      const sp = this.projectPoint(rp.x, rp.y, 4, this.pScratchA);
      ctx.save();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, 44 * sp.s, 44 * Y_TILT_3D * sp.s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const assist = 'assistReviveProgress' in rp ? rp.assistReviveProgress : 0;
      if (assist > 0) {
        ctx.strokeStyle = '#39ff14';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(
          sp.x,
          sp.y,
          44 * sp.s,
          44 * Y_TILT_3D * sp.s,
          0,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * assist
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    const alpha = rp.downed ? 0.5 : 1;
    if (rp.equippedVehicle) {
      this.drawHypercar3D(
        ctx,
        rp.x,
        rp.y,
        rp.hullAngle,
        rp.angle,
        rp.equippedVehicle,
        rp.vehicleLevel,
        1.08,
        false,
        alpha,
        rp.wheelSpin,
        rp.wheelSteer,
        rp.wheelDrift
      );
      if (rp.winterTheme) {
        this.drawSantaHat3D(ctx, rp.x, rp.y, 32, 0.9);
      }
    } else if (isTank) {
      this.drawTank3D(ctx, rp.x, rp.y, 0, rp.hullAngle, rp.angle, cls.color, 1.04, false, alpha);
      if (rp.winterTheme) {
        this.drawSantaHat3D(ctx, rp.x, rp.y, 35, 0.95);
      }
    } else {
      this.drawPolygonPrism3D(
        ctx,
        rp.x,
        rp.y,
        rp.angle,
        hoverZ - 4,
        hoverZ + 14,
        1.04,
        SHIP_SHAPES[rp.equippedFighter],
        cls.color,
        '#0c1830',
        false,
        alpha
      );
      if (rp.winterTheme) {
        this.drawSantaHat3D(ctx, rp.x, rp.y, hoverZ + 16, 0.85);
      }
    }

    const remote3dBanner = this.resolveRemoteRankBanner(rp.rankPoints, rp.isZavoyevatel, rp.rankTier);
    if (remote3dBanner.bannerKey) {
      this.drawFloatingRankBanner3D(
        ctx,
        rp.x,
        rp.y,
        hoverZ + 60,
        remote3dBanner.bannerKey,
        rp.equippedFighter,
        remote3dBanner.label,
        rp.nickname,
        0.94,
        rp.downed ? 0.55 : 1
      );
    } else {
      const labelP = this.projectPoint(rp.x, rp.y, hoverZ + 44, this.pScratchA);
      ctx.save();
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#06080f';
      ctx.fillText(rp.nickname, labelP.x + 1, labelP.y + 1);
      ctx.fillStyle = rp.downed ? '#fb7185' : '#a5f3fc';
      ctx.fillText(rp.nickname, labelP.x, labelP.y);
      ctx.restore();
    }
  }

  private renderSingleSnowyRemote3D(
    ctx: CanvasRenderingContext2D,
    rp: SnowyRemoteActor,
    index: number
  ): void {
    const cls = FIGHTER_CLASSES[rp.equippedFighter] ?? FIGHTER_CLASSES.uchburchak;
    const kopusDef = KOPUS_CLASSES[rp.kopusId] ?? KOPUS_CLASSES.standart_qalqon;
    const isTank = rp.equippedFighter === 'tank';
    const hoverZ = isTank ? 0 : 16 + Math.sin(this.ambientTime * 4.5 + index) * 2.5;
    const gp = this.projectPoint(rp.x, rp.y, hoverZ + 12, this.pScratchA);
    this.drawGlow(ctx, gp.x, gp.y, cls.color, (isTank ? 62 : 46) * gp.s, 0.5);

    if (rp.shield > 0) {
      const sp = this.projectPoint(rp.x, rp.y, hoverZ + 8, this.pScratchA);
      ctx.save();
      ctx.strokeStyle = kopusDef.color;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const sr = (isTank ? 36 : 28) * sp.s;
      ctx.ellipse(sp.x, sp.y, sr, sr * Y_TILT_3D, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (rp.equippedVehicle) {
      this.drawHypercar3D(
        ctx,
        rp.x,
        rp.y,
        rp.hullAngle,
        rp.angle,
        rp.equippedVehicle,
        rp.vehicleLevel,
        1.06,
        false,
        1,
        rp.wheelSpin,
        rp.wheelSteer,
        rp.wheelDrift
      );
      if (rp.winterTheme || this.winterTheme) {
        this.drawSantaHat3D(ctx, rp.x, rp.y, 32, 0.88);
      }
    } else if (isTank) {
      this.drawTank3D(ctx, rp.x, rp.y, 0, rp.hullAngle, rp.angle, cls.color, 1.0, false, 1);
      if (rp.winterTheme || this.winterTheme) {
        this.drawSantaHat3D(ctx, rp.x, rp.y, 35, 0.92);
      }
    } else {
      this.drawPolygonPrism3D(
        ctx,
        rp.x,
        rp.y,
        rp.angle,
        hoverZ - 4,
        hoverZ + 14,
        1.0,
        SHIP_SHAPES[rp.equippedFighter],
        cls.color,
        '#0c1830',
        false,
        1
      );
      if (rp.winterTheme || this.winterTheme) {
        this.drawSantaHat3D(ctx, rp.x, rp.y, hoverZ + 16, 0.82);
      }
    }

    const nameplate = `${rp.nickname} #${rp.shortId}`;
    const snowy3dBanner = this.resolveRemoteRankBanner(rp.rankPoints, rp.isZavoyevatel, rp.rankTier);
    if (snowy3dBanner.bannerKey) {
      this.drawFloatingRankBanner3D(
        ctx,
        rp.x,
        rp.y,
        hoverZ + 60,
        snowy3dBanner.bannerKey,
        rp.equippedFighter,
        snowy3dBanner.label,
        nameplate,
        0.92,
        1
      );
    } else {
      const labelP = this.projectPoint(rp.x, rp.y, hoverZ + 45, this.pScratchA);
      ctx.save();
      ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#06080f';
      ctx.fillText(nameplate, labelP.x + 1, labelP.y + 1);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText(nameplate, labelP.x, labelP.y);
      ctx.restore();
    }
  }

  private renderPartner3D(ctx: CanvasRenderingContext2D): void {
    if (!BOTS_ENABLED || this.stats.partnerLevel <= 0) return;
    const lvl = this.stats.partnerLevel;
    const color = lvl >= 3 ? '#ffd500' : '#00f5ff';
    const hoverZ = 28 + Math.sin(this.ambientTime * 5.2) * 3;
    const dp = this.projectPoint(this.partnerX, this.partnerY, hoverZ, this.pScratchA);
    this.drawGlow(ctx, dp.x, dp.y, color, 32 * dp.s, 0.55);

    if (lvl >= 2) {
      ctx.save();
      ctx.strokeStyle = this.hexToRgba(color, 0.45);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(dp.x, dp.y, 18 * dp.s, 18 * Y_TILT_3D * dp.s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    this.drawPolygonPrism3D(
      ctx,
      this.partnerX,
      this.partnerY,
      this.partnerAngle,
      hoverZ - 5,
      hoverZ + 6,
      1.05,
      DRONE_SHAPE,
      color,
      '#0b1428',
      false,
      1
    );

    if (this.winterTheme) {
      this.drawSantaHat3D(ctx, this.partnerX, this.partnerY, hoverZ + 9, 0.65);
    }
  }

  private renderSinglePlayerBullet3D(ctx: CanvasRenderingContext2D, b: PlayerBullet): void {
    const pCur = this.projectPoint(b.x, b.y, b.isCannonShell ? 24 : 19, this.pScratchA);
    const pPrev = this.projectPoint(b.prevX, b.prevY, b.isCannonShell ? 24 : 19, this.pScratchB);
    this.drawGlow(ctx, pCur.x, pCur.y, b.color, b.radius * (b.isCannonShell ? 4.2 : 3) * pCur.s, 0.7);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.radius * 1.4 * pCur.s;
    ctx.beginPath();
    ctx.moveTo(pPrev.x, pPrev.y);
    ctx.lineTo(pCur.x, pCur.y);
    ctx.stroke();

    ctx.fillStyle = b.isCannonShell ? '#ffd500' : '#ffffff';
    ctx.beginPath();
    ctx.arc(pCur.x, pCur.y, b.radius * (b.isCannonShell ? 0.75 : 0.55) * pCur.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderSingleEnemyBullet3D(ctx: CanvasRenderingContext2D, eb: EnemyBullet): void {
    const p = this.projectPoint(eb.x, eb.y, 19, this.pScratchA);
    this.drawGlow(ctx, p.x, p.y, eb.color, eb.radius * 3 * p.s, 0.7);
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = eb.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, eb.radius * p.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderParticles3D(ctx: CanvasRenderingContext2D): void {
    const pPos = this.pScratchA;
    ctx.save();
    for (const p of this.particles.items) {
      if (!p.active) continue;
      const t = Math.max(0, p.life / p.maxLife);
      this.projectPoint(p.x, p.y, p.z, pPos);
      if (p.kind === 'ring') {
        const radius = p.size * (1 - t) * pPos.s;
        ctx.globalAlpha = t * 0.85;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * t * pPos.s;
        ctx.beginPath();
        ctx.ellipse(pPos.x, pPos.y, Math.max(2, radius), Math.max(2, radius * Y_TILT_3D), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'shard') {
        ctx.save();
        ctx.globalAlpha = t;
        ctx.translate(pPos.x, pPos.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        const sz = p.size * pPos.s;
        ctx.fillRect(-sz, -sz * 0.5, sz * 2, sz);
        ctx.restore();
      } else {
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pPos.x, pPos.y, p.size * t * pPos.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderFloatingTexts3D(ctx: CanvasRenderingContext2D): void {
    const pPos = this.pScratchA;
    ctx.save();
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts.items) {
      if (!ft.active) continue;
      this.projectPoint(ft.x, ft.y, ft.z, pPos);
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#06080f';
      ctx.fillText(ft.text, pPos.x + 1, pPos.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pPos.x, pPos.y);
    }
    ctx.restore();
  }
}
