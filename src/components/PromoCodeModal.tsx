import React, { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, ShieldAlert, Sparkles, X } from 'lucide-react';
import { firebaseService } from '../game/firebase';
import { normalizePromoCodeString, normalizeRedeemedCodes } from '../game/rules';
import type { SavedProgress } from '../game/types';
import { TonCrystalIcon, UcCrystalIcon } from './FighterIcon';

interface PromoCodeModalProps {
  localProgress: SavedProgress;
  activeCycleId?: number;
  onPromoRedeemed: (res: {
    nextProgress: SavedProgress;
    code: string;
    rewardTon: number;
    rewardUc: number;
    grantedKopusName: string | null;
    grantedVehicleLabel: string | null;
  }) => void;
  onClose: () => void;
}

export const PromoCodeModal: React.FC<PromoCodeModalProps> = ({
  localProgress,
  activeCycleId = 1,
  onPromoRedeemed,
  onClose,
}) => {
  const [codeInput, setCodeInput] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    code: string;
    rewardTon: number;
    rewardUc: number;
    grantedKopusName: string | null;
    grantedVehicleLabel: string | null;
  } | null>(null);

  const redeemedEntries = Object.entries(normalizeRedeemedCodes(localProgress.redeemedCodes)).sort(
    (a, b) => b[1] - a[1]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessInfo(null);
    const clean = normalizePromoCodeString(codeInput);
    if (clean.length < 3) {
      setErrorMsg('Promo kod kamida 3 ta harf yoki raqamdan iborat bo‘lishi kerak.');
      return;
    }

    setBusy(true);
    const res = await firebaseService.redeemPromoCode({
      rawCode: clean,
      progress: localProgress,
      activeCycleId,
    });
    setBusy(false);

    if (!res.ok || !res.nextProgress) {
      setErrorMsg(res.error ?? 'Promo kodni faollashtirib bo‘lmadi.');
      return;
    }

    const rewardSummary = {
      code: res.code ?? clean,
      rewardTon: res.rewardTon ?? 0,
      rewardUc: res.rewardUc ?? 0,
      grantedKopusName: res.grantedKopusName ?? null,
      grantedVehicleLabel: res.grantedVehicleLabel ?? null,
    };
    setSuccessInfo(rewardSummary);
    setCodeInput('');
    onPromoRedeemed({
      nextProgress: res.nextProgress,
      ...rewardSummary,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center p-3 sm:p-5 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="promo-modal-title"
        data-testid="promo-code-modal"
        className="my-auto w-full max-w-md max-h-[90dvh] flex flex-col ios-glass-modal border-cyan-300/45 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-2xl ios-glass-subcard border-cyan-300/45 shrink-0">
              <KeyRound className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2
                id="promo-modal-title"
                className="font-display font-bold text-base sm:text-lg text-white"
              >
                PROMO KOD FAOLLASHTIRISH
              </h2>
              <p className="text-[11px] ios-text-secondary">
                Admin (#6603) yaratgan maxsus kod bilan mukofotlarni oling
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="promo-modal-close-btn"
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
        <div className="flex-1 min-h-0 overflow-y-auto cyber-scroll p-4 sm:p-5 space-y-4">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div>
              <label
                htmlFor="promo-code-input"
                className="block text-xs font-display font-bold text-white mb-1.5"
              >
                PROMO KODNI KIRITING:
              </label>
              <input
                id="promo-code-input"
                type="text"
                maxLength={24}
                data-testid="promo-code-input"
                value={codeInput}
                onChange={(e) => setCodeInput(normalizePromoCodeString(e.target.value))}
                placeholder="Masalan: KIBER2026"
                className="ios-glass-input w-full px-4 py-2.5 min-h-[46px] font-mono-num font-bold text-base tracking-[0.18em] text-cyan-200 placeholder:tracking-normal placeholder:font-normal"
              />
            </div>

            <button
              type="submit"
              data-testid="promo-code-submit-btn"
              disabled={busy || normalizePromoCodeString(codeInput).length < 3}
              className="w-full py-3 min-h-[46px] rounded-full ios-glass-btn ios-glass-btn-cyan disabled:opacity-50 text-white font-display font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>TEKSHIRILMOQDA...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>FAOLLASHTIRISH</span>
                </>
              )}
            </button>
          </form>

          {errorMsg && (
            <div
              data-testid="promo-code-error"
              className="ios-glass-subcard px-3.5 py-2.5 bg-rose-500/20 border-rose-300/50 text-xs text-white flex items-center gap-2"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-300" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successInfo && (
            <div
              data-testid="promo-code-success"
              className="ios-glass-card p-3.5 bg-emerald-500/18 border-emerald-300/55 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-display font-bold text-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>PROMO KOD ({successInfo.code}) MUVAFFAQIYATLI FAOLLASHTIRILDI!</span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-mono-num">
                {successInfo.rewardTon > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full ios-glass-subcard border-amber-300/45 text-amber-300 font-bold">
                    <TonCrystalIcon size={13} />
                    <span>+{successInfo.rewardTon.toLocaleString('en-US')} TON</span>
                  </span>
                )}
                {successInfo.rewardUc > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full ios-glass-subcard border-purple-300/50 text-purple-200 font-bold">
                    <UcCrystalIcon size={13} />
                    <span>+{successInfo.rewardUc.toLocaleString('en-US')} UC</span>
                  </span>
                )}
                {successInfo.grantedKopusName && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-300/45 text-sky-100 font-bold">
                    Kopus: {successInfo.grantedKopusName}
                  </span>
                )}
                {successInfo.grantedVehicleLabel && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-300/50 text-rose-100 font-bold">
                    {successInfo.grantedVehicleLabel}
                  </span>
                )}
              </div>
            </div>
          )}

          {redeemedEntries.length > 0 && (
            <div className="ios-glass-subcard p-3.5 space-y-2">
              <div className="text-[11px] font-display font-bold text-white">
                FAOLLASHTIRILGAN KODLAR ({redeemedEntries.length}):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {redeemedEntries.slice(0, 8).map(([code]) => (
                  <span
                    key={code}
                    className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/25 font-mono-num text-[11px] text-emerald-300 font-bold"
                  >
                    {code} ✓
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
