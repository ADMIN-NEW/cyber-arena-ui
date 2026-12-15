import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ALL_VEHICLE_LIST, VEHICLE_CLASSES } from './constants';
import { clampFrameDeltaTime } from './rules';
import type { VehicleId } from './types';

export type GlbRenderView = '2d' | '3d' | 'showcase_2d' | 'showcase_3d';

interface WheelGroupBinding {
  kind: 'group';
  isFront: boolean;
  isLeft: boolean;
  steerPivot: THREE.Group;
  spinPivot: THREE.Group;
}

interface WheelBoneBinding {
  kind: 'bone';
  isFront: boolean;
  isLeft: boolean;
  spinBone: THREE.Object3D;
  spinBaseQuat: THREE.Quaternion;
  spinAxisLocal: THREE.Vector3;
  steerBone: THREE.Object3D | null;
  steerBaseQuat: THREE.Quaternion | null;
  steerAxisLocal: THREE.Vector3 | null;
  accentSteerPivot: THREE.Group | null;
  accentSpinPivot: THREE.Group | null;
}

type WheelRigBinding = WheelGroupBinding | WheelBoneBinding;

interface KorpusVisualRig {
  tier1: THREE.Group;
  tier2: THREE.Group;
  tier3: THREE.Group;
  tier4: THREE.Group;
  exhaustFlames: THREE.Group;
  flameCones: THREE.Mesh[];
  turretPivot: THREE.Group;
  barrelsGroup: THREE.Group;
  wheelBindings: WheelRigBinding[];
  driftGlowMats: THREE.MeshStandardMaterial[];
  emissiveNeonMats: THREE.MeshStandardMaterial[];
  bodyMaterials: Array<{
    mat: THREE.MeshStandardMaterial;
    origEmissive: THREE.Color;
    origEmissiveIntensity: number;
  }>;
  modelRoot: THREE.Group;
}

// Reusable scratch math objects (zero per-frame GC allocations)
const _wheelSpinQuat = new THREE.Quaternion();
const _wheelSteerQuat = new THREE.Quaternion();
const _wheelBox = new THREE.Box3();
const _wheelCenter = new THREE.Vector3();
const _wheelSize = new THREE.Vector3();
const _wheelParentInv = new THREE.Matrix4();
const _wheelWorldPos = new THREE.Vector3();

interface LoadedVehicleAsset {
  template: THREE.Group;
  rigTemplate: {
    roofMountY: number;
    exhaustX: number;
    exhaustY: number;
    exhaustHalfZ: number;
    halfWidthZ: number;
  };
  ready: boolean;
  loading: boolean;
  error: string | null;
}

const isSoftwareWebGlDetected: boolean = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

const TARGET_CAR_LENGTH = 4.65;
const GLB_SPRITE_SIZE = 288;
const MAX_CACHE_ENTRIES = isSoftwareWebGlDetected ? 72 : 320;

const assetStore: Record<VehicleId, LoadedVehicleAsset> = {
  kumush_hypercar: {
    template: new THREE.Group(),
    rigTemplate: {
      roofMountY: 1.02,
      exhaustX: -2.28,
      exhaustY: 0.42,
      exhaustHalfZ: 0.14,
      halfWidthZ: 1.05,
    },
    ready: false,
    loading: false,
    error: null,
  },
  qizil_v12_hypercar: {
    template: new THREE.Group(),
    rigTemplate: {
      roofMountY: 1.04,
      exhaustX: -2.28,
      exhaustY: 0.46,
      exhaustHalfZ: 0.16,
      halfWidthZ: 1.1,
    },
    ready: false,
    loading: false,
    error: null,
  },
  bentley_gt_speed: {
    template: new THREE.Group(),
    rigTemplate: {
      roofMountY: 1.18,
      exhaustX: -2.26,
      exhaustY: 0.36,
      exhaustHalfZ: 0.44,
      halfWidthZ: 1.04,
    },
    ready: false,
    loading: false,
    error: null,
  },
  bentley_bentayga_v8: {
    template: new THREE.Group(),
    rigTemplate: {
      roofMountY: 1.54,
      exhaustX: -2.26,
      exhaustY: 0.38,
      exhaustHalfZ: 0.46,
      halfWidthZ: 1.02,
    },
    ready: false,
    loading: false,
    error: null,
  },
};

function getVehicleVisualTheme(vehicleId: VehicleId): {
  primaryNeon: number;
  maxNeon: number;
  armorAccentHex: number;
  rimColor: number;
  coneRadius: number;
  exhaustHalfZ: number;
  exhaustOutlets: Array<[number, number, number]>;
} {
  if (vehicleId === 'kumush_hypercar') {
    return {
      primaryNeon: 0x38bdf8,
      maxNeon: 0x00f5ff,
      armorAccentHex: 0xdbeafe,
      rimColor: 0x38bdf8,
      coneRadius: 0.048,
      exhaustHalfZ: 0.11,
      exhaustOutlets: [
        [-2.24, 0.56, -0.055],
        [-2.24, 0.56, 0.055],
        [-2.24, 0.47, -0.055],
        [-2.24, 0.47, 0.055],
      ],
    };
  }
  if (vehicleId === 'bentley_gt_speed') {
    return {
      primaryNeon: 0x84cc16,
      maxNeon: 0xf5b800,
      armorAccentHex: 0x4d7c0f,
      rimColor: 0x84cc16,
      coneRadius: 0.058,
      exhaustHalfZ: 0.56,
      exhaustOutlets: [
        [-2.28, 0.32, -0.56],
        [-2.28, 0.32, 0.56],
      ],
    };
  }
  if (vehicleId === 'bentley_bentayga_v8') {
    return {
      primaryNeon: 0xa855f7,
      maxNeon: 0x00f0ff,
      armorAccentHex: 0x6b21a8,
      rimColor: 0xa855f7,
      coneRadius: 0.052,
      exhaustHalfZ: 0.46,
      exhaustOutlets: [
        [-2.24, 0.38, -0.5],
        [-2.24, 0.38, -0.34],
        [-2.24, 0.38, 0.34],
        [-2.24, 0.38, 0.5],
      ],
    };
  }
  return {
    primaryNeon: 0xff2a55,
    maxNeon: 0xffe600,
    armorAccentHex: 0x991b1b,
    rimColor: 0xff2a55,
    coneRadius: 0.062,
    exhaustHalfZ: 0.14,
    exhaustOutlets: [
      [-2.22, 0.52, -0.095],
      [-2.22, 0.56, 0],
      [-2.22, 0.52, 0.095],
    ],
  };
}

const loader = new GLTFLoader();

