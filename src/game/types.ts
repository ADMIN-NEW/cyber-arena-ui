export type FighterClassId =
  | 'uchburchak'
  | 'tortburchak'
  | 'oltiburchak'
  | 'romb'
  | 'yulduz'
  | 'tank';

export type KopusId =
  | 'standart_qalqon'
  | 'titan_zirh'
  | 'kiber_aegis'
  | 'kvant_kopus';

export interface KopusDef {
  id: KopusId;
  name: string;
  role: string;
  description: string;
  color: string;
  unlockCost: number;
  baseBonusShield: number;
  baseShieldBonus: number;
  baseReductionPct: number;
  shieldPerLevel: number;
  reductionPerLevel: number;
  maxLevel: number;
  upgradeBaseCost: number;
  upgradeCostStep: number;
}

export interface KopusProgress {
  owned: KopusId[];
  equipped: KopusId;
  levels: Record<KopusId, number>;
}

export type VehicleId =
  | 'kumush_hypercar'
  | 'qizil_v12_hypercar'
  | 'bentley_gt_speed'
  | 'bentley_bentayga_v8';

export type VehicleCategory = 'bonus_pass' | 'supercar';

export interface VehicleAngleShot {
  label: string;
  src: string;
}

export interface VehicleDef {
  id: VehicleId;
  category?: VehicleCategory;
  name: string;
  subtitle: string;
  description: string;
  color: string;
  accentColor: string;
  trailColor: string;
  trailSecondaryColor: string;
  unlockCostUc: number;
  unlockCostTon?: number;
  unlockCostCarId?: number;
  maxLevel: number;
  upgradeBaseUc: number;
  upgradeStepUc: number;
  baseSpeedBonus: number;
  speedPerLevel: number;
  baseShieldBonus: number;
  shieldPerLevel: number;
  baseDamagePct: number;
  damagePctPerLevel: number;
  baseArmorPct?: number;
  armorPctPerLevel?: number;
  weaponDesc?: string;
  abilityName?: string;
  abilityDesc?: string;
  modelGlbPath: string;
  topDownImage: string;
  previewImages: VehicleAngleShot[];
  defaultImage: string;
}

export interface VehicleProgress {
  owned: VehicleId[];
  equipped: VehicleId | null;
  levels: Record<VehicleId, number>;
}

export type BentleyCaseRarity = 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
export type BentleyCaseDropType = 'vehicle' | 'car_id' | 'ton' | 'bonus';

export interface BentleyCaseItemDef {
  id: string;
  name: string;
  subtitle: string;
  dropType: BentleyCaseDropType;
  chance: number;
  rarity: BentleyCaseRarity;
  color: string;
  bgGrad: string;
  vehicleId?: VehicleId;
  tonAmount?: number;
  duplicateTonCompensation?: number;
}

export interface BentleyCaseMeta {
  cycleId: number;
  startedAt: number;
  endsAt: number;
  frozen: boolean;
  frozenRemainingMs: number;
  archived: boolean;
  archivedReason?: string;
  updatedAt: number;
  updatedBy?: string;
}

export interface BonusPassThemeDef {
  cycleIndex: number;
  title: string;
  subtitle: string;
  badgeText: string;
  featuredVehicleId: VehicleId;
  activeVehicleIds: VehicleId[];
  accentColor: string;
  milestoneBonusTon: number;
}

export interface BonusPassMeta {
  cycleId: number;
  startedAt: number;
  endsAt: number;
  frozen: boolean;
  frozenRemainingMs: number;
  updatedAt: number;
  updatedBy?: string;
  themeTitle?: string;
}

export type CompanionId = 'spark_drone' | 'plasma_wolf' | 'crystal_lion' | 'cyber_falcon';
export type CompanionRarity = 'starter' | 'epic' | 'mythic' | 'conqueror';
export type CompanionUnlockMethod = 'starter' | 'uc_or_case' | 'top5_conqueror';

export interface CompanionDef {
  id: CompanionId;
  name: string;
  rarity: CompanionRarity;
  rarityLabel: string;
  role: string;
  abilityName: string;
  abilityBadge: string;
  abilityStats: string[];
  description: string;
  unlockMethod: CompanionUnlockMethod;
  unlockCostUc: number;
  color: string;
  accentColor: string;
  glowRgba: string;
}

export interface CompanionProgress {
  owned: CompanionId[];
  equipped: CompanionId;
  cyberFalconUnlockedCycleId?: number | null;
  cyberFalconClaimedBadge?: boolean;
}

