import * as THREE from 'three';
import {
  ModelBuilder,
  type ARCameraPreset,
} from '@/lib/models/modelUtils';
import type { ProceduralTextureScope } from '@/lib/models/proceduralTextures';

export interface UpgradedPartStage {
  group: THREE.Group;
  anchor: THREE.Object3D;
  update: (t: number, dt: number) => void;
}

export interface UpgradedPartsMaterials {
  paintBlueMat: THREE.MeshPhysicalMaterial;
  paintSilverMat: THREE.MeshPhysicalMaterial;
  darkTrimMat: THREE.MeshStandardMaterial;
  matteBlackMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshPhysicalMaterial;
  alloyMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  clearLensMat: THREE.MeshPhysicalMaterial;
}

/** Danh sách 16 partId thuộc Target #4–#11 (IMG_3737–IMG_3744) */
export const UPGRADED_PART_IDS = [
  'bonnet',
  'logo',
  'headlight',
  'bumper',
  'indicator',
  'wing',
  'wheelArch',
  'sill',
  'tyre',
  'wheelTrim',
  'petrolCap',
  'mirror',
  'sideWindow',
  'rearWindow',
  'aerial',
  'boot',
] as const;

export type UpgradedPartId = (typeof UPGRADED_PART_IDS)[number];

const UPGRADED_PART_ALIASES: Record<string, UpgradedPartId> = {
  bonnet: 'bonnet',
  logo: 'logo',
  headlight: 'headlight',
  bumper: 'bumper',
  frontBumper: 'bumper',
  indicator: 'indicator',
  wing: 'wing',
  wheelArch: 'wheelArch',
  sill: 'sill',
  tyre: 'tyre',
  wheelTrim: 'wheelTrim',
  petrolCap: 'petrolCap',
  mirror: 'mirror',
  wingMirror: 'mirror',
  sideWindow: 'sideWindow',
  rearWindow: 'rearWindow',
  aerial: 'aerial',
  boot: 'boot',
};

export function resolveUpgradedPartId(partId?: string): UpgradedPartId | null {
  if (!partId) return null;
  return UPGRADED_PART_ALIASES[partId] ?? null;
}

/** Góc camera tối ưu riêng cho từng bộ phận của Target #4–#11 (KHÔNG ảnh hưởng Target #0–#3) */
const CAMERA_PRESETS: Record<UpgradedPartId, ARCameraPreset> = {
  bonnet: { rotY: 0.42, rotX: 0.24, camZ: 1.56, targetY: 0.03 },
  logo: { rotY: 0.16, rotX: 0.08, camZ: 1.38, targetY: 0.0 },
  headlight: { rotY: -0.26, rotX: 0.1, camZ: 1.44, targetY: 0.0 },
  bumper: { rotY: 0.22, rotX: 0.14, camZ: 1.52, targetY: -0.02 },
  indicator: { rotY: -0.24, rotX: 0.08, camZ: 1.38, targetY: 0.01 },
  wing: { rotY: 0.26, rotX: 0.12, camZ: 1.48, targetY: 0.0 },
  wheelArch: { rotY: 0.18, rotX: 0.1, camZ: 1.48, targetY: 0.01 },
  sill: { rotY: 0.34, rotX: 0.26, camZ: 1.5, targetY: -0.02 },
  tyre: { rotY: 0.44, rotX: 0.12, camZ: 1.46, targetY: 0.01 },
  wheelTrim: { rotY: 0.36, rotX: 0.14, camZ: 1.52, targetY: -0.01 },
  petrolCap: { rotY: -0.22, rotX: 0.1, camZ: 1.44, targetY: 0.0 },
  mirror: { rotY: -0.2, rotX: 0.08, camZ: 1.42, targetY: 0.01 },
  sideWindow: { rotY: 0.22, rotX: 0.1, camZ: 1.5, targetY: 0.01 },
  rearWindow: { rotY: 0.18, rotX: 0.14, camZ: 1.52, targetY: 0.02 },
  aerial: { rotY: 0.3, rotX: 0.14, camZ: 1.5, targetY: 0.05 },
  boot: { rotY: 0.22, rotX: 0.18, camZ: 1.58, targetY: 0.03 },
};

export function getUpgradedPartCameraPreset(partId?: string): ARCameraPreset | null {
  const key = resolveUpgradedPartId(partId);
  return key ? CAMERA_PRESETS[key] : null;
}

function makeAnchor(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D {
  const node = new THREE.Object3D();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rr = Math.min(r, hw * 0.9, hh * 0.9);
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

/** Tạo biên dạng lốp xe bo tròn chân thật bằng LatheGeometry (trục Z khi dựng đứng) */
function createLatheTyreGeometry(
  b: ModelBuilder,
  outerR: number,
  innerR: number,
  width: number
): THREE.LatheGeometry {
  const hw = width * 0.5;
  const shoulderR = outerR - 0.016;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hw * 0.86),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.38, -hw * 0.98),
    new THREE.Vector2(shoulderR, -hw),
    new THREE.Vector2(outerR, -hw * 0.78),
    new THREE.Vector2(outerR + 0.004, 0),
    new THREE.Vector2(outerR, hw * 0.78),
    new THREE.Vector2(shoulderR, hw),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.38, hw * 0.98),
    new THREE.Vector2(innerR, hw * 0.86),
  ];
  const geo = new THREE.LatheGeometry(pts, 44);
  geo.rotateX(Math.PI / 2);
  return b.geo(geo);
}

/** Cập nhật vị trí + hướng + chiều dài ty chống thủy lực giữa 2 điểm neo cục bộ */
function orientStrutBetween(
  strutGroup: THREE.Group,
  rodMesh: THREE.Mesh,
  basePos: THREE.Vector3,
  tipPos: THREE.Vector3,
  dirScratch: THREE.Vector3,
  upAxis: THREE.Vector3
): void {
  dirScratch.subVectors(tipPos, basePos);
  const len = Math.max(0.04, dirScratch.length());
  strutGroup.position.copy(basePos);
  strutGroup.quaternion.setFromUnitVectors(upAxis, dirScratch.normalize());
  rodMesh.scale.y = len;
  rodMesh.position.y = len * 0.5;
}

/**
 * Dựng 16 mô hình 3D PBR chi tiết cho Target #4 → Target #11 (`IMG_3737.jpg` → `IMG_3744.jpg`).
 * Hoàn toàn tách biệt với Target #0, #1, #2 (`roof`/`sunroof`) và #3 (`windscreen`/`wiper`).
 */