function sanitizeLamborghiniAtlas(texture: THREE.Texture): THREE.Texture {
  const img = texture.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img || typeof document === 'undefined') return texture;

  const w = (img as { width?: number }).width || 1024;
  const h = (img as { height?: number }).height || 1024;
  if (w < 8 || h < 8) return texture;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return texture;

  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  // Strip white PUBG decal strips / license plates in the UV atlas and replace with clean matte carbon & crimson trim
  const stripBoxes: Array<[number, number, number, number]> = [
    [0.165, 0.535, 0.22, 0.655],
    [0.355, 0.705, 0.43, 0.86],
    [0.425, 0.785, 0.485, 0.88],
    [0.06, 0.86, 0.145, 0.965],
    [0.705, 0.635, 0.755, 0.71],
  ];

  for (const [x0n, y0n, x1n, y1n] of stripBoxes) {
    const x0 = Math.max(0, Math.floor(x0n * w));
    const y0 = Math.max(0, Math.floor(y0n * h));
    const x1 = Math.min(w - 1, Math.ceil(x1n * w));
    const y1 = Math.min(h - 1, Math.ceil(y1n * h));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = (y * w + x) * 4;
        const r = px[idx];
        const g = px[idx + 1];
        const b = px[idx + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const isLightGrayOrWhite = maxC >= 120 && maxC - minC <= 34;
        if (isLightGrayOrWhite) {
          px[idx] = 22;
          px[idx + 1] = 24;
          px[idx + 2] = 30;
        }
      }
    }
  }

  // Strip bright text/crest logos at (0.715..0.83) so no external game branding shows
  const emblemBoxes: Array<[number, number, number, number]> = [
    [0.77, 0.16, 0.825, 0.22],
    [0.72, 0.34, 0.788, 0.415],
    [0.715, 0.815, 0.765, 0.865],
  ];
  for (const [x0n, y0n, x1n, y1n] of emblemBoxes) {
    const cx = Math.floor(((x0n + x1n) * 0.5) * w);
    const cy = Math.floor(((y0n + y1n) * 0.5) * h);
    const rx = Math.max(4, Math.floor(((x1n - x0n) * 0.5) * w));
    const ry = Math.max(4, Math.floor(((y1n - y0n) * 0.5) * h));
    for (let y = Math.max(0, cy - ry); y <= Math.min(h - 1, cy + ry); y++) {
      for (let x = Math.max(0, cx - rx); x <= Math.min(w - 1, cx + rx); x++) {
        const idx = (y * w + x) * 4;
        const r = px[idx];
        const g = px[idx + 1];
        const b = px[idx + 2];
        // Mask golden/yellow crest text inside badge regions into dark crimson Kiber Arena badge core
        if (r > 130 && g > 100 && b < 140) {
          px[idx] = 175;
          px[idx + 1] = 22;
          px[idx + 2] = 44;
        }
      }
    }
  }

  ctx.putImageData(data, 0, 0);

  const sanitized = new THREE.CanvasTexture(canvas);
  sanitized.colorSpace = THREE.SRGBColorSpace;
  sanitized.flipY = texture.flipY;
  sanitized.wrapS = texture.wrapS;
  sanitized.wrapT = texture.wrapT;
  sanitized.needsUpdate = true;
  return sanitized;
}

