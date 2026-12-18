import * as THREE from 'three';
import {
  buildUpgradedExteriorPartStage,
  getUpgradedPartCameraPreset,
  resolveUpgradedPartId,
} from '@/lib/models/exteriorPartsBuilder';
import { ModelBuilder, type ARModelRig } from '@/lib/models/modelUtils';
import { ProceduralTextureScope } from '@/lib/models/proceduralTextures';

interface PartStage {
  group: THREE.Group;
  anchor: THREE.Object3D;
  update: (t: number, dt: number) => void;
}

/**
 * Mô hình 3D PBR CẬN CẢNH TỪNG BỘ PHẬN NGOẠI THẤT (dành riêng cho 10 trang sổ tay IMG_3735–IMG_3744).
 * - Dựng cụm chi tiết lớn, bo cong mượt, vật liệu PBR (clearcoat sơn xe, kính phản xạ, chrome, cao su).
 * - Tạo lười (lazy build) theo đúng `highlightPart` của từ đang chọn trên trang (chỉ dựng bộ phận đang xem).
 * - Có chuyển động kỹ thuật đặc trưng từng bộ phận (cần gạt nước quét, cửa sổ trời trượt, nắp ca-pô/cốp mở,
 *   nắp bình xăng bật mở, gương gập, kính cửa lên xuống, lốp/ốp mâm xoay, đèn pha/xi-nhan sáng, sóng ăng-ten...).
 */
