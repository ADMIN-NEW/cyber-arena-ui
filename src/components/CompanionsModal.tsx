import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Crown, Lock, Sparkles, X, Zap } from 'lucide-react';
import {
  COMPANION_CASE_COST_UC,
  COMPANION_CASE_ITEMS,
  COMPANION_CLASSES,
  COMPANION_LIST,
  SEASON_DURATION_MS,
} from '../game/constants';
import {
  formatHoursMinutesShort,
  formatSeasonCountdown,
  formatSeasonDurationLabel,
  getCompanionDef,
  getZavaWindowRemainingMs,
  isZavoyevatelTop5Frozen,
  isZavaWindowActive,
  normalizeCompanionProgress,
  rollCompanionCaseItem,
} from '../game/rules';
import type {
  CompanionCaseItemDef,
  CompanionId,
  SavedProgress,
  SeasonMeta,
  ZavoyevatelMeta,
} from '../game/types';
import { CompanionVectorIcon } from './CompanionIcon';
import { TonCrystalIcon, UcCrystalIcon } from './FighterIcon';

interface CompanionsModalProps {
  progress: SavedProgress;
  zavoyevatelMeta?: ZavoyevatelMeta | null;
  seasonMeta?: SeasonMeta | null;
  onBuyOrEquipCompanion: (companionId: CompanionId) => {
    ok: boolean;
    action: 'equipped' | 'unlocked' | 'error';
    error?: string;
  };
  onSpinCompanionCase: (wonItem: CompanionCaseItemDef) => {
    ok: boolean;
    costUc: number;
    grantedTon: number;
    grantedUc: number;
    unlockedCompanionId: CompanionId | null;
    duplicateCompensationTon: number;
    summaryText: string;
    error?: string;
  };
  onClaimCyberFalconBadge: () => void;
  onPlayTick?: (pitchRatio: number) => void;
  onPlayWinSound?: (isRare: boolean) => void;
  onOpenRanks?: () => void;
  onClose: () => void;
}

const CARD_WIDTH = 136;
const CARD_GAP = 10;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const TRACK_PAD_LEFT = 14;
const TOTAL_TAPE_CARDS = 54;
const WIN_CARD_INDEX = 42;

