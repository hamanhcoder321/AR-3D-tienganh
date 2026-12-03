import * as THREE from 'three';
import type { Model3DSource } from '@/features/ar/services/contentManager';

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
  /** Thống kê tài nguyên hình học & thời gian nạp của mô hình */
  getStats?: () => ARModelStats;
}

interface SavedMatState {
  emissiveHex: number;
  emissiveIntensity: number;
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
    return this.mat(new THREE.MeshStandardMaterial(params));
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

  /** Tô sáng bộ phận khớp với highlightPart đang chọn trên thẻ từ vựng (zero per-frame allocation) */
  applyHighlight(elapsedTime: number, highlightPart?: string): void {
    const pulse = 0.55 + Math.sin(elapsedTime * 5.5) * 0.4;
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
        mat.emissiveIntensity = 0.45 + pulse * 0.65;
      } else if (!this.skipRestoreMeshes.has(mesh)) {
        mat.emissive.setHex(base.emissiveHex);
        mat.emissiveIntensity = base.emissiveIntensity;
      }
    });
  }

  /** Vòng đế Hologram mảnh dưới mô hình giúp tạo cảm giác vật thể 3D nổi tách hẳn khỏi trang giấy */
  addHologramBase(radius = 0.48, y = -0.24): THREE.Group {
    const baseGroup = new THREE.Group();
    baseGroup.position.y = y;

    const ring = new THREE.Mesh(
      this.geo(new THREE.RingGeometry(radius * 0.88, radius, 48)),
      this.mat(
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    baseGroup.add(ring);

    const disc = new THREE.Mesh(
      this.geo(new THREE.CircleGeometry(radius * 0.86, 40)),
      this.mat(
        new THREE.MeshBasicMaterial({
          color: 0x0891b2,
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.002;
    baseGroup.add(disc);

    this.root.add(baseGroup);
    return baseGroup;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}

/** Tạo bánh xe 3D có lốp cao su + mâm hợp kim 5 chấu quay mượt */
export function createWheelAssembly(
  b: ModelBuilder,
  radius = 0.11,
  width = 0.068,
  highlightKey?: string
): THREE.Group {
  const wheel = new THREE.Group();

  const tyre = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(radius, radius, width, 24)),
    b.stdMat({ color: 0x18181b, roughness: 0.85, metalness: 0.12 })
  );
  tyre.rotation.z = Math.PI / 2;
  wheel.add(tyre);

  const rim = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.006, 20)),
    b.stdMat({ color: 0xdbeafe, metalness: 0.88, roughness: 0.2 })
  );
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  const spokeMat = b.stdMat({ color: 0x475569, metalness: 0.78, roughness: 0.25 });
  const spokeGeo = b.geo(new THREE.BoxGeometry(width + 0.012, radius * 1.15, radius * 0.14));
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    wheel.add(spoke);
  }

  const hub = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.015, 14)),
    b.stdMat({ color: 0x38bdf8, metalness: 0.8, roughness: 0.2 })
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  if (highlightKey) {
    b.register(highlightKey, tyre, rim);
  }
  return wheel;
}

/** Tạo mũi tên đo kích thước 3D hai đầu (dùng cho mô hình thông số kích thước Unit 5) */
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
