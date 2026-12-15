import type {
  ArenaObstacle,
  BonusPassThemeDef,
  CompanionCaseItemDef,
  CompanionDef,
  CompanionId,
  CompanionProgress,
  DailyRewardStepDef,
  DailyRewardsProgress,
  FighterClassDef,
  FighterClassId,
  KopusDef,
  KopusId,
  KopusProgress,
  PermanentUpgradeDef,
  PermanentUpgradeId,
  RankDef,
  VehicleDef,
  VehicleId,
  VehicleProgress,
} from './types';

export const ARENA_WIDTH = 2200;
export const ARENA_HEIGHT = 1500;
export const COOP_MAX_PLAYERS = 5;
export const COOP_SPAWN_POINTS: ReadonlyArray<readonly [number, number]> = [
  [1100, 580],
  [1270, 700],
  [1205, 900],
  [995, 900],
  [930, 700],
];
export const MAX_COMBO = 20;
export const KILLS_PER_COMBO_STEP = 4;
export const BASE_COMBO_DURATION = 5.0;
export const BASE_PICKUP_RADIUS = 145;
export const WAVE_TRANSITION_SECONDS = 2.0;
export const EVENT_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours
export const EVENT_TOTAL_WAVES = 3;
export const WELCOME_YELLOW_COINS = 5;

