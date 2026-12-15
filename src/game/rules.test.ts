import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SoundEngine,
  clampBgmVolume,
  cleanupLegacyBackgroundMusic,
  formatAudioSizeMb,
  loadAudioMutedPreference,
  loadBgmVolumePreference,
  saveAudioMutedPreference,
  saveBgmVolumePreference,
} from './audio';
import {
  ADMIN_PLAYER_ID,
  ADMIN_SHORT_IDS,
  ARENA_MAP_LIST,
  AUDIO_MUTED_STORAGE_KEY,
  BAN_DURATION_OPTIONS,
  BENTLEY_CASE_BASE_UC,
  BENTLEY_CASE_DURATION_MS,
  BENTLEY_CASE_ITEMS,
  BGM_VOLUME_STORAGE_KEY,
  BONUS_PASS_CYCLE_MS,
  BONUS_PASS_THEMES,
  BOTS_ENABLED,
  CHRISTMAS_BGM_ASSET_SRC,
  CHRISTMAS_BGM_DEFAULT_VOLUME,
  CHRISTMAS_BGM_SRC,
  COMPANION_CASE_COST_UC,
  COMPANION_CASE_ITEMS,
  COMPANION_LIST,
  COOP_MAX_PLAYERS,
  COOP_SPAWN_POINTS,
  CYCLE_LIMITS_STORAGE_KEY,
  DUEL_COVER_OBSTACLES,
  DAILY_REWARD_COOLDOWN_MS,
  DAILY_REWARD_SCHEDULE,
  DEFAULT_COMPANION_PROGRESS,
  DEFAULT_DAILY_REWARDS,
  DEFAULT_KOPUS_PROGRESS,
  DEFAULT_PERMANENT_UPGRADES,
  DEFAULT_VEHICLE_PROGRESS,
  EVENT_COOLDOWN_MS,
  FIGHTER_CLASSES,
  KOPUS_LIST,
  MAX_TON_TRANSFER,
  MIN_TON_TRANSFER,
  OWNER_PLAYER_ID,
  PERMANENT_UPGRADES,
  PRO_FIGHTER_LIST,
  RANK_BANNER_CROP_SPECS,
  RANK_TIERS,
  SEASON_DURATION_MS,
  SEASON_DURATION_PRESETS,
  SNOWY_GIFT_MAX_HP,
  SOCIAL_LINKS,
  STORAGE_KEY,
  SUPERCAR_VEHICLE_LIST,
  UPGRADE_DISCOUNT_MAX_PCT,
  UPGRADE_DISCOUNT_MIN_PCT,
  VEHICLE_CLASSES,
  VEHICLE_LIST,
  ZAVA_WINDOW_DURATION_MS,
  ZAVOYEVATEL_CYCLE_MS,
  ZAVOYEVATEL_MIN_RP,
  ZAVOYEVATEL_MIN_WINS,
  ZAVOYEVATEL_TRANSITION_FREEZE_MS,
} from './constants';
import {
  ACE_MIN_RP,
  acknowledgeCyberFalconBadge,
  applyBentleyCaseSpinResult,
  applyCompanionCaseSpinResult,
  applyCompanionCoinBonus,
  applyCompanionHpRegen,
  applyCompanionRpBonus,
  applyDamageToPlayerWithArmor,
  applyPlasmaWolfShieldDamage,
  applyPlayerDamage,
  applyPromoCodeRewardsToProgress,
  applySignedRpDelta,
  applyWaveClearRegen,
  assignNextCoopSlot,
  canTankCrushEnemy,
  claimAccountWelcomeBonus,
  claimBonusPassCycleReward,
  claimDailyRewardProgress,
  clampFrameDeltaTime,
  clampStablePingMs,
  computeBentleyCaseState,
  computeBonusPassState,
  computeClampedRemoteVelocity,
  computeCyberEntryStep,
  computeCyberTrailMarkAlpha,
  computeDuelRewards,
  computeHardcoreMatchRpDelta,
  computeKillRp,
  computeNextMicroPing,
  computeNextRankOverrideRp,
  computeProfileWinStats,
  computePubgSeasonSoftReset,
  computeRunScore,
  computeSeasonSoftResetRp,
  computeSnowyGiftRewards,
  computeTonDropAmount,
  computeUpgradeCashback,
  computeWaveClearRp,
  computeWheelKinematicsStep,
  createDefaultCycleLimitsState,
  createInitialPlayerStats,
  dampAngleExp,
  dampExp,
  decayPerFrame60,
  deriveShortPlayerId,
  evaluateNewPersonalRecord,
  evaluatePubgRankRewards,
  evaluateRankUpTransition,
  evaluateZavoyevatelTop5,
  executeRepeatingTop5SeasonCycle,
  filterActiveSnowyGiftPlayers,
  filterRealLeaderboardEntries,
  findFirstObstacleRayHit,
  formatBanRemaining,
  formatBentleyCountdown,
  formatCloudBadgeText,
  formatCooldownHms,
  formatCountdownDhm,
  formatHoursMinutesShort,
  formatMmSs,
  formatSeasonCountdown,
  formatSeasonDurationLabel,
  formatSupercarTonLabel,
  formatTransferNotificationMessage,
  formatUpgradeCashbackMessage,
  generateEventWavePlan,
  generateRoomCode,
  generateWavePlan,
  getBentleyCaseSpinCostUc,
  getBonusPassThemeForCycle,
  getCompanionBuffs,
  getCompanionDef,
  getCoopSpawnPoint,
  getDailyRewardStatus,
  getEffectiveBentleySpins,
  getKopusStats,
  getOwnedGarageShowcase,
  getPlayerRoleLabel,
  getProfileAuraTheme,
  getProfileRankProgress,
  getPubgSubdivisionLabel,
  getRankForPoints,
  getRemainingRpToAs,
  getRemainingRpToGlobalChampion,
  getSnowyGiftPhaseState,
  getVehicleStats,
  getVehicleUpgradeCostUc,
  getZavaWindowRemainingMs,
  grantConquerorCompanion,
  hasActiveZavoyevatel,
  isAdminPlayerId,
  isBanActive,
  isEventAvailable,
  isFakeBotLeaderboardName,
  isGlobalChampionRank,
  isOwnerPlayerId,
  isPublicAdminBadgeVisible,
  isRealHumanLeaderboardEligible,
  isValidRealAuthUid,
  isValidRoomCode,
  isValidShortPlayerId,
  isVehicleAvailableInCycle,
  isZavoyevatelActive,
  isZavoyevatelTop5Frozen,
  isZavaWindowActive,
  isZeroActivityGhostEntry,
  DEFAULT_ARENA_MAP_PROGRESS,
  loadCycleLimitsState,
  loadSavedProgress,
  mergeCloudAndLocalProgress,
  normalizeArenaMapProgress,
  normalizeCompanionProgress,
  normalizeDailyRewards,
  normalizePromoCodeString,
  normalizeRedeemedCodes,
  normalizeShortId,
  normalizeVehicleProgress,
  purchaseOrEquipArenaMap,
  purchaseOrEquipCompanion,
  purchaseOrExchangeSupercar,
  purchaseOrEquipKopus,
  purchaseOrEquipVehicle,
  purchasePermanentUpgrade,
  purchaseProFighter,
  registerComboKill,
  resolveCircleVsObstacles,
  rollBentleyCaseItem,
  rollCompanionCaseItem,
  rollEventRewards,
  rollUpgradeDiscountPct,
  saveProgress,
  selectSeasonLeaderboardTop5,
  selectZavoyevatelTop5,
  shouldKeepZavoyevatelStatus,
  stepPlasmaWolfShieldRecharge,
  unequipVehicle,
  upgradeKopusArmor,
  upgradeVehicleLevel,
  extractAppointedAdminIds,
  validateAdminCarIdAdjustment,
  validateAdminUcAdjustment,
  validateOwnerAdminAssignment,
  validatePromoCodeForBuild,
  validateTonTransfer,
} from './rules';
import type { LeaderboardEntry, PromoCodeDef, SavedProgress } from './types';

function makeProgress(overrides: Partial<SavedProgress> = {}): SavedProgress {
  return {
    playerId: '2048',
    nickname: 'Tester',
    welcomeBonusClaimed: true,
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
    ...overrides,
  };
}

test('TANK PRO exists as 5th PRO fighter priced at 1,000,000 TON', () => {
  assert.equal(PRO_FIGHTER_LIST.length, 5);
  assert.equal(FIGHTER_CLASSES.tank.name, 'TANK PRO');
  assert.equal(FIGHTER_CLASSES.tank.unlockCost, 1_000_000);
  assert.equal(FIGHTER_CLASSES.tank.weaponKind, 'cannon_aoe');

  const poor = makeProgress({ totalTon: 999_999 });
  assert.equal(purchaseProFighter('tank', poor).ok, false);

  const rich = makeProgress({ totalTon: 1_200_000 });
  const bought = purchaseProFighter('tank', rich);
  assert.equal(bought.ok, true);
  assert.equal(bought.progress.totalTon, 200_000);
  assert.equal(bought.progress.equippedFighter, 'tank');
  assert.equal(bought.progress.ownedFighters.includes('tank'), true);
});

test('Tank crush-on-contact applies to small/medium enemies but not bosses or pinatas', () => {
  assert.equal(canTankCrushEnemy('chaser', 30), true);
  assert.equal(canTankCrushEnemy('snowman', 40), true);
  assert.equal(canTankCrushEnemy('charger', 120), false);
  assert.equal(canTankCrushEnemy('charger', 50), true);
  assert.equal(canTankCrushEnemy('boss', 40), false);
  assert.equal(canTankCrushEnemy('santa_boss', 40), false);
  assert.equal(canTankCrushEnemy('snowy_gift_boss', 40), false);
  assert.equal(canTankCrushEnemy('gift_pinata', 40), false);
});

test('all 10 PUBG-style Uzbek rank tiers map RP thresholds, subdivisions, and TON bonuses', () => {
  assert.equal(RANK_TIERS.length, 10);
  assert.equal(ACE_MIN_RP, 4200);
  assert.equal(getRankForPoints(0).current.name, 'Bronza (V–I)');
  assert.equal(getPubgSubdivisionLabel(0), 'Bronza V');
  assert.equal(getRankForPoints(1700).current.name, 'Kumush (V–I)');
  assert.equal(getRankForPoints(2200).current.name, 'Oltin (V–I)');
  assert.equal(getRankForPoints(2700).current.name, 'Platina (V–I)');
  assert.equal(getRankForPoints(3200).current.name, 'Olmos (V–I)');
  assert.equal(getRankForPoints(3700).current.name, 'Toj (V–I)');
  assert.equal(getRankForPoints(4200).current.name, 'As');
  assert.equal(getRankForPoints(4700).current.name, 'As');
  assert.equal(getRankForPoints(5000).current.name, 'As Master');

  const dom = getRankForPoints(5800);
  assert.equal(dom.current.name, 'As Dominator');
  assert.equal(dom.current.tonBonusPct, 50);
  assert.equal(dom.next, null);
  assert.equal(dom.progressRatio, 1);

  const zav = getRankForPoints(6500, true);
  assert.equal(zav.current.tier, 10);
  assert.equal(zav.current.name, 'ZAVOYEVATEL (GLOBAL CHEMPION)');
  assert.equal(zav.current.tonBonusPct, 55);
  assert.equal(zav.current.color, '#FFE600');
});

test('Rank Points are awarded in regular arena and snowy_gift modes, disabled in Event mode', () => {
  assert.ok(computeKillRp('chaser', 1, 'arena') > 0);
  assert.ok(computeKillRp('snowy_gift_boss', 1, 'snowy_gift') > 0);
  assert.ok(computeWaveClearRp(1, 'arena') > 0);

  assert.equal(computeKillRp('chaser', 5, 'event'), 0);
  assert.equal(computeKillRp('santa_boss', 10, 'event'), 0);
  assert.equal(computeWaveClearRp(3, 'event'), 0);

  assert.equal(computeTonDropAmount(10, 2, 0), 20);
  assert.equal(computeTonDropAmount(10, 2, 50), 30);
});

test('6-hour Event cooldown check, formatting, and Event wave + reward opening', () => {
  const now = 1_700_000_000_000;
  assert.equal(isEventAvailable(0, now), true);
  assert.equal(isEventAvailable(now + EVENT_COOLDOWN_MS, now), false);
  assert.equal(isEventAvailable(now + 1000, now + 1000), true);
  assert.equal(formatCooldownHms(6 * 3600 * 1000 - 1000), '05:59:59');

  const w1 = generateEventWavePlan(1);
  const w3 = generateEventWavePlan(3);
  assert.ok(w1.entries.some((e) => e.type === 'gift_pinata'));
  assert.ok(w3.entries.some((e) => e.type === 'santa_boss'));

  const res = rollEventRewards(3, true, 900, 28, makeProgress({ totalTon: 100 }), now, () => 0.9);
  assert.ok(res.summary.chestBonusTon >= 2500);
  assert.equal(res.nextProgress.totalTon, 100 + res.summary.chestBonusTon);
  assert.equal(res.nextProgress.eventNextAvailableAt, now + EVENT_COOLDOWN_MS);
});

test('all 4 permanent upgrades (no AI partner drone) and Kopus cyber armor scale starting shield & damage mitigation', () => {
  assert.equal(PERMANENT_UPGRADES.length, 4);
  assert.equal(KOPUS_LIST.length, 4);

  let p = makeProgress({ totalTon: 50_000 });
  const r = purchasePermanentUpgrade('qurol_zarar', p);
  assert.equal(r.ok, true);
  p = r.progress;

  const buyArmor = purchaseOrEquipKopus('titan_zirh', p);
  assert.equal(buyArmor.ok, true);
  p = buyArmor.progress;
  assert.equal(p.kopus?.equipped, 'titan_zirh');

  const upgArmor = upgradeKopusArmor('titan_zirh', p);
  assert.equal(upgArmor.ok, true);
  assert.equal(upgArmor.newLevel, 2);
  p = upgArmor.progress;

  const armorStats = getKopusStats(p.kopus);
  assert.equal(armorStats.level, 2);
  assert.ok(armorStats.shieldBonus > 85);
  assert.ok(armorStats.damageReductionPct > 14);

  const stats = createInitialPlayerStats('uchburchak', p.permanentUpgrades, p.kopus);
  assert.equal(stats.partnerLevel, 0);
  assert.ok(stats.damageMultiplier > 1);
  assert.ok(stats.maxShield >= armorStats.shieldBonus);
  assert.equal(stats.armorReductionPct, armorStats.damageReductionPct);

  const mitigated = applyDamageToPlayerWithArmor(100, 0, 100, 25);
  assert.equal(mitigated.effectiveDamage, 75);
  assert.equal(mitigated.hp, 25);

  const regen = applyWaveClearRegen({ ...stats, hp: 50, shield: 10 }, 2);
  assert.ok(regen.hpRestored > 0);
  assert.ok(regen.shieldRestored > 0);
});

test('combo increments every 4 kills and resets on damage', () => {
  let kills = 0;
  let combo = 1;
  for (let i = 0; i < 4; i++) {
    const res = registerComboKill(kills, 5);
    kills = res.comboKills;
    combo = res.combo;
  }
  assert.equal(combo, 2);
  const dmg = applyPlayerDamage(100, 10, 20);
  assert.equal(dmg.combo, 1);
  assert.equal(dmg.comboKills, 0);
});

test('winter theme mixes snowmen and frost drones into arena waves and persists progress including Kopus', () => {
  const w2Winter = generateWavePlan(2, true);
  assert.ok(w2Winter.entries.some((e) => e.type === 'snowman'));
  assert.ok(w2Winter.entries.some((e) => e.type === 'frost_drone'));

  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  const saved = makeProgress({
    playerId: '4512',
    totalTon: 1_050_000,
    ownedFighters: ['uchburchak', 'tank'],
    equippedFighter: 'tank',
    kopus: {
      owned: ['standart_qalqon', 'titan_zirh'],
      equipped: 'titan_zirh',
      levels: {
        standart_qalqon: 1,
        titan_zirh: 3,
        kiber_aegis: 1,
        kvant_kopus: 1,
      },
    },
    graphicsMode: '3d',
    winterTheme: false,
    rankPoints: 4700,
    isZavoyevatel: true,
    zavoyevatelUntil: 2_000_000_000_000,
    seasonNumber: 2,
    eventNextAvailableAt: 999999999,
    updatedAt: 123456,
  });
  saveProgress(saved, storage);
  const loaded = loadSavedProgress(storage);
  assert.deepEqual(loaded, saved);
});

