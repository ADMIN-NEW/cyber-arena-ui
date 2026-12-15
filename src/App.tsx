import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Loader2, Send, ShieldAlert } from 'lucide-react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { BentleyCaseModal } from './components/BentleyCaseModal';
import { CompanionsModal } from './components/CompanionsModal';
import { DailyRewardsModal } from './components/DailyRewardsModal';
import { DuelInvitePopup, DuelResultModal } from './components/DuelModals';
import { EventRewardModal } from './components/EventRewardModal';
import { GameHud } from './components/GameHud';
import { LeaderboardModal } from './components/LeaderboardModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { GameOverModal, PauseModal } from './components/PauseAndEndModal';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { PromoCodeModal } from './components/PromoCodeModal';
import { RankModal } from './components/RankModal';
import {
  SeasonResetModal,
  SnowyGiftBroadcastBanner,
  SnowyGiftResultModal,
} from './components/SeasonAndGiftModals';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal, type ShopTab } from './components/ShopModal';
import { TitleScreen } from './components/TitleScreen';
import { TonNotificationBanner } from './components/TonNotificationBanner';
import { TonTransferModal } from './components/TonTransferModal';
import { TrailerModal } from './components/TrailerModal';
import {
  CHRISTMAS_BGM_ASSET_SRC,
  CHRISTMAS_BGM_DEFAULT_VOLUME,
  CHRISTMAS_BGM_SRC,
  COOP_MAX_PLAYERS,
  SEASON_DURATION_MS,
  SNOWY_GIFT_MAX_HP,
  ZAVOYEVATEL_CYCLE_MS,
  ZAVOYEVATEL_TRANSITION_FREEZE_MS,
} from './game/constants';
import {
  clampBgmVolume,
  loadAudioMutedPreference,
  loadBgmPreference,
  loadBgmVolumePreference,
  saveBgmPreference,
  saveBgmVolumePreference,
} from './game/audio';
import { CyberArenaEngine } from './game/engine';
import { firebaseService } from './game/firebase';
import {
  computeBonusPassState,
  computeSeasonSoftResetRp,
  createInitialPlayerStats,
  executeRepeatingTop5SeasonCycle,
  formatBanRemaining,
  formatUpgradeCashbackMessage,
  getDailyRewardStatus,
  getRankForPoints,
  isAdminPlayerId,
  isZavoyevatelTop5Frozen,
  loadCycleLimitsState,
  loadSavedProgress,
  normalizeCompanionProgress,
  saveCycleLimitsState,
} from './game/rules';
import type {
  BanRecord,
  BentleyCaseMeta,
  BonusPassMeta,
  CloudStatus,
  DuelInvite,
  DuelSummary,
  EventCompletionSummary,
  FighterClassId,
  GameState,
  GraphicsMode,
  HudSnapshot,
  KopusId,
  LeaderboardEntry,
  PermanentUpgradeId,
  PlayerNotification,
  RunSummary,
  SavedProgress,
  SeasonMeta,
  SeasonResetSummaryModalData,
  SnowyGiftDamageEntry,
  SnowyGiftMeta,
  SnowyGiftVictorySummary,
  UpgradeCashbackResult,
  VehicleId,
  ZavoyevatelMeta,
} from './game/types';

