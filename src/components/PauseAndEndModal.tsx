import React from 'react';
import { Settings, ShoppingBag } from 'lucide-react';
import { EVENT_TOTAL_WAVES, FIGHTER_CLASSES } from '../game/constants';
import { getRankForPoints } from '../game/rules';
import type { GameMode, RunSummary } from '../game/types';
import { RankBadgeIcon } from './FighterIcon';
import { RankTitleBanner } from './RankTitleBanner';

interface PauseModalProps {
  wave: number;
  gameMode: GameMode;
  coopRoomCode: string | null;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onAbortEvent: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  wave,
  gameMode,
  coopRoomCode,
  onResume,
  onOpenSettings,
  onRestart,
  onAbortEvent,
  onTitle,
}) => {
  const isEvent = gameMode === 'event';
  const isSnowyGift = gameMode === 'snowy_gift';
  const isCoop = gameMode === 'coop';
  const isDuel = gameMode === 'duel';

  return (
    <div className="ios-glass-backdrop fixed inset-0 z-30 flex justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="my-auto ios-glass-modal w-full max-w-sm max-h-[92dvh] overflow-y-auto cyber-scroll p-6 text-center space-y-5"
      >
        <div>
          <p className="text-xs ios-text-secondary font-mono-num">
            {isSnowyGift
              ? 'Snowy Gift · 5,000,000 HP Event'
              : isEvent
              ? `Qishki Event · Bosqich ${wave}/${EVENT_TOTAL_WAVES}`
              : isDuel
              ? '1v1 Kiber Duel'
              : isCoop
              ? `Ko‘p o‘yinchi · Xona #${coopRoomCode ?? '----'} · To‘lqin ${wave}`
              : `To‘lqin ${wave}`}
          </p>
          <h2 id="pause-title" className="font-display font-bold text-2xl text-white mt-1">
            PAUZA
          </h2>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="ios-glass-btn ios-glass-btn-cyan w-full py-3 min-h-[46px] rounded-full text-white font-display font-bold text-sm cursor-pointer"
          >
            DAVOM ETISH
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="ios-glass-btn w-full py-3 min-h-[46px] rounded-full text-cyan-100 font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>NASTROYKA</span>
          </button>

          {!isEvent && !isSnowyGift && !isCoop && !isDuel && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="ios-glass-btn w-full py-3 min-h-[46px] rounded-full text-white font-display font-bold text-sm cursor-pointer"
            >
              QAYTA BOSHLASH
            </button>
          )}

          {isEvent ? (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onAbortEvent();
              }}
              className="ios-glass-btn ios-glass-btn-amber w-full py-3 min-h-[46px] rounded-full text-amber-100 font-display font-bold text-sm cursor-pointer"
            >
              Eventni yakunlash (Sovg‘alarni olish)
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTitle();
              }}
              className="ios-glass-btn w-full py-3 min-h-[46px] rounded-full ios-text-secondary hover:text-white font-medium text-sm cursor-pointer"
            >
              {isSnowyGift
                ? 'Eventdan chiqish (Menyu)'
                : isDuel
                ? 'Dueldan chiqish (Menyu)'
                : isCoop
                ? 'Xonadan chiqish (Menyu)'
                : 'Asosiy menyu'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  summary: RunSummary;
  isZavoyevatel?: boolean;
  onRestart: () => void;
  onOpenShop: () => void;
  onTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  isZavoyevatel = false,
  onRestart,
  onOpenShop,
  onTitle,
}) => {
  const cls = FIGHTER_CLASSES[summary.classId];
  const rankInfo = getRankForPoints(summary.rankPointsAfter, isZavoyevatel);
  const rankBefore = getRankForPoints(summary.rankPointsBefore, isZavoyevatel);
  const promoted =
    rankInfo.current.tier > rankBefore.current.tier ||
    (rankInfo.current.id === rankBefore.current.id && rankInfo.subDivision !== rankBefore.subDivision);

  return (
    <div className="ios-glass-backdrop fixed inset-0 z-30 flex justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="my-auto ios-glass-modal border-rose-300/45 w-full max-w-md max-h-[92dvh] overflow-y-auto cyber-scroll p-5 sm:p-6 space-y-4"
      >
        <div className="text-center">
          <p className="text-xs font-medium" style={{ color: cls.color }}>
            {cls.name} · {cls.role}
          </p>
          <h2 id="gameover-title" className="font-display font-bold text-3xl text-rose-300 mt-1">
            O‘YIN TUGADI
          </h2>
          {summary.isNewBestWave && (
            <p className="text-xs font-bold text-amber-200 mt-1">
              Yangi rekord to‘lqin o‘rnatildi!
            </p>
          )}
        </div>

        {/* Rank & RP Earned Card */}
        <div
          className="ios-glass-subcard p-3.5 space-y-2"
          style={{ borderColor: `${rankInfo.current.color}55` }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {rankInfo.bannerKey ? (
                <RankTitleBanner
                  bannerKey={rankInfo.bannerKey}
                  fighterId={summary.classId}
                  label={rankInfo.shortName}
                  size="sm"
                />
              ) : (
                <RankBadgeIcon tier={rankInfo.current.tier} color={rankInfo.current.color} size={26} />
              )}
              <div className="min-w-0">
                <div
                  className="font-display font-bold text-sm truncate"
                  style={{ color: rankInfo.isZavoyevatel ? '#FFE600' : rankInfo.current.color }}
                >
                  {rankInfo.shortName}
                </div>
                <div className="text-[11px] ios-text-secondary font-mono-num">
                  +{rankInfo.current.tonBonusPct}% TON Bonus
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span
                className={`font-mono-num font-bold text-sm ${
                  summary.rankPointsEarned < 0 ? 'text-rose-300' : 'text-emerald-200'
                }`}
              >
                {summary.rankPointsEarned >= 0 ? '+' : ''}
                {summary.rankPointsEarned.toLocaleString('en-US')} RP
              </span>
              {promoted && (
                <div className="text-[10px] font-display font-bold text-amber-200">
                  YANGI UNVON!
                </div>
              )}
            </div>
          </div>

          <div className="h-1.5 w-full bg-white/15 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.round(rankInfo.progressRatio * 100)}%`,
                backgroundColor: rankInfo.current.color,
              }}
            />
          </div>
          <div className="flex justify-between text-[10px] ios-text-secondary font-mono-num">
            <span>Jami: {summary.rankPointsAfter.toLocaleString('en-US')} RP</span>
            <span>
              {rankInfo.next
                ? `${rankInfo.next.name}: ${rankInfo.next.minRp.toLocaleString('en-US')} RP`
                : rankInfo.isZavoyevatel
                ? 'ZAVOYEVATEL ★'
                : 'TOP 5 → ZAVOYEVATEL'}
            </span>
          </div>
        </div>

        {/* Frozen Run Metrics */}
        <div className="grid grid-cols-2 gap-2.5 text-sm">
          <div className="ios-glass-subcard p-3">
            <div className="text-xs ios-text-secondary">Yetilgan to‘lqin</div>
            <div className="font-mono-num font-bold text-xl text-cyan-200 mt-0.5">
              {summary.waveReached}
            </div>
          </div>
          <div className="ios-glass-subcard p-3">
            <div className="text-xs ios-text-secondary">Rekord to‘lqin</div>
            <div className="font-mono-num font-bold text-xl text-white mt-0.5">
              {summary.bestWave}
            </div>
          </div>
          <div className="ios-glass-subcard p-3">
            <div className="text-xs ios-text-secondary">Yig‘ilgan TON</div>
            <div className="font-mono-num font-bold text-xl text-amber-200 mt-0.5">
              +{summary.runTonEarned.toLocaleString('en-US')}
            </div>
          </div>
          <div className="ios-glass-subcard p-3">
            <div className="text-xs ios-text-secondary">Eng yuqori kombo</div>
            <div className="font-mono-num font-bold text-xl text-purple-200 mt-0.5">
              x{summary.maxCombo}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs ios-text-secondary font-mono-num px-1">
          <span>Yo‘q qilingan dushmanlar: <strong className="text-white">{summary.kills}</strong></span>
          <span>Jami TON: <strong className="text-amber-200">{summary.totalTonLifetime.toLocaleString('en-US')}</strong></span>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="ios-glass-btn ios-glass-btn-cyan flex-1 py-3.5 min-h-[48px] rounded-full text-white font-display font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              QAYTA O‘YNASH
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenShop();
              }}
              className="ios-glass-btn ios-glass-btn-amber flex-1 py-3.5 min-h-[48px] rounded-full text-white font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>MAGAZIN</span>
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="ios-glass-btn w-full py-3 min-h-[44px] rounded-full text-white font-medium text-sm cursor-pointer"
          >
            Asosiy menyu
          </button>
        </div>
      </div>
    </div>
  );
};