test('account nickname setup awards 5 yellow coins strictly once', () => {
  const fresh = makeProgress({ nickname: '', welcomeBonusClaimed: false, totalTon: 0 });
  const first = claimAccountWelcomeBonus(fresh, '  Amirxon  ');
  assert.equal(first.bonusGranted, 5);
  assert.equal(first.progress.nickname, 'Amirxon');
  assert.equal(first.progress.totalTon, 5);
  assert.equal(first.progress.welcomeBonusClaimed, true);

  const rename = claimAccountWelcomeBonus(first.progress, 'KiberPro');
  assert.equal(rename.bonusGranted, 0);
  assert.equal(rename.progress.nickname, 'KiberPro');
  assert.equal(rename.progress.totalTon, 5);
});

test('cloud and local merge preserves max TON, RP, fighters, kopus, and 4-digit room codes', () => {
  const local = makeProgress({
    nickname: 'LocalName',
    totalTon: 400,
    rankPoints: 1200,
    ownedFighters: ['uchburchak', 'tortburchak'],
    equippedFighter: 'tortburchak',
    updatedAt: 1000,
  });
  const cloud = makeProgress({
    nickname: 'CloudLegend',
    totalTon: 950,
    rankPoints: 2000,
    ownedFighters: ['uchburchak', 'romb'],
    equippedFighter: 'romb',
    permanentUpgrades: { ...DEFAULT_PERMANENT_UPGRADES, qurol_zarar: 4 },
    kopus: {
      owned: ['standart_qalqon', 'kiber_aegis'],
      equipped: 'kiber_aegis',
      levels: { standart_qalqon: 1, titan_zirh: 1, kiber_aegis: 4, kvant_kopus: 1 },
    },
    updatedAt: 2000,
  });

  const merged = mergeCloudAndLocalProgress(local, cloud);
  assert.equal(merged.totalTon, 950);
  assert.equal(merged.rankPoints, 2000);
  assert.equal(merged.nickname, 'CloudLegend');
  assert.equal(merged.equippedFighter, 'romb');
  assert.equal(merged.kopus?.equipped, 'kiber_aegis');
  assert.equal(merged.kopus?.levels.kiber_aegis, 4);
  assert.equal(merged.ownedFighters.includes('tortburchak'), true);
  assert.equal(merged.ownedFighters.includes('romb'), true);
  assert.equal(merged.permanentUpgrades.qurol_zarar, 4);

  const code = generateRoomCode(() => 0.3829);
  assert.equal(isValidRoomCode(code), true);
  assert.equal(isValidRoomCode('123'), false);
  assert.equal(isValidRoomCode('4829'), true);
});

test('stable ping indicator stays within 14-16ms and formats ONLINE/OFFLINE badges', () => {
  assert.equal(clampStablePingMs(15), 15);
  assert.equal(clampStablePingMs(320), 16);
  assert.equal(clampStablePingMs(2), 14);
  assert.equal(clampStablePingMs(undefined), 15);

  for (let i = 0; i < 10; i++) {
    const p = computeNextMicroPing(i);
    assert.ok(p >= 14 && p <= 16);
  }

  assert.equal(formatCloudBadgeText('connected', 15), 'ONLINE • 15ms');
  assert.equal(formatCloudBadgeText('connected', 450), 'ONLINE • 16ms');
  assert.equal(formatCloudBadgeText('offline', 15), 'OFFLINE (LOKAL SAQLASH)');
  assert.equal(formatCloudBadgeText('connecting', 15), 'ULANMOQDA...');
});

test('Toj (3,700 RP) banner unlocks, As targets 4,200 RP, ZAVOYEVATEL targets 6,500 RP & 50 wins, and 24h/7d cycles work', () => {
  assert.equal(ZAVOYEVATEL_MIN_RP, 6500);
  assert.equal(ZAVOYEVATEL_MIN_WINS, 50);
  assert.equal(getRemainingRpToAs(3700), 500);
  assert.equal(getRemainingRpToAs(4200), 0);
  assert.equal(getRemainingRpToGlobalChampion(0), 6500);
  assert.equal(getRemainingRpToGlobalChampion(3700), 2800);
  assert.equal(getRemainingRpToGlobalChampion(6500), 0);

  assert.equal(isGlobalChampionRank(4500, undefined, false), false);
  assert.equal(isGlobalChampionRank(4500, undefined, true), true);
  assert.equal(isGlobalChampionRank(0, 10, false), true);

  const tojUp = evaluateRankUpTransition(3690, 3710);
  assert.ok(tojUp);
  assert.equal(tojUp.tier, 6);
  assert.equal(tojUp.bannerKey, 'toj');
  assert.equal(tojUp.titleUnlocked, false);

  const asUp = evaluateRankUpTransition(4190, 4210);
  assert.ok(asUp);
  assert.equal(asUp.tier, 7);
  assert.equal(asUp.bannerKey, 'as');
  assert.equal(asUp.titleUnlocked, true);

  const now = 1_700_000_000_000;
  assert.equal(isZavoyevatelActive({ isZavoyevatel: true, zavoyevatelUntil: now + 1000 }, now), true);
  assert.equal(isZavoyevatelActive({ isZavoyevatel: true, zavoyevatelUntil: now - 1000 }, now), false);

  // Soft season reset demotes ZAVOYEVATEL (6500) -> 3300, As Dominator (5800) -> 3100, As Master (5000) -> 2950
  assert.equal(computePubgSeasonSoftReset(6500), 3300);
  assert.equal(computePubgSeasonSoftReset(5800), 3100);
  assert.equal(computePubgSeasonSoftReset(5600), 2950);
  assert.equal(computePubgSeasonSoftReset(4200), 2800);
  assert.equal(computePubgSeasonSoftReset(1200), 1200);

  // Hardcore auto-revocation checks: requires >= 6500 RP and >= 50 realWins unless granted by admin
  assert.equal(
    shouldKeepZavoyevatelStatus(
      { isZavoyevatel: true, zavoyevatelUntil: now + 1000, zavoyevatelGrantedByAdmin: false, rankPoints: 6500, realWins: 50 },
      now
    ),
    true
  );
  assert.equal(
    shouldKeepZavoyevatelStatus(
      { isZavoyevatel: true, zavoyevatelUntil: now + 1000, zavoyevatelGrantedByAdmin: false, rankPoints: 6499, realWins: 50 },
      now
    ),
    false
  );
  assert.equal(
    shouldKeepZavoyevatelStatus(
      { isZavoyevatel: true, zavoyevatelUntil: now + 1000, zavoyevatelGrantedByAdmin: false, rankPoints: 6800, realWins: 49 },
      now
    ),
    false
  );
  assert.equal(
    shouldKeepZavoyevatelStatus(
      { isZavoyevatel: true, zavoyevatelUntil: now + 1000, zavoyevatelGrantedByAdmin: true, rankPoints: 100, realWins: 0 },
      now
    ),
    true
  );

  assert.ok(formatCountdownDhm(2 * 86400 * 1000 + 3600 * 1000).startsWith('2K'));

  const snowyDefault = getSnowyGiftPhaseState(null, now);
  assert.equal(snowyDefault.phase, 'open');
  assert.equal(snowyDefault.maxHp, SNOWY_GIFT_MAX_HP);
  assert.equal(snowyDefault.currentHp, SNOWY_GIFT_MAX_HP);
});

test('real-only leaderboard filters out bots/banned, selects TOP 5 for Zavoyevatel, and computes duel rewards', () => {
  const realUid1 = 'K9xR2vLmP8qT4nZ1wB7cY5hJ3fD2';
  const realUid2 = 'A1bC2dE3fG4hI5jK6lM7nO8pQ9rS';
  const bannedUid = 'Z9yX8wV7uT6sR5qP4oN3mL2kJ1iH';

  assert.equal(isValidRealAuthUid(realUid1), true);
  assert.equal(isValidRealAuthUid('local_abc123def'), false);
  assert.equal(isFakeBotLeaderboardName('Jangchi-E552'), true);
  assert.equal(isFakeBotLeaderboardName('TestPro'), true);
  assert.equal(isFakeBotLeaderboardName('OwnerAdmin'), true);
  assert.equal(isFakeBotLeaderboardName('VIP'), false);
  assert.equal(isFakeBotLeaderboardName('Amirxon'), false);

  const now = 1_700_000_000_000;
  const filtered = filterRealLeaderboardEntries(
    {
      local_abc123def: {
        uid: 'local_abc123def',
        nickname: 'LocalFake',
        rankPoints: 99999,
        totalTon: 500000,
      },
      [realUid1]: {
        uid: realUid1,
        nickname: 'Amirxon',
        equippedFighter: 'tank',
        rankPoints: 6800,
        realWins: 55,
        isZavoyevatel: true,
        totalTon: 1200000,
        bestWave: 18,
        updatedAt: now - 10_000,
      },
      [realUid2]: {
        uid: realUid2,
        nickname: 'Jangchi-E552',
        rankPoints: 50000,
        totalTon: 800000,
        updatedAt: now - 10_000,
      },
      [bannedUid]: {
        uid: bannedUid,
        nickname: 'CheaterPro',
        rankPoints: 99999,
        totalTon: 999999,
        updatedAt: now - 5_000,
      },
    },
    { [bannedUid]: true },
    realUid1,
    now
  );

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].uid, realUid1);
  assert.equal(filtered[0].isZavoyevatel, true);

  const top5 = selectZavoyevatelTop5([
    filtered[0],
    {
      uid: realUid2,
      nickname: 'LowWinsPlayer',
      equippedFighter: 'uchburchak',
      rankPoints: 6900,
      realWins: 49,
      totalTon: 900,
      bestWave: 5,
      updatedAt: now,
    } as LeaderboardEntry,
  ]);
  assert.equal(top5.length, 1);
  assert.equal(top5[0].uid, realUid1);

  const winLow = computeDuelRewards(true, 1000);
  const lossLow = computeDuelRewards(false, 1000);
  assert.equal(winLow.rewardTon, 250);
  assert.ok(winLow.rewardTon > lossLow.rewardTon);

  // Hardcore high-rank RP gain/loss at >= 3700 RP
  const highWin = computeDuelRewards(true, 4000);
  const highLoss = computeDuelRewards(false, 4000);
  assert.ok(highWin.rewardRp >= 8 && highWin.rewardRp <= 15);
  assert.ok(highLoss.rewardRp <= -25 && highLoss.rewardRp >= -45);
  assert.equal(computeHardcoreMatchRpDelta({ currentRp: 4000, won: true, baseGain: 40 }), 15);
  assert.equal(computeHardcoreMatchRpDelta({ currentRp: 4000, won: false, baseLoss: 35 }), -35);
  assert.equal(applySignedRpDelta(10, -35), 0);
  assert.equal(applySignedRpDelta(4000, -35), 3965);
});

test('4-digit playerId derivation never picks ADMIN_PLAYER_ID and Admin check restricts access strictly to #6603', () => {
  assert.equal(ADMIN_PLAYER_ID, '6603');
  assert.equal(ADMIN_SHORT_IDS.includes('6603'), true);
  assert.equal(normalizeShortId('#6603 '), '6603');
  assert.equal(isAdminPlayerId('6603'), true);
  assert.equal(isAdminPlayerId('#6603'), true);
  assert.equal(isAdminPlayerId('7777'), false);
  assert.equal(isAdminPlayerId('1234', { '1234': true }), true);
  assert.equal(isAdminPlayerId('1234', { '1234': false }), false);
  assert.equal(isValidShortPlayerId('1000'), true);
  assert.equal(isValidShortPlayerId('0999'), false);

  for (let i = 0; i < 40; i++) {
    const derived = deriveShortPlayerId(`uid_sample_${i}_xyz`);
    assert.equal(isValidShortPlayerId(derived), true);
    assert.notEqual(derived, ADMIN_PLAYER_ID);
  }
});

test('TON transfer validation, notifications, stealth Admin, timed bans, and admin overrides', () => {
  assert.equal(MIN_TON_TRANSFER, 1_000);
  assert.equal(MAX_TON_TRANSFER, 1_000_000_000);

  assert.equal(
    validateTonTransfer({
      senderBalance: 50_000,
      amount: 10_000,
      recipientId: '4829',
      senderId: '2048',
    }).ok,
    true
  );

  assert.equal(
    validateTonTransfer({
      senderBalance: 0,
      amount: 1_000_000_000,
      recipientId: '#6603',
      senderId: '6603',
      asAdminGrant: true,
    }).ok,
    true
  );

  assert.equal(
    formatTransferNotificationMessage('ton_transfer', 10_000, 'Amirxon', '2048'),
    "Sizga Amirxon (#2048) tomonidan +10,000 TON o'tkazildi!"
  );
  assert.equal(
    formatTransferNotificationMessage('snowy_gift_reward', 1_500_000, 'SNOWY GIFT', '0000'),
    'SNOWY GIFT (5,000,000 HP) mukofoti: hisobingizga +1,500,000 TON tushdi!'
  );

  assert.equal(isPublicAdminBadgeVisible(true, true), true);
  assert.equal(isPublicAdminBadgeVisible(true, false), false);

  const now = 1_700_000_000_000;
  assert.equal(isBanActive({ banned: true, banUntil: now + 60_000 }, now), true);
  assert.equal(isBanActive({ banned: true, banUntil: now - 1_000 }, now), false);
  assert.equal(formatBanRemaining(null, now), 'Umrbod');

  const directZav = computeNextRankOverrideRp(500, 10);
  assert.equal(directZav.rank.name, 'ZAVOYEVATEL (GLOBAL CHEMPION)');
  assert.equal(directZav.isZavoyevatel, true);
  assert.equal(directZav.rankPoints, 6500);
});

