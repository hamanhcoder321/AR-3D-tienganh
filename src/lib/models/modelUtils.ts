import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Model3DSource } from '@/lib/ar/contentManager';

export interface ARModelPartInfo {
  id: string;
  label: string;
  visible: boolean;
}

export interface ARModelStats {
  source: Model3DSource;
  src?: string;
  triangles: number;
  meshes: number;
  materials: number;
  textures: number;
  animations: number;
  loadTimeMs: number;
}

export interface ARCameraPreset {
  rotY: number;
  rotX: number;
  camZ: number;
  targetY?: number;
}

export interface ARModelRig {
  /** Nhóm gốc của mô hình 3D (đặt trong hệ trục chuẩn Three.js: +Y lên, +Z trước, kích thước ~1 đơn vị) */
  root: THREE.Group;
  /** Cập nhật chuyển động & tô sáng bộ phận theo từ vựng đang chọn */
  update: (elapsedTime: number, highlightPart?: string) => void;
  /** Giải phóng toàn bộ Geometry & Material để không rò rỉ WebGL trên mobile */
  dispose: () => void;
  /** Tạm dừng / phát tiếp animation (áp dụng cho cả GLB AnimationClip và mô hình cơ khí) */
  setAnimationPaused?: (paused: boolean) => void;
  isAnimationPaused?: () => boolean;
  hasAnimations?: () => boolean;
  /** Liệt kê & bật/tắt hiển thị từng thành phần (mesh/group) của mô hình 3D */
  getParts?: () => ARModelPartInfo[];
  setPartVisible?: (partId: string, visible: boolean) => void;
  /** Trả toạ độ neo cục bộ (theo `root`) của một bộ phận 3D để gắn nhãn 2D CSS2DObject */
  getPartAnchor?: (partId: string, out?: THREE.Vector3) => THREE.Vector3 | null;
  /** Góc nhìn camera gợi ý riêng cho từng bộ phận trong chế độ Xem 3D */
  getCameraPreset?: (partId?: string) => ARCameraPreset | null;
  /** Thống kê tài nguyên hình học & thời gian nạp của mô hình */
  getStats?: () => ARModelStats;
}

export interface StudioLightingOptions {
  /** Bật đổ bóng mềm PCFSoftShadowMap (có kiểm soát kích thước shadow map cho mobile) */
  enableShadows?: boolean;
  /** Độ phân giải shadow map (khuyến nghị 512 cho mobile AR, 1024 cho Preview 3D) */
  shadowMapSize?: number;
  /** Cường độ ánh sáng phơi sáng tone mapping */
  exposure?: number;
}

export interface StudioLightingHandle {
  dispose: () => void;
}

/**
 * Thiết lập ánh sáng studio PBR chân thật bằng PMREMGenerator + RoomEnvironment
 * kết hợp 3 điểm sáng (Key + Rim + Fill) và đổ bóng mềm PCFSoftShadowMap tối ưu cho mobile.
 */
export function setupStudioLighting(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  options: StudioLightingOptions = {}
): StudioLightingHandle {
  const {
    enableShadows = true,
    shadowMapSize = 512,
    exposure = 1.06,
  } = options;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;

  if (enableShadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  // Tạo bản đồ phản xạ môi trường studio IBL (Image-Based Lighting) từ RoomEnvironment
  let envRT: THREE.WebGLRenderTarget | null = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();
  } catch {
    // Fallback an toàn nếu ngữ cảnh WebGL giới hạn PMREM
  }

  const lights: THREE.Light[] = [];

  // Giảm Ambient khi đã có IBL để bề mặt kim loại & sơn giữ được độ tương phản khối rõ nét
  const ambient = new THREE.AmbientLight(0xffffff, envRT ? 0.35 : 0.85);
  scene.add(ambient);
  lights.push(ambient);

  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, envRT ? 0.55 : 0.8);
  scene.add(hemi);
  lights.push(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
  keyLight.position.set(1.6, 2.5, 2.3);
  if (enableShadows) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    keyLight.shadow.camera.near = 0.2;
    keyLight.shadow.camera.far = 8;
    keyLight.shadow.camera.left = -1.25;
    keyLight.shadow.camera.right = 1.25;
    keyLight.shadow.camera.top = 1.25;
    keyLight.shadow.camera.bottom = -1.25;
    keyLight.shadow.bias = -0.0008;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 2.5;
  }
  scene.add(keyLight);
  lights.push(keyLight);

  // Đèn viền xanh lạnh tạo chiều sâu tách khối xe/động cơ khỏi nền thực tế
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
  rimLight.position.set(-1.7, 1.3, -1.5);
  scene.add(rimLight);
  lights.push(rimLight);

  // Đèn bù ấm dịu giúp chi tiết gầm và khoang hốc bánh rõ nét
  const fillLight = new THREE.DirectionalLight(0xfff7ed, 0.42);
  fillLight.position.set(-1.1, 0.6, 1.8);
  scene.add(fillLight);
  lights.push(fillLight);

  return {
    dispose: () => {
      if (scene.environment === envRT?.texture) {
        scene.environment = null;
      }
      envRT?.dispose();
      envRT = null;
      for (const light of lights) {
        if ('shadow' in light) {
          (light as THREE.DirectionalLight).shadow?.map?.dispose();
        }
        scene.remove(light);
        light.dispose();
      }
      lights.length = 0;
    },
  };
}

