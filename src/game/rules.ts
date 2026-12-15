import {
  ADMIN_PLAYER_ID,
  ADMIN_SHORT_IDS,
  OWNER_PLAYER_ID,
  ALL_VEHICLE_LIST,
  ARENA_MAP_LIST,
  BASE_COMBO_DURATION,
  BASE_PICKUP_RADIUS,
  BENTLEY_CASE_BASE_UC,
  BENTLEY_CASE_DURATION_MS,
  BENTLEY_CASE_ITEMS,
  BONUS_PASS_CYCLE_MS,
  BONUS_PASS_THEMES,
  COMPANION_CASE_COST_UC,
  COMPANION_CASE_ITEMS,
  COMPANION_CLASSES,
  COOP_MAX_PLAYERS,
  COOP_SPAWN_POINTS,
  CYCLE_LIMITS_STORAGE_KEY,
  DAILY_REWARD_COOLDOWN_MS,
  DAILY_REWARD_SCHEDULE,
  DEFAULT_COMPANION_PROGRESS,
  DEFAULT_DAILY_REWARDS,
  DEFAULT_KOPUS_PROGRESS,
  DEFAULT_PERMANENT_UPGRADES,
  DEFAULT_VEHICLE_PROGRESS,
  DUEL_LOSS_RP,
  DUEL_LOSS_TON,
  DUEL_WIN_RP,
  DUEL_WIN_TON,
  EVENT_COOLDOWN_MS,
  FIGHTER_CLASSES,
  KILLS_PER_COMBO_STEP,
  KOPUS_CLASSES,
  KOPUS_LIST,
  MAX_CAR_ID_ADJUST,
  MAX_COMBO,
  MAX_TON_TRANSFER,
  MAX_UC_ADJUST,
  MIN_CAR_ID_ADJUST,
  MIN_TON_TRANSFER,
  MIN_UC_ADJUST,
  PERMANENT_UPGRADES,
  RANK_TIERS,
  SEASON_DURATION_MS,
  SEASON_DURATION_PRESETS,
  SNOWY_GIFT_CLOSED_MS,
  SNOWY_GIFT_LAST_HIT_RP,
  SNOWY_GIFT_LAST_HIT_TON,
  SNOWY_GIFT_MAX_HP,
  SNOWY_GIFT_OPEN_MS,
  SNOWY_GIFT_PARTICIPANT_RP,
  SNOWY_GIFT_PARTICIPANT_TON,
  SNOWY_GIFT_TOP3_RP,
  SNOWY_GIFT_TOP3_TON,
  STORAGE_KEY,
  UPGRADE_DISCOUNT_MAX_PCT,
  UPGRADE_DISCOUNT_MIN_PCT,
  VEHICLE_CLASSES,
  WELCOME_YELLOW_COINS,
  ZAVOYEVATEL_CYCLE_MS,
  ZAVOYEVATEL_MIN_RP,
  ZAVOYEVATEL_MIN_WINS,
  ZAVOYEVATEL_TRANSITION_FREEZE_MS,
  ZAVA_WINDOW_DURATION_MS,
} from './constants';
import type {
  ArenaObstacle,
  BentleyCaseItemDef,
  BentleyCaseMeta,
  BonusPassMeta,
  BonusPassThemeDef,
  CloudStatus,
  CompanionCaseItemDef,
  CompanionDef,
  CompanionId,
  CompanionProgress,
  CoopPlayerSync,
  CycleLimitsState,
  DailyRewardStepDef,
  DailyRewardsProgress,
  EnemyType,
  EventChestReward,
  EventCompletionSummary,
  FighterClassId,
  GameMode,
  KopusDef,
  KopusId,
  KopusProgress,
  LeaderboardEntry,
  NewRecordBannerData,
  PermanentUpgradeId,
  PlayerNotificationKind,
  PlayerStats,
  PromoCodeDef,
  PromoVehicleBonusId,
  RankBannerKey,
  RankDef,
  RankUpEvent,
  SavedProgress,
  SeasonMeta,
  SnowyGiftDamageEntry,
  SnowyGiftMeta,
  SnowyGiftRoomPlayerSync,
  VehicleDef,
  VehicleId,
  VehicleProgress,
  WavePlan,
  WaveSpawnEntry,
  WeaponKind,
  ZavoyevatelHolder,
  ZavoyevatelMeta,
} from './types';

export interface RankProgressInfo {
  current: RankDef;
  next: RankDef | null;
  subLabel: string;
  subDivision: string | null;
  shortName: string;
  fullName: string;
  isZavoyevatel: boolean;
  bannerKey?: RankBannerKey;
  progressRatio: number;
  pointsInTier: number;
  pointsNeededForNext: number;
}

export const ACE_MIN_RP = 4200; // "As" tier threshold
export const GLOBAL_CHAMPION_MIN_RP = ZAVOYEVATEL_MIN_RP; // 6500 RP for ZAVOYEVATEL
export const HIGH_RANK_HARDCORE_MIN_RP = 3700; // Toj (V-I) and above
export const GLOBAL_CHAMPION_TIER = 10; // ZAVOYEVATEL (GLOBAL CHEMPION)

const ROMAN_SUBDIVISIONS = ['V', 'IV', 'III', 'II', 'I'] as const;

export function getPubgSubdivisionLabel(
  rankPoints: number,
  isZavoyevatel = false
): string {
  const safeRp = Math.max(0, Math.floor(rankPoints));
  if (isZavoyevatel) return 'ZAVOYEVATEL (GLOBAL CHEMPION)';
  // Tiers 1..9 are RP-based
  const rpTiers = RANK_TIERS.slice(0, 9);
  let idx = 0;
  for (let i = 0; i < rpTiers.length; i++) {
    if (safeRp >= rpTiers[i].minRp) idx = i;
    else break;
  }
  const cur = rpTiers[idx];
  if (cur.tier >= 7) return cur.name;
  const next = rpTiers[idx + 1];
  const span = Math.max(1, next.minRp - cur.minRp);
  const ratio = Math.max(0, Math.min(0.999, (safeRp - cur.minRp) / span));
  const subIdx = Math.min(4, Math.floor(ratio * 5));
  const baseWord = cur.name.replace(/\s*\(V–I\)$/, '');
  return `${baseWord} ${ROMAN_SUBDIVISIONS[subIdx]}`;
}

export function getRankForPoints(
  rankPoints: number,
  isZavoyevatel = false
): RankProgressInfo {
  const safeRp = Math.max(0, Math.floor(rankPoints));
  if (isZavoyevatel) {
    const zav = RANK_TIERS[9];
    return {
      current: zav,
      next: null,
      subLabel: 'ZAVOYEVATEL (GLOBAL CHEMPION)',
      subDivision: null,
      shortName: 'ZAVOYEVATEL',
      fullName: 'ZAVOYEVATEL (GLOBAL CHEMPION)',
      isZavoyevatel: true,
      bannerKey: zav.bannerKey,
      progressRatio: 1,
      pointsInTier: Math.max(0, safeRp - zav.minRp),
      pointsNeededForNext: 0,
    };
  }

  const rpTiers = RANK_TIERS.slice(0, 9);
  let currentIdx = 0;
  for (let i = 0; i < rpTiers.length; i++) {
    if (safeRp >= rpTiers[i].minRp) {
      currentIdx = i;
    } else {
      break;
    }
  }
  const current = rpTiers[currentIdx];
  const next = currentIdx < rpTiers.length - 1 ? rpTiers[currentIdx + 1] : null;
  const subLabel = getPubgSubdivisionLabel(safeRp, false);

  let subDivision: string | null = null;
  if (current.tier <= 6 && next) {
    const span = Math.max(1, next.minRp - current.minRp);
    const ratio = Math.max(0, Math.min(0.999, (safeRp - current.minRp) / span));
    const subIdx = Math.min(4, Math.floor(ratio * 5));
    subDivision = ROMAN_SUBDIVISIONS[subIdx];
  }
  const shortName = current.tier >= 7 ? current.name : subLabel;
  const fullName = shortName;

  if (!next) {
    return {
      current,
      next: null,
      subLabel,
      subDivision,
      shortName,
      fullName,
      isZavoyevatel: false,
      bannerKey: current.bannerKey,
      progressRatio: 1,
      pointsInTier: safeRp - current.minRp,
      pointsNeededForNext: 0,
    };
  }

  const span = Math.max(1, next.minRp - current.minRp);
  const inTier = Math.max(0, safeRp - current.minRp);
  return {
    current,
    next,
    subLabel,
    subDivision,
    shortName,
    fullName,
    isZavoyevatel: false,
    bannerKey: current.bannerKey,
    progressRatio: Math.max(0, Math.min(1, inTier / span)),
    pointsInTier: inTier,
    pointsNeededForNext: Math.max(0, next.minRp - safeRp),
  };
}

export function getRemainingRpToGlobalChampion(rankPoints: number): number {
  const safeRp = Math.max(0, Math.floor(rankPoints));
  return Math.max(0, ZAVOYEVATEL_MIN_RP - safeRp);
}

export function getRemainingRpToAs(rankPoints: number): number {
  const safeRp = Math.max(0, Math.floor(rankPoints));
  return Math.max(0, ACE_MIN_RP - safeRp);
}

export function hasActiveZavoyevatel(
  isZavoyevatel = false,
  explicitTier?: number
): boolean {
  return Boolean(isZavoyevatel) || explicitTier === GLOBAL_CHAMPION_TIER;
}

export function isZavoyevatelActive(
  progress?: Pick<SavedProgress, 'isZavoyevatel' | 'zavoyevatelUntil'> | null,
  nowMs: number = Date.now()
): boolean {
  if (!progress || !progress.isZavoyevatel) return false;
  if (
    typeof progress.zavoyevatelUntil === 'number' &&
    Number.isFinite(progress.zavoyevatelUntil) &&
    progress.zavoyevatelUntil > 0
  ) {
    return nowMs < progress.zavoyevatelUntil;
  }
  return true;
}

export function shouldKeepZavoyevatelStatus(
  progress?: Pick<
    SavedProgress,
    | 'isZavoyevatel'
    | 'zavoyevatelUntil'
    | 'zavoyevatelGrantedByAdmin'
    | 'zavoyevatelLastCycleId'
    | 'rankPoints'
    | 'realWins'
  > | null,
  nowMs: number = Date.now()
): boolean {
  if (!progress || !progress.isZavoyevatel) return false;
  if (progress.zavoyevatelGrantedByAdmin) return true;
  if (
    typeof progress.zavoyevatelLastCycleId === 'number' &&
    Number.isFinite(progress.zavoyevatelLastCycleId) &&
    progress.zavoyevatelLastCycleId >= 1 &&
    typeof progress.zavoyevatelUntil === 'number' &&
    Number.isFinite(progress.zavoyevatelUntil) &&
    progress.zavoyevatelUntil > 0
  ) {
    return isZavoyevatelActive(progress, nowMs);
  }
  if ((progress.rankPoints ?? 0) < ZAVOYEVATEL_MIN_RP) return false;
  if ((progress.realWins ?? 0) < ZAVOYEVATEL_MIN_WINS) return false;
  return isZavoyevatelActive(progress, nowMs);
}

export function isGlobalChampionRank(
  rankPoints: number,
  explicitTier?: number,
  isZavoyevatel = false
): boolean {
  if (isZavoyevatel || explicitTier === GLOBAL_CHAMPION_TIER) return true;
  return getRankForPoints(rankPoints, isZavoyevatel).current.tier >= GLOBAL_CHAMPION_TIER;
}

export function getRankTierReward(tier: number): {
  bonusTon: number;
  shieldBoost: number;
  damageBoostPct: number;
  titleUnlocked: boolean;
} {
  switch (tier) {
    case 1:
      return { bonusTon: 5_000, shieldBoost: 0, damageBoostPct: 0, titleUnlocked: false };
    case 2:
      return { bonusTon: 15_000, shieldBoost: 5, damageBoostPct: 0, titleUnlocked: false };
    case 3:
      return { bonusTon: 35_000, shieldBoost: 10, damageBoostPct: 0, titleUnlocked: false };
    case 4:
      return { bonusTon: 75_000, shieldBoost: 15, damageBoostPct: 4, titleUnlocked: false };
    case 5:
      return { bonusTon: 150_000, shieldBoost: 22, damageBoostPct: 7, titleUnlocked: false };
    case 6:
      return { bonusTon: 300_000, shieldBoost: 32, damageBoostPct: 10, titleUnlocked: false };
    case 7:
      return { bonusTon: 600_000, shieldBoost: 42, damageBoostPct: 14, titleUnlocked: true };
    case 8:
      return { bonusTon: 1_000_000, shieldBoost: 52, damageBoostPct: 18, titleUnlocked: true };
    case 9:
      return { bonusTon: 1_800_000, shieldBoost: 65, damageBoostPct: 22, titleUnlocked: true };
    case 10:
      return { bonusTon: 2_500_000, shieldBoost: 80, damageBoostPct: 26, titleUnlocked: true };
    default:
      return { bonusTon: 0, shieldBoost: 0, damageBoostPct: 0, titleUnlocked: false };
  }
}

export function evaluateRankUpTransition(
  prevRp: number,
  nextRp: number,
  isZavBefore = false,
  isZavAfter = false
): RankUpEvent | null {
  const prevInfo = getRankForPoints(prevRp, isZavBefore).current;
  const nextInfo = getRankForPoints(nextRp, isZavAfter).current;
  if (nextInfo.tier <= prevInfo.tier) return null;
  const reward = getRankTierReward(nextInfo.tier);
  return {
    tier: nextInfo.tier,
    rankId: nextInfo.id,
    rankName: nextInfo.name,
    color: nextInfo.color,
    bonusTon: reward.bonusTon,
    shieldBoost: reward.shieldBoost,
    damageBoostPct: reward.damageBoostPct,
    titleUnlocked: reward.titleUnlocked,
    bannerKey: nextInfo.bannerKey,
  };
}

export function evaluatePubgRankRewards(
  prevRp: number,
  nextRp: number,
  claimedRankTiers: string[] = []
): {
  nextClaimedTiers: string[];
  event: RankUpEvent | null;
  totalBonusTon: number;
} {
  const claimedSet = new Set(claimedRankTiers);
  const safeNextRp = Math.max(0, Math.floor(nextRp));
  let totalBonusTon = 0;

  const rpTiers = RANK_TIERS.slice(0, 9);
  for (const tierDef of rpTiers) {
    if (safeNextRp >= tierDef.minRp && !claimedSet.has(tierDef.id)) {
      claimedSet.add(tierDef.id);
      if (tierDef.minRp > 0) {
        totalBonusTon += getRankTierReward(tierDef.tier).bonusTon;
      }
    }
  }

  const event = evaluateRankUpTransition(prevRp, safeNextRp, false, false);
  return {
    nextClaimedTiers: Array.from(claimedSet),
    event,
    totalBonusTon,
  };
}

export function selectZavoyevatelTop5(
  entries: LeaderboardEntry[],
  maxHolders = 5,
  prevHolders: Record<string, ZavoyevatelHolder> = {},
  context?: { cycleId?: number; seasonNumber?: number; nowMs?: number }
): ZavoyevatelHolder[] {
  const nowMs = context?.nowMs ?? Date.now();
  return [...entries]
    .filter(
      (e) =>
        e.rankPoints >= ZAVOYEVATEL_MIN_RP && (e.realWins ?? 0) >= ZAVOYEVATEL_MIN_WINS
    )
    .sort((a, b) => b.rankPoints - a.rankPoints || (b.realWins ?? 0) - (a.realWins ?? 0) || b.totalTon - a.totalTon)
    .slice(0, maxHolders)
    .map((e) => {
      const prevHolder = prevHolders[e.uid];
      const baseCount = Math.max(
        typeof e.zavoyevatelCount === 'number' && Number.isFinite(e.zavoyevatelCount)
          ? Math.floor(e.zavoyevatelCount)
          : 0,
        typeof prevHolder?.conquerorCount === 'number' && Number.isFinite(prevHolder.conquerorCount)
          ? Math.floor(prevHolder.conquerorCount)
          : prevHolder
          ? 1
          : 0
      );
      return {
        uid: e.uid,
        shortId: normalizeShortId(e.shortId ?? e.playerId ?? '') || '0000',
        nickname: e.nickname,
        rankPoints: e.rankPoints,
        conquerorCount: baseCount + 1,
        ...(typeof context?.cycleId === 'number' ? { awardedCycleId: context.cycleId } : {}),
        ...(typeof context?.seasonNumber === 'number'
          ? { awardedSeasonNumber: context.seasonNumber }
          : {}),
        awardedAt: nowMs,
      };
    });
}

export function selectSeasonLeaderboardTop5(
  entries: LeaderboardEntry[],
  maxHolders = 5,
  prevHolders: Record<string, ZavoyevatelHolder> = {},
  context?: { cycleId?: number; seasonNumber?: number; nowMs?: number }
): {
  list: ZavoyevatelHolder[];
  holders: Record<string, ZavoyevatelHolder>;
  holderUids: string[];
} {
  const nowMs = context?.nowMs ?? Date.now();
  const list = [...entries]
    .sort(
      (a, b) =>
        b.rankPoints - a.rankPoints ||
        (b.realWins ?? 0) - (a.realWins ?? 0) ||
        b.totalTon - a.totalTon
    )
    .slice(0, maxHolders)
    .map((e) => {
      const prevHolder = prevHolders[e.uid];
      const baseCount = Math.max(
        typeof e.zavoyevatelCount === 'number' && Number.isFinite(e.zavoyevatelCount)
          ? Math.floor(e.zavoyevatelCount)
          : 0,
        typeof prevHolder?.conquerorCount === 'number' &&
          Number.isFinite(prevHolder.conquerorCount)
          ? Math.floor(prevHolder.conquerorCount)
          : prevHolder
          ? 1
          : 0
      );
      return {
        uid: e.uid,
        shortId: normalizeShortId(e.shortId ?? e.playerId ?? '') || '0000',
        nickname: e.nickname,
        rankPoints: e.rankPoints,
        conquerorCount: baseCount + 1,
        ...(typeof context?.cycleId === 'number' ? { awardedCycleId: context.cycleId } : {}),
        ...(typeof context?.seasonNumber === 'number'
          ? { awardedSeasonNumber: context.seasonNumber }
          : {}),
        awardedAt: nowMs,
      };
    });
  const holders: Record<string, ZavoyevatelHolder> = {};
  const holderUids: string[] = [];
  for (const h of list) {
    holders[h.uid] = h;
    holderUids.push(h.uid);
  }
  return { list, holders, holderUids };
}

export function evaluateZavoyevatelTop5(
  entries: LeaderboardEntry[],
  nowMs: number = Date.now(),
  maxHolders = 5,
  prevHolders: Record<string, ZavoyevatelHolder> = {},
  nextCycleId?: number,
  nextSeasonNumber?: number
): { holders: Record<string, ZavoyevatelHolder>; holderUids: string[] } {
  const list = selectZavoyevatelTop5(entries, maxHolders, prevHolders, {
    cycleId: nextCycleId,
    seasonNumber: nextSeasonNumber,
    nowMs,
  });
  const holders: Record<string, ZavoyevatelHolder> = {};
  const holderUids: string[] = [];
  for (const h of list) {
    holders[h.uid] = h;
    holderUids.push(h.uid);
  }
  return { holders, holderUids };
}

export function isZavoyevatelTop5Frozen(
  meta?: Partial<ZavoyevatelMeta> | null,
  nowMs: number = Date.now()
): boolean {
  if (!meta?.transitionFrozen) return false;
  if (
    typeof meta.transitionFrozenUntil === 'number' &&
    Number.isFinite(meta.transitionFrozenUntil) &&
    meta.transitionFrozenUntil > 0
  ) {
    return nowMs < meta.transitionFrozenUntil;
  }
  return true;
}

export function isZavaWindowActive(
  meta?: Partial<ZavoyevatelMeta | CycleLimitsState> | null,
  nowMs: number = Date.now()
): boolean {
  if (!meta) return false;
  if (isZavoyevatelTop5Frozen(meta, nowMs)) return false;
  const endsAt = meta.zavaWindowEndsAt;
  if (typeof endsAt !== 'number' || !Number.isFinite(endsAt) || endsAt <= 0) {
    return false;
  }
  const startedAt = meta.zavaWindowStartedAt;
  if (typeof startedAt === 'number' && Number.isFinite(startedAt) && startedAt > 0 && nowMs < startedAt) {
    return false;
  }
  return nowMs < endsAt;
}

export function getZavaWindowRemainingMs(
  meta?: Partial<ZavoyevatelMeta | CycleLimitsState> | null,
  nowMs: number = Date.now()
): number {
  if (!isZavaWindowActive(meta, nowMs)) return 0;
  const endsAt = meta?.zavaWindowEndsAt ?? 0;
  return Math.max(0, endsAt - nowMs);
}

export function formatSeasonDurationLabel(durationMs?: number | null): string {
  const safe =
    typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs > 0
      ? Math.floor(durationMs)
      : SEASON_DURATION_MS;
  const preset = SEASON_DURATION_PRESETS.find((p) => p.durationMs === safe);
  if (preset) return preset.label;
  const totalMin = Math.max(1, Math.round(safe / 60_000));
  if (totalMin < 60) return `${totalMin} daqiqa`;
  if (safe % 86_400_000 === 0) {
    return `${Math.round(safe / 86_400_000)} kun`;
  }
  const totalHours = Math.round(safe / 3_600_000);
  if (safe % 3_600_000 === 0 && totalHours < 24) {
    return `${totalHours} soat`;
  }
  const days = Math.floor(safe / 86_400_000);
  const hours = Math.floor((safe % 86_400_000) / 3_600_000);
  if (days > 0) return hours > 0 ? `${days} kun ${hours} soat` : `${days} kun`;
  const mins = Math.floor((safe % 3_600_000) / 60_000);
  return mins > 0 ? `${totalHours} soat ${mins} daq` : `${totalHours} soat`;
}

export function createDefaultCycleLimitsState(nowMs: number = Date.now()): CycleLimitsState {
  const safeNow = Math.max(0, Math.floor(nowMs));
  const nextEndsAt = safeNow + SEASON_DURATION_MS;
  return {
    cycleId: 1,
    cycleStartedAt: safeNow,
    cycleEndsAt: nextEndsAt,
    zavaWindowStartedAt: 0,
    zavaWindowEndsAt: 0,
    seasonNumber: 1,
    seasonStartedAt: safeNow,
    seasonEndsAt: nextEndsAt,
    durationMs: SEASON_DURATION_MS,
    lastUpdatedAt: safeNow,
    transitionFrozen: false,
    transitionFrozenUntil: 0,
    holders: {},
  };
}

export function loadCycleLimitsState(
  nowMs: number = Date.now(),
  storage?: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>
): CycleLimitsState {
  const fallback = createDefaultCycleLimitsState(nowMs);
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return fallback;
    const raw = store.getItem(CYCLE_LIMITS_STORAGE_KEY);
    if (!raw) {
      if (typeof store.setItem === 'function') {
        store.setItem(CYCLE_LIMITS_STORAGE_KEY, JSON.stringify(fallback));
      }
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<CycleLimitsState>;
    const durationMs =
      typeof parsed.durationMs === 'number' &&
      Number.isFinite(parsed.durationMs) &&
      parsed.durationMs > 0
        ? Math.floor(parsed.durationMs)
        : SEASON_DURATION_MS;
    const cycleStartedAt =
      typeof parsed.cycleStartedAt === 'number' && Number.isFinite(parsed.cycleStartedAt)
        ? parsed.cycleStartedAt
        : fallback.cycleStartedAt;
    const seasonStartedAt =
      typeof parsed.seasonStartedAt === 'number' && Number.isFinite(parsed.seasonStartedAt)
        ? parsed.seasonStartedAt
        : cycleStartedAt;
    const seasonEndsAt =
      typeof parsed.seasonEndsAt === 'number' && Number.isFinite(parsed.seasonEndsAt)
        ? parsed.seasonEndsAt
        : seasonStartedAt + durationMs;
    const cycleEndsAt =
      typeof parsed.cycleEndsAt === 'number' && Number.isFinite(parsed.cycleEndsAt)
        ? parsed.cycleEndsAt
        : seasonEndsAt;
    return {
      cycleId:
        typeof parsed.cycleId === 'number' && Number.isFinite(parsed.cycleId) && parsed.cycleId >= 1
          ? Math.floor(parsed.cycleId)
          : 1,
      cycleStartedAt,
      cycleEndsAt,
      zavaWindowStartedAt:
        typeof parsed.zavaWindowStartedAt === 'number' &&
        Number.isFinite(parsed.zavaWindowStartedAt)
          ? parsed.zavaWindowStartedAt
          : 0,
      zavaWindowEndsAt:
        typeof parsed.zavaWindowEndsAt === 'number' && Number.isFinite(parsed.zavaWindowEndsAt)
          ? parsed.zavaWindowEndsAt
          : 0,
      seasonNumber:
        typeof parsed.seasonNumber === 'number' && Number.isFinite(parsed.seasonNumber) && parsed.seasonNumber >= 1
          ? Math.floor(parsed.seasonNumber)
          : 1,
      seasonStartedAt,
      seasonEndsAt,
      durationMs,
      lastUpdatedAt:
        typeof parsed.lastUpdatedAt === 'number' && Number.isFinite(parsed.lastUpdatedAt)
          ? parsed.lastUpdatedAt
          : fallback.lastUpdatedAt,
      transitionFrozen: Boolean(parsed.transitionFrozen),
      transitionFrozenUntil:
        typeof parsed.transitionFrozenUntil === 'number' && Number.isFinite(parsed.transitionFrozenUntil)
          ? parsed.transitionFrozenUntil
          : 0,
      holders:
        parsed.holders && typeof parsed.holders === 'object'
          ? (parsed.holders as Record<string, ZavoyevatelHolder>)
          : {},
    };
  } catch {
    return fallback;
  }
}

