import React from 'react';
import { CarFront, Crown, Gift, Percent, Sparkles, X } from 'lucide-react';
import type { PlayerNotification } from '../game/types';
import { CompanionVectorIcon } from './CompanionIcon';
import { GiftBoxIcon, TonCrystalIcon, UcCrystalIcon } from './FighterIcon';

interface TonNotificationBannerProps {
  notification: PlayerNotification;
  onDismiss: () => void;
}

export const TonNotificationBanner: React.FC<TonNotificationBannerProps> = ({
  notification,
  onDismiss,
}) => {
  const kind = notification.kind;
  const isZavPromo = kind === 'zavoyevatel_promoted';
  const isSnowyGift = kind === 'snowy_gift_reward';
  const isSeason = kind === 'season_reset';
  const isBonusPass = kind === 'bonus_pass_freeze' || kind === 'bonus_pass_cycle';
  const isUcNotif = kind === 'admin_uc_grant' || kind === 'admin_uc_deduct';
  const isCarIdNotif = kind === 'admin_car_id_grant' || kind === 'admin_car_id_deduct';
  const isCashback = kind === 'upgrade_cashback';
  const isDailyReward = kind === 'daily_reward';
  const isPromoRedeemed = kind === 'promo_redeemed';
  const isAdminGrant =
    notification.fromAdmin ||
    kind === 'admin_ton_grant' ||
    kind === 'admin_uc_grant' ||
    kind === 'admin_car_id_grant';
  const isDeduct =
    kind === 'admin_ton_deduct' ||
    kind === 'admin_uc_deduct' ||
    kind === 'admin_car_id_deduct' ||
    kind === 'admin_account_reset' ||
    kind === 'zavoyevatel_revoked';

  const headerLabel =
    kind === 'zavoyevatel_promoted'
      ? 'ZAVOYEVATEL UNVONI OCHILDI!'
      : kind === 'zavoyevatel_revoked'
      ? 'ZAVOYEVATEL YANGILANISHI'
      : kind === 'season_reset'
      ? 'YANGI SEZON BOSHLANDI'
      : kind === 'snowy_gift_reward'
      ? 'SNOWY GIFT MUKOFOTI'
      : kind === 'upgrade_cashback'
      ? 'KUCHAYTIRISH SKITKASI (QAYTIM)!'
      : kind === 'daily_reward'
      ? 'KUNLIK SOVG‘A OLINDI!'
      : kind === 'promo_redeemed'
      ? 'PROMO KOD FAOLLASHTIRILDI!'
      : kind === 'admin_uc_grant'
      ? 'ADMIN UC DONATI!'
      : kind === 'admin_uc_deduct'
      ? 'ADMIN UC O‘ZGARISHI'
      : kind === 'admin_car_id_grant'
      ? 'ADMIN CAR ID KUPONI!'
      : kind === 'admin_car_id_deduct'
      ? 'ADMIN CAR ID O‘ZGARISHI'
      : kind === 'bonus_pass_freeze' || kind === 'bonus_pass_cycle'
      ? 'BONUS PASS YANGILANISHI'
      : kind === 'admin_rank_set'
      ? 'ADMINISTRATOR UNVON XABARI'
      : isDeduct
      ? 'ADMINISTRATOR XABARI'
      : isAdminGrant
      ? 'ADMINISTRATOR MUKOFOTI'
      : 'YANGI TON O‘TKAZMASI';

  const isGoldStyle = isZavPromo || (isAdminGrant && !isDeduct) || isSnowyGift || isDailyReward;

  return (
    <div
      data-testid="ton-notification-banner"
      data-from-admin={isAdminGrant ? 'true' : 'false'}
      data-notif-kind={kind}
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[92vw] max-w-lg pointer-events-auto"
    >
      <div
        className={`ios-glass-card rounded-[24px] px-4 py-3 flex items-center justify-between gap-3 ${
          isDeduct
            ? 'border-rose-300/60'
            : isCashback
            ? 'border-emerald-300/65'
            : isPromoRedeemed
            ? 'border-cyan-300/65'
            : isUcNotif
            ? 'border-purple-300/65'
            : isGoldStyle
            ? 'border-amber-300/70'
            : 'border-sky-300/60'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`p-2 rounded-2xl border shrink-0 ${
              isDeduct
                ? 'bg-rose-400/20 border-rose-300/50'
                : isCashback
                ? 'bg-emerald-400/20 border-emerald-300/55'
                : isUcNotif
                ? 'bg-purple-400/20 border-purple-300/55'
                : isGoldStyle
                ? 'bg-amber-400/20 border-amber-300/65'
                : 'bg-cyan-400/20 border-cyan-300/50'
            }`}
          >
            {notification.unlockedCompanionId ? (
              <CompanionVectorIcon companionId={notification.unlockedCompanionId} size={22} />
            ) : isCashback ? (
              <Percent className="w-5 h-5 text-emerald-200" />
            ) : isDailyReward || isPromoRedeemed ? (
              <Gift className="w-5 h-5 text-[#FFE600]" />
            ) : isSnowyGift ? (
              <GiftBoxIcon size={20} />
            ) : isUcNotif ? (
              <UcCrystalIcon size={20} />
            ) : isCarIdNotif ? (
              <CarFront className={`w-5 h-5 ${isDeduct ? 'text-rose-200' : 'text-[#FFE600]'}`} />
            ) : isZavPromo || isAdminGrant ? (
              <Crown className="w-5 h-5 text-[#FFE600]" />
            ) : (
              <TonCrystalIcon size={20} />
            )}
          </div>
          <div className="min-w-0">
            <div
              className={`text-[10px] font-display font-bold tracking-wider uppercase flex items-center gap-1 ${
                isDeduct
                  ? 'text-rose-200'
                  : isCashback
                  ? 'text-emerald-200'
                  : isGoldStyle
                  ? 'text-[#FFE600]'
                  : 'text-cyan-200'
              }`}
            >
              {(isGoldStyle || isSeason || isCashback || isPromoRedeemed) && (
                <Sparkles className="w-3 h-3" />
              )}
              <span>{headerLabel}</span>
            </div>
            <p className="font-display font-bold text-xs sm:text-sm text-white leading-snug mt-0.5">
              {notification.message}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Xabarnomani yopish"
          className="ios-glass-btn p-2 rounded-full text-white shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