export const CompanionsModal: React.FC<CompanionsModalProps> = ({
  progress,
  zavoyevatelMeta = null,
  seasonMeta = null,
  onBuyOrEquipCompanion,
  onSpinCompanionCase,
  onClaimCyberFalconBadge,
  onPlayTick,
  onPlayWinSound,
  onOpenRanks,
  onClose,
}) => {
  const compProgress = normalizeCompanionProgress(progress.companions);
  const ownedSet = new Set(compProgress.owned);
  const activeDef = getCompanionDef(compProgress.equipped);
  const ucBalance = Math.max(0, Math.floor(progress.uc ?? 0));
  const hasCyberFalcon = ownedSet.has('cyber_falcon');
  const needsCyberFalconClaim = hasCyberFalcon && !compProgress.cyberFalconClaimedBadge;

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [translateX, setTranslateX] = useState(0);
  const [tapeItems, setTapeItems] = useState<CompanionCaseItemDef[]>(() =>
    Array.from(
      { length: TOTAL_TAPE_CARDS },
      (_, idx) => COMPANION_CASE_ITEMS[idx % COMPANION_CASE_ITEMS.length]
    )
  );
  const [lastSpinSummary, setLastSpinSummary] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<number | null>(null);
  const lastTickIdxRef = useRef<number>(-1);
  const spinTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (animRef.current !== null) cancelAnimationFrame(animRef.current);
      if (spinTimeoutRef.current !== null) window.clearTimeout(spinTimeoutRef.current);
    };
  }, []);

  const isTop5Frozen = isZavoyevatelTop5Frozen(zavoyevatelMeta, nowMs);
  const zavaWindowOpen = isZavaWindowActive(zavoyevatelMeta, nowMs);
  const zavaWindowRemainingMs = getZavaWindowRemainingMs(zavoyevatelMeta, nowMs);
  const seasonEndsAt = seasonMeta?.seasonEndsAt ?? zavoyevatelMeta?.cycleEndsAt ?? nowMs + SEASON_DURATION_MS;
  const seasonRemainingMs = Math.max(0, seasonEndsAt - nowMs);
  const seasonLabel = formatSeasonDurationLabel(seasonMeta?.durationMs);
  const top5Holders = useMemo(
    () => (isTop5Frozen ? [] : Object.values(zavoyevatelMeta?.holders ?? {}).slice(0, 5)),
    [zavoyevatelMeta, isTop5Frozen]
  );

  const handleActionCompanion = (id: CompanionId) => {
    const res = onBuyOrEquipCompanion(id);
    if (!res.ok) {
      setStatusMsg({ kind: 'err', text: res.error ?? 'Amal bajarilmadi.' });
      return;
    }
    const def = COMPANION_CLASSES[id];
    setStatusMsg({
      kind: 'ok',
      text:
        res.action === 'unlocked'
          ? `${def.name} ochildi va faollashtirildi!`
          : `${def.name} faol hamroh sifatida tanlandi!`,
    });
  };

  const handleSpinCase = () => {
    if (spinning) return;
    if (ucBalance < COMPANION_CASE_COST_UC) {
      setStatusMsg({
        kind: 'err',
        text: `Yetarli UC yo‘q (${COMPANION_CASE_COST_UC} UC kerak).`,
      });
      return;
    }

    const wonItem = rollCompanionCaseItem();
    const nextTape: CompanionCaseItemDef[] = Array.from({ length: TOTAL_TAPE_CARDS }, (_, idx) => {
      if (idx === WIN_CARD_INDEX) return wonItem;
      return COMPANION_CASE_ITEMS[Math.floor(Math.random() * COMPANION_CASE_ITEMS.length)];
    });

    setTapeItems(nextTape);
    setLastSpinSummary(null);
    setStatusMsg(null);
    setSpinning(true);

    const viewportW = viewportRef.current?.clientWidth ?? 460;
    const cardCenterOffset = WIN_CARD_INDEX * CARD_STEP + CARD_WIDTH / 2 + TRACK_PAD_LEFT;
    const microOffset = (Math.random() - 0.5) * (CARD_WIDTH * 0.42);
    const targetTranslate = -(cardCenterOffset - viewportW / 2 + microOffset);

    setTranslateX(0);
    lastTickIdxRef.current = -1;
    const startTs = performance.now();
    const durationMs = 3600;

    const tick = (now: number) => {
      const elapsed = now - startTs;
      const t = Math.max(0, Math.min(1, elapsed / durationMs));
      const eased = 1 - Math.pow(1 - t, 3.6);
      const curX = targetTranslate * eased;
      setTranslateX(curX);

      const centerWorld = -curX + viewportW / 2 - TRACK_PAD_LEFT;
      const curIdx = Math.floor(centerWorld / CARD_STEP);
      if (curIdx !== lastTickIdxRef.current && curIdx >= 0) {
        lastTickIdxRef.current = curIdx;
        onPlayTick?.(t);
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        animRef.current = null;
        const commitRes = onSpinCompanionCase(wonItem);
        setSpinning(false);
        if (commitRes.ok) {
          setLastSpinSummary(commitRes.summaryText);
          setStatusMsg({ kind: 'ok', text: commitRes.summaryText });
          onPlayWinSound?.(wonItem.rarity === 'mythic' || wonItem.rarity === 'epic');
        } else {
          setStatusMsg({ kind: 'err', text: commitRes.error ?? 'Kays ochishda xatolik.' });
        }
      }
    };

    animRef.current = requestAnimationFrame(tick);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-center p-3 sm:p-5 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="companions-modal-title"
        data-testid="companions-modal"
        className="my-auto w-full max-w-3xl max-h-[92dvh] flex flex-col ios-glass-modal border-cyan-300/45 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="companion-float p-1.5 rounded-2xl ios-glass-subcard border-cyan-300/50 shrink-0">
              <CompanionVectorIcon companionId={activeDef.id} size={28} />
            </div>
            <div className="min-w-0">
              <h2
                id="companions-modal-title"
                className="font-display font-bold text-base sm:text-lg text-white truncate"
              >
                HAMROHLAR (COMPANIONS)
              </h2>
              <p className="text-[11px] font-mono-num ios-text-secondary truncate">
                Faol: <strong style={{ color: activeDef.color }}>{activeDef.name}</strong> ·{' '}
                <span>{compProgress.owned.length} / {COMPANION_LIST.length} ochilgan</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="ios-glass-pill px-3 py-1.5 flex items-center gap-1.5 text-xs font-mono-num font-bold text-purple-200 border-purple-300/45">
              <UcCrystalIcon size={14} />
              <span>{ucBalance.toLocaleString('en-US')} UC</span>
            </div>
            <button
              type="button"
              data-testid="companions-close-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              aria-label="Yopish"
              className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full ios-glass-btn text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y cyber-scroll p-3.5 sm:p-5 space-y-4">
          {statusMsg && (
            <div
              data-testid="companions-status-msg"
              className={`ios-glass-subcard px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
                statusMsg.kind === 'err'
                  ? 'border-rose-300/55 bg-rose-500/20 text-white'
                  : 'border-emerald-300/55 bg-emerald-500/20 text-white'
              }`}
            >
              <span>{statusMsg.text}</span>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                className="text-white/75 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Top 5 Conqueror 24-Hour Cycle & Cyber Falcon Status / Claim Banner */}
          <div
            data-testid="cyber-falcon-conqueror-banner"
            className={`ios-glass-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 ${
              hasCyberFalcon ? 'border-[#FFE600]/75' : 'border-amber-300/45'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="companion-float w-12 h-12 rounded-2xl ios-glass-subcard border-[#FFE600]/65 flex items-center justify-center shrink-0">
                <CompanionVectorIcon companionId="cyber_falcon" size={34} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Crown className="w-4 h-4 text-[#FFE600] shrink-0" />
                  <span className="font-display font-bold text-xs sm:text-sm text-[#FFE600]">
                    TOP 5 ZAVOYEVATEL · CYBER FALCON
                  </span>
                  <span
                    data-testid="companions-zava-window-pill"
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold border ${
                      zavaWindowOpen
                        ? 'bg-[#FFE600]/20 border-[#FFE600]/55 text-[#FFE600]'
                        : 'bg-white/10 border-white/25 text-white/75'
                    }`}
                  >
                    {zavaWindowOpen
                      ? `ZAVA OYNASI OCHIQ (24h: ${formatHoursMinutesShort(zavaWindowRemainingMs)})`
                      : `YOPIQ · ${seasonLabel.toUpperCase()} SEZON`}
                  </span>
                </div>
                <p className="text-[11px] ios-text-secondary mt-0.5 leading-snug">
                  {hasCyberFalcon
                    ? 'Tabriklaymiz! Avvalgi TOP 5 Zavoyevatel g‘olibi sifatida Cyber Falcon sizda saqlangan.'
                    : `${seasonLabel} sezon tugagach TOP 5 g‘oliblariga beriladi. Zava olish oynasi sezon almashganda 24 soat ochiq turadi.`}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-mono-num text-amber-200/90">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {isTop5Frozen
                      ? 'TOP 5 va Sezon yangilanmoqda...'
                      : zavaWindowOpen
                      ? `Zava oynasi yopilishigacha: ${formatHoursMinutesShort(zavaWindowRemainingMs)}`
                      : `Sezon tugashigacha: ${formatSeasonCountdown(seasonRemainingMs)}`}
                  </span>
                  {!isTop5Frozen && top5Holders.length > 0 && (
                    <span className="text-white/75">
                      · Avvalgi/Joriy TOP 5:{' '}
                      {top5Holders
                        .map((h) =>
                          (h.conquerorCount ?? 1) >= 2
                            ? `${h.nickname} (×${h.conquerorCount})`
                            : h.nickname
                        )
                        .join(', ')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="shrink-0">
              {needsCyberFalconClaim && zavaWindowOpen ? (
                <button
                  type="button"
                  data-testid="claim-cyber-falcon-btn"
                  onClick={() => {
                    onClaimCyberFalconBadge();
                    setStatusMsg({
                      kind: 'ok',
                      text: 'Cyber Falcon (TOP 5 Zavoyevatel) qabul qilindi va faollashtirildi!',
                    });
                  }}
                  className="ios-glass-btn ios-glass-btn-amber px-4 py-2 rounded-full font-display font-bold text-xs text-[#FFE600] flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>QABUL QILISH ★</span>
                </button>
              ) : hasCyberFalcon ? (
                <span
                  data-testid="cyber-falcon-unlocked-pill"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-300/55 text-emerald-200 font-display font-bold text-[11px]"
                >
                  <Check className="w-3.5 h-3.5" />
                  OCHILGAN ★
                </span>
              ) : !zavaWindowOpen ? (
                <span
                  data-testid="zava-window-locked-pill"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/25 text-white/75 font-display font-bold text-[11px]"
                >
                  <Lock className="w-3 h-3" />
                  <span>ZAVA OYNASI YOPIQ</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenRanks) {
                      onClose();
                      onOpenRanks();
                    }
                  }}
                  className="ios-glass-btn px-3.5 py-1.5 rounded-full font-display font-bold text-[11px] text-amber-200 flex items-center gap-1 cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  <span>TOP 5 SHARTLARI ›</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Companion Showcase + Live HUD Indicator Preview */}
          <div className="ios-glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-white/25">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div
                className="companion-float w-16 h-16 rounded-[22px] ios-glass-subcard flex items-center justify-center shrink-0"
                style={{
                  borderColor: `${activeDef.color}88`,
                  boxShadow: `inset 0 1px 1.5px rgba(255,255,255,0.5), 0 10px 28px ${activeDef.glowRgba}`,
                }}
              >
                <CompanionVectorIcon companionId={activeDef.id} size={46} />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-mono-num uppercase tracking-widest ios-text-secondary">
                    JIHOZLANGAN HAMROH
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-display font-bold border"
                    style={{
                      color: activeDef.color,
                      borderColor: `${activeDef.color}66`,
                      backgroundColor: `${activeDef.color}22`,
                    }}
                  >
                    {activeDef.rarityLabel}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold border border-white/25 bg-white/10"
                    style={{ color: activeDef.accentColor }}
                  >
                    {activeDef.abilityName} · {activeDef.abilityBadge}
                  </span>
                </div>
                <div className="font-display font-bold text-lg text-white">
                  {activeDef.name}
                </div>
                <p className="text-xs ios-text-secondary leading-snug max-w-lg">
                  {activeDef.description}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {activeDef.abilityStats.map((stat) => (
                    <span
                      key={stat}
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono-num bg-white/10 border border-white/20 text-white"
                    >
                      {stat}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Live HUD Indicator Preview */}
            <div
              data-testid="companion-hud-preview"
              className="ios-glass-subcard px-3 py-2 shrink-0 space-y-1 min-w-[180px]"
              style={{ borderColor: `${activeDef.color}66` }}
            >
              <div className="text-[9px] font-mono-num uppercase tracking-wider ios-text-secondary">
                FAOL JANG HUD INDIKATORI
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <CompanionVectorIcon companionId={activeDef.id} size={18} />
                  <span className="font-display font-bold text-xs text-white">{activeDef.name}</span>
                </div>
                <span
                  className="text-[10px] font-mono-num font-bold"
                  style={{ color: activeDef.accentColor }}
                >
                  {activeDef.abilityBadge}
                </span>
              </div>
            </div>
          </div>

          {/* All 4 Companions Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {COMPANION_LIST.map((comp) => {
              const owned = ownedSet.has(comp.id);
              const equipped = compProgress.equipped === comp.id;
              const isConqueror = comp.unlockMethod === 'top5_conqueror';
              const isCaseOrUc = comp.unlockMethod === 'uc_or_case';

              return (
                <div
                  key={comp.id}
                  data-testid={`companion-card-${comp.id}`}
                  className={`ios-glass-subcard p-3.5 flex flex-col justify-between gap-3 transition-all ${
                    equipped ? 'bg-white/[0.11]' : ''
                  }`}
                  style={{
                    borderColor: equipped
                      ? `${comp.color}aa`
                      : owned
                      ? 'rgba(52, 211, 153, 0.45)'
                      : 'rgba(255, 255, 255, 0.22)',
                    boxShadow: equipped
                      ? `inset 0 1px 1.5px rgba(255,255,255,0.55), 0 12px 28px ${comp.glowRgba}`
                      : undefined,
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="companion-float w-14 h-14 rounded-2xl ios-glass-subcard flex items-center justify-center shrink-0"
                      style={{
                        borderColor: `${comp.color}66`,
                        boxShadow: `0 6px 18px ${comp.glowRgba}`,
                      }}
                    >
                      <CompanionVectorIcon companionId={comp.id} size={38} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <strong className="font-display text-sm text-white truncate">
                          {comp.name}
                        </strong>
                        <span
                          className="px-2 py-0.5 rounded-full text-[9px] font-display font-bold border shrink-0"
                          style={{
                            color: comp.color,
                            borderColor: `${comp.color}66`,
                            backgroundColor: `${comp.color}20`,
                          }}
                        >
                          {comp.rarityLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-[11px] font-medium" style={{ color: comp.accentColor }}>
                          {comp.abilityName}
                        </span>
                        <span
                          className="px-1.5 py-0.5 rounded-full text-[9px] font-mono-num font-bold bg-white/10 border border-white/20"
                          style={{ color: comp.accentColor }}
                        >
                          {comp.abilityBadge}
                        </span>
                      </div>
                      <p className="text-[11px] ios-text-secondary mt-1 leading-snug">
                        {comp.description}
                      </p>
                      <ul className="mt-1.5 space-y-0.5 text-[10px] font-mono-num text-white/85">
                        {comp.abilityStats.map((line) => (
                          <li key={line} className="flex items-center gap-1">
                            <span style={{ color: comp.color }}>•</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/12">
                    <span className="text-[10px] font-mono-num ios-text-secondary">
                      {owned
                        ? equipped
                          ? '● Lobby va Profilda faol'
                          : '✓ Sizda ochilgan'
                        : isConqueror
                        ? '24h TOP 5 Zavoyevatel'
                        : `${comp.unlockCostUc} UC yoki Kays`}
                    </span>

                    {owned ? (
                      <button
                        type="button"
                        data-testid={`equip-companion-${comp.id}`}
                        disabled={equipped}
                        onClick={() => handleActionCompanion(comp.id)}
                        className={`px-3.5 py-1.5 min-h-[34px] rounded-full ios-glass-btn font-display font-bold text-[11px] cursor-pointer disabled:cursor-default ${
                          equipped ? 'ios-glass-btn-emerald text-emerald-100' : 'ios-glass-btn-cyan text-white'
                        }`}
                      >
                        {equipped ? 'JIHOZLANGAN ✓' : 'TANLASH'}
                      </button>
                    ) : isCaseOrUc ? (
                      <button
                        type="button"
                        data-testid={`buy-companion-${comp.id}`}
                        onClick={() => handleActionCompanion(comp.id)}
                        className="px-3.5 py-1.5 min-h-[34px] rounded-full ios-glass-btn ios-glass-btn-purple font-display font-bold text-[11px] text-white flex items-center gap-1 cursor-pointer"
                      >
                        <UcCrystalIcon size={12} />
                        <span>{comp.unlockCostUc} UC OCHISH</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-[10px] font-mono-num text-amber-200">
                        <Lock className="w-3 h-3" />
                        TOP 5 QULF
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Lightweight Liquid Glass Companion Case / Roulette */}
          <div
            data-testid="companion-roulette-box"
            className="ios-glass-card p-3.5 sm:p-4 border-purple-300/50 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-purple-300 shrink-0" />
                <div>
                  <div className="font-display font-bold text-xs sm:text-sm text-white">
                    HAMROH KAYSI · RULETKA
                  </div>
                  <div className="text-[10px] ios-text-secondary">
                    Plasma Wolf (Epik), Crystal Lion (Mifik), +90 UC va TON yuting!
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="companion-spin-btn"
                disabled={spinning}
                onClick={handleSpinCase}
                className="ios-glass-btn ios-glass-btn-purple px-4 py-2 min-h-[38px] rounded-full font-display font-bold text-xs text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <UcCrystalIcon size={13} />
                <span>{spinning ? 'AYLANMOQDA...' : `AYLANTIRISH (${COMPANION_CASE_COST_UC} UC)`}</span>
              </button>
            </div>

            {/* Roulette Viewport */}
            <div
              ref={viewportRef}
              className="relative w-full h-[104px] rounded-2xl border border-white/20 bg-black/35 overflow-hidden"
            >
              {/* Center Selector Line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[3px] z-20 bg-gradient-to-b from-[#FFE600] via-cyan-300 to-[#FFE600] shadow-[0_0_14px_rgba(255,230,0,0.85)]"
              />

              <div
                className="flex items-center h-full will-change-transform"
                style={{
                  paddingLeft: `${TRACK_PAD_LEFT}px`,
                  gap: `${CARD_GAP}px`,
                  transform: `translate3d(${translateX}px, 0, 0)`,
                }}
              >
                {tapeItems.map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="shrink-0 h-[84px] rounded-2xl border flex flex-col items-center justify-center px-2 text-center ios-glass-subcard"
                    style={{
                      width: `${CARD_WIDTH}px`,
                      borderColor: `${item.color}66`,
                    }}
                  >
                    {item.companionId ? (
                      <CompanionVectorIcon companionId={item.companionId} size={32} />
                    ) : item.dropType === 'uc' ? (
                      <UcCrystalIcon size={24} />
                    ) : (
                      <TonCrystalIcon size={24} />
                    )}
                    <div
                      className="font-display font-bold text-[10px] truncate w-full mt-1"
                      style={{ color: item.color }}
                    >
                      {item.name}
                    </div>
                    <div className="text-[9px] font-mono-num ios-text-secondary truncate w-full">
                      {item.subtitle}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {lastSpinSummary && (
              <div
                data-testid="companion-spin-result"
                className="ios-glass-subcard border-emerald-300/55 bg-emerald-500/15 px-3 py-2 text-xs font-display font-bold text-emerald-100 text-center"
              >
                {lastSpinSummary}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/15 bg-white/[0.04] flex items-center justify-between gap-3 text-xs ios-text-secondary shrink-0">
          <span>Barcha hamrohlar Firebase Realtime Database orqali sinxronlanadi</span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 min-h-[38px] rounded-full ios-glass-btn text-white font-display font-bold text-xs cursor-pointer"
          >
            YOPISH
          </button>
        </div>
      </div>
    </div>
  );
};
