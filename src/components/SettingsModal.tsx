import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  Layers,
  MessageCircle,
  Music,
  Send,
  Snowflake,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';
import { CHRISTMAS_BGM_DEFAULT_VOLUME, SOCIAL_LINKS } from '../game/constants';
import { copyTextSafely } from '../game/rules';
import type { GraphicsMode } from '../game/types';

interface SettingsModalProps {
  playerId?: string;
  graphicsMode: GraphicsMode;
  winterTheme: boolean;
  muted: boolean;
  bgmEnabled: boolean;
  bgmVolume?: number;
  autoAim: boolean;
  onChangeGraphicsMode: (mode: GraphicsMode) => void;
  onToggleWinterTheme: () => void;
  onToggleMute: () => void;
  onToggleBgm: () => void;
  onChangeBgmVolume?: (nextVolume: number) => void;
  onToggleAutoAim: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  playerId,
  graphicsMode,
  winterTheme,
  muted,
  bgmEnabled,
  bgmVolume = CHRISTMAS_BGM_DEFAULT_VOLUME,
  autoAim,
  onChangeGraphicsMode,
  onToggleWinterTheme,
  onToggleMute,
  onToggleBgm,
  onChangeBgmVolume,
  onToggleAutoAim,
  onClose,
}) => {
  const [idCopied, setIdCopied] = useState(false);
  const [telegramCopied, setTelegramCopied] = useState(false);
  const idCopyTimerRef = useRef<number | null>(null);
  const telegramCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (idCopyTimerRef.current !== null) window.clearTimeout(idCopyTimerRef.current);
      if (telegramCopyTimerRef.current !== null) window.clearTimeout(telegramCopyTimerRef.current);
    };
  }, []);
  return (
    <div className="fixed inset-0 z-40 flex justify-center p-4 ios-glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        data-settings-modal="true"
        className="my-auto w-full max-w-md max-h-[92dvh] flex flex-col ios-glass-modal border-cyan-300/45 overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/18 bg-white/[0.04] shrink-0">
          <div>
            <p className="text-xs text-cyan-200 font-medium">Vizual va boshqaruv</p>
            <h2 id="settings-title" className="font-display font-bold text-xl text-white tracking-wide">
              NASTROYKA
            </h2>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label="Nastroykani yopish"
            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full ios-glass-btn text-white transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 p-5 space-y-3.5 max-h-[75dvh] overflow-y-auto cyber-scroll">
          {/* SHAXSIY O'YINCHI ID */}
          {playerId && (
            <div className="flex items-center justify-between gap-3 p-3.5 ios-glass-card border-cyan-300/40">
              <div className="min-w-0">
                <div className="text-[11px] font-mono-num text-cyan-200">SHAXSIY O&apos;YINCHI ID</div>
                <div
                  data-testid="settings-player-id"
                  className="font-mono-num font-bold text-base text-white tracking-wider"
                >
                  ID: #{playerId}
                </div>
              </div>
              <button
                type="button"
                data-testid="settings-copy-id-btn"
                onClick={() => {
                  void copyTextSafely(playerId).then((ok) => {
                    if (!ok) return;
                    setIdCopied(true);
                    if (idCopyTimerRef.current !== null) window.clearTimeout(idCopyTimerRef.current);
                    idCopyTimerRef.current = window.setTimeout(() => setIdCopied(false), 1500);
                  });
                }}
                className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full ios-glass-btn font-display font-bold text-xs cursor-pointer transition-all ${
                  idCopied ? 'ios-glass-btn-emerald text-emerald-100' : 'ios-glass-btn-cyan text-white'
                }`}
              >
                {idCopied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{idCopied ? 'NUSXALANDI ✓' : 'NUSXALASH'}</span>
              </button>
            </div>
          )}

          {/* GRAFIKA REJIMI: 2D / 3D */}
          <div className="p-3.5 ios-glass-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-sm text-white tracking-wide">
                GRAFIKA REJIMI: {graphicsMode.toUpperCase()}
              </span>
              <span className="text-xs font-mono-num text-cyan-200">
                {graphicsMode === '3d' ? '3D Perspektiv' : '2D Klassik'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Grafika rejimi">
              <button
                type="button"
                data-testid="graphics-2d-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onChangeGraphicsMode('2d');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 min-h-[44px] rounded-full ios-glass-btn font-display font-bold text-sm transition-all cursor-pointer whitespace-nowrap ${
                  graphicsMode === '2d'
                    ? 'ios-glass-btn-cyan text-white'
                    : 'ios-text-secondary'
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" />
                <span>2D REJIM</span>
              </button>

              <button
                type="button"
                data-testid="graphics-3d-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onChangeGraphicsMode('3d');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 min-h-[44px] rounded-full ios-glass-btn font-display font-bold text-sm transition-all cursor-pointer whitespace-nowrap ${
                  graphicsMode === '3d'
                    ? 'ios-glass-btn-cyan text-white'
                    : 'ios-text-secondary'
                }`}
              >
                <Box className="w-4 h-4 shrink-0" />
                <span>3D REJIM</span>
              </button>
            </div>

            <p className="text-xs ios-text-secondary leading-relaxed">
              {graphicsMode === '3d'
                ? 'Qiyalatilgan kamera, 3D devor va ustunlar, dinamik soyalar hamda hajmli kemalar.'
                : 'Yuqoridan aniq neon kiber-arena ko‘rinishi va maksimal reaksiya tezligi.'}
            </p>
          </div>

          {/* QISHKI MAVZU Toggle */}
          <div className="flex items-center justify-between gap-3 p-3.5 ios-glass-card">
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-white">
                QISHKI MAVZU: {winterTheme ? 'YONIQ' : "O'CHIQ"}
              </div>
              <div className="text-xs ios-text-secondary">
                Qor yog‘ishi, muz naqshlari, archalar va Qorbobo shlyapalari
              </div>
            </div>
            <button
              type="button"
              data-testid="winter-toggle-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleWinterTheme();
              }}
              className={`shrink-0 flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full ios-glass-btn font-display font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                winterTheme
                  ? 'ios-glass-btn-cyan text-white'
                  : 'ios-text-secondary'
              }`}
            >
              <Snowflake className="w-4 h-4" />
              <span>{winterTheme ? 'YONIQ' : "O'CHIQ"}</span>
            </button>
          </div>

          {/* Sound Effects */}
          <div className="flex items-center justify-between gap-3 p-3.5 ios-glass-card">
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-white">Ovoz effektlari</div>
              <div className="text-xs ios-text-secondary">Lazer, portlash va TON signallari</div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className={`shrink-0 flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full ios-glass-btn font-display font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                !muted
                  ? 'ios-glass-btn-emerald text-emerald-100'
                  : 'ios-glass-btn-rose text-rose-100'
              }`}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{muted ? "O'CHIQ" : 'YONIQ'}</span>
            </button>
          </div>

          {/* Background Music (Integrated Christmas Soundtrack + Volume Slider) */}
          {(() => {
            const safeVol = Number.isFinite(bgmVolume)
              ? Math.max(0, Math.min(1, bgmVolume))
              : CHRISTMAS_BGM_DEFAULT_VOLUME;
            const volPct = Math.round(safeVol * 100);
            const activePct = muted || !bgmEnabled ? 0 : volPct;

            return (
              <div
                data-testid="settings-bgm-card"
                className="p-3.5 ios-glass-card space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm text-white">
                        Fon musiqasi
                      </span>
                      <span className="px-2 py-0.5 rounded-full font-mono-num text-[10px] font-bold border bg-emerald-500/20 border-emerald-300/45 text-emerald-200">
                        {muted ? '0%' : `${volPct}%`}
                      </span>
                    </div>
                    <div className="text-xs mt-0.5 ios-text-secondary">
                      {muted
                        ? "Umumiy ovoz o'chirilgan — avval ovozni yoqing"
                        : "Brenda Lee — Rockin' Around the Christmas Tree (uzluksiz loop)"}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="bgm-toggle-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleBgm();
                    }}
                    className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full ios-glass-btn font-display font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                      bgmEnabled && !muted
                        ? 'ios-glass-btn-emerald text-emerald-100'
                        : bgmEnabled && muted
                          ? 'ios-glass-btn-amber text-amber-100'
                          : 'ios-glass-btn-rose text-rose-100'
                    }`}
                  >
                    <Music className="w-4 h-4" />
                    <span>{bgmEnabled ? 'YONIQ' : "O'CHIQ"}</span>
                  </button>
                </div>

                {onChangeBgmVolume && (
                  <div className="flex items-center gap-2.5 pt-1">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={activePct}
                      onChange={(e) => {
                        const pct = Number(e.target.value);
                        if (!Number.isFinite(pct)) return;
                        onChangeBgmVolume(Math.max(0, Math.min(1, pct / 100)));
                      }}
                      aria-label="Fon musiqasi balandligi"
                      data-testid="settings-bgm-volume-slider"
                      className="ios-glass-range flex-1"
                      style={{
                        background: `linear-gradient(90deg, rgba(125, 211, 252, 0.88) ${activePct}%, rgba(255, 255, 255, 0.18) ${activePct}%)`,
                      }}
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onChangeBgmVolume(CHRISTMAS_BGM_DEFAULT_VOLUME);
                      }}
                      className="ios-glass-btn ios-glass-btn-cyan px-2.5 py-1 rounded-full font-mono-num text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      title="Standart 35% ovoz darajasiga qaytarish"
                    >
                      35%
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Auto-Aim Toggle */}
          <div className="flex items-center justify-between gap-3 p-3.5 ios-glass-card">
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-white">Avto-nishon</div>
              <div className="text-xs ios-text-secondary">Eng yaqin dushmanga avtomatik o‘q uzish</div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAutoAim();
              }}
              className={`shrink-0 flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full ios-glass-btn font-display font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                autoAim
                  ? 'ios-glass-btn-cyan text-white'
                  : 'ios-text-secondary'
              }`}
            >
              <Crosshair className="w-4 h-4" />
              <span>{autoAim ? 'YONIQ' : "O'CHIQ"}</span>
            </button>
          </div>

          {/* Social Media & Support Links */}
          <div
            data-testid="settings-social-section"
            className="p-3.5 ios-glass-card border-cyan-300/35 space-y-2.5"
          >
            <div className="font-display font-bold text-xs tracking-wider text-cyan-200">
              IJTIMOIY TARMOQLAR VA YORDAM
            </div>

            <div className="space-y-2">
              <a
                href={SOCIAL_LINKS.youtube}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="social-youtube-link"
                className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl ios-glass-btn ios-glass-btn-rose text-white transition-all"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Youtube className="w-4 h-4 text-rose-300 shrink-0" />
                  <span className="text-xs font-display font-bold truncate">YouTube Kanal</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-rose-200 shrink-0" />
              </a>

              <div className="flex items-stretch gap-2">
                <a
                  href={SOCIAL_LINKS.telegramChannel}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="social-telegram-channel-link"
                  aria-label={`Telegram Kanalni ochish (${SOCIAL_LINKS.telegramChannelUsername})`}
                  className="flex-1 min-w-0 flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl ios-glass-btn ios-glass-btn-cyan text-white transition-all"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Send className="w-4 h-4 text-sky-200 shrink-0" />
                    <span className="min-w-0 flex flex-col">
                      <span className="text-xs font-display font-bold truncate">Telegram Kanal</span>
                      <span
                        data-testid="social-telegram-channel-username"
                        className="text-[11px] font-mono-num text-sky-200 truncate"
                      >
                        {SOCIAL_LINKS.telegramChannelUsername}
                      </span>
                    </span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                </a>
                <button
                  type="button"
                  data-testid="social-telegram-copy-btn"
                  aria-label="Telegram havolasini nusxalash"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    void copyTextSafely(SOCIAL_LINKS.telegramChannel).then((ok) => {
                      if (ok) {
                        setTelegramCopied(true);
                        if (telegramCopyTimerRef.current !== null) {
                          window.clearTimeout(telegramCopyTimerRef.current);
                        }
                        telegramCopyTimerRef.current = window.setTimeout(
                          () => setTelegramCopied(false),
                          1500
                        );
                      }
                    });
                  }}
                  className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-2xl ios-glass-btn font-display font-bold text-xs cursor-pointer transition-all whitespace-nowrap ${
                    telegramCopied ? 'ios-glass-btn-emerald text-emerald-100' : 'text-white'
                  }`}
                >
                  {telegramCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                  )}
                  <span>{telegramCopied ? 'NUSXALANDI ✓' : 'NUSXALASH'}</span>
                </button>
              </div>

              <a
                href={SOCIAL_LINKS.telegramSupport}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="social-telegram-support-link"
                className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl ios-glass-btn ios-glass-btn-cyan text-white transition-all"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MessageCircle className="w-4 h-4 text-cyan-200 shrink-0" />
                  <span className="text-xs font-display font-bold truncate">
                    Savollar va murojaat uchun (Telegram Lichka)
                  </span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
              </a>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/15 bg-white/[0.04] flex justify-end">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="w-full py-3 min-h-[44px] rounded-full ios-glass-btn ios-glass-btn-cyan text-white font-display font-bold text-sm cursor-pointer transition-all"
          >
            SAQLASH VA YOPISH
          </button>
        </div>
      </div>
    </div>
  );
};
