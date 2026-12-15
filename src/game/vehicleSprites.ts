import { VEHICLE_CLASSES } from './constants';
import type { VehicleId } from './types';

export interface ProcessedVehicleSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  aspectRatio: number; // width / height (top-down facing -Y)
}

interface SpriteEntry {
  loading: boolean;
  sprite: ProcessedVehicleSprite | null;
}

const spriteCache: Partial<Record<VehicleId, SpriteEntry>> = {};

function buildCutoutFromImage(
  img: HTMLImageElement,
  vehicleId: VehicleId
): ProcessedVehicleSprite | null {
  if (typeof document === 'undefined') return null;
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (srcW < 16 || srcH < 16) return null;

  const maxDim = 420;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(32, Math.round(srcW * scale));
  const h = Math.max(32, Math.round(srcH * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) return null;

  wCtx.drawImage(img, 0, 0, w, h);
  const imgData = wCtx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  const luma = new Float32Array(total);
  const chroma = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
    const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
    chroma[i] = mx - mn;
  }

  // Compute local edge magnitude so BFS halts cleanly at crisp car perimeter contours
  const grad = new Uint8Array(total);
  for (let y = 1; y < h - 1; y++) {
    const rowOff = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = rowOff + x;
      const gx = Math.abs(luma[idx + 1] - luma[idx - 1]);
      const gy = Math.abs(luma[idx + w] - luma[idx - w]);
      const g = gx + gy;
      grad[idx] = g > 255 ? 255 : g;
    }
  }

  const isSilver = vehicleId === 'kumush_hypercar';
  const bgMask = new Uint8Array(total); // 1 = background
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const isCandidateBg = (idx: number): boolean => {
    const lum = luma[idx];
    const chr = chroma[idx];
    if (isSilver) {
      return chr <= 13 && lum >= 100 && lum <= 228;
    }
    return chr <= 18 && lum >= 26 && lum <= 98;
  };

  const pushBorder = (idx: number) => {
    if (bgMask[idx] || !isCandidateBg(idx)) return;
    bgMask[idx] = 1;
    queue[qTail++] = idx;
  };

  for (let x = 0; x < w; x++) {
    pushBorder(x);
    pushBorder((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    pushBorder(y * w);
    pushBorder(y * w + (w - 1));
  }

  const maxStepDiff = isSilver ? 5.5 : 8.5;
  const maxGradBarrier = isSilver ? 13 : 22;

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    const curLum = luma[cur];

    const checkNeighbor = (nx: number, ny: number) => {
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) return;
      const nIdx = ny * w + nx;
      if (bgMask[nIdx]) return;
      if (!isCandidateBg(nIdx)) return;
      if (grad[nIdx] > maxGradBarrier) return;
      if (Math.abs(luma[nIdx] - curLum) > maxStepDiff) return;
      bgMask[nIdx] = 1;
      queue[qTail++] = nIdx;
    };

    checkNeighbor(cx - 1, cy);
    checkNeighbor(cx + 1, cy);
    checkNeighbor(cx, cy - 1);
    checkNeighbor(cx, cy + 1);
  }

  // Apply transparency and 1px edge feathering, plus tight bounding box scan
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (bgMask[idx]) {
        data[p + 3] = 0;
        continue;
      }

      // Soften 1px silhouette seam against removed studio background
      let bgNeighbors = 0;
      if (x > 0 && bgMask[idx - 1]) bgNeighbors++;
      if (x < w - 1 && bgMask[idx + 1]) bgNeighbors++;
      if (y > 0 && bgMask[idx - w]) bgNeighbors++;
      if (y < h - 1 && bgMask[idx + w]) bgNeighbors++;

      data[p + 3] = bgNeighbors >= 2 ? 150 : bgNeighbors === 1 ? 210 : 255;

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX <= minX + 12 || maxY <= minY + 12) {
    return null;
  }

  wCtx.putImageData(imgData, 0, 0);

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  outCtx.drawImage(workCanvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

  return {
    canvas: outCanvas,
    width: cropW,
    height: cropH,
    aspectRatio: cropW / cropH,
  };
}

export function preloadVehicleSprites(): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  (['kumush_hypercar', 'qizil_v12_hypercar'] as VehicleId[]).forEach((vid) => {
    getProcessedVehicleSprite(vid);
  });
}

export function getProcessedVehicleSprite(vehicleId: VehicleId): ProcessedVehicleSprite | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  const existing = spriteCache[vehicleId];
  if (existing) return existing.sprite;

  const def = VEHICLE_CLASSES[vehicleId];
  if (!def || !def.topDownImage) return null;

  const entry: SpriteEntry = { loading: true, sprite: null };
  spriteCache[vehicleId] = entry;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    entry.sprite = buildCutoutFromImage(img, vehicleId);
    entry.loading = false;
  };
  img.onerror = () => {
    entry.loading = false;
  };
  img.src = def.topDownImage;
  return null;
}