export function saveCycleLimitsState(
  state: CycleLimitsState,
  storage?: Pick<Storage, 'setItem'>
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return;
    store.setItem(CYCLE_LIMITS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function executeRepeatingTop5SeasonCycle(params: {
  currentMeta?: Partial<ZavoyevatelMeta> | null;
  currentSeasonMeta?: Partial<SeasonMeta> | null;
  leaderboardEntries: LeaderboardEntry[];
  nowMs?: number;
  durationMs?: number;
  zavaWindowDurationMs?: number;
  freezeDurationMs?: number;
  includeUnqualifiedTop5?: boolean;
  resetType?: 'cycle_rollover' | 'soft_reset';
  updatedBy?: string;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
}): {
  freezeMeta: ZavoyevatelMeta;
  unfrozenMeta: ZavoyevatelMeta;
  nextSeasonMeta: SeasonMeta;
  holderUids: string[];
  prevHolders: Record<string, ZavoyevatelHolder>;
  resetRanksByUid: Record<string, number>;
  cycleLimits: CycleLimitsState;
} {
  const nowMs = Math.max(0, Math.floor(params.nowMs ?? Date.now()));
  const freezeMs = Math.max(0, Math.floor(params.freezeDurationMs ?? ZAVOYEVATEL_TRANSITION_FREEZE_MS));
  const effectiveDurationMs =
    typeof params.durationMs === 'number' && Number.isFinite(params.durationMs) && params.durationMs > 0
      ? Math.floor(params.durationMs)
      : typeof params.currentSeasonMeta?.durationMs === 'number' &&
          Number.isFinite(params.currentSeasonMeta.durationMs) &&
          params.currentSeasonMeta.durationMs > 0
      ? Math.floor(params.currentSeasonMeta.durationMs)
      : SEASON_DURATION_MS;
  const effectiveZavaWindowMs =
    typeof params.zavaWindowDurationMs === 'number' &&
    Number.isFinite(params.zavaWindowDurationMs) &&
    params.zavaWindowDurationMs > 0
      ? Math.floor(params.zavaWindowDurationMs)
      : ZAVA_WINDOW_DURATION_MS;

  const prevCycleId =
    typeof params.currentMeta?.cycleId === 'number' && params.currentMeta.cycleId >= 1
      ? Math.floor(params.currentMeta.cycleId)
      : 0;
  const prevSeason = Math.max(
    typeof params.currentSeasonMeta?.seasonNumber === 'number' && params.currentSeasonMeta.seasonNumber >= 1
      ? Math.floor(params.currentSeasonMeta.seasonNumber)
      : 1,
    typeof params.currentMeta?.seasonNumber === 'number' && params.currentMeta.seasonNumber >= 1
      ? Math.floor(params.currentMeta.seasonNumber)
      : 1
  );
  const nextCycleId = prevCycleId + 1;
  const nextSeasonNumber = prevSeason + 1;
  const nextEndsAt = nowMs + effectiveDurationMs;
  const zavaWindowStartedAt = nowMs;
  const zavaWindowEndsAt = nowMs + effectiveZavaWindowMs;
  const prevHolders =
    params.currentMeta?.holders && typeof params.currentMeta.holders === 'object'
      ? params.currentMeta.holders
      : {};

  const { holders, holderUids } = params.includeUnqualifiedTop5
    ? selectSeasonLeaderboardTop5(params.leaderboardEntries, 5, prevHolders, {
        cycleId: nextCycleId,
        seasonNumber: nextSeasonNumber,
        nowMs,
      })
    : evaluateZavoyevatelTop5(
        params.leaderboardEntries,
        nowMs,
        5,
        prevHolders,
        nextCycleId,
        nextSeasonNumber
      );

  const resetRanksByUid: Record<string, number> = {};
  for (const entry of params.leaderboardEntries) {
    if (!entry?.uid) continue;
    resetRanksByUid[entry.uid] = computeSeasonSoftResetRp(entry.rankPoints);
  }

  const freezeMeta: ZavoyevatelMeta = {
    cycleId: prevCycleId || 1,
    seasonNumber: prevSeason,
    cycleStartedAt: params.currentMeta?.cycleStartedAt ?? nowMs,
    cycleEndsAt: params.currentMeta?.cycleEndsAt ?? nowMs,
    zavaWindowStartedAt: 0,
    zavaWindowEndsAt: 0,
    lastUpdatedAt: nowMs,
    transitionFrozen: true,
    transitionFrozenUntil: nowMs + freezeMs,
    holders: {},
  };

  const unfrozenMeta: ZavoyevatelMeta = {
    cycleId: nextCycleId,
    seasonNumber: nextSeasonNumber,
    cycleStartedAt: nowMs,
    cycleEndsAt: nextEndsAt,
    zavaWindowStartedAt,
    zavaWindowEndsAt,
    lastUpdatedAt: nowMs,
    transitionFrozen: false,
    transitionFrozenUntil: 0,
    holders,
  };

  const nextSeasonMeta: SeasonMeta = {
    seasonNumber: nextSeasonNumber,
    seasonStartedAt: nowMs,
    seasonEndsAt: nextEndsAt,
    seasonEndTime: nextEndsAt,
    durationMs: effectiveDurationMs,
    lastResetAt: nowMs,
    resetType: params.resetType ?? 'cycle_rollover',
    top5Uids: holderUids,
    ...(params.updatedBy ? { updatedBy: params.updatedBy } : {}),
  };

  const cycleLimits: CycleLimitsState = {
    cycleId: nextCycleId,
    cycleStartedAt: nowMs,
    cycleEndsAt: nextEndsAt,
    zavaWindowStartedAt,
    zavaWindowEndsAt,
    seasonNumber: nextSeasonNumber,
    seasonStartedAt: nowMs,
    seasonEndsAt: nextEndsAt,
    durationMs: effectiveDurationMs,
    lastUpdatedAt: nowMs,
    transitionFrozen: false,
    transitionFrozenUntil: 0,
    holders,
  };

  if (params.storage) {
    saveCycleLimitsState(cycleLimits, params.storage);
  }

  return {
    freezeMeta,
    unfrozenMeta,
    nextSeasonMeta,
    holderUids,
    prevHolders,
    resetRanksByUid,
    cycleLimits,
  };
}

export function computeSnowyGiftRewards(
  entries: SnowyGiftDamageEntry[],
  finalBlowUid: string
): Array<{ uid: string; topRank: number | null; rewardTon: number; rewardRp: number }> {
  const sorted = [...entries].sort(
    (a, b) => b.damage - a.damage || a.updatedAt - b.updatedAt
  );
  const out: Array<{ uid: string; topRank: number | null; rewardTon: number; rewardRp: number }> = [];
  let sawFinalBlow = false;

  sorted.forEach((entry, idx) => {
    const topRank = idx < 3 ? idx + 1 : null;
    const isFinal = entry.uid === finalBlowUid;
    if (isFinal) sawFinalBlow = true;

    if (isFinal) {
      out.push({
        uid: entry.uid,
        topRank,
        rewardTon: SNOWY_GIFT_LAST_HIT_TON,
        rewardRp: SNOWY_GIFT_LAST_HIT_RP,
      });
    } else if (topRank !== null) {
      out.push({
        uid: entry.uid,
        topRank,
        rewardTon: SNOWY_GIFT_TOP3_TON,
        rewardRp: SNOWY_GIFT_TOP3_RP,
      });
    } else if (entry.damage >= 50_000) {
      out.push({
        uid: entry.uid,
        topRank: null,
        rewardTon: SNOWY_GIFT_PARTICIPANT_TON,
        rewardRp: SNOWY_GIFT_PARTICIPANT_RP,
      });
    }
  });

  if (!sawFinalBlow && finalBlowUid) {
    out.unshift({
      uid: finalBlowUid,
      topRank: 1,
      rewardTon: SNOWY_GIFT_LAST_HIT_TON,
      rewardRp: SNOWY_GIFT_LAST_HIT_RP,
    });
  }

  return out;
}

export function computePubgSeasonSoftReset(rankPoints: number): number {
  const safeRp = Math.max(0, Math.floor(rankPoints));
  if (safeRp >= 6500) return 3300; // ZAVOYEVATEL -> Olmos IV
  if (safeRp >= 5800) return 3100; // As Dominator -> Platina I
  if (safeRp >= 5000) return 2950; // As Master -> Platina II
  if (safeRp >= 4200) return 2800; // As -> Platina III
  if (safeRp >= 3700) return 2750; // Toj -> Platina IV
  if (safeRp >= 3200) return 2500; // Olmos -> Oltin II
  if (safeRp >= 2700) return 2300; // Platina -> Oltin IV
  if (safeRp >= 2200) return 2000; // Oltin -> Kumush II
  if (safeRp >= 1700) return 1700; // Kumush -> Kumush V
  return safeRp;
}

export function computeSeasonSoftResetRp(rankPoints: number): number {
  return computePubgSeasonSoftReset(rankPoints);
}

export function formatCountdownDhm(remainingMs: number): string {
  const safe = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (days > 0) {
    return `${days}K ${String(hours).padStart(2, '0')}S ${String(mins).padStart(2, '0')}D`;
  }
  return `${String(hours).padStart(2, '0')}S ${String(mins).padStart(2, '0')}D ${String(secs).padStart(2, '0')}s`;
}

export function formatSeasonCountdown(remainingMs: number): string {
  return formatCountdownDhm(remainingMs);
}

export function formatHoursMinutesShort(remainingMs: number): string {
  const safe = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  return `${hrs}S ${String(mins).padStart(2, '0')}D`;
}

export function formatMmSs(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getDefaultZavoyevatelNextAt(nowMs: number = Date.now()): number {
  const bucket = Math.floor(nowMs / ZAVOYEVATEL_CYCLE_MS) + 1;
  return bucket * ZAVOYEVATEL_CYCLE_MS;
}

export function getDefaultSeasonEndsAt(nowMs: number = Date.now()): number {
  const bucket = Math.floor(nowMs / SEASON_DURATION_MS) + 1;
  return bucket * SEASON_DURATION_MS;
}

export function getSnowyGiftPhaseState(
  meta?: SnowyGiftMeta | null,
  nowMs: number = Date.now()
): {
  phase: 'open' | 'closed';
  phaseEndsAt: number;
  maxHp: number;
  currentHp: number;
} {
  if (meta && (meta.status === 'open' || meta.status === 'closed')) {
    const maxHp = meta.maxHp > 0 ? meta.maxHp : SNOWY_GIFT_MAX_HP;
    if (meta.status === 'closed') {
      if (typeof meta.nextOpenAt === 'number' && meta.nextOpenAt > 0 && nowMs >= meta.nextOpenAt) {
        return {
          phase: 'open',
          phaseEndsAt: meta.nextOpenAt + SNOWY_GIFT_OPEN_MS,
          maxHp: SNOWY_GIFT_MAX_HP,
          currentHp: SNOWY_GIFT_MAX_HP,
        };
      }
      return {
        phase: 'closed',
        phaseEndsAt: meta.nextOpenAt > 0 ? meta.nextOpenAt : nowMs + SNOWY_GIFT_CLOSED_MS,
        maxHp,
        currentHp: 0,
      };
    }
    return {
      phase: 'open',
      phaseEndsAt: meta.openedAt > 0 ? meta.openedAt + SNOWY_GIFT_OPEN_MS : nowMs + SNOWY_GIFT_OPEN_MS,
      maxHp,
      currentHp: Math.max(0, Math.min(maxHp, meta.currentHp ?? maxHp)),
    };
  }
  return {
    phase: 'open',
    phaseEndsAt: nowMs + SNOWY_GIFT_OPEN_MS,
    maxHp: SNOWY_GIFT_MAX_HP,
    currentHp: SNOWY_GIFT_MAX_HP,
  };
}

// -------------------- KOPUS (CYBER ARMOR) HELPERS --------------------

export function normalizeKopusProgress(raw?: Partial<KopusProgress> | null): KopusProgress {
  const baseLevels: Record<KopusId, number> = { ...DEFAULT_KOPUS_PROGRESS.levels };
  const rawLevels = (raw?.levels ?? {}) as Record<string, unknown>;
  for (const def of KOPUS_LIST) {
    const val = rawLevels[def.id];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
      baseLevels[def.id] = Math.min(def.maxLevel, Math.floor(val));
    }
  }
  const rawOwned = Array.isArray(raw?.owned) ? raw.owned : [];
  const validOwned = Array.from(
    new Set<KopusId>([
      'standart_qalqon',
      ...rawOwned.filter((id): id is KopusId => id in KOPUS_CLASSES),
    ])
  );
  const equipped: KopusId =
    raw?.equipped && validOwned.includes(raw.equipped) ? raw.equipped : 'standart_qalqon';

  return {
    owned: validOwned,
    equipped,
    levels: baseLevels,
  };
}

export function getKopusStats(kopus?: Partial<KopusProgress> | null): {
  def: KopusDef;
  level: number;
  bonusShield: number;
  shieldBonus: number;
  damageReductionPct: number;
} {
  const norm = normalizeKopusProgress(kopus);
  const def = KOPUS_CLASSES[norm.equipped] ?? KOPUS_CLASSES.standart_qalqon;
  const level = Math.max(1, Math.min(def.maxLevel, norm.levels[def.id] ?? 1));
  const extraLevels = level - 1;
  const shieldBonus = Math.round(def.baseBonusShield + extraLevels * def.shieldPerLevel);
  const damageReductionPct = +Math.min(
    52,
    def.baseReductionPct + extraLevels * def.reductionPerLevel
  ).toFixed(1);
  return { def, level, bonusShield: shieldBonus, shieldBonus, damageReductionPct };
}

export function getKopusUpgradeCost(kopusId: KopusId, currentLevel: number): number {
  const def = KOPUS_CLASSES[kopusId] ?? KOPUS_CLASSES.standart_qalqon;
  const extra = Math.max(0, Math.floor(currentLevel) - 1);
  return def.upgradeBaseCost + extra * def.upgradeCostStep;
}

export function purchaseOrEquipKopus(
  kopusId: KopusId,
  progress: SavedProgress
): { ok: boolean; progress: SavedProgress; cost: number } {
  const def = KOPUS_CLASSES[kopusId];
  if (!def) return { ok: false, progress, cost: 0 };
  const kopus = normalizeKopusProgress(progress.kopus);

  if (kopus.owned.includes(kopusId)) {
    return {
      ok: true,
      progress: {
        ...progress,
        kopus: {
          ...kopus,
          equipped: kopusId,
        },
        updatedAt: Date.now(),
      },
      cost: 0,
    };
  }

  if (progress.totalTon < def.unlockCost) {
    return { ok: false, progress, cost: def.unlockCost };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      totalTon: progress.totalTon - def.unlockCost,
      kopus: {
        ...kopus,
        owned: [...kopus.owned, kopusId],
        equipped: kopusId,
      },
      updatedAt: Date.now(),
    },
    cost: def.unlockCost,
  };
}

export function rollUpgradeDiscountPct(rng: () => number = Math.random): number {
  const raw = rng();
  const safe = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  return (
    Math.floor(safe * (UPGRADE_DISCOUNT_MAX_PCT - UPGRADE_DISCOUNT_MIN_PCT + 1)) +
    UPGRADE_DISCOUNT_MIN_PCT
  );
}

export function computeUpgradeCashback(cost: number, discountPct: number): number {
  const safeCost = Math.max(0, Math.floor(cost));
  if (safeCost <= 0) return 0;
  const safePct = Math.max(
    UPGRADE_DISCOUNT_MIN_PCT,
    Math.min(UPGRADE_DISCOUNT_MAX_PCT, Math.floor(discountPct))
  );
  return Math.max(1, Math.round(safeCost * (safePct / 100)));
}

export function formatUpgradeCashbackMessage(params: {
  discountPct: number;
  cashbackAmount: number;
  currency: 'TON' | 'UC';
}): string {
  const fmtAmt = Math.max(0, Math.floor(params.cashbackAmount)).toLocaleString('en-US');
  return `KUCHAYTIRISH SKITKASI: ${params.discountPct}% (+${fmtAmt} ${params.currency} O‘ZINGIZGA QAYTARILDI)!`;
}

export function upgradeKopusArmor(
  kopusId: KopusId,
  progress: SavedProgress,
  discountPctOverride?: number
): {
  ok: boolean;
  progress: SavedProgress;
  cost: number;
  newLevel: number;
  currency: 'TON';
  discountPct: number;
  cashbackAmount: number;
  netCost: number;
} {
  const def = KOPUS_CLASSES[kopusId];
  const kopus = normalizeKopusProgress(progress.kopus);
  const curLevel = kopus.levels[kopusId] ?? 1;
  if (!def || !kopus.owned.includes(kopusId) || curLevel >= def.maxLevel) {
    return {
      ok: false,
      progress,
      cost: 0,
      newLevel: curLevel,
      currency: 'TON',
      discountPct: 0,
      cashbackAmount: 0,
      netCost: 0,
    };
  }
  const cost = getKopusUpgradeCost(kopusId, curLevel);
  if (progress.totalTon < cost) {
    return {
      ok: false,
      progress,
      cost,
      newLevel: curLevel,
      currency: 'TON',
      discountPct: 0,
      cashbackAmount: 0,
      netCost: cost,
    };
  }
  const discountPct =
    typeof discountPctOverride === 'number' && Number.isFinite(discountPctOverride)
      ? Math.max(UPGRADE_DISCOUNT_MIN_PCT, Math.min(UPGRADE_DISCOUNT_MAX_PCT, Math.floor(discountPctOverride)))
      : rollUpgradeDiscountPct();
  const cashbackAmount = computeUpgradeCashback(cost, discountPct);
  const netCost = Math.max(0, cost - cashbackAmount);
  const nextLevel = curLevel + 1;
  return {
    ok: true,
    progress: {
      ...progress,
      totalTon: progress.totalTon - cost + cashbackAmount,
      kopus: {
        ...kopus,
        levels: {
          ...kopus.levels,
          [kopusId]: nextLevel,
        },
      },
      updatedAt: Date.now(),
    },
    cost,
    newLevel: nextLevel,
    currency: 'TON',
    discountPct,
    cashbackAmount,
    netCost,
  };
}

// -------------------- BONUS PASS, UC & HYPERCAR HELPERS --------------------

export function getBonusPassThemeForCycle(cycleId = 1): BonusPassThemeDef {
  const safeCycle = Math.max(1, Math.floor(cycleId));
  const idx = (safeCycle - 1) % BONUS_PASS_THEMES.length;
  return BONUS_PASS_THEMES[idx] ?? BONUS_PASS_THEMES[0];
}

export function computeBonusPassState(
  meta?: Partial<BonusPassMeta> | null,
  nowMs: number = Date.now()
): {
  cycleId: number;
  startedAt: number;
  endsAt: number;
  frozen: boolean;
  frozenRemainingMs: number;
  remainingMs: number;
  expired: boolean;
  theme: BonusPassThemeDef;
} {
  const cycleId =
    typeof meta?.cycleId === 'number' && Number.isFinite(meta.cycleId) && meta.cycleId >= 1
      ? Math.floor(meta.cycleId)
      : 1;
  const startedAt =
    typeof meta?.startedAt === 'number' && Number.isFinite(meta.startedAt) && meta.startedAt > 0
      ? Math.floor(meta.startedAt)
      : nowMs;
  const endsAt =
    typeof meta?.endsAt === 'number' && Number.isFinite(meta.endsAt) && meta.endsAt > 0
      ? Math.floor(meta.endsAt)
      : startedAt + BONUS_PASS_CYCLE_MS;
  const frozen = Boolean(meta?.frozen);
  const rawFrozenRem =
    typeof meta?.frozenRemainingMs === 'number' && Number.isFinite(meta.frozenRemainingMs)
      ? Math.max(0, Math.floor(meta.frozenRemainingMs))
      : 0;
  const updatedAt =
    typeof meta?.updatedAt === 'number' && Number.isFinite(meta.updatedAt) && meta.updatedAt > 0
      ? Math.floor(meta.updatedAt)
      : nowMs;

  const frozenRemainingMs = frozen
    ? rawFrozenRem > 0
      ? rawFrozenRem
      : Math.max(0, endsAt - updatedAt)
    : 0;
  const remainingMs = frozen ? frozenRemainingMs : Math.max(0, endsAt - nowMs);
  const expired = !frozen && nowMs >= endsAt;

  return {
    cycleId,
    startedAt,
    endsAt,
    frozen,
    frozenRemainingMs,
    remainingMs,
    expired,
    theme: getBonusPassThemeForCycle(cycleId),
  };
}

export function normalizeVehicleProgress(
  raw?: Partial<VehicleProgress> | null
): VehicleProgress {
  const baseLevels: Record<VehicleId, number> = { ...DEFAULT_VEHICLE_PROGRESS.levels };
  const rawLevels = (raw?.levels ?? {}) as Record<string, unknown>;
  for (const def of ALL_VEHICLE_LIST) {
    const val = rawLevels[def.id];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
      baseLevels[def.id] = Math.min(def.maxLevel, Math.floor(val));
    }
  }
  const rawOwned = Array.isArray(raw?.owned) ? raw.owned : [];
  const validOwned = Array.from(
    new Set<VehicleId>(rawOwned.filter((id): id is VehicleId => id in VEHICLE_CLASSES))
  );
  const equipped: VehicleId | null =
    raw?.equipped && validOwned.includes(raw.equipped) ? raw.equipped : null;

  return {
    owned: validOwned,
    equipped,
    levels: baseLevels,
  };
}

export function getVehicleStats(vehicles?: Partial<VehicleProgress> | null): {
  def: VehicleDef | null;
  level: number;
  speedBonus: number;
  shieldBonus: number;
  damagePct: number;
  armorBonusPct: number;
  hasLvl3CyberTrail: boolean;
  hasLvl4Trail: boolean;
} {
  const norm = normalizeVehicleProgress(vehicles);
  if (!norm.equipped) {
    return {
      def: null,
      level: 0,
      speedBonus: 0,
      shieldBonus: 0,
      damagePct: 0,
      armorBonusPct: 0,
      hasLvl3CyberTrail: false,
      hasLvl4Trail: false,
    };
  }
  const def = VEHICLE_CLASSES[norm.equipped] ?? null;
  if (!def) {
    return {
      def: null,
      level: 0,
      speedBonus: 0,
      shieldBonus: 0,
      damagePct: 0,
      armorBonusPct: 0,
      hasLvl3CyberTrail: false,
      hasLvl4Trail: false,
    };
  }
  const level = Math.max(1, Math.min(def.maxLevel, norm.levels[def.id] ?? 1));
  const extra = level - 1;
  return {
    def,
    level,
    speedBonus: Math.round(def.baseSpeedBonus + extra * def.speedPerLevel),
    shieldBonus: Math.round(def.baseShieldBonus + extra * def.shieldPerLevel),
    damagePct: Math.round(def.baseDamagePct + extra * def.damagePctPerLevel),
    armorBonusPct: Math.round((def.baseArmorPct ?? 0) + extra * (def.armorPctPerLevel ?? 0)),
    hasLvl3CyberTrail: level >= 3,
    hasLvl4Trail: level >= def.maxLevel,
  };
}

export function getVehicleUpgradeCostUc(vehicleId: VehicleId, currentLevel: number): number {
  const def = VEHICLE_CLASSES[vehicleId];
  if (!def) return 99999;
  const lvl = Math.max(1, Math.floor(currentLevel));
  if (lvl >= def.maxLevel) return 0;
  return def.upgradeBaseUc + (lvl - 1) * def.upgradeStepUc;
}

export function isVehicleAvailableInCycle(
  vehicleId: VehicleId,
  cycleId = 1,
  vehicles?: Partial<VehicleProgress> | null
): {
  available: boolean;
  isOwned: boolean;
  isCycleActive: boolean;
  lockedReason: string | null;
} {
  const norm = normalizeVehicleProgress(vehicles);
  const isOwned = norm.owned.includes(vehicleId);
  const def = VEHICLE_CLASSES[vehicleId];
  if (def?.category === 'supercar') {
    return { available: true, isOwned, isCycleActive: true, lockedReason: null };
  }
  const theme = getBonusPassThemeForCycle(cycleId);
  const isCycleActive = theme.activeVehicleIds.includes(vehicleId);

  if (isOwned) {
    return { available: true, isOwned: true, isCycleActive, lockedReason: null };
  }
  if (isCycleActive) {
    return { available: true, isOwned: false, isCycleActive: true, lockedReason: null };
  }
  return {
    available: false,
    isOwned: false,
    isCycleActive: false,
    lockedReason: 'BU MASHINA MUDDATI TUGAGAN — BONUS PASS YANGILANDI',
  };
}

export function purchaseOrEquipVehicle(
  vehicleId: VehicleId,
  progress: SavedProgress,
  cycleId = 1
): { ok: boolean; progress: SavedProgress; costUc: number; error?: string } {
  const def = VEHICLE_CLASSES[vehicleId];
  if (!def) {
    return { ok: false, progress, costUc: 0, error: 'Giperkar topilmadi.' };
  }
  const vehicles = normalizeVehicleProgress(progress.vehicles);

  // Already owned: equip permanently regardless of Bonus Pass cycle
  if (vehicles.owned.includes(vehicleId)) {
    return {
      ok: true,
      progress: {
        ...progress,
        vehicles: {
          ...vehicles,
          equipped: vehicleId,
        },
        updatedAt: Date.now(),
      },
      costUc: 0,
    };
  }

  const avail = isVehicleAvailableInCycle(vehicleId, cycleId, vehicles);
  if (!avail.available) {
    return {
      ok: false,
      progress,
      costUc: def.unlockCostUc,
      error: avail.lockedReason ?? 'BU MASHINA MUDDATI TUGAGAN — BONUS PASS YANGILANDI',
    };
  }

  const currentUc = Math.max(0, Math.floor(progress.uc ?? 0));
  if (currentUc < def.unlockCostUc) {
    return {
      ok: false,
      progress,
      costUc: def.unlockCostUc,
      error: `Yetarli UC yo‘q (${def.unlockCostUc} UC kerak). UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI.`,
    };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      uc: currentUc - def.unlockCostUc,
      vehicles: {
        ...vehicles,
        owned: [...vehicles.owned, vehicleId],
        equipped: vehicleId,
      },
      updatedAt: Date.now(),
    },
    costUc: def.unlockCostUc,
  };
}

export function unequipVehicle(progress: SavedProgress): SavedProgress {
  const vehicles = normalizeVehicleProgress(progress.vehicles);
  if (!vehicles.equipped) return progress;
  return {
    ...progress,
    vehicles: {
      ...vehicles,
      equipped: null,
    },
    updatedAt: Date.now(),
  };
}

