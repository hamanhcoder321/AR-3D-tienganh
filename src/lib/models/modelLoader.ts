import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { AR_PATHS } from '@/lib/constants/ar-config';
import type { ARContentItem, Model3DSource, PivotMode } from '@/lib/ar/contentManager';
import {
  computeLocalAnchorForObjects,
  enableShadowsOnModel,
  type ARModelPartInfo,
  type ARModelRig,
  type ARModelStats,
} from '@/lib/models/modelUtils';

/** Bản dịch nhanh một số tên partKey quen thuộc sang nhãn dễ hiểu hơn (giữ nguyên tên gốc cho mesh GLB bất kỳ) */
const PART_LABEL_MAP: Record<string, string> = {
  roof: 'Mái xe (Roof)',
  sunroof: 'Cửa sổ trời (Sunroof)',
  windscreen: 'Kính chắn gió (Windscreen)',
  wiper: 'Cần gạt nước (Windscreen wiper)',
  bonnet: 'Nắp ca-pô (Bonnet)',
  logo: 'Biểu tượng hãng (Logo)',
  headlight: 'Đèn pha (Headlight)',
  bumper: 'Cản trước (Front bumper)',
  indicator: 'Đèn xi-nhan (Indicator)',
  wing: 'Tấm chắn bùn trước (Wing)',
  wheelArch: 'Vòm bánh xe (Wheel arch)',
  sill: 'Ngưỡng cửa (Sill)',
  tyre: 'Lốp xe (Tyre)',
  wheelTrim: 'Ốp chụp mâm xe (Wheel trim)',
  petrolCap: 'Nắp bình xăng (Petrol cap)',
  mirror: 'Gương chiếu hậu (Wing mirror)',
  sideWindow: 'Kính cửa bên (Side window)',
  rearWindow: 'Kính sau (Rear window)',
  aerial: 'Ăng-ten (Aerial)',
  boot: 'Cốp xe (Boot)',
  numberPlate: 'Biển số xe (Number plate)',
  badge: 'Huy hiệu sau (Badge)',
  rearBumper: 'Cản sau (Rear bumper)',
  exhaust: 'Ống xả (Exhaust pipe)',
  rearLight: 'Đèn hậu (Rear light)',
  door: 'Cửa xe (Door)',
  doorHandle: 'Tay nắm cửa (Door handle)',
};

function formatPartLabel(id: string): string {
  if (PART_LABEL_MAP[id]) return PART_LABEL_MAP[id];
  return id
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

export function disposeObject3DTree(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const renderable = obj as THREE.Mesh | THREE.Line | THREE.Points;
    if (renderable.geometry && !disposedGeos.has(renderable.geometry)) {
      disposedGeos.add(renderable.geometry);
      renderable.geometry.dispose();
    }
    const rawMat = (obj as THREE.Mesh).material;
    if (!rawMat) return;
    const materials = Array.isArray(rawMat) ? rawMat : [rawMat];
    for (const mat of materials) {
      if (!mat || disposedMats.has(mat)) continue;
      disposedMats.add(mat);
      for (const val of Object.values(mat)) {
        if (val instanceof THREE.Texture && !disposedTextures.has(val)) {
          disposedTextures.add(val);
          val.dispose();
        }
      }
      mat.dispose();
    }
  });
}

export function computeObjectStats(
  root: THREE.Object3D,
  source: Model3DSource,
  loadTimeMs: number,
  animationsCount = 0,
  src?: string
): ARModelStats {
  let triangles = 0;
  let meshes = 0;
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes += 1;
    const geo = mesh.geometry;
    if (geo) {
      if (geo.index) {
        triangles += Math.floor(geo.index.count / 3);
      } else {
        const pos = geo.attributes.position;
        if (pos) triangles += Math.floor(pos.count / 3);
      }
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      materials.add(mat);
      for (const val of Object.values(mat)) {
        if (val instanceof THREE.Texture) textures.add(val);
      }
    }
  });

  return {
    source,
    src,
    triangles,
    meshes,
    materials: materials.size,
    textures: textures.size,
    animations: animationsCount,
    loadTimeMs: Math.round(loadTimeMs),
  };
}

