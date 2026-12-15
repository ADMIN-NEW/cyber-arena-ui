import React, { useEffect, useState } from 'react';
import { ArrowUpCircle, CheckCircle2, Clock, Crown, Flame, Gift, Lock, MapPin, Percent, Shield, ShieldAlert, Snowflake, Sparkles, Ticket, X, Zap } from 'lucide-react';
import {
  ARENA_MAP_LIST,
  type ArenaMapId,
  BONUS_PASS_BANNER_IMAGE,
  FIGHTER_LIST,
  KOPUS_LIST,
  PERMANENT_UPGRADES,
  SUPERCAR_VEHICLE_LIST,
  VEHICLE_LIST,
} from '../game/constants';
import {
  canPurchasePermanentUpgrade,
  computeBonusPassState,
  formatSeasonCountdown,
  formatSupercarTonLabel,
  formatUpgradeCashbackMessage,
  getKopusUpgradeCost,
  getPermanentUpgradeCost,
  getVehicleUpgradeCostUc,
  isVehicleAvailableInCycle,
  normalizeKopusProgress,
  normalizeVehicleProgress,
} from '../game/rules';
import type {
  BonusPassMeta,
  FighterClassId,
  KopusId,
  PermanentUpgradeId,
  SavedProgress,
  UpgradeCashbackResult,
  VehicleId,
} from '../game/types';
import {
  FighterIcon,
  HypercarIcon,
  KopusArmorIcon,
  TonCrystalIcon,
  UcCrystalIcon,
} from './FighterIcon';
import { VehicleGlbViewer } from './VehicleGlbViewer';
import type { ShopCameraPreset } from '../game/vehicleGlb';

export type ShopTab = 'fighters' | 'kopus' | 'upgrades' | 'bonus_pass' | 'supercar' | 'arena_maps';

interface ShopModalProps {
  progress: SavedProgress;
  bonusPassMeta?: BonusPassMeta | null;
  initialTab?: ShopTab;
  onBuyPermanentUpgrade: (upgradeId: PermanentUpgradeId) => UpgradeCashbackResult;
  onBuyOrEquipFighter: (fighterId: FighterClassId) => void;
  onBuyOrEquipKopus: (kopusId: KopusId) => void;
  onUpgradeKopus: (kopusId: KopusId) => UpgradeCashbackResult;
  onBuyOrEquipVehicle: (vehicleId: VehicleId, activeCycleId: number) => { ok: boolean; error?: string };
  onBuyOrExchangeSupercar?: (
    vehicleId: VehicleId,
    method: 'uc' | 'ton' | 'car_id' | 'equip'
  ) => { ok: boolean; error?: string };
  onBuyOrEquipArenaMap?: (
    mapId: ArenaMapId
  ) => { ok: boolean; action: 'equipped' | 'unlocked' | 'error'; error?: string };
  onUnequipVehicle: () => void;
  onUpgradeVehicle: (vehicleId: VehicleId) => UpgradeCashbackResult;
  onClaimBonusPassReward: (cycleId: number) => { ok: boolean; bonusTon?: number; error?: string };
  onOpenBentleyCase?: () => void;
  onClose: () => void;
  onStartRun: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  progress,
  bonusPassMeta = null,
  initialTab = 'fighters',
  onBuyPermanentUpgrade,
  onBuyOrEquipFighter,
  onBuyOrEquipKopus,
  onUpgradeKopus,
  onBuyOrEquipVehicle,
  onBuyOrExchangeSupercar,
  onBuyOrEquipArenaMap,
  onUnequipVehicle,
  onUpgradeVehicle,
  onClaimBonusPassReward,
  onOpenBentleyCase,
  onClose,
  onStartRun,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>(initialTab);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [angleByVehicle, setAngleByVehicle] = useState<Record<VehicleId, number>>({
    kumush_hypercar: 0,
    qizil_v12_hypercar: 0,
    bentley_gt_speed: 0,
    bentley_bentayga_v8: 0,
  });
  const [presetByVehicle, setPresetByVehicle] = useState<Record<VehicleId, ShopCameraPreset>>({
    kumush_hypercar: 'hero',
    qizil_v12_hypercar: 'hero',
    bentley_gt_speed: 'hero',
    bentley_bentayga_v8: 'hero',
  });
  const [viewModeByVehicle, setViewModeByVehicle] = useState<Record<VehicleId, '3d' | 'photo'>>({
    kumush_hypercar: '3d',
    qizil_v12_hypercar: '3d',
    bentley_gt_speed: '3d',
    bentley_bentayga_v8: '3d',
  });
  const [shopNotice, setShopNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const kopusState = normalizeKopusProgress(progress.kopus);
  const vehicleState = normalizeVehicleProgress(progress.vehicles);
  const bpState = computeBonusPassState(bonusPassMeta, nowMs);
  const ucBalance = Math.max(0, Math.floor(progress.uc ?? 0));
  const carIdCount = Math.max(0, Math.floor(progress.carIdCount ?? 0));
  const claimedCycles = Array.isArray(progress.bonusPassClaimedCycles)
    ? progress.bonusPassClaimedCycles
    : [];
  const cycleRewardClaimed = claimedCycles.includes(bpState.cycleId);

  return (
    <div
      className="ios-glass-backdrop fixed inset-0 z-40 flex justify-center p-2 sm:p-4"
      style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom))' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className="my-auto ios-glass-modal w-full max-w-4xl max-h-[94dvh] sm:max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-6 py-2.5 sm:py-4 border-b border-white/15">
          <div>
            <p className="text-[11px] sm:text-xs text-cyan-200 font-medium">
              PRO jangchilar, Kopus, Super Car, Arena Map va kuchaytirishlar
            </p>
            <h2 id="shop-title" className="font-display font-bold text-xl sm:text-2xl text-white tracking-wide">
              MAGAZIN
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="ios-glass-pill border-amber-300/45 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 sm:py-1.5">
              <TonCrystalIcon size={17} />
              <div className="text-right">
                <div
                  data-testid="shop-ton-balance"
                  className="font-mono-num font-bold text-xs sm:text-base text-amber-200 leading-tight"
                >
                  {progress.totalTon.toLocaleString('en-US')} TON
                </div>
                <div className="text-[9px] sm:text-[10px] ios-text-secondary font-mono-num">
                  TON Balansi
                </div>
              </div>
            </div>