test('evaluatePubgRankRewards, evaluateZavoyevatelTop5, computeSnowyGiftRewards, countdown helpers, and 4-arg applyPlayerDamage', () => {
  // 4-arg applyPlayerDamage applies armor mitigation cleanly
  const armoredHit = applyPlayerDamage(100, 0, 100, 30);
  assert.equal(armoredHit.hp, 30);
  assert.equal(armoredHit.hullHit, true);

  // One-time tier milestone rewards
  const firstStep = evaluatePubgRankRewards(1690, 2250, []);
  assert.ok(firstStep.totalBonusTon >= 50_000);
  assert.ok(firstStep.nextClaimedTiers.includes('kumush'));
  assert.ok(firstStep.nextClaimedTiers.includes('oltin'));
  assert.equal(firstStep.event?.tier, 3);

  const repeatStep = evaluatePubgRankRewards(1690, 2250, firstStep.nextClaimedTiers);
  assert.equal(repeatStep.totalBonusTon, 0);

  // Countdown helpers & aliases
  assert.equal(getRemainingRpToAs(3900), 300);
  assert.equal(computeSeasonSoftResetRp(5800), 3100);
  assert.equal(computeSeasonSoftResetRp(6500), 3300);
  assert.equal(hasActiveZavoyevatel(true, undefined), true);
  assert.equal(hasActiveZavoyevatel(false, 10), true);
  assert.equal(hasActiveZavoyevatel(false, 7), false);
  assert.equal(formatHoursMinutesShort(3661_000), '1S 01D');
  assert.equal(formatMmSs(125_000), '02:05');
  assert.ok(formatSeasonCountdown(3 * 86400_000).startsWith('3K'));

  // Ban durations include 1 kun .. Umrbod
  assert.deepEqual(
    BAN_DURATION_OPTIONS.map((b) => b.label),
    ['1 kun', '3 kun', '7 kun', '30 kun', '1 yil', 'Umrbod']
  );

  // 48h TOP 5 Zavoyevatel selector map (requires >= 6500 RP and >= 50 realWins)
  const now = 1_700_000_000_000;
  const mockPlayers: LeaderboardEntry[] = Array.from({ length: 6 }, (_, i) => ({
    uid: `ValidAuthUidSample00000${i}XYZ`,
    playerId: String(1100 + i),
    shortId: String(1100 + i),
    nickname: `Champion${i}`,
    equippedFighter: 'tank',
    rankPoints: 6500 + (6 - i) * 100,
    realWins: 50 + (6 - i),
    totalTon: 1000,
    bestWave: 10,
    updatedAt: now,
  }));
  const top5Res = evaluateZavoyevatelTop5(mockPlayers, now);
  assert.equal(top5Res.holderUids.length, 5);
  assert.equal(Boolean(top5Res.holders[mockPlayers[5].uid]), false);

  // Snowy Gift rewards: Final Blow (50 RP) + TOP 1..3 (30 RP) + Active >= 50k participants (15 RP)
  const giftEntries = [
    { uid: 'u_top1', shortId: '1001', nickname: 'Top1', damage: 2_000_000, updatedAt: now - 10 },
    { uid: 'u_top2', shortId: '1002', nickname: 'Top2', damage: 1_500_000, updatedAt: now - 8 },
    { uid: 'u_top3', shortId: '1003', nickname: 'Top3', damage: 900_000, updatedAt: now - 6 },
    { uid: 'u_finisher', shortId: '1004', nickname: 'Finisher', damage: 80_000, updatedAt: now },
    { uid: 'u_active', shortId: '1005', nickname: 'Active', damage: 55_000, updatedAt: now - 2 },
    { uid: 'u_low', shortId: '1006', nickname: 'Low', damage: 10_000, updatedAt: now - 1 },
  ];
  const allocs = computeSnowyGiftRewards(giftEntries, 'u_finisher');
  const fin = allocs.find((a) => a.uid === 'u_finisher');
  const t1 = allocs.find((a) => a.uid === 'u_top1');
  const act = allocs.find((a) => a.uid === 'u_active');
  const low = allocs.find((a) => a.uid === 'u_low');
  assert.equal(fin?.rewardTon, 1_500_000);
  assert.equal(fin?.rewardRp, 50);
  assert.equal(t1?.rewardTon, 750_000);
  assert.equal(t1?.rewardRp, 30);
  assert.equal(act?.rewardTon, 200_000);
  assert.equal(act?.rewardRp, 15);
  assert.equal(low, undefined);

  // SnowyGift closed state switches to open after nextOpenAt
  const closedState = getSnowyGiftPhaseState(
    {
      roundId: 2,
      status: 'closed',
      currentHp: 0,
      maxHp: SNOWY_GIFT_MAX_HP,
      openedAt: now - 7200_000,
      closedAt: now - 1000,
      nextOpenAt: now + 3000_000,
    },
    now
  );
  assert.equal(closedState.phase, 'closed');
  assert.equal(closedState.currentHp, 0);
});

test('filterActiveSnowyGiftPlayers excludes self, stale (>15s), banned, and bot entries while normalizing Kopus & weapon state', () => {
  const now = 1_700_000_000_000;
  const selfUid = 'SelfRealAuthUid1234567890ABCD';
  const allyUid = 'AllyRealAuthUid1234567890WXYZ';
  const staleUid = 'StaleRealAuthUid1234567890LMN';
  const bannedUid = 'BanRealAuthUid1234567890QRSTU';

  const result = filterActiveSnowyGiftPlayers(
    {
      [selfUid]: {
        uid: selfUid,
        shortId: '6603',
        nickname: 'Admin',
        x: 900,
        y: 700,
        updatedAt: now - 1000,
      },
      [allyUid]: {
        uid: allyUid,
        shortId: '4512',
        nickname: 'Sardor',
        x: 1180,
        y: 860,
        angle: 1.2,
        hullAngle: 0.9,
        equippedFighter: 'tank',
        kopusId: 'kvant_kopus',
        kopusLevel: 4,
        winterTheme: true,
        hp: 150,
        maxHp: 220,
        shield: 420,
        maxShield: 620,
        rankPoints: 4800,
        rankTier: 10,
        isZavoyevatel: true,
        shootSeq: 7,
        shootAngle: 1.2,
        weaponKind: 'cannon_aoe',
        updatedAt: now - 2500,
      },
      [staleUid]: {
        uid: staleUid,
        shortId: '3344',
        nickname: 'Disconnected',
        x: 1000,
        y: 800,
        updatedAt: now - 16_500,
      },
      [bannedUid]: {
        uid: bannedUid,
        shortId: '9988',
        nickname: 'Cheater',
        x: 1000,
        y: 800,
        updatedAt: now - 1000,
      },
      local_fake_id: {
        uid: 'local_fake_id',
        shortId: '1111',
        nickname: 'GuestFake',
        updatedAt: now - 500,
      },
      BotUidRealLooking123456789012: {
        uid: 'BotUidRealLooking123456789012',
        shortId: '2222',
        nickname: 'Jangchi-E552',
        updatedAt: now - 500,
      },
    },
    selfUid,
    { [bannedUid]: { banned: true, banUntil: now + 60_000 } },
    now,
    15_000,
    24
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].uid, allyUid);
  assert.equal(result[0].shortId, '4512');
  assert.equal(result[0].nickname, 'Sardor');
  assert.equal(result[0].equippedFighter, 'tank');
  assert.equal(result[0].kopusId, 'kvant_kopus');
  assert.equal(result[0].kopusLevel, 4);
  assert.equal(result[0].isZavoyevatel, true);
  assert.equal(result[0].weaponKind, 'cannon_aoe');
  assert.equal(result[0].shootSeq, 7);
});

test('all 5 elite PUBG rank tiers map to calibrated banner strips in RANK_BANNER_CROP_SPECS', () => {
  const keys = ['toj', 'as', 'as_master', 'as_dominator', 'zavoyevatel'] as const;
  for (const key of keys) {
    const spec = RANK_BANNER_CROP_SPECS[key];
    assert.ok(spec);
    assert.ok(spec.cropW > 150 && spec.cropH >= 48);
    assert.ok(spec.ringCenterX > spec.cropX && spec.ringCenterX < spec.cropX + spec.cropW);
    assert.ok(spec.ringCenterY > spec.cropY && spec.ringCenterY < spec.cropY + spec.cropH);
  }
  assert.equal(RANK_TIERS[5].bannerKey, 'toj');
  assert.equal(RANK_TIERS[6].bannerKey, 'as');
  assert.equal(RANK_TIERS[7].bannerKey, 'as_master');
  assert.equal(RANK_TIERS[8].bannerKey, 'as_dominator');
  assert.equal(RANK_TIERS[9].bannerKey, 'zavoyevatel');
});

test('UC donate validation strictly restricts minting/deduction to Admin #6603 or admins map', () => {
  const denied = validateAdminUcAdjustment({
    adminId: '2048',
    targetId: '4512',
    deltaUc: 500,
  });
  assert.equal(denied.ok, false);
  assert.match(denied.error ?? '', /6603/);

  const granted = validateAdminUcAdjustment({
    adminId: '#6603',
    targetId: '#4512',
    deltaUc: 300,
  });
  assert.equal(granted.ok, true);
  assert.equal(granted.cleanTargetId, '4512');
  assert.equal(granted.deltaUc, 300);

  const deducted = validateAdminUcAdjustment({
    adminId: '6603',
    targetId: '4512',
    deltaUc: -150,
  });
  assert.equal(deducted.ok, true);
  assert.equal(deducted.deltaUc, -150);

  const customAdmin = validateAdminUcAdjustment({
    adminId: '7777',
    targetId: '4512',
    deltaUc: 200,
    adminsMap: { '7777': true },
  });
  assert.equal(customAdmin.ok, true);

  assert.equal(
    validateAdminUcAdjustment({ adminId: '6603', targetId: '4512', deltaUc: 0 }).ok,
    false
  );
  assert.equal(
    validateAdminUcAdjustment({ adminId: '6603', targetId: '0999', deltaUc: 100 }).ok,
    false
  );

  assert.equal(
    formatTransferNotificationMessage('admin_uc_grant', 500, 'Admin', '6603'),
    'Administrator (#6603) tomonidan sizga +500 UC donat qilindi!'
  );
  assert.equal(
    formatTransferNotificationMessage('admin_uc_deduct', 120, 'Admin', '6603'),
    'Administrator (#6603) tomonidan balansingizdan -120 UC yechildi.'
  );
  assert.equal(
    formatTransferNotificationMessage('bonus_pass_freeze', 0, 'Admin', '6603', 'frozen'),
    'BONUS PASS vaqti Administrator (#6603) tomonidan YAXLATILDI (to‘xtatildi).'
  );
});

test('Bonus Pass 7-day cycle, Admin freeze (YAXLATISH), cycle vehicle locks, permanent ownership, and milestone claims', () => {
  assert.equal(BONUS_PASS_THEMES.length, 3);
  assert.equal(VEHICLE_LIST.length, 2);
  const now = 1_700_000_000_000;

  // Live countdown & expiration
  const liveState = computeBonusPassState(
    {
      cycleId: 1,
      startedAt: now,
      endsAt: now + BONUS_PASS_CYCLE_MS,
      frozen: false,
      frozenRemainingMs: 0,
      updatedAt: now,
    },
    now + 3600_000
  );
  assert.equal(liveState.frozen, false);
  assert.equal(liveState.expired, false);
  assert.equal(liveState.remainingMs, BONUS_PASS_CYCLE_MS - 3600_000);
  assert.equal(getBonusPassThemeForCycle(1).cycleIndex, 0);

  // Frozen Bonus Pass pauses timer and never expires even past endsAt
  const frozenState = computeBonusPassState(
    {
      cycleId: 1,
      startedAt: now,
      endsAt: now + 5000,
      frozen: true,
      frozenRemainingMs: 120_000,
      updatedAt: now,
    },
    now + 999_999
  );
  assert.equal(frozenState.frozen, true);
  assert.equal(frozenState.expired, false);
  assert.equal(frozenState.remainingMs, 120_000);

  // Cycle 2 features only qizil_v12_hypercar; unowned kumush_hypercar locks, owned kumush_hypercar stays unlocked!
  const unownedLock = isVehicleAvailableInCycle('kumush_hypercar', 2, DEFAULT_VEHICLE_PROGRESS);
  assert.equal(unownedLock.available, false);
  assert.equal(unownedLock.lockedReason, 'BU MASHINA MUDDATI TUGAGAN — BONUS PASS YANGILANDI');

  const pCycle2Unowned = purchaseOrEquipVehicle('kumush_hypercar', makeProgress({ uc: 2000 }), 2);
  assert.equal(pCycle2Unowned.ok, false);
  assert.equal(pCycle2Unowned.error, 'BU MASHINA MUDDATI TUGAGAN — BONUS PASS YANGILANDI');

  const ownedInCycle1 = makeProgress({
    uc: 2000,
    vehicles: {
      owned: ['kumush_hypercar'],
      equipped: null,
      levels: {
        kumush_hypercar: 2,
        qizil_v12_hypercar: 1,
        bentley_gt_speed: 1,
        bentley_bentayga_v8: 1,
      },
    },
  });
  const ownedAvailInCycle2 = isVehicleAvailableInCycle('kumush_hypercar', 2, ownedInCycle1.vehicles);
  assert.equal(ownedAvailInCycle2.available, true);
  assert.equal(ownedAvailInCycle2.isOwned, true);

  const reEquipInCycle2 = purchaseOrEquipVehicle('kumush_hypercar', ownedInCycle1, 2);
  assert.equal(reEquipInCycle2.ok, true);
  assert.equal(reEquipInCycle2.costUc, 0);
  assert.equal(reEquipInCycle2.progress.vehicles?.equipped, 'kumush_hypercar');

  // Cycle milestone claim only succeeds once per cycleId
  const claim1 = claimBonusPassCycleReward(makeProgress({ totalTon: 100 }), 1);
  assert.equal(claim1.ok, true);
  assert.equal(claim1.bonusTon, BONUS_PASS_THEMES[0].milestoneBonusTon);
  assert.equal(claim1.progress.totalTon, 100 + BONUS_PASS_THEMES[0].milestoneBonusTon);
  const claimDup = claimBonusPassCycleReward(claim1.progress, 1);
  assert.equal(claimDup.ok, false);
});

test('Hypercar purchases, LVL 1->4 upgrades, LVL 4 Mach trail unlock, unequip, stats stacking, and UC cloud merge', () => {
  let p = makeProgress({ uc: 2000 });
  const unlockRed = purchaseOrEquipVehicle('qizil_v12_hypercar', p, 1);
  assert.equal(unlockRed.ok, true);
  assert.equal(unlockRed.costUc, VEHICLE_CLASSES.qizil_v12_hypercar.unlockCostUc);
  p = unlockRed.progress;
  assert.equal(p.uc, 2000 - 450);
  assert.equal(p.vehicles?.equipped, 'qizil_v12_hypercar');
  assert.equal(getVehicleStats(p.vehicles).hasLvl4Trail, false);

  // Upgrade LVL 1 -> 2 -> 3 -> 4 with deterministic 10% cashback (gross 250 + 500 + 750 = 1500 UC, cashback 25 + 50 + 75 = 150 UC)
  let totalCashbackUc = 0;
  for (let expectedNext = 2; expectedNext <= 4; expectedNext++) {
    const stepCost = getVehicleUpgradeCostUc('qizil_v12_hypercar', expectedNext - 1);
    const upg = upgradeVehicleLevel('qizil_v12_hypercar', p, 10);
    assert.equal(upg.ok, true);
    assert.equal(upg.costUc, stepCost);
    assert.equal(upg.discountPct, 10);
    assert.equal(upg.cashbackAmount, Math.round(stepCost * 0.1));
    assert.equal(upg.newLevel, expectedNext);
    totalCashbackUc += upg.cashbackAmount;
    p = upg.progress;
  }
  assert.equal(p.uc, 50 + totalCashbackUc);
  assert.equal(upgradeVehicleLevel('qizil_v12_hypercar', p).ok, false);

  const vStats = getVehicleStats(p.vehicles);
  assert.equal(vStats.level, 4);
  assert.equal(vStats.hasLvl4Trail, true);

  const playerStats = createInitialPlayerStats(
    'uchburchak',
    p.permanentUpgrades,
    p.kopus,
    p.vehicles
  );
  assert.equal(playerStats.equippedVehicle, 'qizil_v12_hypercar');
  assert.equal(playerStats.vehicleLevel, 4);
  assert.ok(playerStats.speed > FIGHTER_CLASSES.uchburchak.speed);
  assert.ok(playerStats.maxShield > vStats.shieldBonus);
  assert.ok(playerStats.damageMultiplier > 1);

  const unequipped = unequipVehicle(p);
  assert.equal(unequipped.vehicles?.equipped, null);
  assert.equal(normalizeVehicleProgress(unequipped.vehicles).owned.includes('qizil_v12_hypercar'), true);

  // Cloud merge honors adminUcUpdatedAt precedence and preserves owned/upgraded vehicles
  const local = makeProgress({ uc: 50, adminUcUpdatedAt: 1000, updatedAt: 5000 });
  const cloud = makeProgress({
    uc: 950,
    adminUcUpdatedAt: 2000,
    updatedAt: 4000,
    vehicles: p.vehicles,
    bonusPassClaimedCycles: [1],
  });
  const merged = mergeCloudAndLocalProgress(local, cloud);
  assert.equal(merged.uc, 950);
  assert.equal(merged.vehicles?.levels.qizil_v12_hypercar, 4);
  assert.deepEqual(merged.bonusPassClaimedCycles, [1]);

  // Verify exact .glb paths in /assets/aistudio/ + armorBonusPct scaling
  assert.equal(VEHICLE_CLASSES.kumush_hypercar.modelGlbPath, '/assets/aistudio/2014_pagani_huayra.glb');
  assert.equal(
    VEHICLE_CLASSES.qizil_v12_hypercar.modelGlbPath,
    '/assets/aistudio/lamborghini_aventador_svj_pubg.glb'
  );
  assert.equal(VEHICLE_CLASSES.kumush_hypercar.name, 'KUMUSH JANGCHI HYPERCAR');
  assert.equal(VEHICLE_CLASSES.qizil_v12_hypercar.name, 'QIZIL V12 JANGCHI HYPERCAR');
  assert.equal(VEHICLE_CLASSES.kumush_hypercar.previewImages.length, 4);
  assert.equal(VEHICLE_CLASSES.qizil_v12_hypercar.previewImages.length, 5);
  assert.ok(VEHICLE_CLASSES.kumush_hypercar.topDownImage.includes('13-37-59'));
  assert.ok(VEHICLE_CLASSES.qizil_v12_hypercar.topDownImage.includes('13-38-24'));
  assert.equal(new Set(VEHICLE_CLASSES.kumush_hypercar.previewImages.map((i) => i.src)).size, 4);
  assert.equal(new Set(VEHICLE_CLASSES.qizil_v12_hypercar.previewImages.map((i) => i.src)).size, 5);
  assert.ok(vStats.armorBonusPct > 0);
  assert.ok(playerStats.armorReductionPct > getVehicleStats(null).armorBonusPct);
});

