import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, CheckCircle2, Crown, Loader2, Search, Send, ShieldAlert, X } from 'lucide-react';
import {
  FIGHTER_CLASSES,
  MAX_TON_TRANSFER,
  MIN_TON_TRANSFER,
  TON_TRANSFER_PRESETS,
} from '../game/constants';
import { firebaseService } from '../game/firebase';
import {
  getRankForPoints,
  isOwnerPlayerId,
  isPublicAdminBadgeVisible,
  isValidShortPlayerId,
  normalizeShortId,
  validateTonTransfer,
} from '../game/rules';
import type { PlayerDirectoryEntry, SavedProgress } from '../game/types';
import { FighterIcon, RankBadgeIcon, TonCrystalIcon, UcCrystalIcon } from './FighterIcon';

interface TonTransferModalProps {
  localProgress: SavedProgress;
  isAdmin?: boolean;
  onTransferComplete: (params: {
    amount: number;
    target: PlayerDirectoryEntry;
    asAdminGrant: boolean;
    nextTargetTon: number;
    isSelfTarget: boolean;
  }) => void;
  onClose: () => void;
}

export const TonTransferModal: React.FC<TonTransferModalProps> = ({
  localProgress,
  isAdmin: isAdminProp,
  onTransferComplete,
  onClose,
}) => {
  const isAdmin =
    typeof isAdminProp === 'boolean' ? isAdminProp : firebaseService.isShortIdAdmin(localProgress.playerId);
  const [recipientId, setRecipientId] = useState('');
  const [amountInput, setAmountInput] = useState('1000');
  const [asAdminGrant, setAsAdminGrant] = useState(isAdmin);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [resolvedTarget, setResolvedTarget] = useState<PlayerDirectoryEntry | null>(null);
  const [lookupNotFound, setLookupNotFound] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const parsedAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;

  useEffect(() => {
    const clean = normalizeShortId(recipientId);
    setResolvedTarget(null);
    setLookupNotFound(false);
    setErrorMsg(null);

    if (!isValidShortPlayerId(clean)) {
      setLookupBusy(false);
      return;
    }

    if (clean === normalizeShortId(localProgress.playerId) && isAdmin && asAdminGrant) {
      setResolvedTarget({
        uid: firebaseService.getUid(),
        playerId: clean,
        shortId: clean,
        nickname: localProgress.nickname || `Admin-${clean}`,
        equippedFighter: localProgress.equippedFighter,
        rankPoints: localProgress.rankPoints,
        totalTon: localProgress.totalTon,
        isAdmin: true,
        adminVisible: localProgress.adminVisible,
        updatedAt: Date.now(),
      });
      setLookupBusy(false);
      return;
    }

    let cancelled = false;
    setLookupBusy(true);
    const timer = window.setTimeout(() => {
      void firebaseService.resolvePlayerByShortId(clean, false).then((found) => {
        if (cancelled) return;
        setLookupBusy(false);
        if (found) {
          setResolvedTarget(found);
          setLookupNotFound(false);
        } else {
          setResolvedTarget(null);
          setLookupNotFound(true);
        }
      });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    recipientId,
    localProgress.playerId,
    localProgress.nickname,
    localProgress.equippedFighter,
    localProgress.rankPoints,
    localProgress.totalTon,
    localProgress.adminVisible,
    isAdmin,
    asAdminGrant,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const check = validateTonTransfer({
      senderBalance: localProgress.totalTon,
      amount: parsedAmount,
      recipientId,
      senderId: localProgress.playerId,
      asAdminGrant: isAdmin && asAdminGrant,
    });
    if (!check.ok) {
      setErrorMsg(check.error ?? 'Ma’lumotlarni tekshiring.');
      return;
    }

    setSending(true);
    const res = await firebaseService.transferTonToPlayer({
      senderProgress: localProgress,
      recipientId,
      amount: parsedAmount,
      asAdminGrant: isAdmin && asAdminGrant,
    });
    setSending(false);

    if (!res.ok || !res.target) {
      setErrorMsg(res.error ?? 'O‘tkazmani amalga oshirib bo‘lmadi.');
      return;
    }

    onTransferComplete({
      amount: res.amount,
      target: res.target,
      asAdminGrant: Boolean(isAdmin && asAdminGrant),
      nextTargetTon: res.nextTargetTon ?? res.target.totalTon + res.amount,
      isSelfTarget: Boolean(res.isSelfTarget),
    });

    setSuccessMsg(
      `${res.target.nickname} (#${res.target.playerId}) hisobiga +${res.amount.toLocaleString(
        'en-US'
      )} TON muvaffaqiyatli yuborildi!`
    );
    setResolvedTarget((prev) =>
      prev ? { ...prev, totalTon: res.nextTargetTon ?? prev.totalTon + res.amount } : prev
    );
  };

  const targetFighter = resolvedTarget
    ? FIGHTER_CLASSES[resolvedTarget.equippedFighter] ?? FIGHTER_CLASSES.uchburchak
    : null;
  const targetRank = resolvedTarget ? getRankForPoints(resolvedTarget.rankPoints).current : null;
  const showTargetAdminBadge = resolvedTarget
    ? isPublicAdminBadgeVisible(resolvedTarget.isAdmin, resolvedTarget.adminVisible)
    : false;

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-3 sm:p-5 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ton-transfer-title"
        data-testid="ton-transfer-modal"
        className="my-auto w-full max-w-lg max-h-[92dvh] flex flex-col ios-glass-modal border-amber-300/45 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-2xl ios-glass-subcard border-amber-300/45 shrink-0">
              <ArrowRightLeft className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2
                id="ton-transfer-title"
                className="font-display font-bold text-base sm:text-lg text-white truncate"
              >
                TON ULASHISH (O&apos;TKAZMA)
              </h2>
              <div className="flex items-center gap-2 text-[11px] font-mono-num ios-text-secondary">
                <span>Sizning ID: #{localProgress.playerId || '----'}</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-bold">
                  Balans: {localProgress.totalTon.toLocaleString('en-US')} TON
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
            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full ios-glass-btn text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto cyber-scroll p-4 sm:p-5 space-y-4">
          <div
            data-testid="transfer-uc-readonly-notice"
            className="ios-glass-subcard px-3.5 py-2.5 bg-purple-500/15 border-purple-300/45 flex items-center justify-between gap-2 text-[11px]"
          >
            <div className="flex items-center gap-2 min-w-0 text-purple-100">
              <UcCrystalIcon size={15} />
              <span>
                <strong>UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI</strong> — o‘yinchilar o‘rtasida o‘tkazilmaydi.
              </span>
            </div>
            <span className="font-mono-num font-bold text-purple-200 shrink-0">
              {(localProgress.uc ?? 0).toLocaleString('en-US')} UC
            </span>
          </div>

          {/* Recipient 4-digit ID */}
          <div className="space-y-1.5">
            <label
              htmlFor="transfer-recipient-id"
              className="block text-xs font-medium ios-text-secondary"
            >
              Qabul qiluvchi 4 xonali ID (<span className="font-mono-num text-cyan-300">1000–9999</span>)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-cyan-300/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="transfer-recipient-id"
                type="text"
                inputMode="numeric"
                maxLength={4}
                data-testid="transfer-recipient-input"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Masalan: 4829"
                className="ios-glass-input w-full pl-10 pr-4 py-2.5 font-mono-num text-lg tracking-[0.25em] text-white focus:border-amber-300"
              />
            </div>

            {lookupBusy && (
              <div className="flex items-center gap-2 text-xs text-cyan-200 py-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>O‘yinchi qidirilmoqda...</span>
              </div>
            )}

            {resolvedTarget && targetFighter && targetRank && (
              <div
                data-testid="transfer-resolved-recipient"
                className="flex items-center justify-between gap-2 ios-glass-subcard border-emerald-300/50 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FighterIcon classId={targetFighter.id} color={targetFighter.color} size={26} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <strong className="text-sm font-bold text-white truncate">
                        {resolvedTarget.nickname}
                      </strong>
                      <span className="font-mono-num text-[11px] text-cyan-200">
                        #{resolvedTarget.playerId}
                      </span>
                      {showTargetAdminBadge && (
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border text-[10px] font-display font-bold ${
                            isOwnerPlayerId(resolvedTarget.playerId)
                              ? 'bg-[#FFE600]/22 border-[#FFE600]/75 text-[#FFE600]'
                              : 'bg-amber-400/22 border-amber-300/60 text-amber-200'
                          }`}
                        >
                          <Crown className="w-2.5 h-2.5" />
                          {isOwnerPlayerId(resolvedTarget.playerId) ? 'OWNER' : 'ADMIN'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] ios-text-secondary">
                      <RankBadgeIcon tier={targetRank.tier} color={targetRank.color} size={13} />
                      <span>{targetRank.name}</span>
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono-num text-emerald-300 font-bold shrink-0">
                  TOPILDI ✓
                </span>
              </div>
            )}

            {lookupNotFound && (
              <div
                data-testid="transfer-recipient-notfound"
                className="text-xs text-white ios-glass-subcard bg-rose-500/20 border-rose-300/45 px-3.5 py-2"
              >
                #{recipientId} raqamli o‘yinchi topilmadi.
              </div>
            )}
          </div>

          {/* Amount (TON) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="transfer-amount-input" className="font-medium ios-text-secondary">
                Miqdor (TON)
              </label>
              <span className="font-mono-num text-[11px] ios-text-secondary">
                {MIN_TON_TRANSFER.toLocaleString('en-US')} – {MAX_TON_TRANSFER.toLocaleString('en-US')} TON
              </span>
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                <TonCrystalIcon size={16} />
              </span>
              <input
                id="transfer-amount-input"
                type="text"
                inputMode="numeric"
                data-testid="transfer-amount-input"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="1000"
                className="ios-glass-input w-full pl-10 pr-16 py-2.5 font-mono-num font-bold text-base text-amber-300 focus:border-amber-300"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-mono-num ios-text-secondary">
                TON
              </span>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {TON_TRANSFER_PRESETS.map((preset) => {
                const active = parsedAmount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`transfer-preset-${preset}`}
                    onClick={() => setAmountInput(String(preset))}
                    className={`py-2 px-2 rounded-full ios-glass-btn font-mono-num text-[11px] font-bold transition-all cursor-pointer ${
                      active
                        ? 'ios-glass-btn-amber text-[#FFE600]'
                        : 'text-white'
                    }`}
                  >
                    {preset.toLocaleString('en-US')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin Grant Toggle (Visible ONLY to Admin) */}
          {isAdmin && (
            <label className="flex items-center justify-between gap-3 ios-glass-subcard border-amber-300/45 bg-amber-500/12 px-3.5 py-2.5 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-display font-bold text-amber-300">
                  Administrator Sovg‘asi Sifatida Yuborish
                </div>
                <div className="text-[11px] ios-text-secondary">
                  Balansingizdan yechilmaydi · Oltin Admin xabarnomasi boradi
                </div>
              </div>
              <input
                type="checkbox"
                data-testid="transfer-admin-grant-toggle"
                checked={asAdminGrant}
                onChange={(e) => setAsAdminGrant(e.target.checked)}
                className="w-4 h-4 accent-amber-400 shrink-0 cursor-pointer"
              />
            </label>
          )}

          {errorMsg && (
            <div
              data-testid="transfer-error"
              className="ios-glass-subcard px-3.5 py-2.5 bg-rose-500/20 border-rose-300/50 text-xs text-white flex items-center gap-2"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-300" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              data-testid="transfer-success"
              className="ios-glass-subcard px-3.5 py-2.5 bg-emerald-500/20 border-emerald-300/50 text-xs text-white flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-full ios-glass-btn text-white font-display font-bold text-xs cursor-pointer"
            >
              YOPISH
            </button>
            <button
              type="submit"
              data-testid="transfer-submit-btn"
              disabled={sending || !resolvedTarget}
              className="flex-1 py-3 min-h-[46px] rounded-full ios-glass-btn ios-glass-btn-amber disabled:opacity-50 text-[#FFE600] font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{sending ? 'YUBORILMOQDA...' : 'YUBORISH'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