/**
 * Chuẩn hoá bounding box, vị trí tâm (center hoặc bottom) và kích thước cơ sở (~0.88 đơn vị Three.js)
 * giúp bất kỳ mô hình nào từ Sketchfab, Poly Haven, Blender hay AI đều khớp ngay tỷ lệ trang sách.
 */
export function normalizeModelRoot(
  sceneRoot: THREE.Object3D,
  options: { targetSize?: number; pivot?: PivotMode } = {}
): THREE.Group {
  const { targetSize = 0.88, pivot = 'center' } = options;

  sceneRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sceneRoot);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
  const normScale = targetSize / maxDim;

  sceneRoot.scale.multiplyScalar(normScale);
  sceneRoot.position.set(
    -center.x * normScale,
    pivot === 'bottom' ? -box.min.y * normScale : -center.y * normScale,
    -center.z * normScale
  );

  // Đảm bảo không gian màu sRGB chuẩn, bật shadow & phản xạ môi trường IBL cho vật liệu PBR của GLB
  sceneRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false; // Tránh mô hình bị cắt nhầm khi gần mép camera AR
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std?.map && std.map.colorSpace !== THREE.SRGBColorSpace) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.needsUpdate = true;
      }
      if (
        (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) &&
        mat.envMapIntensity === 1
      ) {
        mat.envMapIntensity = 1.2;
      }
    }
  });

  const wrapper = new THREE.Group();
  wrapper.name = 'NormalizedModelRoot';
  wrapper.add(sceneRoot);
  return wrapper;
}

/** Trích xuất danh sách bộ phận có thể bật/tắt từ cây mesh của GLB hoặc từ userData.arPartKeys */
function collectPartMap(root: THREE.Object3D): Map<string, THREE.Object3D[]> {
  const partMap = new Map<string, THREE.Object3D[]>();

  // 1. Ưu tiên tag arPartKeys (từ ModelBuilder của các mô hình thủ công)
  root.traverse((obj) => {
    const keys = obj.userData?.arPartKeys;
    if (!Array.isArray(keys)) return;
    for (const key of keys) {
      if (typeof key !== 'string' || !key) continue;
      const list = partMap.get(key) ?? [];
      list.push(obj);
      partMap.set(key, list);
    }
  });
  if (partMap.size > 0) return partMap;

  // 2. Với mô hình GLB/GLTF: nhóm theo tên mesh/group có ý nghĩa (tối đa 16 bộ phận gọn gàng trên mobile)
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const rawName = (mesh.name || obj.parent?.name || '').trim();
    if (!rawName || /^scene|root|normalizedmodelroot|sketchfab/i.test(rawName)) return;
    // Gộp các primitive tách từ cùng 1 object Blender/GLTF (vd "EngineBlock_1", "EngineBlock_2")
    const groupKey = rawName.replace(/(_\d+|\.\d+)$/, '');
    const list = partMap.get(groupKey) ?? [];
    list.push(mesh);
    partMap.set(groupKey, list);
  });

  // Nếu quá nhiều mesh nhỏ lẻ, giữ tối đa 16 nhóm đầu để UI mobile luôn gọn
  if (partMap.size > 16) {
    const trimmed = new Map<string, THREE.Object3D[]>();
    let count = 0;
    for (const [k, v] of partMap.entries()) {
      trimmed.set(k, v);
      count += 1;
      if (count >= 16) break;
    }
    return trimmed;
  }

  return partMap;
}

function attachPartControls(
  partMap: Map<string, THREE.Object3D[]>
): Pick<ARModelRig, 'getParts' | 'setPartVisible'> {
  const hiddenIds = new Set<string>();

  return {
    getParts: (): ARModelPartInfo[] => {
      const result: ARModelPartInfo[] = [];
      partMap.forEach((objects, id) => {
        result.push({
          id,
          label: formatPartLabel(id),
          visible: !hiddenIds.has(id) && objects.some((o) => o.visible),
        });
      });
      return result;
    },
    setPartVisible: (partId: string, visible: boolean) => {
      const objects = partMap.get(partId);
      if (!objects) return;
      if (visible) hiddenIds.delete(partId);
      else hiddenIds.add(partId);
      for (const obj of objects) {
        obj.visible = visible;
      }
    },
  };
}