test('5%-15% Upgrade Cashback (SKITKA / QAYTIM) works across Permanent Upgrades, Kopus, and Hypercars', () => {
  assert.equal(rollUpgradeDiscountPct(() => 0), UPGRADE_DISCOUNT_MIN_PCT);
  assert.equal(rollUpgradeDiscountPct(() => 0.999), UPGRADE_DISCOUNT_MAX_PCT);
  assert.equal(computeUpgradeCashback(1000, 12), 120);
  assert.equal(
    formatUpgradeCashbackMessage({ discountPct: 12, cashbackAmount: 120, currency: 'TON' }),
    'KUCHAYTIRISH SKITKASI: 12% (+120 TON O‘ZINGIZGA QAYTARILDI)!'
  );

  // Permanent upgrade cashback refund
  const permStart = makeProgress({ totalTon: 500 });
  const permUpg = purchasePermanentUpgrade('qurol_zarar', permStart, 10);
  assert.equal(permUpg.ok, true);
  assert.equal(permUpg.discountPct, 10);
  assert.equal(permUpg.cashbackAmount, computeUpgradeCashback(permUpg.cost, 10));
  assert.equal(permUpg.progress.totalTon, 500 - permUpg.cost + permUpg.cashbackAmount);

  // Kopus armor upgrade cashback refund
  const kopusStart = makeProgress({ totalTon: 1000 });
  const kopusUpg = upgradeKopusArmor('standart_qalqon', kopusStart, 15);
  assert.equal(kopusUpg.ok, true);
  assert.equal(kopusUpg.discountPct, 15);
  assert.equal(kopusUpg.cashbackAmount, computeUpgradeCashback(kopusUpg.cost, 15));
  assert.equal(kopusUpg.progress.totalTon, 1000 - kopusUpg.cost + kopusUpg.cashbackAmount);

  // Random bounds always stay within 5%..15%
  for (let i = 0; i < 20; i++) {
    const u = upgradeKopusArmor('standart_qalqon', kopusStart);
    assert.ok(u.discountPct >= 5 && u.discountPct <= 15);
    assert.ok(u.cashbackAmount >= 1);
  }
});

test('Kunlik sovg‘alar (7-Day 24h cycle) grants exact TON/UC schedule, enforces 24h cooldown, wraps day 7->1, and migrates accounts', () => {
  assert.equal(DAILY_REWARD_SCHEDULE.length, 7);
  assert.deepEqual(
    DAILY_REWARD_SCHEDULE.map((s) => [s.day, s.currency, s.amount]),
    [
      [1, 'TON', 100_000],
      [2, 'TON', 175_000],
      [3, 'UC', 100],
      [4, 'TON', 250_000],
      [5, 'TON', 375_000],
      [6, 'UC', 100],
      [7, 'TON', 550_000],
    ]
  );

  // Legacy / existing accounts without dailyRewards auto-initialize to streakDay 1, ready immediately
  assert.deepEqual(normalizeDailyRewards(null), DEFAULT_DAILY_REWARDS);
  const t0 = 1_700_000_000_000;
  let prog = makeProgress({ totalTon: 0, uc: 0, dailyRewards: undefined });
  assert.equal(getDailyRewardStatus(prog.dailyRewards, t0).canClaim, true);

  let expectedTon = 0;
  let expectedUc = 0;
  for (let day = 1; day <= 7; day++) {
    const claimTime = t0 + (day - 1) * DAILY_REWARD_COOLDOWN_MS;
    const res = claimDailyRewardProgress(prog, claimTime);
    assert.equal(res.ok, true);
    assert.equal(res.claimedStep.day, day);
    if (res.claimedStep.currency === 'TON') expectedTon += res.claimedStep.amount;
    else expectedUc += res.claimedStep.amount;
    prog = res.progress;

    // Immediate re-claim within 24h must fail cleanly
    const tooEarly = claimDailyRewardProgress(prog, claimTime + 60_000);
    assert.equal(tooEarly.ok, false);
  }

  assert.equal(expectedTon, 1_450_000);
  assert.equal(expectedUc, 200);
  assert.equal(prog.totalTon, 1_450_000);
  assert.equal(prog.uc, 200);
  assert.equal(prog.dailyRewards?.streakDay, 1);

  // Migration merge preserves higher claimed progress and redeemedCodes across new & existing accounts
  const legacyLocal = makeProgress({ dailyRewards: undefined, redeemedCodes: undefined });
  const cloudProg = makeProgress({
    dailyRewards: { streakDay: 3, lastClaimAt: t0 + DAILY_REWARD_COOLDOWN_MS },
    redeemedCodes: { KIBER2026: t0 },
  });
  const merged = mergeCloudAndLocalProgress(legacyLocal, cloudProg);
  assert.equal(merged.dailyRewards?.streakDay, 3);
  assert.equal(merged.redeemedCodes?.KIBER2026, t0);
});

test('Admin (#6603) Promo Code builder validation, rewards (TON/UC/Kopus/Hypercar/BonusPass), single-use and limit checks', () => {
  assert.equal(normalizePromoCodeString(' kiber-2026! '), 'KIBER-2026');
  assert.equal(
    validatePromoCodeForBuild({
      code: 'AB',
      rewardTon: 5000,
      rewardUc: 0,
      rewardKopusId: null,
      rewardVehicleBonus: null,
      maxUses: 10,
    }).ok,
    false
  );
  assert.equal(
    validatePromoCodeForBuild({
      code: 'TEST2026',
      rewardTon: 0,
      rewardUc: 0,
      rewardKopusId: null,
      rewardVehicleBonus: null,
      maxUses: 10,
    }).ok,
    false
  );

  const now = 1_700_500_000_000;
  const promo: PromoCodeDef = {
    code: 'VIP6603',
    rewardTon: 50_000,
    rewardUc: 300,
    rewardKopusId: 'kvant_kopus',
    rewardVehicleBonus: 'bonus_pass_unlock',
    maxUses: 5,
    usedCount: 0,
    active: true,
    createdAt: now - 1000,
    createdBy: ADMIN_PLAYER_ID,
    expiresAt: now + 3600_000,
  };

  const basePlayer = makeProgress({ totalTon: 1000, uc: 0 });
  const redeemed = applyPromoCodeRewardsToProgress({
    promo,
    progress: basePlayer,
    uid: 'uid_real_1',
    activeCycleId: 1,
    nowMs: now,
  });
  assert.equal(redeemed.ok, true);
  assert.equal(redeemed.rewardUc, 300);
  assert.ok(redeemed.rewardTon >= 50_000);
  assert.equal(redeemed.progress.uc, 300);
  assert.equal(redeemed.progress.kopus?.equipped, 'kvant_kopus');
  assert.equal(redeemed.progress.kopus?.owned.includes('kvant_kopus'), true);
  assert.equal(redeemed.progress.vehicles?.owned.length, 2);
  assert.equal(Boolean(redeemed.progress.redeemedCodes?.VIP6603), true);

  // Second redemption by same user must be rejected
  const dup = applyPromoCodeRewardsToProgress({
    promo: { ...promo, usedCount: 1, redeemedBy: { uid_real_1: now } },
    progress: redeemed.progress,
    uid: 'uid_real_1',
    activeCycleId: 1,
    nowMs: now + 1000,
  });
  assert.equal(dup.ok, false);

  // Expired, paused, and maxUses reached must all be rejected
  const expiredRes = applyPromoCodeRewardsToProgress({
    promo: { ...promo, expiresAt: now - 1 },
    progress: basePlayer,
    uid: 'uid_real_2',
    nowMs: now,
  });
  assert.equal(expiredRes.ok, false);

  const pausedRes = applyPromoCodeRewardsToProgress({
    promo: { ...promo, active: false },
    progress: basePlayer,
    uid: 'uid_real_2',
    nowMs: now,
  });
  assert.equal(pausedRes.ok, false);

  const exhaustedRes = applyPromoCodeRewardsToProgress({
    promo: { ...promo, usedCount: 5, maxUses: 5 },
    progress: basePlayer,
    uid: 'uid_real_2',
    nowMs: now,
  });
  assert.equal(exhaustedRes.ok, false);
  assert.deepEqual(normalizeRedeemedCodes({ ' test ': now }), { TEST: now });

  // Unlimited promo code ignores maxUses=0 even with high usedCount, yet stays 1x per account
  assert.equal(
    validatePromoCodeForBuild({
      code: 'CHEKSIZ2026',
      rewardTon: 50_000,
      rewardUc: 0,
      rewardKopusId: null,
      rewardVehicleBonus: null,
      maxUses: 0,
      unlimitedUses: true,
    }).ok,
    true
  );

  const unlimitedPromo: PromoCodeDef = {
    code: 'CHEKSIZ2026',
    rewardTon: 50_000,
    rewardUc: 100,
    rewardKopusId: null,
    rewardVehicleBonus: null,
    maxUses: 0,
    unlimitedUses: true,
    usedCount: 99_999,
    active: true,
    createdAt: now - 1000,
    createdBy: ADMIN_PLAYER_ID,
    expiresAt: null,
  };
  const unlimPlayer1 = applyPromoCodeRewardsToProgress({
    promo: unlimitedPromo,
    progress: basePlayer,
    uid: 'uid_unlim_1',
    nowMs: now,
  });
  assert.equal(unlimPlayer1.ok, true);
  assert.equal(unlimPlayer1.progress.totalTon, 51_000);
  assert.equal(unlimPlayer1.progress.uc, 100);

  const unlimPlayer1Dup = applyPromoCodeRewardsToProgress({
    promo: { ...unlimitedPromo, redeemedBy: { uid_unlim_1: now } },
    progress: unlimPlayer1.progress,
    uid: 'uid_unlim_1',
    nowMs: now + 1000,
  });
  assert.equal(unlimPlayer1Dup.ok, false);

  const unlimPlayer2 = applyPromoCodeRewardsToProgress({
    promo: { ...unlimitedPromo, usedCount: 100_000, redeemedBy: { uid_unlim_1: now } },
    progress: basePlayer,
    uid: 'uid_unlim_2',
    nowMs: now + 1000,
  });
  assert.equal(unlimPlayer2.ok, true);
});

test('144Hz deltaTime helpers stay exact and frame-rate independent across 60 FPS, 144 FPS, and 240 FPS', () => {
  // Unlocks 144Hz and 240Hz frame steps without flooring to 60Hz, while bounding background stalls
  assert.ok(Math.abs(clampFrameDeltaTime(1 / 144) - 1 / 144) < 1e-9);
  assert.ok(Math.abs(clampFrameDeltaTime(1 / 240) - 1 / 240) < 1e-9);
  assert.equal(clampFrameDeltaTime(0.5), 0.05);
  assert.equal(clampFrameDeltaTime(Number.NaN), 1 / 60);

  // Exponential damping produces identical value after 1.0s regardless of 60Hz vs 144Hz step rate
  let v60 = 0;
  for (let i = 0; i < 60; i++) {
    v60 = dampExp(v60, 100, 9.5, 1 / 60);
  }
  let v144 = 0;
  for (let i = 0; i < 144; i++) {
    v144 = dampExp(v144, 100, 9.5, 1 / 144);
  }
  let v240 = 0;
  for (let i = 0; i < 240; i++) {
    v240 = dampExp(v240, 100, 9.5, 1 / 240);
  }
  assert.ok(Math.abs(v60 - v144) < 1e-6);
  assert.ok(Math.abs(v144 - v240) < 1e-6);

  // Shortest-arc angle damping wraps cleanly across +-PI boundary
  let a60 = Math.PI - 0.25;
  let a144 = Math.PI - 0.25;
  const targetAngle = -Math.PI + 0.25; // +0.5 rad shortest arc across wrap
  for (let i = 0; i < 30; i++) a60 = dampAngleExp(a60, targetAngle, 12, 1 / 60);
  for (let i = 0; i < 72; i++) a144 = dampAngleExp(a144, targetAngle, 12, 1 / 144);
  assert.ok(Math.abs(a60 - a144) < 1e-6);
  assert.ok(a144 > Math.PI - 0.25); // stepped clockwise across +PI, not backwards through 0

  // Per-frame-60 decay matches across 60Hz and 144Hz
  let d60 = 500;
  for (let i = 0; i < 60; i++) d60 = decayPerFrame60(d60, 0.85, 1 / 60);
  let d144 = 500;
  for (let i = 0; i < 144; i++) d144 = decayPerFrame60(d144, 0.85, 1 / 144);
  assert.ok(Math.abs(d60 - d144) < 1e-6);

  // Remote multiplayer velocity estimation caps spikes and flags large teleports
  const smooth = computeClampedRemoteVelocity(100, 100, 140, 100, 0.1, 0, 0);
  assert.equal(smooth.snapped, false);
  assert.ok(smooth.vx > 200 && smooth.vx < 400);

  const capped = computeClampedRemoteVelocity(0, 0, 200, 0, 0.02, 0, 0, 950);
  assert.equal(capped.snapped, false);
  assert.ok(Math.hypot(capped.vx, capped.vy) <= 950);

  const teleport = computeClampedRemoteVelocity(0, 0, 400, 0, 0.1, 100, 100);
  assert.equal(teleport.snapped, true);
  assert.equal(teleport.vx, 0);
});

