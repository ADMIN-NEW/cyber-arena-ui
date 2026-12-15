import React from 'react';
import { formatCooldownHms } from '../game/rules';
import type { SeasonResetSummaryModalData, SnowyGiftVictorySummary } from '../game/types';
import { GiftBoxIcon, TonCrystalIcon } from './FighterIcon';

interface SeasonResetModalProps {
  data: SeasonResetSummaryModalData;
  onClose: () => void;
}

export const SeasonResetModal: React.FC<SeasonResetModalProps> = ({ data, onClose }) => {
  return (
    <div
      className="ios-glass-backdrop fixed inset-0 z-50 flex justify-center px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label="Yangi Sezon Boshlandi"
    >
      <div className="my-auto ios-glass-modal border-amber-300/50 w-full max-w-md max-h-[92dvh] overflow-y-auto cyber-scroll p-6">
        <div className="text-center">
          <span className="inline-block rounded-full border border-[#FFE600]/55 bg-[#FFE600]/15 px-3 py-0.5 text-[11px] font-bold tracking-widest text-[#FFE600] uppercase">
            SEZON YANGILANISHI VA TOP 5 ZAVA
          </span>
          <h2 className="mt-2 font-display text-2xl font-black tracking-wide text-white uppercase">
            SEZON #{data.seasonNumber} BOSHLANDI!
          </h2>
          <p className="mt-1 text-xs font-medium ios-text-secondary">
            TOP 5 g‘oliblariga Zava yozildi · Barcha ranklar boshlang‘ich limitga tushirildi · Zava oynasi 24 soat faol!
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="ios-glass-subcard p-3 text-center">
            <div className="text-[10px] font-bold tracking-wider ios-text-secondary uppercase">
              OLDINGI RANK
            </div>
            <div className="mt-1 font-display text-sm font-bold text-white">
              {data.previousRankName}
            </div>
            <div className="font-mono-num text-xs ios-text-secondary">
              {data.previousRp.toLocaleString('en-US')} RP
            </div>
          </div>

          <div className="ios-glass-subcard border-cyan-300/55 p-3 text-center">
            <div className="text-[10px] font-bold tracking-wider text-cyan-200 uppercase">
              YANGI BOSHLANG‘ICH RANK
            </div>
            <div className="mt-1 font-display text-sm font-black text-white">
              {data.newRankName}
            </div>
            <div className="font-mono-num text-xs font-bold text-cyan-200">
              {data.newRp.toLocaleString('en-US')} RP
            </div>
          </div>
        </div>

        {data.zavoyevatelRetained ? (
          <div className="ios-glass-subcard mt-3 border-[#FFE600]/65 bg-amber-500/15 px-3 py-2.5 text-center text-xs font-bold text-[#FFE600]">
            TABRIKLAYMIZ! TOP 5 ZAVOYEVATEL unvoningiz{data.conquerorCount && data.conquerorCount >= 2 ? ` (×${data.conquerorCount})` : ''} yangi sezonda ham saqlandi! Zava oynasi 24 soatga ochildi.
          </div>
        ) : data.zavoyevatelRevoked ? (
          <div className="ios-glass-subcard mt-3 border-amber-300/50 px-3 py-2 text-center text-xs font-semibold text-amber-200">
            Avvalgi ZAVOYEVATEL unvoni yangi sezonda qayta o‘ynaladi.
          </div>
        ) : null}

        <button
          type="button"
          onClick={onClose}
          className="ios-glass-btn ios-glass-btn-amber mt-4 w-full cursor-pointer rounded-full py-3 font-display text-sm font-black tracking-widest text-white uppercase"
        >
          YANGI SEZONGA KIRISH
        </button>
      </div>
    </div>
  );
};

interface SnowyGiftResultModalProps {
  summary: SnowyGiftVictorySummary;
  nowMs: number;
  onReturnToMenu: () => void;
}