export function createExteriorPartShowcaseModel(): ARModelRig {
  const b = new ModelBuilder();
  const textures = new ProceduralTextureScope();
  const groundY = -0.22;
  b.addHologramBase(0.52, groundY);

  const stageRoot = new THREE.Group();
  b.root.add(stageRoot);

  // Bảng vật liệu PBR dùng chung (tận dụng IBL RoomEnvironment + ACESFilmicToneMapping)
  const paintBlueMat = b.physMat({
    color: 0x3b82f6,
    metalness: 0.56,
    roughness: 0.22,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.25,
  });
  const paintSilverMat = b.physMat({
    color: 0xc4d5e6,
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 0.94,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.25,
  });
  const darkTrimMat = b.stdMat({
    color: 0x1e293b,
    metalness: 0.28,
    roughness: 0.58,
    envMapIntensity: 0.85,
  });
  const matteBlackMat = b.stdMat({
    color: 0x111827,
    metalness: 0.12,
    roughness: 0.82,
    envMapIntensity: 0.65,
  });
  const rubberMat = b.stdMat({
    color: 0x18181b,
    metalness: 0.06,
    roughness: 0.9,
    envMapIntensity: 0.55,
  });
  const chromeMat = b.physMat({
    color: 0xf8fafc,
    metalness: 0.96,
    roughness: 0.12,
    clearcoat: 0.45,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
  const alloyMat = b.physMat({
    color: 0xdce5f0,
    metalness: 0.9,
    roughness: 0.18,
    clearcoat: 0.4,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.25,
  });
  const glassMat = b.physMat({
    color: 0x14263d,
    metalness: 0.18,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.96,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 1.45,
  });
  const clearLensMat = b.physMat({
    color: 0xf0f9ff,
    metalness: 0.1,
    roughness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 1.45,
  });

  const makeAnchor = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => {
    const node = new THREE.Object3D();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  };

  /** Tạo mái xe bo cong tái sử dụng cho roof / sunroof / aerial */
  const createCurvedRoofShell = (mat: THREE.Material): THREE.Mesh => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.34, -0.02);
    shape.quadraticCurveTo(0, 0.055, 0.34, -0.02);
    shape.lineTo(0.32, -0.05);
    shape.quadraticCurveTo(0, 0.022, -0.32, -0.05);
    shape.closePath();
    const geo = b.geo(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.44,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.012,
        bevelSegments: 3,
        curveSegments: 16,
      })
    );
    geo.translate(0, 0, -0.22);
    return new THREE.Mesh(geo, mat);
  };

  const buildStage = (partKey: string): PartStage => {
    // Target #4–#11 (16 bộ phận IMG_3737–IMG_3744) dùng builder PBR nâng cấp riêng,
    // tuyệt đối giữ nguyên Target #2 (roof, sunroof) và Target #3 (windscreen, wiper) bên dưới.
    const upgradedKey = resolveUpgradedPartId(partKey);
    if (upgradedKey) {
      const upgraded = buildUpgradedExteriorPartStage(upgradedKey, stageRoot, b, textures, {
        paintBlueMat,
        paintSilverMat,
        darkTrimMat,
        matteBlackMat,
        rubberMat,
        chromeMat,
        alloyMat,
        glassMat,
        clearLensMat,
      });
      if (upgraded) return upgraded;
    }

    const g = new THREE.Group();
    g.rotation.y = -0.35;
    stageRoot.add(g);

    switch (partKey) {
      /* ── 1. ROOF (IMG_3735 #1): Mái xe bo cong + giá nóc & cốp nóc khí động học ── */
      case 'roof': {
        const roof = createCurvedRoofShell(paintSilverMat);
        roof.position.y = -0.03;
        g.add(roof);

        // 2 thanh ray dọc & 2 thanh ngang roof rack
        [-0.175, 0.175].forEach((z) => {
          const rail = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.018, 0.02)), darkTrimMat);
          rail.position.set(0, 0.025, z);
          g.add(rail);
        });
        [-0.14, 0.14].forEach((x) => {
          const bar = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.028, 0.016, 0.39)), chromeMat);
          bar.position.set(x, 0.042, 0);
          g.add(bar);
        });

        // Hộp hành lý nóc xe bo khí động học (roof box)
        const boxShape = new THREE.Shape();
        boxShape.moveTo(-0.24, 0);
        boxShape.lineTo(0.24, 0);
        boxShape.quadraticCurveTo(0.26, 0.05, 0.17, 0.095);
        boxShape.quadraticCurveTo(0, 0.125, -0.2, 0.085);
        boxShape.quadraticCurveTo(-0.26, 0.045, -0.24, 0);
        const boxGeo = b.geo(
          new THREE.ExtrudeGeometry(boxShape, {
            depth: 0.24,
            bevelEnabled: true,
            bevelThickness: 0.018,
            bevelSize: 0.015,
            bevelSegments: 3,
          })
        );
        boxGeo.translate(0, 0, -0.12);
        const roofBox = new THREE.Mesh(
          boxGeo,
          b.physMat({ color: 0x1e293b, metalness: 0.35, roughness: 0.18, clearcoat: 0.95 })
        );
        roofBox.position.y = 0.05;
        g.add(roofBox);

        const anchor = makeAnchor(g, 0, 0.21, 0);
        return {
          group: g,
          anchor,
          update: (t) => {
            g.position.y = Math.sin(t * 2.0) * 0.01;
          },
        };
      }

      /* ── 2. SUNROOF (IMG_3735 #2): Cửa sổ trời toàn cảnh trượt mở mượt ── */
      case 'sunroof': {
        const roof = createCurvedRoofShell(paintSilverMat);
        roof.position.y = -0.02;
        g.add(roof);

        const frame = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.36, 0.024, 0.32)), matteBlackMat);
        frame.position.set(0.01, 0.032, 0);
        g.add(frame);

        // Ánh sáng bầu trời hắt nhẹ trong khoang cửa sổ trời
        const skyGlow = new THREE.Mesh(
          b.geo(new THREE.PlaneGeometry(0.3, 0.26)),
          b.mat(
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.32,
              side: THREE.DoubleSide,
            })
          )
        );
        skyGlow.rotation.x = -Math.PI / 2;
        skyGlow.position.set(0.01, 0.045, 0);
        g.add(skyGlow);

        const slidingGlass = new THREE.Group();
        slidingGlass.position.set(0.01, 0.054, 0);
        const pane = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.31, 0.014, 0.27)), glassMat);
        const trim = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.325, 0.01, 0.285)), darkTrimMat);
        trim.position.y = -0.004;
        slidingGlass.add(trim, pane);
        g.add(slidingGlass);

        const anchor = makeAnchor(g, 0, 0.14, 0);
        return {
          group: g,
          anchor,
          update: (t) => {
            const open = 0.5 + 0.5 * Math.sin(t * 1.45);
            slidingGlass.position.x = 0.01 - open * 0.18;
            slidingGlass.position.y = 0.054 + open * 0.018;
            slidingGlass.rotation.z = open * 0.09;
          },
        };
      }

      /* ── 3. WINDSCREEN (IMG_3736 #3): Kính chắn gió nhiều lớp + cột A + gương trong ── */
      case 'windscreen': {
        const wsGroup = new THREE.Group();
        wsGroup.rotation.x = -0.48;
        wsGroup.position.y = 0.03;
        g.add(wsGroup);

        const glass = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.58, 0.34, 0.018)), glassMat);
        wsGroup.add(glass);

        // Viền đen ceramic frit & cột A hai bên
        const topFrame = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.62, 0.032, 0.032)), paintSilverMat);
        topFrame.position.y = 0.175;
        const botFrame = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.64, 0.036, 0.036)), darkTrimMat);
        botFrame.position.y = -0.175;
        wsGroup.add(topFrame, botFrame);

        [-0.3, 0.3].forEach((x) => {
          const pillar = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.036, 0.37, 0.034)), paintSilverMat);
          pillar.position.x = x;
          wsGroup.add(pillar);
        });

        // Gương chiếu hậu bên trong gắn đỉnh kính
        const innerMirror = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.11, 0.036, 0.022)), matteBlackMat);
        innerMirror.position.set(0, 0.105, -0.024);
        wsGroup.add(innerMirror);

        // Dải sáng phản chiếu nhẹ lướt qua mặt kính
        const sheen = new THREE.Mesh(
          b.geo(new THREE.PlaneGeometry(0.09, 0.32)),
          b.mat(
            new THREE.MeshBasicMaterial({
              color: 0xe0f2fe,
              transparent: true,
              opacity: 0.22,
              side: THREE.DoubleSide,
            })
          )
        );
        sheen.position.z = 0.012;
        wsGroup.add(sheen);

        const anchor = makeAnchor(g, 0, 0.22, 0.04);
        return {
          group: g,
          anchor,
          update: (t) => {
            sheen.position.x = Math.sin(t * 1.4) * 0.2;
          },
        };
      }

      /* ── 4. WINDSCREEN WIPER (IMG_3736 #4): Đôi cần gạt nước chi tiết quét liên tục ── */
      case 'wiper': {
        const wsGroup = new THREE.Group();
        wsGroup.rotation.x = -0.52;
        wsGroup.position.y = 0.02;
        g.add(wsGroup);

        const glass = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.62, 0.34, 0.016)), glassMat);
        wsGroup.add(glass);

        const cowl = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.64, 0.045, 0.038)), matteBlackMat);
        cowl.position.set(0, -0.175, 0.01);
        wsGroup.add(cowl);

        const wipers: THREE.Group[] = [];
        [-0.17, 0.09].forEach((xPos) => {
          const wp = new THREE.Group();
          wp.position.set(xPos, -0.155, 0.022);

          const hub = new THREE.Mesh(
            b.geo(new THREE.CylinderGeometry(0.018, 0.02, 0.022, 16)),
            darkTrimMat
          );
          hub.rotation.x = Math.PI / 2;
          wp.add(hub);

          const arm = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.016, 0.145, 0.012)), darkTrimMat);
          arm.position.set(0, 0.072, 0.006);
          wp.add(arm);

          const clip = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.024, 0.026, 0.018)), chromeMat);
          clip.position.set(0, 0.145, 0.008);
          wp.add(clip);

          const blade = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.015, 0.24, 0.014)), rubberMat);
          blade.position.set(0.004, 0.155, 0.002);
          wp.add(blade);

          const spine = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.008, 0.235, 0.008)), chromeMat);
          spine.position.set(0.004, 0.155, 0.01);
          wp.add(spine);

          wsGroup.add(wp);
          wipers.push(wp);
        });

        const anchor = makeAnchor(g, 0.02, 0.16, 0.08);
        return {
          group: g,
          anchor,
          update: (t) => {
            const sweep = -0.58 + Math.sin(t * 2.6) * 0.62;
            wipers.forEach((wp) => {
              wp.rotation.z = sweep;
            });
          },
        };
      }

      default: {
        // Fallback an toàn về cụm boot trong builder nâng cấp nếu gặp key lạ
        stageRoot.remove(g);
        const fallback = buildUpgradedExteriorPartStage('boot', stageRoot, b, textures, {
          paintBlueMat,
          paintSilverMat,
          darkTrimMat,
          matteBlackMat,
          rubberMat,
          chromeMat,
          alloyMat,
          glassMat,
          clearLensMat,
        });
        if (fallback) return fallback;
        const anchor = makeAnchor(g, 0, 0.2, 0);
        return { group: g, anchor, update: () => undefined };
      }
    }
  };

  const stages = new Map<string, PartStage>();
  let activeKey: string | null = null;
  let switchScale = 1;
  let lastSimTime = -1;

  const ensureStage = (partKey: string): PartStage => {
    const canonical = resolveUpgradedPartId(partKey) ?? partKey;
    let st = stages.get(canonical);
    if (!st) {
      st = buildStage(canonical);
      stages.set(canonical, st);
    }
    return st;
  };

  const setActivePart = (partKey: string) => {
    const canonical = resolveUpgradedPartId(partKey) ?? partKey;
    if (activeKey === canonical) return;
    activeKey = canonical;
    switchScale = 0.76;
    const active = ensureStage(canonical);
    stages.forEach((st, key) => {
      st.group.visible = key === canonical;
    });
    active.group.scale.setScalar(switchScale);
  };

  return {
    root: b.root,
    getPartAnchor: (partId, out) => {
      const key = partId && partId !== 'all' ? partId : activeKey ?? 'roof';
      const st = ensureStage(key);
      b.root.updateMatrixWorld(true);
      const target = out ?? new THREE.Vector3();
      st.anchor.getWorldPosition(target);
      b.root.worldToLocal(target);
      return target;
    },
    getCameraPreset: (partId) => getUpgradedPartCameraPreset(partId ?? activeKey ?? undefined),
    update: (t, highlight) => {
      const rawKey = highlight && highlight !== 'all' ? highlight : activeKey ?? 'roof';
      const nextKey = resolveUpgradedPartId(rawKey) ?? rawKey;
      setActivePart(nextKey);
      const st = stages.get(nextKey);
      if (!st) return;

      const dt = lastSimTime < 0 ? 1 / 60 : Math.max(0, Math.min(0.1, t - lastSimTime));
      lastSimTime = t;

      if (switchScale < 0.999) {
        switchScale += (1 - switchScale) * 0.16;
        st.group.scale.setScalar(switchScale);
      }
      st.update(t, dt);
    },
    dispose: () => {
      stages.clear();
      textures.dispose();
      b.dispose();
    },
  };
}
