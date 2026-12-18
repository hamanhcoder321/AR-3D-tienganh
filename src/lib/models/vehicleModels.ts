import * as THREE from 'three';
import {
  createDimensionBar,
  createWheelAssembly,
  ModelBuilder,
  type ARCameraPreset,
  type ARModelRig,
} from './modelUtils';
import { ProceduralTextureScope } from './proceduralTextures';

/**
 * 1. CÁC DÒNG XE Ô TÔ BIẾN HÌNH THEO TỪ VỰNG (Unit 1 · p008_0)
 * Tự động biến hình khối 3D theo đúng dòng xe đang chọn:
 * coupe | estate | limousine | convertible | pickup | hatchback | suv | sports | saloon
 */
export function createCarTypesModel(): ARModelRig {
  const b = new ModelBuilder();
  b.addHologramBase(0.56, -0.2);

  const car = new THREE.Group();
  b.root.add(car);

  const paintMat = b.stdMat({ color: 0x3b82f6, metalness: 0.78, roughness: 0.22 });
  const glassMat = b.stdMat({
    color: 0x0f172a,
    metalness: 0.9,
    roughness: 0.1,
    transparent: true,
    opacity: 0.85,
  });

  // Thân dưới (Lower chassis body)
  const lowerBody = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.86, 0.16, 0.38)), paintMat);
  lowerBody.position.set(0, -0.02, 0);
  car.add(lowerBody);

  // Cabin trên (Upper greenhouse - ẩn khi chọn convertible)
  const cabin = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.46, 0.14, 0.34)), glassMat);
  cabin.position.set(-0.02, 0.12, 0);
  car.add(cabin);

  // Nóc xe (Roof cap)
  const roofCap = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.42, 0.028, 0.33)), paintMat);
  roofCap.position.set(-0.02, 0.195, 0);
  car.add(roofCap);

  // Thùng xe bán tải (chỉ hiện khi chọn pick-up)
  const pickupBed = new THREE.Group();
  const bedFloor = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.36, 0.03, 0.36)), b.stdMat({ color: 0x1e293b, roughness: 0.8 }));
  bedFloor.position.set(-0.24, 0.04, 0);
  pickupBed.add(bedFloor);
  [-0.17, 0.17].forEach((z) => {
    const wall = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.36, 0.11, 0.026)), paintMat);
    wall.position.set(-0.24, 0.085, z);
    pickupBed.add(wall);
  });
  const tailGate = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.026, 0.11, 0.36)), paintMat);
  tailGate.position.set(-0.42, 0.085, 0);
  pickupBed.add(tailGate);
  car.add(pickupBed);

  // Cánh gió thể thao (chỉ hiện khi chọn sports car)
  const spoiler = new THREE.Group();
  const wing = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.09, 0.018, 0.38)), b.stdMat({ color: 0x0f172a, metalness: 0.7, roughness: 0.25 }));
  wing.position.set(-0.39, 0.13, 0);
  spoiler.add(wing);
  [-0.12, 0.12].forEach((z) => {
    const strut = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.025, 0.075, 0.018)), b.stdMat({ color: 0x0f172a }));
    strut.position.set(-0.39, 0.09, z);
    spoiler.add(strut);
  });
  car.add(spoiler);

  // Kính lái mui trần (chỉ hiện khi chọn convertible)
  const openWindshield = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.022, 0.12, 0.33)), glassMat);
  openWindshield.position.set(0.14, 0.1, 0);
  openWindshield.rotation.z = 0.45;
  car.add(openWindshield);

  // Đèn pha & Đèn hậu
  const headMat = b.stdMat({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.1 });
  const tailMat = b.stdMat({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.0 });
  const headlights: THREE.Mesh[] = [];
  const taillights: THREE.Mesh[] = [];
  [-0.13, 0.13].forEach((z) => {
    const hl = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.024, 0.045, 0.075)), headMat);
    hl.position.set(0.43, 0.0, z);
    car.add(hl);
    headlights.push(hl);

    const tl = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.024, 0.042, 0.08)), tailMat);
    tl.position.set(-0.43, 0.01, z);
    car.add(tl);
    taillights.push(tl);
  });

  // 4 Bánh xe
  const wheels: Array<{ g: THREE.Group; isFront: boolean; side: number }> = [];
  [
    [0.27, 0.19, true, 1],
    [0.27, -0.19, true, -1],
    [-0.27, 0.19, false, 1],
    [-0.27, -0.19, false, -1],
  ].forEach(([x, z, isFront, side]) => {
    const w = createWheelAssembly(b, 0.095, 0.056);
    w.rotation.y = Math.PI / 2;
    w.position.set(x as number, -0.1, z as number);
    car.add(w);
    wheels.push({ g: w, isFront: isFront as boolean, side: side as number });
  });

  // Thông số hình học của 9 dòng xe trong Unit 1
  const specs: Record<
    string,
    {
      lenScale: number;
      heightY: number;
      cabinLen: number;
      cabinX: number;
      cabinH: number;
      wheelScale: number;
      wheelX: number;
      color: number;
      showCabin: boolean;
      showPickup: boolean;
      showSpoiler: boolean;
      showOpenWS: boolean;
    }
  > = {
    coupe: { lenScale: 0.96, heightY: 0.0, cabinLen: 0.88, cabinX: -0.05, cabinH: 0.88, wheelScale: 1.0, wheelX: 0.26, color: 0x38bdf8, showCabin: true, showPickup: false, showSpoiler: false, showOpenWS: false },
    estate: { lenScale: 1.08, heightY: 0.01, cabinLen: 1.42, cabinX: -0.14, cabinH: 1.04, wheelScale: 1.0, wheelX: 0.29, color: 0x94a3b8, showCabin: true, showPickup: false, showSpoiler: false, showOpenWS: false },
    limousine: { lenScale: 1.32, heightY: 0.0, cabinLen: 1.65, cabinX: -0.06, cabinH: 0.96, wheelScale: 0.96, wheelX: 0.4, color: 0xf8fafc, showCabin: true, showPickup: false, showSpoiler: false, showOpenWS: false },
    convertible: { lenScale: 0.98, heightY: -0.01, cabinLen: 0.85, cabinX: -0.04, cabinH: 0.8, wheelScale: 1.0, wheelX: 0.26, color: 0x1e293b, showCabin: false, showPickup: false, showSpoiler: false, showOpenWS: true },
    pickup: { lenScale: 1.12, heightY: 0.06, cabinLen: 0.68, cabinX: 0.09, cabinH: 1.15, wheelScale: 1.24, wheelX: 0.31, color: 0x2563eb, showCabin: true, showPickup: true, showSpoiler: false, showOpenWS: false },
    hatchback: { lenScale: 0.84, heightY: 0.01, cabinLen: 1.12, cabinX: -0.1, cabinH: 1.04, wheelScale: 0.96, wheelX: 0.23, color: 0x6366f1, showCabin: true, showPickup: false, showSpoiler: false, showOpenWS: false },
    suv: { lenScale: 1.04, heightY: 0.075, cabinLen: 1.38, cabinX: -0.1, cabinH: 1.28, wheelScale: 1.22, wheelX: 0.29, color: 0x10b981, showCabin: true, showPickup: false, showSpoiler: false, showOpenWS: false },
    sports: { lenScale: 1.0, heightY: -0.028, cabinLen: 0.8, cabinX: -0.06, cabinH: 0.72, wheelScale: 1.02, wheelX: 0.28, color: 0xef4444, showCabin: true, showPickup: false, showSpoiler: true, showOpenWS: false },
    saloon: { lenScale: 1.04, heightY: 0.0, cabinLen: 1.05, cabinX: -0.04, cabinH: 0.98, wheelScale: 1.0, wheelX: 0.29, color: 0x64748b, showCabin: true, showPickup: false, showSpoiler: false, showOpenWS: false },
  };

  const targetColor = new THREE.Color();

  return {
    root: b.root,
    update: (t, highlight) => {
      const key = highlight && specs[highlight] ? highlight : 'coupe';
      const s = specs[key];

      // Biến hình mượt theo dòng xe đang chọn
      lowerBody.scale.x += (s.lenScale - lowerBody.scale.x) * 0.12;
      lowerBody.position.y += (-0.02 + s.heightY - lowerBody.position.y) * 0.12;

      cabin.visible = s.showCabin;
      roofCap.visible = s.showCabin;
      cabin.scale.x += (s.cabinLen - cabin.scale.x) * 0.12;
      cabin.scale.y += (s.cabinH - cabin.scale.y) * 0.12;
      cabin.position.x += (s.cabinX - cabin.position.x) * 0.12;
      cabin.position.y += (0.115 + s.heightY - cabin.position.y) * 0.12;

      roofCap.scale.x = cabin.scale.x * 0.94;
      roofCap.position.x = cabin.position.x;
      roofCap.position.y = cabin.position.y + 0.075 * cabin.scale.y;

      pickupBed.visible = s.showPickup;
      pickupBed.position.y = s.heightY;
      spoiler.visible = s.showSpoiler;
      openWindshield.visible = s.showOpenWS;

      targetColor.setHex(s.color);
      paintMat.color.lerp(targetColor, 0.12);

      const halfLen = 0.43 * lowerBody.scale.x;
      headlights.forEach((h) => {
        h.position.x = halfLen;
        h.position.y = lowerBody.position.y + 0.02;
      });
      taillights.forEach((tl) => {
        tl.position.x = -halfLen;
        tl.position.y = lowerBody.position.y + 0.03;
      });

      wheels.forEach(({ g, isFront }) => {
        const tx = isFront ? s.wheelX : -s.wheelX;
        g.position.x += (tx - g.position.x) * 0.12;
        g.scale.setScalar(g.scale.x + (s.wheelScale - g.scale.x) * 0.12);
        g.rotation.z = -t * 3.2;
      });
    },
    dispose: () => b.dispose(),
  };
}

/**
 * Helper tạo mặt kính ô tô uốn cong 3D mượt (lồi nhẹ theo bề ngang Z và cong êm theo Y)
 * dùng cho kính chắn gió trước (windscreen) và kính sau (rear window).
 */
function createCurvedWindscreenGeometry(
  b: ModelBuilder,
  widthZ: number,
  heightY: number,
  bowX: number,
  topTaper = 0.88
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(widthZ, heightY, 16, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i); // [-widthZ/2, +widthZ/2]
    const v = pos.getY(i); // [-heightY/2, +heightY/2]
    const yn = (v + heightY * 0.5) / heightY; // 0 ở đáy, 1 ở đỉnh
    const taper = 1 - yn * (1 - topTaper);
    const zCoord = u * taper;
    const zn = zCoord / (widthZ * 0.5);
    const yArch = 1 - (v / (heightY * 0.5)) ** 2;
    const xCurve = bowX * (1 - zn * zn * 0.85) + bowX * 0.22 * yArch;
    // Xoay về mặt phẳng Y–Z với pháp tuyến +X
    pos.setXYZ(i, xCurve, v, -zCoord);
  }
  geo.computeVertexNormals();
  return b.geo(geo);
}

/** Cập nhật vị trí, hướng và chiều dài ty thủy lực giữa 2 đầu nối cục bộ (zero-alloc) */
function syncHydraulicStrut(
  strutGroup: THREE.Group,
  cylMesh: THREE.Mesh,
  rodMesh: THREE.Mesh,
  basePos: THREE.Vector3,
  tipPos: THREE.Vector3,
  dirScratch: THREE.Vector3,
  upAxis: THREE.Vector3
): void {
  dirScratch.subVectors(tipPos, basePos);
  const len = Math.max(0.015, dirScratch.length());
  strutGroup.position.copy(basePos);
  strutGroup.quaternion.setFromUnitVectors(upAxis, dirScratch.normalize());
  rodMesh.scale.y = len;
  rodMesh.position.y = len * 0.5;
  const cylLen = len * 0.54;
  cylMesh.scale.y = cylLen;
  cylMesh.position.y = cylLen * 0.5;
}

/**
 * 2. NGOẠI THẤT Ô TÔ SEDAN COUPE 4 CỬA 3D PBR + NỘI THẤT CABIN, KHOANG ĐỘNG CƠ & KHOANG CỐP KHOÉT SÂU
 * (Dành riêng cho Target #0: Góc trước 1–15 & Target #1: Góc sau & hông 16–27)
 * - Giữ nguyên 100% tọa độ điểm neo CSS2DObject (1–27 & 28–34), kích thước bao ngoài và groundY = -0.195.
 * - Khoét sâu hốc khoang động cơ (đầy đủ nắp máy, cổ hút, hộp lọc gió, ắc quy, bình nước làm mát/rửa kính,
 *   két nước, que thăm dầu, 2 ty thủy lực + tấm cách nhiệt dưới ca-pô) và hốc cốp sau (lót nỉ, 2 vali xanh/đỏ, 2 ty nâng).
 * - Kính lái & kính hậu uốn cong trong suốt có viền frit đen, cần gạt nước mảnh nằm gọn chân kính,
 *   gương chiếu hậu 2 tông màu có xi-nhan LED & mặt gương phản xạ cao, lưới tản nhiệt chrome phẳng khít.
 */
