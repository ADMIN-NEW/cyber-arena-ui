import React, { useEffect, useRef, useState } from 'react';
import { Music, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { CHRISTMAS_BGM_DEFAULT_VOLUME } from '../game/constants';

interface LiquidAudioControlProps {
  muted: boolean;
  bgmVolume: number; // 0..1
  bgmEnabled?: boolean;
  variant: 'lobby' | 'hud';
  onToggleMute: () => void;
  onChangeVolume: (nextVolume: number) => void;
}

export const LiquidAudioControl: React.FC<LiquidAudioControlProps> = ({
  muted,
  bgmVolume,
  bgmEnabled = true,
  variant,
  onToggleMute,
  onChangeVolume,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const safeVolume = Number.isFinite(bgmVolume)
    ? Math.max(0, Math.min(1, bgmVolume))
    : CHRISTMAS_BGM_DEFAULT_VOLUME;
  const volumePct = Math.round(safeVolume * 100);
  const isSilent = muted || volumePct === 0;

  useEffect(() => {
    if (!popoverOpen) return;
    const onOutsidePointer = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutsidePointer, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onOutsidePointer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [popoverOpen]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pct = Number(e.target.value);
    if (!Number.isFinite(pct)) return;
    onChangeVolume(Math.max(0, Math.min(1, pct / 100)));
  };

  if (variant === 'lobby') {
    return (
      <div
        ref={containerRef}
        data-testid="lobby-audio-control"
        className="liquid-audio-pill ios-glass-pill pointer-events-auto relative flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 min-h-[38px] sm:min-h-[40px]"
      >
        <button
          type="button"
          data-testid="lobby-mute-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
          title={muted ? 'Ovoz va musiqani yoqish' : "Ovoz va musiqani o'chirish"}
          className={`ios-glass-btn flex items-center gap-1.5 px-2.5 py-1 min-h-[30px] rounded-full text-[11px] sm:text-xs font-medium whitespace-nowrap cursor-pointer ${
            isSilent
              ? 'ios-glass-btn-rose text-rose-100'
              : 'ios-glass-btn-cyan text-white'
          }`}
        >
          {isSilent ? (
            <VolumeX className="w-3.5 h-3.5 text-rose-200 shrink-0" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
          )}
          <span>{muted ? "O'chiq" : 'Ovoz yoniq'}</span>
        </button>

        <div className="flex items-center gap-1.5 pl-0.5 pr-1">
          <Music
            className={`w-3.5 h-3.5 shrink-0 ${
              !isSilent && bgmEnabled ? 'text-amber-200' : 'text-white/45'
            }`}
            aria-hidden="true"
          />
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={muted ? 0 : volumePct}
            onChange={handleSliderChange}
            aria-label="Fon musiqasi balandligi"
            data-testid="lobby-volume-slider"
            className="ios-glass-range w-16 sm:w-20"
            style={{
              background: `linear-gradient(90deg, rgba(125, 211, 252, 0.85) ${muted ? 0 : volumePct}%, rgba(255, 255, 255, 0.18) ${muted ? 0 : volumePct}%)`,
            }}
          />
          <span
            data-testid="lobby-volume-pct"
            className="font-mono-num text-[10px] sm:text-[11px] font-bold text-white/90 w-8 text-right tabular-nums"
          >
            {muted ? '0%' : `${volumePct}%`}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="hud-audio-control"
      className="relative flex items-center gap-1 pointer-events-auto"
    >
      <button
        type="button"
        tabIndex={-1}
        data-testid="hud-mute-btn"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleMute();
        }}
        aria-label={muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
        title="Ovoz [M]"
        className={`ios-glass-btn pointer-events-auto p-1.5 sm:p-2 min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center rounded-full text-white cursor-pointer ${
          isSilent ? 'border-rose-300/55' : ''
        }`}
      >
        {isSilent ? (
          <VolumeX className="w-4 h-4 text-rose-300" />
        ) : (
          <Volume2 className="w-4 h-4 text-cyan-200" />
        )}
      </button>

      <button
        type="button"
        tabIndex={-1}
        data-testid="hud-volume-btn"
        onClick={(e) => {
          e.currentTarget.blur();
          setPopoverOpen((prev) => !prev);
        }}
        aria-label="Musiqa balandligini sozlash"
        aria-expanded={popoverOpen}
        title="Fon musiqasi balandligi"
        className={`ios-glass-btn pointer-events-auto px-2 sm:px-2.5 min-w-[38px] min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 rounded-full text-white cursor-pointer ${
          popoverOpen ? 'ios-glass-btn-cyan' : ''
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-amber-200 shrink-0" />
        <span className="hidden sm:inline font-mono-num text-[10px] font-bold tabular-nums">
          {muted ? '0%' : `${volumePct}%`}
        </span>
      </button>

      {popoverOpen && (
        <div
          data-testid="hud-volume-popover"
          className="ios-glass-modal absolute right-0 top-[calc(100%+8px)] z-50 w-60 p-3.5 space-y-2.5 text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-display font-bold text-white">
                <Music className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span className="truncate">Fon musiqasi</span>
              </div>
              <div className="text-[10px] ios-text-secondary truncate">
                Rockin&apos; Around the Christmas Tree
              </div>
            </div>
            <span className="font-mono-num text-xs font-bold text-cyan-200 tabular-nums shrink-0">
              {muted ? '0%' : `${volumePct}%`}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={muted ? 0 : volumePct}
            onChange={handleSliderChange}
            aria-label="Fon musiqasi balandligi"
            data-testid="hud-volume-slider"
            className="ios-glass-range w-full"
            style={{
              background: `linear-gradient(90deg, rgba(125, 211, 252, 0.88) ${muted ? 0 : volumePct}%, rgba(255, 255, 255, 0.18) ${muted ? 0 : volumePct}%)`,
            }}
          />

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className={`ios-glass-btn flex-1 py-1.5 px-2.5 rounded-full text-[10px] font-display font-bold cursor-pointer whitespace-nowrap ${
                muted ? 'ios-glass-btn-emerald text-emerald-100' : 'ios-glass-btn-rose text-rose-100'
              }`}
            >
              {muted ? 'OVOZNI YOQISH' : "O'CHIRISH"}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onChangeVolume(CHRISTMAS_BGM_DEFAULT_VOLUME);
              }}
              className="ios-glass-btn ios-glass-btn-cyan py-1.5 px-2.5 rounded-full text-[10px] font-mono-num font-bold cursor-pointer whitespace-nowrap"
            >
              35%
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