export const SnowyGiftResultModal: React.FC<SnowyGiftResultModalProps> = ({
  summary,
  nowMs,
  onReturnToMenu,
}) => {
  const remaining = Math.max(0, summary.nextOpenAt - nowMs);
  return (
    <div
      className="ios-glass-backdrop fixed inset-0 z-50 flex justify-center px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label="Snowy Gift Natijasi"
    >
      <div className="my-auto ios-glass-modal border-sky-300/55 w-full max-w-lg max-h-[92dvh] overflow-y-auto cyber-scroll p-6">
        <div className="flex items-center justify-center gap-2.5">
          <GiftBoxIcon size={28} />
          <div>
            <div className="text-[10px] font-bold tracking-widest text-sky-200 uppercase">
              SNOWY GIFT #{summary.roundId} YORILDI!
            </div>
            <h2 className="font-display text-xl font-black tracking-wide text-white uppercase">
              SOVG‘A QUTISI OCHILDI!
            </h2>
          </div>
        </div>

        <div className="ios-glass-subcard mt-3 border-amber-300/50 px-3.5 py-2.5 text-center text-xs font-bold text-[#FFE600]">
          So‘nggi zarba chempioni: {summary.winnerNickname} (ID: #{summary.winnerShortId})
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="ios-glass-subcard p-2.5">
            <div className="text-[10px] font-bold ios-text-secondary uppercase">SIZNING ZARAR</div>
            <div className="mt-0.5 font-mono-num text-sm font-black text-sky-200">
              {summary.personalDamage.toLocaleString('en-US')}
            </div>
          </div>
          <div className="ios-glass-subcard border-amber-300/45 p-2.5">
            <div className="text-[10px] font-bold text-amber-200 uppercase">TON MUKOFOT</div>
            <div className="mt-0.5 flex items-center justify-center gap-1 font-mono-num text-sm font-black text-white">
              <TonCrystalIcon size={13} />
              +{summary.rewardTon.toLocaleString('en-US')}
            </div>
          </div>
          <div className="ios-glass-subcard border-emerald-300/45 p-2.5">
            <div className="text-[10px] font-bold text-emerald-200 uppercase">RP MUKOFOT</div>
            <div className="mt-0.5 font-mono-num text-sm font-black text-white">
              +{summary.rewardRp} RP
            </div>
          </div>
        </div>

        <div className="ios-glass-subcard mt-3 p-3.5">
          <div className="text-[10px] font-bold tracking-wider ios-text-secondary uppercase">
            ENG KO‘P ZARAR YETKAZGANLAR
          </div>
          <div className="mt-2 space-y-1.5">
            {summary.topDamageers.length === 0 ? (
              <div className="text-xs ios-text-secondary">Ma’lumotlar yangilanmoqda...</div>
            ) : (
              summary.topDamageers.slice(0, 5).map((entry, idx) => (
                <div
                  key={entry.uid}
                  className="flex items-center justify-between rounded-2xl bg-white/10 border border-white/15 px-3 py-1.5 text-xs"
                >
                  <span className="truncate font-semibold text-white">
                    #{idx + 1} {entry.nickname} • ID: #{entry.shortId}
                  </span>
                  <span className="font-mono-num font-bold text-sky-200">
                    {entry.damage.toLocaleString('en-US')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-3 text-center font-mono-num text-xs font-semibold ios-text-secondary">
          Keyingi SNOWY GIFT ochilishigacha: {formatCooldownHms(remaining)}
        </div>

        <button
          type="button"
          onClick={onReturnToMenu}
          className="ios-glass-btn ios-glass-btn-cyan mt-4 w-full cursor-pointer rounded-full py-3 font-display text-sm font-black tracking-widest text-white uppercase"
        >
          ASOSIY MENYUGA QAYTISH
        </button>
      </div>
    </div>
  );
};

interface SnowyGiftBroadcastBannerProps {
  message: string;
  onDismiss: () => void;
}

export const SnowyGiftBroadcastBanner: React.FC<SnowyGiftBroadcastBannerProps> = ({
  message,
  onDismiss,
}) => (
  <div className="ios-glass-card pointer-events-auto fixed top-3 left-1/2 z-50 w-[min(94vw,640px)] -translate-x-1/2 border-amber-300/60 px-4 py-2.5">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <GiftBoxIcon size={20} />
        <p className="truncate text-xs font-bold text-[#FFE600] sm:text-sm">{message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="ios-glass-btn shrink-0 cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold text-white"
      >
        OK
      </button>
    </div>
  </div>
);