export interface CompanionCaseItemDef {
  id: string;
  name: string;
  subtitle: string;
  dropType: 'companion' | 'ton' | 'uc';
  chance: number;
  rarity: CompanionRarity | 'bonus';
  color: string;
  companionId?: CompanionId;
  tonAmount?: number;
  ucAmount?: number;
  duplicateTonCompensation?: number;
}

export type WeaponKind =
  | 'dual_laser'
  | 'shotgun'
  | 'railgun'
  | 'chain_lightning'
  | 'homing_missiles'
  | 'cannon_aoe';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'arena' | 'event' | 'coop' | 'duel' | 'snowy_gift';

export type CloudStatus = 'connecting' | 'connected' | 'offline';

export type GraphicsMode = '2d' | '3d';

export type PermanentUpgradeId =
  | 'qurol_zarar'
  | 'otish_tezligi'
  | 'jon_qalqon'
  | 'ai_sherik'
  | 'ton_magnit';

export type EnemyType =
  | 'chaser'
  | 'sniper'
  | 'charger'
  | 'orbiter'
  | 'boss'
  | 'snowman'
  | 'frost_drone'
  | 'gift_pinata'
  | 'santa_boss'
  | 'snowy_gift_boss';

export type RankId =
  | 'bronza'
  | 'kumush'
  | 'oltin'
  | 'platina'
  | 'olmos'
  | 'toj'
  | 'as'
  | 'as_master'
  | 'as_dominator'
  | 'zavoyevatel';

export type RankBannerKey = 'toj' | 'as' | 'as_master' | 'as_dominator' | 'zavoyevatel';

export type PubgRankBannerKey = RankBannerKey;

export interface RankDef {
  id: RankId;
  tier: number;
  name: string;
  minRp: number;
  color: string;
  badgeBg: string;
  tonBonusPct: number;
  hasSubdivisions?: boolean;
  bannerKey?: RankBannerKey;
  requiresTop5?: boolean;
}

export interface RankUpEvent {
  tier: number;
  rankId: RankId;
  rankName: string;
  color: string;
  bonusTon: number;
  shieldBoost: number;
  damageBoostPct: number;
  titleUnlocked: boolean;
  bannerKey?: RankBannerKey;
}

export interface FighterClassDef {
  id: FighterClassId;
  name: string;
  role: string;
  weaponLabel: string;
  description: string;
  color: string;
  glowColor: string;
  unlockCost: number;
  maxHp: number;
  baseShield: number;
  speed: number;
  damage: number;
  fireInterval: number;
  dashCooldown: number;
  weaponKind: WeaponKind;
  statRatings: {
    speed: number; // 1..5
    power: number; // 1..5
    armor: number; // 1..5
  };
}

export interface PermanentUpgradeDef {
  id: PermanentUpgradeId;
  title: string;
  subtitle: string;
  baseCost: number;
  costStep: number;
  maxLevel: number;
  accentColor: string;
}

export interface PlayerStats {
  classId: FighterClassId;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  armorReductionPct: number;
  kopusId: KopusId;
  kopusLevel: number;
  equippedVehicle: VehicleId | null;
  vehicleLevel: number;
  speed: number;
  damageMultiplier: number;
  fireRateMultiplier: number;
  dashCooldown: number;
  pickupRadius: number;
  comboDuration: number;
  partnerLevel: number;
  novaCharges: number;
  maxNovaCharges: number;
  novaRadius: number;
  novaDamage: number;
  equippedCompanion?: CompanionId;
  companionShield?: number;
  companionShieldMax?: number;
}

export interface WaveSpawnEntry {
  type: EnemyType;
  count: number;
}

export interface WavePlan {
  wave: number;
  isBossWave: boolean;
  totalEnemies: number;
  hpMultiplier: number;
  speedMultiplier: number;
  spawnInterval: number;
  maxConcurrent: number;
  entries: WaveSpawnEntry[];
}

export type ArenaObstacleKind = 'crate' | 'wall' | 'pillar';

export interface ArenaObstacle {
  id: string;
  kind: ArenaObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  height3d: number;
}

export interface CoopAllyHud {
  uid: string;
  nickname: string;
  classId: FighterClassId;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  downed: boolean;
  reviveProgress: number; // 0..1
  kills?: number;
  slotIndex?: number;
}