export function upgradeVehicleLevel(
  vehicleId: VehicleId,
  progress: SavedProgress,
  discountPctOverride?: number
): {
  ok: boolean;
  progress: SavedProgress;
  costUc: number;
  newLevel: number;
  currency: 'UC';
  discountPct: number;
  cashbackAmount: number;
  netCost: number;
  error?: string;
} {
  const def = VEHICLE_CLASSES[vehicleId];
  const vehicles = normalizeVehicleProgress(progress.vehicles);
  const curLevel = vehicles.levels[vehicleId] ?? 1;
  if (!def || !vehicles.owned.includes(vehicleId)) {
    return {
      ok: false,
      progress,
      costUc: 0,
      newLevel: curLevel,
      currency: 'UC',
      discountPct: 0,
      cashbackAmount: 0,
      netCost: 0,
      error: 'Avval bu giperkarni oching.',
    };
  }
  if (curLevel >= def.maxLevel) {
    return {
      ok: false,
      progress,
      costUc: 0,
      newLevel: curLevel,
      currency: 'UC',
      discountPct: 0,
      cashbackAmount: 0,
      netCost: 0,
      error: 'Maksimal LVL 4 ga yetgan.',
    };
  }
  const costUc = getVehicleUpgradeCostUc(vehicleId, curLevel);
  const currentUc = Math.max(0, Math.floor(progress.uc ?? 0));
  if (currentUc < costUc) {
    return {
      ok: false,
      progress,
      costUc,
      newLevel: curLevel,
      currency: 'UC',
      discountPct: 0,
      cashbackAmount: 0,
      netCost: costUc,
      error: `Yetarli UC yo‘q (${costUc} UC kerak). UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI.`,
    };
  }
  const discountPct =
    typeof discountPctOverride === 'number' && Number.isFinite(discountPctOverride)
      ? Math.max(UPGRADE_DISCOUNT_MIN_PCT, Math.min(UPGRADE_DISCOUNT_MAX_PCT, Math.floor(discountPctOverride)))
      : rollUpgradeDiscountPct();
  const cashbackAmount = computeUpgradeCashback(costUc, discountPct);
  const netCost = Math.max(0, costUc - cashbackAmount);
  const nextLevel = curLevel + 1;
  return {
    ok: true,
    progress: {
      ...progress,
      uc: currentUc - costUc + cashbackAmount,
      vehicles: {
        ...vehicles,
        equipped: vehicleId,
        levels: {
          ...vehicles.levels,
          [vehicleId]: nextLevel,
        },
      },
      updatedAt: Date.now(),
    },
    costUc,
    newLevel: nextLevel,
    currency: 'UC',
    discountPct,
    cashbackAmount,
    netCost,
  };
}

export function claimBonusPassCycleReward(
  progress: SavedProgress,
  cycleId = 1
): { ok: boolean; progress: SavedProgress; bonusTon: number; error?: string } {
  const safeCycle = Math.max(1, Math.floor(cycleId));
  const claimed = Array.isArray(progress.bonusPassClaimedCycles)
    ? progress.bonusPassClaimedCycles.filter((c) => typeof c === 'number' && Number.isFinite(c))
    : [];
  if (claimed.includes(safeCycle)) {
    return { ok: false, progress, bonusTon: 0, error: 'Bu sikl mukofoti allaqachon olingan.' };
  }
  const theme = getBonusPassThemeForCycle(safeCycle);
  return {
    ok: true,
    progress: {
      ...progress,
      totalTon: progress.totalTon + theme.milestoneBonusTon,
      bonusPassClaimedCycles: [...claimed, safeCycle],
      updatedAt: Date.now(),
    },
    bonusTon: theme.milestoneBonusTon,
  };
}

export function validateAdminUcAdjustment(params: {
  adminId: unknown;
  targetId: unknown;
  deltaUc: number;
  adminsMap?: Record<string, unknown> | ReadonlySet<string> | string | null;
}): { ok: boolean; deltaUc: number; cleanTargetId: string; error?: string } {
  if (!isAdminPlayerId(params.adminId, params.adminsMap)) {
    return {
      ok: false,
      deltaUc: 0,
      cleanTargetId: '',
      error: 'UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI.',
    };
  }
  const cleanTarget = normalizeShortId(params.targetId);
  if (!isValidShortPlayerId(cleanTarget)) {
    return {
      ok: false,
      deltaUc: 0,
      cleanTargetId: '',
      error: 'Qabul qiluvchi 4 xonali ID raqamini (1000–9999) kiriting.',
    };
  }
  const safeDelta = Number.isFinite(params.deltaUc) ? Math.trunc(params.deltaUc) : 0;
  if (safeDelta === 0 || Math.abs(safeDelta) < MIN_UC_ADJUST) {
    return {
      ok: false,
      deltaUc: 0,
      cleanTargetId: cleanTarget,
      error: 'Kamida 1 UC miqdorini kiriting.',
    };
  }
  if (Math.abs(safeDelta) > MAX_UC_ADJUST) {
    return {
      ok: false,
      deltaUc: 0,
      cleanTargetId: cleanTarget,
      error: `Maksimal bir martalik UC miqdori: ${MAX_UC_ADJUST.toLocaleString('en-US')} UC.`,
    };
  }
  return { ok: true, deltaUc: safeDelta, cleanTargetId: cleanTarget };
}

export function validateAdminCarIdAdjustment(params: {
  adminId: unknown;
  targetId: unknown;
  deltaCarId: number;
  adminsMap?: Record<string, unknown> | ReadonlySet<string> | string | null;
}): { ok: boolean; deltaCarId: number; cleanTargetId: string; error?: string } {
  if (!isAdminPlayerId(params.adminId, params.adminsMap)) {
    return {
      ok: false,
      deltaCarId: 0,
      cleanTargetId: '',
      error: 'CAR ID FAQAT ADMIN (#6603) ORQALI YUBORILADI.',
    };
  }
  const cleanTarget = normalizeShortId(params.targetId);
  if (!isValidShortPlayerId(cleanTarget)) {
    return {
      ok: false,
      deltaCarId: 0,
      cleanTargetId: '',
      error: 'Qabul qiluvchi 4 xonali ID raqamini (1000–9999) kiriting.',
    };
  }
  const safeDelta = Number.isFinite(params.deltaCarId) ? Math.trunc(params.deltaCarId) : 0;
  if (safeDelta === 0 || Math.abs(safeDelta) < MIN_CAR_ID_ADJUST) {
    return {
      ok: false,
      deltaCarId: 0,
      cleanTargetId: cleanTarget,
      error: 'Kamida 1 ta CAR ID miqdorini kiriting.',
    };
  }
  if (Math.abs(safeDelta) > MAX_CAR_ID_ADJUST) {
    return {
      ok: false,
      deltaCarId: 0,
      cleanTargetId: cleanTarget,
      error: `Maksimal bir martalik CAR ID miqdori: ${MAX_CAR_ID_ADJUST.toLocaleString('en-US')} ta.`,
    };
  }
  return { ok: true, deltaCarId: safeDelta, cleanTargetId: cleanTarget };
}

// -------------------- COMBAT & GAMEPLAY RULES --------------------

export function computeKillRp(
  enemyType: EnemyType,
  combo: number,
  gameMode: GameMode
): number {
  if (gameMode === 'event') return 0;
  const baseByType: Record<EnemyType, number> = {
    chaser: 14,
    snowman: 16,
    frost_drone: 20,
    sniper: 22,
    orbiter: 26,
    charger: 30,
    gift_pinata: 38,
    boss: 185,
    santa_boss: 225,
    snowy_gift_boss: 450,
  };
  const base = baseByType[enemyType] ?? 14;
  const comboBoost = 1 + Math.min(10, Math.max(0, combo - 1)) * 0.12;
  return Math.round(base * comboBoost);
}

export function computeWaveClearRp(wave: number, gameMode: GameMode): number {
  if (gameMode === 'event') return 0;
  return Math.round(50 + Math.max(1, wave) * 22);
}

export function canTankCrushEnemy(enemyType: EnemyType, currentHp: number): boolean {
  if (
    enemyType === 'boss' ||
    enemyType === 'santa_boss' ||
    enemyType === 'snowy_gift_boss' ||
    enemyType === 'gift_pinata'
  ) {
    return false;
  }
  if (
    enemyType === 'chaser' ||
    enemyType === 'snowman' ||
    enemyType === 'frost_drone' ||
    enemyType === 'sniper' ||
    enemyType === 'orbiter'
  ) {
    return true;
  }
  return currentHp <= 70;
}

export function isEventAvailable(eventNextAvailableAt: number, nowMs: number = Date.now()): boolean {
  return !Number.isFinite(eventNextAvailableAt) || eventNextAvailableAt <= nowMs;
}

export function getEventRemainingMs(eventNextAvailableAt: number, nowMs: number = Date.now()): number {
  if (!Number.isFinite(eventNextAvailableAt)) return 0;
  return Math.max(0, eventNextAvailableAt - nowMs);
}

export function formatCooldownHms(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createInitialPlayerStats(
  classId: FighterClassId,
  permanentUpgrades: Record<PermanentUpgradeId, number> = DEFAULT_PERMANENT_UPGRADES,
  kopus?: Partial<KopusProgress> | null,
  vehicles?: Partial<VehicleProgress> | null,
  companions?: Partial<CompanionProgress> | null
): PlayerStats {
  const cls = FIGHTER_CLASSES[classId];
  const dmgLvl = Math.max(0, permanentUpgrades.qurol_zarar ?? 0);
  const rateLvl = Math.max(0, permanentUpgrades.otish_tezligi ?? 0);
  const vitLvl = Math.max(0, permanentUpgrades.jon_qalqon ?? 0);
  const magnetLvl = Math.max(0, permanentUpgrades.ton_magnit ?? 0);
  const kopusStats = getKopusStats(kopus);
  const vehicleStats = getVehicleStats(vehicles);
  const compNorm = normalizeCompanionProgress(companions);
  const compBuffs = getCompanionBuffs(compNorm.equipped);

  const maxHp = cls.maxHp + vitLvl * 20;
  const startShield =
    cls.baseShield + vitLvl * 15 + kopusStats.shieldBonus + vehicleStats.shieldBonus;
  const maxShield = Math.max(
    50 + vitLvl * 15 + kopusStats.shieldBonus + vehicleStats.shieldBonus,
    startShield
  );

  const baseSpeed = cls.speed + vehicleStats.speedBonus;
  const boostedSpeed = Math.round(baseSpeed * (1 + compBuffs.speedBonusPct / 100));
  const baseDamageMult = 1 + dmgLvl * 0.15 + vehicleStats.damagePct / 100;
  const boostedDamageMult = +(baseDamageMult * (1 + compBuffs.damageBonusPct / 100)).toFixed(3);

  return {
    classId,
    hp: maxHp,
    maxHp,
    shield: startShield,
    maxShield,
    armorReductionPct: Math.min(55, kopusStats.damageReductionPct + vehicleStats.armorBonusPct),
    kopusId: kopusStats.def.id,
    kopusLevel: kopusStats.level,
    equippedVehicle: vehicleStats.def?.id ?? null,
    vehicleLevel: vehicleStats.level,
    speed: boostedSpeed,
    damageMultiplier: boostedDamageMult,
    fireRateMultiplier: +(1 + rateLvl * 0.1).toFixed(3),
    dashCooldown: cls.dashCooldown,
    pickupRadius: Math.round(BASE_PICKUP_RADIUS * Math.pow(1.28, magnetLvl)),
    comboDuration: BASE_COMBO_DURATION,
    partnerLevel: 0,
    novaCharges: 1,
    maxNovaCharges: 2,
    novaRadius: 350,
    novaDamage: Math.round(130 * (1 + dmgLvl * 0.1) * (1 + compBuffs.damageBonusPct / 100)),
    equippedCompanion: compNorm.equipped,
    companionShield: compBuffs.shieldCapacity,
    companionShieldMax: compBuffs.shieldCapacity,
  };
}

export function applyWaveClearRegen(
  stats: PlayerStats,
  clearedWave: number
): { stats: PlayerStats; hpRestored: number; shieldRestored: number; novaRestored: boolean } {
  const hpTarget = Math.min(stats.maxHp, stats.hp + Math.round(stats.maxHp * 0.18 + 12));
  const shieldTarget = Math.min(
    stats.maxShield,
    stats.shield + Math.round(stats.maxShield * 0.35 + 15)
  );
  const hpRestored = Math.max(0, Math.round(hpTarget - stats.hp));
  const shieldRestored = Math.max(0, Math.round(shieldTarget - stats.shield));

  let nextNova = stats.novaCharges;
  let novaRestored = false;
  if (clearedWave % 2 === 0 && stats.novaCharges < stats.maxNovaCharges) {
    nextNova = Math.min(stats.maxNovaCharges, stats.novaCharges + 1);
    novaRestored = true;
  }

  return {
    stats: {
      ...stats,
      hp: hpTarget,
      shield: shieldTarget,
      novaCharges: nextNova,
    },
    hpRestored,
    shieldRestored,
    novaRestored,
  };
}

export function getPermanentUpgradeCost(
  upgradeId: PermanentUpgradeId,
  currentLevel: number
): number {
  const def = PERMANENT_UPGRADES.find((item) => item.id === upgradeId);
  if (!def) return 99999;
  return def.baseCost + currentLevel * def.costStep;
}

export function canPurchasePermanentUpgrade(
  upgradeId: PermanentUpgradeId,
  progress: SavedProgress
): boolean {
  const def = PERMANENT_UPGRADES.find((item) => item.id === upgradeId);
  if (!def) return false;
  const level = progress.permanentUpgrades[upgradeId] ?? 0;
  if (level >= def.maxLevel) return false;
  const cost = getPermanentUpgradeCost(upgradeId, level);
  return progress.totalTon >= cost;
}

export function purchasePermanentUpgrade(
  upgradeId: PermanentUpgradeId,
  progress: SavedProgress,
  discountPctOverride?: number
): {
  ok: boolean;
  progress: SavedProgress;
  cost: number;
  newLevel: number;
  currency: 'TON';
  discountPct: number;
  cashbackAmount: number;
  netCost: number;
} {
  const level = progress.permanentUpgrades[upgradeId] ?? 0;
  const cost = getPermanentUpgradeCost(upgradeId, level);
  if (!canPurchasePermanentUpgrade(upgradeId, progress)) {
    return {
      ok: false,
      progress,
      cost,
      newLevel: level,
      currency: 'TON',
      discountPct: 0,
      cashbackAmount: 0,
      netCost: cost,
    };
  }

  const discountPct =
    typeof discountPctOverride === 'number' && Number.isFinite(discountPctOverride)
      ? Math.max(UPGRADE_DISCOUNT_MIN_PCT, Math.min(UPGRADE_DISCOUNT_MAX_PCT, Math.floor(discountPctOverride)))
      : rollUpgradeDiscountPct();
  const cashbackAmount = computeUpgradeCashback(cost, discountPct);
  const netCost = Math.max(0, cost - cashbackAmount);
  const nextLevel = level + 1;

  return {
    ok: true,
    progress: {
      ...progress,
      totalTon: progress.totalTon - cost + cashbackAmount,
      permanentUpgrades: {
        ...progress.permanentUpgrades,
        [upgradeId]: nextLevel,
      },
      updatedAt: Date.now(),
    },
    cost,
    newLevel: nextLevel,
    currency: 'TON',
    discountPct,
    cashbackAmount,
    netCost,
  };
}

export function purchaseProFighter(
  fighterId: FighterClassId,
  progress: SavedProgress
): { ok: boolean; progress: SavedProgress; cost: number } {
  const def = FIGHTER_CLASSES[fighterId];
  if (!def) return { ok: false, progress, cost: 0 };

  if (progress.ownedFighters.includes(fighterId)) {
    return {
      ok: true,
      progress: {
        ...progress,
        equippedFighter: fighterId,
      },
      cost: 0,
    };
  }

  if (progress.totalTon < def.unlockCost) {
    return { ok: false, progress, cost: def.unlockCost };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      totalTon: progress.totalTon - def.unlockCost,
      ownedFighters: [...progress.ownedFighters, fighterId],
      equippedFighter: fighterId,
    },
    cost: def.unlockCost,
  };
}

export function computeComboFromKills(comboKills: number): number {
  const safeKills = Math.max(0, Math.floor(comboKills));
  return Math.min(MAX_COMBO, 1 + Math.floor(safeKills / KILLS_PER_COMBO_STEP));
}

export function registerComboKill(
  currentComboKills: number,
  maxDuration: number
): { comboKills: number; combo: number; timer: number } {
  const nextKills = currentComboKills + 1;
  return {
    comboKills: nextKills,
    combo: computeComboFromKills(nextKills),
    timer: maxDuration,
  };
}

export function tickComboTimer(
  currentComboKills: number,
  timer: number,
  dt: number
): { comboKills: number; combo: number; timer: number } {
  if (currentComboKills <= 0 && timer <= 0) {
    return { comboKills: 0, combo: 1, timer: 0 };
  }
  const nextTimer = timer - dt;
  if (nextTimer <= 0) {
    return { comboKills: 0, combo: 1, timer: 0 };
  }
  return {
    comboKills: currentComboKills,
    combo: computeComboFromKills(currentComboKills),
    timer: nextTimer,
  };
}

export function computeTonDropAmount(
  baseTon: number,
  combo: number,
  rankTonBonusPct = 0
): number {
  const mult = Math.max(1, Math.min(MAX_COMBO, Math.floor(combo)));
  const rankFactor = 1 + Math.max(0, rankTonBonusPct) / 100;
  return Math.max(1, Math.round(baseTon * mult * rankFactor));
}

export function applyDamageToPlayerWithArmor(
  hp: number,
  shield: number,
  rawDamage: number,
  armorReductionPct = 0
): {
  hp: number;
  shield: number;
  comboKills: number;
  combo: number;
  hullHit: boolean;
  effectiveDamage: number;
} {
  if (rawDamage <= 0) {
    return { hp, shield, comboKills: 0, combo: 1, hullHit: false, effectiveDamage: 0 };
  }
  const safeReduction = Math.max(0, Math.min(60, armorReductionPct));
  const effectiveDamage = Math.max(1, Math.round(rawDamage * (1 - safeReduction / 100)));
  let remaining = effectiveDamage;
  let nextShield = shield;
  let nextHp = hp;
  let hullHit = false;

  if (nextShield > 0) {
    const absorbed = Math.min(nextShield, remaining);
    nextShield -= absorbed;
    remaining -= absorbed;
  }

  if (remaining > 0) {
    nextHp = Math.max(0, nextHp - remaining);
    hullHit = true;
  }

  return {
    hp: nextHp,
    shield: nextShield,
    comboKills: 0,
    combo: 1,
    hullHit,
    effectiveDamage,
  };
}

export function applyPlayerDamage(
  hp: number,
  shield: number,
  damage: number,
  armorReductionPct = 0
): { hp: number; shield: number; comboKills: number; combo: number; hullHit: boolean } {
  const res = applyDamageToPlayerWithArmor(hp, shield, damage, armorReductionPct);
  return {
    hp: res.hp,
    shield: res.shield,
    comboKills: res.comboKills,
    combo: res.combo,
    hullHit: res.hullHit,
  };
}

export function generateWavePlan(wave: number, winterTheme = true): WavePlan {
  const safeWave = Math.max(1, Math.floor(wave));
  const isBossWave = safeWave % 5 === 0;

  if (safeWave === 1) {
    const entries: WaveSpawnEntry[] = winterTheme
      ? [
          { type: 'chaser', count: 2 },
          { type: 'snowman', count: 2 },
        ]
      : [{ type: 'chaser', count: 4 }];
    return {
      wave: 1,
      isBossWave: false,
      totalEnemies: 4,
      hpMultiplier: 0.75,
      speedMultiplier: 0.78,
      spawnInterval: 1.35,
      maxConcurrent: 4,
      entries,
    };
  }

  const chaserTotal = 4 + safeWave * 2;
  const snowmanCount = winterTheme ? Math.max(1, Math.floor(chaserTotal * 0.4)) : 0;
  const chaserCount = Math.max(1, chaserTotal - snowmanCount);

  const sniperTotal = safeWave >= 2 ? Math.floor(1 + (safeWave - 1) * 0.9) : 0;
  const frostDroneCount =
    winterTheme && safeWave >= 2 ? Math.max(1, Math.floor(sniperTotal * 0.45)) : 0;
  const sniperCount = Math.max(0, sniperTotal - frostDroneCount);

  const chargerCount = safeWave >= 3 ? Math.floor(1 + (safeWave - 2) * 0.85) : 0;
  const orbiterCount = safeWave >= 4 ? Math.floor(1 + (safeWave - 3) * 0.75) : 0;

  const entries: WaveSpawnEntry[] = [{ type: 'chaser', count: chaserCount }];
  if (snowmanCount > 0) entries.push({ type: 'snowman', count: snowmanCount });
  if (sniperCount > 0) entries.push({ type: 'sniper', count: sniperCount });
  if (frostDroneCount > 0) entries.push({ type: 'frost_drone', count: frostDroneCount });
  if (chargerCount > 0) entries.push({ type: 'charger', count: chargerCount });
  if (orbiterCount > 0) entries.push({ type: 'orbiter', count: orbiterCount });
  if (isBossWave) entries.push({ type: winterTheme ? 'santa_boss' : 'boss', count: 1 });

  const totalEnemies = entries.reduce((sum, e) => sum + e.count, 0);

  return {
    wave: safeWave,
    isBossWave,
    totalEnemies,
    hpMultiplier: +(1 + (safeWave - 2) * 0.24).toFixed(2),
    speedMultiplier: +(0.96 + Math.min(0.85, (safeWave - 2) * 0.065)).toFixed(3),
    spawnInterval: Math.max(0.25, +(1.1 - (safeWave - 2) * 0.075).toFixed(3)),
    maxConcurrent: Math.min(30, 6 + safeWave * 2),
    entries,
  };
}

export function generateEventWavePlan(eventWave: number): WavePlan {
  const safeWave = Math.max(1, Math.min(3, Math.floor(eventWave)));

  if (safeWave === 1) {
    const entries: WaveSpawnEntry[] = [
      { type: 'snowman', count: 5 },
      { type: 'frost_drone', count: 3 },
      { type: 'gift_pinata', count: 3 },
    ];
    return {
      wave: 1,
      isBossWave: false,
      totalEnemies: entries.reduce((s, e) => s + e.count, 0),
      hpMultiplier: 0.9,
      speedMultiplier: 0.88,
      spawnInterval: 0.9,
      maxConcurrent: 7,
      entries,
    };
  }

  if (safeWave === 2) {
    const entries: WaveSpawnEntry[] = [
      { type: 'snowman', count: 6 },
      { type: 'frost_drone', count: 4 },
      { type: 'gift_pinata', count: 4 },
    ];
    return {
      wave: 2,
      isBossWave: false,
      totalEnemies: entries.reduce((s, e) => s + e.count, 0),
      hpMultiplier: 1.1,
      speedMultiplier: 0.98,
      spawnInterval: 0.72,
      maxConcurrent: 9,
      entries,
    };
  }

  const entries: WaveSpawnEntry[] = [
    { type: 'snowman', count: 6 },
    { type: 'frost_drone', count: 4 },
    { type: 'gift_pinata', count: 4 },
    { type: 'santa_boss', count: 1 },
  ];
  return {
    wave: 3,
    isBossWave: true,
    totalEnemies: entries.reduce((s, e) => s + e.count, 0),
    hpMultiplier: 1.25,
    speedMultiplier: 1.04,
    spawnInterval: 0.65,
    maxConcurrent: 11,
    entries,
  };
}

export function rollEventRewards(
  giftBoxesCollected: number,
  victory: boolean,
  runTonCollected: number,
  kills: number,
  progress: SavedProgress,
  nowMs: number = Date.now(),
  rng: () => number = Math.random
): { summary: EventCompletionSummary; nextProgress: SavedProgress } {
  const boxesToOpen = Math.max(victory ? 2 : 1, giftBoxesCollected);
  const rewards: EventChestReward[] = [];
  let chestBonusTon = 0;

  const updatedUpgrades: Record<PermanentUpgradeId, number> = {
    ...progress.permanentUpgrades,
  };

  for (let i = 0; i < boxesToOpen; i++) {
    const upgradable = PERMANENT_UPGRADES.filter(
      (def) => (updatedUpgrades[def.id] ?? 0) < def.maxLevel
    );

    if (upgradable.length > 0 && rng() < 0.28) {
      const chosen = upgradable[Math.floor(rng() * upgradable.length) % upgradable.length];
      const nextLvl = (updatedUpgrades[chosen.id] ?? 0) + 1;
      updatedUpgrades[chosen.id] = nextLvl;
      const smallTon = 1200 + Math.floor(rng() * 800);
      chestBonusTon += smallTon;
      rewards.push({
        kind: 'upgrade',
        label: `Bepul Kuchaytirish: ${chosen.title} (+1 Daraja) + ${smallTon.toLocaleString('en-US')} TON`,
        tonAmount: smallTon,
        upgradeId: chosen.id,
        newLevel: nextLvl,
      });
    } else {
      const amount = 2500 + Math.floor(rng() * 4001);
      chestBonusTon += amount;
      rewards.push({
        kind: 'ton',
        label: `Sovg'a Qutisi #${i + 1}: +${amount.toLocaleString('en-US')} TON`,
        tonAmount: amount,
      });
    }
  }

  if (victory) {
    const bossJackpot = 3500 + Math.floor(rng() * 2501);
    chestBonusTon += bossJackpot;
    rewards.unshift({
      kind: 'ton',
      label: `Qorbobo Boss Mukofoti: +${bossJackpot.toLocaleString('en-US')} TON`,
      tonAmount: bossJackpot,
    });
  }

  if (chestBonusTon < 2500) {
    const diff = 2500 - chestBonusTon;
    chestBonusTon += diff;
    if (rewards[0]) {
      rewards[0].tonAmount += diff;
      rewards[0].label = `Sovg'a Qutisi: +${rewards[0].tonAmount.toLocaleString('en-US')} TON`;
    }
  }

  const nextAvailableAt =
    progress.eventNextAvailableAt > nowMs
      ? progress.eventNextAvailableAt
      : nowMs + EVENT_COOLDOWN_MS;

  const nextTotalTon = progress.totalTon + chestBonusTon;
  const nextProgress: SavedProgress = {
    ...progress,
    totalTon: nextTotalTon,
    permanentUpgrades: updatedUpgrades,
    eventNextAvailableAt: nextAvailableAt,
  };

  return {
    summary: {
      victory,
      kills,
      giftBoxesOpened: boxesToOpen,
      runTonCollected,
      chestBonusTon,
      totalTonGained: runTonCollected + chestBonusTon,
      totalTonLifetime: nextTotalTon,
      rewards,
      nextAvailableAt,
    },
    nextProgress,
  };
}