function makeCleanPlateTexture(accentHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KIBER ARENA', c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

function normalizeAndSanitizeGlb(vehicleId: VehicleId, rawRoot: THREE.Group): {
  normalizedGroup: THREE.Group;
  rigInfo: LoadedVehicleAsset['rigTemplate'];
} {
  const isSilver = vehicleId === 'kumush_hypercar';
  const isRedLambo = vehicleId === 'qizil_v12_hypercar';
  const isBentley = vehicleId === 'bentley_gt_speed' || vehicleId === 'bentley_bentayga_v8';
  const theme = getVehicleVisualTheme(vehicleId);

  // 1. Hide external decals/PUBG watermark nodes if any exist & upgrade materials
  const hiddenNodes: THREE.Object3D[] = [];
  rawRoot.traverse((obj) => {
    const n = (obj.name || '').toLowerCase();
    if (/pubg|krafton|lightspeed|tencent|levelinfinite|watermark|sticker/.test(n)) {
      hiddenNodes.push(obj);
    }

    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = !isSoftwareWebGlDetected;
    mesh.receiveShadow = !isSoftwareWebGlDetected;
    // Prevent SkinnedMesh (e.g. Bentley GT Speed / Pagani) bind-pose bounds from prematurely frustum-culling parts
    mesh.frustumCulled = false;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = mats.map((origMat) => {
      if (!origMat) return origMat;
      const matName = (origMat.name || '').toLowerCase();

      if (/pubg|watermark/.test(matName)) {
        const hiddenMat = origMat.clone();
        hiddenMat.visible = false;
        return hiddenMat;
      }

      if (origMat instanceof THREE.MeshStandardMaterial || origMat instanceof THREE.MeshPhysicalMaterial) {
        if (isSilver) {
          // Restyle Pagani exterior paint to luminous metallic silver ("KUMUSH JANGCHI HYPERCAR")
          if (matName.includes('paint_material')) {
            return new THREE.MeshPhysicalMaterial({
              name: origMat.name,
              color: new THREE.Color('#dfe7f2'),
              metalness: 0.88,
              roughness: 0.18,
              clearcoat: 1.0,
              clearcoatRoughness: 0.08,
              envMapIntensity: 1.45,
            });
          }
          if (matName.includes('coloured_material')) {
            return new THREE.MeshPhysicalMaterial({
              name: origMat.name,
              color: new THREE.Color('#dbe4f0'),
              metalness: 0.8,
              roughness: 0.24,
              clearcoat: 0.9,
              envMapIntensity: 1.25,
            });
          }
          if (matName.includes('manufacturerplate')) {
            const plateTex = makeCleanPlateTexture('#38bdf8');
            return new THREE.MeshStandardMaterial({
              name: origMat.name,
              map: plateTex,
              color: new THREE.Color('#ffffff'),
              metalness: 0.4,
              roughness: 0.35,
            });
          }
          if (matName.includes('lighta_material')) {
            const m = origMat.clone();
            m.emissive = new THREE.Color('#e0f2fe');
            m.emissiveIntensity = 1.65;
            return m;
          }
          if (matName.includes('red_glass')) {
            const m = origMat.clone();
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.transmission = 0;
            }
            m.color = new THREE.Color('#ff1f4b');
            m.emissive = new THREE.Color('#ff1f4b');
            m.emissiveIntensity = 1.4;
            return m;
          }
          const cloned = origMat.clone();
          if (cloned instanceof THREE.MeshPhysicalMaterial && cloned.transmission > 0) {
            cloned.transmission = 0;
            cloned.transparent = true;
            cloned.opacity = Math.max(0.45, cloned.opacity || 0.52);
          }
          cloned.envMapIntensity = Math.max(cloned.envMapIntensity ?? 1, 1.15);
          return cloned;
        } else if (isRedLambo) {
          // Lamborghini Aventador SVJ ("QIZIL V12 JANGCHI HYPERCAR")
          if (matName.includes('procedural_car_paint')) {
            return new THREE.MeshPhysicalMaterial({
              name: origMat.name,
              color: new THREE.Color('#d90429'),
              metalness: 0.78,
              roughness: 0.18,
              clearcoat: 1.0,
              clearcoatRoughness: 0.07,
              envMapIntensity: 1.4,
            });
          }
          if (matName === 'mat0' && origMat.map) {
            const m = origMat.clone();
            m.map = sanitizeLamborghiniAtlas(origMat.map);
            m.metalness = Math.max(0.35, m.metalness ?? 0.35);
            m.roughness = Math.min(0.68, m.roughness ?? 0.45);
            m.envMapIntensity = 1.2;
            m.needsUpdate = true;
            return m;
          }
          if (matName.includes('mat0.001')) {
            return new THREE.MeshPhysicalMaterial({
              name: origMat.name,
              color: new THREE.Color('#0b1322'),
              metalness: 0.1,
              roughness: 0.1,
              transparent: true,
              opacity: 0.68,
              clearcoat: 1.0,
              envMapIntensity: 1.5,
            });
          }
          const cloned = origMat.clone();
          cloned.envMapIntensity = 1.2;
          return cloned;
        } else if (isBentley) {
          if (vehicleId === 'bentley_gt_speed' && matName === 'paint') {
            return new THREE.MeshPhysicalMaterial({
              name: origMat.name,
              color: new THREE.Color('#6fb314'),
              metalness: 0.76,
              roughness: 0.18,
              clearcoat: 1.0,
              clearcoatRoughness: 0.08,
              envMapIntensity: 1.45,
            });
          }
          if (matName.includes('manufacturerplate') || matName === 'manuf') {
            const plateTex = makeCleanPlateTexture(
              vehicleId === 'bentley_gt_speed' ? '#84cc16' : '#c084fc'
            );
            return new THREE.MeshStandardMaterial({
              name: origMat.name,
              map: plateTex,
              color: new THREE.Color('#ffffff'),
              metalness: 0.4,
              roughness: 0.35,
            });
          }
          if (matName.includes('glassred') || matName.includes('red_glass') || matName.includes('taillight')) {
            return new THREE.MeshPhysicalMaterial({
              name: origMat.name,
              color: new THREE.Color('#ff1f4b'),
              emissive: new THREE.Color('#ff1f4b'),
              emissiveIntensity: 1.45,
              roughness: 0.12,
              metalness: 0.1,
              clearcoat: 1.0,
              transparent: true,
              opacity: 0.86,
              envMapIntensity: 1.3,
            });
          }
          if (matName.includes('glassmtl') || matName.includes('window')) {
            return new THREE.MeshPhysicalMaterial({
              name: origMat.name,
              color: new THREE.Color('#0b1628'),
              roughness: 0.08,
              metalness: 0.18,
              clearcoat: 1.0,
              transparent: true,
              opacity: 0.56,
              envMapIntensity: 1.45,
            });
          }
          const cloned = origMat.clone();
          if (cloned instanceof THREE.MeshPhysicalMaterial && cloned.transmission > 0) {
            cloned.transmission = 0;
            cloned.transparent = true;
            cloned.opacity = Math.max(0.48, cloned.opacity || 0.56);
          }
          cloned.envMapIntensity = Math.max(cloned.envMapIntensity ?? 1, 1.28);
          if (matName.includes('lighta') || matName.includes('headlight') || matName.includes('lamp')) {
            cloned.emissive = new THREE.Color('#e0f2fe');
            cloned.emissiveIntensity = 1.35;
          }
          return cloned;
        }
      }
      return origMat;
    });

    if (mesh.geometry) {
      mesh.geometry.userData.__sharedGlbTemplate = true;
    }
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
  });

  for (const h of hiddenNodes) {
    h.visible = false;
  }

  // 2. Compute raw bounds and align nose strictly along +X, bottom on Y = 0
  rawRoot.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(rawRoot);
  const rawSize = rawBox.getSize(new THREE.Vector3());

  const holder = new THREE.Group();
  holder.add(rawRoot);

  // Align longest horizontal dimension onto X, nose facing +X
  if (rawSize.z > rawSize.x) {
    // Pagani raw nose is +Z -> rotating +PI/2 around Y puts +Z on +X
    rawRoot.rotation.y = Math.PI / 2;
  } else {
    // Lamborghini Aventador SVJ length is already along X.
    // Check which side has the higher/blunter rear spoiler mass: inspect center vs midpoint.
    rawRoot.rotation.y = 0;
  }
  holder.updateMatrixWorld(true);

  const alignedBox = new THREE.Box3().setFromObject(holder);
  const alignedSize = alignedBox.getSize(new THREE.Vector3());
  const alignedCenter = alignedBox.getCenter(new THREE.Vector3());
  const scaleFactor = TARGET_CAR_LENGTH / Math.max(0.01, alignedSize.x);

  const normalizedGroup = new THREE.Group();
  rawRoot.position.set(
    -alignedCenter.x,
    -alignedBox.min.y,
    -alignedCenter.z
  );
  // Wrap holder inside scaleWrapper so uniform scale acts around grounded origin (0,0,0)
  const scaleWrap = new THREE.Group();
  rawRoot.position.set(0, 0, 0);
  holder.position.set(-alignedCenter.x, -alignedBox.min.y, -alignedCenter.z);
  // Wait: rotating rawRoot inside holder moved bounds; shift holder directly!
  scaleWrap.add(holder);
  scaleWrap.scale.setScalar(scaleFactor);
  normalizedGroup.add(scaleWrap);
  normalizedGroup.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(normalizedGroup);
  const finalSize = finalBox.getSize(new THREE.Vector3());

  // Measure actual dorsal roof Y around x = -0.56 (supports SkinnedMesh bones) so turret sits flush on roof
  let measuredRoofY = 0;
  const roofSampleV = new THREE.Vector3();
  normalizedGroup.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.geometry?.attributes?.position) return;
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton) {
      skinned.skeleton.update();
    }
    const pos = m.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 120));
    for (let i = 0; i < pos.count; i += step) {
      roofSampleV.fromBufferAttribute(pos, i);
      if (skinned.isSkinnedMesh && typeof skinned.applyBoneTransform === 'function') {
        skinned.applyBoneTransform(i, roofSampleV);
      }
      roofSampleV.applyMatrix4(m.matrixWorld);
      if (
        roofSampleV.x >= -0.95 &&
        roofSampleV.x <= -0.15 &&
        Math.abs(roofSampleV.z) <= 0.35 &&
        roofSampleV.y > measuredRoofY
      ) {
        measuredRoofY = roofSampleV.y;
      }
    }
  });

  const resolvedRoofY = Math.max(
    0.85,
    measuredRoofY > 0.5 ? measuredRoofY + 0.02 : finalSize.y * (isBentley ? 0.96 : 0.92)
  );

  return {
    normalizedGroup,
    rigInfo: {
      roofMountY: resolvedRoofY,
      exhaustX: finalBox.min.x + 0.04,
      exhaustY: Math.max(0.32, finalSize.y * 0.36),
      exhaustHalfZ: theme.exhaustHalfZ,
      halfWidthZ: Math.max(0.85, finalSize.z * 0.5),
    },
  };
}