let sharedDracoLoader: DRACOLoader | null = null;

function createConfiguredGLTFLoader(options: {
  enableDraco?: boolean;
  enableMeshopt?: boolean;
}): GLTFLoader {
  const loader = new GLTFLoader();

  if (options.enableDraco !== false) {
    if (!sharedDracoLoader) {
      sharedDracoLoader = new DRACOLoader();
      // Sử dụng bộ giải mã Draco tự lưu trữ trong public/ar/decoders/draco/ (không phụ thuộc CDN ngoài)
      sharedDracoLoader.setDecoderPath(AR_PATHS.DRACO_DECODER);
    }
    loader.setDRACOLoader(sharedDracoLoader);
  }

  if (options.enableMeshopt !== false && MeshoptDecoder) {
    loader.setMeshoptDecoder(MeshoptDecoder);
  }

  return loader;
}

/**
 * Tải mô hình GLB/GLTF trực tiếp bằng Three.js GLTFLoader (hỗ trợ Draco & Meshopt),
 * tự chuẩn hoá tâm/tỷ lệ, điều khiển AnimationMixer và bật/tắt thành phần mesh.
 */
export async function loadGLTFModelRig(options: {
  url: string;
  pivot?: PivotMode;
  targetSize?: number;
  autoPlayAnimation?: boolean;
  enableDraco?: boolean;
  enableMeshopt?: boolean;
  source?: Model3DSource;
  signal?: AbortSignal;
}): Promise<ARModelRig> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const loader = createConfiguredGLTFLoader({
    enableDraco: options.enableDraco,
    enableMeshopt: options.enableMeshopt,
  });

  // Tải qua fetch + AbortSignal để có thể huỷ ngay khi người dùng rời trang hoặc chuyển nhanh sang trang khác
  const res = await fetch(options.url, { signal: options.signal });
  if (!res.ok) {
    throw new Error(`Không tải được mô hình 3D (${options.url}): HTTP ${res.status}`);
  }
  const buffer = await res.arrayBuffer();
  if (options.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const basePath = options.url.slice(0, options.url.lastIndexOf('/') + 1);
  const gltf = await loader.parseAsync(buffer, basePath);

  const root = normalizeModelRoot(gltf.scene, {
    pivot: options.pivot ?? 'center',
    targetSize: options.targetSize ?? 0.88,
  });

  let mixer: THREE.AnimationMixer | null = null;
  let paused = options.autoPlayAnimation === false;
  if (gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(gltf.scene);
    for (const clip of gltf.animations) {
      mixer.clipAction(clip).play();
    }
  }

  const partMap = collectPartMap(root);
  const partControls = attachPartControls(partMap);
  const loadTimeMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  const stats = computeObjectStats(
    root,
    options.source ?? 'blender',
    loadTimeMs,
    gltf.animations.length,
    options.url
  );

  // Cảnh báo lập trình viên nếu mô hình vượt ngân sách WebAR di động
  if (stats.triangles > 80_000) {
    console.warn(
      `[3D Optimizer] Mô hình ${options.url} có ${stats.triangles.toLocaleString()} tam giác (khuyến nghị <= 50.000 cho điện thoại).`
    );
  }

  let lastTime = -1;

  return {
    root,
    update: (elapsedTime) => {
      if (lastTime < 0) {
        lastTime = elapsedTime;
        return;
      }
      const dt = Math.max(0, Math.min(0.1, elapsedTime - lastTime));
      lastTime = elapsedTime;
      if (!paused && mixer) {
        mixer.update(dt);
      }
    },
    dispose: () => {
      mixer?.stopAllAction();
      mixer?.uncacheRoot(gltf.scene);
      disposeObject3DTree(root);
    },
    setAnimationPaused: (nextPaused) => {
      paused = nextPaused;
    },
    isAnimationPaused: () => paused,
    hasAnimations: () => gltf.animations.length > 0,
    ...partControls,
    getPartAnchor: (partId, out) => {
      const exact = partMap.get(partId);
      if (exact && exact.length > 0) {
        return computeLocalAnchorForObjects(root, exact, out);
      }
      // Khớp mềm theo tên mesh GLB (không phân biệt chữ hoa/thường)
      const q = partId.toLowerCase();
      for (const [k, objs] of partMap.entries()) {
        if (k.toLowerCase().includes(q) && objs.length > 0) {
          return computeLocalAnchorForObjects(root, objs, out);
        }
      }
      return null;
    },
    getStats: () => stats,
  };
}

