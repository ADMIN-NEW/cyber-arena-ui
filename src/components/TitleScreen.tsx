import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Crown,
  Edit3,
  Film,
  Gift,
  KeyRound,
  Settings,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Ticket,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  CHRISTMAS_BGM_DEFAULT_VOLUME,
  DEFAULT_KOPUS_PROGRESS,
  FIGHTER_CLASSES,
  SEASON_DURATION_MS,
  SNOWY_GIFT_MAX_HP,
  WELCOME_YELLOW_COINS,
  ZAVOYEVATEL_MIN_RP,
  ZAVOYEVATEL_MIN_WINS,
} from '../game/constants';
import {
  computeBentleyCaseState,
  computeBonusPassState,
  copyTextSafely,
  formatBentleyCountdown,
  formatCloudBadgeText,
  formatCooldownHms,
  formatHoursMinutesShort,
  formatMmSs,
  formatSeasonCountdown,
  formatSeasonDurationLabel,
  getCompanionDef,
  getDailyRewardStatus,
  getEventRemainingMs,
  getKopusStats,
  getRankForPoints,
  getRemainingRpToAs,
  getRemainingRpToGlobalChampion,
  getVehicleStats,
  getZavaWindowRemainingMs,
  isAdminPlayerId,
  isEventAvailable,
  isOwnerPlayerId,
  isPublicAdminBadgeVisible,
  isZavoyevatelTop5Frozen,
  isZavaWindowActive,
  normalizeCompanionProgress,
  sanitizeNickname,
} from '../game/rules';
import type {
  BentleyCaseMeta,
  BonusPassMeta,
  CloudStatus,
  CompanionProgress,
  DailyRewardsProgress,
  FighterClassId,
  GraphicsMode,
  KopusProgress,
  SeasonMeta,
  SnowyGiftMeta,
  VehicleProgress,
  ZavoyevatelMeta,
} from '../game/types';
import {
  FighterIcon,
  GiftBoxIcon,
  HypercarIcon,
  KopusArmorIcon,
  RankBadgeIcon,
  TonCrystalIcon,
  UcCrystalIcon,
} from './FighterIcon';
import { CompanionVectorIcon, FloatingCompanionBadge } from './CompanionIcon';
import { LiquidAudioControl } from './LiquidAudioControl';
import { RankTitleBanner } from './RankTitleBanner';