function buildCombatInstance(vehicleId: VehicleId, asset: LoadedVehicleAsset): KorpusVisualRig {
  const theme = getVehicleVisualTheme(vehicleId);
  const primaryNeon = theme.primaryNeon;
  const maxNeon = theme.maxNeon;
  const armorDarkHex = 0x161c29;
  const armorAccentHex = theme.armorAccentHex;

  const modelRoot = new THREE.Group();
  // Use SkeletonUtils.clone so SkinnedMesh models (Bentley GT Speed & Pagani) rebind skeletons to cloned bones
  const carClone = SkeletonUtils.clone(asset.template) as THREE.Group;

  // Clone materials cleanly per-instance so hitFlash never leaks across renders
  const bodyMaterials: KorpusVisualRig['bodyMaterials'] = [];
  carClone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => m.clone());
      for (const m of mesh.material) {
        if (m instanceof THREE.MeshStandardMaterial) {
          bodyMaterials.push({
            mat: m,
            origEmissive: m.emissive.clone(),
            origEmissiveIntensity: m.emissiveIntensity ?? 1,
          });
        }
      }
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
      if (mesh.material instanceof THREE.MeshStandardMaterial) {
        bodyMaterials.push({
          mat: mesh.material,
          origEmissive: mesh.material.emissive.clone(),
          origEmissiveIntensity: mesh.material.emissiveIntensity ?? 1,
        });
      }
    }
  });
  modelRoot.add(carClone);

  const armorMat = new THREE.MeshStandardMaterial({
    color: armorDarkHex,
    metalness: 0.82,
    roughness: 0.28,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: armorAccentHex,
    metalness: 0.72,
    roughness: 0.26,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: primaryNeon,
    emissive: primaryNeon,
    emissiveIntensity: 1.5,
    metalness: 0.4,
    roughness: 0.2,
  });
  const maxNeonMat = new THREE.MeshStandardMaterial({
    color: maxNeon,
    emissive: maxNeon,
    emissiveIntensity: 2.1,
    metalness: 0.35,
    roughness: 0.15,
  });
  const emissiveNeonMats = [neonMat, maxNeonMat];

  const hw = asset.rigTemplate.halfWidthZ;
  const maxY = asset.rigTemplate.roofMountY;

  // --- KORPUS LVL 1 (Flush lower ballistic splitter & inter-wheel chassis sill rails) ---
  const tier1 = new THREE.Group();
  const frontGuard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, hw * 1.24), armorMat);
  frontGuard.position.set(2.06, 0.12, 0);
  tier1.add(frontGuard);

  for (const side of [-1, 1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.055), armorMat);
    sill.position.set(0.0, 0.14, side * (hw * 0.93));
    tier1.add(sill);
  }
  modelRoot.add(tier1);

  // --- KORPUS LVL 2 (Reactive cyber-Korpus side-skirt armor blades with glowing edge strip) ---
  const tier2 = new THREE.Group();
  for (const side of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.068, 0.075), armorMat);
    blade.position.set(-0.02, 0.2, side * (hw * 0.96));
    tier2.add(blade);

    const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.028, 0.04), neonMat);
    neonStrip.position.set(-0.02, 0.21, side * (hw * 1.0));
    tier2.add(neonStrip);

    // Sleek recessed lower front cheek canard winglet
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.026, 0.07), armorMat);
    canard.position.set(1.76, 0.19, side * (hw * 0.88));
    canard.rotation.y = side * 0.22;
    tier2.add(canard);
  }
  modelRoot.add(tier2);

  // --- KORPUS LVL 3 (Low-profile ballistic haunch cowls & armored dorsal spine ribs) ---
  const tier3 = new THREE.Group();
  for (const side of [-1, 1]) {
    const haunchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.14), plateMat);
    haunchPlate.position.set(-0.98, 0.68, side * (hw * 0.64));
    haunchPlate.rotation.z = 0.06;
    tier3.add(haunchPlate);

    const haunchTrim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.028, 0.04), neonMat);
    haunchTrim.position.set(-0.98, 0.71, side * (hw * 0.71));
    haunchTrim.rotation.z = 0.06;
    tier3.add(haunchTrim);

    const intakeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.06), armorMat);
    intakeBlade.position.set(-0.46, 0.78, side * (hw * 0.56));
    intakeBlade.rotation.y = side * -0.18;
    tier3.add(intakeBlade);
  }
  modelRoot.add(tier3);

  // --- KORPUS LVL 4 (Cyber-Korpus Exo-Edge + Glowing Aero Lip) ---
  const tier4 = new THREE.Group();
  for (const side of [-1, 1]) {
    const exoTrim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.036, 0.045), maxNeonMat);
    exoTrim.position.set(-0.02, 0.26, side * (hw * 1.03));
    tier4.add(exoTrim);
  }
  const frontLipGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, hw * 1.25), maxNeonMat);
  frontLipGlow.position.set(2.26, 0.17, 0);
  tier4.add(frontLipGlow);
  modelRoot.add(tier4);

  // --- LVL 4 EXHAUST AFTERBURNER MACH CONES (aligned to real exhaust outlets) ---
  const exhaustFlames = new THREE.Group();
  const flameCones: THREE.Mesh[] = [];
  const exhaustOutlets = theme.exhaustOutlets;
  const flameMat = new THREE.MeshBasicMaterial({
    color: maxNeon,
    transparent: true,
    opacity: 0.92,
  });
  for (const [ex, ey, ez] of exhaustOutlets) {
    const coneGeom = new THREE.ConeGeometry(theme.coneRadius, 0.72, 12);
    coneGeom.rotateZ(Math.PI / 2); // Tip points toward -X behind exhaust
    const cone = new THREE.Mesh(coneGeom, flameMat);
    cone.position.set(ex - 0.32, ey, ez);
    exhaustFlames.add(cone);
    flameCones.push(cone);
  }
  modelRoot.add(exhaustFlames);

  // --- INTEGRATED JANGCHI DORSAL COMBAT TURRET (seated flush atop roof/engine spine) ---
  const spineMountPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, 0.62), armorMat);
  spineMountPedestal.position.set(-0.56, maxY - 0.05, 0);
  modelRoot.add(spineMountPedestal);

  const turretPivot = new THREE.Group();
  turretPivot.position.set(-0.56, maxY + 0.02, 0);

  const ringMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, 0.08, 8), armorMat);
  ringMesh.position.y = 0.03;
  turretPivot.add(ringMesh);

  const turretCore = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.14, 6), plateMat);
  turretCore.position.y = 0.12;
  turretPivot.add(turretCore);

  const opticCore = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), maxNeonMat);
  opticCore.position.set(0.02, 0.2, 0);
  turretPivot.add(opticCore);

  const barrelsGroup = new THREE.Group();
  barrelsGroup.position.y = 0.13;
  for (const bz of [-0.095, 0.095]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.08, 10), armorMat);
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(0.56, 0, bz);
    barrelsGroup.add(barrel);

    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.15, 10), neonMat);
    muzzle.rotation.z = -Math.PI / 2;
    muzzle.position.set(1.08, 0, bz);
    barrelsGroup.add(muzzle);
  }
  turretPivot.add(barrelsGroup);
  modelRoot.add(turretPivot);

  // --- REAL-TIME 3D SPINNING WHEELS ("BALONLAR") & FRONT STEERING RIG ---
  const wheelBindings: WheelRigBinding[] = [];
  const driftGlowMats: THREE.MeshStandardMaterial[] = [];

  const wheelSpokeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.2,
  });
  const wheelTireMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f19,
    metalness: 0.15,
    roughness: 0.85,
  });
  const wheelTreadMarkMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.35,
    roughness: 0.65,
  });
  const wheelRimGlowMat = new THREE.MeshStandardMaterial({
    color: primaryNeon,
    emissive: primaryNeon,
    emissiveIntensity: 0.95,
    metalness: 0.5,
    roughness: 0.22,
  });
  driftGlowMats.push(wheelRimGlowMat);

  const buildWheelSpokeAccent = (
    radius: number,
    tireWidth: number,
    outerSignZ: number,
    fullAssembly: boolean
  ): THREE.Group => {
    const g = new THREE.Group();
    const faceZ = outerSignZ * (tireWidth * 0.5 + 0.006);

    if (fullAssembly) {
      // Full procedural cyber-wheel assembly for merged-mesh hulls (e.g. Lamborghini Aventador SVJ)
      const tireGeom = new THREE.CylinderGeometry(radius, radius, tireWidth, 20);
      tireGeom.rotateX(Math.PI / 2);
      const tireMesh = new THREE.Mesh(tireGeom, wheelTireMat);
      g.add(tireMesh);

      // Raised tread blocks around outer circumference so rolling motion is crisp from top-down & 3D
      for (let t = 0; t < 8; t++) {
        const a = (t / 8) * Math.PI * 2;
        const lug = new THREE.Mesh(
          new THREE.BoxGeometry(radius * 0.24, 0.025, tireWidth * 0.88),
          wheelTreadMarkMat
        );
        lug.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
        lug.rotation.z = a + Math.PI / 2;
        g.add(lug);
      }

      const rimDiskGeom = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, 0.028, 16);
      rimDiskGeom.rotateX(Math.PI / 2);
      const rimDisk = new THREE.Mesh(rimDiskGeom, armorMat);
      rimDisk.position.z = faceZ - outerSignZ * 0.014;
      g.add(rimDisk);

      // 5 high-contrast rotating spokes for procedural wheels
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(radius * 0.58, Math.max(0.036, radius * 0.13), 0.024),
          s === 0 ? wheelRimGlowMat : wheelSpokeMat
        );
        spoke.position.set(
          Math.cos(a) * radius * 0.32,
          Math.sin(a) * radius * 0.32,
          faceZ
        );
        spoke.rotation.z = a;
        g.add(spoke);
      }
    }

    // Sleek opposing neon rim-edge markers (keeps real Bentley/Pagani alloy spokes 100% unobstructed while making spin unmistakable)
    for (const baseAng of [0, Math.PI]) {
      const arcTick = new THREE.Mesh(
        new THREE.BoxGeometry(radius * 0.34, Math.max(0.024, radius * 0.085), 0.016),
        wheelRimGlowMat
      );
      arcTick.position.set(
        Math.cos(baseAng) * radius * 0.78,
        Math.sin(baseAng) * radius * 0.78,
        faceZ + outerSignZ * 0.002
      );
      arcTick.rotation.z = baseAng + Math.PI / 2;
      g.add(arcTick);
    }

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.13, radius * 0.13, 0.02, 10),
      wheelRimGlowMat
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.z = faceZ + outerSignZ * 0.002;
    g.add(hub);

    return g;
  };

  modelRoot.updateMatrixWorld(true);

  // 1) Group-based 3D wheels (Pagani Huayra & Bentley Bentayga V8: "3DWheel Front L/R", "3DWheel Rear L/R")
  const groupWheels: Array<{ node: THREE.Object3D; isFront: boolean; isLeft: boolean }> = [];
  // 2) Skinned bone-based 3D wheels (Bentley Continental GT Speed: "Wheel Front L_39", etc.)
  const boneWheels: Array<{ bone: THREE.Object3D; isFront: boolean; isLeft: boolean }> = [];

  carClone.traverse((obj) => {
    const rawName = obj.name || '';
    if (/steering/i.test(rawName)) return;
    const grpMatch = /^3dwheel[\s_-]*(front|rear)[\s_-]*(l|r)$/i.exec(rawName.trim());
    if (grpMatch) {
      groupWheels.push({
        node: obj,
        isFront: grpMatch[1].toLowerCase() === 'front',
        isLeft: grpMatch[2].toLowerCase() === 'l',
      });
      return;
    }
    const boneMatch = /^wheel[\s_-]*(front|rear)[\s_-]*(l|r)(?:_\d+)?$/i.exec(rawName.trim());
    if (boneMatch && (obj as THREE.Bone).isBone) {
      boneWheels.push({
        bone: obj,
        isFront: boneMatch[1].toLowerCase() === 'front',
        isLeft: boneMatch[2].toLowerCase() === 'l',
      });
    }
  });

  if (groupWheels.length >= 4) {
    for (const gw of groupWheels) {
      gw.node.updateMatrixWorld(true);
      _wheelBox.setFromObject(gw.node);
      if (_wheelBox.isEmpty()) continue;
      _wheelBox.getCenter(_wheelCenter);
      _wheelBox.getSize(_wheelSize);

      const steerPivot = new THREE.Group();
      steerPivot.position.copy(_wheelCenter);
      const spinPivot = new THREE.Group();
      steerPivot.add(spinPivot);
      modelRoot.add(steerPivot);
      steerPivot.updateMatrixWorld(true);
      spinPivot.attach(gw.node);

      const radius = Math.max(0.26, Math.min(0.46, _wheelSize.y * 0.46));
      const tireWidth = Math.max(0.22, Math.min(0.42, _wheelSize.z * 0.92));
      const outerSignZ = _wheelCenter.z >= 0 ? 1 : -1;
      spinPivot.add(buildWheelSpokeAccent(radius, tireWidth, outerSignZ, false));

      wheelBindings.push({
        kind: 'group',
        isFront: gw.isFront,
        isLeft: gw.isLeft,
        steerPivot,
        spinPivot,
      });
    }
  } else if (boneWheels.length >= 4) {
    for (const bw of boneWheels) {
      const parent = bw.bone.parent;
      if (!parent) continue;
      parent.updateMatrixWorld(true);
      _wheelParentInv.copy(parent.matrixWorld).invert();
      const spinAxisLocal = new THREE.Vector3(0, 0, 1)
        .transformDirection(_wheelParentInv)
        .normalize();

      let steerBone: THREE.Object3D | null = null;
      let steerBaseQuat: THREE.Quaternion | null = null;
      let steerAxisLocal: THREE.Vector3 | null = null;
      if (bw.isFront && /calliper|caliper/i.test(parent.name || '') && parent.parent) {
        parent.parent.updateMatrixWorld(true);
        _wheelParentInv.copy(parent.parent.matrixWorld).invert();
        steerBone = parent;
        steerBaseQuat = parent.quaternion.clone();
        steerAxisLocal = new THREE.Vector3(0, 1, 0)
          .transformDirection(_wheelParentInv)
          .normalize();
      }

      // Synced subtle outer cyber spoke ring positioned at exact bone hub in normalized car space
      bw.bone.getWorldPosition(_wheelWorldPos);
      const accentSteerPivot = new THREE.Group();
      accentSteerPivot.position.copy(_wheelWorldPos);
      const accentSpinPivot = new THREE.Group();
      accentSteerPivot.add(accentSpinPivot);
      const outerSignZ = _wheelWorldPos.z >= 0 ? 1 : -1;
      accentSpinPivot.add(buildWheelSpokeAccent(0.35, 0.28, outerSignZ, false));
      modelRoot.add(accentSteerPivot);

      wheelBindings.push({
        kind: 'bone',
        isFront: bw.isFront,
        isLeft: bw.isLeft,
        spinBone: bw.bone,
        spinBaseQuat: bw.bone.quaternion.clone(),
        spinAxisLocal,
        steerBone,
        steerBaseQuat,
        steerAxisLocal,
        accentSteerPivot,
        accentSpinPivot,
      });
    }
  } else {
    // Baked single-mesh body (e.g. Lamborghini Aventador SVJ): mount 4 precision 3D spinning wheels flush in wheel wells
    const wheelCoords: Array<{ x: number; y: number; z: number; isFront: boolean; isLeft: boolean; r: number }> = [
      { x: 1.38, y: 0.34, z: -(hw - 0.11), isFront: true, isLeft: true, r: 0.34 },
      { x: 1.38, y: 0.34, z: hw - 0.11, isFront: true, isLeft: false, r: 0.34 },
      { x: -1.36, y: 0.36, z: -(hw - 0.11), isFront: false, isLeft: true, r: 0.36 },
      { x: -1.36, y: 0.36, z: hw - 0.11, isFront: false, isLeft: false, r: 0.36 },
    ];
    for (const wc of wheelCoords) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wc.x, wc.y, wc.z);
      const spinPivot = new THREE.Group();
      const outerSignZ = wc.z >= 0 ? 1 : -1;
      spinPivot.add(buildWheelSpokeAccent(wc.r, 0.26, outerSignZ, true));
      steerPivot.add(spinPivot);
      modelRoot.add(steerPivot);
      wheelBindings.push({
        kind: 'group',
        isFront: wc.isFront,
        isLeft: wc.isLeft,
        steerPivot,
        spinPivot,
      });
    }
  }

  return {
    tier1,
    tier2,
    tier3,
    tier4,
    exhaustFlames,
    flameCones,
    turretPivot,
    barrelsGroup,
    wheelBindings,
    driftGlowMats,
    emissiveNeonMats,
    bodyMaterials,
    modelRoot,
  };
}

