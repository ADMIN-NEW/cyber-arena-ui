import React, { useEffect, useRef, useState } from 'react';
import {
  mountShopVehicleGlbViewer,
  type InteractiveGlbController,
  type ShopCameraPreset,
} from '../game/vehicleGlb';
import type { VehicleId } from '../game/types';

interface VehicleGlbViewerProps {
  vehicleId: VehicleId;
  level: number;
  preset: ShopCameraPreset;
  fallbackImage: string;
  alt: string;
}

export const VehicleGlbViewer: React.FC<VehicleGlbViewerProps> = ({
  vehicleId,
  level,
  preset,
  fallbackImage,
  alt,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<InteractiveGlbController | null>(null);
  const [glbReady, setGlbReady] = useState(false);
  const [glbError, setGlbError] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    setGlbReady(false);
    setGlbError(false);
    const ctrl = mountShopVehicleGlbViewer(el, vehicleId, level, (ready) => {
      if (ready) {
        setGlbReady(true);
        setGlbError(false);
      } else {
        setGlbError(true);
      }
    });
    ctrlRef.current = ctrl;
    ctrl.setPreset(preset);
    return () => {
      ctrl.dispose();
      ctrlRef.current = null;
    };
  }, [vehicleId]);

  useEffect(() => {
    ctrlRef.current?.setLevel(level);
  }, [level]);

  useEffect(() => {
    ctrlRef.current?.setPreset(preset);
  }, [preset]);

  return (
    <div
      data-testid={`vehicle-glb-viewer-${vehicleId}`}
      className="relative w-full h-36 sm:h-48 bg-white/5 overflow-hidden select-none rounded-t-[20px]"
      aria-label={alt}
    >
      <div ref={mountRef} className="w-full h-full" />
      {!glbReady && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/35 backdrop-blur-md">
          {fallbackImage ? (
            <img
              src={fallbackImage}
              alt={alt}
              className="w-full h-full object-contain opacity-65"
            />
          ) : vehicleId === 'bentley_gt_speed' ? (
            <svg viewBox="0 0 280 124" className="w-56 h-28 opacity-85" aria-hidden="true">
              <ellipse cx="140" cy="108" rx="108" ry="8" fill="#84cc16" opacity="0.22" />
              <path
                d="M96 54 L124 34 L176 34 L204 54 Z"
                fill="#0f172a"
                stroke="#a3e635"
                strokeWidth="2"
              />
              <path
                d="M22 80 C28 58, 56 50, 98 50 L190 50 C228 50, 252 58, 260 76 L260 92 C260 96, 248 98, 234 98 L36 98 C22 98, 18 90, 22 80 Z"
                fill="#6fb314"
                stroke="#ecfccb"
                strokeWidth="1.6"
              />
              <circle cx="74" cy="94" r="18" fill="#090d16" stroke="#bef264" strokeWidth="2.4" />
              <circle cx="74" cy="94" r="8" fill="#1e293b" />
              <circle cx="212" cy="94" r="18" fill="#090d16" stroke="#bef264" strokeWidth="2.4" />
              <circle cx="212" cy="94" r="8" fill="#1e293b" />
            </svg>
          ) : vehicleId === 'bentley_bentayga_v8' ? (
            <svg viewBox="0 0 280 124" className="w-56 h-28 opacity-85" aria-hidden="true">
              <ellipse cx="140" cy="108" rx="110" ry="8" fill="#c084fc" opacity="0.24" />
              <path
                d="M78 52 L110 25 L218 25 L244 52 Z"
                fill="#13162a"
                stroke="#c084fc"
                strokeWidth="2"
              />
              <path
                d="M20 79 C22 56, 50 49, 86 49 L238 49 C252 49, 260 61, 260 79 L260 94 C260 98, 250 100, 236 100 L34 100 C22 100, 18 92, 20 79 Z"
                fill="#1f1638"
                stroke="#c084fc"
                strokeWidth="2"
              />
              <circle cx="72" cy="94" r="19" fill="#07070d" stroke="#c084fc" strokeWidth="2.4" />
              <circle cx="72" cy="94" r="8" fill="#312e81" />
              <circle cx="212" cy="94" r="19" fill="#07070d" stroke="#c084fc" strokeWidth="2.4" />
              <circle cx="212" cy="94" r="8" fill="#312e81" />
            </svg>
          ) : (
            <div className="flex flex-col items-center justify-center gap-1.5 opacity-85">
              <div className="w-12 h-12 rounded-2xl border border-amber-300/50 bg-amber-400/15 flex items-center justify-center">
                <span className="font-display font-bold text-xs text-amber-200">3D</span>
              </div>
            </div>
          )}
          <span className="ios-glass-pill absolute bottom-2.5 left-2.5 px-2.5 py-0.5 text-[10px] font-mono-num text-cyan-100">
            {glbError ? '3D model mavjud emas' : '3D GLB yuklanmoqda...'}
          </span>
        </div>
      )}
    </div>
  );
};