export const ZAVOYEVATEL_CYCLE_MS = 24 * 60 * 60 * 1000; // 24 hours (1 day)
export const ZAVA_WINDOW_DURATION_MS = ZAVOYEVATEL_CYCLE_MS; // 24 hours Zava claim window after rollover
export const ZAVOYEVATEL_TRANSITION_FREEZE_MS = 1400; // Brief Top 5 freeze/hide during cycle rollover
export const ZAVOYEVATEL_MIN_RP = 6500;
export const ZAVOYEVATEL_MIN_WINS = 50;
export const SEASON_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days standard repeating season
export const SEASON_CYCLE_MS = SEASON_DURATION_MS;
export const SEASON_DURATION_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  durationMs: number;
}> = [
  { id: '10m', label: '10 daqiqa', durationMs: 10 * 60 * 1000 },
  { id: '1h', label: '1 soat', durationMs: 60 * 60 * 1000 },
  { id: '1d', label: '1 kun', durationMs: 24 * 60 * 60 * 1000 },
  { id: '3d', label: '3 kun', durationMs: 3 * 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 kun', durationMs: 7 * 24 * 60 * 60 * 1000 },
];
export const SNOWY_GIFT_OPEN_MS = 60 * 60 * 1000; // 1 hour open
export const SNOWY_GIFT_CLOSED_MS = 60 * 60 * 1000; // 1 hour closed
export const SNOWY_GIFT_COOLDOWN_MS = SNOWY_GIFT_CLOSED_MS;
export const SNOWY_GIFT_MAX_HP = 5_000_000;
export const SNOWY_GIFT_LAST_HIT_TON = 1_500_000;
export const SNOWY_GIFT_LAST_HIT_RP = 50;
export const SNOWY_GIFT_TOP3_TON = 750_000;
export const SNOWY_GIFT_TOP3_RP = 30;
export const SNOWY_GIFT_PARTICIPANT_TON = 200_000;
export const SNOWY_GIFT_PARTICIPANT_RP = 15;

export const STORAGE_KEY = 'kiber_arena_progress_v1';
export const CYCLE_LIMITS_STORAGE_KEY = 'kiber_arena_cycle_limits_v1';
export const LOCAL_UID_KEY = 'kiber_arena_local_uid_v1';
export const BGM_STORAGE_KEY = 'kiber_arena_bgm_enabled_v1';
export const AUDIO_MUTED_STORAGE_KEY = 'kiber_arena_audio_muted_v1';
export const BGM_VOLUME_STORAGE_KEY = 'kiber_arena_bgm_volume_v1';
export const CHRISTMAS_BGM_SRC = '/christmas.mp3';
export const CHRISTMAS_BGM_ASSET_SRC =
  '/assets/aistudio/Brenda_Lee_-_Rockin____Around_The_Christmas_Tree_52849abb.mp3';
export const CHRISTMAS_BGM_DEFAULT_VOLUME = 0.35;

export const DEFAULT_PERMANENT_UPGRADES: Record<PermanentUpgradeId, number> = {
  qurol_zarar: 0,
  otish_tezligi: 0,
  jon_qalqon: 0,
  ai_sherik: 0,
  ton_magnit: 0,
};

export const DEFAULT_KOPUS_PROGRESS: KopusProgress = {
  owned: ['standart_qalqon'],
  equipped: 'standart_qalqon',
  levels: {
    standart_qalqon: 1,
    titan_zirh: 1,
    kiber_aegis: 1,
    kvant_kopus: 1,
  },
};

export const BONUS_PASS_CYCLE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const MIN_UC_ADJUST = 1;
export const MAX_UC_ADJUST = 10_000_000;
export const UC_DONATE_PRESETS = [50, 150, 300, 600, 1_500, 5_000] as const;
export const MIN_CAR_ID_ADJUST = 1;
export const MAX_CAR_ID_ADJUST = 10_000;
export const CAR_ID_ADMIN_PRESETS = [1, 2, 3, 5, 10, 25] as const;
export const BONUS_PASS_BANNER_IMAGE = '/assets/aistudio/channels4_profile_0df8d4f7.jpg';

export const UPGRADE_DISCOUNT_MIN_PCT = 5;
export const UPGRADE_DISCOUNT_MAX_PCT = 15;

export const DAILY_REWARD_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
export const DEFAULT_DAILY_REWARDS: DailyRewardsProgress = {
  streakDay: 1,
  lastClaimAt: 0,
};

export const DAILY_REWARD_SCHEDULE: DailyRewardStepDef[] = [
  { day: 1, label: '1-KUN', currency: 'TON', amount: 100_000 },
  { day: 2, label: '2-KUN', currency: 'TON', amount: 175_000 },
  { day: 3, label: '3-KUN', currency: 'UC', amount: 100 },
  { day: 4, label: '4-KUN', currency: 'TON', amount: 250_000 },
  { day: 5, label: '5-KUN', currency: 'TON', amount: 375_000 },
  { day: 6, label: '6-KUN', currency: 'UC', amount: 100 },
  { day: 7, label: '7-KUN', currency: 'TON', amount: 550_000 },
];

export const PROMO_EXPIRATION_OPTIONS: Array<{ id: string; label: string; durationMs: number | null }> = [
  { id: '1h', label: '1 soat', durationMs: 1 * 60 * 60 * 1000 },
  { id: '24h', label: '24 soat', durationMs: 24 * 60 * 60 * 1000 },
  { id: '3d', label: '3 kun', durationMs: 3 * 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 kun', durationMs: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 kun', durationMs: 30 * 24 * 60 * 60 * 1000 },
  { id: 'never', label: 'CHEKSIZ (∞)', durationMs: null },
];

export const BENTLEY_CASE_DURATION_MS = 15 * 24 * 60 * 60 * 1000; // 15 days
export const BENTLEY_CASE_BASE_UC = 50;

export const DEFAULT_VEHICLE_PROGRESS: VehicleProgress = {
  owned: [],
  equipped: null,
  levels: {
    kumush_hypercar: 1,
    qizil_v12_hypercar: 1,
    bentley_gt_speed: 1,
    bentley_bentayga_v8: 1,
  },
};

export const VEHICLE_CLASSES: Record<VehicleId, VehicleDef> = {
  kumush_hypercar: {
    id: 'kumush_hypercar',
    category: 'bonus_pass',
    name: 'KUMUSH JANGCHI HYPERCAR',
    subtitle: 'Jangchi Kumush · 1★–4★ (LVL 1–4)',
    description:
      "Kumush metallic Pagani Huayra shassisi, Korpus reaktiv zirhi va tomga o‘rnatilgan Jangchi lazer minorasi. 3★ (LVL 3) da yonib-o‘chib yo‘qoluvchi kiber-izlar, 4★ (LVL 4) da muz-havorang Mach harakat izi ochiladi.",
    color: '#e2e8f0',
    accentColor: '#38bdf8',
    trailColor: '#38bdf8',
    trailSecondaryColor: '#e0f2fe',
    unlockCostUc: 300,
    maxLevel: 4,
    upgradeBaseUc: 200,
    upgradeStepUc: 200,
    baseSpeedBonus: 36,
    speedPerLevel: 18,
    baseShieldBonus: 35,
    shieldPerLevel: 25,
    baseDamagePct: 6,
    damagePctPerLevel: 4,
    baseArmorPct: 3,
    armorPctPerLevel: 2,
    modelGlbPath: '/assets/aistudio/2014_pagani_huayra.glb',
    topDownImage: '/assets/aistudio/photo_2026-12-09_13-37-59_df61265a.jpg',
    defaultImage: '/assets/aistudio/channels4_profile_0df8d4f7.jpg',
    previewImages: [
      { label: 'Old', src: '/assets/aistudio/channels4_profile_0df8d4f7.jpg' },
      { label: 'Yon', src: '/assets/aistudio/photo_2026-12-09_13-37-32_0df14177.jpg' },
      { label: 'Orqa', src: '/assets/aistudio/photo_2026-12-09_13-37-51_11d53307.jpg' },
      { label: 'Yuqori', src: '/assets/aistudio/photo_2026-12-09_13-37-59_df61265a.jpg' },
    ],
  },
  qizil_v12_hypercar: {
    id: 'qizil_v12_hypercar',
    category: 'bonus_pass',
    name: 'QIZIL V12 JANGCHI HYPERCAR',
    subtitle: 'Jangchi V12 · 1★–4★ (LVL 1–4)',
    description:
      "Qizil V12 SVJ jangovar shassisi, kiber-Korpus zirh plitalari va plazma Jangchi minorasi. 3★ (LVL 3) da yonib-o‘chib yo‘qoluvchi kiber-izlar, 4★ (LVL 4) da olovli qizil-oltin Mach harakat izi ochiladi.",
    color: '#f43f5e',
    accentColor: '#fb7185',
    trailColor: '#ff2a55',
    trailSecondaryColor: '#fbbf24',
    unlockCostUc: 450,
    maxLevel: 4,
    upgradeBaseUc: 250,
    upgradeStepUc: 250,
    baseSpeedBonus: 42,
    speedPerLevel: 22,
    baseShieldBonus: 45,
    shieldPerLevel: 30,
    baseDamagePct: 10,
    damagePctPerLevel: 5,
    baseArmorPct: 4,
    armorPctPerLevel: 2,
    modelGlbPath: '/assets/aistudio/lamborghini_aventador_svj_pubg.glb',
    topDownImage: '/assets/aistudio/photo_2026-12-09_13-38-24_54b9aeaa.jpg',
    defaultImage: '/assets/aistudio/photo_2026-12-09_13-38-04_430541cb.jpg',
    previewImages: [
      { label: 'Old', src: '/assets/aistudio/photo_2026-12-09_13-38-04_430541cb.jpg' },
      { label: 'Chap yon', src: '/assets/aistudio/photo_2026-12-09_13-38-10_ffee5607.jpg' },
      { label: 'Orqa', src: '/assets/aistudio/photo_2026-12-09_13-38-15_53de0d9d.jpg' },
      { label: 'O‘ng yon', src: '/assets/aistudio/photo_2026-12-09_13-38-21_518c7a3d.jpg' },
      { label: 'Yuqori', src: '/assets/aistudio/photo_2026-12-09_13-38-24_54b9aeaa.jpg' },
    ],
  },
  bentley_gt_speed: {
    id: 'bentley_gt_speed',
    category: 'supercar',
    name: 'BENTLEY GT SPEED',
    subtitle: '2025 Continental GT Speed · SUPER CAR (1★–4★)',
    description:
      "Eksklyuziv kiber-kupe Bentley Continental GT Speed: qo‘sh plazma otishmasi, Nitro To‘lqin Zarba maxsus qobiliyati [F], 3★ (LVL 3) da yonib-o‘chuvchi kiber-izlar va 4★ (LVL 4) da laym-oltin Mach harakat izi.",
    color: '#a3e635',
    accentColor: '#84cc16',
    trailColor: '#84cc16',
    trailSecondaryColor: '#f5b800',
    unlockCostUc: 1_200,
    unlockCostTon: 1_000_000_000,
    unlockCostCarId: 1,
    maxLevel: 4,
    upgradeBaseUc: 300,
    upgradeStepUc: 300,
    baseSpeedBonus: 54,
    speedPerLevel: 26,
    baseShieldBonus: 70,
    shieldPerLevel: 35,
    baseDamagePct: 16,
    damagePctPerLevel: 7,
    baseArmorPct: 6,
    armorPctPerLevel: 3,
    weaponDesc: 'OTISHMA: Qo‘sh Superkar Plazma Zambaragi',
    abilityName: 'NITRO TO‘LQIN ZARBA [F]',
    abilityDesc: '+45% Tezlik, Qalqon tiklanishi va Kiber-To‘lqin zarbasi (4s)',
    modelGlbPath: '/assets/aistudio/2025_bentley_continental_gt_speed.glb',
    topDownImage: '',
    defaultImage: '',
    previewImages: [],
  },
  bentley_bentayga_v8: {
    id: 'bentley_bentayga_v8',
    category: 'supercar',
    name: 'BENTLEY BENTAYGA V8',
    subtitle: '2018 Bentayga V8 Kiber SUV · SUPER CAR (1★–4★)',
    description:
      "Og‘ir kiber-zirhli Bentley Bentayga V8 jangovar SUV: V8 og‘ir otishmasi, Titan Kiber-Qalqon va Kvant To‘lqin Zarba maxsus qobiliyati [F], 3★ (LVL 3) da yonib-o‘chuvchi kiber-izlar va 4★ (LVL 4) da binafsha-neon Mach harakat izi.",
    color: '#c084fc',
    accentColor: '#a855f7',
    trailColor: '#a855f7',
    trailSecondaryColor: '#00f0ff',
    unlockCostUc: 1_800,
    unlockCostTon: 1_000_000_000,
    unlockCostCarId: 1,
    maxLevel: 4,
    upgradeBaseUc: 350,
    upgradeStepUc: 350,
    baseSpeedBonus: 48,
    speedPerLevel: 24,
    baseShieldBonus: 110,
    shieldPerLevel: 45,
    baseDamagePct: 18,
    damagePctPerLevel: 8,
    baseArmorPct: 10,
    armorPctPerLevel: 4,
    weaponDesc: 'OTISHMA: V8 Og‘ir Zirhli Plazma To‘pi',
    abilityName: 'TITAN KIBER-QALQON VA ZARBA [F]',
    abilityDesc: '+45% Tezlik, kuchli Qalqon surge va Kvant To‘lqin zarbasi (4s)',
    modelGlbPath: '/assets/aistudio/2018_bentley_bentayga_v8.glb',
    topDownImage: '',
    defaultImage: '',
    previewImages: [],
  },
};

export const VEHICLE_LIST: VehicleDef[] = [
  VEHICLE_CLASSES.kumush_hypercar,
  VEHICLE_CLASSES.qizil_v12_hypercar,
];

export const SUPERCAR_VEHICLE_LIST: VehicleDef[] = [
  VEHICLE_CLASSES.bentley_gt_speed,
  VEHICLE_CLASSES.bentley_bentayga_v8,
];

export const ALL_VEHICLE_LIST: VehicleDef[] = [
  ...VEHICLE_LIST,
  ...SUPERCAR_VEHICLE_LIST,
];

export const BENTLEY_CASE_ITEMS = [
  {
    id: 'bentley_gt_speed',
    name: 'Bentley GT Speed',
    subtitle: 'Afsonaviy Super Car (1★–4★)',
    dropType: 'vehicle' as const,
    chance: 1.5,
    rarity: 'legendary' as const,
    color: '#f5b800',
    bgGrad: 'linear-gradient(145deg, rgba(245,184,0,0.28), rgba(25,20,6,0.92))',
    vehicleId: 'bentley_gt_speed' as const,
    duplicateTonCompensation: 500_000,
  },
  {
    id: 'bentley_bentayga_v8',
    name: 'Bentley Bentayga V8',
    subtitle: 'Afsonaviy Kiber SUV (1★–4★)',
    dropType: 'vehicle' as const,
    chance: 1.0,
    rarity: 'legendary' as const,
    color: '#ff9500',
    bgGrad: 'linear-gradient(145deg, rgba(255,149,0,0.28), rgba(28,15,5,0.92))',
    vehicleId: 'bentley_bentayga_v8' as const,
    duplicateTonCompensation: 750_000,
  },
  {
    id: 'car_id_coupon',
    name: 'CAR ID Kuponi',
    subtitle: 'SUPER CAR bo‘limida Bentley ochish uchun 1×',
    dropType: 'car_id' as const,
    chance: 4.0,
    rarity: 'epic' as const,
    color: '#c084fc',
    bgGrad: 'linear-gradient(145deg, rgba(168,85,247,0.28), rgba(20,10,36,0.92))',
  },
  {
    id: 'ton_1500',
    name: '1,500 TON',
    subtitle: 'To‘g‘ridan-to‘g‘ri TON balansingizga',
    dropType: 'ton' as const,
    chance: 6.0,
    rarity: 'rare' as const,
    color: '#38bdf8',
    bgGrad: 'linear-gradient(145deg, rgba(56,189,248,0.24), rgba(8,22,40,0.92))',
    tonAmount: 1_500,
  },
  {
    id: 'ton_1000',
    name: '1,000 TON',
    subtitle: 'To‘g‘ridan-to‘g‘ri TON balansingizga',
    dropType: 'ton' as const,
    chance: 9.0,
    rarity: 'rare' as const,
    color: '#00f0ff',
    bgGrad: 'linear-gradient(145deg, rgba(0,240,255,0.22), rgba(7,24,38,0.92))',
    tonAmount: 1_000,
  },
  {
    id: 'ton_500',
    name: '500 TON',
    subtitle: 'To‘g‘ridan-to‘g‘ri TON balansingizga',
    dropType: 'ton' as const,
    chance: 14.0,
    rarity: 'uncommon' as const,
    color: '#39ff14',
    bgGrad: 'linear-gradient(145deg, rgba(57,255,20,0.2), rgba(7,26,18,0.92))',
    tonAmount: 500,
  },
  {
    id: 'ton_250',
    name: '250 TON',
    subtitle: 'To‘g‘ridan-to‘g‘ri TON balansingizga',
    dropType: 'ton' as const,
    chance: 18.0,
    rarity: 'common' as const,
    color: '#94a3b8',
    bgGrad: 'linear-gradient(145deg, rgba(148,163,184,0.16), rgba(13,19,34,0.92))',
    tonAmount: 250,
  },
  {
    id: 'ton_100',
    name: '100 TON',
    subtitle: 'To‘g‘ridan-to‘g‘ri TON balansingizga',
    dropType: 'ton' as const,
    chance: 23.5,
    rarity: 'common' as const,
    color: '#64748b',
    bgGrad: 'linear-gradient(145deg, rgba(100,116,139,0.16), rgba(11,16,30,0.92))',
    tonAmount: 100,
  },
  {
    id: 'vip_bonus',
    name: 'VIP Status Mukofoti',
    subtitle: '+2,500 TON Eksklyuziv Bonus',
    dropType: 'bonus' as const,
    chance: 11.5,
    rarity: 'uncommon' as const,
    color: '#fbbf24',
    bgGrad: 'linear-gradient(145deg, rgba(251,191,36,0.22), rgba(26,18,7,0.92))',
    tonAmount: 2_500,
  },
  {
    id: 'titan_zirh_bonus',
    name: 'Titan Kiber-Zirh Bonusi',
    subtitle: '+1,200 TON Zirh To‘plami',
    dropType: 'bonus' as const,
    chance: 11.5,
    rarity: 'uncommon' as const,
    color: '#34d399',
    bgGrad: 'linear-gradient(145deg, rgba(52,211,153,0.22), rgba(6,26,20,0.92))',
    tonAmount: 1_200,
  },
];

export const BONUS_PASS_THEMES: BonusPassThemeDef[] = [
  {
    cycleIndex: 0,
    title: 'QISHKI PREMYERA: KUMUSH VA QIZIL V12',
    subtitle: 'Ikkala afsonaviy kiber-giperkar bir vaqtda ochiq · LVL 4 maxsus harakat izlari',
    badgeText: 'PREMYERA SIKLI',
    featuredVehicleId: 'qizil_v12_hypercar',
    activeVehicleIds: ['kumush_hypercar', 'qizil_v12_hypercar'],
    accentColor: '#fb7185',
    milestoneBonusTon: 15_000,
  },
  {
    cycleIndex: 1,
    title: 'V12 INQILOBI: QIZIL KIBER-BO‘RON',
    subtitle: 'Qizil V12 Hypercar 7 kunlik maxsus Bonus Pass fasli · Yangi mukofotlar',
    badgeText: 'V12 EKSKLYUZIV',
    featuredVehicleId: 'qizil_v12_hypercar',
    activeVehicleIds: ['qizil_v12_hypercar'],
    accentColor: '#f43f5e',
    milestoneBonusTon: 25_000,
  },
  {
    cycleIndex: 2,
    title: 'KUMUSH AERO: MUZ TEZLIGI',
    subtitle: 'Kumush Hypercar aero-muhandislik fasli · LVL 4 Mach tezlik chiziqlari',
    badgeText: 'KUMUSH AERO',
    featuredVehicleId: 'kumush_hypercar',
    activeVehicleIds: ['kumush_hypercar'],
    accentColor: '#38bdf8',
    milestoneBonusTon: 25_000,
  },
];

export const KOPUS_CLASSES: Record<KopusId, KopusDef> = {
  standart_qalqon: {
    id: 'standart_qalqon',
    name: 'Standart Qalqon',
    role: 'Bazaviy kiber-zirh',
    description: 'Boshlang‘ich bazaviy kiber-kopus: qo‘shimcha qalqon va yengil zarba himoyasi.',
    color: '#38bdf8',
    unlockCost: 0,
    baseBonusShield: 25,
    baseShieldBonus: 25,
    baseReductionPct: 6,
    shieldPerLevel: 12,
    reductionPerLevel: 1.5,
    maxLevel: 5,
    upgradeBaseCost: 350,
    upgradeCostStep: 250,
  },
  titan_zirh: {
    id: 'titan_zirh',
    name: 'Titan Zirh',
    role: 'Og‘ir titan plitalari',
    description: 'Mustahkamlangan titan plitalari bilan og‘ir zarbalardan ishonchli himoya.',
    color: '#34d399',
    unlockCost: 4_500,
    baseBonusShield: 85,
    baseShieldBonus: 85,
    baseReductionPct: 14,
    shieldPerLevel: 22,
    reductionPerLevel: 2.5,
    maxLevel: 5,
    upgradeBaseCost: 1_200,
    upgradeCostStep: 900,
  },
  kiber_aegis: {
    id: 'kiber_aegis',
    name: 'Kiber Aegis',
    role: 'Reaktiv energiya maydoni',
    description: 'Yuqori chastotali reaktiv maydon: qalqon sig‘imi va kuchli zarar kamaytirish.',
    color: '#c084fc',
    unlockCost: 25_000,
    baseBonusShield: 180,
    baseShieldBonus: 180,
    baseReductionPct: 22,
    shieldPerLevel: 35,
    reductionPerLevel: 3.5,
    maxLevel: 5,
    upgradeBaseCost: 4_500,
    upgradeCostStep: 3_000,
  },
  kvant_kopus: {
    id: 'kvant_kopus',
    name: 'Kvant Kopus',
    role: 'Afsonaviy maksimal himoya',
    description: 'Afsonaviy kvant zirhi: maksimal qalqon va eng yuqori zarar yutish qobiliyati.',
    color: '#FFE600',
    unlockCost: 180_000,
    baseBonusShield: 360,
    baseShieldBonus: 360,
    baseReductionPct: 32,
    shieldPerLevel: 65,
    reductionPerLevel: 4.0,
    maxLevel: 5,
    upgradeBaseCost: 18_000,
    upgradeCostStep: 12_000,
  },
};

export const KOPUS_LIST: KopusDef[] = [
  KOPUS_CLASSES.standart_qalqon,
  KOPUS_CLASSES.titan_zirh,
  KOPUS_CLASSES.kiber_aegis,
  KOPUS_CLASSES.kvant_kopus,
];

// PUBG Mobile style 10-tier Rank system: Bronza (V-I) .. Toj (3,700), As (4,200), As Master (5,000), As Dominator (5,800+), Zavoyevatel (6,500+, 50+ g'alaba & TOP 5)
export const RANK_TIERS: RankDef[] = [
  {
    id: 'bronza',
    tier: 1,
    name: 'Bronza (V–I)',
    minRp: 0,
    color: '#cd8c52',
    badgeBg: 'rgba(180, 83, 9, 0.22)',
    tonBonusPct: 0,
    hasSubdivisions: true,
  },
  {
    id: 'kumush',
    tier: 2,
    name: 'Kumush (V–I)',
    minRp: 1700,
    color: '#cbd5e1',
    badgeBg: 'rgba(148, 163, 184, 0.18)',
    tonBonusPct: 5,
    hasSubdivisions: true,
  },
  {
    id: 'oltin',
    tier: 3,
    name: 'Oltin (V–I)',
    minRp: 2200,
    color: '#facc15',
    badgeBg: 'rgba(250, 204, 21, 0.18)',
    tonBonusPct: 10,
    hasSubdivisions: true,
  },
  {
    id: 'platina',
    tier: 4,
    name: 'Platina (V–I)',
    minRp: 2700,
    color: '#2dd4bf',
    badgeBg: 'rgba(45, 212, 191, 0.18)',
    tonBonusPct: 16,
    hasSubdivisions: true,
  },
  {
    id: 'olmos',
    tier: 5,
    name: 'Olmos (V–I)',
    minRp: 3200,
    color: '#60a5fa',
    badgeBg: 'rgba(96, 165, 250, 0.2)',
    tonBonusPct: 22,
    hasSubdivisions: true,
  },
  {
    id: 'toj',
    tier: 6,
    name: 'Toj (V–I)',
    minRp: 3700,
    color: '#38bdf8',
    badgeBg: 'rgba(56, 189, 248, 0.22)',
    tonBonusPct: 30,
    hasSubdivisions: true,
    bannerKey: 'toj',
  },
  {
    id: 'as',
    tier: 7,
    name: 'As',
    minRp: 4200,
    color: '#fbbf24',
    badgeBg: 'rgba(251, 191, 36, 0.22)',
    tonBonusPct: 38,
    bannerKey: 'as',
  },
  {
    id: 'as_master',
    tier: 8,
    name: 'As Master',
    minRp: 5000,
    color: '#f43f5e',
    badgeBg: 'rgba(244, 63, 94, 0.22)',
    tonBonusPct: 44,
    bannerKey: 'as_master',
  },
  {
    id: 'as_dominator',
    tier: 9,
    name: 'As Dominator',
    minRp: 5800,
    color: '#d946ef',
    badgeBg: 'rgba(217, 70, 239, 0.24)',
    tonBonusPct: 50,
    bannerKey: 'as_dominator',
  },
  {
    id: 'zavoyevatel',
    tier: 10,
    name: 'ZAVOYEVATEL (GLOBAL CHEMPION)',
    minRp: 6500,
    color: '#FFE600',
    badgeBg: 'rgba(255, 230, 0, 0.24)',
    tonBonusPct: 55,
    bannerKey: 'zavoyevatel',
    requiresTop5: true,
  },
];

export const RANK_BANNER_SHEET_PATH = '/assets/aistudio/1000039955_665906cf.jpg';
export const RANK_BANNER_SHEET_W = 296;
export const RANK_BANNER_SHEET_H = 512;

export interface RankBannerCropSpec {
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  ringCenterX: number;
  ringCenterY: number;
  accentHex: string;
  secondaryHex: string;
  defaultLabel: string;
  particleTheme: 'frost' | 'amber' | 'ember' | 'cosmic' | 'crown';
}

export const RANK_BANNER_CROP_SPECS: Record<
  'toj' | 'as' | 'as_master' | 'as_dominator' | 'zavoyevatel',
  RankBannerCropSpec
> = {
  // 4th strip: Ice-blue frost/bubbles banner
  toj: {
    cropX: 40,
    cropY: 166,
    cropW: 196,
    cropH: 58,
    ringCenterX: 65.5,
    ringCenterY: 198.5,
    accentHex: '#38bdf8',
    secondaryHex: '#bae6fd',
    defaultLabel: 'TOJ',
    particleTheme: 'frost',
  },
  // 5th strip: Golden-amber butterfly/petals banner
  as: {
    cropX: 42,
    cropY: 232,
    cropW: 194,
    cropH: 52,
    ringCenterX: 66.0,
    ringCenterY: 259.0,
    accentHex: '#fbbf24',
    secondaryHex: '#fde68a',
    defaultLabel: 'AS',
    particleTheme: 'amber',
  },
  // 3rd strip: Crimson-red flame/ember banner
  as_master: {
    cropX: 44,
    cropY: 112,
    cropW: 195,
    cropH: 50,
    ringCenterX: 69.0,
    ringCenterY: 138.0,
    accentHex: '#fb7185',
    secondaryHex: '#fb923c',
    defaultLabel: 'AS MASTER',
    particleTheme: 'ember',
  },
  // 7th strip: Cosmic purple constellation/crescent banner with gold ribbon ends
  as_dominator: {
    cropX: 30,
    cropY: 354,
    cropW: 214,
    cropH: 58,
    ringCenterX: 64.5,
    ringCenterY: 384.0,
    accentHex: '#c084fc',
    secondaryHex: '#facc15',
    defaultLabel: 'AS DOMINATOR',
    particleTheme: 'cosmic',
  },
  // 8th (bottom) strip: Royal golden-yellow crowned banner with laurel leaves & purple ribbon tips
  zavoyevatel: {
    cropX: 20,
    cropY: 420,
    cropW: 240,
    cropH: 78,
    ringCenterX: 60.5,
    ringCenterY: 462.5,
    accentHex: '#FFE600',
    secondaryHex: '#fef08a',
    defaultLabel: 'ZAVOYEVATEL',
    particleTheme: 'crown',
  },
};

export const FIGHTER_CLASSES: Record<FighterClassId, FighterClassDef> = {
  uchburchak: {
    id: 'uchburchak',
    name: 'Uchburchak',
    role: 'Oddiy jangchi',
    weaponLabel: 'Qo‘sh Lazer',
    description: 'Boshlang‘ich standart jangchi — tezkor harakat va qo‘sh lazer.',
    color: '#00f5ff',
    glowColor: 'rgba(0, 245, 255, 0.75)',
    unlockCost: 0,
    maxHp: 100,
    baseShield: 0,
    speed: 330,
    damage: 14,
    fireInterval: 0.14,
    dashCooldown: 1.05,
    weaponKind: 'dual_laser',
    statRatings: { speed: 4, power: 3, armor: 2 },
  },
  tortburchak: {
    id: 'tortburchak',
    name: "To'rtburchak PRO",
    role: "Og'ir tank, qalqon va shotgun",
    weaponLabel: 'Kuchli Drobovik',
    description: "Og'ir tank, energiya qalqoni va 5 o‘qli kuchli shotgun zarbasi.",
    color: '#39ff14',
    glowColor: 'rgba(57, 255, 20, 0.75)',
    unlockCost: 300,
    maxHp: 175,
    baseShield: 65,
    speed: 255,
    damage: 17,
    fireInterval: 0.4,
    dashCooldown: 1.35,
    weaponKind: 'shotgun',
    statRatings: { speed: 3, power: 4, armor: 5 },
  },
  oltiburchak: {
    id: 'oltiburchak',
    name: 'Oltiburchak PRO',
    role: 'Kuchli snayper lazeri',
    weaponLabel: 'Teshib o‘tuvchi Relstran',
    description: 'Bir necha dushmanni bir chiziqda teshib o‘tuvchi kuchli snayper lazeri.',
    color: '#ff2a85',
    glowColor: 'rgba(255, 42, 133, 0.78)',
    unlockCost: 600,
    maxHp: 115,
    baseShield: 25,
    speed: 295,
    damage: 76,
    fireInterval: 0.5,
    dashCooldown: 1.1,
    weaponKind: 'railgun',
    statRatings: { speed: 4, power: 5, armor: 3 },
  },
  romb: {
    id: 'romb',
    name: 'Romb PRO',
    role: 'Elektr zanjirli zarba va tezkor dash',
    weaponLabel: 'Zanjirli Chaqmoq',
    description: 'Dushmanlar orasida sakrovchi elektr zanjirli zarba va eng tezkor Dash.',
    color: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.8)',
    unlockCost: 1000,
    maxHp: 120,
    baseShield: 30,
    speed: 335,
    damage: 32,
    fireInterval: 0.22,
    dashCooldown: 0.65,
    weaponKind: 'chain_lightning',
    statRatings: { speed: 5, power: 4, armor: 3 },
  },
  yulduz: {
    id: 'yulduz',
    name: 'Yulduz PRO',
    role: "Eng kuchli PRO jangchi — o'zi nishon topuvchi raketalar va yuqori tezlik",
    weaponLabel: 'Nishonli Mikro-Raketalar',
    description: "Eng kuchli PRO jangchi: yuqori tezlik, qalqon va o'zi nishon topuvchi raketalar.",
    color: '#ffd500',
    glowColor: 'rgba(255, 213, 0, 0.8)',
    unlockCost: 1800,
    maxHp: 145,
    baseShield: 45,
    speed: 360,
    damage: 30,
    fireInterval: 0.2,
    dashCooldown: 0.82,
    weaponKind: 'homing_missiles',
    statRatings: { speed: 5, power: 5, armor: 4 },
  },
  tank: {
    id: 'tank',
    name: 'TANK PRO',
    role: "Afsonaviy Kiber-Tank — AoE to‘p va ezib o‘tish",
    weaponLabel: 'Portlovchi Plazma To‘pi',
    description:
      "1,000,000 TON afsonasi: ulkan jon va zirh, gusenitsa zanjiri, nishonni mustaqil kuzatuvchi minora va kichik dushmanlarni ezib o‘tuvchi AoE snaryadlar.",
    color: '#ff6b2b',
    glowColor: 'rgba(255, 107, 43, 0.85)',
    unlockCost: 1_000_000,
    maxHp: 380,
    baseShield: 160,
    speed: 225,
    damage: 88,
    fireInterval: 0.42,
    dashCooldown: 1.45,
    weaponKind: 'cannon_aoe',
    statRatings: { speed: 2, power: 5, armor: 5 },
  },
};