interface TitleScreenProps {
  playerId: string;
  isAdmin?: boolean;
  adminVisible: boolean;
  nickname: string;
  welcomeBonusClaimed: boolean;
  cloudStatus: CloudStatus;
  pingMs: number;
  equippedClass: FighterClassId;
  kopus?: KopusProgress;
  vehicles?: VehicleProgress;
  companions?: CompanionProgress;
  totalTon: number;
  ucBalance?: number;
  carIdCount?: number;
  bestWave: number;
  graphicsMode: GraphicsMode;
  winterTheme: boolean;
  rankPoints: number;
  realWins?: number;
  isZavoyevatel?: boolean;
  zavoyevatelMeta?: ZavoyevatelMeta | null;
  seasonMeta?: SeasonMeta | null;
  bonusPassMeta?: BonusPassMeta | null;
  bentleyCaseMeta?: BentleyCaseMeta | null;
  snowyGiftMeta?: SnowyGiftMeta | null;
  dailyRewards?: DailyRewardsProgress | null;
  eventNextAvailableAt: number;
  muted: boolean;
  bgmEnabled?: boolean;
  bgmVolume?: number;
  onSaveNickname: (name: string) => { bonusGranted: number };
  onStart: () => void;
  onStartEvent: () => void;
  onStartSnowyGift: () => void;
  onOpenShop: () => void;
  onOpenCompanions?: () => void;
  onOpenBonusPass?: () => void;
  onOpenSupercar?: () => void;
  onOpenBentleyCase?: () => void;
  onOpenDailyRewards?: () => void;
  onOpenPromoCode?: () => void;
  onOpenLeaderboard: () => void;
  onOpenMultiplayer: () => void;
  onOpenRanks: () => void;
  onOpenTransfer: () => void;
  onOpenAdminPanel: () => void;
  onOpenOwnProfile?: () => void;
  onOpenSettings: () => void;
  onOpenTrailer?: () => void;
  onToggleMute: () => void;
  onChangeBgmVolume?: (nextVolume: number) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  playerId,
  isAdmin: isAdminProp,
  adminVisible,
  nickname,
  welcomeBonusClaimed,
  cloudStatus,
  pingMs,
  equippedClass,
  kopus,
  vehicles,
  companions,
  totalTon,
  ucBalance = 0,
  carIdCount = 0,
  bestWave,
  graphicsMode,
  winterTheme,
  rankPoints,
  realWins = 0,
  isZavoyevatel = false,
  zavoyevatelMeta = null,
  seasonMeta = null,
  bonusPassMeta = null,
  bentleyCaseMeta = null,
  snowyGiftMeta = null,
  dailyRewards = null,
  eventNextAvailableAt,
  muted,
  bgmEnabled = true,
  bgmVolume = CHRISTMAS_BGM_DEFAULT_VOLUME,
  onSaveNickname,
  onStart,
  onStartEvent,
  onStartSnowyGift,
  onOpenShop,
  onOpenCompanions,
  onOpenBonusPass,
  onOpenSupercar,
  onOpenBentleyCase,
  onOpenDailyRewards,
  onOpenPromoCode,
  onOpenLeaderboard,
  onOpenMultiplayer,
  onOpenRanks,
  onOpenTransfer,
  onOpenAdminPanel,
  onOpenOwnProfile,
  onOpenSettings,
  onOpenTrailer,
  onToggleMute,
  onChangeBgmVolume,
}) => {
  const activeDef = FIGHTER_CLASSES[equippedClass] ?? FIGHTER_CLASSES.uchburchak;
  const kopusStats = getKopusStats(kopus ?? DEFAULT_KOPUS_PROGRESS);
  const vehicleStats = getVehicleStats(vehicles);
  const compProgress = normalizeCompanionProgress(companions);
  const activeCompanion = getCompanionDef(compProgress.equipped);
  const needsCyberFalconClaim =
    compProgress.owned.includes('cyber_falcon') && !compProgress.cyberFalconClaimedBadge;
  const rankInfo = getRankForPoints(rankPoints, isZavoyevatel);
  const remainingToAs = getRemainingRpToAs(rankPoints);
  const remainingToZav = getRemainingRpToGlobalChampion(rankPoints);
  const safeWins = Math.max(0, Math.floor(realWins));
  const isOwner = isOwnerPlayerId(playerId);
  const isAdmin =
    isOwner || (typeof isAdminProp === 'boolean' ? isAdminProp : isAdminPlayerId(playerId));
  const showAdminBadge = isPublicAdminBadgeVisible(isAdmin, adminVisible);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [editingNick, setEditingNick] = useState<boolean>(() => !nickname);
  const [nickInput, setNickInput] = useState<string>(nickname);
  const [bonusBanner, setBonusBanner] = useState<string | null>(null);
  const [idCopied, setIdCopied] = useState(false);
  const bonusBannerTimerRef = useRef<number | null>(null);
  const idCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (bonusBannerTimerRef.current !== null) window.clearTimeout(bonusBannerTimerRef.current);
      if (idCopyTimerRef.current !== null) window.clearTimeout(idCopyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setNickInput(nickname);
    if (!nickname) {
      setEditingNick(true);
    }
  }, [nickname]);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    eventNextAvailableAt,
    snowyGiftMeta?.nextOpenAt,
    zavoyevatelMeta?.cycleEndsAt,
    seasonMeta?.seasonEndsAt,
    bentleyCaseMeta?.endsAt,
  ]);

  const eventReady = isEventAvailable(eventNextAvailableAt, nowMs);
  const remainingMs = getEventRemainingMs(eventNextAvailableAt, nowMs);
  const cooldownLabel = formatCooldownHms(remainingMs);

  const zavaWindowOpen = isZavaWindowActive(zavoyevatelMeta, nowMs);
  const zavaWindowRemainingMs = getZavaWindowRemainingMs(zavoyevatelMeta, nowMs);
  const seasonNum = seasonMeta?.seasonNumber ?? 1;
  const seasonDurationLabel = formatSeasonDurationLabel(seasonMeta?.durationMs);
  const seasonRemainingMs = Math.max(
    0,
    (seasonMeta?.seasonEndsAt ?? nowMs + (seasonMeta?.durationMs ?? SEASON_DURATION_MS)) - nowMs
  );
  const bpState = computeBonusPassState(bonusPassMeta, nowMs);
  const bcState = computeBentleyCaseState(bentleyCaseMeta, nowMs);

  const snowyStatus = snowyGiftMeta?.status ?? 'open';
  const snowyHp = snowyGiftMeta?.currentHp ?? SNOWY_GIFT_MAX_HP;
  const snowyMaxHp = snowyGiftMeta?.maxHp ?? SNOWY_GIFT_MAX_HP;
  const snowyHpPct = Math.max(0, Math.min(100, (snowyHp / Math.max(1, snowyMaxHp)) * 100));
  const snowyNextMs = Math.max(0, (snowyGiftMeta?.nextOpenAt ?? 0) - nowMs);
  const snowyOpen = snowyStatus === 'open' && snowyHp > 0;
  const snowyTimerLabel = snowyNextMs > 3600_000 ? formatCooldownHms(snowyNextMs) : formatMmSs(snowyNextMs);
  const dailyStatus = getDailyRewardStatus(dailyRewards, nowMs);
  const dailyCooldownLabel = formatCooldownHms(dailyStatus.remainingMs);

  const handleNicknameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeNickname(nickInput);
    if (!clean) return;
    const { bonusGranted } = onSaveNickname(clean);
    setEditingNick(false);
    if (bonusGranted > 0) {
      setBonusBanner(`Akkaunt yaratildi! +${bonusGranted} ta sariq tanga berildi!`);
      if (bonusBannerTimerRef.current !== null) window.clearTimeout(bonusBannerTimerRef.current);
      bonusBannerTimerRef.current = window.setTimeout(() => setBonusBanner(null), 4500);
    }
  };

  return (
    <div className="mobile-title-root relative z-20 min-h-[100dvh] w-full flex flex-col justify-between px-3 pt-3 sm:px-5 sm:pt-5 lg:px-6 lg:pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] ios-scroll-container ios-hud-shadow">
      {/* Top Bar: Floating iOS Liquid Glass Header Pills */}
      <div className="mobile-top-bar flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="mobile-top-stats ios-glass-pill flex flex-wrap items-center gap-2 sm:gap-2.5 text-[11px] sm:text-sm text-white pointer-events-auto px-3 sm:px-4 py-2">
          <button
            type="button"
            data-testid="title-ton-transfer-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenTransfer();
            }}
            title="TON ulashish (o‘tkazma)"
            className="ios-glass-btn ios-glass-btn-amber flex items-center gap-1.5 font-mono-num whitespace-nowrap px-2.5 py-1 rounded-full cursor-pointer"
          >
            <TonCrystalIcon size={15} />
            <span className="ios-text-secondary">Jami TON:</span>
            <strong data-testid="title-total-ton" className="text-amber-200">
              {totalTon.toLocaleString('en-US')}
            </strong>
            <ArrowRightLeft className="w-3 h-3 text-amber-200 shrink-0" />
          </button>

          <button
            type="button"
            data-testid="title-uc-balance-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              if (onOpenBonusPass) onOpenBonusPass();
              else onOpenShop();
            }}
            title="UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI · Bonus Pass bo‘limini ochish"
            className="ios-glass-btn ios-glass-btn-purple flex items-center gap-1.5 font-mono-num whitespace-nowrap px-2.5 py-1 rounded-full cursor-pointer"
          >
            <UcCrystalIcon size={15} />
            <strong data-testid="title-total-uc" className="text-purple-100">
              {ucBalance.toLocaleString('en-US')} UC
            </strong>
          </button>

          <span className="text-white/30" aria-hidden="true">·</span>
          <span className="font-mono-num whitespace-nowrap">
            <span className="ios-text-secondary">Rekord:</span>{' '}
            <strong className="text-cyan-200">{bestWave}</strong>
          </span>
          <span className="hidden sm:inline text-white/30" aria-hidden="true">·</span>
          <span className="hidden sm:inline font-mono-num text-cyan-100">
            {graphicsMode.toUpperCase()}
          </span>
          {winterTheme && (
            <>
              <span className="hidden md:inline text-white/30" aria-hidden="true">·</span>
              <span className="hidden md:inline-flex items-center gap-1 text-sky-200 font-medium text-xs">
                <Snowflake className="w-3.5 h-3.5" />
                Qish
              </span>
            </>
          )}
          <span className="text-white/30" aria-hidden="true">·</span>
          <span
            data-testid="cloud-status-badge"
            className={`inline-flex items-center gap-1.5 text-[11px] font-mono-num font-bold whitespace-nowrap px-2.5 py-0.5 rounded-full border ${
              cloudStatus === 'connected'
                ? 'text-emerald-200 bg-emerald-400/20 border-emerald-300/45'
                : cloudStatus === 'connecting'
                ? 'text-cyan-200 bg-cyan-400/15 border-cyan-300/40'
                : 'ios-text-secondary bg-white/10 border-white/25'
            }`}
          >
            {cloudStatus === 'offline' ? (
              <CloudOff className="w-3.5 h-3.5 text-white/60 shrink-0" />
            ) : (
              <Cloud className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{formatCloudBadgeText(cloudStatus, pingMs)}</span>
          </span>
        </div>

        <div className="mobile-top-actions pointer-events-auto flex items-center gap-2 shrink-0">
          {onOpenTrailer && (
            <button
              type="button"
              data-testid="open-trailer-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenTrailer();
              }}
              className="ios-glass-btn ios-glass-btn-amber flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full text-[#FFE600] text-[11px] sm:text-xs font-display font-bold whitespace-nowrap cursor-pointer"
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>TREYLER</span>
            </button>
          )}

          <LiquidAudioControl
            muted={muted}
            bgmVolume={bgmVolume}
            bgmEnabled={bgmEnabled}
            variant="lobby"
            onToggleMute={onToggleMute}
            onChangeVolume={(v) => onChangeBgmVolume?.(v)}
          />
        </div>
      </div>

      {/* Main Hero Lockup, Account, Rank Badge, Fighter Showcase & Game Mode Cards */}
      <div className="mobile-title-main my-auto py-2.5 w-full max-w-2xl pointer-events-auto space-y-2.5">
        <div>
          <svg
            viewBox="0 0 420 66"
            className="mobile-hero-svg w-full max-w-[340px] h-auto drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)]"
            role="img"
            aria-label="KIBER ARENA"
          >
            <path
              d="M8 10L26 10L34 20L26 30L8 30L2 20Z"
              fill="rgba(255,255,255,0.12)"
              stroke="#7dd3fc"
              strokeWidth="2.2"
            />
            <circle cx="18" cy="20" r="4" fill="#ff2a85" />
            <text
              x="48"
              y="32"
              fill="#ffffff"
              fontFamily="'Chakra Petch', sans-serif"
              fontWeight="700"
              fontSize="35"
              letterSpacing="2.5"
            >
              KIBER ARENA
            </text>
            <line x1="48" y1="42" x2="368" y2="42" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" />
            <text
              x="48"
              y="58"
              fill="rgba(255,255,255,0.78)"
              fontFamily="'Plus Jakarta Sans', sans-serif"
              fontWeight="500"
              fontSize="13.5"
              letterSpacing="0.8"
            >
              {winterTheme
                ? 'Qishki Kiber-Jang · Bulutli Akkaunt · Ko‘p O‘yinchi'
                : 'Taktik Geometrik Jang · Bulutli Akkaunt · Ko‘p O‘yinchi'}
            </text>
          </svg>
        </div>

        {/* Account Nickname Card */}
        <div
          data-testid="account-card"
          className={`mobile-account-card ios-glass-card px-4 py-3 ${
            !welcomeBonusClaimed ? 'border-amber-300/60' : ''
          }`}
        >
          {editingNick || !nickname ? (
            <form onSubmit={handleNicknameSubmit} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-white">
                    AKKAUNT VA TAXALLUS
                  </span>
                  {playerId && (
                    <span
                      data-testid="account-player-id"
                      className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-300/45 text-cyan-100"
                    >
                      ID: #{playerId}
                    </span>
                  )}
                  {showAdminBadge && (
                    <span
                      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-display font-bold border ${
                        isOwner
                          ? 'bg-[#FFE600]/25 border-[#FFE600]/75 text-[#FFE600]'
                          : 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                      }`}
                    >
                      <Crown className="w-2.5 h-2.5" />
                      {isOwner ? 'OWNER' : 'ADMIN'}
                    </span>
                  )}
                </div>
                {!welcomeBonusClaimed && (
                  <span className="inline-flex items-center gap-1 text-amber-200 font-mono-num font-bold">
                    <TonCrystalIcon size={13} />
                    <span>1 marta +{WELCOME_YELLOW_COINS} ta sariq tanga sovg‘a!</span>
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={18}
                  data-testid="nickname-input"
                  value={nickInput}
                  onChange={(e) => setNickInput(e.target.value)}
                  placeholder="Ismingiz yoki taxallusni yozing..."
                  className="ios-glass-input flex-1 min-h-[42px] px-3.5 py-1.5 text-sm"
                />
                <button
                  type="submit"
                  data-testid="save-nickname-btn"
                  disabled={!sanitizeNickname(nickInput)}
                  className="ios-glass-btn ios-glass-btn-amber px-4 py-2 min-h-[42px] rounded-full disabled:opacity-50 text-white font-display font-bold text-xs tracking-wide cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>
                    {!welcomeBonusClaimed
                      ? `SAQLASH (+${WELCOME_YELLOW_COINS} SARIQ TANGA)`
                      : 'SAQLASH'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <UserCheck className="w-4 h-4 text-cyan-200 shrink-0" />
                <span className="text-xs ios-text-secondary">Akkaunt:</span>
                <strong
                  data-testid="account-nickname-badge"
                  className="font-display text-sm text-white truncate"
                >
                  {nickname}
                </strong>
                {playerId && (
                  <button
                    type="button"
                    data-testid="account-player-id"
                    onClick={() => {
                      void copyTextSafely(playerId).then((ok) => {
                        if (!ok) return;
                        setIdCopied(true);
                        if (idCopyTimerRef.current !== null) window.clearTimeout(idCopyTimerRef.current);
                        idCopyTimerRef.current = window.setTimeout(() => setIdCopied(false), 1500);
                      });
                    }}
                    title="4 xonali ID raqamini nusxalash"
                    className="ios-glass-btn inline-flex items-center gap-1 font-mono-num text-[11px] font-bold px-2 py-0.5 rounded-full text-cyan-100 cursor-pointer"
                  >
                    <span>ID: #{playerId}</span>
                    {idCopied ? <Check className="w-2.5 h-2.5 text-emerald-300" /> : <Copy className="w-2.5 h-2.5" />}
                  </button>
                )}
                {showAdminBadge && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-display font-bold border ${
                      isOwner
                        ? 'bg-[#FFE600]/25 border-[#FFE600]/75 text-[#FFE600]'
                        : 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                    }`}
                  >
                    <Crown className="w-2.5 h-2.5" />
                    {isOwner ? 'OWNER' : 'ADMIN'}
                  </span>
                )}
                {bonusBanner && (
                  <span
                    data-testid="welcome-bonus-banner"
                    className="text-xs font-mono-num font-bold text-amber-200"
                  >
                    {bonusBanner}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <FloatingCompanionBadge
                  companionId={activeCompanion.id}
                  compact
                  showNewBadge={needsCyberFalconClaim}
                  onClick={onOpenCompanions}
                  testId="title-account-companion-badge"
                />
                {onOpenOwnProfile && (
                  <button
                    type="button"
                    data-testid="open-own-profile-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenOwnProfile();
                    }}
                    className="ios-glass-btn ios-glass-btn-cyan inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-display font-bold text-white cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-[#FFE600]" />
                    <span>PROFIL</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="edit-nickname-btn"
                  onClick={() => setEditingNick(true)}
                  className="ios-glass-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] ios-text-secondary hover:text-white cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>O‘zgartirish</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 24h Zava Window & 7-Day Season + 7-Day Bonus Pass Countdowns */}
        <div className="mobile-countdown-grid grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          <div
            data-testid="title-zavoyevatel-countdown"
            className={`ios-glass-subcard px-3 py-2 flex items-center gap-1.5 ${
              zavaWindowOpen ? 'border-amber-300/65' : 'border-white/25'
            }`}
          >
            <Crown className={`w-3.5 h-3.5 shrink-0 ${zavaWindowOpen ? 'text-[#FFE600]' : 'text-white/60'}`} />
            <span
              className={`font-mono-num text-[10px] sm:text-[10.5px] font-bold truncate ${
                zavaWindowOpen ? 'text-[#FFE600]' : 'text-white/80'
              }`}
            >
              {isZavoyevatelTop5Frozen(zavoyevatelMeta, nowMs)
                ? 'TOP 5 YANGILANMOQDA...'
                : zavaWindowOpen
                ? `ZAVA OYNASI (24h): ${formatHoursMinutesShort(zavaWindowRemainingMs)}`
                : 'ZAVA OYNASI: YOPIQ'}
            </span>
          </div>
          <div
            data-testid="title-season-countdown"
            className="ios-glass-subcard border-cyan-300/45 px-3 py-2 flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
            <span className="font-mono-num text-[10px] sm:text-[10.5px] font-bold text-cyan-100 truncate">
              SEZON #{seasonNum} ({seasonDurationLabel}): {formatSeasonCountdown(seasonRemainingMs)}
            </span>
          </div>
          <button
            type="button"
            data-testid="title-bonus-pass-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              if (onOpenBonusPass) onOpenBonusPass();
              else onOpenShop();
            }}
            className={`ios-glass-subcard ios-glass-interactive text-left px-3 py-2 flex items-center justify-between gap-1.5 cursor-pointer ${
              bpState.frozen ? 'border-sky-300/60' : 'border-purple-300/55'
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <Sparkles
                className={`w-3.5 h-3.5 shrink-0 ${
                  bpState.frozen ? 'text-sky-200' : 'text-rose-200'
                }`}
              />
              <span
                className={`font-mono-num text-[10px] sm:text-[10.5px] font-bold truncate ${
                  bpState.frozen ? 'text-sky-100' : 'text-purple-100'
                }`}
              >
                BONUS PASS #{bpState.cycleId}:{' '}
                {bpState.frozen ? 'MUZLATILGAN' : formatSeasonCountdown(bpState.remainingMs)}
              </span>
            </span>
          </button>
        </div>

        {/* Animated Sliding BENTLEY KAYS Entry Card */}
        {onOpenBentleyCase && (
          <button
            type="button"
            data-testid="open-bentley-case-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenBentleyCase();
            }}
            className={`mobile-bentley-card bentley-case-slide-in ios-glass-card ios-glass-interactive relative w-full text-left px-4 py-3 cursor-pointer flex flex-wrap items-center justify-between gap-2.5 overflow-hidden ${
              bcState.frozen
                ? 'border-sky-300/60'
                : bcState.archived
                ? 'border-rose-300/55'
                : 'border-amber-300/65'
            }`}
          >
            <span
              aria-hidden="true"
              className="bentley-case-pulse-ring pointer-events-none absolute inset-0 rounded-[22px] border border-amber-200/30"
            />
            <div className="relative flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-2xl bg-amber-400/20 border border-amber-300/50 shrink-0">
                <HypercarIcon color={bcState.frozen ? '#38bdf8' : '#fde047'} size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-display font-bold text-xs sm:text-sm text-amber-200 tracking-wide">
                    BENTLEY KAYS · RULETKA
                  </span>
                  {carIdCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-400/25 border border-purple-300/55 text-[10px] font-mono-num font-bold text-white">
                      <Ticket className="w-2.5 h-2.5 shrink-0" />
                      <span>{carIdCount}× CAR ID</span>
                    </span>
                  )}
                </div>
                <p className="text-[11px] ios-text-secondary truncate mt-0.5">
                  2× Bentley (GT Speed & Bentayga V8) · 100–1,500 TON & CAR ID · SUPER CAR bo‘limi
                </p>
              </div>
            </div>

            <div
              className={`relative shrink-0 px-3 py-1.5 rounded-full font-mono-num font-bold text-[11px] whitespace-nowrap border ${
                bcState.frozen
                  ? 'bg-sky-400/25 border-sky-300/60 text-sky-100'
                  : bcState.archived
                  ? 'bg-rose-400/25 border-rose-300/55 text-rose-100'
                  : 'bg-amber-400/25 border-amber-200/70 text-[#FFE600]'
              }`}
            >
              {bcState.frozen
                ? 'MUZLATILGAN'
                : bcState.archived
                ? 'ARXIVDA · SUPER CAR'
                : `OCHISH · ${formatBentleyCountdown(bcState.remainingMs)}`}
            </div>
          </button>
        )}

        {/* Clickable PUBG Rank Progress Card */}
        <button
          type="button"
          data-testid="rank-card"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenRanks();
          }}
          className="mobile-rank-card ios-glass-card ios-glass-interactive w-full text-left px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer"
          style={{ borderColor: rankInfo.isZavoyevatel ? 'rgba(255, 230, 0, 0.65)' : undefined }}
        >
          <div className="mobile-rank-card-body flex items-center gap-2.5 min-w-0">
            {rankInfo.bannerKey ? (
              <RankTitleBanner
                bannerKey={rankInfo.bannerKey}
                fighterId={equippedClass}
                label={rankInfo.shortName}
                sublabel={
                  nickname
                    ? `${nickname}${playerId ? ` · #${playerId}` : ''}`
                    : playerId
                    ? `ID: #${playerId}`
                    : undefined
                }
                size="md"
              />
            ) : (
              <RankBadgeIcon tier={rankInfo.current.tier} color={rankInfo.current.color} size={28} />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] ios-text-secondary uppercase tracking-wider font-mono-num">
                  UNVON:
                </span>
                <strong
                  className="font-display text-sm sm:text-base truncate"
                  style={{ color: rankInfo.isZavoyevatel ? '#FFE600' : rankInfo.current.color }}
                >
                  {rankInfo.fullName}
                </strong>
                <span
                  className="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-full border border-white/25"
                  style={{
                    color: rankInfo.isZavoyevatel ? '#FFE600' : rankInfo.current.color,
                    backgroundColor: rankInfo.current.badgeBg,
                  }}
                >
                  +{rankInfo.current.tonBonusPct}% TON
                </span>
                <span className="text-[10px] font-mono-num text-cyan-200 underline decoration-cyan-300/60">
                  Batafsil ›
                </span>
              </div>
              <div className="text-[11px] ios-text-secondary font-mono-num">
                {rankInfo.isZavoyevatel
                  ? 'VAQTINCHALIK: ZAVOYEVATEL MUDDATI / SEZON OXIRIGACHA ★'
                  : remainingToAs > 0
                  ? `AS (4,200 RP) gacha: ${remainingToAs.toLocaleString('en-US')} RP · G‘alaba: ${safeWins}/${ZAVOYEVATEL_MIN_WINS}`
                  : remainingToZav > 0
                  ? `ZAVOYEVATEL (${ZAVOYEVATEL_MIN_RP.toLocaleString('en-US')} RP): -${remainingToZav.toLocaleString('en-US')} RP · G‘alaba: ${safeWins}/${ZAVOYEVATEL_MIN_WINS}`
                  : `6,500+ RP · G‘alaba: ${safeWins}/${ZAVOYEVATEL_MIN_WINS} · Sezon TOP 5 → ZAVOYEVATEL + Cyber Falcon ★`}
              </div>
            </div>
          </div>

          <div className="mobile-rank-progress w-full sm:w-44">
            <div className="h-1.5 w-full bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-300 rounded-full"
                style={{
                  width: `${Math.round(rankInfo.progressRatio * 100)}%`,
                  backgroundColor: rankInfo.isZavoyevatel ? '#FFE600' : rankInfo.current.color,
                }}
              />
            </div>
          </div>
        </button>

        {/* Equipped Fighter, Kopus, Companion & Hypercar Showcase Card */}
        <div className="mobile-fighter-card ios-glass-card p-3.5 sm:p-4 space-y-2.5">
          <div className="mobile-fighter-top flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex items-center gap-1.5 shrink-0">
                <FighterIcon classId={activeDef.id} color={activeDef.color} size={34} />
                <button
                  type="button"
                  data-testid="title-fighter-companion-orb"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenCompanions?.();
                  }}
                  title={`${activeCompanion.name} — Hamrohni almashtirish`}
                  className="companion-float touch-pan-y w-8 h-8 rounded-full ios-glass-subcard flex items-center justify-center cursor-pointer ios-glass-interactive"
                  style={{
                    borderColor: `${activeCompanion.color}88`,
                    boxShadow: `0 4px 14px ${activeCompanion.glowRgba}`,
                  }}
                >
                  <CompanionVectorIcon companionId={activeCompanion.id} size={22} />
                </button>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm">
                  <strong className="font-display text-base" style={{ color: activeDef.color }}>
                    {activeDef.name}
                  </strong>
                  <span className="text-white/35" aria-hidden="true">·</span>
                  <span className="text-white font-medium truncate">{activeDef.role}</span>
                </div>
                <div className="text-xs ios-text-secondary">
                  Qurol: {activeDef.weaponLabel} · Hamroh:{' '}
                  <span style={{ color: activeCompanion.accentColor }}>
                    {activeCompanion.name} ({activeCompanion.abilityBadge})
                  </span>
                </div>
              </div>
            </div>

            <div className="mobile-equip-row flex flex-wrap items-center gap-2">
              {/* Active Kopus Armor Chip */}
              <div
                data-testid="title-kopus-badge"
                className="ios-glass-subcard border-sky-300/45 flex items-center gap-2 px-3 py-1.5"
              >
                <KopusArmorIcon color={kopusStats.def.color} size={20} />
                <div className="leading-tight">
                  <div className="text-[11px] font-display font-bold text-sky-100">
                    {kopusStats.def.name} · Lv.{kopusStats.level}
                  </div>
                  <div className="text-[10px] font-mono-num text-emerald-200">
                    -{kopusStats.damageReductionPct}% Zarar · +{kopusStats.bonusShield} Qalqon
                  </div>
                </div>
              </div>

              {/* Active Bonus Pass / Supercar Hypercar Chip */}
              <button
                type="button"
                data-testid="title-vehicle-badge"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const isSupercarEquipped =
                    vehicleStats.def?.id === 'bentley_gt_speed' ||
                    vehicleStats.def?.id === 'bentley_bentayga_v8';
                  if (isSupercarEquipped && onOpenSupercar) onOpenSupercar();
                  else if (onOpenBonusPass) onOpenBonusPass();
                  else onOpenShop();
                }}
                className="ios-glass-subcard ios-glass-interactive border-purple-300/45 flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer"
              >
                <HypercarIcon
                  color={vehicleStats.def ? vehicleStats.def.accentColor : '#d8b4fe'}
                  size={20}
                />
                <div className="leading-tight">
                  <div
                    className="text-[11px] font-display font-bold"
                    style={{ color: vehicleStats.def ? vehicleStats.def.accentColor : '#e9d5ff' }}
                  >
                    {vehicleStats.def
                      ? `${vehicleStats.def.name} · ${vehicleStats.level}★ (LVL ${vehicleStats.level})`
                      : 'GIPERKAR: TANLANMAGAN'}
                  </div>
                  <div className="text-[10px] font-mono-num ios-text-secondary">
                    {vehicleStats.def
                      ? `+${vehicleStats.speedBonus} Tezlik · -${vehicleStats.armorBonusPct}% Korpus${
                          vehicleStats.hasLvl4Trail
                            ? ' · HARAKAT IZI ★'
                            : vehicleStats.hasLvl3CyberTrail
                            ? ' · KIBER-IZ ★'
                            : ''
                        }`
                      : 'Bonus Pass → Kumush / Qizil V12'}
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div className="mobile-stat-bars flex flex-wrap items-center gap-4 text-[11px] text-white">
            {[
              { label: 'Tezlik', val: activeDef.statRatings.speed },
              { label: 'Kuch', val: activeDef.statRatings.power },
              { label: 'Zirh', val: activeDef.statRatings.armor },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center gap-1.5">
                <span className="ios-text-secondary">{stat.label}</span>
                <div className="flex items-center gap-0.5" aria-label={`${stat.label}: ${stat.val} / 5`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span
                      key={n}
                      className="inline-block w-2 h-2.5 rounded-full"
                      style={{
                        backgroundColor: n <= stat.val ? activeDef.color : 'rgba(255, 255, 255, 0.22)',
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SNOWY GIFT Timed Boss Mode (5,000,000 HP, 1-Hour Cycle) */}
        <button
          type="button"
          data-testid="snowy-gift-start-btn"
          disabled={!snowyOpen}
          onClick={(e) => {
            e.currentTarget.blur();
            if (snowyOpen) onStartSnowyGift();
          }}
          className={`mobile-event-card mobile-snowy-card ios-glass-card w-full text-left p-3.5 sm:p-4 flex flex-col gap-2 ${
            snowyOpen
              ? 'ios-glass-interactive border-sky-300/65 cursor-pointer'
              : 'opacity-75 cursor-not-allowed'
          }`}
        >
          <div className="mobile-event-row flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-2xl bg-sky-400/20 border border-sky-300/45 shrink-0">
                <Snowflake className="w-5 h-5 text-sky-200" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-xs sm:text-sm text-white tracking-wide truncate">
                  {snowyOpen
                    ? `SNOWY GIFT • OCHIQ! (JON: ${snowyHp.toLocaleString('en-US')} / ${snowyMaxHp.toLocaleString('en-US')})`
                    : `SNOWY GIFT • YOPIQ • OCHILISHIGA: ${snowyTimerLabel} QOLDI`}
                </div>
                <p className="text-[11px] ios-text-secondary mt-0.5 truncate">
                  5,000,000 HP Ulkan Qishki Quti · So‘nggi zarba: +1,500,000 TON · Top-3: +750,000 TON
                </p>
              </div>
            </div>

            <div
              className={`shrink-0 px-3.5 py-1.5 rounded-full font-display font-bold text-xs tracking-wide whitespace-nowrap border ${
                snowyOpen
                  ? 'bg-sky-400/30 border-sky-200/70 text-white'
                  : 'bg-white/10 border-white/25 ios-text-secondary font-mono-num'
              }`}
            >
              {snowyOpen ? 'O‘YNASH' : `YOPIQ (${snowyTimerLabel})`}
            </div>
          </div>

          {snowyOpen && (
            <div className="h-1.5 w-full bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-[#FFE600] transition-all duration-300 rounded-full"
                style={{ width: `${snowyHpPct}%` }}
              />
            </div>
          )}
        </button>

        {/* 6-Hour Cooldown Winter Gift Event Banner / Button */}
        <button
          type="button"
          data-testid="event-start-btn"
          disabled={!eventReady}
          onClick={(e) => {
            e.currentTarget.blur();
            if (eventReady) onStartEvent();
          }}
          className={`mobile-event-card mobile-winter-event-card ios-glass-card w-full text-left p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 ${
            eventReady
              ? 'ios-glass-interactive border-rose-300/60 cursor-pointer'
              : 'opacity-75 cursor-not-allowed'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-2xl bg-rose-400/20 border border-rose-300/45 shrink-0">
              <GiftBoxIcon size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-bold text-xs sm:text-sm text-white tracking-wide">
                  EVENT: QISHKI SOVG‘A VA TON OVCHISI
                </span>
              </div>
              <p className="text-[11px] sm:text-xs ios-text-secondary mt-0.5">
                3 bosqichli bayram jangi · Katta TON xazinasi va Sovg‘a Qutilari (RP berilmaydi)
              </p>
            </div>
          </div>

          <div
            className={`shrink-0 px-3.5 py-2 rounded-full font-display font-bold text-xs tracking-wide flex items-center gap-1.5 whitespace-nowrap border ${
              eventReady
                ? 'bg-rose-400/30 border-rose-200/70 text-white'
                : 'bg-white/10 border-white/25 ios-text-secondary font-mono-num'
            }`}
          >
            {eventReady ? (
              <span>TAYYOR! BOSHLASH</span>
            ) : (
              <>
                <Clock className="w-3.5 h-3.5 text-cyan-200" />
                <span>KEYINGI EVENT: {cooldownLabel}</span>
              </>
            )}
          </div>
        </button>
      </div>

      {/* Floating Pill-Shaped Bottom Navigation Dock & Hint */}
      <div className="w-full flex flex-col items-center sm:items-start gap-2 shrink-0 pt-2 pointer-events-auto">
        <nav
          aria-label="Asosiy boshqaruv paneli"
          data-testid="bottom-nav-dock"
          className="ios-glass-dock mobile-action-grid w-full max-w-4xl px-2.5 py-2 flex flex-wrap items-center gap-1.5 sm:gap-2"
        >
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="mobile-btn-primary ios-glass-btn ios-glass-btn-cyan flex-1 sm:flex-none px-5 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs sm:text-sm tracking-wide text-white cursor-pointer whitespace-nowrap"
          >
            O‘YINNI BOSHLASH
          </button>

          <button
            type="button"
            data-testid="open-multiplayer-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMultiplayer();
            }}
            className="mobile-action-btn ios-glass-btn ios-glass-btn-emerald flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs tracking-wide text-white cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4 shrink-0 text-emerald-200" />
            <span>KO‘P O‘YINCHI</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className="mobile-action-btn ios-glass-btn ios-glass-btn-amber flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs tracking-wide text-white cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4 shrink-0 text-amber-200" />
            <span>MAGAZIN</span>
          </button>

          {onOpenCompanions && (
            <button
              type="button"
              data-testid="open-companions-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCompanions();
              }}
              className={`mobile-action-btn ios-glass-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs tracking-wide text-white cursor-pointer whitespace-nowrap ${
                needsCyberFalconClaim ? 'ios-glass-btn-amber' : 'ios-glass-btn-purple'
              }`}
            >
              <CompanionVectorIcon companionId={activeCompanion.id} size={18} />
              <span>HAMROHLAR</span>
              {needsCyberFalconClaim && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#FFE600] text-[#06080f] font-mono-num text-[9px] font-bold">
                  YANGI!
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            data-testid="open-leaderboard-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            className="mobile-action-btn ios-glass-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs tracking-wide text-white cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 shrink-0 text-[#FFE600]" />
            <span>REYTING</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="mobile-action-btn ios-glass-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs tracking-wide text-white cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-4 h-4 shrink-0 text-cyan-200" />
            <span>NASTROYKA</span>
          </button>

          {onOpenDailyRewards && (
            <button
              type="button"
              data-testid="open-daily-rewards-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDailyRewards();
              }}
              className={`mobile-action-btn ios-glass-btn flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs tracking-wide cursor-pointer whitespace-nowrap ${
                dailyStatus.canClaim ? 'ios-glass-btn-amber' : ''
              }`}
            >
              <Gift className="w-4 h-4 shrink-0 text-[#FFE600]" />
              <span>KUNLIK SOVG‘A</span>
              <span
                className={`font-mono-num text-[10px] px-2 py-0.5 rounded-full ${
                  dailyStatus.canClaim
                    ? 'bg-[#FFE600] text-[#06080f] font-bold'
                    : 'bg-white/15 text-cyan-100 border border-white/25'
                }`}
              >
                {dailyStatus.canClaim ? 'TAYYOR!' : dailyCooldownLabel}
              </span>
            </button>
          )}

          {onOpenPromoCode && (
            <button
              type="button"
              data-testid="open-promo-code-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPromoCode();
              }}
              className="mobile-action-btn ios-glass-btn ios-glass-btn-cyan flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs tracking-wide text-white cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4 shrink-0 text-cyan-200" />
              <span>PROMO KOD</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              data-testid="open-admin-panel-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenAdminPanel();
              }}
              className="mobile-action-btn ios-glass-btn ios-glass-btn-amber flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-full font-display font-bold text-xs tracking-wide text-[#FFE600] cursor-pointer whitespace-nowrap"
            >
              <Crown className="w-4 h-4 shrink-0 text-[#FFE600]" />
              <span>{isOwner ? 'OWNER PANEL' : 'ADMIN PANEL'}</span>
            </button>
          )}
        </nav>

        <div className="mobile-control-hint text-center sm:text-left text-[11px] ios-text-secondary tracking-wide px-1">
          WASD / Joystik Harakat · Avto-nishon va Avto-otish · Space / Dash · E Nova · F Maxsus Qobiliyat · P Pauza
        </div>
      </div>
    </div>
  );
};