/**
 * Bật castShadow / receiveShadow chọn lọc & tinh chỉnh envMapIntensity cho mọi mesh 3D
 * để tăng chiều sâu PBR mà không tạo gánh nặng GPU thừa trên điện thoại.
 */
export function enableShadowsOnModel(root: THREE.Object3D, envMapIntensity = 1.15): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const rawMat = mesh.material;
    const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
    let isShadowCatcher = false;
    let isPureTransparentOverlay = false;
    let isTranslucentGlass = false;

    for (const mat of mats) {
      if (!mat) continue;
      if (mat instanceof THREE.ShadowMaterial) {
        isShadowCatcher = true;
      } else if (mat instanceof THREE.MeshBasicMaterial && mat.transparent) {
        isPureTransparentOverlay = true;
      } else if (
        mat instanceof THREE.MeshStandardMaterial ||
        mat instanceof THREE.MeshPhysicalMaterial
      ) {
        if (mat.envMapIntensity === 1) {
          mat.envMapIntensity = envMapIntensity;
        }
        if (mat.transparent && mat.opacity < 0.72) {
          isTranslucentGlass = true;
        }
      }
    }

    if (isShadowCatcher) {
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    } else if (isTranslucentGlass) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    } else if (!isPureTransparentOverlay) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
}

/**
 * Tính điểm neo cục bộ (theo `root`) cho một danh sách Object3D.
 * Với các bộ phận đối xứng hai bên (gương, cửa, đèn, bánh xe…), chọn đối tượng chính gần người xem nhất
 * thay vì gộp bounding box cả 2 bên (tránh kéo điểm neo vào giữa nóc xe).
 */
export function computeLocalAnchorForObjects(
  root: THREE.Object3D,
  objects: THREE.Object3D[],
  out = new THREE.Vector3()
): THREE.Vector3 | null {
  if (objects.length === 0) return null;

  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const visibleObjects = objects.filter((o) => o.visible);
  if (visibleObjects.length === 0) return null;

  // Ưu tiên object có đánh dấu `userData.arAnchorPrimary`, nếu không chọn object đầu tiên để neo đúng vào 1 bộ phận thực tế
  const primary =
    visibleObjects.find((o) => Boolean(o.userData?.arAnchorPrimary)) ?? visibleObjects[0];

  const meshBox = new THREE.Box3().setFromObject(primary);
  if (meshBox.isEmpty()) return null;

  const anchorWorld = new THREE.Vector3(
    (meshBox.min.x + meshBox.max.x) * 0.5,
    meshBox.max.y + 0.018,
    (meshBox.min.z + meshBox.max.z) * 0.5
  );
  return out.copy(anchorWorld).applyMatrix4(invRoot);
}

interface SavedMatState {
  emissiveHex: number;
  emissiveIntensity: number;
  baseScale: THREE.Vector3;
}

/**
 * Trình quản lý tài nguyên + tô sáng bộ phận cho mỗi mô hình 3D thủ công.
 * Tự động theo dõi mọi geometry/material tạo ra để dispose() dọn sạch 100%.
 */
