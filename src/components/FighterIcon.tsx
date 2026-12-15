import React from 'react';
import type { FighterClassId } from '../game/types';

interface FighterIconProps {
  classId: FighterClassId;
  color: string;
  size?: number;
}

export const FighterIcon: React.FC<FighterIconProps> = ({
  classId,
  color,
  size = 36,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {classId === 'uchburchak' && (
        <>
          <path
            d="M20 5L34 32L20 26L6 32L20 5Z"
            fill="#090d1a"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="3.2" fill={color} />
        </>
      )}
      {classId === 'tortburchak' && (
        <>
          <path
            d="M8 9H32V31H8V9Z"
            fill="#090d1a"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="3.2" fill={color} />
        </>
      )}
      {classId === 'oltiburchak' && (
        <>
          <path
            d="M20 4L34 12V28L20 36L6 28V12L20 4Z"
            fill="#090d1a"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="3.2" fill={color} />
        </>
      )}
      {classId === 'romb' && (
        <>
          <path
            d="M20 4L35 20L20 36L5 20L20 4Z"
            fill="#090d1a"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="3.2" fill={color} />
        </>
      )}
      {classId === 'yulduz' && (
        <>
          <path
            d="M20 4L24.5 14.2L35.5 15.2L27.2 22.5L29.6 33.4L20 27.6L10.4 33.4L12.8 22.5L4.5 15.2L15.5 14.2L20 4Z"
            fill="#090d1a"
            stroke={color}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="3.2" fill={color} />
        </>
      )}
      {classId === 'tank' && (
        <>
          {/* Left & Right Caterpillar Treads */}
          <rect x="6" y="7" width="6" height="27" rx="1.5" fill="#09101d" stroke="#64748b" strokeWidth="1.6" />
          <rect x="28" y="7" width="6" height="27" rx="1.5" fill="#09101d" stroke="#64748b" strokeWidth="1.6" />
          <line x1="6" y1="13" x2="12" y2="13" stroke={color} strokeWidth="1" strokeOpacity="0.55" />
          <line x1="6" y1="20" x2="12" y2="20" stroke={color} strokeWidth="1" strokeOpacity="0.55" />
          <line x1="6" y1="27" x2="12" y2="27" stroke={color} strokeWidth="1" strokeOpacity="0.55" />
          <line x1="28" y1="13" x2="34" y2="13" stroke={color} strokeWidth="1" strokeOpacity="0.55" />
          <line x1="28" y1="20" x2="34" y2="20" stroke={color} strokeWidth="1" strokeOpacity="0.55" />
          <line x1="28" y1="27" x2="34" y2="27" stroke={color} strokeWidth="1" strokeOpacity="0.55" />
          {/* Armored Hull */}
          <path
            d="M12 10L20 7.5L28 10V31H12V10Z"
            fill="#0b1326"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Rotating Cannon Barrel */}
          <rect x="18.2" y="2" width="3.6" height="14" rx="1" fill="#1e293b" stroke={color} strokeWidth="1.4" />
          {/* Turret */}
          <polygon
            points="20,13 26,17 25,25 15,25 14,17"
            fill="#111b33"
            stroke="#ffd500"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="2.6" fill={color} />
        </>
      )}
    </svg>
  );
};

export const TonCrystalIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
    <circle cx="12" cy="12" r="9.5" fill="#f59e0b" stroke="#fef08a" strokeWidth="2" />
    <circle cx="12" cy="12" r="6" fill="#ffd500" stroke="#b45309" strokeWidth="1.2" />
    <circle cx="9.8" cy="9.5" r="1.8" fill="#fffbeb" fillOpacity="0.85" />
  </svg>
);

export const HeartCoreIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 20.5L4.4 13.1C2.2 10.9 2.3 7.2 4.7 5.2C6.8 3.5 9.9 3.9 11.7 5.9L12 6.3L12.3 5.9C14.1 3.9 17.2 3.5 19.3 5.2C21.7 7.2 21.8 10.9 19.6 13.1L12 20.5Z"
      fill="#0b0e1c"
      stroke="#ff2a85"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

export const ShieldHexIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 3L20 6.5V12.5C20 17 16.5 20.2 12 21.5C7.5 20.2 4 17 4 12.5V6.5L12 3Z"
      fill="#0b0e1c"
      stroke="#39ff14"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

