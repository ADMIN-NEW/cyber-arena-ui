import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { BonusPassMeta } from '../game/types';

export const TRAILER_VIDEO_PATH = '/assets/aistudio/bandley_triALER_2c34ffe6.mp4';
// Timestamp (seconds) when the video transitions into the black ending lockup (PUBG MOBILE X BENTLEY)
export const TRAILER_END_LOCKUP_SEC = 56.18;
// Timestamp (seconds) when the bottom "AVAILABLE ON NOV 20" text begins fading in (replaced with "COMING SOON")
export const TRAILER_COMING_SOON_SEC = 57.50;
// Timestamp (seconds) when bottom action buttons appear without obstructing COMING SOON
export const TRAILER_END_ACTIONS_SEC = 58.40;

interface TrailerModalProps {
  bonusPassMeta?: BonusPassMeta | null;
  onOpenBonusPass?: () => void;
  onClose: () => void;
}

interface GlowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  color: string;
}

export const TrailerModal: React.FC<TrailerModalProps> = ({
  onOpenBonusPass,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [phase, setPhase] = useState<{
    endLockup: boolean;
    comingSoon: boolean;
    endActions: boolean;
  }>({
    endLockup: false,
    comingSoon: false,
    endActions: false,
  });

  const isEndLockup = hasEnded || phase.endLockup;
  const showComingSoon = hasEnded || phase.comingSoon;
  const showEndActions = hasEnded || phase.endActions;

  const isEndLockupRef = useRef(isEndLockup);
  isEndLockupRef.current = isEndLockup;
  const showComingSoonRef = useRef(showComingSoon);
  showComingSoonRef.current = showComingSoon;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const syncPhaseFromTime = useCallback((t: number) => {
    const nextEndLockup = t >= TRAILER_END_LOCKUP_SEC;
    const nextComingSoon = t >= TRAILER_COMING_SOON_SEC;
    const nextEndActions = t >= TRAILER_END_ACTIONS_SEC;
    const prev = phaseRef.current;
    if (
      prev.endLockup !== nextEndLockup ||
      prev.comingSoon !== nextComingSoon ||
      prev.endActions !== nextEndActions
    ) {
      const next = {
        endLockup: nextEndLockup,
        comingSoon: nextComingSoon,
        endActions: nextEndActions,
      };
      phaseRef.current = next;
      setPhase(next);
    }
  }, []);

  const attemptPlay = useCallback(async (vid: HTMLVideoElement, resetTime: boolean) => {
    try {
      if (resetTime) {
        vid.currentTime = 0;
        syncPhaseFromTime(0);
      }
      vid.muted = false;
      setIsMuted(false);
      await vid.play();
    } catch {
      try {
        vid.muted = true;
        setIsMuted(true);
        await vid.play();
      } catch {
        // Ignore if autoplay is restricted in headless/sandbox environments
      }
    }
  }, [syncPhaseFromTime]);

  useEffect(() => {
    const vid = videoRef.current;
    if (vid) {
      void attemptPlay(vid, true);
    }
  }, [attemptPlay]);

  // Threshold-based time sync (zero per-frame React re-renders) + deltaTime holographic Canvas overlay
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let canvasClearedOnce = false;

    const particles: GlowParticle[] = Array.from({ length: 28 }, (_, idx) => ({
      x: 0.16 + ((idx * 17) % 28) * 0.01,
      y: 0.34 + ((idx * 13) % 30) * 0.011,
      vx: ((idx % 5) - 2) * 0.008,
      vy: -0.012 - (idx % 4) * 0.006,
      radius: 1.2 + (idx % 3) * 0.85,
      alpha: 0.35 + (idx % 5) * 0.12,
      phase: idx * 0.7,
      color: idx % 3 === 0 ? '#FFE600' : '#00f5ff',
    }));

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const vid = videoRef.current;
      if (vid) {
        syncPhaseFromTime(vid.currentTime || 0);
      }

      const canvas = overlayCanvasRef.current;
      const stage = stageRef.current;
      if (canvas && stage) {
        if (!isEndLockupRef.current) {
          if (!canvasClearedOnce) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.setTransform(1, 0, 0, 1, 0, 0);
              ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
            canvasClearedOnce = true;
          }
          rafId = window.requestAnimationFrame(tick);
          return;
        }

        canvasClearedOnce = false;
        const cw = stage.clientWidth;
        const ch = stage.clientHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.round(cw * dpr));
        const targetH = Math.max(1, Math.round(ch * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, cw, ch);

          // Subtle feathered glow blending left KİYBER-ARKADA emblem and COMING SOON aura
          const pulse = 0.65 + 0.35 * Math.sin(now * 0.0032);
          const leftGlow = ctx.createRadialGradient(
            cw * 0.29,
            ch * 0.495,
            cw * 0.01,
            cw * 0.29,
            ch * 0.495,
            cw * 0.135
          );
          leftGlow.addColorStop(0, `rgba(0, 245, 255, ${0.14 * pulse})`);
          leftGlow.addColorStop(0.65, `rgba(0, 245, 255, ${0.04 * pulse})`);
          leftGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = leftGlow;
          ctx.fillRect(cw * 0.14, ch * 0.31, cw * 0.30, ch * 0.37);

          if (showComingSoonRef.current) {
            const botGlow = ctx.createRadialGradient(
              cw * 0.5,
              ch * 0.76,
              cw * 0.01,
              cw * 0.5,
              ch * 0.76,
              cw * 0.18
            );
            botGlow.addColorStop(0, `rgba(255, 230, 0, ${0.13 * pulse})`);
            botGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = botGlow;
            ctx.fillRect(cw * 0.26, ch * 0.68, cw * 0.48, ch * 0.16);

            for (const p of particles) {
              p.phase += dt * 2.4;
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              if (p.y < 0.32) {
                p.y = 0.66;
                p.x = 0.17 + ((p.phase * 0.37) % 0.24);
              }
              if (p.x < 0.16 || p.x > 0.42) {
                p.vx = -p.vx;
              }
              const a = p.alpha * (0.45 + 0.55 * Math.sin(p.phase));
              ctx.globalAlpha = Math.max(0, Math.min(0.85, a));
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x * cw, p.y * ch, p.radius, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [syncPhaseFromTime]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleToggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !vid.muted;
    vid.muted = nextMuted;
    setIsMuted(nextMuted);
    if (vid.paused && !hasEnded) {
      void vid.play().catch(() => {});
    }
  };

  const handleReplay = () => {
    const vid = videoRef.current;
    setHasEnded(false);
    syncPhaseFromTime(0);
    if (vid) {
      void attemptPlay(vid, true);
    }
  };

  return (
    <div
      data-testid="trailer-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Kiber Arena Treyler"
      className="fixed inset-0 z-[90] flex justify-center ios-glass-backdrop p-2 sm:p-5"
    >
      {/* Aspect-locked 16:9 stage (1920x1080) so overlay masks lock 1:1 to video pixels across all screen sizes */}
      <div
        ref={stageRef}
        className="my-auto relative rounded-[26px] overflow-hidden border border-white/28 bg-black flex items-center justify-center w-full max-w-6xl"
        style={{
          width: 'min(100%, calc(88dvh * 16 / 9))',
          aspectRatio: '16 / 9',
          boxShadow: 'inset 0 1px 1.5px rgba(255, 255, 255, 0.5), 0 14px 36px rgba(0, 0, 0, 0.48)',
        }}
      >
        {/* Top-Right Prominent "X" Close Button */}
        <button
          type="button"
          data-testid="trailer-close-btn"
          aria-label="Yopish"
          onClick={(e) => {
            e.currentTarget.blur();
            onClose();
          }}
          className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 z-40 min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] px-2.5 py-2 rounded-full ios-glass-btn hover:border-rose-300 text-white transition-all flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Untouched Original Trailer Video */}
        <video
          ref={videoRef}
          data-testid="trailer-video"
          src={TRAILER_VIDEO_PATH}
          playsInline
          autoPlay
          preload="auto"
          onTimeUpdate={(e) => syncPhaseFromTime(e.currentTarget.currentTime)}
          onSeeking={(e) => {
            setHasEnded(false);
            syncPhaseFromTime(e.currentTarget.currentTime);
          }}
          onEnded={() => {
            setHasEnded(true);
            syncPhaseFromTime(videoRef.current?.duration || 60.88);
          }}
          className="w-full h-full object-fill block bg-black"
        />

        {/* Subtle 144Hz-Ready Canvas Overlay for Holographic Glow & Particles */}
        <canvas
          ref={overlayCanvasRef}
          data-testid="trailer-overlay-canvas"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full block"
        />

        {/* CSS/SVG Overlay Mask #1: Covers Top-Left "PUBG MOBILE" watermark (0s - 56.18s) while preserving "X BENTLEY" */}
        {!isEndLockup && (
          <div
            data-testid="trailer-logo-cover"
            aria-label="KİYBER-ARKADA · KIBER ARENA"
            className="pointer-events-none absolute z-30 rounded-md overflow-hidden border border-cyan-400/70 bg-[#050812] flex items-center justify-center"
            style={{
              left: '1.1%',
              top: '14.2%',
              width: '7.9%',
              height: '11.4%',
              boxShadow: '0 0 16px rgba(0, 245, 255, 0.28)',
            }}
          >
            <svg
              viewBox="0 0 144 96"
              className="w-full h-full block"
              role="img"
              aria-label="KİYBER-ARKADA"
            >
              <rect width="144" height="96" rx="8" fill="#050812" />
              <polygon
                points="72,10 91,20 91,40 72,50 53,40 53,20"
                fill="#0b152a"
                stroke="#00f5ff"
                strokeWidth="3.2"
              />
              <circle cx="72" cy="30" r="6.5" fill="#FFE600" />
              <text
                x="72"
                y="69"
                textAnchor="middle"
                fill="#FFE600"
                fontFamily="'Chakra Petch', sans-serif"
                fontWeight="700"
                fontSize="16.5"
                letterSpacing="1.1"
              >
                KİYBER
              </text>
              <text
                x="72"
                y="86"
                textAnchor="middle"
                fill="#00f5ff"
                fontFamily="'Chakra Petch', sans-serif"
                fontWeight="700"
                fontSize="14"
                letterSpacing="1.4"
              >
                ARKADA
              </text>
            </svg>
          </div>
        )}

        {/* CSS/SVG Overlay Mask #2: Covers Ending Left "PUBG MOBILE" Logo (56.18s - End) while keeping "X BENTLEY" visible */}
        {isEndLockup && (
          <div
            data-testid="trailer-end-brand-cover"
            aria-label="KİYBER-ARKADA"
            className="pointer-events-none absolute z-30 flex items-center justify-center select-none"
            style={{
              left: '14.5%',
              top: '31.5%',
              width: '29.0%',
              height: '36.0%',
              background:
                'radial-gradient(ellipse 92% 92% at 50% 50%, #000000 84%, rgba(0,0,0,0.92) 94%, rgba(0,0,0,0) 100%)',
            }}
          >
            <svg
              viewBox="0 0 380 220"
              className="w-[88%] h-[88%] block"
              role="img"
              aria-label="KİYBER-ARKADA"
            >
              <defs>
                <linearGradient id="kaLogoStroke" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#00f5ff" />
                  <stop offset="55%" stopColor="#f8fafc" />
                  <stop offset="100%" stopColor="#FFE600" />
                </linearGradient>
                <linearGradient id="kaTitleFill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#bae6fd" />
                </linearGradient>
              </defs>

              {/* Outer Tactical Shield Frame */}
              <polygon
                points="190,14 234,38 234,88 190,112 146,88 146,38"
                fill="#071124"
                stroke="url(#kaLogoStroke)"
                strokeWidth="4"
              />
              <polygon
                points="190,26 221,44 221,82 190,100 159,82 159,44"
                fill="#0b1a36"
                stroke="#00f5ff"
                strokeOpacity="0.6"
                strokeWidth="1.8"
              />
              <circle cx="190" cy="63" r="10.5" fill="#FFE600" />
              <circle cx="190" cy="63" r="4.5" fill="#050812" />

              {/* Bold Brand Lockup */}
              <text
                x="190"
                y="156"
                textAnchor="middle"
                fill="url(#kaTitleFill)"
                fontFamily="'Chakra Petch', sans-serif"
                fontWeight="700"
                fontSize="38"
                letterSpacing="3.2"
              >
                KİYBER-ARKADA
              </text>
              <line
                x1="56"
                y1="170"
                x2="324"
                y2="170"
                stroke="#00f5ff"
                strokeOpacity="0.55"
                strokeWidth="2"
              />
              <text
                x="190"
                y="196"
                textAnchor="middle"
                fill="#FFE600"
                fontFamily="'Chakra Petch', sans-serif"
                fontWeight="700"
                fontSize="17.5"
                letterSpacing="5.5"
              >
                KIBER ARENA
              </text>
            </svg>
          </div>
        )}

        {/* CSS Overlay Mask #3: Covers "AVAILABLE ON NOV 20" and displays "COMING SOON" cleanly at the end */}
        {isEndLockup && (
          <div
            data-testid="trailer-coming-soon"
            className="pointer-events-none absolute z-30 flex items-center justify-center select-none"
            style={{
              left: '26%',
              top: '69.5%',
              width: '48%',
              height: '13.5%',
              background:
                'radial-gradient(ellipse 94% 92% at 50% 50%, #000000 84%, rgba(0,0,0,0.92) 95%, rgba(0,0,0,0) 100%)',
            }}
          >
            <span
              className={`font-display font-black uppercase tracking-[0.26em] text-base sm:text-2xl md:text-3xl text-[#FFE600] transition-opacity duration-500 whitespace-nowrap ${
                showComingSoon ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ textShadow: '0 0 24px rgba(255, 230, 0, 0.55)' }}
            >
              COMING SOON
            </span>
          </div>
        )}

        {/* Audio Toggle / Unmute Fallback (avoids overlapping end actions on narrow screens) */}
        <button
          type="button"
          data-testid={isMuted ? 'trailer-unmute-btn' : 'trailer-mute-btn'}
          aria-label={isMuted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
          onClick={(e) => {
            e.currentTarget.blur();
            handleToggleMute();
          }}
          className={`absolute z-40 inline-flex items-center gap-1.5 rounded-full ios-glass-btn transition-all cursor-pointer whitespace-nowrap ${
            showEndActions
              ? 'top-2.5 right-14 sm:top-4 sm:right-[68px] min-h-[40px] sm:min-h-[42px] px-3 py-2'
              : 'bottom-2.5 left-2.5 sm:bottom-4 sm:left-4 px-3 py-2 sm:px-3.5 sm:py-2'
          } font-display font-bold text-[11px] sm:text-xs ${
            isMuted
              ? 'ios-glass-btn-amber text-[#FFE600]'
              : 'text-white'
          }`}
        >
          {isMuted ? (
            <>
              <Volume2 className="w-4 h-4 shrink-0" />
              {!showEndActions && <span>OVOZNI YOQISH</span>}
            </>
          ) : (
            <VolumeX className="w-4 h-4 shrink-0" />
          )}
        </button>

        {/* Bottom Action Controls shown cleanly at the End Frame without covering COMING SOON */}
        {showEndActions && (
          <div className="absolute bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 sm:gap-3 px-2 py-1.5 rounded-full ios-glass-dock">
            <button
              type="button"
              data-testid="trailer-replay-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                handleReplay();
              }}
              className="py-2 px-3 sm:px-4 min-h-[38px] sm:min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-cyan text-white font-display font-bold text-[11px] sm:text-xs tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>QAYTA KO&apos;RISH</span>
            </button>
            {onOpenBonusPass && (
              <button
                type="button"
                data-testid="trailer-bonus-pass-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenBonusPass();
                }}
                className="py-2 px-3 sm:px-4 min-h-[38px] sm:min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-purple text-white font-display font-bold text-[11px] sm:text-xs tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>BONUS PASS</span>
              </button>
            )}
            <button
              type="button"
              data-testid="trailer-enter-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              className="py-2 px-3.5 sm:px-5 min-h-[38px] sm:min-h-[42px] rounded-full ios-glass-btn ios-glass-btn-amber text-[#FFE600] font-display font-bold text-[11px] sm:text-xs tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>O&apos;YINNI BOSHLASH</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