test('BENTLEY KAYS weighted case, 50->50->100->150 UC pricing, 15-day freeze/archive, CAR ID & SUPER CAR triple unlock', () => {
  assert.equal(BENTLEY_CASE_ITEMS.length, 10);
  assert.equal(SUPERCAR_VEHICLE_LIST.length, 2);
  assert.equal(BENTLEY_CASE_BASE_UC, 50);

  // Spin cost schedule: 0->50, 1->50, 2->100, 3->150, 4->200
  assert.equal(getBentleyCaseSpinCostUc(0), 50);
  assert.equal(getBentleyCaseSpinCostUc(1), 50);
  assert.equal(getBentleyCaseSpinCostUc(2), 100);
  assert.equal(getBentleyCaseSpinCostUc(3), 150);
  assert.equal(getBentleyCaseSpinCostUc(4), 200);

  // Cycle reset resets effective spin count back to 0 (50 UC)
  assert.equal(getEffectiveBentleySpins({ bentleyCaseSpins: 5, bentleyCaseCycleId: 1 }, 1), 5);
  assert.equal(getEffectiveBentleySpins({ bentleyCaseSpins: 5, bentleyCaseCycleId: 1 }, 2), 0);

  // 15-day state: live, frozen, expired, archived
  const now = 1_710_000_000_000;
  const activeState = computeBentleyCaseState(
    { cycleId: 1, startedAt: now, endsAt: now + BENTLEY_CASE_DURATION_MS, frozen: false, archived: false, updatedAt: now },
    now + 3600_000
  );
  assert.equal(activeState.canSpin, true);
  assert.equal(activeState.expired, false);
  assert.ok(formatBentleyCountdown(activeState.remainingMs).includes('14 kun'));

  const frozenState = computeBentleyCaseState(
    { cycleId: 1, startedAt: now, endsAt: now + 1000, frozen: true, frozenRemainingMs: 120_000, archived: false, updatedAt: now },
    now + 999_999
  );
  assert.equal(frozenState.frozen, true);
  assert.equal(frozenState.canSpin, false);
  assert.equal(frozenState.expired, false);

  const expiredState = computeBentleyCaseState(
    { cycleId: 1, startedAt: now - BENTLEY_CASE_DURATION_MS, endsAt: now - 1000, frozen: false, archived: false, updatedAt: now - 1000 },
    now
  );
  assert.equal(expiredState.expired, true);
  assert.equal(expiredState.archived, true);
  assert.equal(expiredState.canSpin, false);

  // Weighted roll returns valid items across probability spectrum
  assert.equal(rollBentleyCaseItem(() => 0).id, 'bentley_gt_speed');
  assert.equal(rollBentleyCaseItem(() => 0.9999).id, BENTLEY_CASE_ITEMS[BENTLEY_CASE_ITEMS.length - 1].id);

  // Applying spins: 1st spin costs 50 UC, 2nd costs 50 UC, 3rd costs 100 UC
  let prog = makeProgress({ uc: 500, totalTon: 1000, carIdCount: 0 });
  const tonItem = BENTLEY_CASE_ITEMS.find((i) => i.id === 'ton_1500')!;
  const carIdItem = BENTLEY_CASE_ITEMS.find((i) => i.id === 'car_id_coupon')!;
  const gtItem = BENTLEY_CASE_ITEMS.find((i) => i.id === 'bentley_gt_speed')!;

  const s1 = applyBentleyCaseSpinResult(prog, tonItem, 1, now);
  assert.equal(s1.ok, true);
  assert.equal(s1.costUc, 50);
  assert.equal(s1.wonTon, 1500);
  prog = s1.progress;

  const s2 = applyBentleyCaseSpinResult(prog, carIdItem, 1, now);
  assert.equal(s2.ok, true);
  assert.equal(s2.costUc, 50);
  assert.equal(s2.wonCarId, 1);
  assert.equal(s2.progress.carIdCount, 1);
  prog = s2.progress;

  const s3 = applyBentleyCaseSpinResult(prog, gtItem, 1, now);
  assert.equal(s3.ok, true);
  assert.equal(s3.costUc, 100);
  assert.equal(s3.unlockedVehicleId, 'bentley_gt_speed');
  assert.equal(s3.progress.vehicles?.equipped, 'bentley_gt_speed');
  prog = s3.progress;

  // Duplicate Bentley win converts into TON compensation
  const s4 = applyBentleyCaseSpinResult(prog, gtItem, 1, now);
  assert.equal(s4.ok, true);
  assert.equal(s4.costUc, 150);
  assert.equal(s4.duplicateConverted, true);
  assert.equal(s4.wonTon, 500_000);
  prog = s4.progress;

  // Supercars are exempt from 7-day Bonus Pass cycle locks
  assert.equal(isVehicleAvailableInCycle('bentley_bentayga_v8', 99, DEFAULT_VEHICLE_PROGRESS).available, true);

  // Unlock Bentley Bentayga V8 via 1x CAR ID coupon
  const exCarId = purchaseOrExchangeSupercar('bentley_bentayga_v8', 'car_id', prog, now);
  assert.equal(exCarId.ok, true);
  assert.equal(exCarId.progress.carIdCount, 0);
  assert.equal(exCarId.progress.vehicles?.equipped, 'bentley_bentayga_v8');
  assert.equal(
    VEHICLE_CLASSES.bentley_bentayga_v8.modelGlbPath,
    '/assets/aistudio/2018_bentley_bentayga_v8.glb'
  );
  assert.equal(
    VEHICLE_CLASSES.bentley_gt_speed.modelGlbPath,
    '/assets/aistudio/2025_bentley_continental_gt_speed.glb'
  );

  // Unlock via TON (1 MLRD TON = 1,000,000,000 TON) & UC for fresh accounts
  assert.equal(VEHICLE_CLASSES.bentley_gt_speed.unlockCostTon, 1_000_000_000);
  assert.equal(VEHICLE_CLASSES.bentley_bentayga_v8.unlockCostTon, 1_000_000_000);
  assert.equal(formatSupercarTonLabel(VEHICLE_CLASSES.bentley_gt_speed.unlockCostTon ?? 0), '1 MLRD TON');
  assert.equal(formatSupercarTonLabel(VEHICLE_CLASSES.bentley_bentayga_v8.unlockCostTon ?? 0), '1 MLRD TON');

  const tonInsufficient = purchaseOrExchangeSupercar(
    'bentley_gt_speed',
    'ton',
    makeProgress({ totalTon: 1_200_000 }),
    now
  );
  assert.equal(tonInsufficient.ok, false);
  assert.match(tonInsufficient.error ?? '', /1 MLRD TON/);

  const tonBuyer = purchaseOrExchangeSupercar(
    'bentley_gt_speed',
    'ton',
    makeProgress({ totalTon: 1_500_000_000 }),
    now
  );
  assert.equal(tonBuyer.ok, true);
  assert.equal(tonBuyer.progress.totalTon, 500_000_000);

  const secondTonBuyer = purchaseOrExchangeSupercar(
    'bentley_bentayga_v8',
    'ton',
    makeProgress({ totalTon: 1_200_000_000 }),
    now
  );
  assert.equal(secondTonBuyer.ok, true);
  assert.equal(secondTonBuyer.progress.totalTon, 200_000_000);

  const ucBuyer = purchaseOrExchangeSupercar(
    'bentley_bentayga_v8',
    'uc',
    makeProgress({ uc: 2_500 }),
    now
  );
  assert.equal(ucBuyer.ok, true);
  assert.equal(ucBuyer.progress.uc, 2_500 - VEHICLE_CLASSES.bentley_bentayga_v8.unlockCostUc);

  // Cloud merge syncs carIdCount & bentleyCaseCycleId/Spins cleanly
  const merged = mergeCloudAndLocalProgress(
    makeProgress({ carIdCount: 1, bentleyCaseSpins: 2, bentleyCaseCycleId: 1 }),
    makeProgress({ carIdCount: 3, bentleyCaseSpins: 1, bentleyCaseCycleId: 2 })
  );
  assert.equal(merged.carIdCount, 3);
  assert.equal(merged.bentleyCaseCycleId, 2);
  assert.equal(merged.bentleyCaseSpins, 1);
});

test('Social links point Telegram channel to @KAMETA_YOUTUBE', () => {
  assert.equal(SOCIAL_LINKS.telegramChannel, 'https://t.me/KAMETA_YOUTUBE');
  assert.equal(SOCIAL_LINKS.telegramChannelUsername, '@KAMETA_YOUTUBE');
});

test('Admin (#6603) CAR ID transfer validation, cloud merge precedence, and Uzbek notifications', () => {
  // Non-admin blocked strictly
  const nonAdmin = validateAdminCarIdAdjustment({
    adminId: '4512',
    targetId: '2233',
    deltaCarId: 2,
  });
  assert.equal(nonAdmin.ok, false);
  assert.match(nonAdmin.error ?? '', /6603/);

  // Invalid short ID blocked
  const badTarget = validateAdminCarIdAdjustment({
    adminId: '6603',
    targetId: '0999',
    deltaCarId: 2,
  });
  assert.equal(badTarget.ok, false);

  // Zero amount blocked
  const zeroAmt = validateAdminCarIdAdjustment({
    adminId: '6603',
    targetId: '2233',
    deltaCarId: 0,
  });
  assert.equal(zeroAmt.ok, false);

  // Valid admin grant & deduction
  const grant = validateAdminCarIdAdjustment({
    adminId: '6603',
    targetId: '2233',
    deltaCarId: 3,
  });
  assert.equal(grant.ok, true);
  assert.equal(grant.cleanTargetId, '2233');
  assert.equal(grant.deltaCarId, 3);

  const deduct = validateAdminCarIdAdjustment({
    adminId: '6603',
    targetId: '2233',
    deltaCarId: -1,
  });
  assert.equal(deduct.ok, true);
  assert.equal(deduct.deltaCarId, -1);

  // Admin CAR ID cloud merge precedence allows authoritative admin additions & deductions
  const merged = mergeCloudAndLocalProgress(
    makeProgress({ carIdCount: 5, adminCarIdUpdatedAt: 1000, updatedAt: 5000 }),
    makeProgress({ carIdCount: 2, adminCarIdUpdatedAt: 2000, updatedAt: 3000 })
  );
  assert.equal(merged.carIdCount, 2);
  assert.equal(merged.adminCarIdUpdatedAt, 2000);

  // Uzbek notification messages
  assert.match(
    formatTransferNotificationMessage('admin_car_id_grant', 3, 'Administrator', '6603'),
    /\+3 ta CAR ID/
  );
  assert.match(
    formatTransferNotificationMessage('admin_car_id_deduct', 1, 'Administrator', '6603'),
    /-1 ta CAR ID/
  );
});

test('3D vehicle wheel kinematics spin proportionally to speed & direction, stay frame-rate independent (60/144/240 FPS), steer/drift, and stop cleanly when stationary', () => {
  // Stationary vehicle stops spinning cleanly and centers steering
  const parked = computeWheelKinematicsStep({
    vx: 1.5,
    vy: -1.0,
    hullAngle: 0,
    prevHullAngle: 0,
    dt: 1 / 144,
    currentSpinAngle: 1.25,
    currentSteerAngle: 0.2,
    currentDriftIntensity: 0.4,
    boosting: false,
  });
  assert.equal(parked.isSpinning, false);
  assert.equal(parked.angularSpeed, 0);
  assert.equal(parked.spinAngle, 1.25);
  assert.ok(parked.steerAngle < 0.2);
  assert.ok(parked.driftIntensity < 0.4);

  // Forward vs Reverse spin produce exact opposite angular speeds
  const fwd = computeWheelKinematicsStep({
    vx: 280,
    vy: 0,
    hullAngle: 0,
    prevHullAngle: 0,
    dt: 1 / 144,
    currentSpinAngle: 0,
    currentSteerAngle: 0,
  });
  const rev = computeWheelKinematicsStep({
    vx: -280,
    vy: 0,
    hullAngle: 0,
    prevHullAngle: 0,
    dt: 1 / 144,
    currentSpinAngle: 0,
    currentSteerAngle: 0,
  });
  assert.equal(fwd.isSpinning, true);
  assert.ok(fwd.angularSpeed > 0);
  assert.ok(rev.angularSpeed < 0);
  assert.ok(Math.abs(fwd.angularSpeed + rev.angularSpeed) < 1e-6);

  // Faster speed produces proportionally higher wheel angular speed
  const fast = computeWheelKinematicsStep({
    vx: 560,
    vy: 0,
    hullAngle: 0,
    prevHullAngle: 0,
    dt: 1 / 144,
    currentSpinAngle: 0,
    currentSteerAngle: 0,
  });
  assert.ok(Math.abs(fast.angularSpeed / fwd.angularSpeed - 2) < 1e-4);

  // Frame-rate independence across 60 FPS, 144 FPS, and 240 FPS over 0.5 seconds
  const simulateSpin = (fps: number): number => {
    const dt = 1 / fps;
    const steps = Math.round(0.5 * fps);
    let spin = 0;
    let steer = 0;
    let drift = 0;
    for (let i = 0; i < steps; i++) {
      const out = computeWheelKinematicsStep({
        vx: 320,
        vy: 0,
        hullAngle: 0,
        prevHullAngle: 0,
        dt,
        currentSpinAngle: spin,
        currentSteerAngle: steer,
        currentDriftIntensity: drift,
        boosting: false,
      });
      spin = out.spinAngle;
      steer = out.steerAngle;
      drift = out.driftIntensity;
    }
    return spin;
  };
  const spin60 = simulateSpin(60);
  const spin144 = simulateSpin(144);
  const spin240 = simulateSpin(240);
  assert.ok(Math.abs(spin60 - spin144) < 0.05);
  assert.ok(Math.abs(spin144 - spin240) < 0.05);

  // Turning & boosting induce front steering angle and boost/drift wheelspin
  const turningBoost = computeWheelKinematicsStep({
    vx: 340,
    vy: 140,
    hullAngle: 0.12,
    prevHullAngle: 0,
    dt: 1 / 60,
    currentSpinAngle: 0,
    currentSteerAngle: 0,
    currentDriftIntensity: 0,
    boosting: true,
  });
  assert.ok(turningBoost.steerAngle > 0.05);
  assert.ok(turningBoost.driftIntensity > 0.05);
  assert.ok(turningBoost.angularSpeed > fwd.angularSpeed * 1.3);
});

test('Level 3 (3 LVL) unlocks flickering & smoothly fading cyber trail marks while preserving LVL 4 Mach trail', () => {
  const lv2 = getVehicleStats({
    owned: ['bentley_gt_speed'],
    equipped: 'bentley_gt_speed',
    levels: {
      kumush_hypercar: 1,
      qizil_v12_hypercar: 1,
      bentley_gt_speed: 2,
      bentley_bentayga_v8: 1,
    },
  });
  assert.equal(lv2.hasLvl3CyberTrail, false);
  assert.equal(lv2.hasLvl4Trail, false);

  const lv3 = getVehicleStats({
    owned: ['bentley_gt_speed'],
    equipped: 'bentley_gt_speed',
    levels: {
      kumush_hypercar: 1,
      qizil_v12_hypercar: 1,
      bentley_gt_speed: 3,
      bentley_bentayga_v8: 1,
    },
  });
  assert.equal(lv3.hasLvl3CyberTrail, true);
  assert.equal(lv3.hasLvl4Trail, false);

  const lv4 = getVehicleStats({
    owned: ['bentley_gt_speed'],
    equipped: 'bentley_gt_speed',
    levels: {
      kumush_hypercar: 1,
      qizil_v12_hypercar: 1,
      bentley_gt_speed: 4,
      bentley_bentayga_v8: 1,
    },
  });
  assert.equal(lv4.hasLvl3CyberTrail, true);
  assert.equal(lv4.hasLvl4Trail, true);

  // Expired mark disappears completely
  const expired = computeCyberTrailMarkAlpha(0, 1.0, 2.5, 0);
  assert.equal(expired.alpha, 0);
  assert.equal(expired.fade, 0);

  // Flickers visibly on and off ("yonib-o‘chib") across time
  let minFlash = 1;
  let maxFlash = 0;
  for (let i = 0; i < 40; i++) {
    const sample = computeCyberTrailMarkAlpha(0.85, 1.0, i * 0.03, 0.15);
    if (sample.flashIntensity < minFlash) minFlash = sample.flashIntensity;
    if (sample.flashIntensity > maxFlash) maxFlash = sample.flashIntensity;
  }
  assert.ok(minFlash < 0.2, `Expected dark flicker trough < 0.2, got ${minFlash}`);
  assert.ok(maxFlash > 0.85, `Expected bright flicker peak > 0.85, got ${maxFlash}`);

  // Smoothly fades toward zero as remaining life approaches 0 ("yoqalib qolsin")
  const early = computeCyberTrailMarkAlpha(0.95, 1.0, 0.08, 0);
  const mid = computeCyberTrailMarkAlpha(0.5, 1.0, 0.08, 0);
  const late = computeCyberTrailMarkAlpha(0.1, 1.0, 0.08, 0);
  assert.ok(early.fade > mid.fade && mid.fade > late.fade && late.fade > 0);
  assert.ok(early.alpha > mid.alpha && mid.alpha > late.alpha);
});

test('Legacy background music is removed and Christmas BGM toggles cleanly', () => {
  assert.equal(formatAudioSizeMb(1024 * 1024), '1.0 MB');
  assert.equal(formatAudioSizeMb(0), '0.0 MB');
  const legacyKey = 'kiber_arena_bgm_downloaded_v1';
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const mockMap = new Map<string, string>([[legacyKey, '1']]);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mockMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mockMap.set(k, v);
    },
    removeItem: (k: string) => {
      mockMap.delete(k);
    },
  };
  try {
    cleanupLegacyBackgroundMusic();
    assert.equal(mockMap.has(legacyKey), false);
    const sound = new SoundEngine();
    assert.equal(sound.isBgmEnabled(), true);
    assert.equal(sound.toggleBgm(), false);
    assert.equal(sound.toggleBgm(), true);
    sound.destroy();
  } finally {
    if (prevStorage) {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  }
});

