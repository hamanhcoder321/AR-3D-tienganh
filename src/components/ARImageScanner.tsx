'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AR_TARGETS, type ARTargetConfig, type EnginePartHighlight } from '@/data/arVocabulary';
import { createFallbackEngine, type ProceduralEngineRig } from '@/lib/createFallbackEngine';

export interface ARImageScannerProps {
  /** File dữ liệu nhận diện đã biên dịch (npm run compile:targets) */
  imageTargetSrc?: string;
  /** Bộ phận trên mô hình 3D cần nhấn sáng (khớp từ vựng đang xem) */
  highlight: EnginePartHighlight;
  /** Camera + AI đã sẵn sàng, bắt đầu quét */
  onReady?: () => void;
  /** Camera nhận diện đúng ảnh trong PDF */
  onTargetFound?: (targetIndex: number) => void;
  /** Mất dấu ảnh (che khuất / rời khỏi khung hình) */
  onTargetLost?: (targetIndex: number) => void;
  onError?: (message: string) => void;
}

interface TargetRuntime {
  cfg: ARTargetConfig;
  anchor: import('mind-ar/dist/mindar-image-three.prod.js').MindARAnchor;
  placement: THREE.Group;
  spin: THREE.Group;
  rig: ProceduralEngineRig | null;
  glbRoot: THREE.Object3D | null;
  mixer: THREE.AnimationMixer | null;
  foundAt: number;
}

const GENERIC_CAMERA_ERROR =
  'Không mở được camera. Hãy cho phép quyền camera cho trình duyệt (biểu tượng ổ khoá trên thanh địa chỉ) rồi thử lại.';

function describeError(err: unknown): string {
  if (err instanceof Error && err.message) {
    if (/NotAllowed|Permission/i.test(err.name + err.message)) return GENERIC_CAMERA_ERROR;
    return err.message;
  }
  // MindAR reject() không kèm lỗi khi getUserMedia thất bại
  return GENERIC_CAMERA_ERROR;
}

function easeOutBack(k: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      Object.values(mat).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose();
      });
      mat.dispose();
    });
  });
}

/** Kiểm tra file .glb có thật không (Next trả HTML 404 nếu thiếu) để không bị lỗi parse. */
async function glbExists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    const type = res.headers.get('content-type') ?? '';
    return res.ok && !type.includes('text/html');
  } catch {
    return false;
  }
}

/** Căn giữa + co giãn để cạnh lớn nhất của mô hình bằng `fraction` × chiều rộng ảnh target. */
function fitModel(model: THREE.Object3D, fraction: number): THREE.Group {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  model.position.sub(center);
  const pivot = new THREE.Group();
  pivot.add(model);
  pivot.scale.setScalar(fraction / maxDim);
  return pivot;
}

/** Khung viền xanh bám đúng mép ảnh target để người dùng thấy "đã khoá" ảnh. */
function createTargetFrame(aspect: number): THREE.Group {
  const group = new THREE.Group();
  const hw = 0.5;
  const hh = aspect / 2;

  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-hw, -hh, 0),
    new THREE.Vector3(hw, -hh, 0),
    new THREE.Vector3(hw, hh, 0),
    new THREE.Vector3(-hw, hh, 0),
  ]);
  group.add(
    new THREE.LineLoop(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.95 })
    )
  );

  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(1, aspect),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
    })
  );
  group.add(fill);
  return group;
}