function disposeCombatRig(rig: KorpusVisualRig): void {
  const seenMats = new Set<THREE.Material>();
  const seenGeoms = new Set<THREE.BufferGeometry>();
  rig.modelRoot.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.__sharedGlbTemplate && !seenGeoms.has(mesh.geometry)) {
      seenGeoms.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m && !seenMats.has(m)) {
        seenMats.add(m);
        m.dispose();
      }
    }
  });
}

export function loadVehicleGlbRig(
  vehicleId: VehicleId,
  isCancelled?: () => boolean
): Promise<KorpusVisualRig | null> {
  return new Promise((resolve) => {
    if (isCancelled?.()) {
      resolve(null);
      return;
    }
    const existing = assetStore[vehicleId];
    if (existing.ready) {
      resolve(buildCombatInstance(vehicleId, existing));
      return;
    }

    preloadVehicleGlbs();

    const deadlineMs = Date.now() + 30000;
    const waitLoop = () => {
      if (isCancelled?.()) {
        resolve(null);
        return;
      }
      const st = assetStore[vehicleId];
      if (st.ready) {
        resolve(buildCombatInstance(vehicleId, st));
      } else if ((!st.loading && st.error) || Date.now() > deadlineMs) {
        resolve(null);
      } else {
        setTimeout(waitLoop, 40);
      }
    };
    waitLoop();
  });
}

