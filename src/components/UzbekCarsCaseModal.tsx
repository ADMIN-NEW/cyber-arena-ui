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
import { UZBEK_CARS_ITEMS, VEHICLE_CLASSES } from '../game/constants';
import { firebaseService } from '../game/firebase';
import {
  computeUzbekCarsCaseState,
  formatUzbekCarsCountdown,
  getEffectiveUzbekCarsSpins,
  getUzbekCarsSpinCostUc,
  rollUzbekCarsCaseItem,
} from '../game/rules';
import type {
  BentleyCaseItemDef,
  BentleyCaseRarity,
  SavedProgress,
  UzbekCarsMeta,
  VehicleId,
} from '../game/types';
import { TonCrystalIcon, UcCrystalIcon } from './FighterIcon';
import { VehicleGlbViewer } from './VehicleGlbViewer';

interface UzbekCarsCaseModalProps {
  progress: SavedProgress;
  uzbekCarsMeta?: UzbekCarsMeta | null;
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
  onOpenUzbekCarsShop: () => void;
  onOpenAdminPanel?: () => void;
  onClose: () => void;
}

const CARD_WIDTH = 150;
const CARD_GAP = 12;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const TOTAL_ROULETTE_CARDS = 80;
const WINNER_INDEX = 65; // Position where wheel stops

const RARITY_BORDER_COLORS: Record<BentleyCaseRarity, string> = {
  legendary: '#FFE600',
  epic: '#a855f7',
  rare: '#38bdf8',
  uncommon: '#34d399',
  common: '#94a3b8',
};

const RARITY_BADGE_LABELS: Record<BentleyCaseRarity, string> = {
  legendary: 'AFSONAVIY (0.5%–1.5%)',
  epic: 'VIP EKSTRASINF',
  rare: 'NOYOB',
  uncommon: 'ODDIY',
  common: 'STANDART',
};

