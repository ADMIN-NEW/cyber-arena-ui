import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Crown, Loader2, LogIn, PlusCircle, Swords, Users, Wifi, WifiOff, X } from 'lucide-react';
import { COOP_MAX_PLAYERS, FIGHTER_CLASSES } from '../game/constants';
import { firebaseService } from '../game/firebase';
import {
  copyTextSafely,
  formatCloudBadgeText,
  getCoopSpawnPoint,
  getRankForPoints,
  isOwnerPlayerId,
  isPublicAdminBadgeVisible,
  sanitizeNickname,
} from '../game/rules';
import type {
  CloudStatus,
  CoopPlayerSync,
  CoopRoomState,
  FighterClassId,
  LeaderboardEntry,
  SavedProgress,
} from '../game/types';
import { FighterIcon } from './FighterIcon';

export interface LiveDuelMatchOpponent {
  uid: string;
  nickname: string;
  equippedFighter: FighterClassId;
  rankPoints: number;
  rankTier: number;
}

interface MultiplayerModalProps {
  localProgress: SavedProgress;
  localUid: string;
  cloudStatus: CloudStatus;
  pingMs: number;
  onStartCoop: (roomCode: string, isHost: boolean) => void;
  onStartDuel: (duelId: string, isChallenger: boolean, opponent: LiveDuelMatchOpponent) => void;
  onSelectPlayer?: (entry: LeaderboardEntry) => void;
  onClose: () => void;
}