export function buildUpgradedExteriorPartStage(
  rawPartKey: string,
  stageRoot: THREE.Group,
  b: ModelBuilder,
  textures: ProceduralTextureScope,
  shared: UpgradedPartsMaterials
): UpgradedPartStage | null {
  const partKey = resolveUpgradedPartId(rawPartKey);
  if (!partKey) return null;

  const g = new THREE.Group();
  stageRoot.add(g);

  // Vật liệu mở rộng chuyên biệt cho Target #4–#11
  const paintDeepBlueMat = b.physMat({
    color: 0x1d4ed8,
    metalness: 0.62,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
  });
  const paintMetallicGreyMat = b.physMat({
    color: 0x9aa6b4,
    metalness: 0.66,
    roughness: 0.24,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.28,
  });
  const paintBlueGreyMat = b.physMat({
    color: 0x5f7690,
    metalness: 0.6,
    roughness: 0.22,
    clearcoat: 0.95,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1.3,
  });
  const darkCladdingMat = b.stdMat({
    color: 0x1b2028,
    metalness: 0.08,
    roughness: 0.86,
    envMapIntensity: 0.62,
  });
  const rubberTreadMat = b.stdMat({
    color: 0x262930,
    map: textures.get('tyreTreadColor') ?? undefined,
    bumpMap: textures.get('tyreTreadBump') ?? undefined,
    bumpScale: 0.018,
    metalness: 0.04,
    roughness: 0.92,
    envMapIntensity: 0.55,
  });

  const upAxis = new THREE.Vector3(0, 1, 0);

  switch (partKey) {
    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #4 (IMG_3737.jpg) — 1. BONNET
     * Đầu xe bạc có lưới tản nhiệt, 2 hốc đèn, khoang động cơ sâu,
     * nắp ca-pô dập gân nổi mở bản lề bằng 2 thanh chống thủy lực.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'bonnet': {
      g.rotation.y = -0.34;

      // Vỏ đầu xe phía trước bo cong (fenders + cản trước bạc)
      const noseProfile = new THREE.Shape();
      noseProfile.moveTo(-0.34, -0.14);
      noseProfile.lineTo(0.34, -0.14);
      noseProfile.quadraticCurveTo(0.36, -0.02, 0.32, 0.035);
      noseProfile.lineTo(-0.32, 0.035);
      noseProfile.quadraticCurveTo(-0.36, -0.02, -0.34, -0.14);
      const noseFrontGeo = b.geo(
        new THREE.ExtrudeGeometry(noseProfile, {
          depth: 0.1,
          bevelEnabled: true,
          bevelThickness: 0.02,
          bevelSize: 0.016,
          bevelSegments: 4,
        })
      );
      noseFrontGeo.translate(0, 0, 0.16);
      g.add(new THREE.Mesh(noseFrontGeo, shared.paintSilverMat));

      // 2 hông chắn bùn trước ôm khoang máy
      const fenderProfile = new THREE.Shape();
      fenderProfile.moveTo(-0.24, -0.13);
      fenderProfile.lineTo(0.24, -0.13);
      fenderProfile.lineTo(0.24, 0.02);
      fenderProfile.quadraticCurveTo(0.06, 0.06, -0.24, 0.065);
      fenderProfile.closePath();
      const fenderGeo = b.geo(
        new THREE.ExtrudeGeometry(fenderProfile, {
          depth: 0.055,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelSegments: 3,
        })
      );
      fenderGeo.rotateY(Math.PI / 2);
      const fenderL = new THREE.Mesh(fenderGeo, shared.paintSilverMat);
      fenderL.position.set(-0.335, 0, 0);
      const fenderR = new THREE.Mesh(fenderGeo, shared.paintSilverMat);
      fenderR.position.set(0.28, 0, 0);
      g.add(fenderL, fenderR);

      // Cowl nhựa chân kính chắn gió phía sau
      const cowlShape = createRoundedRectShape(0.68, 0.075, 0.02);
      const cowlGeo = b.geo(
        new THREE.ExtrudeGeometry(cowlShape, {
          depth: 0.07,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.008,
          bevelSegments: 2,
        })
      );
      cowlGeo.rotateX(Math.PI / 2);
      const cowl = new THREE.Mesh(cowlGeo, shared.matteBlackMat);
      cowl.position.set(0, 0.065, -0.22);
      g.add(cowl);

      // Lưới tản nhiệt trước + viền chrome + 2 cụm đèn pha hai bên
      const grilleShape = createRoundedRectShape(0.32, 0.085, 0.022);
      const grilleGeo = b.geo(
        new THREE.ExtrudeGeometry(grilleShape, {
          depth: 0.02,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.006,
          bevelSegments: 2,
        })
      );
      const grilleMat = b.stdMat({
        color: 0x161b24,
        map: textures.get('hexGrilleColor') ?? undefined,
        bumpMap: textures.get('hexGrilleBump') ?? undefined,
        bumpScale: 0.006,
        roughness: 0.42,
        metalness: 0.35,
      });
      const grille = new THREE.Mesh(grilleGeo, grilleMat);
      grille.position.set(0, -0.045, 0.272);
      g.add(grille);

      [-0.018, 0.018].forEach((y) => {
        const bar = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.29, 12)),
          shared.chromeMat
        );
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, -0.045 + y, 0.29);
        g.add(bar);
      });

      [-0.24, 0.24].forEach((x) => {
        const lampBezel = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.036, 0.042, 0.028, 20)),
          shared.darkTrimMat
        );
        lampBezel.rotation.x = Math.PI / 2;
        lampBezel.scale.set(1.65, 0.82, 1);
        lampBezel.position.set(x, -0.02, 0.268);
        const lampLens = new THREE.Mesh(
          b.geo(new THREE.SphereGeometry(0.032, 16, 12)),
          shared.clearLensMat
        );
        lampLens.scale.set(1.55, 0.72, 0.55);
        lampLens.position.set(x, -0.02, 0.28);
        g.add(lampBezel, lampLens);
      });

      // Khoang động cơ sâu tối bên trong
      const bayFloor = new THREE.Mesh(
        b.geo(new THREE.BoxGeometry(0.56, 0.09, 0.42)),
        shared.matteBlackMat
      );
      bayFloor.position.set(0, -0.1, -0.01);
      g.add(bayFloor);

      // Nắp động cơ có gân + cổ hút khí + két nước + ắc quy + bình nước làm mát
      const engShape = createRoundedRectShape(0.24, 0.22, 0.03);
      const engGeo = b.geo(
        new THREE.ExtrudeGeometry(engShape, {
          depth: 0.055,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelSegments: 3,
        })
      );
      engGeo.rotateX(Math.PI / 2);
      const engCover = new THREE.Mesh(
        engGeo,
        b.physMat({ color: 0x334155, metalness: 0.58, roughness: 0.34, clearcoat: 0.25 })
      );
      engCover.position.set(-0.02, 0.01, 0.0);
      g.add(engCover);

      // 4 ống cổ hút (intake runners) bằng TubeGeometry cong
      for (let i = 0; i < 4; i++) {
        const x = -0.09 + i * 0.05;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x, -0.01, -0.08),
          new THREE.Vector3(x, 0.032, -0.03),
          new THREE.Vector3(x, 0.018, 0.055),
        ]);
        g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(curve, 12, 0.011, 10, false)), shared.alloyMat));
      }

      // Két nước nhôm phía trước khoang máy & ống cao su nước làm mát
      const radiator = new THREE.Mesh(
        b.geo(new THREE.BoxGeometry(0.46, 0.075, 0.028)),
        shared.alloyMat
      );
      radiator.position.set(0, -0.02, 0.165);
      g.add(radiator);

      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.08, 0.005, 0.07),
        new THREE.Vector3(0.14, 0.025, 0.115),
        new THREE.Vector3(0.16, -0.01, 0.16),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(hoseCurve, 14, 0.012, 10, false)), shared.rubberMat));

      // Ắc quy 12V bên trái (có cọc đỏ/đen)
      const battery = new THREE.Mesh(
        b.geo(new THREE.BoxGeometry(0.12, 0.075, 0.1)),
        darkCladdingMat
      );
      battery.position.set(-0.2, -0.015, -0.06);
      const posTerm = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 12)),
        b.stdMat({ color: 0xdc2626, roughness: 0.4 })
      );
      posTerm.position.set(-0.17, 0.028, -0.035);
      g.add(battery, posTerm);

      // Bình nước phụ trong mờ + nắp vàng bên phải (khớp IMG_3737.jpg)
      const tank = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.032, 0.036, 0.065, 18)),
        b.physMat({ color: 0xf1f5f9, roughness: 0.25, transparent: true, opacity: 0.85 })
      );
      tank.position.set(0.2, -0.015, -0.02);
      const yellowCap = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 16)),
        b.stdMat({ color: 0xeab308, roughness: 0.32 })
      );
      yellowCap.position.set(0.2, 0.024, -0.02);
      g.add(tank, yellowCap);

      // Nắp ca-pô cong bo mép gắn bản lề phía sau (-Z)
      const hoodPivot = new THREE.Group();
      hoodPivot.position.set(0, 0.062, -0.2);
      g.add(hoodPivot);

      const hoodShape = new THREE.Shape();
      hoodShape.moveTo(-0.295, 0);
      hoodShape.lineTo(0.295, 0);
      hoodShape.quadraticCurveTo(0.305, 0.22, 0.255, 0.43);
      hoodShape.quadraticCurveTo(0, 0.47, -0.255, 0.43);
      hoodShape.quadraticCurveTo(-0.305, 0.22, -0.295, 0);
      const hoodGeo = b.geo(
        new THREE.ExtrudeGeometry(hoodShape, {
          depth: 0.018,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.012,
          bevelSegments: 4,
          curveSegments: 18,
        })
      );
      hoodGeo.rotateX(Math.PI / 2);
      const hoodLid = new THREE.Mesh(hoodGeo, shared.paintSilverMat);
      hoodLid.position.set(0, 0.01, 0.01);
      hoodPivot.add(hoodLid);

      // Tấm cách nhiệt tối màu mặt dưới nắp ca-pô + 2 đường gân dập nổi mặt trên
      const padShape = createRoundedRectShape(0.46, 0.32, 0.04);
      const padGeo = b.geo(new THREE.ShapeGeometry(padShape));
      padGeo.rotateX(Math.PI / 2);
      const underPad = new THREE.Mesh(padGeo, darkCladdingMat);
      underPad.position.set(0, -0.008, 0.22);
      hoodPivot.add(underPad);

      [-0.135, 0.135].forEach((x) => {
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x * 1.15, 0.018, 0.03),
          new THREE.Vector3(x, 0.025, 0.22),
          new THREE.Vector3(x * 0.82, 0.016, 0.41),
        ]);
        hoodPivot.add(
          new THREE.Mesh(b.geo(new THREE.TubeGeometry(ribCurve, 14, 0.009, 8, false)), shared.paintSilverMat)
        );
      });

      // 2 thanh chống thủy lực trái/phải tự co giãn theo góc mở nắp ca-pô
      const strutConfigs = [-0.265, 0.265].map((x) => {
        const strutGroup = new THREE.Group();
        const cyl = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.56, 12)),
          shared.matteBlackMat
        );
        cyl.position.y = 0.28;
        const rod = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.005, 0.005, 1, 12)),
          shared.chromeMat
        );
        strutGroup.add(rod, cyl);
        g.add(strutGroup);

        const tipLocal = new THREE.Object3D();
        tipLocal.position.set(x, -0.005, 0.24);
        hoodPivot.add(tipLocal);
        return {
          x,
          strutGroup,
          cyl,
          rod,
          base: new THREE.Vector3(x, 0.02, 0.09),
          tipLocal,
        };
      });

      const tipPos = new THREE.Vector3();
      const dirScratch = new THREE.Vector3();
      const anchor = makeAnchor(g, 0, 0.34, -0.04);

      return {
        group: g,
        anchor,
        update: (t) => {
          // Mở nâng mượt lộ rõ khoang động cơ rồi hạ nhẹ
          const wave = 0.5 + 0.5 * Math.sin(t * 1.25 - 0.3);
          const openAngle = 0.26 + wave * 0.68;
          hoodPivot.rotation.x = -openAngle;
          hoodPivot.updateMatrix();

          for (const sc of strutConfigs) {
            tipPos.copy(sc.tipLocal.position).applyMatrix4(hoodPivot.matrix);
            orientStrutBetween(sc.strutGroup, sc.rod, sc.base, tipPos, dirScratch, upAxis);
            const dist = sc.base.distanceTo(tipPos);
            sc.cyl.scale.y = Math.min(1, (dist * 0.55) / 0.56);
            sc.cyl.position.y = dist * 0.28;
          }
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #4 (IMG_3737.jpg) — 2. LOGO
     * Lưới tản nhiệt nan ngang đen bóng viền chrome + logo bầu dục kim loại bạc
     * (metalness: 0.92, roughness: 0.14) + vệt ánh sáng phản chiếu lướt qua.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'logo': {
      // Mép nắp ca-pô sơn tối cong phía trên lưới tản nhiệt
      const lipShape = new THREE.Shape();
      lipShape.moveTo(-0.34, 0);
      lipShape.quadraticCurveTo(0, 0.045, 0.34, 0);
      lipShape.lineTo(0.32, -0.045);
      lipShape.quadraticCurveTo(0, -0.015, -0.32, -0.045);
      lipShape.closePath();
      const lipGeo = b.geo(
        new THREE.ExtrudeGeometry(lipShape, {
          depth: 0.1,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelSegments: 3,
        })
      );
      lipGeo.translate(0, 0.145, -0.075);
      g.add(new THREE.Mesh(lipGeo, b.physMat({ color: 0x1e293b, metalness: 0.65, roughness: 0.2, clearcoat: 0.95 })));

      // Khung lưới tản nhiệt hình thang bo góc
      const frameShape = new THREE.Shape();
      frameShape.moveTo(-0.33, 0.115);
      frameShape.lineTo(0.33, 0.115);
      frameShape.quadraticCurveTo(0.35, 0.04, 0.29, -0.125);
      frameShape.quadraticCurveTo(0, -0.15, -0.29, -0.125);
      frameShape.quadraticCurveTo(-0.35, 0.04, -0.33, 0.115);
      const grilleBackGeo = b.geo(
        new THREE.ExtrudeGeometry(frameShape, {
          depth: 0.045,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelSegments: 3,
        })
      );
      grilleBackGeo.translate(0, 0, -0.03);
      const hexMat = b.stdMat({
        color: 0x131822,
        map: textures.get('hexGrilleColor') ?? undefined,
        bumpMap: textures.get('hexGrilleBump') ?? undefined,
        bumpScale: 0.012,
        roughness: 0.36,
        metalness: 0.42,
      });
      g.add(new THREE.Mesh(grilleBackGeo, hexMat));

      // Thanh viền chrome trên & dưới uốn cong theo lưới
      const logoSilverMat = b.physMat({
        color: 0xf1f5f9,
        metalness: 0.92,
        roughness: 0.14,
        clearcoat: 0.72,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.5,
      });

      const topBarCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.33, 0.11, 0.018),
        new THREE.Vector3(0, 0.122, 0.044),
        new THREE.Vector3(0.33, 0.11, 0.018),
      ]);
      const botBarCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.29, -0.12, 0.015),
        new THREE.Vector3(0, -0.132, 0.038),
        new THREE.Vector3(0.29, -0.12, 0.015),
      ]);
      g.add(
        new THREE.Mesh(b.geo(new THREE.TubeGeometry(topBarCurve, 24, 0.013, 12, false)), logoSilverMat),
        new THREE.Mesh(b.geo(new THREE.TubeGeometry(botBarCurve, 24, 0.01, 12, false)), logoSilverMat)
      );

      // 3 nan ngang đen bóng bo cong
      const glossBlackMat = b.physMat({
        color: 0x0f172a,
        metalness: 0.32,
        roughness: 0.16,
        clearcoat: 0.95,
        clearcoatRoughness: 0.08,
      });
      [-0.062, 0.0, 0.062].forEach((y) => {
        const slatCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.31, y, 0.014),
          new THREE.Vector3(0, y, 0.04),
          new THREE.Vector3(0.31, y, 0.014),
        ]);
        g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(slatCurve, 20, 0.012, 10, false)), glossBlackMat));
      });

      // Huy hiệu bầu dục kim loại bạc chính giữa (khớp ảnh IMG_3737.jpg)
      const emblem = new THREE.Group();
      emblem.position.set(0, 0.005, 0.056);

      const baseBacking = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.102, 0.106, 0.022, 36)),
        glossBlackMat
      );
      baseBacking.rotation.x = Math.PI / 2;
      baseBacking.scale.set(1.36, 0.92, 1);

      const outerOval = new THREE.Mesh(
        b.geo(new THREE.TorusGeometry(0.098, 0.014, 16, 44)),
        logoSilverMat
      );
      outerOval.scale.set(1.36, 0.92, 1);
      outerOval.position.z = 0.009;

      const verticalOval = new THREE.Mesh(
        b.geo(new THREE.TorusGeometry(0.055, 0.011, 14, 34)),
        logoSilverMat
      );
      verticalOval.scale.set(0.54, 1.54, 0.9);
      verticalOval.position.set(0, -0.002, 0.013);

      const horizontalOval = new THREE.Mesh(
        b.geo(new THREE.TorusGeometry(0.064, 0.01, 14, 34)),
        logoSilverMat
      );
      horizontalOval.scale.set(1.38, 0.42, 0.9);
      horizontalOval.position.set(0, 0.036, 0.015);

      emblem.add(baseBacking, outerOval, verticalOval, horizontalOval);
      g.add(emblem);

      // Dải ánh sáng phản chiếu mảnh lướt nhẹ qua bề mặt logo & viền chrome
      const glintMat = b.mat(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.35,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const glintPlane = new THREE.Mesh(b.geo(new THREE.PlaneGeometry(0.055, 0.26)), glintMat);
      glintPlane.rotation.z = -0.32;
      glintPlane.position.set(-0.28, 0, 0.088);
      g.add(glintPlane);

      const anchor = makeAnchor(g, 0, 0.2, 0.06);
      return {
        group: g,
        anchor,
        update: (t) => {
          const cycle = (t * 0.55) % 1;
          glintPlane.position.x = -0.34 + cycle * 0.68;
          glintMat.opacity = Math.sin(cycle * Math.PI) * 0.38;
          g.rotation.y = Math.sin(t * 0.95) * 0.16;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #5 (IMG_3738.jpg) — 3. HEADLIGHT
     * Cụm đèn pha gắn trên góc thân xe xanh dương, vỏ đèn bo cong, chóa phản xạ,
     * bi cầu projector/LED, thấu kính clearcoat/transmission & chùm sáng bật nhịp.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'headlight': {
      g.rotation.y = 0.22;

      // Góc thân xe xanh dương (fender + mép ca-pô + góc lưới tản nhiệt)
      const bodyCornerShape = new THREE.Shape();
      bodyCornerShape.moveTo(-0.36, -0.15);
      bodyCornerShape.lineTo(0.32, -0.16);
      bodyCornerShape.quadraticCurveTo(0.38, 0.0, 0.33, 0.16);
      bodyCornerShape.lineTo(-0.34, 0.17);
      bodyCornerShape.quadraticCurveTo(-0.39, 0.02, -0.36, -0.15);
      const bodyGeo = b.geo(
        new THREE.ExtrudeGeometry(bodyCornerShape, {
          depth: 0.16,
          bevelEnabled: true,
          bevelThickness: 0.024,
          bevelSize: 0.02,
          bevelSegments: 4,
        })
      );
      bodyGeo.translate(0, 0, -0.16);
      g.add(new THREE.Mesh(bodyGeo, paintDeepBlueMat));

      // Mép lưới tản nhiệt đen ở góc trong bên trái (khớp IMG_3738.jpg)
      const sideGrille = new THREE.Mesh(
        b.geo(new THREE.BoxGeometry(0.11, 0.16, 0.05)),
        shared.matteBlackMat
      );
      sideGrille.position.set(-0.32, -0.02, 0.01);
      sideGrille.rotation.y = -0.25;
      g.add(sideGrille);

      // Vỏ cụm đèn pha bo cong vuốt ngược (swept-back contour)
      const lampShape = new THREE.Shape();
      lampShape.moveTo(-0.24, -0.068);
      lampShape.quadraticCurveTo(-0.02, -0.095, 0.24, -0.052);
      lampShape.quadraticCurveTo(0.32, 0.01, 0.25, 0.082);
      lampShape.quadraticCurveTo(0.02, 0.095, -0.23, 0.04);
      lampShape.quadraticCurveTo(-0.27, -0.015, -0.24, -0.068);

      const housingGeo = b.geo(
        new THREE.ExtrudeGeometry(lampShape, {
          depth: 0.095,
          bevelEnabled: true,
          bevelThickness: 0.016,
          bevelSize: 0.012,
          bevelSegments: 4,
          curveSegments: 24,
        })
      );
      housingGeo.translate(0, 0, -0.03);
      g.add(new THREE.Mesh(housingGeo, shared.darkTrimMat));

      // 2 chóa phản xạ chrome parabol tạo bằng LatheGeometry
      const bowlPts = [
        new THREE.Vector2(0.012, 0),
        new THREE.Vector2(0.036, 0.012),
        new THREE.Vector2(0.058, 0.036),
        new THREE.Vector2(0.064, 0.058),
      ];
      const reflectorGeo = b.geo(new THREE.LatheGeometry(bowlPts, 28));
      reflectorGeo.rotateX(Math.PI / 2);

      const lowBeamBowl = new THREE.Mesh(reflectorGeo, shared.chromeMat);
      lowBeamBowl.position.set(0.095, 0.006, 0.018);
      const highBeamBowl = new THREE.Mesh(reflectorGeo, shared.chromeMat);
      highBeamBowl.scale.setScalar(0.8);
      highBeamBowl.position.set(-0.095, -0.008, 0.018);
      g.add(lowBeamBowl, highBeamBowl);

      // Bi cầu Projector phát sáng + bóng đèn pha trong
      const projectorGlowMat = b.physMat({
        color: 0xffffff,
        emissive: 0xe0f2fe,
        emissiveIntensity: 2.2,
        roughness: 0.05,
        clearcoat: 1.0,
      });
      const highBeamMat = b.physMat({
        color: 0xfffbeb,
        emissive: 0xfef08a,
        emissiveIntensity: 1.4,
        roughness: 0.1,
        clearcoat: 1.0,
      });
      const projectorLens = new THREE.Mesh(
        b.geo(new THREE.SphereGeometry(0.044, 24, 18)),
        projectorGlowMat
      );
      projectorLens.scale.set(1, 1, 0.7);
      projectorLens.position.set(0.095, 0.006, 0.068);
      const projectorBezel = new THREE.Mesh(
        b.geo(new THREE.TorusGeometry(0.048, 0.008, 12, 28)),
        shared.chromeMat
      );
      projectorBezel.position.set(0.095, 0.006, 0.072);

      const innerBulb = new THREE.Mesh(
        b.geo(new THREE.SphereGeometry(0.028, 18, 14)),
        highBeamMat
      );
      innerBulb.position.set(-0.095, -0.008, 0.056);
      g.add(projectorLens, projectorBezel, innerBulb);

      // Dải LED DRL chữ L bo theo viền dưới và mép ngoài đèn
      const drlCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.21, -0.052, 0.074),
        new THREE.Vector3(0.02, -0.072, 0.078),
        new THREE.Vector3(0.22, -0.036, 0.074),
        new THREE.Vector3(0.245, 0.035, 0.068),
      ]);
      const drlMat = b.stdMat({
        color: 0xffffff,
        emissive: 0xbae6fd,
        emissiveIntensity: 1.8,
      });
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(drlCurve, 24, 0.009, 10, false)), drlMat));

      // Thấu kính polycarbonate trong suốt có clearcoat & transmission
      const coverGeo = b.geo(
        new THREE.ExtrudeGeometry(lampShape, {
          depth: 0.018,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.008,
          bevelSegments: 4,
          curveSegments: 24,
        })
      );
      coverGeo.translate(0, 0, 0.076);
      const outerGlassMat = b.physMat({
        color: 0xf8fafc,
        metalness: 0.05,
        roughness: 0.04,
        transmission: 0.72,
        thickness: 0.04,
        ior: 1.49,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        transparent: true,
        opacity: 0.45,
        envMapIntensity: 1.5,
      });
      g.add(new THREE.Mesh(coverGeo, outerGlassMat));

      // Chùm sáng đèn pha mềm hình nón tỏa phía trước
      const beamConeMat = b.mat(
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const beamCone = new THREE.Mesh(
        b.geo(new THREE.ConeGeometry(0.145, 0.34, 24, 1, true)),
        beamConeMat
      );
      beamCone.rotation.x = -Math.PI / 2;
      beamCone.position.set(0.095, 0.006, 0.255);
      g.add(beamCone);

      const anchor = makeAnchor(g, 0.02, 0.2, 0.06);
      return {
        group: g,
        anchor,
        update: (t) => {
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
          projectorGlowMat.emissiveIntensity = 1.2 + pulse * 2.1;
          highBeamMat.emissiveIntensity = 0.7 + pulse * 1.4;
          drlMat.emissiveIntensity = 1.3 + pulse * 0.8;
          beamConeMat.opacity = 0.08 + pulse * 0.22;
          beamCone.scale.set(0.88 + pulse * 0.22, 0.92 + pulse * 0.18, 0.88 + pulse * 0.22);
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #5 (IMG_3738.jpg) — 4. FRONT BUMPER
     * Cản trước xanh dương đậm có lưới tản nhiệt tổ ong cỡ lớn, khung biển số trắng,
     * 2 hốc đèn gầm hai bên & vết móp/xước nhỏ tinh tế ở góc dưới cản (va chạm).
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'bumper': {
      // Thân cản trước cong khí động học (bevel mềm mượt)
      const bumperShape = new THREE.Shape();
      bumperShape.moveTo(-0.36, -0.105);
      bumperShape.quadraticCurveTo(-0.4, 0.02, -0.34, 0.12);
      bumperShape.lineTo(-0.2, 0.135);
      bumperShape.quadraticCurveTo(0, 0.115, 0.2, 0.135);
      bumperShape.lineTo(0.34, 0.12);
      bumperShape.quadraticCurveTo(0.4, 0.02, 0.36, -0.105);
      bumperShape.quadraticCurveTo(0, -0.138, -0.36, -0.105);
      const bumperGeo = b.geo(
        new THREE.ExtrudeGeometry(bumperShape, {
          depth: 0.12,
          bevelEnabled: true,
          bevelThickness: 0.032,
          bevelSize: 0.024,
          bevelSegments: 5,
          curveSegments: 24,
        })
      );
      bumperGeo.translate(0, 0, -0.07);
      const bumperMat = paintDeepBlueMat.clone();
      b.mat(bumperMat);
      const bumperBody = new THREE.Mesh(bumperGeo, bumperMat);
      g.add(bumperBody);

      // Môi cản dưới màu đen nhám
      const chinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.33, -0.125, 0.035),
        new THREE.Vector3(0, -0.145, 0.078),
        new THREE.Vector3(0.33, -0.125, 0.035),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(chinCurve, 22, 0.014, 10, false)), darkCladdingMat));

      // Lưới tản nhiệt tổ ong cỡ lớn ở giữa (tầng trên + tầng dưới)
      const hexMat = b.stdMat({
        color: 0x131822,
        map: textures.get('hexGrilleColor') ?? undefined,
        bumpMap: textures.get('hexGrilleBump') ?? undefined,
        bumpScale: 0.01,
        roughness: 0.45,
        metalness: 0.3,
      });
      const upperGrilleShape = createRoundedRectShape(0.38, 0.068, 0.018);
      const upperGrille = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(upperGrilleShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 })),
        hexMat
      );
      upperGrille.position.set(0, 0.056, 0.066);

      const lowerGrilleShape = createRoundedRectShape(0.4, 0.088, 0.02);
      const lowerGrille = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(lowerGrilleShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 })),
        hexMat
      );
      lowerGrille.position.set(0, -0.048, 0.068);
      g.add(upperGrille, lowerGrille);

      // Khung biển số trắng ở giữa cản (khớp IMG_3738.jpg)
      const plateMat = b.stdMat({
        color: 0xffffff,
        map: textures.get('licensePlateMap') ?? undefined,
        roughness: 0.28,
        metalness: 0.1,
      });
      const plate = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.175, 0.062, 0.008), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 })),
        plateMat
      );
      plate.position.set(0, 0.002, 0.088);
      g.add(plate);

      // 2 hốc đèn sương mù hai bên
      const fogMat = b.physMat({
        color: 0xfefce8,
        emissive: 0xfef08a,
        emissiveIntensity: 0.75,
        roughness: 0.08,
        clearcoat: 1.0,
      });
      [-0.295, 0.295].forEach((x) => {
        const housing = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.036, 0.044, 0.028, 20)),
          darkCladdingMat
        );
        housing.rotation.x = Math.PI / 2;
        housing.scale.set(1.25, 1.0, 1);
        housing.position.set(x, -0.042, 0.068);
        const bezel = new THREE.Mesh(
          b.geo(new THREE.TorusGeometry(0.026, 0.006, 10, 22)),
          shared.chromeMat
        );
        bezel.position.set(x, -0.042, 0.083);
        const lens = new THREE.Mesh(
          b.geo(new THREE.SphereGeometry(0.022, 16, 12)),
          fogMat
        );
        lens.scale.set(1, 1, 0.45);
        lens.position.set(x, -0.042, 0.08);
        g.add(housing, bezel, lens);
      });

      // Vết móp & xước va chạm tinh tế ở góc dưới bên phải cản (khớp mũi tên trên IMG_3738.jpg)
      const scuffMat = b.stdMat({
        map: textures.get('bumperScuffMap') ?? undefined,
        transparent: true,
        opacity: 0.92,
        roughness: 0.85,
        metalness: 0.05,
        depthWrite: false,
      });
      const scuffDecal = new THREE.Mesh(b.geo(new THREE.PlaneGeometry(0.145, 0.085)), scuffMat);
      scuffDecal.position.set(0.245, -0.095, 0.085);
      scuffDecal.rotation.y = 0.22;
      scuffDecal.rotation.x = 0.16;
      g.add(scuffDecal);

      // Vòng nhấn sáng vùng hư hỏng nhẹ ở góc dưới cản
      const dentGlowMat = b.mat(
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const dentRing = new THREE.Mesh(b.geo(new THREE.RingGeometry(0.052, 0.064, 32)), dentGlowMat);
      dentRing.position.set(0.248, -0.095, 0.09);
      dentRing.rotation.y = 0.22;
      dentRing.rotation.x = 0.16;
      g.add(dentRing);

      const anchor = makeAnchor(g, 0, 0.19, 0.06);
      return {
        group: g,
        anchor,
        update: (t) => {
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
          dentGlowMat.opacity = 0.2 + pulse * 0.65;
          dentRing.scale.setScalar(0.92 + pulse * 0.16);
          bumperMat.emissive.setHex(0x1d4ed8);
          bumperMat.emissiveIntensity = 0.04 + pulse * 0.12;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #6 (IMG_3739.jpg) — 5. INDICATOR
     * Cụm vỏ gương chiếu hậu màu tối có dải đèn xi-nhan trong suốt tích hợp
     * nháy nhịp màu vàng cam (hổ phách) rõ nét.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'indicator': {
      g.rotation.y = 0.22;

      // Chân đế & phần cột cửa gắn gương màu tối
      const baseMountShape = createRoundedRectShape(0.12, 0.18, 0.03);
      const baseMount = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(baseMountShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 3 })),
        darkCladdingMat
      );
      baseMount.position.set(-0.27, -0.02, -0.04);
      g.add(baseMount);

      const stalkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, -0.04, -0.01),
        new THREE.Vector3(-0.14, -0.02, 0.01),
        new THREE.Vector3(-0.07, 0.0, 0.0),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(stalkCurve, 12, 0.028, 12, false)), darkCladdingMat));

      // Vỏ gương chiếu hậu khí động học màu xám đen đậm (khớp IMG_3739.jpg)
      const capShape = new THREE.Shape();
      capShape.moveTo(-0.12, -0.075);
      capShape.quadraticCurveTo(0.06, -0.095, 0.23, -0.062);
      capShape.quadraticCurveTo(0.28, -0.015, 0.25, 0.072);
      capShape.quadraticCurveTo(0.1, 0.115, -0.1, 0.088);
      capShape.quadraticCurveTo(-0.16, 0.01, -0.12, -0.075);
      const capGeo = b.geo(
        new THREE.ExtrudeGeometry(capShape, {
          depth: 0.12,
          bevelEnabled: true,
          bevelThickness: 0.034,
          bevelSize: 0.024,
          bevelSegments: 5,
          curveSegments: 24,
        })
      );
      capGeo.translate(0.03, 0, -0.085);
      const darkMetallicCapMat = b.physMat({
        color: 0x334155,
        metalness: 0.65,
        roughness: 0.24,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.25,
      });
      g.add(new THREE.Mesh(capGeo, darkMetallicCapMat));

      // Rãnh chứa dải đèn xi-nhan trên mặt ngoài vỏ gương
      const recessShape = createRoundedRectShape(0.32, 0.064, 0.022);
      const recess = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(recessShape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 })),
        shared.chromeMat
      );
      recess.position.set(0.085, 0.0, 0.044);
      g.add(recess);

      // Lõi LED hổ phách nhấp nháy rõ nét
      const amberCoreMat = b.physMat({
        color: 0xf59e0b,
        emissive: 0xff8c00,
        emissiveIntensity: 0.25,
        roughness: 0.14,
        clearcoat: 1.0,
      });
      const ledStrip = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.29, 0.046, 0.016), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2 })),
        amberCoreMat
      );
      ledStrip.position.set(0.09, 0.0, 0.056);
      g.add(ledStrip);

      // Thấu kính xi-nhan trong suốt có các gân khuếch tán quang học
      const lensOverlay = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.325, 0.066, 0.022), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3 })),
        shared.clearLensMat
      );
      lensOverlay.position.set(0.085, 0.0, 0.068);
      g.add(lensOverlay);

      for (let i = -4; i <= 4; i++) {
        const flute = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.003, 0.003, 0.052, 8)),
          shared.clearLensMat
        );
        flute.position.set(0.09 + i * 0.032, 0.0, 0.089);
        g.add(flute);
      }

      // Quầng sáng hổ phách dịu tỏa ra khi đèn bật
      const haloMat = b.mat(
        new THREE.MeshBasicMaterial({
          color: 0xffa726,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const halo = new THREE.Mesh(b.geo(new THREE.PlaneGeometry(0.42, 0.16)), haloMat);
      halo.position.set(0.09, 0, 0.1);
      g.add(halo);

      const anchor = makeAnchor(g, 0.08, 0.18, 0.08);
      return {
        group: g,
        anchor,
        update: (t) => {
          // Nhịp xi-nhan thực tế (~1.3Hz, bật sáng rõ rồi tắt dứt khoát)
          const phase = (t * 1.35) % 1;
          const intensity = phase < 0.48 ? 1 : Math.max(0, 1 - (phase - 0.48) * 9);
          amberCoreMat.emissiveIntensity = 0.16 + intensity * 3.1;
          haloMat.opacity = intensity * 0.34;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #6 (IMG_3739.jpg) — 6. WING
     * Tấm chắn bùn trước (vè trước) sơn xanh dương cong ôm một phần hốc bánh trước,
     * góc trước nối cụm đèn pha, trên bề mặt vè có vết xước sơn nhỏ rõ nét.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'wing': {
      // Tấm vè trước xanh dương khoét cong hốc bánh xe (khớp góc ảnh IMG_3739.jpg)
      const wShape = new THREE.Shape();
      wShape.moveTo(-0.34, -0.14);
      wShape.lineTo(-0.14, -0.14);
      wShape.absarc(0.08, -0.14, 0.195, Math.PI, 0.08, true);
      wShape.lineTo(0.35, -0.11);
      wShape.lineTo(0.35, 0.12);
      wShape.quadraticCurveTo(0.06, 0.175, -0.26, 0.115);
      wShape.quadraticCurveTo(-0.34, 0.03, -0.34, -0.14);

      const wGeo = b.geo(
        new THREE.ExtrudeGeometry(wShape, {
          depth: 0.075,
          bevelEnabled: true,
          bevelThickness: 0.024,
          bevelSize: 0.018,
          bevelSegments: 5,
          curveSegments: 28,
        })
      );
      wGeo.translate(0, 0, -0.04);
      g.add(new THREE.Mesh(wGeo, paintDeepBlueMat));

      // Đường gân dập nổi khí động học chạy dọc phía trên vòm bánh
      const creaseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.26, 0.04, 0.056),
        new THREE.Vector3(0.06, 0.095, 0.062),
        new THREE.Vector3(0.33, 0.06, 0.054),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(creaseCurve, 20, 0.008, 8, false)), paintDeepBlueMat));

      // Góc cụm đèn pha trước nối vào mép trái của tấm chắn bùn
      const hlCornerShape = new THREE.Shape();
      hlCornerShape.moveTo(-0.35, 0.01);
      hlCornerShape.quadraticCurveTo(-0.26, 0.01, -0.19, 0.075);
      hlCornerShape.quadraticCurveTo(-0.25, 0.13, -0.35, 0.12);
      hlCornerShape.closePath();
      const hlCornerGeo = b.geo(
        new THREE.ExtrudeGeometry(hlCornerShape, {
          depth: 0.06,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.008,
          bevelSegments: 3,
        })
      );
      hlCornerGeo.translate(0, 0, -0.01);
      g.add(new THREE.Mesh(hlCornerGeo, shared.chromeMat));
      const hlGlass = new THREE.Mesh(hlCornerGeo, shared.clearLensMat);
      hlGlass.position.z = 0.012;
      g.add(hlGlass);

      // Một phần bánh xe + mâm hợp kim nằm gọn bên trong hốc vè
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(0.08, -0.14, -0.035);
      const tyre = new THREE.Mesh(createLatheTyreGeometry(b, 0.172, 0.105, 0.1), rubberTreadMat);
      const rim = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.092, 24)),
        shared.alloyMat
      );
      rim.rotation.x = Math.PI / 2;
      wheelGroup.add(tyre, rim);
      for (let i = 0; i < 5; i++) {
        const sp = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.012, 0.016, 0.19, 8)),
          shared.chromeMat
        );
        sp.rotation.z = (i * Math.PI) / 5;
        sp.position.z = 0.044;
        wheelGroup.add(sp);
      }
      g.add(wheelGroup);

      // Vết xước sơn nhỏ rõ nét ngay phía trước hốc bánh ("small scratch on the front wing")
      const scratchMat = b.stdMat({
        map: textures.get('wingScratchMap') ?? undefined,
        transparent: true,
        opacity: 0.96,
        roughness: 0.4,
        metalness: 0.35,
        depthWrite: false,
      });
      const scratchDecal = new THREE.Mesh(b.geo(new THREE.PlaneGeometry(0.17, 0.075)), scratchMat);
      scratchDecal.position.set(-0.155, -0.025, 0.062);
      scratchDecal.rotation.z = -0.08;
      g.add(scratchDecal);

      const anchor = makeAnchor(g, -0.04, 0.21, 0.05);
      return {
        group: g,
        anchor,
        update: (t) => {
          // Xoay nhẹ lấy góc phản xạ ánh sáng làm nổi bật đường cong vè và vết xước
          g.rotation.y = -0.18 + Math.sin(t * 1.15) * 0.24;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #7 (IMG_3740.jpg) — 7. WHEEL ARCH
     * Phần hông xe xám bạc có vòm bánh xe cong + viền ốp nhựa đen sần ôm bánh,
     * kèm texture rỉ sét nhẹ bám dọc mép vòm bánh ("Rust has started to appear...").
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'wheelArch': {
      // Mảng hông thân xe màu xám bạc có khoét vòm bánh cong mượt
      const flankShape = new THREE.Shape();
      flankShape.moveTo(-0.36, -0.14);
      flankShape.lineTo(-0.22, -0.14);
      flankShape.absarc(0.02, -0.14, 0.225, Math.PI, 0, true);
      flankShape.lineTo(0.36, -0.14);
      flankShape.lineTo(0.36, 0.14);
      flankShape.quadraticCurveTo(0, 0.19, -0.34, 0.13);
      flankShape.closePath();

      const flankGeo = b.geo(
        new THREE.ExtrudeGeometry(flankShape, {
          depth: 0.075,
          bevelEnabled: true,
          bevelThickness: 0.02,
          bevelSize: 0.015,
          bevelSegments: 4,
          curveSegments: 32,
        })
      );
      flankGeo.translate(0, 0, -0.055);
      g.add(new THREE.Mesh(flankGeo, paintMetallicGreyMat));

      // Viền ốp nhựa đen sần dày ôm quanh vòm bánh xe (khớp IMG_3740.jpg)
      const claddingMat = b.stdMat({
        color: 0x20252d,
        roughness: 0.88,
        metalness: 0.06,
        envMapIntensity: 0.65,
      });
      const cladding = new THREE.Mesh(
        b.geo(new THREE.TorusGeometry(0.232, 0.028, 16, 40, Math.PI)),
        claddingMat
      );
      cladding.position.set(0.02, -0.14, 0.032);
      g.add(cladding);

      // Tấm lót hốc bánh tối bên trong
      const liner = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.225, 0.225, 0.14, 32, 1, true, 0, Math.PI)),
        shared.matteBlackMat
      );
      liner.rotation.z = Math.PI / 2;
      liner.rotation.y = Math.PI / 2;
      liner.position.set(0.02, -0.14, -0.055);
      g.add(liner);

      // Dải texture rỉ sét nhẹ bám dọc mép sơn ngay sát viền vòm bánh
      const rustArcGeo = b.geo(new THREE.RingGeometry(0.242, 0.295, 36, 1, 0.15, Math.PI - 0.3));
      const rustMat = b.stdMat({
        map: textures.get('rustEdgeMap') ?? undefined,
        transparent: true,
        opacity: 0.94,
        roughness: 0.92,
        metalness: 0.1,
        depthWrite: false,
      });
      const rustStrip = new THREE.Mesh(rustArcGeo, rustMat);
      rustStrip.position.set(0.02, -0.14, 0.043);
      g.add(rustStrip);

      // Đường ánh sáng nhấn nhẹ dọc viền vòm bánh
      const archHighlightMat = b.mat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        })
      );
      const archGlow = new THREE.Mesh(
        b.geo(new THREE.TorusGeometry(0.256, 0.0055, 8, 36, Math.PI)),
        archHighlightMat
      );
      archGlow.position.set(0.02, -0.14, 0.052);
      g.add(archGlow);

      // Phần bánh xe với gai lốp nổi quay chậm bên dưới vòm
      const wheel = new THREE.Group();
      wheel.position.set(0.02, -0.145, -0.02);
      const tyre = new THREE.Mesh(createLatheTyreGeometry(b, 0.185, 0.115, 0.115), rubberTreadMat);
      const rim = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.118, 0.118, 0.102, 24)),
        shared.alloyMat
      );
      rim.rotation.x = Math.PI / 2;
      wheel.add(tyre, rim);
      for (let i = 0; i < 5; i++) {
        const sp = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.012, 0.016, 0.205, 8)),
          shared.chromeMat
        );
        sp.rotation.z = (i * Math.PI) / 5;
        sp.position.z = 0.05;
        wheel.add(sp);
      }
      g.add(wheel);

      const anchor = makeAnchor(g, 0.02, 0.2, 0.05);
      return {
        group: g,
        anchor,
        update: (t) => {
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
          archHighlightMat.opacity = 0.16 + pulse * 0.58;
          claddingMat.emissive.setHex(0x9a3412);
          claddingMat.emissiveIntensity = pulse * 0.16;
          wheel.rotation.z = -t * 1.1;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #7 (IMG_3740.jpg) — 8. SILL
     * Góc khung cửa đang mở lộ bậc ngưỡng cửa có thanh nẹp kim loại xước bạc,
     * viền gioăng cao su đen & mép sàn/ghế cabin tối màu bên trong.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'sill': {
      g.rotation.y = -0.32;

      // Mặt cắt bậc ngưỡng cửa sơn bạc bo bậc 2 tầng (ExtrudeGeometry mặt cắt ngang)
      const sillSection = new THREE.Shape();
      sillSection.moveTo(-0.15, -0.11);
      sillSection.lineTo(0.14, -0.11);
      sillSection.quadraticCurveTo(0.17, -0.05, 0.15, 0.0);
      sillSection.lineTo(0.05, 0.015);
      sillSection.lineTo(0.02, 0.045);
      sillSection.lineTo(-0.15, 0.045);
      sillSection.closePath();

      const sillGeo = b.geo(
        new THREE.ExtrudeGeometry(sillSection, {
          depth: 0.62,
          bevelEnabled: true,
          bevelThickness: 0.016,
          bevelSize: 0.012,
          bevelSegments: 4,
        })
      );
      sillGeo.rotateY(Math.PI / 2);
      sillGeo.translate(-0.31, -0.02, 0);
      g.add(new THREE.Mesh(sillGeo, shared.paintSilverMat));

      // 2 trụ khung cửa cong đứng hai đầu (cột A & cột B) tạo khung cửa đang mở
      [-0.31, 0.31].forEach((x) => {
        const jambShape = createRoundedRectShape(0.08, 0.26, 0.022);
        const jambGeo = b.geo(
          new THREE.ExtrudeGeometry(jambShape, {
            depth: 0.11,
            bevelEnabled: true,
            bevelThickness: 0.012,
            bevelSize: 0.01,
            bevelSegments: 3,
          })
        );
        jambGeo.translate(x, 0.05, -0.06);
        g.add(new THREE.Mesh(jambGeo, shared.paintSilverMat));
      });

      // Thanh nẹp bậc cửa kim loại phay xước bạc (brushed aluminum scuff plate)
      const brushedMat = b.physMat({
        color: 0xe2e8f0,
        map: textures.get('brushedMetalColor') ?? undefined,
        bumpMap: textures.get('brushedMetalBump') ?? undefined,
        bumpScale: 0.006,
        metalness: 0.88,
        roughness: 0.24,
        clearcoat: 0.38,
        envMapIntensity: 1.35,
      });
      const scuffShape = createRoundedRectShape(0.52, 0.11, 0.018);
      const scuffGeo = b.geo(
        new THREE.ExtrudeGeometry(scuffShape, {
          depth: 0.014,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.004,
          bevelSegments: 2,
        })
      );
      scuffGeo.rotateX(Math.PI / 2);
      const scuffPlate = new THREE.Mesh(scuffGeo, brushedMat);
      scuffPlate.position.set(0, 0.022, 0.078);
      g.add(scuffPlate);

      // Gioăng cao su đen chạy liên tục ôm quanh mép cửa bằng TubeGeometry
      const sealCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.27, 0.18, -0.02),
        new THREE.Vector3(-0.26, 0.038, -0.005),
        new THREE.Vector3(0, 0.036, 0.0),
        new THREE.Vector3(0.26, 0.038, -0.005),
        new THREE.Vector3(0.27, 0.18, -0.02),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(sealCurve, 32, 0.015, 10, false)), shared.rubberMat));

      // Mép sàn thảm tối + ray trượt ghế & góc đệm ghế cabin bên trong (khớp IMG_3740.jpg)
      const carpetMat = b.stdMat({ color: 0x181c24, roughness: 0.96, metalness: 0.02 });
      const cabinFloor = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.58, 0.03, 0.22)), carpetMat);
      cabinFloor.position.set(0, 0.022, -0.14);
      const seatRail = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.36, 0.02, 0.026)), shared.matteBlackMat);
      seatRail.position.set(0.02, 0.044, -0.12);
      const seatShape = createRoundedRectShape(0.34, 0.16, 0.04);
      const seatGeo = b.geo(
        new THREE.ExtrudeGeometry(seatShape, {
          depth: 0.075,
          bevelEnabled: true,
          bevelThickness: 0.022,
          bevelSize: 0.018,
          bevelSegments: 3,
        })
      );
      seatGeo.rotateX(Math.PI / 2);
      const seatEdge = new THREE.Mesh(
        seatGeo,
        b.stdMat({ color: 0x2b3240, roughness: 0.9, metalness: 0.04 })
      );
      seatEdge.position.set(0.03, 0.135, -0.18);
      g.add(cabinFloor, seatRail, seatEdge);

      // Dải sáng nhấn thanh nẹp bậc cửa
      const sheenMat = b.mat(
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const sheen = new THREE.Mesh(b.geo(new THREE.PlaneGeometry(0.08, 0.115)), sheenMat);
      sheen.rotation.x = -Math.PI / 2;
      sheen.position.set(-0.2, 0.032, 0.078);
      g.add(sheen);

      const anchor = makeAnchor(g, 0, 0.17, 0.07);
      return {
        group: g,
        anchor,
        update: (t) => {
          const sweep = (t * 0.65) % 1;
          sheen.position.x = -0.24 + sweep * 0.48;
          sheenMat.opacity = Math.sin(sweep * Math.PI) * 0.42;
          brushedMat.emissive.setHex(0x38bdf8);
          brushedMat.emissiveIntensity = 0.05 + (0.5 + 0.5 * Math.sin(t * 2.2)) * 0.18;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #8 (IMG_3741.jpg) — 9. TYRE
     * Bánh xe hoàn chỉnh với lốp cao su đen bo tròn (LatheGeometry) có CanvasTexture
     * vân/gai rãnh sâu (bumpMap), mâm hợp kim đa chấu bạc đặt trong hốc bánh xám.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'tyre': {
      g.rotation.y = -0.4;

      // Hốc bánh xe xám ôm phía sau/trên bánh xe (tạo bối cảnh khớp IMG_3741.jpg)
      const fenderShape = new THREE.Shape();
      fenderShape.moveTo(-0.34, -0.06);
      fenderShape.lineTo(-0.25, -0.06);
      fenderShape.absarc(0, -0.02, 0.255, Math.PI, 0, true);
      fenderShape.lineTo(0.34, -0.06);
      fenderShape.lineTo(0.34, 0.25);
      fenderShape.lineTo(-0.34, 0.25);
      fenderShape.closePath();
      const fenderGeo = b.geo(
        new THREE.ExtrudeGeometry(fenderShape, {
          depth: 0.09,
          bevelEnabled: true,
          bevelThickness: 0.016,
          bevelSize: 0.014,
          bevelSegments: 3,
          curveSegments: 32,
        })
      );
      fenderGeo.translate(0, 0.02, -0.125);
      g.add(new THREE.Mesh(fenderGeo, paintMetallicGreyMat));

      const wheelSpin = new THREE.Group();
      wheelSpin.position.set(0, -0.005, 0.01);
      g.add(wheelSpin);

      // Lốp cao su bo tròn bằng LatheGeometry + bumpMap vân gai rãnh sâu
      const tyreGeo = createLatheTyreGeometry(b, 0.228, 0.146, 0.155);
      const tyreMesh = new THREE.Mesh(tyreGeo, rubberTreadMat);
      wheelSpin.add(tyreMesh);

      // Viền gân bảo vệ hông lốp
      [-0.072, 0.072].forEach((z) => {
        const rimGuard = new THREE.Mesh(
          b.geo(new THREE.TorusGeometry(0.156, 0.01, 10, 36)),
          shared.rubberMat
        );
        rimGuard.position.z = z;
        wheelSpin.add(rimGuard);
      });

      // Lòng mâm hợp kim + đĩa phanh + kẹp phanh bên trong
      const barrel = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.148, 0.148, 0.14, 32, 1, true)),
        shared.darkTrimMat
      );
      barrel.rotation.x = Math.PI / 2;
      const outerLip = new THREE.Mesh(
        b.geo(new THREE.TorusGeometry(0.145, 0.012, 12, 36)),
        shared.alloyMat
      );
      outerLip.position.z = 0.068;
      const brakeDisc = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.108, 0.108, 0.016, 28)),
        b.physMat({ color: 0x94a3b8, metalness: 0.86, roughness: 0.32 })
      );
      brakeDisc.rotation.x = Math.PI / 2;
      brakeDisc.position.z = 0.015;
      wheelSpin.add(barrel, outerLip, brakeDisc);

      // 10 nan chấu mâm hợp kim bạc vát thon (khớp IMG_3741.jpg)
      const spokeShape = new THREE.Shape();
      spokeShape.moveTo(-0.013, 0.025);
      spokeShape.lineTo(0.013, 0.025);
      spokeShape.lineTo(0.019, 0.142);
      spokeShape.lineTo(-0.019, 0.142);
      spokeShape.closePath();
      const spokeGeo = b.geo(
        new THREE.ExtrudeGeometry(spokeShape, {
          depth: 0.016,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.003,
          bevelSegments: 2,
        })
      );
      for (let i = 0; i < 10; i++) {
        const spoke = new THREE.Mesh(spokeGeo, shared.alloyMat);
        spoke.rotation.z = (i * Math.PI * 2) / 10;
        spoke.position.z = 0.056;
        wheelSpin.add(spoke);
      }

      // Ốp tâm & 5 ốc bánh xe chrome
      const centerCap = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.034, 0.038, 0.024, 24)),
        shared.chromeMat
      );
      centerCap.rotation.x = Math.PI / 2;
      centerCap.position.z = 0.066;
      wheelSpin.add(centerCap);

      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        const lug = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 6)),
          shared.chromeMat
        );
        lug.rotation.x = Math.PI / 2;
        lug.position.set(Math.cos(a) * 0.048, Math.sin(a) * 0.048, 0.068);
        wheelSpin.add(lug);
      }

      const anchor = makeAnchor(g, 0, 0.28, 0.04);
      return {
        group: g,
        anchor,
        update: (_t, dt) => {
          wheelSpin.rotation.z -= dt * 1.45;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #8 (IMG_3741.jpg) — 10. WHEEL TRIM
     * Bánh xe mâm sắt đen/xám gần mặt đất + ốp chụp mâm (hubcap) bạc đa chấu
     * có lỗ ốc ở tâm trượt tách nhẹ và nghiêng như sắp rơi rồi khớp lại mượt.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'wheelTrim': {
      g.rotation.y = -0.34;

      // Bánh xe mâm sắt đen phía sau
      const baseWheel = new THREE.Group();
      baseWheel.position.set(-0.02, 0.0, -0.05);
      g.add(baseWheel);

      const tyreMesh = new THREE.Mesh(
        createLatheTyreGeometry(b, 0.215, 0.138, 0.135),
        rubberTreadMat
      );
      const steelDish = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.14, 0.14, 0.115, 28)),
        shared.matteBlackMat
      );
      steelDish.rotation.x = Math.PI / 2;
      const steelCenter = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.056, 0.062, 0.124, 24)),
        shared.darkTrimMat
      );
      steelCenter.rotation.x = Math.PI / 2;
      baseWheel.add(tyreMesh, steelDish, steelCenter);

      // 8 lỗ thông gió trên mâm sắt đen & 4 bu-lông tâm
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const vent = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.01, 14)),
          b.stdMat({ color: 0x05070a, roughness: 0.9 })
        );
        vent.rotation.x = Math.PI / 2;
        vent.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.058);
        baseWheel.add(vent);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI * 2) / 4;
        const bolt = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 6)),
          shared.chromeMat
        );
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0.065);
        baseWheel.add(bolt);
      }

      // Ốp chụp mâm (hubcap) bạc đa chấu vòm nhẹ bằng LatheGeometry + 8 chấu rộng
      const hubcap = new THREE.Group();
      hubcap.position.set(-0.02, 0.0, 0.015);
      g.add(hubcap);

      const hubcapMat = b.physMat({
        color: 0xe2e8f0,
        metalness: 0.78,
        roughness: 0.2,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.35,
      });

      const rimProfile = [
        new THREE.Vector2(0.118, 0.008),
        new THREE.Vector2(0.144, 0.005),
        new THREE.Vector2(0.148, -0.008),
        new THREE.Vector2(0.136, -0.016),
      ];
      const outerCapRingGeo = b.geo(new THREE.LatheGeometry(rimProfile, 40));
      outerCapRingGeo.rotateX(Math.PI / 2);
      hubcap.add(new THREE.Mesh(outerCapRingGeo, hubcapMat));

      const domePts = [
        new THREE.Vector2(0.0, 0.024),
        new THREE.Vector2(0.038, 0.022),
        new THREE.Vector2(0.062, 0.014),
        new THREE.Vector2(0.064, 0.0),
      ];
      const centerDomeGeo = b.geo(new THREE.LatheGeometry(domePts, 28));
      centerDomeGeo.rotateX(Math.PI / 2);
      hubcap.add(new THREE.Mesh(centerDomeGeo, hubcapMat));

      // 8 chấu ốp chụp mâm bản rộng bo cạnh (khớp IMG_3741.jpg)
      const capSpokeShape = new THREE.Shape();
      capSpokeShape.moveTo(-0.016, 0.048);
      capSpokeShape.lineTo(0.016, 0.048);
      capSpokeShape.lineTo(0.026, 0.134);
      capSpokeShape.lineTo(-0.026, 0.134);
      capSpokeShape.closePath();
      const capSpokeGeo = b.geo(
        new THREE.ExtrudeGeometry(capSpokeShape, {
          depth: 0.011,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.003,
          bevelSegments: 2,
        })
      );
      for (let i = 0; i < 8; i++) {
        const sp = new THREE.Mesh(capSpokeGeo, hubcapMat);
        sp.rotation.z = (i * Math.PI * 2) / 8;
        sp.position.z = 0.002;
        hubcap.add(sp);
      }

      // 5 lỗ ốc giả ở tâm ốp chụp mâm
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        const hole = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 12)),
          shared.darkTrimMat
        );
        hole.rotation.x = Math.PI / 2;
        hole.position.set(Math.cos(a) * 0.042, Math.sin(a) * 0.042, 0.021);
        hubcap.add(hole);
      }

      let wheelAngle = 0;
      const anchor = makeAnchor(g, 0.04, 0.25, 0.08);
      return {
        group: g,
        anchor,
        update: (t, dt) => {
          wheelAngle -= dt * 1.1;
          baseWheel.rotation.z = wheelAngle;

          // Trượt tách ra khỏi vành & nghiêng nhẹ như sắp rơi ("One of the wheel trims fell off") rồi khớp lại mượt
          const cycle = 0.5 + 0.5 * Math.sin(t * 1.35 - 0.6);
          const detach = Math.pow(cycle, 1.4);
          hubcap.position.z = 0.022 + detach * 0.145;
          hubcap.position.y = -detach * 0.042;
          hubcap.position.x = -0.02 + detach * 0.055;
          hubcap.rotation.z = wheelAngle * (1 - detach * 0.65);
          hubcap.rotation.x = detach * 0.34;
          hubcap.rotation.y = detach * 0.22;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #9 (IMG_3742.jpg) — 11. PETROL CAP OR FLAP
     * Mảng thân xe xám có hốc đổ nhiên liệu tròn sâu, nắp vặn đen có dây giữ
     * bên trong & nắp cửa bình xăng gắn bản lề mở ra/đóng lại nhẹ nhàng.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'petrolCap': {
      g.rotation.y = 0.18;

      // Mảng hông xe xám bạc có khoét hốc đổ xăng
      const panelShape = createRoundedRectShape(0.6, 0.36, 0.05);
      const holePath = new THREE.Path();
      holePath.absellipse(-0.075, 0, 0.112, 0.102, 0, Math.PI * 2, true, 0);
      panelShape.holes.push(holePath);

      const panelGeo = b.geo(
        new THREE.ExtrudeGeometry(panelShape, {
          depth: 0.052,
          bevelEnabled: true,
          bevelThickness: 0.015,
          bevelSize: 0.012,
          bevelSegments: 4,
          curveSegments: 28,
        })
      );
      panelGeo.translate(0, 0, -0.052);
      g.add(new THREE.Mesh(panelGeo, paintMetallicGreyMat));

      // Hốc đổ nhiên liệu tròn sâu bên trong bằng nhựa đen mờ
      const pocketWall = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.114, 0.095, 0.085, 32, 1, true)),
        darkCladdingMat
      );
      pocketWall.rotation.x = Math.PI / 2;
      pocketWall.scale.set(1.06, 0.96, 1);
      pocketWall.position.set(-0.075, 0, -0.036);
      const pocketBack = new THREE.Mesh(
        b.geo(new THREE.CircleGeometry(0.105, 32)),
        shared.matteBlackMat
      );
      pocketBack.position.set(-0.075, 0, -0.072);
      g.add(pocketWall, pocketBack);

      // Nắp vặn bình xăng màu đen có gân vặn + tay cầm vặn
      const capGroup = new THREE.Group();
      capGroup.position.set(-0.088, -0.005, -0.032);
      const capBodyPts = [
        new THREE.Vector2(0.0, 0.032),
        new THREE.Vector2(0.048, 0.032),
        new THREE.Vector2(0.056, 0.022),
        new THREE.Vector2(0.056, -0.018),
        new THREE.Vector2(0.042, -0.028),
      ];
      const capBodyGeo = b.geo(new THREE.LatheGeometry(capBodyPts, 28));
      capBodyGeo.rotateX(Math.PI / 2);
      const capBody = new THREE.Mesh(capBodyGeo, shared.matteBlackMat);
      const capGrip = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.088, 0.02, 0.007), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 })),
        shared.darkTrimMat
      );
      capGrip.position.z = 0.022;
      capGrip.rotation.z = 0.35;
      capGroup.add(capBody, capGrip);
      g.add(capGroup);

      // Dây cao su giữ nắp bình xăng (retaining tether) cong mềm bằng TubeGeometry
      const tetherCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.048, -0.035, -0.012),
        new THREE.Vector3(-0.012, -0.068, 0.002),
        new THREE.Vector3(0.028, -0.052, -0.008),
        new THREE.Vector3(0.045, -0.018, -0.012),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(tetherCurve, 18, 0.0045, 8, false)), shared.rubberMat));

      // Cửa nắp bình xăng gắn bản lề bên phải hốc (mặt ngoài sơn xám, mặt trong gân đen)
      const flapPivot = new THREE.Group();
      flapPivot.position.set(0.042, 0, 0.008);
      g.add(flapPivot);

      const hingeArm = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.09, 0.072, 0.01), { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 })),
        darkCladdingMat
      );
      hingeArm.position.set(-0.045, 0, -0.008);

      const flapDoorShape = createRoundedRectShape(0.23, 0.205, 0.055);
      const flapOuterGeo = b.geo(
        new THREE.ExtrudeGeometry(flapDoorShape, {
          depth: 0.012,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.006,
          bevelSegments: 3,
          curveSegments: 24,
        })
      );
      const flapDoor = new THREE.Mesh(flapOuterGeo, paintMetallicGreyMat);
      flapDoor.position.set(-0.118, 0, 0.002);

      const flapInner = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.18, 0.16, 0.032), { depth: 0.008, bevelEnabled: false })),
        darkCladdingMat
      );
      flapInner.position.set(-0.118, 0, -0.006);
      flapPivot.add(hingeArm, flapDoor, flapInner);

      const anchor = makeAnchor(g, -0.06, 0.22, 0.04);
      return {
        group: g,
        anchor,
        update: (t) => {
          // Mở cửa bình xăng từ khép hờ (~8°) ra ~108° rồi đóng nhẹ nhàng
          const open = 0.5 + 0.5 * Math.sin(t * 1.25 - 0.5);
          flapPivot.rotation.y = 0.14 + open * 1.72;
          capGroup.rotation.z = Math.max(0, open - 0.55) * 0.7;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #9 (IMG_3742.jpg) — 12. WING MIRROR
     * Gương chiếu hậu dáng khí động học vỏ đen bo cong gắn chân đế, mặt gương
     * phản chiếu cao (metalness 0.95, roughness 0.05 + CanvasTexture bầu trời/đường),
     * gập/mở nhẹ theo trục bản lề.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'mirror': {
      // Chân đế gắn vào góc cửa xe
      const mountShape = createRoundedRectShape(0.11, 0.21, 0.028);
      const doorMount = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(mountShape, { depth: 0.075, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3 })),
        darkCladdingMat
      );
      doorMount.position.set(-0.27, -0.03, -0.035);
      g.add(doorMount);

      // Trục bản lề gập gương
      const foldPivot = new THREE.Group();
      foldPivot.position.set(-0.21, -0.02, 0);
      g.add(foldPivot);

      const stalkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.02, 0),
        new THREE.Vector3(0.065, -0.015, 0.008),
        new THREE.Vector3(0.125, 0.0, 0.0),
      ]);
      foldPivot.add(
        new THREE.Mesh(b.geo(new THREE.TubeGeometry(stalkCurve, 12, 0.026, 12, false)), darkCladdingMat)
      );

      // Vỏ gương khí động học bo cong mượt (khớp hình giọt nước IMG_3742.jpg)
      const shellShape = new THREE.Shape();
      shellShape.moveTo(-0.155, -0.072);
      shellShape.quadraticCurveTo(0.02, -0.105, 0.165, -0.07);
      shellShape.quadraticCurveTo(0.225, -0.015, 0.195, 0.078);
      shellShape.quadraticCurveTo(0.05, 0.118, -0.125, 0.09);
      shellShape.quadraticCurveTo(-0.2, 0.02, -0.155, -0.072);

      const shellGeo = b.geo(
        new THREE.ExtrudeGeometry(shellShape, {
          depth: 0.1,
          bevelEnabled: true,
          bevelThickness: 0.03,
          bevelSize: 0.022,
          bevelSegments: 5,
          curveSegments: 28,
        })
      );
      shellGeo.translate(0.255, 0.02, -0.095);
      const mirrorShellMat = b.physMat({
        color: 0x161b22,
        metalness: 0.42,
        roughness: 0.22,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.25,
      });
      foldPivot.add(new THREE.Mesh(shellGeo, mirrorShellMat));

      // Viền đen bao quanh mặt gương
      const bezelGeo = b.geo(
        new THREE.ExtrudeGeometry(shellShape, {
          depth: 0.016,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.004,
          bevelSegments: 2,
          curveSegments: 28,
        })
      );
      bezelGeo.translate(0.255, 0.02, 0.018);
      foldPivot.add(new THREE.Mesh(bezelGeo, darkCladdingMat));

      // Mặt kính gương phản chiếu cao (metalness: 0.95, roughness: 0.05 + texture bầu trời & đường)
      const mirrorFaceGroup = new THREE.Group();
      mirrorFaceGroup.position.set(0.255, 0.02, 0.042);

      const glassShape = new THREE.Shape();
      glassShape.moveTo(-0.135, -0.058);
      glassShape.quadraticCurveTo(0.02, -0.085, 0.145, -0.055);
      glassShape.quadraticCurveTo(0.195, -0.01, 0.168, 0.064);
      glassShape.quadraticCurveTo(0.04, 0.096, -0.11, 0.072);
      glassShape.quadraticCurveTo(-0.172, 0.015, -0.135, -0.058);

      const glassGeo = b.geo(new THREE.ShapeGeometry(glassShape, 24));
      // Chuẩn hóa UV 0..1 để CanvasTexture phản chiếu bầu trời + mặt đường lên đúng tỉ lệ
      const posAttr = glassGeo.attributes.position;
      const uvs = new Float32Array(posAttr.count * 2);
      for (let i = 0; i < posAttr.count; i++) {
        const px = posAttr.getX(i);
        const py = posAttr.getY(i);
        uvs[i * 2] = (px + 0.18) / 0.37;
        uvs[i * 2 + 1] = (py + 0.09) / 0.19;
      }
      glassGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

      const mirrorFaceMat = b.physMat({
        color: 0xffffff,
        map: textures.get('mirrorReflectionMap') ?? undefined,
        metalness: 0.95,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.45,
      });
      mirrorFaceGroup.add(new THREE.Mesh(glassGeo, mirrorFaceMat));
      foldPivot.add(mirrorFaceGroup);

      const anchor = makeAnchor(g, 0.06, 0.19, 0.05);
      return {
        group: g,
        anchor,
        update: (t) => {
          // Gập gương vào/mở ra mượt theo trục bản lề + chỉnh nghiêng nhẹ mặt gương
          const fold = 0.5 + 0.5 * Math.sin(t * 1.25 - 0.4);
          foldPivot.rotation.y = -fold * 0.72;
          mirrorFaceGroup.rotation.y = Math.sin(t * 2.5) * 0.04;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #10 (IMG_3743.jpg) — 13. SIDE WINDOW
     * Khung cánh cửa có gioăng cao su đen, cột B, góc gương phụ và tấm kính
     * cửa bên màu xanh nhạt trong suốt trượt hạ xuống một phần rồi nâng lên.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'sideWindow': {
      // Phần thân cánh cửa phía dưới (màu xanh xám kim loại bo cong vai cửa)
      const doorLowerShape = createRoundedRectShape(0.68, 0.175, 0.028);
      const doorLowerGeo = b.geo(
        new THREE.ExtrudeGeometry(doorLowerShape, {
          depth: 0.072,
          bevelEnabled: true,
          bevelThickness: 0.016,
          bevelSize: 0.012,
          bevelSegments: 4,
        })
      );
      doorLowerGeo.translate(0, -0.135, -0.036);
      g.add(new THREE.Mesh(doorLowerGeo, paintBlueGreyMat));

      // Thanh gioăng cao su nẹp chân kính cửa
      const beltSeal = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 12)),
        shared.rubberMat
      );
      beltSeal.rotation.z = Math.PI / 2;
      beltSeal.position.set(0, -0.036, 0.015);
      g.add(beltSeal);

      // Khung viền cửa cong mái (A-pillar nghiêng trái + mái cong + cột B đen bóng phải)
      const frameCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.33, -0.035, 0),
        new THREE.Vector3(-0.22, 0.13, 0),
        new THREE.Vector3(0.02, 0.195, 0),
        new THREE.Vector3(0.32, 0.195, 0),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(frameCurve, 28, 0.024, 12, false)), paintBlueGreyMat));

      // Gioăng cao su chạy sát lòng khung cửa
      const innerSealCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.305, -0.03, 0),
        new THREE.Vector3(-0.205, 0.115, 0),
        new THREE.Vector3(0.02, 0.174, 0),
        new THREE.Vector3(0.30, 0.174, 0),
        new THREE.Vector3(0.30, -0.03, 0),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(innerSealCurve, 32, 0.012, 10, false)), shared.rubberMat));

      // Cột B đen bóng bên phải (khớp ảnh IMG_3743.jpg)
      const bPillar = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.075, 0.24, 0.012), { depth: 0.042, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 })),
        b.physMat({ color: 0x111827, metalness: 0.35, roughness: 0.15, clearcoat: 0.95 })
      );
      bPillar.position.set(0.31, 0.08, -0.02);
      g.add(bPillar);

      // Mép gương chiếu hậu nhỏ góc trái dưới khung cửa (gợi cảnh thực IMG_3743.jpg)
      const miniMirror = new THREE.Mesh(
        b.geo(new THREE.SphereGeometry(0.045, 16, 12)),
        darkCladdingMat
      );
      miniMirror.scale.set(1.25, 0.78, 0.72);
      miniMirror.position.set(-0.29, 0.005, 0.045);
      g.add(miniMirror);

      // Tấm kính cửa bên xanh nhạt trong suốt (Shape khớp đường cong khung cửa)
      const paneShape = new THREE.Shape();
      paneShape.moveTo(-0.295, -0.028);
      paneShape.lineTo(-0.195, 0.11);
      paneShape.quadraticCurveTo(-0.04, 0.168, 0.04, 0.17);
      paneShape.lineTo(0.285, 0.17);
      paneShape.lineTo(0.285, -0.028);
      paneShape.closePath();
      const paneGeo = b.geo(
        new THREE.ExtrudeGeometry(paneShape, {
          depth: 0.009,
          bevelEnabled: true,
          bevelThickness: 0.002,
          bevelSize: 0.002,
          bevelSegments: 2,
          curveSegments: 20,
        })
      );
      paneGeo.translate(0, 0, -0.0045);

      const tintedSideGlassMat = b.physMat({
        color: 0x7dd3fc,
        metalness: 0.14,
        roughness: 0.04,
        transmission: 0.56,
        thickness: 0.02,
        ior: 1.5,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        transparent: true,
        opacity: 0.62,
        envMapIntensity: 1.5,
      });
      const glassPane = new THREE.Mesh(paneGeo, tintedSideGlassMat);
      g.add(glassPane);

      // Mép đỉnh kính mài sáng giúp nhìn cực rõ kính đang hạ xuống/kéo lên
      const topGlassEdgeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.192, 0.112, 0),
        new THREE.Vector3(0.03, 0.17, 0),
        new THREE.Vector3(0.282, 0.17, 0),
      ]);
      const topGlassEdge = new THREE.Mesh(
        b.geo(new THREE.TubeGeometry(topGlassEdgeCurve, 18, 0.0045, 8, false)),
        b.stdMat({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.35, roughness: 0.1 })
      );
      glassPane.add(topGlassEdge);

      const anchor = makeAnchor(g, 0.02, 0.25, 0.03);
      return {
        group: g,
        anchor,
        update: (t) => {
          // Hạ kính mượt xuống ~60% rồi kéo lên ("wound down the side window")
          const down = 0.5 + 0.5 * Math.sin(t * 1.25 - 0.4);
          glassPane.position.y = -down * 0.135;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #10 (IMG_3743.jpg) — 14. REAR WINDOW
     * Cụm kính sau bo cong trên khung cửa hậu tối màu, đèn phanh phụ đỏ trên cao,
     * dây sấy nhiệt ngang cam nâu (CanvasTexture) & lớp sương giá tan dần khi sấy.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'rearWindow': {
      const rwGroup = new THREE.Group();
      rwGroup.rotation.x = 0.34;
      rwGroup.position.y = 0.01;
      g.add(rwGroup);

      // Khung cửa hậu bo cong tối màu
      const hatchShape = new THREE.Shape();
      hatchShape.moveTo(-0.34, -0.165);
      hatchShape.quadraticCurveTo(0, -0.19, 0.34, -0.165);
      hatchShape.quadraticCurveTo(0.36, -0.02, 0.285, 0.145);
      hatchShape.quadraticCurveTo(0, 0.195, -0.285, 0.145);
      hatchShape.quadraticCurveTo(-0.36, -0.02, -0.34, -0.165);
      const hatchGeo = b.geo(
        new THREE.ExtrudeGeometry(hatchShape, {
          depth: 0.055,
          bevelEnabled: true,
          bevelThickness: 0.018,
          bevelSize: 0.014,
          bevelSegments: 4,
          curveSegments: 24,
        })
      );
      hatchGeo.translate(0, 0, -0.052);
      rwGroup.add(new THREE.Mesh(hatchGeo, paintBlueGreyMat));

      // Cánh lướt gió nhỏ tối màu trên đỉnh kính + đèn phanh phụ đỏ LED trên cao
      const spoilerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.26, 0.145, 0.02),
        new THREE.Vector3(0, 0.172, 0.036),
        new THREE.Vector3(0.26, 0.145, 0.02),
      ]);
      rwGroup.add(
        new THREE.Mesh(b.geo(new THREE.TubeGeometry(spoilerCurve, 20, 0.022, 10, false)), darkCladdingMat)
      );

      const brakeLightMat = b.physMat({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.75,
        roughness: 0.1,
        clearcoat: 1.0,
      });
      const brakeBar = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.165, 0.024, 0.008), { depth: 0.016, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 })),
        brakeLightMat
      );
      brakeBar.position.set(0, 0.148, 0.028);
      rwGroup.add(brakeBar);

      // Mặt kính sau hơi cong (PlaneGeometry có độ cong nhẹ theo trục X)
      const curvedGlassGeo = b.geo(new THREE.PlaneGeometry(0.56, 0.255, 24, 8));
      const gPos = curvedGlassGeo.attributes.position;
      for (let i = 0; i < gPos.count; i++) {
        const px = gPos.getX(i);
        const py = gPos.getY(i);
        // Thu hẹp nhẹ phần đỉnh theo dáng kính hậu ô tô
        const taper = 1 - Math.max(0, py + 0.12) * 0.42;
        const nx = px * taper;
        const nz = 0.028 - nx * nx * 0.18;
        gPos.setXYZ(i, nx, py, nz);
      }
      curvedGlassGeo.computeVertexNormals();

      const rearGlass = new THREE.Mesh(curvedGlassGeo, shared.glassMat);
      rearGlass.position.y = -0.005;
      rwGroup.add(rearGlass);

      // Lớp dây sấy nhiệt ngang cam nâu (CanvasTexture)
      const demisterTex = textures.get('rearDemisterLines');
      const demisterMat = b.stdMat({
        color: 0xf97316,
        map: demisterTex ?? undefined,
        emissive: 0xf97316,
        emissiveMap: demisterTex ?? undefined,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      const demisterLayer = new THREE.Mesh(curvedGlassGeo, demisterMat);
      demisterLayer.position.set(0, -0.005, 0.004);
      rwGroup.add(demisterLayer);

      // Lớp sương giá mờ lạnh (CanvasTexture) tan dần khi dây sấy nóng lên
      const frostMat = b.stdMat({
        color: 0xf0f9ff,
        map: textures.get('rearFrostMap') ?? undefined,
        transparent: true,
        opacity: 0.72,
        roughness: 0.85,
        metalness: 0.02,
        depthWrite: false,
      });
      const frostLayer = new THREE.Mesh(curvedGlassGeo, frostMat);
      frostLayer.position.set(0, -0.005, 0.008);
      rwGroup.add(frostLayer);

      // Cần gạt kính sau nhỏ nằm ngang dưới đáy kính (khớp IMG_3743.jpg)
      const rearWiper = new THREE.Group();
      rearWiper.position.set(0.06, -0.118, 0.036);
      const wiperHub = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.015, 0.018, 0.016, 14)),
        shared.matteBlackMat
      );
      wiperHub.rotation.x = Math.PI / 2;
      const wiperBlade = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.21, 0.016, 0.006), { depth: 0.01, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 })),
        shared.matteBlackMat
      );
      wiperBlade.position.set(-0.095, 0.005, 0.004);
      rearWiper.add(wiperHub, wiperBlade);
      rwGroup.add(rearWiper);

      const anchor = makeAnchor(g, 0, 0.24, 0.05);
      return {
        group: g,
        anchor,
        update: (t) => {
          // Dây sấy sáng ấm lên -> lớp sương giá tan dần rõ rệt
          const heat = 0.5 + 0.5 * Math.sin(t * 1.1 - 0.6);
          demisterMat.emissiveIntensity = 0.25 + heat * 1.65;
          frostMat.opacity = 0.78 - heat * 0.64;
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #11 (IMG_3744.jpg) — 15. AERIAL
     * Góc nóc xe cong màu xanh bạc + đế cao su đen + cần ăng-ten mảnh nghiêng
     * về sau + vòng sóng tín hiệu radio lan nhẹ từ đầu ăng-ten.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'aerial': {
      g.rotation.y = -0.28;

      // Góc nóc xe bo cong mềm màu xanh bạc (khớp IMG_3744.jpg)
      const roofShape = new THREE.Shape();
      roofShape.moveTo(-0.34, -0.055);
      roofShape.quadraticCurveTo(0, 0.068, 0.34, -0.055);
      roofShape.lineTo(0.32, -0.088);
      roofShape.quadraticCurveTo(0, 0.032, -0.32, -0.088);
      roofShape.closePath();
      const roofGeo = b.geo(
        new THREE.ExtrudeGeometry(roofShape, {
          depth: 0.38,
          bevelEnabled: true,
          bevelThickness: 0.018,
          bevelSize: 0.015,
          bevelSegments: 4,
          curveSegments: 24,
        })
      );
      roofGeo.translate(0, -0.1, -0.19);
      g.add(new THREE.Mesh(roofGeo, paintBlueGreyMat));

      // Thanh nẹp mép mái đen mảnh
      const dripCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.32, -0.15, 0.14),
        new THREE.Vector3(0, -0.045, 0.145),
        new THREE.Vector3(0.32, -0.15, 0.14),
      ]);
      g.add(new THREE.Mesh(b.geo(new THREE.TubeGeometry(dripCurve, 18, 0.008, 8, false)), darkCladdingMat));

      // Đế ăng-ten cao su đen dáng khí động học (LatheGeometry + vát giọt nước)
      const basePts = [
        new THREE.Vector2(0.052, 0),
        new THREE.Vector2(0.046, 0.016),
        new THREE.Vector2(0.03, 0.036),
        new THREE.Vector2(0.016, 0.048),
      ];
      const baseGeo = b.geo(new THREE.LatheGeometry(basePts, 24));
      const baseMesh = new THREE.Mesh(baseGeo, shared.rubberMat);
      baseMesh.scale.set(1.28, 1, 0.88);
      baseMesh.position.set(-0.04, -0.065, 0);
      g.add(baseMesh);

      // Cần ăng-ten mảnh nghiêng về sau (~42°) có đầu tròn nhỏ
      const mastGroup = new THREE.Group();
      mastGroup.position.set(-0.03, -0.025, 0);
      mastGroup.rotation.z = -0.72;
      const collar = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.011, 0.015, 0.042, 16)),
        shared.matteBlackMat
      );
      collar.position.y = 0.02;
      const rod = new THREE.Mesh(
        b.geo(new THREE.CylinderGeometry(0.0045, 0.0095, 0.34, 16)),
        shared.matteBlackMat
      );
      rod.position.y = 0.19;
      const tip = new THREE.Mesh(
        b.geo(new THREE.SphereGeometry(0.0085, 14, 12)),
        shared.darkTrimMat
      );
      tip.position.y = 0.36;
      mastGroup.add(collar, rod, tip);
      g.add(mastGroup);

      // Tính tọa độ thực của đầu ăng-ten để phát sóng radio chuẩn xác
      const tipWorld = new THREE.Vector3(
        -0.03 + Math.sin(0.72) * 0.36,
        -0.025 + Math.cos(0.72) * 0.36,
        0
      );

      // 3 vòng sóng tín hiệu radio tinh tế lan tỏa nhẹ từ đầu ăng-ten
      const waves: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
      for (let i = 0; i < 3; i++) {
        const wMat = b.mat(
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.65,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        const wMesh = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.032, 0.0032, 8, 32)), wMat);
        wMesh.position.copy(tipWorld);
        g.add(wMesh);
        waves.push({ mesh: wMesh, mat: wMat });
      }

      const anchor = makeAnchor(g, tipWorld.x - 0.04, tipWorld.y + 0.08, 0.02);
      return {
        group: g,
        anchor,
        update: (t) => {
          waves.forEach((w, idx) => {
            const p = (t * 0.72 + idx / 3) % 1;
            w.mesh.scale.setScalar(0.55 + p * 2.6);
            w.mat.opacity = Math.sin(p * Math.PI) * 0.72;
          });
        },
      };
    }

    /* ═══════════════════════════════════════════════════════════════════════
     * TARGET #11 (IMG_3744.jpg) — 16. BOOT
     * Đuôi xe hatchback có cửa cốp hậu mở nâng cao bằng 2 ty thủy lực,
     * khoang hành lý tối màu có 2 vali/túi du lịch (xanh dương và đỏ) trên sàn cốp.
     * ═══════════════════════════════════════════════════════════════════════ */
    case 'boot': {
      // Cản sau & ngưỡng cốp bo cong
      const rearBumperShape = createRoundedRectShape(0.64, 0.095, 0.028);
      const rearBumperGeo = b.geo(
        new THREE.ExtrudeGeometry(rearBumperShape, {
          depth: 0.095,
          bevelEnabled: true,
          bevelThickness: 0.018,
          bevelSize: 0.014,
          bevelSegments: 4,
        })
      );
      rearBumperGeo.translate(0, -0.145, 0.14);
      g.add(new THREE.Mesh(rearBumperGeo, paintBlueGreyMat));

      // Sàn khoang cốp tối màu & thành vách hai bên
      const bootCarpetMat = b.stdMat({ color: 0x161a22, roughness: 0.96, metalness: 0.02 });
      const floor = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.58, 0.032, 0.36)), bootCarpetMat);
      floor.position.set(0, -0.125, -0.01);
      g.add(floor);

      // 2 vách hông đuôi xe bo cong có đèn hậu đỏ hai bên (khớp IMG_3744.jpg)
      const tailLightMat = b.physMat({
        color: 0xdc2626,
        emissive: 0xb91c1c,
        emissiveIntensity: 0.75,
        roughness: 0.1,
        clearcoat: 1.0,
      });
      [-1, 1].forEach((side) => {
        const wallShape = new THREE.Shape();
        wallShape.moveTo(-0.18, -0.14);
        wallShape.lineTo(0.18, -0.14);
        wallShape.lineTo(0.16, 0.14);
        wallShape.quadraticCurveTo(0.04, 0.19, -0.18, 0.19);
        wallShape.closePath();
        const wallGeo = b.geo(
          new THREE.ExtrudeGeometry(wallShape, {
            depth: 0.055,
            bevelEnabled: true,
            bevelThickness: 0.014,
            bevelSize: 0.012,
            bevelSegments: 3,
          })
        );
        wallGeo.rotateY(Math.PI / 2);
        const wall = new THREE.Mesh(wallGeo, paintBlueGreyMat);
        wall.position.set(side > 0 ? 0.275 : -0.33, -0.01, 0);
        g.add(wall);

        const tailLamp = new THREE.Mesh(
          b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.068, 0.072, 0.02), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 })),
          tailLightMat
        );
        tailLamp.position.set(side * 0.292, -0.045, 0.176);
        g.add(tailLamp);
      });

      // Tựa lưng hàng ghế sau & 3 tựa đầu tối màu sâu trong cốp
      const seatBack = new THREE.Mesh(
        b.geo(new THREE.BoxGeometry(0.54, 0.18, 0.045)),
        b.stdMat({ color: 0x1e2430, roughness: 0.9 })
      );
      seatBack.position.set(0, -0.025, -0.175);
      g.add(seatBack);
      [-0.17, 0, 0.17].forEach((x) => {
        const headrest = new THREE.Mesh(
          b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.09, 0.065, 0.02), { depth: 0.032, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 })),
          darkCladdingMat
        );
        headrest.position.set(x, 0.09, -0.19);
        g.add(headrest);
      });

      // Mái đuôi nối bản lề cốp
      const roofRear = new THREE.Mesh(
        b.geo(new THREE.ExtrudeGeometry(createRoundedRectShape(0.58, 0.12, 0.025), { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 })),
        paintBlueGreyMat
      );
      roofRear.rotation.x = Math.PI / 2;
      roofRear.position.set(0, 0.18, -0.13);
      g.add(roofRear);

      // Vali cứng màu xanh dương bên trái (bo góc + tay kéo + bánh xe)
      const blueBagGroup = new THREE.Group();
      blueBagGroup.position.set(-0.11, -0.045, 0.025);
      const blueSuitcaseMat = b.physMat({
        color: 0x2563eb,
        metalness: 0.18,
        roughness: 0.36,
        clearcoat: 0.45,
      });
      const blueShellGeo = b.geo(
        new THREE.ExtrudeGeometry(createRoundedRectShape(0.2, 0.145, 0.028), {
          depth: 0.11,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelSegments: 3,
        })
      );
      blueShellGeo.translate(0, 0, -0.055);
      const blueHandle = new THREE.Mesh(
        b.geo(new THREE.TorusGeometry(0.026, 0.0055, 8, 16, Math.PI)),
        shared.matteBlackMat
      );
      blueHandle.position.set(0, 0.082, 0);
      blueBagGroup.add(new THREE.Mesh(blueShellGeo, blueSuitcaseMat), blueHandle);
      g.add(blueBagGroup);

      // Túi du lịch màu đỏ bên phải (dáng mềm bo tròn + 2 quai đen, khớp IMG_3744.jpg)
      const redBagGroup = new THREE.Group();
      redBagGroup.position.set(0.125, -0.062, 0.035);
      const redBagMat = b.stdMat({ color: 0xdc2626, roughness: 0.62, metalness: 0.08 });
      const redShellGeo = b.geo(
        new THREE.ExtrudeGeometry(createRoundedRectShape(0.175, 0.11, 0.034), {
          depth: 0.1,
          bevelEnabled: true,
          bevelThickness: 0.014,
          bevelSize: 0.012,
          bevelSegments: 3,
        })
      );
      redShellGeo.translate(0, 0, -0.05);
      redBagGroup.add(new THREE.Mesh(redShellGeo, redBagMat));
      [-0.038, 0.038].forEach((x) => {
        const strap = new THREE.Mesh(
          b.geo(new THREE.BoxGeometry(0.014, 0.12, 0.126)),
          shared.matteBlackMat
        );
        strap.position.set(x, 0, 0);
        redBagGroup.add(strap);
      });
      g.add(redBagGroup);

      // Cửa cốp hậu gắn bản lề trên đỉnh (-Z) mở nâng lên cao
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.175, -0.075);
      g.add(lidPivot);

      const lidFrameShape = createRoundedRectShape(0.58, 0.28, 0.045);
      const lidHole = new THREE.Path();
      lidHole.moveTo(-0.22, -0.04);
      lidHole.lineTo(0.22, -0.04);
      lidHole.lineTo(0.195, 0.095);
      lidHole.lineTo(-0.195, 0.095);
      lidHole.closePath();
      lidFrameShape.holes.push(lidHole);

      const lidGeo = b.geo(
        new THREE.ExtrudeGeometry(lidFrameShape, {
          depth: 0.022,
          bevelEnabled: true,
          bevelThickness: 0.009,
          bevelSize: 0.008,
          bevelSegments: 3,
        })
      );
      const lidMesh = new THREE.Mesh(lidGeo, paintBlueGreyMat);
      lidMesh.position.set(0, -0.145, 0.24);
      const lidGlass = new THREE.Mesh(
        b.geo(new THREE.PlaneGeometry(0.44, 0.145)),
        shared.glassMat
      );
      lidGlass.position.set(0, -0.115, 0.252);
      const lidInnerTrim = new THREE.Mesh(
        b.geo(new THREE.BoxGeometry(0.5, 0.075, 0.014)),
        darkCladdingMat
      );
      lidInnerTrim.position.set(0, -0.225, 0.232);
      lidPivot.add(lidMesh, lidGlass, lidInnerTrim);

      // 2 ty chống thủy lực hai bên tự động nối từ vách cốp lên cửa cốp
      const struts = [-0.255, 0.255].map((x) => {
        const strutGroup = new THREE.Group();
        const cyl = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.0075, 0.0075, 0.5, 10)),
          shared.matteBlackMat
        );
        cyl.position.y = 0.25;
        const rod = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 10)),
          shared.chromeMat
        );
        strutGroup.add(rod, cyl);
        g.add(strutGroup);

        const tipLocal = new THREE.Object3D();
        tipLocal.position.set(x, -0.13, 0.23);
        lidPivot.add(tipLocal);
        return {
          strutGroup,
          cyl,
          rod,
          base: new THREE.Vector3(x, 0.055, 0.12),
          tipLocal,
        };
      });

      const tipPos = new THREE.Vector3();
      const dirScratch = new THREE.Vector3();
      const anchor = makeAnchor(g, 0, 0.31, 0.08);

      return {
        group: g,
        anchor,
        update: (t) => {
          // Cửa cốp mở cao lộ rõ 2 vali xanh & đỏ rồi hạ hé mượt
          const wave = 0.5 + 0.5 * Math.sin(t * 1.15 - 0.35);
          const openAngle = 0.65 + wave * 0.78;
          lidPivot.rotation.x = -openAngle;
          lidPivot.updateMatrix();

          for (const st of struts) {
            tipPos.copy(st.tipLocal.position).applyMatrix4(lidPivot.matrix);
            orientStrutBetween(st.strutGroup, st.rod, st.base, tipPos, dirScratch, upAxis);
            const dist = st.base.distanceTo(tipPos);
            st.cyl.scale.y = Math.min(1, (dist * 0.52) / 0.5);
            st.cyl.position.y = dist * 0.26;
          }
        },
      };
    }
  }
}