export const UzbekCarsCaseModal: React.FC<UzbekCarsCaseModalProps> = ({
  progress,
  uzbekCarsMeta,
  isAdmin = false,
  onSpinCommit,
  onPlayTick,
  onPlayWinSound,
  onOpenUzbekCarsShop,
  onOpenAdminPanel,
  onClose,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [spinning, setSpinning] = useState<boolean>(false);
  const [stripItems, setStripItems] = useState<BentleyCaseItemDef[]>([]);
  const [selectedWinner, setSelectedWinner] = useState<BentleyCaseItemDef | null>(null);
  const [winModalItem, setWinModalItem] = useState<{
    item: BentleyCaseItemDef;
    unlockedVehicleId: VehicleId | null;
    duplicateTon: number;
  } | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [adminBusy, setAdminBusy] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTickCardRef = useRef<number>(-1);

  // Live 1-second countdown ticker
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const caseState = useMemo(() => {
    return computeUzbekCarsCaseState(uzbekCarsMeta, nowMs);
  }, [uzbekCarsMeta, nowMs]);

  const spinCostUc = getUzbekCarsSpinCostUc();
  const userUc = Math.max(0, Math.floor(progress.uc ?? 0));
  const userCarId = Math.max(0, Math.floor(progress.carIdCount ?? 0));

  // Build random reel strip with a placeholder winner
  useEffect(() => {
    const list: BentleyCaseItemDef[] = [];
    for (let i = 0; i < TOTAL_ROULETTE_CARDS; i++) {
      list.push(rollUzbekCarsCaseItem());
    }
    setStripItems(list);
  }, []);

  // Center the initial reel view
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollLeft = 0;
    }
  }, []);

  const handleSpinClick = () => {
    if (spinning) return;
    setNotice(null);

    if (caseState.frozen) {
      setNotice({
        type: 'err',
        text: 'Uzbek Cars ruletkasi hozirda muzlatilgan holatda.',
      });
      return;
    }

    if (caseState.archived || caseState.expired) {
      setNotice({
        type: 'err',
        text:
          caseState.archivedReason ??
          'Uzbek Cars 30 kunlik muddati yakunlandi.',
      });
      return;
    }

    if (userUc < spinCostUc) {
      setNotice({
        type: 'err',
        text: `Yetarli UC yo‘q (${spinCostUc.toLocaleString('en-US')} UC kerak). UC faqat Admin (#6603) orqali kiritiladi.`,
      });
      return;
    }

    // Determine actual winner using true mathematical probabilities
    const winner = rollUzbekCarsCaseItem();
    setSelectedWinner(winner);

    // Commit state immediately via atomic helper
    const commitRes = onSpinCommit(winner, caseState.cycleId);
    if (!commitRes.ok) {
      setNotice({ type: 'err', text: commitRes.error ?? 'Aylantirish amalga oshmadi.' });
      return;
    }

    // Prepare reel strip: set item at WINNER_INDEX to the actual winner
    const updated = [...stripItems];
    if (updated.length < TOTAL_ROULETTE_CARDS) {
      while (updated.length < TOTAL_ROULETTE_CARDS) {
        updated.push(rollUzbekCarsCaseItem());
      }
    }
    updated[WINNER_INDEX] = winner;
    setStripItems(updated);

    // Launch physics-based spinning animation
    setSpinning(true);
    lastTickCardRef.current = -1;

    const el = containerRef.current;
    if (!el) {
      setSpinning(false);
      setWinModalItem({
        item: winner,
        unlockedVehicleId: commitRes.unlockedVehicleId,
        duplicateTon: commitRes.duplicateCompensationTon,
      });
      return;
    }

    const containerWidth = el.clientWidth || 600;
    const centerOffset = containerWidth / 2 - CARD_WIDTH / 2;
    // Tiny jitter within the winning card to feel organic (±20px)
    const jitter = (Math.random() - 0.5) * 36;
    const targetScrollLeft = WINNER_INDEX * CARD_STEP - centerOffset + jitter;

    const startScrollLeft = el.scrollLeft;
    const distance = targetScrollLeft - startScrollLeft;
    const duration = 5400; // 5.4 seconds dramatic spin
    const startTime = performance.now();

    const cubicBezierEaseOut = (t: number): number => {
      // Quintic ease out for long smooth decelerating coast
      return 1 - Math.pow(1 - t, 4.6);
    };

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progressRatio = Math.min(1, elapsed / duration);
      const eased = cubicBezierEaseOut(progressRatio);
      const currentScroll = startScrollLeft + distance * eased;

      if (el) {
        el.scrollLeft = currentScroll;
      }

      // Audio tick calculation: trigger click when crossing card threshold
      const currentCardIdx = Math.floor((currentScroll + centerOffset) / CARD_STEP);
      if (currentCardIdx !== lastTickCardRef.current && currentCardIdx >= 0) {
        lastTickCardRef.current = currentCardIdx;
        const remaining = 1 - progressRatio;
        const pitch = 0.8 + remaining * 0.5;
        onPlayTick?.(pitch);
      }

      if (progressRatio < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        setSpinning(false);
        const isRare = winner.rarity === 'legendary' || winner.rarity === 'epic';
        onPlayWinSound?.(isRare);
        setWinModalItem({
          item: winner,
          unlockedVehicleId: commitRes.unlockedVehicleId,
          duplicateTon: commitRes.duplicateCompensationTon,
        });
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  // Admin action handlers
  const handleAdminAction = async (
    action: 'freeze' | 'archive' | 'expire' | 'restore'
  ) => {
    if (!isAdmin || adminBusy) return;
    setAdminBusy(true);
    let res: { ok: boolean; error?: string };
    if (action === 'freeze') {
      res = await firebaseService.adminSetUzbekCarsFrozen({
        adminShortId: progress.playerId,
        frozen: !caseState.frozen,
      });
    } else if (action === 'archive') {
      res = await firebaseService.adminArchiveUzbekCars({
        adminShortId: progress.playerId,
        archived: !caseState.archived,
        reason: 'Administrator tomonidan vaqtincha yopildi',
      });
    } else if (action === 'expire') {
      res = await firebaseService.adminSimulateUzbekCarsExpiry({
        adminShortId: progress.playerId,
      });
    } else {
      res = await firebaseService.adminRestoreUzbekCars({
        adminShortId: progress.playerId,
      });
    }
    setAdminBusy(false);
    if (!res.ok) {
      setNotice({ type: 'err', text: res.error ?? 'Admin amalida xatolik yuz berdi.' });
    } else {
      setNotice({
        type: 'ok',
        text: `Admin buyrug‘i (${action}) muvaffaqiyatli bajarildi!`,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/90 backdrop-blur-md select-none overflow-y-auto">
      <div className="relative w-full max-w-4xl max-h-[95vh] flex flex-col bg-slate-900/95 border-2 border-amber-500/50 rounded-3xl shadow-2xl shadow-amber-500/20 overflow-hidden text-white">
        {/* Glow ambient background */}
        <div className="absolute -top-32 -left-32 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-80 h-80 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Top Header with 30-day countdown */}
        <div className="relative z-10 flex items-center justify-between px-5 sm:px-7 py-4 border-b border-amber-500/30 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
              <Crown className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400">
                  UZBEK CARS RULETKASI
                </h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">
                  30 KUNLIK MUDDAT
                </span>
              </div>
              <p className="text-xs text-slate-400">
                12 ta milliy mashina (Traverse RS, Malibu 2, Tracker 2, Gentra, Cobalt...) va VIP Car ID
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Live 30-day Countdown Banner */}
            <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-mono font-bold shadow-inner">
              <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>
                {caseState.frozen
                  ? 'MUZLATILGAN'
                  : caseState.expired
                  ? 'MUDDAT TUGADI'
                  : `30 KUN QOLDI: ${formatUzbekCarsCountdown(caseState.remainingMs)}`}
              </span>
            </div>

            <button
              onClick={onClose}
              disabled={spinning}
              className="w-10 h-10 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 flex items-center justify-center transition active:scale-95 disabled:opacity-50"
              aria-label="Yopish"
            >
              <X className="w-5 h-5 text-slate-300" />
            </button>
          </div>
        </div>

        {/* Mobile countdown bar */}
        <div className="sm:hidden px-4 py-1.5 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-center gap-2 text-xs font-mono font-bold text-amber-300">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          <span>
            {caseState.frozen
              ? 'MUZLATILGAN'
              : caseState.expired
              ? 'MUDDAT TUGADI'
              : `30 KUN QOLDI: ${formatUzbekCarsCountdown(caseState.remainingMs)}`}
          </span>
        </div>

        {/* Notice alert banner if any */}
        {notice && (
          <div
            className={`px-5 py-2.5 text-xs font-bold flex items-center justify-between border-b ${
              notice.type === 'ok'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
            }`}
          >
            <span>{notice.text}</span>
            <button
              onClick={() => setNotice(null)}
              className="text-white/60 hover:text-white ml-2 text-sm font-black"
            >
              ✕
            </button>
          </div>
        )}

        {/* Central Roulette Wheel Area */}
        <div className="relative px-4 sm:px-8 py-6 flex flex-col items-center bg-gradient-to-b from-slate-900/60 via-slate-950/80 to-slate-900/60">
          {/* Wheel frame container */}
          <div className="relative w-full max-w-3xl h-52 sm:h-56 rounded-3xl bg-slate-950/90 border-2 border-amber-500/40 shadow-inner overflow-hidden flex items-center">
            {/* Center target indicator pointer */}
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-1 bg-gradient-to-b from-amber-400 via-yellow-200 to-amber-400 z-30 shadow-[0_0_16px_rgba(255,230,0,0.8)] pointer-events-none" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 w-0 h-0 border-x-8 border-x-transparent border-t-8 border-t-amber-300 z-30 drop-shadow-[0_2px_8px_rgba(255,230,0,0.9)] pointer-events-none" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1 w-0 h-0 border-x-8 border-x-transparent border-b-8 border-b-amber-300 z-30 drop-shadow-[0_-2px_8px_rgba(255,230,0,0.9)] pointer-events-none" />

            {/* Left and right vignette gradients */}
            <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-slate-950 to-transparent z-20 pointer-events-none" />
            <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-slate-950 to-transparent z-20 pointer-events-none" />

            {/* Scrolling track */}
            <div
              ref={containerRef}
              className="w-full h-full flex items-center overflow-x-hidden no-scrollbar px-6"
              style={{ scrollBehavior: 'auto' }}
            >
              <div
                className="flex items-center"
                style={{ gap: `${CARD_GAP}px` }}
              >
                {stripItems.map((item, idx) => {
                  const isWinningTarget = idx === WINNER_INDEX;
                  const borderCol = RARITY_BORDER_COLORS[item.rarity] || '#FFE600';
                  return (
                    <div
                      key={`card-${idx}-${item.id}`}
                      className="flex-shrink-0 flex flex-col items-center justify-between p-3 rounded-2xl border transition-transform relative overflow-hidden"
                      style={{
                        width: `${CARD_WIDTH}px`,
                        height: '185px',
                        background: item.bgGrad,
                        borderColor: borderCol,
                        boxShadow: isWinningTarget
                          ? `0 0 20px ${borderCol}66`
                          : `0 4px 12px rgba(0,0,0,0.4)`,
                      }}
                    >
                      <div className="w-full flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-white/80">
                        <span
                          className="px-1.5 py-0.5 rounded-md text-[9px] font-bold"
                          style={{
                            backgroundColor: `${borderCol}33`,
                            color: borderCol,
                          }}
                        >
                          {item.dropType === 'car_id'
                            ? 'VIP 1%'
                            : `${item.chance}%`}
                        </span>
                        <span className="text-amber-300 text-[10px] font-bold">
                          {item.dropType === 'vehicle' ? 'MASHINA' : 'KUPON'}
                        </span>
                      </div>

                      {/* Icon or mini representation */}
                      <div className="my-auto flex flex-col items-center justify-center">
                        {item.dropType === 'car_id' ? (
                          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shadow-lg shadow-amber-500/30">
                            <Ticket className="w-8 h-8 text-amber-300" />
                          </div>
                        ) : (
                          <div
                            className="w-16 h-14 rounded-xl flex items-center justify-center font-black text-2xl tracking-tighter"
                            style={{
                              backgroundColor: `${item.color}22`,
                              color: item.color,
                              border: `1px solid ${item.color}55`,
                            }}
                          >
                            UZ
                          </div>
                        )}
                      </div>

                      <div className="w-full text-center">
                        <p className="text-xs font-black truncate text-white leading-tight">
                          {item.name}
                        </p>
                        <p className="text-[10px] text-slate-300 truncate font-mono">
                          {item.dropType === 'car_id'
                            ? 'Maxsus VIP Kupon'
                            : '7-bosqichli upgrade'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* User balance and Spin action bar */}
          <div className="w-full max-w-3xl mt-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Player wallet indicators */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-inner">
                <UcCrystalIcon size={20} />
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Balans UC</span>
                  <span className="text-sm font-mono font-black text-cyan-300">
                    {userUc.toLocaleString('en-US')} UC
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-inner">
                <Ticket className="w-5 h-5 text-amber-400" />
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">VIP Car ID</span>
                  <span className="text-sm font-mono font-black text-amber-300">
                    {userCarId} dona
                  </span>
                </div>
              </div>
            </div>

            {/* Spin / Shop Action Buttons */}
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                onClick={onOpenUzbekCarsShop}
                disabled={spinning}
                className="flex-1 sm:flex-initial px-4 py-3 rounded-2xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-xs font-bold text-slate-200 transition active:scale-95 disabled:opacity-50"
              >
                MAGAZIN (SHOP)
              </button>

              <button
                onClick={handleSpinClick}
                disabled={spinning || caseState.frozen || caseState.expired}
                className="flex-1 sm:flex-initial px-7 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-500 text-slate-950 font-black text-sm tracking-wide shadow-lg shadow-amber-500/40 hover:shadow-amber-500/60 transition active:scale-95 disabled:opacity-50 disabled:grayscale flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4 fill-slate-950" />
                <span>
                  {spinning
                    ? 'AYLANMOQDA...'
                    : `AYLANTIRISH (${spinCostUc.toLocaleString('en-US')} UC)`}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Drop Rates & Car Showcase Grid */}
        <div className="relative z-10 px-5 sm:px-8 py-5 border-t border-slate-800 bg-slate-950/70 overflow-y-auto max-h-56 sm:max-h-64">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-black tracking-wider uppercase text-amber-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>Ruletkadagi Barcha Mashinalar va Tushish Ehtimollari</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">
              Narxi: 1,500 UC · Har bir aylanish
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
            {UZBEK_CARS_ITEMS.map((item) => {
              const borderCol = RARITY_BORDER_COLORS[item.rarity] || '#FFE600';
              const vId = 'vehicleId' in item ? (item.vehicleId as VehicleId) : null;
              const isOwned = vId
                ? progress.vehicles?.owned?.includes(vId)
                : false;
              return (
                <div
                  key={`showcase-${item.id}`}
                  className="p-2.5 rounded-xl border flex flex-col justify-between relative overflow-hidden transition hover:scale-[1.02]"
                  style={{
                    backgroundColor: `${item.color}15`,
                    borderColor: `${borderCol}55`,
                  }}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase"
                      style={{
                        backgroundColor: `${borderCol}33`,
                        color: borderCol,
                      }}
                    >
                      {item.chance}%
                    </span>
                    {isOwned && (
                      <span className="text-[9px] font-black text-emerald-400 bg-emerald-500/20 px-1 py-0.5 rounded">
                        BOR
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-black text-white truncate">{item.name}</p>
                  <p className="text-[10px] text-slate-400 truncate font-mono">
                    {item.dropType === 'car_id'
                      ? 'VIP Car ID'
                      : 'Lv.1–7 Upgrade'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Admin Bar (Visible only to owners/admins) */}
        {isAdmin && (
          <div className="px-5 py-3 border-t border-rose-500/30 bg-rose-950/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-rose-300 font-bold">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Admin Boshqaruvi (#6603):</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleAdminAction('freeze')}
                disabled={adminBusy}
                className="px-2.5 py-1 rounded-lg bg-rose-900/60 hover:bg-rose-800/80 border border-rose-700/60 font-bold transition disabled:opacity-50"
              >
                {caseState.frozen ? 'Muzdan chiqarish' : 'Muzlatish'}
              </button>
              <button
                onClick={() => handleAdminAction('expire')}
                disabled={adminBusy}
                className="px-2.5 py-1 rounded-lg bg-amber-900/60 hover:bg-amber-800/80 border border-amber-700/60 font-bold transition disabled:opacity-50"
              >
                30 kunni tugatish (Test)
              </button>
              <button
                onClick={() => handleAdminAction('restore')}
                disabled={adminBusy}
                className="px-2.5 py-1 rounded-lg bg-emerald-900/60 hover:bg-emerald-800/80 border border-emerald-700/60 font-bold transition disabled:opacity-50"
              >
                Qayta tiklash
              </button>
              {onOpenAdminPanel && (
                <button
                  onClick={onOpenAdminPanel}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 font-bold transition"
                >
                  Admin Panel
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Win Celebration Modal Overlay */}
      {winModalItem && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="relative w-full max-w-md p-6 sm:p-7 rounded-3xl bg-slate-900 border-2 border-amber-400 shadow-2xl shadow-amber-500/40 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-300 flex items-center justify-center shadow-lg shadow-amber-500/50 mb-3 animate-bounce">
              <Crown className="w-9 h-9 text-slate-950" />
            </div>

            <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-400/40 mb-2">
              TABRIKLAYMIZ! YANGI YUTUQ!
            </span>

            <h3 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-300 mb-1">
              {winModalItem.item.name}
            </h3>

            <p className="text-xs text-slate-300 mb-4 font-medium">
              {winModalItem.item.subtitle}
            </p>

            {/* 3D Model Preview or Icon card with non-blocking fallback */}
            <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 mb-4 overflow-hidden relative flex items-center justify-center">
              {'vehicleId' in winModalItem.item && winModalItem.item.vehicleId ? (
                <VehicleGlbViewer
                  vehicleId={winModalItem.item.vehicleId as VehicleId}
                  level={1}
                  preset="front"
                  fallbackImage=""
                  alt={winModalItem.item.name}
                />
              ) : (
                <div className="flex flex-col items-center justify-center">
                  <Ticket className="w-16 h-16 text-amber-400 animate-pulse" />
                  <span className="text-xs font-bold text-amber-300 mt-2">
                    MAXSUS VIP CAR ID KUPONI
                  </span>
                </div>
              )}
            </div>

            {/* Outcome description message */}
            {winModalItem.duplicateTon > 0 ? (
              <div className="w-full p-3 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-bold mb-5">
                Bu mashina sizda allaqachon mavjud edi — balansingizga +
                {winModalItem.duplicateTon.toLocaleString('en-US')} TON kompensatsiya qo‘shildi!
              </div>
            ) : winModalItem.unlockedVehicleId ? (
              <div className="w-full p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold mb-5">
                Mashina garajingizga qo‘shildi va jangga tayyorlandi!
              </div>
            ) : (
              <div className="w-full p-3 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold mb-5">
                VIP Car ID qo‘shildi! Magazindan xohlagan mashinani tekin olishingiz mumkin.
              </div>
            )}

            <button
              onClick={() => setWinModalItem(null)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/30 transition active:scale-95"
            >
              QABUL QILISH
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