export function preloadVehicleGlbs(): void {
  if (typeof window === 'undefined') return;
  for (const car of ALL_VEHICLE_LIST) {
    const vehicleId = car.id;
    const st = assetStore[vehicleId];
    if (st.ready || st.loading) continue;
    st.loading = true;
    const url = VEHICLE_CLASSES[vehicleId].modelGlbPath;
    loader.load(
      url,
      (gltf) => {
        const { normalizedGroup, rigInfo } = normalizeAndSanitizeGlb(vehicleId, gltf.scene);
        st.template = normalizedGroup;
        st.rigTemplate = rigInfo;
        st.ready = true;
        st.loading = false;
        st.error = null;
      },
      undefined,
      (err) => {
        st.loading = false;
        st.error = err instanceof Error ? err.message : 'GLB load error';
        console.warn('[vehicleGlb] Failed to load', url, err);
      }
    );
  }
}

export function isVehicleGlbReady(vehicleId: VehicleId): boolean {
  return assetStore[vehicleId].ready;
}

export function applyRigState(
  rig: KorpusVisualRig,
  level: number,
  hullAngle: number,
  aimAngle: number,
  recoil: number,
  hitFlash: boolean,
  timeSec: number,
  localOriginRotation = true,
  wheelSpin = 0,
  wheelSteer = 0,
  driftIntensity = 0
): void {
  const clampedLvl = Math.max(1, Math.min(4, Math.floor(level || 1)));
  rig.tier1.visible = clampedLvl >= 1;
  rig.tier2.visible = clampedLvl >= 2;
  rig.tier3.visible = clampedLvl >= 3;
  rig.tier4.visible = clampedLvl >= 4;
  rig.exhaustFlames.visible = clampedLvl >= 4 && !hitFlash;

  if (clampedLvl >= 4) {
    const pulse = 0.85 + Math.sin(timeSec * 28) * 0.25;
    for (const cone of rig.flameCones) {
      cone.scale.set(pulse, 1, 1);
    }
  }

  if (localOriginRotation) {
    rig.modelRoot.rotation.y = -hullAngle;
    rig.turretPivot.rotation.y = -(aimAngle - hullAngle);
  } else {
    rig.modelRoot.rotation.y = 0;
    rig.turretPivot.rotation.y = -(aimAngle - hullAngle);
  }

  // Real-time 3D wheel spin (forward/reverse) & front-wheel steering
  const safeSteer = Math.max(-0.45, Math.min(0.45, wheelSteer));
  for (let i = 0; i < rig.wheelBindings.length; i++) {
    const wb = rig.wheelBindings[i];
    if (wb.kind === 'group') {
      wb.spinPivot.rotation.z = -wheelSpin;
      wb.steerPivot.rotation.y = wb.isFront ? -safeSteer : 0;
    } else {
      _wheelSpinQuat.setFromAxisAngle(wb.spinAxisLocal, -wheelSpin);
      wb.spinBone.quaternion.copy(_wheelSpinQuat).multiply(wb.spinBaseQuat);
      if (wb.steerBone && wb.steerBaseQuat && wb.steerAxisLocal) {
        _wheelSteerQuat.setFromAxisAngle(wb.steerAxisLocal, -safeSteer);
        wb.steerBone.quaternion.copy(_wheelSteerQuat).multiply(wb.steerBaseQuat);
      }
      if (wb.accentSpinPivot) {
        wb.accentSpinPivot.rotation.z = -wheelSpin;
      }
      if (wb.accentSteerPivot) {
        wb.accentSteerPivot.rotation.y = wb.isFront ? -safeSteer : 0;
      }
    }
  }

  // Subtle rim glow intensification during boost / drift turns
  const rimEmissive = hitFlash ? 2.4 : 0.85 + Math.max(0, Math.min(1, driftIntensity)) * 1.45;
  for (let i = 0; i < rig.driftGlowMats.length; i++) {
    rig.driftGlowMats[i].emissiveIntensity = rimEmissive;
  }

  rig.barrelsGroup.position.x = -Math.min(0.24, Math.max(0, recoil) * 0.025);

  for (const entry of rig.bodyMaterials) {
    if (hitFlash) {
      entry.mat.emissive.setHex(0xffffff);
      entry.mat.emissiveIntensity = 1.65;
    } else {
      entry.mat.emissive.copy(entry.origEmissive);
      entry.mat.emissiveIntensity = entry.origEmissiveIntensity;
    }
  }
}

// ---------- SHARED OFFSCREEN ARENA SPRITE RENDERER ----------
interface CachedSpriteEntry {
  canvas: HTMLCanvasElement;
  ctx2d: CanvasRenderingContext2D | null;
}

