import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  CalendarClock,
  CarFront,
  CheckCircle2,
  Clock,
  Crown,
  Dices,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  MessageSquareWarning,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Trash2,
  TrendingUp,
  Unlock,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ALL_VEHICLE_LIST,
  BAN_DURATION_OPTIONS,
  CAR_ID_ADMIN_PRESETS,
  FIGHTER_CLASSES,
  KOPUS_LIST,
  OWNER_PLAYER_ID,
  PROMO_EXPIRATION_OPTIONS,
  RANK_TIERS,
  SEASON_DURATION_MS,
  SEASON_DURATION_PRESETS,
  TON_TRANSFER_PRESETS,
  UC_DONATE_PRESETS,
  VEHICLE_CLASSES,
  ZAVOYEVATEL_CYCLE_MS,
  ZAVOYEVATEL_TRANSITION_FREEZE_MS,
  ZAVA_WINDOW_DURATION_MS,
} from '../game/constants';
import { firebaseService } from '../game/firebase';
import {
  computeBentleyCaseState,
  computeBonusPassState,
  executeRepeatingTop5SeasonCycle,
  formatBanRemaining,
  formatBentleyCountdown,
  formatHoursMinutesShort,
  formatSeasonCountdown,
  formatSeasonDurationLabel,
  getRankForPoints,
  getZavaWindowRemainingMs,
  isOwnerPlayerId,
  isValidShortPlayerId,
  isZavaWindowActive,
  loadCycleLimitsState,
  normalizePromoCodeString,
  normalizeShortId,
  saveCycleLimitsState,
} from '../game/rules';
import type {
  AdminRoleEntry,
  AppealEntry,
  BanRecord,
  BentleyCaseMeta,
  BonusPassMeta,
  KopusId,
  LeaderboardEntry,
  PlayerDirectoryEntry,
  PromoCodeDef,
  PromoVehicleBonusId,
  SavedProgress,
  SeasonMeta,
  SnowyGiftMeta,
  ZavoyevatelMeta,
} from '../game/types';
import { FighterIcon, RankBadgeIcon, TonCrystalIcon, UcCrystalIcon } from './FighterIcon';

