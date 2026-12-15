import React from 'react';
import { Swords, Trophy, X } from 'lucide-react';
import { FIGHTER_CLASSES } from '../game/constants';
import { getRankForPoints } from '../game/rules';
import type { DuelInvite, DuelSummary } from '../game/types';
import { FighterIcon, RankBadgeIcon, TonCrystalIcon } from './FighterIcon';

interface DuelInvitePopupProps {
  invite: DuelInvite;
  onAccept: (invite: DuelInvite) => void;
  onDecline: (invite: DuelInvite) => void;
}

export const DuelInvitePopup: React.FC<DuelInvitePopupProps> = ({
  invite,
  onAccept,
  onDecline,
}) => {
  const fighter = FIGHTER_CLASSES[invite.fromFighter] ?? FIGHTER_CLASSES.uchburchak;
  const rankInfo = getRankForPoints(invite.fromRankPoints);

  return (
    <div
      data-testid="duel-invite-popup"
      role="dialog"
      aria-modal="false"
      className="ios-glass-modal fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-md border-cyan-300/60 p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-2xl bg-cyan-400/20 border border-cyan-300/50 shrink-0">
            <Swords className="w-5 h-5 text-cyan-200" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num font-bold text-cyan-200">
              1v1 DUEL CHAQIRUVI!
            </div>
            <div className="font-display font-bold text-sm sm:text-base text-white truncate">
              {invite.fromNickname} sizni duelga chaqirdi
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onDecline(invite);
          }}
          aria-label="Rad etish"
          className="ios-glass-btn p-2 rounded-full text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="ios-glass-subcard flex items-center justify-between gap-2 px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <FighterIcon classId={fighter.id} color={fighter.color} size={24} />
          <span className="text-white font-medium truncate">{fighter.name}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <RankBadgeIcon tier={rankInfo.current.tier} color={rankInfo.current.color} size={15} />
          <span className="font-mono-num text-emerald-200 font-bold">
            {invite.fromRankPoints.toLocaleString('en-US')} RP
          </span>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          data-testid="accept-duel-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onAccept(invite);
          }}
          className="ios-glass-btn ios-glass-btn-cyan flex-1 py-2.5 min-h-[42px] rounded-full text-white font-display font-bold text-xs cursor-pointer"
        >
          QABUL QILISH (1v1 DUEL)
        </button>
        <button
          type="button"
          data-testid="decline-duel-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onDecline(invite);
          }}
          className="ios-glass-btn px-4 py-2.5 min-h-[42px] rounded-full text-white font-display font-bold text-xs cursor-pointer"
        >
          RAD ETISH
        </button>
      </div>
    </div>
  );
};

interface DuelResultModalProps {
  summary: DuelSummary;
  onOpenLeaderboard: () => void;
  onTitle: () => void;
}

export const DuelResultModal: React.FC<DuelResultModalProps> = ({
  summary,
  onOpenLeaderboard,
  onTitle,
}) => {
  const rankInfo = getRankForPoints(summary.rankPointsAfter);
  const rankBefore = getRankForPoints(summary.rankPointsBefore);
  const promoted = rankInfo.current.tier > rankBefore.current.tier;
  const oppFighter = FIGHTER_CLASSES[summary.opponentFighter] ?? FIGHTER_CLASSES.uchburchak;

  return (
    <div className="ios-glass-backdrop fixed inset-0 z-40 flex justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        data-testid="duel-result-modal"
        className={`my-auto ios-glass-modal w-full max-w-md max-h-[92dvh] overflow-y-auto cyber-scroll p-5 sm:p-6 space-y-4 ${
          summary.won ? 'border-emerald-300/60' : 'border-rose-300/55'
        }`}
      >
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono-num text-cyan-200">
            <Swords className="w-4 h-4" />
            <span>1v1 KIBER DUEL NATIJASI</span>
          </div>
          <h2
            className={`font-display font-bold text-2xl sm:text-3xl ${
              summary.won ? 'text-emerald-200' : 'text-rose-200'
            }`}
          >
            {summary.won ? '1v1 DUEL G‘ALABASI!' : '1v1 DUEL MAG‘LUBIYATI'}
          </h2>
        </div>

        <div className="ios-glass-subcard p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <FighterIcon classId={oppFighter.id} color={oppFighter.color} size={28} />
            <div className="min-w-0">
              <div className="text-[11px] ios-text-secondary">Raqib</div>
              <div className="font-display font-bold text-sm text-white truncate">
                {summary.opponentNickname}
              </div>
            </div>
          </div>
          <span className="text-xs font-mono-num ios-text-secondary">{oppFighter.name}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="ios-glass-subcard border-amber-300/40 p-3">
            <div className="text-xs ios-text-secondary">Duel Mukofoti (TON)</div>
            <div className="flex items-center gap-1.5 font-mono-num font-bold text-xl text-amber-200 mt-0.5">
              <TonCrystalIcon size={16} />
              <span>+{summary.rewardTon.toLocaleString('en-US')}</span>
            </div>
          </div>

          <div className="ios-glass-subcard border-emerald-300/40 p-3">
            <div className="text-xs ios-text-secondary">Reyting Balli (RP)</div>
            <div
              className={`font-mono-num font-bold text-xl mt-0.5 ${
                summary.rewardRp < 0 ? 'text-rose-200' : 'text-emerald-200'
              }`}
            >
              {summary.rewardRp >= 0 ? '+' : ''}
              {summary.rewardRp.toLocaleString('en-US')} RP
            </div>
          </div>
        </div>

        <div
          className="ios-glass-subcard p-3.5 space-y-2"
          style={{ borderColor: `${rankInfo.current.color}55` }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <RankBadgeIcon tier={rankInfo.current.tier} color={rankInfo.current.color} size={24} />
              <span
                className="font-display font-bold text-sm truncate"
                style={{ color: rankInfo.current.tier === 10 ? '#FFE600' : rankInfo.current.color }}
              >
                {rankInfo.current.name}
              </span>
            </div>
            {promoted && (
              <span className="text-[11px] font-display font-bold text-amber-200">
                YANGI UNVON!
              </span>
            )}
          </div>
          <div className="flex justify-between text-[11px] font-mono-num ios-text-secondary">
            <span>Jami RP: <strong className="text-white">{summary.rankPointsAfter.toLocaleString('en-US')}</strong></span>
            <span>Jami TON: <strong className="text-amber-200">{summary.totalTonLifetime.toLocaleString('en-US')}</strong></span>
          </div>
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            className="ios-glass-btn ios-glass-btn-amber flex-1 py-3 min-h-[46px] rounded-full text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>REYTING</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="ios-glass-btn ios-glass-btn-cyan flex-1 py-3 min-h-[46px] rounded-full text-white font-display font-bold text-xs cursor-pointer"
          >
            ASOSIY MENYU
          </button>
        </div>
      </div>
    </div>
  );
};