export interface SnowyGiftDamageEntry {
  uid: string;
  shortId: string;
  nickname: string;
  damage: number;
  updatedAt: number;
}

export interface SnowyGiftMeta {
  roundId: number;
  status: 'open' | 'closed';
  currentHp: number;
  maxHp: number;
  openedAt: number;
  closedAt: number;
  nextOpenAt: number;
  winnerUid?: string | null;
  winnerNickname?: string | null;
  winnerShortId?: string | null;
  finishedAt?: number;
  broadcastMessage?: string | null;
  top3?: SnowyGiftDamageEntry[];
}

export interface ZavoyevatelHolder {
  uid: string;
  shortId: string;
  nickname: string;
  rankPoints: number;
  conquerorCount?: number;
  awardedCycleId?: number;
  awardedSeasonNumber?: number;
  awardedAt?: number;
}

export interface ZavoyevatelMeta {
  cycleId: number;
  seasonNumber?: number;
  cycleStartedAt: number;
  cycleEndsAt: number;
  zavaWindowStartedAt?: number;
  zavaWindowEndsAt?: number;
  lastUpdatedAt: number;
  transitionFrozen?: boolean;
  transitionFrozenUntil?: number;
  holders: Record<string, ZavoyevatelHolder>;
}

export interface SeasonMeta {
  seasonNumber: number;
  seasonStartedAt: number;
  seasonEndsAt: number;
  seasonEndTime?: number;
  durationMs?: number;
  lastResetAt: number;
  resetType?: 'cycle_rollover' | 'soft_reset';
  top5Uids?: string[];
  updatedBy?: string;
}

export interface CycleLimitsState {
  cycleId: number;
  cycleStartedAt: number;
  cycleEndsAt: number;
  zavaWindowStartedAt?: number;
  zavaWindowEndsAt?: number;
  seasonNumber: number;
  seasonStartedAt: number;
  seasonEndsAt: number;
  durationMs?: number;
  lastUpdatedAt: number;
  transitionFrozen: boolean;
  transitionFrozenUntil: number;
  holders: Record<string, ZavoyevatelHolder>;
}

export interface SnowyGiftVictorySummary {
  roundId: number;
  winnerNickname: string;
  winnerShortId: string;
  personalDamage: number;
  isFinalBlow: boolean;
  topRank: number | null;
  rewardTon: number;
  rewardRp: number;
  topDamageers: SnowyGiftDamageEntry[];
  nextOpenAt: number;
  broadcastMessage: string;
}

export type SnowyGiftSummary = SnowyGiftVictorySummary;

export interface SeasonResetSummaryModalData {
  seasonNumber: number;
  previousRp: number;
  newRp: number;
  previousRankName: string;
  newRankName: string;
  zavoyevatelRevoked: boolean;
  zavoyevatelRetained?: boolean;
  conquerorCount?: number;
}

export type SeasonResetSummary = SeasonResetSummaryModalData;

export interface NewRecordBannerData {
  kind: 'wave' | 'score';
  title: string;
  detail: string;
  wave: number;
  score: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  ghostHp: number;
  shield: number;
  maxShield: number;
  kopusId: KopusId;
  kopusLevel: number;
  armorReductionPct: number;
  wave: number;
  enemiesRemaining: number;
  tonBalance: number;
  runTonEarned: number;
  totalTonLifetime: number;
  bestWave: number;
  combo: number;
  comboKills: number;
  comboRatio: number; // 0..1
  dashRatio: number; // 0..1 (1 = ready)
  novaCharges: number;
  maxNovaCharges: number;
  partnerLevel: number;
  autoAim: boolean;
  muted: boolean;
  bgmEnabled: boolean;
  graphicsMode: GraphicsMode;
  winterTheme: boolean;
  gameMode: GameMode;
  giftBoxesCollected: number;
  rankPoints: number;
  runRpEarned: number;
  isZavoyevatel: boolean;
  isBossActive: boolean;
  bossHpRatio: number;
  bossLabel: string;
  snowyGiftHp?: number;
  snowyGiftMaxHp?: number;
  snowyGiftPersonalDmg?: number;
  snowyGiftTopDamageers?: SnowyGiftDamageEntry[];
  snowyGiftPlayersCount?: number;
  waveBannerText: string | null;
  waveBannerSubtext: string | null;
  waveBannerKind: 'start' | 'transition' | 'boss';
  newRecordBanner?: NewRecordBannerData | null;
  cyberEntryProgress?: number; // 0..1 (1 = complete)
  bestScore?: number;
  runScore?: number;
  localDowned: boolean;
  localReviveProgress: number;
  coopRoomCode: string | null;
  coopAlly: CoopAllyHud | null;
  coopAllies?: CoopAllyHud[];
  coopPlayerCount?: number;
  coopMaxPlayers?: number;
  coopLocalKills?: number;
  duelId: string | null;
  duelOpponent: DuelOpponentHud | null;
  rankUpBanner: RankUpEvent | null;
  playerId?: string;
  playerNickname?: string;
  equippedFighter?: FighterClassId;
  realWins?: number;
  ucBalance?: number;
  equippedVehicle?: VehicleId | null;
  vehicleLevel?: number;
  vehicleAbilityRatio?: number; // 0..1 (1 = ready)
  vehicleAbilityActiveRatio?: number; // 0..1 active boost timer
  speedKmh?: number;
  equippedCompanion?: CompanionId;
  companionShield?: number;
  companionShieldMax?: number;
  companionShieldCooldown?: number;
  companionAbilityActive?: boolean;
}