interface ArenaOffscreenContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  orthoCamera: THREE.OrthographicCamera;
  rigs: Partial<Record<VehicleId, KorpusVisualRig>>;
  spriteCache: Map<string, CachedSpriteEntry>;
  lastByBaseKey: Map<string, HTMLCanvasElement>;
  canvasPool: CachedSpriteEntry[];
}

let arenaCtx: ArenaOffscreenContext | null = null;
let lastWebGlDrawMs = 0;

function getArenaOffscreenContext(): ArenaOffscreenContext | null {
  if (typeof document === 'undefined') return null;
  if (arenaCtx) return arenaCtx;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = GLB_SPRITE_SIZE;
    canvas.height = GLB_SPRITE_SIZE;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !isSoftwareWebGlDetected,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(GLB_SPRITE_SIZE, GLB_SPRITE_SIZE, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.35);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7ed, 2.35);
    key.position.set(4.5, 9, 4.2);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rim.position.set(-5, 4.5, -4);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(39, 1, 0.2, 40);
    const orthoCamera = new THREE.OrthographicCamera(-3.05, 3.05, 3.05, -3.05, 0.2, 40);

    arenaCtx = {
      renderer,
      scene,
      camera,
      orthoCamera,
      rigs: {},
      spriteCache: new Map(),
      lastByBaseKey: new Map(),
      canvasPool: [],
    };
    return arenaCtx;
  } catch (err) {
    console.warn('[vehicleGlb] WebGL init failed, using vector fallback', err);
    return null;
  }
}

function quantizeAngleStep(rad: number, stepDeg: number): { stepIdx: number; rad: number } {
  const twoPi = Math.PI * 2;
  const norm = ((rad % twoPi) + twoPi) % twoPi;
  const totalSteps = Math.max(1, Math.round(360 / stepDeg));
  const stepRad = twoPi / totalSteps;
  const stepIdx = Math.round(norm / stepRad) % totalSteps;
  return { stepIdx, rad: stepIdx * stepRad };
}

export function getGlbVehicleSpriteCanvas(
  vehicleId: VehicleId,
  view: GlbRenderView,
  level: number,
  hullAngle: number,
  aimAngle: number,
  recoil: number,
  hitFlash: boolean,
  timeSec: number,
  wheelSpin = 0,
  wheelSteer = 0,
  driftIntensity = 0
): HTMLCanvasElement | null {
  const asset = assetStore[vehicleId];
  if (!asset.ready) {
    preloadVehicleGlbs();
    return null;
  }

  const ctx = getArenaOffscreenContext();
  if (!ctx) return null;

  let rig = ctx.rigs[vehicleId];
  if (!rig) {
    rig = buildCombatInstance(vehicleId, asset);
    ctx.rigs[vehicleId] = rig;
    ctx.scene.add(rig.modelRoot);
    if (!isSoftwareWebGlDetected) {
      ctx.renderer.compile(ctx.scene, view === '2d' || view === 'showcase_2d' ? ctx.orthoCamera : ctx.camera);
    }
  }

  for (const car of ALL_VEHICLE_LIST) {
    const r = ctx.rigs[car.id];
    if (r) r.modelRoot.visible = car.id === vehicleId;
  }

  const qStep = isSoftwareWebGlDetected ? 8 : 4;
  const clampedLvl = Math.max(1, Math.min(4, Math.floor(level || 1)));
  const useRelativeTop = view === '2d' || view === 'showcase_2d';
  const qHull = useRelativeTop ? { stepIdx: 0, rad: 0 } : quantizeAngleStep(hullAngle, qStep);
  const qRelAim = quantizeAngleStep(aimAngle - hullAngle, qStep);
  const renderHull = qHull.rad;
  const renderAim = renderHull + qRelAim.rad;
  const qRecoil = recoil > 1.5 ? 1 : 0;
  const flashKey = hitFlash ? 1 : 0;
  const flamePhase = clampedLvl >= 4 ? Math.floor(timeSec * 6) % 2 : 0;

  // Quantize wheel spin into 8 crisp steps per revolution + 3 steering states for smooth 144 FPS LRU caching
  const spinSteps = isSoftwareWebGlDetected ? 4 : 8;
  const twoPi = Math.PI * 2;
  const normSpin = ((wheelSpin % twoPi) + twoPi) % twoPi;
  const qSpinIdx = Math.floor((normSpin / twoPi) * spinSteps) % spinSteps;
  const renderWheelSpin = (qSpinIdx / spinSteps) * twoPi;
  const qSteerBucket = wheelSteer > 0.08 ? 1 : wheelSteer < -0.08 ? -1 : 0;
  const renderWheelSteer = qSteerBucket * 0.34;
  const qDrift = driftIntensity > 0.28 ? 1 : 0;

  const baseKey = `${vehicleId}:${view}:${clampedLvl}`;
  const cacheKey = `${baseKey}:${qHull.stepIdx}:${qRelAim.stepIdx}:${qRecoil}:${flashKey}:${flamePhase}:${qSpinIdx}:${qSteerBucket}:${qDrift}`;
  const cached = ctx.spriteCache.get(cacheKey);
  if (cached) {
    // True LRU promotion so active hypercar headings stay cached at 144 FPS
    ctx.spriteCache.delete(cacheKey);
    ctx.spriteCache.set(cacheKey, cached);
    ctx.lastByBaseKey.set(baseKey, cached.canvas);
    return cached.canvas;
  }

  // Avoid hogging CPU on software WebGL when cache grows fast; reuse closest cached key if within 24ms
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (isSoftwareWebGlDetected && ctx.spriteCache.size >= 4 && nowMs - lastWebGlDrawMs < 24) {
    const altKey = `${baseKey}:${qHull.stepIdx}:${qRelAim.stepIdx}:${qRecoil}:${flashKey}:${flamePhase === 0 ? 1 : 0}:${qSpinIdx}:${qSteerBucket}:${qDrift}`;
    const altHit = ctx.spriteCache.get(altKey);
    if (altHit) return altHit.canvas;
    const lastCanvas = ctx.lastByBaseKey.get(baseKey);
    if (lastCanvas) return lastCanvas;
  }

  applyRigState(
    rig,
    clampedLvl,
    renderHull,
    renderAim,
    qRecoil > 0 ? 4 : 0,
    hitFlash,
    timeSec,
    true,
    renderWheelSpin,
    renderWheelSteer,
    qDrift > 0 ? 0.85 : 0
  );

  let activeCam: THREE.Camera = ctx.camera;
  if (view === '2d' || view === 'showcase_2d') {
    ctx.orthoCamera.position.set(0, 10, 0.001);
    ctx.orthoCamera.up.set(0, 0, -1);
    ctx.orthoCamera.lookAt(0, 0.45, 0);
    ctx.orthoCamera.updateProjectionMatrix();
    activeCam = ctx.orthoCamera;
  } else if (view === 'showcase_3d') {
    ctx.camera.position.set(0, 4.9, 6.2);
    ctx.camera.up.set(0, 1, 0);
    ctx.camera.lookAt(0, 0.42, 0);
    ctx.camera.updateProjectionMatrix();
    activeCam = ctx.camera;
  } else {
    ctx.camera.position.set(0, 5.7, 7.1);
    ctx.camera.up.set(0, 1, 0);
    ctx.camera.lookAt(0, 0.42, 0);
    ctx.camera.updateProjectionMatrix();
    activeCam = ctx.camera;
  }

  ctx.renderer.render(ctx.scene, activeCam);
  lastWebGlDrawMs = nowMs;

  if (ctx.spriteCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ctx.spriteCache.keys().next().value;
    if (oldestKey) {
      const evicted = ctx.spriteCache.get(oldestKey);
      ctx.spriteCache.delete(oldestKey);
      if (evicted) ctx.canvasPool.push(evicted);
    }
  }

  let entry = ctx.canvasPool.pop();
  if (!entry) {
    const snap = document.createElement('canvas');
    snap.width = GLB_SPRITE_SIZE;
    snap.height = GLB_SPRITE_SIZE;
    entry = { canvas: snap, ctx2d: snap.getContext('2d') };
  }
  if (entry.ctx2d) {
    entry.ctx2d.clearRect(0, 0, GLB_SPRITE_SIZE, GLB_SPRITE_SIZE);
    entry.ctx2d.drawImage(ctx.renderer.domElement, 0, 0);
  }

  ctx.spriteCache.set(cacheKey, entry);
  ctx.lastByBaseKey.set(baseKey, entry.canvas);
  return entry.canvas;
}