export const FIGHTER_LIST: FighterClassDef[] = [
  FIGHTER_CLASSES.uchburchak,
  FIGHTER_CLASSES.tortburchak,
  FIGHTER_CLASSES.oltiburchak,
  FIGHTER_CLASSES.romb,
  FIGHTER_CLASSES.yulduz,
  FIGHTER_CLASSES.tank,
];

export const PRO_FIGHTER_LIST: FighterClassDef[] = [
  FIGHTER_CLASSES.tortburchak,
  FIGHTER_CLASSES.oltiburchak,
  FIGHTER_CLASSES.romb,
  FIGHTER_CLASSES.yulduz,
  FIGHTER_CLASSES.tank,
];

export const PERMANENT_UPGRADES: PermanentUpgradeDef[] = [
  {
    id: 'qurol_zarar',
    title: 'Qurol Zarari',
    subtitle: 'Barcha qurollarning asosiy zararini har darajada +15% oshiradi.',
    baseCost: 45,
    costStep: 35,
    maxLevel: 10,
    accentColor: '#ff2a85',
  },
  {
    id: 'otish_tezligi',
    title: 'Otish Tezligi',
    subtitle: 'O‘q uzish tezligini har darajada +10% tezlashtiradi.',
    baseCost: 45,
    costStep: 35,
    maxLevel: 10,
    accentColor: '#38bdf8',
  },
  {
    id: 'jon_qalqon',
    title: 'Maksimal Jon va Qalqon',
    subtitle: 'Har daraja uchun +20 Maksimal Jon va +15 Energiya Qalqoni qo‘shadi.',
    baseCost: 40,
    costStep: 30,
    maxLevel: 12,
    accentColor: '#39ff14',
  },
  {
    id: 'ton_magnit',
    title: 'TON Magnit Masofasi',
    subtitle: 'TON kristallarini tortish radiusini har darajada +28% kengaytiradi.',
    baseCost: 35,
    costStep: 28,
    maxLevel: 8,
    accentColor: '#ffd500',
  },
];