test('Owner (#6603) role check, admin assignment by 4-digit ID, revocation, and Uzbek notifications', () => {
  assert.equal(OWNER_PLAYER_ID, '6603');
  assert.equal(isOwnerPlayerId('6603'), true);
  assert.equal(isOwnerPlayerId('#6603'), true);
  assert.equal(isOwnerPlayerId('2048'), false);

  const dynamicAdmins = { '2048': true, '3055': { active: true }, '4011': false, '6603': true };
  assert.equal(isAdminPlayerId('6603', dynamicAdmins), true);
  assert.equal(isAdminPlayerId('2048', dynamicAdmins), true);
  assert.equal(isAdminPlayerId('3055', dynamicAdmins), true);
  assert.equal(isAdminPlayerId('4011', dynamicAdmins), false);

  assert.equal(getPlayerRoleLabel('6603', false, dynamicAdmins), 'OWNER');
  assert.equal(getPlayerRoleLabel('2048', false, dynamicAdmins), 'ADMIN');
  assert.equal(getPlayerRoleLabel('9999', false, dynamicAdmins), null);

  assert.deepEqual(extractAppointedAdminIds(dynamicAdmins), ['2048', '3055']);

  // Only Owner #6603 can assign or revoke admins
  const nonOwnerTry = validateOwnerAdminAssignment({
    callerId: '2048',
    targetId: '5555',
    action: 'grant',
  });
  assert.equal(nonOwnerTry.ok, false);
  assert.match(nonOwnerTry.error ?? '', /OWNER/);

  // Owner #6603 cannot grant or revoke self
  const grantOwnerSelf = validateOwnerAdminAssignment({
    callerId: '6603',
    targetId: '6603',
    action: 'grant',
  });
  assert.equal(grantOwnerSelf.ok, false);

  const revokeOwnerSelf = validateOwnerAdminAssignment({
    callerId: '6603',
    targetId: '6603',
    action: 'revoke',
  });
  assert.equal(revokeOwnerSelf.ok, false);

  // Invalid target ID rejected
  const invalidTarget = validateOwnerAdminAssignment({
    callerId: '6603',
    targetId: '12',
    action: 'grant',
  });
  assert.equal(invalidTarget.ok, false);

  // Valid grant & revoke by Owner #6603 succeed
  const validGrant = validateOwnerAdminAssignment({
    callerId: '6603',
    targetId: '#4422',
    action: 'grant',
  });
  assert.equal(validGrant.ok, true);
  assert.equal(validGrant.cleanTargetId, '4422');

  const validRevoke = validateOwnerAdminAssignment({
    callerId: '6603',
    targetId: '4422',
    action: 'revoke',
  });
  assert.equal(validRevoke.ok, true);
  assert.equal(validRevoke.cleanTargetId, '4422');

  assert.match(
    formatTransferNotificationMessage('owner_admin_granted', 0, 'OWNER', '6603'),
    /OWNER \(#6603\).*ADMIN/
  );
  assert.match(
    formatTransferNotificationMessage('owner_admin_revoked', 0, 'OWNER', '6603'),
    /OWNER \(#6603\).*ADMIN/
  );
});

test('Bots are permanently OFF (BOTS_ENABLED=false), zero-activity ghosts and test bots are blocked, and duplicate shortIds are deduplicated', () => {
  assert.equal(BOTS_ENABLED, false);
  assert.equal(isFakeBotLeaderboardName('TestPro'), true);
  assert.equal(isFakeBotLeaderboardName('OwnerAdmin'), true);
  assert.equal(isFakeBotLeaderboardName('OwnerWin'), true);
  assert.equal(isFakeBotLeaderboardName('SardorTest'), true);
  assert.equal(isFakeBotLeaderboardName('AutoBot99'), true);
  assert.equal(isFakeBotLeaderboardName('VIP'), false);

  assert.equal(
    isZeroActivityGhostEntry({ nickname: 'O‘yinchi-5242', rankPoints: 0, totalTon: 0, bestWave: 0, realWins: 0 }, false),
    true
  );
  assert.equal(
    isZeroActivityGhostEntry({ nickname: 'O‘yinchi-7736', rankPoints: 2750, totalTon: 795046, bestWave: 16, realWins: 4 }, false),
    false
  );

  const blankProgress: SavedProgress = {
    playerId: '4512',
    nickname: '',
    welcomeBonusClaimed: false,
    totalTon: 0,
    bestWave: 0,
    ownedFighters: ['uchburchak'],
    equippedFighter: 'uchburchak',
    permanentUpgrades: { ...DEFAULT_PERMANENT_UPGRADES },
    graphicsMode: '3d',
    winterTheme: false,
    rankPoints: 0,
    eventNextAvailableAt: 0,
  };
  assert.equal(isRealHumanLeaderboardEligible(blankProgress), false);
  assert.equal(isRealHumanLeaderboardEligible({ ...blankProgress, nickname: 'TestPro' }), false);
  assert.equal(isRealHumanLeaderboardEligible({ ...blankProgress, nickname: 'VIP' }), true);

  const now = 1_797_022_000_000;
  const filtered = filterRealLeaderboardEntries(
    {
      cYIRYJPnjCUs6h8AI9M7sIFzq5D2: {
        uid: 'cYIRYJPnjCUs6h8AI9M7sIFzq5D2',
        shortId: '6603',
        nickname: 'ADMIN',
        rankPoints: 6500,
        totalTon: 1_000_000,
        updatedAt: now,
      },
      FakeDupOwnerUid12345678901234: {
        uid: 'FakeDupOwnerUid12345678901234',
        shortId: '6603',
        nickname: 'TestPro',
        rankPoints: 4500,
        totalTon: 50_000,
        updatedAt: now - 1000,
      },
      GhostZeroActivityUid123456789: {
        uid: 'GhostZeroActivityUid123456789',
        shortId: '5242',
        nickname: 'O‘yinchi-5242',
        rankPoints: 0,
        totalTon: 0,
        bestWave: 0,
        realWins: 0,
        updatedAt: now - 5000,
      },
      ybw8O1pG0rcYL1fya5aKIuVjFLR2: {
        uid: 'ybw8O1pG0rcYL1fya5aKIuVjFLR2',
        shortId: '8394',
        nickname: 'VIP',
        rankPoints: 6500,
        totalTon: 4_425_000,
        bestWave: 16,
        realWins: 2,
        updatedAt: now,
      },
    },
    {},
    'ybw8O1pG0rcYL1fya5aKIuVjFLR2',
    now
  );
  assert.deepEqual(
    filtered.map((e) => e.shortId),
    ['8394', '6603']
  );
});

test('Ultra Pro Profile Card helpers: win stats, aura theme, rank progress, Garage Showcase (1★–4★), and matchesPlayed merge', () => {
  // 1. Win stats with explicit matchesPlayed + legacy fallback
  assert.deepEqual(computeProfileWinStats({ realWins: 15, matchesPlayed: 20, bestWave: 12 }), {
    wins: 15,
    matches: 20,
    winRatePct: 75,
  });
  assert.deepEqual(computeProfileWinStats({ realWins: 4, bestWave: 16 }), {
    wins: 4,
    matches: 4,
    winRatePct: 100,
  });
  assert.deepEqual(computeProfileWinStats({ realWins: 0, matchesPlayed: 0, bestWave: 0 }), {
    wins: 0,
    matches: 0,
    winRatePct: 0,
  });

  // 2. Dynamic aura theme: gold_crimson for ZAVOYEVATEL & Owner/Admin #6603, cyber_cyan for lower ranks
  assert.equal(getProfileAuraTheme({ isZavoyevatel: true, shortId: '4512' }), 'gold_crimson');
  assert.equal(getProfileAuraTheme({ isZavoyevatel: false, shortId: OWNER_PLAYER_ID, isAdmin: true, adminVisible: true }), 'gold_crimson');
  assert.equal(getProfileAuraTheme({ isZavoyevatel: false, shortId: '4512', isAdmin: false }), 'cyber_cyan');
  assert.equal(getProfileAuraTheme({ isZavoyevatel: false, shortId: OWNER_PLAYER_ID, isAdmin: true, adminVisible: false }), 'cyber_cyan');

  // 3. Rank progress (Bronza -> ZAVOYEVATEL)
  const bronze = getProfileRankProgress(0, false);
  assert.equal(bronze.overallProgressPct, 0);
  assert.equal(bronze.isZavoyevatel, false);
  assert.ok(bronze.nextName !== null);

  const zav = getProfileRankProgress(ZAVOYEVATEL_MIN_RP, true);
  assert.equal(zav.currentName, 'ZAVOYEVATEL');
  assert.equal(zav.overallProgressPct, 100);
  assert.equal(zav.remainingRp, 0);
  assert.equal(zav.isZavoyevatel, true);

  // 4. Garage Showcase sorts active vehicle first, then highest star level (1★–4★)
  const garage = getOwnedGarageShowcase(
    {
      owned: ['kumush_hypercar', 'bentley_gt_speed', 'qizil_v12_hypercar'],
      equipped: 'bentley_gt_speed',
      levels: {
        kumush_hypercar: 2,
        qizil_v12_hypercar: 4,
        bentley_gt_speed: 3,
        bentley_bentayga_v8: 1,
      },
    },
    'bentley_gt_speed',
    3
  );
  assert.equal(garage.length, 3);
  assert.equal(garage[0].id, 'bentley_gt_speed');
  assert.equal(garage[0].isEquipped, true);
  assert.equal(garage[0].isBentley, true);
  assert.equal(garage[0].starLevel, 3);
  assert.equal(garage[1].id, 'qizil_v12_hypercar');
  assert.equal(garage[1].starLevel, 4);
  assert.equal(garage[2].id, 'kumush_hypercar');
  assert.equal(garage[2].starLevel, 2);

  // Legacy leaderboard entry fallback (no full vehicles object, only equippedVehicle + vehicleLevel)
  const legacyGarage = getOwnedGarageShowcase(undefined, 'bentley_bentayga_v8', 4);
  assert.equal(legacyGarage.length, 1);
  assert.equal(legacyGarage[0].id, 'bentley_bentayga_v8');
  assert.equal(legacyGarage[0].starLevel, 4);
  assert.equal(legacyGarage[0].isEquipped, true);

  // 5. Cloud merge preserves max matchesPlayed and respects admin reset
  const localP = makeProgress({ realWins: 5, matchesPlayed: 12, updatedAt: 1000 });
  const cloudP = makeProgress({ realWins: 6, matchesPlayed: 18, updatedAt: 2000 });
  const merged = mergeCloudAndLocalProgress(localP, cloudP);
  assert.equal(merged.matchesPlayed, 18);
  assert.equal(merged.realWins, 6);
});

test('Cyber Entry (0.8s-1.0s) deltaTime progression, Run Score, YANGI REKORD! alert evaluation, and bestScore merge', () => {
  // 1. Cyber Entry completes cleanly in 0.9s at both 60Hz and 144Hz
  let t60 = 0.9;
  for (let i = 0; i < 30; i++) {
    t60 = computeCyberEntryStep(t60, 0.9, 1 / 60).nextTimer;
  }
  let t144 = 0.9;
  for (let i = 0; i < 72; i++) {
    t144 = computeCyberEntryStep(t144, 0.9, 1 / 144).nextTimer;
  }
  assert.ok(Math.abs(t60 - t144) < 1e-6);
  const doneStep = computeCyberEntryStep(0.005, 0.9, 1 / 60);
  assert.equal(doneStep.nextTimer, 0);
  assert.equal(doneStep.progress, 1);
  assert.equal(doneStep.active, false);

  // 2. Run Score calculation
  const score = computeRunScore({ wave: 4, kills: 20, runTonEarned: 150 });
  assert.equal(score, 3 * 150 + 20 * 25 + 150);

  // 3. Wave record triggers "YANGI REKORD!" and immediate Firebase save
  const waveBreak = evaluateNewPersonalRecord({
    gameMode: 'arena',
    wave: 6,
    prevBestWave: 5,
    runScore: 1200,
    prevBestScore: 1500,
  });
  assert.equal(waveBreak.newWaveRecord, true);
  assert.equal(waveBreak.nextBestWave, 6);
  assert.equal(waveBreak.shouldPersistImmediate, true);
  assert.equal(waveBreak.banner?.title, 'YANGI REKORD!');
  assert.equal(waveBreak.banner?.kind, 'wave');

  // 4. Score record triggers "YANGI REKORD!" once surpassed meaningfully
  const scoreBreak = evaluateNewPersonalRecord({
    gameMode: 'coop',
    wave: 3,
    prevBestWave: 5,
    runScore: 1620,
    prevBestScore: 1500,
    scoreAlertedThisRun: false,
  });
  assert.equal(scoreBreak.newScoreRecord, true);
  assert.equal(scoreBreak.nextBestScore, 1620);
  assert.equal(scoreBreak.shouldPersistImmediate, true);
  assert.equal(scoreBreak.banner?.title, 'YANGI REKORD!');
  assert.equal(scoreBreak.banner?.kind, 'score');

  // 5. Event & Snowy Gift modes do not overwrite personal arena records
  const eventRun = evaluateNewPersonalRecord({
    gameMode: 'event',
    wave: 3,
    prevBestWave: 2,
    runScore: 5000,
    prevBestScore: 1000,
  });
  assert.equal(eventRun.newWaveRecord, false);
  assert.equal(eventRun.newScoreRecord, false);
  assert.equal(eventRun.shouldPersistImmediate, false);
  assert.equal(eventRun.banner, null);

  // 6. bestScore merges max between local and cloud
  const mergedScore = mergeCloudAndLocalProgress(
    makeProgress({ bestScore: 1850 }),
    makeProgress({ bestScore: 2420 })
  );
  assert.equal(mergedScore.bestScore, 2420);
});

test('Companions system: Spark Drone default, UC & Case/Roulette unlocks, and 24h Top 5 Conqueror Cyber Falcon grant', () => {
  assert.equal(ZAVOYEVATEL_CYCLE_MS, 24 * 60 * 60 * 1000);
  assert.equal(COMPANION_LIST.length, 4);

  // 1. Starter companion Spark Drone is always owned & equipped by default
  const normDefault = normalizeCompanionProgress(undefined);
  assert.deepEqual(normDefault.owned, ['spark_drone']);
  assert.equal(normDefault.equipped, 'spark_drone');
  assert.equal(getCompanionDef('spark_drone').name, 'Spark Drone');

  // 2. Cyber Falcon cannot be purchased directly with UC
  const lockedFalcon = purchaseOrEquipCompanion(
    'cyber_falcon',
    makeProgress({ uc: 9999 })
  );
  assert.equal(lockedFalcon.ok, false);

  // 3. Plasma Wolf unlock via UC
  const wolfPurchase = purchaseOrEquipCompanion(
    'plasma_wolf',
    makeProgress({ uc: 300, companions: { ...DEFAULT_COMPANION_PROGRESS } })
  );
  assert.equal(wolfPurchase.ok, true);
  assert.equal(wolfPurchase.action, 'unlocked');
  assert.equal(wolfPurchase.progress.uc, 60);
  assert.equal(wolfPurchase.progress.companions?.equipped, 'plasma_wolf');
  assert.ok(wolfPurchase.progress.companions?.owned.includes('plasma_wolf'));

  // 4. Crystal Lion unlock via Companion Case / Roulette spin + duplicate TON compensation
  assert.equal(rollCompanionCaseItem(() => 0).id, 'comp_crystal_lion');
  const lionItem = COMPANION_CASE_ITEMS.find((i) => i.companionId === 'crystal_lion')!;
  const spinWin = applyCompanionCaseSpinResult(
    makeProgress({ uc: COMPANION_CASE_COST_UC + 10, totalTon: 1000 }),
    lionItem
  );
  assert.equal(spinWin.ok, true);
  assert.equal(spinWin.unlockedCompanionId, 'crystal_lion');
  assert.equal(spinWin.progress.companions?.equipped, 'crystal_lion');
  assert.equal(spinWin.progress.uc, 10);

  const dupSpin = applyCompanionCaseSpinResult(
    { ...spinWin.progress, uc: COMPANION_CASE_COST_UC },
    lionItem
  );
  assert.equal(dupSpin.ok, true);
  assert.equal(dupSpin.duplicateConverted, true);
  assert.equal(dupSpin.wonTon, lionItem.duplicateTonCompensation);
  assert.equal(dupSpin.progress.totalTon, 1000 + (lionItem.duplicateTonCompensation ?? 0));

  // 5. 24h Top 5 Conqueror lock unlocks Cyber Falcon and marks claimable badge
  const falconGrant = grantConquerorCompanion(wolfPurchase.progress, 3, 2_000_000);
  assert.equal(falconGrant.newlyGranted, true);
  assert.ok(falconGrant.progress.companions?.owned.includes('cyber_falcon'));
  assert.equal(falconGrant.progress.companions?.cyberFalconUnlockedCycleId, 3);
  assert.equal(falconGrant.progress.companions?.cyberFalconClaimedBadge, false);

  const claimedFalcon = acknowledgeCyberFalconBadge(falconGrant.progress, 2_001_000);
  assert.equal(claimedFalcon.companions?.cyberFalconClaimedBadge, true);
  assert.equal(claimedFalcon.companions?.equipped, 'cyber_falcon');

  // 6. Cloud merge unions owned companions
  const merged = mergeCloudAndLocalProgress(
    makeProgress({
      companions: { owned: ['spark_drone', 'plasma_wolf'], equipped: 'plasma_wolf' },
      updatedAt: 1000,
    }),
    makeProgress({
      companions: { owned: ['spark_drone', 'cyber_falcon'], equipped: 'cyber_falcon', cyberFalconUnlockedCycleId: 2 },
      updatedAt: 2000,
    })
  );
  assert.ok(merged.companions?.owned.includes('plasma_wolf'));
  assert.ok(merged.companions?.owned.includes('cyber_falcon'));
  assert.equal(merged.companions?.equipped, 'cyber_falcon');
  assert.equal(merged.companions?.cyberFalconUnlockedCycleId, 2);
});

test('Active Companion gameplay powers: Spark Drone regen, Plasma Wolf 12s shield, Crystal Lion nitro/loot, Cyber Falcon Apex Hybrid', () => {
  // 1. Spark Drone: +2% HP/sec passive auto-regeneration
  const sparkBuffs = getCompanionBuffs('spark_drone');
  assert.equal(sparkBuffs.hpRegenPctPerSec, 2);
  const regen1s = applyCompanionHpRegen(80, 100, sparkBuffs.hpRegenPctPerSec, 1.0);
  assert.equal(regen1s.hp, 82);
  assert.equal(regen1s.healed, 2);

  // 2. Plasma Wolf: 50 Energy Shield absorbs incoming damage & recharges after 12 seconds
  const wolfBuffs = getCompanionBuffs('plasma_wolf');
  assert.equal(wolfBuffs.shieldCapacity, 50);
  assert.equal(wolfBuffs.shieldRechargeSec, 12);
  const wolfStats = createInitialPlayerStats(
    'uchburchak',
    DEFAULT_PERMANENT_UPGRADES,
    DEFAULT_KOPUS_PROGRESS,
    DEFAULT_VEHICLE_PROGRESS,
    { owned: ['spark_drone', 'plasma_wolf'], equipped: 'plasma_wolf' }
  );
  assert.equal(wolfStats.equippedCompanion, 'plasma_wolf');
  assert.equal(wolfStats.companionShield, 50);
  assert.equal(wolfStats.companionShieldMax, 50);

  const absorbedHit = applyPlasmaWolfShieldDamage(50, 0, wolfBuffs.shieldRechargeSec, 32);
  assert.equal(absorbedHit.absorbed, 32);
  assert.equal(absorbedHit.remainingDamage, 0);
  assert.equal(absorbedHit.nextShield, 18);
  assert.equal(absorbedHit.nextCooldown, 12);

  const breakHit = applyPlasmaWolfShieldDamage(18, absorbedHit.nextCooldown, 12, 25);
  assert.equal(breakHit.absorbed, 18);
  assert.equal(breakHit.remainingDamage, 7);
  assert.equal(breakHit.nextShield, 0);
  assert.equal(breakHit.nextCooldown, 12);

  const midRecharge = stepPlasmaWolfShieldRecharge(0, 50, 12, 5);
  assert.equal(midRecharge.shield, 0);
  assert.equal(midRecharge.cooldown, 7);
  assert.equal(midRecharge.rechargedJustNow, false);

  const fullRecharge = stepPlasmaWolfShieldRecharge(0, 50, midRecharge.cooldown, 7);
  assert.equal(fullRecharge.shield, 50);
  assert.equal(fullRecharge.cooldown, 0);
  assert.equal(fullRecharge.rechargedJustNow, true);

  // 3. Crystal Lion: +15% speed/nitro & +20% bonus coins/rewards
  const lionBuffs = getCompanionBuffs('crystal_lion');
  assert.equal(lionBuffs.speedBonusPct, 15);
  assert.equal(lionBuffs.coinBonusPct, 20);
  const baseStats = createInitialPlayerStats('uchburchak');
  const lionStats = createInitialPlayerStats(
    'uchburchak',
    DEFAULT_PERMANENT_UPGRADES,
    DEFAULT_KOPUS_PROGRESS,
    DEFAULT_VEHICLE_PROGRESS,
    { owned: ['spark_drone', 'crystal_lion'], equipped: 'crystal_lion' }
  );
  assert.equal(lionStats.speed, Math.round(baseStats.speed * 1.15));
  assert.equal(applyCompanionCoinBonus(100, 'crystal_lion'), 120);
  assert.equal(applyCompanionCoinBonus(100, 'spark_drone'), 100);

  // 4. Cyber Falcon: Apex Hybrid (+1.5% HP/sec, +12% speed/power, +15% Season RP bonus)
  const falconBuffs = getCompanionBuffs('cyber_falcon');
  assert.equal(falconBuffs.hpRegenPctPerSec, 1.5);
  assert.equal(falconBuffs.speedBonusPct, 12);
  assert.equal(falconBuffs.damageBonusPct, 12);
  assert.equal(falconBuffs.rpBonusPct, 15);
  const falconStats = createInitialPlayerStats(
    'uchburchak',
    DEFAULT_PERMANENT_UPGRADES,
    DEFAULT_KOPUS_PROGRESS,
    DEFAULT_VEHICLE_PROGRESS,
    { owned: ['spark_drone', 'cyber_falcon'], equipped: 'cyber_falcon' }
  );
  assert.equal(falconStats.speed, Math.round(baseStats.speed * 1.12));
  assert.equal(falconStats.damageMultiplier, +(baseStats.damageMultiplier * 1.12).toFixed(3));
  assert.equal(applyCompanionRpBonus(20, 'cyber_falcon'), 23);
  const falconRegen = applyCompanionHpRegen(50, 200, falconBuffs.hpRegenPctPerSec, 1.0);
  assert.equal(falconRegen.healed, 3);
});

test('loadSavedProgress automatically migrates cached dragon or unknown companion state in localStorage to Spark Drone and persists cleaned state', () => {
  const storeMap = new Map<string, string>();
  const mockStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
    getItem: (k) => storeMap.get(k) ?? null,
    setItem: (k, v) => {
      storeMap.set(k, v);
    },
    removeItem: (k) => {
      storeMap.delete(k);
    },
  };

  // Seed legacy cached Dragon state + standalone legacy keys + unknown ID + valid unlocked companion
  storeMap.set('dragon', 'true');
  storeMap.set('dragonTier', '2');
  storeMap.set('equippedCompanion', 'dragon');
  storeMap.set('unlockedCompanions', JSON.stringify(['dragon', 'plasma_wolf', 'unknown_pet']));
  storeMap.set(
    STORAGE_KEY,
    JSON.stringify({
      playerId: '8394',
      nickname: 'IosPlayer',
      dragonTier: 2,
      dragonUnlocked: true,
      equippedCompanion: 'dragon',
      companions: {
        owned: ['dragon', 'plasma_wolf', 'mystery_beast'],
        equipped: 'dragon',
      },
    })
  );

  const loaded = loadSavedProgress(mockStorage);
  assert.equal(loaded.companions?.equipped, 'spark_drone');
  assert.deepEqual(loaded.companions?.owned, ['spark_drone', 'plasma_wolf']);

  // Verify cleaned state was automatically persisted back to storage without dragon fields
  const persistedRaw = storeMap.get(STORAGE_KEY)!;
  const persisted = JSON.parse(persistedRaw) as Record<string, unknown>;
  assert.equal('dragonTier' in persisted, false);
  assert.equal('dragonUnlocked' in persisted, false);
  assert.equal('equippedCompanion' in persisted, false);
  assert.deepEqual(
    (persisted.companions as { owned: string[]; equipped: string }).owned,
    ['spark_drone', 'plasma_wolf']
  );
  assert.equal(
    (persisted.companions as { owned: string[]; equipped: string }).equipped,
    'spark_drone'
  );

  // Verify standalone legacy keys were cleaned
  assert.equal(storeMap.get('dragon'), undefined);
  assert.equal(storeMap.get('dragonTier'), undefined);
  assert.equal(storeMap.get('equippedCompanion'), 'spark_drone');
  assert.deepEqual(JSON.parse(storeMap.get('unlockedCompanions')!), ['spark_drone', 'plasma_wolf']);

  // Verify unknown ID / kebab-case 'spark-drone' also migrates cleanly to Spark Drone
  storeMap.set(
    STORAGE_KEY,
    JSON.stringify({
      playerId: '8394',
      nickname: 'IosPlayer',
      companions: {
        owned: ['spark-drone', 'non_existent_id'],
        equipped: 'non_existent_id',
      },
    })
  );
  const loadedUnknown = loadSavedProgress(mockStorage);
  assert.equal(loadedUnknown.companions?.equipped, 'spark_drone');
  assert.deepEqual(loadedUnknown.companions?.owned, ['spark_drone']);
});

test('Christmas background music defaults to /christmas.mp3 at 0.35 volume and persists mute/volume in localStorage', () => {
  assert.equal(CHRISTMAS_BGM_SRC, '/christmas.mp3');
  assert.equal(
    CHRISTMAS_BGM_ASSET_SRC,
    '/assets/aistudio/Brenda_Lee_-_Rockin____Around_The_Christmas_Tree_52849abb.mp3'
  );
  assert.equal(CHRISTMAS_BGM_DEFAULT_VOLUME, 0.35);

  assert.equal(clampBgmVolume(-0.4), 0);
  assert.equal(clampBgmVolume(1.5), 1);
  assert.equal(clampBgmVolume(0.354), 0.35);
  assert.equal(clampBgmVolume(Number.NaN), 0.35);

  const prevLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const store = new Map<string, string>();
  const mockLs = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    get length() {
      return store.size;
    },
  } as Storage;

  (globalThis as { localStorage?: Storage }).localStorage = mockLs;
  try {
    assert.equal(loadAudioMutedPreference(), false);
    assert.equal(loadBgmVolumePreference(), 0.35);

    saveAudioMutedPreference(true);
    assert.equal(store.get(AUDIO_MUTED_STORAGE_KEY), '1');
    assert.equal(loadAudioMutedPreference(), true);

    saveBgmVolumePreference(0.72);
    assert.equal(store.get(BGM_VOLUME_STORAGE_KEY), '0.72');
    assert.equal(loadBgmVolumePreference(), 0.72);

    const engineSound = new SoundEngine();
    assert.equal(engineSound.isMuted(), true);
    assert.equal(engineSound.toggleMute(), false);
    assert.equal(loadAudioMutedPreference(), false);
    engineSound.destroy();
  } finally {
    if (prevLocalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prevLocalStorage;
    }
  }
});

