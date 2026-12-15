import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Car,
  Check,
  Copy,
  Crown,
  Flame,
  Loader2,
  Search,
  Shield,
  Sparkles,
  Star,
  Swords,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import { DEFAULT_KOPUS_PROGRESS, FIGHTER_CLASSES, ZAVOYEVATEL_MIN_RP } from '../game/constants';
import { firebaseService } from '../game/firebase';
import {
  computeProfileWinStats,
  copyTextSafely,
  deriveShortPlayerId,
  getCompanionDef,
  getKopusStats,
  getOwnedGarageShowcase,
  getProfileAuraTheme,
  getProfileRankProgress,
  getRankForPoints,
  isAdminPlayerId,
  isOwnerPlayerId,
  isPublicAdminBadgeVisible,
  isValidShortPlayerId,
  normalizeCompanionProgress,
  normalizeShortId,
} from '../game/rules';
import type { DuelInvite, LeaderboardEntry, SavedProgress } from '../game/types';
import { CompanionVectorIcon, FloatingCompanionBadge } from './CompanionIcon';
import {
  FighterIcon,
  HypercarIcon,
  KopusArmorIcon,
  RankBadgeIcon,
  TonCrystalIcon,
  UcCrystalIcon,
} from './FighterIcon';
import { RankTitleBanner } from './RankTitleBanner';