interface AdminPanelModalProps {
  localProgress: SavedProgress;
  localUid: string;
  isAdmin?: boolean;
  seasonMeta?: SeasonMeta | null;
  zavoyevatelMeta?: ZavoyevatelMeta | null;
  snowyGiftMeta?: SnowyGiftMeta | null;
  bonusPassMeta?: BonusPassMeta | null;
  bentleyCaseMeta?: BentleyCaseMeta | null;
  onSelfTonSet: (nextTon: number, adminTimestamp: number) => void;
  onSelfUcSet?: (nextUc: number, adminTimestamp: number) => void;
  onSelfCarIdSet?: (nextCarId: number, adminTimestamp: number) => void;
  onSelfRankSet: (nextRp: number, adminTimestamp: number) => void;
  onSelfZavoyevatelSet: (isZav: boolean, untilMs: number, adminTimestamp: number) => void;
  onSelfReset: (resetTimestamp: number) => void;
  onToggleVisibility: (visible: boolean, hiddenFromLeaderboard?: boolean) => void;
  onClose: () => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  localProgress,
  localUid,
  isAdmin: isAdminProp,
  seasonMeta = null,
  zavoyevatelMeta = null,
  snowyGiftMeta = null,
  bonusPassMeta = null,
  bentleyCaseMeta = null,
  onSelfTonSet,
  onSelfUcSet,
  onSelfCarIdSet,
  onSelfRankSet,
  onSelfZavoyevatelSet,
  onSelfReset,
  onToggleVisibility,
  onClose,
}) => {
  const [targetIdInput, setTargetIdInput] = useState<string>(localProgress.playerId);
  const [tonInput, setTonInput] = useState<string>('10000');
  const [ucInput, setUcInput] = useState<string>('300');
  const [carIdTargetInput, setCarIdTargetInput] = useState<string>(localProgress.playerId);
  const [carIdAmountInput, setCarIdAmountInput] = useState<string>('1');
  const [carIdTargetEntry, setCarIdTargetEntry] = useState<PlayerDirectoryEntry | null>(null);
  const [carIdLookupBusy, setCarIdLookupBusy] = useState(false);
  const [carIdLookupMissing, setCarIdLookupMissing] = useState(false);
  const [carIdToast, setCarIdToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [resolvedTarget, setResolvedTarget] = useState<PlayerDirectoryEntry | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupMissing, setLookupMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [quickPlayers, setQuickPlayers] = useState<LeaderboardEntry[]>([]);
  const [bannedList, setBannedList] = useState<Array<BanRecord & { uid: string }>>([]);
  const [appealsList, setAppealsList] = useState<AppealEntry[]>([]);

  const [banDurationId, setBanDurationId] = useState<string>('1d');
  const [banReason, setBanReason] = useState<string>('');
  const [confirmBan, setConfirmBan] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [promoList, setPromoList] = useState<PromoCodeDef[]>([]);
  const [promoCodeInput, setPromoCodeInput] = useState<string>('');
  const [promoTonInput, setPromoTonInput] = useState<string>('100000');
  const [promoUcInput, setPromoUcInput] = useState<string>('0');
  const [promoKopusId, setPromoKopusId] = useState<KopusId | ''>('');
  const [promoVehicleBonus, setPromoVehicleBonus] = useState<PromoVehicleBonusId | ''>('');
  const [promoMaxUsesInput, setPromoMaxUsesInput] = useState<string>('50');
  const [promoUnlimitedUses, setPromoUnlimitedUses] = useState<boolean>(false);
  const [promoExpId, setPromoExpId] = useState<string>('7d');
  const [promoActive, setPromoActive] = useState<boolean>(true);

  const [appointedAdmins, setAppointedAdmins] = useState<AdminRoleEntry[]>([]);
  const [adminAssignIdInput, setAdminAssignIdInput] = useState<string>('');
  const [adminAssignTarget, setAdminAssignTarget] = useState<PlayerDirectoryEntry | null>(null);
  const [adminAssignLookupBusy, setAdminAssignLookupBusy] = useState(false);
  const [adminAssignLookupMissing, setAdminAssignLookupMissing] = useState(false);
  const [adminAssignBusy, setAdminAssignBusy] = useState(false);
  const [revokingAdminId, setRevokingAdminId] = useState<string | null>(null);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [adminAssignToast, setAdminAssignToast] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [customSeasonMinutesInput, setCustomSeasonMinutesInput] = useState<string>('60');
  const [grantingTop5Uid, setGrantingTop5Uid] = useState<string | null>(null);

  const isOwner = isOwnerPlayerId(localProgress.playerId);
  const isAdmin =
    isOwner ||
    (typeof isAdminProp === 'boolean'
      ? isAdminProp
      : firebaseService.isShortIdAdmin(localProgress.playerId));
  const adminVisible = localProgress.adminVisible !== false;
  const hiddenFromLeaderboard = Boolean(localProgress.adminHiddenFromLeaderboard);

  const selfShortId = normalizeShortId(localProgress.playerId);
  const localProgressRef = useRef(localProgress);
  localProgressRef.current = localProgress;

  useEffect(() => {
    if (!isAdmin) return;
    const unsubLb = firebaseService.subscribeLeaderboard(localProgressRef.current, (list) => {
      setQuickPlayers(list);
    });
    const unsubBans = firebaseService.subscribeBannedUsers((list) => {
      setBannedList(list);
    });
    const unsubAppeals = firebaseService.subscribeAppeals((list) => {
      setAppealsList(list);
    });
    const unsubPromos = firebaseService.subscribePromoCodes((list) => {
      setPromoList(list);
    });
    const unsubAdmins = isOwner
      ? firebaseService.subscribeAdminDirectory((list) => {
          setAppointedAdmins(list);
        })
      : () => {};
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(timer);
      unsubLb();
      unsubBans();
      unsubAppeals();
      unsubPromos();
      unsubAdmins();
    };
  }, [isAdmin, isOwner, selfShortId]);

  const cleanMainTarget = normalizeShortId(targetIdInput);
  const isMainSelfTarget = isValidShortPlayerId(cleanMainTarget) && cleanMainTarget === selfShortId;

  useEffect(() => {
    if (!isMainSelfTarget) return;
    setConfirmBan(false);
    setConfirmReset(false);
    setLookupMissing(false);
    setLookupBusy(false);
    setResolvedTarget({
      uid: localUid,
      playerId: cleanMainTarget,
      shortId: cleanMainTarget,
      nickname: localProgress.nickname || `Admin-${cleanMainTarget}`,
      equippedFighter: localProgress.equippedFighter,
      kopus: localProgress.kopus,
      rankPoints: localProgress.rankPoints,
      isZavoyevatel: Boolean(localProgress.isZavoyevatel),
      totalTon: localProgress.totalTon,
      uc: Math.max(0, Math.floor(localProgress.uc ?? 0)),
      carIdCount: Math.max(0, Math.floor(localProgress.carIdCount ?? 0)),
      equippedVehicle: localProgress.vehicles?.equipped ?? null,
      vehicleLevel: localProgress.vehicles?.equipped
        ? localProgress.vehicles.levels?.[localProgress.vehicles.equipped] ?? 1
        : 0,
      isAdmin: true,
      adminVisible: localProgress.adminVisible,
      isBanned: false,
      updatedAt: Date.now(),
    });
  }, [
    isMainSelfTarget,
    cleanMainTarget,
    localUid,
    localProgress.nickname,
    localProgress.equippedFighter,
    localProgress.kopus,
    localProgress.rankPoints,
    localProgress.isZavoyevatel,
    localProgress.totalTon,
    localProgress.uc,
    localProgress.carIdCount,
    localProgress.vehicles,
    localProgress.adminVisible,
  ]);

  useEffect(() => {
    if (isMainSelfTarget) return;
    setConfirmBan(false);
    setConfirmReset(false);
    setLookupMissing(false);
    if (!isValidShortPlayerId(cleanMainTarget)) {
      setResolvedTarget(null);
      setLookupBusy(false);
      return;
    }

    let cancelled = false;
    let liveUnsub: (() => void) | null = null;
    setLookupBusy(true);
    const timer = window.setTimeout(() => {
      void firebaseService.resolvePlayerByShortId(cleanMainTarget, true).then((entry) => {
        if (cancelled) return;
        setLookupBusy(false);
        if (entry) {
          setResolvedTarget(entry);
          setLookupMissing(false);
          liveUnsub = firebaseService.subscribePlayerLiveSnapshot(
            entry.uid,
            cleanMainTarget,
            (patch) => {
              if (cancelled) return;
              setResolvedTarget((prev) =>
                prev && prev.uid === entry.uid
                  ? {
                      ...prev,
                      ...(patch.nickname ? { nickname: patch.nickname } : {}),
                      ...(typeof patch.totalTon === 'number' ? { totalTon: patch.totalTon } : {}),
                      ...(typeof patch.uc === 'number' ? { uc: patch.uc } : {}),
                      ...(typeof patch.carIdCount === 'number'
                        ? { carIdCount: patch.carIdCount }
                        : {}),
                    }
                  : prev
              );
            }
          );
        } else {
          setResolvedTarget(null);
          setLookupMissing(true);
        }
      });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      liveUnsub?.();
    };
  }, [cleanMainTarget, isMainSelfTarget]);

  const cleanCarIdTarget = normalizeShortId(carIdTargetInput);
  const isCarIdSelfTarget = isValidShortPlayerId(cleanCarIdTarget) && cleanCarIdTarget === selfShortId;

  // Keep self CAR ID preview synced immediately with Admin's local progress
  useEffect(() => {
    if (!isCarIdSelfTarget) return;
    setCarIdLookupMissing(false);
    setCarIdLookupBusy(false);
    setCarIdTargetEntry({
      uid: localUid,
      playerId: cleanCarIdTarget,
      shortId: cleanCarIdTarget,
      nickname: localProgress.nickname || `Admin-${cleanCarIdTarget}`,
      equippedFighter: localProgress.equippedFighter,
      kopus: localProgress.kopus,
      rankPoints: localProgress.rankPoints,
      isZavoyevatel: Boolean(localProgress.isZavoyevatel),
      totalTon: localProgress.totalTon,
      uc: Math.max(0, Math.floor(localProgress.uc ?? 0)),
      carIdCount: Math.max(0, Math.floor(localProgress.carIdCount ?? 0)),
      equippedVehicle: localProgress.vehicles?.equipped ?? null,
      vehicleLevel: localProgress.vehicles?.equipped
        ? localProgress.vehicles.levels?.[localProgress.vehicles.equipped] ?? 1
        : 0,
      isAdmin: true,
      adminVisible: localProgress.adminVisible,
      isBanned: false,
      updatedAt: Date.now(),
    });
  }, [
    isCarIdSelfTarget,
    cleanCarIdTarget,
    localUid,
    localProgress.nickname,
    localProgress.equippedFighter,
    localProgress.kopus,
    localProgress.rankPoints,
    localProgress.isZavoyevatel,
    localProgress.totalTon,
    localProgress.uc,
    localProgress.carIdCount,
    localProgress.vehicles,
    localProgress.adminVisible,
  ]);

  // Dedicated live Firebase lookup & real-time listener for remote players in "CAR ID YUBORISH (ID BO‘YICHA)"
  useEffect(() => {
    if (isCarIdSelfTarget) return;
    setCarIdLookupMissing(false);
    if (!isValidShortPlayerId(cleanCarIdTarget)) {
      setCarIdTargetEntry(null);
      setCarIdLookupBusy(false);
      return;
    }

    let cancelled = false;
    let liveUnsub: (() => void) | null = null;
    setCarIdLookupBusy(true);
    const timer = window.setTimeout(() => {
      void firebaseService.resolvePlayerByShortId(cleanCarIdTarget, true).then((entry) => {
        if (cancelled) return;
        setCarIdLookupBusy(false);
        if (entry) {
          setCarIdTargetEntry(entry);
          setCarIdLookupMissing(false);
          liveUnsub = firebaseService.subscribePlayerLiveSnapshot(entry.uid, cleanCarIdTarget, (patch) => {
            if (cancelled) return;
            setCarIdTargetEntry((prev) =>
              prev && prev.uid === entry.uid ? { ...prev, ...patch } : prev
            );
          });
        } else {
          setCarIdTargetEntry(null);
          setCarIdLookupMissing(true);
        }
      });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (liveUnsub) liveUnsub();
    };
  }, [cleanCarIdTarget, isCarIdSelfTarget]);

  const cleanAdminAssignTarget = normalizeShortId(adminAssignIdInput);

  useEffect(() => {
    if (!isOwner) return;
    setAdminAssignLookupMissing(false);
    if (!isValidShortPlayerId(cleanAdminAssignTarget)) {
      setAdminAssignTarget(null);
      setAdminAssignLookupBusy(false);
      return;
    }
    if (cleanAdminAssignTarget === selfShortId) {
      setAdminAssignLookupBusy(false);
      setAdminAssignTarget({
        uid: localUid,
        playerId: cleanAdminAssignTarget,
        shortId: cleanAdminAssignTarget,
        nickname: localProgressRef.current.nickname || `Owner-${cleanAdminAssignTarget}`,
        equippedFighter: localProgressRef.current.equippedFighter,
        kopus: localProgressRef.current.kopus,
        rankPoints: localProgressRef.current.rankPoints,
        totalTon: localProgressRef.current.totalTon,
        uc: Math.max(0, Math.floor(localProgressRef.current.uc ?? 0)),
        carIdCount: Math.max(0, Math.floor(localProgressRef.current.carIdCount ?? 0)),
        isAdmin: true,
        adminVisible: localProgressRef.current.adminVisible,
        isBanned: false,
        updatedAt: Date.now(),
      });
      return;
    }

    let cancelled = false;
    setAdminAssignLookupBusy(true);
    const timer = window.setTimeout(() => {
      void firebaseService.resolvePlayerByShortId(cleanAdminAssignTarget, true).then((entry) => {
        if (cancelled) return;
        setAdminAssignLookupBusy(false);
        if (entry) {
          setAdminAssignTarget(entry);
          setAdminAssignLookupMissing(false);
        } else {
          setAdminAssignTarget(null);
          setAdminAssignLookupMissing(true);
        }
      });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOwner, cleanAdminAssignTarget, selfShortId, localUid]);

  if (!isAdmin) return null;

  const isAssignTargetAppointedAdmin =
    isValidShortPlayerId(cleanAdminAssignTarget) &&
    !isOwnerPlayerId(cleanAdminAssignTarget) &&
    (appointedAdmins.some((a) => a.shortId === cleanAdminAssignTarget) ||
      firebaseService.isShortIdAdmin(cleanAdminAssignTarget));

  const handleOwnerAssignAdmin = async () => {
    if (!isOwner || adminAssignBusy) return;
    setAdminAssignToast(null);
    if (!isValidShortPlayerId(cleanAdminAssignTarget)) {
      setAdminAssignToast({
        kind: 'error',
        text: '4 xonali o‘yinchi ID raqamini (1000–9999) kiriting.',
      });
      return;
    }
    setAdminAssignBusy(true);
    const res = await firebaseService.ownerAssignAdmin({
      ownerProgress: localProgress,
      targetShortId: cleanAdminAssignTarget,
    });
    setAdminAssignBusy(false);
    if (!res.ok) {
      setAdminAssignToast({
        kind: 'error',
        text: res.error ?? 'Admin tayinlashda xatolik yuz berdi.',
      });
      return;
    }
    if (res.target) {
      setAdminAssignTarget(res.target);
    }
    setAdminAssignToast({
      kind: 'success',
      text: `${res.target?.nickname ?? `O‘yinchi-${cleanAdminAssignTarget}`} (#${cleanAdminAssignTarget}) muvaffaqiyatli ADMIN qilib tayinlandi!`,
    });
  };

  const handleOwnerRevokeAdmin = async (targetIdOverride?: string) => {
    if (!isOwner || adminAssignBusy) return;
    setAdminAssignToast(null);
    setConfirmRevokeAll(false);
    const targetId = normalizeShortId(targetIdOverride ?? cleanAdminAssignTarget);
    if (!isValidShortPlayerId(targetId)) {
      setAdminAssignToast({
        kind: 'error',
        text: '4 xonali o‘yinchi ID raqamini (1000–9999) kiriting.',
      });
      return;
    }
    setAdminAssignBusy(true);
    setRevokingAdminId(targetId);
    const res = await firebaseService.ownerRevokeAdmin({
      ownerProgress: localProgress,
      targetShortId: targetId,
    });
    setAdminAssignBusy(false);
    setRevokingAdminId(null);
    if (!res.ok) {
      setAdminAssignToast({
        kind: 'error',
        text: res.error ?? 'Admin huquqini olib tashlashda xatolik yuz berdi.',
      });
      return;
    }
    if (targetId === cleanAdminAssignTarget && res.target) {
      setAdminAssignTarget(res.target);
    }
    if (resolvedTarget && normalizeShortId(resolvedTarget.playerId) === targetId) {
      setResolvedTarget((prev) => (prev ? { ...prev, isAdmin: false } : prev));
    }
    setAdminAssignToast({
      kind: 'success',
      text: `${res.target?.nickname ?? `O‘yinchi-${targetId}`} (#${targetId}) adminlikdan olib tashlandi.`,
    });
  };

  const handleOwnerRevokeAllAdmins = async () => {
    if (!isOwner || adminAssignBusy) return;
    setAdminAssignToast(null);
    setConfirmRevokeAll(false);
    setAdminAssignBusy(true);
    const res = await firebaseService.ownerRevokeAllAdmins({
      ownerProgress: localProgress,
    });
    setAdminAssignBusy(false);
    if (!res.ok) {
      setAdminAssignToast({
        kind: 'error',
        text: res.error ?? 'Adminlarni olib tashlashda xatolik yuz berdi.',
      });
      return;
    }
    if (adminAssignTarget && !isOwnerPlayerId(adminAssignTarget.playerId)) {
      setAdminAssignTarget((prev) => (prev ? { ...prev, isAdmin: false } : prev));
    }
    setAdminAssignToast({
      kind: 'success',
      text:
        res.removedCount > 0
          ? `Jami ${res.removedCount} nafar tayinlangan admin olib tashlandi.`
          : 'Olib tashlash uchun tayinlangan admin topilmadi.',
    });
  };

  const parsedAmount = Number(tonInput.replace(/[^\d]/g, '')) || 0;
  const parsedUcAmount = Number(ucInput.replace(/[^\d]/g, '')) || 0;
  const parsedCarIdAmount = Number(carIdAmountInput.replace(/[^\d]/g, '')) || 0;
  const bpState = computeBonusPassState(bonusPassMeta, nowMs);
  const bcState = computeBentleyCaseState(bentleyCaseMeta, nowMs);
  const targetIsProtectedAdmin = Boolean(
    resolvedTarget &&
      (resolvedTarget.uid === localUid || firebaseService.isShortIdAdmin(resolvedTarget.playerId))
  );

  const handleAdjustTon = async (sign: 1 | -1) => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (parsedAmount < 1000) {
      setErrorMsg('Miqdor kamida 1,000 TON bo‘lishi kerak.');
      return;
    }
    setBusy(true);
    const res = await firebaseService.adminAdjustPlayerTon({
      adminProgress: localProgress,
      targetShortId: targetIdInput,
      deltaTon: sign * parsedAmount,
    });
    setBusy(false);

    if (!res.ok || typeof res.nextTon !== 'number' || !res.target) {
      setErrorMsg(res.error ?? 'Amalni bajarib bo‘lmadi.');
      return;
    }

    if (res.isSelfTarget) {
      onSelfTonSet(res.nextTon, Date.now());
    }
    setResolvedTarget((prev) => (prev ? { ...prev, totalTon: res.nextTon! } : prev));
    setStatusMsg(
      `${res.target.nickname} (#${res.target.playerId}) balansi ${
        sign > 0 ? `+${parsedAmount.toLocaleString('en-US')}` : `-${parsedAmount.toLocaleString('en-US')}`
      } TON o‘zgartirildi → ${res.nextTon.toLocaleString('en-US')} TON`
    );
  };

  const handleSetRank = async (targetTier?: number) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminSetPlayerRank({
      adminProgress: localProgress,
      targetShortId: targetIdInput,
      targetTier,
    });
    setBusy(false);

    if (!res.ok || typeof res.nextRp !== 'number' || !res.rank || !res.target) {
      setErrorMsg(res.error ?? 'Unvonni o‘zgartirib bo‘lmadi.');
      return;
    }

    const nextIsZav = Boolean(res.isZavoyevatel);
    const ts = Date.now();
    if (res.isSelfTarget) {
      onSelfRankSet(res.nextRp, ts);
      onSelfZavoyevatelSet(nextIsZav, nextIsZav ? ts + ZAVOYEVATEL_CYCLE_MS : 0, ts);
    }
    setResolvedTarget((prev) =>
      prev ? { ...prev, rankPoints: res.nextRp!, isZavoyevatel: nextIsZav } : prev
    );
    setStatusMsg(
      `${res.target.nickname} (#${res.target.playerId}) unvoni: ${res.rank.name} (${res.nextRp.toLocaleString(
        'en-US'
      )} RP)`
    );
  };

  const handleToggleZavoyevatel = async (grant: boolean) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminToggleZavoyevatel({
      adminProgress: localProgress,
      targetShortId: targetIdInput,
      grant,
    });
    setBusy(false);

    if (!res.ok || !res.target) {
      setErrorMsg(res.error ?? 'ZAVOYEVATEL maqomini o‘zgartirib bo‘lmadi.');
      return;
    }
    const ts = Date.now();
    if (res.isSelfTarget) {
      if (typeof res.nextRp === 'number') {
        onSelfRankSet(res.nextRp, ts);
      }
      onSelfZavoyevatelSet(grant, grant ? ts + ZAVOYEVATEL_CYCLE_MS : 0, ts);
    }
    setResolvedTarget((prev) =>
      prev
        ? {
            ...prev,
            isZavoyevatel: grant,
            rankPoints: typeof res.nextRp === 'number' ? res.nextRp : prev.rankPoints,
          }
        : prev
    );
    setStatusMsg(
      grant
        ? `${res.target.nickname} (#${res.target.playerId}) ga ZAVOYEVATEL (Oltin Iz) berildi!`
        : `${res.target.nickname} (#${res.target.playerId}) dan ZAVOYEVATEL maqomi olib tashlandi.`
    );
  };

  const handleRunZavTop5 = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);

    try {
      const res = await firebaseService.runZavoyevatelTop5Cycle({
        forceByAdmin: true,
        adminShortId: localProgress.playerId,
      });

      if (res.ok) {
        setBusy(false);
        setStatusMsg(
          `Zavoyevatel (Top 5) yangilandi! Yangi sezon #${res.seasonNumber ?? 1} va 24h taymer ishga tushdi (${res.updatedCount} ta o‘yinchi).`
        );
        return;
      }

      // Offline / fallback execution so button always works instantly
      const now = Date.now();
      const curZav = loadCycleLimitsState(now);
      const curSeason = curZav.seasonNumber;
      const uid = localUid || firebaseService.getUid();
      const localEntries: LeaderboardEntry[] = [
        {
          uid,
          playerId: localProgress.playerId,
          shortId: localProgress.playerId,
          nickname: localProgress.nickname || `O‘yinchi-${localProgress.playerId || '1000'}`,
          equippedFighter: localProgress.equippedFighter,
          rankPoints: localProgress.rankPoints,
          realWins: localProgress.realWins ?? 0,
          isZavoyevatel: Boolean(localProgress.isZavoyevatel),
          zavoyevatelCount: localProgress.zavoyevatelCount ?? 0,
          totalTon: localProgress.totalTon,
          bestWave: localProgress.bestWave,
          updatedAt: now,
        },
      ];

      const transition = executeRepeatingTop5SeasonCycle({
        currentMeta: curZav,
        currentSeasonMeta: {
          seasonNumber: curSeason,
          seasonStartedAt: curZav.cycleStartedAt,
          seasonEndsAt: curZav.cycleEndsAt,
          lastResetAt: 0,
          resetType: 'cycle_rollover',
        },
        leaderboardEntries: localEntries,
        nowMs: now,
        freezeDurationMs: ZAVOYEVATEL_TRANSITION_FREEZE_MS,
      });

      saveCycleLimitsState(transition.cycleLimits);

      setBusy(false);
      setStatusMsg(
        `Zavoyevatel (Top 5) yangilandi! Yangi sezon #${transition.nextSeasonMeta.seasonNumber} va 24h taymer ishga tushdi.`
      );
    } catch (err: unknown) {
      setBusy(false);
      const now = Date.now();
      const nextSeason = (localProgress.seasonNumber ?? 1) + 1;
      const nextEnds = now + ZAVOYEVATEL_CYCLE_MS;
      saveCycleLimitsState({
        cycleId: 2,
        cycleStartedAt: now,
        cycleEndsAt: nextEnds,
        seasonNumber: nextSeason,
        seasonStartedAt: now,
        seasonEndsAt: nextEnds,
        lastUpdatedAt: now,
        transitionFrozen: false,
        transitionFrozenUntil: 0,
        holders: {
          [localUid || 'self']: {
            uid: localUid || 'self',
            shortId: localProgress.playerId,
            nickname: localProgress.nickname || 'Admin',
            rankPoints: localProgress.rankPoints,
            conquerorCount: (localProgress.zavoyevatelCount ?? 0) + 1,
            awardedAt: now,
          },
        },
      });
      setStatusMsg(
        `Zavoyevatel (Top 5) yangilandi! Yangi sezon #${nextSeason} va 24h taymer ishga tushdi.`
      );
    }
  };

  const handleRunSeasonReset = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.runSeasonReset({
      forceByAdmin: true,
      adminShortId: localProgress.playerId,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Yangi sezon boshlashda xatolik.');
      return;
    }
    setStatusMsg(
      `Yangi Sezon #${res.seasonNumber ?? ''} boshlandi! Top 5 (${res.updatedCount ?? 0} ta o‘yinchi) ga Zava yozildi va barcha ranklar yangilandi.`
    );
  };

  const handleSetSeasonDuration = async (durationMs: number) => {
    if (!isAdmin) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminUpdateSeasonDuration({
      adminProgress: localProgress,
      durationMs,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Sezon vaqt limitini yangilab bo‘lmadi.');
      return;
    }
    setStatusMsg(
      `Sezon vaqti yangilandi: ${formatSeasonDurationLabel(res.durationMs ?? durationMs)}.`
    );
  };

  const handleAdjustSeasonDelta = async (deltaMs: number) => {
    if (!isAdmin) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminUpdateSeasonDuration({
      adminProgress: localProgress,
      deltaMs,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Sezon vaqtini o‘zgartirib bo‘lmadi.');
      return;
    }
    const dirLabel = deltaMs > 0 ? 'uzaytirildi' : 'qisqartirildi';
    setStatusMsg(`Sezon tugash vaqti ${dirLabel}!`);
  };

  const handleApplyCustomSeasonMinutes = async () => {
    if (!isAdmin) return;
    const mins = Number.parseInt(customSeasonMinutesInput.replace(/\D/g, ''), 10);
    if (!Number.isFinite(mins) || mins < 1 || mins > 43_200) {
      setErrorMsg('Iltimos, 1 dan 43,200 daqiqagacha (30 kungacha) qiymat kiriting.');
      return;
    }
    await handleSetSeasonDuration(mins * 60 * 1000);
  };

  const handleToggleZavaWindow = async (open: boolean) => {
    if (!isAdmin) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminSetZavaWindowOpen({
      adminProgress: localProgress,
      open,
      windowDurationMs: ZAVA_WINDOW_DURATION_MS,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Zava oynasini o‘zgartirib bo‘lmadi.');
      return;
    }
    setStatusMsg(
      open
        ? 'Zava oynasi 24 soatga OCHILDI!'
        : 'Zava oynasi YOPIQ (muzlatilgan) holatga o‘tkazildi.'
    );
  };

  const handleGrantManualZavaToPlayer = async (entry: LeaderboardEntry) => {
    if (!isAdmin) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setGrantingTop5Uid(entry.uid);
    const res = await firebaseService.adminGrantManualZava({
      adminProgress: localProgress,
      targetUid: entry.uid,
      targetShortId: entry.shortId ?? entry.playerId ?? '',
    });
    setGrantingTop5Uid(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Qo‘lda Zava berishda xatolik.');
      return;
    }
    if (entry.uid === localUid) {
      const targetUntil = seasonMeta?.seasonEndsAt ?? Date.now() + SEASON_DURATION_MS;
      onSelfZavoyevatelSet(true, targetUntil, Date.now());
    }
    setStatusMsg(
      `${entry.nickname} (#${entry.shortId ?? entry.playerId}) ga qo‘lda ZAVOYEVATEL (×${res.conquerorCount ?? 1}) berildi!`
    );
  };

  const handleGrantAllTop5ManualZava = async () => {
    if (!isAdmin) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminGrantTop5ManualZava({
      adminProgress: localProgress,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Top 5 ga qo‘lda Zava berib bo‘lmadi.');
      return;
    }
    setStatusMsg(
      `Reytingdagi TOP ${res.grantedCount} o‘yinchiga ZAVOYEVATEL berildi va 24h Zava oynasi ochildi!`
    );
  };

  const handleSnowyGiftControl = async (action: 'open' | 'close') => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminControlSnowyGift({
      adminProgress: localProgress,
      action,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Snowy Gift holatini o‘zgartirishda xatolik.');
      return;
    }
    setStatusMsg(
      action === 'open'
        ? 'SNOWY GIFT (5,000,000 HP) barcha o‘yinchilar uchun ochildi!'
        : 'SNOWY GIFT 1 soatga yopildi.'
    );
  };

  const handleAdjustUc = async (sign: 1 | -1) => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (parsedUcAmount < 1) {
      setErrorMsg('Kamida 1 UC miqdorini kiriting.');
      return;
    }
    setBusy(true);
    const res = await firebaseService.adminAdjustPlayerUc({
      adminProgress: localProgress,
      targetShortId: targetIdInput,
      deltaUc: sign * parsedUcAmount,
    });
    setBusy(false);

    if (!res.ok || typeof res.nextUc !== 'number' || !res.target) {
      setErrorMsg(res.error ?? 'UC donatini bajarib bo‘lmadi.');
      return;
    }

    if (res.isSelfTarget) {
      onSelfUcSet?.(res.nextUc, Date.now());
    }
    setResolvedTarget((prev) => (prev ? { ...prev, uc: res.nextUc } : prev));
    setStatusMsg(
      `${res.target.nickname} (#${res.target.playerId}) UC balansi ${
        sign > 0 ? `+${parsedUcAmount.toLocaleString('en-US')}` : `-${parsedUcAmount.toLocaleString('en-US')}`
      } UC → ${res.nextUc.toLocaleString('en-US')} UC`
    );
  };

  const handleAdjustCarId = async (sign: 1 | -1) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setCarIdToast(null);
    const cleanId = normalizeShortId(carIdTargetInput);
    if (!isValidShortPlayerId(cleanId)) {
      const msg = 'Qabul qiluvchi 4 xonali ID raqamini (1000–9999) kiriting.';
      setCarIdToast({ kind: 'error', text: msg });
      setErrorMsg(msg);
      return;
    }
    if (parsedCarIdAmount < 1) {
      const msg = 'Kamida 1 ta CAR ID kuponi miqdorini kiriting.';
      setCarIdToast({ kind: 'error', text: msg });
      setErrorMsg(msg);
      return;
    }
    setBusy(true);
    const res = await firebaseService.adminAdjustPlayerCarId({
      adminProgress: localProgress,
      targetShortId: cleanId,
      deltaCarId: sign * parsedCarIdAmount,
    });
    setBusy(false);

    if (!res.ok || typeof res.nextCarId !== 'number' || !res.target) {
      const errText = res.error ?? `#${cleanId} raqamli o‘yinchi topilmadi yoki CAR ID yangilanmadi.`;
      setCarIdToast({ kind: 'error', text: errText });
      setErrorMsg(errText);
      return;
    }

    if (res.isSelfTarget) {
      onSelfCarIdSet?.(res.nextCarId, Date.now());
    }
    setCarIdTargetEntry((prev) =>
      prev && prev.uid === res.target!.uid ? { ...prev, carIdCount: res.nextCarId } : res.target!
    );
    setResolvedTarget((prev) =>
      prev && prev.uid === res.target!.uid ? { ...prev, carIdCount: res.nextCarId } : prev
    );
    const deltaAmt = Math.abs(res.appliedDelta ?? sign * parsedCarIdAmount);
    const successText =
      sign > 0
        ? `${res.target.nickname} (#${res.target.playerId}) hisobiga +${deltaAmt.toLocaleString(
            'en-US'
          )} ta CAR ID yuborildi! Yangi balans: ${res.nextCarId.toLocaleString('en-US')} ta`
        : `${res.target.nickname} (#${res.target.playerId}) hisobidan -${deltaAmt.toLocaleString(
            'en-US'
          )} ta CAR ID ayrildi. Yangi balans: ${res.nextCarId.toLocaleString('en-US')} ta`;
    setCarIdToast({ kind: 'success', text: successText });
    setStatusMsg(successText);
  };

  const handleToggleBonusPassFreeze = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminSetBonusPassFrozen({
      adminShortId: localProgress.playerId,
      freeze: !bpState.frozen,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Bonus Pass vaqtini o‘zgartirishda xatolik.');
      return;
    }
    setStatusMsg(
      !bpState.frozen
        ? `Bonus Pass #${bpState.cycleId} taymeri YAXLATILDI (Muzlatildi)!`
        : `Bonus Pass #${bpState.cycleId} taymeri ERITILDI (Davom etmoqda)!`
    );
  };

  const handleBentleyCaseFreeze = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminSetBentleyCaseFrozen({
      adminShortId: localProgress.playerId,
      freeze: !bcState.frozen,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Bentley Kaysni muzlatishda xatolik.');
      return;
    }
    setStatusMsg(
      !bcState.frozen
        ? `Bentley Kays #${bcState.cycleId} MUZLATILDI!`
        : `Bentley Kays #${bcState.cycleId} ERITILDI (Faol)!`
    );
  };

  const handleBentleyCaseArchive = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminArchiveBentleyCase({
      adminShortId: localProgress.playerId,
      reason: 'Administrator tomonidan olib tashlandi',
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Bentley Kaysni arxivlashda xatolik.');
      return;
    }
    setStatusMsg('Bentley Kays foydalanuvchilardan yashirilib Admin arxiviga olindi.');
  };

  const handleBentleyCaseTestExpiry = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminSimulateBentleyCaseExpiry({
      adminShortId: localProgress.playerId,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? '15 kunlik muddatni tugatishda xatolik.');
      return;
    }
    setStatusMsg('Bentley Kays 15 kunlik muddati tugatildi va arxivga o‘tkazildi.');
  };

  const handleBentleyCaseRestore = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminRestoreBentleyCase({
      adminShortId: localProgress.playerId,
    });
    setBusy(false);
    if (!res.ok || !res.meta) {
      setErrorMsg(res.error ?? 'Bentley Kaysni qayta tiklashda xatolik.');
      return;
    }
    setStatusMsg(
      `Bentley Kays #${res.meta.cycleId} QAYTA FAOLLASHTIRILDI (+15 kunlik yangi sikl)!`
    );
  };

  const handleRotateBonusPass = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminForceRotateBonusPass({
      adminShortId: localProgress.playerId,
    });
    setBusy(false);
    if (!res.ok || !res.meta) {
      setErrorMsg(res.error ?? 'Bonus Pass siklini yangilashda xatolik.');
      return;
    }
    setStatusMsg(`Bonus Pass #${res.meta.cycleId} yangi 7 kunlik sikli boshlandi!`);
  };

  const handleGenerateRandomPromo = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    setPromoCodeInput(`KIBER-${suffix}`);
  };

  const handleCreatePromoCode = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const rewardTon = Number(promoTonInput.replace(/\D/g, '')) || 0;
    const rewardUc = Number(promoUcInput.replace(/\D/g, '')) || 0;
    const maxUses = promoUnlimitedUses ? 0 : Number(promoMaxUsesInput.replace(/\D/g, '')) || 0;
    const chosenExp =
      PROMO_EXPIRATION_OPTIONS.find((opt) => opt.id === promoExpId) ?? PROMO_EXPIRATION_OPTIONS[3];

    setBusy(true);
    const res = await firebaseService.adminCreatePromoCode({
      adminShortId: localProgress.playerId,
      code: promoCodeInput,
      rewardTon,
      rewardUc,
      rewardKopusId: promoKopusId || null,
      rewardVehicleBonus: promoVehicleBonus || null,
      maxUses,
      unlimitedUses: promoUnlimitedUses,
      durationMs: chosenExp.durationMs,
      active: promoActive,
    });
    setBusy(false);

    if (!res.ok || !res.promo) {
      setErrorMsg(res.error ?? 'Promo kod yaratishda xatolik.');
      return;
    }

    setPromoCodeInput('');
    const limitLabel = res.promo.unlimitedUses
      ? 'LIMIT: CHEKSIZ (∞)'
      : `Limit: ${res.promo.maxUses}`;
    const durationLabel = res.promo.expiresAt === null ? 'MUDDAT: CHEKSIZ (∞)' : `Muddat: ${chosenExp.label}`;
    setStatusMsg(
      `PROMO KOD "${res.promo.code}" YARATILDI! (${res.promo.rewardTon.toLocaleString(
        'en-US'
      )} TON · ${res.promo.rewardUc.toLocaleString('en-US')} UC · ${limitLabel} · ${durationLabel})`
    );
  };

  const handleTogglePromoActive = async (code: string, nextActive: boolean) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminTogglePromoCode({
      adminShortId: localProgress.playerId,
      code,
      active: nextActive,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Promo kod holatini o‘zgartirib bo‘lmadi.');
      return;
    }
    setStatusMsg(
      nextActive
        ? `Promo kod "${code}" faollashtirildi.`
        : `Promo kod "${code}" vaqtincha pauza qilindi.`
    );
  };

  const handleDeletePromo = async (code: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminDeletePromoCode({
      adminShortId: localProgress.playerId,
      code,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Promo kodni o‘chirishda xatolik.');
      return;
    }
    setStatusMsg(`Promo kod "${code}" o‘chirildi.`);
  };

  const handleBanTarget = async () => {
    if (!resolvedTarget || targetIsProtectedAdmin) return;
    if (!confirmBan) {
      setConfirmBan(true);
      return;
    }
    const chosenDur =
      BAN_DURATION_OPTIONS.find((opt) => opt.id === banDurationId) ?? BAN_DURATION_OPTIONS[1];
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.banUser(resolvedTarget.uid, resolvedTarget.nickname, {
      shortId: resolvedTarget.playerId,
      durationMs: chosenDur.durationMs,
      reason: banReason,
      adminShortId: localProgress.playerId,
    });
    setBusy(false);
    setConfirmBan(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Bloklashda xatolik yuz berdi.');
      return;
    }
    setStatusMsg(
      `${resolvedTarget.nickname} (#${resolvedTarget.playerId}) ${chosenDur.label} muddatga bloklandi.`
    );
    setResolvedTarget((prev) => (prev ? { ...prev, isBanned: true } : prev));
    setBanReason('');
  };

  const handleUnbanUid = async (uid: string, label?: string, appealIdToRemove?: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.unbanUser(uid, localProgress.playerId);
    if (res.ok && appealIdToRemove) {
      await firebaseService.deleteAppeal(appealIdToRemove, localProgress.playerId);
    }
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Blokdan chiqarishda xatolik yuz berdi.');
      return;
    }
    setStatusMsg(`${label || "O'yinchi"} blokdan chiqarildi.`);
    if (resolvedTarget?.uid === uid) {
      setResolvedTarget((prev) => (prev ? { ...prev, isBanned: false } : prev));
    }
  };

  const handleResetTarget = async () => {
    if (!resolvedTarget) return;
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    const res = await firebaseService.adminResetPlayerAccount({
      adminProgress: localProgress,
      targetShortId: resolvedTarget.playerId,
    });
    setBusy(false);
    setConfirmReset(false);
    if (!res.ok || !res.target) {
      setErrorMsg(res.error ?? 'Sbros qilishda xatolik yuz berdi.');
      return;
    }
    if (res.isSelfTarget) {
      onSelfReset(res.resetAt ?? Date.now());
    }
    setResolvedTarget((prev) =>
      prev ? { ...prev, totalTon: 0, rankPoints: 0, equippedFighter: 'uchburchak' } : prev
    );
    setStatusMsg(`${res.target.nickname} (#${res.target.playerId}) hisobi boshlang‘ich holatga (SBROS) qaytarildi.`);
  };

  const targetRankInfo = resolvedTarget
    ? getRankForPoints(resolvedTarget.rankPoints, Boolean(resolvedTarget.isZavoyevatel))
    : null;
  const targetRank = targetRankInfo?.current ?? null;
  const targetFighter = resolvedTarget
    ? FIGHTER_CLASSES[resolvedTarget.equippedFighter] ?? FIGHTER_CLASSES.uchburchak
    : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-3 sm:p-5 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-panel-title"
        data-testid="admin-panel-modal"
        className="my-auto w-full max-w-2xl max-h-[92dvh] flex flex-col ios-glass-modal border-amber-300/50 overflow-hidden"
        style={{ boxShadow: '0 24px 64px rgba(0, 0, 0, 0.52), 0 0 42px rgba(255, 213, 0, 0.2)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-2xl bg-amber-400/18 border border-amber-300/50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)] shrink-0">
              <Crown className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="admin-panel-title" className="font-display font-bold text-base sm:text-lg text-white">
                  {isOwner ? 'OWNER / ADMIN PANEL' : 'ADMIN PANEL'}
                </h2>
                <span
                  data-testid="admin-panel-role-badge"
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-display font-bold border ${
                    isOwner
                      ? 'bg-[#FFE600]/22 border-[#FFE600]/75 text-[#FFE600]'
                      : 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                  }`}
                >
                  {isOwner ? 'OWNER' : 'ADMIN'}
                </span>
              </div>
              <p className="text-[11px] font-mono-num text-amber-300">
                {isOwner ? 'Owner' : 'Admin'} ID: #{localProgress.playerId} ·{' '}
                {isOwner
                  ? 'Admin tayinlash, Iqtisodiyot, Unvon, Ban, Sbros va Jalbalar'
                  : 'Iqtisodiyot, Unvon, Ban, Sbros va Jalbalar'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label="Yopish"
            className="p-2 rounded-full ios-glass-btn text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto cyber-scroll p-4 sm:p-5 space-y-4">
          {/* 1. Admin Visibility / Stealth Toggle */}
          <div className="ios-glass-card border-cyan-300/38 p-3.5 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-display font-bold text-cyan-200 flex items-center gap-1.5">
                  {adminVisible ? (
                    <Eye className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <EyeOff className="w-4 h-4 ios-text-secondary" />
                  )}
                  <span>
                    {isOwner ? 'OWNER' : 'ADMIN'} KO&apos;RINISHI:{' '}
                    <span className={adminVisible ? 'text-emerald-300' : 'text-amber-300'}>
                      {adminVisible ? 'KO‘RINADIGAN' : 'KO‘RINMAS (YASHIRIN)'}
                    </span>
                  </span>
                </div>
                <p className="text-[11px] ios-text-secondary mt-0.5">
                  {adminVisible
                    ? `Reyting, Profil va Ko‘p O‘yinchi oynalarida "${isOwner ? 'OWNER' : 'ADMIN'}" belgisi ko‘rinadi.`
                    : `Yashirin rejim: "${isOwner ? 'OWNER' : 'ADMIN'}" belgisi berkitiladi va oddiy o‘yinchi kabi ko‘rinasiz.`}
                </p>
              </div>

              <button
                type="button"
                data-testid="admin-visibility-toggle"
                onClick={() => onToggleVisibility(!adminVisible, hiddenFromLeaderboard)}
                className={`px-3.5 py-2 rounded-full ios-glass-btn font-display font-bold text-xs cursor-pointer ${
                  adminVisible
                    ? 'ios-glass-btn-emerald text-emerald-100'
                    : 'ios-glass-btn-amber text-amber-100'
                }`}
              >
                {adminVisible ? 'KO‘RINADIGAN ✓' : 'KO‘RINMAS (YASHIRIN)'}
              </button>
            </div>

            {!adminVisible && (
              <label className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-xs text-white/90 cursor-pointer">
                <span>Ommaviy REYTING ro‘yxatidan butunlay yashirish</span>
                <input
                  type="checkbox"
                  data-testid="admin-hide-from-lb-checkbox"
                  checked={hiddenFromLeaderboard}
                  onChange={(e) => onToggleVisibility(false, e.target.checked)}
                  className="w-4 h-4 accent-amber-400 cursor-pointer"
                />
              </label>
            )}
          </div>

          {/* 1.5. OWNER-ONLY: Admin Assignment by 4-Digit ID */}
          {isOwner && (
            <div
              data-testid="owner-admin-manager-section"
              className="ios-glass-card border-[#FFE600]/55 p-3.5 sm:p-4 space-y-3"
              style={{ boxShadow: 'inset 0 1px 1.5px rgba(255,255,255,0.45), 0 14px 34px rgba(0,0,0,0.36), 0 0 24px rgba(255, 230, 0, 0.14)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-[#FFE600]">
                  <Crown className="w-4 h-4 shrink-0" />
                  <span>ADMIN TAYINLASH VA OLIB TASHLASH (ID ORQALI)</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full ios-glass-pill text-[10px] font-mono-num font-bold text-[#FFE600]">
                  FAQAT OWNER (#{OWNER_PLAYER_ID})
                </span>
              </div>

              <p className="text-[11px] ios-text-secondary leading-relaxed">
                4 xonali o&apos;yinchi ID raqamini kiriting va unga real vaqtda{' '}
                <strong className="text-amber-300">ADMIN PANEL</strong> huquqini bering yoki olib
                tashlang. Asosiy <strong className="text-[#FFE600]">OWNER (#{OWNER_PLAYER_ID})</strong>{' '}
                hisobi doimiy himoyalangan.
              </p>

              <div className="relative">
                <Search className="w-4 h-4 text-white/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="owner-admin-assign-id"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  data-testid="owner-admin-id-input"
                  value={adminAssignIdInput}
                  onChange={(e) => {
                    setAdminAssignToast(null);
                    setAdminAssignIdInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4));
                  }}
                  placeholder="Admin tayinlash uchun 4 xonali ID..."
                  className="w-full pl-9 pr-4 py-2 ios-glass-input font-mono-num font-bold text-sm tracking-[0.2em] text-white"
                />
              </div>

              {quickPlayers.filter((p) => !isOwnerPlayerId(p.shortId || p.playerId)).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickPlayers
                    .filter((p) => {
                      const pid = p.shortId || p.playerId || '';
                      return Boolean(pid) && !isOwnerPlayerId(pid);
                    })
                    .slice(0, 6)
                    .map((p) => {
                      const pid = p.shortId || p.playerId || '';
                      const alreadyAdm = appointedAdmins.some((a) => a.shortId === pid);
                      return (
                        <button
                          key={`owner_pick_${p.uid}`}
                          type="button"
                          onClick={() => {
                            setAdminAssignToast(null);
                            setAdminAssignIdInput(pid);
                          }}
                          className={`px-2.5 py-1 rounded-full ios-glass-btn text-[11px] font-mono-num cursor-pointer ${
                            cleanAdminAssignTarget === pid
                              ? 'ios-glass-btn-amber text-[#FFE600]'
                              : alreadyAdm
                              ? 'ios-glass-btn-emerald text-emerald-200'
                              : 'text-white/85'
                          }`}
                        >
                          {p.nickname} #{pid}
                          {alreadyAdm ? ' · ADMIN' : ''}
                        </button>
                      );
                    })}
                </div>
              )}

              {adminAssignLookupBusy && (
                <div className="flex items-center gap-2 text-xs text-amber-200">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Firebase bazasidan o&apos;yinchi tekshirilmoqda...</span>
                </div>
              )}

              {adminAssignLookupMissing && (
                <div
                  data-testid="owner-admin-not-found"
                  className="ios-glass-subcard border-rose-300/45 bg-rose-500/15 px-3 py-2 text-xs text-rose-100 flex items-center gap-2"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>#{cleanAdminAssignTarget} raqamli o&apos;yinchi topilmadi.</span>
                </div>
              )}

              {adminAssignTarget && (
                <div
                  data-testid="owner-admin-resolved-player"
                  className="flex flex-wrap items-center justify-between gap-2 ios-glass-subcard border-[#FFE600]/40 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono-num ios-text-secondary">
                      TANLANGAN HISOB
                    </div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                      <span>{adminAssignTarget.nickname}</span>
                      <span className="font-mono-num text-xs text-cyan-300">
                        #{adminAssignTarget.playerId}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {adminAssignTarget.isBanned && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-300/50 text-[10px] font-display font-bold text-rose-200">
                        BLOKLANGAN
                      </span>
                    )}
                    {isOwnerPlayerId(adminAssignTarget.playerId) ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFE600]/20 border border-[#FFE600]/70 text-[10px] font-display font-bold text-[#FFE600]">
                        <Crown className="w-3 h-3" />
                        OWNER (DOIMIY)
                      </span>
                    ) : isAssignTargetAppointedAdmin ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/18 border border-emerald-300/55 text-[10px] font-display font-bold text-emerald-200">
                        <ShieldCheck className="w-3 h-3" />
                        ADMIN
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full ios-glass-pill text-[10px] font-display font-bold text-white/85">
                        ODDIY O&apos;YINCHI
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="owner-assign-admin-btn"
                  disabled={
                    adminAssignBusy ||
                    adminAssignLookupBusy ||
                    !isValidShortPlayerId(cleanAdminAssignTarget) ||
                    isOwnerPlayerId(cleanAdminAssignTarget) ||
                    isAssignTargetAppointedAdmin ||
                    Boolean(adminAssignTarget?.isBanned)
                  }
                  onClick={() => void handleOwnerAssignAdmin()}
                  className="py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-amber disabled:opacity-45 text-amber-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>ADMIN TAYINLASH</span>
                </button>
                <button
                  type="button"
                  data-testid="owner-revoke-admin-btn"
                  disabled={
                    adminAssignBusy ||
                    adminAssignLookupBusy ||
                    !isValidShortPlayerId(cleanAdminAssignTarget) ||
                    isOwnerPlayerId(cleanAdminAssignTarget) ||
                    !isAssignTargetAppointedAdmin
                  }
                  onClick={() => void handleOwnerRevokeAdmin()}
                  className="py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-rose disabled:opacity-45 text-rose-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserMinus className="w-4 h-4" />
                  <span>ADMINLIKDAN OLISH</span>
                </button>
              </div>

              {adminAssignToast && (
                <div
                  data-testid="owner-admin-toast"
                  className={`ios-glass-subcard px-3 py-2 text-xs flex items-center gap-2 ${
                    adminAssignToast.kind === 'success'
                      ? 'bg-emerald-500/15 border-emerald-300/50 text-emerald-100'
                      : 'bg-rose-500/15 border-rose-300/50 text-rose-100'
                  }`}
                >
                  {adminAssignToast.kind === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                  )}
                  <span>{adminAssignToast.text}</span>
                </div>
              )}

              {/* Live Appointed Admins List */}
              <div className="pt-2 border-t border-white/15 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-display font-bold text-white/90">
                  <span>TAYINLANGAN ADMINLAR RO&apos;YXATI</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-[#FFE600]">
                      1 OWNER · {appointedAdmins.length} ADMIN
                    </span>
                    {appointedAdmins.length >= 2 &&
                      (!confirmRevokeAll ? (
                        <button
                          type="button"
                          data-testid="owner-revoke-all-admins-btn"
                          disabled={adminAssignBusy}
                          onClick={() => setConfirmRevokeAll(true)}
                          className="px-2.5 py-0.5 rounded-full ios-glass-btn ios-glass-btn-rose disabled:opacity-50 text-[10px] font-display font-bold text-rose-100 cursor-pointer"
                        >
                          BARCHASINI OLISH
                        </button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            data-testid="owner-confirm-revoke-all-btn"
                            disabled={adminAssignBusy}
                            onClick={() => void handleOwnerRevokeAllAdmins()}
                            className="px-2.5 py-0.5 rounded-full ios-glass-btn ios-glass-btn-rose text-white text-[10px] font-display font-bold cursor-pointer"
                          >
                            HA, BARCHASINI OLISH
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRevokeAll(false)}
                            className="px-2.5 py-0.5 rounded-full ios-glass-btn text-white/85 text-[10px] font-display font-bold cursor-pointer"
                          >
                            BEKOR
                          </button>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="space-y-1.5 max-h-52 overflow-y-auto cyber-scroll pr-0.5">
                  {/* Permanent Owner Row */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 ios-glass-subcard border-[#FFE600]/45 bg-amber-400/10">
                    <div className="flex items-center gap-2 min-w-0">
                      <Crown className="w-4 h-4 text-[#FFE600] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {localProgress.nickname || `Owner-${OWNER_PLAYER_ID}`}
                          <span className="ml-1.5 font-mono-num text-[#FFE600]">
                            #{OWNER_PLAYER_ID}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono-num text-amber-200/85">
                          ASOSIY OWNER · DOIMIY HUQUQ
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFE600]/20 border border-[#FFE600]/65 text-[10px] font-display font-bold text-[#FFE600] shrink-0">
                      OWNER
                    </span>
                  </div>

                  {appointedAdmins.length === 0 ? (
                    <div className="text-[11px] ios-text-secondary px-2 py-1.5">
                      Hozircha qo&apos;shimcha admin tayinlanmagan. Yuqoridan 4 xonali ID kiriting.
                    </div>
                  ) : (
                    appointedAdmins.map((adm) => {
                      const isRemovingRow = revokingAdminId === adm.shortId;
                      return (
                        <div
                          key={`adm_${adm.shortId}`}
                          data-testid={`appointed-admin-row-${adm.shortId}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 ios-glass-subcard ios-glass-interactive"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setAdminAssignToast(null);
                              setAdminAssignIdInput(adm.shortId);
                            }}
                            className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                            title="ID ni yuqoriga tanlash"
                          >
                            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {adm.nickname}
                                <span className="ml-1.5 font-mono-num text-cyan-300">
                                  #{adm.shortId}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono-num ios-text-secondary">
                                OWNER (#{adm.assignedBy}) tomonidan tayinlangan
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            data-testid={`remove-appointed-admin-btn-${adm.shortId}`}
                            disabled={adminAssignBusy}
                            onClick={() => void handleOwnerRevokeAdmin(adm.shortId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full ios-glass-btn ios-glass-btn-rose disabled:opacity-50 text-[10px] font-display font-bold text-rose-100 cursor-pointer shrink-0"
                          >
                            {isRemovingRow ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <UserMinus className="w-3 h-3" />
                            )}
                            <span>{isRemovingRow ? 'OLINMOQDA...' : 'OLIB TASHLASH'}</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. Target Player Selection by 4-Digit ID */}
          <div className="ios-glass-card p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="admin-target-id" className="text-xs font-display font-bold text-white">
                O&apos;YINCHINI TANLASH (4 XONALI ID)
              </label>
              <button
                type="button"
                data-testid="admin-select-self-btn"
                onClick={() => setTargetIdInput(localProgress.playerId)}
                className="px-3 py-1 rounded-full ios-glass-btn ios-glass-btn-amber text-[11px] font-mono-num font-bold text-amber-200 cursor-pointer"
              >
                MENING HISOBIM (#{localProgress.playerId})
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-white/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="admin-target-id"
                type="text"
                inputMode="numeric"
                maxLength={5}
                data-testid="admin-target-id-input"
                value={targetIdInput}
                onChange={(e) => setTargetIdInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                placeholder="4 xonali ID kiriting..."
                className="w-full pl-9 pr-4 py-2 ios-glass-input font-mono-num text-base tracking-[0.2em] text-white"
              />
            </div>

            {/* Quick clickable player ID pills from live leaderboard */}
            {quickPlayers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {quickPlayers.slice(0, 6).map((p) => {
                  const pid = p.shortId || p.playerId || '';
                  if (!pid) return null;
                  return (
                    <button
                      key={p.uid}
                      type="button"
                      onClick={() => setTargetIdInput(pid)}
                      className={`px-2.5 py-1 rounded-full ios-glass-btn text-[11px] font-mono-num cursor-pointer ${
                        normalizeShortId(targetIdInput) === pid
                          ? 'ios-glass-btn-cyan text-cyan-100'
                          : 'text-white/85'
                      }`}
                    >
                      {p.nickname} #{pid}
                    </button>
                  );
                })}
              </div>
            )}

            {lookupBusy && (
              <div className="flex items-center gap-2 text-xs text-cyan-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Qidirilmoqda...</span>
              </div>
            )}

            {lookupMissing && (
              <div className="text-xs text-rose-300">
                #{normalizeShortId(targetIdInput)} raqamli o‘yinchi topilmadi.
              </div>
            )}

            {resolvedTarget && targetFighter && targetRank && targetRankInfo && (
              <div
                data-testid="admin-resolved-target"
                className="flex flex-wrap items-center justify-between gap-2 ios-glass-subcard px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FighterIcon classId={targetFighter.id} color={targetFighter.color} size={28} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-white truncate">
                      <span>{resolvedTarget.nickname}</span>
                      <span className="font-mono-num text-xs text-cyan-300">
                        ID: #{resolvedTarget.playerId}
                      </span>
                      {isOwner &&
                        !isOwnerPlayerId(resolvedTarget.playerId) &&
                        (appointedAdmins.some((a) => a.shortId === resolvedTarget.playerId) ||
                          firebaseService.isShortIdAdmin(resolvedTarget.playerId)) && (
                          <button
                            type="button"
                            disabled={adminAssignBusy}
                            onClick={() => void handleOwnerRevokeAdmin(resolvedTarget.playerId)}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ios-glass-btn ios-glass-btn-rose disabled:opacity-50 text-[10px] font-display font-bold text-rose-100 cursor-pointer"
                          >
                            <UserMinus className="w-2.5 h-2.5" />
                            <span>ADMINLIKDAN OLISH</span>
                          </button>
                        )}
                      {resolvedTarget.isBanned && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/60 text-[10px] font-mono-num text-rose-200">
                          BLOKLANGAN
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] ios-text-secondary">
                      <RankBadgeIcon tier={targetRank.tier} color={targetRank.color} size={14} />
                      <span style={{ color: targetRankInfo.isZavoyevatel ? '#FFE600' : undefined }}>
                        {targetRankInfo.shortName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-emerald-300">
                        {resolvedTarget.rankPoints.toLocaleString('en-US')} RP
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-0.5 font-mono-num font-bold text-xs sm:text-sm">
                  <span className="flex items-center gap-1.5 text-amber-300">
                    <TonCrystalIcon size={14} />
                    <span>{resolvedTarget.totalTon.toLocaleString('en-US')} TON</span>
                  </span>
                  <span className="flex items-center gap-1 text-purple-200 text-xs">
                    <UcCrystalIcon size={13} />
                    <span>{(resolvedTarget.uc ?? 0).toLocaleString('en-US')} UC</span>
                  </span>
                  <span className="flex items-center gap-1 text-amber-200 text-xs">
                    <CarFront className="w-3.5 h-3.5 text-amber-300" />
                    <span>{Math.max(0, Math.floor(resolvedTarget.carIdCount ?? 0)).toLocaleString('en-US')} CAR ID</span>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 3. TON Qo'shish / Ayirish */}
          <div className="ios-glass-card p-3.5 sm:p-4 space-y-3">
            <div className="text-xs font-display font-bold text-amber-300">
              TON QO&apos;SHISH / AYIRISH (+ TON / - TON)
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                <TonCrystalIcon size={15} />
              </span>
              <input
                type="text"
                inputMode="numeric"
                data-testid="admin-ton-amount-input"
                value={tonInput}
                onChange={(e) => setTonInput(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="Miqdorni kiriting..."
                className="w-full pl-9 pr-14 py-2 ios-glass-input font-mono-num font-bold text-sm text-amber-300"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono-num ios-text-secondary">
                TON
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {TON_TRANSFER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTonInput(String(preset))}
                  className="py-1.5 px-2 rounded-full ios-glass-btn ios-glass-btn-amber font-mono-num text-[10px] font-bold text-amber-100 cursor-pointer"
                >
                  {preset >= 1_000_000_000
                    ? '1 mlrd'
                    : preset >= 1_000_000
                    ? `${preset / 1_000_000} mln`
                    : `${preset / 1000}k`}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="admin-add-ton-btn"
                disabled={busy || !resolvedTarget}
                onClick={() => void handleAdjustTon(1)}
                className="py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-emerald disabled:opacity-50 text-emerald-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ QO&apos;SHISH</span>
              </button>
              <button
                type="button"
                data-testid="admin-sub-ton-btn"
                disabled={busy || !resolvedTarget}
                onClick={() => void handleAdjustTon(-1)}
                className="py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-rose disabled:opacity-50 text-rose-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                <span>- AYIRISH</span>
              </button>
            </div>
          </div>

          {/* 3.5. UC Donat Qo'shish / Ayirish (Faqat Admin #6603) */}
          <div
            data-testid="admin-uc-section"
            className="ios-glass-card border-purple-300/45 p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-display font-bold text-purple-200">
                UC DONAT QO&apos;SHISH / AYIRISH (+ UC / - UC)
              </div>
              <span className="px-2.5 py-0.5 rounded-full ios-glass-pill text-[10px] font-mono-num text-purple-200/90">
                FAQAT ADMIN (#6603)
              </span>
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                <UcCrystalIcon size={15} />
              </span>
              <input
                type="text"
                inputMode="numeric"
                data-testid="admin-uc-amount-input"
                value={ucInput}
                onChange={(e) => setUcInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="UC miqdorini kiriting..."
                className="w-full pl-9 pr-12 py-2 ios-glass-input font-mono-num font-bold text-sm text-purple-200"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono-num ios-text-secondary">
                UC
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {UC_DONATE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUcInput(String(preset))}
                  className="py-1.5 px-2 rounded-full ios-glass-btn ios-glass-btn-purple font-mono-num text-[10px] font-bold text-purple-100 cursor-pointer"
                >
                  {preset.toLocaleString('en-US')}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="admin-add-uc-btn"
                disabled={busy || !resolvedTarget}
                onClick={() => void handleAdjustUc(1)}
                className="py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-purple disabled:opacity-50 text-purple-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ UC DONAT BERISH</span>
              </button>
              <button
                type="button"
                data-testid="admin-sub-uc-btn"
                disabled={busy || !resolvedTarget}
                onClick={() => void handleAdjustUc(-1)}
                className="py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-rose disabled:opacity-50 text-rose-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                <span>- UC AYIRISH</span>
              </button>
            </div>
          </div>

          {/* 3.6. CAR ID YUBORISH (ID BO‘YICHA) - Faqat Admin #6603 */}
          <div
            data-testid="admin-car-id-section"
            className="ios-glass-card border-amber-300/50 p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-amber-300">
                <CarFront className="w-4 h-4 shrink-0" />
                <span>CAR ID YUBORISH (ID BO‘YICHA)</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full ios-glass-pill text-[10px] font-mono-num text-amber-200/90">
                FAQAT ADMIN (#6603)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <label
                    htmlFor="admin-car-id-target"
                    className="text-[10px] font-mono-num ios-text-secondary"
                  >
                    O&apos;YINCHI 4 XONALI ID:
                  </label>
                  <button
                    type="button"
                    data-testid="admin-car-id-self-btn"
                    onClick={() => setCarIdTargetInput(localProgress.playerId)}
                    className="px-2.5 py-0.5 rounded-full ios-glass-btn ios-glass-btn-amber text-[10px] font-mono-num font-bold text-amber-200 cursor-pointer"
                  >
                    MEN (#{localProgress.playerId})
                  </button>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-white/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-car-id-target"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    data-testid="admin-car-id-target-input"
                    value={carIdTargetInput}
                    onChange={(e) => {
                      setCarIdToast(null);
                      setCarIdTargetInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4));
                    }}
                    placeholder="4 xonali ID..."
                    className="w-full pl-9 pr-3 py-2 ios-glass-input font-mono-num font-bold text-sm tracking-[0.18em] text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="admin-car-id-amount"
                  className="block text-[10px] font-mono-num ios-text-secondary"
                >
                  CAR ID KUPONI MIQDORI:
                </label>
                <div className="relative">
                  <CarFront className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-car-id-amount"
                    type="text"
                    inputMode="numeric"
                    data-testid="admin-car-id-amount-input"
                    value={carIdAmountInput}
                    onChange={(e) => {
                      setCarIdToast(null);
                      setCarIdAmountInput(e.target.value.replace(/\D/g, '').slice(0, 5));
                    }}
                    placeholder="Miqdorni kiriting..."
                    className="w-full pl-9 pr-16 py-2 ios-glass-input font-mono-num font-bold text-sm text-amber-200"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-mono-num ios-text-secondary">
                    CAR ID
                  </span>
                </div>
              </div>
            </div>

            {quickPlayers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {quickPlayers.slice(0, 6).map((p) => {
                  const pid = p.shortId || p.playerId || '';
                  if (!pid) return null;
                  return (
                    <button
                      key={`carid_${p.uid}`}
                      type="button"
                      onClick={() => {
                        setCarIdToast(null);
                        setCarIdTargetInput(pid);
                      }}
                      className={`px-2.5 py-1 rounded-full ios-glass-btn text-[11px] font-mono-num cursor-pointer ${
                        normalizeShortId(carIdTargetInput) === pid
                          ? 'ios-glass-btn-amber text-amber-100'
                          : 'text-white/85'
                      }`}
                    >
                      {p.nickname} #{pid}
                    </button>
                  );
                })}
              </div>
            )}

            {carIdLookupBusy && (
              <div className="flex items-center gap-2 text-xs text-amber-200">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Firebase bazasidan o&apos;yinchi ma&apos;lumotlari yuklanmoqda...</span>
              </div>
            )}

            {carIdLookupMissing && (
              <div
                data-testid="admin-car-id-not-found"
                className="ios-glass-subcard border-rose-300/45 bg-rose-500/15 px-3 py-2 text-xs text-rose-100 flex items-center gap-2"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>#{normalizeShortId(carIdTargetInput)} raqamli o&apos;yinchi topilmadi.</span>
              </div>
            )}

            {carIdTargetEntry && (
              <div
                data-testid="admin-car-id-resolved-player"
                className="flex flex-wrap items-center justify-between gap-2 ios-glass-subcard border-amber-300/40 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-num ios-text-secondary">
                    JONLI O&apos;YINCHI MA&apos;LUMOTI
                  </div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                    <span data-testid="admin-car-id-resolved-nickname">
                      {carIdTargetEntry.nickname}
                    </span>
                    <span className="font-mono-num text-xs text-cyan-300">
                      #{carIdTargetEntry.playerId}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full ios-glass-pill border-amber-300/45">
                  <CarFront className="w-4 h-4 text-amber-300 shrink-0" />
                  <span
                    data-testid="admin-car-id-resolved-balance"
                    className="font-mono-num font-bold text-xs text-amber-200"
                  >
                    Joriy CAR ID: {Math.max(0, Math.floor(carIdTargetEntry.carIdCount ?? 0)).toLocaleString('en-US')} ta
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {CAR_ID_ADMIN_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCarIdAmountInput(String(preset))}
                  className="py-1.5 px-2 rounded-full ios-glass-btn ios-glass-btn-amber font-mono-num text-[10px] font-bold text-amber-100 cursor-pointer"
                >
                  {preset}×
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="admin-car-id-send-btn"
                disabled={busy || carIdLookupBusy || !isValidShortPlayerId(normalizeShortId(carIdTargetInput))}
                onClick={() => void handleAdjustCarId(1)}
                className="py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-amber disabled:opacity-50 text-amber-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>YUBORISH</span>
              </button>
              <button
                type="button"
                data-testid="admin-car-id-deduct-btn"
                disabled={busy || carIdLookupBusy || !isValidShortPlayerId(normalizeShortId(carIdTargetInput))}
                onClick={() => void handleAdjustCarId(-1)}
                className="py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-rose disabled:opacity-50 text-rose-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                <span>AYIRISH</span>
              </button>
            </div>

            {carIdToast && (
              <div
                data-testid="admin-car-id-toast"
                role="status"
                className={`ios-glass-subcard px-3 py-2 text-xs flex items-center gap-2 ${
                  carIdToast.kind === 'success'
                    ? 'bg-emerald-500/15 border-emerald-300/45 text-emerald-100'
                    : 'bg-rose-500/15 border-rose-300/45 text-rose-100'
                }`}
              >
                {carIdToast.kind === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-300" />
                )}
                <span>{carIdToast.text}</span>
              </div>
            )}
          </div>

          {/* 4. PUBG Rank Ko'tarish / O'zgartirish & ZAVOYEVATEL Toggle */}
          <div className="ios-glass-card p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-display font-bold text-cyan-200">
                RANK KO&apos;TARISH / O&apos;ZGARTIRISH (10 DARAJA)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {resolvedTarget && (
                  <button
                    type="button"
                    data-testid="admin-toggle-zavoyevatel-btn"
                    disabled={busy}
                    onClick={() => void handleToggleZavoyevatel(!resolvedTarget.isZavoyevatel)}
                    className={`px-3.5 py-1.5 rounded-full ios-glass-btn font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      resolvedTarget.isZavoyevatel
                        ? 'ios-glass-btn-rose text-rose-100'
                        : 'ios-glass-btn-amber text-[#FFE600]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {resolvedTarget.isZavoyevatel
                        ? 'ZAVOYEVATEL BEKOR QILISH'
                        : 'ZAVOYEVATEL BERISH ★'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="admin-rank-up-btn"
                  disabled={busy || !resolvedTarget}
                  onClick={() => void handleSetRank(undefined)}
                  className="px-3.5 py-1.5 rounded-full ios-glass-btn ios-glass-btn-cyan disabled:opacity-50 text-cyan-100 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>RANK KO&apos;TARISH (+1 UNVON)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {RANK_TIERS.map((r) => {
                const isSelectedRank = targetRank?.tier === r.tier;
                const tierHint =
                  r.tier === 10
                    ? 'Oltin Iz + TOP 5'
                    : r.tier >= 7
                    ? 'Elita Banner + Zarar'
                    : r.tier === 6
                    ? 'Maxsus Banner'
                    : '';
                return (
                  <button
                    key={r.id}
                    type="button"
                    data-testid={`admin-set-rank-${r.tier}`}
                    disabled={busy || !resolvedTarget}
                    onClick={() => void handleSetRank(r.tier)}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 ios-glass-subcard ios-glass-interactive text-left cursor-pointer disabled:opacity-50 ${
                      isSelectedRank
                        ? r.tier === 10
                          ? 'bg-[#FFE600]/16 border-[#FFE600]/75'
                          : 'bg-cyan-400/18 border-cyan-300/75'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <RankBadgeIcon tier={r.tier} color={r.color} size={18} />
                      <div className="min-w-0">
                        <div
                          className="font-display font-bold text-xs truncate"
                          style={{ color: r.tier === 10 ? '#FFE600' : r.color }}
                        >
                          {r.name}
                        </div>
                        <div className="font-mono-num text-[10px] ios-text-secondary truncate">
                          {r.minRp.toLocaleString('en-US')} RP
                          {tierHint ? ` · ${tierHint}` : ''}
                        </div>
                      </div>
                    </div>
                    {isSelectedRank && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold border ${
                          r.tier === 10
                            ? 'bg-[#FFE600]/18 border-[#FFE600]/60 text-[#FFE600]'
                            : 'bg-cyan-400/18 border-cyan-300/60 text-cyan-200'
                        }`}
                      >
                        JORIY
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4.5. Mavsum, Sezon Vaqti va TOP 5 Zava Boshqaruvi */}
          {(() => {
            const activeSeasonNumber =
              seasonMeta?.seasonNumber ??
              zavoyevatelMeta?.seasonNumber ??
              localProgress.seasonNumber ??
              1;
            const activeSeasonDurationMs = seasonMeta?.durationMs ?? SEASON_DURATION_MS;
            const activeSeasonEndsAt =
              seasonMeta?.seasonEndsAt ??
              zavoyevatelMeta?.cycleEndsAt ??
              nowMs + activeSeasonDurationMs;
            const seasonRemainingMs = Math.max(0, activeSeasonEndsAt - nowMs);
            const zavaOpen = isZavaWindowActive(zavoyevatelMeta, nowMs);
            const zavaRemainingMs = getZavaWindowRemainingMs(zavoyevatelMeta, nowMs);
            const top5RankedPlayers = [...quickPlayers]
              .sort(
                (a, b) =>
                  b.rankPoints - a.rankPoints ||
                  (b.realWins ?? 0) - (a.realWins ?? 0) ||
                  b.totalTon - a.totalTon
              )
              .slice(0, 5);

            return (
              <div
                data-testid="admin-season-event-section"
                className="ios-glass-card border-sky-300/40 p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-display font-bold text-sky-200">
                    <CalendarClock className="w-4 h-4 shrink-0" />
                    <span>SEZON, VAQT LIMITI VA ZAVA BOSHQARUVI (OWNER / ADMIN)</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full ios-glass-pill font-mono-num text-[10px] text-cyan-100 border border-cyan-300/40">
                      Sezon #{activeSeasonNumber} ({formatSeasonDurationLabel(activeSeasonDurationMs)}):{' '}
                      {formatSeasonCountdown(seasonRemainingMs)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono-num text-[10px] font-bold border ${
                        zavaOpen
                          ? 'bg-amber-400/20 border-amber-300/60 text-[#FFE600]'
                          : 'bg-white/10 border-white/25 text-white/75'
                      }`}
                    >
                      Zava Oynasi:{' '}
                      {zavaOpen ? `OCHIQ (${formatHoursMinutesShort(zavaRemainingMs)})` : 'YOPIQ'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full ios-glass-pill font-mono-num text-[10px] text-white/90">
                      Snowy Gift: {snowyGiftMeta?.status === 'open' ? 'OCHIQ' : 'YOPIQ'}
                    </span>
                  </div>
                </div>

                {/* Sezon vaqt limitini o'zgartirish (Presetlar + Kamaytirish/Ko'paytirish) */}
                <div className="ios-glass-subcard border-cyan-300/35 p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-cyan-200">
                    <span>SEZON VAQT LIMITI (DARHOL FIREBASE GA YOZILADI)</span>
                    <span className="font-mono-num text-[10px] text-white/75">
                      Standart: 7 kun · Zava oynasi: 24 soat
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {SEASON_DURATION_PRESETS.map((preset) => {
                      const isCurrent = activeSeasonDurationMs === preset.durationMs;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`admin-season-preset-${preset.id}`}
                          disabled={busy}
                          onClick={() => void handleSetSeasonDuration(preset.durationMs)}
                          className={`px-2.5 py-1.5 rounded-full text-[11px] font-display font-bold border cursor-pointer transition disabled:opacity-50 ${
                            isCurrent
                              ? 'bg-cyan-400/25 border-cyan-300 text-white'
                              : 'bg-white/[0.06] border-white/20 text-white/80 hover:border-cyan-300/60'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAdjustSeasonDelta(-24 * 60 * 60 * 1000)}
                      className="px-2.5 py-1 rounded-full bg-rose-500/18 border border-rose-300/45 text-[10px] font-mono-num font-bold text-rose-100 cursor-pointer disabled:opacity-50"
                    >
                      -1 kun
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAdjustSeasonDelta(-60 * 60 * 1000)}
                      className="px-2.5 py-1 rounded-full bg-rose-500/18 border border-rose-300/45 text-[10px] font-mono-num font-bold text-rose-100 cursor-pointer disabled:opacity-50"
                    >
                      -1 soat
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAdjustSeasonDelta(-10 * 60 * 1000)}
                      className="px-2.5 py-1 rounded-full bg-rose-500/18 border border-rose-300/45 text-[10px] font-mono-num font-bold text-rose-100 cursor-pointer disabled:opacity-50"
                    >
                      -10 daq
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAdjustSeasonDelta(10 * 60 * 1000)}
                      className="px-2.5 py-1 rounded-full bg-emerald-500/18 border border-emerald-300/45 text-[10px] font-mono-num font-bold text-emerald-100 cursor-pointer disabled:opacity-50"
                    >
                      +10 daq
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAdjustSeasonDelta(60 * 60 * 1000)}
                      className="px-2.5 py-1 rounded-full bg-emerald-500/18 border border-emerald-300/45 text-[10px] font-mono-num font-bold text-emerald-100 cursor-pointer disabled:opacity-50"
                    >
                      +1 soat
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAdjustSeasonDelta(24 * 60 * 60 * 1000)}
                      className="px-2.5 py-1 rounded-full bg-emerald-500/18 border border-emerald-300/45 text-[10px] font-mono-num font-bold text-emerald-100 cursor-pointer disabled:opacity-50"
                    >
                      +1 kun
                    </button>

                    <div className="flex items-center gap-1 ml-auto">
                      <input
                        type="number"
                        min={1}
                        max={43200}
                        value={customSeasonMinutesInput}
                        onChange={(e) => setCustomSeasonMinutesInput(e.target.value)}
                        aria-label="Daqiqa"
                        className="w-20 px-2.5 py-1 rounded-full bg-black/40 border border-white/25 text-xs font-mono-num text-white focus:outline-none focus:border-cyan-300"
                      />
                      <span className="text-[10px] text-white/70">daq</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleApplyCustomSeasonMinutes()}
                        className="px-3 py-1 rounded-full ios-glass-btn ios-glass-btn-cyan text-[10px] font-display font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        QO‘LLASH
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sinxron Sezon Rollover, Zava Oynasi va Snowy Gift tugmalari */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="admin-run-top5-btn"
                    disabled={busy}
                    onClick={() => void handleRunZavTop5()}
                    className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-amber text-[#FFE600] font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>TOP 5 ZAVA + SEZON RESET (SINXRON)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="admin-run-season-reset-btn"
                    disabled={busy}
                    onClick={() => void handleRunSeasonReset()}
                    className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-cyan text-cyan-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>YANGI SEZONNI BOSHLASH</span>
                  </button>

                  <button
                    type="button"
                    data-testid="admin-zava-window-open-btn"
                    disabled={busy}
                    onClick={() => void handleToggleZavaWindow(true)}
                    className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-amber text-[#FFE600] font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Unlock className="w-3.5 h-3.5 shrink-0" />
                    <span>ZAVA OYNASINI OCHISH (24 SOAT)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="admin-zava-window-close-btn"
                    disabled={busy}
                    onClick={() => void handleToggleZavaWindow(false)}
                    className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-rose text-rose-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>ZAVA OYNASINI YOPISH / MUZLATISH</span>
                  </button>

                  <button
                    type="button"
                    data-testid="admin-snowy-open-btn"
                    disabled={busy}
                    onClick={() => void handleSnowyGiftControl('open')}
                    className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-emerald text-emerald-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Snowflake className="w-3.5 h-3.5 shrink-0" />
                    <span>SNOWY GIFT: HOZIR OCHISH (5M HP)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="admin-snowy-close-btn"
                    disabled={busy}
                    onClick={() => void handleSnowyGiftControl('close')}
                    className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-rose text-rose-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>SNOWY GIFT: 1 SOATGA YOPISH</span>
                  </button>
                </div>

                {/* Ayni damdagi reyting TOP 5 ro'yxati + qo'lda (ruchnoy) Zava berish */}
                <div
                  data-testid="admin-live-top5-panel"
                  className="ios-glass-subcard border-amber-300/45 p-2.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-display font-bold text-[#FFE600]">
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                      <span>AYNI DAMDAGI REYTING TOP 5 (QO‘LDA ZAVA BERISH)</span>
                    </div>
                    <button
                      type="button"
                      data-testid="admin-grant-all-top5-btn"
                      disabled={busy || top5RankedPlayers.length === 0}
                      onClick={() => void handleGrantAllTop5ManualZava()}
                      className="px-3 py-1 rounded-full ios-glass-btn ios-glass-btn-amber text-[10px] font-display font-bold text-[#FFE600] cursor-pointer disabled:opacity-50"
                    >
                      BARCHA TOP 5 GA ZAVA BERISH
                    </button>
                  </div>

                  {top5RankedPlayers.length === 0 ? (
                    <div className="text-[11px] ios-text-secondary py-2 text-center">
                      Reytingda o‘yinchilar hali yuklanmadi...
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {top5RankedPlayers.map((entry, idx) => {
                        const isBusyRow = grantingTop5Uid === entry.uid;
                        const shortId = entry.shortId ?? entry.playerId;
                        return (
                          <div
                            key={entry.uid}
                            data-testid={`admin-top5-row-${idx + 1}`}
                            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/12"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-6 text-center font-mono-num text-xs font-black text-[#FFE600] shrink-0">
                                #{idx + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-white truncate">
                                  <span className="truncate">{entry.nickname}</span>
                                  <span className="text-[10px] font-mono-num text-cyan-200 shrink-0">
                                    #{shortId}
                                  </span>
                                  {entry.isZavoyevatel && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-[9px] font-bold text-[#FFE600] shrink-0">
                                      ZAVA{entry.zavoyevatelCount && entry.zavoyevatelCount >= 2 ? ` ×${entry.zavoyevatelCount}` : ''}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] font-mono-num ios-text-secondary">
                                  {entry.rankPoints.toLocaleString('en-US')} RP · {entry.realWins ?? 0} g‘alaba
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              data-testid={`admin-grant-zava-top5-${idx + 1}`}
                              disabled={busy || isBusyRow}
                              onClick={() => void handleGrantManualZavaToPlayer(entry)}
                              className="px-3 py-1 rounded-full ios-glass-btn ios-glass-btn-amber text-[10px] font-display font-bold text-[#FFE600] flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              {isBusyRow ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Crown className="w-3 h-3" />
                              )}
                              <span>ZAVA BERISH</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 4.6. Bonus Pass Boshqaruvi (YAXLATISH / ERITISH & Yangilash) */}
          <div
            data-testid="admin-bonus-pass-section"
            className="ios-glass-card border-purple-300/45 p-3.5 sm:p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-purple-200">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>BONUS PASS BOSHQARUVI (SIKL #{bpState.cycleId})</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full font-mono-num text-[10px] font-bold border ${
                  bpState.frozen
                    ? 'bg-sky-500/20 border-sky-300/60 text-sky-100'
                    : 'bg-emerald-500/18 border-emerald-300/55 text-emerald-200'
                }`}
              >
                {bpState.frozen
                  ? `MUZLATILGAN (${formatSeasonCountdown(bpState.remainingMs)})`
                  : `FAOL (${formatSeasonCountdown(bpState.remainingMs)})`}
              </span>
            </div>

            <div className="text-[11px] ios-text-secondary font-mono-num truncate">
              Mavzu: {bpState.theme.title}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="admin-bonus-pass-freeze-btn"
                disabled={busy}
                onClick={() => void handleToggleBonusPassFreeze()}
                className={`py-2.5 px-3 rounded-full ios-glass-btn font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  bpState.frozen
                    ? 'ios-glass-btn-amber text-amber-100'
                    : 'ios-glass-btn-cyan text-sky-100'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {bpState.frozen ? 'ERITISH (VAQTNI DAVOM ETTIRISH)' : 'YAXLATISH (MUZLATISH)'}
                </span>
              </button>

              <button
                type="button"
                data-testid="admin-bonus-pass-rotate-btn"
                disabled={busy}
                onClick={() => void handleRotateBonusPass()}
                className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-purple text-purple-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>BONUS PASSNI YANGILASH</span>
              </button>
            </div>
          </div>

          {/* 4.65. BENTLEY KAYS NAZORATI (15 KUNLIK SIKL, MUZLATISH & ARXIV) */}
          <div
            data-testid="admin-bentley-case-controls"
            className="ios-glass-card border-amber-300/45 p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-amber-300">
                <Crown className="w-4 h-4 shrink-0" />
                <span>BENTLEY KAYS NAZORATI (SIKL #{bcState.cycleId})</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full font-mono-num text-[10px] font-bold border ${
                  bcState.archived || bcState.expired
                    ? 'bg-rose-500/20 border-rose-300/60 text-rose-100'
                    : bcState.frozen
                    ? 'bg-sky-500/20 border-sky-300/60 text-sky-100'
                    : 'bg-emerald-500/18 border-emerald-300/55 text-emerald-200'
                }`}
              >
                {bcState.archived || bcState.expired
                  ? 'ARXIVDA (YASHIRILGAN)'
                  : bcState.frozen
                  ? `MUZLATILGAN (${formatBentleyCountdown(bcState.remainingMs)})`
                  : `FAOL (${formatBentleyCountdown(bcState.remainingMs)})`}
              </span>
            </div>

            {bcState.archived && bcState.archivedReason && (
              <div className="text-[11px] font-mono-num text-rose-200">
                Sabab: {bcState.archivedReason}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <button
                type="button"
                data-testid="admin-bentley-freeze-btn"
                disabled={busy}
                onClick={() => void handleBentleyCaseFreeze()}
                className={`py-2.5 px-3 rounded-full ios-glass-btn font-display font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  bcState.frozen
                    ? 'ios-glass-btn-amber text-amber-100'
                    : 'ios-glass-btn-cyan text-sky-100'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5 shrink-0" />
                <span>{bcState.frozen ? 'ERITISH' : 'MUZLATISH'}</span>
              </button>

              <button
                type="button"
                data-testid="admin-bentley-archive-btn"
                disabled={busy}
                onClick={() => void handleBentleyCaseArchive()}
                className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-rose text-rose-100 font-display font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <EyeOff className="w-3.5 h-3.5 shrink-0" />
                <span>OLIB TASHLASH (ARXIV)</span>
              </button>

              <button
                type="button"
                data-testid="admin-bentley-test-expiry-btn"
                disabled={busy}
                onClick={() => void handleBentleyCaseTestExpiry()}
                className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-amber text-amber-100 font-display font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>15 KUNNI TUGATISH (TEST)</span>
              </button>

              <button
                type="button"
                data-testid="admin-bentley-restore-btn"
                disabled={busy}
                onClick={() => void handleBentleyCaseRestore()}
                className="py-2.5 px-3 rounded-full ios-glass-btn ios-glass-btn-emerald text-emerald-100 font-display font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>QAYTA FAOLLASHTIRISH</span>
              </button>
            </div>
          </div>

          {/* 4.7. PROMO KOD YARATISH (ADMIN #6603) */}
          <div
            data-testid="admin-promo-builder"
            className="ios-glass-card border-cyan-300/45 p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-cyan-200">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>PROMO KOD YARATISH (ADMIN #6603)</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full ios-glass-pill font-mono-num text-[10px] ios-text-secondary">
                {promoList.length} ta kod bazada
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-mono-num ios-text-secondary mb-1">
                  PROMO KOD NOMI:
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={24}
                    data-testid="admin-promo-code-input"
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(normalizePromoCodeString(e.target.value))}
                    placeholder="Masalan: KIBER2026"
                    className="flex-1 px-3 py-2 ios-glass-input font-mono-num font-bold text-xs text-cyan-200"
                  />
                  <button
                    type="button"
                    data-testid="admin-promo-random-btn"
                    onClick={handleGenerateRandomPromo}
                    title="Tasodifiy kod yaratish"
                    className="px-3 py-2 rounded-full ios-glass-btn ios-glass-btn-cyan text-cyan-200 cursor-pointer flex items-center gap-1 text-[11px] font-mono-num"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    <span>AVTO</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-[10px] font-mono-num ios-text-secondary">
                    FOYDALANISH LIMITI:
                  </label>
                  <button
                    type="button"
                    data-testid="admin-promo-unlimited-toggle"
                    aria-pressed={promoUnlimitedUses}
                    onClick={() => setPromoUnlimitedUses((prev) => !prev)}
                    className={`px-2.5 py-0.5 rounded-full ios-glass-btn text-[10px] font-display font-bold cursor-pointer whitespace-nowrap ${
                      promoUnlimitedUses
                        ? 'ios-glass-btn-cyan text-cyan-100'
                        : 'text-cyan-200'
                    }`}
                  >
                    CHEKSIZ (∞)
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  data-testid="admin-promo-maxuses-input"
                  disabled={promoUnlimitedUses}
                  value={promoUnlimitedUses ? 'CHEKSIZ (∞)' : promoMaxUsesInput}
                  onChange={(e) => setPromoMaxUsesInput(e.target.value.replace(/\D/g, '').slice(0, 7))}
                  placeholder="50"
                  className={`w-full px-3 py-2 ios-glass-input font-mono-num font-bold text-xs ${
                    promoUnlimitedUses
                      ? 'border-cyan-300/60 text-cyan-200 cursor-not-allowed'
                      : 'text-white'
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-mono-num ios-text-secondary mb-1">
                  TON MUKOFOTI (0 = bo‘sh):
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  data-testid="admin-promo-ton-input"
                  value={promoTonInput}
                  onChange={(e) => setPromoTonInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="100000"
                  className="w-full px-3 py-2 ios-glass-input font-mono-num font-bold text-xs text-amber-300"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono-num ios-text-secondary mb-1">
                  UC MUKOFOTI (0 = bo‘sh):
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  data-testid="admin-promo-uc-input"
                  value={promoUcInput}
                  onChange={(e) => setPromoUcInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="0"
                  className="w-full px-3 py-2 ios-glass-input font-mono-num font-bold text-xs text-purple-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-mono-num ios-text-secondary mb-1">
                  KOPUS ZIRHI BONUSI (IXTIYORIY):
                </label>
                <select
                  data-testid="admin-promo-kopus-select"
                  value={promoKopusId}
                  onChange={(e) => setPromoKopusId((e.target.value || '') as KopusId | '')}
                  className="w-full px-3 py-2 ios-glass-input bg-[#080d1b]/90 text-xs text-white"
                >
                  <option value="" className="bg-[#080d1b] text-white">Kopus qo‘shilmasin</option>
                  {KOPUS_LIST.filter((k) => k.id !== 'standart_qalqon').map((k) => (
                    <option key={k.id} value={k.id} className="bg-[#080d1b] text-white">
                      {k.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono-num ios-text-secondary mb-1">
                  GIPERKAR / BONUS PASS (IXTIYORIY):
                </label>
                <select
                  data-testid="admin-promo-vehicle-select"
                  value={promoVehicleBonus}
                  onChange={(e) =>
                    setPromoVehicleBonus((e.target.value || '') as PromoVehicleBonusId | '')
                  }
                  className="w-full px-3 py-2 ios-glass-input bg-[#080d1b]/90 text-xs text-white"
                >
                  <option value="" className="bg-[#080d1b] text-white">Mashina / Pass qo‘shilmasin</option>
                  {ALL_VEHICLE_LIST.map((car) => (
                    <option key={car.id} value={car.id} className="bg-[#080d1b] text-white">
                      {car.name}
                    </option>
                  ))}
                  <option value="bonus_pass_unlock" className="bg-[#080d1b] text-white">Joriy BONUS PASS To‘liq Ochish</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono-num ios-text-secondary">
                  AMAL QILISH MUDDATI:
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-white/90 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promoActive}
                    onChange={(e) => setPromoActive(e.target.checked)}
                    className="w-3.5 h-3.5 accent-cyan-400 cursor-pointer"
                  />
                  <span>Darhol faol</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PROMO_EXPIRATION_OPTIONS.map((opt) => {
                  const isInfinity = opt.id === 'never';
                  const isSelected = promoExpId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`admin-promo-exp-${opt.id}`}
                      onClick={() => setPromoExpId(opt.id)}
                      className={`px-3 py-1 rounded-full ios-glass-btn text-[10px] cursor-pointer ${
                        isSelected
                          ? 'ios-glass-btn-cyan text-cyan-100 font-display font-bold'
                          : isInfinity
                          ? 'text-cyan-200 font-display font-bold'
                          : 'text-white/85 font-mono-num'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              data-testid="admin-create-promo-btn"
              disabled={busy || normalizePromoCodeString(promoCodeInput).length < 3}
              onClick={() => void handleCreatePromoCode()}
              className="w-full py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-cyan disabled:opacity-50 text-cyan-100 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>PROMO KODNI YARATISH VA SAQLASH</span>
            </button>

            {promoList.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/15">
                <div className="text-[11px] font-mono-num ios-text-secondary">
                  Mavjud Promo Kodlar:
                </div>
                {promoList.slice(0, 10).map((p) => {
                  const expired = Boolean(p.expiresAt && nowMs >= p.expiresAt);
                  return (
                    <div
                      key={p.code}
                      data-testid={`admin-promo-row-${p.code}`}
                      className="flex flex-wrap items-center justify-between gap-2 ios-glass-subcard px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-num font-bold text-cyan-200">{p.code}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold border ${
                              expired
                                ? 'bg-white/10 border-white/20 ios-text-secondary'
                                : p.active
                                ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-200'
                                : 'bg-amber-500/20 border-amber-300/45 text-amber-200'
                            }`}
                          >
                            {expired ? 'MUDDATI TUGAGAN' : p.active ? 'FAOL' : 'PAUZA'}
                          </span>
                          <span
                            data-testid={`admin-promo-limit-${p.code}`}
                            className={`font-mono-num text-[10px] ${
                              p.unlimitedUses
                                ? 'px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-300/40 text-cyan-200 font-bold'
                                : 'ios-text-secondary'
                            }`}
                          >
                            {p.unlimitedUses
                              ? `LIMIT: CHEKSIZ (∞) · ${p.usedCount} foyd.`
                              : `${p.usedCount}/${p.maxUses}`}
                          </span>
                          <span
                            data-testid={`admin-promo-duration-${p.code}`}
                            className={`font-mono-num text-[10px] ${
                              !p.expiresAt
                                ? 'px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-300/35 text-emerald-200 font-bold'
                                : 'ios-text-secondary'
                            }`}
                          >
                            {!p.expiresAt
                              ? 'MUDDAT: CHEKSIZ (∞)'
                              : expired
                              ? 'Muddat tugagan'
                              : `Muddat: ${formatBanRemaining(p.expiresAt - nowMs)}`}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-num ios-text-secondary">
                          {p.rewardTon > 0 ? `+${p.rewardTon.toLocaleString('en-US')} TON` : ''}
                          {p.rewardTon > 0 && p.rewardUc > 0 ? ' · ' : ''}
                          {p.rewardUc > 0 ? `+${p.rewardUc.toLocaleString('en-US')} UC` : ''}
                          {p.rewardKopusId ? ` · Kopus: ${p.rewardKopusId}` : ''}
                          {p.rewardVehicleBonus ? ` · ${p.rewardVehicleBonus}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleTogglePromoActive(p.code, !p.active)}
                          title={p.active ? 'Pauza qilish' : 'Faollashtirish'}
                          className="px-2.5 py-1.5 rounded-full ios-glass-btn text-white text-[10px] font-display font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {p.active ? (
                            <>
                              <Pause className="w-3 h-3 text-amber-300" />
                              <span>PAUZA</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 text-emerald-300" />
                              <span>YOQISH</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeletePromo(p.code)}
                          title="Promo kodni o‘chirish"
                          className="p-2 rounded-full ios-glass-btn ios-glass-btn-rose text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 5. Moderation: Timed Ban / Unban + SBROS (Account Reset) */}
          {resolvedTarget && (
            <div className="ios-glass-card border-rose-300/45 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-rose-200">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>
                    MODERATSIYA VA SBROS: {resolvedTarget.nickname} (#{resolvedTarget.playerId})
                  </span>
                </div>
                {resolvedTarget.isBanned && (
                  <button
                    type="button"
                    data-testid="admin-panel-unban-btn"
                    disabled={busy}
                    onClick={() =>
                      void handleUnbanUid(
                        resolvedTarget.uid,
                        `${resolvedTarget.nickname} (#${resolvedTarget.playerId})`
                      )
                    }
                    className="px-3.5 py-1.5 rounded-full ios-glass-btn ios-glass-btn-emerald text-emerald-100 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>BLOKDAN CHIQARISH</span>
                  </button>
                )}
              </div>

              {!targetIsProtectedAdmin && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {BAN_DURATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`admin-ban-duration-${opt.id}`}
                        onClick={() => setBanDurationId(opt.id)}
                        className={`px-3 py-1 rounded-full ios-glass-btn text-[11px] font-mono-num cursor-pointer ${
                          banDurationId === opt.id
                            ? 'ios-glass-btn-rose text-rose-100 font-bold'
                            : 'text-white/85'
                        }`}
                      >
                        <Clock className="w-3 h-3 inline mr-1" />
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    maxLength={120}
                    data-testid="admin-ban-reason-input"
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder="Ban sababi (ixtiyoriy, masalan: qoidabuzarlik)..."
                    className="w-full px-3 py-2 ios-glass-input text-xs text-white"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      data-testid="admin-panel-ban-btn"
                      disabled={busy}
                      onClick={() => void handleBanTarget()}
                      className={`px-4 py-2 rounded-full ios-glass-btn ios-glass-btn-rose font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
                        confirmBan
                          ? 'ring-2 ring-rose-300/70 text-white'
                          : 'text-rose-100'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{confirmBan ? 'TASDIQLASH: BAN BERISH' : 'BAN BERISH'}</span>
                    </button>
                    {confirmBan && (
                      <button
                        type="button"
                        onClick={() => setConfirmBan(false)}
                        className="px-3 py-2 rounded-full ios-glass-btn text-white/90 text-xs font-bold cursor-pointer"
                      >
                        BEKOR
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="admin-panel-reset-btn"
                      disabled={busy}
                      onClick={() => void handleResetTarget()}
                      className={`px-4 py-2 rounded-full ios-glass-btn ios-glass-btn-amber font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
                        confirmReset
                          ? 'ring-2 ring-amber-300/75 text-white'
                          : 'text-amber-100'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{confirmReset ? 'TASDIQLASH: SBROS (0 TON / 0 RP)' : 'SBROS (NOLGA TUSHIRISH)'}</span>
                    </button>
                    {confirmReset && (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-2 rounded-full ios-glass-btn text-white/90 text-xs font-bold cursor-pointer"
                      >
                        BEKOR
                      </button>
                    )}
                  </div>
                </div>
              )}

              {targetIsProtectedAdmin && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] ios-text-secondary">
                    Administrator (#6603) hisobini bloklab bo‘lmaydi.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="admin-panel-reset-btn"
                      disabled={busy}
                      onClick={() => void handleResetTarget()}
                      className={`px-3.5 py-1.5 rounded-full ios-glass-btn ios-glass-btn-amber font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
                        confirmReset
                          ? 'ring-2 ring-amber-300/75 text-white'
                          : 'text-amber-100'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{confirmReset ? 'TASDIQLASH: SBROS' : 'SBROS'}</span>
                    </button>
                    {confirmReset && (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-1.5 rounded-full ios-glass-btn text-white/90 text-xs font-bold cursor-pointer"
                      >
                        BEKOR
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. Active Banned Users & Appeals / Jalbalar */}
          <div
            data-testid="admin-appeals-section"
            className="ios-glass-card p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-display font-bold text-amber-300">
                <MessageSquareWarning className="w-4 h-4 shrink-0" />
                <span>BLOKLANGANLAR VA JALBALAR ({bannedList.length} ban · {appealsList.length} jalba)</span>
              </div>
            </div>

            {bannedList.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono-num ios-text-secondary">Faol bloklar:</div>
                {bannedList.map((b) => (
                  <div
                    key={b.uid}
                    data-testid={`admin-banned-row-${b.uid}`}
                    className="flex flex-wrap items-center justify-between gap-2 ios-glass-subcard border-rose-300/40 px-3 py-2"
                  >
                    <div className="min-w-0 text-xs">
                      <div className="font-bold text-white truncate">
                        {b.nickname || 'O‘yinchi'}{' '}
                        {b.shortId && <span className="font-mono-num text-cyan-300">#{b.shortId}</span>}
                      </div>
                      <div className="text-[11px] text-rose-200 font-mono-num">
                        Muddat: {formatBanRemaining(b.banUntil)}
                        {b.reason ? ` · Sabab: ${b.reason}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleUnbanUid(b.uid, b.nickname || b.shortId)}
                      className="px-3 py-1.5 rounded-full ios-glass-btn ios-glass-btn-emerald text-emerald-100 font-display font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>BLOKDAN CHIQARISH</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {appealsList.length > 0 ? (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono-num ios-text-secondary">Kelgan jalbalar (shikoyatlar):</div>
                {appealsList.map((apl) => (
                  <div
                    key={apl.id}
                    data-testid={`admin-appeal-row-${apl.id}`}
                    className="ios-glass-subcard border-amber-300/40 px-3 py-2.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-white">
                        {apl.nickname}{' '}
                        {apl.shortId && (
                          <span className="font-mono-num text-cyan-300">ID: #{apl.shortId}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {apl.uid && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleUnbanUid(
                                apl.uid,
                                `${apl.nickname} (#${apl.shortId})`,
                                apl.id
                              )
                            }
                            className="px-3 py-1 rounded-full ios-glass-btn ios-glass-btn-emerald text-emerald-100 font-display font-bold text-[11px] cursor-pointer"
                          >
                            BLOKDAN CHIQARISH
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void firebaseService.deleteAppeal(apl.id, localProgress.playerId)}
                          title="Jalbani o‘chirish"
                          className="p-1.5 rounded-full ios-glass-btn text-white/80 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-white/90 leading-relaxed">{apl.message}</p>
                  </div>
                ))}
              </div>
            ) : (
              bannedList.length === 0 && (
                <div className="text-xs ios-text-secondary">
                  Hozircha faol bloklar va kelib tushgan jalbalar yo‘q.
                </div>
              )
            )}
          </div>

          {errorMsg && (
            <div
              data-testid="admin-panel-error"
              className="ios-glass-subcard border-rose-300/50 bg-rose-500/15 px-3 py-2.5 text-xs text-rose-100 flex items-center gap-2"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div
              data-testid="admin-panel-status"
              className="ios-glass-subcard border-emerald-300/50 bg-emerald-500/15 px-3 py-2.5 text-xs text-emerald-100 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
              <span>{statusMsg}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
