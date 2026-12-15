import React, { useEffect, useState } from 'react';
import { CalendarClock, Check, Clock, Crown, Lock, Sparkles, X } from 'lucide-react';
import {
  RANK_TIERS,
  SEASON_DURATION_MS,
  ZAVOYEVATEL_MIN_RP,
  ZAVOYEVATEL_MIN_WINS,
} from '../game/constants';
import {
  formatHoursMinutesShort,
  formatSeasonCountdown,
  formatSeasonDurationLabel,
  getRankForPoints,
  getRankTierReward,
  getRemainingRpToAs,
  getRemainingRpToGlobalChampion,
  getZavaWindowRemainingMs,
  isZavoyevatelTop5Frozen,
  isZavaWindowActive,
  normalizeCompanionProgress,
} from '../game/rules';
import type { CompanionProgress, FighterClassId, SeasonMeta, ZavoyevatelMeta } from '../game/types';
import { CompanionVectorIcon } from './CompanionIcon';
import { RankBadgeIcon } from './FighterIcon';
import { RankTitleBanner } from './RankTitleBanner';

interface RankModalProps {
  rankPoints: number;
  realWins?: number;
  claimedRankTiers?: string[];
  isZavoyevatel?: boolean;
  zavoyevatelMeta?: ZavoyevatelMeta | null;
  seasonMeta?: SeasonMeta | null;
  equippedFighter?: FighterClassId;
  companions?: CompanionProgress;
  onOpenCompanions?: () => void;
  onClaimCyberFalconBadge?: () => void;
  onClose: () => void;
}

