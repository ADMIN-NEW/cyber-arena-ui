import React, { useId } from 'react';
import { Sparkles } from 'lucide-react';
import { getCompanionDef } from '../game/rules';
import type { CompanionId } from '../game/types';

interface CompanionVectorIconProps {
  companionId?: CompanionId | null;
  size?: number;
  className?: string;
}

export const CompanionVectorIcon: React.FC<CompanionVectorIconProps> = ({
  companionId = 'spark_drone',
  size = 32,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const def = getCompanionDef(companionId);

  if (def.id === 'plasma_wolf') {
    const gradId = `pw-g-${uid}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`pointer-events-none ${className}`.trim()}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f0abfc" />
            <stop offset="55%" stopColor="#c084fc" />
            <stop offset="100%" stopColor="#7e22ce" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="34" r="22" fill="#c084fc" opacity="0.16" />
        {/* Hologram wolf ears & head silhouette */}
        <path
          d="M15 14 L24 23 L32 20 L40 23 L49 14 L46 33 L52 40 L42 48 L32 54 L22 48 L12 40 L18 33 Z"
          fill="#1b1033"
          fillOpacity="0.88"
          stroke={`url(#${gradId})`}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Inner armor facets */}
        <path
          d="M20 28 L32 24 L44 28 L40 43 L32 49 L24 43 Z"
          fill={`url(#${gradId})`}
          fillOpacity="0.22"
          stroke="#e879f9"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Glowing cyber eyes */}
        <polygon points="21,32 28,34 24,37" fill="#fdf4ff" />
        <polygon points="43,32 36,34 40,37" fill="#fdf4ff" />
        {/* Plasma core nose & energy fangs */}
        <polygon points="32,40 35,43 32,46 29,43" fill="#e879f9" />
        <path d="M27 49 L32 46 L37 49" stroke="#f0abfc" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (def.id === 'crystal_lion') {
    const gradId = `cl-g-${uid}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`pointer-events-none ${className}`.trim()}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="50%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="33" r="23" fill="#38bdf8" opacity="0.18" />
        {/* Crystal mane rays */}
        <polygon
          points="32,6 41,14 52,13 50,24 57,33 49,42 48,52 38,52 32,58 26,52 16,52 15,42 7,33 14,24 12,13 23,14"
          fill="#0c1932"
          fillOpacity="0.86"
          stroke={`url(#${gradId})`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Inner prism face */}
        <polygon
          points="22,23 32,18 42,23 43,37 32,47 21,37"
          fill={`url(#${gradId})`}
          fillOpacity="0.24"
          stroke="#bae6fd"
          strokeWidth="1.3"
        />
        {/* Crown jewel */}
        <polygon points="32,12 35,17 32,21 29,17" fill="#fde047" />
        {/* Eyes */}
        <polygon points="24,30 29,31 26,34" fill="#fde047" />
        <polygon points="40,30 35,31 38,34" fill="#fde047" />
        <path d="M29 39 L32 42 L35 39" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (def.id === 'cyber_falcon') {
    const gradId = `cf-g-${uid}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`pointer-events-none ${className}`.trim()}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="8" y1="10" x2="56" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE600" />
            <stop offset="55%" stopColor="#fb923c" />
            <stop offset="100%" stopColor="#f43f5e" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="24" fill="#FFE600" opacity="0.18" />
        {/* Swept Conqueror Cyber Wings */}
        <path
          d="M6 22 L22 25 L28 15 L32 9 L36 15 L42 25 L58 22 L47 36 L52 44 L38 44 L32 56 L26 44 L12 44 L17 36 Z"
          fill="#220f1c"
          fillOpacity="0.9"
          stroke={`url(#${gradId})`}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Wing energy veins */}
        <path d="M12 26 L24 31 M52 26 L40 31" stroke="#FFE600" strokeWidth="1.5" strokeLinecap="round" />
        {/* Conqueror visor & beak */}
        <polygon points="27,26 32,22 37,26 34,35 32,41 30,35" fill={`url(#${gradId})`} />
        <polygon points="29,26 32,24 35,26 32,29" fill="#ffffff" />
      </svg>
    );
  }

  // Default: Spark Drone (Starter)
  const gradId = `sd-g-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`pointer-events-none ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a5f3fc" />
          <stop offset="55%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="21" fill="#22d3ee" opacity="0.15" />
      {/* Stabilizer rotors */}
      <path d="M12 22 L22 28 M52 22 L42 28 M12 42 L22 36 M52 42 L42 36" stroke="#67e8f9" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="22" r="4" fill="#082f49" stroke="#67e8f9" strokeWidth="1.6" />
      <circle cx="52" cy="22" r="4" fill="#082f49" stroke="#67e8f9" strokeWidth="1.6" />
      <circle cx="12" cy="42" r="4" fill="#082f49" stroke="#67e8f9" strokeWidth="1.6" />
      <circle cx="52" cy="42" r="4" fill="#082f49" stroke="#67e8f9" strokeWidth="1.6" />
      {/* Core chassis */}
      <polygon
        points="32,16 45,26 45,38 32,48 19,38 19,26"
        fill="#081a2e"
        fillOpacity="0.92"
        stroke={`url(#${gradId})`}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Glowing optic eye */}
      <circle cx="32" cy="32" r="7" fill={`url(#${gradId})`} fillOpacity="0.35" stroke="#a5f3fc" strokeWidth="1.6" />
      <circle cx="32" cy="32" r="3" fill="#ffffff" />
    </svg>
  );
};

interface FloatingCompanionBadgeProps {
  companionId?: CompanionId | null;
  compact?: boolean;
  showNewBadge?: boolean;
  abilityHint?: string | null;
  onClick?: () => void;
  testId?: string;
}

export const FloatingCompanionBadge: React.FC<FloatingCompanionBadgeProps> = ({
  companionId = 'spark_drone',
  compact = false,
  showNewBadge = false,
  abilityHint = null,
  onClick,
  testId,
}) => {
  const def = getCompanionDef(companionId);
  const badgeSubtext = abilityHint ?? def.abilityBadge;
  const content = (
    <div
      className={`companion-float pointer-events-none relative inline-flex items-center gap-1.5 rounded-full ios-glass-subcard border transition-all ${
        compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
      }`}
      style={{
        borderColor: `${def.color}88`,
        boxShadow: `inset 0 1px 1.5px rgba(255,255,255,0.45), 0 6px 20px ${def.glowRgba}`,
      }}
    >
      <div
        className="pointer-events-none rounded-full flex items-center justify-center shrink-0"
        style={{
          width: compact ? 24 : 28,
          height: compact ? 24 : 28,
          background: `radial-gradient(circle, ${def.glowRgba} 0%, rgba(8,13,28,0.5) 75%)`,
        }}
      >
        <CompanionVectorIcon companionId={def.id} size={compact ? 20 : 24} />
      </div>
      <div className="pointer-events-none min-w-0 text-left leading-tight">
        <div
          className="font-display font-bold truncate"
          style={{
            fontSize: compact ? '10px' : '11px',
            color: def.id === 'cyber_falcon' ? '#FFE600' : '#ffffff',
          }}
        >
          {def.name}
        </div>
        <div
          className="font-mono-num truncate"
          style={{
            fontSize: compact ? '8.5px' : '9px',
            color: def.accentColor,
          }}
        >
          {compact ? badgeSubtext : `${def.rarityLabel} · ${badgeSubtext}`}
        </div>
      </div>
      {showNewBadge && (
        <span className="pointer-events-none inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#FFE600] text-[#06080f] font-display font-bold text-[9px] shrink-0">
          <Sparkles className="w-2.5 h-2.5" />
          OLISH
        </span>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        data-testid={testId}
        onClick={(e) => {
          e.currentTarget.blur();
          onClick();
        }}
        title={`${def.name} · ${def.abilityName} (${def.abilityBadge}) — Hamrohlarni ochish`}
        className="ios-glass-interactive touch-pan-y cursor-pointer rounded-full focus:outline-none"
      >
        {content}
      </button>
    );
  }

  return (
    <div
      data-testid={testId}
      className="pointer-events-none"
      title={`${def.name} · ${def.abilityName} (${def.abilityBadge})`}
    >
      {content}
    </div>
  );
};
