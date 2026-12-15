import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Clock,
  Crown,
  Flame,
  Lock,
  RotateCcw,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Ticket,
  X,
  Zap,
} from 'lucide-react';
import { BENTLEY_CASE_ITEMS, VEHICLE_CLASSES } from '../game/constants';
import { firebaseService } from '../game/firebase';
import {
  computeBentleyCaseState,
  formatBentleyCountdown,
  getBentleyCaseSpinCostUc,
  getEffectiveBentleySpins,
  rollBentleyCaseItem,
} from '../game/rules';
import type {
  BentleyCaseItemDef,
  BentleyCaseMeta,
  BentleyCaseRarity,
  SavedProgress,
  VehicleId,
} from '../game/types';
import { TonCrystalIcon, UcCrystalIcon } from './FighterIcon';
import { VehicleGlbViewer } from './VehicleGlbViewer';

interface BentleyCaseModalProps {
  progress: SavedProgress;
  bentleyCaseMeta?: BentleyCaseMeta | null;
  isAdmin?: boolean;
  onSpinCommit: (
    wonItem: BentleyCaseItemDef,
    activeCycleId: number
  ) => {
    ok: boolean;
    costUc: number;
    grantedTon: number;
    grantedCarId: number;
    unlockedVehicleId: VehicleId | null;
    duplicateCompensationTon: number;
    error?: string;
  };
  onPlayTick?: (pitchRatio: number) => void;
  onPlayWinSound?: (isRare: boolean) => void;
  onOpenSupercarShop: () => void;
  onOpenAdminPanel?: () => void;
  onClose: () => void;
}

const CARD_WIDTH = 148;
const CARD_GAP = 12;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const TRACK_PAD_LEFT = 16;
const TOTAL_TAPE_CARDS = 66;
const WIN_CARD_INDEX = 52;

const RARITY_LABELS: Record<BentleyCaseRarity, string> = {
  legendary: 'AFSONAVIY',
  epic: 'EKSKLYUZIV',
  rare: 'NOYOB',
  uncommon: 'MAXSUS',
  common: 'ODDIY',
};

