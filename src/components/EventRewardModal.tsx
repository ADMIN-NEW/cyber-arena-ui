import React, { useEffect, useState } from 'react';
import { Clock, ShoppingBag, Sparkles } from 'lucide-react';
import { formatCooldownHms, getEventRemainingMs } from '../game/rules';
import type { EventCompletionSummary } from '../game/types';
import { GiftBoxIcon, TonCrystalIcon } from './FighterIcon';

interface EventRewardModalProps {
  summary: EventCompletionSummary;
  onOpenShop: () => void;
  onTitle: () => void;
}

export const EventRewardModal: React.FC<EventRewardModalProps> = ({
  summary,
  onOpenShop,
  onTitle,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const cooldownLabel = formatCooldownHms(getEventRemainingMs(summary.nextAvailableAt, nowMs));

  return (
    <div className="ios-glass-backdrop fixed inset-0 z-30 flex justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-reward-title"
        data-testid="event-reward-modal"
        className="my-auto ios-glass-modal border-amber-300/55 w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-white/15 text-center shrink-0">
          <div className="inline-flex items-center justify-center gap-2 text-amber-200 text-xs font-display font-bold tracking-wider">
            <GiftBoxIcon size={20} />
            <span>EVENT: QISHKI SOVG‘A VA TON OVCHISI</span>
          </div>
          <h2
            id="event-reward-title"
            className={`font-display font-bold text-2xl sm:text-3xl mt-1.5 ${
              summary.victory ? 'text-amber-200' : 'text-cyan-200'
            }`}
          >
            {summary.victory ? "G'ALABA! QORBOBO MAG'LUB ETILDI!" : 'QISHKI EVENT YAKUNLANDI!'}
          </h2>
          <p className="text-xs ios-text-secondary mt-1">
            {summary.giftBoxesOpened} ta Sovg‘a Qutisi ochildi · {summary.kills} ta dushman yo‘q qilindi
          </p>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto cyber-scroll p-5 space-y-4">
          {/* Total TON Gained Summary */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="ios-glass-subcard border-amber-300/45 p-3">
              <div className="text-xs ios-text-secondary">Jami yutuq (Event)</div>
              <div className="flex items-center gap-1.5 font-mono-num font-bold text-xl text-amber-200 mt-0.5">
                <TonCrystalIcon size={18} />
                <span>+{summary.totalTonGained.toLocaleString('en-US')}</span>
              </div>
            </div>

            <div className="ios-glass-subcard p-3">
              <div className="text-xs ios-text-secondary">Jami Saqlangan TON</div>
              <div className="font-mono-num font-bold text-xl text-white mt-0.5">
                {summary.totalTonLifetime.toLocaleString('en-US')}
              </div>
            </div>
          </div>

          {/* Opened Chests / Gift Boxes */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs ios-text-secondary">
              <span className="font-display font-bold text-white tracking-wide">
                OCHILGAN SOVG‘A QUTILARI
              </span>
              <span className="font-mono-num text-amber-200">
                Qutidan: +{summary.chestBonusTon.toLocaleString('en-US')} TON
              </span>
            </div>

            <div className="space-y-2">
              {summary.rewards.map((reward, index) => (
                <div
                  key={`${reward.label}-${index}`}
                  className={`ios-glass-subcard flex items-center justify-between gap-2.5 p-3 text-xs sm:text-sm ${
                    reward.kind === 'upgrade'
                      ? 'border-cyan-300/50 text-cyan-100'
                      : 'border-amber-300/40 text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {reward.kind === 'upgrade' ? (
                      <Sparkles className="w-4 h-4 text-cyan-200 shrink-0" />
                    ) : (
                      <GiftBoxIcon size={18} />
                    )}
                    <span className="font-medium truncate">{reward.label}</span>
                  </div>
                  <span className="font-mono-num font-bold text-amber-200 shrink-0">
                    +{reward.tonAmount.toLocaleString('en-US')} TON
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 6-Hour Cooldown Lock Notice */}
          <div className="ios-glass-subcard flex items-center justify-between gap-2 p-3 text-xs">
            <span className="ios-text-secondary">Keyingi Event ochilish vaqti (6 soat):</span>
            <span className="flex items-center gap-1.5 font-mono-num font-bold text-cyan-200">
              <Clock className="w-3.5 h-3.5" />
              {cooldownLabel}
            </span>
          </div>
        </div>

        <div className="shrink-0 p-4 sm:p-5 border-t border-white/15 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className="ios-glass-btn ios-glass-btn-amber flex-1 py-3 min-h-[46px] rounded-full text-white font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>MAGAZIN</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="ios-glass-btn ios-glass-btn-cyan flex-1 py-3 min-h-[46px] rounded-full text-white font-display font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            ASOSIY MENYU
          </button>
        </div>
      </div>
    </div>
  );
};