export function sanitizeNickname(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 18);
}

export function claimAccountWelcomeBonus(
  progress: SavedProgress,
  rawNickname: string
): { progress: SavedProgress; bonusGranted: number } {
  const cleanName = sanitizeNickname(rawNickname);
  if (!cleanName) {
    return { progress, bonusGranted: 0 };
  }
  const shouldGrant = !progress.welcomeBonusClaimed;
  const bonusGranted = shouldGrant ? WELCOME_YELLOW_COINS : 0;
  return {
    progress: {
      ...progress,
      nickname: cleanName,
      welcomeBonusClaimed: true,
      totalTon: progress.totalTon + bonusGranted,
      updatedAt: Date.now(),
    },
    bonusGranted,
  };
}

export function generateRoomCode(rng: () => number = Math.random): string {
  const num = 1000 + Math.floor(rng() * 9000);
  return String(Math.min(9999, Math.max(1000, num)));
}

export function isValidRoomCode(code: string): boolean {
  return /^\d{4}$/.test(code.trim());
}

export function clampStablePingMs(pingMs?: number): number {
  if (typeof pingMs !== 'number' || !Number.isFinite(pingMs)) return 15;
  return Math.max(14, Math.min(16, Math.round(pingMs)));
}

export function computeNextMicroPing(tick: number): number {
  const pattern = [15, 16, 15, 14] as const;
  const idx = ((Math.floor(tick) % pattern.length) + pattern.length) % pattern.length;
  return pattern[idx];
}

export function formatCloudBadgeText(status: CloudStatus, pingMs: number = 15): string {
  if (status === 'connected') {
    return `ONLINE • ${clampStablePingMs(pingMs)}ms`;
  }
  if (status === 'connecting') {
    return 'ULANMOQDA...';
  }
  return 'OFFLINE (LOKAL SAQLASH)';
}

export function mergeCloudAndLocalProgress(
  local: SavedProgress,
  cloud: Partial<SavedProgress> | null | undefined
): SavedProgress {
  if (!cloud || typeof cloud !== 'object') {
    return local;
  }

  const localAdminResetAt =
    typeof local.adminResetAt === 'number' && Number.isFinite(local.adminResetAt)
      ? local.adminResetAt
      : 0;
  const cloudAdminResetAt =
    typeof cloud.adminResetAt === 'number' && Number.isFinite(cloud.adminResetAt)
      ? cloud.adminResetAt
      : 0;
  const preferCloudReset = cloudAdminResetAt > localAdminResetAt;

  const cloudOwnedRaw = Array.isArray(cloud.ownedFighters) ? cloud.ownedFighters : [];
  const validCloudOwned = cloudOwnedRaw.filter((id): id is FighterClassId => id in FIGHTER_CLASSES);
  const mergedOwned = preferCloudReset
    ? Array.from(new Set<FighterClassId>(['uchburchak', ...validCloudOwned]))
    : Array.from(
        new Set<FighterClassId>([
          'uchburchak',
          ...local.ownedFighters,
          ...validCloudOwned,
        ])
      );

  const mergedUpgrades: Record<PermanentUpgradeId, number> = { ...DEFAULT_PERMANENT_UPGRADES };
  const cloudUpgrades = (cloud.permanentUpgrades ?? {}) as Record<string, unknown>;
  for (const def of PERMANENT_UPGRADES) {
    const localVal = local.permanentUpgrades[def.id] ?? 0;
    const rawCloud = cloudUpgrades[def.id];
    const cloudVal =
      typeof rawCloud === 'number' && Number.isFinite(rawCloud)
        ? Math.min(def.maxLevel, Math.floor(rawCloud))
        : 0;
    mergedUpgrades[def.id] = preferCloudReset
      ? Math.min(def.maxLevel, cloudVal)
      : Math.min(def.maxLevel, Math.max(localVal, cloudVal));
  }

  const localKopus = normalizeKopusProgress(local.kopus);
  const cloudKopus = normalizeKopusProgress(cloud.kopus);
  const localUpdated = typeof local.updatedAt === 'number' ? local.updatedAt : 0;
  const cloudUpdated = typeof cloud.updatedAt === 'number' ? cloud.updatedAt : 0;
  const preferCloudMeta = preferCloudReset || cloudUpdated >= localUpdated;

  const mergedKopusLevels: Record<KopusId, number> = { ...DEFAULT_KOPUS_PROGRESS.levels };
  for (const def of KOPUS_LIST) {
    mergedKopusLevels[def.id] = preferCloudReset
      ? cloudKopus.levels[def.id]
      : Math.max(localKopus.levels[def.id], cloudKopus.levels[def.id]);
  }
  const mergedKopusOwned = preferCloudReset
    ? cloudKopus.owned
    : Array.from(new Set<KopusId>([...localKopus.owned, ...cloudKopus.owned]));
  const mergedKopusEquipped = preferCloudMeta
    ? mergedKopusOwned.includes(cloudKopus.equipped)
      ? cloudKopus.equipped
      : 'standart_qalqon'
    : mergedKopusOwned.includes(localKopus.equipped)
    ? localKopus.equipped
    : 'standart_qalqon';

  const cloudNick = typeof cloud.nickname === 'string' ? sanitizeNickname(cloud.nickname) : '';
  const localNick = sanitizeNickname(local.nickname);
  const nickname = preferCloudMeta
    ? cloudNick || localNick
    : localNick || cloudNick;

  const rawCloudId = normalizeShortId(cloud.shortId ?? cloud.playerId);
  const cloudPlayerId = isValidShortPlayerId(rawCloudId) ? rawCloudId : '';
  const rawLocalId = normalizeShortId(local.playerId ?? local.shortId);
  const localPlayerId = isValidShortPlayerId(rawLocalId) ? rawLocalId : '';
  const playerId = cloudPlayerId || localPlayerId;

  const cloudEquipped =
    cloud.equippedFighter && mergedOwned.includes(cloud.equippedFighter)
      ? cloud.equippedFighter
      : preferCloudReset
      ? 'uchburchak'
      : local.equippedFighter;
  const equippedFighter = preferCloudMeta
    ? cloudEquipped
    : mergedOwned.includes(local.equippedFighter)
    ? local.equippedFighter
    : cloudEquipped;

  const cloudTon =
    typeof cloud.totalTon === 'number' && Number.isFinite(cloud.totalTon) && cloud.totalTon >= 0
      ? Math.floor(cloud.totalTon)
      : 0;
  const cloudRp =
    typeof cloud.rankPoints === 'number' && Number.isFinite(cloud.rankPoints) && cloud.rankPoints >= 0
      ? Math.floor(cloud.rankPoints)
      : 0;
  const cloudBestWave =
    typeof cloud.bestWave === 'number' && Number.isFinite(cloud.bestWave) && cloud.bestWave >= 0
      ? Math.floor(cloud.bestWave)
      : 0;
  const cloudCooldown =
    typeof cloud.eventNextAvailableAt === 'number' &&
    Number.isFinite(cloud.eventNextAvailableAt) &&
    cloud.eventNextAvailableAt >= 0
      ? Math.floor(cloud.eventNextAvailableAt)
      : 0;

  const localAdminEconAt =
    typeof local.adminEconomyUpdatedAt === 'number' && Number.isFinite(local.adminEconomyUpdatedAt)
      ? local.adminEconomyUpdatedAt
      : 0;
  const cloudAdminEconAt =
    typeof cloud.adminEconomyUpdatedAt === 'number' && Number.isFinite(cloud.adminEconomyUpdatedAt)
      ? cloud.adminEconomyUpdatedAt
      : 0;

  const localAdminUcAt =
    typeof local.adminUcUpdatedAt === 'number' && Number.isFinite(local.adminUcUpdatedAt)
      ? local.adminUcUpdatedAt
      : 0;
  const cloudAdminUcAt =
    typeof cloud.adminUcUpdatedAt === 'number' && Number.isFinite(cloud.adminUcUpdatedAt)
      ? cloud.adminUcUpdatedAt
      : 0;

  const localAdminCarIdAt =
    typeof local.adminCarIdUpdatedAt === 'number' && Number.isFinite(local.adminCarIdUpdatedAt)
      ? local.adminCarIdUpdatedAt
      : 0;
  const cloudAdminCarIdAt =
    typeof cloud.adminCarIdUpdatedAt === 'number' && Number.isFinite(cloud.adminCarIdUpdatedAt)
      ? cloud.adminCarIdUpdatedAt
      : 0;

  const localAdminRankAt =
    typeof local.adminRankUpdatedAt === 'number' && Number.isFinite(local.adminRankUpdatedAt)
      ? local.adminRankUpdatedAt
      : 0;
  const cloudAdminRankAt =
    typeof cloud.adminRankUpdatedAt === 'number' && Number.isFinite(cloud.adminRankUpdatedAt)
      ? cloud.adminRankUpdatedAt
      : 0;

  const localUc =
    typeof local.uc === 'number' && Number.isFinite(local.uc) && local.uc >= 0
      ? Math.floor(local.uc)
      : 0;
  const cloudUc =
    typeof cloud.uc === 'number' && Number.isFinite(cloud.uc) && cloud.uc >= 0
      ? Math.floor(cloud.uc)
      : 0;

  const resolvedTotalTon =
    preferCloudReset || cloudAdminEconAt > localAdminEconAt
      ? cloudTon
      : Math.max(local.totalTon, cloudTon);
  const resolvedUc =
    preferCloudReset || cloudAdminUcAt > localAdminUcAt
      ? cloudUc
      : preferCloudMeta
      ? cloudUc
      : localUc;
  const resolvedRankPoints =
    preferCloudReset || cloudAdminRankAt > localAdminRankAt
      ? cloudRp
      : Math.max(local.rankPoints, cloudRp);
  const resolvedBestWave = preferCloudReset ? cloudBestWave : Math.max(local.bestWave, cloudBestWave);
  const localBestScore =
    typeof local.bestScore === 'number' && Number.isFinite(local.bestScore) && local.bestScore >= 0
      ? Math.floor(local.bestScore)
      : 0;
  const cloudBestScore =
    typeof cloud.bestScore === 'number' && Number.isFinite(cloud.bestScore) && cloud.bestScore >= 0
      ? Math.floor(cloud.bestScore)
      : 0;
  const resolvedBestScore = preferCloudReset
    ? cloudBestScore
    : Math.max(localBestScore, cloudBestScore);
  const localRealWins =
    typeof local.realWins === 'number' && Number.isFinite(local.realWins) && local.realWins >= 0
      ? Math.floor(local.realWins)
      : 0;
  const cloudRealWins =
    typeof cloud.realWins === 'number' && Number.isFinite(cloud.realWins) && cloud.realWins >= 0
      ? Math.floor(cloud.realWins)
      : 0;
  const resolvedRealWins = preferCloudReset
    ? cloudRealWins
    : Math.max(localRealWins, cloudRealWins);
  const localMatchesPlayed =
    typeof local.matchesPlayed === 'number' && Number.isFinite(local.matchesPlayed) && local.matchesPlayed >= 0
      ? Math.floor(local.matchesPlayed)
      : 0;
  const cloudMatchesPlayed =
    typeof cloud.matchesPlayed === 'number' && Number.isFinite(cloud.matchesPlayed) && cloud.matchesPlayed >= 0
      ? Math.floor(cloud.matchesPlayed)
      : 0;
  const resolvedMatchesPlayed = preferCloudReset
    ? cloudMatchesPlayed
    : Math.max(localMatchesPlayed, cloudMatchesPlayed, resolvedRealWins);

  const isZavoyevatel =
    preferCloudReset || cloudAdminRankAt > localAdminRankAt
      ? Boolean(cloud.isZavoyevatel)
      : preferCloudMeta && typeof cloud.isZavoyevatel === 'boolean'
      ? cloud.isZavoyevatel
      : Boolean(local.isZavoyevatel || cloud.isZavoyevatel);

  const zavoyevatelUntil =
    preferCloudReset || cloudAdminRankAt > localAdminRankAt
      ? cloud.zavoyevatelUntil ?? null
      : preferCloudMeta
      ? cloud.zavoyevatelUntil ?? local.zavoyevatelUntil ?? null
      : local.zavoyevatelUntil ?? cloud.zavoyevatelUntil ?? null;

  const adminVisible =
    preferCloudMeta && typeof cloud.adminVisible === 'boolean'
      ? cloud.adminVisible
      : typeof local.adminVisible === 'boolean'
      ? local.adminVisible
      : typeof cloud.adminVisible === 'boolean'
      ? cloud.adminVisible
      : true;

  const adminHiddenFromLeaderboard =
    preferCloudMeta && typeof cloud.adminHiddenFromLeaderboard === 'boolean'
      ? cloud.adminHiddenFromLeaderboard
      : typeof local.adminHiddenFromLeaderboard === 'boolean'
      ? local.adminHiddenFromLeaderboard
      : Boolean(cloud.adminHiddenFromLeaderboard);

  const mergedClaimedRankTiers = preferCloudReset
    ? Array.isArray(cloud.claimedRankTiers)
      ? cloud.claimedRankTiers.filter((t): t is string => typeof t === 'string')
      : []
    : Array.from(
        new Set<string>([
          ...(Array.isArray(local.claimedRankTiers) ? local.claimedRankTiers : []),
          ...(Array.isArray(cloud.claimedRankTiers) ? cloud.claimedRankTiers : []),
        ])
      );

  const localVehicles = normalizeVehicleProgress(local.vehicles);
  const cloudVehicles = normalizeVehicleProgress(cloud.vehicles);
  const mergedVehicleLevels: Record<VehicleId, number> = { ...DEFAULT_VEHICLE_PROGRESS.levels };
  for (const def of ALL_VEHICLE_LIST) {
    mergedVehicleLevels[def.id] = preferCloudReset
      ? cloudVehicles.levels[def.id]
      : Math.max(localVehicles.levels[def.id], cloudVehicles.levels[def.id]);
  }
  const mergedVehicleOwned = preferCloudReset
    ? cloudVehicles.owned
    : Array.from(new Set<VehicleId>([...localVehicles.owned, ...cloudVehicles.owned]));
  const mergedVehicleEquipped: VehicleId | null = preferCloudMeta
    ? cloudVehicles.equipped && mergedVehicleOwned.includes(cloudVehicles.equipped)
      ? cloudVehicles.equipped
      : null
    : localVehicles.equipped && mergedVehicleOwned.includes(localVehicles.equipped)
    ? localVehicles.equipped
    : null;

  const localCompanions = normalizeCompanionProgress(local.companions);
  const cloudCompanions = normalizeCompanionProgress(cloud.companions);
  const mergedCompanionOwned = preferCloudReset
    ? cloudCompanions.owned
    : Array.from(new Set<CompanionId>(['spark_drone', ...localCompanions.owned, ...cloudCompanions.owned]));
  const mergedCompanionEquipped: CompanionId = preferCloudMeta
    ? mergedCompanionOwned.includes(cloudCompanions.equipped)
      ? cloudCompanions.equipped
      : 'spark_drone'
    : mergedCompanionOwned.includes(localCompanions.equipped)
    ? localCompanions.equipped
    : 'spark_drone';
  const mergedCyberCycleId =
    typeof cloudCompanions.cyberFalconUnlockedCycleId === 'number' ||
    typeof localCompanions.cyberFalconUnlockedCycleId === 'number'
      ? Math.max(
          cloudCompanions.cyberFalconUnlockedCycleId ?? 0,
          localCompanions.cyberFalconUnlockedCycleId ?? 0
        ) || null
      : null;
  const mergedCyberClaimed = preferCloudReset
    ? Boolean(cloudCompanions.cyberFalconClaimedBadge)
    : Boolean(localCompanions.cyberFalconClaimedBadge || cloudCompanions.cyberFalconClaimedBadge);

  const localArenaMaps = normalizeArenaMapProgress(local.arenaMaps);
  const cloudArenaMaps = normalizeArenaMapProgress(cloud.arenaMaps);
  const mergedArenaMapOwned = preferCloudReset
    ? cloudArenaMaps.owned
    : Array.from(new Set<ArenaMapId>(['kiber_taktik', ...localArenaMaps.owned, ...cloudArenaMaps.owned]));
  const mergedArenaMapEquipped: ArenaMapId = preferCloudMeta
    ? mergedArenaMapOwned.includes(cloudArenaMaps.equipped)
      ? cloudArenaMaps.equipped
      : 'kiber_taktik'
    : mergedArenaMapOwned.includes(localArenaMaps.equipped)
    ? localArenaMaps.equipped
    : 'kiber_taktik';

  const localCarId =
    typeof local.carIdCount === 'number' && Number.isFinite(local.carIdCount) && local.carIdCount >= 0
      ? Math.floor(local.carIdCount)
      : 0;
  const cloudCarId =
    typeof cloud.carIdCount === 'number' && Number.isFinite(cloud.carIdCount) && cloud.carIdCount >= 0
      ? Math.floor(cloud.carIdCount)
      : 0;
  const resolvedCarIdCount =
    preferCloudReset || cloudAdminCarIdAt > localAdminCarIdAt
      ? cloudCarId
      : preferCloudMeta
      ? cloudCarId
      : Math.max(localCarId, cloudCarId);

  const localBentleyCycleId =
    typeof local.bentleyCaseCycleId === 'number' && Number.isFinite(local.bentleyCaseCycleId) && local.bentleyCaseCycleId >= 1
      ? Math.floor(local.bentleyCaseCycleId)
      : 1;
  const cloudBentleyCycleId =
    typeof cloud.bentleyCaseCycleId === 'number' && Number.isFinite(cloud.bentleyCaseCycleId) && cloud.bentleyCaseCycleId >= 1
      ? Math.floor(cloud.bentleyCaseCycleId)
      : 1;
  const localBentleySpins =
    typeof local.bentleyCaseSpins === 'number' && Number.isFinite(local.bentleyCaseSpins) && local.bentleyCaseSpins >= 0
      ? Math.floor(local.bentleyCaseSpins)
      : 0;
  const cloudBentleySpins =
    typeof cloud.bentleyCaseSpins === 'number' && Number.isFinite(cloud.bentleyCaseSpins) && cloud.bentleyCaseSpins >= 0
      ? Math.floor(cloud.bentleyCaseSpins)
      : 0;
  const resolvedBentleyCycleId = preferCloudReset
    ? cloudBentleyCycleId
    : Math.max(localBentleyCycleId, cloudBentleyCycleId);
  const resolvedBentleySpins = preferCloudReset
    ? cloudBentleySpins
    : cloudBentleyCycleId > localBentleyCycleId
    ? cloudBentleySpins
    : localBentleyCycleId > cloudBentleyCycleId
    ? localBentleySpins
    : Math.max(localBentleySpins, cloudBentleySpins);

  const mergedBonusPassClaimedCycles = preferCloudReset
    ? Array.isArray(cloud.bonusPassClaimedCycles)
      ? cloud.bonusPassClaimedCycles.filter((c): c is number => typeof c === 'number' && Number.isFinite(c))
      : []
    : Array.from(
        new Set<number>([
          ...(Array.isArray(local.bonusPassClaimedCycles) ? local.bonusPassClaimedCycles : []),
          ...(Array.isArray(cloud.bonusPassClaimedCycles) ? cloud.bonusPassClaimedCycles : []),
        ])
      );

  const localDaily = normalizeDailyRewards(local.dailyRewards);
  const cloudDaily = normalizeDailyRewards(cloud.dailyRewards);
  const mergedDailyRewards: DailyRewardsProgress = preferCloudReset
    ? cloudDaily
    : cloudDaily.lastClaimAt > localDaily.lastClaimAt
    ? cloudDaily
    : localDaily.lastClaimAt > cloudDaily.lastClaimAt
    ? localDaily
    : {
        streakDay: Math.max(localDaily.streakDay, cloudDaily.streakDay),
        lastClaimAt: localDaily.lastClaimAt,
      };

  const localRedeemed = normalizeRedeemedCodes(local.redeemedCodes);
  const cloudRedeemed = normalizeRedeemedCodes(cloud.redeemedCodes);
  const mergedRedeemedCodes: Record<string, number> = preferCloudReset
    ? cloudRedeemed
    : { ...cloudRedeemed, ...localRedeemed };

  const localZavCount =
    typeof local.zavoyevatelCount === 'number' && Number.isFinite(local.zavoyevatelCount) && local.zavoyevatelCount >= 0
      ? Math.floor(local.zavoyevatelCount)
      : 0;
  const cloudZavCount =
    typeof cloud.zavoyevatelCount === 'number' && Number.isFinite(cloud.zavoyevatelCount) && cloud.zavoyevatelCount >= 0
      ? Math.floor(cloud.zavoyevatelCount)
      : 0;
  const resolvedZavCount = preferCloudReset
    ? cloudZavCount
    : Math.max(localZavCount, cloudZavCount);
  const localZavCycleId =
    typeof local.zavoyevatelLastCycleId === 'number' && Number.isFinite(local.zavoyevatelLastCycleId)
      ? Math.floor(local.zavoyevatelLastCycleId)
      : 0;
  const cloudZavCycleId =
    typeof cloud.zavoyevatelLastCycleId === 'number' && Number.isFinite(cloud.zavoyevatelLastCycleId)
      ? Math.floor(cloud.zavoyevatelLastCycleId)
      : 0;
  const resolvedZavCycleId = preferCloudReset
    ? cloudZavCycleId
    : Math.max(localZavCycleId, cloudZavCycleId);

  return {
    playerId,
    shortId: playerId,
    nickname,
    welcomeBonusClaimed: Boolean(local.welcomeBonusClaimed || cloud.welcomeBonusClaimed),
    totalTon: resolvedTotalTon,
    uc: resolvedUc,
    bestWave: resolvedBestWave,
    bestScore: resolvedBestScore,
    realWins: resolvedRealWins,
    matchesPlayed: resolvedMatchesPlayed,
    ownedFighters: mergedOwned,
    equippedFighter,
    permanentUpgrades: mergedUpgrades,
    kopus: {
      owned: mergedKopusOwned,
      equipped: mergedKopusEquipped,
      levels: mergedKopusLevels,
    },
    vehicles: {
      owned: mergedVehicleOwned,
      equipped: mergedVehicleEquipped,
      levels: mergedVehicleLevels,
    },
    companions: {
      owned: mergedCompanionOwned,
      equipped: mergedCompanionEquipped,
      cyberFalconUnlockedCycleId: mergedCyberCycleId,
      cyberFalconClaimedBadge: mergedCyberClaimed,
    },
    arenaMaps: {
      owned: mergedArenaMapOwned,
      equipped: mergedArenaMapEquipped,
    },
    carIdCount: resolvedCarIdCount,
    bentleyCaseSpins: resolvedBentleySpins,
    bentleyCaseCycleId: resolvedBentleyCycleId,
    ...(mergedBonusPassClaimedCycles.length > 0
      ? { bonusPassClaimedCycles: mergedBonusPassClaimedCycles }
      : {}),
    ...(mergedClaimedRankTiers.length > 0 ? { claimedRankTiers: mergedClaimedRankTiers } : {}),
    dailyRewards: mergedDailyRewards,
    redeemedCodes: mergedRedeemedCodes,
    graphicsMode: preferCloudMeta && (cloud.graphicsMode === '2d' || cloud.graphicsMode === '3d')
      ? cloud.graphicsMode
      : local.graphicsMode,
    winterTheme:
      preferCloudMeta && typeof cloud.winterTheme === 'boolean'
        ? cloud.winterTheme
        : local.winterTheme,
    rankPoints: resolvedRankPoints,
    isZavoyevatel,
    zavoyevatelUntil,
    zavoyevatelGrantedByAdmin: Boolean(cloud.zavoyevatelGrantedByAdmin ?? local.zavoyevatelGrantedByAdmin),
    zavoyevatelCount: resolvedZavCount,
    zavoyevatelLastCycleId: resolvedZavCycleId,
    seasonNumber:
      typeof cloud.seasonNumber === 'number' && cloud.seasonNumber >= 1
        ? Math.max(local.seasonNumber ?? 1, cloud.seasonNumber)
        : local.seasonNumber ?? 1,
    eventNextAvailableAt: Math.max(local.eventNextAvailableAt, cloudCooldown),
    adminVisible,
    adminHiddenFromLeaderboard,
    adminEconomyUpdatedAt: Math.max(localAdminEconAt, cloudAdminEconAt),
    adminUcUpdatedAt: Math.max(localAdminUcAt, cloudAdminUcAt),
    adminCarIdUpdatedAt: Math.max(localAdminCarIdAt, cloudAdminCarIdAt),
    adminRankUpdatedAt: Math.max(localAdminRankAt, cloudAdminRankAt),
    adminResetAt: Math.max(localAdminResetAt, cloudAdminResetAt),
    updatedAt: Math.max(localUpdated, cloudUpdated),
  };
}

const LEGACY_DRAGON_STORAGE_KEYS = [
  'dragon',
  'dragonTier',
  'dragonUnlocked',
  'kung_fu_dragon',
  'kung-fu-dragon',
  'kiber_arena_dragon_v1',
] as const;

const LEGACY_COMPANION_STORAGE_KEYS = [
  'equippedCompanion',
  'companion',
  'activeCompanion',
  'kiber_arena_companion',
] as const;

export function normalizeCompanionId(rawId: unknown): CompanionId | null {
  if (typeof rawId !== 'string') return null;
  const trimmed = rawId.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed === 'spark-drone' || trimmed === 'spark_drone') return 'spark_drone';
  if (trimmed in COMPANION_CLASSES) return trimmed as CompanionId;
  return null;
}