export interface DuelOpponentHud {
  uid: string;
  nickname: string;
  classId: FighterClassId;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  rankPoints: number;
  rankTier: number;
}

export interface DuelSummary {
  duelId: string;
  won: boolean;
  opponentNickname: string;
  opponentFighter: FighterClassId;
  rewardTon: number;
  rewardRp: number;
  rankPointsBefore: number;
  rankPointsAfter: number;
  totalTonLifetime: number;
}

export interface RunSummary {
  classId: FighterClassId;
  gameMode: GameMode;
  waveReached: number;
  bestWave: number;
  kills: number;
  maxCombo: number;
  runTonEarned: number;
  totalTonLifetime: number;
  isNewBestWave: boolean;
  rankPointsBefore: number;
  rankPointsEarned: number;
  rankPointsAfter: number;
}

export interface EventChestReward {
  kind: 'ton' | 'upgrade';
  label: string;
  tonAmount: number;
  upgradeId?: PermanentUpgradeId;
  newLevel?: number;
}

export interface EventCompletionSummary {
  victory: boolean;
  kills: number;
  giftBoxesOpened: number;
  runTonCollected: number;
  chestBonusTon: number;
  totalTonGained: number;
  totalTonLifetime: number;
  rewards: EventChestReward[];
  nextAvailableAt: number;
}

export interface DailyRewardsProgress {
  streakDay: number; // 1..7 (next day to claim)
  lastClaimAt: number; // epoch ms, 0 if never claimed
}

export interface DailyRewardStepDef {
  day: number; // 1..7
  label: string;
  currency: 'TON' | 'UC';
  amount: number;
}

export type PromoVehicleBonusId = VehicleId | 'bonus_pass_unlock';

export interface PromoCodeDef {
  code: string;
  rewardTon: number;
  rewardUc: number;
  rewardKopusId: KopusId | null;
  rewardVehicleBonus: PromoVehicleBonusId | null;
  maxUses: number;
  unlimitedUses?: boolean;
  usedCount: number;
  active: boolean;
  createdAt: number;
  createdBy: string;
  expiresAt: number | null;
  redeemedBy?: Record<string, number>;
}

export interface UpgradeCashbackResult {
  ok: boolean;
  progress: SavedProgress;
  cost: number;
  currency: 'TON' | 'UC';
  discountPct: number;
  cashbackAmount: number;
  netCost: number;
  newLevel?: number;
  error?: string;
}

export interface SavedProgress {
  playerId: string;
  shortId?: string;
  nickname: string;
  welcomeBonusClaimed: boolean;
  totalTon: number;
  uc?: number;
  bestWave: number;
  bestScore?: number;
  realWins?: number;
  matchesPlayed?: number;
  ownedFighters: FighterClassId[];
  equippedFighter: FighterClassId;
  permanentUpgrades: Record<PermanentUpgradeId, number>;
  kopus?: KopusProgress;
  vehicles?: VehicleProgress;
  companions?: CompanionProgress;
  arenaMaps?: ArenaMapProgress;
  carIdCount?: number;
  bentleyCaseSpins?: number;
  bentleyCaseCycleId?: number;
  bonusPassClaimedCycles?: number[];
  claimedRankTiers?: string[];
  dailyRewards?: DailyRewardsProgress;
  redeemedCodes?: Record<string, number>;
  graphicsMode: GraphicsMode;
  winterTheme: boolean;
  rankPoints: number;
  isZavoyevatel?: boolean;
  zavoyevatelUntil?: number | null;
  zavoyevatelGrantedByAdmin?: boolean;
  zavoyevatelCount?: number;
  zavoyevatelLastCycleId?: number;
  seasonNumber?: number;
  eventNextAvailableAt: number;
  adminVisible?: boolean;
  adminHiddenFromLeaderboard?: boolean;
  adminEconomyUpdatedAt?: number;
  adminUcUpdatedAt?: number;
  adminCarIdUpdatedAt?: number;
  adminRankUpdatedAt?: number;
  adminResetAt?: number;
  updatedAt?: number;
}

