import * as THREE from 'three';
import {
  createDimensionBar,
  createWheelAssembly,
  ModelBuilder,
  type ARModelRig,
} from './modelUtils';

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
 * 2. NGOẠI THẤT Ô TÔ SEDAN 3D BO CONG CHI TIẾT (Unit 2: The Exterior — góc trước & góc sau)
 * Dựng thân xe & khoang cabin bằng ExtrudeGeometry bo cạnh (bevelEnabled) theo dáng sedan hiện đại,
 * vật liệu sơn phủ bóng clearcoat (MeshPhysicalMaterial), kính tối phản xạ môi trường, chi tiết chrome,
 * 4 bánh xe hợp kim đa chấu dựng đúng trục Z (quay tròn mượt không bị lệch/lật),
 * cần gạt nước quét, xi-nhan nhấp nháy, nắp ca-pô / cửa sổ trời / cốp sau mở nhẹ và điểm neo nhãn 2D chính xác từng bộ phận.
 */
export function createCarExteriorModel(orientation: 'front' | 'rear'): ARModelRig {
  const b = new ModelBuilder();
  const groundY = -0.195;
  b.addHologramBase(0.56, groundY);

  const car = new THREE.Group();
  // Xoay hướng phù hợp để mặt trước (Target #1) hoặc mặt sau (Target #2) hướng ngay về phía người quét
  car.rotation.y = orientation === 'front' ? -0.48 : Math.PI - 0.52;
  b.root.add(car);

  // Phía hông xe hướng ra mặt trước camera tuỳ theo góc nhìn (để đặt điểm neo nhãn 2D luôn nằm phía nhìn thấy)
  const visibleSide: 1 | -1 = orientation === 'front' ? 1 : -1;

  // Helper gắn điểm neo 3D chính xác vào car (tự xoay theo car)
  const pinAnchor = (partKey: string, x: number, y: number, z: number, parent: THREE.Object3D = car) => {
    const node = new THREE.Object3D();
    node.position.set(x, y, z);
    parent.add(node);
    b.registerAnchor(partKey, node);
    return node;
  };

  // Sơn kim loại ánh bạc-xanh phủ bóng Clearcoat (giống sedan bạc trong sơ đồ Unit 2)
  const bodyMat = b.physMat({
    color: 0xb8cde0,
    metalness: 0.58,
    roughness: 0.24,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.2,
  });
  const trimDarkMat = b.stdMat({
    color: 0x1e293b,
    metalness: 0.25,
    roughness: 0.62,
    envMapIntensity: 0.85,
  });
  const grilleMat = b.stdMat({
    color: 0x0f172a,
    metalness: 0.4,
    roughness: 0.45,
  });
  const glassMat = b.physMat({
    color: 0x101c2e,
    metalness: 0.15,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.82,
    envMapIntensity: 1.35,
  });
  const chromeMat = b.physMat({
    color: 0xf1f5f9,
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.4,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });

  // ── 1. THÂN XE DƯỚI BO CONG (Sculpted Lower Sedan Body — ExtrudeGeometry có bevel) ──────────
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.45, -0.105);
  bodyShape.lineTo(0.455, -0.105);
  bodyShape.quadraticCurveTo(0.495, -0.095, 0.492, -0.035);
  bodyShape.quadraticCurveTo(0.485, 0.025, 0.425, 0.045); // mũi xe bo mềm
  bodyShape.quadraticCurveTo(0.32, 0.064, 0.21, 0.068);   // đường nắp ca-pô
  bodyShape.lineTo(-0.24, 0.072);                          // đường vai cửa (beltline)
  bodyShape.quadraticCurveTo(-0.37, 0.072, -0.455, 0.056); // mép cốp sau
  bodyShape.quadraticCurveTo(-0.492, 0.042, -0.488, -0.045);
  bodyShape.quadraticCurveTo(-0.485, -0.098, -0.45, -0.105);

  const lowerBodyGeo = b.geo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.35,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.02,
      bevelSegments: 4,
      curveSegments: 14,
    })
  );
  lowerBodyGeo.translate(0, 0, -0.175);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, bodyMat);
  car.add(lowerBody);

  // ── 2. KHOANG CABIN / MUI XE BO CONG (Sculpted Fastback Greenhouse) ────────────────────────
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.34, 0.062);
  cabinShape.quadraticCurveTo(-0.24, 0.168, -0.125, 0.188); // cột C dốc thể thao
  cabinShape.quadraticCurveTo(0.0, 0.198, 0.105, 0.184);    // đường nóc cong mượt
  cabinShape.quadraticCurveTo(0.185, 0.145, 0.255, 0.062);  // cột A kính lái
  cabinShape.closePath();

  const cabinGeo = b.geo(
    new THREE.ExtrudeGeometry(cabinShape, {
      depth: 0.296,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.016,
      bevelSegments: 4,
      curveSegments: 14,
    })
  );
  cabinGeo.translate(0, 0, -0.148);
  const cabinShell = new THREE.Mesh(cabinGeo, bodyMat);
  car.add(cabinShell);

  // ── 3. NÓC XE (1. roof) & CỬA SỔ TRỜI (2. sunroof) ─────────────────────────────────────────
  const roofPanel = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.24, 0.012, 0.275)),
    bodyMat
  );
  roofPanel.position.set(-0.01, 0.199, 0);
  car.add(roofPanel);
  b.register('roof', roofPanel);
  pinAnchor('roof', -0.05, 0.215, visibleSide * 0.06);

  const sunroof = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.145, 0.01, 0.205)),
    glassMat
  );
  sunroof.position.set(0.02, 0.205, 0);
  car.add(sunroof);
  b.register('sunroof', sunroof);
  pinAnchor('sunroof', 0.02, 0.218, 0);

  // ── 4. KÍNH CHẮN GIÓ (3. windscreen) & CẦN GẠT NƯỚC (4. windscreen wiper) ──────────────────
  // Đặt kính và 2 cần gạt nước chung trong windscreenGroup nằm nổi chuẩn trên mặt ngoài cột A (không bị bevel cabin che)
  const windscreenGroup = new THREE.Group();
  windscreenGroup.position.set(0.194, 0.144, 0);
  windscreenGroup.rotation.z = 0.72;
  car.add(windscreenGroup);

  const windscreen = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.012, 0.165, 0.282)),
    glassMat
  );
  windscreenGroup.add(windscreen);
  b.register('windscreen', windscreen);
  pinAnchor('windscreen', 0.012, 0.02, visibleSide * 0.055, windscreenGroup);

  // Nẹp chân kính chắn gió (cowl)
  const cowlStrip = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.014, 0.014, 0.288)),
    trimDarkMat
  );
  cowlStrip.position.set(0.005, -0.082, 0);
  windscreenGroup.add(cowlStrip);

  // 2 Cần gạt nước chi tiết nổi hẳn trên mặt ngoài kính chắn gió (x = +0.011)
  const wiperArmMat = b.physMat({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.35,
  });
  const wiperBladeMat = b.stdMat({
    color: 0x090d16,
    roughness: 0.75,
    metalness: 0.12,
  });
  const wiperSpineMat = b.physMat({
    color: 0xcbd5e1,
    metalness: 0.88,
    roughness: 0.2,
    clearcoat: 0.4,
  });

  const wipers: THREE.Group[] = [];
  [-0.078, 0.042].forEach((zPos) => {
    const wp = new THREE.Group();
    wp.position.set(0.011, -0.072, zPos);

    // Chụp trục xoay cần gạt
    const hub = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.008, 0.009, 0.01, 14)),
      trimDarkMat
    );
    hub.rotation.z = Math.PI / 2;
    wp.add(hub);

    // Thanh cần gạt kim loại
    const arm = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.005, 0.056, 0.008)),
      wiperArmMat
    );
    arm.position.set(0.003, 0.028, 0);
    wp.add(arm);

    // Khớp nối giữa cần gạt và lưỡi gạt
    const clip = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.007, 0.012, 0.011)),
      chromeMat
    );
    clip.position.set(0.004, 0.056, 0);
    wp.add(clip);

    // Lưỡi gạt cao su áp sát mặt kính + sống kim loại sáng dễ nhận diện trên kính tối
    const blade = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.006, 0.088, 0.008)),
      wiperBladeMat
    );
    blade.position.set(0.001, 0.062, 0.003);
    wp.add(blade);

    const spine = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.004, 0.086, 0.004)),
      wiperSpineMat
    );
    spine.position.set(0.005, 0.062, 0.003);
    wp.add(spine);

    windscreenGroup.add(wp);
    wipers.push(wp);
    b.register('wiper', hub, arm, clip, blade, spine);
  });
  pinAnchor('wiper', 0.02, -0.022, visibleSide * 0.035, windscreenGroup);

  // ── 5. NẮP CA-PÔ CÓ BẢN LỀ MỞ (5. bonnet) & CỐP SAU CÓ BẢN LỀ MỞ (20. boot) ────────────────
  const bonnetPivot = new THREE.Group();
  bonnetPivot.position.set(0.225, 0.082, 0);
  const bonnet = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.22, 0.014, 0.34)),
    bodyMat
  );
  bonnet.position.set(0.11, -0.006, 0);
  bonnet.rotation.z = -0.11;
  bonnetPivot.add(bonnet);
  car.add(bonnetPivot);
  b.register('bonnet', bonnet);
  pinAnchor('bonnet', 0.12, 0.018, 0, bonnetPivot);

  const bootPivot = new THREE.Group();
  bootPivot.position.set(-0.315, 0.082, 0);
  const bootLid = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.145, 0.014, 0.33)),
    bodyMat
  );
  bootLid.position.set(-0.072, -0.006, 0);
  bootLid.rotation.z = 0.09;
  bootPivot.add(bootLid);
  car.add(bootPivot);
  b.register('boot', bootLid);
  pinAnchor('boot', -0.08, 0.02, 0, bootPivot);

  // ── 6. LƯỚI TẢN NHIỆT, LOGO (6. logo), CẢN TRƯỚC (8. front bumper) & CẢN SAU (23) ──────────
  const frontGrille = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.018, 0.072, 0.21)),
    grilleMat
  );
  frontGrille.position.set(0.506, -0.02, 0);
  car.add(frontGrille);

  // Viền chrome lưới tản nhiệt
  const grilleRim = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.085, 0.006, 8, 24)),
    chromeMat
  );
  grilleRim.rotation.y = Math.PI / 2;
  grilleRim.scale.set(1.25, 0.45, 1);
  grilleRim.position.set(0.511, -0.02, 0);
  car.add(grilleRim);

  const frontLogo = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 20)),
    chromeMat
  );
  frontLogo.rotation.z = Math.PI / 2;
  frontLogo.position.set(0.517, -0.012, 0);
  car.add(frontLogo);
  b.register('logo', frontLogo);
  pinAnchor('logo', 0.525, 0.015, 0);

  // Cản trước bo ôm mũi xe
  const frontBumper = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.055, 0.056, 0.395)),
    trimDarkMat
  );
  frontBumper.position.set(0.492, -0.085, 0);
  car.add(frontBumper);
  b.register('bumper', frontBumper);
  pinAnchor('bumper', 0.51, -0.06, visibleSide * 0.14);

  // Cản sau bo ôm đuôi xe
  const rearBumper = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.055, 0.062, 0.395)),
    trimDarkMat
  );
  rearBumper.position.set(-0.485, -0.084, 0);
  car.add(rearBumper);
  b.register('rearBumper', rearBumper);
  pinAnchor('rearBumper', -0.505, -0.055, visibleSide * 0.12);

  // ── 7. KÍNH SAU (18. rear window), ĂNG-TEN VÂY CÁ (19. aerial), BIỂN SỐ (21), HUY HIỆU (22) ─
  const rearWindow = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.012, 0.172, 0.28)),
    glassMat
  );
  rearWindow.position.set(-0.246, 0.148, 0);
  rearWindow.rotation.z = -0.82;
  car.add(rearWindow);
  b.register('rearWindow', rearWindow);
  pinAnchor('rearWindow', -0.255, 0.165, 0);

  // Ăng-ten vây cá mập hiện đại (shark-fin aerial khớp ảnh Unit 2)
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

  const plate = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.012, 0.044, 0.135)),
    b.stdMat({ color: 0xf8fafc, roughness: 0.35, metalness: 0.08 })
  );
  plate.position.set(-0.506, -0.018, 0);
  car.add(plate);
  b.register('numberPlate', plate);
  pinAnchor('numberPlate', -0.515, -0.005, 0);

  const rearBadge = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 20)),
    chromeMat
  );
  rearBadge.rotation.z = Math.PI / 2;
  rearBadge.position.set(-0.504, 0.032, 0);
  car.add(rearBadge);
  b.register('badge', rearBadge);
  pinAnchor('badge', -0.515, 0.045, 0);

  // ── 8. CHI TIẾT HAI BÊN HÔNG XE (Đèn, Gương, Cửa, Kính bên, Chắn bùn, Ngưỡng cửa) ──────────
  const indicatorMeshes: THREE.Mesh[] = [];
  const sideZ = 0.204;

  ([-1, 1] as const).forEach((side) => {
    const isPrimary = side === visibleSide;

    // Đèn pha trước (7. headlight)
    const hl = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.042, 0.036, 0.088)),
      b.physMat({
        color: 0xfefce8,
        emissive: 0xfef08a,
        emissiveIntensity: 0.95,
        roughness: 0.12,
        clearcoat: 1.0,
      })
    );
    hl.position.set(0.478, 0.006, side * 0.138);
    hl.rotation.y = side * -0.18;
    car.add(hl);
    b.register('headlight', hl);
    if (isPrimary) pinAnchor('headlight', 0.495, 0.035, side * 0.14);

    // Đèn xi-nhan (9. indicator)
    const ind = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.032, 0.03, 0.028)),
      b.stdMat({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.25 })
    );
    ind.position.set(0.464, 0.005, side * 0.19);
    car.add(ind);
    indicatorMeshes.push(ind);
    b.register('indicator', ind);
    b.markDynamicEmissive(ind);
    if (isPrimary) pinAnchor('indicator', 0.47, 0.032, side * 0.195);

    // Đèn hậu LED đỏ (25. rear light)
    const rl = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.045, 0.042, 0.11)),
      b.physMat({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 1.0,
        roughness: 0.15,
        clearcoat: 1.0,
      })
    );
    rl.position.set(-0.478, 0.015, side * 0.145);
    rl.rotation.y = side * 0.16;
    car.add(rl);
    b.register('rearLight', rl);
    if (isPrimary) pinAnchor('rearLight', -0.49, 0.045, side * 0.15);

    // Gương chiếu hậu khí động học gắn trên chân gương (16. wing mirror)
    const mirrorStalk = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.024, 0.016, 0.03)),
      trimDarkMat
    );
    mirrorStalk.position.set(0.142, 0.088, side * 0.196);
    car.add(mirrorStalk);

    const mirrorCap = new THREE.Mesh(
      b.geo(new THREE.SphereGeometry(0.028, 16, 12)),
      bodyMat
    );
    mirrorCap.scale.set(0.85, 0.72, 1.35);
    mirrorCap.position.set(0.138, 0.095, side * 0.228);
    car.add(mirrorCap);
    b.register('mirror', mirrorCap, mirrorStalk);
    if (isPrimary) pinAnchor('mirror', 0.138, 0.125, side * 0.235);

    // Kính cửa bên bo theo đường cabin (17. side window)
    const sideWinShape = new THREE.Shape();
    sideWinShape.moveTo(-0.235, 0.078);
    sideWinShape.lineTo(0.195, 0.078);
    sideWinShape.quadraticCurveTo(0.14, 0.156, 0.075, 0.168);
    sideWinShape.lineTo(-0.115, 0.172);
    sideWinShape.quadraticCurveTo(-0.185, 0.155, -0.235, 0.078);
    const sideWinGeo = b.geo(
      new THREE.ExtrudeGeometry(sideWinShape, {
        depth: 0.008,
        bevelEnabled: false,
      })
    );
    sideWinGeo.translate(0, 0, -0.004);
    const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
    sideWin.position.set(0, 0, side * 0.172);
    car.add(sideWin);
    b.register('sideWindow', sideWin);
    if (isPrimary) pinAnchor('sideWindow', -0.02, 0.15, side * 0.18);

    // Trụ B giữa kính cửa
    const bPillar = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.024, 0.095, 0.012)),
      trimDarkMat
    );
    bPillar.position.set(-0.02, 0.124, side * 0.174);
    car.add(bPillar);

    // Tấm chắn bùn trước (10. wing / fender)
    const frontWing = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.21, 0.092, 0.01)),
      bodyMat
    );
    frontWing.position.set(0.305, -0.008, side * sideZ);
    car.add(frontWing);
    b.register('wing', frontWing);
    if (isPrimary) pinAnchor('wing', 0.31, 0.048, side * (sideZ + 0.01));

    // Cửa xe (26. door)
    const doorPanel = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.36, 0.125, 0.01)),
      bodyMat
    );
    doorPanel.position.set(-0.005, -0.008, side * sideZ);
    car.add(doorPanel);
    b.register('door', doorPanel);
    if (isPrimary) pinAnchor('door', -0.01, 0.01, side * (sideZ + 0.02));

    // Tay nắm cửa mạ chrome (27. door handle)
    const frontHandle = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.052, 0.013, 0.014)),
      chromeMat
    );
    frontHandle.position.set(0.035, 0.036, side * (sideZ + 0.008));
    car.add(frontHandle);

    const rearHandle = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.052, 0.013, 0.014)),
      chromeMat
    );
    rearHandle.position.set(-0.135, 0.038, side * (sideZ + 0.008));
    car.add(rearHandle);
    b.register('doorHandle', frontHandle, rearHandle);
    if (isPrimary) pinAnchor('doorHandle', 0.035, 0.055, side * (sideZ + 0.015));

    // Ngưỡng cửa / thanh gầm dưới cửa (12. sill)
    const sill = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(0.38, 0.028, 0.018)),
      trimDarkMat
    );
    sill.position.set(-0.005, -0.112, side * (sideZ + 0.002));
    car.add(sill);
    b.register('sill', sill);
    if (isPrimary) pinAnchor('sill', -0.005, -0.095, side * (sideZ + 0.02));
  });

  // Nắp bình xăng bên hông sau (15. petrol cap or flap)
  const petrolCap = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 20)),
    chromeMat
  );
  petrolCap.rotation.x = Math.PI / 2;
  petrolCap.position.set(-0.34, 0.018, visibleSide * (sideZ + 0.002));
  car.add(petrolCap);
  b.register('petrolCap', petrolCap);
  pinAnchor('petrolCap', -0.34, 0.042, visibleSide * (sideZ + 0.012));

  // ── 9. ỐNG XẢ ĐÔI CHROME (24. exhaust pipe) + VÒNG KHÍ THẢI MẢNH ──────────────────────────
  const exhaustRings: THREE.Mesh[] = [];
  [-0.125, 0.125].forEach((z) => {
    const pipe = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.017, 0.017, 0.075, 16)),
      chromeMat
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-0.502, -0.104, z);
    car.add(pipe);
    b.register('exhaust', pipe);
  });
  pinAnchor('exhaust', -0.525, -0.088, visibleSide * 0.125);

  const puffGeo = b.geo(new THREE.TorusGeometry(0.016, 0.004, 8, 16));
  const puffMat = b.stdMat({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.35,
    roughness: 0.9,
  });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(puffGeo, puffMat);
    puff.rotation.y = Math.PI / 2;
    car.add(puff);
    exhaustRings.push(puff);
  }

  // ── 10. 4 BÁNH XE DỰNG THẲNG ĐỨNG ĐÚNG TRỤC Z (13. tyre, 14. wheel trim, 11. wheel arch) ──
  // Trục bánh xe song song trục Z (vuông góc chiều dài xe X) → quay `spinGroup.rotation.z` luôn tròn thẳng, KHÔNG BAO GIỜ lệch!
  const wheelRadius = 0.095;
  const wheelWidth = 0.056;
  const wheelCenterY = groundY + wheelRadius; // = -0.100 → lốp chạm đất y = groundY chuẩn 100%
  const wheelSpinGroups: THREE.Group[] = [];

  const tyreGeo = b.geo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 32));
  const rimOuterGeo = b.geo(
    new THREE.CylinderGeometry(wheelRadius * 0.68, wheelRadius * 0.68, wheelWidth + 0.004, 28)
  );
  const rotorGeo = b.geo(
    new THREE.CylinderGeometry(wheelRadius * 0.48, wheelRadius * 0.48, wheelWidth * 0.4, 20)
  );
  const spokeGeo = b.geo(new THREE.BoxGeometry(wheelRadius * 1.24, 0.013, wheelWidth + 0.008));
  const hubCapGeo = b.geo(new THREE.CylinderGeometry(0.022, 0.022, wheelWidth + 0.012, 18));

  const tyreMat = b.stdMat({ color: 0x18181b, roughness: 0.88, metalness: 0.06, envMapIntensity: 0.6 });
  const rimMat = b.physMat({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.16,
    clearcoat: 0.4,
    clearcoatRoughness: 0.12,
  });
  const rotorMat = b.stdMat({ color: 0x64748b, metalness: 0.8, roughness: 0.35 });

  const wheelSpecs: Array<{ x: number; side: 1 | -1; isFront: boolean }> = [
    { x: 0.295, side: 1, isFront: true },
    { x: 0.295, side: -1, isFront: true },
    { x: -0.295, side: 1, isFront: false },
    { x: -0.295, side: -1, isFront: false },
  ];

  wheelSpecs.forEach(({ x, side, isFront }) => {
    const wheelMount = new THREE.Group();
    wheelMount.position.set(x, wheelCenterY, side * 0.194);
    car.add(wheelMount);

    const spinGroup = new THREE.Group();
    wheelMount.add(spinGroup);
    wheelSpinGroups.push(spinGroup);

    // Lốp cao su nằm ngang quanh trục Z (rotation.x = Math.PI / 2)
    const tyre = new THREE.Mesh(tyreGeo, tyreMat);
    tyre.rotation.x = Math.PI / 2;
    spinGroup.add(tyre);

    // Mâm hợp kim + 5 nan chấu + nắp chụp mâm (wheel trim)
    const rim = new THREE.Mesh(rimOuterGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    spinGroup.add(rim);

    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.rotation.x = Math.PI / 2;
    spinGroup.add(rotor);

    const trimMeshes: THREE.Mesh[] = [rim];
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, chromeMat);
      spoke.rotation.z = (s * Math.PI) / 5;
      spinGroup.add(spoke);
      trimMeshes.push(spoke);
    }

    const hubCap = new THREE.Mesh(hubCapGeo, chromeMat);
    hubCap.rotation.x = Math.PI / 2;
    spinGroup.add(hubCap);
    trimMeshes.push(hubCap);

    // 5 đai ốc bánh xe lục giác quanh chụp mâm (33. wheel nut)
    const nutGeo = b.geo(new THREE.CylinderGeometry(0.0055, 0.0055, wheelWidth + 0.015, 6));
    const nutMeshes: THREE.Mesh[] = [];
    for (let n = 0; n < 5; n++) {
      const ang = (n * Math.PI * 2) / 5;
      const nut = new THREE.Mesh(nutGeo, chromeMat);
      nut.rotation.x = Math.PI / 2;
      nut.position.set(Math.cos(ang) * 0.034, Math.sin(ang) * 0.034, 0);
      spinGroup.add(nut);
      nutMeshes.push(nut);
    }

    b.register('tyre', tyre);
    b.register('wheelTrim', ...trimMeshes);
    b.register('wheelNut', ...nutMeshes);

    // Vòm bánh xe (11. wheel arch) ôm sát nửa trên lốp
    const arch = new THREE.Mesh(
      b.geo(new THREE.TorusGeometry(wheelRadius + 0.017, 0.013, 10, 24, Math.PI)),
      trimDarkMat
    );
    arch.position.set(x, wheelCenterY + 0.004, side * 0.205);
    car.add(arch);
    b.register('wheelArch', arch);

    // Neo nhãn 2D chính xác vào bánh xe phía gần camera
    if (side === visibleSide && isFront) {
      pinAnchor('wheelArch', x, wheelCenterY + wheelRadius + 0.032, side * 0.215);
      pinAnchor('tyre', x, wheelCenterY + 0.015, side * 0.232);
      pinAnchor('wheelTrim', x, wheelCenterY, side * 0.235);
      pinAnchor('wheelNut', x + 0.02, wheelCenterY + 0.02, side * 0.238);
    }
  });

  // ── 11. CỤM ĐỘNG CƠ & HỘP SỐ DƯỚI CA-PÔ (28. gear, 29. manual, 30. automatic) ─────────────
  const engineBayGroup = new THREE.Group();
  engineBayGroup.position.set(0.32, 0.038, 0);
  const engineBlock = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.145, 0.055, 0.19)),
    b.stdMat({ color: 0x334155, metalness: 0.72, roughness: 0.34 })
  );
  engineBayGroup.add(engineBlock);
  const gearboxCase = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.032, 0.038, 0.12, 16)),
    b.physMat({ color: 0x94a3b8, metalness: 0.85, roughness: 0.26, clearcoat: 0.3 })
  );
  gearboxCase.rotation.z = Math.PI / 2;
  gearboxCase.position.set(-0.045, 0.016, 0.038);
  engineBayGroup.add(gearboxCase);
  const gearWheel = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.022, 0.006, 8, 16)),
    chromeMat
  );
  gearWheel.position.set(-0.02, 0.024, 0.075);
  engineBayGroup.add(gearWheel);
  car.add(engineBayGroup);
  b.register('gearbox', engineBlock, gearboxCase, gearWheel);
  pinAnchor('gearbox', 0.31, 0.095, visibleSide * 0.04);

  // ── 12. LỐP DỰ PHÒNG TRONG CỐP SAU (31. spare tyre) ───────────────────────────────────────
  const spareTyreGroup = new THREE.Group();
  spareTyreGroup.position.set(-0.375, 0.044, 0);
  const spareRubber = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.072, 0.072, 0.036, 24)),
    tyreMat
  );
  spareTyreGroup.add(spareRubber);
  const spareRim = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.044, 0.044, 0.039, 18)),
    rimMat
  );
  spareTyreGroup.add(spareRim);
  car.add(spareTyreGroup);
  b.register('spareTyre', spareRubber, spareRim);
  pinAnchor('spareTyre', -0.38, 0.095, 0);

  // ── 13. CON ĐỘI / KÍCH NÂNG XE CHỮ A DƯỚI GẦM (34. jack) ─────────────────────────────────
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

  // ── 14. VÒNG SÁNG TẬP TRUNG BỘ PHẬN 3D (Focus Beacon) ─────────────────────────────────────
  const focusRingMat = b.mat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      depthTest: false,
    })
  );
  const focusRing = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.034, 0.0032, 10, 28)), focusRingMat);
  focusRing.renderOrder = 20;
  focusRing.visible = false;
  b.root.add(focusRing);

  const baseYaw = orientation === 'front' ? -0.48 : Math.PI - 0.52;
  const focusAnchorScratch = new THREE.Vector3();

  const resolveFocusYaw = (highlight?: string): number => {
    if (!highlight || highlight === 'all') return baseYaw;
    if (orientation === 'front') {
      if (['logo', 'headlight', 'bumper', 'bonnet', 'gearbox'].includes(highlight)) return -0.88;
      if (['windscreen', 'wiper', 'sunroof', 'roof'].includes(highlight)) return -0.58;
      if (['wing', 'wheelArch', 'tyre', 'wheelTrim', 'wheelNut', 'sill', 'door', 'doorHandle', 'mirror', 'jack', 'indicator'].includes(highlight)) {
        return -0.26;
      }
      if (highlight === 'petrolCap') return -0.16;
      return baseYaw;
    }
    if (['boot', 'spareTyre', 'numberPlate', 'badge', 'rearBumper', 'rearLight', 'exhaust'].includes(highlight)) {
      return Math.PI - 0.88;
    }
    if (['rearWindow', 'aerial'].includes(highlight)) return Math.PI - 0.6;
    if (['mirror', 'sideWindow', 'door', 'doorHandle', 'petrolCap'].includes(highlight)) {
      return Math.PI - 0.24;
    }
    return baseYaw;
  };

  return {
    root: b.root,
    getPartAnchor: (partId, out) => b.getPartAnchor(partId, out),
    update: (t, highlight) => {
      const isJackActive = highlight === 'jack';

      // Tự xoay nhẹ về góc quan sát tối ưu cho bộ phận đang chọn trên trang sổ tay
      const targetYaw = resolveFocusYaw(highlight);
      car.rotation.y += (targetYaw - car.rotation.y) * 0.08;

      // Nhịp nhún giảm xóc cực nhẹ (hoặc nâng thân xe lên khi kích con đội)
      const targetCarY = isJackActive ? 0.038 : Math.sin(t * 2.2) * 0.0025;
      car.position.y += (targetCarY - car.position.y) * 0.1;

      // Hiện & mở rộng con đội chữ A khi học từ "jack"
      jackGroup.visible = isJackActive;
      if (isJackActive) {
        jackGroup.rotation.y = car.rotation.y;
        const targetLift = 1.48;
        jackArms.scale.y += (targetLift - jackArms.scale.y) * 0.1;
      } else {
        jackArms.scale.y += (1 - jackArms.scale.y) * 0.15;
      }

      // Quay tròn mượt đúng quanh trục Z (dừng quay khi đang kích xe thay lốp/ốc bánh)
      if (!isJackActive && highlight !== 'wheelNut') {
        wheelSpinGroups.forEach((wg) => {
          wg.rotation.z = -t * 3.0;
        });
      }

      // 2 Cần gạt nước quét nhịp tự nhiên trên mặt ngoài kính chắn gió (không va chạm/vượt mép kính)
      const wipe = -0.35 + Math.sin(t * 2.8) * 0.58;
      wipers.forEach((wp) => {
        wp.rotation.x = wipe;
      });

      // Xi-nhan nhấp nháy theo chu kỳ thực
      const blink = Math.sin(t * 7.2) > 0;
      indicatorMeshes.forEach((ind) => {
        const mat = ind.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = blink ? 2.1 : highlight === 'indicator' ? 1.2 : 0.15;
      });

      // Mở nhẹ nắp ca-pô / cốp sau / trượt cửa sổ trời khi chọn đúng từ tương ứng
      const targetBonnet = highlight === 'bonnet' || highlight === 'gearbox' ? 0.52 : 0;
      bonnetPivot.rotation.z += (targetBonnet - bonnetPivot.rotation.z) * 0.1;

      const targetBoot = highlight === 'boot' || highlight === 'spareTyre' ? -0.58 : 0;
      bootPivot.rotation.z += (targetBoot - bootPivot.rotation.z) * 0.1;

      const targetSunroof = highlight === 'sunroof' ? -0.075 : 0.02;
      sunroof.position.x += (targetSunroof - sunroof.position.x) * 0.1;

      // Xoay nhẹ bánh răng hộp số khi chọn gear / manual / automatic
      gearWheel.rotation.z = t * (highlight === 'gearbox' ? 3.5 : 0.6);

      // Vòng khí thải nhỏ bay nhẹ ra từ ống xả
      exhaustRings.forEach((puff, idx) => {
        const phase = (t * 0.75 + idx * 0.25) % 1;
        puff.position.set(-0.54 - phase * 0.14, -0.102 + phase * 0.035, idx % 2 === 0 ? -0.125 : 0.125);
        puff.scale.setScalar(0.55 + phase * 1.1);
      });

      // Vòng sáng tập trung bám mượt vào toạ độ neo của bộ phận đang chọn
      if (highlight && highlight !== 'all') {
        const anchorPos = b.getPartAnchor(highlight, focusAnchorScratch);
        if (anchorPos) {
          focusRing.visible = true;
          focusRing.position.lerp(anchorPos, 0.22);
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
    dispose: () => b.dispose(),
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
