import * as THREE from 'three';
import { ModelBuilder, type ARModelRig } from '@/lib/models/modelUtils';

interface PartStage {
  group: THREE.Group;
  anchor: THREE.Object3D;
  update: (t: number) => void;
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
  const mirrorGlassMat = b.physMat({
    color: 0xe0f2fe,
    metalness: 0.98,
    roughness: 0.03,
    clearcoat: 1.0,
    envMapIntensity: 1.5,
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

      /* ── 5. BONNET (IMG_3737 #5): Nắp ca-pô mở bản lề lộ khoang động cơ ── */
      case 'bonnet': {
        const bay = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.13, 0.44)), darkTrimMat);
        bay.position.y = -0.07;
        g.add(bay);

        // Khoang động cơ chi tiết bên trong
        const engCover = new THREE.Mesh(
          b.geo(new THREE.BoxGeometry(0.28, 0.065, 0.26)),
          b.physMat({ color: 0x475569, metalness: 0.72, roughness: 0.28, clearcoat: 0.35 })
        );
        engCover.position.set(0, 0.01, 0);
        g.add(engCover);
        const capYellow = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 16)),
          b.stdMat({ color: 0xf59e0b, roughness: 0.35 })
        );
        capYellow.position.set(0.11, 0.05, 0.08);
        g.add(capYellow);

        // Nắp ca-pô gắn bản lề phía sau (-X)
        const pivot = new THREE.Group();
        pivot.position.set(-0.25, 0.02, 0);
        const hood = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.024, 0.45)), paintSilverMat);
        hood.position.set(0.26, 0.015, 0);
        const creaseL = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.46, 0.01, 0.022)), paintSilverMat);
        creaseL.position.set(0.25, 0.028, 0.12);
        const creaseR = creaseL.clone();
        creaseR.position.z = -0.12;
        pivot.add(hood, creaseL, creaseR);
        g.add(pivot);

        // Thanh chống thủy lực
        const strut = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 10)), chromeMat);
        strut.position.set(0.04, 0.08, 0.19);
        strut.rotation.z = -0.25;
        g.add(strut);

        const anchor = makeAnchor(g, 0.02, 0.24, 0);
        return {
          group: g,
          anchor,
          update: (t) => {
            const lift = 0.22 + (0.5 + 0.5 * Math.sin(t * 1.5)) * 0.44;
            pivot.rotation.z = lift;
            strut.scale.y = 0.65 + lift * 0.9;
            strut.position.y = 0.02 + lift * 0.16;
          },
        };
      }

      /* ── 6. LOGO (IMG_3737 #6): Lưới tản nhiệt + Logo hãng mạ chrome sáng bóng ── */
      case 'logo': {
        const grille = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.62, 0.26, 0.05)), matteBlackMat);
        g.add(grille);

        // Các nan ngang lưới tản nhiệt
        for (let i = -2; i <= 2; i++) {
          const slat = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.56, 0.016, 0.062)), darkTrimMat);
          slat.position.y = i * 0.045;
          g.add(slat);
        }
        // Thanh chrome nhấn ngang
        const barTop = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.64, 0.022, 0.068)), chromeMat);
        barTop.position.y = 0.13;
        g.add(barTop);

        // Cụm Logo 3D hình elip chrome lồng cánh chữ V nổi bật
        const emblem = new THREE.Group();
        emblem.position.set(0, 0, 0.042);
        const backPlate = new THREE.Mesh(
          b.geo(new THREE.CylinderGeometry(0.095, 0.095, 0.018, 32)),
          matteBlackMat
        );
        backPlate.rotation.x = Math.PI / 2;
        backPlate.scale.set(1.22, 0.88, 1);
        const outerRing = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.092, 0.014, 14, 36)), chromeMat);
        outerRing.scale.set(1.22, 0.88, 1);
        const innerOval = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.052, 0.011, 12, 28)), chromeMat);
        innerOval.scale.set(0.65, 1.32, 1);
        const crossOval = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.058, 0.01, 12, 28)), chromeMat);
        crossOval.scale.set(1.32, 0.48, 1);
        crossOval.position.y = 0.018;
        emblem.add(backPlate, outerRing, innerOval, crossOval);
        g.add(emblem);

        const anchor = makeAnchor(g, 0, 0.17, 0.05);
        return {
          group: g,
          anchor,
          update: (t) => {
            g.rotation.y = -0.25 + Math.sin(t * 1.4) * 0.25;
            emblem.scale.setScalar(1 + Math.sin(t * 3.0) * 0.03);
          },
        };
      }

      /* ── 7. HEADLIGHT (IMG_3738 #7): Cụm đèn pha LED projector phát sáng sống động ── */
      case 'headlight': {
        const housing = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.2, 0.22)), matteBlackMat);
        g.add(housing);

        const reflector = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.48, 0.15, 0.12)), chromeMat);
        reflector.position.set(0, 0, 0.02);
        g.add(reflector);

        // Bi cầu Projector phát sáng
        const beamMat = b.physMat({
          color: 0xffffff,
          emissive: 0xfef08a,
          emissiveIntensity: 1.8,
          roughness: 0.08,
          clearcoat: 1.0,
        });
        const drlMat = b.stdMat({
          color: 0xe0f2fe,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.6,
        });

        [-0.12, 0.11].forEach((x, idx) => {
          const bezel = new THREE.Mesh(b.geo(new THREE.TorusGeometry(idx === 0 ? 0.055 : 0.044, 0.01, 12, 24)), chromeMat);
          bezel.position.set(x, 0.005, 0.09);
          const lens = new THREE.Mesh(b.geo(new THREE.SphereGeometry(idx === 0 ? 0.046 : 0.036, 20, 16)), beamMat);
          lens.position.set(x, 0.005, 0.082);
          g.add(bezel, lens);
        });

        // Dải đèn LED ban ngày DRL chạy dưới viền
        const drl = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.48, 0.016, 0.02)), drlMat);
        drl.position.set(0, -0.072, 0.1);
        g.add(drl);

        // Chụp kính đèn trong suốt
        const cover = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.55, 0.21, 0.035)), clearLensMat);
        cover.position.set(0, 0, 0.115);
        g.add(cover);

        const anchor = makeAnchor(g, 0, 0.16, 0.08);
        return {
          group: g,
          anchor,
          update: (t) => {
            beamMat.emissiveIntensity = 1.35 + (0.5 + 0.5 * Math.sin(t * 3.2)) * 1.1;
          },
        };
      }

      /* ── 8. FRONT BUMPER (IMG_3738 #8): Cản trước khí động học + hốc gió + đèn sương mù ── */
      case 'bumper': {
        const bShape = new THREE.Shape();
        bShape.moveTo(-0.34, -0.06);
        bShape.quadraticCurveTo(-0.36, 0.06, -0.26, 0.095);
        bShape.lineTo(0.26, 0.095);
        bShape.quadraticCurveTo(0.36, 0.06, 0.34, -0.06);
        bShape.quadraticCurveTo(0, -0.09, -0.34, -0.06);
        const bGeo = b.geo(
          new THREE.ExtrudeGeometry(bShape, {
            depth: 0.14,
            bevelEnabled: true,
            bevelThickness: 0.025,
            bevelSize: 0.02,
            bevelSegments: 4,
          })
        );
        bGeo.translate(0, 0, -0.07);
        const mainBumper = new THREE.Mesh(bGeo, paintBlueMat);
        g.add(mainBumper);

        const lowerIntake = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.38, 0.072, 0.05)), matteBlackMat);
        lowerIntake.position.set(0, -0.025, 0.078);
        const plate = new THREE.Mesh(
          b.geo(new THREE.BoxGeometry(0.16, 0.048, 0.016)),
          b.stdMat({ color: 0xf8fafc, roughness: 0.3 })
        );
        plate.position.set(0, 0.032, 0.095);
        g.add(lowerIntake, plate);

        // Đôi đèn sương mù góc cản
        const fogMat = b.stdMat({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.85 });
        [-0.25, 0.25].forEach((x) => {
          const bezel = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.03, 0.008, 10, 20)), chromeMat);
          bezel.position.set(x, -0.02, 0.088);
          const fog = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.024, 0.024, 0.015, 16)), fogMat);
          fog.rotation.x = Math.PI / 2;
          fog.position.set(x, -0.02, 0.082);
          g.add(bezel, fog);
        });

        const anchor = makeAnchor(g, 0, 0.15, 0.08);
        return {
          group: g,
          anchor,
          update: (t) => {
            g.position.y = Math.sin(t * 2.0) * 0.01;
          },
        };
      }

      /* ── 9. INDICATOR (IMG_3739 #9): Cụm đèn xi-nhan LED vàng nhấp nháy rõ nét ── */
      case 'indicator': {
        const cap = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.48, 0.18, 0.18)), darkTrimMat);
        g.add(cap);

        const amberMat = b.physMat({
          color: 0xf59e0b,
          emissive: 0xff8c00,
          emissiveIntensity: 0.35,
          roughness: 0.12,
          clearcoat: 1.0,
        });
        const strip = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.38, 0.068, 0.065)), amberMat);
        strip.position.set(0.02, 0, 0.085);
        g.add(strip);

        // Các gân quang học bên trong đèn xi-nhan
        for (let i = -3; i <= 3; i++) {
          const rib = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.012, 0.062, 0.02)), clearLensMat);
          rib.position.set(0.02 + i * 0.05, 0, 0.12);
          g.add(rib);
        }

        const anchor = makeAnchor(g, 0, 0.15, 0.09);
        return {
          group: g,
          anchor,
          update: (t) => {
            const on = Math.sin(t * 6.5) > 0;
            amberMat.emissiveIntensity = on ? 2.6 : 0.22;
          },
        };
      }

      /* ── 10. WING (IMG_3739 #10): Tấm chắn bùn trước (fender) ôm cong hốc bánh ── */
      case 'wing': {
        const wShape = new THREE.Shape();
        wShape.moveTo(-0.32, -0.14);
        wShape.lineTo(-0.22, -0.14);
        wShape.absarc(0.02, -0.14, 0.175, Math.PI, 0, true);
        wShape.lineTo(0.32, -0.14);
        wShape.lineTo(0.34, 0.04);
        wShape.quadraticCurveTo(0.12, 0.12, -0.32, 0.13);
        wShape.closePath();

        const wGeo = b.geo(
          new THREE.ExtrudeGeometry(wShape, {
            depth: 0.06,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.015,
            bevelSegments: 4,
            curveSegments: 24,
          })
        );
        wGeo.translate(0, 0, -0.03);
        const wingPanel = new THREE.Mesh(wGeo, paintBlueMat);
        wingPanel.position.y = 0.04;
        g.add(wingPanel);

        // Đèn xi-nhan hông nhỏ gắn trên tấm chắn bùn
        const sideMarker = new THREE.Mesh(
          b.geo(new THREE.BoxGeometry(0.055, 0.022, 0.016)),
          b.stdMat({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.65 })
        );
        sideMarker.position.set(-0.2, 0.04, 0.048);
        g.add(sideMarker);

        const anchor = makeAnchor(g, 0, 0.19, 0.04);
        return {
          group: g,
          anchor,
          update: (t) => {
            g.rotation.y = -0.32 + Math.sin(t * 1.3) * 0.2;
          },
        };
      }

      /* ── 11. WHEEL ARCH (IMG_3740 #11): Vòm bánh xe ốp nổi ôm sát lốp ── */
      case 'wheelArch': {
        const panel = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.6, 0.28, 0.05)), paintSilverMat);
        panel.position.set(0, 0.06, -0.04);
        g.add(panel);

        // Viền ốp vòm bánh xe đen nhám dày rõ khối
        const archMesh = new THREE.Mesh(
          b.geo(new THREE.TorusGeometry(0.21, 0.032, 16, 32, Math.PI)),
          matteBlackMat
        );
        archMesh.position.set(0, -0.09, 0.01);
        g.add(archMesh);

        // Một phần bánh xe quay ngay dưới vòm để người học nhận diện tức thì
        const wheel = new THREE.Group();
        wheel.position.set(0, -0.1, -0.01);
        const tyre = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 28)), rubberMat);
        tyre.rotation.x = Math.PI / 2;
        const rim = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.105, 0.105, 0.095, 24)), alloyMat);
        rim.rotation.x = Math.PI / 2;
        wheel.add(tyre, rim);
        g.add(wheel);

        const anchor = makeAnchor(g, 0, 0.17, 0.03);
        return {
          group: g,
          anchor,
          update: (t) => {
            wheel.rotation.z = -t * 2.2;
          },
        };
      }

      /* ── 12. SILL (IMG_3740 #12): Bậc ngưỡng cửa hợp kim có nẹp chống trượt ── */
      case 'sill': {
        const lowerFrame = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.68, 0.11, 0.2)), paintSilverMat);
        lowerFrame.position.y = -0.06;
        g.add(lowerFrame);

        // Ốp bậc bước chân (door sill plate) bằng nhôm phay xước
        const scuffPlate = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.58, 0.022, 0.125)), chromeMat);
        scuffPlate.position.set(0, 0.005, 0.02);
        g.add(scuffPlate);

        for (let i = -2; i <= 2; i++) {
          const rib = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.5, 0.008, 0.01)), darkTrimMat);
          rib.position.set(0, 0.019, 0.02 + i * 0.022);
          g.add(rib);
        }

        // Gờ gioăng cao su mép cửa
        const seal = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.68, 0.025, 0.025)), rubberMat);
        seal.position.set(0, 0.015, -0.075);
        g.add(seal);

        const anchor = makeAnchor(g, 0, 0.1, 0.02);
        return {
          group: g,
          anchor,
          update: (t) => {
            g.rotation.y = -0.35 + Math.sin(t * 1.2) * 0.22;
          },
        };
      }

      /* ── 13. TYRE (IMG_3741 #13): Bánh xe & lốp cao su có gai quay tròn chân thật ── */
      case 'tyre': {
        const wheelSpin = new THREE.Group();
        wheelSpin.position.y = 0.02;
        g.add(wheelSpin);

        const tyreBody = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 36)), rubberMat);
        tyreBody.rotation.x = Math.PI / 2;
        wheelSpin.add(tyreBody);

        // 2 vòng gân hông lốp tạo cảm giác cao su bo tròn
        [-0.068, 0.068].forEach((z) => {
          const shoulder = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.195, 0.026, 12, 32)), rubberMat);
          shoulder.position.z = z;
          wheelSpin.add(shoulder);
        });

        // Các rãnh gai lốp nổi chạy quanh chu vi
        for (let i = 0; i < 18; i++) {
          const ang = (i * Math.PI * 2) / 18;
          const tread = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.018, 0.012, 0.125)), matteBlackMat);
          tread.position.set(Math.cos(ang) * 0.22, Math.sin(ang) * 0.22, 0);
          tread.rotation.z = ang + Math.PI / 2;
          wheelSpin.add(tread);
        }

        const rim = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.145, 0.145, 0.146, 28)), alloyMat);
        rim.rotation.x = Math.PI / 2;
        wheelSpin.add(rim);

        for (let s = 0; s < 5; s++) {
          const spoke = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.26, 0.024, 0.152)), chromeMat);
          spoke.rotation.z = (s * Math.PI) / 5;
          wheelSpin.add(spoke);
        }

        const anchor = makeAnchor(g, 0, 0.28, 0);
        return {
          group: g,
          anchor,
          update: (t) => {
            wheelSpin.rotation.z = -t * 2.2;
          },
        };
      }

      /* ── 14. WHEEL TRIM (IMG_3741 #14): Ốp chụp mâm tách nhẹ ra/vào minh họa cách lắp ── */
      case 'wheelTrim': {
        const baseWheel = new THREE.Group();
        baseWheel.position.set(0, 0.02, -0.03);
        g.add(baseWheel);

        const tyre = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 32)), rubberMat);
        tyre.rotation.x = Math.PI / 2;
        const steelRim = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.14, 0.14, 0.124, 24)), darkTrimMat);
        steelRim.rotation.x = Math.PI / 2;
        baseWheel.add(tyre, steelRim);

        // Nắp chụp ốp mâm 10 nan mạ bạc trượt tách nhẹ ra phía trước
        const hubcap = new THREE.Group();
        hubcap.position.set(0, 0.02, 0.06);
        const capRing = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.135, 0.016, 12, 32)), alloyMat);
        const capCenter = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.044, 0.048, 0.024, 20)), chromeMat);
        capCenter.rotation.x = Math.PI / 2;
        hubcap.add(capRing, capCenter);
        for (let s = 0; s < 5; s++) {
          const spoke = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.255, 0.024, 0.016)), alloyMat);
          spoke.rotation.z = (s * Math.PI) / 5;
          hubcap.add(spoke);
        }
        g.add(hubcap);

        const anchor = makeAnchor(g, 0, 0.26, 0.08);
        return {
          group: g,
          anchor,
          update: (t) => {
            baseWheel.rotation.z = -t * 1.4;
            hubcap.rotation.z = -t * 1.4;
            hubcap.position.z = 0.055 + (0.5 + 0.5 * Math.sin(t * 1.8)) * 0.09;
          },
        };
      }

      /* ── 15. PETROL CAP OR FLAP (IMG_3742 #15): Nắp cửa bình xăng bật mở lộ nắp vặn nhiên liệu ── */
      case 'petrolCap': {
        const fender = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.56, 0.34, 0.06)), paintSilverMat);
        g.add(fender);

        // Hốc lõm khoang đổ nhiên liệu
        const recess = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 28)), matteBlackMat);
        recess.rotation.x = Math.PI / 2;
        recess.position.set(-0.04, 0, 0.022);
        g.add(recess);

        // Nắp vặn bình xăng có tay cầm vặn
        const cap = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.062, 0.062, 0.036, 24)), darkTrimMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(-0.04, 0, 0.045);
        const capGrip = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.095, 0.022, 0.024)), matteBlackMat);
        capGrip.position.set(-0.04, 0, 0.062);
        g.add(cap, capGrip);

        // Cửa nắp bình xăng có bản lề bên phải mở bung ra
        const flapPivot = new THREE.Group();
        flapPivot.position.set(0.085, 0, 0.036);
        const flapDoor = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.24, 0.22, 0.016)), paintSilverMat);
        flapDoor.position.set(-0.12, 0, 0);
        const hingeArm = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.06, 0.04, 0.018)), matteBlackMat);
        hingeArm.position.set(-0.03, 0, -0.012);
        flapPivot.add(flapDoor, hingeArm);
        g.add(flapPivot);

        const anchor = makeAnchor(g, -0.04, 0.2, 0.06);
        return {
          group: g,
          anchor,
          update: (t) => {
            const openAngle = 0.5 + (0.5 + 0.5 * Math.sin(t * 1.5)) * 1.15;
            flapPivot.rotation.y = openAngle;
            capGrip.rotation.z = Math.sin(t * 1.5) * 0.45;
          },
        };
      }

      /* ── 16. WING MIRROR (IMG_3742 #16): Gương chiếu hậu khí động học gập mở mượt ── */
      case 'mirror': {
        const doorMount = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.11, 0.22, 0.09)), matteBlackMat);
        doorMount.position.set(-0.22, -0.02, 0);
        g.add(doorMount);

        const foldPivot = new THREE.Group();
        foldPivot.position.set(-0.16, 0.01, 0);
        g.add(foldPivot);

        const stalk = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.11, 0.045, 0.06)), darkTrimMat);
        stalk.position.set(0.04, -0.02, 0);
        foldPivot.add(stalk);

        const shell = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.32, 0.19, 0.11)), paintSilverMat);
        shell.position.set(0.22, 0.02, -0.01);
        foldPivot.add(shell);

        const mirrorFace = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.28, 0.155, 0.012)), mirrorGlassMat);
        mirrorFace.position.set(0.22, 0.02, 0.046);
        foldPivot.add(mirrorFace);

        const sideLed = new THREE.Mesh(
          b.geo(new THREE.BoxGeometry(0.2, 0.016, 0.016)),
          b.stdMat({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.2 })
        );
        sideLed.position.set(0.22, 0.01, -0.068);
        foldPivot.add(sideLed);

        const anchor = makeAnchor(g, 0.06, 0.17, 0.04);
        return {
          group: g,
          anchor,
          update: (t) => {
            foldPivot.rotation.y = -(0.5 + 0.5 * Math.sin(t * 1.4)) * 0.65;
          },
        };
      }

      /* ── 17. SIDE WINDOW (IMG_3743 #17): Khung cửa & kính cửa bên hạ xuống/kéo lên ── */
      case 'sideWindow': {
        // Thân cửa dưới
        const doorLower = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.62, 0.18, 0.075)), paintBlueMat);
        doorLower.position.y = -0.1;
        g.add(doorLower);

        // Khung cửa trên
        const topRail = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.58, 0.028, 0.05)), paintBlueMat);
        topRail.position.y = 0.19;
        const leftRail = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.032, 0.22, 0.05)), darkTrimMat);
        leftRail.position.set(-0.29, 0.09, 0);
        const rightRail = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.036, 0.22, 0.05)), darkTrimMat);
        rightRail.position.set(0.29, 0.09, 0);
        g.add(topRail, leftRail, rightRail);

        // Tấm kính cửa bên trượt lên/xuống mượt
        const glassPane = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.195, 0.014)), glassMat);
        glassPane.position.set(0, 0.085, 0);
        g.add(glassPane);

        const anchor = makeAnchor(g, 0, 0.24, 0.02);
        return {
          group: g,
          anchor,
          update: (t) => {
            const down = 0.5 + 0.5 * Math.sin(t * 1.5);
            glassPane.position.y = 0.085 - down * 0.115;
          },
        };
      }

      /* ── 18. REAR WINDOW (IMG_3743 #18): Kính sau có vạch sưởi demister + đèn phanh trên + gạt mưa sau ── */
      case 'rearWindow': {
        const rwGroup = new THREE.Group();
        rwGroup.rotation.x = 0.42;
        rwGroup.position.y = 0.02;
        g.add(rwGroup);

        const frame = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.62, 0.34, 0.036)), paintSilverMat);
        rwGroup.add(frame);

        const glass = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.26, 0.042)), glassMat);
        rwGroup.add(glass);

        // Các đường sưởi kính sau (heated rear window demister) phát sáng cam dịu
        const demisterMat = b.stdMat({
          color: 0xf97316,
          emissive: 0xf97316,
          emissiveIntensity: 0.9,
        });
        for (let i = -3; i <= 3; i++) {
          const line = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.48, 0.005, 0.005)), demisterMat);
          line.position.set(0, i * 0.032, 0.024);
          rwGroup.add(line);
        }

        // Đèn phanh thứ ba trên đỉnh kính
        const brakeBar = new THREE.Mesh(
          b.geo(new THREE.BoxGeometry(0.18, 0.022, 0.016)),
          b.stdMat({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.5 })
        );
        brakeBar.position.set(0, 0.145, 0.02);
        rwGroup.add(brakeBar);

        // Cần gạt kính sau nhỏ quét nhẹ
        const rearWiper = new THREE.Group();
        rearWiper.position.set(0, -0.135, 0.026);
        const rwArm = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.18, 0.012, 0.012)), matteBlackMat);
        rwArm.position.x = 0.085;
        rearWiper.add(rwArm);
        rwGroup.add(rearWiper);

        const anchor = makeAnchor(g, 0, 0.22, 0.04);
        return {
          group: g,
          anchor,
          update: (t) => {
            demisterMat.emissiveIntensity = 0.45 + (0.5 + 0.5 * Math.sin(t * 2.2)) * 0.95;
            rearWiper.rotation.z = 0.6 + Math.sin(t * 2.2) * 0.55;
          },
        };
      }

      /* ── 19. AERIAL (IMG_3744 #19): Ăng-ten nóc xe phát sóng tín hiệu radio ── */
      case 'aerial': {
        const roof = createCurvedRoofShell(paintBlueMat);
        roof.position.y = -0.12;
        g.add(roof);

        const base = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.032, 0.048, 0.04, 20)), matteBlackMat);
        base.position.set(0, -0.05, 0);
        g.add(base);

        const rodGroup = new THREE.Group();
        rodGroup.position.set(0, -0.035, 0);
        rodGroup.rotation.z = -0.52;
        const mast = new THREE.Mesh(b.geo(new THREE.CylinderGeometry(0.006, 0.012, 0.34, 14)), matteBlackMat);
        mast.position.y = 0.17;
        const tip = new THREE.Mesh(b.geo(new THREE.SphereGeometry(0.012, 12, 12)), chromeMat);
        tip.position.y = 0.34;
        rodGroup.add(mast, tip);
        g.add(rodGroup);

        // 3 vòng sóng radio lan tỏa từ đầu ăng-ten
        const waves: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
        for (let i = 0; i < 3; i++) {
          const wMat = b.mat(
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.7,
              side: THREE.DoubleSide,
            })
          );
          const wMesh = new THREE.Mesh(b.geo(new THREE.TorusGeometry(0.04, 0.004, 8, 24)), wMat);
          wMesh.position.set(0.17, 0.25, 0);
          g.add(wMesh);
          waves.push({ mesh: wMesh, mat: wMat });
        }

        const anchor = makeAnchor(g, 0.12, 0.28, 0);
        return {
          group: g,
          anchor,
          update: (t) => {
            waves.forEach((w, idx) => {
              const p = (t * 0.85 + idx / 3) % 1;
              w.mesh.scale.setScalar(0.5 + p * 2.4);
              w.mat.opacity = (1 - p) * 0.75;
            });
          },
        };
      }

      /* ── 20. BOOT (IMG_3744 #20): Khoang cốp xe mở cửa hậu lộ hành lý bên trong ── */
      case 'boot':
      default: {
        // Khoang cốp sau (trunk compartment)
        const floor = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.035, 0.38)), matteBlackMat);
        floor.position.y = -0.14;
        const leftWall = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.04, 0.22, 0.38)), paintBlueMat);
        leftWall.position.set(-0.26, -0.04, 0);
        const rightWall = leftWall.clone();
        rightWall.position.x = 0.26;
        const backWall = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.22, 0.04)), darkTrimMat);
        backWall.position.set(0, -0.04, -0.18);
        const rearBumper = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.58, 0.07, 0.06)), darkTrimMat);
        rearBumper.position.set(0, -0.15, 0.18);
        g.add(floor, leftWall, rightWall, backWall, rearBumper);

        // 2 vali hành lý bên trong cốp (khớp ảnh thật IMG_3744!)
        const bagBlue = new THREE.Mesh(
          b.geo(new THREE.BoxGeometry(0.18, 0.14, 0.14)),
          b.stdMat({ color: 0x2563eb, roughness: 0.45 })
        );
        bagBlue.position.set(-0.09, -0.055, -0.02);
        const bagRed = new THREE.Mesh(
          b.geo(new THREE.BoxGeometry(0.15, 0.11, 0.13)),
          b.stdMat({ color: 0xdc2626, roughness: 0.5 })
        );
        bagRed.position.set(0.11, -0.07, 0.01);
        g.add(bagBlue, bagRed);

        // Cửa cốp mở lên trên quanh bản lề đỉnh sau
        const lidPivot = new THREE.Group();
        lidPivot.position.set(0, 0.075, -0.17);
        const lidPanel = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.54, 0.22, 0.025)), paintBlueMat);
        lidPanel.position.set(0, -0.1, 0.35);
        const lidGlass = new THREE.Mesh(b.geo(new THREE.BoxGeometry(0.46, 0.11, 0.028)), glassMat);
        lidGlass.position.set(0, -0.05, 0.352);
        lidPivot.add(lidPanel, lidGlass);
        g.add(lidPivot);

        const anchor = makeAnchor(g, 0, 0.23, 0.05);
        return {
          group: g,
          anchor,
          update: (t) => {
            const open = 0.35 + (0.5 + 0.5 * Math.sin(t * 1.45)) * 0.72;
            lidPivot.rotation.x = -open;
          },
        };
      }
    }
  };

  const stages = new Map<string, PartStage>();
  let activeKey: string | null = null;
  let switchScale = 1;

  const ensureStage = (partKey: string): PartStage => {
    let st = stages.get(partKey);
    if (!st) {
      st = buildStage(partKey);
      stages.set(partKey, st);
    }
    return st;
  };

  const setActivePart = (partKey: string) => {
    if (activeKey === partKey) return;
    activeKey = partKey;
    switchScale = 0.76;
    const active = ensureStage(partKey);
    stages.forEach((st, key) => {
      st.group.visible = key === partKey;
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
    update: (t, highlight) => {
      const nextKey = highlight && highlight !== 'all' ? highlight : activeKey ?? 'roof';
      setActivePart(nextKey);
      const st = stages.get(nextKey);
      if (!st) return;

      if (switchScale < 0.999) {
        switchScale += (1 - switchScale) * 0.16;
        st.group.scale.setScalar(switchScale);
      }
      st.update(t);
    },
    dispose: () => {
      stages.clear();
      b.dispose();
    },
  };
}