export interface LeaderboardEntry {
  uid: string;
  playerId?: string;
  shortId?: string;
  nickname: string;
  equippedFighter: FighterClassId;
  kopus?: KopusProgress;
  kopusId?: KopusId;
  kopusLevel?: number;
  winterTheme?: boolean;
  rankPoints: number;
  rankTier?: number;
  rankName?: string;
  isZavoyevatel?: boolean;
  zavoyevatelUntil?: number | null;
  zavoyevatelCount?: number;
  totalTon: number;
  uc?: number;
  carIdCount?: number;
  vehicles?: VehicleProgress;
  equippedVehicle?: VehicleId | null;
  vehicleLevel?: number;
  companions?: CompanionProgress;
  equippedCompanion?: CompanionId;
  bestWave: number;
  realWins?: number;
  matchesPlayed?: number;
  isAdmin?: boolean;
  adminVisible?: boolean;
  adminHiddenFromLeaderboard?: boolean;
  updatedAt: number;
  isOnline?: boolean;
}

export interface CoopPlayerSync {
  uid: string;
  playerId?: string;
  nickname: string;
  x: number;
  y: number;
  angle: number;
  hullAngle: number;
  equippedFighter: FighterClassId;
  equippedVehicle?: VehicleId | null;
  vehicleLevel?: number;
  winterTheme: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  downed: boolean;
  reviveProgress: number;
  shootSeq: number;
  shootAngle: number;
  weaponKind: WeaponKind;
  rankPoints: number;
  rankTier: number;
  isZavoyevatel?: boolean;
  isAdmin?: boolean;
  adminVisible?: boolean;
  slotIndex?: number;
  kills?: number;
  updatedAt: number;
}

export interface CoopEnemySync {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  angle: number;
  aiState: 'move' | 'windup' | 'attack' | 'cooldown' | 'dying';
  hasSantaHat: boolean;
}

export interface CoopHostWorldSync {
  wave: number;
  enemiesRemaining: number;
  enemies: CoopEnemySync[];
  reviveTargetUid?: string | null;
  reviveCompleteSeq?: number;
  updatedAt: number;
}

export interface CoopEnemyHitEvent {
  id: string;
  enemyId: number;
  damage: number;
  fromUid: string;
  t: number;
}

export interface CoopRoomState {
  roomCode: string;
  hostUid: string;
  guestUid?: string | null;
  maxPlayers?: number;
  status: 'waiting' | 'playing' | 'ended';
  createdAt: number;
  players: Record<string, CoopPlayerSync>;
  hostState?: CoopHostWorldSync;
}

export interface DuelInvite {
  id: string;
  duelId: string;
  fromUid: string;
  fromPlayerId?: string;
  fromNickname: string;
  fromFighter: FighterClassId;
  fromRankPoints: number;
  fromRankTier: number;
  toUid: string;
  toNickname: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  createdAt: number;
}

export interface DuelPlayerSync {
  uid: string;
  nickname: string;
  x: number;
  y: number;
  angle: number;
  hullAngle: number;
  equippedFighter: FighterClassId;
  equippedVehicle?: VehicleId | null;
  vehicleLevel?: number;
  winterTheme: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shootSeq: number;
  shootAngle: number;
  weaponKind: WeaponKind;
  rankPoints: number;
  rankTier: number;
  isZavoyevatel?: boolean;
  dead: boolean;
  updatedAt: number;
}

export interface DuelHitEvent {
  id: string;
  targetUid: string;
  fromUid: string;
  damage: number;
  t: number;
}

export interface DuelRoomState {
  duelId: string;
  challengerUid: string;
  opponentUid: string;
  status: 'waiting' | 'playing' | 'finished';
  winnerUid: string | null;
  createdAt: number;
  players: Record<string, DuelPlayerSync>;
}