export const DUEL_WIN_TON = 250;
export const DUEL_WIN_RP = 180;
export const DUEL_LOSS_TON = 40;
export const DUEL_LOSS_RP = 25;

export const SOCIAL_LINKS = {
  youtube: 'https://youtube.com/@KAMETAGG',
  telegramChannel: 'https://t.me/KAMETA_YOUTUBE',
  telegramChannelUsername: '@KAMETA_YOUTUBE',
  telegramSupport: 'https://t.me/xlmxe',
} as const;

export const ADMIN_SHORT_IDS = ['6603'] as const;

const rawEnvAdminId =
  typeof import.meta !== 'undefined' &&
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_ADMIN_ID;

const normalizedEnvAdminId =
  typeof rawEnvAdminId === 'string' ? rawEnvAdminId.replace(/[^0-9]/g, '').trim() : '';

export const ADMIN_PLAYER_ID =
  /^\d{4}$/.test(normalizedEnvAdminId) ? normalizedEnvAdminId : ADMIN_SHORT_IDS[0];
export const OWNER_PLAYER_ID = ADMIN_PLAYER_ID;
export const BOTS_ENABLED = false as const;

export const MIN_TON_TRANSFER = 1_000;
export const MAX_TON_TRANSFER = 1_000_000_000;
export const TON_TRANSFER_PRESETS = [
  1_000,
  10_000,
  100_000,
  1_000_000,
  100_000_000,
  1_000_000_000,
] as const;

