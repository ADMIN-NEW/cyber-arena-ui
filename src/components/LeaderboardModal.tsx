import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronRight,
  Crown,
  Loader2,
  Medal,
  Search,
  Sparkles,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { FIGHTER_CLASSES, SEASON_DURATION_MS } from '../game/constants';
import { firebaseService } from '../game/firebase';
import {
  formatCloudBadgeText,
  formatHoursMinutesShort,
  formatSeasonCountdown,
  formatSeasonDurationLabel,
  getRankForPoints,
  getZavaWindowRemainingMs,
  isOwnerPlayerId,
  isPublicAdminBadgeVisible,
  isValidShortPlayerId,
  isZavoyevatelTop5Frozen,
  isZavaWindowActive,
  normalizeShortId,
} from '../game/rules';
import type {
  CloudStatus,
  LeaderboardEntry,
  SavedProgress,
  SeasonMeta,
  ZavoyevatelMeta,
} from '../game/types';
import { FighterIcon, RankBadgeIcon, TonCrystalIcon } from './FighterIcon';
import { RankTitleBanner } from './RankTitleBanner';

interface LeaderboardModalProps {
  localProgress: SavedProgress;
  localUid: string;
  cloudStatus: CloudStatus;
  pingMs: number;
  zavoyevatelMeta?: ZavoyevatelMeta | null;
  seasonMeta?: SeasonMeta | null;
  onSelectPlayer: (entry: LeaderboardEntry) => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  localProgress,
  localUid,
  cloudStatus,
  pingMs,
  zavoyevatelMeta = null,
  seasonMeta = null,
  onSelectPlayer,
  onClose,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [isLive, setIsLive] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [searchId, setSearchId] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchToast, setSearchToast] = useState<string | null>(null);
  const localProgressRef = useRef(localProgress);
  localProgressRef.current = localProgress;

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const isTop5Frozen = isZavoyevatelTop5Frozen(zavoyevatelMeta, nowMs);
  const zavaOpen = isZavaWindowActive(zavoyevatelMeta, nowMs);
  const zavaRemainingMs = getZavaWindowRemainingMs(zavoyevatelMeta, nowMs);
  const seasonNum = seasonMeta?.seasonNumber ?? zavoyevatelMeta?.seasonNumber ?? localProgress.seasonNumber ?? 1;
  const seasonDurMs = seasonMeta?.durationMs ?? SEASON_DURATION_MS;
  const seasonRemainingMs = Math.max(
    0,
    (seasonMeta?.seasonEndsAt ?? zavoyevatelMeta?.cycleEndsAt ?? nowMs + seasonDurMs) - nowMs
  );

  useEffect(() => {
    const unsub = firebaseService.subscribeLeaderboard(
      () => localProgressRef.current,
      (list, live) => {
        setEntries(list);
        setIsLive(live);
      }
    );
    return () => unsub();
  }, [localUid, cloudStatus]);

  const handleSearchById = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeShortId(searchId);
    if (!isValidShortPlayerId(clean)) {
      setSearchToast('Iltimos, 4 xonali ID kiriting (masalan: 6603).');
      return;
    }

    setSearching(true);
    setSearchToast(null);
    const found = await firebaseService.lookupPlayerProfileByShortId(clean);
    setSearching(false);

    if (!found) {
      setSearchToast(`#${clean} — ID topilmadi.`);
      return;
    }

    setSearchId('');
    setSearchToast(null);
    onSelectPlayer(found);
  };

  const otherRealPlayersCount = entries.filter((e) => e.uid !== localUid).length;

  const renderPlaceIcon = (rankNum: number) => {
    if (rankNum === 1) {
      return <Crown className="w-5 h-5 text-amber-300 shrink-0" />;
    }
    if (rankNum === 2) {
      return <Medal className="w-5 h-5 text-white/90 shrink-0" />;
    }
    if (rankNum === 3) {
      return <Award className="w-5 h-5 text-amber-500 shrink-0" />;
    }
    return (
      <span className="w-5 text-center font-mono-num text-xs font-bold ios-text-secondary shrink-0">
        #{rankNum}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-center p-3 sm:p-5 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        data-testid="leaderboard-modal"
        className="my-auto w-full max-w-2xl max-h-[90dvh] flex flex-col ios-glass-modal border-amber-300/45 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-2xl ios-glass-subcard border-amber-300/45 shrink-0">
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 id="leaderboard-title" className="font-display font-bold text-base sm:text-lg text-white truncate">
                REYTING / TOP 15
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
                {isLive || cloudStatus === 'connected' ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <Wifi className="w-3 h-3" />
                    {formatCloudBadgeText('connected', pingMs)} · Sezon #{seasonNum}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 ios-text-secondary">
                    <WifiOff className="w-3 h-3" />
                    {formatCloudBadgeText(cloudStatus, pingMs)} · Sezon #{seasonNum}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-cyan-400/15 border border-cyan-300/40 text-cyan-100 text-[10px]">
                  {formatSeasonDurationLabel(seasonDurMs)}: {formatSeasonCountdown(seasonRemainingMs)}
                </span>
                <span
                  data-testid="leaderboard-zava-window-badge"
                  className={`px-2 py-0.5 rounded-full border text-[10px] ${
                    zavaOpen
                      ? 'bg-amber-400/20 border-amber-300/60 text-[#FFE600]'
                      : 'bg-white/10 border-white/25 text-white/75'
                  }`}
                >
                  {isTop5Frozen
                    ? 'TOP 5 YANGILANMOQDA...'
                    : zavaOpen
                    ? `Zava Oynasi (24h): ${formatHoursMinutesShort(zavaRemainingMs)}`
                    : 'Zava Oynasi: YOPIQ'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label="Yopish"
            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full ios-glass-btn text-white transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick 4-Digit ID Search Bar ("ID BO‘YICHA QIDIRISH") */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/15 bg-white/[0.03] shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold tracking-wider text-cyan-200">
              <Sparkles className="w-3.5 h-3.5 text-[#FFE600]" />
              <span>ID BO‘YICHA QIDIRISH · PROFIL VIZITKASI</span>
            </span>
            <span className="text-[10px] font-mono-num ios-text-secondary">4 xonali ID</span>
          </div>

          <form
            onSubmit={(e) => void handleSearchById(e)}
            className="flex items-center gap-2"
            data-testid="leaderboard-id-search-form"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-cyan-300/85 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                data-testid="leaderboard-id-search-input"
                value={searchId}
                onChange={(e) => {
                  setSearchId(e.target.value.replace(/\D/g, '').slice(0, 4));
                  if (searchToast) setSearchToast(null);
                }}
                placeholder="Masalan: 6603 yoki 8394..."
                className="ios-glass-input w-full pl-10 pr-3 py-2 min-h-[42px] font-mono-num text-sm tracking-widest text-white placeholder:tracking-normal transition-colors"
              />
            </div>
            <button
              type="submit"
              data-testid="leaderboard-id-search-btn"
              disabled={searching || searchId.length < 4}
              className="px-4 py-2 min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-cyan disabled:opacity-45 disabled:cursor-not-allowed text-white font-display font-bold text-xs tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            >
              {searching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>{searching ? 'IZLANMOQDA...' : 'QIDIRISH'}</span>
            </button>
          </form>

          {searchToast && (
            <div
              data-testid="leaderboard-id-search-error"
              className="ios-glass-subcard border-rose-400/55 bg-rose-500/20 px-3.5 py-2 text-xs text-white flex items-center justify-between gap-2"
            >
              <span>{searchToast}</span>
              <button
                type="button"
                onClick={() => setSearchToast(null)}
                className="text-white/80 hover:text-white cursor-pointer"
                aria-label="Xatoni yopish"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Rows */}
        <div className="flex-1 min-h-0 overflow-y-auto cyber-scroll p-3 sm:p-4 space-y-2.5">
          {isTop5Frozen && (
            <div
              data-testid="leaderboard-top5-frozen-banner"
              className="ios-glass-card border-[#FFE600]/65 bg-amber-500/15 p-4 text-center space-y-1.5"
            >
              <Loader2 className="w-5 h-5 text-[#FFE600] animate-spin mx-auto" />
              <div className="font-display font-bold text-sm text-[#FFE600]">
                TOP 5 ZAVOYEVATEL VA SEZON YANGILANMOQDA...
              </div>
              <p className="text-[11px] ios-text-secondary">
                TOP 5 g‘oliblariga Zava berilib, ranklar reset qilinmoqda va Zava oynasi 24 soatga ochilmoqda.
              </p>
            </div>
          )}

          {entries.map((entry, idx) => {
            const place = idx + 1;
            const isSelf = entry.uid === localUid;
            const fighter = FIGHTER_CLASSES[entry.equippedFighter] ?? FIGHTER_CLASSES.uchburchak;
            const isZav = Boolean(entry.isZavoyevatel) || entry.rankTier === 10;
            const zavCount = Math.max(0, Math.floor(entry.zavoyevatelCount ?? 0));
            const rankInfo = getRankForPoints(entry.rankPoints, isZav);
            return (
              <button
                key={entry.uid}
                type="button"
                data-testid={`leaderboard-row-${place}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectPlayer(entry);
                }}
                className={`w-full text-left ios-glass-card ios-glass-interactive px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer ${
                  isZav
                    ? 'border-[#FFE600]/65 bg-amber-500/10'
                    : isSelf
                    ? 'border-cyan-300/65 bg-cyan-500/12'
                    : place === 1
                    ? 'border-amber-300/55 bg-amber-400/10'
                    : 'border-white/24'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {renderPlaceIcon(place)}
                  <FighterIcon classId={fighter.id} color={fighter.color} size={28} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <strong className="text-sm font-bold text-white truncate">
                        {entry.nickname}
                      </strong>
                      {(entry.shortId || entry.playerId) && (
                        <span className="text-[10px] font-mono-num text-cyan-200 shrink-0">
                          • ID: #{entry.shortId || entry.playerId}
                        </span>
                      )}
                      {isPublicAdminBadgeVisible(entry.isAdmin, entry.adminVisible) && (
                        <span
                          data-testid={`leaderboard-admin-badge-${place}`}
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border text-[9px] font-display font-bold shrink-0 ${
                            isOwnerPlayerId(entry.shortId || entry.playerId)
                              ? 'bg-[#FFE600]/22 border-[#FFE600]/75 text-[#FFE600]'
                              : 'bg-amber-400/22 border-amber-300/60 text-amber-200'
                          }`}
                        >
                          <Crown className="w-2.5 h-2.5" />
                          {isOwnerPlayerId(entry.shortId || entry.playerId) ? 'OWNER' : 'ADMIN'}
                        </span>
                      )}
                      {isSelf && (
                        <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-300/45 text-cyan-100 shrink-0">
                          SIZ
                        </span>
                      )}
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          entry.isOnline ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-white/30'
                        }`}
                        title={entry.isOnline ? 'ONLINE' : 'OFFLINE'}
                      />
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                      {rankInfo.bannerKey ? (
                        <RankTitleBanner
                          bannerKey={rankInfo.bannerKey}
                          fighterId={fighter.id}
                          label={isZav && zavCount >= 2 ? `${rankInfo.shortName} ×${zavCount}` : rankInfo.shortName}
                          sublabel={`${entry.nickname}${
                            entry.shortId || entry.playerId ? ` · #${entry.shortId || entry.playerId}` : ''
                          }`}
                          size="sm"
                        />
                      ) : (
                        <>
                          <RankBadgeIcon
                            tier={rankInfo.current.tier}
                            color={rankInfo.current.color}
                            size={14}
                          />
                          <span
                            style={{ color: rankInfo.current.color }}
                            className="font-medium truncate"
                          >
                            {rankInfo.shortName}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="font-mono-num font-bold text-xs sm:text-sm text-emerald-300">
                      {entry.rankPoints.toLocaleString('en-US')} RP
                    </div>
                    <div className="flex items-center justify-end gap-1 font-mono-num text-[11px] text-amber-300">
                      <TonCrystalIcon size={12} />
                      <span>{entry.totalTon.toLocaleString('en-US')}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 ios-text-secondary" />
                </div>
              </button>
            );
          })}

          {otherRealPlayersCount === 0 && (
            <div
              data-testid="leaderboard-empty-others-notice"
              className="ios-glass-subcard px-3.5 py-3 border-cyan-300/35 flex items-center gap-2.5 text-xs ios-text-secondary"
            >
              <Users className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>Hozircha boshqa haqiqiy o'yinchilar yo'q — do'stlaringizni taklif qiling!</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/15 bg-white/[0.04] flex items-center justify-between gap-3 text-xs ios-text-secondary shrink-0">
          <span>Profilni ochish va 1v1 Duel uchun o‘yinchini bosing</span>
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