export interface DuelQueueEntry {
  uid: string;
  shortId: string;
  nickname: string;
  equippedFighter: FighterClassId;
  rankPoints: number;
  rankTier: number;
  joinedAt: number;
  duelId?: string;
  matchedWithUid?: string;
  challengerUid?: string;
  opponentNickname?: string;
  opponentFighter?: FighterClassId;
  opponentRankPoints?: number;
  opponentRankTier?: number;
}

export interface PlayerDirectoryEntry {
  uid: string;
  playerId: string;
  shortId?: string;
  nickname: string;
  equippedFighter: FighterClassId;
  kopus?: KopusProgress;
  kopusId?: KopusId;
  kopusLevel?: number;
  rankPoints: number;
  isZavoyevatel?: boolean;
  zavoyevatelCount?: number;
  bestWave?: number;
  realWins?: number;
  matchesPlayed?: number;
  totalTon: number;
  uc?: number;
  carIdCount?: number;
  vehicles?: VehicleProgress;
  equippedVehicle?: VehicleId | null;
  vehicleLevel?: number;
  companions?: CompanionProgress;
  equippedCompanion?: CompanionId;
  isAdmin?: boolean;
  adminVisible?: boolean;
  isBanned?: boolean;
  updatedAt: number;
}

export interface BanRecord {
  uid?: string;
  banned: boolean;
  nickname?: string;
  shortId?: string;
  reason?: string;
  bannedBy?: string;
  bannedAt: number;
  banUntil?: number | null;
}

export interface AppealEntry {
  id: string;
  uid: string;
  shortId: string;
  nickname: string;
  message: string;
  createdAt: number;
  status?: 'pending' | 'resolved';
}

export type PlayerNotificationKind =
  | 'ton_transfer'
  | 'admin_ton_grant'
  | 'admin_ton_deduct'
  | 'admin_uc_grant'
  | 'admin_uc_deduct'
  | 'admin_car_id_grant'
  | 'admin_car_id_deduct'
  | 'admin_rank_set'
  | 'admin_account_reset'
  | 'bonus_pass_freeze'
  | 'bonus_pass_cycle'
  | 'zavoyevatel_promoted'
  | 'zavoyevatel_revoked'
  | 'season_reset'
  | 'snowy_gift_reward'
  | 'promo_redeemed'
  | 'daily_reward'
  | 'upgrade_cashback'
  | 'bentley_case_freeze'
  | 'bentley_case_archive'
  | 'bentley_case_restore'
  | 'bentley_case_win'
  | 'owner_admin_granted'
  | 'owner_admin_revoked';

export interface AdminRoleEntry {
  shortId: string;
  uid?: string;
  nickname: string;
  assignedBy: string;
  assignedAt: number;
  isOwner?: boolean;
}

export interface PlayerNotification {
  id: string;
  kind: PlayerNotificationKind;
  amountTon: number;
  resultTon?: number;
  amountUc?: number;
  resultUc?: number;
  amountCarId?: number;
  resultCarId?: number;
  discountPct?: number;
  cycleId?: number;
  newRankPoints?: number;
  newRankName?: string;
  seasonNumber?: number;
  conquerorCount?: number;
  unlockedCompanionId?: CompanionId;
  fromUid: string;
  fromNickname: string;
  fromPlayerId: string;
  fromAdmin: boolean;
  message: string;
  createdAt: number;
}

export interface SnowyGiftRoomPlayerSync {
  uid: string;
  shortId: string;
  nickname: string;
  x: number;
  y: number;
  angle: number;
  hullAngle: number;
  equippedFighter: FighterClassId;
  equippedVehicle?: VehicleId | null;
  vehicleLevel?: number;
  kopusId: KopusId;
  kopusLevel: number;
  winterTheme: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  rankPoints: number;
  rankTier: number;
  isZavoyevatel?: boolean;
  isAdmin?: boolean;
  adminVisible?: boolean;
  shootSeq: number;
  shootAngle: number;
  weaponKind: WeaponKind;
  updatedAt: number;
}


export type ArenaMapId = 'kiber_taktik' | 'qishki_neon' | 'tungi_asfalt' | 'muzli_qala' | 'oltin_zavoyevatel';

export interface ArenaMapProgress {
  owned: ArenaMapId[];
  equipped: ArenaMapId;
}