export const KopusArmorIcon: React.FC<{
  color: string;
  size?: number;
}> = ({ color, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className="shrink-0">
    <path
      d="M16 3L26 7.5V16C26 22.3 21.6 27 16 29C10.4 27 6 22.3 6 16V7.5L16 3Z"
      fill="#081022"
      stroke={color}
      strokeWidth="2.1"
      strokeLinejoin="round"
    />
    <path
      d="M16 7.5L22 10.3V15.8C22 19.8 19.3 23 16 24.4C12.7 23 10 19.8 10 15.8V10.3L16 7.5Z"
      fill={color}
      fillOpacity="0.22"
      stroke={color}
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path d="M16 11V20.5M12 15.2H20" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const RankBadgeIcon: React.FC<{
  tier: number;
  color: string;
  size?: number;
}> = ({ tier, color, size = 28 }) => {
  const accent = tier >= 10 ? '#FFE600' : color;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className="shrink-0">
      <path
        d="M16 2.5L27 7V15.5C27 22.2 22.3 27.3 16 29.5C9.7 27.3 5 22.2 5 15.5V7L16 2.5Z"
        fill="#091022"
        stroke={accent}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {tier >= 10 ? (
        <>
          <path
            d="M8.5 19.5L10.8 10.5L16 14.5L21.2 10.5L23.5 19.5H8.5Z"
            fill="#FFE600"
            fillOpacity="0.38"
            stroke="#FFE600"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="9" r="1.7" fill="#FFE600" />
          <path d="M10.5 22.5H21.5" stroke="#FFE600" strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : tier >= 7 ? (
        <>
          <path
            d="M16 8L18.5 13.2L24 14L19.8 17.8L21 23.2L16 20.4L11 23.2L12.2 17.8L8 14L13.5 13.2L16 8Z"
            fill={accent}
            fillOpacity="0.34"
            stroke={accent}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {tier >= 8 && <circle cx="16" cy="6.2" r="1.3" fill={accent} />}
          {tier >= 9 && (
            <>
              <circle cx="11.2" cy="8.2" r="1.1" fill={accent} />
              <circle cx="20.8" cy="8.2" r="1.1" fill={accent} />
            </>
          )}
        </>
      ) : tier >= 4 ? (
        <path
          d="M9.5 19.5L11.5 11.5L16 15L20.5 11.5L22.5 19.5H9.5Z"
          fill={accent}
          fillOpacity="0.28"
          stroke={accent}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M11 16.5L16 11.5L21 16.5M11 20.5L16 15.5L21 20.5"
          stroke={accent}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

export const GiftBoxIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
    <rect x="3" y="8" width="18" height="13" rx="2" fill="#2a0a1e" stroke="#ff2a85" strokeWidth="1.8" />
    <rect x="2" y="5" width="20" height="4" rx="1" fill="#3a0d27" stroke="#ffd500" strokeWidth="1.5" />
    <line x1="12" y1="5" x2="12" y2="21" stroke="#ffd500" strokeWidth="2" />
    <path d="M12 5C10.5 2.5 7 2.5 7 4.5C7 5.5 9.5 5.5 12 5Z" stroke="#00f5ff" strokeWidth="1.5" />
    <path d="M12 5C13.5 2.5 17 2.5 17 4.5C17 5.5 14.5 5.5 12 5Z" stroke="#00f5ff" strokeWidth="1.5" />
  </svg>
);

export const UcCrystalIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
    <polygon
      points="12,2 21,7 21,17 12,22 3,17 3,7"
      fill="#1e1b4b"
      stroke="#38bdf8"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <polygon
      points="12,5.5 18,9 18,15 12,18.5 6,15 6,9"
      fill="#7c3aed"
      fillOpacity="0.45"
      stroke="#c084fc"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <text
      x="12"
      y="14.5"
      textAnchor="middle"
      fill="#e0f2fe"
      fontFamily="'Chakra Petch', sans-serif"
      fontWeight="700"
      fontSize="7.4"
    >
      UC
    </text>
  </svg>
);

export const HypercarIcon: React.FC<{ color?: string; size?: number }> = ({
  color = '#38bdf8',
  size = 18,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
    <path
      d="M3 14.5L5.8 9.2C6.4 8.1 7.6 7.4 8.9 7.4H15.4C16.7 7.4 17.9 8.1 18.5 9.2L21 14.5V17.2H18.8C18.5 18.5 17.4 19.3 16.1 19.3C14.8 19.3 13.7 18.5 13.4 17.2H10.6C10.3 18.5 9.2 19.3 7.9 19.3C6.6 19.3 5.5 18.5 5.2 17.2H3V14.5Z"
      fill="#0b1326"
      stroke={color}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M7.5 10.2H16.5L17.6 12.8H6.4L7.5 10.2Z" fill={color} fillOpacity="0.3" />
    <circle cx="7.9" cy="17" r="1.4" fill={color} />
    <circle cx="16.1" cy="17" r="1.4" fill={color} />
  </svg>
);