export function createCarExteriorModel(orientation: 'front' | 'rear'): ARModelRig {
  const b = new ModelBuilder();
  const textures = new ProceduralTextureScope();
  const groundY = -0.195;
  b.addHologramBase(0.56, groundY);

  const car = new THREE.Group();
  const baseYaw = orientation === 'front' ? -0.82 : Math.PI - 0.82;
  car.rotation.y = baseYaw;
  b.root.add(car);

  const visibleSide: 1 | -1 = orientation === 'front' ? 1 : -1;

  // Giữ nguyên 100% tọa độ và logic gắn điểm neo CSS2DObject (1–27 & 28–34)
  const pinAnchor = (
    partKey: string,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = car
  ) => {
    const node = new THREE.Object3D();
    node.position.set(x, y, z);
    parent.add(node);
    b.registerAnchor(partKey, node);
    return node;
  };

  // ── BẢNG VẬT LIỆU PBR ────────────────────────────────────────────────────────────────────
  const bodyMat = b.physMat({
    color: 0xb7cde0,
    metalness: 0.55,
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.25,
  });
  const trimDarkMat = b.stdMat({
    color: 0x151b26,
    metalness: 0.18,
    roughness: 0.72,
    envMapIntensity: 0.72,
  });
  const engineBayWallMat = b.stdMat({
    color: 0x141922,
    metalness: 0.22,
    roughness: 0.82,
    envMapIntensity: 0.45,
  });
  const bootFeltMat = b.stdMat({
    color: 0x222730,
    metalness: 0.04,
    roughness: 0.9,
    envMapIntensity: 0.38,
  });
  const glossBlackMat = b.physMat({
    color: 0x0c111a,
    metalness: 0.35,
    roughness: 0.16,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.2,
  });
  const grilleHexMat = b.stdMat({
    color: 0x0f1520,
    map: textures.get('hexGrilleColor') ?? undefined,
    bumpMap: textures.get('hexGrilleBump') ?? undefined,
    bumpScale: 0.008,
    metalness: 0.36,
    roughness: 0.4,
  });
  const chromeMat = b.physMat({
    color: 0xf4f7fb,
    metalness: 0.95,
    roughness: 0.12,
    clearcoat: 0.55,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.4,
  });
  const mirrorReflectMat = b.physMat({
    color: 0xe2eef8,
    map: textures.get('mirrorReflectionMap') ?? undefined,
    metalness: 0.96,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.55,
  });
  const cabinDarkMat = b.stdMat({
    color: 0x222833,
    metalness: 0.06,
    roughness: 0.86,
    envMapIntensity: 0.45,
  });
  const seatCharcoalMat = b.stdMat({
    color: 0x3b4454,
    metalness: 0.05,
    roughness: 0.85,
    envMapIntensity: 0.52,
  });
  const seatBolsterMat = b.stdMat({
    color: 0x2a313e,
    metalness: 0.06,
    roughness: 0.86,
    envMapIntensity: 0.48,
  });
  const glassMat = b.physMat({
    color: 0xa4c8e0,
    metalness: 0.1,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 0.92,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.48,
  });
  const sunroofGlassMat = b.physMat({
    color: 0x364f68,
    metalness: 0.1,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 0.9,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.45,
  });
  const clearLensMat = b.physMat({
    color: 0xf0f9ff,
    metalness: 0.08,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    envMapIntensity: 1.45,
  });

  const sideZ = 0.204;
  const wheelRadius = 0.095;
  const wheelWidth = 0.056;
  const wheelCenterY = groundY + wheelRadius; // -0.100
  const upAxis = new THREE.Vector3(0, 1, 0);

  const markAsGlass = (mesh: THREE.Mesh, order = 6) => {
    mesh.renderOrder = order;
    mesh.castShadow = false;
    return mesh;
  };

  // ── 1. GẦM XE KÍN + VÁCH HÔNG BO CONG + KHOÉT SÂU KHOANG MÁY & KHOANG CỐP ──────────────────
  // Sàn gầm chassis kín dọc toàn xe
  const underbodyPan = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.92, 0.022, 0.35)),
    trimDarkMat
  );
  underbodyPan.position.set(0, -0.096, 0);
  car.add(underbodyPan);

  // Vách mũi xe phía trước (x = 0.432..0.488) — CHỪA RỖNG HOÀN TOÀN vùng khoang máy x = 0.21..0.432!
  const frontNoseShape = new THREE.Shape();
  frontNoseShape.moveTo(0.432, -0.098);
  frontNoseShape.lineTo(0.456, -0.098);
  frontNoseShape.quadraticCurveTo(0.495, -0.084, 0.492, -0.024);
  frontNoseShape.quadraticCurveTo(0.485, 0.026, 0.438, 0.045);
  frontNoseShape.lineTo(0.432, 0.045);
  frontNoseShape.closePath();
  const frontNoseGeo = b.geo(
    new THREE.ExtrudeGeometry(frontNoseShape, {
      depth: 0.344,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.014,
      bevelSegments: 4,
      curveSegments: 16,
    })
  );
  frontNoseGeo.translate(0, 0, -0.172);
  car.add(new THREE.Mesh(frontNoseGeo, bodyMat));

  // Vách đuôi cốp phía sau (x = -0.49..-0.442) — CHỪA RỖNG HOÀN TOÀN hốc cốp x = -0.442..-0.225!
  const rearTailShape = new THREE.Shape();
  rearTailShape.moveTo(-0.455, -0.098);
  rearTailShape.lineTo(-0.442, -0.098);
  rearTailShape.lineTo(-0.442, 0.048);
  rearTailShape.quadraticCurveTo(-0.488, 0.038, -0.49, -0.036);
  rearTailShape.quadraticCurveTo(-0.488, -0.09, -0.455, -0.098);
  rearTailShape.closePath();
  const rearTailGeo = b.geo(
    new THREE.ExtrudeGeometry(rearTailShape, {
      depth: 0.344,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.014,
      bevelSegments: 4,
      curveSegments: 16,
    })
  );
  rearTailGeo.translate(0, 0, -0.172);
  car.add(new THREE.Mesh(rearTailGeo, bodyMat));

  // Hai vách hông thân xe trái/phải có khoét vòm bánh cong (absarc) và vai cửa liền khối
  const flankShape = new THREE.Shape();
  flankShape.moveTo(-0.448, -0.098);
  flankShape.lineTo(-0.402, -0.098);
  flankShape.absarc(-0.295, wheelCenterY, wheelRadius + 0.012, Math.PI, 0, true);
  flankShape.lineTo(0.188, -0.098);
  flankShape.absarc(0.295, wheelCenterY, wheelRadius + 0.012, Math.PI, 0, true);
  flankShape.lineTo(0.452, -0.098);
  flankShape.quadraticCurveTo(0.49, -0.078, 0.486, -0.02);
  flankShape.quadraticCurveTo(0.476, 0.03, 0.415, 0.05);
  flankShape.quadraticCurveTo(0.31, 0.068, 0.205, 0.073);
  flankShape.lineTo(-0.24, 0.075);
  flankShape.quadraticCurveTo(-0.365, 0.076, -0.452, 0.06);
  flankShape.quadraticCurveTo(-0.488, 0.04, -0.484, -0.04);
  flankShape.quadraticCurveTo(-0.48, -0.09, -0.448, -0.098);

  const flankGeo = b.geo(
    new THREE.ExtrudeGeometry(flankShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 4,
      curveSegments: 24,
    })
  );
  ([-1, 1] as const).forEach((side) => {
    const flank = new THREE.Mesh(flankGeo, bodyMat);
    flank.position.z = side > 0 ? 0.16 : -0.196;
    car.add(flank);

    // Đường gân hông Kodo uốn mềm
    const creaseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.44, 0.025, side * 0.203),
      new THREE.Vector3(0.295, 0.048, side * 0.208),
      new THREE.Vector3(0.05, 0.038, side * 0.205),
      new THREE.Vector3(-0.22, 0.052, side * 0.207),
      new THREE.Vector3(-0.45, 0.042, side * 0.201),
    ]);
    car.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(creaseCurve, 28, 0.0046, 8, false)), bodyMat)
    );

    // Các đường khe cửa (door seams) mảnh sắc nét: mép trước, khe giữa 2 cửa, mép sau
    [
      [
        new THREE.Vector3(0.185, -0.088, side * 0.206),
        new THREE.Vector3(0.188, 0.005, side * 0.207),
        new THREE.Vector3(0.202, 0.072, side * 0.203),
      ],
      [
        new THREE.Vector3(-0.02, -0.088, side * 0.206),
        new THREE.Vector3(-0.02, 0.005, side * 0.207),
        new THREE.Vector3(-0.02, 0.073, side * 0.203),
      ],
      [
        new THREE.Vector3(-0.195, -0.085, side * 0.206),
        new THREE.Vector3(-0.215, 0.005, side * 0.207),
        new THREE.Vector3(-0.242, 0.074, side * 0.203),
      ],
    ].forEach((pts) => {
      car.add(
        new THREE.Mesh(
          b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0017, 6, false)),
          trimDarkMat
        )
      );
    });
  });

  // Lót hốc bánh tối màu cho 4 bánh xe
  const wellLinerGeo = b.geo(
    new THREE.CylinderGeometry(wheelRadius + 0.014, wheelRadius + 0.014, 0.082, 24, 1, true, 0, Math.PI)
  );
  [
    [0.295, 1],
    [0.295, -1],
    [-0.295, 1],
    [-0.295, -1],
  ].forEach(([wx, side]) => {
    const liner = new THREE.Mesh(wellLinerGeo, trimDarkMat);
    liner.rotation.z = Math.PI / 2;
    liner.rotation.y = Math.PI / 2;
    liner.position.set(wx, wheelCenterY, side * 0.165);
    car.add(liner);
  });

  // ── 2. KHOANG ĐỘNG CƠ KHOÉT SÂU + CỤM ĐỘNG CƠ 3D CHI TIẾT DƯỚI NẮP CA-PÔ ─────────────────
  // Tường vách ngăn khoang máy (firewall), 2 tường hông khoang máy, sàn khoang & giằng két nước
  const firewall = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.018, 0.145, 0.328)),
    engineBayWallMat
  );
  firewall.position.set(0.206, -0.01, 0);
  const bayFloor = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.23, 0.014, 0.315)),
    engineBayWallMat
  );
  bayFloor.position.set(0.32, -0.072, 0);
  const radSupport = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.022, 0.016, 0.325)),
    trimDarkMat
  );
  radSupport.position.set(0.432, 0.036, 0);
  car.add(firewall, bayFloor, radSupport);

  ([-1, 1] as const).forEach((side) => {
    const bayWall = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.228, 0.125, 0.014)),
      engineBayWallMat
    );
    bayWall.position.set(0.32, -0.01, side * 0.156);
    car.add(bayWall);
  });

  // Két nước làm mát nhôm (radiator) phía trước khoang máy
  const radiator = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.02, 0.088, 0.24)),
    b.physMat({ color: 0x94a3b8, metalness: 0.82, roughness: 0.34 })
  );
  radiator.position.set(0.418, -0.012, 0);
  car.add(radiator);

  // Cụm động cơ + nắp che máy có gân nổi + hộp số (28. gear, 29. manual, 30. automatic)
  const engineBayGroup = new THREE.Group();
  engineBayGroup.position.set(0.315, -0.015, 0);
  car.add(engineBayGroup);

  const engineBlock = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.132, 0.072, 0.145)),
    b.stdMat({ color: 0x334155, metalness: 0.68, roughness: 0.38 })
  );
  engineBlock.position.set(0, -0.008, -0.006);
  engineBayGroup.add(engineBlock);

  // Nắp che máy dập gân nổi + logo bạc nhỏ + nắp châm dầu (oil filler cap)
  const coverMat = b.physMat({
    color: 0x1e293b,
    metalness: 0.42,
    roughness: 0.34,
    clearcoat: 0.35,
  });
  const engineCover = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.118, 0.024, 0.122)), coverMat);
  engineCover.position.set(0.002, 0.036, -0.006);
  engineBayGroup.add(engineCover);

  [-0.036, -0.012, 0.012, 0.036].forEach((rz) => {
    const rib = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.095, 0.006, 0.009)), trimDarkMat);
    rib.position.set(0.004, 0.05, rz - 0.006);
    engineBayGroup.add(rib);
  });
  const engineBadge = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.022, 0.004, 0.038)),
    chromeMat
  );
  engineBadge.position.set(0.004, 0.051, -0.006);
  const oilCap = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.011, 0.012, 0.012, 16)),
    glossBlackMat
  );
  oilCap.position.set(0.034, 0.053, -0.038);
  engineBayGroup.add(engineBadge, oilCap);

  // Cổ hút gió 4 nhánh (intake manifold) nối sang hộp lọc gió bên phải (-Z)
  const airbox = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.072, 0.056, 0.068)),
    trimDarkMat
  );
  airbox.position.set(0.052, 0.004, -0.108);
  engineBayGroup.add(airbox);
  [-0.032, -0.011, 0.011, 0.032].forEach((iz) => {
    const runner = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.048, 0.022, iz - 0.006),
      new THREE.Vector3(0.068, 0.036, iz - 0.006),
      new THREE.Vector3(0.072, 0.012, iz - 0.006),
    ]);
    engineBayGroup.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(runner, 10, 0.0065, 8, false)), trimDarkMat)
    );
  });
  const intakeDuct = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.035, 0.03, -0.055),
    new THREE.Vector3(0.045, 0.035, -0.088),
    new THREE.Vector3(0.052, 0.025, -0.105),
  ]);
  engineBayGroup.add(
    new THREE.Mesh(b.geo(new THREE.TubeGeometry(intakeDuct, 12, 0.01, 10, false)), trimDarkMat)
  );

  // Ống nước làm mát cao su nối động cơ ra két nước + que thăm dầu đầu vàng
  const coolantHose = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.052, 0.028, 0.034),
    new THREE.Vector3(0.078, 0.034, 0.045),
    new THREE.Vector3(0.098, 0.018, 0.048),
  ]);
  engineBayGroup.add(
    new THREE.Mesh(b.geo(new THREE.TubeGeometry(coolantHose, 12, 0.0075, 8, false)), trimDarkMat)
  );
  const dipstickTube = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.0025, 0.0025, 0.042, 8)),
    trimDarkMat
  );
  dipstickTube.position.set(0.055, 0.028, 0.042);
  dipstickTube.rotation.z = -0.25;
  const dipstickRing = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.007, 0.0022, 8, 14)),
    b.stdMat({ color: 0xeab308, roughness: 0.35 })
  );
  dipstickRing.position.set(0.06, 0.051, 0.042);
  engineBayGroup.add(dipstickTube, dipstickRing);

  // Bình ắc quy vuông màu đen có 2 cực đỏ (+) và xanh dương (-) một bên
  const battery = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.076, 0.062, 0.064)),
    glossBlackMat
  );
  battery.position.set(-0.052, 0.002, -0.108);
  const batRed = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.0065, 0.0065, 0.01, 12)),
    b.stdMat({ color: 0xdc2626, roughness: 0.38 })
  );
  batRed.position.set(-0.034, 0.036, -0.092);
  const batBlue = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.0065, 0.0065, 0.01, 12)),
    b.stdMat({ color: 0x2563eb, roughness: 0.38 })
  );
  batBlue.position.set(-0.068, 0.036, -0.122);
  engineBayGroup.add(battery, batRed, batBlue);

  // Bình nước làm mát trắng mờ & bình nước rửa kính nắp xanh ở bên còn lại (+Z)
  const coolantTank = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.024, 0.026, 0.048, 16)),
    b.physMat({ color: 0xf1f5f9, roughness: 0.32, transparent: true, opacity: 0.85 })
  );
  coolantTank.position.set(-0.048, 0.008, 0.114);
  const coolantCap = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 14)),
    trimDarkMat
  );
  coolantCap.position.set(-0.048, 0.036, 0.114);
  const washerTank = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.019, 0.021, 0.046, 14)),
    b.physMat({ color: 0xe2e8f0, roughness: 0.35, transparent: true, opacity: 0.86 })
  );
  washerTank.position.set(0.046, 0.004, 0.116);
  const washerBlueCap = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.01, 0.01, 0.009, 14)),
    b.stdMat({ color: 0x0ea5e9, roughness: 0.3 })
  );
  washerBlueCap.position.set(0.046, 0.031, 0.116);
  engineBayGroup.add(coolantTank, coolantCap, washerTank, washerBlueCap);

  // Hộp số & bánh răng chuyển động (28. gear, 29. manual, 30. automatic)
  const gearboxCase = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.028, 0.032, 0.088, 16)),
    b.physMat({ color: 0x94a3b8, metalness: 0.85, roughness: 0.26, clearcoat: 0.3 })
  );
  gearboxCase.rotation.z = Math.PI / 2;
  gearboxCase.position.set(-0.052, 0.012, 0.048);
  const gearWheel = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.018, 0.005, 8, 16)),
    chromeMat
  );
  gearWheel.position.set(-0.035, 0.018, 0.078);
  engineBayGroup.add(gearboxCase, gearWheel);
  b.register('gearbox', engineBlock, engineCover, gearboxCase, gearWheel);
  pinAnchor('gearbox', 0.31, 0.095, visibleSide * 0.04);

  // ── 3. KHOANG CỐP SAU KHOÉT SÂU LÓT NỈ + 2 VALI XANH/ĐỎ + LỐP DỰ PHÒNG ────────────────────
  // Vách ngăn lưng ghế sau, 2 vách hông cốp và sàn cốp phẳng lót nỉ xám tối (roughness 0.9)
  const bootFrontWall = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.018, 0.145, 0.322)),
    bootFeltMat
  );
  bootFrontWall.position.set(-0.224, -0.006, 0);
  const bootFloor = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.225, 0.014, 0.314)),
    bootFeltMat
  );
  bootFloor.position.set(-0.335, -0.068, 0);
  car.add(bootFrontWall, bootFloor);

  // Đường gờ lót sàn cốp
  [-0.095, -0.032, 0.032, 0.095].forEach((fz) => {
    const floorRib = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.19, 0.003, 0.008)),
      trimDarkMat
    );
    floorRib.position.set(-0.335, -0.059, fz);
    car.add(floorRib);
  });

  ([-1, 1] as const).forEach((side) => {
    const bootSideWall = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.225, 0.125, 0.014)),
      bootFeltMat
    );
    bootSideWall.position.set(-0.335, -0.008, side * 0.154);
    car.add(bootSideWall);
  });

  // 2 chiếc vali/túi du lịch đặt gọn trong khoang cốp (xanh navy & đỏ đô có tay kéo)
  const navySuitcaseMat = b.physMat({
    color: 0x1e3a8a,
    metalness: 0.16,
    roughness: 0.42,
    clearcoat: 0.35,
  });
  const navyBag = new THREE.Group();
  navyBag.position.set(-0.34, -0.022, -0.068);
  const navyBody = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.125, 0.072, 0.095)), navySuitcaseMat);
  const navyHandleL = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.0025, 0.0025, 0.018, 8)), chromeMat);
  navyHandleL.position.set(-0.025, 0.044, -0.022);
  const navyHandleR = navyHandleL.clone();
  navyHandleR.position.z = 0.022;
  const navyGrip = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.008, 0.006, 0.052)), glossBlackMat);
  navyGrip.position.set(-0.025, 0.052, 0);
  navyBag.add(navyBody, navyHandleL, navyHandleR, navyGrip);
  car.add(navyBag);

  const burgundyBagMat = b.stdMat({ color: 0x881337, roughness: 0.65, metalness: 0.06 });
  const redBag = new THREE.Group();
  redBag.position.set(-0.348, -0.026, 0.066);
  const redBody = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.115, 0.062, 0.088)), burgundyBagMat);
  const redStrapA = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.01, 0.066, 0.092)), trimDarkMat);
  redStrapA.position.x = -0.026;
  const redStrapB = redStrapA.clone();
  redStrapB.position.x = 0.026;
  const redHandle = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.015, 0.003, 8, 14, Math.PI)),
    trimDarkMat
  );
  redHandle.position.set(0, 0.032, 0);
  redBag.add(redBody, redStrapA, redStrapB, redHandle);
  car.add(redBag);

  // 31. Lốp dự phòng nằm âm gọn sát gầm sàn cốp (không che vali, hiện rõ khi nhấn chọn spareTyre)
  const spareTyreGroup = new THREE.Group();
  spareTyreGroup.position.set(-0.335, -0.054, 0);
  const spareRubber = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.058, 0.058, 0.024, 24)),
    trimDarkMat
  );
  const spareRim = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.036, 0.036, 0.026, 18)),
    b.physMat({ color: 0xdce5f0, metalness: 0.88, roughness: 0.2 })
  );
  spareTyreGroup.add(spareRubber, spareRim);
  car.add(spareTyreGroup);
  b.register('spareTyre', spareRubber, spareRim);
  pinAnchor('spareTyre', -0.38, 0.095, 0);

  // ── 4. KHOANG NỘI THẤT CABIN TỐI MÀU NHÌN XUYÊN QUA KÍNH ─────────────────────────────────
  const interiorGroup = new THREE.Group();
  car.add(interiorGroup);

  const cabinFloor = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.42, 0.02, 0.31)),
    cabinDarkMat
  );
  cabinFloor.position.set(-0.015, -0.072, 0);
  interiorGroup.add(cabinFloor);

  ([-1, 1] as const).forEach((side) => {
    const doorCard = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.42, 0.132, 0.018)),
      cabinDarkMat
    );
    doorCard.position.set(-0.015, 0.0, side * 0.154);
    interiorGroup.add(doorCard);
  });

  // Bệ tỳ tay trung tâm + cần số
  const consoleTunnel = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.32, 0.068, 0.056)),
    cabinDarkMat
  );
  consoleTunnel.position.set(0.03, -0.028, 0);
  const armrest = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.12, 0.028, 0.062)),
    seatBolsterMat
  );
  armrest.position.set(-0.04, 0.018, 0);
  const shifterStalk = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.0045, 0.006, 0.038, 10)),
    chromeMat
  );
  shifterStalk.position.set(0.085, 0.024, 0);
  shifterStalk.rotation.z = -0.15;
  const shifterKnob = new THREE.Mesh(
    b.geo(new THREE.SphereGeometry(0.011, 12, 10)),
    glossBlackMat
  );
  shifterKnob.position.set(0.088, 0.044, 0);
  interiorGroup.add(consoleTunnel, armrest, shifterStalk, shifterKnob);

  // Bảng táp-lô uốn nhẹ + vòm đồng hồ lái + màn hình trung tâm
  const dashShape = new THREE.Shape();
  dashShape.moveTo(-0.055, -0.035);
  dashShape.lineTo(0.052, -0.035);
  dashShape.quadraticCurveTo(0.058, 0.014, 0.036, 0.032);
  dashShape.quadraticCurveTo(-0.01, 0.038, -0.055, 0.024);
  dashShape.closePath();
  const dashGeo = b.geo(
    new THREE.ExtrudeGeometry(dashShape, {
      depth: 0.296,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 3,
    })
  );
  dashGeo.translate(0, 0, -0.148);
  const dashboard = new THREE.Mesh(dashGeo, cabinDarkMat);
  dashboard.position.set(0.16, 0.052, 0);
  interiorGroup.add(dashboard);

  const driverZ = -0.072;
  const clusterHood = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.036, 0.038, 0.058, 18, 1, false, 0, Math.PI)),
    seatBolsterMat
  );
  clusterHood.rotation.z = Math.PI / 2;
  clusterHood.rotation.x = Math.PI / 2;
  clusterHood.position.set(0.145, 0.085, driverZ);
  const centerScreen = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.01, 0.026, 0.046)),
    b.stdMat({ color: 0x0f172a, emissive: 0x0ea5e9, emissiveIntensity: 0.32, roughness: 0.2 })
  );
  centerScreen.position.set(0.14, 0.096, 0);
  interiorGroup.add(clusterHood, centerScreen);

  // Vô-lăng 3 chấu nghiêng ở ghế lái bên trái
  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(0.105, 0.074, driverZ);
  steeringGroup.rotation.z = -0.36;
  const steeringColumn = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.01, 0.012, 0.06, 12)),
    cabinDarkMat
  );
  steeringColumn.rotation.z = Math.PI / 2;
  steeringColumn.position.x = 0.032;
  const steeringRim = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.036, 0.0055, 10, 24)),
    glossBlackMat
  );
  steeringRim.rotation.y = Math.PI / 2;
  const steeringHub = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.013, 0.014, 0.014, 14)),
    seatBolsterMat
  );
  steeringHub.rotation.z = Math.PI / 2;
  steeringGroup.add(steeringColumn, steeringRim, steeringHub);
  [-0.35, Math.PI + 0.35, -Math.PI / 2].forEach((ang) => {
    const spoke = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.0032, 0.004, 0.032, 8)),
      chromeMat
    );
    spoke.position.set(0, Math.sin(ang) * 0.017, Math.cos(ang) * 0.017);
    spoke.rotation.x = -ang + Math.PI / 2;
    steeringGroup.add(spoke);
  });
  interiorGroup.add(steeringGroup);

  // Gương chiếu hậu bên trong gắn sát mép trên kính lái
  const innerMirrorStalk = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.003, 0.003, 0.022, 8)),
    cabinDarkMat
  );
  innerMirrorStalk.position.set(0.132, 0.175, 0);
  const innerMirrorBody = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.012, 0.018, 0.056)),
    glossBlackMat
  );
  innerMirrorBody.position.set(0.128, 0.163, 0);
  interiorGroup.add(innerMirrorStalk, innerMirrorBody);

  // 2 ghế trước dáng thể thao có tựa lưng cong + 2 tựa đầu tách rời
  const frontBackShape = new THREE.Shape();
  frontBackShape.moveTo(-0.016, 0);
  frontBackShape.lineTo(0.018, 0);
  frontBackShape.quadraticCurveTo(0.026, 0.06, 0.01, 0.118);
  frontBackShape.lineTo(-0.012, 0.118);
  frontBackShape.quadraticCurveTo(-0.022, 0.06, -0.016, 0);
  const frontBackGeo = b.geo(
    new THREE.ExtrudeGeometry(frontBackShape, {
      depth: 0.092,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.007,
      bevelSegments: 3,
    })
  );
  frontBackGeo.translate(0, 0, -0.046);

  const headrestGeo = b.geo(new THREE.BoxGeometry(0.026, 0.036, 0.052));
  const postGeo = b.geo(new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 8));

  [-0.072, 0.072].forEach((sz) => {
    const seat = new THREE.Group();
    seat.position.set(0.015, -0.05, sz);
    const cushion = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.11, 0.032, 0.105)),
      seatCharcoalMat
    );
    cushion.position.set(0.022, 0.016, 0);
    const backrest = new THREE.Mesh(frontBackGeo, seatCharcoalMat);
    backrest.position.set(-0.028, 0.022, 0);
    backrest.rotation.z = 0.24;

    const hrGroup = new THREE.Group();
    hrGroup.position.set(-0.062, 0.155, 0);
    hrGroup.rotation.z = 0.18;
    const hr = new THREE.Mesh(headrestGeo, seatBolsterMat);
    const p1 = new THREE.Mesh(postGeo, chromeMat);
    p1.position.set(0, -0.022, -0.014);
    const p2 = new THREE.Mesh(postGeo, chromeMat);
    p2.position.set(0, -0.022, 0.014);
    hrGroup.add(hr, p1, p2);
    seat.add(cushion, backrest, hrGroup);
    interiorGroup.add(seat);
  });

  // Băng ghế sau + giá để đồ sau + 3 tựa đầu nhìn rõ qua kính hậu
  const rearSeatCushion = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.105, 0.034, 0.265)),
    seatCharcoalMat
  );
  rearSeatCushion.position.set(-0.125, -0.034, 0);
  const rearSeatBack = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.034, 0.115, 0.265)),
    seatCharcoalMat
  );
  rearSeatBack.position.set(-0.182, 0.034, 0);
  rearSeatBack.rotation.z = 0.26;
  const parcelShelf = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.125, 0.014, 0.28)),
    cabinDarkMat
  );
  parcelShelf.position.set(-0.258, 0.084, 0);
  interiorGroup.add(rearSeatCushion, rearSeatBack, parcelShelf);

  [-0.086, 0, 0.086].forEach((hz, idx) => {
    const rhr = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.024, idx === 1 ? 0.03 : 0.036, idx === 1 ? 0.048 : 0.056)),
      seatBolsterMat
    );
    rhr.position.set(-0.205, idx === 1 ? 0.102 : 0.106, hz);
    rhr.rotation.z = 0.22;
    interiorGroup.add(rhr);
  });

  interiorGroup.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.renderOrder = 1;
  });

  // ── 5. KHUNG MUI CABIN RỖNG (Cột A, B, C, mái khoét cửa sổ trời, viền chrome DLO) ────────
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.155, -0.142);
  roofShape.lineTo(0.115, -0.142);
  roofShape.quadraticCurveTo(0.13, 0, 0.115, 0.142);
  roofShape.lineTo(-0.155, 0.142);
  roofShape.quadraticCurveTo(-0.17, 0, -0.155, -0.142);
  const sunroofHole = new THREE.Path();
  sunroofHole.moveTo(-0.052, -0.1);
  sunroofHole.lineTo(0.09, -0.1);
  sunroofHole.lineTo(0.09, 0.1);
  sunroofHole.lineTo(-0.052, 0.1);
  sunroofHole.closePath();
  roofShape.holes.push(sunroofHole);

  const roofGeo = b.geo(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 3,
      curveSegments: 16,
    })
  );
  roofGeo.rotateX(Math.PI / 2);
  const roofPanel = new THREE.Mesh(roofGeo, bodyMat);
  roofPanel.position.set(0, 0.202, 0);
  car.add(roofPanel);
  b.register('roof', roofPanel);
  pinAnchor('roof', -0.05, 0.215, visibleSide * 0.06);

  [
    [0.019, 0.199, 0.102, 0.148, 0.008, 0.008],
    [0.019, 0.199, -0.102, 0.148, 0.008, 0.008],
    [0.091, 0.199, 0, 0.008, 0.008, 0.21],
    [-0.053, 0.199, 0, 0.008, 0.008, 0.21],
  ].forEach(([fx, fy, fz, fw, fh, fd]) => {
    const bar = new THREE.Mesh(b.geo(new THREE.BoxGeometry(fw, fh, fd)), trimDarkMat);
    bar.position.set(fx, fy, fz);
    car.add(bar);
  });

  const sunroof = markAsGlass(
    new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.142, 0.006, 0.198)), sunroofGlassMat),
    7
  );
  sunroof.position.set(0.02, 0.203, 0);
  car.add(sunroof);
  b.register('sunroof', sunroof);
  pinAnchor('sunroof', 0.02, 0.218, 0);

  ([-1, 1] as const).forEach((side) => {
    const archRailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.246, 0.068, side * 0.172),
      new THREE.Vector3(0.185, 0.146, side * 0.154),
      new THREE.Vector3(0.108, 0.194, side * 0.146),
      new THREE.Vector3(-0.02, 0.2, side * 0.146),
      new THREE.Vector3(-0.145, 0.19, side * 0.148),
      new THREE.Vector3(-0.248, 0.144, side * 0.158),
      new THREE.Vector3(-0.342, 0.068, side * 0.176),
    ]);
    car.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(archRailCurve, 34, 0.0145, 10, false)), bodyMat)
    );

    const innerArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.236, 0.068, side * 0.158),
      new THREE.Vector3(0.176, 0.142, side * 0.14),
      new THREE.Vector3(0.1, 0.186, side * 0.132),
      new THREE.Vector3(-0.138, 0.182, side * 0.134),
      new THREE.Vector3(-0.238, 0.138, side * 0.144),
      new THREE.Vector3(-0.326, 0.068, side * 0.16),
    ]);
    car.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(innerArchCurve, 28, 0.011, 8, false)), cabinDarkMat)
    );

    const cSailShape = new THREE.Shape();
    cSailShape.moveTo(-0.34, 0.068);
    cSailShape.lineTo(-0.235, 0.074);
    cSailShape.quadraticCurveTo(-0.185, 0.142, -0.125, 0.184);
    cSailShape.lineTo(-0.162, 0.184);
    cSailShape.quadraticCurveTo(-0.258, 0.144, -0.34, 0.068);
    const cSailGeo = b.geo(
      new THREE.ExtrudeGeometry(cSailShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.004,
        bevelSegments: 2,
      })
    );
    const cSail = new THREE.Mesh(cSailGeo, bodyMat);
    cSail.position.z = side > 0 ? 0.152 : -0.168;
    car.add(cSail);

    const bPillarOuter = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.028, 0.118, 0.01)),
      glossBlackMat
    );
    bPillarOuter.position.set(-0.018, 0.132, side * 0.156);
    bPillarOuter.rotation.x = side * 0.16;
    const bPillarInner = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.032, 0.118, 0.016)),
      cabinDarkMat
    );
    bPillarInner.position.set(-0.018, 0.132, side * 0.145);
    bPillarInner.rotation.x = side * 0.16;
    car.add(bPillarOuter, bPillarInner);

    // Gioăng cao su đen + nẹp chrome mảnh DLO quanh kính cửa bên
    const dloUpperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.215, 0.075, side * 0.172),
      new THREE.Vector3(0.148, 0.15, side * 0.154),
      new THREE.Vector3(0.068, 0.182, side * 0.148),
      new THREE.Vector3(-0.115, 0.18, side * 0.15),
      new THREE.Vector3(-0.208, 0.134, side * 0.162),
      new THREE.Vector3(-0.25, 0.082, side * 0.172),
    ]);
    const dloLowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.25, 0.082, side * 0.172),
      new THREE.Vector3(-0.02, 0.078, side * 0.172),
      new THREE.Vector3(0.215, 0.075, side * 0.172),
    ]);
    car.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(dloUpperCurve, 28, 0.0036, 8, false)), chromeMat),
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(dloLowerCurve, 16, 0.0034, 8, false)), chromeMat)
    );
  });

  // ── 6. KÍNH CHẮN GIÓ CONG CÓ VIỀN FRIT ĐEN (3. windscreen) & CẦN GẠT MẢNH CHÂN KÍNH (4) ───
  const windscreenGroup = new THREE.Group();
  windscreenGroup.position.set(0.194, 0.144, 0);
  windscreenGroup.rotation.z = 0.72;
  car.add(windscreenGroup);

  // Tấm kính chắn gió cong 3D ôm khít cột A
  const wsCurvedGeo = createCurvedWindscreenGeometry(b, 0.304, 0.178, 0.012, 0.89);
  const windscreen = markAsGlass(new THREE.Mesh(wsCurvedGeo, glassMat), 6);
  windscreenGroup.add(windscreen);
  b.register('windscreen', windscreen);
  pinAnchor('windscreen', 0.012, 0.02, visibleSide * 0.055, windscreenGroup);

  // Viền đen ceramic frit & gioăng cao su ôm quanh 4 mép kính lái
  const wsTopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.002, 0.089, -0.135),
    new THREE.Vector3(0.012, 0.089, 0),
    new THREE.Vector3(0.002, 0.089, 0.135),
  ]);
  const wsBotCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.003, -0.089, -0.152),
    new THREE.Vector3(0.013, -0.089, 0),
    new THREE.Vector3(0.003, -0.089, 0.152),
  ]);
  const wsSideL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.002, -0.089, -0.152),
    new THREE.Vector3(0.004, 0, -0.144),
    new THREE.Vector3(0.002, 0.089, -0.135),
  ]);
  const wsSideR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.002, -0.089, 0.152),
    new THREE.Vector3(0.004, 0, 0.144),
    new THREE.Vector3(0.002, 0.089, 0.135),
  ]);
  [wsTopCurve, wsBotCurve, wsSideL, wsSideR].forEach((curve, idx) => {
    windscreenGroup.add(
      new THREE.Mesh(
        b.geo(new THREE.TubeGeometry(curve, 16, idx === 1 ? 0.0075 : 0.0045, 8, false)),
        trimDarkMat
      )
    );
  });

  // Cặp cần gạt nước mảnh đặt nằm thấp gọn đúng chân kính (cowl panel) & quét nhịp mượt
  const wiperArmMat = b.stdMat({ color: 0x161b24, metalness: 0.45, roughness: 0.38 });
  const wiperBladeMat = b.stdMat({ color: 0x080b12, roughness: 0.85, metalness: 0.06 });

  const wipers: THREE.Group[] = [];
  [-0.085, 0.025].forEach((zPos) => {
    const wp = new THREE.Group();
    // Đặt ngay sát chân kính (y = -0.080), thanh mảnh hướng ngang theo cowl (-Z/+Z) khi nghỉ
    wp.position.set(0.015, -0.08, zPos);

    const pivotCap = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.0045, 0.0052, 0.005, 12)),
      trimDarkMat
    );
    pivotCap.rotation.z = Math.PI / 2;

    // Cần mảnh nằm ngang dọc chân kính (hướng +Z từ trục xoay)
    const arm = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.0028, 0.0036, 0.056)), wiperArmMat);
    arm.position.set(0.001, 0.002, 0.028);

    // Lưỡi gạt cao su mảnh ôm sát cong kính
    const blade = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.0026, 0.0038, 0.086)), wiperBladeMat);
    blade.position.set(-0.0005, 0.004, 0.054);

    wp.add(pivotCap, arm, blade);
    windscreenGroup.add(wp);
    wipers.push(wp);
    b.register('wiper', pivotCap, arm, blade);
  });
  pinAnchor('wiper', 0.02, -0.022, visibleSide * 0.035, windscreenGroup);

  // ── 7. NẮP CA-PÔ BẢN LỀ (5. bonnet) + TẤM CÁCH NHIỆT + 2 TY THỦY LỰC ─────────────────────
  const bonnetPivot = new THREE.Group();
  bonnetPivot.position.set(0.225, 0.082, 0);
  car.add(bonnetPivot);

  const bonnetProfile = new THREE.Shape();
  bonnetProfile.moveTo(0, -0.008);
  bonnetProfile.quadraticCurveTo(0.11, 0.004, 0.225, -0.028);
  bonnetProfile.lineTo(0.22, -0.038);
  bonnetProfile.quadraticCurveTo(0.11, -0.008, 0, -0.016);
  bonnetProfile.closePath();
  const bonnetGeo = b.geo(
    new THREE.ExtrudeGeometry(bonnetProfile, {
      depth: 0.306,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 16,
    })
  );
  bonnetGeo.translate(0, 0, -0.153);
  const bonnet = new THREE.Mesh(bonnetGeo, bodyMat);
  bonnetPivot.add(bonnet);

  // Tấm cách nhiệt màu xám đen gắn mặt dưới nắp ca-pô
  const underHoodPad = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.185, 0.005, 0.255)),
    bootFeltMat
  );
  underHoodPad.position.set(0.105, -0.015, 0);
  underHoodPad.rotation.z = -0.1;
  bonnetPivot.add(underHoodPad);

  // 2 đường gân nổi nhẹ trên nắp ca-pô
  [-0.095, 0.095].forEach((z) => {
    const hoodCrease = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.015, -0.004, z * 1.15),
      new THREE.Vector3(0.115, 0.001, z),
      new THREE.Vector3(0.212, -0.022, z * 0.8),
    ]);
    bonnetPivot.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(hoodCrease, 14, 0.0038, 8, false)), bodyMat)
    );
  });

  // 2 thanh ty thủy lực nhỏ nối thành khoang máy với mặt dưới nắp ca-pô
  const bonnetStruts = [-0.146, 0.146].map((z) => {
    const strutGroup = new THREE.Group();
    const cyl = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.004, 0.004, 1, 8)),
      trimDarkMat
    );
    const rod = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.0024, 0.0024, 1, 8)),
      chromeMat
    );
    strutGroup.add(rod, cyl);
    strutGroup.visible = false;
    car.add(strutGroup);

    const tipLocal = new THREE.Object3D();
    tipLocal.position.set(0.11, -0.018, z);
    bonnetPivot.add(tipLocal);
    return {
      strutGroup,
      cyl,
      rod,
      base: new THREE.Vector3(0.355, 0.044, z),
      tipLocal,
    };
  });
  b.register('bonnet', bonnet);
  pinAnchor('bonnet', 0.12, 0.018, 0, bonnetPivot);

  // Khe viền nắp ca-pô mảnh sắc nét tạo cảm giác tách mảng thân vỏ thật
  [-0.161, 0.161].forEach((z) => {
    const seamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.225, 0.072, z),
      new THREE.Vector3(0.335, 0.068, z * 0.99),
      new THREE.Vector3(0.445, 0.045, z * 0.96),
    ]);
    car.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(seamCurve, 12, 0.0017, 6, false)), trimDarkMat)
    );
  });

  // ── 8. NẮP CỐP SAU BẢN LỀ (20. boot) + TẤM NỈ MẶT TRONG + 2 TY NÂNG ───────────────────────
  const bootPivot = new THREE.Group();
  bootPivot.position.set(-0.315, 0.082, 0);
  car.add(bootPivot);

  const bootProfile = new THREE.Shape();
  bootProfile.moveTo(0, -0.006);
  bootProfile.quadraticCurveTo(-0.08, -0.004, -0.155, -0.02);
  bootProfile.lineTo(-0.15, -0.03);
  bootProfile.quadraticCurveTo(-0.075, -0.016, 0, -0.015);
  bootProfile.closePath();
  const bootGeo = b.geo(
    new THREE.ExtrudeGeometry(bootProfile, {
      depth: 0.306,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.007,
      bevelSegments: 3,
    })
  );
  bootGeo.translate(0, 0, -0.153);
  const bootLid = new THREE.Mesh(bootGeo, bodyMat);
  bootPivot.add(bootLid);

  // Tấm ốp nỉ xám tối mặt trong nắp cốp
  const bootLidLiner = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.125, 0.005, 0.255)),
    bootFeltMat
  );
  bootLidLiner.position.set(-0.075, -0.019, 0);
  bootLidLiner.rotation.z = 0.09;
  bootPivot.add(bootLidLiner);

  // 2 ty nâng nắp cốp tự co giãn khi cốp mở
  const bootStruts = [-0.144, 0.144].map((z) => {
    const strutGroup = new THREE.Group();
    const cyl = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.0036, 0.0036, 1, 8)),
      trimDarkMat
    );
    const rod = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 8)),
      chromeMat
    );
    strutGroup.add(rod, cyl);
    strutGroup.visible = false;
    car.add(strutGroup);

    const tipLocal = new THREE.Object3D();
    tipLocal.position.set(-0.088, -0.018, z);
    bootPivot.add(tipLocal);
    return {
      strutGroup,
      cyl,
      rod,
      base: new THREE.Vector3(-0.375, 0.044, z),
      tipLocal,
    };
  });
  b.register('boot', bootLid);
  pinAnchor('boot', -0.08, 0.02, 0, bootPivot);

  // Khe viền nắp cốp mảnh sắc nét
  [-0.16, 0.16].forEach((z) => {
    const seamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.315, 0.075, z),
      new THREE.Vector3(-0.4, 0.068, z * 0.99),
      new THREE.Vector3(-0.468, 0.052, z * 0.96),
    ]);
    car.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(seamCurve, 10, 0.0017, 6, false)), trimDarkMat)
    );
  });

  // ── 9. ĐẦU XE PHẲNG KHÍT (FLUSH GRILLE): LƯỚI NAN NGANG ĐEN SÂU, VIỀN CHROME MẢNH & LOGO ──
  // Hốc lưới tản nhiệt ngũ/lục giác đặt phẳng khít mặt cản trước (x = 0.492..0.506)
  const grilleOuterShape = new THREE.Shape();
  grilleOuterShape.moveTo(-0.118, 0.032);
  grilleOuterShape.lineTo(0.118, 0.032);
  grilleOuterShape.lineTo(0.094, -0.035);
  grilleOuterShape.quadraticCurveTo(0, -0.046, -0.094, -0.035);
  grilleOuterShape.closePath();

  // Viền chrome mảnh phẳng khít mặt cản (dùng Shape có lỗ khoét thay vì ống dày nhô ra ngoài!)
  const grilleFrameShape = grilleOuterShape.clone();
  const grilleInnerHole = new THREE.Path();
  grilleInnerHole.moveTo(-0.109, 0.025);
  grilleInnerHole.lineTo(0.109, 0.025);
  grilleInnerHole.lineTo(0.087, -0.028);
  grilleInnerHole.quadraticCurveTo(0, -0.038, -0.087, -0.028);
  grilleInnerHole.closePath();
  grilleFrameShape.holes.push(grilleInnerHole);

  const grilleChromeGeo = b.geo(
    new THREE.ExtrudeGeometry(grilleFrameShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.0022,
      bevelSize: 0.0018,
      bevelSegments: 2,
    })
  );
  grilleChromeGeo.rotateY(Math.PI / 2);
  const grilleChromeFrame = new THREE.Mesh(grilleChromeGeo, chromeMat);
  grilleChromeFrame.position.set(0.5, -0.018, 0);
  car.add(grilleChromeFrame);

  // Lõi lưới tản nhiệt đen sâu tụt nhẹ vào trong viền chrome
  const grilleBackGeo = b.geo(
    new THREE.ExtrudeGeometry(grilleOuterShape, {
      depth: 0.012,
      bevelEnabled: false,
    })
  );
  grilleBackGeo.rotateY(Math.PI / 2);
  const frontGrille = new THREE.Mesh(grilleBackGeo, grilleHexMat);
  frontGrille.position.set(0.492, -0.018, 0);
  car.add(frontGrille);

  // 5 nan ngang đen sâu nằm gọn trong hốc lưới tản nhiệt
  [-0.025, -0.012, 0.001, 0.013, 0.023].forEach((gy, idx) => {
    const slatW = 0.168 + idx * 0.01;
    const slat = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.008, 0.0038, slatW)),
      glossBlackMat
    );
    slat.position.set(0.503, -0.018 + gy, 0);
    car.add(slat);
  });

  // Logo bạc nổi 3D gọn giữa lưới tản nhiệt (6. logo)
  const logoGroup = new THREE.Group();
  logoGroup.position.set(0.509, -0.012, 0);
  const logoBack = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.005, 20)),
    glossBlackMat
  );
  logoBack.rotation.z = Math.PI / 2;
  logoBack.scale.set(1, 0.82, 1.12);
  const logoOuter = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.019, 0.0032, 10, 24)),
    chromeMat
  );
  logoOuter.rotation.y = Math.PI / 2;
  logoOuter.scale.set(1.12, 0.82, 1);
  logoOuter.position.x = 0.002;
  const logoWingL = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.0035, 0.012, 0.003)), chromeMat);
  logoWingL.position.set(0.003, 0.0015, -0.006);
  logoWingL.rotation.x = -0.58;
  const logoWingR = logoWingL.clone();
  logoWingR.position.z = 0.006;
  logoWingR.rotation.x = 0.58;
  logoGroup.add(logoBack, logoOuter, logoWingL, logoWingR);
  car.add(logoGroup);
  b.register('logo', logoBack, logoOuter, logoWingL, logoWingR);
  pinAnchor('logo', 0.525, 0.015, 0);

  // Cản trước (8. front bumper) liền khối + hốc gió dưới + 2 hốc đèn gầm viền chrome
  const frontBumperLip = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.042, 0.036, 0.356)),
    bodyMat
  );
  frontBumperLip.position.set(0.484, -0.082, 0);
  const lowerAirDam = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.02, 0.022, 0.21)),
    glossBlackMat
  );
  lowerAirDam.position.set(0.502, -0.082, 0);
  const chinSplitter = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.038, 0.01, 0.365)),
    trimDarkMat
  );
  chinSplitter.position.set(0.49, -0.102, 0);
  car.add(frontBumperLip, lowerAirDam, chinSplitter);

  const fogLightMat = b.physMat({
    color: 0xfefce8,
    emissive: 0xfef08a,
    emissiveIntensity: 0.55,
    roughness: 0.1,
    clearcoat: 1.0,
  });
  const bumperMeshes: THREE.Mesh[] = [frontBumperLip, lowerAirDam, chinSplitter];
  ([-1, 1] as const).forEach((side) => {
    const fogPocket = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.02, 0.03, 0.064)),
      glossBlackMat
    );
    fogPocket.position.set(0.482, -0.072, side * 0.155);
    fogPocket.rotation.y = side * -0.35;
    const fogLamp = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.0095, 0.0095, 0.01, 14)),
      fogLightMat
    );
    fogLamp.rotation.z = Math.PI / 2;
    fogLamp.position.set(0.491, -0.074, side * 0.155);
    const fogChrome = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.006, 0.005, 0.06)),
      chromeMat
    );
    fogChrome.position.set(0.494, -0.056, side * 0.151);
    fogChrome.rotation.y = side * -0.35;
    car.add(fogPocket, fogLamp, fogChrome);
    bumperMeshes.push(fogPocket, fogChrome);
  });
  b.register('bumper', ...bumperMeshes);
  pinAnchor('bumper', 0.51, -0.06, visibleSide * 0.14);

  // ── 10. KÍNH SAU CONG CÓ FRIT ĐEN, LƯỚI SẤY CAM & ĐÈN PHANH TRÊN CAO (18) + ĐUÔI XE ─────
  const rearWindowGroup = new THREE.Group();
  rearWindowGroup.position.set(-0.246, 0.148, 0);
  rearWindowGroup.rotation.z = -0.82;
  car.add(rearWindowGroup);

  // Kính hậu uốn cong nhẹ (đảo chiều bowX âm vì pháp tuyến kính sau hướng ra -X)
  const rwCurvedGeo = createCurvedWindscreenGeometry(b, 0.294, 0.178, -0.011, 0.88);
  const rearWindow = markAsGlass(new THREE.Mesh(rwCurvedGeo, glassMat), 6);
  rearWindowGroup.add(rearWindow);

  // Viền đen ceramic frit & gioăng cao su quanh kính hậu
  const rwTopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.002, 0.089, -0.128),
    new THREE.Vector3(-0.011, 0.089, 0),
    new THREE.Vector3(-0.002, 0.089, 0.128),
  ]);
  const rwBotCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.002, -0.089, -0.146),
    new THREE.Vector3(-0.012, -0.089, 0),
    new THREE.Vector3(-0.002, -0.089, 0.146),
  ]);
  const rwSideL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.002, -0.089, -0.146),
    new THREE.Vector3(-0.004, 0, -0.138),
    new THREE.Vector3(-0.002, 0.089, -0.128),
  ]);
  const rwSideR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.002, -0.089, 0.146),
    new THREE.Vector3(-0.004, 0, 0.138),
    new THREE.Vector3(-0.002, 0.089, 0.128),
  ]);
  [rwTopCurve, rwBotCurve, rwSideL, rwSideR].forEach((curve) => {
    rearWindowGroup.add(
      new THREE.Mesh(b.geo(new THREE.TubeGeometry(curve, 14, 0.0045, 8, false)), trimDarkMat)
    );
  });

  // Lưới dây sấy nhiệt màu cam mảnh sắc nét bám đúng độ cong kính hậu (CanvasTexture)
  const demisterTex = textures.get('rearDemisterLines');
  const rearDemisterMat = b.stdMat({
    color: 0xf97316,
    map: demisterTex ?? undefined,
    emissive: 0xea580c,
    emissiveMap: demisterTex ?? undefined,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rearDemisterMesh = markAsGlass(new THREE.Mesh(rwCurvedGeo, rearDemisterMat), 7);
  rearDemisterMesh.position.x = -0.002;
  rearWindowGroup.add(rearDemisterMesh);

  // Đèn phanh phụ trên cao (high-mount stop lamp) màu đỏ gắn sát mép trên kính sau
  const highMountStop = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.01, 0.012, 0.082)),
    b.physMat({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.5,
      roughness: 0.12,
      clearcoat: 1.0,
    })
  );
  highMountStop.position.set(-0.007, 0.075, 0);
  rearWindowGroup.add(highMountStop);
  b.register('rearWindow', rearWindow);
  pinAnchor('rearWindow', -0.255, 0.165, 0);

  // Ăng-ten vây cá mập trên nóc sau (19. aerial)
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.032, 0);
  finShape.lineTo(0.025, 0);
  finShape.quadraticCurveTo(0.005, 0.022, -0.026, 0.034);
  finShape.closePath();
  const finGeo = b.geo(
    new THREE.ExtrudeGeometry(finShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    })
  );
  finGeo.translate(0, 0, -0.006);
  const aerial = new THREE.Mesh(finGeo, bodyMat);
  aerial.position.set(-0.145, 0.194, 0);
  car.add(aerial);
  b.register('aerial', aerial);
  pinAnchor('aerial', -0.15, 0.238, 0);

  // Thanh chrome mảnh ngang nắp cốp nối 2 cụm đèn hậu
  const rearChromeBar = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.008, 0.0055, 0.268)),
    chromeMat
  );
  rearChromeBar.position.set(-0.504, 0.024, 0);
  car.add(rearChromeBar);

  // Khung biển số lõm & biển số trắng (21. number plate)
  const plateRecess = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.01, 0.056, 0.154)),
    trimDarkMat
  );
  plateRecess.position.set(-0.499, -0.018, 0);
  const plate = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.007, 0.044, 0.132)),
    b.stdMat({
      color: 0xffffff,
      map: textures.get('licensePlateMap') ?? undefined,
      roughness: 0.32,
      metalness: 0.06,
    })
  );
  plate.position.set(-0.505, -0.018, 0);
  car.add(plateRecess, plate);
  b.register('numberPlate', plate);
  pinAnchor('numberPlate', -0.515, -0.005, 0);

  // Huy hiệu sau nổi 3D (22. badge)
  const rearBadgeGroup = new THREE.Group();
  rearBadgeGroup.position.set(-0.507, 0.036, 0);
  const rearBadgeRing = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.017, 0.003, 10, 22)),
    chromeMat
  );
  rearBadgeRing.rotation.y = Math.PI / 2;
  rearBadgeRing.scale.set(1.12, 0.82, 1);
  const rearBadgeDisc = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 18)),
    glossBlackMat
  );
  rearBadgeDisc.rotation.z = Math.PI / 2;
  rearBadgeDisc.scale.set(1, 0.82, 1.12);
  rearBadgeGroup.add(rearBadgeDisc, rearBadgeRing);
  car.add(rearBadgeGroup);
  b.register('badge', rearBadgeRing, rearBadgeDisc);
  pinAnchor('badge', -0.515, 0.045, 0);

  // Cản sau (23. rear bumper) + phản quang đỏ mảnh + ốp khuếch tán nhựa đen
  const rearBumperUpper = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.042, 0.036, 0.372)),
    bodyMat
  );
  rearBumperUpper.position.set(-0.483, -0.068, 0);
  const rearDiffuser = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.046, 0.028, 0.354)),
    trimDarkMat
  );
  rearDiffuser.position.set(-0.487, -0.098, 0);
  car.add(rearBumperUpper, rearDiffuser);

  const rearReflectorMat = b.physMat({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    clearcoat: 1.0,
  });
  const rearBumperMeshes: THREE.Mesh[] = [rearBumperUpper, rearDiffuser];
  ([-1, 1] as const).forEach((side) => {
    const refl = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.009, 0.009, 0.046)),
      rearReflectorMat
    );
    refl.position.set(-0.504, -0.072, side * 0.15);
    refl.rotation.y = side * 0.2;
    car.add(refl);
    rearBumperMeshes.push(refl);
  });
  b.register('rearBumper', ...rearBumperMeshes);
  pinAnchor('rearBumper', -0.505, -0.055, visibleSide * 0.12);

  // 2 chụp ống xả mạ chrome cân đối 2 bên có lòng trong tối (24. exhaust pipe)
  const exhaustInnerMat = b.stdMat({ color: 0x05070b, roughness: 0.92, metalness: 0.1 });
  [-0.125, 0.125].forEach((z) => {
    const tipOuter = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.0175, 0.0155, 0.062, 20, 1, true)),
      chromeMat
    );
    tipOuter.rotation.z = Math.PI / 2;
    tipOuter.position.set(-0.497, -0.102, z);
    const tipLip = new THREE.Mesh(
      b.geo(new THREE.TorusGeometry(0.0165, 0.0026, 10, 22)),
      chromeMat
    );
    tipLip.rotation.y = Math.PI / 2;
    tipLip.position.set(-0.526, -0.102, z);
    const tipBore = new THREE.Mesh(
      b.geo(new THREE.CircleGeometry(0.015, 18)),
      exhaustInnerMat
    );
    tipBore.rotation.y = -Math.PI / 2;
    tipBore.position.set(-0.52, -0.102, z);
    car.add(tipOuter, tipLip, tipBore);
    b.register('exhaust', tipOuter, tipLip);
  });
  pinAnchor('exhaust', -0.525, -0.088, visibleSide * 0.125);

  // ── 11. CHI TIẾT HAI BÊN: ĐÈN PHA BI CẦU/DRL, ĐÈN HẬU LED, GƯƠNG 2 TÔNG MÀU, KÍNH BÊN ────
  const indicatorMeshes: THREE.Mesh[] = [];
  const drlMat = b.stdMat({
    color: 0xffffff,
    emissive: 0xbae6fd,
    emissiveIntensity: 1.5,
  });
  const projectorMat = b.physMat({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.4,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const tailGlassMat = b.physMat({
    color: 0xb91c1c,
    emissive: 0x991b1b,
    emissiveIntensity: 0.38,
    roughness: 0.07,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    envMapIntensity: 1.4,
  });
  const tailLedMat = b.stdMat({
    color: 0xff4d4d,
    emissive: 0xef4444,
    emissiveIntensity: 1.75,
  });

  ([-1, 1] as const).forEach((side) => {
    const isPrimary = side === visibleSide;

    // 7. Cụm đèn pha vuốt sắc: chóa đen + bi cầu projector + dải LED DRL cong + kính ngoài trong suốt
    const hlGroup = new THREE.Group();
    hlGroup.position.set(0.47, 0.012, side * 0.148);
    hlGroup.rotation.y = side * -0.36;
    const hlHousing = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.048, 0.03, 0.1)),
      glossBlackMat
    );
    const hlProjector = new THREE.Mesh(
      b.geo(new THREE.SphereGeometry(0.0125, 16, 12)),
      projectorMat
    );
    hlProjector.position.set(0.02, 0.001, side * 0.012);
    const hlShroud = new THREE.Mesh(
      b.geo(new THREE.TorusGeometry(0.014, 0.0024, 8, 18)),
      chromeMat
    );
    hlShroud.rotation.y = Math.PI / 2;
    hlShroud.position.set(0.023, 0.001, side * 0.012);
    const hlDrlCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.023, -0.01, -side * 0.042),
      new THREE.Vector3(0.025, -0.011, 0),
      new THREE.Vector3(0.022, -0.004, side * 0.042),
    ]);
    const hlDrl = new THREE.Mesh(
      b.geo(new THREE.TubeGeometry(hlDrlCurve, 14, 0.0024, 8, false)),
      drlMat
    );
    const hlLens = markAsGlass(
      new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.014, 0.034, 0.106)), clearLensMat),
      7
    );
    hlLens.position.set(0.023, 0, 0);
    hlGroup.add(hlHousing, hlProjector, hlShroud, hlDrl, hlLens);
    car.add(hlGroup);
    b.register('headlight', hlHousing, hlProjector, hlDrl, hlLens);
    if (isPrimary) pinAnchor('headlight', 0.495, 0.035, side * 0.14);

    // 9. Đèn xi-nhan hổ phách ở góc ngoài cụm đèn pha
    const ind = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.032, 0.016, 0.02)),
      b.stdMat({ color: 0xf59e0b, emissive: 0xff8c00, emissiveIntensity: 0.25 })
    );
    ind.position.set(0.454, 0.012, side * 0.194);
    ind.rotation.y = side * -0.46;
    car.add(ind);
    indicatorMeshes.push(ind);
    b.register('indicator', ind);
    b.markDynamicEmissive(ind);
    if (isPrimary) pinAnchor('indicator', 0.47, 0.032, side * 0.195);

    // 25. Đèn hậu LED mảnh ôm góc hông có kính đỏ trong + dải sáng LED
    const rlGroup = new THREE.Group();
    rlGroup.position.set(-0.483, 0.022, side * 0.144);
    rlGroup.rotation.y = side * 0.28;
    const rlBack = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.03, 0.03, 0.12)),
      glossBlackMat
    );
    const rlLedRing = new THREE.Mesh(
      b.geo(new THREE.TorusGeometry(0.011, 0.0025, 8, 18)),
      tailLedMat
    );
    rlLedRing.rotation.y = Math.PI / 2;
    rlLedRing.position.set(-0.015, 0.002, side * 0.024);
    const rlLedBar = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.007, 0.005, 0.1)),
      tailLedMat
    );
    rlLedBar.position.set(-0.016, 0.005, 0);
    const rlReverse = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.007, 0.007, 0.036)),
      b.stdMat({ color: 0xf1f5f9, roughness: 0.15 })
    );
    rlReverse.position.set(-0.016, -0.006, -side * 0.026);
    const rlGlass = markAsGlass(
      new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.012, 0.034, 0.125)), tailGlassMat),
      7
    );
    rlGlass.position.set(-0.016, 0, 0);
    rlGroup.add(rlBack, rlLedRing, rlLedBar, rlReverse, rlGlass);
    car.add(rlGroup);
    b.register('rearLight', rlBack, rlLedBar, rlLedRing, rlGlass);
    if (isPrimary) pinAnchor('rearLight', -0.49, 0.045, side * 0.15);

    // 16. GƯƠNG CHIẾU HẬU 2 TÔNG MÀU: chân đế đen mờ + nửa trên sơn thân xe + nửa dưới đen + xi-nhan LED + mặt gương phản xạ 0.96
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(0.14, 0.09, side * 0.194);
    car.add(mirrorGroup);

    // Phần chân đế (stalk) màu đen mờ gắn nghiêng trên vai cửa
    const stalkFoot = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.032, 0.012, 0.016)),
      trimDarkMat
    );
    stalkFoot.position.set(0.004, -0.014, side * 0.004);
    const stalkArm = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.006, 0.0095, 0.034, 12)),
      trimDarkMat
    );
    stalkArm.rotation.x = side * 1.05;
    stalkArm.position.set(0.002, -0.004, side * 0.016);

    // Vỏ gương khí động học 2 tông màu: nửa trên sơn thân xe, nửa dưới nhựa đen mờ
    const capUpper = new THREE.Mesh(
      b.geo(new THREE.SphereGeometry(0.024, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      bodyMat
    );
    capUpper.scale.set(0.95, 0.72, 1.48);
    capUpper.position.set(-0.002, 0.007, side * 0.036);

    const capLower = new THREE.Mesh(
      b.geo(new THREE.SphereGeometry(0.0235, 18, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52)),
      trimDarkMat
    );
    capLower.scale.set(0.95, 0.7, 1.46);
    capLower.position.set(-0.002, 0.006, side * 0.036);

    // Dải đèn xi-nhan LED mảnh dọc mép ngoài vỏ gương (nháy đồng bộ với xi-nhan)
    const mirrorInd = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.006, 0.0045, 0.044)),
      b.stdMat({ color: 0xf59e0b, emissive: 0xff8c00, emissiveIntensity: 0.25 })
    );
    mirrorInd.position.set(0.018, 0.006, side * 0.044);
    mirrorInd.rotation.y = side * -0.25;
    indicatorMeshes.push(mirrorInd);
    b.register('indicator', mirrorInd);
    b.markDynamicEmissive(mirrorInd);

    // Khung lõm phía sau vỏ gương & mặt gương phản chiếu cao (metalness: 0.96, roughness: 0.04)
    const mirrorRim = new THREE.Mesh(
      b.geo(new THREE.TorusGeometry(0.018, 0.003, 8, 18)),
      trimDarkMat
    );
    mirrorRim.rotation.y = Math.PI / 2;
    mirrorRim.scale.set(1.42, 0.74, 1);
    mirrorRim.position.set(-0.022, 0.006, side * 0.036);

    const mirrorGlass = new THREE.Mesh(
      b.geo(new THREE.CircleGeometry(0.017, 18)),
      mirrorReflectMat
    );
    mirrorGlass.rotation.y = -Math.PI / 2;
    mirrorGlass.scale.set(1.38, 0.72, 1);
    mirrorGlass.position.set(-0.0205, 0.006, side * 0.036);

    mirrorGroup.add(stalkFoot, stalkArm, capUpper, capLower, mirrorInd, mirrorRim, mirrorGlass);
    b.register('mirror', stalkFoot, stalkArm, capUpper, capLower, mirrorRim);
    if (isPrimary) pinAnchor('mirror', 0.138, 0.125, side * 0.235);

    // 17. Kính cửa bên trong suốt bo cong theo dáng cabin
    const sideWinShape = new THREE.Shape();
    sideWinShape.moveTo(-0.238, 0.078);
    sideWinShape.lineTo(0.202, 0.076);
    sideWinShape.quadraticCurveTo(0.142, 0.152, 0.072, 0.174);
    sideWinShape.lineTo(-0.115, 0.174);
    sideWinShape.quadraticCurveTo(-0.19, 0.148, -0.238, 0.078);
    const sideWinGeo = b.geo(new THREE.ShapeGeometry(sideWinShape, 20));
    const sideWin = markAsGlass(new THREE.Mesh(sideWinGeo, glassMat), 6);
    sideWin.position.set(0, 0, side * 0.16);
    car.add(sideWin);
    b.register('sideWindow', sideWin);
    if (isPrimary) pinAnchor('sideWindow', -0.02, 0.15, side * 0.18);

    // 10. Tấm chắn bùn trước (wing) & 26. Cửa xe (door) nằm khít mặt ngoài hông (z = ±0.2085) để highlight sáng rõ
    const frontWing = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.185, 0.064, 0.005)),
      bodyMat
    );
    frontWing.position.set(0.305, 0.014, side * 0.2065);
    car.add(frontWing);
    b.register('wing', frontWing);
    if (isPrimary) pinAnchor('wing', 0.31, 0.048, side * (sideZ + 0.01));

    const doorPanel = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.345, 0.118, 0.005)),
      bodyMat
    );
    doorPanel.position.set(-0.005, -0.005, side * 0.2065);
    car.add(doorPanel);
    b.register('door', doorPanel);
    if (isPrimary) pinAnchor('door', -0.01, 0.01, side * (sideZ + 0.02));

    // 27. Tay nắm cửa cùng màu thân xe có hốc lõm tối nằm đúng mặt ngoài cửa (z = ±0.209)
    const handleMeshes: THREE.Mesh[] = [];
    [0.035, -0.135].forEach((hx, idx) => {
      const hy = idx === 0 ? 0.036 : 0.038;
      const recess = new THREE.Mesh(
        b.geo(new THREE.BoxGeometry(0.052, 0.015, 0.003)),
        trimDarkMat
      );
      recess.position.set(hx, hy, side * 0.209);
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(hx - 0.024, hy, side * 0.2095),
        new THREE.Vector3(hx, hy, side * 0.2175),
        new THREE.Vector3(hx + 0.024, hy, side * 0.2095),
      ]);
      const grip = new THREE.Mesh(
        b.geo(new THREE.TubeGeometry(handleCurve, 10, 0.0052, 8, false)),
        bodyMat
      );
      car.add(recess, grip);
      handleMeshes.push(grip);
    });
    b.register('doorHandle', ...handleMeshes);
    if (isPrimary) pinAnchor('doorHandle', 0.035, 0.055, side * (sideZ + 0.015));

    // 12. Ngưỡng cửa / lườn dưới cửa xe (sill)
    const sill = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.38, 0.026, 0.016)),
      trimDarkMat
    );
    sill.position.set(-0.005, -0.106, side * (sideZ - 0.002));
    car.add(sill);
    b.register('sill', sill);
    if (isPrimary) pinAnchor('sill', -0.005, -0.095, side * (sideZ + 0.02));
  });

  // 15. Nắp bình xăng nổi khít trên mặt ngoài hông sau (z = ±0.2095) có hốc đen + nắp vặn + cửa bản lề tự mở khi chọn #15
  const petrolZ = visibleSide * 0.209;
  const petrolPocket = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.025, 0.025, 0.003, 24)),
    glossBlackMat
  );
  petrolPocket.rotation.x = Math.PI / 2;
  petrolPocket.position.set(-0.34, 0.022, petrolZ);

  const petrolInnerCap = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.014, 0.015, 0.007, 18)),
    trimDarkMat
  );
  petrolInnerCap.rotation.x = Math.PI / 2;
  petrolInnerCap.position.set(-0.34, 0.022, visibleSide * 0.2115);

  const petrolRing = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.0265, 0.0024, 10, 26)),
    trimDarkMat
  );
  petrolRing.position.set(-0.34, 0.022, visibleSide * 0.2105);

  // Cửa nắp bình xăng gắn bản lề ở mép trước (-0.314) mở bung ra ngoài khi học từ #15
  const petrolFlapPivot = new THREE.Group();
  petrolFlapPivot.position.set(-0.314, 0.022, visibleSide * 0.211);
  const petrolFlapDoor = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.0255, 0.0255, 0.004, 24)),
    bodyMat
  );
  petrolFlapDoor.rotation.x = Math.PI / 2;
  petrolFlapDoor.position.set(-0.026, 0, visibleSide * 0.0015);
  petrolFlapPivot.add(petrolFlapDoor);

  car.add(petrolPocket, petrolInnerCap, petrolRing, petrolFlapPivot);
  b.register('petrolCap', petrolFlapDoor, petrolRing, petrolInnerCap);
  pinAnchor('petrolCap', -0.34, 0.042, visibleSide * (sideZ + 0.012));

  // ── 12. 4 BÁNH XE LỐP GAI BUMP MAP + MÂM 10 CHẤU KÉP + ĐĨA & CÙM PHANH ───────────────────
  const wheelSpinGroups: THREE.Group[] = [];
  const hw = wheelWidth * 0.5;
  const tyrePts = [
    new THREE.Vector2(wheelRadius * 0.67, -hw * 0.85),
    new THREE.Vector2(wheelRadius * 0.86, -hw),
    new THREE.Vector2(wheelRadius, -hw * 0.78),
    new THREE.Vector2(wheelRadius + 0.002, 0),
    new THREE.Vector2(wheelRadius, hw * 0.78),
    new THREE.Vector2(wheelRadius * 0.86, hw),
    new THREE.Vector2(wheelRadius * 0.67, hw * 0.85),
  ];
  const tyreGeo = b.geo(new THREE.LatheGeometry(tyrePts, 36));
  tyreGeo.rotateX(Math.PI / 2);

  const tyreMat = b.stdMat({
    color: 0x22252c,
    map: textures.get('tyreTreadColor') ?? undefined,
    bumpMap: textures.get('tyreTreadBump') ?? undefined,
    bumpScale: 0.012,
    roughness: 0.9,
    metalness: 0.05,
    envMapIntensity: 0.55,
  });
  const rimBarrelGeo = b.geo(
    new THREE.CylinderGeometry(wheelRadius * 0.69, wheelRadius * 0.69, wheelWidth * 0.88, 28, 1, true)
  );
  const rimLipGeo = b.geo(new THREE.TorusGeometry(wheelRadius * 0.67, 0.006, 10, 30));
  const rotorGeo = b.geo(
    new THREE.CylinderGeometry(wheelRadius * 0.52, wheelRadius * 0.52, wheelWidth * 0.18, 24)
  );
  const caliperGeo = b.geo(new THREE.BoxGeometry(0.022, 0.038, 0.024));
  const ySpokeGeo = b.geo(new THREE.BoxGeometry(0.0082, wheelRadius * 0.58, 0.01));
  const hubCapGeo = b.geo(new THREE.CylinderGeometry(0.017, 0.018, 0.014, 18));
  const nutGeo = b.geo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.012, 6));

  const rimMat = b.physMat({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.16,
    clearcoat: 0.48,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.35,
  });
  const rotorMat = b.physMat({ color: 0x94a3b8, metalness: 0.88, roughness: 0.3 });
  const caliperMat = b.stdMat({ color: 0x475569, metalness: 0.6, roughness: 0.38 });

  const wheelSpecs: Array<{ x: number; side: 1 | -1; isFront: boolean }> = [
    { x: 0.295, side: 1, isFront: true },
    { x: 0.295, side: -1, isFront: true },
    { x: -0.295, side: 1, isFront: false },
    { x: -0.295, side: -1, isFront: false },
  ];

  wheelSpecs.forEach(({ x, side, isFront }) => {
    const wheelMount = new THREE.Group();
    wheelMount.position.set(x, wheelCenterY, side * 0.19);
    car.add(wheelMount);

    // Cùm phanh nhìn thấy mờ sau nan mâm
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(-0.036, 0.012, side * 0.012);
    wheelMount.add(caliper);

    const spinGroup = new THREE.Group();
    wheelMount.add(spinGroup);
    wheelSpinGroups.push(spinGroup);

    const tyre = new THREE.Mesh(tyreGeo, tyreMat);
    spinGroup.add(tyre);

    const barrel = new THREE.Mesh(rimBarrelGeo, trimDarkMat);
    barrel.rotation.x = Math.PI / 2;
    const outerLip = new THREE.Mesh(rimLipGeo, rimMat);
    outerLip.position.z = side * (hw * 0.78);
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.rotation.x = Math.PI / 2;
    rotor.position.z = side * 0.008;
    spinGroup.add(barrel, outerLip, rotor);

    const trimMeshes: THREE.Mesh[] = [outerLip];
    const faceZ = side * (hw * 0.74);
    for (let s = 0; s < 5; s++) {
      const baseAng = (s * Math.PI * 2) / 5;
      [-0.22, 0.22].forEach((offset) => {
        const ang = baseAng + offset;
        const spoke = new THREE.Mesh(ySpokeGeo, rimMat);
        const midR = wheelRadius * 0.36;
        spoke.position.set(Math.cos(ang) * midR, Math.sin(ang) * midR, faceZ);
        spoke.rotation.z = ang - Math.PI / 2 + offset * 0.55;
        spinGroup.add(spoke);
        trimMeshes.push(spoke);
      });
    }

    const hubCap = new THREE.Mesh(hubCapGeo, chromeMat);
    hubCap.rotation.x = Math.PI / 2;
    hubCap.position.z = faceZ;
    spinGroup.add(hubCap);
    trimMeshes.push(hubCap);

    const nutMeshes: THREE.Mesh[] = [];
    for (let n = 0; n < 5; n++) {
      const ang = (n * Math.PI * 2) / 5;
      const nut = new THREE.Mesh(nutGeo, chromeMat);
      nut.rotation.x = Math.PI / 2;
      nut.position.set(Math.cos(ang) * 0.025, Math.sin(ang) * 0.025, faceZ + side * 0.002);
      spinGroup.add(nut);
      nutMeshes.push(nut);
    }

    b.register('tyre', tyre);
    b.register('wheelTrim', ...trimMeshes);
    b.register('wheelNut', ...nutMeshes);

    const arch = new THREE.Mesh(
      b.geo(new THREE.TorusGeometry(wheelRadius + 0.015, 0.009, 10, 28, Math.PI)),
      bodyMat
    );
    arch.position.set(x, wheelCenterY + 0.002, side * 0.204);
    car.add(arch);
    b.register('wheelArch', arch);

    if (side === visibleSide && isFront) {
      pinAnchor('wheelArch', x, wheelCenterY + wheelRadius + 0.032, side * 0.215);
      pinAnchor('tyre', x, wheelCenterY + 0.015, side * 0.232);
      pinAnchor('wheelTrim', x, wheelCenterY, side * 0.235);
      pinAnchor('wheelNut', x + 0.02, wheelCenterY + 0.02, side * 0.238);
    }
  });

  // ── 13. CON ĐỘI CHỮ A DƯỚI GẦM (34. jack) & VÒNG SÁNG TẬP TRUNG ──────────────────────────
  const jackGroup = new THREE.Group();
  jackGroup.position.set(0.145, groundY, visibleSide * 0.215);
  const jackMat = b.physMat({ color: 0xf59e0b, metalness: 0.55, roughness: 0.32, clearcoat: 0.4 });
  const jackBase = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.085, 0.01, 0.036)), trimDarkMat);
  jackBase.position.y = 0.005;
  jackGroup.add(jackBase);
  const jackArms = new THREE.Group();
  jackArms.position.y = 0.01;
  const arm1 = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.072, 0.012, 0.018)), jackMat);
  arm1.position.set(0, 0.032, 0);
  arm1.rotation.z = 0.62;
  const arm2 = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.072, 0.012, 0.018)), jackMat);
  arm2.position.set(0, 0.032, 0);
  arm2.rotation.z = -0.62;
  const jackScrew = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 10)),
    chromeMat
  );
  jackScrew.rotation.z = Math.PI / 2;
  jackScrew.position.set(0.015, 0.032, 0);
  const jackSaddle = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.036, 0.012, 0.03)), trimDarkMat);
  jackSaddle.position.set(0, 0.068, 0);
  jackArms.add(arm1, arm2, jackScrew, jackSaddle);
  jackGroup.add(jackArms);
  jackGroup.visible = false;
  b.root.add(jackGroup);
  b.register('jack', jackBase, arm1, arm2, jackScrew, jackSaddle);
  pinAnchor('jack', 0.145, groundY + 0.065, visibleSide * 0.235, b.root);

  const focusRingMat = b.mat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      depthTest: false,
    })
  );
  const focusRing = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.034, 0.0032, 10, 28)),
    focusRingMat
  );
  focusRing.renderOrder = 20;
  focusRing.visible = false;
  b.root.add(focusRing);

  const focusAnchorScratch = new THREE.Vector3();
  const strutTipScratch = new THREE.Vector3();
  const strutDirScratch = new THREE.Vector3();

  const defaultCameraPreset: ARCameraPreset = {
    rotY: 0,
    rotX: 0.15,
    camZ: 1.48,
    targetY: 0.01,
  };

  const resolveFocusYaw = (highlight?: string): number => {
    if (!highlight || highlight === 'all') return baseYaw;
    if (orientation === 'front') {
      if (['logo', 'headlight', 'bumper', 'bonnet', 'gearbox'].includes(highlight)) return -0.96;
      if (['windscreen', 'wiper', 'sunroof', 'roof'].includes(highlight)) return -0.76;
      if (
        [
          'wing',
          'wheelArch',
          'tyre',
          'wheelTrim',
          'wheelNut',
          'sill',
          'door',
          'doorHandle',
          'mirror',
          'jack',
          'indicator',
        ].includes(highlight)
      ) {
        return -0.56;
      }
      if (highlight === 'petrolCap') return -0.18;
      return baseYaw;
    }
    if (
      ['boot', 'spareTyre', 'numberPlate', 'badge', 'rearBumper', 'rearLight', 'exhaust'].includes(
        highlight
      )
    ) {
      return Math.PI - 0.96;
    }
    if (['rearWindow', 'aerial'].includes(highlight)) return Math.PI - 0.78;
    if (['mirror', 'sideWindow', 'door', 'doorHandle', 'petrolCap'].includes(highlight)) {
      return Math.PI - 0.56;
    }
    return baseYaw;
  };

  let lastT = -1;
  let wheelRotZ = 0;

  return {
    root: b.root,
    getPartAnchor: (partId, out) => b.getPartAnchor(partId, out),
    getCameraPreset: () => defaultCameraPreset,
    update: (t, highlight) => {
      const dt = lastT < 0 ? 1 / 60 : Math.min(0.05, Math.max(0.001, t - lastT));
      lastT = t;
      const damp = (speed: number) => 1 - Math.exp(-speed * dt);
      const isJackActive = highlight === 'jack';

      // Xoay nhẹ mượt theo delta về góc 3/4 tối ưu cho bộ phận đang chọn
      const targetYaw = resolveFocusYaw(highlight);
      car.rotation.y += (targetYaw - car.rotation.y) * damp(5.2);

      // Nhún giảm xóc cực nhẹ (hoặc nâng thân xe khi dùng kích con đội)
      const targetCarY = isJackActive ? 0.038 : Math.sin(t * 2.2) * 0.0022;
      car.position.y += (targetCarY - car.position.y) * damp(6.5);

      jackGroup.visible = isJackActive;
      if (isJackActive) {
        jackGroup.rotation.y = car.rotation.y;
        jackArms.scale.y += (1.48 - jackArms.scale.y) * damp(6.5);
      } else {
        jackArms.scale.y += (1 - jackArms.scale.y) * damp(8.0);
      }

      // Bánh xe quay đều theo delta
      if (!isJackActive && highlight !== 'wheelNut') {
        wheelRotZ -= dt * 2.6;
        wheelSpinGroups.forEach((wg) => {
          wg.rotation.z = wheelRotZ;
        });
      }

      // Cặp cần gạt nước nằm thấp gọn chân kính (0.04 rad), quét hướng LÊN mượt trên kính cong (-rotation.x với hướng +Z)
      const wiperActive = highlight === 'wiper';
      const sweepFactor = wiperActive ? 0.5 - 0.5 * Math.cos(t * 3.8) : 0.5 - 0.5 * Math.cos(t * 1.6);
      const sweepAngle = wiperActive ? 0.06 + sweepFactor * 0.82 : 0.04 + Math.max(0, sweepFactor - 0.68) * 1.4;
      wipers.forEach((wp) => {
        wp.rotation.x = -sweepAngle;
      });

      // Xi-nhan nhấp nháy đồng bộ cả đèn góc trước và dải LED trên gương chiếu hậu
      const blinkPhase = (t * 1.45) % 1;
      const blinkOn = blinkPhase < 0.48;
      indicatorMeshes.forEach((ind) => {
        const mat = ind.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = blinkOn ? 2.4 : highlight === 'indicator' ? 1.1 : 0.14;
      });

      // Nhịp sáng dịu cho đèn pha & đèn hậu khi được chọn
      const lightPulse = 0.5 + 0.5 * Math.sin(t * 2.8);
      projectorMat.emissiveIntensity = highlight === 'headlight' ? 1.5 + lightPulse * 1.4 : 1.35;
      tailLedMat.emissiveIntensity = highlight === 'rearLight' ? 1.5 + lightPulse * 1.4 : 1.65;

      // Mở nắp ca-pô mượt lộ hoàn toàn khoang động cơ sâu + 2 ty thủy lực tự nối
      const targetBonnet = highlight === 'bonnet' || highlight === 'gearbox' ? 0.62 : 0;
      bonnetPivot.rotation.z += (targetBonnet - bonnetPivot.rotation.z) * damp(6.2);
      const showBonnetStruts = bonnetPivot.rotation.z > 0.04;
      if (showBonnetStruts) bonnetPivot.updateMatrix();
      for (const st of bonnetStruts) {
        st.strutGroup.visible = showBonnetStruts;
        if (showBonnetStruts) {
          strutTipScratch.copy(st.tipLocal.position).applyMatrix4(bonnetPivot.matrix);
          syncHydraulicStrut(st.strutGroup, st.cyl, st.rod, st.base, strutTipScratch, strutDirScratch, upAxis);
        }
      }

      // Mở nắp cốp sau mượt lộ hốc cốp lót nỉ & 2 vali xanh/đỏ + 2 ty nâng cốp
      const targetBoot = highlight === 'boot' || highlight === 'spareTyre' ? -0.72 : 0;
      bootPivot.rotation.z += (targetBoot - bootPivot.rotation.z) * damp(6.2);
      const showBootStruts = bootPivot.rotation.z < -0.04;
      if (showBootStruts) bootPivot.updateMatrix();
      for (const st of bootStruts) {
        st.strutGroup.visible = showBootStruts;
        if (showBootStruts) {
          strutTipScratch.copy(st.tipLocal.position).applyMatrix4(bootPivot.matrix);
          syncHydraulicStrut(st.strutGroup, st.cyl, st.rod, st.base, strutTipScratch, strutDirScratch, upAxis);
        }
      }

      // Trượt cửa sổ trời khi chọn sunroof
      const targetSunroof = highlight === 'sunroof' ? -0.072 : 0.02;
      sunroof.position.x += (targetSunroof - sunroof.position.x) * damp(6.5);

      // Mở cửa nắp bình xăng ra ngoài lộ hốc & nắp vặn khi chọn #15 petrol cap or flap
      const targetPetrolFlap = highlight === 'petrolCap' ? visibleSide * 1.2 : 0;
      petrolFlapPivot.rotation.y += (targetPetrolFlap - petrolFlapPivot.rotation.y) * damp(6.5);

      // Bánh răng hộp số xoay theo delta
      gearWheel.rotation.z += dt * (highlight === 'gearbox' ? 3.8 : 0.7);

      // Vòng sáng tập trung bám mượt tọa độ neo
      if (highlight && highlight !== 'all') {
        const anchorPos = b.getPartAnchor(highlight, focusAnchorScratch);
        if (anchorPos) {
          focusRing.visible = true;
          focusRing.position.lerp(anchorPos, damp(12));
          focusRing.rotation.y = t * 1.8;
          focusRing.rotation.x = Math.PI * 0.22;
          const s = 0.88 + Math.sin(t * 5.2) * 0.18;
          focusRing.scale.setScalar(s);
          focusRingMat.opacity = 0.45 + (Math.sin(t * 5.2) * 0.5 + 0.5) * 0.4;
        } else {
          focusRing.visible = false;
        }
      } else {
        focusRing.visible = false;
      }

      b.applyHighlight(t, highlight);
    },
    dispose: () => {
      textures.dispose();
      b.dispose();
    },
  };
}