export function migrateCompanionLocalStorage(
  storage?: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem' | 'removeItem'>>
): boolean {
  let changed = false;
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return false;

    for (const key of LEGACY_DRAGON_STORAGE_KEYS) {
      if (store.getItem(key) !== null) {
        if (typeof store.removeItem === 'function') {
          store.removeItem(key);
          changed = true;
        }
      }
    }

    for (const key of LEGACY_COMPANION_STORAGE_KEYS) {
      const val = store.getItem(key);
      if (val !== null) {
        let candidate: unknown = val;
        try {
          if (val.startsWith('"') || val.startsWith('{')) {
            candidate = JSON.parse(val);
          }
        } catch {
          // keep raw string
        }
        const normalized = normalizeCompanionId(candidate);
        const nextVal = normalized ?? 'spark_drone';
        if (candidate !== nextVal) {
          if (typeof store.setItem === 'function') {
            store.setItem(key, nextVal);
            changed = true;
          }
        }
      }
    }

    const rawUnlocked = store.getItem('unlockedCompanions');
    if (rawUnlocked !== null) {
      try {
        const arr = JSON.parse(rawUnlocked);
        if (Array.isArray(arr)) {
          const cleaned = Array.from(
            new Set<CompanionId>([
              'spark_drone',
              ...arr
                .map((item) => normalizeCompanionId(item))
                .filter((id): id is CompanionId => id !== null),
            ])
          );
          if (
            cleaned.length !== arr.length ||
            cleaned.some((id, idx) => arr[idx] !== id)
          ) {
            if (typeof store.setItem === 'function') {
              store.setItem('unlockedCompanions', JSON.stringify(cleaned));
              changed = true;
            }
          }
        }
      } catch {
        if (typeof store.setItem === 'function') {
          store.setItem('unlockedCompanions', JSON.stringify(['spark_drone']));
          changed = true;
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return changed;
}

export function loadSavedProgress(
  storage?: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem' | 'removeItem'>>
): SavedProgress {
  const fallback: SavedProgress = {
    playerId: '',
    nickname: '',
    welcomeBonusClaimed: false,
    totalTon: 0,
    uc: 0,
    bestWave: 0,
    bestScore: 0,
    realWins: 0,
    matchesPlayed: 0,
    ownedFighters: ['uchburchak'],
    equippedFighter: 'uchburchak',
    permanentUpgrades: { ...DEFAULT_PERMANENT_UPGRADES },
    kopus: {
      owned: [...DEFAULT_KOPUS_PROGRESS.owned],
      equipped: DEFAULT_KOPUS_PROGRESS.equipped,
      levels: { ...DEFAULT_KOPUS_PROGRESS.levels },
    },
    vehicles: {
      owned: [...DEFAULT_VEHICLE_PROGRESS.owned],
      equipped: DEFAULT_VEHICLE_PROGRESS.equipped,
      levels: { ...DEFAULT_VEHICLE_PROGRESS.levels },
    },
    companions: {
      owned: [...DEFAULT_COMPANION_PROGRESS.owned],
      equipped: DEFAULT_COMPANION_PROGRESS.equipped,
      cyberFalconUnlockedCycleId: null,
      cyberFalconClaimedBadge: false,
    },
    arenaMaps: {
      owned: [...DEFAULT_ARENA_MAP_PROGRESS.owned],
      equipped: DEFAULT_ARENA_MAP_PROGRESS.equipped,
    },
    carIdCount: 0,
    bentleyCaseSpins: 0,
    bentleyCaseCycleId: 1,
    dailyRewards: { ...DEFAULT_DAILY_REWARDS },
    redeemedCodes: {},
    graphicsMode: '2d',
    winterTheme: true,
    rankPoints: 0,
    isZavoyevatel: false,
    zavoyevatelUntil: null,
    zavoyevatelGrantedByAdmin: false,
    zavoyevatelCount: 0,
    zavoyevatelLastCycleId: 0,
    seasonNumber: 1,
    eventNextAvailableAt: 0,
    adminVisible: true,
    adminHiddenFromLeaderboard: false,
    adminEconomyUpdatedAt: 0,
    adminUcUpdatedAt: 0,
    adminCarIdUpdatedAt: 0,
    adminRankUpdatedAt: 0,
    adminResetAt: 0,
    updatedAt: 0,
  };
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return fallback;
    migrateCompanionLocalStorage(store);
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedProgress> & Record<string, unknown>;

    const rawOwned = Array.isArray(parsed.ownedFighters) ? parsed.ownedFighters : ['uchburchak'];
    const validOwned = Array.from(
      new Set<FighterClassId>([
        'uchburchak',
        ...rawOwned.filter((id): id is FighterClassId => id in FIGHTER_CLASSES),
      ])
    );

    const equipped =
      parsed.equippedFighter && validOwned.includes(parsed.equippedFighter)
        ? parsed.equippedFighter
        : 'uchburchak';

    const rawUpgrades = parsed.permanentUpgrades ?? {};
    const validUpgrades: Record<PermanentUpgradeId, number> = { ...DEFAULT_PERMANENT_UPGRADES };
    for (const def of PERMANENT_UPGRADES) {
      const val = (rawUpgrades as Record<string, unknown>)[def.id];
      if (typeof val === 'number' && val >= 0) {
        validUpgrades[def.id] = Math.min(def.maxLevel, Math.floor(val));
      }
    }

    const kopus = normalizeKopusProgress(parsed.kopus);
    const vehicles = normalizeVehicleProgress(parsed.vehicles);

    // Detect legacy dragon or unknown companion state inside stored progress
    const hasLegacyDragonFields =
      'dragon' in parsed ||
      'dragonTier' in parsed ||
      'dragonUnlocked' in parsed ||
      'equippedCompanion' in parsed ||
      'companion' in parsed ||
      'activeCompanion' in parsed ||
      'unlockedCompanions' in parsed;

    const rawCompObj =
      parsed.companions && typeof parsed.companions === 'object'
        ? (parsed.companions as Partial<CompanionProgress> & Record<string, unknown>)
        : null;
    const legacyTopEquipped =
      parsed.equippedCompanion ?? parsed.companion ?? parsed.activeCompanion;
    const legacyTopUnlocked = Array.isArray(parsed.unlockedCompanions)
      ? (parsed.unlockedCompanions as CompanionId[])
      : [];

    const combinedRawCompanions: Partial<CompanionProgress> | null = rawCompObj
      ? {
          ...rawCompObj,
          owned: [
            ...(Array.isArray(rawCompObj.owned) ? rawCompObj.owned : []),
            ...legacyTopUnlocked,
          ],
          equipped: (rawCompObj.equipped ?? legacyTopEquipped) as CompanionId | undefined,
        }
      : legacyTopEquipped !== undefined || legacyTopUnlocked.length > 0
      ? {
          owned: legacyTopUnlocked,
          equipped: legacyTopEquipped as CompanionId | undefined,
        }
      : null;

    const companions = normalizeCompanionProgress(combinedRawCompanions);
    const arenaMaps = normalizeArenaMapProgress(parsed.arenaMaps);

    const rawCompOwned = Array.isArray(rawCompObj?.owned) ? rawCompObj.owned : null;
    const hasDirtyCompanions =
      !rawCompObj ||
      !rawCompOwned ||
      !rawCompOwned.includes('spark_drone') ||
      rawCompOwned.some((id) => typeof id !== 'string' || !(id in COMPANION_CLASSES)) ||
      typeof rawCompObj.equipped !== 'string' ||
      !(rawCompObj.equipped in COMPANION_CLASSES) ||
      !companions.owned.includes(rawCompObj.equipped);

    const graphicsMode = parsed.graphicsMode === '3d' ? '3d' : '2d';
    const winterTheme = typeof parsed.winterTheme === 'boolean' ? parsed.winterTheme : true;
    const rankPoints =
      typeof parsed.rankPoints === 'number' && Number.isFinite(parsed.rankPoints) && parsed.rankPoints >= 0
        ? Math.floor(parsed.rankPoints)
        : 0;
    const eventNextAvailableAt =
      typeof parsed.eventNextAvailableAt === 'number' &&
      Number.isFinite(parsed.eventNextAvailableAt) &&
      parsed.eventNextAvailableAt >= 0
        ? Math.floor(parsed.eventNextAvailableAt)
        : 0;

    const normalizedLoadedId = normalizeShortId(parsed.playerId ?? parsed.shortId);
    const playerId = isValidShortPlayerId(normalizedLoadedId) ? normalizedLoadedId : '';
    const nickname = typeof parsed.nickname === 'string' ? sanitizeNickname(parsed.nickname) : '';
    const welcomeBonusClaimed =
      typeof parsed.welcomeBonusClaimed === 'boolean' ? parsed.welcomeBonusClaimed : false;
    const updatedAt =
      typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt) && parsed.updatedAt >= 0
        ? Math.floor(parsed.updatedAt)
        : 0;

    const claimedRankTiers = Array.isArray(parsed.claimedRankTiers)
      ? parsed.claimedRankTiers.filter((t): t is string => typeof t === 'string')
      : undefined;
    const bonusPassClaimedCycles = Array.isArray(parsed.bonusPassClaimedCycles)
      ? parsed.bonusPassClaimedCycles.filter((c): c is number => typeof c === 'number' && Number.isFinite(c))
      : undefined;

    const cleanedResult: SavedProgress = {
      playerId,
      nickname,
      welcomeBonusClaimed,
      totalTon: typeof parsed.totalTon === 'number' && parsed.totalTon >= 0 ? Math.floor(parsed.totalTon) : 0,
      uc: typeof parsed.uc === 'number' && parsed.uc >= 0 ? Math.floor(parsed.uc) : 0,
      bestWave: typeof parsed.bestWave === 'number' && parsed.bestWave >= 0 ? Math.floor(parsed.bestWave) : 0,
      bestScore:
        typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) && parsed.bestScore >= 0
          ? Math.floor(parsed.bestScore)
          : 0,
      realWins: typeof parsed.realWins === 'number' && parsed.realWins >= 0 ? Math.floor(parsed.realWins) : 0,
      matchesPlayed:
        typeof parsed.matchesPlayed === 'number' && Number.isFinite(parsed.matchesPlayed) && parsed.matchesPlayed >= 0
          ? Math.floor(parsed.matchesPlayed)
          : 0,
      ownedFighters: validOwned,
      equippedFighter: equipped,
      permanentUpgrades: validUpgrades,
      kopus,
      vehicles,
      companions,
      arenaMaps,
      carIdCount:
        typeof parsed.carIdCount === 'number' && Number.isFinite(parsed.carIdCount) && parsed.carIdCount >= 0
          ? Math.floor(parsed.carIdCount)
          : 0,
      bentleyCaseSpins:
        typeof parsed.bentleyCaseSpins === 'number' &&
        Number.isFinite(parsed.bentleyCaseSpins) &&
        parsed.bentleyCaseSpins >= 0
          ? Math.floor(parsed.bentleyCaseSpins)
          : 0,
      bentleyCaseCycleId:
        typeof parsed.bentleyCaseCycleId === 'number' &&
        Number.isFinite(parsed.bentleyCaseCycleId) &&
        parsed.bentleyCaseCycleId >= 1
          ? Math.floor(parsed.bentleyCaseCycleId)
          : 1,
      ...(bonusPassClaimedCycles && bonusPassClaimedCycles.length > 0
        ? { bonusPassClaimedCycles }
        : {}),
      ...(claimedRankTiers && claimedRankTiers.length > 0 ? { claimedRankTiers } : {}),
      dailyRewards: normalizeDailyRewards(parsed.dailyRewards),
      redeemedCodes: normalizeRedeemedCodes(parsed.redeemedCodes),
      graphicsMode,
      winterTheme,
      rankPoints,
      isZavoyevatel: Boolean(parsed.isZavoyevatel),
      zavoyevatelUntil:
        typeof parsed.zavoyevatelUntil === 'number' && Number.isFinite(parsed.zavoyevatelUntil)
          ? parsed.zavoyevatelUntil
          : null,
      zavoyevatelGrantedByAdmin: Boolean(parsed.zavoyevatelGrantedByAdmin),
      zavoyevatelCount:
        typeof parsed.zavoyevatelCount === 'number' && Number.isFinite(parsed.zavoyevatelCount) && parsed.zavoyevatelCount >= 0
          ? Math.floor(parsed.zavoyevatelCount)
          : 0,
      zavoyevatelLastCycleId:
        typeof parsed.zavoyevatelLastCycleId === 'number' &&
        Number.isFinite(parsed.zavoyevatelLastCycleId) &&
        parsed.zavoyevatelLastCycleId >= 0
          ? Math.floor(parsed.zavoyevatelLastCycleId)
          : 0,
      seasonNumber:
        typeof parsed.seasonNumber === 'number' && parsed.seasonNumber >= 1
          ? Math.floor(parsed.seasonNumber)
          : 1,
      eventNextAvailableAt,
      adminVisible: typeof parsed.adminVisible === 'boolean' ? parsed.adminVisible : true,
      adminHiddenFromLeaderboard: Boolean(parsed.adminHiddenFromLeaderboard),
      adminEconomyUpdatedAt:
        typeof parsed.adminEconomyUpdatedAt === 'number' && Number.isFinite(parsed.adminEconomyUpdatedAt)
          ? Math.floor(parsed.adminEconomyUpdatedAt)
          : 0,
      adminUcUpdatedAt:
        typeof parsed.adminUcUpdatedAt === 'number' && Number.isFinite(parsed.adminUcUpdatedAt)
          ? Math.floor(parsed.adminUcUpdatedAt)
          : 0,
      adminCarIdUpdatedAt:
        typeof parsed.adminCarIdUpdatedAt === 'number' && Number.isFinite(parsed.adminCarIdUpdatedAt)
          ? Math.floor(parsed.adminCarIdUpdatedAt)
          : 0,
      adminRankUpdatedAt:
        typeof parsed.adminRankUpdatedAt === 'number' && Number.isFinite(parsed.adminRankUpdatedAt)
          ? Math.floor(parsed.adminRankUpdatedAt)
          : 0,
      adminResetAt:
        typeof parsed.adminResetAt === 'number' && Number.isFinite(parsed.adminResetAt)
          ? Math.floor(parsed.adminResetAt)
          : 0,
      updatedAt,
    };

    if ((hasLegacyDragonFields || hasDirtyCompanions) && typeof store.setItem === 'function') {
      try {
        store.setItem(STORAGE_KEY, JSON.stringify(cleanedResult));
      } catch {
        // ignore storage quota errors
      }
    }

    return cleanedResult;
  } catch {
    return fallback;
  }
}

export function saveProgress(
  progress: SavedProgress,
  storage?: Pick<Storage, 'setItem'>
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return;
    store.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

const FAKE_BOT_PREFIX_RE = /^(local_|bot_|fake_|seed_|demo_|vip_|npc_|mock_|test_|playwright_)/i;
const REAL_AUTH_UID_RE = /^[A-Za-z0-9_-]{20,64}$/;
const KNOWN_FAKE_NAMES = new Set([
  'bot',
  'npc',
  'test_bot',
  'testbot',
  'testpro',
  'testuser',
  'owneradmin',
  'ownerwin',
  'sardortest',
  'jangchi-e552',
  'jangchi-hg93',
]);

export function isValidRealAuthUid(uid: unknown): uid is string {
  if (typeof uid !== 'string') return false;
  const trimmed = uid.trim();
  if (!REAL_AUTH_UID_RE.test(trimmed)) return false;
  if (FAKE_BOT_PREFIX_RE.test(trimmed)) return false;
  return true;
}

export function isFakeBotLeaderboardName(nickname: unknown): boolean {
  if (typeof nickname !== 'string') return false;
  const normalized = nickname.trim().toLowerCase();
  if (!normalized) return false;
  if (KNOWN_FAKE_NAMES.has(normalized)) return true;
  if (
    /^(bot|npc|fake|seed|mock|demo|autobot|test_?bot|test_?user|testpro|playwright)[-_#\s0-9]*$/i.test(
      normalized
    )
  ) {
    return true;
  }
  return false;
}

export function isAutomatedBotClient(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { webdriver?: boolean };
  if (nav.webdriver === true) return true;
  const ua = typeof nav.userAgent === 'string' ? nav.userAgent : '';
  return /HeadlessChrome|Playwright|Puppeteer|Selenium/i.test(ua);
}

export function isZeroActivityGhostEntry(
  entry: {
    nickname?: unknown;
    rankPoints?: unknown;
    totalTon?: unknown;
    bestWave?: unknown;
    realWins?: unknown;
  },
  isSelf = false
): boolean {
  if (isSelf) return false;
  const rp = typeof entry.rankPoints === 'number' && Number.isFinite(entry.rankPoints) ? entry.rankPoints : 0;
  const ton = typeof entry.totalTon === 'number' && Number.isFinite(entry.totalTon) ? entry.totalTon : 0;
  const wave = typeof entry.bestWave === 'number' && Number.isFinite(entry.bestWave) ? entry.bestWave : 0;
  const wins = typeof entry.realWins === 'number' && Number.isFinite(entry.realWins) ? entry.realWins : 0;
  if (rp > 0 || ton > 0 || wave > 0 || wins > 0) return false;
  const nick = typeof entry.nickname === 'string' ? entry.nickname.trim() : '';
  return !nick || /^(o[‘'’]yinchi|jangchi)[-_#\s]/i.test(nick);
}

export function isRealHumanLeaderboardEligible(progress: SavedProgress): boolean {
  if (isAutomatedBotClient()) return false;
  const cleanNick = sanitizeNickname(progress.nickname ?? '');
  if (cleanNick && isFakeBotLeaderboardName(cleanNick)) return false;
  const hasActivity =
    Math.max(0, Math.floor(progress.rankPoints ?? 0)) > 0 ||
    Math.max(0, Math.floor(progress.totalTon ?? 0)) > 0 ||
    Math.max(0, Math.floor(progress.bestWave ?? 0)) > 0 ||
    Math.max(0, Math.floor(progress.realWins ?? 0)) > 0;
  return Boolean(cleanNick) || hasActivity;
}

export function isBanActive(banVal: unknown, nowMs: number = Date.now()): boolean {
  if (banVal === true) return true;
  if (!banVal || typeof banVal !== 'object') return false;
  const rec = banVal as { banned?: unknown; banUntil?: unknown };
  if (rec.banned !== true) return false;
  if (typeof rec.banUntil === 'number' && Number.isFinite(rec.banUntil) && rec.banUntil > 0) {
    return nowMs < rec.banUntil;
  }
  return true;
}

export function formatBanRemaining(banUntil: number | null | undefined, nowMs: number = Date.now()): string {
  if (typeof banUntil !== 'number' || !Number.isFinite(banUntil) || banUntil <= 0) {
    return 'Umrbod';
  }
  const rem = Math.max(0, banUntil - nowMs);
  if (rem === 0) return 'Muddati tugagan';
  const totalMin = Math.ceil(rem / 60_000);
  if (totalMin < 60) return `${totalMin} daqiqa`;
  const totalHours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (totalHours < 24) {
    return mins > 0 ? `${totalHours} soat ${mins} daqiqa` : `${totalHours} soat`;
  }
  const days = Math.floor(totalHours / 24);
  const hrs = totalHours % 24;
  return hrs > 0 ? `${days} kun ${hrs} soat` : `${days} kun`;
}

export function isEntryBanned(
  uid: string,
  bannedMap: Record<string, unknown> | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!bannedMap || typeof bannedMap !== 'object') return false;
  return isBanActive(bannedMap[uid], nowMs);
}

export function filterRealLeaderboardEntries(
  rawMap: Record<string, Partial<LeaderboardEntry>> | null | undefined,
  bannedMap: Record<string, unknown> | null | undefined,
  currentUid: string,
  nowMs: number = Date.now(),
  _minActivityMs = 0
): LeaderboardEntry[] {
  const list: LeaderboardEntry[] = [];
  if (!rawMap || typeof rawMap !== 'object') return list;

  for (const [key, item] of Object.entries(rawMap)) {
    if (!item || typeof item !== 'object') continue;
    const uid = typeof item.uid === 'string' && item.uid.trim() ? item.uid.trim() : key.trim();
    if (!isValidRealAuthUid(uid)) continue;
    if (isEntryBanned(uid, bannedMap, nowMs)) continue;
    if (isFakeBotLeaderboardName(item.nickname)) continue;

    const rp =
      typeof item.rankPoints === 'number' && Number.isFinite(item.rankPoints)
        ? Math.max(0, Math.floor(item.rankPoints))
        : 0;
    const entryIsZav = Boolean(item.isZavoyevatel) || item.rankTier === GLOBAL_CHAMPION_TIER;
    const derivedRank = getRankForPoints(rp, entryIsZav);
    const updatedAt =
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : 0;
    const isSelf = uid === currentUid;
    const isOnline = isSelf || (updatedAt > 0 && nowMs - updatedAt <= 120_000);

    const fighterId: FighterClassId =
      item.equippedFighter && item.equippedFighter in FIGHTER_CLASSES
        ? item.equippedFighter
        : 'uchburchak';

    const normKopus = item.kopus
      ? normalizeKopusProgress(item.kopus)
      : normalizeKopusProgress(
          item.kopusId
            ? {
                owned: [item.kopusId],
                equipped: item.kopusId,
                levels: {
                  ...DEFAULT_KOPUS_PROGRESS.levels,
                  [item.kopusId]: item.kopusLevel ?? 1,
                },
              }
            : undefined
        );
    const kopusId = normKopus.equipped;
    const kopusLevel = normKopus.levels[kopusId] ?? 1;

    const rawEntryId = normalizeShortId(item.shortId ?? item.playerId);
    const entryPlayerId = isValidShortPlayerId(rawEntryId)
      ? rawEntryId
      : deriveShortPlayerId(uid);
    const entryIsAdmin = Boolean(item.isAdmin) || isAdminPlayerId(entryPlayerId);
    const entryAdminVisible = typeof item.adminVisible === 'boolean' ? item.adminVisible : true;
    const entryHiddenFromLb = Boolean(item.adminHiddenFromLeaderboard);

    if (entryIsAdmin && !entryAdminVisible && entryHiddenFromLb && !isSelf) {
      continue;
    }

    const cleanEntryTotalTon =
      typeof item.totalTon === 'number' && Number.isFinite(item.totalTon)
        ? Math.max(0, Math.floor(item.totalTon))
        : 0;
    const cleanEntryBestWave =
      typeof item.bestWave === 'number' && Number.isFinite(item.bestWave)
        ? Math.max(0, Math.floor(item.bestWave))
        : 0;
    const cleanEntryRealWins =
      typeof item.realWins === 'number' && Number.isFinite(item.realWins)
        ? Math.max(0, Math.floor(item.realWins))
        : 0;

    if (
      isZeroActivityGhostEntry(
        {
          nickname: item.nickname,
          rankPoints: rp,
          totalTon: cleanEntryTotalTon,
          bestWave: cleanEntryBestWave,
          realWins: cleanEntryRealWins,
        },
        isSelf
      )
    ) {
      continue;
    }

    const normVehicles = item.vehicles
      ? normalizeVehicleProgress(item.vehicles)
      : undefined;
    const eqVehicle: VehicleId | null =
      item.equippedVehicle && item.equippedVehicle in VEHICLE_CLASSES
        ? item.equippedVehicle
        : normVehicles?.equipped ?? null;
    const eqVehicleLvl =
      eqVehicle && typeof item.vehicleLevel === 'number' && Number.isFinite(item.vehicleLevel)
        ? Math.max(1, Math.min(4, Math.floor(item.vehicleLevel)))
        : eqVehicle
        ? Math.max(1, Math.min(4, normVehicles?.levels[eqVehicle] ?? 1))
        : 0;
    const normalizedItemEqCompanion = normalizeCompanionId(item.equippedCompanion);
    const normCompanions = item.companions
      ? normalizeCompanionProgress(item.companions)
      : normalizedItemEqCompanion
      ? normalizeCompanionProgress({
          owned: ['spark_drone', normalizedItemEqCompanion],
          equipped: normalizedItemEqCompanion,
        })
      : undefined;
    const eqCompanion: CompanionId =
      normalizedItemEqCompanion ?? normCompanions?.equipped ?? 'spark_drone';
    const cleanMatchesPlayed =
      typeof item.matchesPlayed === 'number' && Number.isFinite(item.matchesPlayed) && item.matchesPlayed >= 0
        ? Math.floor(item.matchesPlayed)
        : 0;

    list.push({
      uid,
      playerId: entryPlayerId,
      shortId: entryPlayerId,
      nickname: sanitizeNickname(item.nickname ?? '') || `O‘yinchi-${uid.slice(-4)}`,
      equippedFighter: fighterId,
      kopus: normKopus,
      kopusId,
      kopusLevel,
      ...(normVehicles ? { vehicles: normVehicles } : {}),
      equippedVehicle: eqVehicle,
      vehicleLevel: eqVehicleLvl,
      ...(normCompanions ? { companions: normCompanions } : {}),
      equippedCompanion: eqCompanion,
      winterTheme: typeof item.winterTheme === 'boolean' ? item.winterTheme : false,
      rankPoints: rp,
      rankName: entryIsZav ? derivedRank.shortName : derivedRank.subLabel,
      rankTier:
        typeof item.rankTier === 'number' && Number.isFinite(item.rankTier)
          ? Math.max(1, Math.min(10, Math.floor(item.rankTier)))
          : derivedRank.current.tier,
      isZavoyevatel: entryIsZav,
      zavoyevatelUntil:
        typeof item.zavoyevatelUntil === 'number' && Number.isFinite(item.zavoyevatelUntil)
          ? item.zavoyevatelUntil
          : null,
      zavoyevatelCount:
        typeof item.zavoyevatelCount === 'number' && Number.isFinite(item.zavoyevatelCount) && item.zavoyevatelCount >= 0
          ? Math.floor(item.zavoyevatelCount)
          : 0,
      totalTon: cleanEntryTotalTon,
      uc:
        typeof item.uc === 'number' && Number.isFinite(item.uc)
          ? Math.max(0, Math.floor(item.uc))
          : 0,
      carIdCount:
        typeof item.carIdCount === 'number' && Number.isFinite(item.carIdCount)
          ? Math.max(0, Math.floor(item.carIdCount))
          : 0,
      bestWave: cleanEntryBestWave,
      realWins: cleanEntryRealWins,
      matchesPlayed: cleanMatchesPlayed,
      isAdmin: entryIsAdmin,
      adminVisible: entryAdminVisible,
      adminHiddenFromLeaderboard: entryHiddenFromLb,
      updatedAt,
      isOnline,
    });
  }

  list.sort((a, b) => b.rankPoints - a.rankPoints || b.totalTon - a.totalTon || b.updatedAt - a.updatedAt);

  // Deduplicate by 4-digit shortId so duplicate/impersonator bot entries can never appear
  const seenShortIds = new Set<string>();
  const deduped: LeaderboardEntry[] = [];
  for (const entry of list) {
    const sid = normalizeShortId(entry.shortId ?? entry.playerId);
    if (isValidShortPlayerId(sid)) {
      if (seenShortIds.has(sid)) continue;
      seenShortIds.add(sid);
    }
    deduped.push(entry);
    if (deduped.length >= 15) break;
  }

  return deduped;
}

export function applySignedRpDelta(currentRp: number, delta: number): number {
  return Math.max(0, Math.floor(Math.max(0, currentRp) + delta));
}

export function computeHardcoreMatchRpDelta(params: {
  currentRp: number;
  won: boolean;
  baseGain?: number;
  baseLoss?: number;
}): number {
  const safeRp = Math.max(0, Math.floor(params.currentRp));
  if (safeRp >= HIGH_RANK_HARDCORE_MIN_RP) {
    if (params.won) {
      const raw = typeof params.baseGain === 'number' ? params.baseGain : 12;
      return Math.min(15, Math.max(8, Math.round(raw)));
    }
    const rawLoss = typeof params.baseLoss === 'number' ? Math.abs(params.baseLoss) : 35;
    return -Math.min(45, Math.max(25, Math.round(rawLoss)));
  }
  return params.won
    ? Math.max(0, Math.round(params.baseGain ?? 12))
    : Math.max(0, Math.round(params.baseLoss ?? 0));
}

export function computeDuelRewards(
  won: boolean,
  currentRp = 0
): { rewardTon: number; rewardRp: number } {
  const safeRp = Math.max(0, Math.floor(currentRp));
  if (safeRp >= HIGH_RANK_HARDCORE_MIN_RP) {
    return {
      rewardTon: won ? DUEL_WIN_TON : DUEL_LOSS_TON,
      rewardRp: won ? 12 : -35,
    };
  }
  return won
    ? { rewardTon: DUEL_WIN_TON, rewardRp: DUEL_WIN_RP }
    : { rewardTon: DUEL_LOSS_TON, rewardRp: DUEL_LOSS_RP };
}

export function normalizeShortId(id: unknown): string {
  return String(id ?? '')
    .replace(/[^0-9]/g, '')
    .trim();
}

export function isValidShortPlayerId(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!/^\d{4}$/.test(trimmed)) return false;
  const num = Number(trimmed);
  return num >= 1000 && num <= 9999;
}

export function deriveShortPlayerId(
  seed: string,
  avoidIds: ReadonlySet<string> = new Set(),
  reservedAdminId: string = ADMIN_PLAYER_ID
): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const base = Math.abs(hash) % 9000;
  for (let offset = 0; offset < 9000; offset++) {
    const candidate = String(1000 + ((base + offset) % 9000));
    if (candidate === reservedAdminId || (ADMIN_SHORT_IDS as readonly string[]).includes(candidate)) {
      continue;
    }
    if (!avoidIds.has(candidate)) return candidate;
  }
  return '1001';
}