export default function ARImageScanner({
  imageTargetSrc = '/ar/targets.mind',
  highlight,
  onReady,
  onTargetFound,
  onTargetLost,
  onError,
}: ARImageScannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<EnginePartHighlight>(highlight);
  const callbacksRef = useRef({ onReady, onTargetFound, onTargetLost, onError });

  // Luôn giữ callback/highlight mới nhất mà KHÔNG khởi tạo lại camera
  useEffect(() => {
    highlightRef.current = highlight;
    callbacksRef.current = { onReady, onTargetFound, onTargetLost, onError };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let teardown: (() => void) | null = null;

    const run = async () => {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            'Trình duyệt chặn camera vì trang không chạy HTTPS. Hãy mở bằng link https:// (ngrok / Vercel) thay vì http://.'
          );
        }

        // Chỉ nạp MindAR ở phía client (tránh lỗi SSR của Next.js)
        const { MindARThree } = await import('mind-ar/dist/mindar-image-three.prod.js');
        if (disposed) return;

        const mindar = new MindARThree({
          container,
          imageTargetSrc,
          maxTrack: 1,
          uiLoading: 'no',
          uiScanning: 'no',
          uiError: 'no',
          missTolerance: 10, // giữ mô hình ổn định khi tay rung nhẹ
        });
        const { renderer, scene, camera } = mindar;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // nhẹ máy trên mobile

        // Ánh sáng: vật liệu kim loại cần environment map mới không bị đen
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
        scene.environment = envTexture;
        scene.add(new THREE.AmbientLight(0xffffff, 1.1));
        const sun = new THREE.DirectionalLight(0xffffff, 2.4);
        sun.position.set(0.6, 1.2, 2);
        scene.add(sun);
        const fill = new THREE.DirectionalLight(0x93c5fd, 0.8);
        fill.position.set(-1, -0.5, 1);
        scene.add(fill);

        const runtimes: TargetRuntime[] = [];
        const frames: THREE.Group[] = [];

        // Khai báo teardown sớm để lỗi ở bất kỳ bước nào sau đây vẫn dọn sạch camera/WebGL
        teardown = () => {
          renderer.setAnimationLoop(null);
          try {
            mindar.stop(); // dừng xử lý + tắt camera + gỡ <video>
          } catch {
            /* start() chưa hoàn tất nên chưa có controller/video — bỏ qua */
          }
          const stream = mindar.video?.srcObject as MediaStream | null | undefined;
          stream?.getTracks().forEach((track) => track.stop());
          runtimes.forEach((rt) => {
            rt.rig?.dispose();
            if (rt.glbRoot) disposeObject3D(rt.glbRoot);
            rt.mixer?.stopAllAction();
          });
          frames.forEach((frame) => disposeObject3D(frame));
          envTexture.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
          container.replaceChildren();
        };

        // Dựng mô hình cho từng target: ưu tiên .glb, thiếu file thì dùng mô hình dựng bằng Three.js
        const glbCache = new Map<string, boolean>();

        for (const cfg of AR_TARGETS) {
          const anchor = mindar.addAnchor(cfg.targetIndex);
          const placement = new THREE.Group();
          placement.position.set(...cfg.modelPosition);
          placement.rotation.set(...cfg.modelRotation);
          placement.scale.setScalar(0.001);
          const spin = new THREE.Group();
          placement.add(spin);
          anchor.group.add(placement);

          let rig: ProceduralEngineRig | null = null;
          let glbRoot: THREE.Object3D | null = null;
          let mixer: THREE.AnimationMixer | null = null;

          if (!glbCache.has(cfg.modelUrl)) glbCache.set(cfg.modelUrl, await glbExists(cfg.modelUrl));
          if (glbCache.get(cfg.modelUrl)) {
            try {
              const gltf = await new GLTFLoader().loadAsync(cfg.modelUrl);
              glbRoot = gltf.scene;
              spin.add(fitModel(glbRoot, cfg.modelScale));
              if (gltf.animations.length) {
                mixer = new THREE.AnimationMixer(glbRoot);
                gltf.animations.forEach((clip) => mixer?.clipAction(clip).play());
              }
            } catch (err) {
              console.warn('[AutoAR] Không đọc được .glb, dùng mô hình dựng sẵn.', err);
              glbRoot = null;
            }
          }
          if (!glbRoot) {
            rig = createFallbackEngine();
            spin.add(fitModel(rig.root, cfg.modelScale));
          }

          const rt: TargetRuntime = { cfg, anchor, placement, spin, rig, glbRoot, mixer, foundAt: 0 };
          anchor.onTargetFound = () => {
            rt.foundAt = -1; // vòng lặp render sẽ gán thời điểm thật → chạy lại hiệu ứng "nổi lên"
            callbacksRef.current.onTargetFound?.(cfg.targetIndex);
          };
          anchor.onTargetLost = () => {
            callbacksRef.current.onTargetLost?.(cfg.targetIndex);
          };
          runtimes.push(rt);
        }

        const clock = new THREE.Clock();
        renderer.setAnimationLoop(() => {
          const delta = clock.getDelta();
          const t = clock.elapsedTime;
          for (const rt of runtimes) {
            if (!rt.anchor.group.visible) continue;
            if (rt.foundAt < 0) rt.foundAt = t;
            const k = Math.min(1, (t - rt.foundAt) / 0.6);
            rt.placement.scale.setScalar(Math.max(0.001, easeOutBack(k)));
            rt.spin.rotation.y = Math.sin(t * 0.8) * 0.5; // xoay nhẹ qua lại để thấy chiều sâu
            rt.rig?.update(t, highlightRef.current);
            rt.mixer?.update(delta);
          }
          renderer.render(scene, camera);
        });

        await mindar.start();
        if (disposed) {
          teardown();
          teardown = null;
          return;
        }

        // Khung viền theo đúng tỉ lệ từng ảnh trong file .mind
        const dims = mindar.controller.markerDimensions ?? [];
        runtimes.forEach((rt) => {
          const dim = dims[rt.cfg.targetIndex];
          if (!dim) return;
          const frame = createTargetFrame(dim[1] / dim[0]);
          rt.anchor.group.add(frame);
          frames.push(frame);
        });

        callbacksRef.current.onReady?.();
      } catch (err) {
        console.error('[AutoAR]', err);
        teardown?.();
        teardown = null;
        if (!disposed) callbacksRef.current.onError?.(describeError(err));
      }
    };

    void run();

    return () => {
      disposed = true;
      teardown?.();
      teardown = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageTargetSrc]);

  return <div ref={containerRef} className="mindar-container" aria-label="Khung camera AR" />;
}