interface PlayerProfileModalProps {
  entry: LeaderboardEntry;
  localUid: string;
  localProgress: SavedProgress;
  isAdmin?: boolean;
  onSelectPlayer?: (nextEntry: LeaderboardEntry) => void;
  onOpenCompanions?: () => void;
  onDuelStarted: (duelId: string, opponent: LeaderboardEntry) => void;
  onBanned: (bannedUid: string) => void;
  onClose: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  entry,
  localUid,
  localProgress,
  isAdmin = false,
  onSelectPlayer,
  onOpenCompanions,
  onDuelStarted,
  onBanned,
  onClose,
}) => {
  const [activeEntry, setActiveEntry] = useState<LeaderboardEntry>(entry);
  const [duelBusy, setDuelBusy] = useState(false);
  const [waitingInvite, setWaitingInvite] = useState<DuelInvite | null>(null);
  const [banConfirm, setBanConfirm] = useState(false);
  const [banBusy, setBanBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  // Quick 4-digit ID lookup inside Profile Modal ("ID BO‘YICHA QIDIRISH")
  const [searchIdInput, setSearchIdInput] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [hydratingLive, setHydratingLive] = useState(false);

  // GPU-accelerated 3D tilt/parallax refs (zero React re-renders per pointermove -> 144 FPS)
  const cardOuterRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const rafTiltRef = useRef<number | null>(null);
  const pendingTiltRef = useRef<{ rx: number; ry: number; gx: number; gy: number } | null>(null);
  const reducedMotionRef = useRef<boolean>(false);
  const pendingSearchToastUidRef = useRef<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const activeEntryRef = useRef<LeaderboardEntry>(activeEntry);
  activeEntryRef.current = activeEntry;
  const onDuelStartedRef = useRef(onDuelStarted);
  onDuelStartedRef.current = onDuelStarted;
  const waitingInviteRef = useRef<DuelInvite | null>(waitingInvite);
  waitingInviteRef.current = waitingInvite;

  useEffect(() => {
    setActiveEntry(entry);
    setBanConfirm(false);
    setCopiedId(false);
    if (pendingSearchToastUidRef.current === entry.uid) {
      pendingSearchToastUidRef.current = null;
    } else {
      setStatusMessage(null);
    }
  }, [entry]);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return () => {
      if (rafTiltRef.current !== null) {
        cancelAnimationFrame(rafTiltRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      const pendingInvite = waitingInviteRef.current;
      if (pendingInvite) {
        void firebaseService.cancelDuelInvite(
          pendingInvite.toUid,
          pendingInvite.id,
          pendingInvite.duelId
        );
      }
    };
  }, []);

  // Keep self profile synced with latest localProgress without refetching remote users
  useEffect(() => {
    if (entry.uid !== localUid) return;
    const normComp = normalizeCompanionProgress(localProgress.companions);
    setActiveEntry((prev) => ({
      ...prev,
      vehicles: localProgress.vehicles ?? prev.vehicles,
      companions: normComp,
      equippedCompanion: normComp.equipped,
      matchesPlayed: Math.max(
        prev.matchesPlayed ?? 0,
        localProgress.matchesPlayed ?? 0,
        localProgress.realWins ?? 0
      ),
      realWins: Math.max(prev.realWins ?? 0, localProgress.realWins ?? 0),
      carIdCount: localProgress.carIdCount ?? prev.carIdCount ?? 0,
      uc: localProgress.uc ?? prev.uc ?? 0,
      totalTon: localProgress.totalTon ?? prev.totalTon,
    }));
  }, [entry.uid, localUid, localProgress]);

  // Silently hydrate full live vehicles & matchesPlayed from Firebase when viewing another player
  useEffect(() => {
    if (entry.uid === localUid) return;
    const rawId = normalizeShortId(entry.shortId ?? entry.playerId);
    const shortId = isValidShortPlayerId(rawId) ? rawId : deriveShortPlayerId(entry.uid);
    if (!isValidShortPlayerId(shortId)) return;

    let cancelled = false;
    setHydratingLive(true);
    void firebaseService
      .lookupPlayerProfileByShortId(shortId)
      .then((fresh) => {
        if (cancelled || !fresh) return;
        setActiveEntry((prev) => {
          if (prev.uid !== entry.uid && prev.shortId !== shortId) return prev;
          return {
            ...prev,
            ...fresh,
            // Preserve live online indicator if either source says online
            isOnline: Boolean(prev.isOnline || fresh.isOnline),
          };
        });
      })
      .finally(() => {
        if (!cancelled) setHydratingLive(false);
      });

    return () => {
      cancelled = true;
    };
  }, [entry.uid, entry.shortId, entry.playerId, localUid]);

  const fighterDef = FIGHTER_CLASSES[activeEntry.equippedFighter] ?? FIGHTER_CLASSES.uchburchak;
  const kopusStats = getKopusStats(activeEntry.kopus ?? DEFAULT_KOPUS_PROGRESS);
  const compProgress = normalizeCompanionProgress(
    activeEntry.companions ??
      (activeEntry.equippedCompanion
        ? { owned: ['spark_drone', activeEntry.equippedCompanion], equipped: activeEntry.equippedCompanion }
        : undefined)
  );
  const activeCompanionDef = getCompanionDef(compProgress.equipped);
  const rankInfo = getRankForPoints(activeEntry.rankPoints, Boolean(activeEntry.isZavoyevatel));
  const rankDetail = useMemo(
    () => getProfileRankProgress(activeEntry.rankPoints, Boolean(activeEntry.isZavoyevatel)),
    [activeEntry.rankPoints, activeEntry.isZavoyevatel]
  );
  const winStats = useMemo(
    () =>
      computeProfileWinStats({
        realWins: activeEntry.realWins,
        matchesPlayed: activeEntry.matchesPlayed,
        bestWave: activeEntry.bestWave,
      }),
    [activeEntry.realWins, activeEntry.matchesPlayed, activeEntry.bestWave]
  );
  const garageItems = useMemo(
    () =>
      getOwnedGarageShowcase(
        activeEntry.vehicles,
        activeEntry.equippedVehicle,
        activeEntry.vehicleLevel
      ),
    [activeEntry.vehicles, activeEntry.equippedVehicle, activeEntry.vehicleLevel]
  );

  const isSelf = activeEntry.uid === localUid;
  const rawDisplayId = normalizeShortId(activeEntry.shortId ?? activeEntry.playerId);
  const displayPlayerId = isValidShortPlayerId(rawDisplayId)
    ? rawDisplayId
    : deriveShortPlayerId(activeEntry.uid);
  const targetIsOwner = isOwnerPlayerId(displayPlayerId);
  const targetIsAdmin =
    targetIsOwner ||
    Boolean(activeEntry.isAdmin) ||
    firebaseService.isShortIdAdmin(displayPlayerId) ||
    isAdminPlayerId(displayPlayerId);
  const showAdminBadge = isPublicAdminBadgeVisible(targetIsAdmin, activeEntry.adminVisible);
  const isGoldCrimsonAura =
    getProfileAuraTheme({
      isZavoyevatel: Boolean(activeEntry.isZavoyevatel),
      shortId: displayPlayerId,
      isAdmin: targetIsAdmin,
      adminVisible: activeEntry.adminVisible,
    }) === 'gold_crimson';

  useEffect(() => {
    if (!waitingInvite) return;
    const unsub = firebaseService.subscribeOutgoingDuelInvite(
      waitingInvite.toUid,
      waitingInvite.id,
      (invite) => {
        if (!invite) {
          waitingInviteRef.current = null;
          setWaitingInvite(null);
          return;
        }
        const currentTarget = activeEntryRef.current;
        if (invite.status === 'accepted') {
          waitingInviteRef.current = null;
          setWaitingInvite(null);
          onDuelStartedRef.current(invite.duelId, currentTarget);
        } else if (invite.status === 'declined') {
          waitingInviteRef.current = null;
          setWaitingInvite(null);
          setStatusMessage({
            kind: 'error',
            text: `${currentTarget.nickname} duel taklifini rad etdi.`,
          });
        } else if (invite.status === 'expired' || invite.status === 'cancelled') {
          waitingInviteRef.current = null;
          setWaitingInvite(null);
          setStatusMessage({ kind: 'info', text: 'Duel taklifi bekor qilindi.' });
        }
      }
    );
    return () => unsub();
  }, [waitingInvite]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotionRef.current || e.pointerType === 'touch') return;
    const outer = cardOuterRef.current;
    if (!outer) return;
    const rect = outer.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = (e.clientX - rect.left) / rect.width; // 0..1
    const ny = (e.clientY - rect.top) / rect.height; // 0..1
    const clampedX = Math.max(0, Math.min(1, nx));
    const clampedY = Math.max(0, Math.min(1, ny));

    pendingTiltRef.current = {
      rx: (0.5 - clampedY) * 7.5,
      ry: (clampedX - 0.5) * 9,
      gx: clampedX * 100,
      gy: clampedY * 100,
    };

    if (rafTiltRef.current === null) {
      rafTiltRef.current = requestAnimationFrame(() => {
        rafTiltRef.current = null;
        const target = cardOuterRef.current;
        const glare = glareRef.current;
        const tilt = pendingTiltRef.current;
        if (!target || !tilt) return;
        target.classList.add('is-tilting');
        target.style.transform = `perspective(1150px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translate3d(0, 0, 0)`;
        if (glare) {
          glare.style.opacity = '1';
          glare.style.background = isGoldCrimsonAura
            ? `radial-gradient(360px circle at ${tilt.gx.toFixed(1)}% ${tilt.gy.toFixed(1)}%, rgba(255, 230, 0, 0.16), rgba(255, 42, 109, 0.08) 40%, transparent 72%)`
            : `radial-gradient(360px circle at ${tilt.gx.toFixed(1)}% ${tilt.gy.toFixed(1)}%, rgba(0, 245, 255, 0.16), rgba(255, 230, 0, 0.06) 40%, transparent 72%)`;
        }
      });
    }
  };

  const handlePointerLeave = () => {
    const outer = cardOuterRef.current;
    const glare = glareRef.current;
    if (outer) {
      outer.classList.remove('is-tilting');
      outer.style.transform = '';
    }
    if (glare) {
      glare.style.opacity = '0';
    }
  };

  const handleCopyPlayerId = () => {
    void copyTextSafely(displayPlayerId).then((ok) => {
      if (!ok) return;
      setCopiedId(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(false), 1800);
    });
  };

  const handleSearchById = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeShortId(searchIdInput);
    if (!isValidShortPlayerId(clean)) {
      setStatusMessage({
        kind: 'error',
        text: 'Iltimos, to‘liq 4 xonali ID kiriting (masalan: 6603).',
      });
      return;
    }

    setSearchLoading(true);
    setStatusMessage(null);
    const found = await firebaseService.lookupPlayerProfileByShortId(clean);
    setSearchLoading(false);

    if (!found) {
      setStatusMessage({
        kind: 'error',
        text: `#${clean} — ID topilmadi. Raqamni tekshirib qayta urinib ko‘ring.`,
      });
      return;
    }

    pendingSearchToastUidRef.current = found.uid;
    setActiveEntry(found);
    setSearchIdInput('');
    setBanConfirm(false);
    setStatusMessage({
      kind: 'success',
      text: `${found.nickname} (#${clean}) profili yuklandi!`,
    });
    onSelectPlayer?.(found);
  };

  const handleChallengeDuel = async () => {
    if (isSelf || duelBusy) return;
    setDuelBusy(true);
    setStatusMessage(null);
    const res = await firebaseService.sendDuelInvite(localProgress, activeEntry);
    setDuelBusy(false);
    if (!res.ok || !res.invite) {
      setStatusMessage({
        kind: 'error',
        text: res.error ?? '1v1 Duel taklifini yuborib bo‘lmadi.',
      });
      return;
    }
    setWaitingInvite(res.invite);
    setStatusMessage({
      kind: 'info',
      text: `${activeEntry.nickname} javobi kutilmoqda...`,
    });
  };

  const handleCancelDuelInvite = async () => {
    if (!waitingInvite) return;
    await firebaseService.cancelDuelInvite(
      waitingInvite.toUid,
      waitingInvite.id,
      waitingInvite.duelId
    );
    setWaitingInvite(null);
    setStatusMessage({ kind: 'info', text: 'Duel taklifi bekor qilindi.' });
  };

  const handleConfirmBan = async () => {
    if (!isAdmin || isSelf || banBusy || targetIsAdmin || targetIsOwner) return;
    setBanBusy(true);
    setStatusMessage(null);
    const res = await firebaseService.banUser(activeEntry.uid, activeEntry.nickname, {
      shortId: displayPlayerId,
      adminShortId: localProgress.playerId,
    });
    setBanBusy(false);
    if (!res.ok) {
      setStatusMessage({ kind: 'error', text: res.error ?? 'Bloklashda xatolik yuz berdi.' });
      return;
    }
    onBanned(activeEntry.uid);
  };

  const handleClose = () => {
    const pending = waitingInviteRef.current;
    if (pending) {
      waitingInviteRef.current = null;
      void firebaseService.cancelDuelInvite(
        pending.toUid,
        pending.id,
        pending.duelId
      );
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center p-2.5 sm:p-4 ios-glass-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="liquid-profile-stage my-auto w-full max-w-[490px]">
        <div
          ref={cardOuterRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="player-profile-title"
          data-testid="player-profile-modal"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className={`liquid-glass-outer ${
            isGoldCrimsonAura ? 'liquid-glass-aura-gold' : 'liquid-glass-aura-cyan'
          }`}
        >
          <div
            className={`liquid-glass-surface max-h-[92dvh] flex flex-col ${
              isGoldCrimsonAura ? 'liquid-glass-surface-gold' : 'liquid-glass-surface-cyan'
            }`}
          >
            {/* Animated Holographic Shimmer Sweep */}
            <div
              aria-hidden="true"
              className={`liquid-glass-holo-sweep ${
                isGoldCrimsonAura ? 'liquid-glass-holo-sweep-gold' : ''
              }`}
            />
            {/* Pointer-Reactive Specular Glare */}
            <div ref={glareRef} aria-hidden="true" className="liquid-glass-glare" />

            {/* Top Utility Bar: Title + Live 4-Digit ID Search + Close */}
            <div className="relative z-10 px-4 pt-3.5 pb-3 border-b border-white/18 bg-white/[0.04] space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles
                    className={`w-4 h-4 shrink-0 ${
                      isGoldCrimsonAura ? 'text-[#FFE600]' : 'text-cyan-300'
                    }`}
                  />
                  <span
                    id="player-profile-title"
                    className={`font-display font-bold text-xs sm:text-sm tracking-[0.14em] truncate ${
                      isGoldCrimsonAura ? 'text-[#FFE600]' : 'text-white'
                    }`}
                  >
                    PROFIL VIZITKASI
                  </span>
                  {hydratingLive && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300/80 shrink-0" />
                  )}
                </div>

                <button
                  type="button"
                  data-testid="profile-close-btn"
                  onClick={handleClose}
                  aria-label="Yopish"
                  className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full ios-glass-btn text-white transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Sleek Neon 4-Digit ID Lookup Bar */}
              <form
                onSubmit={(e) => void handleSearchById(e)}
                className="flex items-center gap-2"
                data-testid="profile-id-search-form"
              >
                <div className="relative flex-1 min-w-0">
                  <Search
                    className={`w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                      isGoldCrimsonAura ? 'text-amber-300' : 'text-cyan-300'
                    }`}
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    data-testid="profile-id-search-input"
                    value={searchIdInput}
                    onChange={(e) =>
                      setSearchIdInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="ID BO‘YICHA QIDIRISH (4 xonali)..."
                    className={`ios-glass-input w-full pl-9 pr-3 py-2 min-h-[38px] text-xs font-mono-num text-white transition-colors ${
                      isGoldCrimsonAura
                        ? 'border-amber-300/45 focus:border-[#FFE600]'
                        : 'border-white/28 focus:border-cyan-300'
                    }`}
                  />
                </div>
                <button
                  type="submit"
                  data-testid="profile-id-search-btn"
                  disabled={searchLoading || searchIdInput.length < 4}
                  className={`px-4 py-2 min-h-[38px] rounded-full ios-glass-btn font-display font-bold text-[11px] tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap text-white ${
                    isGoldCrimsonAura ? 'ios-glass-btn-amber' : 'ios-glass-btn-cyan'
                  }`}
                >
                  {searchLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>{searchLoading ? 'IZLANMOQDA' : 'QIDIRISH'}</span>
                </button>
              </form>
            </div>

            {/* Scrollable Body */}
            <div className="relative z-10 flex-1 min-h-0 p-4 space-y-3.5 overflow-y-auto cyber-scroll">
              {/* Toast / Status Feedback */}
              {statusMessage && (
                <div
                  data-testid="profile-status-toast"
                  className={`ios-glass-subcard px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
                    statusMessage.kind === 'error'
                      ? 'border-rose-300/55 bg-rose-500/20 text-white'
                      : statusMessage.kind === 'success'
                      ? 'border-emerald-300/55 bg-emerald-500/20 text-white'
                      : 'border-cyan-300/50 bg-cyan-500/18 text-white'
                  }`}
                >
                  <span>{statusMessage.text}</span>
                  <button
                    type="button"
                    onClick={() => setStatusMessage(null)}
                    className="text-white/75 hover:text-white cursor-pointer shrink-0"
                    aria-label="Xabarni yopish"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* HERO IDENTITY HEADER: Glowing Avatar Frame + Bold 3D Nickname + Copyable 4-Digit ID + Badges */}
              <div className="liquid-glass-block p-3.5 flex items-center gap-3.5">
                {/* Glowing Avatar Frame + Floating Companion */}
                <div className="relative flex items-center gap-2 shrink-0">
                  <div className="relative">
                    <div
                      aria-hidden="true"
                      className={`liquid-avatar-ring pointer-events-none absolute -inset-1.5 rounded-2xl blur-md ${
                        isGoldCrimsonAura
                          ? 'bg-gradient-to-tr from-[#FFE600]/65 via-rose-500/55 to-amber-300/60'
                          : 'bg-gradient-to-tr from-cyan-400/60 via-sky-400/45 to-[#FFE600]/50'
                      }`}
                    />
                    <div
                      className={`relative w-[66px] h-[66px] rounded-[20px] flex items-center justify-center border ios-glass-subcard ${
                        isGoldCrimsonAura ? 'border-[#FFE600]/80' : 'border-cyan-300/75'
                      }`}
                    >
                      <FighterIcon classId={fighterDef.id} color={fighterDef.color} size={42} />
                      {/* Online status dot */}
                      <span
                        title={activeEntry.isOnline ? 'Hozir onlayn' : 'Oflayn'}
                        className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-black/70 ${
                          activeEntry.isOnline ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-white/40'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Nickname, 4-Digit ID Pill & Glowing Badges */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2
                      data-testid="profile-nickname"
                      className={`font-display font-bold text-xl sm:text-2xl leading-tight tracking-wide truncate ${
                        isGoldCrimsonAura ? 'nick-3d-gold' : 'nick-3d-cyan'
                      }`}
                    >
                      {activeEntry.nickname}
                    </h2>
                  </div>

                  {/* Permanent 4-Digit ID Pill + One-Tap Copy */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="profile-copy-id-btn"
                      onClick={handleCopyPlayerId}
                      title="4 xonali ID raqamini nusxalash"
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ios-glass-btn font-mono-num text-[11px] font-bold transition-all cursor-pointer ${
                        copiedId
                          ? 'ios-glass-btn-emerald text-emerald-100'
                          : isGoldCrimsonAura
                          ? 'ios-glass-btn-amber text-[#FFE600]'
                          : 'ios-glass-btn-cyan text-white'
                      }`}
                    >
                      <span>ID: #{displayPlayerId}</span>
                      {copiedId ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-300 shrink-0" />
                          <span className="text-[10px] tracking-wider">NUSXALANDI</span>
                        </>
                      ) : (
                        <Copy className="w-3 h-3 opacity-85 shrink-0" />
                      )}
                    </button>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono-num font-bold border backdrop-blur-md ${
                        activeEntry.isOnline
                          ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-200'
                          : 'bg-white/10 border-white/25 ios-text-secondary'
                      }`}
                    >
                      {activeEntry.isOnline ? '● ONLAYN' : '○ OFLAYN'}
                    </span>
                  </div>

                  {/* Special Glowing Badges (OWNER #6603, ADMIN, ZAVOYEVATEL, SIZ) */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {showAdminBadge && (
                      <span
                        data-testid="profile-admin-badge"
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-display font-bold tracking-wider border ${
                          targetIsOwner
                            ? 'bg-gradient-to-r from-[#FFE600]/28 to-rose-500/28 border-[#FFE600]/80 text-[#FFE600] shadow-[0_0_12px_rgba(255,230,0,0.3)]'
                            : 'bg-amber-400/22 border-amber-300/70 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.25)]'
                        }`}
                      >
                        <Crown className="w-3 h-3 shrink-0" />
                        <span>{targetIsOwner ? 'OWNER #6603' : 'ADMIN'}</span>
                      </span>
                    )}

                    {activeEntry.isZavoyevatel && (
                      <span
                        data-testid="profile-zavoyevatel-badge"
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-display font-bold tracking-wider bg-gradient-to-r from-rose-500/30 via-[#FFE600]/25 to-amber-400/30 border border-[#FFE600]/75 text-[#FFE600] shadow-[0_0_12px_rgba(255,42,109,0.3)]"
                      >
                        <Flame className="w-3 h-3 shrink-0 text-rose-300" />
                        <span>
                          {(activeEntry.zavoyevatelCount ?? 0) >= 2
                            ? `ZAVOYEVATEL ×${activeEntry.zavoyevatelCount}`
                            : 'ZAVOYEVATEL'}
                        </span>
                      </span>
                    )}

                    {isSelf && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold bg-cyan-400/20 border border-cyan-300/50 text-cyan-100">
                        SIZNING PROFILINGIZ
                      </span>
                    )}
                    <FloatingCompanionBadge
                      companionId={activeCompanionDef.id}
                      compact
                      showNewBadge={
                        isSelf &&
                        compProgress.owned.includes('cyber_falcon') &&
                        !compProgress.cyberFalconClaimedBadge
                      }
                      onClick={
                        isSelf && onOpenCompanions
                          ? () => {
                              onClose();
                              onOpenCompanions();
                            }
                          : undefined
                      }
                      testId="profile-companion-badge"
                    />
                  </div>
                </div>
              </div>

              {/* BLOCK 1: UNVON VA RIVOJLANISH (Bronza -> ZAVOYEVATEL) */}
              <div
                data-testid="profile-rank-block"
                className="liquid-glass-block p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {rankInfo.bannerKey ? (
                      <RankTitleBanner
                        bannerKey={rankInfo.bannerKey}
                        fighterId={fighterDef.id}
                        label={rankInfo.shortName}
                        size="sm"
                      />
                    ) : (
                      <RankBadgeIcon
                        tier={rankInfo.current.tier}
                        color={rankInfo.current.color}
                        size={28}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-[10px] ios-text-secondary uppercase tracking-widest font-mono-num">
                        UNVON VA REYTING
                      </div>
                      <div
                        className="font-display font-bold text-sm sm:text-base truncate"
                        style={{ color: rankDetail.isZavoyevatel ? '#FFE600' : rankDetail.color }}
                      >
                        {rankDetail.currentName}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono-num font-bold text-sm text-white">
                      {rankDetail.currentRp.toLocaleString('en-US')} RP
                    </div>
                    <div className="font-mono-num text-[10px] ios-text-secondary">
                      {rankDetail.isZavoyevatel
                        ? 'MAKSIMAL UNVON ★'
                        : rankDetail.remainingRp > 0
                        ? `${rankDetail.nextName} gacha: -${rankDetail.remainingRp.toLocaleString('en-US')} RP`
                        : 'TOP 5 ZAVOYEVATEL NOMZODI'}
                    </div>
                  </div>
                </div>

                {/* Progress Bar: Bronza -> ZAVOYEVATEL */}
                <div className="space-y-1">
                  <div className="h-2.5 w-full rounded-full bg-white/10 border border-white/20 overflow-hidden p-[1px]">
                    <div
                      data-testid="profile-rank-progress-bar"
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, rankDetail.overallProgressPct)}%`,
                        background: rankDetail.isZavoyevatel
                          ? 'linear-gradient(90deg, #ff2a6d 0%, #ff9900 50%, #ffe600 100%)'
                          : isGoldCrimsonAura
                          ? 'linear-gradient(90deg, #ff2a6d 0%, #ffe600 100%)'
                          : 'linear-gradient(90deg, #00f5ff 0%, #38bdf8 60%, #ffe600 100%)',
                        boxShadow: rankDetail.isZavoyevatel
                          ? '0 0 12px rgba(255, 230, 0, 0.6)'
                          : '0 0 10px rgba(0, 245, 255, 0.5)',
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono-num ios-text-secondary">
                    <span>Bronza (0)</span>
                    <span className={rankDetail.isZavoyevatel ? 'text-[#FFE600] font-bold' : 'text-cyan-200'}>
                      {rankDetail.overallProgressPct}%
                    </span>
                    <span className="text-[#FFE600]/90">
                      Zavoyevatel ({ZAVOYEVATEL_MIN_RP.toLocaleString('en-US')})
                    </span>
                  </div>
                </div>
              </div>

              {/* BLOCK 2: JANG STATISTIKASI (Wins / Matches / Win Rate % + Economy & Record) */}
              <div data-testid="profile-combat-stats" className="grid grid-cols-3 gap-2">
                <div className="liquid-glass-block p-2.5 text-center">
                  <div className="flex items-center justify-center gap-1 text-[10px] ios-text-secondary uppercase tracking-wider">
                    <Trophy className="w-3 h-3 text-amber-300" />
                    <span>G‘ALABA</span>
                  </div>
                  <div
                    data-testid="profile-stat-wins"
                    className="font-mono-num font-bold text-lg text-amber-300 mt-0.5"
                  >
                    {winStats.wins.toLocaleString('en-US')}
                  </div>
                </div>

                <div className="liquid-glass-block p-2.5 text-center">
                  <div className="flex items-center justify-center gap-1 text-[10px] ios-text-secondary uppercase tracking-wider">
                    <Swords className="w-3 h-3 text-cyan-300" />
                    <span>O‘YINLAR</span>
                  </div>
                  <div
                    data-testid="profile-stat-matches"
                    className="font-mono-num font-bold text-lg text-white mt-0.5"
                  >
                    {winStats.matches.toLocaleString('en-US')}
                  </div>
                </div>

                <div className="liquid-glass-block p-2.5 text-center">
                  <div className="text-[10px] ios-text-secondary uppercase tracking-wider">
                    G‘ALABA %
                  </div>
                  <div
                    data-testid="profile-stat-winrate"
                    className={`font-mono-num font-bold text-lg mt-0.5 ${
                      winStats.winRatePct >= 60
                        ? 'text-emerald-300'
                        : winStats.winRatePct >= 35
                        ? 'text-cyan-300'
                        : 'text-white'
                    }`}
                  >
                    {winStats.winRatePct}%
                  </div>
                </div>
              </div>

              {/* Secondary Resources & Armor Strip */}
              <div className="grid grid-cols-3 gap-2">
                <div className="liquid-glass-block px-3 py-2 flex items-center justify-between gap-1.5">
                  <span className="text-[10px] ios-text-secondary">TO‘LQIN</span>
                  <strong className="font-mono-num text-xs text-cyan-200">
                    #{activeEntry.bestWave ?? 0}
                  </strong>
                </div>
                <div className="liquid-glass-block px-3 py-2 flex items-center justify-between gap-1">
                  <TonCrystalIcon size={13} />
                  <strong className="font-mono-num text-xs text-amber-300 truncate">
                    {(activeEntry.totalTon ?? 0).toLocaleString('en-US')}
                  </strong>
                </div>
                <div className="liquid-glass-block px-3 py-2 flex items-center justify-between gap-1">
                  <UcCrystalIcon size={13} />
                  <strong className="font-mono-num text-xs text-purple-200 truncate">
                    {(activeEntry.uc ?? 0).toLocaleString('en-US')}
                  </strong>
                </div>
              </div>

              {/* BLOCK 3: GARAJ KO‘RGAZMASI (Owned/Active Hypercars & Bentley 1★–4★) + Kopus */}
              <div
                data-testid="profile-garage-showcase"
                className="liquid-glass-block p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Car
                      className={`w-4 h-4 ${
                        isGoldCrimsonAura ? 'text-[#FFE600]' : 'text-cyan-300'
                      }`}
                    />
                    <span className="font-display font-bold text-xs tracking-wider text-white">
                      GARAJ KO‘RGAZMASI
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {(activeEntry.carIdCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-300/45 text-[10px] font-mono-num font-bold text-purple-200">
                        <Ticket className="w-2.5 h-2.5" />
                        {activeEntry.carIdCount} CAR ID
                      </span>
                    )}
                    <span className="font-mono-num text-[10px] ios-text-secondary">
                      {garageItems.length} ta mashina
                    </span>
                  </div>
                </div>

                {garageItems.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {garageItems.map((car) => (
                      <div
                        key={car.id}
                        data-testid={`garage-car-${car.id}`}
                        className={`relative ios-glass-subcard p-2.5 transition-colors flex items-center gap-2.5 ${
                          car.isEquipped
                            ? 'border-[#FFE600]/70 shadow-[0_0_16px_rgba(255,230,0,0.18)]'
                            : 'border-white/20'
                        }`}
                      >
                        <div
                          className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]"
                          style={{
                            backgroundColor: `${car.accentColor}22`,
                            borderColor: `${car.accentColor}65`,
                          }}
                        >
                          <HypercarIcon color={car.accentColor} size={22} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span
                              className="font-display font-bold text-xs truncate"
                              style={{ color: car.accentColor }}
                            >
                              {car.name}
                            </span>
                            {car.isEquipped && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-display font-bold bg-[#FFE600] text-[#06080f] shrink-0">
                                FAOL
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1 mt-1">
                            <span className="text-[10px] font-mono-num ios-text-secondary truncate">
                              {car.isBentley ? 'BENTLEY' : 'GIPERKAR'}
                            </span>
                            <span
                              className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold text-[#FFE600] shrink-0"
                              aria-label={`${car.starLevel} yulduz`}
                            >
                              {Array.from({ length: 4 }, (_, idx) => (
                                <Star
                                  key={idx}
                                  className={`w-3 h-3 ${
                                    idx < car.starLevel
                                      ? 'fill-[#FFE600] text-[#FFE600]'
                                      : 'text-white/25'
                                  }`}
                                />
                              ))}
                              <span className="ml-0.5 text-[10px]">{car.starLevel}★</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="ios-glass-subcard border-dashed border-white/25 px-3 py-2.5 text-center text-[11px] ios-text-secondary">
                    Hozircha Giperkar yoki Bentley yo‘q · Bonus Pass va Bentley Kaysda oling
                  </div>
                )}

                {/* Equipped Fighter, Kopus Armor & Companion Footer Line */}
                <div className="pt-1.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 ios-text-secondary">
                    <Shield className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span>Jangchi:</span>
                    <strong style={{ color: fighterDef.color }}>{fighterDef.name}</strong>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <KopusArmorIcon color={kopusStats.def.color} size={15} />
                    <span className="font-mono-num text-sky-200 font-bold">
                      {kopusStats.def.name} · Lv.{kopusStats.level}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CompanionVectorIcon companionId={activeCompanionDef.id} size={16} />
                    <span className="font-display font-bold" style={{ color: activeCompanionDef.color }}>
                      {activeCompanionDef.name}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded-full text-[9px] font-mono-num font-bold border border-white/20 bg-white/10"
                      style={{ color: activeCompanionDef.accentColor }}
                    >
                      {activeCompanionDef.abilityBadge}
                    </span>
                    {isSelf && onOpenCompanions && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCompanions();
                        }}
                        className="text-[10px] font-mono-num text-cyan-200 underline decoration-cyan-300/60 cursor-pointer ml-1"
                      >
                        Almashtirish ›
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Waiting Duel Invite Banner */}
              {waitingInvite && (
                <div
                  data-testid="duel-waiting-banner"
                  className="ios-glass-subcard border-amber-300/60 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 text-xs text-amber-100">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
                    <span>{activeEntry.nickname} javobi kutilmoqda...</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCancelDuelInvite()}
                    className="px-3 py-1.5 rounded-full ios-glass-btn text-[11px] text-white cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                </div>
              )}

              {/* Actions: 1v1 Duel & Admin Ban */}
              <div className="space-y-2 pt-0.5">
                {!isSelf && !waitingInvite && (
                  <button
                    type="button"
                    data-testid="challenge-duel-btn"
                    disabled={duelBusy}
                    onClick={() => void handleChallengeDuel()}
                    className="w-full py-3 min-h-[46px] rounded-full ios-glass-btn ios-glass-btn-amber disabled:opacity-60 text-white font-display font-bold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    {duelBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Swords className="w-4 h-4 text-[#FFE600]" />
                    )}
                    <span>{duelBusy ? 'YUBORILMOQDA...' : '1v1 DUELGA CHAQIRISH'}</span>
                  </button>
                )}

                {isAdmin && !isSelf && !targetIsAdmin && !targetIsOwner && (
                  <div className="pt-1">
                    {!banConfirm ? (
                      <button
                        type="button"
                        data-testid="admin-ban-btn"
                        onClick={() => setBanConfirm(true)}
                        className="w-full py-2.5 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-rose text-rose-100 font-display font-bold text-xs tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        <Ban className="w-4 h-4" />
                        <span>BAN BERISH / BLOKLASH (ADMIN)</span>
                      </button>
                    ) : (
                      <div
                        data-testid="admin-ban-confirm"
                        className="ios-glass-subcard border-rose-400/65 bg-rose-950/55 p-3.5 space-y-2.5"
                      >
                        <p className="text-xs text-white leading-relaxed">
                          Haqiqatan ham <strong>{activeEntry.nickname}</strong> (#{displayPlayerId}) o‘yinchisini butunlay bloklamoqchimisiz?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setBanConfirm(false)}
                            className="py-2 rounded-full ios-glass-btn text-xs text-white cursor-pointer"
                          >
                            Bekor qilish
                          </button>
                          <button
                            type="button"
                            data-testid="admin-ban-confirm-btn"
                            disabled={banBusy}
                            onClick={() => void handleConfirmBan()}
                            className="py-2 rounded-full ios-glass-btn ios-glass-btn-rose disabled:opacity-60 text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {banBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" />
                            )}
                            <span>HA, BLOKLASH</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