export function isOwnerPlayerId(playerId: unknown): boolean {
  const clean = normalizeShortId(playerId);
  if (!isValidShortPlayerId(clean)) return false;
  return (
    clean === OWNER_PLAYER_ID ||
    clean === ADMIN_PLAYER_ID ||
    (ADMIN_SHORT_IDS as readonly string[]).includes(clean)
  );
}

export function isAdminPlayerId(
  playerId: unknown,
  adminsOrId?: Record<string, unknown> | ReadonlySet<string> | string | null
): boolean {
  const clean = normalizeShortId(playerId);
  if (!isValidShortPlayerId(clean)) return false;

  if (typeof adminsOrId === 'string') {
    return clean === normalizeShortId(adminsOrId);
  }
  if (isOwnerPlayerId(clean)) {
    return true;
  }
  if (adminsOrId instanceof Set) {
    return adminsOrId.has(clean);
  }
  if (adminsOrId && typeof adminsOrId === 'object') {
    const val = (adminsOrId as Record<string, unknown>)[clean];
    if (val === true) return true;
    if (val && typeof val === 'object' && (val as { active?: unknown }).active === true) {
      return true;
    }
  }
  return false;
}

export function getPlayerRoleLabel(
  playerId: unknown,
  isAdmin?: boolean,
  adminsMap?: Record<string, unknown> | null
): 'OWNER' | 'ADMIN' | null {
  if (isOwnerPlayerId(playerId)) return 'OWNER';
  if (Boolean(isAdmin) || isAdminPlayerId(playerId, adminsMap)) return 'ADMIN';
  return null;
}

export function extractAppointedAdminIds(
  adminsMap: Record<string, unknown> | null | undefined
): string[] {
  if (!adminsMap || typeof adminsMap !== 'object') return [];
  const ids: string[] = [];
  for (const [rawKey, val] of Object.entries(adminsMap)) {
    const clean = normalizeShortId(rawKey);
    if (!isValidShortPlayerId(clean) || isOwnerPlayerId(clean)) continue;
    const active =
      val === true ||
      (val !== null && typeof val === 'object' && (val as { active?: unknown }).active === true);
    if (active) {
      ids.push(clean);
    }
  }
  ids.sort((a, b) => Number(a) - Number(b));
  return ids;
}

export function validateOwnerAdminAssignment(params: {
  callerId: unknown;
  targetId: unknown;
  action: 'grant' | 'revoke';
}): { ok: boolean; cleanTargetId: string; error?: string } {
  if (!isOwnerPlayerId(params.callerId)) {
    return {
      ok: false,
      cleanTargetId: '',
      error: `Faqat OWNER (#${OWNER_PLAYER_ID}) admin tayinlashi yoki olib tashlashi mumkin.`,
    };
  }
  const cleanTargetId = normalizeShortId(params.targetId);
  if (!isValidShortPlayerId(cleanTargetId)) {
    return {
      ok: false,
      cleanTargetId: '',
      error: '4 xonali o‘yinchi ID raqamini (1000–9999) to‘g‘ri kiriting.',
    };
  }
  if (isOwnerPlayerId(cleanTargetId)) {
    return {
      ok: false,
      cleanTargetId,
      error:
        params.action === 'grant'
          ? `#${OWNER_PLAYER_ID} hisobi allaqachon asosiy OWNER hisoblanadi.`
          : `OWNER (#${OWNER_PLAYER_ID}) hisobidan admin huquqini olib bo‘lmaydi!`,
    };
  }
  return { ok: true, cleanTargetId };
}

export function isPublicAdminBadgeVisible(
  isAdmin: boolean | undefined,
  adminVisible: boolean | undefined
): boolean {
  return Boolean(isAdmin) && adminVisible !== false;
}

export function validateTonTransfer(params: {
  senderBalance: number;
  amount: number;
  recipientId: string;
  senderId: string;
  asAdminGrant?: boolean;
}): { ok: boolean; amount: number; error?: string } {
  const cleanRecipient = normalizeShortId(params.recipientId);
  const cleanSender = normalizeShortId(params.senderId);
  if (!isValidShortPlayerId(cleanRecipient)) {
    return {
      ok: false,
      amount: 0,
      error: 'Qabul qiluvchi 4 xonali ID raqamini (1000–9999) to‘g‘ri kiriting.',
    };
  }
  if (!params.asAdminGrant && cleanRecipient === cleanSender) {
    return {
      ok: false,
      amount: 0,
      error: 'O‘zingizning hisobingizga oddiy o‘tkazma yubora olmaysiz.',
    };
  }
  const safeAmount = Number.isFinite(params.amount) ? Math.floor(params.amount) : 0;
  if (safeAmount < MIN_TON_TRANSFER) {
    return {
      ok: false,
      amount: safeAmount,
      error: `Minimal o‘tkazma miqdori: ${MIN_TON_TRANSFER.toLocaleString('en-US')} TON.`,
    };
  }
  if (safeAmount > MAX_TON_TRANSFER) {
    return {
      ok: false,
      amount: safeAmount,
      error: `Maksimal o‘tkazma miqdori: ${MAX_TON_TRANSFER.toLocaleString('en-US')} TON.`,
    };
  }
  if (!params.asAdminGrant && params.senderBalance < safeAmount) {
    return {
      ok: false,
      amount: safeAmount,
      error: 'Hisobingizda yetarli TON mavjud emas.',
    };
  }
  return { ok: true, amount: safeAmount };
}

export function formatTransferNotificationMessage(
  kind: PlayerNotificationKind,
  amountTon: number,
  senderNickname: string,
  senderPlayerId: string,
  rankName?: string,
  cycleId?: number
): string {
  const fmtAmount = Math.max(0, Math.floor(amountTon)).toLocaleString('en-US');
  if (kind === 'admin_ton_grant') {
    return `Administrator tomonidan sizga +${fmtAmount} TON berildi!`;
  }
  if (kind === 'admin_ton_deduct') {
    return `Administrator tomonidan balansingizdan -${fmtAmount} TON yechildi.`;
  }
  if (kind === 'admin_uc_grant') {
    return `Administrator (#6603) tomonidan sizga +${fmtAmount} UC donat qilindi!`;
  }
  if (kind === 'admin_uc_deduct') {
    return `Administrator (#6603) tomonidan balansingizdan -${fmtAmount} UC yechildi.`;
  }
  if (kind === 'admin_car_id_grant') {
    return `Administrator (#6603) tomonidan sizga +${fmtAmount} ta CAR ID kuponi yuborildi!`;
  }
  if (kind === 'admin_car_id_deduct') {
    return `Administrator (#6603) tomonidan hisobingizdan -${fmtAmount} ta CAR ID kuponi yechildi.`;
  }
  if (kind === 'bonus_pass_freeze') {
    return rankName === 'frozen'
      ? 'BONUS PASS vaqti Administrator (#6603) tomonidan YAXLATILDI (to‘xtatildi).'
      : 'BONUS PASS vaqti Administrator (#6603) tomonidan ERITILDI (davom etmoqda).';
  }
  if (kind === 'bonus_pass_cycle') {
    const theme = getBonusPassThemeForCycle(cycleId ?? 1);
    return `Yangi BONUS PASS sikli (#${cycleId ?? 1}) boshlandi: ${theme.title}!`;
  }
  if (kind === 'admin_rank_set') {
    return `Administrator sizning unvoningizni ${rankName ?? ''} darajasiga o‘zgartirdi!`;
  }
  if (kind === 'admin_account_reset') {
    return 'Administrator tomonidan hisobingiz boshlang‘ich holatga (sbros) qaytarildi.';
  }
  if (kind === 'zavoyevatel_promoted') {
    return 'Tabriklaymiz! Sizga vaqtinchalik "ZAVOYEVATEL (GLOBAL CHEMPION)" unvoni va #FFE600 Oltin Izi berildi!';
  }
  if (kind === 'zavoyevatel_revoked') {
    return 'ZAVOYEVATEL muddati tugadi yoki TOP 5 ro‘yxati yangilandi.';
  }
  if (kind === 'season_reset') {
    return 'Yangi PUBG Sezoni boshlandi! Unvon RP yumshoq qayta hisoblandi.';
  }
  if (kind === 'snowy_gift_reward') {
    return `SNOWY GIFT (5,000,000 HP) mukofoti: hisobingizga +${fmtAmount} TON tushdi!`;
  }
  if (kind === 'owner_admin_granted') {
    return `OWNER (#${OWNER_PLAYER_ID}) sizni ADMIN qilib tayinladi! Endi ADMIN PANEL siz uchun ochiq.`;
  }
  if (kind === 'owner_admin_revoked') {
    return `OWNER (#${OWNER_PLAYER_ID}) sizdan ADMIN huquqini olib tashladi.`;
  }
  const safeNick = sanitizeNickname(senderNickname) || 'O‘yinchi';
  const safeId = isValidShortPlayerId(normalizeShortId(senderPlayerId))
    ? normalizeShortId(senderPlayerId)
    : '0000';
  return `Sizga ${safeNick} (#${safeId}) tomonidan +${fmtAmount} TON o'tkazildi!`;
}

export function computeNextRankOverrideRp(
  currentRp: number,
  targetTier?: number
): { rankPoints: number; rank: RankDef; isZavoyevatel: boolean } {
  if (typeof targetTier === 'number' && Number.isFinite(targetTier)) {
    const idx = Math.max(0, Math.min(RANK_TIERS.length - 1, Math.floor(targetTier) - 1));
    const chosen = RANK_TIERS[idx];
    if (chosen.tier === 10) {
      return {
        rankPoints: Math.max(ZAVOYEVATEL_MIN_RP, Math.floor(currentRp)),
        rank: chosen,
        isZavoyevatel: true,
      };
    }
    return { rankPoints: chosen.minRp, rank: chosen, isZavoyevatel: false };
  }
  const current = getRankForPoints(currentRp, false).current;
  const nextIdx = Math.min(8, current.tier);
  const nextRank = RANK_TIERS[nextIdx];
  return { rankPoints: nextRank.minRp, rank: nextRank, isZavoyevatel: false };
}

const VALID_WEAPON_KINDS = new Set<WeaponKind>([
  'dual_laser',
  'shotgun',
  'railgun',
  'chain_lightning',
  'homing_missiles',
  'cannon_aoe',
]);

export function filterActiveSnowyGiftPlayers(
  rawPlayers: Record<string, Partial<SnowyGiftRoomPlayerSync> | null> | null | undefined,
  selfUid: string,
  bannedMap: Record<string, unknown> | null | undefined,
  nowMs: number = Date.now(),
  maxStaleMs = 15_000,
  maxVisible = 24
): SnowyGiftRoomPlayerSync[] {
  if (!rawPlayers || typeof rawPlayers !== 'object') return [];
  const out: SnowyGiftRoomPlayerSync[] = [];

  for (const [key, item] of Object.entries(rawPlayers)) {
    if (!item || typeof item !== 'object') continue;
    const uid = typeof item.uid === 'string' && item.uid.trim() ? item.uid.trim() : key.trim();
    if (!uid || uid === selfUid) continue;
    if (!isValidRealAuthUid(uid)) continue;
    if (isEntryBanned(uid, bannedMap, nowMs)) continue;
    if (isFakeBotLeaderboardName(item.nickname)) continue;

    const updatedAt =
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : 0;
    if (updatedAt <= 0 || nowMs - updatedAt > maxStaleMs) continue;

    const fighterId: FighterClassId =
      item.equippedFighter && item.equippedFighter in FIGHTER_CLASSES
        ? item.equippedFighter
        : 'uchburchak';
    const kopusId: KopusId =
      item.kopusId && item.kopusId in KOPUS_CLASSES ? item.kopusId : 'standart_qalqon';
    const kopusDef = KOPUS_CLASSES[kopusId] ?? KOPUS_CLASSES.standart_qalqon;
    const kopusLevel =
      typeof item.kopusLevel === 'number' && Number.isFinite(item.kopusLevel)
        ? Math.max(1, Math.min(kopusDef.maxLevel, Math.floor(item.kopusLevel)))
        : 1;

    const rp =
      typeof item.rankPoints === 'number' && Number.isFinite(item.rankPoints)
        ? Math.max(0, Math.floor(item.rankPoints))
        : 0;
    const isZav = Boolean(item.isZavoyevatel) || item.rankTier === GLOBAL_CHAMPION_TIER;
    const derivedTier =
      typeof item.rankTier === 'number' && Number.isFinite(item.rankTier)
        ? Math.max(1, Math.min(10, Math.floor(item.rankTier)))
        : getRankForPoints(rp, isZav).current.tier;

    const cleanShort = normalizeShortId(item.shortId);
    const shortId = isValidShortPlayerId(cleanShort) ? cleanShort : deriveShortPlayerId(uid);

    const weaponKind: WeaponKind =
      item.weaponKind && VALID_WEAPON_KINDS.has(item.weaponKind)
        ? item.weaponKind
        : FIGHTER_CLASSES[fighterId].weaponKind;

    const eqVehicle: VehicleId | null =
      item.equippedVehicle && item.equippedVehicle in VEHICLE_CLASSES ? item.equippedVehicle : null;
    const eqVehicleLvl =
      eqVehicle && typeof item.vehicleLevel === 'number' && Number.isFinite(item.vehicleLevel)
        ? Math.max(1, Math.min(4, Math.floor(item.vehicleLevel)))
        : eqVehicle
        ? 1
        : 0;

    out.push({
      uid,
      shortId,
      nickname: sanitizeNickname(item.nickname ?? '') || `O‘yinchi-${shortId}`,
      x: typeof item.x === 'number' && Number.isFinite(item.x) ? item.x : 1100,
      y: typeof item.y === 'number' && Number.isFinite(item.y) ? item.y : 800,
      angle: typeof item.angle === 'number' && Number.isFinite(item.angle) ? item.angle : 0,
      hullAngle:
        typeof item.hullAngle === 'number' && Number.isFinite(item.hullAngle)
          ? item.hullAngle
          : typeof item.angle === 'number' && Number.isFinite(item.angle)
          ? item.angle
          : 0,
      equippedFighter: fighterId,
      equippedVehicle: eqVehicle,
      vehicleLevel: eqVehicleLvl,
      kopusId,
      kopusLevel,
      winterTheme: Boolean(item.winterTheme),
      hp: typeof item.hp === 'number' && Number.isFinite(item.hp) ? Math.max(0, Math.round(item.hp)) : 100,
      maxHp:
        typeof item.maxHp === 'number' && Number.isFinite(item.maxHp)
          ? Math.max(1, Math.round(item.maxHp))
          : 100,
      shield:
        typeof item.shield === 'number' && Number.isFinite(item.shield)
          ? Math.max(0, Math.round(item.shield))
          : 0,
      maxShield:
        typeof item.maxShield === 'number' && Number.isFinite(item.maxShield)
          ? Math.max(0, Math.round(item.maxShield))
          : 50,
      rankPoints: rp,
      rankTier: derivedTier,
      isZavoyevatel: isZav,
      isAdmin: Boolean(item.isAdmin) || isAdminPlayerId(shortId),
      adminVisible: typeof item.adminVisible === 'boolean' ? item.adminVisible : true,
      shootSeq:
        typeof item.shootSeq === 'number' && Number.isFinite(item.shootSeq)
          ? Math.max(0, Math.floor(item.shootSeq))
          : 0,
      shootAngle:
        typeof item.shootAngle === 'number' && Number.isFinite(item.shootAngle)
          ? item.shootAngle
          : 0,
      weaponKind,
      updatedAt,
    });
  }

  out.sort((a, b) => a.uid.localeCompare(b.uid));
  return out.slice(0, maxVisible);
}

// -------------------- KUNLIK SOVG'ALAR (DAILY REWARDS) & PROMO CODES --------------------

export function normalizeDailyRewards(raw?: Partial<DailyRewardsProgress> | null): DailyRewardsProgress {
  const rawDay =
    typeof raw?.streakDay === 'number' && Number.isFinite(raw.streakDay)
      ? Math.floor(raw.streakDay)
      : DEFAULT_DAILY_REWARDS.streakDay;
  const streakDay = Math.max(1, Math.min(7, rawDay));
  const lastClaimAt =
    typeof raw?.lastClaimAt === 'number' && Number.isFinite(raw.lastClaimAt) && raw.lastClaimAt > 0
      ? Math.floor(raw.lastClaimAt)
      : 0;
  return { streakDay, lastClaimAt };
}

export function getDailyRewardStatus(
  raw?: Partial<DailyRewardsProgress> | null,
  nowMs: number = Date.now()
): {
  streakDay: number;
  lastClaimAt: number;
  canClaim: boolean;
  remainingMs: number;
  currentStep: DailyRewardStepDef;
} {
  const norm = normalizeDailyRewards(raw);
  const elapsed = norm.lastClaimAt > 0 ? Math.max(0, nowMs - norm.lastClaimAt) : DAILY_REWARD_COOLDOWN_MS;
  const remainingMs = norm.lastClaimAt > 0 ? Math.max(0, DAILY_REWARD_COOLDOWN_MS - elapsed) : 0;
  const canClaim = norm.lastClaimAt === 0 || remainingMs === 0;
  const currentStep =
    DAILY_REWARD_SCHEDULE.find((s) => s.day === norm.streakDay) ?? DAILY_REWARD_SCHEDULE[0];
  return {
    streakDay: norm.streakDay,
    lastClaimAt: norm.lastClaimAt,
    canClaim,
    remainingMs,
    currentStep,
  };
}

export function claimDailyRewardProgress(
  progress: SavedProgress,
  nowMs: number = Date.now()
): {
  ok: boolean;
  progress: SavedProgress;
  claimedStep: DailyRewardStepDef;
  nextStreakDay: number;
  error?: string;
} {
  const status = getDailyRewardStatus(progress.dailyRewards, nowMs);
  if (!status.canClaim) {
    return {
      ok: false,
      progress,
      claimedStep: status.currentStep,
      nextStreakDay: status.streakDay,
      error: `Keyingi kunlik sovg‘agacha ${formatCooldownHms(status.remainingMs)} qoldi.`,
    };
  }
  const step = status.currentStep;
  const nextStreakDay = (status.streakDay % 7) + 1;
  const curTon = Math.max(0, Math.floor(progress.totalTon ?? 0));
  const curUc = Math.max(0, Math.floor(progress.uc ?? 0));
  const nextTon = step.currency === 'TON' ? curTon + step.amount : curTon;
  const nextUc = step.currency === 'UC' ? curUc + step.amount : curUc;
  return {
    ok: true,
    claimedStep: step,
    nextStreakDay,
    progress: {
      ...progress,
      totalTon: nextTon,
      uc: nextUc,
      dailyRewards: {
        streakDay: nextStreakDay,
        lastClaimAt: nowMs,
      },
      updatedAt: nowMs,
    },
  };
}

export function normalizePromoCodeString(raw: unknown): string {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

export function normalizeRedeemedCodes(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const code = normalizePromoCodeString(k);
    if (!code) continue;
    const ts = typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 1;
    out[code] = ts;
  }
  return out;
}

export function validatePromoCodeForBuild(params: {
  code: string;
  rewardTon: number;
  rewardUc: number;
  rewardKopusId: KopusId | null;
  rewardVehicleBonus: PromoVehicleBonusId | null;
  maxUses: number;
  unlimitedUses?: boolean;
}): { ok: boolean; cleanCode: string; error?: string } {
  const cleanCode = normalizePromoCodeString(params.code);
  if (cleanCode.length < 3) {
    return { ok: false, cleanCode, error: 'Promo kod kamida 3 ta harf/raqamdan iborat bo‘lishi kerak.' };
  }
  const ton = Math.max(0, Math.floor(params.rewardTon || 0));
  const uc = Math.max(0, Math.floor(params.rewardUc || 0));
  if (ton <= 0 && uc <= 0 && !params.rewardKopusId && !params.rewardVehicleBonus) {
    return {
      ok: false,
      cleanCode,
      error: 'Kamida bitta mukofot (TON, UC, Kopus yoki Giperkar/Bonus Pass) tanlang.',
    };
  }
  if (!params.unlimitedUses) {
    const maxUses = Math.floor(params.maxUses || 0);
    if (maxUses < 1 || maxUses > 1_000_000) {
      return { ok: false, cleanCode, error: 'Foydalanish limiti 1 dan 1,000,000 gacha bo‘lishi kerak.' };
    }
  }
  return { ok: true, cleanCode };
}