            <div
              title="UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI"
              className="ios-glass-pill border-purple-300/45 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 sm:py-1.5"
            >
              <UcCrystalIcon size={17} />
              <div className="text-right">
                <div
                  data-testid="shop-uc-balance"
                  className="font-mono-num font-bold text-xs sm:text-base text-purple-100 leading-tight"
                >
                  {ucBalance.toLocaleString('en-US')} UC
                </div>
                <div className="text-[9px] sm:text-[10px] ios-text-secondary font-mono-num">
                  Admin Donat
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              aria-label="Magazinni yopish"
              className="ios-glass-btn p-2 sm:p-2.5 min-h-[38px] min-w-[38px] sm:min-h-[42px] sm:min-w-[42px] flex items-center justify-center rounded-full text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Magazin bo‘limlari"
          className="shrink-0 px-3.5 sm:px-6 py-2 sm:pt-3 sm:pb-2.5 border-b border-white/15 flex flex-wrap items-center gap-1.5 sm:gap-2"
        >
          <button
            type="button"
            role="tab"
            data-testid="shop-tab-fighters"
            aria-selected={activeTab === 'fighters'}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveTab('fighters');
            }}
            className={`ios-glass-btn px-3 sm:px-4 py-1.5 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-full font-display font-bold text-[11px] sm:text-sm cursor-pointer whitespace-nowrap ${
              activeTab === 'fighters'
                ? 'ios-glass-btn-amber text-white'
                : 'ios-text-secondary hover:text-white'
            }`}
          >
            PRO JANGCHILAR
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-kopus"
            aria-selected={activeTab === 'kopus'}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveTab('kopus');
            }}
            className={`ios-glass-btn px-3 sm:px-4 py-1.5 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-full font-display font-bold text-[11px] sm:text-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              activeTab === 'kopus'
                ? 'ios-glass-btn-emerald text-white'
                : 'ios-text-secondary hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>KOPUS</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-upgrades"
            aria-selected={activeTab === 'upgrades'}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveTab('upgrades');
            }}
            className={`ios-glass-btn px-3 sm:px-4 py-1.5 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-full font-display font-bold text-[11px] sm:text-sm cursor-pointer whitespace-nowrap ${
              activeTab === 'upgrades'
                ? 'ios-glass-btn-cyan text-white'
                : 'ios-text-secondary hover:text-white'
            }`}
          >
            KUCHAYTIRISHLAR
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-bonus-pass"
            aria-selected={activeTab === 'bonus_pass'}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveTab('bonus_pass');
            }}
            className={`ios-glass-btn px-3 sm:px-4 py-1.5 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-full font-display font-bold text-[11px] sm:text-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              activeTab === 'bonus_pass'
                ? 'ios-glass-btn-purple text-white'
                : 'text-purple-100 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>BONUS PASS</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-supercar"
            aria-selected={activeTab === 'supercar'}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveTab('supercar');
            }}
            className={`ios-glass-btn px-3 sm:px-4 py-1.5 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-full font-display font-bold text-[11px] sm:text-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              activeTab === 'supercar'
                ? 'ios-glass-btn-amber text-white'
                : 'text-amber-100 hover:text-white'
            }`}
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span>SUPER CAR</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-arena-maps"
            aria-selected={activeTab === 'arena_maps'}
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveTab('arena_maps');
            }}
            className={`ios-glass-btn px-3 sm:px-4 py-1.5 sm:py-2 min-h-[34px] sm:min-h-[40px] rounded-full font-display font-bold text-[11px] sm:text-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              activeTab === 'arena_maps'
                ? 'ios-glass-btn-cyan text-white'
                : 'text-cyan-100 hover:text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>ARENA MAP</span>
          </button>
        </div>

        {/* Pinned Shop Feedback Notice (always visible without scrolling) */}
        {shopNotice && (
          <div className="shrink-0 px-3.5 sm:px-6 pt-2.5">
            <div
              data-testid={
                activeTab === 'bonus_pass'
                  ? 'bonus-pass-notice'
                  : activeTab === 'supercar'
                  ? 'supercar-notice'
                  : activeTab === 'arena_maps'
                  ? 'arena-maps-notice'
                  : 'shop-cashback-notice'
              }
              className={`ios-glass-subcard px-3.5 py-2.5 text-xs flex items-center gap-2 ${
                shopNotice.type === 'ok'
                  ? 'border-emerald-300/55 text-emerald-100'
                  : 'border-rose-300/55 text-rose-100'
              }`}
            >
              {shopNotice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0 text-rose-300" />
              )}
              <span className="font-medium">{shopNotice.text}</span>
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <div
          className="flex-1 min-h-0 overflow-y-auto cyber-scroll touch-pan-y px-3.5 sm:px-6 pt-3.5 sm:pt-4 space-y-3"
          style={{
            WebkitOverflowScrolling: 'touch',
            touchAction: 'pan-y',
            paddingBottom: 'calc(28px + env(safe-area-inset-bottom))',
            scrollPaddingTop: '14px',
          }}
        >

          {activeTab === 'fighters' ? (
            <div className="space-y-3">
              <p className="text-xs ios-text-secondary">
                Yig‘ilgan TON orqali PRO jangchilarni doimiy oching va istalgan vaqtda almashtiring.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FIGHTER_LIST.map((fighter, idx) => {
                  const owned = progress.ownedFighters.includes(fighter.id);
                  const equipped = progress.equippedFighter === fighter.id;
                  const affordable = progress.totalTon >= fighter.unlockCost;
                  const canClick = equipped ? false : owned || affordable;
                  const isTank = fighter.id === 'tank';

                  return (
                    <div
                      key={fighter.id}
                      data-testid={`fighter-card-${fighter.id}`}
                      style={{
                        borderColor: equipped
                          ? fighter.color
                          : isTank
                          ? 'rgba(251, 191, 36, 0.55)'
                          : undefined,
                      }}
                      className={`ios-glass-card flex items-center justify-between gap-3 p-4 ${
                        isTank || idx === 0 ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FighterIcon
                          classId={fighter.id}
                          color={fighter.color}
                          size={isTank ? 44 : 32}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-display font-bold truncate ${
                                isTank ? 'text-base' : 'text-sm'
                              }`}
                              style={{ color: fighter.color }}
                            >
                              {fighter.name}
                            </span>
                            {isTank && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[10px] font-display font-bold text-amber-200">
                                <Crown className="w-3 h-3" />
                                AFSONAVIY PRO
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-white truncate">{fighter.weaponLabel}</p>
                          <p className="text-[11px] ios-text-secondary line-clamp-2 mt-0.5">
                            {isTank ? fighter.description : fighter.role}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`fighter-btn-${fighter.id}`}
                        disabled={!canClick}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onBuyOrEquipFighter(fighter.id);
                        }}
                        className={`ios-glass-btn shrink-0 px-4 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-xs whitespace-nowrap ${
                          equipped
                            ? 'ios-glass-btn-emerald text-emerald-100 cursor-default'
                            : owned
                            ? 'text-white cursor-pointer'
                            : affordable
                            ? 'ios-glass-btn-amber text-white cursor-pointer'
                            : 'opacity-45 ios-text-secondary cursor-not-allowed'
                        }`}
                      >
                        {equipped
                          ? 'TANLANGAN'
                          : owned
                          ? 'TANLASH'
                          : `${fighter.unlockCost.toLocaleString('en-US')} TON`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeTab === 'kopus' ? (
            <div className="space-y-3" data-testid="kopus-shop-section">
              <div className="ios-glass-subcard border-emerald-300/45 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <p className="text-xs ios-text-secondary flex-1 min-w-[200px]">
                  Kopus (Kiber-Zirh) jangchingizga qo‘shimcha Energiya Qalqoni va kiruvchi zararni kamaytiruvchi himoya beradi. Har bir Kopusni 5-darajagacha kuchaytirish mumkin.
                </p>
                <span
                  data-testid="kopus-cashback-badge"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/55 text-[11px] font-display font-bold text-emerald-100 whitespace-nowrap"
                >
                  <Percent className="w-3.5 h-3.5 shrink-0" />
                  <span>5%–15% SKITKA KAFOLATI</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {KOPUS_LIST.map((armor) => {
                  const owned = kopusState.owned.includes(armor.id);
                  const equipped = kopusState.equipped === armor.id;
                  const level = Math.max(1, kopusState.levels[armor.id] ?? 1);
                  const displayLevel = owned ? level : 1;
                  const extra = displayLevel - 1;
                  const bonusShield = Math.round(armor.baseBonusShield + extra * armor.shieldPerLevel);
                  const reductionPct = +(armor.baseReductionPct + extra * armor.reductionPerLevel).toFixed(1);
                  const nextShield = Math.round(armor.baseBonusShield + displayLevel * armor.shieldPerLevel);
                  const nextReduction = +(armor.baseReductionPct + displayLevel * armor.reductionPerLevel).toFixed(1);

                  const isMax = owned && level >= armor.maxLevel;
                  const upgradeCost = getKopusUpgradeCost(armor.id, level);
                  const canBuyOrEquip = equipped ? false : owned || progress.totalTon >= armor.unlockCost;
                  const canUpgrade = owned && !isMax && progress.totalTon >= upgradeCost;
                  const isLegend = armor.id === 'kvant_kopus';

                  return (
                    <div
                      key={armor.id}
                      data-testid={`kopus-card-${armor.id}`}
                      style={{
                        borderColor: equipped
                          ? armor.color
                          : isLegend
                          ? 'rgba(255, 230, 0, 0.5)'
                          : undefined,
                      }}
                      className="ios-glass-card p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <KopusArmorIcon color={armor.color} size={36} />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3
                                  className="font-display font-bold text-sm sm:text-base truncate"
                                  style={{ color: armor.color }}
                                >
                                  {armor.name}
                                </h3>
                                {owned && (
                                  <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 font-mono-num text-[10px] font-bold text-white">
                                    Daraja {level}/{armor.maxLevel}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-white font-medium">{armor.role}</p>
                            </div>
                          </div>

                          {equipped && (
                            <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/55 text-[10px] font-display font-bold text-emerald-100">
                              KIYILGAN
                            </span>
                          )}
                        </div>

                        <p className="text-xs ios-text-secondary leading-relaxed">{armor.description}</p>

                        <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
                          <div className="ios-glass-subcard px-3 py-2">
                            <div className="text-[10px] ios-text-secondary">Qalqon Bonusi</div>
                            <div className="font-bold text-lime-200">
                              +{bonusShield} Qalqon
                              {owned && !isMax && (
                                <span className="text-[10px] ios-text-secondary ml-1">→ +{nextShield}</span>
                              )}
                            </div>
                          </div>
                          <div className="ios-glass-subcard px-3 py-2">
                            <div className="text-[10px] ios-text-secondary">Zarar Kamaytirish</div>
                            <div className="font-bold text-cyan-200">
                              -{reductionPct}% Zarar
                              {owned && !isMax && (
                                <span className="text-[10px] ios-text-secondary ml-1">→ -{nextReduction}%</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          data-testid={`kopus-equip-btn-${armor.id}`}
                          disabled={!canBuyOrEquip}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onBuyOrEquipKopus(armor.id);
                          }}
                          className={`ios-glass-btn flex-1 px-3 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-xs whitespace-nowrap ${
                            equipped
                              ? 'ios-glass-btn-emerald text-emerald-100 cursor-default'
                              : owned
                              ? 'text-white cursor-pointer'
                              : progress.totalTon >= armor.unlockCost
                              ? 'ios-glass-btn-amber text-white cursor-pointer'
                              : 'opacity-45 ios-text-secondary cursor-not-allowed'
                          }`}
                        >
                          {equipped
                            ? 'TANLANGAN'
                            : owned
                            ? 'TANLASH'
                            : `SOTIB OLISH · ${armor.unlockCost.toLocaleString('en-US')} TON`}
                        </button>

                        {owned && (
                          <button
                            type="button"
                            data-testid={`kopus-upgrade-btn-${armor.id}`}
                            disabled={!canUpgrade}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              const res = onUpgradeKopus(armor.id);
                              if (res.ok) {
                                const msg =
                                  res.cashbackAmount > 0
                                    ? formatUpgradeCashbackMessage({
                                        discountPct: res.discountPct,
                                        cashbackAmount: res.cashbackAmount,
                                        currency: res.currency,
                                      })
                                    : `${armor.name} Daraja ${res.newLevel ?? level + 1} ga kuchaytirildi!`;
                                setShopNotice({ type: 'ok', text: msg });
                              } else {
                                setShopNotice({
                                  type: 'err',
                                  text: res.error ?? 'Kopusni kuchaytirib bo‘lmadi.',
                                });
                              }
                            }}
                            className={`ios-glass-btn px-3.5 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-xs whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                              isMax
                                ? 'ios-glass-btn-emerald text-emerald-100 cursor-default'
                                : canUpgrade
                                ? 'ios-glass-btn-cyan text-white cursor-pointer'
                                : 'opacity-45 ios-text-secondary cursor-not-allowed'
                            }`}
                          >
                            <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isMax
                                ? 'MAKSIMUM'
                                : `KUCHAYTIRISH · ${upgradeCost.toLocaleString('en-US')} TON`}
                            </span>
                          </button>
                        )}
                      </div>
                      {owned && !isMax && (
                        <div className="text-[10px] font-mono-num text-emerald-200 flex items-center gap-1">
                          <Percent className="w-3 h-3 shrink-0" />
                          <span>5%–15% SKITKA KAFOLATI (Qaytim TON)</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeTab === 'bonus_pass' ? (
            <div className="space-y-4" data-testid="bonus-pass-shop-section">
              {/* Bonus Pass Hero Strip */}
              <div
                className="ios-glass-card relative overflow-hidden p-4"
                style={{
                  borderColor: bpState.frozen
                    ? 'rgba(125, 211, 252, 0.7)'
                    : `${bpState.theme.accentColor}88`,
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={BONUS_PASS_BANNER_IMAGE}
                      alt="Bonus Pass Mavsum"
                      className="w-16 h-16 rounded-2xl object-cover border border-purple-300/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-purple-400/20 border border-purple-300/50 text-[10px] font-display font-bold text-purple-100">
                          BONUS PASS #{bpState.cycleId}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-400/20 border border-rose-300/50 text-[10px] font-mono-num font-bold text-rose-100">
                          {bpState.theme.badgeText}
                        </span>
                        {bpState.frozen && (
                          <span
                            data-testid="bonus-pass-frozen-badge"
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-400/25 border border-sky-300/65 text-[10px] font-display font-bold text-sky-100"
                          >
                            <Snowflake className="w-3 h-3" />
                            <span>MUZLATILGAN · YAXLATILGAN</span>
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-sm sm:text-base text-white mt-1 truncate">
                        {bpState.theme.title}
                      </h3>
                      <p className="text-[11px] ios-text-secondary mt-0.5">{bpState.theme.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                    <div
                      data-testid="bonus-pass-countdown"
                      className={`ios-glass-pill inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-num text-xs font-bold ${
                        bpState.frozen
                          ? 'border-sky-300/60 text-sky-100'
                          : 'border-amber-300/50 text-amber-200'
                      }`}
                    >
                      {bpState.frozen ? (
                        <Snowflake className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {bpState.frozen
                          ? `MUZLATILGAN (${formatSeasonCountdown(bpState.remainingMs)})`
                          : `QOLGAN VAQT: ${formatSeasonCountdown(bpState.remainingMs)}`}
                      </span>
                    </div>

                    <button
                      type="button"
                      data-testid="bonus-pass-claim-reward-btn"
                      disabled={cycleRewardClaimed}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        const res = onClaimBonusPassReward(bpState.cycleId);
                        if (res.ok) {
                          setShopNotice({
                            type: 'ok',
                            text: `Bonus Pass #${bpState.cycleId} sikl sovg‘asi olindi: +${(
                              res.bonusTon ?? bpState.theme.milestoneBonusTon
                            ).toLocaleString('en-US')} TON!`,
                          });
                        } else {
                          setShopNotice({
                            type: 'err',
                            text: res.error ?? 'Mukofotni olib bo‘lmadi.',
                          });
                        }
                      }}
                      className={`ios-glass-btn px-3.5 py-1.5 rounded-full font-display font-bold text-[11px] inline-flex items-center gap-1.5 ${
                        cycleRewardClaimed
                          ? 'ios-glass-btn-emerald text-emerald-100 cursor-default'
                          : 'ios-glass-btn-amber text-white cursor-pointer'
                      }`}
                    >
                      <Gift className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {cycleRewardClaimed
                          ? `SIKL SOVG‘ASI OLINGAN ✓`
                          : `BEPUL SOVG‘A (+${bpState.theme.milestoneBonusTon.toLocaleString('en-US')} TON)`}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Strict Admin-Only UC Banner + Cashback Guarantee */}
                <div
                  data-testid="bonus-pass-uc-policy"
                  className="ios-glass-subcard border-purple-300/45 mt-3 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                >
                  <div className="flex items-center gap-2 text-purple-100">
                    <UcCrystalIcon size={15} />
                    <span>
                      <strong>UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI</strong> — giperkarlarni ochish va LVL 4 gacha kuchaytirish uchun ishlatiladi.
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      data-testid="bonus-pass-cashback-badge"
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/55 text-[10px] font-display font-bold text-emerald-100"
                    >
                      <Percent className="w-3 h-3 shrink-0" />
                      <span>5%–15% SKITKA KAFOLATI</span>
                    </span>
                    <span className="font-mono-num font-bold text-purple-100">
                      Sizda: {ucBalance.toLocaleString('en-US')} UC
                    </span>
                  </div>
                </div>
              </div>

              {/* 2 Upgradeable Hypercars (LVL 1 to LVL 4) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {VEHICLE_LIST.map((car) => {
                  const avail = isVehicleAvailableInCycle(car.id, bpState.cycleId, vehicleState);
                  const owned = avail.isOwned;
                  const equipped = vehicleState.equipped === car.id;
                  const level = Math.max(1, vehicleState.levels[car.id] ?? 1);
                  const displayLevel = owned ? level : 1;
                  const extra = displayLevel - 1;
                  const speedBonus = Math.round(car.baseSpeedBonus + extra * car.speedPerLevel);
                  const shieldBonus = Math.round(car.baseShieldBonus + extra * car.shieldPerLevel);
                  const damagePct = Math.round(car.baseDamagePct + extra * car.damagePctPerLevel);
                  const armorBonusPct = Math.round((car.baseArmorPct ?? 0) + extra * (car.armorPctPerLevel ?? 0));
                  const starStr = `${displayLevel}★`;
                  const isMax = owned && level >= car.maxLevel;
                  const upgradeCostUc = getVehicleUpgradeCostUc(car.id, level);
                  const canAffordUnlock = ucBalance >= car.unlockCostUc;
                  const canAffordUpgrade = ucBalance >= upgradeCostUc;
                  const selectedAngleIdx = angleByVehicle[car.id] ?? 0;
                  const activePhoto = car.previewImages[selectedAngleIdx] ?? car.previewImages[0];
                  const activePreset = presetByVehicle[car.id] ?? 'hero';
                  const activeViewMode = viewModeByVehicle[car.id] ?? '3d';

                  return (
                    <div
                      key={car.id}
                      data-testid={`vehicle-card-${car.id}`}
                      style={{
                        borderColor: equipped
                          ? car.accentColor
                          : !avail.available
                          ? 'rgba(255, 255, 255, 0.18)'
                          : `${car.accentColor}66`,
                      }}
                      className="ios-glass-card p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <HypercarIcon color={car.accentColor} size={24} />
                            <div className="min-w-0">
                              <h4
                                className="font-display font-bold text-xs sm:text-sm leading-tight"
                                style={{ color: car.accentColor }}
                              >
                                {car.name}
                              </h4>
                              <div className="text-[11px] ios-text-secondary font-mono-num">
                                {car.subtitle}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {owned && (
                              <span
                                className={`px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold border ${
                                  isMax
                                    ? 'bg-amber-400/25 border-amber-300/65 text-[#FFE600]'
                                    : 'bg-white/15 border-white/25 text-white'
                                }`}
                              >
                                {starStr} · LVL {level}/{car.maxLevel}
                              </span>
                            )}
                            {equipped && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/55 text-[10px] font-display font-bold text-emerald-100">
                                TANLANGAN
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Interactive 3D GLB Combat Showcase + Camera Presets / Photo Gallery */}
                        <div
                          className="relative rounded-[20px] overflow-hidden border border-white/25"
                          style={{
                            backgroundColor:
                              activeViewMode === 'photo'
                                ? car.id === 'kumush_hypercar'
                                  ? '#bdbec0'
                                  : '#2b2b2b'
                                : 'rgba(8, 13, 28, 0.45)',
                          }}
                        >
                          {activeViewMode === '3d' ? (
                            <VehicleGlbViewer
                              vehicleId={car.id}
                              level={displayLevel}
                              preset={activePreset}
                              fallbackImage={car.defaultImage}
                              alt={`${car.name} — 3D Jangchi Modeli`}
                            />
                          ) : (
                            <img
                              src={activePhoto?.src ?? car.defaultImage}
                              alt={`${car.name} — ${activePhoto?.label ?? 'Old'}`}
                              className="w-full h-48 object-contain block"
                            />
                          )}

                          {!avail.available && (
                            <div className="pointer-events-none bg-slate-950/68 backdrop-blur-md absolute inset-0 flex flex-col items-center justify-center p-3 text-center gap-1.5 z-10">
                              <Lock className="w-6 h-6 text-rose-200" />
                              <span className="font-display font-bold text-xs text-rose-100">
                                {avail.lockedReason}
                              </span>
                            </div>
                          )}

                          <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
                            <div className="flex flex-wrap gap-1 pointer-events-auto">
                              {activeViewMode === '3d'
                                ? (
                                    [
                                      { id: 'hero', label: '3D' },
                                      { id: 'front', label: 'Old' },
                                      { id: 'side', label: 'Yon' },
                                      { id: 'rear', label: 'Orqa' },
                                      { id: 'top', label: 'Yuqori' },
                                    ] as Array<{ id: ShopCameraPreset; label: string }>
                                  ).map((cam) => (
                                    <button
                                      key={cam.id}
                                      type="button"
                                      data-testid={`vehicle-cam-${car.id}-${cam.id}`}
                                      onClick={() =>
                                        setPresetByVehicle((prev) => ({ ...prev, [car.id]: cam.id }))
                                      }
                                      className={`ios-glass-btn px-2.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold cursor-pointer ${
                                        activePreset === cam.id
                                          ? 'ios-glass-btn-cyan text-white'
                                          : 'ios-text-secondary hover:text-white'
                                      }`}
                                    >
                                      {cam.label}
                                    </button>
                                  ))
                                : car.previewImages.map((shot, idx) => (
                                    <button
                                      key={shot.label}
                                      type="button"
                                      data-testid={`vehicle-angle-${car.id}-${idx}`}
                                      onClick={() =>
                                        setAngleByVehicle((prev) => ({ ...prev, [car.id]: idx }))
                                      }
                                      className={`ios-glass-btn px-2.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold cursor-pointer ${
                                        selectedAngleIdx === idx
                                          ? 'ios-glass-btn-cyan text-white'
                                          : 'ios-text-secondary hover:text-white'
                                      }`}
                                    >
                                      {shot.label}
                                    </button>
                                  ))}
                            </div>

                            {car.previewImages.length > 0 && (
                              <button
                                type="button"
                                data-testid={`vehicle-mode-toggle-${car.id}`}
                                onClick={() =>
                                  setViewModeByVehicle((prev) => ({
                                    ...prev,
                                    [car.id]: activeViewMode === '3d' ? 'photo' : '3d',
                                  }))
                                }
                                className="ios-glass-btn ios-glass-btn-purple pointer-events-auto px-2.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold text-white cursor-pointer"
                              >
                                {activeViewMode === '3d' ? 'Foto' : '3D GLB'}
                              </button>
                            )}
                          </div>

                          {displayLevel >= 3 && (
                            <div
                              className="pointer-events-none absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full text-[10px] font-display font-bold inline-flex items-center gap-1 text-[#06080f]"
                              style={{ backgroundColor: car.trailColor }}
                            >
                              <Flame className="w-3 h-3" />
                              <span>
                                {displayLevel >= 4
                                  ? '4★ LVL 4 MACH + KIBER-IZLAR FAOL'
                                  : '3★ LVL 3 KIBER-IZLAR FAOL'}
                              </span>
                            </div>
                          )}
                        </div>

                        <p className="text-[11px] ios-text-secondary leading-relaxed">
                          {car.description}
                        </p>

                        {/* 1★–4★ / LVL 1..4 Progress Bar */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono-num">
                            <span className="ios-text-secondary">Jangchi Yulduz Darajasi (1★–4★)</span>
                            <span
                              className="font-bold"
                              style={{ color: level >= 4 ? '#FFE600' : car.accentColor }}
                            >
                              {owned
                                ? level >= 4
                                  ? '4★ MAX · KIBER-IZLAR + MACH IZI!'
                                  : level >= 3
                                  ? '3★ KIBER-IZLAR FAOL → 4★ da Mach Izi'
                                  : `${level}★ (LVL ${level}) → 3★ da Kiber-Izlar`
                                : '3★ da Kiber-Izlar · 4★ da Mach Izi'}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((lvl) => (
                              <div key={lvl} className="space-y-0.5">
                                <div
                                  className="h-1.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      owned && lvl <= level
                                        ? lvl === 4
                                          ? '#FFE600'
                                          : car.accentColor
                                        : 'rgba(255, 255, 255, 0.16)',
                                  }}
                                />
                                <div
                                  className={`text-center font-mono-num text-[9px] font-bold ${
                                    owned && lvl <= level
                                      ? lvl === 4
                                        ? 'text-[#FFE600]'
                                        : 'text-white'
                                      : 'ios-text-secondary'
                                  }`}
                                >
                                  {lvl}★
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Stats Grid */}
                        <div className="grid grid-cols-4 gap-1.5 text-[11px] font-mono-num">
                          <div className="ios-glass-subcard px-1.5 py-2 text-center">
                            <div className="text-[9px] ios-text-secondary">Tezlik</div>
                            <div className="font-bold text-cyan-200">+{speedBonus}</div>
                          </div>
                          <div className="ios-glass-subcard px-1.5 py-2 text-center">
                            <div className="text-[9px] ios-text-secondary">Qalqon</div>
                            <div className="font-bold text-lime-200">+{shieldBonus}</div>
                          </div>
                          <div className="ios-glass-subcard px-1.5 py-2 text-center">
                            <div className="text-[9px] ios-text-secondary">Kuch</div>
                            <div className="font-bold text-rose-200">+{damagePct}%</div>
                          </div>
                          <div className="ios-glass-subcard px-1.5 py-2 text-center">
                            <div className="text-[9px] ios-text-secondary">Korpus</div>
                            <div className="font-bold text-sky-200">-{armorBonusPct}%</div>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {equipped ? (
                          <button
                            type="button"
                            data-testid={`vehicle-unequip-btn-${car.id}`}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onUnequipVehicle();
                              setShopNotice({
                                type: 'ok',
                                text: `${car.name} vaqtincha yechib qo‘yildi.`,
                              });
                            }}
                            className="ios-glass-btn flex-1 px-3 py-2 min-h-[40px] rounded-full text-white font-display font-bold text-xs cursor-pointer"
                          >
                            YECHISH
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid={`vehicle-equip-btn-${car.id}`}
                            disabled={!avail.available || (!owned && !canAffordUnlock)}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              const res = onBuyOrEquipVehicle(car.id, bpState.cycleId);
                              if (res.ok) {
                                setShopNotice({
                                  type: 'ok',
                                  text: owned
                                    ? `${car.name} tanlandi!`
                                    : `${car.name} ochildi va tanlandi!`,
                                });
                              } else {
                                setShopNotice({
                                  type: 'err',
                                  text: res.error ?? 'Amalni bajarib bo‘lmadi.',
                                });
                              }
                            }}
                            className={`ios-glass-btn flex-1 px-3 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-xs whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                              !avail.available
                                ? 'opacity-45 ios-text-secondary cursor-not-allowed'
                                : owned
                                ? 'ios-glass-btn-emerald text-white cursor-pointer'
                                : canAffordUnlock
                                ? 'ios-glass-btn-purple text-white cursor-pointer'
                                : 'opacity-45 ios-text-secondary cursor-not-allowed'
                            }`}
                          >
                            {!avail.available ? (
                              <>
                                <Lock className="w-3.5 h-3.5 shrink-0" />
                                <span>MUDDATI TUGAGAN</span>
                              </>
                            ) : owned ? (
                              <span>TANLASH (DOIMIY)</span>
                            ) : (
                              <>
                                <UcCrystalIcon size={14} />
                                <span>OCHISH · {car.unlockCostUc} UC</span>
                              </>
                            )}
                          </button>
                        )}

                        {owned && (
                          <button
                            type="button"
                            data-testid={`vehicle-upgrade-btn-${car.id}`}
                            disabled={isMax || !canAffordUpgrade}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              const res = onUpgradeVehicle(car.id);
                              if (res.ok) {
                                const cashbackSuffix =
                                  res.cashbackAmount > 0
                                    ? ` · ${formatUpgradeCashbackMessage({
                                        discountPct: res.discountPct,
                                        cashbackAmount: res.cashbackAmount,
                                        currency: res.currency,
                                      })}`
                                    : '';
                                setShopNotice({
                                  type: 'ok',
                                  text: `${car.name} → LVL ${res.newLevel ?? level + 1} ga kuchaytirildi!${
                                    (res.newLevel ?? 0) >= 4
                                      ? ' Maxsus Mach Harakat Izi ochildi ★'
                                      : (res.newLevel ?? 0) === 3
                                      ? ' 3 LVL Yonib-o‘chuvchi Kiber-Izlar ochildi!'
                                      : ''
                                  }${cashbackSuffix}`,
                                });
                              } else {
                                setShopNotice({
                                  type: 'err',
                                  text: res.error ?? 'Kuchaytirishda xatolik.',
                                });
                              }
                            }}
                            className={`ios-glass-btn px-3.5 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-xs whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                              isMax
                                ? 'ios-glass-btn-amber text-[#FFE600] cursor-default'
                                : canAffordUpgrade
                                ? 'ios-glass-btn-cyan text-white cursor-pointer'
                                : 'opacity-45 ios-text-secondary cursor-not-allowed'
                            }`}
                          >
                            <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isMax ? 'LVL 4 MAX ★' : `LVL ${level + 1} · ${upgradeCostUc} UC`}
                            </span>
                          </button>
                        )}
                      </div>
                      {owned && !isMax && (
                        <div className="text-[10px] font-mono-num text-emerald-200 flex items-center gap-1">
                          <Percent className="w-3 h-3 shrink-0" />
                          <span>5%–15% SKITKA KAFOLATI (UC Qaytim)</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeTab === 'supercar' ? (
            <div
              className="space-y-3.5 pt-2 pb-6 overflow-y-auto touch-pan-y"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
              data-testid="supercar-shop-section"
            >
              {/* Supercar Hero Strip */}
              <div className="ios-glass-card border-amber-300/50 p-3 sm:p-4 space-y-2.5 sm:space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/55 text-[10px] font-display font-bold text-amber-200">
                        SUPER CAR SALONI
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-lime-400/20 border border-lime-300/45 text-[10px] font-mono-num font-bold text-lime-100">
                        DOIMIY MULK · OTISHMA + [F] MAXSUS QOBILIYAT
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-base sm:text-lg text-white mt-1">
                      BENTLEY JANGOVAR SUPERKARLAR
                    </h3>
                    <p className="text-[11px] ios-text-secondary mt-0.5">
                      Ushbu 2 ta Bentley mashinasini <strong className="text-white">UC</strong>, <strong className="text-white">TON</strong> yoki{' '}
                      <strong className="text-purple-200">BENTLEY KAYS</strong>dan tushgan{' '}
                      <strong className="text-purple-200">1× CAR ID</strong> kuponi bilan doimiy oching!
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="ios-glass-pill border-purple-300/50 flex items-center gap-1.5 px-3 py-1.5">
                      <Ticket className="w-4 h-4 text-purple-200 shrink-0" />
                      <span
                        data-testid="supercar-carid-balance"
                        className="font-mono-num font-bold text-xs text-purple-100"
                      >
                        {carIdCount}× CAR ID
                      </span>
                    </div>

                    {onOpenBentleyCase && (
                      <button
                        type="button"
                        data-testid="supercar-open-bentley-case-btn"
                        onClick={() => {
                          onClose();
                          onOpenBentleyCase();
                        }}
                        className="ios-glass-btn ios-glass-btn-amber px-4 py-2 rounded-full text-white font-display font-bold text-xs cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>BENTLEY KAYS</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="ios-glass-subcard border-purple-300/45 px-3 sm:px-3.5 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-purple-100">
                  <div className="flex items-center gap-2">
                    <UcCrystalIcon size={14} />
                    <span>
                      <strong>UC FAQAT ADMIN (#6603) ORQALI DONAT SIFATIDA BERILADI</strong> · 1★–4★ kuchaytirishlarda{' '}
                      <strong className="text-emerald-200">5%–15% SKITKA (UC Qaytim)</strong> ishlaydi!
                    </span>
                  </div>
                  <span className="font-mono-num font-bold text-amber-200">
                    {progress.totalTon.toLocaleString('en-US')} TON · {ucBalance.toLocaleString('en-US')} UC
                  </span>
                </div>
              </div>

              {/* 2 Bentley Combat Supercars */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1 pb-2">
                {SUPERCAR_VEHICLE_LIST.map((car) => {
                  const owned = vehicleState.owned.includes(car.id);
                  const equipped = vehicleState.equipped === car.id;
                  const level = Math.max(1, vehicleState.levels[car.id] ?? 1);
                  const displayLevel = owned ? level : 1;
                  const extra = displayLevel - 1;
                  const speedBonus = Math.round(car.baseSpeedBonus + extra * car.speedPerLevel);
                  const shieldBonus = Math.round(car.baseShieldBonus + extra * car.shieldPerLevel);
                  const damagePct = Math.round(car.baseDamagePct + extra * car.damagePctPerLevel);
                  const armorBonusPct = Math.round((car.baseArmorPct ?? 0) + extra * (car.armorPctPerLevel ?? 0));
                  const starStr = `${displayLevel}★`;
                  const isMax = owned && level >= car.maxLevel;
                  const upgradeCostUc = getVehicleUpgradeCostUc(car.id, level);
                  const needTon = car.unlockCostTon ?? 1_000_000_000;
                  const tonCostLabel = formatSupercarTonLabel(needTon);
                  const needCarId = car.unlockCostCarId ?? 1;
                  const canAffordUc = ucBalance >= car.unlockCostUc;
                  const canAffordTon = progress.totalTon >= needTon;
                  const canAffordCarId = carIdCount >= needCarId;
                  const canAffordUpgrade = ucBalance >= upgradeCostUc;
                  const activePreset = presetByVehicle[car.id] ?? 'hero';

                  return (
                    <div
                      key={car.id}
                      data-testid={`supercar-card-${car.id}`}
                      style={{
                        borderColor: equipped ? car.accentColor : `${car.accentColor}66`,
                      }}
                      className="ios-glass-card p-3 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3"
                    >
                      <div className="space-y-2 sm:space-y-2.5">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <HypercarIcon color={car.accentColor} size={24} />
                            <div className="min-w-0">
                              <h4
                                className="font-display font-bold text-xs sm:text-sm leading-tight"
                                style={{ color: car.accentColor }}
                              >
                                {car.name}
                              </h4>
                              <div className="text-[11px] ios-text-secondary font-mono-num">
                                {car.subtitle}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {owned && (
                              <span
                                className={`px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold border ${
                                  isMax
                                    ? 'bg-amber-400/25 border-amber-300/65 text-[#FFE600]'
                                    : 'bg-white/15 border-white/25 text-white'
                                }`}
                              >
                                {starStr} · LVL {level}/{car.maxLevel}
                              </span>
                            )}
                            {equipped && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/55 text-[10px] font-display font-bold text-emerald-100">
                                TANLANGAN
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Interactive 3D GLB Viewer + Camera Presets */}
                        <div className="relative rounded-[20px] overflow-hidden border border-white/25 bg-white/5">
                          <VehicleGlbViewer
                            vehicleId={car.id}
                            level={displayLevel}
                            preset={activePreset}
                            fallbackImage={car.defaultImage}
                            alt={`${car.name} — 3D SUPER CAR Modeli`}
                          />

                          <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
                            <div className="flex flex-wrap gap-1 pointer-events-auto">
                              {(
                                [
                                  { id: 'hero', label: '3D' },
                                  { id: 'front', label: 'Old' },
                                  { id: 'side', label: 'Yon' },
                                  { id: 'rear', label: 'Orqa' },
                                  { id: 'top', label: 'Yuqori' },
                                ] as Array<{ id: ShopCameraPreset; label: string }>
                              ).map((cam) => (
                                <button
                                  key={cam.id}
                                  type="button"
                                  data-testid={`supercar-cam-${car.id}-${cam.id}`}
                                  onClick={() =>
                                    setPresetByVehicle((prev) => ({ ...prev, [car.id]: cam.id }))
                                  }
                                  className={`ios-glass-btn px-2.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold cursor-pointer ${
                                    activePreset === cam.id
                                      ? 'ios-glass-btn-cyan text-white'
                                      : 'ios-text-secondary hover:text-white'
                                  }`}
                                >
                                  {cam.label}
                                </button>
                              ))}
                            </div>

                            <span className="ios-glass-pill px-2.5 py-0.5 text-[10px] font-display font-bold text-amber-200">
                              3D GLB
                            </span>
                          </div>

                          {displayLevel >= 3 && (
                            <div
                              className="pointer-events-none absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full text-[10px] font-display font-bold inline-flex items-center gap-1 text-[#06080f]"
                              style={{ backgroundColor: car.trailColor }}
                            >
                              <Flame className="w-3 h-3" />
                              <span>
                                {displayLevel >= 4
                                  ? '4★ LVL 4 MACH + KIBER-IZLAR FAOL'
                                  : '3★ LVL 3 KIBER-IZLAR FAOL'}
                              </span>
                            </div>
                          )}
                        </div>

                        <p className="text-[11px] ios-text-secondary leading-relaxed">
                          {car.description}
                        </p>

                        {/* Built-in Weapon (OTISHMA) & Special Ability [F] */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px]">
                          <div className="ios-glass-subcard border-cyan-300/40 px-3 py-2">
                            <div className="font-display font-bold text-cyan-200 flex items-center gap-1">
                              <Zap className="w-3 h-3 shrink-0" />
                              <span>OTISHMA (O‘RNINGIZDAN OTADI)</span>
                            </div>
                            <p className="ios-text-secondary mt-0.5 leading-snug">
                              {car.weaponDesc ?? 'Kiber-plazma avtomat otishmasi'}
                            </p>
                          </div>
                          <div className="ios-glass-subcard border-lime-300/40 px-3 py-2">
                            <div className="font-display font-bold text-lime-200 flex items-center gap-1">
                              <Sparkles className="w-3 h-3 shrink-0" />
                              <span>[F] {car.abilityName ?? 'MAXSUS QOBILIYAT'}</span>
                            </div>
                            <p className="ios-text-secondary mt-0.5 leading-snug">
                              {car.abilityDesc ?? '4s turbo tezlik + zarba to‘lqini'}
                            </p>
                          </div>
                        </div>

                        {/* 1★–4★ Progress */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono-num">
                            <span className="ios-text-secondary">Super Car Yulduz Darajasi (1★–4★)</span>
                            <span
                              className="font-bold"
                              style={{ color: level >= 4 ? '#FFE600' : car.accentColor }}
                            >
                              {owned
                                ? level >= 4
                                  ? '4★ MAX · KIBER-IZLAR + MACH IZI!'
                                  : level >= 3
                                  ? '3★ KIBER-IZLAR FAOL → 4★ da Mach Izi'
                                  : `${level}★ (LVL ${level}) → 3★ da Kiber-Izlar`
                                : '3★ da Kiber-Izlar · 4★ da Mach Izi'}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((lvl) => (
                              <div key={lvl} className="space-y-0.5">
                                <div
                                  className="h-1.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      owned && lvl <= level
                                        ? lvl === 4
                                          ? '#FFE600'
                                          : car.accentColor
                                        : 'rgba(255, 255, 255, 0.16)',
                                  }}
                                />
                                <div
                                  className={`text-center font-mono-num text-[9px] font-bold ${
                                    owned && lvl <= level
                                      ? lvl === 4
                                        ? 'text-[#FFE600]'
                                        : 'text-white'
                                      : 'ios-text-secondary'
                                  }`}
                                >
                                  {lvl}★
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* 4-Stat Grid */}
                        <div className="grid grid-cols-4 gap-1.5 text-[11px] font-mono-num">
                          <div className="ios-glass-subcard rounded-2xl px-1 py-1.5 sm:px-1.5 sm:py-2 text-center">
                            <div className="text-[9px] ios-text-secondary">Tezlik</div>
                            <div className="font-bold text-cyan-200">+{speedBonus}</div>
                          </div>
                          <div className="ios-glass-subcard rounded-2xl px-1 py-1.5 sm:px-1.5 sm:py-2 text-center">
                            <div className="text-[9px] ios-text-secondary">Qalqon</div>
                            <div className="font-bold text-lime-200">+{shieldBonus}</div>
                          </div>
                          <div className="ios-glass-subcard rounded-2xl px-1 py-1.5 sm:px-1.5 sm:py-2 text-center">
                            <div className="text-[9px] ios-text-secondary">Kuch</div>
                            <div className="font-bold text-rose-200">+{damagePct}%</div>
                          </div>
                          <div className="ios-glass-subcard rounded-2xl px-1 py-1.5 sm:px-1.5 sm:py-2 text-center">
                            <div className="text-[9px] ios-text-secondary">Korpus</div>
                            <div className="font-bold text-sky-200">-{armorBonusPct}%</div>
                          </div>
                        </div>
                      </div>

                      {/* Triple Unlock or Equip + Upgrade Actions */}
                      {owned ? (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {equipped ? (
                              <button
                                type="button"
                                data-testid={`supercar-unequip-btn-${car.id}`}
                                onClick={(e) => {
                                  e.currentTarget.blur();
                                  onUnequipVehicle();
                                  setShopNotice({
                                    type: 'ok',
                                    text: `${car.name} vaqtincha yechib qo‘yildi.`,
                                  });
                                }}
                                className="ios-glass-btn flex-1 px-3 py-2 min-h-[40px] rounded-full text-white font-display font-bold text-xs cursor-pointer"
                              >
                                YECHISH
                              </button>
                            ) : (
                              <button
                                type="button"
                                data-testid={`supercar-equip-btn-${car.id}`}
                                onClick={(e) => {
                                  e.currentTarget.blur();
                                  const res = onBuyOrExchangeSupercar?.(car.id, 'equip');
                                  if (res?.ok) {
                                    setShopNotice({
                                      type: 'ok',
                                      text: `${car.name} tanlandi!`,
                                    });
                                  } else {
                                    setShopNotice({
                                      type: 'err',
                                      text: res?.error ?? 'Tanlashda xatolik.',
                                    });
                                  }
                                }}
                                className="ios-glass-btn ios-glass-btn-emerald flex-1 px-3 py-2 min-h-[40px] rounded-full text-white font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                              >
                                TANLASH (DOIMIY)
                              </button>
                            )}

                            <button
                              type="button"
                              data-testid={`supercar-upgrade-btn-${car.id}`}
                              disabled={isMax || !canAffordUpgrade}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                const res = onUpgradeVehicle(car.id);
                                if (res.ok) {
                                  const cashbackSuffix =
                                    res.cashbackAmount > 0
                                      ? ` · ${formatUpgradeCashbackMessage({
                                          discountPct: res.discountPct,
                                          cashbackAmount: res.cashbackAmount,
                                          currency: res.currency,
                                        })}`
                                      : '';
                                  setShopNotice({
                                    type: 'ok',
                                    text: `${car.name} → LVL ${res.newLevel ?? level + 1} ga kuchaytirildi!${
                                      (res.newLevel ?? 0) >= 4
                                        ? ' Maxsus Mach Harakat Izi ochildi ★'
                                        : (res.newLevel ?? 0) === 3
                                        ? ' 3 LVL Yonib-o‘chuvchi Kiber-Izlar ochildi!'
                                        : ''
                                    }${cashbackSuffix}`,
                                  });
                                } else {
                                  setShopNotice({
                                    type: 'err',
                                    text: res.error ?? 'Kuchaytirishda xatolik.',
                                  });
                                }
                              }}
                              className={`ios-glass-btn px-3.5 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-xs whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                                isMax
                                  ? 'ios-glass-btn-amber text-[#FFE600] cursor-default'
                                  : canAffordUpgrade
                                  ? 'ios-glass-btn-cyan text-white cursor-pointer'
                                  : 'opacity-45 ios-text-secondary cursor-not-allowed'
                              }`}
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isMax ? 'LVL 4 MAX ★' : `LVL ${level + 1} · ${upgradeCostUc} UC`}
                              </span>
                            </button>
                          </div>

                          {!isMax && (
                            <div className="text-[10px] font-mono-num text-emerald-200 flex items-center gap-1">
                              <Percent className="w-3 h-3 shrink-0" />
                              <span>5%–15% SKITKA KAFOLATI (UC Qaytim)</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap sm:grid sm:grid-cols-3 gap-1.5 pt-1">
                          <button
                            type="button"
                            data-testid={`supercar-buy-uc-${car.id}`}
                            disabled={!canAffordUc}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              const res = onBuyOrExchangeSupercar?.(car.id, 'uc');
                              if (res?.ok) {
                                setShopNotice({
                                  type: 'ok',
                                  text: `${car.name} UC orqali ochildi va tanlandi!`,
                                });
                              } else {
                                setShopNotice({
                                  type: 'err',
                                  text: res?.error ?? 'UC yetarli emas.',
                                });
                              }
                            }}
                            className={`ios-glass-btn flex-1 min-w-[92px] sm:min-w-0 px-2 sm:px-2.5 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-[10.5px] sm:text-[11px] inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                              canAffordUc
                                ? 'ios-glass-btn-purple text-white cursor-pointer'
                                : 'opacity-45 ios-text-secondary cursor-not-allowed'
                            }`}
                          >
                            <UcCrystalIcon size={13} />
                            <span>{car.unlockCostUc.toLocaleString('en-US')} UC</span>
                          </button>

                          <button
                            type="button"
                            data-testid={`supercar-buy-ton-${car.id}`}
                            disabled={!canAffordTon}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              const res = onBuyOrExchangeSupercar?.(car.id, 'ton');
                              if (res?.ok) {
                                setShopNotice({
                                  type: 'ok',
                                  text: `${car.name} TON evaziga ayirboshlandi va tanlandi!`,
                                });
                              } else {
                                setShopNotice({
                                  type: 'err',
                                  text: res?.error ?? 'TON yetarli emas.',
                                });
                              }
                            }}
                            className={`ios-glass-btn flex-1 min-w-[96px] sm:min-w-0 px-2 sm:px-2.5 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-[10.5px] sm:text-[11px] inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                              canAffordTon
                                ? 'ios-glass-btn-amber text-white cursor-pointer'
                                : 'opacity-45 ios-text-secondary cursor-not-allowed'
                            }`}
                          >
                            <TonCrystalIcon size={13} />
                            <span>{tonCostLabel}</span>
                          </button>

                          <button
                            type="button"
                            data-testid={`supercar-buy-carid-${car.id}`}
                            disabled={!canAffordCarId}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              const res = onBuyOrExchangeSupercar?.(car.id, 'car_id');
                              if (res?.ok) {
                                setShopNotice({
                                  type: 'ok',
                                  text: `${car.name} 1× CAR ID kuponi bilan ochildi va tanlandi!`,
                                });
                              } else {
                                setShopNotice({
                                  type: 'err',
                                  text: res?.error ?? 'CAR ID kuponi yetarli emas.',
                                });
                              }
                            }}
                            className={`ios-glass-btn flex-1 min-w-[92px] sm:min-w-0 px-2 sm:px-2.5 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-[10.5px] sm:text-[11px] inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                              canAffordCarId
                                ? 'ios-glass-btn-emerald text-white cursor-pointer'
                                : 'opacity-45 ios-text-secondary cursor-not-allowed'
                            }`}
                          >
                            <Ticket className="w-3.5 h-3.5 shrink-0" />
                            <span>{needCarId}× CAR ID</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeTab === 'arena_maps' ? (
            <div className="space-y-3" data-testid="arena-maps-shop-section">
              <div className="ios-glass-subcard border-cyan-300/45 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <p className="text-xs ios-text-secondary flex-1 min-w-[200px]">
                  Barcha arena poligonlari doimiy saqlanadi. Tanlangan xarita o‘yin maydoni, pol va devorlarni darhol o‘zgartiradi.
                </p>
                <span
                  data-testid="arena-maps-badge"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-cyan-400/20 border border-cyan-300/55 text-[11px] font-display font-bold text-cyan-100 whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>5 XIL ARENA MAP</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ARENA_MAP_LIST.map((mapItem, idx) => {
                  const owned = (progress.arenaMaps?.owned ?? ['kiber_taktik']).includes(mapItem.id);
                  const equipped = (progress.arenaMaps?.equipped ?? 'kiber_taktik') === mapItem.id;
                  const affordable = (progress.uc ?? 0) >= mapItem.priceUc;
                  const isConqueror = mapItem.id === 'oltin_zavoyevatel';

                  const previewBg =
                    mapItem.id === 'qishki_neon'
                      ? 'linear-gradient(135deg, #1e3a5f 0%, #3b6ea5 55%, #dbeafe 100%)'
                      : mapItem.id === 'tungi_asfalt'
                      ? 'linear-gradient(135deg, #090d16 0%, #171e2e 60%, #27272a 100%)'
                      : mapItem.id === 'muzli_qala'
                      ? 'linear-gradient(135deg, #082f49 0%, #0c4a6e 60%, #0e7490 100%)'
                      : mapItem.id === 'oltin_zavoyevatel'
                      ? 'linear-gradient(135deg, #14110a 0%, #2b2109 65%, #423008 100%)'
                      : 'linear-gradient(135deg, #0b1222 0%, #111c33 65%, #0f172a 100%)';

                  return (
                    <div
                      key={mapItem.id}
                      data-testid={`arena-map-card-${mapItem.id}`}
                      style={{
                        borderColor: equipped
                          ? mapItem.color
                          : isConqueror
                          ? 'rgba(251, 191, 36, 0.55)'
                          : undefined,
                      }}
                      className={`ios-glass-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 ${
                        isConqueror || idx === 0 ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Real Map Preview Thumbnail */}
                        <div
                          className="w-20 h-16 sm:w-24 sm:h-[72px] shrink-0 rounded-2xl border-2 shadow-inner relative overflow-hidden flex items-center justify-center"
                          style={{
                            background: previewBg,
                            borderColor: equipped ? mapItem.color : `${mapItem.color}88`,
                            boxShadow: equipped
                              ? `0 0 18px ${mapItem.color}55, inset 0 0 14px rgba(0,0,0,0.5)`
                              : 'inset 0 0 12px rgba(0,0,0,0.55)',
                          }}
                        >
                          {/* Perspective Grid Overlay */}
                          <div
                            className="absolute inset-0 opacity-45"
                            style={{
                              backgroundImage: `linear-gradient(${mapItem.color}55 1px, transparent 1px), linear-gradient(90deg, ${mapItem.color}55 1px, transparent 1px)`,
                              backgroundSize: '14px 14px',
                            }}
                          />
                          {/* Map-specific miniature features */}
                          {mapItem.id === 'qishki_neon' && (
                            <>
                              <span className="absolute top-2 left-2 w-5 h-3 rounded-full bg-blue-100/75 blur-[1px]" />
                              <span className="absolute bottom-2 right-2 w-6 h-3 rounded-full bg-sky-100/70 blur-[1px]" />
                              <Snowflake className="relative z-10 w-5 h-5 text-white drop-shadow" />
                            </>
                          )}
                          {mapItem.id === 'tungi_asfalt' && (
                            <>
                              <span className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-1 border-l-2 border-dashed border-amber-400/90" />
                              <span className="absolute top-1.5 right-2 w-3 h-3 rounded-full bg-amber-300/60 blur-[2px]" />
                              <Zap className="relative z-10 w-5 h-5 text-amber-300 drop-shadow" />
                            </>
                          )}
                          {mapItem.id === 'muzli_qala' && (
                            <>
                              <span className="absolute inset-0 border-2 border-sky-300/40 rounded-xl m-1" />
                              <Shield className="relative z-10 w-5 h-5 text-sky-200 drop-shadow" />
                            </>
                          )}
                          {mapItem.id === 'oltin_zavoyevatel' && (
                            <>
                              <span className="absolute inset-0 border-2 border-amber-300/60 rounded-xl m-1" />
                              <Crown className="relative z-10 w-6 h-6 text-[#FFE600] drop-shadow" />
                            </>
                          )}
                          {mapItem.id === 'kiber_taktik' && (
                            <MapPin className="relative z-10 w-5 h-5 text-cyan-300 drop-shadow" />
                          )}
                          <span
                            className="absolute bottom-1 left-1.5 right-1.5 text-center text-[8px] font-mono-num font-bold uppercase tracking-wider px-1 py-0.5 rounded bg-black/60 text-white truncate"
                          >
                            {equipped ? 'AKTIV' : mapItem.badgeText}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <span
                              className={`font-display font-bold truncate ${
                                isConqueror ? 'text-base' : 'text-sm'
                              }`}
                              style={{ color: mapItem.color }}
                            >
                              {mapItem.name}
                            </span>
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-display font-bold border"
                              style={{
                                backgroundColor: `${mapItem.color}20`,
                                borderColor: `${mapItem.color}55`,
                                color: mapItem.color,
                              }}
                            >
                              {mapItem.priceUc === 0 ? 'BEPUL' : `${mapItem.priceUc.toLocaleString('en-US')} UC`}
                            </span>
                            {isConqueror && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[10px] font-display font-bold text-amber-200">
                                <Crown className="w-3 h-3" />
                                EKSKLYUZIV
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-white truncate mt-0.5">{mapItem.subtitle}</p>
                          <p className="text-[11px] ios-text-secondary line-clamp-2 mt-0.5">
                            {mapItem.description}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`arena-map-btn-${mapItem.id}`}
                        disabled={equipped}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          if (onBuyOrEquipArenaMap) {
                            const res = onBuyOrEquipArenaMap(mapItem.id);
                            if (res.ok) {
                              setShopNotice({
                                type: 'ok',
                                text:
                                  res.action === 'unlocked'
                                    ? `Yangi Arena Map sotib olindi va faollashtirildi! (${mapItem.name})`
                                    : `${mapItem.name} faollashtirildi!`,
                              });
                            } else {
                              setShopNotice({
                                type: 'err',
                                text: res.error ?? 'UC yetarli emas!',
                              });
                            }
                          }
                        }}
                        className={`ios-glass-btn shrink-0 px-4 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-xs whitespace-nowrap ${
                          equipped
                            ? 'ios-glass-btn-emerald text-emerald-100 cursor-default'
                            : owned
                            ? 'ios-glass-btn-cyan text-white cursor-pointer'
                            : affordable
                            ? 'ios-glass-btn-amber text-white cursor-pointer'
                            : 'ios-glass-btn-rose opacity-85 text-rose-100 cursor-pointer'
                        }`}
                      >
                        {equipped
                          ? 'AKTIV'
                          : owned
                          ? 'TANLASH'
                          : `SOTIB OLISH · ${mapItem.priceUc.toLocaleString('en-US')} UC`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3" data-testid="upgrades-shop-section">
              <div className="ios-glass-subcard border-emerald-300/45 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <p className="text-xs ios-text-secondary flex-1 min-w-[200px]">
                  Barcha kuchaytirishlar doimiy saqlanadi va har bir yangi o‘yin boshidan kuchga kiradi.
                </p>
                <span
                  data-testid="upgrades-cashback-badge"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/55 text-[11px] font-display font-bold text-emerald-100 whitespace-nowrap"
                >
                  <Percent className="w-3.5 h-3.5 shrink-0" />
                  <span>5%–15% SKITKA KAFOLATI</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {PERMANENT_UPGRADES.map((item) => {
                  const level = progress.permanentUpgrades[item.id] ?? 0;
                  const cost = getPermanentUpgradeCost(item.id, level);
                  const isMax = level >= item.maxLevel;
                  const canBuy = canPurchasePermanentUpgrade(item.id, progress);

                  return (
                    <div
                      key={item.id}
                      data-testid={`upgrade-card-${item.id}`}
                      className="ios-glass-card flex items-center justify-between gap-3 p-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="font-display font-bold text-sm"
                            style={{ color: item.accentColor }}
                          >
                            {item.title}
                          </span>
                          <span className="text-xs ios-text-secondary font-mono-num">
                            Daraja {level}/{item.maxLevel}
                          </span>
                        </div>
                        <p className="text-xs ios-text-secondary mt-0.5">{item.subtitle}</p>
                        {!isMax && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-mono-num text-emerald-200">
                            <Percent className="w-2.5 h-2.5 shrink-0" />
                            <span>5%–15% SKITKA KAFOLATI</span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        data-testid={`upgrade-buy-btn-${item.id}`}
                        disabled={!canBuy}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          const res = onBuyPermanentUpgrade(item.id);
                          if (res.ok) {
                            const msg =
                              res.cashbackAmount > 0
                                ? formatUpgradeCashbackMessage({
                                    discountPct: res.discountPct,
                                    cashbackAmount: res.cashbackAmount,
                                    currency: res.currency,
                                  })
                                : `${item.title} kuchaytirildi!`;
                            setShopNotice({ type: 'ok', text: msg });
                          } else {
                            setShopNotice({
                              type: 'err',
                              text: res.error ?? 'Kuchaytirish uchun TON yetarli emas.',
                            });
                          }
                        }}
                        className={`ios-glass-btn shrink-0 px-4 py-2 min-h-[40px] rounded-full font-mono-num font-bold text-xs whitespace-nowrap ${
                          canBuy
                            ? 'ios-glass-btn-cyan text-white cursor-pointer'
                            : 'opacity-45 ios-text-secondary cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAKSIMUM' : `${cost.toLocaleString('en-US')} TON`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-6 py-2.5 sm:py-3.5 border-t border-white/15">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="ios-glass-btn px-4 sm:px-5 py-2 sm:py-2.5 min-h-[40px] sm:min-h-[44px] rounded-full text-white font-medium text-xs sm:text-sm cursor-pointer whitespace-nowrap"
          >
            Orqaga
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartRun();
            }}
            className="ios-glass-btn ios-glass-btn-cyan px-5 sm:px-6 py-2 sm:py-2.5 min-h-[40px] sm:min-h-[44px] rounded-full font-display font-bold text-xs sm:text-sm tracking-wide text-white cursor-pointer whitespace-nowrap"
          >
            O‘YINNI BOSHLASH
          </button>
        </div>
      </div>
    </div>
  );
};