type ActiveOverlay =
  | 'none'
  | 'shop'
  | 'companions'
  | 'bentley_case'
  | 'settings'
  | 'leaderboard'
  | 'multiplayer'
  | 'ranks'
  | 'transfer'
  | 'admin'
  | 'daily_rewards'
  | 'promo_code';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CyberArenaEngine | null>(null);

  const initialSaved = loadSavedProgress();
  const [gameState, setGameState] = useState<GameState>('title');
  const [activeOverlay, setActiveOverlay] = useState<ActiveOverlay>('none');
  const [shopInitialTab, setShopInitialTab] = useState<ShopTab>('fighters');
  const [showTrailerModal, setShowTrailerModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [savedProgress, setSavedProgress] = useState<SavedProgress>(initialSaved);
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>(() => firebaseService.getStatus());
  const [pingMs, setPingMs] = useState<number>(() => firebaseService.getPingMs());
  const [localUid, setLocalUid] = useState<string>(() => firebaseService.getUid());
  const [adminsMap, setAdminsMap] = useState<Record<string, unknown>>({});
  const [isAccountBanned, setIsAccountBanned] = useState<boolean>(() => firebaseService.getIsBanned());
  const [banRecord, setBanRecord] = useState<BanRecord | null>(() => firebaseService.getSelfBanRecord());
  const [appealText, setAppealText] = useState('');
  const [appealBusy, setAppealBusy] = useState(false);
  const [appealSent, setAppealSent] = useState(false);
  const [appealError, setAppealError] = useState<string | null>(null);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [eventSummary, setEventSummary] = useState<EventCompletionSummary | null>(null);
  const [duelSummary, setDuelSummary] = useState<DuelSummary | null>(null);
  const [snowyGiftSummary, setSnowyGiftSummary] = useState<SnowyGiftVictorySummary | null>(null);
  const initialCycleLimits = loadCycleLimitsState(Date.now());
  const [seasonResetSummary, setSeasonResetSummary] = useState<SeasonResetSummaryModalData | null>(null);
  const [zavoyevatelMeta, setZavoyevatelMeta] = useState<ZavoyevatelMeta | null>(() => ({
    cycleId: initialCycleLimits.cycleId,
    seasonNumber: initialCycleLimits.seasonNumber,
    cycleStartedAt: initialCycleLimits.cycleStartedAt,
    cycleEndsAt: initialCycleLimits.cycleEndsAt,
    lastUpdatedAt: initialCycleLimits.lastUpdatedAt,
    transitionFrozen: initialCycleLimits.transitionFrozen,
    transitionFrozenUntil: initialCycleLimits.transitionFrozenUntil,
    holders: initialCycleLimits.holders,
  }));
  const [seasonMeta, setSeasonMeta] = useState<SeasonMeta | null>(() => ({
    seasonNumber: initialCycleLimits.seasonNumber,
    seasonStartedAt: initialCycleLimits.seasonStartedAt,
    seasonEndsAt: initialCycleLimits.seasonEndsAt,
    lastResetAt: initialCycleLimits.lastUpdatedAt,
    resetType: 'cycle_rollover',
  }));
  const [bonusPassMeta, setBonusPassMeta] = useState<BonusPassMeta | null>(null);
  const [bentleyCaseMeta, setBentleyCaseMeta] = useState<BentleyCaseMeta | null>(null);
  const [snowyGiftMeta, setSnowyGiftMeta] = useState<SnowyGiftMeta | null>(null);
  const [snowyGiftDamages, setSnowyGiftDamages] = useState<SnowyGiftDamageEntry[]>([]);
  const [snowyBroadcastBanner, setSnowyBroadcastBanner] = useState<string | null>(null);
  const [snowyModalNowMs, setSnowyModalNowMs] = useState<number>(() => Date.now());
  const [selectedPlayerProfile, setSelectedPlayerProfile] = useState<LeaderboardEntry | null>(null);
  const [incomingDuelInvite, setIncomingDuelInvite] = useState<DuelInvite | null>(null);
  const [activeNotification, setActiveNotification] = useState<PlayerNotification | null>(null);
  const [bgmVolume, setBgmVolume] = useState<number>(() => loadBgmVolumePreference());
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(() => loadBgmPreference());
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const bgmUnlockedRef = useRef<boolean>(false);
  const notifTimerRef = useRef<number | null>(null);
  const broadcastTimerRef = useRef<number | null>(null);
  const lastBroadcastMsgRef = useRef<string>('');
  const lastAutoZavCycleRef = useRef<number>(0);
  const lastAutoBonusPassCycleRef = useRef<number>(0);
  const seenSeasonModalRef = useRef<number>(
    Math.max(initialSaved.seasonNumber ?? 1, initialCycleLimits.seasonNumber)
  );
  const zavMetaRef = useRef<ZavoyevatelMeta | null>(zavoyevatelMeta);
  zavMetaRef.current = zavoyevatelMeta;
  const seasonMetaRef = useRef<SeasonMeta | null>(seasonMeta);
  seasonMetaRef.current = seasonMeta;
  const offlineRolloverTimerRef = useRef<number | null>(null);

  const isViewerAdmin =
    isAdminPlayerId(savedProgress.playerId, adminsMap) ||
    firebaseService.isShortIdAdmin(savedProgress.playerId);

  const initialStats = createInitialPlayerStats(
    initialSaved.equippedFighter,
    initialSaved.permanentUpgrades,
    initialSaved.kopus,
    initialSaved.vehicles,
    initialSaved.companions
  );

  const [hud, setHud] = useState<HudSnapshot>({
    hp: initialStats.hp,
    maxHp: initialStats.maxHp,
    ghostHp: initialStats.hp,
    shield: initialStats.shield,
    maxShield: initialStats.maxShield,
    armorReductionPct: initialStats.armorReductionPct,
    kopusId: initialStats.kopusId,
    kopusLevel: initialStats.kopusLevel,
    wave: 1,
    enemiesRemaining: 0,
    tonBalance: 0,
    runTonEarned: 0,
    totalTonLifetime: initialSaved.totalTon,
    bestWave: initialSaved.bestWave,
    bestScore: initialSaved.bestScore ?? 0,
    runScore: 0,
    realWins: initialSaved.realWins ?? 0,
    combo: 1,
    comboKills: 0,
    comboRatio: 0,
    dashRatio: 1,
    novaCharges: initialStats.novaCharges,
    maxNovaCharges: initialStats.maxNovaCharges,
    partnerLevel: 0,
    autoAim: true,
    muted: loadAudioMutedPreference(),
    bgmEnabled: loadBgmPreference(),
    graphicsMode: initialSaved.graphicsMode,
    winterTheme: initialSaved.winterTheme,
    gameMode: 'arena',
    giftBoxesCollected: 0,
    rankPoints: initialSaved.rankPoints,
    runRpEarned: 0,
    isZavoyevatel: Boolean(initialSaved.isZavoyevatel),
    isBossActive: false,
    bossHpRatio: 0,
    bossLabel: 'KIBER-BOSS',
    waveBannerText: null,
    waveBannerSubtext: null,
    waveBannerKind: 'start',
    localDowned: false,
    localReviveProgress: 0,
    coopRoomCode: null,
    coopAlly: null,
    coopAllies: [],
    coopPlayerCount: 1,
    coopMaxPlayers: COOP_MAX_PLAYERS,
    coopLocalKills: 0,
    duelId: null,
    duelOpponent: null,
    rankUpBanner: null,
    newRecordBanner: null,
    cyberEntryProgress: 1,
    playerId: initialSaved.playerId,
    playerNickname: initialSaved.nickname,
    equippedFighter: initialSaved.equippedFighter,
    ucBalance: initialSaved.uc ?? 0,
    equippedVehicle: initialStats.equippedVehicle,
    vehicleLevel: initialStats.vehicleLevel,
    vehicleAbilityRatio: 1,
    vehicleAbilityActiveRatio: 0,
    speedKmh: 0,
    snowyGiftPlayersCount: 1,
    equippedCompanion: initialStats.equippedCompanion,
    companionShield: initialStats.companionShield ?? 0,
    companionShieldMax: initialStats.companionShieldMax ?? 0,
    companionShieldCooldown: 0,
    companionAbilityActive: true,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new CyberArenaEngine(canvas, {
      onStateChange: (next) => {
        setGameState(next);
        if (next === 'playing') {
          setActiveOverlay('none');
          setSelectedPlayerProfile(null);
          setEventSummary(null);
          setDuelSummary(null);
          setSnowyGiftSummary(null);
        }
      },
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onGameOver: (summary) => {
        setRunSummary(summary);
      },
      onEventComplete: (summary) => {
        setEventSummary(summary);
      },
      onDuelComplete: (summary) => {
        setDuelSummary(summary);
      },
      onSnowyGiftComplete: (summary) => {
        setSnowyGiftSummary(summary);
      },
      onStatsChange: () => {
        // HUD snapshot reflects live stats & TON totals cleanly
      },
      onProgressChange: (progress, fromCloud) => {
        setSavedProgress(progress);
        if (!fromCloud) {
          firebaseService.syncProgress(progress);
        }
      },
    });

    engineRef.current = engine;
    document.body.dataset.state = 'title';
    engine.startLoop();

    const unsubCloud = firebaseService.onStatusChange((status, uid, ping) => {
      setCloudStatus(status);
      setLocalUid(uid);
      setPingMs(ping);
    });

    const unsubAdmins = firebaseService.onAdminsChange((nextMap) => {
      setAdminsMap(nextMap);
    });

    const unsubBan = firebaseService.onBanChange((banned, record) => {
      setIsAccountBanned(banned);
      setBanRecord(record);
      if (banned) {
        engine.returnToTitle();
      } else {
        setAppealSent(false);
        setAppealError(null);
      }
    });

    const unsubDuelInvites = firebaseService.subscribeIncomingDuelInvites((invite) => {
      setIncomingDuelInvite(invite);
    });

    const unsubZavMeta = firebaseService.subscribeZavoyevatelMeta((meta) => {
      setZavoyevatelMeta(meta);
      const now = Date.now();
      const uid = firebaseService.getUid();
      const frozen = isZavoyevatelTop5Frozen(meta, now);
      if (!frozen && meta.holders && uid && meta.holders[uid]) {
        const selfHolder = meta.holders[uid];
        engine.grantConquerorCompanion(meta.cycleId);
        const curSaved = engine.getSavedSummary();
        if (
          !curSaved.isZavoyevatel ||
          (curSaved.zavoyevatelLastCycleId ?? 0) < meta.cycleId ||
          (curSaved.zavoyevatelUntil ?? 0) < meta.cycleEndsAt
        ) {
          engine.setZavoyevatelStatus(
            true,
            meta.cycleEndsAt,
            meta.lastUpdatedAt,
            Boolean(curSaved.zavoyevatelGrantedByAdmin),
            {
              conquerorCount: selfHolder.conquerorCount,
              cycleId: meta.cycleId,
              skipCloudWrite: true,
            }
          );
        }
      }
      if (!frozen && now >= meta.cycleEndsAt && lastAutoZavCycleRef.current !== meta.cycleId) {
        lastAutoZavCycleRef.current = meta.cycleId;
        void firebaseService.runZavoyevatelTop5Cycle();
      }
    });

    const unsubSeasonMeta = firebaseService.subscribeSeasonMeta((meta) => {
      setSeasonMeta(meta);
      const now = Date.now();
      const curZavCycleId = zavMetaRef.current?.cycleId ?? 0;
      if (
        now >= meta.seasonEndsAt &&
        lastAutoZavCycleRef.current !== Math.max(1, curZavCycleId)
      ) {
        lastAutoZavCycleRef.current = Math.max(1, curZavCycleId);
        void firebaseService.runZavoyevatelTop5Cycle();
      }
      const curSaved = engine.getSavedSummary();
      const curSeason = curSaved.seasonNumber ?? 1;
      if (meta.seasonNumber > curSeason && seenSeasonModalRef.current < meta.seasonNumber) {
        seenSeasonModalRef.current = meta.seasonNumber;
        if (meta.resetType === 'soft_reset') {
          const uid = firebaseService.getUid();
          const curZavMeta = zavMetaRef.current;
          const selfHolder = uid && curZavMeta?.holders ? curZavMeta.holders[uid] : undefined;
          const isWinner = Boolean(
            (uid && Array.isArray(meta.top5Uids) && meta.top5Uids.includes(uid)) ||
              selfHolder ||
              curSaved.zavoyevatelGrantedByAdmin
          );
          const prevInfo = getRankForPoints(curSaved.rankPoints, Boolean(curSaved.isZavoyevatel));
          const newRp = computeSeasonSoftResetRp(curSaved.rankPoints);
          const newInfo = getRankForPoints(newRp, isWinner);
          if (selfHolder && curZavMeta) {
            engine.grantConquerorCompanion(curZavMeta.cycleId);
          }
          engine.applySeasonReset(meta.seasonNumber, newRp, {
            preserveZava: isWinner,
            zavoyevatelUntil: isWinner ? meta.seasonEndsAt : 0,
            conquerorCount: selfHolder?.conquerorCount,
            cycleId: curZavMeta?.cycleId,
            grantedByAdmin: Boolean(curSaved.zavoyevatelGrantedByAdmin),
            skipCloudWrite: true,
          });
          setSeasonResetSummary({
            seasonNumber: meta.seasonNumber,
            previousRp: curSaved.rankPoints,
            newRp,
            previousRankName: prevInfo.shortName,
            newRankName: newInfo.shortName,
            zavoyevatelRevoked: !isWinner && Boolean(curSaved.isZavoyevatel),
            zavoyevatelRetained: isWinner,
            conquerorCount: selfHolder?.conquerorCount ?? curSaved.zavoyevatelCount,
          });
        } else {
          engine.applySeasonRollover(meta.seasonNumber);
        }
      }
    });

    const unsubBonusPassMeta = firebaseService.subscribeBonusPassMeta((meta) => {
      setBonusPassMeta(meta);
      const now = Date.now();
      if (!meta.frozen && now >= meta.endsAt && lastAutoBonusPassCycleRef.current !== meta.cycleId) {
        lastAutoBonusPassCycleRef.current = meta.cycleId;
        void firebaseService.runBonusPassCycleCheck();
      }
    });

    const unsubBentleyCaseMeta = firebaseService.subscribeBentleyCaseMeta((meta) => {
      setBentleyCaseMeta(meta);
    });

    const unsubSnowyMeta = firebaseService.subscribeSnowyGiftMeta((meta) => {
      setSnowyGiftMeta(meta);
      const msg = meta.broadcastMessage?.trim() ?? '';
      if (msg && msg !== lastBroadcastMsgRef.current) {
        lastBroadcastMsgRef.current = msg;
        setSnowyBroadcastBanner(msg);
        if (broadcastTimerRef.current !== null) {
          window.clearTimeout(broadcastTimerRef.current);
        }
        broadcastTimerRef.current = window.setTimeout(() => {
          setSnowyBroadcastBanner((cur) => (cur === msg ? null : cur));
        }, 7000);
      }
    });

    const unsubNotifications = firebaseService.subscribeNotifications((notif, isLiveAfterLogin) => {
      if (notif.kind === 'admin_account_reset') {
        engine.applyAdminAccountReset(notif.createdAt);
      } else if (notif.kind === 'season_reset') {
        const sNum = notif.seasonNumber ?? seenSeasonModalRef.current + 1;
        if (sNum > seenSeasonModalRef.current) {
          seenSeasonModalRef.current = sNum;
          const curSaved = engine.getSavedSummary();
          const keepAdminZava = Boolean(curSaved.zavoyevatelGrantedByAdmin);
          const prevInfo = getRankForPoints(curSaved.rankPoints, Boolean(curSaved.isZavoyevatel));
          const newRp =
            typeof notif.newRankPoints === 'number'
              ? notif.newRankPoints
              : computeSeasonSoftResetRp(curSaved.rankPoints);
          const newInfo = getRankForPoints(newRp, keepAdminZava);
          engine.applySeasonReset(sNum, newRp, {
            preserveZava: keepAdminZava,
            zavoyevatelUntil: keepAdminZava
              ? seasonMetaRef.current?.seasonEndsAt ?? notif.createdAt + SEASON_DURATION_MS
              : 0,
            grantedByAdmin: keepAdminZava,
            skipCloudWrite: true,
          });
          setSeasonResetSummary({
            seasonNumber: sNum,
            previousRp: curSaved.rankPoints,
            newRp,
            previousRankName: prevInfo.shortName,
            newRankName: newInfo.shortName,
            zavoyevatelRevoked: !keepAdminZava && Boolean(curSaved.isZavoyevatel),
            zavoyevatelRetained: keepAdminZava,
            conquerorCount: curSaved.zavoyevatelCount,
          });
        }
      } else if (notif.kind === 'zavoyevatel_promoted') {
        if (isLiveAfterLogin || notif.unlockedCompanionId === 'cyber_falcon') {
          if (notif.unlockedCompanionId === 'cyber_falcon') {
            engine.grantConquerorCompanion(notif.cycleId ?? 1);
          }
        }
        const targetZavUntil =
          seasonMetaRef.current?.seasonEndsAt && seasonMetaRef.current.seasonEndsAt > notif.createdAt
            ? seasonMetaRef.current.seasonEndsAt
            : notif.createdAt + SEASON_DURATION_MS;
        if (isLiveAfterLogin) {
          engine.setZavoyevatelStatus(
            true,
            targetZavUntil,
            notif.createdAt,
            Boolean(notif.fromAdmin),
            {
              conquerorCount: notif.conquerorCount,
              cycleId: notif.cycleId,
              skipCloudWrite: true,
            }
          );
          if (notif.amountTon > 0) {
            engine.applyTonDelta(notif.amountTon, notif.createdAt);
          }
        }
        if (typeof notif.seasonNumber === 'number' && notif.seasonNumber >= 1) {
          const curSaved = engine.getSavedSummary();
          if (
            notif.seasonNumber > (curSaved.seasonNumber ?? 1) &&
            seenSeasonModalRef.current < notif.seasonNumber
          ) {
            seenSeasonModalRef.current = notif.seasonNumber;
            const prevInfo = getRankForPoints(curSaved.rankPoints, Boolean(curSaved.isZavoyevatel));
            const newRp =
              typeof notif.newRankPoints === 'number'
                ? notif.newRankPoints
                : computeSeasonSoftResetRp(curSaved.rankPoints);
            const newInfo = getRankForPoints(newRp, true);
            engine.applySeasonReset(notif.seasonNumber, newRp, {
              preserveZava: true,
              zavoyevatelUntil: targetZavUntil,
              conquerorCount: notif.conquerorCount,
              cycleId: notif.cycleId,
              grantedByAdmin: Boolean(notif.fromAdmin),
              skipCloudWrite: true,
            });
            setSeasonResetSummary({
              seasonNumber: notif.seasonNumber,
              previousRp: curSaved.rankPoints,
              newRp,
              previousRankName: prevInfo.shortName,
              newRankName: newInfo.shortName,
              zavoyevatelRevoked: false,
              zavoyevatelRetained: true,
              conquerorCount: notif.conquerorCount ?? curSaved.zavoyevatelCount,
            });
          } else {
            engine.applySeasonRollover(notif.seasonNumber);
          }
        }
      } else if (notif.kind === 'zavoyevatel_revoked') {
        engine.setZavoyevatelStatus(false, 0, notif.createdAt);
      } else if (notif.kind === 'snowy_gift_reward') {
        if (isLiveAfterLogin) {
          if (notif.amountTon > 0) {
            engine.applyTonDelta(notif.amountTon, notif.createdAt);
          }
          if (
            typeof notif.newRankPoints === 'number' &&
            notif.newRankPoints > engine.getSavedSummary().rankPoints
          ) {
            engine.setRankPointsAbsolute(notif.newRankPoints, notif.createdAt);
          }
        }
      } else if (isLiveAfterLogin) {
        if (notif.kind === 'ton_transfer' || notif.kind === 'admin_ton_grant') {
          if (notif.amountTon > 0) {
            engine.applyTonDelta(
              notif.amountTon,
              notif.fromAdmin ? notif.createdAt : undefined
            );
          }
        } else if (notif.kind === 'admin_ton_deduct' && typeof notif.resultTon === 'number') {
          engine.setTotalTonAbsolute(notif.resultTon, notif.createdAt);
        } else if (notif.kind === 'admin_uc_grant') {
          if (typeof notif.resultUc === 'number') {
            engine.setUcAbsolute(notif.resultUc, notif.createdAt);
          } else if (typeof notif.amountUc === 'number' && notif.amountUc > 0) {
            engine.applyUcDelta(notif.amountUc, notif.createdAt);
          }
        } else if (notif.kind === 'admin_uc_deduct' && typeof notif.resultUc === 'number') {
          engine.setUcAbsolute(notif.resultUc, notif.createdAt);
        } else if (
          (notif.kind === 'admin_car_id_grant' || notif.kind === 'admin_car_id_deduct') &&
          typeof notif.resultCarId === 'number'
        ) {
          engine.setCarIdCountAbsolute(notif.resultCarId, notif.createdAt);
        } else if (notif.kind === 'admin_rank_set' && typeof notif.newRankPoints === 'number') {
          engine.setRankPointsAbsolute(notif.newRankPoints, notif.createdAt);
        }
      } else {
        if (notif.kind === 'admin_ton_deduct' && typeof notif.resultTon === 'number') {
          engine.setTotalTonAbsolute(notif.resultTon, notif.createdAt);
        } else if (notif.kind === 'admin_uc_grant' && typeof notif.resultUc === 'number') {
          engine.setUcAbsolute(notif.resultUc, notif.createdAt);
        } else if (notif.kind === 'admin_uc_deduct' && typeof notif.resultUc === 'number') {
          engine.setUcAbsolute(notif.resultUc, notif.createdAt);
        } else if (
          (notif.kind === 'admin_car_id_grant' || notif.kind === 'admin_car_id_deduct') &&
          typeof notif.resultCarId === 'number'
        ) {
          engine.setCarIdCountAbsolute(notif.resultCarId, notif.createdAt);
        } else if (notif.kind === 'admin_rank_set' && typeof notif.newRankPoints === 'number') {
          engine.setRankPointsAbsolute(notif.newRankPoints, notif.createdAt);
        }
      }

      setActiveNotification(notif);
      if (notifTimerRef.current !== null) {
        window.clearTimeout(notifTimerRef.current);
      }
      notifTimerRef.current = window.setTimeout(() => {
        setActiveNotification((cur) => (cur?.id === notif.id ? null : cur));
      }, 6500);
    });

    void firebaseService.initAndSync(
      initialSaved,
      (merged) => {
        engine.applyCloudProgress(merged);
      },
      () => engine.getSavedSummary()
    );

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewRun(initialSaved.equippedFighter, false);
    }

    return () => {
      if (notifTimerRef.current !== null) {
        window.clearTimeout(notifTimerRef.current);
        notifTimerRef.current = null;
      }
      if (broadcastTimerRef.current !== null) {
        window.clearTimeout(broadcastTimerRef.current);
        broadcastTimerRef.current = null;
      }
      if (offlineRolloverTimerRef.current !== null) {
        window.clearTimeout(offlineRolloverTimerRef.current);
        offlineRolloverTimerRef.current = null;
      }
      unsubCloud();
      unsubAdmins();
      unsubBan();
      unsubDuelInvites();
      unsubZavMeta();
      unsubSeasonMeta();
      unsubBonusPassMeta();
      unsubBentleyCaseMeta();
      unsubSnowyMeta();
      unsubNotifications();
      engine.destroy();
      engineRef.current = null;
    };
    // Mount canvas engine once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live 1-second repeating 24-hour Top 5 + Season rollover monitor (auto-repeats every 24h)
  useEffect(() => {
    const checkCycleExpiry = () => {
      const now = Date.now();
      const curZav = zavMetaRef.current;
      const curSeason = seasonMetaRef.current;
      if (!curZav) return;
      if (isZavoyevatelTop5Frozen(curZav, now)) return;

      // Live season rollover monitor (default 7 days; auto-opens 24h Zava window on expiry)
      const activeDeadline = curSeason?.seasonEndsAt ?? curZav.cycleEndsAt;
      if (now < activeDeadline) return;
      if (lastAutoZavCycleRef.current === curZav.cycleId) return;
      lastAutoZavCycleRef.current = curZav.cycleId;

      if (firebaseService.getStatus() === 'connected') {
        void firebaseService.runZavoyevatelTop5Cycle();
        return;
      }

      // Offline / localStorage fallback cycle transition:
      // Award Top 5 -> simultaneously soft-reset ranks -> start next 7-day season -> open 24h Zava window
      const engine = engineRef.current;
      const saved = engine?.getSavedSummary() ?? savedProgress;
      const uid = firebaseService.getUid();
      const localEntries: LeaderboardEntry[] = [
        {
          uid,
          playerId: saved.playerId,
          shortId: saved.playerId,
          nickname: saved.nickname || `O‘yinchi-${saved.playerId || '1000'}`,
          equippedFighter: saved.equippedFighter,
          rankPoints: saved.rankPoints,
          realWins: saved.realWins ?? 0,
          isZavoyevatel: Boolean(saved.isZavoyevatel),
          zavoyevatelCount: saved.zavoyevatelCount ?? 0,
          totalTon: saved.totalTon,
          bestWave: saved.bestWave,
          updatedAt: now,
        },
      ];
      const effectiveDur = curSeason?.durationMs ?? SEASON_DURATION_MS;
      const transition = executeRepeatingTop5SeasonCycle({
        currentMeta: curZav,
        currentSeasonMeta: curSeason,
        leaderboardEntries: localEntries,
        nowMs: now,
        durationMs: effectiveDur,
        freezeDurationMs: ZAVOYEVATEL_TRANSITION_FREEZE_MS,
        includeUnqualifiedTop5: true,
      });

      setZavoyevatelMeta(transition.freezeMeta);
      saveCycleLimitsState({
        cycleId: transition.freezeMeta.cycleId,
        cycleStartedAt: transition.freezeMeta.cycleStartedAt,
        cycleEndsAt: transition.freezeMeta.cycleEndsAt,
        zavaWindowStartedAt: 0,
        zavaWindowEndsAt: 0,
        seasonNumber: transition.freezeMeta.seasonNumber ?? curSeason?.seasonNumber ?? 1,
        seasonStartedAt: transition.freezeMeta.cycleStartedAt,
        seasonEndsAt: transition.freezeMeta.cycleEndsAt,
        durationMs: effectiveDur,
        lastUpdatedAt: now,
        transitionFrozen: true,
        transitionFrozenUntil:
          transition.freezeMeta.transitionFrozenUntil ?? now + ZAVOYEVATEL_TRANSITION_FREEZE_MS,
        holders: {},
      });

      if (offlineRolloverTimerRef.current !== null) {
        window.clearTimeout(offlineRolloverTimerRef.current);
      }
      offlineRolloverTimerRef.current = window.setTimeout(() => {
        offlineRolloverTimerRef.current = null;
        saveCycleLimitsState(transition.cycleLimits);
        setZavoyevatelMeta(transition.unfrozenMeta);
        setSeasonMeta(transition.nextSeasonMeta);
        seenSeasonModalRef.current = transition.nextSeasonMeta.seasonNumber;
        if (engine) {
          const curSaved = engine.getSavedSummary();
          const selfHolder = transition.unfrozenMeta.holders[uid];
          const isWinner = Boolean(selfHolder);
          const prevInfo = getRankForPoints(curSaved.rankPoints, Boolean(curSaved.isZavoyevatel));
          const newRp =
            transition.resetRanksByUid[uid] ?? computeSeasonSoftResetRp(curSaved.rankPoints);
          const newInfo = getRankForPoints(newRp, isWinner);
          if (selfHolder) {
            engine.grantConquerorCompanion(transition.unfrozenMeta.cycleId);
          }
          engine.applySeasonReset(transition.nextSeasonMeta.seasonNumber, newRp, {
            preserveZava: isWinner,
            zavoyevatelUntil: isWinner ? transition.nextSeasonMeta.seasonEndsAt : 0,
            conquerorCount: selfHolder?.conquerorCount,
            cycleId: transition.unfrozenMeta.cycleId,
            skipCloudWrite: true,
          });
          setSeasonResetSummary({
            seasonNumber: transition.nextSeasonMeta.seasonNumber,
            previousRp: curSaved.rankPoints,
            newRp,
            previousRankName: prevInfo.shortName,
            newRankName: newInfo.shortName,
            zavoyevatelRevoked: !isWinner && Boolean(curSaved.isZavoyevatel),
            zavoyevatelRetained: isWinner,
            conquerorCount: selfHolder?.conquerorCount ?? curSaved.zavoyevatelCount,
          });
        }
      }, Math.min(1150, ZAVOYEVATEL_TRANSITION_FREEZE_MS));
    };

    const intervalId = window.setInterval(checkCycleExpiry, 1000);
    return () => window.clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const roundId = snowyGiftMeta?.roundId;
    if (!roundId) return;
    return firebaseService.subscribeSnowyGiftDamages(roundId, (entries) => {
      setSnowyGiftDamages(entries);
    });
  }, [snowyGiftMeta?.roundId]);

  useEffect(() => {
    engineRef.current?.syncExternalSnowyGiftState(snowyGiftMeta, snowyGiftDamages, localUid);
  }, [snowyGiftMeta, snowyGiftDamages, localUid]);

  useEffect(() => {
    if (!snowyGiftSummary) return;
    setSnowyModalNowMs(Date.now());
    const id = window.setInterval(() => setSnowyModalNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [snowyGiftSummary]);

  const isTrailerVisible =
    !isAccountBanned &&
    gameState === 'title' &&
    showTrailerModal &&
    activeOverlay === 'none' &&
    !eventSummary &&
    !duelSummary &&
    !snowyGiftSummary;

  const shouldPlayChristmasBgm =
    !isAccountBanned &&
    bgmEnabled &&
    !hud.muted &&
    !isTrailerVisible &&
    (typeof document === 'undefined' || !document.hidden);

  const audioSyncStateRef = useRef({
    shouldPlay: shouldPlayChristmasBgm,
    muted: hud.muted,
    volume: bgmVolume,
    trailerVisible: isTrailerVisible,
  });
  audioSyncStateRef.current = {
    shouldPlay: shouldPlayChristmasBgm,
    muted: hud.muted,
    volume: bgmVolume,
    trailerVisible: isTrailerVisible,
  };

  useEffect(() => {
    const audio = bgmAudioRef.current;
    if (!audio) return;
    audio.loop = true;
    audio.volume = clampBgmVolume(bgmVolume);
    audio.muted = Boolean(hud.muted);

    if (shouldPlayChristmasBgm) {
      if (audio.paused) {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              bgmUnlockedRef.current = true;
            })
            .catch(() => {
              // Blocked until first user tap/click on iOS Safari & mobile browsers
            });
        }
      }
    } else if (!audio.paused) {
      audio.pause();
    }
  }, [shouldPlayChristmasBgm, bgmVolume, hud.muted]);

  useEffect(() => {
    const unlockAndSyncChristmasBgm = () => {
      engineRef.current?.sound.unlock();
      const audio = bgmAudioRef.current;
      if (!audio) return;
      const st = audioSyncStateRef.current;
      audio.loop = true;
      audio.volume = clampBgmVolume(st.volume);

      if (st.shouldPlay) {
        audio.muted = false;
        if (audio.paused) {
          const playPromise = audio.play();
          if (playPromise && typeof playPromise.then === 'function') {
            playPromise
              .then(() => {
                bgmUnlockedRef.current = true;
              })
              .catch(() => {
                // Retry on next gesture if needed
              });
          }
        }
      } else if (!bgmUnlockedRef.current && st.trailerVisible && !st.muted) {
        // Silently unlock HTML5 <audio> on iOS Safari during trailer interaction
        audio.muted = true;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              bgmUnlockedRef.current = true;
              const latest = audioSyncStateRef.current;
              if (!latest.shouldPlay) {
                audio.pause();
              } else {
                audio.muted = false;
                audio.volume = clampBgmVolume(latest.volume);
              }
            })
            .catch(() => {
              audio.muted = Boolean(audioSyncStateRef.current.muted);
            });
        }
      }
    };

    const onVisibilityChange = () => {
      const audio = bgmAudioRef.current;
      if (!audio) return;
      if (document.hidden) {
        if (!audio.paused) audio.pause();
      } else {
        const st = audioSyncStateRef.current;
        if (!st.muted && bgmEnabled && !st.trailerVisible && !isAccountBanned && audio.paused) {
          audio.volume = clampBgmVolume(st.volume);
          audio.muted = false;
          void audio.play().catch(() => {});
        }
      }
    };

    window.addEventListener('pointerdown', unlockAndSyncChristmasBgm, { capture: true, passive: true });
    window.addEventListener('touchstart', unlockAndSyncChristmasBgm, { capture: true, passive: true });
    window.addEventListener('touchend', unlockAndSyncChristmasBgm, { capture: true, passive: true });
    window.addEventListener('click', unlockAndSyncChristmasBgm, { capture: true, passive: true });
    window.addEventListener('keydown', unlockAndSyncChristmasBgm, { capture: true, passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('pointerdown', unlockAndSyncChristmasBgm, { capture: true });
      window.removeEventListener('touchstart', unlockAndSyncChristmasBgm, { capture: true });
      window.removeEventListener('touchend', unlockAndSyncChristmasBgm, { capture: true });
      window.removeEventListener('click', unlockAndSyncChristmasBgm, { capture: true });
      window.removeEventListener('keydown', unlockAndSyncChristmasBgm, { capture: true });
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [bgmEnabled, isAccountBanned]);

  useEffect(() => {
    if (activeOverlay === 'admin' && !isViewerAdmin) {
      setActiveOverlay('none');
    }
  }, [activeOverlay, isViewerAdmin]);

  useEffect(() => {
    engineRef.current?.setModalOpen(
      (showTrailerModal && gameState === 'title') ||
        activeOverlay !== 'none' ||
        eventSummary !== null ||
        duelSummary !== null ||
        snowyGiftSummary !== null ||
        seasonResetSummary !== null ||
        selectedPlayerProfile !== null ||
        isAccountBanned
    );
  }, [
    showTrailerModal,
    gameState,
    activeOverlay,
    eventSummary,
    duelSummary,
    snowyGiftSummary,
    seasonResetSummary,
    selectedPlayerProfile,
    isAccountBanned,
  ]);

  const handleSaveNickname = (rawName: string): { bonusGranted: number } => {
    const res = engineRef.current?.setAccountNickname(rawName);
    return { bonusGranted: res?.bonusGranted ?? 0 };
  };

  const handleStart = () => {
    if (isAccountBanned) return;
    setActiveOverlay('none');
    setRunSummary(null);
    setEventSummary(null);
    setDuelSummary(null);
    setSnowyGiftSummary(null);
    engineRef.current?.startNewRun(savedProgress.equippedFighter);
  };

  const handleStartEvent = () => {
    if (isAccountBanned) return;
    setActiveOverlay('none');
    setRunSummary(null);
    setEventSummary(null);
    setDuelSummary(null);
    setSnowyGiftSummary(null);
    engineRef.current?.startEventRun();
  };

  const handleStartSnowyGift = () => {
    if (isAccountBanned) return;
    const now = Date.now();
    const metaToUse: SnowyGiftMeta = snowyGiftMeta ?? {
      roundId: 1,
      status: 'open',
      currentHp: SNOWY_GIFT_MAX_HP,
      maxHp: SNOWY_GIFT_MAX_HP,
      openedAt: now,
      closedAt: 0,
      nextOpenAt: 0,
    };
    const personalDmg = snowyGiftDamages.find((d) => d.uid === localUid)?.damage ?? 0;
    setActiveOverlay('none');
    setRunSummary(null);
    setEventSummary(null);
    setDuelSummary(null);
    setSnowyGiftSummary(null);
    engineRef.current?.startSnowyGiftRun(metaToUse, personalDmg, snowyGiftDamages, true);
  };

  const handleStartCoop = (roomCode: string, isHost: boolean) => {
    if (isAccountBanned) return;
    setActiveOverlay('none');
    setRunSummary(null);
    setEventSummary(null);
    setDuelSummary(null);
    engineRef.current?.startCoopRun(roomCode, isHost, firebaseService.getUid());
  };

  const handleStartLiveDuel = (
    duelId: string,
    isChallenger: boolean,
    opponent: {
      uid: string;
      nickname: string;
      equippedFighter: FighterClassId;
      rankPoints: number;
      rankTier: number;
    }
  ) => {
    if (isAccountBanned) return;
    setSelectedPlayerProfile(null);
    setActiveOverlay('none');
    setRunSummary(null);
    setEventSummary(null);
    setDuelSummary(null);
    engineRef.current?.startDuelRun(duelId, isChallenger, firebaseService.getUid(), opponent);
  };

  const handleDuelStartedFromProfile = (duelId: string, opponent: LeaderboardEntry) => {
    if (isAccountBanned) return;
    setSelectedPlayerProfile(null);
    setActiveOverlay('none');
    setRunSummary(null);
    setEventSummary(null);
    setDuelSummary(null);
    engineRef.current?.startDuelRun(duelId, true, firebaseService.getUid(), {
      uid: opponent.uid,
      nickname: opponent.nickname,
      equippedFighter: opponent.equippedFighter,
      rankPoints: opponent.rankPoints,
      rankTier: opponent.rankTier,
    });
  };

  const handleAcceptDuelInvite = async (invite: DuelInvite) => {
    if (isAccountBanned) return;
    const latest = engineRef.current?.getSavedSummary() ?? savedProgress;
    setIncomingDuelInvite(null);
    const ok = await firebaseService.respondToDuelInvite(invite, true, latest);
    if (!ok) return;
    setSelectedPlayerProfile(null);
    setActiveOverlay('none');
    setRunSummary(null);
    setEventSummary(null);
    setDuelSummary(null);
    engineRef.current?.startDuelRun(invite.duelId, false, firebaseService.getUid(), {
      uid: invite.fromUid,
      nickname: invite.fromNickname,
      equippedFighter: invite.fromFighter,
      rankPoints: invite.fromRankPoints,
      rankTier: invite.fromRankTier,
    });
  };

  const handleDeclineDuelInvite = async (invite: DuelInvite) => {
    setIncomingDuelInvite(null);
    await firebaseService.respondToDuelInvite(invite, false, savedProgress);
  };

  const pushLocalBannerNotification = (
    payload: Omit<PlayerNotification, 'id' | 'createdAt'>
  ) => {
    const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const notif: PlayerNotification = {
      ...payload,
      id,
      createdAt: Date.now(),
    };
    setActiveNotification(notif);
    if (notifTimerRef.current !== null) {
      window.clearTimeout(notifTimerRef.current);
    }
    notifTimerRef.current = window.setTimeout(() => {
      setActiveNotification((cur) => (cur?.id === notif.id ? null : cur));
    }, 6500);
  };

  const triggerUpgradeCashbackToast = (res: UpgradeCashbackResult) => {
    if (!res.ok || res.cashbackAmount <= 0) return;
    pushLocalBannerNotification({
      kind: 'upgrade_cashback',
      amountTon: res.currency === 'TON' ? res.cashbackAmount : 0,
      amountUc: res.currency === 'UC' ? res.cashbackAmount : 0,
      discountPct: res.discountPct,
      fromUid: localUid || 'system',
      fromNickname: 'Kiber Arena',
      fromPlayerId: '6603',
      fromAdmin: false,
      message: formatUpgradeCashbackMessage({
        discountPct: res.discountPct,
        cashbackAmount: res.cashbackAmount,
        currency: res.currency,
      }),
    });
  };

  const emptyCashbackFailure = (error: string): UpgradeCashbackResult => ({
    ok: false,
    progress: savedProgress,
    cost: 0,
    currency: 'TON',
    discountPct: 0,
    cashbackAmount: 0,
    netCost: 0,
    error,
  });

  const handleBuyPermanentUpgrade = (upgradeId: PermanentUpgradeId): UpgradeCashbackResult => {
    const res =
      engineRef.current?.buyPermanentUpgrade(upgradeId) ??
      emptyCashbackFailure('O‘yin dvigateli tayyor emas.');
    triggerUpgradeCashbackToast(res);
    return res;
  };

  const handleBuyOrEquipFighter = (fighterId: FighterClassId) => {
    engineRef.current?.buyOrEquipProFighter(fighterId);
  };

  const handleBuyOrEquipKopus = (kopusId: KopusId) => {
    engineRef.current?.buyOrEquipKopusArmor(kopusId);
  };

  const handleUpgradeKopus = (kopusId: KopusId): UpgradeCashbackResult => {
    const res =
      engineRef.current?.upgradeKopusArmorItem(kopusId) ??
      emptyCashbackFailure('O‘yin dvigateli tayyor emas.');
    triggerUpgradeCashbackToast(res);
    return res;
  };

  const handleBuyOrEquipVehicle = (vehicleId: VehicleId, activeCycleId: number) =>
    engineRef.current?.buyOrEquipVehicleItem(vehicleId, activeCycleId) ?? {
      ok: false,
      error: 'O‘yin dvigateli tayyor emas.',
    };

  const handleUnequipVehicle = () => {
    engineRef.current?.unequipVehicleItem();
  };

  const handleUpgradeVehicle = (vehicleId: VehicleId): UpgradeCashbackResult => {
    const res =
      engineRef.current?.upgradeVehicleItem(vehicleId) ?? {
        ...emptyCashbackFailure('O‘yin dvigateli tayyor emas.'),
        currency: 'UC' as const,
      };
    triggerUpgradeCashbackToast(res);
    return res;
  };

  const handleClaimBonusPassReward = (cycleId: number) =>
    engineRef.current?.claimBonusPassReward(cycleId) ?? {
      ok: false,
      error: 'O‘yin dvigateli tayyor emas.',
    };

  const handleChangeGraphicsMode = (mode: GraphicsMode) => {
    engineRef.current?.setGraphicsMode(mode);
  };

  const handleToggleWinterTheme = () => {
    engineRef.current?.setWinterTheme(!savedProgress.winterTheme);
  };

  const handleToggleMute = () => {
    const nextMuted = engineRef.current?.toggleMute() ?? !hud.muted;
    if (!nextMuted && bgmVolume <= 0) {
      setBgmVolume(CHRISTMAS_BGM_DEFAULT_VOLUME);
      saveBgmVolumePreference(CHRISTMAS_BGM_DEFAULT_VOLUME);
    }
    const audio = bgmAudioRef.current;
    if (audio) {
      audio.muted = nextMuted;
      if (!nextMuted && bgmEnabled && !isTrailerVisible && !isAccountBanned) {
        audio.volume = clampBgmVolume(bgmVolume <= 0 ? CHRISTMAS_BGM_DEFAULT_VOLUME : bgmVolume);
        void audio
          .play()
          .then(() => {
            bgmUnlockedRef.current = true;
          })
          .catch(() => {});
      } else if (nextMuted && !audio.paused) {
        audio.pause();
      }
    }
  };

  const handleToggleBgm = () => {
    const nextEnabled = !bgmEnabled;
    setBgmEnabled(nextEnabled);
    saveBgmPreference(nextEnabled);
    engineRef.current?.sound.setBgmEnabled(nextEnabled);
    const audio = bgmAudioRef.current;
    if (audio) {
      if (nextEnabled && !hud.muted && !isTrailerVisible && !isAccountBanned) {
        audio.volume = clampBgmVolume(bgmVolume);
        audio.muted = false;
        void audio
          .play()
          .then(() => {
            bgmUnlockedRef.current = true;
          })
          .catch(() => {});
      } else if (!nextEnabled && !audio.paused) {
        audio.pause();
      }
    }
  };

  const handleChangeBgmVolume = (nextVolume: number) => {
    const clamped = clampBgmVolume(nextVolume);
    setBgmVolume(clamped);
    saveBgmVolumePreference(clamped);
    if (clamped > 0 && hud.muted) {
      engineRef.current?.setMuted(false);
    }
    if (clamped > 0 && !bgmEnabled) {
      setBgmEnabled(true);
      saveBgmPreference(true);
    }
    const audio = bgmAudioRef.current;
    if (audio) {
      audio.volume = clamped;
      if (clamped > 0 && !isTrailerVisible && !isAccountBanned) {
        audio.muted = false;
        if (audio.paused) {
          void audio
            .play()
            .then(() => {
              bgmUnlockedRef.current = true;
            })
            .catch(() => {});
        }
      }
    }
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppealError(null);
    setAppealBusy(true);
    const res = await firebaseService.submitBanAppeal({
      shortId: savedProgress.playerId,
      nickname: savedProgress.nickname,
      message: appealText,
    });
    setAppealBusy(false);
    if (!res.ok) {
      setAppealError(res.error ?? 'Murojaat yuborilmadi.');
      return;
    }
    setAppealSent(true);
    setAppealText('');
  };

  const hasOpenOverlay =
    activeOverlay !== 'none' ||
    isAccountBanned ||
    showTrailerModal ||
    gameState === 'paused' ||
    gameState === 'gameover' ||
    Boolean(selectedPlayerProfile) ||
    Boolean(eventSummary) ||
    Boolean(duelSummary) ||
    Boolean(snowyGiftSummary) ||
    Boolean(seasonResetSummary);

  const isGameplayScrollLocked = gameState === 'playing' && !hasOpenOverlay;

  useEffect(() => {
    document.body.dataset.overlayOpen = hasOpenOverlay ? 'true' : 'false';
  }, [hasOpenOverlay]);

  return (
    <main
      className={
        isGameplayScrollLocked
          ? 'relative w-full h-[100dvh] overflow-hidden bg-[#06080f] touch-none'
          : 'relative w-full min-h-[100dvh] overflow-x-clip overflow-y-auto ios-scroll-container bg-[#06080f]'
      }
    >
      {/* Persistent Loop Background Music (<audio src="/christmas.mp3">) */}
      <audio
        ref={bgmAudioRef}
        data-testid="christmas-bgm-audio"
        src={CHRISTMAS_BGM_SRC}
        loop
        preload="auto"
        playsInline
        aria-hidden="true"
        className="hidden"
        onError={(e) => {
          const el = e.currentTarget;
          if (!el.dataset.fallbackApplied) {
            el.dataset.fallbackApplied = '1';
            el.src = CHRISTMAS_BGM_ASSET_SRC;
            el.load();
          }
        }}
      />

      {/* Isolated Canvas Mount */}
      <div className={`fixed inset-0 z-0 ${isGameplayScrollLocked ? '' : 'pointer-events-none'}`}>
        <canvas
          ref={canvasRef}
          data-testid="arena-canvas"
          className={`block w-full h-full cursor-crosshair ${
            isGameplayScrollLocked ? 'touch-none' : 'pointer-events-none'
          }`}
        />
      </div>

      {isAccountBanned && (
        <div
          data-testid="banned-account-screen"
          className="ios-glass-backdrop fixed inset-0 z-50 flex justify-center p-4"
        >
          <div className="ios-glass-modal my-auto w-full max-w-md border-rose-400/50 p-6 text-center space-y-3.5">
            <ShieldAlert className="w-10 h-10 text-rose-300 mx-auto" />
            <h1 className="font-display font-bold text-xl text-white">HISOB BLOKLANGAN</h1>
            <p className="text-sm ios-text-secondary leading-relaxed">
              Sizning hisobingiz administrator tomonidan bloklangan.
            </p>
            <div className="ios-glass-subcard p-3.5 text-left text-xs space-y-1.5 font-mono-num">
              <div className="flex items-center justify-between ios-text-secondary">
                <span>Sizning ID:</span>
                <span className="text-cyan-200 font-bold">#{savedProgress.playerId || '----'}</span>
              </div>
              <div className="flex items-center justify-between ios-text-secondary">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-rose-300" />
                  Qolgan muddat:
                </span>
                <span className="text-rose-200 font-bold">
                  {formatBanRemaining(banRecord?.banUntil)}
                </span>
              </div>
              {banRecord?.reason && (
                <div className="ios-text-secondary pt-1.5 border-t border-white/15">
                  Sabab: <span className="text-amber-200">{banRecord.reason}</span>
                </div>
              )}
            </div>

            {appealSent ? (
              <div
                data-testid="appeal-sent-banner"
                className="ios-glass-subcard border-emerald-400/50 p-3 text-xs text-emerald-200 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Jalbangiz (shikoyatingiz) administratorga yuborildi!</span>
              </div>
            ) : (
              <form onSubmit={(e) => void handleAppealSubmit(e)} className="space-y-2.5 text-left">
                <label htmlFor="ban-appeal-input" className="block text-xs font-medium ios-text-secondary">
                  Administratorga jalba / shikoyat yuborish:
                </label>
                <textarea
                  id="ban-appeal-input"
                  rows={3}
                  maxLength={300}
                  data-testid="ban-appeal-input"
                  value={appealText}
                  onChange={(e) => setAppealText(e.target.value)}
                  placeholder="Blokdan chiqarish bo‘yicha sabab va izohingizni yozing..."
                  className="ios-glass-input w-full p-3 text-xs"
                />
                {appealError && <div className="text-xs text-rose-300">{appealError}</div>}
                <button
                  type="submit"
                  data-testid="ban-appeal-submit-btn"
                  disabled={appealBusy || appealText.trim().length < 4}
                  className="ios-glass-btn ios-glass-btn-cyan w-full py-2.5 min-h-[44px] rounded-full disabled:opacity-50 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {appealBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>SHIKOYAT / JALBA YUBORISH</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {!isAccountBanned && snowyBroadcastBanner && (
        <SnowyGiftBroadcastBanner
          message={snowyBroadcastBanner}
          onDismiss={() => setSnowyBroadcastBanner(null)}
        />
      )}

      {!isAccountBanned && activeNotification && (
        <TonNotificationBanner
          notification={activeNotification}
          onDismiss={() => setActiveNotification(null)}
        />
      )}

      {!isAccountBanned && incomingDuelInvite && hud.gameMode !== 'duel' && (
        <DuelInvitePopup
          invite={incomingDuelInvite}
          onAccept={(inv) => void handleAcceptDuelInvite(inv)}
          onDecline={(inv) => void handleDeclineDuelInvite(inv)}
        />
      )}

      {!isAccountBanned &&
        gameState === 'title' &&
        activeOverlay === 'none' &&
        !eventSummary &&
        !duelSummary &&
        !snowyGiftSummary && (
          <TitleScreen
            playerId={savedProgress.playerId}
            isAdmin={isViewerAdmin}
            adminVisible={savedProgress.adminVisible !== false}
            nickname={savedProgress.nickname}
            welcomeBonusClaimed={savedProgress.welcomeBonusClaimed}
            cloudStatus={cloudStatus}
            pingMs={pingMs}
            equippedClass={savedProgress.equippedFighter}
            kopus={savedProgress.kopus}
            vehicles={savedProgress.vehicles}
            companions={savedProgress.companions}
            totalTon={savedProgress.totalTon}
            ucBalance={savedProgress.uc ?? 0}
            carIdCount={savedProgress.carIdCount ?? 0}
            bestWave={savedProgress.bestWave}
            graphicsMode={savedProgress.graphicsMode}
            winterTheme={savedProgress.winterTheme}
            rankPoints={savedProgress.rankPoints}
            realWins={savedProgress.realWins ?? 0}
            isZavoyevatel={Boolean(savedProgress.isZavoyevatel)}
            zavoyevatelMeta={zavoyevatelMeta}
            seasonMeta={seasonMeta}
            bonusPassMeta={bonusPassMeta}
            bentleyCaseMeta={bentleyCaseMeta}
            snowyGiftMeta={snowyGiftMeta}
            dailyRewards={savedProgress.dailyRewards}
            eventNextAvailableAt={savedProgress.eventNextAvailableAt}
            muted={hud.muted}
            bgmEnabled={bgmEnabled}
            bgmVolume={bgmVolume}
            onSaveNickname={handleSaveNickname}
            onStart={handleStart}
            onStartEvent={handleStartEvent}
            onStartSnowyGift={handleStartSnowyGift}
            onOpenShop={() => {
              setShopInitialTab('fighters');
              setActiveOverlay('shop');
            }}
            onOpenCompanions={() => setActiveOverlay('companions')}
            onOpenBonusPass={() => {
              setShopInitialTab('bonus_pass');
              setActiveOverlay('shop');
            }}
            onOpenSupercar={() => {
              setShopInitialTab('supercar');
              setActiveOverlay('shop');
            }}
            onOpenBentleyCase={() => setActiveOverlay('bentley_case')}
            onOpenDailyRewards={() => setActiveOverlay('daily_rewards')}
            onOpenPromoCode={() => setActiveOverlay('promo_code')}
            onOpenLeaderboard={() => setActiveOverlay('leaderboard')}
            onOpenMultiplayer={() => setActiveOverlay('multiplayer')}
            onOpenRanks={() => setActiveOverlay('ranks')}
            onOpenTransfer={() => setActiveOverlay('transfer')}
            onOpenAdminPanel={() => {
              if (isViewerAdmin) {
                setActiveOverlay('admin');
              }
            }}
            onOpenOwnProfile={() => {
              const p = engineRef.current?.getSavedSummary() ?? savedProgress;
              const vOwned = p.vehicles?.equipped ?? null;
              const vLvl = vOwned ? (p.vehicles?.levels?.[vOwned] ?? 1) : 0;
              setSelectedPlayerProfile({
                uid: localUid,
                playerId: p.playerId,
                shortId: p.playerId,
                nickname: p.nickname || `O‘yinchi-${p.playerId || localUid.slice(-4)}`,
                equippedFighter: p.equippedFighter,
                kopus: p.kopus,
                vehicles: p.vehicles,
                equippedVehicle: vOwned,
                vehicleLevel: vLvl,
                companions: normalizeCompanionProgress(p.companions),
                equippedCompanion: normalizeCompanionProgress(p.companions).equipped,
                winterTheme: p.winterTheme,
                rankPoints: p.rankPoints,
                isZavoyevatel: Boolean(p.isZavoyevatel),
                totalTon: p.totalTon,
                uc: p.uc ?? 0,
                carIdCount: p.carIdCount ?? 0,
                bestWave: p.bestWave,
                realWins: p.realWins ?? 0,
                matchesPlayed: p.matchesPlayed ?? 0,
                isAdmin: isViewerAdmin,
                adminVisible: p.adminVisible !== false,
                updatedAt: Date.now(),
                isOnline: cloudStatus === 'connected',
              });
            }}
            onOpenSettings={() => setActiveOverlay('settings')}
            onOpenTrailer={() => setShowTrailerModal(true)}
            onToggleMute={handleToggleMute}
            onChangeBgmVolume={handleChangeBgmVolume}
          />
        )}

      {!isAccountBanned &&
        gameState === 'title' &&
        showTrailerModal &&
        activeOverlay === 'none' &&
        !eventSummary &&
        !duelSummary &&
        !snowyGiftSummary && (
          <TrailerModal
            bonusPassMeta={bonusPassMeta}
            onOpenBonusPass={() => {
              setShowTrailerModal(false);
              setShopInitialTab('bonus_pass');
              setActiveOverlay('shop');
            }}
            onClose={() => {
              setShowTrailerModal(false);
              const latest = engineRef.current?.getSavedSummary() ?? savedProgress;
              if (getDailyRewardStatus(latest.dailyRewards, Date.now()).canClaim) {
                setActiveOverlay('daily_rewards');
              }
            }}
          />
        )}

      {!isAccountBanned && gameState === 'playing' && (
        <GameHud
          hud={hud}
          cloudStatus={cloudStatus}
          pingMs={pingMs}
          bgmVolume={bgmVolume}
          bgmEnabled={bgmEnabled}
          onToggleAutoAim={() => engineRef.current?.toggleAutoAim()}
          onToggleMute={handleToggleMute}
          onChangeBgmVolume={handleChangeBgmVolume}
          onPause={() => engineRef.current?.setPaused(true)}
          onOpenRanks={() => {
            engineRef.current?.setPaused(true);
            setActiveOverlay('ranks');
          }}
          onOpenTransfer={() => {
            engineRef.current?.setPaused(true);
            setActiveOverlay('transfer');
          }}
          onTriggerDash={() => engineRef.current?.triggerDash()}
          onTriggerNova={() => engineRef.current?.triggerNova()}
          onTriggerVehicleAbility={() => engineRef.current?.triggerVehicleAbility()}
          onVirtualMove={(dx, dy) => engineRef.current?.setVirtualMove(dx, dy)}
        />
      )}

      {!isAccountBanned &&
        gameState === 'paused' &&
        activeOverlay === 'none' &&
        !eventSummary &&
        !duelSummary &&
        !snowyGiftSummary && (
          <PauseModal
            wave={hud.wave}
            gameMode={hud.gameMode}
            coopRoomCode={hud.coopRoomCode}
            onResume={() => engineRef.current?.setPaused(false)}
            onOpenSettings={() => setActiveOverlay('settings')}
            onRestart={handleStart}
            onAbortEvent={() => engineRef.current?.abortEventToSummary()}
            onTitle={() => {
              setActiveOverlay('none');
              engineRef.current?.returnToTitle();
            }}
          />
        )}

      {!isAccountBanned &&
        gameState === 'gameover' &&
        runSummary &&
        activeOverlay === 'none' &&
        !eventSummary &&
        !duelSummary &&
        !snowyGiftSummary && (
          <GameOverModal
            summary={runSummary}
            isZavoyevatel={Boolean(savedProgress.isZavoyevatel)}
            onRestart={handleStart}
            onOpenShop={() => setActiveOverlay('shop')}
            onTitle={() => {
              setActiveOverlay('none');
              engineRef.current?.returnToTitle();
            }}
          />
        )}

      {!isAccountBanned && eventSummary && activeOverlay === 'none' && (
        <EventRewardModal
          summary={eventSummary}
          onOpenShop={() => setActiveOverlay('shop')}
          onTitle={() => {
            setEventSummary(null);
            setActiveOverlay('none');
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {!isAccountBanned && duelSummary && activeOverlay === 'none' && (
        <DuelResultModal
          summary={duelSummary}
          onOpenLeaderboard={() => {
            setDuelSummary(null);
            setActiveOverlay('leaderboard');
          }}
          onTitle={() => {
            setDuelSummary(null);
            setActiveOverlay('none');
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {!isAccountBanned && snowyGiftSummary && activeOverlay === 'none' && (
        <SnowyGiftResultModal
          summary={snowyGiftSummary}
          nowMs={snowyModalNowMs}
          onReturnToMenu={() => {
            setSnowyGiftSummary(null);
            setActiveOverlay('none');
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {!isAccountBanned && seasonResetSummary && activeOverlay === 'none' && (
        <SeasonResetModal
          data={seasonResetSummary}
          onClose={() => setSeasonResetSummary(null)}
        />
      )}

      {!isAccountBanned && activeOverlay === 'shop' && (
        <ShopModal
          progress={savedProgress}
          bonusPassMeta={bonusPassMeta}
          initialTab={shopInitialTab}
          onBuyPermanentUpgrade={handleBuyPermanentUpgrade}
          onBuyOrEquipFighter={handleBuyOrEquipFighter}
          onBuyOrEquipKopus={handleBuyOrEquipKopus}
          onUpgradeKopus={handleUpgradeKopus}
          onBuyOrEquipVehicle={handleBuyOrEquipVehicle}
          onBuyOrExchangeSupercar={(vehicleId, method) =>
            engineRef.current?.buyOrExchangeSupercar(vehicleId, method) ?? {
              ok: false,
              error: 'O‘yin dvigateli tayyor emas.',
            }
          }
          onBuyOrEquipArenaMap={(mapId) => {
            const eng = engineRef.current;
            if (!eng) {
              return {
                ok: false,
                action: 'error' as const,
                error: 'O‘yin dvigateli tayyor emas.',
              };
            }
            const res = eng.buyOrEquipArenaMap(mapId);
            if (res.ok) {
              setSavedProgress(eng.getSavedSummary());
              if (res.action === 'unlocked') {
                pushLocalBannerNotification({
                  kind: 'promo_redeemed',
                  amountTon: 0,
                  amountUc: 0,
                  fromUid: localUid || 'system',
                  fromNickname: 'Magazin · Arena Map',
                  fromPlayerId: '6603',
                  fromAdmin: false,
                  message: 'Yangi Arena Map sotib olindi va faollashtirildi!',
                });
              }
            }
            return res;
          }}
          onUnequipVehicle={handleUnequipVehicle}
          onUpgradeVehicle={handleUpgradeVehicle}
          onClaimBonusPassReward={handleClaimBonusPassReward}
          onOpenBentleyCase={() => setActiveOverlay('bentley_case')}
          onClose={() => setActiveOverlay('none')}
          onStartRun={handleStart}
        />
      )}

      {!isAccountBanned && activeOverlay === 'companions' && (
        <CompanionsModal
          progress={savedProgress}
          zavoyevatelMeta={zavoyevatelMeta}
          seasonMeta={seasonMeta}
          onBuyOrEquipCompanion={(companionId) =>
            engineRef.current?.buyOrEquipCompanion(companionId) ?? {
              ok: false,
              action: 'error',
              error: 'O‘yin dvigateli tayyor emas.',
            }
          }
          onSpinCompanionCase={(wonItem) =>
            engineRef.current?.spinCompanionCase(wonItem) ?? {
              ok: false,
              costUc: 0,
              grantedTon: 0,
              grantedUc: 0,
              unlockedCompanionId: null,
              duplicateCompensationTon: 0,
              summaryText: '',
              error: 'O‘yin dvigateli tayyor emas.',
            }
          }
          onClaimCyberFalconBadge={() => engineRef.current?.claimCyberFalconBadge()}
          onPlayTick={(ratio) => engineRef.current?.playBentleyTickSound(ratio)}
          onPlayWinSound={(isRare) => engineRef.current?.playBentleyWinSound(isRare)}
          onOpenRanks={() => setActiveOverlay('ranks')}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {!isAccountBanned && activeOverlay === 'bentley_case' && (
        <BentleyCaseModal
          progress={savedProgress}
          bentleyCaseMeta={bentleyCaseMeta}
          isAdmin={isViewerAdmin}
          onSpinCommit={(wonItem, activeCycleId) =>
            engineRef.current?.spinBentleyCase(wonItem, activeCycleId) ?? {
              ok: false,
              costUc: 0,
              grantedTon: 0,
              grantedCarId: 0,
              unlockedVehicleId: null,
              duplicateCompensationTon: 0,
              error: 'O‘yin dvigateli tayyor emas.',
            }
          }
          onPlayTick={(ratio) => engineRef.current?.playBentleyTickSound(ratio)}
          onPlayWinSound={(isRare) => engineRef.current?.playBentleyWinSound(isRare)}
          onOpenSupercarShop={() => {
            setShopInitialTab('supercar');
            setActiveOverlay('shop');
          }}
          onOpenAdminPanel={() => {
            if (isViewerAdmin) setActiveOverlay('admin');
          }}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {!isAccountBanned && activeOverlay === 'leaderboard' && (
        <LeaderboardModal
          localProgress={savedProgress}
          localUid={localUid}
          cloudStatus={cloudStatus}
          pingMs={pingMs}
          zavoyevatelMeta={zavoyevatelMeta}
          seasonMeta={seasonMeta}
          onSelectPlayer={(entry) => setSelectedPlayerProfile(entry)}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {!isAccountBanned && selectedPlayerProfile && (
        <PlayerProfileModal
          entry={selectedPlayerProfile}
          localUid={localUid}
          localProgress={savedProgress}
          isAdmin={isViewerAdmin}
          onSelectPlayer={(nextEntry) => setSelectedPlayerProfile(nextEntry)}
          onOpenCompanions={() => setActiveOverlay('companions')}
          onDuelStarted={handleDuelStartedFromProfile}
          onBanned={() => setSelectedPlayerProfile(null)}
          onClose={() => setSelectedPlayerProfile(null)}
        />
      )}

      {!isAccountBanned && activeOverlay === 'multiplayer' && (
        <MultiplayerModal
          localProgress={savedProgress}
          localUid={localUid}
          cloudStatus={cloudStatus}
          pingMs={pingMs}
          onStartCoop={handleStartCoop}
          onStartDuel={handleStartLiveDuel}
          onSelectPlayer={(entry) => setSelectedPlayerProfile(entry)}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {!isAccountBanned && activeOverlay === 'ranks' && (
        <RankModal
          rankPoints={gameState === 'playing' || gameState === 'paused' ? hud.rankPoints : savedProgress.rankPoints}
          realWins={gameState === 'playing' || gameState === 'paused' ? (hud.realWins ?? 0) : (savedProgress.realWins ?? 0)}
          claimedRankTiers={savedProgress.claimedRankTiers}
          isZavoyevatel={
            gameState === 'playing' || gameState === 'paused'
              ? hud.isZavoyevatel
              : Boolean(savedProgress.isZavoyevatel)
          }
          zavoyevatelMeta={zavoyevatelMeta}
          seasonMeta={seasonMeta}
          equippedFighter={savedProgress.equippedFighter}
          companions={savedProgress.companions}
          onOpenCompanions={() => setActiveOverlay('companions')}
          onClaimCyberFalconBadge={() => engineRef.current?.claimCyberFalconBadge()}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {!isAccountBanned && activeOverlay === 'transfer' && (
        <TonTransferModal
          localProgress={savedProgress}
          isAdmin={isViewerAdmin}
          onTransferComplete={({ amount, asAdminGrant, isSelfTarget }) => {
            if (!asAdminGrant && !isSelfTarget) {
              engineRef.current?.applyTonDelta(-amount);
            } else if (isSelfTarget && asAdminGrant) {
              engineRef.current?.applyTonDelta(amount, Date.now());
            }
          }}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {!isAccountBanned &&
        activeOverlay === 'admin' &&
        isViewerAdmin && (
          <AdminPanelModal
            localProgress={savedProgress}
            localUid={localUid}
            isAdmin={isViewerAdmin}
            seasonMeta={seasonMeta}
            zavoyevatelMeta={zavoyevatelMeta}
            snowyGiftMeta={snowyGiftMeta}
            bonusPassMeta={bonusPassMeta}
            bentleyCaseMeta={bentleyCaseMeta}
            onSelfTonSet={(nextTon, ts) => engineRef.current?.setTotalTonAbsolute(nextTon, ts)}
            onSelfUcSet={(nextUc, ts) => engineRef.current?.setUcAbsolute(nextUc, ts)}
            onSelfCarIdSet={(nextCarId, ts) => engineRef.current?.setCarIdCountAbsolute(nextCarId, ts)}
            onSelfRankSet={(nextRp, ts) => engineRef.current?.setRankPointsAbsolute(nextRp, ts)}
            onSelfZavoyevatelSet={(isZav, untilMs, ts) =>
              engineRef.current?.setZavoyevatelStatus(isZav, untilMs, ts)
            }
            onSelfReset={(ts) => engineRef.current?.applyAdminAccountReset(ts)}
            onToggleVisibility={(visible, hiddenFromLb) =>
              engineRef.current?.setAdminVisibility(visible, hiddenFromLb)
            }
            onClose={() => setActiveOverlay('none')}
          />
        )}

      {!isAccountBanned && activeOverlay === 'daily_rewards' && (
        <DailyRewardsModal
          dailyRewards={savedProgress.dailyRewards}
          totalTon={savedProgress.totalTon}
          ucBalance={savedProgress.uc ?? 0}
          onClaimDailyReward={() => {
            const res = engineRef.current?.claimDailyReward();
            if (!res) {
              return { ok: false, error: 'O‘yin dvigateli tayyor emas.' };
            }
            if (res.ok) {
              pushLocalBannerNotification({
                kind: 'daily_reward',
                amountTon: res.claimedStep.currency === 'TON' ? res.claimedStep.amount : 0,
                amountUc: res.claimedStep.currency === 'UC' ? res.claimedStep.amount : 0,
                fromUid: 'system',
                fromNickname: 'Kunlik Sovg‘a',
                fromPlayerId: '6603',
                fromAdmin: false,
                message: `${res.claimedStep.label} sovg‘asi olindi: +${res.claimedStep.amount.toLocaleString(
                  'en-US'
                )} ${res.claimedStep.currency}!`,
              });
            }
            return res;
          }}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {!isAccountBanned && activeOverlay === 'promo_code' && (
        <PromoCodeModal
          localProgress={savedProgress}
          activeCycleId={computeBonusPassState(bonusPassMeta, Date.now()).cycleId}
          onPromoRedeemed={(res) => {
            engineRef.current?.applyRedeemedPromoProgress(res.nextProgress);
            const parts: string[] = [];
            if (res.rewardTon > 0) parts.push(`+${res.rewardTon.toLocaleString('en-US')} TON`);
            if (res.rewardUc > 0) parts.push(`+${res.rewardUc.toLocaleString('en-US')} UC`);
            if (res.grantedKopusName) parts.push(`Kopus: ${res.grantedKopusName}`);
            if (res.grantedVehicleLabel) parts.push(res.grantedVehicleLabel);
            pushLocalBannerNotification({
              kind: 'promo_redeemed',
              amountTon: res.rewardTon,
              amountUc: res.rewardUc,
              fromUid: 'admin',
              fromNickname: 'Admin',
              fromPlayerId: '6603',
              fromAdmin: false,
              message: `${res.code} promo kodi faollashtirildi${
                parts.length > 0 ? `: ${parts.join(' · ')}` : '!'
              }`,
            });
          }}
          onClose={() => setActiveOverlay('none')}
        />
      )}

      {!isAccountBanned && activeOverlay === 'settings' && (
        <SettingsModal
          playerId={savedProgress.playerId}
          graphicsMode={savedProgress.graphicsMode}
          winterTheme={savedProgress.winterTheme}
          muted={hud.muted}
          bgmEnabled={bgmEnabled}
          bgmVolume={bgmVolume}
          autoAim={hud.autoAim}
          onChangeGraphicsMode={handleChangeGraphicsMode}
          onToggleWinterTheme={handleToggleWinterTheme}
          onToggleMute={handleToggleMute}
          onToggleBgm={handleToggleBgm}
          onChangeBgmVolume={handleChangeBgmVolume}
          onToggleAutoAim={() => engineRef.current?.toggleAutoAim()}
          onClose={() => setActiveOverlay('none')}
        />
      )}
    </main>
  );
}