export function applyPromoCodeRewardsToProgress(params: {
  promo: PromoCodeDef;
  progress: SavedProgress;
  uid: string;
  activeCycleId?: number;
  nowMs?: number;
}): {
  ok: boolean;
  progress: SavedProgress;
  rewardTon: number;
  rewardUc: number;
  grantedKopusName: string | null;
  grantedVehicleLabel: string | null;
  error?: string;
} {
  const nowMs = params.nowMs ?? Date.now();
  const promo = params.promo;
  const code = normalizePromoCodeString(promo.code);
  if (!code) {
    return {
      ok: false,
      progress: params.progress,
      rewardTon: 0,
      rewardUc: 0,
      grantedKopusName: null,
      grantedVehicleLabel: null,
      error: 'Promo kod topilmadi.',
    };
  }
  if (!promo.active) {
    return {
      ok: false,
      progress: params.progress,
      rewardTon: 0,
      rewardUc: 0,
      grantedKopusName: null,
      grantedVehicleLabel: null,
      error: 'Bu promo kod hozircha pauza qilingan (faol emas).',
    };
  }
  if (typeof promo.expiresAt === 'number' && promo.expiresAt > 0 && nowMs >= promo.expiresAt) {
    return {
      ok: false,
      progress: params.progress,
      rewardTon: 0,
      rewardUc: 0,
      grantedKopusName: null,
      grantedVehicleLabel: null,
      error: 'Bu promo kodning amal qilish muddati tugagan.',
    };
  }
  if (!promo.unlimitedUses && promo.usedCount >= promo.maxUses) {
    return {
      ok: false,
      progress: params.progress,
      rewardTon: 0,
      rewardUc: 0,
      grantedKopusName: null,
      grantedVehicleLabel: null,
      error: 'Bu promo kodning maksimal foydalanish limiti tugagan.',
    };
  }
  const redeemed = normalizeRedeemedCodes(params.progress.redeemedCodes);
  if (redeemed[code] || (promo.redeemedBy && promo.redeemedBy[params.uid])) {
    return {
      ok: false,
      progress: params.progress,
      rewardTon: 0,
      rewardUc: 0,
      grantedKopusName: null,
      grantedVehicleLabel: null,
      error: 'Siz bu promo koddan allaqachon foydalangansiz.',
    };
  }

  let rewardTon = Math.max(0, Math.floor(promo.rewardTon ?? 0));
  const rewardUc = Math.max(0, Math.floor(promo.rewardUc ?? 0));

  let nextKopus = normalizeKopusProgress(params.progress.kopus);
  let grantedKopusName: string | null = null;
  if (promo.rewardKopusId && promo.rewardKopusId in KOPUS_CLASSES) {
    const kDef = KOPUS_CLASSES[promo.rewardKopusId];
    const alreadyOwned = nextKopus.owned.includes(promo.rewardKopusId);
    const curLvl = nextKopus.levels[promo.rewardKopusId] ?? 1;
    const nextLvl = alreadyOwned ? Math.min(kDef.maxLevel, curLvl + 1) : curLvl;
    nextKopus = {
      owned: alreadyOwned ? nextKopus.owned : [...nextKopus.owned, promo.rewardKopusId],
      equipped: promo.rewardKopusId,
      levels: {
        ...nextKopus.levels,
        [promo.rewardKopusId]: nextLvl,
      },
    };
    grantedKopusName = alreadyOwned && nextLvl > curLvl ? `${kDef.name} (Lv.${nextLvl})` : kDef.name;
  }

  let nextVehicles = normalizeVehicleProgress(params.progress.vehicles);
  let nextClaimedCycles = Array.isArray(params.progress.bonusPassClaimedCycles)
    ? [...params.progress.bonusPassClaimedCycles]
    : [];
  let grantedVehicleLabel: string | null = null;
  const activeCycleId = Math.max(1, Math.floor(params.activeCycleId ?? 1));

  if (promo.rewardVehicleBonus === 'bonus_pass_unlock') {
    const theme = getBonusPassThemeForCycle(activeCycleId);
    const ownedSet = new Set<VehicleId>(nextVehicles.owned);
    const nextLevels = { ...nextVehicles.levels };
    for (const vid of theme.activeVehicleIds) {
      if (ownedSet.has(vid)) {
        nextLevels[vid] = Math.min(VEHICLE_CLASSES[vid].maxLevel, (nextLevels[vid] ?? 1) + 1);
      } else {
        ownedSet.add(vid);
      }
    }
    nextVehicles = {
      owned: Array.from(ownedSet),
      equipped: theme.featuredVehicleId,
      levels: nextLevels,
    };
    if (!nextClaimedCycles.includes(activeCycleId)) {
      nextClaimedCycles.push(activeCycleId);
      rewardTon += theme.milestoneBonusTon;
    }
    grantedVehicleLabel = `Bonus Pass #${activeCycleId} (${VEHICLE_CLASSES[theme.featuredVehicleId].name})`;
  } else if (promo.rewardVehicleBonus && promo.rewardVehicleBonus in VEHICLE_CLASSES) {
    const vid = promo.rewardVehicleBonus;
    const vDef = VEHICLE_CLASSES[vid];
    const alreadyOwned = nextVehicles.owned.includes(vid);
    const curLvl = nextVehicles.levels[vid] ?? 1;
    const nextLvl = alreadyOwned ? Math.min(vDef.maxLevel, curLvl + 1) : curLvl;
    nextVehicles = {
      owned: alreadyOwned ? nextVehicles.owned : [...nextVehicles.owned, vid],
      equipped: vid,
      levels: {
        ...nextVehicles.levels,
        [vid]: nextLvl,
      },
    };
    grantedVehicleLabel = alreadyOwned && nextLvl > curLvl ? `${vDef.name} (${nextLvl}★)` : vDef.name;
  }

  return {
    ok: true,
    rewardTon,
    rewardUc,
    grantedKopusName,
    grantedVehicleLabel,
    progress: {
      ...params.progress,
      totalTon: Math.max(0, Math.floor(params.progress.totalTon ?? 0)) + rewardTon,
      uc: Math.max(0, Math.floor(params.progress.uc ?? 0)) + rewardUc,
      kopus: nextKopus,
      vehicles: nextVehicles,
      bonusPassClaimedCycles: nextClaimedCycles,
      redeemedCodes: {
        ...redeemed,
        [code]: nowMs,
      },
      updatedAt: nowMs,
    },
  };
}

// ---------- HIGH-REFRESH-RATE (UP TO 144+ FPS) DELTA-TIME MATH HELPERS ----------

export function clampFrameDeltaTime(rawDtSec: number): number {
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) {
    return 1 / 60;
  }
  return Math.min(Math.max(rawDtSec, 0.0004), 0.05);
}

export function normalizeAngleDelta(diff: number): number {
  let d = (diff + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
}

export function dampExp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function dampAngleExp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return current;
  const delta = normalizeAngleDelta(target - current);
  return current + delta * (1 - Math.exp(-lambda * dt));
}

export function decayPerFrame60(value: number, rateAt60Fps: number, dt: number): number {
  if (dt <= 0) return value;
  return value * Math.pow(rateAt60Fps, dt * 60);
}

export function computeClampedRemoteVelocity(
  prevTargetX: number,
  prevTargetY: number,
  nextTargetX: number,
  nextTargetY: number,
  elapsedSec: number,
  prevVx: number,
  prevVy: number,
  maxSpeed = 950
): { vx: number; vy: number; snapped: boolean } {
  const dx = nextTargetX - prevTargetX;
  const dy = nextTargetY - prevTargetY;
  const dist = Math.hypot(dx, dy);
  if (dist > 280) {
    return { vx: 0, vy: 0, snapped: true };
  }
  const safeDt = Math.max(0.02, Math.min(0.4, elapsedSec));
  let instVx = dx / safeDt;
  let instVy = dy / safeDt;
  const spd = Math.hypot(instVx, instVy);
  if (spd > maxSpeed) {
    const scale = maxSpeed / spd;
    instVx *= scale;
    instVy *= scale;
  }
  // Smooth noisy network jitter in estimated velocity
  return {
    vx: prevVx * 0.35 + instVx * 0.65,
    vy: prevVy * 0.35 + instVy * 0.65,
    snapped: false,
  };
}

// ---------- BENTLEY KAYS & SUPER CAR PURE RULES ----------

export function getEffectiveBentleySpins(
  progress: Pick<SavedProgress, 'bentleyCaseSpins' | 'bentleyCaseCycleId'>,
  activeCycleId = 1
): number {
  const progCycle =
    typeof progress.bentleyCaseCycleId === 'number' && Number.isFinite(progress.bentleyCaseCycleId)
      ? Math.max(1, Math.floor(progress.bentleyCaseCycleId))
      : 1;
  const safeCycle = Math.max(1, Math.floor(activeCycleId || 1));
  if (progCycle !== safeCycle) {
    return 0;
  }
  return typeof progress.bentleyCaseSpins === 'number' &&
    Number.isFinite(progress.bentleyCaseSpins) &&
    progress.bentleyCaseSpins >= 0
    ? Math.floor(progress.bentleyCaseSpins)
    : 0;
}

export function getBentleyCaseSpinCostUc(spinsCompleted: number): number {
  const spins = Math.max(0, Math.floor(spinsCompleted || 0));
  if (spins <= 1) return BENTLEY_CASE_BASE_UC;
  return BENTLEY_CASE_BASE_UC * spins;
}

export function computeBentleyCaseState(
  meta?: Partial<BentleyCaseMeta> | null,
  nowMs: number = Date.now()
): {
  cycleId: number;
  startedAt: number;
  endsAt: number;
  frozen: boolean;
  frozenRemainingMs: number;
  remainingMs: number;
  expired: boolean;
  archived: boolean;
  archivedReason: string | null;
  canSpin: boolean;
} {
  const cycleId =
    typeof meta?.cycleId === 'number' && Number.isFinite(meta.cycleId) && meta.cycleId >= 1
      ? Math.floor(meta.cycleId)
      : 1;
  const startedAt =
    typeof meta?.startedAt === 'number' && Number.isFinite(meta.startedAt) && meta.startedAt > 0
      ? Math.floor(meta.startedAt)
      : nowMs;
  const endsAt =
    typeof meta?.endsAt === 'number' && Number.isFinite(meta.endsAt) && meta.endsAt > 0
      ? Math.floor(meta.endsAt)
      : startedAt + BENTLEY_CASE_DURATION_MS;
  const frozen = Boolean(meta?.frozen);
  const rawFrozenRem =
    typeof meta?.frozenRemainingMs === 'number' && Number.isFinite(meta.frozenRemainingMs)
      ? Math.max(0, Math.floor(meta.frozenRemainingMs))
      : 0;
  const updatedAt =
    typeof meta?.updatedAt === 'number' && Number.isFinite(meta.updatedAt) && meta.updatedAt > 0
      ? Math.floor(meta.updatedAt)
      : nowMs;

  const frozenRemainingMs = frozen
    ? rawFrozenRem > 0
      ? rawFrozenRem
      : Math.max(0, endsAt - updatedAt)
    : 0;
  const remainingMs = frozen ? frozenRemainingMs : Math.max(0, endsAt - nowMs);
  const expired = !frozen && nowMs >= endsAt;
  const archived = Boolean(meta?.archived) || expired;
  const archivedReason = archived
    ? meta?.archivedReason?.trim() ||
      (expired
        ? 'Bentley Kaysning 15 kunlik muddati tugadi.'
        : 'Bentley Kays administrator tomonidan vaqtincha yopildi.')
    : null;
  const canSpin = !frozen && !archived;

  return {
    cycleId,
    startedAt,
    endsAt,
    frozen,
    frozenRemainingMs,
    remainingMs,
    expired,
    archived,
    archivedReason,
    canSpin,
  };
}

export function formatBentleyCountdown(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  if (safeMs <= 0) return '00k 00s 00d';
  const totalSec = Math.floor(safeMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days} kun ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

export function rollBentleyCaseItem(rng: () => number = Math.random): BentleyCaseItemDef {
  const totalWeight = BENTLEY_CASE_ITEMS.reduce((acc, item) => acc + item.chance, 0);
  let r = Math.max(0, Math.min(0.999999999, rng())) * totalWeight;
  for (const item of BENTLEY_CASE_ITEMS) {
    if (r < item.chance) return item;
    r -= item.chance;
  }
  return BENTLEY_CASE_ITEMS[BENTLEY_CASE_ITEMS.length - 1];
}

export function applyBentleyCaseSpinResult(
  progress: SavedProgress,
  item: BentleyCaseItemDef,
  cycleId = 1,
  nowMs: number = Date.now()
): {
  ok: boolean;
  progress: SavedProgress;
  costUc: number;
  spinsBefore: number;
  spinsAfter: number;
  wonTon: number;
  wonCarId: number;
  unlockedVehicleId: VehicleId | null;
  duplicateConverted: boolean;
  summaryText: string;
  error?: string;
} {
  const safeCycle = Math.max(1, Math.floor(cycleId || 1));
  const spinsBefore = getEffectiveBentleySpins(progress, safeCycle);
  const costUc = getBentleyCaseSpinCostUc(spinsBefore);
  const currentUc = Math.max(0, Math.floor(progress.uc ?? 0));

  if (currentUc < costUc) {
    return {
      ok: false,
      progress,
      costUc,
      spinsBefore,
      spinsAfter: spinsBefore,
      wonTon: 0,
      wonCarId: 0,
      unlockedVehicleId: null,
      duplicateConverted: false,
      summaryText: '',
      error: `Yetarli UC yo‘q (${costUc} UC kerak). UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI.`,
    };
  }

  const spinsAfter = spinsBefore + 1;
  const nextUc = currentUc - costUc;
  const vehicles = normalizeVehicleProgress(progress.vehicles);
  let nextOwned = [...vehicles.owned];
  let nextEquipped = vehicles.equipped;
  let wonTon = 0;
  let wonCarId = 0;
  let unlockedVehicleId: VehicleId | null = null;
  let duplicateConverted = false;
  let summaryText = '';

  if (item.dropType === 'vehicle' && item.vehicleId) {
    const vid = item.vehicleId;
    if (nextOwned.includes(vid)) {
      duplicateConverted = true;
      wonTon = item.duplicateTonCompensation ?? 500_000;
      summaryText = `${item.name} sizda bor — +${wonTon.toLocaleString('en-US')} TON kompensatsiya berildi!`;
    } else {
      nextOwned = [...nextOwned, vid];
      nextEquipped = vid;
      unlockedVehicleId = vid;
      summaryText = `AFSONAVIY YUTUQ! ${item.name} garajingizga qo‘shildi va tanlandi!`;
    }
  } else if (item.dropType === 'car_id') {
    wonCarId = 1;
    summaryText = `CAR ID Kuponi (+1) olindi! SUPER CAR do‘konida Bentley ochishingiz mumkin.`;
  } else {
    wonTon = Math.max(0, Math.floor(item.tonAmount ?? 0));
    summaryText = `${item.name}: +${wonTon.toLocaleString('en-US')} TON balansingizga qo‘shildi!`;
  }

  return {
    ok: true,
    progress: {
      ...progress,
      uc: nextUc,
      totalTon: Math.max(0, Math.floor(progress.totalTon + wonTon)),
      carIdCount: Math.max(0, Math.floor((progress.carIdCount ?? 0) + wonCarId)),
      bentleyCaseSpins: spinsAfter,
      bentleyCaseCycleId: safeCycle,
      vehicles: {
        ...vehicles,
        owned: nextOwned,
        equipped: nextEquipped,
      },
      updatedAt: nowMs,
    },
    costUc,
    spinsBefore,
    spinsAfter,
    wonTon,
    wonCarId,
    unlockedVehicleId,
    duplicateConverted,
    summaryText,
  };
}

export function formatSupercarTonLabel(costTon: number): string {
  const safeCost = Math.max(0, Math.floor(costTon));
  if (safeCost >= 1_000_000_000 && safeCost % 1_000_000_000 === 0) {
    return `${safeCost / 1_000_000_000} MLRD TON`;
  }
  return `${safeCost.toLocaleString('en-US')} TON`;
}

export function purchaseOrExchangeSupercar(
  vehicleId: VehicleId,
  method: 'uc' | 'ton' | 'car_id' | 'equip',
  progress: SavedProgress,
  nowMs: number = Date.now()
): {
  ok: boolean;
  progress: SavedProgress;
  method: 'uc' | 'ton' | 'car_id' | 'equip';
  costAmount: number;
  error?: string;
} {
  const def = VEHICLE_CLASSES[vehicleId];
  if (!def || def.category !== 'supercar') {
    return {
      ok: false,
      progress,
      method,
      costAmount: 0,
      error: 'SUPER CAR topilmadi.',
    };
  }

  const vehicles = normalizeVehicleProgress(progress.vehicles);
  if (vehicles.owned.includes(vehicleId)) {
    return {
      ok: true,
      progress: {
        ...progress,
        vehicles: {
          ...vehicles,
          equipped: vehicleId,
        },
        updatedAt: nowMs,
      },
      method: 'equip',
      costAmount: 0,
    };
  }

  if (method === 'equip') {
    return {
      ok: false,
      progress,
      method,
      costAmount: 0,
      error: 'Avval bu SUPER CAR ni oching.',
    };
  }

  if (method === 'car_id') {
    const needCarId = Math.max(1, Math.floor(def.unlockCostCarId ?? 1));
    const haveCarId = Math.max(0, Math.floor(progress.carIdCount ?? 0));
    if (haveCarId < needCarId) {
      return {
        ok: false,
        progress,
        method,
        costAmount: needCarId,
        error: `CAR ID kuponi yetarli emas (${needCarId}× CAR ID kerak). BENTLEY KAYS orqali yuting!`,
      };
    }
    return {
      ok: true,
      progress: {
        ...progress,
        carIdCount: haveCarId - needCarId,
        vehicles: {
          ...vehicles,
          owned: [...vehicles.owned, vehicleId],
          equipped: vehicleId,
        },
        updatedAt: nowMs,
      },
      method,
      costAmount: needCarId,
    };
  }

  if (method === 'ton') {
    const needTon = Math.max(1, Math.floor(def.unlockCostTon ?? 1_000_000_000));
    const haveTon = Math.max(0, Math.floor(progress.totalTon));
    if (haveTon < needTon) {
      return {
        ok: false,
        progress,
        method,
        costAmount: needTon,
        error: `Yetarli TON yo‘q (${formatSupercarTonLabel(needTon)} kerak).`,
      };
    }
    return {
      ok: true,
      progress: {
        ...progress,
        totalTon: haveTon - needTon,
        vehicles: {
          ...vehicles,
          owned: [...vehicles.owned, vehicleId],
          equipped: vehicleId,
        },
        updatedAt: nowMs,
      },
      method,
      costAmount: needTon,
    };
  }

  // UC purchase
  const needUc = Math.max(1, Math.floor(def.unlockCostUc));
  const haveUc = Math.max(0, Math.floor(progress.uc ?? 0));
  if (haveUc < needUc) {
    return {
      ok: false,
      progress,
      method,
      costAmount: needUc,
      error: `Yetarli UC yo‘q (${needUc.toLocaleString('en-US')} UC kerak). UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI.`,
    };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      uc: haveUc - needUc,
      vehicles: {
        ...vehicles,
        owned: [...vehicles.owned, vehicleId],
        equipped: vehicleId,
      },
      updatedAt: nowMs,
    },
    method,
    costAmount: needUc,
  };
}

// ---------- 3D VEHICLE WHEEL SPIN KINEMATICS & LVL 3 FLICKERING CYBER TRAIL ----------
export interface WheelKinematicsStepInput {
  vx: number;
  vy: number;
  hullAngle: number;
  prevHullAngle: number;
  dt: number;
  currentSpinAngle: number;
  currentSteerAngle: number;
  currentDriftIntensity?: number;
  boosting?: boolean;
  wheelRadiusPx?: number;
}

export interface WheelKinematicsStepOutput {
  spinAngle: number;
  steerAngle: number;
  angularSpeed: number;
  driftIntensity: number;
  isSpinning: boolean;
}

export function computeWheelKinematicsStep(
  input: WheelKinematicsStepInput
): WheelKinematicsStepOutput {
  const dt = clampFrameDeltaTime(input.dt);
  const cos = Math.cos(input.hullAngle);
  const sin = Math.sin(input.hullAngle);
  const forwardSpeed = input.vx * cos + input.vy * sin;
  const lateralSpeed = -input.vx * sin + input.vy * cos;
  const totalSpeed = Math.hypot(input.vx, input.vy);
  const wheelRadiusPx = Math.max(6, input.wheelRadiusPx ?? 14);
  const prevDrift = Math.max(0, Math.min(1, input.currentDriftIntensity ?? 0));

  // Stationary deadzone: stop wheel rotation cleanly and center steering smoothly
  if (totalSpeed < 6) {
    const centerAlpha = 1 - Math.exp(-11 * dt);
    const nextSteer = input.currentSteerAngle * (1 - centerAlpha);
    const nextDrift = prevDrift * Math.exp(-10 * dt);
    return {
      spinAngle: input.currentSpinAngle,
      steerAngle: Math.abs(nextSteer) < 0.002 ? 0 : nextSteer,
      angularSpeed: 0,
      driftIntensity: nextDrift < 0.01 ? 0 : nextDrift,
      isSpinning: false,
    };
  }

  // Signed linear speed along vehicle heading (+ forward, - reverse)
  const signedSpeed =
    Math.abs(forwardSpeed) >= 4
      ? forwardSpeed
      : forwardSpeed < 0
      ? -totalSpeed
      : totalSpeed;

  // Yaw turn rate + lateral slip drive front-wheel steering angle & drift intensity
  let yawDelta = input.hullAngle - input.prevHullAngle;
  while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
  while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
  const yawRate = yawDelta / Math.max(dt, 0.004);

  const slipRatio = Math.min(1, Math.abs(lateralSpeed) / Math.max(95, totalSpeed));
  const rawSteer =
    yawRate * 0.085 + (lateralSpeed / Math.max(160, totalSpeed)) * 0.24;
  const targetSteer = Math.max(-0.44, Math.min(0.44, rawSteer));
  const steerAlpha = 1 - Math.exp(-15 * dt);
  const steerAngle = input.currentSteerAngle + (targetSteer - input.currentSteerAngle) * steerAlpha;

  const boostDrift = input.boosting ? 0.65 : 0;
  const turnDrift =
    totalSpeed > 90
      ? Math.min(1, Math.abs(yawRate) * 0.14 + slipRatio * 0.85)
      : 0;
  const targetDrift = Math.max(0, Math.min(1, Math.max(boostDrift, turnDrift)));
  const driftAlpha = 1 - Math.exp(-12 * dt);
  const driftIntensity = prevDrift + (targetDrift - prevDrift) * driftAlpha;

  const spinBoostMult = (input.boosting ? 1.48 : 1.0) + driftIntensity * 0.28;
  const angularSpeed = (signedSpeed / wheelRadiusPx) * spinBoostMult;
  const twoPiWrap = Math.PI * 200;
  let nextSpin = input.currentSpinAngle + angularSpeed * dt;
  if (nextSpin > twoPiWrap || nextSpin < -twoPiWrap) {
    nextSpin = nextSpin % (Math.PI * 2);
  }

  return {
    spinAngle: nextSpin,
    steerAngle,
    angularSpeed,
    driftIntensity,
    isSpinning: Math.abs(angularSpeed) > 0.05,
  };
}

export interface CyberTrailMarkAlphaResult {
  alpha: number;
  flashIntensity: number;
  fade: number;
}

export function computeCyberTrailMarkAlpha(
  life: number,
  maxLife: number,
  elapsedSec: number,
  phase: number
): CyberTrailMarkAlphaResult {
  if (life <= 0 || maxLife <= 0) {
    return { alpha: 0, flashIntensity: 0, fade: 0 };
  }
  const ageRatio = Math.max(0, Math.min(1, life / maxLife));
  // Smooth ease-out disappearance toward zero ("yoqalib qolsin")
  const fade = Math.pow(ageRatio, 1.35);
  // Crisp cyber flicker / flash on-and-off ("yonib-o‘chib")
  const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 20 + phase * Math.PI * 2);
  const flashIntensity =
    wave < 0.36
      ? 0.06 + wave * 0.22
      : 0.28 + Math.pow((wave - 0.36) / 0.64, 0.65) * 0.72;
  return {
    alpha: Math.max(0, Math.min(1, fade * flashIntensity)),
    flashIntensity,
    fade,
  };
}

// -------------------- ULTRA PRO PROFILE CARD HELPERS --------------------

export interface ProfileWinStats {
  wins: number;
  matches: number;
  winRatePct: number;
}

export function computeProfileWinStats(input: {
  realWins?: number;
  matchesPlayed?: number;
  bestWave?: number;
}): ProfileWinStats {
  const wins =
    typeof input.realWins === 'number' && Number.isFinite(input.realWins) && input.realWins > 0
      ? Math.floor(input.realWins)
      : 0;
  const rawMatches =
    typeof input.matchesPlayed === 'number' &&
    Number.isFinite(input.matchesPlayed) &&
    input.matchesPlayed > 0
      ? Math.floor(input.matchesPlayed)
      : 0;
  const bestWave =
    typeof input.bestWave === 'number' && Number.isFinite(input.bestWave) && input.bestWave > 0
      ? Math.floor(input.bestWave)
      : 0;

  // Existing accounts before matchesPlayed tracking still get accurate non-zero match counts
  const fallbackMatches = wins > 0 ? wins : bestWave > 0 ? 1 : 0;
  const matches = Math.max(rawMatches, wins, fallbackMatches);
  const winRatePct = matches > 0 ? Math.min(100, Math.round((wins / matches) * 100)) : 0;

  return { wins, matches, winRatePct };
}

export type ProfileAuraTheme = 'gold_crimson' | 'cyber_cyan';

export function getProfileAuraTheme(input: {
  isZavoyevatel?: boolean;
  shortId?: string | null;
  isAdmin?: boolean;
  adminVisible?: boolean;
}): ProfileAuraTheme {
  if (input.isZavoyevatel) return 'gold_crimson';
  const showAdmin = isPublicAdminBadgeVisible(input.isAdmin, input.adminVisible);
  if (showAdmin && (isOwnerPlayerId(input.shortId) || input.isAdmin)) {
    return 'gold_crimson';
  }
  return 'cyber_cyan';
}

export interface ProfileRankProgressDetail {
  currentName: string;
  nextName: string | null;
  currentRp: number;
  nextRp: number;
  remainingRp: number;
  tierProgressPct: number;
  overallProgressPct: number;
  isZavoyevatel: boolean;
  color: string;
  tier: number;
}

export function getProfileRankProgress(
  rankPoints: number,
  isZavoyevatel = false
): ProfileRankProgressDetail {
  const safeRp = Math.max(0, Math.floor(Number.isFinite(rankPoints) ? rankPoints : 0));
  const info = getRankForPoints(safeRp, isZavoyevatel);
  const overallProgressPct = isZavoyevatel
    ? 100
    : Math.max(0, Math.min(100, Math.round((safeRp / Math.max(1, ZAVOYEVATEL_MIN_RP)) * 100)));

  if (isZavoyevatel) {
    return {
      currentName: 'ZAVOYEVATEL',
      nextName: null,
      currentRp: safeRp,
      nextRp: ZAVOYEVATEL_MIN_RP,
      remainingRp: 0,
      tierProgressPct: 100,
      overallProgressPct: 100,
      isZavoyevatel: true,
      color: '#FFE600',
      tier: GLOBAL_CHAMPION_TIER,
    };
  }

  if (!info.next) {
    // At As Dominator -> next target is ZAVOYEVATEL (6,500 RP)
    const remainingToZav = Math.max(0, ZAVOYEVATEL_MIN_RP - safeRp);
    const span = Math.max(1, ZAVOYEVATEL_MIN_RP - info.current.minRp);
    const tierPct =
      remainingToZav === 0
        ? 100
        : Math.max(0, Math.min(100, Math.round(((safeRp - info.current.minRp) / span) * 100)));
    return {
      currentName: info.shortName,
      nextName: 'ZAVOYEVATEL',
      currentRp: safeRp,
      nextRp: ZAVOYEVATEL_MIN_RP,
      remainingRp: remainingToZav,
      tierProgressPct: tierPct,
      overallProgressPct,
      isZavoyevatel: false,
      color: info.current.color,
      tier: info.current.tier,
    };
  }

  return {
    currentName: info.shortName,
    nextName: info.next.name.replace(/\s*\(V–I\)$/, ''),
    currentRp: safeRp,
    nextRp: info.next.minRp,
    remainingRp: info.pointsNeededForNext,
    tierProgressPct: Math.max(0, Math.min(100, Math.round(info.progressRatio * 100))),
    overallProgressPct,
    isZavoyevatel: false,
    color: info.current.color,
    tier: info.current.tier,
  };
}

export interface GarageShowcaseItem {
  id: VehicleId;
  name: string;
  subtitle: string;
  accentColor: string;
  color: string;
  starLevel: number; // 1..4
  isBentley: boolean;
  isEquipped: boolean;
  image: string;
}

