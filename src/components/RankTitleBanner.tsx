import React from 'react';
import {
  FIGHTER_CLASSES,
  RANK_BANNER_CROP_SPECS,
  RANK_BANNER_SHEET_H,
  RANK_BANNER_SHEET_PATH,
  RANK_BANNER_SHEET_W,
} from '../game/constants';
import type { FighterClassId, PubgRankBannerKey } from '../game/types';
import { FighterIcon } from './FighterIcon';

interface RankTitleBannerProps {
  bannerKey: PubgRankBannerKey;
  fighterId?: FighterClassId;
  label?: string;
  sublabel?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const RIBBON_PARTICLES = [
  { rightPct: 9, topPct: 72, delay: '0s', size: 4.5 },
  { rightPct: 22, topPct: 30, delay: '0.55s', size: 3.5 },
  { rightPct: 35, topPct: 76, delay: '1.15s', size: 4 },
  { rightPct: 48, topPct: 26, delay: '1.7s', size: 3.5 },
  { rightPct: 16, topPct: 54, delay: '2.1s', size: 5 },
] as const;

const RING_GLINTS = [
  { angleDeg: -42, delay: '0s' },
  { angleDeg: 45, delay: '0.65s' },
  { angleDeg: 135, delay: '1.2s' },
  { angleDeg: 225, delay: '1.65s' },
] as const;

export const RankTitleBanner: React.FC<RankTitleBannerProps> = ({
  bannerKey,
  fighterId = 'uchburchak',
  label,
  sublabel,
  size = 'md',
  className = '',
}) => {
  const spec = RANK_BANNER_CROP_SPECS[bannerKey];
  const fighterDef = FIGHTER_CLASSES[fighterId] ?? FIGHTER_CLASSES.uchburchak;
  const displayLabel = label ?? spec.defaultLabel;

  const targetHeight =
    size === 'sm'
      ? bannerKey === 'zavoyevatel'
        ? 48
        : 40
      : size === 'lg'
      ? bannerKey === 'zavoyevatel'
        ? 72
        : 58
      : bannerKey === 'zavoyevatel'
      ? 56
      : 46;

  const targetWidth = Math.round((targetHeight * spec.cropW) / spec.cropH);

  const ringXPct = ((spec.ringCenterX - spec.cropX) / spec.cropW) * 100;
  const ringYPct = ((spec.ringCenterY - spec.cropY) / spec.cropH) * 100;

  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 27 : 20;
  const ringBgSize = size === 'sm' ? 22 : size === 'lg' ? 36 : 27;
  const ringRimSize = Math.round(ringBgSize * 1.26);
  const ringHaloSize = Math.round(ringBgSize * 1.48);
  const textStartPct = Math.min(41, Math.round(ringXPct + (bannerKey === 'zavoyevatel' ? 16.5 : 16.5)));
  const isLongLabel = displayLabel.length >= 10;
  const isZav = bannerKey === 'zavoyevatel';

  return (
    <div
      data-testid={`rank-title-banner-${bannerKey}`}
      className={`rank-banner-shell relative shrink-0 select-none overflow-hidden rounded-lg bg-[#080b18]/92 ${
        isZav ? 'zav-gold-glow' : ''
      } ${className}`}
      style={{
        width: targetWidth,
        height: targetHeight,
        boxShadow: isZav
          ? undefined
          : `0 0 16px ${spec.accentHex}44, inset 0 0 10px ${spec.accentHex}1f`,
      }}
      title={sublabel ? `${displayLabel} · ${sublabel}` : displayLabel}
    >
      {/* Exact banner strip extracted from the attached sheet */}
      <img
        src={RANK_BANNER_SHEET_PATH}
        alt=""
        aria-hidden="true"
        draggable={false}
        style={{
          position: 'absolute',
          maxWidth: 'none',
          width: `${(RANK_BANNER_SHEET_W / spec.cropW) * 100}%`,
          height: `${(RANK_BANNER_SHEET_H / spec.cropH) * 100}%`,
          left: `${-(spec.cropX / spec.cropW) * 100}%`,
          top: `${-(spec.cropY / spec.cropH) * 100}%`,
          mixBlendMode: 'screen',
          pointerEvents: 'none',
        }}
      />

      {/* Diagonal live sweeping light sheen */}
      <div
        aria-hidden="true"
        className="rank-banner-sheen pointer-events-none absolute inset-y-0 left-0 w-[34%]"
        style={{
          background: isZav
            ? 'linear-gradient(90deg, transparent 0%, rgba(255, 249, 175, 0.62) 50%, transparent 100%)'
            : `linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.44) 50%, transparent 100%)`,
          mixBlendMode: 'screen',
        }}
      />

      {/* Swaying crown / laurel accent shimmer for royal & cosmic tiers */}
      {(isZav || bannerKey === 'as_dominator') && (
        <>
          <div
            aria-hidden="true"
            className="rank-banner-crown-sway pointer-events-none absolute rounded-full"
            style={{
              left: `${ringXPct}%`,
              top: isZav ? '16%' : '22%',
              width: size === 'sm' ? 14 : 20,
              height: size === 'sm' ? 9 : 12,
              background: `radial-gradient(circle, ${spec.accentHex}aa 0%, transparent 72%)`,
              mixBlendMode: 'screen',
            }}
          />
          <div
            aria-hidden="true"
            className="rank-banner-crown-sway pointer-events-none absolute rounded-full"
            style={{
              right: '4%',
              top: '50%',
              width: size === 'sm' ? 14 : 20,
              height: size === 'sm' ? 20 : 28,
              background: `radial-gradient(circle, ${spec.secondaryHex}88 0%, transparent 72%)`,
              animationDelay: '0.8s',
              mixBlendMode: 'screen',
            }}
          />
        </>
      )}

      {/* Theme-matched drifting particles (frost bubbles, amber glints, fire embers, stars) */}
      {RIBBON_PARTICLES.map((sp, idx) => {
        const pSize = size === 'sm' ? sp.size * 0.85 : sp.size;
        if (spec.particleTheme === 'frost') {
          return (
            <span
              key={idx}
              aria-hidden="true"
              className="rank-banner-bubble pointer-events-none absolute rounded-full"
              style={{
                right: `${sp.rightPct}%`,
                top: `${sp.topPct}%`,
                width: pSize + 1.5,
                height: pSize + 1.5,
                border: `1px solid ${idx % 2 === 0 ? '#e0f2fe' : '#38bdf8'}`,
                backgroundColor: 'rgba(186, 230, 253, 0.18)',
                boxShadow: '0 0 6px #38bdf8',
                animationDelay: sp.delay,
              }}
            />
          );
        }
        return (
          <span
            key={idx}
            aria-hidden="true"
            className="rank-banner-spark pointer-events-none absolute rounded-full"
            style={{
              right: `${sp.rightPct}%`,
              top: `${sp.topPct}%`,
              width: pSize,
              height: pSize,
              backgroundColor: idx % 2 === 0 ? '#ffffff' : idx % 3 === 0 ? spec.secondaryHex : spec.accentHex,
              boxShadow: `0 0 7px ${spec.accentHex}`,
              animationDelay: sp.delay,
            }}
          />
        );
      })}

      {/* Pulsing halo ring around left circular avatar */}
      <div
        aria-hidden="true"
        className="rank-banner-ring-halo pointer-events-none absolute rounded-full"
        style={{
          left: `${ringXPct}%`,
          top: `${ringYPct}%`,
          width: ringHaloSize,
          height: ringHaloSize,
          border: `1.5px solid ${spec.accentHex}`,
          boxShadow: `0 0 12px ${spec.accentHex}, inset 0 0 8px ${spec.accentHex}88`,
        }}
      />

      {/* Rotating golden / neon conic rim light around left circle */}
      <div
        aria-hidden="true"
        className="rank-banner-rim-spin pointer-events-none absolute rounded-full"
        style={{
          left: `${ringXPct}%`,
          top: `${ringYPct}%`,
          width: ringRimSize,
          height: ringRimSize,
          padding: '2px',
          background: `conic-gradient(from 0deg, transparent 0deg, #ffffff 35deg, ${spec.accentHex} 95deg, transparent 175deg, ${spec.secondaryHex} 255deg, transparent 360deg)`,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      {/* Sparkling 4-point star-glints orbiting the circular border */}
      {RING_GLINTS.map((gl, idx) => {
        const rad = (gl.angleDeg * Math.PI) / 180;
        const rxPct = ((ringRimSize * 0.5) / targetWidth) * 100;
        const ryPct = ((ringRimSize * 0.5) / targetHeight) * 100;
        const gx = ringXPct + Math.cos(rad) * rxPct;
        const gy = ringYPct + Math.sin(rad) * ryPct;
        const glintSize = size === 'sm' ? 6 : 8;
        return (
          <svg
            key={idx}
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="rank-banner-star-glint pointer-events-none absolute"
            style={{
              left: `${gx}%`,
              top: `${gy}%`,
              width: glintSize,
              height: glintSize,
              animationDelay: gl.delay,
              filter: `drop-shadow(0 0 3px ${spec.accentHex})`,
            }}
          >
            <path
              d="M8 0 L9.8 6.2 L16 8 L9.8 9.8 L8 16 L6.2 9.8 L0 8 L6.2 6.2 Z"
              fill={idx % 2 === 0 ? '#ffffff' : spec.accentHex}
            />
          </svg>
        );
      })}

      {/* Equipped fighter avatar breathing inside left circular ring */}
      <div
        className="rank-banner-avatar pointer-events-none absolute flex items-center justify-center rounded-full bg-[#070b14]/92"
        style={{
          left: `${ringXPct}%`,
          top: `${ringYPct}%`,
          width: ringBgSize,
          height: ringBgSize,
          boxShadow: `inset 0 0 7px ${fighterDef.color}70, 0 0 6px ${spec.accentHex}55`,
        }}
      >
        <FighterIcon classId={fighterId} color={fighterDef.color} size={iconSize} />
      </div>

      {/* Crisp Uzbek Rank Title & Player Name/ID next to the circular ring */}
      <div
        className="pointer-events-none absolute inset-y-0 right-1 flex items-center"
        style={{
          left: `${textStartPct}%`,
        }}
      >
        <div
          className={`w-full rounded-md px-1.5 ${size === 'sm' ? 'py-0.5' : 'py-1'}`}
          style={{
            background:
              'linear-gradient(90deg, rgba(4, 7, 18, 0.78) 0%, rgba(4, 7, 18, 0.56) 72%, rgba(4, 7, 18, 0.12) 100%)',
          }}
        >
          <div
            className={`rank-banner-title-motion truncate font-display font-black uppercase leading-none ${
              size === 'sm'
                ? isLongLabel
                  ? 'text-[8.5px] tracking-tight'
                  : 'text-[10px] tracking-wide'
                : size === 'lg'
                ? isLongLabel
                  ? 'text-[13px] tracking-wide'
                  : 'text-[15px] tracking-wider'
                : isLongLabel
                ? 'text-[10px] tracking-normal'
                : 'text-xs tracking-wider'
            }`}
            style={{
              color: isZav ? '#FFE600' : '#ffffff',
              textShadow: isZav
                ? '0 1px 2px rgba(0, 0, 0, 1), 0 0 10px rgba(255, 230, 0, 0.75)'
                : `0 1px 2px rgba(0, 0, 0, 1), 0 0 8px ${spec.accentHex}88`,
            }}
          >
            {displayLabel}
          </div>
          {sublabel && (
            <div
              className={`mt-0.5 truncate font-semibold leading-none ${
                size === 'sm' ? 'text-[8px]' : 'text-[10px]'
              }`}
              style={{
                color: isZav ? '#fef08a' : '#f1f5f9',
                textShadow: '0 1px 2px rgba(0, 0, 0, 1)',
              }}
            >
              {sublabel}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