test('Repeating 7-day Season rollover awards Top 5, resets ranks simultaneously, opens 24h Zava window, and repeats across seasons', () => {
  assert.equal(ZAVOYEVATEL_CYCLE_MS, 24 * 60 * 60 * 1000);
  assert.equal(ZAVA_WINDOW_DURATION_MS, 24 * 60 * 60 * 1000);
  assert.equal(SEASON_DURATION_MS, 7 * 24 * 60 * 60 * 1000);

  const storeMap = new Map<string, string>();
  const mockStorage: Pick<Storage, 'getItem' | 'setItem'> = {
    getItem: (k) => storeMap.get(k) ?? null,
    setItem: (k, v) => {
      storeMap.set(k, v);
    },
  };

  const makeEntry = (uid: string, shortId: string, rankPoints: number, realWins = 60) => ({
    uid,
    playerId: shortId,
    shortId,
    nickname: `Player${shortId}`,
    equippedFighter: 'uchburchak' as const,
    kopusId: 'standart_qalqon' as const,
    kopusLevel: 1,
    rankPoints,
    rankName: 'As',
    rankTier: 9,
    isZavoyevatel: false,
    totalTon: 100_000,
    bestWave: 20,
    realWins,
    updatedAt: 1_000_000,
    isOnline: true,
  });

  const entries = [
    makeEntry('real_uid_aaaaaaaaaaaaaaaaaaaa01', '1001', 7200, 80),
    makeEntry('real_uid_aaaaaaaaaaaaaaaaaaaa02', '1002', 7000, 75),
    makeEntry('real_uid_aaaaaaaaaaaaaaaaaaaa03', '1003', 6800, 70),
    makeEntry('real_uid_aaaaaaaaaaaaaaaaaaaa04', '1004', 6650, 60),
    makeEntry('real_uid_aaaaaaaaaaaaaaaaaaaa05', '1005', 6550, 55),
    makeEntry('real_uid_aaaaaaaaaaaaaaaaaaaa06', '1006', 6510, 52),
  ];

  // Cycle 1: Initial 7-day rollover (Season 1 -> Season 2)
  const t1 = 1_700_000_000_000;
  const cycle1 = executeRepeatingTop5SeasonCycle({
    currentMeta: {
      cycleId: 1,
      seasonNumber: 1,
      cycleStartedAt: t1 - SEASON_DURATION_MS,
      cycleEndsAt: t1,
      lastUpdatedAt: t1 - SEASON_DURATION_MS,
      holders: {},
    },
    currentSeasonMeta: {
      seasonNumber: 1,
      seasonStartedAt: t1 - SEASON_DURATION_MS,
      seasonEndsAt: t1,
      durationMs: SEASON_DURATION_MS,
      lastResetAt: 0,
    },
    leaderboardEntries: entries,
    nowMs: t1,
    storage: mockStorage,
  });

  // Brief freeze hides Top 5 holders during transition, then automatically unfreezes after freeze window
  assert.equal(cycle1.freezeMeta.transitionFrozen, true);
  assert.deepEqual(cycle1.freezeMeta.holders, {});
  assert.equal(isZavoyevatelTop5Frozen(cycle1.freezeMeta, t1), true);
  assert.equal(isZavoyevatelTop5Frozen(cycle1.freezeMeta, t1 + ZAVOYEVATEL_TRANSITION_FREEZE_MS + 1), false);

  assert.equal(cycle1.unfrozenMeta.transitionFrozen, false);
  assert.equal(cycle1.holderUids.length, 5);
  assert.equal(cycle1.holderUids.includes('real_uid_aaaaaaaaaaaaaaaaaaaa06'), false);
  assert.equal(cycle1.unfrozenMeta.holders['real_uid_aaaaaaaaaaaaaaaaaaaa01'].conquerorCount, 1);
  assert.equal(cycle1.nextSeasonMeta.seasonNumber, 2);
  assert.equal(cycle1.nextSeasonMeta.resetType, 'cycle_rollover');
  assert.equal(cycle1.unfrozenMeta.cycleEndsAt, t1 + SEASON_DURATION_MS);
  assert.equal(cycle1.nextSeasonMeta.seasonEndsAt, t1 + SEASON_DURATION_MS);
  assert.equal(cycle1.unfrozenMeta.zavaWindowEndsAt, t1 + ZAVA_WINDOW_DURATION_MS);
  assert.equal(isZavaWindowActive(cycle1.unfrozenMeta, t1 + 1000), true);
  assert.equal(isZavaWindowActive(cycle1.unfrozenMeta, t1 + ZAVA_WINDOW_DURATION_MS + 1), false);

  // Verify fresh 7-day season limits persisted in localStorage
  const savedAfterCycle1 = loadCycleLimitsState(t1, mockStorage);
  assert.equal(savedAfterCycle1.seasonNumber, 2);
  assert.equal(savedAfterCycle1.cycleId, 2);
  assert.equal(savedAfterCycle1.cycleEndsAt, t1 + SEASON_DURATION_MS);
  assert.equal(savedAfterCycle1.zavaWindowEndsAt, t1 + ZAVA_WINDOW_DURATION_MS);
  assert.ok(storeMap.get(CYCLE_LIMITS_STORAGE_KEY));

  // Cycle 2 (7 days later): Player #1001-#1005 hold Top 5 again -> repeat holders receive Zava again with conquerorCount = 2
  const t2 = t1 + SEASON_DURATION_MS;
  const cycle2 = executeRepeatingTop5SeasonCycle({
    currentMeta: cycle1.unfrozenMeta,
    currentSeasonMeta: cycle1.nextSeasonMeta,
    leaderboardEntries: entries,
    nowMs: t2,
    storage: mockStorage,
  });

  assert.equal(cycle2.unfrozenMeta.cycleId, 3);
  assert.equal(cycle2.nextSeasonMeta.seasonNumber, 3);
  assert.equal(cycle2.unfrozenMeta.holders['real_uid_aaaaaaaaaaaaaaaaaaaa01'].conquerorCount, 2);
  assert.equal(cycle2.unfrozenMeta.holders['real_uid_aaaaaaaaaaaaaaaaaaaa05'].conquerorCount, 2);
  assert.equal(cycle2.unfrozenMeta.cycleEndsAt, t2 + SEASON_DURATION_MS);
  assert.equal(cycle2.nextSeasonMeta.seasonEndsAt, t2 + SEASON_DURATION_MS);

  // Cycle 3 (Player #1006 overtakes #1005): #1001 gets count 3, #1006 gets count 1
  const t3 = t2 + SEASON_DURATION_MS;
  const entriesCycle3 = entries.map((e) =>
    e.uid === 'real_uid_aaaaaaaaaaaaaaaaaaaa06' ? { ...e, rankPoints: 6900 } : e
  );
  const cycle3 = executeRepeatingTop5SeasonCycle({
    currentMeta: cycle2.unfrozenMeta,
    currentSeasonMeta: cycle2.nextSeasonMeta,
    leaderboardEntries: entriesCycle3,
    nowMs: t3,
    storage: mockStorage,
  });

  assert.equal(cycle3.nextSeasonMeta.seasonNumber, 4);
  assert.equal(cycle3.unfrozenMeta.holders['real_uid_aaaaaaaaaaaaaaaaaaaa01'].conquerorCount, 3);
  assert.equal(cycle3.unfrozenMeta.holders['real_uid_aaaaaaaaaaaaaaaaaaaa06'].conquerorCount, 1);
  assert.equal(cycle3.unfrozenMeta.holders['real_uid_aaaaaaaaaaaaaaaaaaaa05'], undefined);
  assert.equal(cycle3.unfrozenMeta.cycleEndsAt, t3 + SEASON_DURATION_MS);
  assert.equal(loadCycleLimitsState(t3, mockStorage).seasonNumber, 4);
});

