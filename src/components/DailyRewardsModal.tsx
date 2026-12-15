import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Gift, ShieldAlert, Sparkles, X } from 'lucide-react';
import { DAILY_REWARD_SCHEDULE } from '../game/constants';
import { formatCooldownHms, getDailyRewardStatus } from '../game/rules';
import type { DailyRewardStepDef, DailyRewardsProgress } from '../game/types';
import { TonCrystalIcon, UcCrystalIcon } from './FighterIcon';

const GiftHeaderIcon = Gift;

interface DailyRewardsModalProps {
  dailyRewards?: DailyRewardsProgress | null;
  totalTon: number;
  ucBalance: number;
  onClaimDailyReward: () => {
    ok: boolean;
    claimedStep?: DailyRewardStepDef;
    nextStreakDay?: number;
    error?: string;
  };
  onClose: () => void;
}

export const DailyRewardsModal: React.FC<DailyRewardsModalProps> = ({
  dailyRewards,
  totalTon,
  ucBalance,
  onClaimDailyReward,
  onClose,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const status = getDailyRewardStatus(dailyRewards, nowMs);
  const currentStep = status.currentStep;

  const handleClaim = () => {
    const res = onClaimDailyReward();
    if (!res.ok) {
      setNotice({
        type: 'err',
        text: res.error ?? 'Bugungi kunlik sovg‘ani hali olib bo‘lmaydi.',
      });
      return;
    }
    const step = res.claimedStep ?? currentStep;
    setNotice({
      type: 'ok',
      text: `${step.label} sovg‘asi olindi: +${step.amount.toLocaleString('en-US')} ${step.currency}!`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-3 sm:p-5 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-rewards-title"
        data-testid="daily-rewards-modal"
        className="my-auto w-full max-w-2xl max-h-[92dvh] flex flex-col ios-glass-modal border-amber-300/45 overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl ios-glass-subcard border-amber-300/45 shrink-0">
              <GiftHeaderIcon className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2
                id="daily-rewards-title"
                className="font-display font-bold text-lg sm:text-xl text-white tracking-wide"
              >
                KUNLIK SOVG‘ALAR (7 KUNLIK SIKL)
              </h2>
              <p className="text-xs ios-text-secondary mt-0.5">
                Har 24 soatda kiring va 550,000 TON hamda 200 UC gacha mukofotlarni oling
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 ios-glass-pill px-3 py-1.5 border-amber-300/40 font-mono-num text-xs font-bold text-amber-300">
              <TonCrystalIcon size={14} />
              <span>{totalTon.toLocaleString('en-US')}</span>
            </div>
            <div className="flex items-center gap-1.5 ios-glass-pill px-3 py-1.5 border-purple-300/45 font-mono-num text-xs font-bold text-purple-200">
              <UcCrystalIcon size={14} />
              <span>{ucBalance.toLocaleString('en-US')} UC</span>
            </div>
            <button
              type="button"
              data-testid="daily-rewards-close-btn"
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

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto cyber-scroll p-4 sm:p-6 space-y-4">
          {/* Status / Cooldown Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 ios-glass-subcard px-4 py-3">
            <div className="flex items-center gap-2 text-xs">
              <Sparkles className="w-4 h-4 text-[#FFE600] shrink-0" />
              <span className="text-white font-medium">
                Navbatdagi kun:{' '}
                <strong className="font-display text-amber-300">{currentStep.label}</strong>
              </span>
            </div>

            <div
              data-testid="daily-reward-status-badge"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-mono-num text-xs font-bold ${
                status.canClaim
                  ? 'bg-emerald-500/20 border-emerald-300/60 text-emerald-200'
                  : 'bg-white/10 border-white/25 text-cyan-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {status.canClaim
                  ? 'BUGUNGI SOVG‘A TAYYOR!'
                  : `KEYINGISI: ${formatCooldownHms(status.remainingMs)}`}
              </span>
            </div>
          </div>

          {notice && (
            <div
              data-testid="daily-reward-notice"
              className={`ios-glass-subcard px-3.5 py-2.5 text-xs flex items-center gap-2 ${
                notice.type === 'ok'
                  ? 'bg-emerald-500/20 border-emerald-300/55 text-white'
                  : 'bg-rose-500/20 border-rose-300/55 text-white'
              }`}
            >
              {notice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0 text-rose-300" />
              )}
              <span className="font-medium">{notice.text}</span>
            </div>
          )}

          {/* 7-Day Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {DAILY_REWARD_SCHEDULE.map((step) => {
              const isCurrent = step.day === status.streakDay;
              const isPastClaimed = step.day < status.streakDay;
              const isUc = step.currency === 'UC';
              const isDay7 = step.day === 7;

              return (
                <div
                  key={step.day}
                  data-testid={`daily-reward-day-${step.day}`}
                  className={`relative ios-glass-card p-3.5 flex flex-col justify-between gap-2 transition-all ${
                    isDay7 ? 'col-span-2 sm:col-span-2' : ''
                  } ${
                    isCurrent && status.canClaim
                      ? isUc
                        ? 'border-purple-300/80 bg-purple-500/18'
                        : 'border-[#FFE600]/80 bg-amber-500/16'
                      : isCurrent
                      ? 'border-cyan-300/70'
                      : isPastClaimed
                      ? 'border-emerald-300/45 opacity-85'
                      : 'border-white/24'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-display font-bold text-xs ${
                        isCurrent
                          ? isUc
                            ? 'text-purple-200'
                            : 'text-[#FFE600]'
                          : isPastClaimed
                          ? 'text-emerald-300'
                          : 'text-white'
                      }`}
                    >
                      {step.label}
                    </span>

                    {isPastClaimed ? (
                      <span className="text-[10px] font-mono-num font-bold text-emerald-300">
                        OLINDI ✓
                      </span>
                    ) : isCurrent ? (
                      <span
                        className={`text-[10px] font-mono-num font-bold ${
                          status.canClaim ? 'text-[#FFE600]' : 'text-cyan-200'
                        }`}
                      >
                        {status.canClaim ? 'TAYYOR' : 'KUTILMOQDA'}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2 py-1">
                    {isUc ? <UcCrystalIcon size={22} /> : <TonCrystalIcon size={22} />}
                    <div className="min-w-0">
                      <div
                        className={`font-mono-num font-bold text-sm sm:text-base leading-tight ${
                          isUc ? 'text-purple-200' : isDay7 ? 'text-[#FFE600]' : 'text-amber-300'
                        }`}
                      >
                        +{step.amount.toLocaleString('en-US')}
                      </div>
                      <div className="text-[10px] font-mono-num ios-text-secondary">
                        {step.currency}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-white/15 bg-white/[0.04] shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="px-5 py-2.5 min-h-[42px] rounded-full ios-glass-btn text-white text-sm font-medium cursor-pointer"
          >
            Orqaga
          </button>

          <button
            type="button"
            data-testid="daily-reward-claim-btn"
            disabled={!status.canClaim}
            onClick={(e) => {
              e.currentTarget.blur();
              handleClaim();
            }}
            className={`px-5 py-2.5 min-h-[44px] rounded-full ios-glass-btn font-display font-bold text-xs sm:text-sm tracking-wide flex items-center gap-2 transition-all whitespace-nowrap ${
              status.canClaim
                ? 'ios-glass-btn-amber text-[#FFE600] cursor-pointer'
                : 'opacity-55 ios-text-secondary cursor-not-allowed'
            }`}
          >
            <GiftHeaderIcon className="w-4 h-4 shrink-0" />
            <span>
              {status.canClaim
                ? `SOVG‘ANI OLISH (+${currentStep.amount.toLocaleString('en-US')} ${currentStep.currency})`
                : `KEYINGISI: ${formatCooldownHms(status.remainingMs)}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
