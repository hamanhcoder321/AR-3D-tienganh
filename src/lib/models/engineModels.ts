import * as THREE from 'three';
import { createWheelAssembly, ModelBuilder, type ARModelRig } from './modelUtils';

/**
 * 1. ĐỘNG CƠ ĐỐT TRONG V8 (Unit 4 · p032_1)
 * Hai dãy 4 xi-lanh xếp chữ V 90° bán trong suốt thấy rõ 8 pít-tông chạy nhịp nổ,
 * puly + dây curoa trước quay, máy phát điện, nắp V8 và bugi đánh lửa.
 */
export function createV8EngineModel(): ARModelRig {
  const b = new ModelBuilder();
  const engine = new THREE.Group();
  b.root.add(engine);
  b.addHologramBase(0.5, -0.34);

  // Cácte dầu dưới
  const oilPan = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.42, 0.13, 0.62)),
    b.stdMat({ color: 0x1e293b, metalness: 0.78, roughness: 0.35 })
  );
  oilPan.position.set(0, -0.25, 0);
  engine.add(oilPan);

  // Khối thân máy chữ V trung tâm (kim loại đúc phản xạ PBR)
  const coreBlock = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.36, 0.22, 0.58)),
    b.physMat({ color: 0x64748b, metalness: 0.85, roughness: 0.26, clearcoat: 0.25 })
  );
  coreBlock.position.set(0, -0.09, 0);
  engine.add(coreBlock);

  // Nắp động cơ V8 trung tâm & 2 ống nạp khí trên đỉnh
  const v8Cover = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.28, 0.09, 0.46)),
    b.physMat({ color: 0x0f172a, metalness: 0.55, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.12 })
  );
  v8Cover.position.set(0, 0.24, -0.02);
  engine.add(v8Cover);

  // Vạch sọc bạc trên nắp V8
  const stripeMat = b.physMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, metalness: 0.92, roughness: 0.16, clearcoat: 0.5 });
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.018, 0.02, 0.32)), stripeMat);
    fin.position.set(i * 0.042, 0.29, -0.02);
    engine.add(fin);
  }

  // Hai ống cổ hút gió (Intake ducts)
  const ductGeo = b.geo(new THREE.CylinderGeometry(0.052, 0.052, 0.44, 16));
  [-0.22, 0.22].forEach((x) => {
    const duct = new THREE.Mesh(
      ductGeo,
      b.stdMat({ color: 0x1e293b, metalness: 0.45, roughness: 0.5 })
    );
    duct.rotation.x = Math.PI / 2;
    duct.position.set(x, 0.21, -0.02);
    engine.add(duct);
  });

  // 2 Dãy 4 xi-lanh chữ V nghiêng ±40°
  const bankAngle = 0.68;
  const pistonUnits: Array<{
    piston: THREE.Mesh;
    chamber: THREE.Mesh;
    spark: THREE.Mesh;
    phase: number;
    bankDir: number;
    baseZ: number;
  }> = [];

  const cylGeo = b.geo(new THREE.CylinderGeometry(0.058, 0.058, 0.24, 18, 1, true));
  const pistonGeo = b.geo(new THREE.CylinderGeometry(0.048, 0.048, 0.068, 18));
  const chamberGeo = b.geo(new THREE.SphereGeometry(0.042, 12, 12));
  const sparkGeo = b.geo(new THREE.CylinderGeometry(0.013, 0.016, 0.085, 10));

  const zOffsets = [-0.21, -0.07, 0.07, 0.21];
  const phases = [0, Math.PI * 0.5, Math.PI * 1.5, Math.PI];

  [-1, 1].forEach((side, sIdx) => {
    const bankGroup = new THREE.Group();
    bankGroup.position.set(side * 0.16, 0.04, 0);
    bankGroup.rotation.z = -side * bankAngle;
    engine.add(bankGroup);

    zOffsets.forEach((z, idx) => {
      const cyl = new THREE.Mesh(
        cylGeo,
        b.stdMat({
          color: 0x93c5fd,
          transparent: true,
          opacity: 0.34,
          metalness: 0.3,
          roughness: 0.15,
          side: THREE.DoubleSide,
        })
      );
      cyl.position.set(0, 0.04, z);
      bankGroup.add(cyl);
      b.register('cylinder', cyl);

      const piston = new THREE.Mesh(
        pistonGeo,
        b.stdMat({ color: 0x38bdf8, metalness: 0.78, roughness: 0.22 })
      );
      piston.position.set(0, 0.02, z);
      bankGroup.add(piston);
      b.register('piston', piston);

      const chamber = new THREE.Mesh(
        chamberGeo,
        b.stdMat({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 0.2,
          transparent: true,
          opacity: 0.55,
        })
      );
      chamber.position.set(0, 0.12, z);
      bankGroup.add(chamber);
      b.register('combustion', chamber);
      b.markDynamicEmissive(chamber);

      const spark = new THREE.Mesh(
        sparkGeo,
        b.stdMat({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.2, roughness: 0.2 })
      );
      spark.position.set(0, 0.2, z);
      bankGroup.add(spark);
      b.register('sparkPlug', spark);
      b.markDynamicEmissive(spark);

      pistonUnits.push({
        piston,
        chamber,
        spark,
        phase: phases[idx] + sIdx * (Math.PI * 0.25),
        bankDir: side,
        baseZ: z,
      });
    });
  });

  // Trục khuỷu & hệ thống puly dây curoa mặt trước (giống hệt ảnh động cơ V8)
  const crankGroup = new THREE.Group();
  crankGroup.position.set(0, -0.14, 0);
  engine.add(crankGroup);

  const mainShaft = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.032, 0.032, 0.66, 18)),
    b.stdMat({ color: 0xf59e0b, metalness: 0.85, roughness: 0.22 })
  );
  mainShaft.rotation.x = Math.PI / 2;
  crankGroup.add(mainShaft);
  b.register('crankshaft', mainShaft);

  // Các puly phía trước mặt máy (+Z = 0.33)
  const pulleys: THREE.Mesh[] = [];
  const pulleySpecs: Array<[number, number, number]> = [
    [0, -0.14, 0.088], // puly trục khuỷu chính
    [0.05, 0.04, 0.064], // bơm nước
    [-0.17, -0.11, 0.055], // lốc điều hòa
    [0.19, -0.12, 0.058], // máy phát (alternator)
    [-0.12, 0.03, 0.044], // puly tăng đai
  ];

  pulleySpecs.forEach(([x, y, r]) => {
    const p = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(r, r, 0.042, 22)),
      b.stdMat({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 })
    );
    p.rotation.x = Math.PI / 2;
    p.position.set(x, y, 0.33);
    // Tạo vạch màu trên puly để nhìn thấy rõ đang quay!
    const notch = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(r * 1.4, 0.015, 0.046)),
      b.stdMat({ color: 0x0ea5e9, metalness: 0.5, roughness: 0.3 })
    );
    p.add(notch);
    engine.add(p);
    pulleys.push(p);
    b.register('crankshaft', p);
  });

  // Dây curoa bao quanh các puly
  const beltShape = new THREE.Shape();
  beltShape.moveTo(-0.18, -0.15);
  beltShape.lineTo(0.21, -0.16);
  beltShape.lineTo(0.08, 0.08);
  beltShape.lineTo(-0.14, 0.06);
  beltShape.closePath();
  const beltPoints = beltShape.getPoints(24);
  for (let i = 0; i < beltPoints.length; i++) {
    const a = beltPoints[i];
    const next = beltPoints[(i + 1) % beltPoints.length];
    const segLen = a.distanceTo(next);
    if (segLen < 0.005) continue;
    const seg = new THREE.Mesh(
      b.geo(new THREE.BoxGeometry(segLen, 0.014, 0.032)),
      b.stdMat({ color: 0x0f172a, roughness: 0.9, metalness: 0.1 })
    );
    seg.position.set((a.x + next.x) * 0.5, (a.y + next.y) * 0.5, 0.33);
    seg.rotation.z = Math.atan2(next.y - a.y, next.x - a.x);
    engine.add(seg);
  }

  return {
    root: b.root,
    update: (t, highlight) => {
      const omega = t * 5.2;
      crankGroup.rotation.z = omega;
      pulleys.forEach((p, i) => {
        p.rotation.y = omega * (i === 0 ? 1 : 1.5);
      });

      pistonUnits.forEach((u) => {
        const s = Math.sin(omega + u.phase);
        u.piston.position.y = 0.02 + s * 0.048;

        // Tia lửa & cháy nổ khi pít-tông lên điểm chết trên (s > 0.85)
        const firing = s > 0.82;
        const cMat = u.chamber.material as THREE.MeshStandardMaterial;
        const sMat = u.spark.material as THREE.MeshStandardMaterial;
        cMat.emissiveIntensity = firing ? 2.2 : highlight === 'combustion' ? 1.1 : 0.12;
        cMat.opacity = firing ? 0.9 : highlight === 'combustion' ? 0.65 : 0.2;
        sMat.emissiveIntensity = firing ? 2.4 : highlight === 'sparkPlug' ? 1.4 : 0.15;
      });

      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 2. HỆ THỐNG TRUYỀN LỰC & KHUNG GẦM CẮT BỔ (Unit 4 · p031_0)
 * 4 bánh xe quay, động cơ 4 xi-lanh cắt bổ có pít-tông chuyển động -> trục khuỷu ->
 * ly hợp -> hộp số -> trục các-đăng quay -> vi sai cầu sau -> 2 bán trục & phanh đĩa/tang trống.
 */
export function createDrivetrainModel(): ARModelRig {
  const b = new ModelBuilder();
  const root = new THREE.Group();
  b.root.add(root);
  b.addHologramBase(0.56, -0.2);

  // Khung gầm dọc (Chassis rails)
  const railMat = b.stdMat({ color: 0x334155, metalness: 0.78, roughness: 0.35 });
  [-0.22, 0.22].forEach((z) => {
    const rail = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.92, 0.025, 0.026)), railMat);
    rail.position.set(0, -0.08, z);
    root.add(rail);
  });

  // 4 Bánh xe (Trục trước X = +0.36, Trục sau X = -0.36)
  const wheels: THREE.Group[] = [];
  const wheelCoords: Array<[number, number, boolean]> = [
    [0.35, 0.29, true],
    [0.35, -0.29, true],
    [-0.35, 0.29, false],
    [-0.35, -0.29, false],
  ];
  wheelCoords.forEach(([x, z, isFront]) => {
    const w = createWheelAssembly(b, 0.115, 0.068);
    w.rotation.y = Math.PI / 2;
    w.position.set(x, -0.07, z);
    root.add(w);
    wheels.push(w);

    // Đĩa phanh trước (Disc Brake) hoặc tang trống sau (Drum Brake)
    const brake = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(isFront ? 0.072 : 0.062, isFront ? 0.072 : 0.062, 0.022, 18)),
      b.stdMat({
        color: isFront ? 0xef4444 : 0xf97316,
        metalness: 0.75,
        roughness: 0.3,
      })
    );
    brake.rotation.x = Math.PI / 2;
    brake.position.set(x, -0.07, z > 0 ? z - 0.05 : z + 0.05);
    root.add(brake);
    b.register('brakes', brake);
  });

  // Cụm Động cơ đặt trước (X = +0.26..+0.44)
  const engineGlass = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.28, 0.2, 0.17)),
    b.stdMat({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.32,
      metalness: 0.35,
      roughness: 0.2,
    })
  );
  engineGlass.position.set(0.32, 0.04, 0);
  root.add(engineGlass);
  b.register('engine', engineGlass);

  // 4 Pít-tông trong động cơ
  const pistons: THREE.Mesh[] = [];
  const pGeo = b.geo(new THREE.CylinderGeometry(0.025, 0.025, 0.048, 14));
  const pPhases = [0, Math.PI, Math.PI, 0];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(
      pGeo,
      b.stdMat({ color: 0x38bdf8, metalness: 0.78, roughness: 0.22 })
    );
    p.position.set(0.22 + i * 0.066, 0.07, 0);
    root.add(p);
    pistons.push(p);
    b.register(['piston', 'engine'], p);
  }

  // Trục khuỷu quay dọc thân máy
  const crankshaft = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 14)),
    b.stdMat({ color: 0xf59e0b, metalness: 0.85, roughness: 0.22 })
  );
  crankshaft.rotation.z = Math.PI / 2;
  crankshaft.position.set(0.32, -0.03, 0);
  root.add(crankshaft);
  b.register(['crankshaft', 'engine'], crankshaft);

  // Cụm Ly hợp / Bánh đà (Clutch) ở X = +0.15
  const clutch = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.082, 0.082, 0.036, 22)),
    b.stdMat({ color: 0xf97316, metalness: 0.65, roughness: 0.32 })
  );
  clutch.rotation.z = Math.PI / 2;
  clutch.position.set(0.15, -0.03, 0);
  root.add(clutch);
  b.register('clutch', clutch);

  // Hộp số (Gearbox) ở X = +0.04 + cần số
  const gearbox = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.055, 0.075, 0.17, 14)),
    b.stdMat({ color: 0x64748b, metalness: 0.8, roughness: 0.3 })
  );
  gearbox.rotation.z = Math.PI / 2;
  gearbox.position.set(0.04, -0.03, 0);
  root.add(gearbox);
  b.register('gearbox', gearbox);

  const gearstick = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 10)),
    b.stdMat({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
  );
  gearstick.position.set(0.02, 0.08, 0);
  gearstick.rotation.z = 0.18;
  root.add(gearstick);
  b.register('gearbox', gearstick);

  // Trục các-đăng quay (Propeller shaft) chạy từ hộp số đến cầu sau
  const propShaft = new THREE.Group();
  propShaft.position.set(-0.19, -0.05, 0);
  const propTube = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.017, 0.017, 0.34, 14)),
    b.stdMat({ color: 0x22d3ee, metalness: 0.82, roughness: 0.2 })
  );
  propTube.rotation.z = Math.PI / 2;
  propShaft.add(propTube);
  const propStripe = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.32, 0.008, 0.04)),
    b.stdMat({ color: 0x0f172a })
  );
  propShaft.add(propStripe);
  root.add(propShaft);
  b.register('propellerShaft', propTube);

  // Bộ vi sai cầu sau (Differential) + 2 Bán trục (Half shafts)
  const diff = new THREE.Mesh(
    b.geo(new THREE.SphereGeometry(0.068, 18, 16)),
    b.stdMat({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 })
  );
  diff.position.set(-0.35, -0.07, 0);
  root.add(diff);

  const rearAxle = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 14)),
    b.stdMat({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.2 })
  );
  rearAxle.rotation.x = Math.PI / 2;
  rearAxle.position.set(-0.35, -0.07, 0);
  root.add(rearAxle);
  b.register('differential', diff, rearAxle);

  // Vô-lăng & trục lái (gợi hình đúng sơ đồ trang 29)
  const steerCol = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 10)),
    b.stdMat({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
  );
  steerCol.position.set(0.18, 0.12, -0.14);
  steerCol.rotation.z = 0.75;
  root.add(steerCol);

  const steerWheel = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.065, 0.012, 10, 22)),
    b.stdMat({ color: 0x1e293b, roughness: 0.6 })
  );
  steerWheel.position.set(0.09, 0.2, -0.14);
  steerWheel.rotation.y = Math.PI / 2;
  steerWheel.rotation.x = -0.35;
  root.add(steerWheel);

  return {
    root: b.root,
    update: (t, highlight) => {
      const spin = t * 5.0;
      crankshaft.rotation.x = spin;
      clutch.rotation.x = spin;
      propShaft.rotation.x = spin * 0.75;
      wheels.forEach((w) => {
        w.rotation.z = -spin * 0.35;
      });
      pistons.forEach((p, idx) => {
        p.position.y = 0.065 + Math.sin(spin + pPhases[idx]) * 0.036;
      });
      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 3. BA KIỂU BỐ TRÍ XI-LANH ĐỘNG CƠ (Unit 4 · p033_0)
 * Tự động chuyển đổi / nổi bật đúng kiểu động cơ theo từ vựng:
 * In-line (4 xi-lanh thẳng hàng) | V-engine (chữ V) | Horizontally opposed (Boxer đối đỉnh).
 */
export function createEngineLayoutsModel(): ARModelRig {
  const b = new ModelBuilder();
  b.addHologramBase(0.5, -0.26);

  const layouts: Record<string, THREE.Group> = {
    inline: new THREE.Group(),
    vEngine: new THREE.Group(),
    boxer: new THREE.Group(),
  };

  Object.values(layouts).forEach((g) => b.root.add(g));

  const pistonGeo = b.geo(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 20));
  const sleeveGeo = b.geo(new THREE.CylinderGeometry(0.076, 0.076, 0.26, 20, 1, true));
  const rodGeo = b.geo(new THREE.BoxGeometry(0.022, 0.19, 0.022));
  const shaftGeo = b.geo(new THREE.CylinderGeometry(0.026, 0.026, 0.68, 16));

  const animItems: Array<{
    piston: THREE.Mesh;
    rod: THREE.Mesh;
    crank: THREE.Object3D;
    phase: number;
    basePos: THREE.Vector3;
    axis: THREE.Vector3;
  }> = [];

  const buildLayout = (
    key: 'inline' | 'vEngine' | 'boxer',
    configs: Array<{ z: number; angleZ: number; phase: number }>
  ) => {
    const group = layouts[key];
    const shaft = new THREE.Mesh(
      shaftGeo,
      b.stdMat({ color: 0xf59e0b, metalness: 0.86, roughness: 0.2 })
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, -0.1, 0);
    group.add(shaft);
    b.register(key, shaft);

    configs.forEach(({ z, angleZ, phase }) => {
      const bank = new THREE.Group();
      bank.position.set(0, -0.1, z);
      bank.rotation.z = angleZ;
      group.add(bank);

      const sleeve = new THREE.Mesh(
        sleeveGeo,
        b.stdMat({
          color: 0x93c5fd,
          transparent: true,
          opacity: 0.34,
          metalness: 0.3,
          roughness: 0.15,
          side: THREE.DoubleSide,
        })
      );
      sleeve.position.y = 0.25;
      bank.add(sleeve);

      const piston = new THREE.Mesh(
        pistonGeo,
        b.stdMat({ color: 0x38bdf8, metalness: 0.78, roughness: 0.22 })
      );
      piston.position.y = 0.25;
      bank.add(piston);
      b.register(key, piston);

      const rod = new THREE.Mesh(
        rodGeo,
        b.stdMat({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.24 })
      );
      rod.position.y = 0.13;
      bank.add(rod);

      animItems.push({
        piston,
        rod,
        crank: shaft,
        phase,
        basePos: new THREE.Vector3(0, 0.25, 0),
        axis: new THREE.Vector3(0, 1, 0),
      });
    });
  };

  // In-line 4 xi-lanh
  buildLayout('inline', [
    { z: -0.24, angleZ: 0, phase: 0 },
    { z: -0.08, angleZ: 0, phase: Math.PI },
    { z: 0.08, angleZ: 0, phase: Math.PI },
    { z: 0.24, angleZ: 0, phase: 0 },
  ]);

  // V-engine (6 xi-lanh nghiêng ±45°)
  buildLayout('vEngine', [
    { z: -0.18, angleZ: -0.72, phase: 0 },
    { z: -0.14, angleZ: 0.72, phase: Math.PI * 0.5 },
    { z: 0.0, angleZ: -0.72, phase: Math.PI },
    { z: 0.04, angleZ: 0.72, phase: Math.PI * 1.5 },
    { z: 0.18, angleZ: -0.72, phase: Math.PI * 0.3 },
    { z: 0.22, angleZ: 0.72, phase: Math.PI * 1.3 },
  ]);

  // Boxer (4 xi-lanh đối đỉnh nằm ngang ±90°)
  buildLayout('boxer', [
    { z: -0.16, angleZ: -Math.PI / 2, phase: 0 },
    { z: -0.12, angleZ: Math.PI / 2, phase: 0 },
    { z: 0.12, angleZ: -Math.PI / 2, phase: Math.PI },
    { z: 0.16, angleZ: Math.PI / 2, phase: Math.PI },
  ]);

  return {
    root: b.root,
    update: (t, highlight) => {
      const activeKey =
        highlight === 'vEngine' || highlight === 'boxer' || highlight === 'inline'
          ? highlight
          : 'inline';

      // Chỉ hiển thị kiểu động cơ đang học để người học quan sát cực rõ cấu trúc 3D
      (Object.keys(layouts) as Array<keyof typeof layouts>).forEach((k) => {
        layouts[k].visible = k === activeKey;
      });

      const omega = t * 4.8;
      animItems.forEach((item) => {
        const stroke = Math.sin(omega + item.phase) * 0.062;
        item.piston.position.y = 0.25 + stroke;
        item.rod.position.y = 0.13 + stroke * 0.55;
        item.crank.rotation.z = omega;
      });

      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 4. XI-LANH PHUN XĂNG TRỰC TIẾP GDI — MÔ PHỎNG 4 KỲ (Unit 4 · p037_0)
 * Cận cảnh 1 xi-lanh cắt bổ: pít-tông có xéc-măng, 4 xu-páp nạp/xả đóng mở đúng nhịp,
 * kim phun nhiên liệu bên hông phun tia sương xanh, bugi đánh lửa + ngọn lửa cháy nổ!
 */
export function createGDICylinderModel(): ARModelRig {
  const b = new ModelBuilder();
  const root = new THREE.Group();
  b.root.add(root);
  b.addHologramBase(0.42, -0.34);

  // Thành xi-lanh cắt mở mặt trước (210 độ) để nhìn rõ bên trong
  const sleeve = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.185, 0.185, 0.44, 28, 1, true, Math.PI * 0.4, Math.PI * 1.2)),
    b.stdMat({
      color: 0x64748b,
      metalness: 0.82,
      roughness: 0.28,
      side: THREE.DoubleSide,
    })
  );
  sleeve.position.y = -0.02;
  root.add(sleeve);

  // Pít-tông + 3 vòng xéc-măng + thanh truyền
  const pistonGroup = new THREE.Group();
  root.add(pistonGroup);

  const pistonBody = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.16, 0.16, 0.15, 26)),
    b.stdMat({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 })
  );
  pistonGroup.add(pistonBody);
  b.register('piston', pistonBody);

  // 3 vòng xéc-măng (piston rings)
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      b.geo(new THREE.TorusGeometry(0.162, 0.007, 8, 28)),
      b.stdMat({ color: 0x38bdf8, metalness: 0.9, roughness: 0.2 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.048 - i * 0.022;
    pistonGroup.add(ring);
    b.register('piston', ring);
  }

  const conRod = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.044, 0.28, 0.036)),
    b.stdMat({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 })
  );
  conRod.position.y = -0.2;
  pistonGroup.add(conRod);
  b.register('piston', conRod);

  // Bugi đánh lửa đặt chính giữa đỉnh buồng cháy
  const sparkInsulator = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.026, 0.032, 0.17, 16)),
    b.stdMat({ color: 0xf8fafc, roughness: 0.22, metalness: 0.15 })
  );
  sparkInsulator.position.set(0, 0.31, 0);
  root.add(sparkInsulator);
  b.register('sparkPlug', sparkInsulator);

  const sparkArc = new THREE.Mesh(
    b.geo(new THREE.SphereGeometry(0.032, 14, 14)),
    b.stdMat({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.2 })
  );
  sparkArc.position.set(0, 0.21, 0);
  root.add(sparkArc);
  b.register('sparkPlug', sparkArc);
  b.markDynamicEmissive(sparkArc);

  // 4 Xu-páp (2 xu-páp nạp bên trái, 2 xu-páp xả bên phải)
  const makeValve = (x: number, z: number, tilt: number, color: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.25, z);
    g.rotation.z = tilt;

    const stem = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.012, 0.012, 0.17, 10)),
      b.stdMat({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 })
    );
    stem.position.y = 0.06;
    g.add(stem);

    const disc = new THREE.Mesh(
      b.geo(new THREE.CylinderGeometry(0.045, 0.052, 0.016, 16)),
      b.stdMat({ color, metalness: 0.72, roughness: 0.28 })
    );
    disc.position.y = -0.025;
    g.add(disc);
    root.add(g);
    b.register('valves', stem, disc);
    return g;
  };

  const intakeValves = [
    makeValve(-0.085, 0.045, 0.28, 0x38bdf8),
    makeValve(-0.085, -0.045, 0.28, 0x38bdf8),
  ];
  const exhaustValves = [
    makeValve(0.085, 0.045, -0.28, 0xf97316),
    makeValve(0.085, -0.045, -0.28, 0xf97316),
  ];

  // Kim phun xăng trực tiếp GDI đặt nghiêng bên trái thành xi-lanh
  const injector = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.02, 0.024, 0.18, 14)),
    b.stdMat({ color: 0x0ea5e9, metalness: 0.72, roughness: 0.25 })
  );
  injector.position.set(-0.23, 0.14, 0.04);
  injector.rotation.z = -1.15;
  root.add(injector);
  b.register('injector', injector);

  // Chùm hạt sương xăng phun từ kim phun GDI
  const sprayDrops: THREE.Mesh[] = [];
  const dropGeo = b.geo(new THREE.SphereGeometry(0.014, 8, 8));
  const dropMat = b.stdMat({
    color: 0x38bdf8,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 8; i++) {
    const drop = new THREE.Mesh(dropGeo, dropMat);
    root.add(drop);
    sprayDrops.push(drop);
  }

  // Quả cầu lửa buồng cháy khi nổ (Power stroke)
  const flame = new THREE.Mesh(
    b.geo(new THREE.SphereGeometry(0.115, 16, 14)),
    b.stdMat({
      color: 0xf97316,
      emissive: 0xfb923c,
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.0,
    })
  );
  flame.position.set(0, 0.14, 0);
  root.add(flame);
  b.markDynamicEmissive(flame);

  return {
    root: b.root,
    update: (t, highlight) => {
      // Chu trình 4 kỳ chuẩn (chu kỳ 4 giây -> 1s mỗi kỳ: 0-1 Nạp, 1-2 Nén, 2-3 Nổ, 3-4 Xả)
      const cycle = (t * 0.95) % 4;
      const strokePos =
        cycle < 1
          ? 0.08 - cycle * 0.18 // Nạp: đi xuống
          : cycle < 2
            ? -0.1 + (cycle - 1) * 0.18 // Nén: đi lên
            : cycle < 3
              ? 0.08 - (cycle - 2) * 0.18 // Nổ: đẩy mạnh xuống
              : -0.1 + (cycle - 3) * 0.18; // Xả: đẩy khí lên

      pistonGroup.position.y = strokePos;

      // Xu-páp nạp mở ở kỳ 0..1; xu-páp xả mở ở kỳ 3..4
      const intakeOpen = cycle < 1 ? Math.sin(cycle * Math.PI) * 0.048 : 0;
      const exhaustOpen = cycle >= 3 ? Math.sin((cycle - 3) * Math.PI) * 0.048 : 0;
      intakeValves.forEach((v) => {
        v.position.y = 0.25 - intakeOpen;
      });
      exhaustValves.forEach((v) => {
        v.position.y = 0.25 - exhaustOpen;
      });

      // Tia phun sương nhiên liệu ở kỳ nạp & đầu kỳ nén
      const spraying = cycle < 1.35 || highlight === 'injector';
      sprayDrops.forEach((d, i) => {
        d.visible = spraying;
        if (!spraying) return;
        const p = (t * 2.8 + i * 0.125) % 1;
        d.position.set(
          -0.14 + p * 0.22,
          0.12 - p * 0.08 + Math.sin(i * 1.9) * 0.025,
          0.02 + Math.cos(i * 2.3) * 0.045
        );
        d.scale.setScalar(0.5 + p * 0.9);
      });

      // Tia lửa bugi ở cuối kỳ nén / đầu kỳ nổ (1.92..2.22)
      const sparking = cycle >= 1.9 && cycle <= 2.25;
      const sMat = sparkArc.material as THREE.MeshStandardMaterial;
      sMat.emissiveIntensity = sparking ? 3.5 : highlight === 'sparkPlug' ? 1.6 : 0.15;
      sparkArc.scale.setScalar(sparking ? 1.45 : 0.85);

      // Ngọn lửa cháy lan trong kỳ nổ (2.0..2.85)
      const fMat = flame.material as THREE.MeshStandardMaterial;
      if (cycle >= 2.0 && cycle <= 2.85) {
        const k = (cycle - 2.0) / 0.85;
        fMat.opacity = Math.sin(k * Math.PI) * 0.72;
        flame.scale.set(1 + k * 0.35, 0.7 + k * 0.5, 1 + k * 0.35);
      } else {
        fMat.opacity = 0;
      }

      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}

/**
 * 5. KHOANG ĐỘNG CƠ & 7 ĐIỂM KIỂM TRA BẢO DƯỠNG (Partner Files · p070_0 & p072_0)
 * Hỗ trợ 2 bố cục thực tế: Layout A (động cơ dọc) và Layout B (động cơ ngang).
 */
export function createEngineBayModel(variant: 'A' | 'B'): ARModelRig {
  const b = new ModelBuilder();
  const bay = new THREE.Group();
  b.root.add(bay);
  b.addHologramBase(0.54, -0.22);

  // Sàn & vách khoang động cơ
  const floor = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.84, 0.04, 0.62)),
    b.stdMat({ color: 0x1e293b, metalness: 0.65, roughness: 0.45 })
  );
  floor.position.set(0, -0.14, 0);
  bay.add(floor);

  const firewall = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.84, 0.24, 0.04)),
    b.stdMat({ color: 0x334155, metalness: 0.6, roughness: 0.5 })
  );
  firewall.position.set(0, -0.02, -0.29);
  bay.add(firewall);

  // Cụm động cơ trung tâm (Layout A: đặt dọc giữa; Layout B: đặt ngang lệch trái)
  const engineBlock = new THREE.Mesh(
    b.geo(
      variant === 'A'
        ? new THREE.BoxGeometry(0.28, 0.22, 0.36)
        : new THREE.BoxGeometry(0.38, 0.2, 0.24)
    ),
    b.stdMat({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 })
  );
  engineBlock.position.set(variant === 'A' ? 0 : -0.14, 0.0, variant === 'A' ? 0 : 0.02);
  bay.add(engineBlock);

  // Két nước & Quạt làm mát quay ở mặt trước (+Z = 0.27)
  const radiator = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.56, 0.16, 0.04)),
    b.stdMat({ color: 0x475569, metalness: 0.78, roughness: 0.35 })
  );
  radiator.position.set(0, -0.03, 0.27);
  bay.add(radiator);

  const fanGroup = new THREE.Group();
  fanGroup.position.set(0, -0.03, 0.23);
  const bladeGeo = b.geo(new THREE.BoxGeometry(0.026, 0.13, 0.008));
  const bladeMat = b.stdMat({ color: 0x38bdf8, metalness: 0.5, roughness: 0.3 });
  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.z = (i * Math.PI) / 3;
    fanGroup.add(blade);
  }
  bay.add(fanGroup);

  // 1. Nắp đổ dầu động cơ (engine oil filler cap)
  const oilCap = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.038, 0.042, 0.04, 16)),
    b.stdMat({ color: 0x2563eb, metalness: 0.4, roughness: 0.35 })
  );
  oilCap.position.set(variant === 'A' ? 0.02 : -0.1, 0.125, variant === 'A' ? -0.02 : 0.02);
  bay.add(oilCap);
  b.register('oilCap', oilCap);

  // 2. Que thăm dầu (engine oil dipstick — tay cầm vàng nhấp nhô khi chọn!)
  const dipstickGroup = new THREE.Group();
  dipstickGroup.position.set(variant === 'A' ? -0.13 : -0.32, 0.06, 0.12);
  const dipRod = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 8)),
    b.stdMat({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
  );
  dipstickGroup.add(dipRod);
  const dipLoop = new THREE.Mesh(
    b.geo(new THREE.TorusGeometry(0.022, 0.007, 8, 16)),
    b.stdMat({ color: 0xfacc15, roughness: 0.35 })
  );
  dipLoop.position.y = 0.085;
  dipstickGroup.add(dipLoop);
  bay.add(dipstickGroup);
  b.register('dipstick', dipRod, dipLoop);

  // 3. Bình ắc quy 12V (battery) + 2 cọc cực đỏ/đen
  const batteryPos: [number, number, number] =
    variant === 'A' ? [0.29, -0.01, -0.16] : [0.16, -0.01, 0.06];
  const battery = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.17, 0.15, 0.14)),
    b.stdMat({ color: 0x1d4ed8, metalness: 0.3, roughness: 0.45 })
  );
  battery.position.set(...batteryPos);
  bay.add(battery);
  const posTerm = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10)),
    b.stdMat({ color: 0xef4444, metalness: 0.5, roughness: 0.3 })
  );
  posTerm.position.set(batteryPos[0] - 0.045, batteryPos[1] + 0.085, batteryPos[2]);
  bay.add(posTerm);
  const negTerm = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10)),
    b.stdMat({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
  );
  negTerm.position.set(batteryPos[0] + 0.045, batteryPos[1] + 0.085, batteryPos[2]);
  bay.add(negTerm);
  b.register('battery', battery, posTerm, negTerm);

  // 4. Bình dầu phanh (brake fluid reservoir)
  const brakePos: [number, number, number] =
    variant === 'A' ? [-0.26, 0.02, -0.17] : [-0.14, 0.03, -0.19];
  const brakeRes = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.09, 0.1, 0.08)),
    b.stdMat({ color: 0xfef08a, transparent: true, opacity: 0.85, roughness: 0.25 })
  );
  brakeRes.position.set(...brakePos);
  bay.add(brakeRes);
  b.register('brakeFluid', brakeRes);

  // 5. Bình giãn nở nước làm mát (radiator expansion tank)
  const coolantPos: [number, number, number] =
    variant === 'A' ? [-0.3, 0.0, 0.06] : [0.3, 0.0, 0.02];
  const coolantTank = new THREE.Mesh(
    b.geo(new THREE.SphereGeometry(0.078, 16, 14)),
    b.stdMat({ color: 0x22d3ee, transparent: true, opacity: 0.78, roughness: 0.2 })
  );
  coolantTank.position.set(...coolantPos);
  bay.add(coolantTank);
  b.register('coolantTank', coolantTank);

  // 6. Bình dầu trợ lực lái (power steering reservoir)
  const psPos: [number, number, number] =
    variant === 'A' ? [0.16, 0.02, 0.12] : [-0.02, 0.03, -0.18];
  const psRes = new THREE.Mesh(
    b.geo(new THREE.CylinderGeometry(0.042, 0.042, 0.11, 16)),
    b.stdMat({ color: 0x3b82f6, metalness: 0.35, roughness: 0.35 })
  );
  psRes.position.set(...psPos);
  bay.add(psRes);
  b.register('powerSteering', psRes);

  // 7. Bình nước rửa kính (windscreen washer container)
  const washerPos: [number, number, number] =
    variant === 'A' ? [0.3, 0.0, 0.08] : [0.36, 0.0, 0.14];
  const washerTank = new THREE.Mesh(
    b.geo(new THREE.BoxGeometry(0.11, 0.13, 0.12)),
    b.stdMat({ color: 0x0ea5e9, transparent: true, opacity: 0.85, roughness: 0.25 })
  );
  washerTank.position.set(...washerPos);
  bay.add(washerTank);
  b.register('washerTank', washerTank);

  return {
    root: b.root,
    update: (t, highlight) => {
      fanGroup.rotation.z = t * 8.5;
      // Rút nhấp nhô que thăm dầu khi đang chọn từ "engine oil dipstick"
      dipstickGroup.position.y =
        highlight === 'dipstick' ? 0.11 + Math.sin(t * 4.5) * 0.04 : 0.06;
      b.applyHighlight(t, highlight);
    },
    dispose: () => b.dispose(),
  };
}