export const BAN_DURATION_OPTIONS: Array<{ id: string; label: string; durationMs: number | null }> = [
  { id: '1d', label: '1 kun', durationMs: 1 * 24 * 60 * 60 * 1000 },
  { id: '3d', label: '3 kun', durationMs: 3 * 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 kun', durationMs: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 kun', durationMs: 30 * 24 * 60 * 60 * 1000 },
  { id: '1y', label: '1 yil', durationMs: 365 * 24 * 60 * 60 * 1000 },
  { id: 'perm', label: 'Umrbod', durationMs: null },
];

export const DEFAULT_COMPANION_PROGRESS: CompanionProgress = {
  owned: ['spark_drone'],
  equipped: 'spark_drone',
  cyberFalconUnlockedCycleId: null,
  cyberFalconClaimedBadge: false,
};

export const COMPANION_CLASSES: Record<CompanionId, CompanionDef> = {
  spark_drone: {
    id: 'spark_drone',
    name: 'Spark Drone',
    rarity: 'starter',
    rarityLabel: 'Boshlang‘ich',
    role: 'Avto-Regeneratsiya Droni',
    abilityName: 'Avto-Regeneratsiya',
    abilityBadge: '+2% HP/sek',
    abilityStats: [
      'Passiv HP tiklanishi: +2% / sek',
      'Yashil / Kian puls effekti',
      'Barcha o‘yinchilar uchun bepul',
    ],
    description:
      'Jang davomida har soniyada +2% HP jonni yashil/kian puls bilan passiv tarzda tiklab boradi.',
    unlockMethod: 'starter',
    unlockCostUc: 0,
    color: '#22d3ee',
    accentColor: '#34d399',
    glowRgba: 'rgba(34, 211, 238, 0.45)',
  },
  plasma_wolf: {
    id: 'plasma_wolf',
    name: 'Plasma Wolf',
    rarity: 'epic',
    rarityLabel: 'Epik',
    role: 'Plazma Energiya Qalqoni',
    abilityName: 'Avto-Qalqon (12s)',
    abilityBadge: '50 Qalqon · 12s',
    abilityStats: [
      'Energiya qalqoni sig‘imi: 50',
      'Zarba va to‘qnashuv zararini yutadi',
      '12 soniyada avtomatik qayta zaryadlanadi',
    ],
    description:
      'Kiruvchi zarba va to‘qnashuv zararini yutuvchi Energiya Qalqonini beradi; 12 soniyada avtomatik qayta zaryadlanadi.',
    unlockMethod: 'uc_or_case',
    unlockCostUc: 240,
    color: '#c084fc',
    accentColor: '#e879f9',
    glowRgba: 'rgba(192, 132, 252, 0.5)',
  },
  crystal_lion: {
    id: 'crystal_lion',
    name: 'Crystal Lion',
    rarity: 'mythic',
    rarityLabel: 'Mifik',
    role: 'Nitro Overdrive & Olja',
    abilityName: 'Nitro & Olja Bonusi',
    abilityBadge: '+15% Tezlik · +20% TON',
    abilityStats: [
      'Maksimal tezlik va Nitro: +15%',
      'Har o‘yinda bonus tanga/olja: +20% TON',
      'Kays/Ruletka yoki 450 UC orqali ochiladi',
    ],
    description:
      '+15% yuqori tezlik/nitro kuchaytirishi va har bir o‘yinda +20% ko‘proq TON tanga mukofoti beradi.',
    unlockMethod: 'uc_or_case',
    unlockCostUc: 450,
    color: '#38bdf8',
    accentColor: '#fde047',
    glowRgba: 'rgba(56, 189, 248, 0.55)',
  },
  cyber_falcon: {
    id: 'cyber_falcon',
    name: 'Cyber Falcon',
    rarity: 'conqueror',
    rarityLabel: 'Zavoyevatel Eksklyuziv',
    role: 'Apex Gibrid Lochini',
    abilityName: 'Apex Gibrid',
    abilityBadge: '+1.5% HP · +12% Kuch · +15% RP',
    abilityStats: [
      'Passiv HP regeneratsiya: +1.5% / sek',
      'Tezlik va qurol kuchi: +12%',
      'Sezon RP bonusi: +15% · TOP 5 mukofoti',
    ],
    description:
      'Apex Gibrid: +1.5% HP/sek tiklanish, +12% tezlik/zarar va +15% Sezon RP bonusi. 24 soatlik TOP 5 Zavoyevatel g‘oliblariga beriladi.',
    unlockMethod: 'top5_conqueror',
    unlockCostUc: 0,
    color: '#FFE600',
    accentColor: '#fb7185',
    glowRgba: 'rgba(255, 230, 0, 0.55)',
  },
};