// ---------- INTERACTIVE SHOP / BONUS PASS 3D VIEWER CONTROLLER ----------
export type ShopCameraPreset = 'front' | 'side' | 'rear' | 'top' | 'hero';

export interface InteractiveGlbController {
  setPreset: (preset: ShopCameraPreset) => void;
  setLevel: (lvl: number) => void;
  dispose: () => void;
}

export function mountShopVehicleGlbViewer(
  container: HTMLElement,
  vehicleId: VehicleId,
  initialLevel: number,
  onReadyChange?: (ready: boolean) => void
): InteractiveGlbController {
  let disposed = false;
  let frameId = 0;
  let currentLevel = Math.max(1, Math.min(4, initialLevel));
  let isDragging = false;
  let autoSpin = true;
  let lastPx = 0;
  let lastPy = 0;
  let targetYaw = 0.65;
  let targetPitch = 0.36;
  let targetDist = 5.4;
  let curYaw = targetYaw;
  let curPitch = targetPitch;
  let curDist = targetDist;

  const width = Math.max(240, container.clientWidth || 360);
  const height = Math.max(136, container.clientHeight || 192);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareWebGlDetected,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(isSoftwareWebGlDetected ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'pan-y';
  renderer.domElement.style.cursor = 'grab';
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x090d16, 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.5);
  keyLight.position.set(5, 8, 5);
  scene.add(keyLight);

  const rimColor = getVehicleVisualTheme(vehicleId).rimColor;
  const rimLight = new THREE.DirectionalLight(rimColor, 1.45);
  rimLight.position.set(-5, 3.5, -5);
  scene.add(rimLight);

  // Sleek cyberpunk showroom turntable ring + soft contact disk under car
  const pedestalRing = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.24, 48),
    new THREE.MeshBasicMaterial({
      color: rimColor,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    })
  );
  pedestalRing.rotation.x = -Math.PI / 2;
  pedestalRing.position.y = 0.008;
  scene.add(pedestalRing);

  const shadowDisk = new THREE.Mesh(
    new THREE.CircleGeometry(2.25, 36),
    new THREE.MeshBasicMaterial({
      color: 0x020612,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })
  );
  shadowDisk.rotation.x = -Math.PI / 2;
  shadowDisk.position.y = 0.002;
  scene.add(shadowDisk);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
  let rig: KorpusVisualRig | null = null;
  let lastTickMs = performance.now();

  const onPointerDown = (e: PointerEvent) => {
    isDragging = true;
    autoSpin = false;
    lastPx = e.clientX;
    lastPy = e.clientY;
    renderer.domElement.style.cursor = 'grabbing';
    renderer.domElement.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPx;
    const dy = e.clientY - lastPy;
    lastPx = e.clientX;
    lastPy = e.clientY;
    targetYaw -= dx * 0.012;
    targetPitch = Math.max(0.08, Math.min(1.45, targetPitch + dy * 0.009));
  };
  const onPointerUp = () => {
    isDragging = false;
    renderer.domElement.style.cursor = 'grab';
  };
  const onResize = () => {
    if (disposed) return;
    const w = Math.max(200, container.clientWidth || 360);
    const h = Math.max(136, container.clientHeight || 192);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('resize', onResize);
  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          onResize();
        })
      : null;
  resizeObserver?.observe(container);

  const afterDraw = (cb: () => void) => {
    if (disposed) return;
    try {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } catch {
      frameId = window.setTimeout(cb, 80);
    }
  };

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const dt = clampFrameDeltaTime((now - lastTickMs) / 1000);
    lastTickMs = now;

    if (autoSpin && !isDragging) {
      targetYaw += dt * 0.52;
    }

    const damp = isSoftwareWebGlDetected ? 1 : 1 - Math.exp(-10 * dt);
    curYaw += (targetYaw - curYaw) * damp;
    curPitch += (targetPitch - curPitch) * damp;
    curDist += (targetDist - curDist) * damp;

    const lookY = 0.5;
    camera.position.set(
      Math.cos(curYaw) * Math.cos(curPitch) * curDist,
      lookY + Math.sin(curPitch) * curDist,
      Math.sin(curYaw) * Math.cos(curPitch) * curDist
    );
    camera.lookAt(0, lookY, 0);

    if (rig) {
      const turretSweep = Math.sin(now * 0.0012) * 0.48;
      applyRigState(rig, currentLevel, 0, turretSweep, 0, false, now * 0.001, false);
    }

    renderer.render(scene, camera);

    if (isSoftwareWebGlDetected) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  };

  loadVehicleGlbRig(vehicleId, () => disposed).then((loadedRig) => {
    if (disposed) {
      if (loadedRig) disposeCombatRig(loadedRig);
      return;
    }
    if (!loadedRig) {
      onReadyChange?.(false);
      return;
    }
    rig = loadedRig;
    scene.add(rig.modelRoot);
    if (!isSoftwareWebGlDetected) {
      renderer.compile(scene, camera);
    }
    onReadyChange?.(true);
  });

  if (isSoftwareWebGlDetected) {
    tick();
  } else {
    frameId = requestAnimationFrame(tick);
  }

  return {
    setPreset: (preset: ShopCameraPreset) => {
      autoSpin = preset === 'hero';
      if (preset === 'front') {
        targetYaw = 0.0;
        targetPitch = 0.16;
        targetDist = 5.1;
      } else if (preset === 'side') {
        targetYaw = Math.PI * 0.5;
        targetPitch = 0.14;
        targetDist = 5.6;
      } else if (preset === 'rear') {
        targetYaw = Math.PI;
        targetPitch = 0.2;
        targetDist = 5.1;
      } else if (preset === 'top') {
        targetYaw = 0.0;
        targetPitch = 1.44;
        targetDist = 6.2;
      } else {
        targetYaw = 0.65;
        targetPitch = 0.36;
        targetDist = 5.4;
      }
    },
    setLevel: (lvl: number) => {
      currentLevel = Math.max(1, Math.min(4, lvl));
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      if (rig) {
        scene.remove(rig.modelRoot);
        disposeCombatRig(rig);
        rig = null;
      }
      pedestalRing.geometry.dispose();
      (pedestalRing.material as THREE.Material).dispose();
      shadowDisk.geometry.dispose();
      (shadowDisk.material as THREE.Material).dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