export const RankModal: React.FC<RankModalProps> = ({
  rankPoints,
  realWins = 0,
  claimedRankTiers = [],
  isZavoyevatel = false,
  zavoyevatelMeta = null,
  seasonMeta = null,
  equippedFighter = 'uchburchak',
  companions,
  onOpenCompanions,
  onClaimCyberFalconBadge,
  onClose,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const safeRp = Math.max(0, Math.floor(rankPoints));
  const safeWins = Math.max(0, Math.floor(realWins));
  const rankInfo = getRankForPoints(safeRp, isZavoyevatel);
  const remainingToAs = getRemainingRpToAs(safeRp);
  const remainingToZav = getRemainingRpToGlobalChampion(safeRp);
  const asPct = Math.max(0, Math.min(100, (safeRp / ZAVOYEVATEL_MIN_RP) * 100));
  const claimedSet = new Set(claimedRankTiers);
  const compProgress = normalizeCompanionProgress(companions);
  const hasCyberFalcon = compProgress.owned.includes('cyber_falcon');
  const needsCyberFalconClaim = hasCyberFalcon && !compProgress.cyberFalconClaimedBadge;

  const isTop5Frozen = isZavoyevatelTop5Frozen(zavoyevatelMeta, nowMs);
  const zavaWindowOpen = isZavaWindowActive(zavoyevatelMeta, nowMs);
  const zavaWindowRemainingMs = getZavaWindowRemainingMs(zavoyevatelMeta, nowMs);
  const seasonNum = seasonMeta?.seasonNumber ?? zavoyevatelMeta?.seasonNumber ?? 1;
  const seasonDurationLabel = formatSeasonDurationLabel(seasonMeta?.durationMs);
  const seasonEndsAt =
    seasonMeta?.seasonEndsAt ?? zavoyevatelMeta?.cycleEndsAt ?? nowMs + SEASON_DURATION_MS;
  const seasonRemainingMs = Math.max(0, seasonEndsAt - nowMs);

  return (
    <div className="fixed inset-0 z-40 flex justify-center p-3 sm:p-5 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rank-modal-title"
        data-testid="rank-modal"
        className="my-auto w-full max-w-2xl max-h-[92dvh] flex flex-col ios-glass-modal border-cyan-300/45 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {rankInfo.bannerKey ? (
              <RankTitleBanner
                bannerKey={rankInfo.bannerKey}
                fighterId={equippedFighter}
                label={rankInfo.shortName}
                size="sm"
              />
            ) : (
              <RankBadgeIcon tier={rankInfo.current.tier} color={rankInfo.current.color} size={32} />
            )}
            <div className="min-w-0">
              <h2 id="rank-modal-title" className="font-display font-bold text-base sm:text-lg text-white truncate">
                PUBG UNVONLAR VA HAMROHLAR
              </h2>
              <p className="text-[11px] font-mono-num ios-text-secondary truncate">
                Joriy unvon:{' '}
                <strong style={{ color: rankInfo.isZavoyevatel ? '#FFE600' : rankInfo.current.color }}>
                  {rankInfo.fullName}
                </strong>{' '}
                · <strong className="text-emerald-300">{safeRp.toLocaleString('en-US')} RP</strong>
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
            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full ios-glass-btn text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto cyber-scroll p-3.5 sm:p-5 space-y-3.5">
          {/* Live 24h Zava Window & 7-Day Repeating Season Countdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div
              data-testid="zavoyevatel-countdown-card"
              className={`ios-glass-subcard p-3 flex items-center gap-2.5 ${
                zavaWindowOpen ? 'border-[#FFE600]/65' : 'border-white/25'
              }`}
            >
              <Clock className={`w-4 h-4 shrink-0 ${zavaWindowOpen ? 'text-[#FFE600]' : 'text-white/60'}`} />
              <div className="min-w-0">
                <div className="text-[10px] font-bold tracking-wider text-amber-200/90 uppercase">
                  ZAVA OYNASI (24 SOAT FAOL)
                </div>
                <div className={`font-mono-num font-bold text-xs ${zavaWindowOpen ? 'text-[#FFE600]' : 'text-white/75'}`}>
                  {isTop5Frozen
                    ? 'TOP 5 yangilanmoqda...'
                    : zavaWindowOpen
                    ? `OCHIQ: ${formatHoursMinutesShort(zavaWindowRemainingMs)} qoldi`
                    : 'YOPIQ (Sezon tugagach 24h ochiladi)'}
                </div>
              </div>
            </div>

            <div
              data-testid="season-countdown-card"
              className="ios-glass-subcard p-3 border-cyan-300/45 flex items-center gap-2.5"
            >
              <CalendarClock className="w-4 h-4 text-cyan-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold tracking-wider text-cyan-200/90 uppercase">
                  {seasonDurationLabel.toUpperCase()} SEZON TIZIMI
                </div>
                <div className="font-mono-num font-bold text-xs text-cyan-100">
                  Sezon #{seasonNum} • {formatSeasonCountdown(seasonRemainingMs)} qoldi
                </div>
              </div>
            </div>
          </div>

          {/* Live ZAVOYEVATEL / AS Tracker */}
          <div
            data-testid="global-champion-tracker"
            className="ios-glass-card p-3.5 sm:p-4 border-amber-300/50 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#FFE600] shrink-0" />
                <span className="font-display font-bold text-sm sm:text-base text-[#FFE600]">
                  {isZavoyevatel
                    ? 'ZAVOYEVATEL (GLOBAL CHEMPION) FAOL ★'
                    : remainingToAs > 0
                    ? `AS (4,200 RP) gacha: ${remainingToAs.toLocaleString('en-US')} RP qoldi`
                    : remainingToZav > 0
                    ? `ZAVOYEVATEL gacha: ${remainingToZav.toLocaleString('en-US')} RP · G‘alaba: ${safeWins}/${ZAVOYEVATEL_MIN_WINS}`
                    : safeWins < ZAVOYEVATEL_MIN_WINS
                    ? `ZAVOYEVATEL uchun yana ${ZAVOYEVATEL_MIN_WINS - safeWins} ta g‘alaba va TOP 5 zarur`
                    : '6,500+ RP · 50+ G‘ALABA · TOP 5 → ZAVOYEVATEL ★'}
                </span>
              </div>
              <span className="font-mono-num text-xs ios-text-secondary">
                {safeRp.toLocaleString('en-US')} / {ZAVOYEVATEL_MIN_RP.toLocaleString('en-US')} RP · G‘alaba:{' '}
                <strong className="text-amber-300">
                  {safeWins}/{ZAVOYEVATEL_MIN_WINS}
                </strong>
              </span>
            </div>

            <div className="h-2.5 w-full bg-white/10 border border-white/18 rounded-full overflow-hidden p-[1px]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-[#FFE600] transition-all duration-300"
                style={{ width: `${asPct}%` }}
              />
            </div>

            <p className="text-[11px] ios-text-secondary leading-relaxed">
              <strong className="text-pink-300">Toj (3,700 RP)</strong> unvonidan boshlab qattiq rejim boshlanadi{' '}
              (g‘alaba <strong className="text-emerald-300">+8..+15 RP</strong>, mag‘lubiyat{' '}
              <strong className="text-rose-300">-25..-45 RP</strong>).{' '}
              <strong className="text-[#FFE600]">ZAVOYEVATEL</strong> har {seasonDurationLabel}lik sezon yakunida{' '}
              <strong className="text-white">TOP 5</strong> g‘oliblariga beriladi va ranklar yangilanadi.{' '}
              <span className="text-amber-200 font-semibold">
                Sezon almashganda Zava oynasi 24 soat ochiq bo‘ladi, qolgan vaqtda yopiq turadi!
              </span>
            </p>

            {/* Cyber Falcon Top 5 Reward Strip */}
            <div className="ios-glass-subcard px-3 py-2 border-[#FFE600]/40 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CompanionVectorIcon companionId="cyber_falcon" size={24} />
                <div className="min-w-0">
                  <div className="text-[11px] font-display font-bold text-[#FFE600] truncate">
                    Cyber Falcon · TOP 5 Zavoyevatel Hamrohi
                  </div>
                  <div className="text-[10px] ios-text-secondary truncate">
                    {hasCyberFalcon
                      ? 'Sizda ochilgan! Hamrohlar bo‘limida jihozlashingiz mumkin.'
                      : 'Sezon yakunida TOP 5 g‘oliblariga avtomatik beriladi.'}
                  </div>
                </div>
              </div>
              {needsCyberFalconClaim && zavaWindowOpen && onClaimCyberFalconBadge ? (
                <button
                  type="button"
                  onClick={() => onClaimCyberFalconBadge()}
                  className="px-3 py-1 rounded-full ios-glass-btn ios-glass-btn-amber text-[10px] font-display font-bold text-[#FFE600] cursor-pointer"
                >
                  QABUL QILISH ★
                </button>
              ) : !zavaWindowOpen && !hasCyberFalcon ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] font-display font-bold text-white/75">
                  <Lock className="w-3 h-3" />
                  <span>ZAVA OYNASI YOPIQ</span>
                </span>
              ) : onOpenCompanions ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCompanions();
                  }}
                  className="px-3 py-1 rounded-full ios-glass-btn text-[10px] font-display font-bold text-cyan-200 cursor-pointer"
                >
                  {hasCyberFalcon ? 'OCHILGAN · KO‘RISH ›' : 'HAMROHLAR ›'}
                </button>
              ) : null}
            </div>
          </div>

          {/* All 10 PUBG Tiers */}
          <div className="space-y-2.5">
            {RANK_TIERS.map((tierDef) => {
              const isZavRow = tierDef.id === 'zavoyevatel';
              const unlocked = isZavRow ? isZavoyevatel : safeRp >= tierDef.minRp;
              const isCurrent = rankInfo.current.id === tierDef.id;
              const reward = getRankTierReward(tierDef.tier);
              const missingRp = Math.max(0, tierDef.minRp - safeRp);
              const milestoneClaimed = claimedSet.has(tierDef.id);

              return (
                <div
                  key={tierDef.id}
                  data-testid={`rank-row-${tierDef.id}`}
                  className={`ios-glass-subcard p-3.5 transition-colors ${
                    isCurrent
                      ? isZavRow
                        ? 'bg-[#FFE600]/12 border-[#FFE600]/80'
                        : 'bg-cyan-500/12 border-cyan-300/70'
                      : unlocked
                      ? 'border-emerald-300/45'
                      : 'border-white/20'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {tierDef.bannerKey ? (
                        <RankTitleBanner
                          bannerKey={tierDef.bannerKey}
                          fighterId={equippedFighter}
                          label={isZavRow ? 'ZAVOYEVATEL' : tierDef.name}
                          size="sm"
                        />
                      ) : (
                        <RankBadgeIcon tier={tierDef.tier} color={tierDef.color} size={28} />
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong
                            className="font-display text-sm sm:text-base"
                            style={{ color: isZavRow ? '#FFE600' : tierDef.color }}
                          >
                            {tierDef.tier}. {tierDef.name}
                            {tierDef.hasSubdivisions && !tierDef.name.includes('V–I') ? ' (V–I)' : ''}
                          </strong>
                          <span
                            className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-full"
                            style={{ color: tierDef.color, backgroundColor: tierDef.badgeBg }}
                          >
                            +{tierDef.tonBonusPct}% TON
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-300/45 text-cyan-100">
                              HOZIRGI {rankInfo.subDivision ? `(${rankInfo.subDivision})` : ''}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono-num ios-text-secondary">
                          {isZavRow
                            ? `Talab: Sezon yakunida TOP 5 (yoki ${ZAVOYEVATEL_MIN_RP.toLocaleString('en-US')}+ RP · Admin)`
                            : `Talab: ${tierDef.minRp.toLocaleString('en-US')} RP`}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 text-[11px] font-mono-num font-bold">
                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          {isZavRow ? 'FAOL ★' : 'OCHILGAN'}
                        </span>
                      ) : isZavRow ? (
                        <span className="inline-flex items-center gap-1 text-amber-300/90">
                          <Crown className="w-3 h-3" />
                          TOP 5 (6,500+ RP · 50+ g‘alaba)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 ios-text-secondary">
                          <Lock className="w-3 h-3" />
                          {missingRp.toLocaleString('en-US')} RP qoldi
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Rewards & Temporary Status Strip */}
                  {(reward.bonusTon > 0 || reward.titleUnlocked || isZavRow) && (
                    <div className="mt-2.5 pt-2 border-t border-white/12 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {reward.bonusTon > 0 && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full border font-mono-num ${
                            milestoneClaimed
                              ? 'bg-emerald-500/18 border-emerald-300/45 text-emerald-200'
                              : 'bg-amber-500/18 border-amber-300/40 text-amber-200'
                          }`}
                        >
                          +{reward.bonusTon.toLocaleString('en-US')} TON {milestoneClaimed ? '(OLINGAN ✓)' : '(1 marta)'}
                        </span>
                      )}
                      {reward.shieldBoost > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/18 border border-emerald-300/35 text-emerald-200 font-mono-num">
                          +{reward.shieldBoost} Qalqon
                        </span>
                      )}
                      {reward.damageBoostPct > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-500/18 border border-rose-300/35 text-rose-200 font-mono-num">
                          +{reward.damageBoostPct}% Zarar
                        </span>
                      )}
                      {isZavRow && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFE600]/20 border border-[#FFE600]/65 text-[#FFE600] font-bold">
                          <Sparkles className="w-3 h-3" />
                          Cyber Falcon Hamrohi + #FFE600 Oltin Iz
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/15 bg-white/[0.04] flex items-center justify-between gap-3 text-xs ios-text-secondary shrink-0">
          <span>Oddiy arena janglari, 1v1 Duel va Snowy Gift dan RP yig‘iladi</span>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="px-5 py-2 min-h-[38px] rounded-full ios-glass-btn text-white font-display font-bold text-xs cursor-pointer"
          >
            YOPISH
          </button>
        </div>
      </div>
    </div>
  );
};