export const COMPANION_LIST: CompanionDef[] = [
  COMPANION_CLASSES.spark_drone,
  COMPANION_CLASSES.plasma_wolf,
  COMPANION_CLASSES.crystal_lion,
  COMPANION_CLASSES.cyber_falcon,
];

export const COMPANION_CASE_COST_UC = 45;

export const COMPANION_CASE_ITEMS: CompanionCaseItemDef[] = [
  {
    id: 'comp_crystal_lion',
    name: 'Crystal Lion',
    subtitle: 'MIFIK HAMROH',
    dropType: 'companion',
    companionId: 'crystal_lion',
    chance: 8,
    rarity: 'mythic',
    color: '#38bdf8',
    duplicateTonCompensation: 320_000,
  },
  {
    id: 'comp_plasma_wolf',
    name: 'Plasma Wolf',
    subtitle: 'EPIK HAMROH',
    dropType: 'companion',
    companionId: 'plasma_wolf',
    chance: 16,
    rarity: 'epic',
    color: '#c084fc',
    duplicateTonCompensation: 160_000,
  },
  {
    id: 'comp_uc_jackpot',
    name: '+90 UC Bonus',
    subtitle: 'UC QAYTIM',
    dropType: 'uc',
    ucAmount: 90,
    chance: 14,
    rarity: 'bonus',
    color: '#a855f7',
  },
  {
    id: 'comp_ton_250k',
    name: '+250,000 TON',
    subtitle: 'KRISTALL XAZINA',
    dropType: 'ton',
    tonAmount: 250_000,
    chance: 20,
    rarity: 'bonus',
    color: '#fbbf24',
  },
  {
    id: 'comp_ton_100k',
    name: '+100,000 TON',
    subtitle: 'TON MUKOFOT',
    dropType: 'ton',
    tonAmount: 100_000,
    chance: 42,
    rarity: 'bonus',
    color: '#22d3ee',
  },
];