test('Arena Maps: 5 map items pricing and unlock/equip progression', () => {
  assert.equal(ARENA_MAP_LIST.length, 5);
  assert.equal(ARENA_MAP_LIST[0].id, 'kiber_taktik');
  assert.equal(ARENA_MAP_LIST[0].priceUc, 0);
  assert.equal(ARENA_MAP_LIST[1].id, 'qishki_neon');
  assert.equal(ARENA_MAP_LIST[1].priceUc, 500);
  assert.equal(ARENA_MAP_LIST[2].id, 'tungi_asfalt');
  assert.equal(ARENA_MAP_LIST[2].priceUc, 1000);
  assert.equal(ARENA_MAP_LIST[3].id, 'muzli_qala');
  assert.equal(ARENA_MAP_LIST[3].priceUc, 1500);
  assert.equal(ARENA_MAP_LIST[4].id, 'oltin_zavoyevatel');
  assert.equal(ARENA_MAP_LIST[4].priceUc, 2500);

  // Normalization
  const normEmpty = normalizeArenaMapProgress(null);
  assert.deepEqual(normEmpty.owned, ['kiber_taktik']);
  assert.equal(normEmpty.equipped, 'kiber_taktik');

  const baseProgress = loadSavedProgress();
  assert.deepEqual(baseProgress.arenaMaps?.owned, ['kiber_taktik']);
  assert.equal(baseProgress.arenaMaps?.equipped, 'kiber_taktik');

  // Equipping already owned free map
  const equipFree = purchaseOrEquipArenaMap('kiber_taktik', baseProgress);
  assert.equal(equipFree.ok, true);
  assert.equal(equipFree.action, 'equipped');
  assert.equal(equipFree.progress.arenaMaps?.equipped, 'kiber_taktik');

  // Purchase Qishki Neon with 0 UC -> fails
  const failBuy = purchaseOrEquipArenaMap('qishki_neon', baseProgress);
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.action, 'error');
  assert.match(failBuy.error ?? '', /UC yetarli emas!/);

  // With 1200 UC, purchase Qishki Neon (500 UC) -> unlocks and equips, 700 UC remaining
  const progWithUc = { ...baseProgress, uc: 1200 };
  const buyWinter = purchaseOrEquipArenaMap('qishki_neon', progWithUc);
  assert.equal(buyWinter.ok, true);
  assert.equal(buyWinter.action, 'unlocked');
  assert.equal(buyWinter.progress.uc, 700);
  assert.equal(buyWinter.progress.arenaMaps?.equipped, 'qishki_neon');
  assert.deepEqual(buyWinter.progress.arenaMaps?.owned, ['kiber_taktik', 'qishki_neon']);

  // Switch back to Kiber Taktik -> equipped
  const switchBack = purchaseOrEquipArenaMap('kiber_taktik', buyWinter.progress);
  assert.equal(switchBack.ok, true);
  assert.equal(switchBack.action, 'equipped');
  assert.equal(switchBack.progress.arenaMaps?.equipped, 'kiber_taktik');
  assert.equal(switchBack.progress.uc, 700);

  // Cloud and local progress merging
  const merged = mergeCloudAndLocalProgress(baseProgress, {
    arenaMaps: {
      owned: ['kiber_taktik', 'oltin_zavoyevatel'],
      equipped: 'oltin_zavoyevatel',
    },
  });
  assert.equal(merged.arenaMaps?.equipped, 'oltin_zavoyevatel');
  assert.ok(merged.arenaMaps?.owned.includes('oltin_zavoyevatel'));
  assert.ok(merged.arenaMaps?.owned.includes('kiber_taktik'));
});

test('5-player Multiplayer room capacity: COOP_MAX_PLAYERS=5, spaced pentagon spawns, and lowest-free-slot assignment', () => {
  assert.equal(COOP_MAX_PLAYERS, 5);
  assert.equal(COOP_SPAWN_POINTS.length, 5);

  // All 5 spawn points are distinct and well-spaced (> 200px apart)
  const spawns = [0, 1, 2, 3, 4].map((slot) => getCoopSpawnPoint(slot));
  for (let i = 0; i < spawns.length; i++) {
    for (let j = i + 1; j < spawns.length; j++) {
      const dist = Math.hypot(spawns[i].x - spawns[j].x, spawns[i].y - spawns[j].y);
      assert.ok(dist > 200, `Spawns ${i} and ${j} too close: ${dist}`);
    }
  }

  // Wrapping slot indexes safely map to 0..4
  assert.deepEqual(getCoopSpawnPoint(5), spawns[0]);
  assert.deepEqual(getCoopSpawnPoint(-1), spawns[4]);

  // Sequential joins fill slots 0 -> 1 -> 2 -> 3 -> 4 (1/5 to 5/5)
  const players: Array<{ uid: string; slotIndex: number }> = [{ uid: 'host_uid', slotIndex: 0 }];
  for (let i = 1; i < 5; i++) {
    const uid = `guest_${i}`;
    const slot = assignNextCoopSlot(players, uid);
    assert.equal(slot, i);
    players.push({ uid, slotIndex: slot });
  }

  // Rejoining preserves existing slot index
  assert.equal(assignNextCoopSlot(players, 'guest_2'), 2);

  // Leaving a middle slot allows the next joiner to reclaim the lowest free slot
  const afterLeave = players.filter((p) => p.uid !== 'guest_2');
  assert.equal(assignNextCoopSlot(afterLeave, 'new_guest'), 2);
});

test('1v1 Tactical Cover Obstacles: symmetrical layout clear of spawns, smooth edge-sliding collision, and bullet raycast blocking', () => {
  const kinds = new Set(DUEL_COVER_OBSTACLES.map((o) => o.kind));
  assert.equal(kinds.has('crate'), true);
  assert.equal(kinds.has('wall'), true);
  assert.equal(kinds.has('pillar'), true);

  // Symmetrical across x = 1100
  for (const ob of DUEL_COVER_OBSTACLES) {
    const mirrorX = 2200 - ob.x;
    const mirror = DUEL_COVER_OBSTACLES.find(
      (cand) =>
        cand.kind === ob.kind &&
        cand.x === mirrorX &&
        cand.y === ob.y &&
        cand.w === ob.w &&
        cand.h === ob.h
    );
    assert.ok(mirror, `Obstacle ${ob.id} lacks symmetrical mirror across x=1100`);
  }

  // Sufficient clearance (> 120px) around 1v1 spawn points (740, 750) and (1460, 750)
  for (const spawn of [
    { x: 740, y: 750 },
    { x: 1460, y: 750 },
  ]) {
    const res = resolveCircleVsObstacles(spawn.x, spawn.y, 0, 0, 90, DUEL_COVER_OBSTACLES);
    assert.equal(res.collided, false, `Obstacle too close to 1v1 spawn (${spawn.x}, ${spawn.y})`);
  }

  // Pushing into west face of center_pillar (x=1100, y=750, w=92, h=92 -> minX=1054) slides vertically cleanly
  const radius = 20;
  const slideRes = resolveCircleVsObstacles(1044, 750, 120, 180, radius, DUEL_COVER_OBSTACLES);
  assert.equal(slideRes.collided, true);
  assert.ok(slideRes.x <= 1054 - radius + 1e-6);
  assert.equal(slideRes.vx, 0);
  assert.equal(slideRes.vy, 180);

  // Pushing deep inside an obstacle still ejects circle outside without NaN
  const deepRes = resolveCircleVsObstacles(1100, 750, 50, 0, radius, DUEL_COVER_OBSTACLES);
  assert.equal(deepRes.collided, true);
  assert.ok(Number.isFinite(deepRes.x) && Number.isFinite(deepRes.y));

  // Bullet raycast hits center_pillar cleanly when shooting straight across center
  const blockedHit = findFirstObstacleRayHit(950, 750, 1250, 750, 4, DUEL_COVER_OBSTACLES);
  assert.ok(blockedHit);
  assert.equal(blockedHit.hit, true);
  assert.ok(Math.abs(blockedHit.x - (1100 - 46 - 4)) < 1e-6);
  assert.equal(blockedHit.y, 750);

  // Clear flanking shot passes without obstacle hit
  const clearHit = findFirstObstacleRayHit(740, 750, 950, 750, 4, DUEL_COVER_OBSTACLES);
  assert.equal(clearHit, null);
});

test('7-day season keeps Zava window closed until rollover, preserves winners Zava across RP reset, and supports custom season durations', () => {
  const t0 = 1_750_000_000_000;
  const initState = createDefaultCycleLimitsState(t0);
  assert.equal(initState.seasonEndsAt, t0 + SEASON_DURATION_MS);
  assert.equal(initState.durationMs, SEASON_DURATION_MS);
  assert.equal(isZavaWindowActive(initState, t0), false);
  assert.equal(getZavaWindowRemainingMs(initState, t0), 0);

  // Previous Top 5 winner retains Zava throughout the 7-day season even after soft-resetting RP below 6500
  const retained = shouldKeepZavoyevatelStatus(
    {
      isZavoyevatel: true,
      zavoyevatelUntil: t0 + SEASON_DURATION_MS,
      zavoyevatelLastCycleId: 2,
      zavoyevatelGrantedByAdmin: false,
      rankPoints: 3300, // soft-reset RP from >= 6500
      realWins: 12,
    },
    t0 + 3 * 24 * 60 * 60 * 1000
  );
  assert.equal(retained, true);

  // Expired season Zava ends automatically when season deadline passes
  const expired = shouldKeepZavoyevatelStatus(
    {
      isZavoyevatel: true,
      zavoyevatelUntil: t0 + SEASON_DURATION_MS,
      zavoyevatelLastCycleId: 2,
      zavoyevatelGrantedByAdmin: false,
      rankPoints: 3300,
      realWins: 12,
    },
    t0 + SEASON_DURATION_MS + 10
  );
  assert.equal(expired, false);

  // Synchronized rollover with includeUnqualifiedTop5 awards Top 5 & soft-resets all ranks simultaneously
  const players: LeaderboardEntry[] = [
    { uid: 'u1', playerId: '1001', shortId: '1001', nickname: 'One', equippedFighter: 'uchburchak', rankPoints: 6800, realWins: 10, isZavoyevatel: false, totalTon: 1000, bestWave: 5, updatedAt: t0 },
    { uid: 'u2', playerId: '1002', shortId: '1002', nickname: 'Two', equippedFighter: 'uchburchak', rankPoints: 4500, realWins: 5, isZavoyevatel: false, totalTon: 900, bestWave: 4, updatedAt: t0 },
    { uid: 'u3', playerId: '1003', shortId: '1003', nickname: 'Three', equippedFighter: 'uchburchak', rankPoints: 3900, realWins: 3, isZavoyevatel: false, totalTon: 800, bestWave: 3, updatedAt: t0 },
    { uid: 'u4', playerId: '1004', shortId: '1004', nickname: 'Four', equippedFighter: 'uchburchak', rankPoints: 3300, realWins: 2, isZavoyevatel: false, totalTon: 700, bestWave: 2, updatedAt: t0 },
    { uid: 'u5', playerId: '1005', shortId: '1005', nickname: 'Five', equippedFighter: 'uchburchak', rankPoints: 2800, realWins: 1, isZavoyevatel: false, totalTon: 600, bestWave: 2, updatedAt: t0 },
    { uid: 'u6', playerId: '1006', shortId: '1006', nickname: 'Six', equippedFighter: 'uchburchak', rankPoints: 2300, realWins: 1, isZavoyevatel: false, totalTon: 500, bestWave: 1, updatedAt: t0 },
  ];

  const top5Direct = selectSeasonLeaderboardTop5(players, 5, {}, { cycleId: 2, seasonNumber: 2, nowMs: t0 });
  assert.deepEqual(top5Direct.holderUids, ['u1', 'u2', 'u3', 'u4', 'u5']);

  const custom10Min = SEASON_DURATION_PRESETS.find((p) => p.id === '10m')!.durationMs;
  assert.equal(formatSeasonDurationLabel(custom10Min), '10 daqiqa');
  assert.equal(formatSeasonDurationLabel(SEASON_DURATION_MS), '7 kun');

  const rollover = executeRepeatingTop5SeasonCycle({
    currentMeta: initState,
    currentSeasonMeta: {
      seasonNumber: 1,
      seasonStartedAt: t0,
      seasonEndsAt: t0 + custom10Min,
      durationMs: custom10Min,
      lastResetAt: 0,
    },
    leaderboardEntries: players,
    nowMs: t0 + custom10Min,
    durationMs: custom10Min,
    includeUnqualifiedTop5: true,
  });

  assert.deepEqual(rollover.holderUids, ['u1', 'u2', 'u3', 'u4', 'u5']);
  assert.deepEqual(rollover.nextSeasonMeta.top5Uids, ['u1', 'u2', 'u3', 'u4', 'u5']);
  assert.equal(rollover.resetRanksByUid.u1, 3300);
  assert.equal(rollover.resetRanksByUid.u2, 2800);
  assert.equal(rollover.resetRanksByUid.u6, 2000);
  assert.equal(rollover.nextSeasonMeta.durationMs, custom10Min);
  assert.equal(rollover.nextSeasonMeta.seasonEndsAt, t0 + custom10Min + custom10Min);
  assert.equal(isZavaWindowActive(rollover.unfrozenMeta, t0 + custom10Min + 1000), true);
  assert.equal(isZavaWindowActive(rollover.unfrozenMeta, t0 + custom10Min + ZAVA_WINDOW_DURATION_MS + 1), false);
});