/**
 * 3. NỘI THẤT KHOANG LÁI Ô TÔ 3D (Unit 3 · p023_0)
 * Vô-lăng xoay, cần số chuyển nhịp, 3 bàn đạp côn/phanh/ga đạp lên xuống,
 * bảng táp-lô, gương chiếu hậu, ghế ngồi có tựa đầu & dây đai an toàn đỏ.
 */
export function createCarInteriorModel(): ARModelRig {
  const b = new ModelBuilder();
  const cabin = new THREE.Group();
  b.root.add(cabin);
  b.addHologramBase(0.54, -0.24);

  // Sàn khoang lái
  const floor = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.76, 0.04, 0.68)),
    b.stdMat({ color: 0x1e293b, roughness: 0.75 })
  );
  floor.position.set(0, -0.16, 0);
  cabin.add(floor);

  // Bảng táp-lô (dashboard) phía trước (-Z = -0.22)
  const dash = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.76, 0.22, 0.22)),
    b.stdMat({ color: 0x334155, roughness: 0.6 })
  );
  dash.position.set(0, 0.04, -0.23);
  cabin.add(dash);
  b.register('dashboard', dash);

  // Hộc đựng đồ bên phụ (glove compartment)
  const gloveBox = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.24, 0.11, 0.04)),
    b.stdMat({ color: 0x475569, roughness: 0.5 })
  );
  gloveBox.position.set(0.2, 0.01, -0.11);
  cabin.add(gloveBox);
  b.register('gloveBox', gloveBox);

  // Vô-lăng quay (steering wheel) bên trái
  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(-0.2, 0.09, -0.07);
  steeringGroup.rotation.x = 0.35;
  const wheelRim = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.095, 0.016, 12, 26)),
    b.stdMat({ color: 0x0f172a, roughness: 0.45, metalness: 0.25 })
  );
  steeringGroup.add(wheelRim);
  const wheelHub = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 16)),
    b.stdMat({ color: 0x38bdf8, metalness: 0.65, roughness: 0.3 })
  );
  wheelHub.rotation.x = Math.PI / 2;
  steeringGroup.add(wheelHub);
  const spoke = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.18, 0.02, 0.016)),
    b.stdMat({ color: 0x64748b, metalness: 0.7, roughness: 0.3 })
  );
  steeringGroup.add(spoke);
  cabin.add(steeringGroup);
  b.register('steeringWheel', wheelRim, wheelHub, spoke);

  // 3 Bàn đạp (Clutch - Brake - Accelerator) chuyển động đạp xuống
  const pedals: THREE.Mesh[] = [];
  const pedalColors = [0x38bdf8, 0xef4444, 0x10b981];
  [-0.27, -0.2, -0.13].forEach((x, idx) => {
    const p = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.042, 0.072, 0.016)),
      b.stdMat({ color: pedalColors[idx], metalness: 0.6, roughness: 0.3 })
    );
    p.position.set(x, -0.09, -0.17);
    p.rotation.x = -0.4;
    cabin.add(p);
    pedals.push(p);
    b.register('pedals', p);
  });

  // Cụm điều khiển trung tâm + Cần số (gearstick) + Phanh tay (handbrake)
  const consoleBox = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.15, 0.12, 0.44)),
    b.stdMat({ color: 0x1e293b, roughness: 0.6 })
  );
  consoleBox.position.set(0, -0.09, 0.02);
  cabin.add(consoleBox);

  const gearGroup = new THREE.Group();
  gearGroup.position.set(0, -0.02, -0.06);
  const gearShaft = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.01, 0.01, 0.13, 10)),
    b.stdMat({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
  );
  gearShaft.position.y = 0.065;
  gearGroup.add(gearShaft);
  const gearKnob = new THREE.Mesh(
    b.geo(new THREE.SphereGeometry(0.028, 14, 14)),
    b.stdMat({ color: 0xf59e0b, metalness: 0.55, roughness: 0.3 })
  );
  gearKnob.position.y = 0.135;
  gearGroup.add(gearKnob);
  cabin.add(gearGroup);
  b.register('gearstick', gearShaft, gearKnob);

  const handbrake = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.024, 0.032, 0.16)),
    b.stdMat({ color: 0xef4444, roughness: 0.4 })
  );
  handbrake.position.set(0, 0.0, 0.1);
  handbrake.rotation.x = 0.35;
  cabin.add(handbrake);
  b.register('handbrake', handbrake);

  // Gương chiếu hậu trong xe (rear-view mirror) treo phía trên
  const mirrorArm = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8)),
    b.stdMat({ color: 0x64748b })
  );
  mirrorArm.position.set(0, 0.3, -0.2);
  cabin.add(mirrorArm);
  const rvMirror = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.16, 0.048, 0.02)),
    b.stdMat({ color: 0xe0f2fe, metalness: 0.92, roughness: 0.08 })
  );
  rvMirror.position.set(0, 0.26, -0.18);
  cabin.add(rvMirror);
  b.register('rearViewMirror', rvMirror);

  // 2 Ghế trước + Tựa đầu + Dây đai an toàn đỏ
  [-0.2, 0.2].forEach((x) => {
    const seatCushion = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.22, 0.06, 0.22)),
      b.stdMat({ color: 0x475569, roughness: 0.75 })
    );
    seatCushion.position.set(x, -0.09, 0.12);
    cabin.add(seatCushion);

    const seatBack = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.21, 0.26, 0.055)),
      b.stdMat({ color: 0x475569, roughness: 0.75 })
    );
    seatBack.position.set(x, 0.06, 0.22);
    seatBack.rotation.x = -0.15;
    cabin.add(seatBack);

    const headrest = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.12, 0.085, 0.048)),
      b.stdMat({ color: 0x64748b, roughness: 0.7 })
    );
    headrest.position.set(x, 0.23, 0.24);
    cabin.add(headrest);

    const belt = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.024, 0.27, 0.012)),
      b.stdMat({ color: 0xef4444, roughness: 0.5 })
    );
    belt.position.set(x, 0.05, 0.185);
    belt.rotation.z = x < 0 ? -0.42 : 0.42;
    cabin.add(belt);
    b.register('seat', seatBack, headrest, belt);
  });

  return {
    root: b.root,
    update: (t, highlight) => {
      // Vô-lăng xoay lái trái phải nhẹ nhàng
      steeringGroup.rotation.z = Math.sin(t * 1.4) * 0.45;
      // Cần số sang số nhịp nhàng
      gearGroup.rotation.x = Math.sin(t * 1.8) * 0.24;
      gearGroup.rotation.z = Math.cos(t * 0.9) * 0.14;
      // Bàn đạp nhấn theo chu kỳ
      pedals.forEach((p, i) => {
        const press = Math.max(0, Math.sin(t * 2.2 - i * 1.8)) * 0.35;
        p.rotation.x = -0.4 - press;
      });
      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 4. CỤM ĐỒNG HỒ TÁP-LÔ 3D CÓ KIM QUAY (Unit 3 · p024_0)
 * Đồng hồ tốc độ, vòng tua, nhiên liệu, nước làm mát, nhiệt độ dầu, vôn kế,
 * kim đỏ 3D quay lên xuống mượt và đèn mũi tên xi-nhan xanh nhấp nháy!
 */
export function createInstrumentPanelModel(): ARModelRig {
  const b = new ModelBuilder();
  const panel = new THREE.Group();
  b.root.add(panel);
  b.addHologramBase(0.56, -0.24);

  // Vỏ cụm đồng hồ dạng mái vòm cong
  const housing = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.96, 0.34, 0.14)),
    b.stdMat({ color: 0x0f172a, metalness: 0.45, roughness: 0.45 })
  );
  panel.add(housing);

  const hood = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.98, 0.035, 0.18)),
    b.stdMat({ color: 0x1e293b, metalness: 0.4, roughness: 0.5 })
  );
  hood.position.set(0, 0.175, 0.02);
  panel.add(hood);

  // Hàm dựng 1 đồng hồ 3D có viền crôm, vạch chia nổi và kim quay
  const makeDial = (x: number, y: number, r: number, partKey: string, tickColor = 0x38bdf8) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0.075);

    const face = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(r, r, 0.012, 28)),
      b.stdMat({ color: 0x020617, roughness: 0.4 })
    );
    face.rotation.x = Math.PI / 2;
    g.add(face);

    const bezel = new THREE.Mesh(
      b.geo(new THREE.TorusGeometry(r, 0.011, 10, 28)),
      b.stdMat({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 })
    );
    g.add(bezel);
    b.register(partKey, bezel, face);

    // Các vạch chia 3D hình quạt (từ -130° đến +130°)
    const tickMat = b.stdMat({ color: tickColor, emissive: tickColor, emissiveIntensity: 0.5 });
    for (let i = 0; i <= 8; i++) {
      const a = -2.2 + (i / 8) * 4.4;
      const tick = new THREE.Mesh(
        b.geo(new THREE.BoxGeometry(0.008, r * 0.2, 0.008)),
        i >= 7 && partKey === 'tachometer'
          ? b.stdMat({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.8 })
          : tickMat
      );
      tick.position.set(Math.sin(a) * r * 0.76, Math.cos(a) * r * 0.76, 0.01);
      tick.rotation.z = -a;
      g.add(tick);
    }

    // Kim đồng hồ đỏ 3D
    const needlePivot = new THREE.Group();
    needlePivot.position.z = 0.018;
    const needle = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.011, r * 0.78, 0.008)),
      b.stdMat({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9 })
    );
    needle.position.y = r * 0.34;
    needlePivot.add(needle);
    const cap = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(r * 0.14, r * 0.14, 0.016, 14)),
      b.stdMat({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 })
    );
    cap.rotation.x = Math.PI / 2;
    needlePivot.add(cap);
    g.add(needlePivot);
    panel.add(g);

    return needlePivot;
  };

  // Bố cục đúng chuẩn cụm đồng hồ 6 mặt trong sách trang 22!
  const speedNeedle = makeDial(0.0, 0.01, 0.135, 'speedometer', 0x38bdf8);
  const rpmNeedle = makeDial(0.265, -0.01, 0.108, 'tachometer', 0x38bdf8);
  const coolantNeedle = makeDial(-0.27, 0.02, 0.068, 'coolantGauge', 0x22d3ee);
  const fuelNeedle = makeDial(-0.21, -0.065, 0.058, 'fuelGauge', 0xfacc15);
  const oilNeedle = makeDial(-0.4, -0.035, 0.056, 'oilGauge', 0xf97316);
  const voltNeedle = makeDial(0.415, -0.035, 0.056, 'voltmeter', 0x4ade80);

  // Màn hình kỹ thuật số giữa dưới đồng hồ tốc độ
  const lcd = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.12, 0.036, 0.012)),
    b.stdMat({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.9 })
  );
  lcd.position.set(0, -0.105, 0.075);
  panel.add(lcd);

  // 2 Mũi tên đèn xi-nhan xanh phía trên
  const arrows: THREE.Mesh[] = [];
  [-0.145, 0.145].forEach((x) => {
    const arr = new THREE.Mesh(
      b.geo(new THREE.ConeGeometry(0.024, 0.044, 3)),
      b.stdMat({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.2 })
    );
    arr.position.set(x, 0.12, 0.076);
    arr.rotation.z = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    panel.add(arr);
    arrows.push(arr);
    b.register('indicators', arr);
    b.markDynamicEmissive(arr);
  });

  return {
    root: b.root,
    update: (t, highlight) => {
      // Kim tốc độ và vòng tua tăng ga & sang số chân thực
      const revWave = (Math.sin(t * 1.45) + 1) * 0.5;
      speedNeedle.rotation.z = 1.9 - revWave * 3.1;
      rpmNeedle.rotation.z = 2.0 - ((t * 0.55) % 1) * 3.2;
      coolantNeedle.rotation.z = -0.1 + Math.sin(t * 0.7) * 0.15;
      fuelNeedle.rotation.z = -0.55 + Math.sin(t * 0.5) * 0.1;
      oilNeedle.rotation.z = 0.05 + Math.sin(t * 0.9) * 0.18;
      voltNeedle.rotation.z = -0.35 + Math.sin(t * 1.2) * 0.12;

      const flash = Math.sin(t * 7.2) > 0;
      arrows.forEach((a) => {
        const mat = a.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = flash ? 2.6 : highlight === 'indicators' ? 1.2 : 0.12;
      });

      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 5. MÔ HÌNH ĐO KÍCH THƯỚC KỸ THUẬT CAD 3D (Unit 5 · p044_0)
 * Sedan bán trong suốt dạng bản vẽ kỹ thuật kèm các mũi tên đo kích thước 3D phát sáng:
 * Chiều dài cơ sở (wheelbase), tổng dài, tổng cao, chiều rộng, phần nhô đầu/đuôi, mép cốp.
 */
export function createCarDimensionsModel(): ARModelRig {
  const b = new ModelBuilder();
  const root = new THREE.Group();
  b.root.add(root);
  b.addHologramBase(0.58, -0.22);

  const wireMat = b.stdMat({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.34,
    metalness: 0.4,
    roughness: 0.2,
  });

  const body = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.84, 0.15, 0.36)), wireMat);
  body.position.set(0, -0.02, 0);
  root.add(body);
  const cabin = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.44, 0.13, 0.32)), wireMat);
  cabin.position.set(-0.02, 0.12, 0);
  root.add(cabin);

  // 4 bánh xe
  [
    [0.26, 0.185],
    [0.26, -0.185],
    [-0.26, 0.185],
    [-0.26, -0.185],
  ].forEach(([x, z]) => {
    const w = createWheelAssembly(b, 0.088, 0.05);
    w.rotation.y = Math.PI / 2;
    w.position.set(x, -0.1, z);
    root.add(w);
  });

  // Các thanh mũi tên đo kích thước 3D (đúng các số 1–8 trong bản vẽ Unit 5 trang 42)
  // 5. Wheelbase (giữa tâm trục bánh trước & sau)
  root.add(
    createDimensionBar(b, new THREE.Vector3(-0.26, -0.2, 0.22), new THREE.Vector3(0.26, -0.2, 0.22), 0x22d3ee, 'wheelbase')
  );
  // 4. Overall length (đầu đến đuôi xe)
  root.add(
    createDimensionBar(b, new THREE.Vector3(-0.42, -0.25, 0.26), new THREE.Vector3(0.42, -0.25, 0.26), 0xf59e0b, 'length')
  );
  // 1. Overall height (mặt đất tới đỉnh nóc)
  root.add(
    createDimensionBar(b, new THREE.Vector3(0.5, -0.19, 0), new THREE.Vector3(0.5, 0.19, 0), 0x4ade80, 'height')
  );
  // 2–3. Body width (ngang 2 bên thân xe)
  root.add(
    createDimensionBar(b, new THREE.Vector3(0.46, 0.02, -0.22), new THREE.Vector3(0.46, 0.02, 0.22), 0xa78bfa, 'width')
  );
  // 6–7. Front & rear overhang
  root.add(
    createDimensionBar(b, new THREE.Vector3(0.26, -0.2, 0.22), new THREE.Vector3(0.42, -0.2, 0.22), 0xf43f5e, 'overhang')
  );
  root.add(
    createDimensionBar(b, new THREE.Vector3(-0.42, -0.2, 0.22), new THREE.Vector3(-0.26, -0.2, 0.22), 0xf43f5e, 'overhang')
  );
  // 8. Boot height
  root.add(
    createDimensionBar(b, new THREE.Vector3(-0.48, -0.19, 0), new THREE.Vector3(-0.48, 0.055, 0), 0xfacc15, 'bootHeight')
  );

  return {
    root: b.root,
    update: (t, highlight) => {
      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 6. KHUNG XƯƠNG HỢP KIM NHÔM (Aluminium Space Frame · Unit 5 · p047_0)
 * Các dầm dọc, trụ A/B/C, thanh ngang sàn và dầm hấp thụ xung lực đầu xe sáng bóng kim loại!
 */
export function createSpaceFrameModel(): ARModelRig {
  const b = new ModelBuilder();
  const frame = new THREE.Group();
  b.root.add(frame);
  b.addHologramBase(0.54, -0.2);

  const aluMat = b.stdMat({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 });
  const beam = (
    p1: [number, number, number],
    p2: [number, number, number],
    radius = 0.015,
    partKeys: string[] = ['frame']
  ) => {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const dir = new THREE.Vector3().subVectors(v2, v1);
    const len = dir.length();
    const m = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(radius, radius, len, 10)), aluMat.clone());
    b.mat(m.material as THREE.Material);
    m.position.copy(v1).add(v2).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    frame.add(m);
    b.register(partKeys, m);
  };

  // Dầm sàn dọc hai bên & thanh ngang (Sills & Cross-members)
  [-0.19, 0.19].forEach((z) => {
    beam([-0.34, -0.11, z], [0.24, -0.11, z], 0.019, ['frame', 'rails']);
    // Dầm hấp thụ lực phía trước (front crash rails)
    beam([0.24, -0.09, z * 0.72], [0.45, -0.09, z * 0.72], 0.018, ['frame', 'crashRails']);
    // Thanh nối khoang động cơ lên trụ A
    beam([0.42, -0.02, z * 0.9], [0.22, 0.04, z], 0.014, ['frame', 'crashRails']);
    // Trụ A (nghiêng), Trụ B (đứng), Trụ C (vát sau)
    beam([0.22, -0.11, z], [0.22, 0.04, z], 0.016, ['frame']);
    beam([0.22, 0.04, z], [0.06, 0.19, z * 0.84], 0.015, ['frame', 'roof']);
    beam([-0.03, -0.11, z], [-0.03, 0.19, z * 0.84], 0.015, ['frame', 'roof']);
    beam([-0.34, -0.11, z], [-0.34, 0.05, z], 0.016, ['frame']);
    beam([-0.34, 0.05, z], [-0.21, 0.18, z * 0.84], 0.015, ['frame', 'roof']);
    // Thanh nóc dọc (roof rail)
    beam([0.06, 0.19, z * 0.84], [-0.21, 0.18, z * 0.84], 0.015, ['frame', 'roof']);
  });

  // Thanh giằng ngang sàn, đầu xe và nóc
  [-0.34, -0.15, 0.04, 0.24].forEach((x) => {
    beam([x, -0.11, -0.19], [x, -0.11, 0.19], 0.014, ['frame', 'rails']);
  });
  beam([0.45, -0.09, -0.15], [0.45, -0.09, 0.15], 0.018, ['frame', 'crashRails']);
  beam([0.06, 0.19, -0.16], [0.06, 0.19, 0.16], 0.014, ['frame', 'roof']);
  beam([-0.21, 0.18, -0.16], [-0.21, 0.18, 0.16], 0.014, ['frame', 'roof']);

  return {
    root: b.root,
    update: (t, highlight) => {
      // Nhịp nhấp nháy ánh kim loại nhẹ thể hiện tính siêu nhẹ
      frame.position.y = Math.sin(t * 2.0) * 0.015;
      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 7. HỆ THỐNG AN TOÀN & TÚI KHÍ BUNG 3D (Unit 6 · p054_0)
 * Thân xe trong suốt, túi khí trước + túi khí rèm bên hông PHỒNG XẸP liên tục,
 * dây đai an toàn đỏ, vùng biến dạng đầu xe phát sáng hổ phách và phanh đĩa ABS!
 */
export function createSafetyAirbagModel(): ARModelRig {
  const b = new ModelBuilder();
  const car = new THREE.Group();
  b.root.add(car);
  b.addHologramBase(0.56, -0.2);

  // Vỏ xe trong suốt dạng X-Ray để nhìn thấy toàn bộ hệ thống an toàn bên trong
  const shellMat = b.stdMat({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.24,
    metalness: 0.5,
    roughness: 0.2,
    depthWrite: false,
  });
  const lower = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.84, 0.15, 0.38)), shellMat);
  lower.position.set(0, -0.02, 0);
  car.add(lower);
  const upper = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.46, 0.15, 0.34)), shellMat);
  upper.position.set(-0.04, 0.13, 0);
  car.add(upper);

  // Vùng hấp thụ xung lực đầu xe (Crumple Zone)
  const crumple = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.18, 0.11, 0.34)),
    b.stdMat({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.65,
    })
  );
  crumple.position.set(0.32, -0.02, 0);
  car.add(crumple);
  b.register('crumpleZone', crumple);

  // Ghế + Dây đai an toàn đỏ 3 điểm (Seat belt & Pretensioner)
  [-0.09, 0.09].forEach((z) => {
    const seat = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.05, 0.16, 0.12)),
      b.stdMat({ color: 0x475569, roughness: 0.7 })
    );
    seat.position.set(-0.04, 0.05, z);
    car.add(seat);

    const belt = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.016, 0.16, 0.022)),
      b.stdMat({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.4 })
    );
    belt.position.set(-0.01, 0.05, z);
    belt.rotation.x = z < 0 ? 0.4 : -0.4;
    car.add(belt);
    b.register('seatBelt', belt);
  });

  // Túi khí trước (Front Airbags) + Túi khí rèm hai bên (Side Curtain Airbags) — BUNG PHỒNG ĐỘNG!
  const airbagMat = b.stdMat({
    color: 0xf8fafc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const frontAirbagL = new THREE.Mesh(b.geo(new THREE.SphereGeometry(0.068, 16, 14)), airbagMat);
  frontAirbagL.position.set(0.09, 0.09, -0.09);
  car.add(frontAirbagL);

  const frontAirbagR = new THREE.Mesh(b.geo(new THREE.SphereGeometry(0.068, 16, 14)), airbagMat);
  frontAirbagR.position.set(0.09, 0.09, 0.09);
  car.add(frontAirbagR);

  const curtainL = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.36, 0.095, 0.036)), airbagMat);
  curtainL.position.set(-0.05, 0.145, -0.155);
  car.add(curtainL);

  const curtainR = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.36, 0.095, 0.036)), airbagMat);
  curtainR.position.set(-0.05, 0.145, 0.155);
  car.add(curtainR);

  const airbags = [frontAirbagL, frontAirbagR, curtainL, curtainR];
  b.register('airbags', ...airbags);

  // 4 Bánh xe + Đĩa phanh ABS phát sáng đỏ
  const wheels: THREE.Group[] = [];
  [
    [0.27, 0.195],
    [0.27, -0.195],
    [-0.27, 0.195],
    [-0.27, -0.195],
  ].forEach(([x, z]) => {
    const w = createWheelAssembly(b, 0.094, 0.054);
    w.rotation.y = Math.PI / 2;
    w.position.set(x, -0.1, z);
    car.add(w);
    wheels.push(w);

    const disc = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.018, 18)),
      b.stdMat({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.7 })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(x, -0.1, z > 0 ? 0.155 : -0.155);
    car.add(disc);
    b.register('abs', disc);
  });

  return {
    root: b.root,
    update: (t, highlight) => {
      wheels.forEach((w) => {
        w.rotation.z = -t * 2.8;
      });

      // Mô phỏng chu kỳ bung túi khí nhanh -> giữ căng -> xẹp dần lặp lại (2.8 giây/chu kỳ)
      const cycle = (t * 0.45) % 1;
      const inflate =
        cycle < 0.15
          ? cycle / 0.15 // bung cực nhanh!
          : cycle < 0.65
            ? 1.0 // giữ đệm bảo vệ
            : Math.max(0.18, 1.0 - (cycle - 0.65) / 0.35);

      airbags.forEach((ab) => {
        ab.scale.setScalar(inflate);
      });

      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 8. XE PIN NHIÊN LIỆU HYDRO & CẢM BIẾN TỰ LÁI (Unit 8 · p068_0)
 * Vỏ xe tương lai trong suốt, cụm Fuel Cell phát sáng xanh lam, 2 bình Hydro phía sau,
 * các hạt điện năng chạy dọc cáp cao áp tới mô-tơ điện và vòng sóng radar tự lái!
 */
export function createFuelCellCarModel(): ARModelRig {
  const b = new ModelBuilder();
  const car = new THREE.Group();
  b.root.add(car);
  b.addHologramBase(0.56, -0.2);

  // Thân xe tương lai trong suốt
  const shellMat = b.stdMat({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    metalness: 0.6,
    roughness: 0.15,
    depthWrite: false,
  });
  const body = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.84, 0.14, 0.38)), shellMat);
  body.position.set(0, -0.02, 0);
  car.add(body);
  const canopy = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.46, 0.14, 0.32)), shellMat);
  canopy.position.set(-0.02, 0.12, 0);
  car.add(canopy);

  // Cụm pin nhiên liệu (Fuel Cell Stack) ở giữa sàn xe
  const fcStack = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.24, 0.085, 0.24)),
    b.stdMat({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.85, metalness: 0.5, roughness: 0.25 })
  );
  fcStack.position.set(0.02, -0.03, 0);
  car.add(fcStack);
  b.register('fuelCell', fcStack);

  // 2 Bình chứa khí Hydro áp suất cao phía sau
  [-0.085, 0.085].forEach((z) => {
    const tank = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.052, 0.052, 0.22, 18)),
      b.stdMat({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.25 })
    );
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-0.26, -0.02, z);
    car.add(tank);
    b.register('hydrogenTank', tank);
  });

  // Mô-tơ điện kéo (Electric Motor) ở trục trước
  const eMotor = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.068, 0.068, 0.18, 20)),
    b.stdMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.5, metalness: 0.78, roughness: 0.24 })
  );
  eMotor.rotation.x = Math.PI / 2;
  eMotor.position.set(0.28, -0.05, 0);
  car.add(eMotor);
  b.register('motor', eMotor);

  // Cáp cao áp nối bình Hydro -> Fuel Cell -> Mô-tơ điện + Hạt năng lượng chạy liên tục!
  const cable = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 10)),
    b.stdMat({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 0.35 })
  );
  cable.rotation.z = Math.PI / 2;
  cable.position.set(0.01, -0.035, 0);
  car.add(cable);

  const energyOrbs: THREE.Mesh[] = [];
  const orbGeo = b.geo(new THREE.SphereGeometry(0.022, 10, 10));
  const orbMat = b.stdMat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 2.0 });
  for (let i = 0; i < 5; i++) {
    const orb = new THREE.Mesh(orbGeo, orbMat);
    car.add(orb);
    energyOrbs.push(orb);
  }

  // Cảm biến LiDAR trên nóc + Vòng sóng radar mở rộng
  const lidar = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.036, 0.044, 0.034, 16)),
    b.stdMat({ color: 0x0f172a, emissive: 0x22d3ee, emissiveIntensity: 0.9 })
  );
  lidar.position.set(0.02, 0.21, 0);
  car.add(lidar);
  b.register('sensors', lidar);

  const sensorWaves: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const wave = new THREE.Mesh(
      b.geo(new THREE.RingGeometry(0.14, 0.165, 36)),
      b.mat(
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(0.02, 0.21, 0);
    car.add(wave);
    sensorWaves.push(wave);
  }

  // 4 bánh xe
  const wheels: THREE.Group[] = [];
  [
    [0.27, 0.195],
    [0.27, -0.195],
    [-0.27, 0.195],
    [-0.27, -0.195],
  ].forEach(([x, z]) => {
    const w = createWheelAssembly(b, 0.094, 0.054);
    w.rotation.y = Math.PI / 2;
    w.position.set(x, -0.1, z);
    car.add(w);
    wheels.push(w);
  });

  return {
    root: b.root,
    getPartAnchor: (partId, out) => b.getPartAnchor(partId, out),
    update: (t, highlight) => {
      // Nhịp nhún giảm xóc cực nhẹ tạo cảm giác xe đang vận hành tự nhiên
      car.position.y = Math.sin(t * 2.4) * 0.004;

      wheels.forEach((w) => {
        w.rotation.z = -t * 3.4;
      });
      eMotor.rotation.y = t * 6.0;

      // Hạt điện năng chạy từ bình Hydro -> pin nhiên liệu -> mô-tơ điện
      energyOrbs.forEach((orb, i) => {
        const p = (t * 0.9 + i * 0.2) % 1;
        orb.position.set(-0.24 + p * 0.52, -0.03 + Math.sin(p * Math.PI) * 0.03, 0);
      });

      // Vòng sóng cảm biến tự lái lan tỏa
      sensorWaves.forEach((w, i) => {
        const p = (t * 0.65 + i * 0.5) % 1;
        w.scale.setScalar(0.6 + p * 2.5);
        (w.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.65;
      });

      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}