export type ArenaMapId = 'kiber_taktik' | 'qishki_neon' | 'tungi_asfalt' | 'muzli_qala' | 'oltin_zavoyevatel';

export interface ArenaMapDef {
  id: ArenaMapId;
  name: string;
  subtitle: string;
  description: string;
  priceUc: number;
  color: string;
  accentColor: string;
  badgeText: string;
}

export const ARENA_MAP_LIST: ArenaMapDef[] = [
  {
    id: 'kiber_taktik',
    name: 'Kiber Taktik Arena',
    subtitle: 'Boshlang‘ich Taktik Poligon · BEPUL',
    description: 'Klassik va yorug‘ kiber-arena poligoni. Barcha o‘yinchilar uchun bepul va doimiy ochiq.',
    priceUc: 0,
    color: '#00f5ff',
    accentColor: '#38bdf8',
    badgeText: 'BEPUL',
  },
  {
    id: 'qishki_neon',
    name: 'Qishki Neon Arena',
    subtitle: 'Muzli va Qorli Poligon · 500 UC',
    description: 'Realistik packed snow (qor qoplamasi), aks ettiruvchi muz plitalari va sovuq qishki neon to‘siqlar.',
    priceUc: 500,
    color: '#38bdf8',
    accentColor: '#a5f3fc',
    badgeText: '500 UC',
  },
  {
    id: 'tungi_asfalt',
    name: 'Tungi Kiber Asfalt',
    subtitle: 'Nam Tungi Asfalt va Neon Chiziqlar · 1 000 UC',
    description: 'Nam kiber-asfalt yuzasi, oltin va kian yo‘l chiziqlari, metall drenaj panjaralari hamda yumshoq neon aks etishlar.',
    priceUc: 1000,
    color: '#fbbf24',
    accentColor: '#f59e0b',
    badgeText: '1 000 UC',
  },
  {
    id: 'muzli_qala',
    name: 'Muzli Kiber Qal’a',
    subtitle: 'Chuqur Muzlik va Qishki Tuman · 1 500 UC',
    description: 'Chuqur muzlik qavat maydoni, mustahkamlangan po‘lat ustunlar va sirli qishki tuman atmosferasi.',
    priceUc: 1500,
    color: '#c084fc',
    accentColor: '#e879f9',
    badgeText: '1 500 UC',
  },
  {
    id: 'oltin_zavoyevatel',
    name: 'Oltin Zavoyevatel Arena',
    subtitle: 'Chempionlar Oltin Obsidian Maydoni · 2 500 UC',
    description: 'Oltin hoshiyali obsidian pol qoplami, chempion haykallari va eksklyuziv yorqin proyektor chiroqlari.',
    priceUc: 2500,
    color: '#FFE600',
    accentColor: '#fb7185',
    badgeText: '2 500 UC',
  },
];

