import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  Gauge,
  Pause,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  CHRISTMAS_BGM_DEFAULT_VOLUME,
  EVENT_TOTAL_WAVES,
  KILLS_PER_COMBO_STEP,
  KOPUS_CLASSES,
  SNOWY_GIFT_MAX_HP,
  VEHICLE_CLASSES,
  ZAVOYEVATEL_MIN_RP,
} from '../game/constants';
import {
  copyTextSafely,
  formatCloudBadgeText,
  getCompanionDef,
  getRankForPoints,
  getRemainingRpToAs,
  getRemainingRpToGlobalChampion,
} from '../game/rules';
import type { CloudStatus, HudSnapshot } from '../game/types';
import { CompanionVectorIcon } from './CompanionIcon';
import {
  GiftBoxIcon,
  HeartCoreIcon,
  HypercarIcon,
  KopusArmorIcon,
  RankBadgeIcon,
  ShieldHexIcon,
  TonCrystalIcon,
  UcCrystalIcon,
} from './FighterIcon';
import { LiquidAudioControl } from './LiquidAudioControl';
import { RankTitleBanner } from './RankTitleBanner';

interface GameHudProps {
  hud: HudSnapshot;
  cloudStatus: CloudStatus;
  pingMs: number;
  bgmVolume?: number;
  bgmEnabled?: boolean;
  onToggleAutoAim: () => void;
  onToggleMute: () => void;
  onChangeBgmVolume?: (nextVolume: number) => void;
  onPause: () => void;
  onOpenRanks: () => void;
  onOpenTransfer: () => void;
  onTriggerDash: () => void;
  onTriggerNova: () => void;
  onTriggerVehicleAbility: () => void;
  onVirtualMove: (dx: number, dy: number) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  cloudStatus,
  pingMs,
  bgmVolume = CHRISTMAS_BGM_DEFAULT_VOLUME,
  bgmEnabled = true,
  onToggleAutoAim,
  onToggleMute,
  onChangeBgmVolume,
  onPause,
  onOpenRanks,
  onOpenTransfer,
  onTriggerDash,
  onTriggerNova,
  onTriggerVehicleAbility,
  onVirtualMove,
}) => {
  const [isTouchLayout, setIsTouchLayout] = useState(false);
  const [idCopied, setIdCopied] = useState(false);

  const [moveKnob, setMoveKnob] = useState({ x: 0, y: 0 });
  const moveRef = useRef<HTMLDivElement | null>(null);
  const movePointerId = useRef<number | null>(null);
  const idCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      const small = window.innerWidth < 820;
      setIsTouchLayout(Boolean(coarse || small || 'ontouchstart' in window));
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => {
      window.removeEventListener('resize', checkTouch);
      if (idCopyTimerRef.current !== null) window.clearTimeout(idCopyTimerRef.current);
    };
  }, []);

  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
  const ghostPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.ghostHp / hud.maxHp) * 100)) : 0;
  const shieldPct = hud.maxShield > 0 ? Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100)) : 0;

  const updateStick = (
    el: HTMLDivElement | null,
    clientX: number,
    clientY: number,
    maxR: number
  ) => {
    if (!el) return { nx: 0, ny: 0, kx: 0, ky: 0 };
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    return {
      nx: dist > 6 ? kx / maxR : 0,
      ny: dist > 6 ? ky / maxR : 0,
      kx,
      ky,
    };
  };

  const streakProgress = hud.comboKills % KILLS_PER_COMBO_STEP;
  const isTransitionBanner = hud.waveBannerKind === 'transition';
  const isBossBanner = hud.waveBannerKind === 'boss';
  const isEvent = hud.gameMode === 'event';
  const isSnowyGift = hud.gameMode === 'snowy_gift';
  const rankInfo = getRankForPoints(hud.rankPoints, hud.isZavoyevatel);
  const remainingToAs = getRemainingRpToAs(hud.rankPoints);
  const remainingToZav = getRemainingRpToGlobalChampion(hud.rankPoints);
  const snowyHp = hud.snowyGiftHp ?? SNOWY_GIFT_MAX_HP;
  const snowyMaxHp = hud.snowyGiftMaxHp ?? SNOWY_GIFT_MAX_HP;
  const snowyPct = Math.max(0, Math.min(100, (snowyHp / Math.max(1, snowyMaxHp)) * 100));
  const speedKmh = Math.max(0, Math.round(hud.speedKmh ?? 0));
  const speedPct = Math.max(0, Math.min(1, speedKmh / 480));
  const isTurboActive = (hud.vehicleAbilityActiveRatio ?? 0) > 0;
  const companionDef = getCompanionDef(hud.equippedCompanion);
  const wolfShieldMax = hud.companionShieldMax ?? 0;
  const wolfShieldCur = hud.companionShield ?? 0;
  const wolfShieldCd = Math.max(0, Math.ceil(hud.companionShieldCooldown ?? 0));
  const companionLiveStatus =
    companionDef.id === 'plasma_wolf'
      ? wolfShieldCur > 0
        ? `Qalqon: ${wolfShieldCur}/${wolfShieldMax || 50}`
        : `Zaryad: ${Math.max(1, wolfShieldCd)}s`
      : companionDef.id === 'spark_drone'
      ? hud.hp < hud.maxHp
        ? '+2% HP/sek · FAOL'
        : '+2% HP/sek'
      : companionDef.abilityBadge;

  return (
    <div className="mobile-hud-root fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4 ios-hud-shadow">
      {/* Top Perimeter Cluster */}
      <div className="mobile-hud-top flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Vitality, Shield, Dash, Kopus, Rank & Speedometer */}
        <div className="mobile-hud-left flex flex-col gap-1.5 order-1">
          <div className="mobile-hud-vitals ios-glass-card rounded-[22px] px-3 sm:px-3.5 py-2 sm:py-2.5 w-[154px] sm:w-64 space-y-1.5">
            <div>
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] mb-1">
                <span className="flex items-center gap-1 font-medium ios-text-secondary">
                  <HeartCoreIcon size={12} />
                  JON
                </span>
                <span className="font-mono-num font-bold text-white">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="relative h-2 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="absolute inset-0 bg-amber-300/65 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                  style={{ transform: `scaleX(${(ghostPct / 100).toFixed(4)})` }}
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-rose-500 to-pink-400 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                  style={{ transform: `scaleX(${(hpPct / 100).toFixed(4)})` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] mb-1">
                <span className="flex items-center gap-1 font-medium ios-text-secondary">
                  <ShieldHexIcon size={12} />
                  QALQON
                </span>
                <span className="font-mono-num font-bold text-lime-200">
                  {hud.shield}
                </span>
              </div>
              <div className="relative h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="absolute inset-0 bg-gradient-to-r from-lime-400 to-emerald-300 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                  style={{ transform: `scaleX(${(shieldPct / 100).toFixed(4)})` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-1.5 pt-0.5 text-[10px] sm:text-[11px] font-mono-num">
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <span className="text-cyan-200 font-semibold">DASH</span>
                <div className="h-1.5 flex-1 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full w-full bg-gradient-to-r from-cyan-400 to-sky-300 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.dashRatio)).toFixed(4)})` }}
                  />
                </div>
              </div>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerNova();
                }}
                className="pointer-events-auto flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-purple-400/20 border border-purple-300/40 text-purple-100 hover:border-purple-200 active:scale-[0.96] transition cursor-pointer whitespace-nowrap"
                title="Super Granata / Nova [E]"
              >
                <Zap className="w-3 h-3 shrink-0" />
                <span>NOVA {hud.novaCharges}</span>
              </button>
            </div>

            {/* Active Kopus Protection */}
            <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/15 text-[9px] sm:text-[10px] font-mono-num">
              <span className="flex items-center gap-1 text-sky-200 truncate">
                <KopusArmorIcon color={KOPUS_CLASSES[hud.kopusId]?.color ?? '#38bdf8'} size={11} />
                <span>Kopus Lv.{hud.kopusLevel}</span>
              </span>
              <span className="inline-flex items-center gap-0.5 text-emerald-200 font-bold whitespace-nowrap">
                <Shield className="w-2.5 h-2.5" />
                -{hud.armorReductionPct}% Zarar
              </span>
            </div>

            {hud.equippedVehicle && VEHICLE_CLASSES[hud.equippedVehicle] && (
              <div
                data-testid="hud-vehicle-badge"
                className="flex flex-col gap-1 pt-1 border-t border-white/15 text-[9px] sm:text-[10px] font-mono-num"
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="flex items-center gap-1 truncate font-bold"
                    style={{ color: VEHICLE_CLASSES[hud.equippedVehicle].accentColor }}
                  >
                    <HypercarIcon color={VEHICLE_CLASSES[hud.equippedVehicle].accentColor} size={11} />
                    <span className="truncate">{VEHICLE_CLASSES[hud.equippedVehicle].name}</span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-bold whitespace-nowrap border ${
                      (hud.vehicleLevel ?? 1) >= 4
                        ? 'bg-amber-400/20 border-amber-300/45 text-[#FFE600]'
                        : 'bg-white/10 border-white/20 text-cyan-100'
                    }`}
                  >
                    {hud.vehicleLevel ?? 1}★ · LVL {hud.vehicleLevel ?? 1}
                  </span>
                </div>
                {(hud.equippedVehicle === 'bentley_gt_speed' ||
                  hud.equippedVehicle === 'bentley_bentayga_v8') && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-vehicle-ability-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTriggerVehicleAbility();
                    }}
                    disabled={(hud.vehicleAbilityRatio ?? 1) < 1 && (hud.vehicleAbilityActiveRatio ?? 0) <= 0}
                    className={`ios-glass-interactive pointer-events-auto flex items-center justify-between gap-1.5 px-2 py-1 rounded-full border text-[9px] font-bold cursor-pointer whitespace-nowrap ${
                      isTurboActive
                        ? 'bg-amber-400/30 border-amber-200 text-white'
                        : (hud.vehicleAbilityRatio ?? 1) >= 1
                        ? 'bg-emerald-400/25 border-emerald-300/60 text-white'
                        : 'bg-white/5 border-white/20 ios-text-secondary'
                    }`}
                    title="Bentley Maxsus Qobiliyat [F]"
                  >
                    <span className="flex items-center gap-1 truncate">
                      <Sparkles className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">
                        {isTurboActive
                          ? 'FAOL TURBO!'
                          : `[F] ${VEHICLE_CLASSES[hud.equippedVehicle].abilityName || 'QOBILIYAT'}`}
                      </span>
                    </span>
                    <span className="tabular-nums shrink-0">
                      {isTurboActive
                        ? `${Math.ceil((hud.vehicleAbilityActiveRatio ?? 0) * 4)}s`
                        : (hud.vehicleAbilityRatio ?? 1) >= 1
                        ? 'TAYYOR'
                        : `${Math.round((hud.vehicleAbilityRatio ?? 0) * 100)}%`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Clickable Compact Rank & ZAVOYEVATEL Tracker Card */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-rank-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenRanks();
            }}
            className="mobile-hud-rank-btn ios-glass-card ios-glass-interactive pointer-events-auto w-[172px] sm:w-64 text-left rounded-[22px] px-2.5 sm:px-3 py-1.5 sm:py-2 flex flex-col gap-1 cursor-pointer"
            style={{ borderColor: rankInfo.isZavoyevatel ? 'rgba(255, 230, 0, 0.58)' : 'rgba(255, 255, 255, 0.28)' }}
            title="Unvonlar va mukofotlarni ko‘rish"
          >
            {rankInfo.bannerKey ? (
              <div className="flex items-center justify-between gap-1.5 w-full">
                <RankTitleBanner
                  bannerKey={rankInfo.bannerKey}
                  fighterId={hud.equippedFighter ?? 'uchburchak'}
                  label={rankInfo.shortName}
                  sublabel={
                    hud.playerNickname
                      ? `${hud.playerNickname}${hud.playerId ? ` · #${hud.playerId}` : ''}`
                      : hud.playerId
                      ? `ID: #${hud.playerId}`
                      : undefined
                  }
                  size="sm"
                />
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 w-full">
                <RankBadgeIcon tier={rankInfo.current.tier} color={rankInfo.current.color} size={18} />
                <div className="min-w-0 flex-1 leading-tight">
                  <div
                    className="font-display font-bold text-[10px] sm:text-[11px] truncate text-white"
                    style={{ color: rankInfo.current.color }}
                  >
                    {rankInfo.shortName}
                  </div>
                  <div className="font-mono-num text-[9px] sm:text-[10px] ios-text-secondary truncate">
                    {remainingToAs > 0
                      ? `As: -${remainingToAs.toLocaleString('en-US')} RP`
                      : remainingToZav > 0
                      ? `Zavoyevatel: -${remainingToZav.toLocaleString('en-US')} RP`
                      : `${ZAVOYEVATEL_MIN_RP.toLocaleString('en-US')}+ RP · 50+ g‘alaba · TOP 5`}
                  </div>
                </div>
              </div>
            )}
            {rankInfo.bannerKey && (
              <div className="font-mono-num text-[9px] sm:text-[10px] ios-text-secondary truncate w-full">
                {rankInfo.isZavoyevatel
                  ? 'ZAVOYEVATEL ★ (Vaqtinchalik)'
                  : remainingToAs > 0
                  ? `As: -${remainingToAs.toLocaleString('en-US')} RP`
                  : remainingToZav > 0
                  ? `Zavoyevatel: -${remainingToZav.toLocaleString('en-US')} RP`
                  : '50+ g‘alaba · TOP 5 → ZAVOYEVATEL'}
              </div>
            )}
          </button>

          {/* Live iOS Liquid Glass Speedometer Pill */}
          <div
            data-testid="hud-speedometer"
            className="ios-glass-pill w-[154px] sm:w-64 px-3 py-1.5 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Gauge className={`w-3.5 h-3.5 shrink-0 ${isTurboActive ? 'text-amber-300' : 'text-cyan-300'}`} />
              <span className="font-mono-num font-bold text-[11px] sm:text-xs text-white tabular-nums">
                {speedKmh}
              </span>
              <span className="text-[9px] sm:text-[10px] font-mono-num ios-text-secondary uppercase">
                KM/S
              </span>
            </div>
            <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full w-full origin-left transition-transform duration-75 ease-out will-change-transform rounded-full ${
                  isTurboActive
                    ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-rose-400'
                    : 'bg-gradient-to-r from-cyan-400 to-sky-300'
                }`}
                style={{ transform: `scaleX(${speedPct.toFixed(4)})` }}
              />
            </div>
          </div>

          {/* Live iOS Liquid Glass Companion Ability Pill */}
          <div
            data-testid="hud-companion-pill"
            className="ios-glass-pill w-[172px] sm:w-64 px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-2"
            style={{ borderColor: `${companionDef.color}66` }}
            title={`${companionDef.name}: ${companionDef.abilityName} (${companionDef.abilityBadge})`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${companionDef.color}24` }}
              >
                <CompanionVectorIcon companionId={companionDef.id} size={15} />
              </div>
              <span
                className="font-display font-bold text-[10px] sm:text-[11px] truncate"
                style={{ color: companionDef.id === 'cyber_falcon' ? '#FFE600' : '#ffffff' }}
              >
                {companionDef.name}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className="font-mono-num font-bold text-[9.5px] sm:text-[10px] tabular-nums whitespace-nowrap"
                style={{ color: companionDef.accentColor }}
              >
                {companionLiveStatus}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Center: Wave / Event / Snowy Gift / Duel & Boss Bar */}
        <div className="mobile-hud-center w-full sm:w-auto flex flex-col items-center gap-1.5 order-3 sm:order-2">
          <div
            className={`mobile-hud-wave-pill ios-glass-pill px-3.5 py-1.5 flex items-center gap-2 sm:gap-2.5 text-xs sm:text-sm whitespace-nowrap ${
              isSnowyGift
                ? 'border-sky-300/60'
                : isEvent
                ? 'border-rose-300/60'
                : hud.gameMode === 'duel'
                ? 'border-amber-300/60'
                : hud.gameMode === 'coop'
                ? 'border-emerald-300/60'
                : ''
            }`}
          >
            <span
              data-testid="hud-wave-label"
              className={`font-display font-bold tracking-wide ${
                isSnowyGift
                  ? 'text-sky-200'
                  : isEvent
                  ? 'text-rose-200'
                  : hud.gameMode === 'duel'
                  ? 'text-amber-200'
                  : hud.gameMode === 'coop'
                  ? 'text-emerald-200'
                  : 'text-cyan-200'
              }`}
            >
              {isSnowyGift
                ? 'SNOWY GIFT · 5M HP'
                : isEvent
                ? `EVENT · ${hud.wave}/${EVENT_TOTAL_WAVES}`
                : hud.gameMode === 'duel'
                ? '1v1 DUEL'
                : hud.gameMode === 'coop'
                ? `KO‘P O‘YINCHI · ${hud.coopPlayerCount ?? 1}/${hud.coopMaxPlayers ?? 5} · TO‘LQIN ${hud.wave}`
                : `TO‘LQIN ${hud.wave}`}
            </span>
            {hud.gameMode === 'coop' && hud.coopRoomCode && (
              <>
                <span className="text-white/35" aria-hidden="true">·</span>
                <span className="font-mono-num text-[11px] text-cyan-100">
                  #{hud.coopRoomCode}
                </span>
              </>
            )}
            <span className="text-white/35" aria-hidden="true">·</span>
            {hud.gameMode === 'duel' ? (
              <span className="font-mono-num ios-text-secondary">
                Raqib: <strong className="text-white">{hud.duelOpponent?.nickname ?? 'Kutilmoqda...'}</strong>
              </span>
            ) : (
              <span className="font-mono-num ios-text-secondary">
                Dushman: <strong className="text-white">{hud.enemiesRemaining}</strong>
              </span>
            )}
            {isEvent ? (
              <>
                <span className="text-white/35" aria-hidden="true">·</span>
                <span className="flex items-center gap-1 font-mono-num text-amber-200">
                  <GiftBoxIcon size={14} />
                  <strong data-testid="hud-gifts-count">{hud.giftBoxesCollected}</strong>
                </span>
                <span className="hidden md:inline text-white/35" aria-hidden="true">·</span>
                <span className="hidden md:inline text-[11px] font-mono-num ios-text-secondary">
                  RP O‘CHIRILGAN
                </span>
              </>
            ) : isSnowyGift ? (
              <>
                <span className="text-white/35" aria-hidden="true">·</span>
                <span
                  data-testid="hud-snowy-players-count"
                  className="inline-flex items-center gap-1 font-mono-num text-xs text-sky-200 font-bold"
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Ishtirokchilar: {Math.max(1, hud.snowyGiftPlayersCount ?? 1)}</span>
                </span>
                <span className="hidden sm:inline text-white/35" aria-hidden="true">·</span>
                <span
                  data-testid="hud-snowy-personal-dmg"
                  className="hidden sm:inline font-mono-num text-xs text-amber-200 font-bold"
                >
                  Zarar: {(hud.snowyGiftPersonalDmg ?? 0).toLocaleString('en-US')}
                </span>
              </>
            ) : hud.gameMode === 'duel' ? null : (
              <>
                <span className="hidden sm:inline text-white/35" aria-hidden="true">·</span>
                <span
                  data-testid="hud-run-rp"
                  className={`hidden sm:inline font-mono-num text-xs font-bold ${
                    hud.runRpEarned < 0 ? 'text-rose-300' : 'text-emerald-200'
                  }`}
                >
                  {hud.runRpEarned >= 0 ? '+' : ''}
                  {hud.runRpEarned} RP
                </span>
              </>
            )}
          </div>

          {/* SNOWY GIFT 5,000,000 HP Boss Progress & Top Damageers Card */}
          {isSnowyGift && (
            <div
              data-testid="snowy-gift-boss-hud"
              className="ios-glass-card w-64 sm:w-80 border-sky-300/55 rounded-[22px] px-3.5 py-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[11px] font-mono-num">
                <span className="font-display font-bold text-sky-200">SNOWY GIFT</span>
                <strong className="text-white">
                  {snowyHp.toLocaleString('en-US')} / {snowyMaxHp.toLocaleString('en-US')}
                </strong>
              </div>
              <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full w-full bg-gradient-to-r from-sky-400 via-cyan-300 to-[#FFE600] origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                  style={{ transform: `scaleX(${(snowyPct / 100).toFixed(4)})` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono-num">
                <span className="text-amber-200 font-bold">
                  Sizning zararingiz: {(hud.snowyGiftPersonalDmg ?? 0).toLocaleString('en-US')}
                </span>
                <span className="ios-text-secondary">{Math.round(snowyPct)}%</span>
              </div>
              {hud.snowyGiftTopDamageers && hud.snowyGiftTopDamageers.length > 0 && (
                <div className="pt-1 border-t border-white/15 space-y-0.5 text-[10px] font-mono-num">
                  {hud.snowyGiftTopDamageers.slice(0, 3).map((d, idx) => (
                    <div key={d.uid} className="flex items-center justify-between text-white">
                      <span className="truncate">
                        #{idx + 1} {d.nickname}
                      </span>
                      <span className="text-sky-200 font-bold">
                        {d.damage.toLocaleString('en-US')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 1v1 Duel Opponent Live Card */}
          {hud.gameMode === 'duel' && hud.duelOpponent && (
            <div
              data-testid="duel-opponent-hud"
              className="ios-glass-card border-rose-300/50 rounded-[22px] px-3.5 py-2 w-56 sm:w-64 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 text-rose-200 font-bold truncate">
                  <Swords className="w-3 h-3 shrink-0" />
                  {hud.duelOpponent.nickname}
                </span>
                <span className="font-mono-num text-white">
                  {hud.duelOpponent.hp}/{hud.duelOpponent.maxHp}
                  {hud.duelOpponent.shield > 0 ? ` · ${hud.duelOpponent.shield}` : ''}
                </span>
              </div>
              <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full w-full bg-rose-500 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                  style={{
                    transform: `scaleX(${Math.max(
                      0,
                      Math.min(1, hud.duelOpponent.hp / Math.max(1, hud.duelOpponent.maxHp))
                    ).toFixed(4)})`,
                  }}
                />
              </div>
              {hud.duelOpponent.maxShield > 0 && (
                <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full w-full bg-lime-400 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                    style={{
                      transform: `scaleX(${Math.max(
                        0,
                        Math.min(
                          1,
                          hud.duelOpponent.shield / Math.max(1, hud.duelOpponent.maxShield)
                        )
                      ).toFixed(4)})`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* 5-Player Co-op Live Scoreboard Card */}
          {hud.gameMode === 'coop' && (
            <div
              data-testid="coop-scoreboard-hud"
              className="ios-glass-card border-emerald-300/45 rounded-[22px] px-3 py-2 w-56 sm:w-72 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[10px] font-display font-bold text-emerald-200 border-b border-white/12 pb-1">
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3 shrink-0" />
                  JAMOA JADVALI
                </span>
                <span className="font-mono-num text-cyan-200">
                  {hud.coopPlayerCount ?? 1}/{hud.coopMaxPlayers ?? 5}
                </span>
              </div>
              {(() => {
                const allies =
                  hud.coopAllies && hud.coopAllies.length > 0
                    ? hud.coopAllies
                    : hud.coopAlly
                    ? [hud.coopAlly]
                    : [];
                const rows = [
                  {
                    uid: 'local',
                    nickname: hud.playerNickname || 'Siz',
                    isLocal: true,
                    hp: Math.max(0, hud.hp),
                    maxHp: Math.max(1, hud.maxHp),
                    downed: hud.localDowned,
                    kills: hud.coopLocalKills ?? 0,
                  },
                  ...allies.map((a) => ({
                    uid: a.uid,
                    nickname: a.nickname,
                    isLocal: false,
                    hp: Math.max(0, a.hp),
                    maxHp: Math.max(1, a.maxHp),
                    downed: a.downed,
                    kills: a.kills ?? 0,
                  })),
                ].sort((a, b) => b.kills - a.kills || (a.isLocal ? -1 : 1));

                return rows.slice(0, 5).map((row) => (
                  <div key={row.uid} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span
                        className={`truncate font-bold ${
                          row.isLocal ? 'text-cyan-200' : 'text-emerald-100'
                        }`}
                      >
                        {row.nickname} {row.isLocal ? '(Siz)' : ''}
                      </span>
                      <div className="flex items-center gap-1.5 font-mono-num shrink-0">
                        <span className="text-amber-300 font-bold">⚔{row.kills}</span>
                        <span className={row.downed ? 'text-rose-300 font-bold' : 'text-white/90'}>
                          {row.downed ? 'YARALANGAN!' : `${row.hp}/${row.maxHp}`}
                        </span>
                      </div>
                    </div>
                    <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
                      <div
                        className={`h-full w-full origin-left transition-transform duration-75 ease-out will-change-transform rounded-full ${
                          row.downed
                            ? 'bg-rose-500'
                            : row.isLocal
                            ? 'bg-cyan-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{
                          transform: `scaleX(${Math.max(
                            0,
                            Math.min(1, row.hp / Math.max(1, row.maxHp))
                          ).toFixed(4)})`,
                        }}
                      />
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}

          {hud.isBossActive && (
            <div className="ios-glass-card w-48 sm:w-64 border-rose-300/55 rounded-[22px] px-3 py-1.5">
              <div className="flex justify-between text-[10px] font-display font-bold text-rose-200 mb-1">
                <span>{hud.bossLabel || 'KIBER-BOSS'}</span>
                <span className="font-mono-num text-white">{Math.round(hud.bossHpRatio * 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full w-full bg-gradient-to-r from-rose-500 to-amber-300 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.bossHpRatio)).toFixed(4)})` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: TON, UC, Combo & Utility Controls */}
        <div className="mobile-hud-right flex flex-col items-end gap-1.5 order-2 sm:order-3">
          <div className="mobile-hud-right-row flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-ton-transfer-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenTransfer();
              }}
              title="TON ulashish (o‘tkazma)"
              className="ios-glass-btn ios-glass-btn-amber pointer-events-auto rounded-full px-2.5 sm:px-3.5 py-1.5 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm whitespace-nowrap cursor-pointer"
            >
              <span className="flex items-center gap-1 font-mono-num font-bold text-amber-200">
                <TonCrystalIcon size={14} />
                {hud.totalTonLifetime.toLocaleString('en-US')} TON
              </span>
              <span className="text-white/35" aria-hidden="true">·</span>
              <span
                className="font-display font-bold tabular-nums"
                style={{ color: hud.combo >= 3 ? '#7dd3fc' : '#fde047' }}
              >
                x{hud.combo}
              </span>
            </button>

            <div
              data-testid="hud-uc-balance"
              title="UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI"
              className="ios-glass-pill border-purple-300/45 px-2.5 sm:px-3 py-1.5 flex items-center gap-1 text-[11px] sm:text-sm font-mono-num font-bold text-purple-100 whitespace-nowrap"
            >
              <UcCrystalIcon size={14} />
              <span>{(hud.ucBalance ?? 0).toLocaleString('en-US')} UC</span>
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAutoAim();
              }}
              aria-label="Avto-nishonni almashtirish"
              title="Avto-nishon [Q]"
              className={`ios-glass-btn pointer-events-auto p-1.5 sm:p-2 min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center rounded-full cursor-pointer ${
                hud.autoAim ? 'ios-glass-btn-cyan text-cyan-100' : 'ios-text-secondary'
              }`}
            >
              <Crosshair className="w-4 h-4" />
            </button>

            <LiquidAudioControl
              muted={hud.muted}
              bgmVolume={bgmVolume}
              bgmEnabled={bgmEnabled}
              variant="hud"
              onToggleMute={onToggleMute}
              onChangeVolume={(v) => onChangeBgmVolume?.(v)}
            />

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pauza"
              title="Pauza [P]"
              className="ios-glass-btn pointer-events-auto p-1.5 sm:p-2 min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center rounded-full text-white cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="mobile-hud-right-subrow flex items-center gap-1.5">
            {hud.playerId && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-player-id-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!hud.playerId) return;
                  void copyTextSafely(hud.playerId).then((ok) => {
                    if (!ok) return;
                    setIdCopied(true);
                    if (idCopyTimerRef.current !== null) window.clearTimeout(idCopyTimerRef.current);
                    idCopyTimerRef.current = window.setTimeout(() => setIdCopied(false), 1400);
                  });
                }}
                title="4 xonali ID raqamini nusxalash"
                className="ios-glass-btn pointer-events-auto px-2.5 py-1 rounded-full text-cyan-100 text-[10px] sm:text-[11px] font-mono-num font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>ID: #{hud.playerId}</span>
                {idCopied ? (
                  <Check className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                ) : (
                  <Copy className="w-2.5 h-2.5 shrink-0" />
                )}
              </button>
            )}

            <div
              data-testid="hud-cloud-badge"
              className={`ios-glass-pill px-2.5 py-1 text-[10px] sm:text-[11px] font-mono-num font-bold flex items-center gap-1 whitespace-nowrap ${
                cloudStatus === 'connected'
                  ? 'border-emerald-300/45 text-emerald-200'
                  : cloudStatus === 'connecting'
                  ? 'border-cyan-300/45 text-cyan-200'
                  : 'ios-text-secondary'
              }`}
            >
              {cloudStatus === 'offline' ? (
                <WifiOff className="w-3 h-3 text-white/60 shrink-0" />
              ) : (
                <Wifi className="w-3 h-3 shrink-0" />
              )}
              <span>{formatCloudBadgeText(cloudStatus, pingMs)}</span>
            </div>

            {hud.comboKills > 0 && hud.comboRatio > 0 && (
              <div className="ios-glass-pill w-32 sm:w-40 px-3 py-1">
                <div className="flex justify-between text-[10px] text-cyan-200 font-mono-num mb-0.5">
                  <span>KOMBO</span>
                  <span className="text-white">x{hud.combo} · {streakProgress}/4</span>
                </div>
                <div className="h-1 w-full bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full w-full bg-cyan-300 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.comboRatio)).toFixed(4)})` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Local Downed Overlay in Co-op */}
      {hud.localDowned && (
        <div className="my-auto mx-auto px-4 max-w-md text-center">
          <div className="ios-glass-modal border-rose-400/60 px-6 py-4 space-y-2.5">
            <div className="font-display font-bold text-lg text-rose-200">
              YARALANDINGIZ!
            </div>
            <p className="text-xs ios-text-secondary">
              Do‘stingiz yoningizga 2 soniya yaqinlashsa sizni jonlantiradi!
            </p>
            <div className="h-2 w-full bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full w-full bg-emerald-400 origin-left transition-transform duration-75 ease-out will-change-transform rounded-full"
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.localReviveProgress)).toFixed(4)})` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Fast Auto-Completing Cyber Entry Scan Chip (0.9s) */}
      {hud.cyberEntryProgress !== undefined && hud.cyberEntryProgress < 1 && (
        <div
          data-testid="cyber-entry-overlay"
          className="mobile-hud-cyber-entry mx-auto mt-1 px-3 max-w-xs text-center pointer-events-none"
        >
          <div className="ios-glass-card rounded-[22px] border-cyan-300/55 px-4 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-[10px] sm:text-xs font-display font-bold tracking-wider text-white">
              <span>KIBER-ARENA YUKLANMOQDA</span>
              <span className="font-mono-num text-[#FFE600]">
                {Math.round(hud.cyberEntryProgress * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full w-full bg-gradient-to-r from-cyan-400 via-sky-300 to-[#FFE600] origin-left will-change-transform rounded-full"
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.cyberEntryProgress)).toFixed(4)})` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Sleek Liquid Glass "YANGI REKORD!" Alert Toast */}
      {hud.newRecordBanner && (
        <div
          data-testid="new-record-banner"
          className="mobile-hud-record-toast cyber-record-pop mx-auto mt-1 px-3 max-w-md text-center pointer-events-none"
        >
          <div className="ios-glass-card inline-flex items-center gap-2.5 rounded-[22px] border-amber-300/70 px-4 py-2.5">
            <div className="p-1.5 rounded-full bg-amber-400/25 border border-amber-300/60 shrink-0">
              <Trophy className="w-4 h-4 text-[#FFE600]" />
            </div>
            <div className="text-left leading-tight">
              <div className="font-display font-bold text-xs sm:text-sm tracking-wider text-[#FFE600]">
                {hud.newRecordBanner.title}
              </div>
              <div className="font-mono-num text-[10px] sm:text-xs text-white font-bold">
                {hud.newRecordBanner.detail}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rank-Up Reward Celebration Toast */}
      {hud.rankUpBanner && (
        <div
          data-testid="rank-up-toast"
          className="mobile-hud-rank-toast mx-auto mt-1 px-3 max-w-md text-center"
        >
          <div
            className="ios-glass-modal inline-flex flex-col items-center px-5 py-3 space-y-1.5"
            style={{
              borderColor: hud.rankUpBanner.tier === 10 ? '#FFE600' : hud.rankUpBanner.color,
            }}
          >
            {hud.rankUpBanner.bannerKey && (
              <RankTitleBanner
                bannerKey={hud.rankUpBanner.bannerKey}
                fighterId={hud.equippedFighter ?? 'uchburchak'}
                label={hud.rankUpBanner.rankName}
                sublabel={
                  hud.playerNickname
                    ? `${hud.playerNickname}${hud.playerId ? ` · #${hud.playerId}` : ''}`
                    : hud.playerId
                    ? `ID: #${hud.playerId}`
                    : undefined
                }
                size="md"
              />
            )}
            <div
              className="font-display font-bold text-sm sm:text-base tracking-wide flex items-center justify-center gap-1.5 text-white"
              style={{
                color: hud.rankUpBanner.tier === 10 ? '#FFE600' : hud.rankUpBanner.color,
              }}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>YANGI UNVON: {hud.rankUpBanner.rankName}!</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-mono-num">
              {hud.rankUpBanner.bonusTon > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 font-bold">
                  +{hud.rankUpBanner.bonusTon.toLocaleString('en-US')} TON
                </span>
              )}
              {hud.rankUpBanner.shieldBoost > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 font-bold">
                  +{hud.rankUpBanner.shieldBoost} Qalqon
                </span>
              )}
              {hud.rankUpBanner.damageBoostPct > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-400/20 border border-rose-300/40 text-rose-200 font-bold">
                  +{hud.rankUpBanner.damageBoostPct}% Zarar
                </span>
              )}
              {hud.rankUpBanner.titleUnlocked && (
                <span className="px-2 py-0.5 rounded-full bg-[#FFE600]/25 border border-amber-300/50 text-[#FFE600] font-bold">
                  &ldquo;ZAVOYEVATEL (GLOBAL CHEMPION)&rdquo; va Oltin Iz ochildi!
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Center Animated Neon Wave Banner */}
      {!hud.localDowned && hud.waveBannerText && (
        <div
          data-testid="wave-banner"
          className="mobile-hud-wave-banner my-auto mx-auto px-4 max-w-2xl text-center"
        >
          <div
            className={`ios-glass-modal inline-block px-6 sm:px-8 py-3.5 sm:py-4 ${
              isBossBanner
                ? 'border-rose-300/65'
                : isTransitionBanner
                ? 'border-cyan-300/65'
                : 'border-white/35'
            }`}
          >
            <div
              className={`font-display font-bold tracking-wider text-white ${
                isBossBanner
                  ? 'text-xl sm:text-3xl text-rose-200'
                  : isTransitionBanner
                  ? 'text-lg sm:text-3xl text-cyan-200'
                  : 'text-2xl sm:text-4xl text-cyan-100'
              }`}
            >
              {hud.waveBannerText}
            </div>

            {hud.waveBannerSubtext && (
              <div className="mt-1 font-mono-num text-xs sm:text-sm font-bold text-amber-200">
                {hud.waveBannerSubtext}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile / Touch: Single Left Movement Joystick + Right DASH & NOVA Buttons */}
      {isTouchLayout && (
        <div className="mobile-hud-bottom flex items-end justify-between w-full pt-2 pb-1">
          <div
            ref={moveRef}
            data-testid="touch-move-joystick"
            onPointerDown={(e) => {
              movePointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              const s = updateStick(moveRef.current, e.clientX, e.clientY, 38);
              setMoveKnob({ x: s.kx, y: s.ky });
              onVirtualMove(s.nx, s.ny);
            }}
            onPointerMove={(e) => {
              if (movePointerId.current !== e.pointerId) return;
              const s = updateStick(moveRef.current, e.clientX, e.clientY, 38);
              setMoveKnob({ x: s.kx, y: s.ky });
              onVirtualMove(s.nx, s.ny);
            }}
            onPointerUp={(e) => {
              if (movePointerId.current === e.pointerId) {
                movePointerId.current = null;
                setMoveKnob({ x: 0, y: 0 });
                onVirtualMove(0, 0);
              }
            }}
            onPointerCancel={() => {
              movePointerId.current = null;
              setMoveKnob({ x: 0, y: 0 });
              onVirtualMove(0, 0);
            }}
            className="mobile-hud-joystick ios-glass-pill pointer-events-auto relative w-28 h-28 flex items-center justify-center touch-none"
          >
            <div
              className="w-11 h-11 rounded-full bg-white/30 border border-white/60 shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.65)] will-change-transform"
              style={{ transform: `translate3d(${moveKnob.x}px, ${moveKnob.y}px, 0)` }}
            />
          </div>

          <div className="mobile-hud-actions flex flex-col items-end gap-2.5">
            {(hud.equippedVehicle === 'bentley_gt_speed' ||
              hud.equippedVehicle === 'bentley_bentayga_v8') && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTriggerVehicleAbility();
                }}
                disabled={(hud.vehicleAbilityRatio ?? 1) < 1}
                className="mobile-hud-action-secondary ios-glass-btn ios-glass-btn-amber pointer-events-auto px-4 min-w-[78px] h-11 rounded-full text-white font-display font-bold text-[11px] disabled:opacity-40 whitespace-nowrap"
              >
                {(hud.vehicleAbilityActiveRatio ?? 0) > 0
                  ? 'TURBO FAOL'
                  : (hud.vehicleAbilityRatio ?? 1) >= 1
                  ? 'ZARBA [F]'
                  : `${Math.round((hud.vehicleAbilityRatio ?? 0) * 100)}%`}
              </button>
            )}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTriggerNova();
              }}
              disabled={hud.novaCharges <= 0}
              className="mobile-hud-action-secondary ios-glass-btn ios-glass-btn-purple pointer-events-auto px-4 min-w-[68px] h-12 rounded-full text-white font-display font-bold text-xs disabled:opacity-40"
            >
              NOVA ({hud.novaCharges})
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTriggerDash();
              }}
              className="mobile-hud-dash-btn ios-glass-btn ios-glass-btn-cyan pointer-events-auto w-16 h-16 rounded-full text-white font-display font-bold text-xs"
            >
              DASH
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