export function getOwnedGarageShowcase(
  vehicles?: VehicleProgress | null,
  equippedVehicle?: VehicleId | null,
  equippedVehicleLevel?: number
): GarageShowcaseItem[] {
  const norm = vehicles ? normalizeVehicleProgress(vehicles) : null;
  const ownedSet = new Set<VehicleId>(norm?.owned ?? []);
  const activeId: VehicleId | null =
    equippedVehicle && equippedVehicle in VEHICLE_CLASSES
      ? equippedVehicle
      : norm?.equipped ?? null;

  if (activeId) {
    ownedSet.add(activeId);
  }

  const items: GarageShowcaseItem[] = [];
  for (const id of ownedSet) {
    const def = VEHICLE_CLASSES[id];
    if (!def) continue;
    const isEquipped = activeId === id;
    const rawLevel =
      norm && norm.owned.includes(id)
        ? norm.levels[id] ?? 1
        : isEquipped && typeof equippedVehicleLevel === 'number' && equippedVehicleLevel > 0
        ? equippedVehicleLevel
        : 1;
    const starLevel = Math.max(1, Math.min(def.maxLevel || 4, Math.floor(rawLevel)));
    const isBentley = def.category === 'supercar' || id.startsWith('bentley_');

    items.push({
      id,
      name: def.name,
      subtitle: def.subtitle,
      accentColor: def.accentColor,
      color: def.color,
      starLevel,
      isBentley,
      isEquipped,
      image: def.defaultImage,
    });
  }

  items.sort((a, b) => {
    if (a.isEquipped !== b.isEquipped) return a.isEquipped ? -1 : 1;
    if (a.starLevel !== b.starLevel) return b.starLevel - a.starLevel;
    if (a.isBentley !== b.isBentley) return a.isBentley ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return items;
}

// -------------------- CYBER ENTRY & NEW PERSONAL RECORD HELPERS --------------------

export interface CyberEntryStepResult {
  nextTimer: number;
  progress: number;
  active: boolean;
}

export function computeCyberEntryStep(
  timer: number,
  duration: number,
  dt: number
): CyberEntryStepResult {
  const safeDuration = Math.max(0.05, Number.isFinite(duration) ? duration : 0.9);
  const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const nextTimer = Math.max(0, (Number.isFinite(timer) ? timer : 0) - safeDt);
  const progress = Math.max(0, Math.min(1, 1 - nextTimer / safeDuration));
  return {
    nextTimer,
    progress,
    active: nextTimer > 0,
  };
}

export function computeRunScore(params: {
  wave: number;
  kills: number;
  runTonEarned: number;
}): number {
  const safeWave = Math.max(1, Math.floor(Number.isFinite(params.wave) ? params.wave : 1));
  const safeKills = Math.max(0, Math.floor(Number.isFinite(params.kills) ? params.kills : 0));
  const safeTon = Math.max(0, Math.floor(Number.isFinite(params.runTonEarned) ? params.runTonEarned : 0));
  return Math.max(0, (safeWave - 1) * 150 + safeKills * 25 + safeTon);
}

export interface NewRecordEvalResult {
  nextBestWave: number;
  nextBestScore: number;
  newWaveRecord: boolean;
  newScoreRecord: boolean;
  shouldPersistImmediate: boolean;
  banner: NewRecordBannerData | null;
}

export function evaluateNewPersonalRecord(params: {
  gameMode: GameMode;
  wave: number;
  prevBestWave: number;
  runScore: number;
  prevBestScore: number;
  scoreAlertedThisRun?: boolean;
}): NewRecordEvalResult {
  const safePrevWave = Math.max(0, Math.floor(params.prevBestWave || 0));
  const safeWave = Math.max(1, Math.floor(params.wave || 1));
  const safePrevScore = Math.max(0, Math.floor(params.prevBestScore || 0));
  const safeScore = Math.max(0, Math.floor(params.runScore || 0));

  const isCompetitive =
    params.gameMode !== 'event' &&
    params.gameMode !== 'snowy_gift' &&
    params.gameMode !== 'duel';

  if (!isCompetitive) {
    return {
      nextBestWave: safePrevWave,
      nextBestScore: safePrevScore,
      newWaveRecord: false,
      newScoreRecord: false,
      shouldPersistImmediate: false,
      banner: null,
    };
  }

  const nextBestWave = Math.max(safePrevWave, safeWave);
  const nextBestScore = Math.max(safePrevScore, safeScore);
  const newWaveRecord =
    safeWave > safePrevWave && (safePrevWave > 0 || safeWave >= 2);

  const scoreCrossed =
    !params.scoreAlertedThisRun &&
    safeScore > safePrevScore &&
    (safePrevScore > 0 ? safeScore >= safePrevScore + 50 : safeScore >= 300);

  let banner: NewRecordBannerData | null = null;
  if (newWaveRecord) {
    banner = {
      kind: 'wave',
      title: 'YANGI REKORD!',
      detail: `Rekord to‘lqin: ${safeWave} (Avvalgi: ${safePrevWave})`,
      wave: safeWave,
      score: safeScore,
    };
  } else if (scoreCrossed) {
    banner = {
      kind: 'score',
      title: 'YANGI REKORD!',
      detail: `Rekord ball: ${safeScore.toLocaleString('en-US')}`,
      wave: safeWave,
      score: safeScore,
    };
  }

  return {
    nextBestWave,
    nextBestScore,
    newWaveRecord,
    newScoreRecord: scoreCrossed,
    shouldPersistImmediate: newWaveRecord || scoreCrossed || safeWave > safePrevWave,
    banner,
  };
}

export async function copyTextSafely(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below when Clipboard API is unavailable or blocked in iframe
  }
  try {
    if (typeof document === 'undefined' || !document.body) return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function normalizeCompanionProgress(
  raw?: Partial<CompanionProgress> | null
): CompanionProgress {
  const rawOwned = Array.isArray(raw?.owned) ? raw.owned : [];
  const validOwned = Array.from(
    new Set<CompanionId>([
      'spark_drone',
      ...rawOwned
        .map((id) => normalizeCompanionId(id))
        .filter((id): id is CompanionId => id !== null),
    ])
  );
  const normEquipped = normalizeCompanionId(raw?.equipped);
  const equipped: CompanionId =
    normEquipped && validOwned.includes(normEquipped) ? normEquipped : 'spark_drone';
  const cyberCycle =
    typeof raw?.cyberFalconUnlockedCycleId === 'number' &&
    Number.isFinite(raw.cyberFalconUnlockedCycleId) &&
    raw.cyberFalconUnlockedCycleId >= 1
      ? Math.floor(raw.cyberFalconUnlockedCycleId)
      : null;
  return {
    owned: validOwned,
    equipped,
    cyberFalconUnlockedCycleId: cyberCycle,
    cyberFalconClaimedBadge: Boolean(raw?.cyberFalconClaimedBadge),
  };
}

export function getCompanionDef(companionId?: CompanionId | null): CompanionDef {
  if (companionId && companionId in COMPANION_CLASSES) {
    return COMPANION_CLASSES[companionId];
  }
  return COMPANION_CLASSES.spark_drone;
}

export function purchaseOrEquipCompanion(
  companionId: CompanionId,
  progress: SavedProgress,
  nowMs: number = Date.now()
): {
  ok: boolean;
  action: 'equipped' | 'unlocked' | 'error';
  progress: SavedProgress;
  error?: string;
} {
  const def = COMPANION_CLASSES[companionId];
  if (!def) {
    return { ok: false, action: 'error', progress, error: 'Hamroh topilmadi.' };
  }
  const comp = normalizeCompanionProgress(progress.companions);
  if (comp.owned.includes(companionId)) {
    return {
      ok: true,
      action: 'equipped',
      progress: {
        ...progress,
        companions: {
          ...comp,
          equipped: companionId,
        },
        updatedAt: nowMs,
      },
    };
  }

  if (def.unlockMethod === 'top5_conqueror') {
    return {
      ok: false,
      action: 'error',
      progress,
      error: 'Cyber Falcon faqat 24 soatlik TOP 5 Zavoyevatel g‘oliblariga avtomatik beriladi!',
    };
  }

  const currentUc = Math.max(0, Math.floor(progress.uc ?? 0));
  if (currentUc < def.unlockCostUc) {
    return {
      ok: false,
      action: 'error',
      progress,
      error: `Yetarli UC yo‘q (${def.unlockCostUc} UC kerak). Kays/Ruletkadan yutish yoki Admin (#6603) orqali UC olish mumkin.`,
    };
  }

  return {
    ok: true,
    action: 'unlocked',
    progress: {
      ...progress,
      uc: currentUc - def.unlockCostUc,
      companions: {
        ...comp,
        owned: [...comp.owned, companionId],
        equipped: companionId,
      },
      updatedAt: nowMs,
    },
  };
}

export function rollCompanionCaseItem(rng: () => number = Math.random): CompanionCaseItemDef {
  const totalWeight = COMPANION_CASE_ITEMS.reduce((acc, item) => acc + item.chance, 0);
  let r = Math.max(0, Math.min(0.999999999, rng())) * totalWeight;
  for (const item of COMPANION_CASE_ITEMS) {
    if (r < item.chance) return item;
    r -= item.chance;
  }
  return COMPANION_CASE_ITEMS[COMPANION_CASE_ITEMS.length - 1];
}

export function applyCompanionCaseSpinResult(
  progress: SavedProgress,
  item: CompanionCaseItemDef,
  nowMs: number = Date.now()
): {
  ok: boolean;
  progress: SavedProgress;
  costUc: number;
  wonTon: number;
  wonUc: number;
  unlockedCompanionId: CompanionId | null;
  duplicateConverted: boolean;
  summaryText: string;
  error?: string;
} {
  const costUc = COMPANION_CASE_COST_UC;
  const currentUc = Math.max(0, Math.floor(progress.uc ?? 0));
  if (currentUc < costUc) {
    return {
      ok: false,
      progress,
      costUc,
      wonTon: 0,
      wonUc: 0,
      unlockedCompanionId: null,
      duplicateConverted: false,
      summaryText: '',
      error: `Yetarli UC yo‘q (${costUc} UC kerak).`,
    };
  }

  let nextUc = currentUc - costUc;
  let wonTon = 0;
  let wonUc = 0;
  let unlockedCompanionId: CompanionId | null = null;
  let duplicateConverted = false;
  let summaryText = '';

  const comp = normalizeCompanionProgress(progress.companions);
  let nextOwned = [...comp.owned];
  let nextEquipped = comp.equipped;

  if (item.dropType === 'companion' && item.companionId) {
    const cid = item.companionId;
    if (nextOwned.includes(cid)) {
      duplicateConverted = true;
      wonTon = item.duplicateTonCompensation ?? 150_000;
      summaryText = `${item.name} sizda bor — +${wonTon.toLocaleString('en-US')} TON kompensatsiya berildi!`;
    } else {
      nextOwned = [...nextOwned, cid];
      nextEquipped = cid;
      unlockedCompanionId = cid;
      summaryText = `TABRIKLAYMIZ! ${item.name} hamrohi ochildi va jihozlandi!`;
    }
  } else if (item.dropType === 'uc') {
    wonUc = Math.max(0, Math.floor(item.ucAmount ?? 0));
    nextUc += wonUc;
    summaryText = `+${wonUc} UC bonus hisobingizga qo‘shildi!`;
  } else {
    wonTon = Math.max(0, Math.floor(item.tonAmount ?? 0));
    summaryText = `+${wonTon.toLocaleString('en-US')} TON kristall mukofoti olindi!`;
  }

  return {
    ok: true,
    progress: {
      ...progress,
      uc: nextUc,
      totalTon: Math.max(0, Math.floor(progress.totalTon + wonTon)),
      companions: {
        ...comp,
        owned: nextOwned,
        equipped: nextEquipped,
      },
      updatedAt: nowMs,
    },
    costUc,
    wonTon,
    wonUc,
    unlockedCompanionId,
    duplicateConverted,
    summaryText,
  };
}

export function grantConquerorCompanion(
  progress: SavedProgress,
  cycleId: number = 1,
  nowMs: number = Date.now()
): {
  progress: SavedProgress;
  newlyGranted: boolean;
} {
  const comp = normalizeCompanionProgress(progress.companions);
  const safeCycle = Math.max(1, Math.floor(cycleId || 1));
  const alreadyOwned = comp.owned.includes('cyber_falcon');
  const alreadyThisCycle = comp.cyberFalconUnlockedCycleId === safeCycle;

  if (alreadyOwned && alreadyThisCycle) {
    return { progress, newlyGranted: false };
  }

  const nextOwned: CompanionId[] = alreadyOwned
    ? comp.owned
    : [...comp.owned, 'cyber_falcon'];

  return {
    newlyGranted: !alreadyOwned,
    progress: {
      ...progress,
      companions: {
        ...comp,
        owned: nextOwned,
        equipped: !alreadyOwned ? 'cyber_falcon' : comp.equipped,
        cyberFalconUnlockedCycleId: safeCycle,
        cyberFalconClaimedBadge: alreadyOwned ? Boolean(comp.cyberFalconClaimedBadge) : false,
      },
      updatedAt: nowMs,
    },
  };
}

export function acknowledgeCyberFalconBadge(
  progress: SavedProgress,
  nowMs: number = Date.now()
): SavedProgress {
  const comp = normalizeCompanionProgress(progress.companions);
  if (!comp.owned.includes('cyber_falcon')) return progress;
  return {
    ...progress,
    companions: {
      ...comp,
      equipped: 'cyber_falcon',
      cyberFalconClaimedBadge: true,
    },
    updatedAt: nowMs,
  };
}

export interface CompanionAbilityBuffs {
  id: CompanionId;
  abilityName: string;
  abilityBadge: string;
  hpRegenPctPerSec: number;
  shieldCapacity: number;
  shieldRechargeSec: number;
  speedBonusPct: number;
  damageBonusPct: number;
  coinBonusPct: number;
  rpBonusPct: number;
}

export function getCompanionBuffs(companionId?: CompanionId | null): CompanionAbilityBuffs {
  const def = getCompanionDef(companionId);
  switch (def.id) {
    case 'plasma_wolf':
      return {
        id: 'plasma_wolf',
        abilityName: def.abilityName,
        abilityBadge: def.abilityBadge,
        hpRegenPctPerSec: 0,
        shieldCapacity: 50,
        shieldRechargeSec: 12,
        speedBonusPct: 0,
        damageBonusPct: 0,
        coinBonusPct: 0,
        rpBonusPct: 0,
      };
    case 'crystal_lion':
      return {
        id: 'crystal_lion',
        abilityName: def.abilityName,
        abilityBadge: def.abilityBadge,
        hpRegenPctPerSec: 0,
        shieldCapacity: 0,
        shieldRechargeSec: 0,
        speedBonusPct: 15,
        damageBonusPct: 0,
        coinBonusPct: 20,
        rpBonusPct: 0,
      };
    case 'cyber_falcon':
      return {
        id: 'cyber_falcon',
        abilityName: def.abilityName,
        abilityBadge: def.abilityBadge,
        hpRegenPctPerSec: 1.5,
        shieldCapacity: 0,
        shieldRechargeSec: 0,
        speedBonusPct: 12,
        damageBonusPct: 12,
        coinBonusPct: 0,
        rpBonusPct: 15,
      };
    case 'spark_drone':
    default:
      return {
        id: 'spark_drone',
        abilityName: def.abilityName,
        abilityBadge: def.abilityBadge,
        hpRegenPctPerSec: 2,
        shieldCapacity: 0,
        shieldRechargeSec: 0,
        speedBonusPct: 0,
        damageBonusPct: 0,
        coinBonusPct: 0,
        rpBonusPct: 0,
      };
  }
}

export function applyCompanionHpRegen(
  hp: number,
  maxHp: number,
  regenPctPerSec: number,
  dt: number
): { hp: number; healed: number } {
  if (hp <= 0 || maxHp <= 0 || regenPctPerSec <= 0 || dt <= 0 || hp >= maxHp) {
    return { hp: Math.min(maxHp, Math.max(0, hp)), healed: 0 };
  }
  const amount = maxHp * (regenPctPerSec / 100) * dt;
  const nextHp = Math.min(maxHp, hp + amount);
  return {
    hp: nextHp,
    healed: Math.max(0, nextHp - hp),
  };
}

export function applyPlasmaWolfShieldDamage(
  companionShield: number,
  companionShieldCooldown: number,
  rechargeSec: number,
  incomingDamage: number
): {
  absorbed: number;
  remainingDamage: number;
  nextShield: number;
  nextCooldown: number;
} {
  const safeDmg = Math.max(0, incomingDamage);
  const safeShield = Math.max(0, companionShield);
  if (safeShield <= 0 || safeDmg <= 0) {
    return {
      absorbed: 0,
      remainingDamage: safeDmg,
      nextShield: safeShield,
      nextCooldown: companionShieldCooldown,
    };
  }
  const absorbed = Math.min(safeShield, safeDmg);
  const nextShield = Math.max(0, +(safeShield - absorbed).toFixed(2));
  const remainingDamage = Math.max(0, +(safeDmg - absorbed).toFixed(2));
  // Start / reset 12s auto-recharge timer whenever energy shield takes damage
  const nextCooldown = Math.max(1, rechargeSec);
  return {
    absorbed,
    remainingDamage,
    nextShield,
    nextCooldown,
  };
}

export function stepPlasmaWolfShieldRecharge(
  companionShield: number,
  companionShieldMax: number,
  companionShieldCooldown: number,
  dt: number
): {
  shield: number;
  cooldown: number;
  rechargedJustNow: boolean;
} {
  if (companionShieldMax <= 0 || companionShield >= companionShieldMax) {
    return {
      shield: companionShieldMax,
      cooldown: 0,
      rechargedJustNow: false,
    };
  }
  const nextCd = Math.max(0, companionShieldCooldown - Math.max(0, dt));
  if (nextCd <= 0) {
    return {
      shield: companionShieldMax,
      cooldown: 0,
      rechargedJustNow: true,
    };
  }
  return {
    shield: companionShield,
    cooldown: nextCd,
    rechargedJustNow: false,
  };
}

export function applyCompanionCoinBonus(
  baseTon: number,
  companionId?: CompanionId | null
): number {
  const safeTon = Math.max(0, Math.round(baseTon));
  if (safeTon <= 0) return 0;
  const buffs = getCompanionBuffs(companionId);
  if (buffs.coinBonusPct <= 0) return safeTon;
  return Math.max(1, Math.round(safeTon * (1 + buffs.coinBonusPct / 100)));
}

export function applyCompanionRpBonus(
  baseRp: number,
  companionId?: CompanionId | null
): number {
  const safeRp = Math.max(0, Math.round(baseRp));
  if (safeRp <= 0) return 0;
  const buffs = getCompanionBuffs(companionId);
  if (buffs.rpBonusPct <= 0) return safeRp;
  return Math.max(1, Math.round(safeRp * (1 + buffs.rpBonusPct / 100)));
}

export type ArenaMapId = 'kiber_taktik' | 'qishki_neon' | 'tungi_asfalt' | 'muzli_qala' | 'oltin_zavoyevatel';

export interface ArenaMapProgress {
  owned: ArenaMapId[];
  equipped: ArenaMapId;
}

export const DEFAULT_ARENA_MAP_PROGRESS: ArenaMapProgress = {
  owned: ['kiber_taktik'],
  equipped: 'kiber_taktik',
};

export function normalizeArenaMapProgress(raw?: Partial<ArenaMapProgress> | null): ArenaMapProgress {
  const rawOwned = Array.isArray(raw?.owned) ? raw.owned : ['kiber_taktik'];
  const validOwned = Array.from(
    new Set<ArenaMapId>([
      'kiber_taktik',
      ...rawOwned.filter((id): id is ArenaMapId =>
        ['kiber_taktik', 'qishki_neon', 'tungi_asfalt', 'muzli_qala', 'oltin_zavoyevatel'].includes(id)
      ),
    ])
  );
  const equippedRaw = raw?.equipped;
  const equipped: ArenaMapId =
    equippedRaw && validOwned.includes(equippedRaw) ? equippedRaw : 'kiber_taktik';
  return {
    owned: validOwned,
    equipped,
  };
}

export function purchaseOrEquipArenaMap(
  mapId: ArenaMapId,
  progress: SavedProgress,
  nowMs: number = Date.now()
): {
  ok: boolean;
  action: 'equipped' | 'unlocked' | 'error';
  progress: SavedProgress;
  error?: string;
} {
  const mapDef = ARENA_MAP_LIST.find((m) => m.id === mapId);
  if (!mapDef) {
    return { ok: false, action: 'error', progress, error: 'Arena xaritasi topilmadi.' };
  }
  const mapProg = normalizeArenaMapProgress(progress.arenaMaps);
  if (mapProg.owned.includes(mapId)) {
    return {
      ok: true,
      action: 'equipped',
      progress: {
        ...progress,
        arenaMaps: {
          ...mapProg,
          equipped: mapId,
        },
        updatedAt: nowMs,
      },
    };
  }

  const currentUc = Math.max(0, Math.floor(progress.uc ?? 0));
  if (currentUc < mapDef.priceUc) {
    return {
      ok: false,
      action: 'error',
      progress,
      error: `UC yetarli emas! (${mapDef.priceUc.toLocaleString('en-US')} UC kerak, sizda ${currentUc.toLocaleString('en-US')} UC bor)`,
    };
  }

  return {
    ok: true,
    action: 'unlocked',
    progress: {
      ...progress,
      uc: currentUc - mapDef.priceUc,
      arenaMaps: {
        ...mapProg,
        owned: [...mapProg.owned, mapId],
        equipped: mapId,
      },
      updatedAt: nowMs,
    },
  };
}

// -------------------- 5-PLAYER CO-OP & 1V1 OBSTACLE HELPERS --------------------

export function getCoopSpawnPoint(slotIndex: number): { x: number; y: number } {
  const safeSlot = Number.isFinite(slotIndex)
    ? ((Math.floor(slotIndex) % COOP_SPAWN_POINTS.length) + COOP_SPAWN_POINTS.length) %
      COOP_SPAWN_POINTS.length
    : 0;
  const pt = COOP_SPAWN_POINTS[safeSlot] ?? COOP_SPAWN_POINTS[0];
  return { x: pt[0], y: pt[1] };
}

export function assignNextCoopSlot(
  existingPlayers: ReadonlyArray<Pick<CoopPlayerSync, 'uid' | 'slotIndex'>>,
  joiningUid: string
): number {
  const used = new Set<number>();
  for (const p of existingPlayers) {
    if (!p) continue;
    if (p.uid === joiningUid && typeof p.slotIndex === 'number' && Number.isFinite(p.slotIndex)) {
      const clamped = Math.max(0, Math.min(COOP_MAX_PLAYERS - 1, Math.floor(p.slotIndex)));
      return clamped;
    }
    if (typeof p.slotIndex === 'number' && Number.isFinite(p.slotIndex)) {
      used.add(Math.max(0, Math.min(COOP_MAX_PLAYERS - 1, Math.floor(p.slotIndex))));
    }
  }
  for (let slot = 0; slot < COOP_MAX_PLAYERS; slot++) {
    if (!used.has(slot)) return slot;
  }
  return existingPlayers.length % COOP_MAX_PLAYERS;
}

export function resolveCircleVsObstacles(
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  obstacles: ReadonlyArray<ArenaObstacle>
): { x: number; y: number; vx: number; vy: number; collided: boolean } {
  let curX = x;
  let curY = y;
  let curVx = vx;
  let curVy = vy;
  let collided = false;
  const safeR = Math.max(1, radius);

  // Two resolution passes prevent snagging on L-shaped wall inner/outer corners
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const halfW = ob.w * 0.5;
      const halfH = ob.h * 0.5;
      const minX = ob.x - halfW;
      const maxX = ob.x + halfW;
      const minY = ob.y - halfH;
      const maxY = ob.y + halfH;

      const closestX = curX < minX ? minX : curX > maxX ? maxX : curX;
      const closestY = curY < minY ? minY : curY > maxY ? maxY : curY;
      const dx = curX - closestX;
      const dy = curY - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= safeR * safeR) continue;

      let nx = 0;
      let ny = 0;
      let overlap = 0;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        nx = dx / dist;
        ny = dy / dist;
        overlap = safeR - dist;
      } else {
        // Circle center is inside the AABB: push out through the shallowest face
        const penLeft = curX - minX;
        const penRight = maxX - curX;
        const penTop = curY - minY;
        const penBottom = maxY - curY;
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) {
          nx = -1;
          ny = 0;
          overlap = safeR + penLeft;
        } else if (minPen === penRight) {
          nx = 1;
          ny = 0;
          overlap = safeR + penRight;
        } else if (minPen === penTop) {
          nx = 0;
          ny = -1;
          overlap = safeR + penTop;
        } else {
          nx = 0;
          ny = 1;
          overlap = safeR + penBottom;
        }
      }

      curX += nx * overlap;
      curY += ny * overlap;
      // Clip only the velocity component pointing into the obstacle so tangential sliding is frictionless
      const vn = curVx * nx + curVy * ny;
      if (vn < 0) {
        curVx -= vn * nx;
        curVy -= vn * ny;
      }
      collided = true;
    }
  }

  return { x: curX, y: curY, vx: curVx, vy: curVy, collided };
}

export function findFirstObstacleRayHit(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  padding: number,
  obstacles: ReadonlyArray<ArenaObstacle>
): { hit: boolean; t: number; x: number; y: number } | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const pad = Math.max(0, padding);

  let bestT = 2;
  let hitFound = false;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const minX = ob.x - ob.w * 0.5 - pad;
    const maxX = ob.x + ob.w * 0.5 + pad;
    const minY = ob.y - ob.h * 0.5 - pad;
    const maxY = ob.y + ob.h * 0.5 + pad;

    let tmin = 0;
    let tmax = 1;

    if (Math.abs(dx) < 1e-8) {
      if (x1 < minX || x1 > maxX) continue;
    } else {
      const invDx = 1 / dx;
      let t1 = (minX - x1) * invDx;
      let t2 = (maxX - x1) * invDx;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-8) {
      if (y1 < minY || y1 > maxY) continue;
    } else {
      const invDy = 1 / dy;
      let t1 = (minY - y1) * invDy;
      let t2 = (maxY - y1) * invDy;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin >= 0 && tmin <= 1 && tmin < bestT) {
      bestT = tmin;
      hitFound = true;
    }
  }

  if (!hitFound) return null;
  return {
    hit: true,
    t: bestT,
    x: x1 + dx * bestT,
    y: y1 + dy * bestT,
  };
}