/**
 * Bọc mô hình 3D thủ công sẵn có để hỗ trợ đồng bộ 100% API với mô hình GLB:
 * play/pause animation, liệt kê & ẩn/hiện từng bộ phận, điểm neo nhãn 2D, đổ bóng mềm & thống kê mesh.
 */
export function enhanceProceduralRig(
  baseRig: ARModelRig,
  loadTimeMs = 0
): ARModelRig {
  enableShadowsOnModel(baseRig.root, 1.2);
  const partMap = collectPartMap(baseRig.root);
  const partControls = attachPartControls(partMap);
  const stats = computeObjectStats(baseRig.root, 'procedural', loadTimeMs, 1);

  let paused = false;
  let frozenTime = 0;
  let lastElapsed = -1;
  let simTime = 0;

  return {
    root: baseRig.root,
    update: (elapsedTime, highlightPart) => {
      if (lastElapsed < 0) {
        lastElapsed = elapsedTime;
      }
      const dt = Math.max(0, Math.min(0.1, elapsedTime - lastElapsed));
      lastElapsed = elapsedTime;

      if (!paused) {
        simTime += dt;
        frozenTime = simTime;
      }
      baseRig.update(frozenTime, highlightPart);
    },
    dispose: () => baseRig.dispose(),
    setAnimationPaused: (nextPaused) => {
      paused = nextPaused;
    },
    isAnimationPaused: () => paused,
    hasAnimations: () => true,
    ...partControls,
    getPartAnchor: (partId, out) => {
      if (baseRig.getPartAnchor) {
        const direct = baseRig.getPartAnchor(partId, out);
        if (direct) return direct;
      }
      const objs = partMap.get(partId);
      if (objs && objs.length > 0) {
        return computeLocalAnchorForObjects(baseRig.root, objs, out);
      }
      return null;
    },
    getCameraPreset: (partId) => baseRig.getCameraPreset?.(partId) ?? null,
    getStats: () => stats,
  };
}

/**
 * Điểm vào thống nhất theo ARContentItem từ manifest:
 * - Nếu item.src được cấu hình (GLB/GLTF) → tải theo nhu cầu bằng GLTFLoader (Draco + Meshopt).
 * - Nếu chưa có file GLB hoặc tải thất bại VÀ có fallbackProceduralType → dùng mô hình sẵn có trong dự án.
 * - Không tự tạo model giả nếu item chỉ khai báo src mà không có fallback.
 */
export async function loadConfiguredModel3D(
  item: ARContentItem,
  createProcedural: (type: NonNullable<ARContentItem['fallbackProceduralType']>) => ARModelRig,
  signal?: AbortSignal
): Promise<ARModelRig> {
  if (item.src) {
    try {
      return await loadGLTFModelRig({
        url: item.src,
        pivot: item.pivot ?? 'bottom',
        autoPlayAnimation: item.autoPlayAnimation !== false,
        enableDraco: item.enableDraco !== false,
        enableMeshopt: item.enableMeshopt !== false,
        source: item.meta?.source ?? 'blender',
        signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      console.warn(
        `[3D Loader] Không thể nạp GLB/GLTF "${item.src}" cho mục "${item.id}":`,
        err
      );
      if (!item.fallbackProceduralType) {
        throw err;
      }
    }
  }

  if (item.fallbackProceduralType) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rig = createProcedural(item.fallbackProceduralType);
    const dt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    const enhanced = enhanceProceduralRig(rig, dt);
    if (item.autoPlayAnimation === false) {
      enhanced.setAnimationPaused?.(true);
    }
    return enhanced;
  }

  throw new Error(`Mục 3D "${item.id}" thiếu cả src (.glb/.gltf) lẫn fallbackProceduralType.`);
}