type LobbyTab = 'create' | 'join' | 'pvp';

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  localProgress,
  localUid,
  cloudStatus,
  pingMs,
  onStartCoop,
  onStartDuel,
  onSelectPlayer,
  onClose,
}) => {
  const [tab, setTab] = useState<LobbyTab>('create');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [pvpSearching, setPvpSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [roomState, setRoomState] = useState<CoopRoomState | null>(null);
  const startedRef = useRef(false);
  const pvpCleanupRef = useRef<(() => void) | null>(null);
  const pvpCancelledRef = useRef(false);
  const mountedRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (cloudStatus === 'connected') {
      setError((prev) =>
        prev && (prev.includes('OFFLINE') || prev.includes('Firebase')) ? null : prev
      );
    }
  }, [cloudStatus]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      pvpCancelledRef.current = true;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (pvpCleanupRef.current) {
        pvpCleanupRef.current();
        pvpCleanupRef.current = null;
      }
      void firebaseService.leaveDuelMatchmakingQueue();
    };
  }, []);

  const buildLocalProfile = (slotIndex = 0): CoopPlayerSync => {
    const spawn = getCoopSpawnPoint(slotIndex);
    return {
      uid: localUid,
      playerId: localProgress.playerId,
      nickname: sanitizeNickname(localProgress.nickname) || `O‘yinchi-${localProgress.playerId || localUid.slice(-4)}`,
      x: spawn.x,
      y: spawn.y,
      angle: -Math.PI / 2,
      hullAngle: -Math.PI / 2,
      equippedFighter: localProgress.equippedFighter,
      winterTheme: localProgress.winterTheme,
      hp: FIGHTER_CLASSES[localProgress.equippedFighter].maxHp,
      maxHp: FIGHTER_CLASSES[localProgress.equippedFighter].maxHp,
      shield: FIGHTER_CLASSES[localProgress.equippedFighter].baseShield,
      maxShield: Math.max(50, FIGHTER_CLASSES[localProgress.equippedFighter].baseShield),
      downed: false,
      reviveProgress: 0,
      shootSeq: 0,
      shootAngle: -Math.PI / 2,
      weaponKind: FIGHTER_CLASSES[localProgress.equippedFighter].weaponKind,
      rankPoints: localProgress.rankPoints,
      rankTier: getRankForPoints(localProgress.rankPoints, Boolean(localProgress.isZavoyevatel)).current.tier,
      isAdmin: firebaseService.isShortIdAdmin(localProgress.playerId),
      adminVisible: typeof localProgress.adminVisible === 'boolean' ? localProgress.adminVisible : true,
      slotIndex,
      kills: 0,
      updatedAt: Date.now(),
    };
  };

  useEffect(() => {
    if (!roomCode) return;
    const unsub = firebaseService.subscribeCoopRoom(roomCode, (room) => {
      setRoomState(room);
      if (room && room.status === 'playing' && !startedRef.current) {
        startedRef.current = true;
        onStartCoop(roomCode, isHost);
      }
    });
    return () => unsub();
  }, [roomCode, isHost, onStartCoop]);

  const stopPvpSearch = () => {
    pvpCancelledRef.current = true;
    if (pvpCleanupRef.current) {
      pvpCleanupRef.current();
      pvpCleanupRef.current = null;
    }
    setPvpSearching(false);
    void firebaseService.leaveDuelMatchmakingQueue();
  };

  const handleClose = () => {
    stopPvpSearch();
    if (roomCode && !startedRef.current) {
      void firebaseService.leaveCoopRoom(roomCode, isHost);
    }
    onClose();
  };

  const handleCreateRoom = async () => {
    stopPvpSearch();
    setError(null);
    setBusy(true);
    const profile = buildLocalProfile(0);
    const res = await firebaseService.createCoopRoom(profile);
    setBusy(false);
    if (!res.ok || !res.roomCode) {
      setError(res.error ?? 'Xona yaratib bo‘lmadi.');
      return;
    }
    const activeUid = firebaseService.getUid();
    setRoomState({
      roomCode: res.roomCode,
      hostUid: activeUid,
      guestUid: null,
      maxPlayers: COOP_MAX_PLAYERS,
      status: 'waiting',
      createdAt: Date.now(),
      players: {
        [activeUid]: { ...profile, uid: activeUid },
      },
    });
    setIsHost(true);
    setRoomCode(res.roomCode);
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    stopPvpSearch();
    setError(null);
    setBusy(true);
    const profile = buildLocalProfile(1);
    const res = await firebaseService.joinCoopRoom(joinInput, profile);
    setBusy(false);
    if (!res.ok || !res.roomCode) {
      setError(res.error ?? 'Xonaga kirib bo‘lmadi.');
      return;
    }
    const activeUid = firebaseService.getUid();
    setRoomState((prev) =>
      prev ?? {
        roomCode: res.roomCode!,
        hostUid: '',
        guestUid: activeUid,
        maxPlayers: COOP_MAX_PLAYERS,
        status: 'waiting',
        createdAt: Date.now(),
        players: {
          [activeUid]: { ...profile, uid: activeUid },
        },
      }
    );
    setIsHost(false);
    setRoomCode(res.roomCode);
  };

  const handleStartLivePvpQueue = async () => {
    pvpCancelledRef.current = false;
    setError(null);
    setPvpSearching(true);
    const cleanup = await firebaseService.joinDuelMatchmakingQueue(
      localProgress,
      (match) => {
        if (startedRef.current || pvpCancelledRef.current || !mountedRef.current) return;
        startedRef.current = true;
        setPvpSearching(false);
        pvpCleanupRef.current = null;
        onStartDuel(match.duelId, match.isChallenger, match.opponent);
      },
      (errMsg) => {
        if (!mountedRef.current || pvpCancelledRef.current) return;
        setError(errMsg);
        setPvpSearching(false);
        pvpCleanupRef.current = null;
      }
    );
    if (pvpCancelledRef.current || !mountedRef.current) {
      cleanup();
      void firebaseService.leaveDuelMatchmakingQueue();
      return;
    }
    if (!startedRef.current) {
      pvpCleanupRef.current = cleanup;
    } else {
      cleanup();
    }
  };

  const handleLaunchMatch = async () => {
    if (!roomCode || !isHost) return;
    startedRef.current = true;
    await firebaseService.startCoopMatch(roomCode);
    onStartCoop(roomCode, true);
  };

  const handleCopyCode = () => {
    if (!roomCode) return;
    void copyTextSafely(roomCode).then((ok) => {
      if (!ok || !mountedRef.current) return;
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const playersList = roomState?.players
    ? Object.values(roomState.players)
        .filter((p): p is CoopPlayerSync => Boolean(p && p.uid))
        .sort((a, b) => {
          const sa = a.uid === roomState.hostUid ? 0 : (a.slotIndex ?? 99);
          const sb = b.uid === roomState.hostUid ? 0 : (b.slotIndex ?? 99);
          return sa - sb;
        })
    : [];
  const maxPlayers = Math.max(COOP_MAX_PLAYERS, roomState?.maxPlayers ?? COOP_MAX_PLAYERS);
  const hasPartner = playersList.some((p) => p.uid !== localUid);
  const isRoomFull = playersList.length >= maxPlayers;

  return (
    <div className="fixed inset-0 z-40 flex justify-center p-3 sm:p-5 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="coop-title"
        data-testid="multiplayer-modal"
        className="my-auto w-full max-w-md max-h-[92dvh] flex flex-col ios-glass-modal border-cyan-300/45 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl ios-glass-subcard border-cyan-300/40 shrink-0">
              <Users className="w-5 h-5 text-cyan-300 shrink-0" />
            </div>
            <div>
              <h2 id="coop-title" className="font-display font-bold text-base sm:text-lg text-white">
                KO‘P O‘YINCHI · 100% JONLI
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] font-mono-num">
                {cloudStatus === 'connected' ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <Wifi className="w-3 h-3" />
                    {formatCloudBadgeText('connected', pingMs)} · Botlarsiz
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 ios-text-secondary">
                    <WifiOff className="w-3 h-3" />
                    {formatCloudBadgeText(cloudStatus, pingMs)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleClose();
            }}
            aria-label="Yopish"
            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full ios-glass-btn text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto cyber-scroll p-4 sm:p-5 space-y-4">
          {!roomCode ? (
            <>
              {/* Tabs: Create Co-op, Join Co-op, Live 1v1 PvP Queue */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full ios-glass-subcard border-white/20">
                <button
                  type="button"
                  data-testid="coop-tab-create"
                  onClick={() => {
                    stopPvpSearch();
                    setTab('create');
                    setError(null);
                  }}
                  className={`py-2.5 px-2 rounded-full font-display font-bold text-[11px] tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    tab === 'create'
                      ? 'ios-glass-btn ios-glass-btn-cyan text-white'
                      : 'ios-glass-interactive ios-text-secondary hover:text-white border border-transparent'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>XONA YARATISH</span>
                </button>
                <button
                  type="button"
                  data-testid="coop-tab-join"
                  onClick={() => {
                    stopPvpSearch();
                    setTab('join');
                    setError(null);
                  }}
                  className={`py-2.5 px-2 rounded-full font-display font-bold text-[11px] tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    tab === 'join'
                      ? 'ios-glass-btn ios-glass-btn-cyan text-white'
                      : 'ios-glass-interactive ios-text-secondary hover:text-white border border-transparent'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>KIRISH</span>
                </button>
                <button
                  type="button"
                  data-testid="coop-tab-pvp"
                  onClick={() => {
                    setTab('pvp');
                    setError(null);
                  }}
                  className={`py-2.5 px-2 rounded-full font-display font-bold text-[11px] tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    tab === 'pvp'
                      ? 'ios-glass-btn ios-glass-btn-amber text-[#FFE600]'
                      : 'ios-glass-interactive text-amber-200/80 hover:text-amber-100 border border-transparent'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                  <span>1v1 DUEL</span>
                </button>
              </div>

              {tab === 'create' ? (
                <div className="ios-glass-card p-4 space-y-3 text-center">
                  <p className="text-xs ios-text-secondary leading-relaxed">
                    4 xonali maxsus xona kodi yarating va do‘stlaringizga yuboring. Bir xonada <strong className="text-cyan-200">{COOP_MAX_PLAYERS} tagacha</strong> o‘yinchi birga jang qila oladi!
                  </p>
                  <button
                    type="button"
                    data-testid="create-room-submit"
                    disabled={busy}
                    onClick={handleCreateRoom}
                    className="w-full py-3 min-h-[46px] rounded-full ios-glass-btn ios-glass-btn-cyan disabled:opacity-60 text-white font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
                    <span>{busy ? 'YARATILMOQDA...' : 'YANGI XONA YARATISH'}</span>
                  </button>
                </div>
              ) : tab === 'join' ? (
                <form
                  onSubmit={handleJoinRoom}
                  className="ios-glass-card p-4 space-y-3"
                >
                  <label className="block text-xs ios-text-secondary">
                    Do‘stingiz bergan 4 xonali xona kodini kiriting:
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    data-testid="join-room-input"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Masalan: 4829"
                    className="ios-glass-input w-full px-3.5 py-2.5 font-mono-num text-lg text-center tracking-[0.35em] text-white"
                  />
                  <button
                    type="submit"
                    data-testid="join-room-submit"
                    disabled={busy || joinInput.length < 4}
                    className="w-full py-3 min-h-[46px] rounded-full ios-glass-btn ios-glass-btn-emerald disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                    <span>{busy ? 'ULANILMOQDA...' : 'XONAGA KIRISH'}</span>
                  </button>
                </form>
              ) : (
                <div className="ios-glass-card border-amber-300/40 p-4 space-y-3 text-center">
                  <p className="text-xs ios-text-secondary leading-relaxed">
                    Haqiqiy jonli raqib bilan <strong className="text-amber-300">1v1 PvP Duel</strong>.
                    O‘yinda sun’iy intellekt botlari mutlaqo o‘chirilgan — faqat haqiqiy o‘yinchilar ulanadi.
                  </p>

                  {pvpSearching ? (
                    <div
                      data-testid="pvp-queue-waiting-banner"
                      className="ios-glass-subcard border-amber-300/55 p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-center gap-2 text-xs font-display font-bold text-amber-300">
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>JONLI O&apos;YINCHI KUTILMOQDA... (BOTLAR YO&apos;Q)</span>
                      </div>
                      <button
                        type="button"
                        data-testid="pvp-queue-cancel-btn"
                        onClick={stopPvpSearch}
                        className="w-full py-2.5 rounded-full ios-glass-btn text-white font-display font-bold text-xs cursor-pointer"
                      >
                        BEKOR QILISH
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="pvp-queue-start-btn"
                      onClick={() => void handleStartLivePvpQueue()}
                      className="w-full py-3 min-h-[46px] rounded-full ios-glass-btn ios-glass-btn-amber text-[#FFE600] font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Swords className="w-4 h-4 shrink-0" />
                      <span>JONLI RAQIB IZLASH (1v1)</span>
                    </button>
                  )}
                </div>
              )}

              {error && (
                <div
                  data-testid="coop-error"
                  className="ios-glass-subcard bg-rose-500/20 border-rose-400/55 px-3.5 py-2.5 text-xs text-white"
                >
                  {error}
                </div>
              )}
            </>
          ) : (
            /* Active Room Waiting Lobby */
            <div className="space-y-4">
              <div className="ios-glass-card border-cyan-300/45 p-4 text-center space-y-2">
                <div className="text-[11px] ios-text-secondary uppercase tracking-wider">Xona Kodi</div>
                <div className="flex items-center justify-center gap-3">
                  <span
                    data-testid="coop-room-code-display"
                    className="font-mono-num font-bold text-3xl tracking-[0.25em] text-cyan-200"
                  >
                    {roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="p-2.5 rounded-full ios-glass-btn text-white cursor-pointer"
                    title="Kodni nusxalash"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Connected Players (1/5 .. 5/5) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs ios-text-secondary font-medium">
                  <span>Xonadagi o‘yinchilar ({playersList.length}/{maxPlayers}):</span>
                  <span
                    data-testid="coop-player-capacity"
                    className="font-mono-num text-[11px] font-bold text-cyan-200"
                  >
                    {playersList.length}/{maxPlayers}
                  </span>
                </div>
                {playersList.map((p, idx) => {
                  const def = FIGHTER_CLASSES[p.equippedFighter] ?? FIGHTER_CLASSES.uchburchak;
                  const showAdmin = isPublicAdminBadgeVisible(p.isAdmin, p.adminVisible);
                  const isRoomHost = p.uid === roomState?.hostUid;
                  const displaySlot = (typeof p.slotIndex === 'number' ? p.slotIndex : idx) + 1;
                  const handleOpenLobbyProfile = () => {
                    if (!onSelectPlayer) return;
                    const rankInfo = getRankForPoints(p.rankPoints ?? 0, Boolean(p.isZavoyevatel));
                    onSelectPlayer({
                      uid: p.uid,
                      playerId: p.playerId,
                      shortId: p.playerId,
                      nickname: p.nickname,
                      equippedFighter: def.id,
                      equippedVehicle: p.equippedVehicle ?? null,
                      vehicleLevel: p.vehicleLevel ?? 0,
                      winterTheme: p.winterTheme,
                      rankPoints: p.rankPoints ?? 0,
                      rankTier: p.rankTier ?? rankInfo.current.tier,
                      rankName: p.isZavoyevatel ? rankInfo.shortName : rankInfo.subLabel,
                      isZavoyevatel: Boolean(p.isZavoyevatel),
                      totalTon: p.uid === localUid ? localProgress.totalTon : 0,
                      uc: p.uid === localUid ? (localProgress.uc ?? 0) : 0,
                      bestWave: p.uid === localUid ? localProgress.bestWave : 0,
                      realWins: p.uid === localUid ? (localProgress.realWins ?? 0) : 0,
                      matchesPlayed: p.uid === localUid ? (localProgress.matchesPlayed ?? 0) : 0,
                      vehicles: p.uid === localUid ? localProgress.vehicles : undefined,
                      kopus: p.uid === localUid ? localProgress.kopus : undefined,
                      isAdmin: Boolean(p.isAdmin),
                      adminVisible: p.adminVisible,
                      updatedAt: p.updatedAt ?? Date.now(),
                      isOnline: true,
                    });
                  };
                  return (
                    <button
                      type="button"
                      key={p.uid}
                      onClick={handleOpenLobbyProfile}
                      className="w-full text-left flex items-center justify-between ios-glass-subcard ios-glass-interactive px-3.5 py-2.5 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-400/15 border border-cyan-300/35 text-cyan-200 shrink-0">
                          {displaySlot}
                        </span>
                        <FighterIcon classId={def.id} color={def.color} size={26} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                            <span className="truncate">
                              {p.nickname} {p.uid === localUid ? '(Siz)' : ''}
                            </span>
                            {isRoomHost && (
                              <span className="px-1.5 py-0.5 rounded-full bg-emerald-400/18 border border-emerald-300/45 text-[9px] font-display font-bold text-emerald-200 shrink-0">
                                EGASI
                              </span>
                            )}
                            {p.playerId && (
                              <span className="font-mono-num text-[11px] text-cyan-200 shrink-0">
                                #{p.playerId}
                              </span>
                            )}
                            {showAdmin && (
                              <span
                                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border text-[9px] font-display font-bold shrink-0 ${
                                  isOwnerPlayerId(p.playerId)
                                    ? 'bg-[#FFE600]/22 border-[#FFE600]/75 text-[#FFE600]'
                                    : 'bg-amber-400/22 border-amber-300/60 text-amber-200'
                                }`}
                              >
                                <Crown className="w-2.5 h-2.5" />
                                {isOwnerPlayerId(p.playerId) ? 'OWNER' : 'ADMIN'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px]" style={{ color: def.color }}>
                            {def.name} · Profilni ko‘rish ›
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono-num text-emerald-300 shrink-0">TAYYOR ✓</span>
                    </button>
                  );
                })}

                {!isRoomFull && (
                  <div className="flex items-center justify-center gap-2 ios-glass-subcard border-dashed border-white/25 px-3 py-2.5 text-xs ios-text-secondary text-center">
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-300 shrink-0" />
                    <span>
                      {playersList.length === 1
                        ? `Do‘stlaringiz ${roomCode} kodi bilan ulanishi kutilmoqda (${playersList.length}/${maxPlayers})...`
                        : `Yana ${maxPlayers - playersList.length} ta o‘yinchi ${roomCode} kodi bilan qo‘shilishi mumkin (${playersList.length}/${maxPlayers})`}
                    </span>
                  </div>
                )}
              </div>

              {isHost ? (
                <button
                  type="button"
                  data-testid="coop-start-match-btn"
                  onClick={handleLaunchMatch}
                  className="w-full py-3.5 min-h-[48px] rounded-full ios-glass-btn ios-glass-btn-cyan text-white font-display font-bold text-sm cursor-pointer"
                >
                  {hasPartner
                    ? `BIRGALIKDA JANGNI BOSHLASH (${playersList.length}/${maxPlayers})!`
                    : 'HOZIR BOSHLASH (DO‘STLAR KIRSA QO‘SHILADI)'}
                </button>
              ) : (
                <div className="text-center text-xs text-cyan-200 py-2">
                  Xona egasi o‘yinni boshlashi kutilmoqda...
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