// Symmetrical tactical cover obstacles for 1v1 Duel Arena (crates, L-walls, and central pillars)
export const DUEL_COVER_OBSTACLES: ReadonlyArray<ArenaObstacle> = [
  // Central tactical pillars
  { id: 'center_pillar', kind: 'pillar', x: 1100, y: 750, w: 92, h: 92, height3d: 94 },
  { id: 'north_pillar', kind: 'pillar', x: 1100, y: 400, w: 78, h: 78, height3d: 84 },
  { id: 'south_pillar', kind: 'pillar', x: 1100, y: 1100, w: 78, h: 78, height3d: 84 },

  // Symmetrical L-shaped concrete cover walls (4 corners around mid-arena)
  { id: 'l_tl_v', kind: 'wall', x: 910, y: 545, w: 34, h: 130, height3d: 60 },
  { id: 'l_tl_h', kind: 'wall', x: 862, y: 497, w: 130, h: 34, height3d: 60 },
  { id: 'l_tr_v', kind: 'wall', x: 1290, y: 545, w: 34, h: 130, height3d: 60 },
  { id: 'l_tr_h', kind: 'wall', x: 1338, y: 497, w: 130, h: 34, height3d: 60 },
  { id: 'l_bl_v', kind: 'wall', x: 910, y: 955, w: 34, h: 130, height3d: 60 },
  { id: 'l_bl_h', kind: 'wall', x: 862, y: 1003, w: 130, h: 34, height3d: 60 },
  { id: 'l_br_v', kind: 'wall', x: 1290, y: 955, w: 34, h: 130, height3d: 60 },
  { id: 'l_br_h', kind: 'wall', x: 1338, y: 1003, w: 130, h: 34, height3d: 60 },

  // Cyberpunk steel crates in flanking & outer lanes
  { id: 'crate_lu', kind: 'crate', x: 560, y: 550, w: 72, h: 72, height3d: 48 },
  { id: 'crate_ll', kind: 'crate', x: 560, y: 950, w: 72, h: 72, height3d: 48 },
  { id: 'crate_ru', kind: 'crate', x: 1640, y: 550, w: 72, h: 72, height3d: 48 },
  { id: 'crate_rl', kind: 'crate', x: 1640, y: 950, w: 72, h: 72, height3d: 48 },
  { id: 'crate_top', kind: 'crate', x: 1100, y: 195, w: 88, h: 58, height3d: 48 },
  { id: 'crate_bot', kind: 'crate', x: 1100, y: 1305, w: 88, h: 58, height3d: 48 },
];