const CaseItemArt: React.FC<{ item: BentleyCaseItemDef; compact?: boolean }> = ({
  item,
  compact = false,
}) => {
  const sizeClass = compact ? 'w-24 h-12' : 'w-32 h-16';
  if (item.vehicleId === 'bentley_gt_speed') {
    return (
      <svg viewBox="0 0 240 110" className={sizeClass} aria-hidden="true">
        <ellipse cx="120" cy="96" rx="92" ry="7" fill="#a3e635" opacity="0.24" />
        <path
          d="M84 48 L108 30 L152 30 L176 48 Z"
          fill="#111827"
          stroke="#a3e635"
          strokeWidth="1.8"
        />
        <path
          d="M18 70 C22 52, 48 45, 86 45 L164 45 C196 45, 218 52, 224 68 L224 81 C224 85, 214 87, 202 87 L30 87 C18 87, 15 80, 18 70 Z"
          fill="#84cc16"
          stroke="#ecfccb"
          strokeWidth="1.4"
        />
        <circle cx="62" cy="84" r="16" fill="#090d16" stroke="#bef264" strokeWidth="2.2" />
        <circle cx="62" cy="84" r="7" fill="#1e293b" />
        <circle cx="182" cy="84" r="16" fill="#090d16" stroke="#bef264" strokeWidth="2.2" />
        <circle cx="182" cy="84" r="7" fill="#1e293b" />
      </svg>
    );
  }
  if (item.vehicleId === 'bentley_bentayga_v8') {
    return (
      <svg viewBox="0 0 240 110" className={sizeClass} aria-hidden="true">
        <ellipse cx="120" cy="96" rx="94" ry="7" fill="#c084fc" opacity="0.26" />
        <path
          d="M68 46 L94 22 L188 22 L210 46 Z"
          fill="#13162a"
          stroke="#c084fc"
          strokeWidth="1.8"
        />
        <path
          d="M16 69 C18 50, 42 44, 74 44 L206 44 C218 44, 224 54, 224 69 L224 82 C224 86, 216 88, 204 88 L28 88 C18 88, 14 81, 16 69 Z"
          fill="#1f1638"
          stroke="#c084fc"
          strokeWidth="1.8"
        />
        <line x1="34" y1="81" x2="206" y2="81" stroke="#e879f9" strokeWidth="2.4" />
        <circle cx="60" cy="84" r="17" fill="#07070d" stroke="#c084fc" strokeWidth="2.2" />
        <circle cx="60" cy="84" r="7" fill="#312e81" />
        <circle cx="182" cy="84" r="17" fill="#07070d" stroke="#c084fc" strokeWidth="2.2" />
        <circle cx="182" cy="84" r="7" fill="#312e81" />
      </svg>
    );
  }
  if (item.dropType === 'car_id') {
    return (
      <div className="flex flex-col items-center justify-center">
        <div
          className="px-3.5 py-2 rounded-2xl border border-purple-300/65 bg-purple-500/20 flex items-center gap-1.5 backdrop-blur-md"
          style={{ boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.4), 0 0 18px rgba(168,85,247,0.3)' }}
        >
          <Ticket className="w-5 h-5 text-purple-200 shrink-0" />
          <span className="font-display font-bold text-xs tracking-wider text-white">
            CAR ID
          </span>
        </div>
      </div>
    );
  }
  if (item.dropType === 'bonus') {
    return (
      <div className="flex items-center justify-center">
        <div
          className="w-12 h-12 rounded-2xl border flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]"
          style={{
            borderColor: `${item.color}88`,
            backgroundColor: `${item.color}22`,
          }}
        >
          <Crown className="w-6 h-6" style={{ color: item.color }} />
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center">
      <div
        className="w-12 h-12 rounded-2xl border flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]"
        style={{
          borderColor: `${item.color}70`,
          backgroundColor: `${item.color}1c`,
        }}
      >
        <TonCrystalIcon size={28} />
      </div>
    </div>
  );
};

function buildInitialTape(): BentleyCaseItemDef[] {
  const arr: BentleyCaseItemDef[] = [];
  for (let i = 0; i < TOTAL_TAPE_CARDS; i++) {
    arr.push(rollBentleyCaseItem());
  }
  return arr;
}

export const BentleyCaseModal: React.FC<BentleyCaseModalProps> = ({
  progress,
  bentleyCaseMeta = null,
  isAdmin = false,
  onSpinCommit,
  onPlayTick,
  onPlayWinSound,
  onOpenSupercarShop,
  onOpenAdminPanel,
  onClose,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [fastSpin, setFastSpin] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [tape, setTape] = useState<BentleyCaseItemDef[]>(() => buildInitialTape());
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [wonOutcome, setWonOutcome] = useState<{
    item: BentleyCaseItemDef;
    grantedTon: number;
    grantedCarId: number;
    unlockedVehicleId: VehicleId | null;
    duplicateCompensationTon: number;
  } | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const currentXRef = useRef<number>(0);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        window.cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, []);

  const caseState = computeBentleyCaseState(bentleyCaseMeta, nowMs);
  const ucBalance = Math.max(0, Math.floor(progress.uc ?? 0));
  const carIdCount = Math.max(0, Math.floor(progress.carIdCount ?? 0));
  const spinsCompleted = getEffectiveBentleySpins(progress, caseState.cycleId);
  const spinCostUc = getBentleyCaseSpinCostUc(spinsCompleted);
  const canAfford = ucBalance >= spinCostUc;

  const sortedLoot = useMemo(() => {
    return [...BENTLEY_CASE_ITEMS].sort((a, b) => a.chance - b.chance);
  }, []);

  const stepPreviewCosts = useMemo(() => {
    const startIdx = Math.max(0, spinsCompleted - 3);
    return [0, 1, 2, 3, 4].map((offset) => {
      const idx = startIdx + offset;
      return {
        stepNum: idx + 1,
        cost: getBentleyCaseSpinCostUc(idx),
        active: spinsCompleted === idx,
      };
    });
  }, [spinsCompleted]);

  const applyTrackTransform = (px: number) => {
    currentXRef.current = px;
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${px.toFixed(2)}px, 0, 0)`;
    }
  };

  const handleStartSpin = () => {
    if (spinning) return;
    if (caseState.archived) {
      setNotice({
        type: 'err',
        text: caseState.archivedReason ?? 'Bentley Kays muddati tugagan yoki arxivlangan.',
      });
      return;
    }
    if (caseState.frozen) {
      setNotice({
        type: 'err',
        text: 'Kays Administrator (#6603) tomonidan vaqtincha muzlatilgan.',
      });
      return;
    }
    if (!canAfford) {
      setNotice({
        type: 'err',
        text: `Yetarli UC yo‘q (${spinCostUc} UC kerak). UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI.`,
      });
      return;
    }

    const rolled = rollBentleyCaseItem();
    const commitRes = onSpinCommit(rolled, caseState.cycleId);
    if (!commitRes.ok) {
      setNotice({
        type: 'err',
        text: commitRes.error ?? 'Kaysni aylantirib bo‘lmadi.',
      });
      return;
    }

    setNotice(null);
    setWonOutcome(null);

    const nextTape = buildInitialTape();
    nextTape[WIN_CARD_INDEX] = rolled;
    setTape(nextTape);
    applyTrackTransform(0);
    setSpinning(true);

    const viewportW = viewportRef.current?.clientWidth ?? 680;
    const jitter = (Math.random() - 0.5) * (CARD_WIDTH * 0.42);
    const cardCenterOffset = TRACK_PAD_LEFT + WIN_CARD_INDEX * CARD_STEP + CARD_WIDTH / 2 + jitter;
    const targetX = viewportW / 2 - cardCenterOffset;

    const durationMs = fastSpin ? 1650 : 4500;
    const startTime = performance.now();
    let lastTickStep = -1;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Quintic ease-out for crisp roulette deceleration
      const easeOut = 1 - Math.pow(1 - t, 4.2);
      const posX = targetX * easeOut;
      applyTrackTransform(posX);

      const centerInTrack = viewportW / 2 - posX - TRACK_PAD_LEFT;
      const idxUnderCenter = Math.floor(centerInTrack / CARD_STEP);
      if (idxUnderCenter !== lastTickStep && idxUnderCenter >= 0) {
        lastTickStep = idxUnderCenter;
        onPlayTick?.(t);
      }

      if (t < 1) {
        animFrameRef.current = window.requestAnimationFrame(tick);
      } else {
        animFrameRef.current = null;
        setSpinning(false);
        onPlayWinSound?.(rolled.rarity === 'legendary' || rolled.rarity === 'epic');
        setWonOutcome({
          item: rolled,
          grantedTon: commitRes.grantedTon,
          grantedCarId: commitRes.grantedCarId,
          unlockedVehicleId: commitRes.unlockedVehicleId,
          duplicateCompensationTon: commitRes.duplicateCompensationTon,
        });
      }
    };

    animFrameRef.current = window.requestAnimationFrame(tick);
  };

  const handleAdminAction = async (
    action: 'freeze' | 'archive' | 'expire' | 'restore'
  ) => {
    if (!isAdmin || adminBusy) return;
    setAdminBusy(true);
    let res: { ok: boolean; error?: string };
    if (action === 'freeze') {
      res = await firebaseService.adminSetBentleyCaseFrozen({
        adminShortId: progress.playerId,
        freeze: !caseState.frozen,
      });
    } else if (action === 'archive') {
      res = await firebaseService.adminArchiveBentleyCase({
        adminShortId: progress.playerId,
        reason: 'Administrator tomonidan vaqtincha yopildi',
      });
    } else if (action === 'expire') {
      res = await firebaseService.adminSimulateBentleyCaseExpiry({
        adminShortId: progress.playerId,
      });
    } else {
      res = await firebaseService.adminRestoreBentleyCase({
        adminShortId: progress.playerId,
      });
    }
    setAdminBusy(false);
    if (!res.ok) {
      setNotice({ type: 'err', text: res.error ?? 'Admin amalida xatolik yuz berdi.' });
    } else {
      setNotice({
        type: 'ok',
        text:
          action === 'freeze'
            ? !caseState.frozen
              ? 'Bentley Kays MUZLATILDI!'
              : 'Bentley Kays ERITILDI!'
            : action === 'archive'
            ? 'Bentley Kays arxivga olindi!'
            : action === 'expire'
            ? '15 kunlik muddat yakunlandi (arxiv holatiga o‘tdi).'
            : 'Bentley Kays yangi 15 kunlik sikl bilan tiklandi!',
      });
    }
  };

  return (
    <div className="ios-glass-backdrop fixed inset-0 z-40 flex justify-center p-2.5 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bentley-case-title"
        data-testid="bentley-case-modal"
        className="my-auto ios-glass-modal border-amber-300/45 w-full max-w-5xl max-h-[94dvh] flex flex-col overflow-hidden"
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-4 border-b border-white/15">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/55 text-[10px] font-display font-bold text-amber-200">
                SIKL #{caseState.cycleId}
              </span>
              <span
                data-testid="bentley-case-countdown"
                className={`ios-glass-pill inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-mono-num font-bold ${
                  caseState.frozen
                    ? 'border-sky-300/60 text-sky-100'
                    : caseState.archived
                    ? 'border-rose-300/60 text-rose-100'
                    : 'border-cyan-300/45 text-cyan-100'
                }`}
              >
                {caseState.frozen ? (
                  <>
                    <Snowflake className="w-3 h-3 shrink-0" />
                    <span>MUZLATILGAN ({formatBentleyCountdown(caseState.remainingMs)})</span>
                  </>
                ) : caseState.archived ? (
                  <>
                    <Archive className="w-3 h-3 shrink-0" />
                    <span>ARXIVDA / YOPILGAN</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>15 KUNLIK TAYMER: {formatBentleyCountdown(caseState.remainingMs)}</span>
                  </>
                )}
              </span>
            </div>
            <h2
              id="bentley-case-title"
              className="font-display font-bold text-xl sm:text-2xl text-white tracking-wide mt-1"
            >
              BENTLEY <span className="text-[#FFE600]">KAYS</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="ios-glass-pill border-purple-300/45 flex items-center gap-1.5 px-3 py-1.5">
              <UcCrystalIcon size={15} />
              <span
                data-testid="bentley-uc-balance"
                className="font-mono-num font-bold text-xs sm:text-sm text-purple-100"
              >
                {ucBalance.toLocaleString('en-US')} UC
              </span>
            </div>

            <div className="ios-glass-pill border-amber-300/45 flex items-center gap-1.5 px-3 py-1.5">
              <TonCrystalIcon size={15} />
              <span
                data-testid="bentley-ton-balance"
                className="font-mono-num font-bold text-xs sm:text-sm text-amber-200"
              >
                {progress.totalTon.toLocaleString('en-US')} TON
              </span>
            </div>

            <div className="ios-glass-pill border-purple-300/45 flex items-center gap-1.5 px-3 py-1.5">
              <Ticket className="w-4 h-4 text-purple-200 shrink-0" />
              <span
                data-testid="bentley-carid-balance"
                className="font-mono-num font-bold text-xs sm:text-sm text-purple-100"
              >
                {carIdCount} CAR ID
              </span>
            </div>

            <button
              type="button"
              data-testid="bentley-case-close-btn"
              disabled={spinning}
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              aria-label="Bentley Kaysni yopish"
              className="ios-glass-btn p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-white disabled:opacity-50 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto cyber-scroll px-4 sm:px-6 py-4 space-y-4">
          {notice && (
            <div
              data-testid="bentley-case-notice"
              className={`ios-glass-subcard px-3.5 py-2.5 text-xs flex items-center gap-2 ${
                notice.type === 'ok'
                  ? 'border-emerald-300/55 text-emerald-100'
                  : 'border-rose-300/55 text-rose-100'
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span className="font-medium">{notice.text}</span>
            </div>
          )}

          {/* Policy Strip */}
          <div className="ios-glass-subcard border-purple-300/45 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-purple-100">
            <div className="flex items-center gap-2">
              <UcCrystalIcon size={14} />
              <span>
                <strong>UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI</strong> — 1 va 2-spin{' '}
                <strong>50 UC</strong>, so‘ngra har spin <strong>+50 UC</strong> oshadi.
              </span>
            </div>
            <span className="font-mono-num font-bold text-amber-200">
              Aylantirish: {spinsCompleted} marta
            </span>
          </div>

          {/* Admin Quick Controls (Visible ONLY to Admin #6603) */}
          {isAdmin && (
            <div
              data-testid="bentley-admin-quickbar"
              className="ios-glass-subcard border-amber-300/50 p-3.5 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 text-xs font-display font-bold text-amber-200">
                <Crown className="w-4 h-4 shrink-0" />
                <span>ADMIN (#6603) KAYS NAZORATI:</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={() => void handleAdminAction('freeze')}
                  className="ios-glass-btn ios-glass-btn-cyan px-3 py-1.5 rounded-full text-sky-100 font-display font-bold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  {caseState.frozen ? 'ERITISH' : 'MUZLATISH'}
                </button>
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={() => void handleAdminAction('archive')}
                  className="ios-glass-btn ios-glass-btn-rose px-3 py-1.5 rounded-full text-rose-100 font-display font-bold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  OLIB TASHLASH (ARXIV)
                </button>
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={() => void handleAdminAction('expire')}
                  className="ios-glass-btn ios-glass-btn-amber px-3 py-1.5 rounded-full text-amber-100 font-display font-bold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  15 KUNNI TUGATISH
                </button>
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={() => void handleAdminAction('restore')}
                  className="ios-glass-btn ios-glass-btn-emerald px-3 py-1.5 rounded-full text-emerald-100 font-display font-bold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  QAYTA FAOLLASHTIRISH
                </button>
                {onOpenAdminPanel && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminPanel();
                    }}
                    className="ios-glass-btn px-3 py-1.5 rounded-full text-white font-display font-bold text-[11px] cursor-pointer whitespace-nowrap"
                  >
                    TO‘LIQ PANEL
                  </button>
                )}
              </div>
            </div>
          )}

          {caseState.archived ? (
            <div
              data-testid="bentley-case-archived-notice"
              className="ios-glass-card border-rose-300/50 p-6 sm:p-8 text-center space-y-3"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-400/20 border border-rose-300/50 flex items-center justify-center">
                <Lock className="w-7 h-7 text-rose-200" />
              </div>
              <h3 className="font-display font-bold text-lg sm:text-xl text-white">
                BENTLEY KAYS HOZIRCHA MAVJUD EMAS
              </h3>
              <p className="text-xs sm:text-sm ios-text-secondary max-w-lg mx-auto">
                {caseState.archivedReason ??
                  'Ushbu kaysning 15 kunlik muddati tugagan yoki administrator tomonidan vaqtincha yopilgan.'}{' '}
                Siz <strong className="text-amber-200">SUPER CAR (MAGAZIN)</strong> bo‘limida TON, UC yoki CAR ID orqali Bentley avtomobillarini qo‘lga kiritishingiz mumkin!
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="bentley-archived-supercar-btn"
                  onClick={() => {
                    onClose();
                    onOpenSupercarShop();
                  }}
                  className="ios-glass-btn ios-glass-btn-amber px-5 py-2.5 rounded-full text-white font-display font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  SUPER CAR (MAGAZIN) GA O‘TISH
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={adminBusy}
                    onClick={() => void handleAdminAction('restore')}
                    className="ios-glass-btn ios-glass-btn-emerald px-4 py-2.5 rounded-full text-white font-display font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>QAYTA FAOLLASHTIRISH (+15 KUN)</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Roulette Arena */
            <div className="ios-glass-card relative p-4 sm:p-5 space-y-4 overflow-hidden">
              {caseState.frozen && (
                <div
                  data-testid="bentley-case-frozen-overlay"
                  className="bg-slate-950/72 backdrop-blur-md absolute inset-0 z-30 flex flex-col items-center justify-center p-5 text-center gap-2.5 rounded-[22px]"
                >
                  <div className="w-14 h-14 rounded-2xl bg-sky-400/20 border border-sky-300/60 flex items-center justify-center">
                    <Snowflake className="w-7 h-7 text-sky-200" />
                  </div>
                  <h3 className="font-display font-bold text-lg sm:text-xl text-sky-100">
                    KAYS MUZLATILGAN (ADMIN TOMONIDAN)
                  </h3>
                  <p className="text-xs ios-text-secondary max-w-md">
                    Administrator (#6603) ushbu kaysni vaqtincha muzlatib qo‘ydi. Aylantirish to‘xtatilgan, ammo{' '}
                    <strong className="text-amber-200">SUPER CAR (MAGAZIN)</strong> bo‘limi ishlamoqda.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSupercarShop();
                    }}
                    className="ios-glass-btn ios-glass-btn-amber mt-1 px-4 py-2 rounded-full text-white font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    SUPER CAR (MAGAZIN) GA O‘TISH
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold text-white tracking-wider">
                    UC RULETKA LENTASI
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/45 text-amber-200 font-mono-num text-[11px] font-bold">
                    2× Bentley (2.5%) · CAR ID (4%)
                  </span>
                </div>

                <label className="inline-flex items-center gap-2 ios-text-secondary hover:text-white cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={fastSpin}
                    disabled={spinning}
                    onChange={(e) => setFastSpin(e.target.checked)}
                    className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                  />
                  <Zap className="w-3.5 h-3.5 text-amber-200" />
                  <span>Tezkor ochish (Fast)</span>
                </label>
              </div>

              {/* Roulette Viewport */}
              <div
                ref={viewportRef}
                data-testid="bentley-roulette-viewport"
                className="ios-glass-subcard relative w-full h-44 sm:h-48 overflow-hidden roulette-mask flex items-center"
              >
                {/* Center Laser Pointer */}
                <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center justify-between">
                  <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[13px] border-t-amber-300" />
                  <div className="w-[2.5px] h-full bg-gradient-to-b from-amber-300 via-white to-amber-300" />
                  <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[13px] border-b-amber-300" />
                </div>

                {/* Center Highlight Frame */}
                <div className="absolute top-2 bottom-2 left-1/2 -translate-x-1/2 w-[154px] rounded-[20px] border border-amber-300/50 bg-white/10 pointer-events-none z-10" />

                {/* Moving Tape */}
                <div
                  ref={trackRef}
                  className="flex items-center will-change-transform"
                  style={{
                    gap: `${CARD_GAP}px`,
                    paddingLeft: `${TRACK_PAD_LEFT}px`,
                    transform: 'translate3d(0px, 0, 0)',
                  }}
                >
                  {tape.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      style={{
                        width: `${CARD_WIDTH}px`,
                        background: item.bgGrad,
                        borderColor: `${item.color}70`,
                      }}
                      className="shrink-0 h-36 sm:h-40 rounded-[20px] border p-2.5 flex flex-col items-center justify-between text-center shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.4)]"
                    >
                      <span
                        className="px-2 py-0.5 rounded-full text-[9px] font-display font-bold tracking-wider border bg-black/35"
                        style={{
                          color: item.color,
                          borderColor: `${item.color}66`,
                        }}
                      >
                        {RARITY_LABELS[item.rarity]}
                      </span>

                      <div className="flex-1 flex items-center justify-center w-full">
                        <CaseItemArt item={item} compact />
                      </div>

                      <div className="w-full">
                        <div className="font-display font-bold text-[11px] text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[9px] font-mono-num ios-text-secondary truncate">
                          {item.chance}% shans
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Spin & Shop Action Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  data-testid="bentley-spin-btn"
                  disabled={spinning || caseState.frozen || caseState.archived}
                  onClick={handleStartSpin}
                  className={`ios-glass-btn w-full sm:w-auto min-w-[260px] px-7 py-3 min-h-[46px] rounded-full font-display font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer ${
                    spinning
                      ? 'opacity-50 ios-text-secondary cursor-wait'
                      : canAfford
                      ? 'ios-glass-btn-amber text-white'
                      : 'ios-glass-btn-rose text-rose-100'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{spinning ? 'AYLANMOQDA...' : 'AYLANTIRISH'}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 font-mono-num font-bold text-xs">
                    {spinCostUc} UC
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="bentley-open-supercar-shop-btn"
                  disabled={spinning}
                  onClick={() => {
                    onClose();
                    onOpenSupercarShop();
                  }}
                  className="ios-glass-btn ios-glass-btn-purple w-full sm:w-auto px-5 py-3 min-h-[46px] rounded-full text-white font-display font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  SUPER CAR (MAGAZIN)
                </button>
              </div>

              {/* Dynamic UC Cost Progression */}
              <div className="pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-mono-num">
                <span className="ios-text-secondary mr-1">UC Narx jadvali (1ga1 o‘sish):</span>
                {stepPreviewCosts.map((step, i) => (
                  <React.Fragment key={step.stepNum}>
                    {i > 0 && <span className="text-white/35">→</span>}
                    <span
                      className={`px-2.5 py-0.5 rounded-full border ${
                        step.active
                          ? 'bg-amber-400/25 border-amber-300/75 text-[#FFE600] font-bold'
                          : 'bg-white/10 border-white/20 ios-text-secondary'
                      }`}
                    >
                      {step.stepNum}-spin: {step.cost} UC{step.stepNum === 5 ? '...' : ''}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* 10-Item Loot Showcase */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-white tracking-wide">
                KAYS ICHIDAGI SOVRINLAR (10 TA ELEMENT)
              </h3>
              <span className="text-[11px] font-mono-num ios-text-secondary">
                Bentley chiqsa qayta tushganda +500,000 / +750,000 TON beriladi
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {sortedLoot.map((item) => (
                <div
                  key={item.id}
                  data-testid={`bentley-loot-${item.id}`}
                  style={{
                    background: `linear-gradient(145deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04)), ${item.bgGrad}`,
                    borderColor: `${item.color}66`,
                  }}
                  className="ios-glass-card p-3 flex flex-col items-center justify-between text-center gap-2"
                >
                  <div className="w-full flex items-center justify-between gap-1 text-[9px] font-mono-num">
                    <span
                      className="px-2 py-0.5 rounded-full font-display font-bold bg-black/35 border border-white/20"
                      style={{ color: item.color }}
                    >
                      {RARITY_LABELS[item.rarity]}
                    </span>
                    <span className="font-bold text-white">{item.chance}%</span>
                  </div>

                  <div className="py-1 flex items-center justify-center">
                    <CaseItemArt item={item} compact />
                  </div>

                  <div className="w-full">
                    <div className="font-display font-bold text-xs text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-[10px] ios-text-secondary line-clamp-2 mt-0.5">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Win Celebration Overlay */}
        {wonOutcome && (
          <div
            data-testid="bentley-win-modal"
            className="ios-glass-backdrop fixed inset-0 z-50 flex justify-center p-4"
          >
            <div
              className="my-auto ios-glass-modal w-full max-w-md border-2 p-5 sm:p-6 text-center space-y-3.5"
              style={{ borderColor: wonOutcome.item.color }}
            >
              <span
                className="inline-block px-3.5 py-1 rounded-full text-[11px] font-display font-bold tracking-wider border bg-white/10"
                style={{
                  color: wonOutcome.item.color,
                  borderColor: `${wonOutcome.item.color}88`,
                }}
              >
                {RARITY_LABELS[wonOutcome.item.rarity]} YUTUQ
              </span>

              <h3 className="font-display font-bold text-2xl text-white">TABRIKLAYMIZ!</h3>

              {wonOutcome.item.vehicleId ? (
                <div className="rounded-[20px] overflow-hidden border border-white/25 bg-white/5">
                  <VehicleGlbViewer
                    vehicleId={wonOutcome.item.vehicleId}
                    level={1}
                    preset="hero"
                    fallbackImage={VEHICLE_CLASSES[wonOutcome.item.vehicleId]?.defaultImage ?? ''}
                    alt={wonOutcome.item.name}
                  />
                </div>
              ) : (
                <div className="py-4 flex items-center justify-center">
                  <CaseItemArt item={wonOutcome.item} />
                </div>
              )}

              <div>
                <div
                  className="font-display font-bold text-lg"
                  style={{ color: wonOutcome.item.color }}
                >
                  {wonOutcome.item.name}
                </div>
                <p className="text-xs ios-text-secondary mt-1">{wonOutcome.item.subtitle}</p>
              </div>

              <div className="ios-glass-subcard p-3.5 text-xs text-white font-mono-num">
                {wonOutcome.unlockedVehicleId ? (
                  <span className="text-emerald-200 font-bold flex items-center justify-center gap-1.5">
                    <Flame className="w-4 h-4 shrink-0" />
                    <span>SUPER CAR garajingizga doimiy ochildi va tanlandi!</span>
                  </span>
                ) : wonOutcome.duplicateCompensationTon > 0 ? (
                  <span className="text-amber-200 font-bold">
                    Bu Bentley sizda bor edi → +{wonOutcome.duplicateCompensationTon.toLocaleString('en-US')}{' '}
                    TON kompensatsiya berildi!
                  </span>
                ) : wonOutcome.grantedCarId > 0 ? (
                  <span className="text-purple-100 font-bold">
                    +{wonOutcome.grantedCarId}× CAR ID kuponi qo‘shildi! SUPER CAR bo‘limida Bentley oching!
                  </span>
                ) : (
                  <span className="text-cyan-100 font-bold">
                    +{wonOutcome.grantedTon.toLocaleString('en-US')} TON balansingizga qo‘shildi!
                  </span>
                )}
              </div>

              <button
                type="button"
                data-testid="bentley-win-continue-btn"
                onClick={() => setWonOutcome(null)}
                className="ios-glass-btn ios-glass-btn-amber w-full py-3 rounded-full text-white font-display font-bold text-sm cursor-pointer"
              >
                DAVOM ETISH
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