export class ModelBuilder {
  readonly root = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly highlightMap = new Map<string, THREE.Mesh[]>();
  private readonly anchorPointMap = new Map<string, THREE.Object3D>();
  private readonly baseMatStates = new Map<THREE.Mesh, SavedMatState>();
  private readonly skipRestoreMeshes = new Set<THREE.Mesh>();
  private readonly activeSet = new Set<THREE.Mesh>();

  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  mat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  stdMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    return this.mat(
      new THREE.MeshStandardMaterial({
        envMapIntensity: 1.15,
        ...params,
      })
    );
  }

  physMat(params: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial {
    return this.mat(
      new THREE.MeshPhysicalMaterial({
        envMapIntensity: 1.25,
        ...params,
      })
    );
  }

  mesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    partKeys?: string | string[]
  ): THREE.Mesh {
    const m = new THREE.Mesh(geometry, material);
    if (partKeys) {
      const keys = Array.isArray(partKeys) ? partKeys : [partKeys];
      this.register(keys, m);
    }
    return m;
  }

  register(partKeys: string | string[], ...meshes: THREE.Mesh[]): void {
    const keys = Array.isArray(partKeys) ? partKeys : [partKeys];
    for (const mesh of meshes) {
      // Lưu partKey vào userData để lớp modelLoader có thể liệt kê & bật/tắt từng bộ phận nhất quán với GLB
      const existing = Array.isArray(mesh.userData.arPartKeys)
        ? (mesh.userData.arPartKeys as string[])
        : [];
      for (const k of keys) {
        if (!existing.includes(k)) existing.push(k);
      }
      mesh.userData.arPartKeys = existing;

      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat && mat.emissive && !this.baseMatStates.has(mesh)) {
        this.baseMatStates.set(mesh, {
          emissiveHex: mat.emissive.getHex(),
          emissiveIntensity: mat.emissiveIntensity ?? 0,
          baseScale: mesh.scale.clone(),
        });
      }
      for (const key of keys) {
        const list = this.highlightMap.get(key) ?? [];
        list.push(mesh);
        this.highlightMap.set(key, list);
      }
    }
  }

  /** Đánh dấu mesh có hiệu ứng phát sáng động riêng (vd tia lửa bugi, đèn xi-nhan) */
  markDynamicEmissive(mesh: THREE.Mesh): void {
    this.skipRestoreMeshes.add(mesh);
  }

  /** Đăng ký một điểm neo 3D chính xác gắn vào Object3D (di chuyển theo animation của xe/bộ phận) */
  registerAnchor(partKey: string, anchorObject: THREE.Object3D): void {
    this.anchorPointMap.set(partKey, anchorObject);
  }

  /** Trả về danh sách mesh của một bộ phận đã đăng ký */
  getPartMeshes(partKey: string): THREE.Mesh[] {
    return this.highlightMap.get(partKey) ?? [];
  }

  /** Tính điểm neo 3D cục bộ (theo `this.root`) của bộ phận để gắn nhãn 2D CSS2DObject */
  getPartAnchor(partKey: string, out = new THREE.Vector3()): THREE.Vector3 | null {
    const exactAnchor = this.anchorPointMap.get(partKey);
    if (exactAnchor) {
      this.root.updateMatrixWorld(true);
      const invRoot = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
      const worldPos = new THREE.Vector3();
      exactAnchor.getWorldPosition(worldPos);
      return out.copy(worldPos).applyMatrix4(invRoot);
    }
    const list = this.highlightMap.get(partKey);
    if (!list || list.length === 0) return null;
    return computeLocalAnchorForObjects(this.root, list, out);
  }

  /** Tô sáng + nhịp pulse nhẹ bộ phận khớp với highlightPart đang chọn trên thẻ từ vựng (zero per-frame allocation) */
  applyHighlight(elapsedTime: number, highlightPart?: string): void {
    const pulse = 0.55 + Math.sin(elapsedTime * 5.2) * 0.42;
    const scalePulse = 1 + Math.sin(elapsedTime * 5.2) * 0.032;
    const activeSet = this.activeSet;
    activeSet.clear();

    if (highlightPart && highlightPart !== 'all') {
      const list = this.highlightMap.get(highlightPart);
      if (list) {
        for (let i = 0; i < list.length; i++) activeSet.add(list[i]);
      }
    }

    this.baseMatStates.forEach((base, mesh) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat || !mat.emissive) return;
      if (activeSet.has(mesh)) {
        mat.emissive.setHex(0x22d3ee);
        mat.emissiveIntensity = 0.45 + pulse * 0.7;
        mesh.scale.set(
          base.baseScale.x * scalePulse,
          base.baseScale.y * scalePulse,
          base.baseScale.z * scalePulse
        );
      } else {
        if (!this.skipRestoreMeshes.has(mesh)) {
          mat.emissive.setHex(base.emissiveHex);
          mat.emissiveIntensity = base.emissiveIntensity;
        }
        mesh.scale.copy(base.baseScale);
      }
    });
  }

  /** Vòng đế Hologram mảnh + mặt hứng bóng đổ mềm giúp vật thể 3D nổi chân thật trên trang giấy */
  addHologramBase(radius = 0.48, y = -0.24): THREE.Group {
    const baseGroup = new THREE.Group();
    baseGroup.position.y = y;

    const ring = new THREE.Mesh(
      this.geo(new THREE.RingGeometry(radius * 0.89, radius, 48)),
      this.mat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    baseGroup.add(ring);

    const disc = new THREE.Mesh(
      this.geo(new THREE.CircleGeometry(radius * 0.88, 40)),
      this.mat(
        new THREE.MeshBasicMaterial({
          color: 0x0891b2,
          transparent: true,
          opacity: 0.1,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.002;
    baseGroup.add(disc);

    // Mặt hứng bóng mềm (ShadowMaterial) giúp xe/động cơ có độ bám không gian thực
    const shadowCatcher = new THREE.Mesh(
      this.geo(new THREE.CircleGeometry(radius * 1.18, 40)),
      this.mat(
        new THREE.ShadowMaterial({
          opacity: 0.28,
          depthWrite: false,
        })
      )
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = 0.001;
    shadowCatcher.receiveShadow = true;
    baseGroup.add(shadowCatcher);

    this.root.add(baseGroup);
    return baseGroup;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}

/** Tạo bánh xe 3D có lốp cao su + mâm hợp kim đa chấu phản xạ kim loại */
export function createWheelAssembly(
  b: ModelBuilder,
  radius = 0.11,
  width = 0.068,
  highlightKey?: string
): THREE.Group {
  const wheel = new THREE.Group();

  const tyre = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(radius, radius, width, 28)),
    b.stdMat({ color: 0x18181b, roughness: 0.86, metalness: 0.08, envMapIntensity: 0.7 })
  );
  tyre.rotation.z = Math.PI / 2;
  wheel.add(tyre);

  const rim = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.006, 24)),
    b.physMat({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.35,
      clearcoatRoughness: 0.15,
    })
  );
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  const spokeMat = b.physMat({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.25,
  });
  const spokeGeo = b.geo(new THREE.BoxGeometry(width + 0.012, radius * 1.15, radius * 0.14));
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    wheel.add(spoke);
  }

  const hub = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.015, 16)),
    b.physMat({ color: 0x38bdf8, metalness: 0.85, roughness: 0.18, clearcoat: 0.6 })
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  if (highlightKey) {
    b.register(highlightKey, tyre, rim);
  }
  return wheel;
}

/** Tạo mũi tên đo kích thước 3D hai đầu (dùng cho mô hình thông số kích thước) */
export function createDimensionBar(
  b: ModelBuilder,
  from: THREE.Vector3,
  to: THREE.Vector3,
  color: number,
  partKey: string
): THREE.Group {
  const group = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);

  const mat = b.stdMat({
    color,
    emissive: color,
    emissiveIntensity: 0.35,
    metalness: 0.3,
    roughness: 0.3,
  });

  const shaft = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.008, 0.008, Math.max(0.02, len - 0.05), 10)),
    mat
  );
  shaft.position.copy(mid);
  shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  group.add(shaft);

  const coneGeo = b.geo(new THREE.ConeGeometry(0.022, 0.048, 12));
  const headA = new THREE.Mesh(coneGeo, mat);
  headA.position.copy(to).addScaledVector(dir.clone().normalize(), -0.024);
  headA.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  group.add(headA);

  const headB = new THREE.Mesh(coneGeo, mat);
  headB.position.copy(from).addScaledVector(dir.clone().normalize(), 0.024);
  headB.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize().negate()
  );
  group.add(headB);

  b.register(partKey, shaft, headA, headB);
  return group;
}
