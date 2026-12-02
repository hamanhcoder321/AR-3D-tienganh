import * as THREE from 'three';
import type { EnginePartHighlight } from '@/data/arVocabulary';

export interface ProceduralEngineRig {
  root: THREE.Group;
  update: (elapsedTime: number, highlight: EnginePartHighlight) => void;
  dispose: () => void;
}

interface HighlightableGroup {
  part: EnginePartHighlight;
  meshes: THREE.Mesh[];
  baseColors: Map<THREE.Mesh, { color: number; emissive: number; emissiveIntensity: number }>;
}

/**
 * Dựng mô hình 3D động cơ đốt trong 4 xi-lanh thẳng hàng (Inline-4 Cutaway) bằng Three.js.
 * Dùng làm fallback tức thì nếu chưa có file /models/engine.glb hoặc khi tải .glb gặp lỗi 404,
 * đồng thời hỗ trợ chuyển động pít-tông theo thứ tự nổ 1-3-4-2 và tô sáng từng bộ phận theo từ vựng.
 */
export function createFallbackEngine(): ProceduralEngineRig {
  const root = new THREE.Group();
  root.name = 'AutoAR_Engine_Root';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const makeMat = (params: THREE.MeshStandardMaterialParameters) =>
    trackMat(new THREE.MeshStandardMaterial(params));

  const highlightGroups: HighlightableGroup[] = [];
  const registerHighlight = (part: EnginePartHighlight, meshes: THREE.Mesh[]) => {
    const baseColors = new Map<
      THREE.Mesh,
      { color: number; emissive: number; emissiveIntensity: number }
    >();
    meshes.forEach((mesh) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      baseColors.set(mesh, {
        color: mat.color.getHex(),
        emissive: mat.emissive.getHex(),
        emissiveIntensity: mat.emissiveIntensity,
      });
    });
    highlightGroups.push({ part, meshes, baseColors });
  };

  // 1. Đế đỡ & cácte dầu (Oil pan / Base)
  const oilPanGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.22, 0.62));
  const oilPanMat = makeMat({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.35,
  });
  const oilPan = new THREE.Mesh(oilPanGeo, oilPanMat);
  oilPan.position.set(0, -0.34, 0);
  oilPan.name = 'oil_pan';
  root.add(oilPan);

  // Thân máy cắt bổ (Engine Block frame - semi-open so pistons & crankshaft are visible)
  const blockMat = makeMat({
    color: 0x64748b,
    metalness: 0.8,
    roughness: 0.3,
  });
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.56, 0.08)), blockMat);
  backWall.position.set(0, 0.04, -0.25);
  root.add(backWall);

  const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.56, 0.54)), blockMat);
  leftWall.position.set(-0.66, 0.04, 0);
  root.add(leftWall);

  const rightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.56, 0.54)), blockMat);
  rightWall.position.set(0.66, 0.04, 0);
  root.add(rightWall);

  // Nắp quy lát (Cylinder Head top plate)
  const headPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.44, 0.12, 0.6)),
    makeMat({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.25,
    })
  );
  headPlate.position.set(0, 0.38, 0);
  root.add(headPlate);

  // 2. 4 Xi-lanh trong suốt (Cylinders)
  const cylinderMeshes: THREE.Mesh[] = [];
  const cylinderXs = [-0.45, -0.15, 0.15, 0.45];
  const cylGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.46, 24, 1, true));
  cylinderXs.forEach((x, idx) => {
    const cylMat = makeMat({
      color: 0x93c5fd,
      metalness: 0.25,
      roughness: 0.15,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
    });
    const cyl = new THREE.Mesh(cylGeo, cylMat);
    cyl.position.set(x, 0.12, 0);
    cyl.name = `cylinder_${idx}`;
    root.add(cyl);
    cylinderMeshes.push(cyl);
  });
  registerHighlight('cylinder', cylinderMeshes);

  // 3. Trục khuỷu quay (Crankshaft)
  const crankshaftGroup = new THREE.Group();
  crankshaftGroup.position.set(0, -0.18, 0);
  crankshaftGroup.name = 'crankshaft_group';
  root.add(crankshaftGroup);

  const crankMeshes: THREE.Mesh[] = [];
  const mainShaftMat = makeMat({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.2,
  });
  const mainShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 1.55, 20)),
    mainShaftMat
  );
  mainShaft.rotation.z = Math.PI / 2;
  crankshaftGroup.add(mainShaft);
  crankMeshes.push(mainShaft);

  // Má khuỷu (Counterweights) — góc pha 0, PI, PI, 0 cho động cơ I4 chuẩn
  const crankPhases = [0, Math.PI, Math.PI, 0];
  const crankRadius = 0.065;
  const webGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.15, 0.1));
  const pinGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.11, 16));

  cylinderXs.forEach((x, idx) => {
    const phase = crankPhases[idx];
    const webMat = makeMat({
      color: 0xf59e0b,
      metalness: 0.78,
      roughness: 0.28,
    });

    const webL = new THREE.Mesh(webGeo, webMat);
    webL.position.set(
      x - 0.06,
      Math.cos(phase) * 0.03,
      Math.sin(phase) * 0.03
    );
    crankshaftGroup.add(webL);
    crankMeshes.push(webL);

    const webR = new THREE.Mesh(webGeo, webMat);
    webR.position.set(
      x + 0.06,
      Math.cos(phase) * 0.03,
      Math.sin(phase) * 0.03
    );
    crankshaftGroup.add(webR);
    crankMeshes.push(webR);

    const pin = new THREE.Mesh(pinGeo, mainShaftMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(
      x,
      Math.cos(phase) * crankRadius,
      Math.sin(phase) * crankRadius
    );
    crankshaftGroup.add(pin);
    crankMeshes.push(pin);
  });
  registerHighlight('crankshaft', crankMeshes);

  // 4. 4 Pít-tông + Thanh truyền (Pistons & Connecting Rods)
  const pistonUnits: Array<{
    piston: THREE.Mesh;
    rod: THREE.Mesh;
    x: number;
    phase: number;
  }> = [];
  const pistonMeshes: THREE.Mesh[] = [];
  const pistonGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.13, 24));
  const rodGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.27, 0.028));

  cylinderXs.forEach((x, idx) => {
    const pistonMat = makeMat({
      color: 0x38bdf8,
      metalness: 0.72,
      roughness: 0.22,
    });
    const rodMat = makeMat({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.25,
    });

    const piston = new THREE.Mesh(pistonGeo, pistonMat);
    piston.position.set(x, 0.15, 0);
    piston.name = `piston_${idx}`;
    root.add(piston);

    const rod = new THREE.Mesh(rodGeo, rodMat);
    rod.position.set(x, 0.0, 0);
    rod.name = `conrod_${idx}`;
    root.add(rod);

    pistonUnits.push({ piston, rod, x, phase: crankPhases[idx] });
    pistonMeshes.push(piston, rod);
  });
  registerHighlight('piston', pistonMeshes);

  // 5. 4 Bugi đánh lửa (Spark Plugs + Glow tip)
  const sparkMeshes: THREE.Mesh[] = [];
  const sparkTips: THREE.Mesh[] = [];
  const insulatorGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.032, 0.16, 16));
  const tipGeo = trackGeo(new THREE.SphereGeometry(0.03, 14, 14));

  cylinderXs.forEach((x, idx) => {
    const insulator = new THREE.Mesh(
      insulatorGeo,
      makeMat({
        color: 0xf8fafc,
        metalness: 0.15,
        roughness: 0.25,
      })
    );
    insulator.position.set(x, 0.51, 0);
    insulator.name = `spark_plug_${idx}`;
    root.add(insulator);
    sparkMeshes.push(insulator);

    const tip = new THREE.Mesh(
      tipGeo,
      makeMat({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.4,
        metalness: 0.2,
        roughness: 0.2,
      })
    );
    tip.position.set(x, 0.34, 0);
    root.add(tip);
    sparkTips.push(tip);
    sparkMeshes.push(tip);
  });
  registerHighlight('sparkPlug', sparkMeshes);

  // 6. Bánh đà & Cụm Ly hợp (Flywheel & Clutch - phía sau bên phải)
  const clutchMeshes: THREE.Mesh[] = [];
  const flywheel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.055, 28)),
    makeMat({
      color: 0x475569,
      metalness: 0.85,
      roughness: 0.3,
    })
  );
  flywheel.rotation.z = Math.PI / 2;
  flywheel.position.set(0.76, -0.18, 0);
  flywheel.name = 'flywheel_clutch';
  root.add(flywheel);
  clutchMeshes.push(flywheel);

  const clutchPlate = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 24)),
    makeMat({
      color: 0xf97316,
      metalness: 0.5,
      roughness: 0.4,
    })
  );
  clutchPlate.rotation.z = Math.PI / 2;
  clutchPlate.position.set(0.82, -0.18, 0);
  root.add(clutchPlate);
  clutchMeshes.push(clutchPlate);
  registerHighlight('clutch', clutchMeshes);

  // 7. Hộp số (Gearbox / Transmission housing)
  const gearboxMeshes: THREE.Mesh[] = [];
  const gearbox = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.23, 0.42, 16)),
    makeMat({
      color: 0x64748b,
      metalness: 0.78,
      roughness: 0.35,
    })
  );
  gearbox.rotation.z = Math.PI / 2;
  gearbox.position.set(1.06, -0.18, 0);
  gearbox.name = 'gearbox_housing';
  root.add(gearbox);
  gearboxMeshes.push(gearbox);

  const outputShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 16)),
    makeMat({
      color: 0xe2e8f0,
      metalness: 0.9,
      roughness: 0.2,
    })
  );
  outputShaft.rotation.z = Math.PI / 2;
  outputShaft.position.set(1.34, -0.18, 0);
  root.add(outputShaft);
  gearboxMeshes.push(outputShaft);
  registerHighlight('gearbox', gearboxMeshes);

  // 8. Ống nạp (Intake manifold runners ở mặt sau trên)
  const intakeMat = makeMat({
    color: 0x334155,
    metalness: 0.6,
    roughness: 0.4,
  });
  const intakePlenum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 1.24, 16)),
    intakeMat
  );
  intakePlenum.rotation.z = Math.PI / 2;
  intakePlenum.position.set(0, 0.42, -0.34);
  root.add(intakePlenum);

  // Dịch tâm toàn khối về giữa để cân đối khi xoay nhẹ trên ảnh PDF
  root.position.set(-0.12, 0, 0);

  const update = (elapsedTime: number, highlight: EnginePartHighlight) => {
    const angle = elapsedTime * 4.2; // Tốc độ quay trục khuỷu
    crankshaftGroup.rotation.x = angle;
    flywheel.rotation.x = angle;
    clutchPlate.rotation.x = angle;

    // Cập nhật chuyển động lên xuống của 4 pít-tông & góc nghiêng thanh truyền
    pistonUnits.forEach((unit) => {
      const theta = angle + unit.phase;
      const pinY = -0.18 + Math.cos(theta) * crankRadius;
      const pinZ = Math.sin(theta) * crankRadius;
      const pistonY = 0.14 + Math.cos(theta) * crankRadius;

      unit.piston.position.y = pistonY;
      unit.rod.position.set(unit.x, (pistonY + pinY) * 0.5, pinZ * 0.5);
      unit.rod.rotation.x = Math.atan2(pinZ, pistonY - pinY);
    });

    // Nhịp đánh lửa mô phỏng trên bugi (thứ tự 1-3-4-2)
    const firingOrder = [0, 2, 3, 1];
    const activeCylinder = firingOrder[Math.floor(elapsedTime * 3.5) % 4];
    sparkTips.forEach((tip, idx) => {
      const mat = tip.material as THREE.MeshStandardMaterial;
      const isFiring = idx === activeCylinder;
      const baseGlow = highlight === 'sparkPlug' ? 1.5 : isFiring ? 1.8 : 0.15;
      mat.emissiveIntensity = baseGlow;
    });

    // Tô sáng (emissive pulse) bộ phận tương ứng với từ vựng đang xem
    const pulse = 0.55 + Math.sin(elapsedTime * 6) * 0.35;
    highlightGroups.forEach((group) => {
      const isSelected = highlight !== 'all' && group.part === highlight;
      group.meshes.forEach((mesh) => {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const base = group.baseColors.get(mesh);
        if (!base) return;
        if (isSelected) {
          mat.emissive.setHex(0x06b6d4);
          mat.emissiveIntensity = 0.6 + pulse * 0.6;
        } else {
          mat.emissive.setHex(base.emissive);
          if (!sparkTips.includes(mesh)) {
            mat.emissiveIntensity = base.emissiveIntensity;
          }
        }
      });
    });
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { root, update, dispose };
}
