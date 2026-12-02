'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { PageContent } from '@/data/arVocabulary';
import { loadARModel } from '@/lib/createARModels';
import type { ARModelRig } from '@/lib/models/modelUtils';

export interface ARImageScannerProps {
  /** Danh sách 15 sơ đồ từ vựng đã lọc; chỉ số mảng == targetIndex trong targets.mind.gz */
  pages: PageContent[];
  /** Bộ phận đang được chọn trên thẻ từ vựng để tô sáng / biến hình mô hình 3D trực tiếp */
  activeHighlight?: string;
  /** File dữ liệu nhận diện (bản nén gzip nằm cạnh với đuôi .gz) */
  imageTargetSrc?: string;
  /** % tải dữ liệu nhận diện (0–100) */
  onProgress?: (percent: number) => void;
  /** Camera + AI đã sẵn sàng, bắt đầu quét */
  onReady?: () => void;
  /** Camera nhận diện đúng một sơ đồ từ vựng trong sách */
  onTargetFound?: (targetIndex: number) => void;
  /** Mất dấu trang (che khuất / rời khỏi khung hình) */
  onTargetLost?: (targetIndex: number) => void;
  onError?: (message: string) => void;
}

interface TargetRuntime {
  targetIndex: number;
  page: PageContent;
  anchor: import('mind-ar/dist/mindar-image-three.prod.js').MindARAnchor;
  placement: THREE.Group;
  tilt: THREE.Group;
  spin: THREE.Group;
  rig: ARModelRig | null;
  built: boolean;
  foundAt: number;
}

const MATCH_WINDOW = 6;

interface PatchableController {
  _workerMatch?: (featurePoints: unknown, targetIndexes: number[]) => Promise<unknown>;
}

function limitMatchingWindow(controller: PatchableController) {
  const original = controller._workerMatch;
  if (typeof original !== 'function') return;
  let cursor = 0;
  controller._workerMatch = (featurePoints, targetIndexes) => {
    const n = targetIndexes.length;
    if (n <= MATCH_WINDOW) return original.call(controller, featurePoints, targetIndexes);
    const subset: number[] = [];
    for (let k = 0; k < MATCH_WINDOW; k++) subset.push(targetIndexes[(cursor + k) % n]);
    cursor = (cursor + MATCH_WINDOW) % n;
    return original.call(controller, featurePoints, subset);
  };
}

/** Độ nổi của mô hình 3D khỏi mặt phẳng ảnh PDF (đơn vị = chiều rộng ảnh target) */
const FLOAT_HEIGHT_Z = 0.24;

const GENERIC_CAMERA_ERROR =
  'Không mở được camera. Hãy cho phép quyền camera cho trình duyệt (biểu tượng ổ khoá trên thanh địa chỉ) rồi thử lại.';

function describeError(err: unknown): string {
  if (err instanceof Error && err.message) {
    if (/NotAllowed|Permission/i.test(err.name + err.message)) return GENERIC_CAMERA_ERROR;
    return err.message;
  }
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
    if (!mesh.isMesh && !(obj as THREE.Line).isLine) return;
    (obj as THREE.Mesh).geometry?.dispose();
    const material = (obj as THREE.Mesh).material;
    const materials = Array.isArray(material) ? material : [material];
    materials.forEach((mat) => {
      Object.values(mat).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose();
      });
      mat.dispose();
    });
  });
}

async function loadTargets(
  src: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string; release: () => void }> {
  const res = await fetch(`${src}.gz`);
  if (res.ok && res.body && 'DecompressionStream' in window) {
    const total = Number(res.headers.get('content-length')) || 0;
    let loaded = 0;
    const counter = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        loaded += chunk.byteLength;
        if (total) onProgress?.(Math.min(99, (loaded / total) * 100));
        controller.enqueue(chunk);
      },
    });
    const gunzip = new DecompressionStream('gzip') as unknown as ReadableWritablePair<
      Uint8Array,
      Uint8Array
    >;
    const stream = res.body.pipeThrough(counter).pipeThrough(gunzip);
    const blob = await new Response(stream).blob();
    const url = URL.createObjectURL(blob);
    onProgress?.(100);
    return { url, release: () => URL.revokeObjectURL(url) };
  }
  return { url: src, release: () => undefined };
}

/** Khung viền khóa mục tiêu (tracking lock border) mỏng bám đúng mép sơ đồ trên giấy */
function createTargetFrame(aspect: number): THREE.Group {
  const group = new THREE.Group();
  const hw = 0.5;
  const hh = aspect / 2;

  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-hw, -hh, 0.002),
    new THREE.Vector3(hw, -hh, 0.002),
    new THREE.Vector3(hw, hh, 0.002),
    new THREE.Vector3(-hw, hh, 0.002),
  ]);
  group.add(
    new THREE.LineLoop(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 })
    )
  );
  return group;
}

/** Mô hình mặt đồng hồ / nội thất nên lắc nhẹ góc nhìn trước thay vì xoay vòng 360° ra phía sau */
function shouldGentleSway(modelType: PageContent['modelType']): boolean {
  return modelType === 'instrumentPanel' || modelType === 'carInterior';
}

export default function ARImageScanner({
  pages,
  activeHighlight,
  imageTargetSrc = '/ar/targets.mind',
  onProgress,
  onReady,
  onTargetFound,
  onTargetLost,
  onError,
}: ARImageScannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef(pages);
  const highlightRef = useRef<string | undefined>(activeHighlight);
  const callbacksRef = useRef({ onProgress, onReady, onTargetFound, onTargetLost, onError });

  // Đồng bộ highlight & callback mới nhất vào render loop mà KHÔNG khởi tạo lại camera
  useEffect(() => {
    pagesRef.current = pages;
    highlightRef.current = activeHighlight;
    callbacksRef.current = { onProgress, onReady, onTargetFound, onTargetLost, onError };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let teardown: (() => void) | null = null;

    const run = async () => {
      let releaseTargets: (() => void) | null = null;
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            'Trình duyệt chặn camera vì trang không chạy HTTPS. Hãy mở bằng link https:// (ngrok hoặc Vercel) thay vì http://.'
          );
        }

        const pageList = pagesRef.current;
        const targets = await loadTargets(imageTargetSrc, (p) =>
          callbacksRef.current.onProgress?.(p)
        );
        releaseTargets = targets.release;
        if (disposed) {
          releaseTargets();
          return;
        }

        const { MindARThree } = await import('mind-ar/dist/mindar-image-three.prod.js');
        if (disposed) {
          releaseTargets();
          return;
        }

        const mindar = new MindARThree({
          container,
          imageTargetSrc: targets.url,
          maxTrack: 1,
          uiLoading: 'no',
          uiScanning: 'no',
          uiError: 'no',
          missTolerance: 10,
          warmupTolerance: 3,
        });

        let controllerRef: unknown = undefined;
        Object.defineProperty(mindar, 'controller', {
          configurable: true,
          get: () => controllerRef,
          set: (value: unknown) => {
            controllerRef = value;
            if (value) limitMatchingWindow(value as PatchableController);
          },
        });

        const { renderer, scene, camera } = mindar;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        // Hệ thống ánh sáng studio 3 điểm giúp mô hình 3D kim loại & kính nổi khối cực đẹp
        scene.add(new THREE.AmbientLight(0xffffff, 0.85));
        scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.8));

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
        keyLight.position.set(1.2, 2.0, 2.6);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
        rimLight.position.set(-1.6, 1.2, -1.2);
        scene.add(rimLight);

        const runtimes: TargetRuntime[] = [];
        const frames: THREE.Group[] = [];

        teardown = () => {
          renderer.setAnimationLoop(null);
          try {
            mindar.stop();
          } catch {
            /* bỏ qua nếu start() chưa hoàn tất */
          }
          const stream = mindar.video?.srcObject as MediaStream | null | undefined;
          stream?.getTracks().forEach((track) => track.stop());
          runtimes.forEach((rt) => rt.rig?.dispose());
          frames.forEach((frame) => disposeObject3D(frame));
          renderer.dispose();
          renderer.forceContextLoss();
          container.replaceChildren();
          releaseTargets?.();
        };

        // Khởi tạo mô hình 3D AR chuyển động ngay lần đầu quét trúng sơ đồ
        const buildContent = async (rt: TargetRuntime) => {
          if (rt.built) return;
          rt.built = true;
          try {
            const rig = await loadARModel(rt.page.modelType, rt.page.glbUrl);
            if (disposed) {
              rig.dispose();
              return;
            }
            rt.rig = rig;
            rt.spin.add(rig.root);
          } catch (err) {
            console.warn('[AutoAR] Lỗi dựng mô hình 3D:', rt.page.modelType, err);
          }

          const dim = mindar.controller.markerDimensions?.[rt.targetIndex];
          if (dim) {
            const frame = createTargetFrame(dim[1] / dim[0]);
            rt.anchor.group.add(frame);
            frames.push(frame);
          }
        };

        for (const page of pageList) {
          const anchor = mindar.addAnchor(page.targetIndex);
          const placement = new THREE.Group();
          placement.scale.setScalar(0.001);

          // Nghiêng nhẹ khối 3D về phía người xem để khi quét màn hình laptop / sách đặt phẳng đều thấy góc 3/4 nổi khối
          const tilt = new THREE.Group();
          tilt.rotation.x = page.modelType === 'instrumentPanel' ? 0.14 : 0.34;
          const spin = new THREE.Group();
          tilt.add(spin);
          placement.add(tilt);
          anchor.group.add(placement);

          const rt: TargetRuntime = {
            targetIndex: page.targetIndex,
            page,
            anchor,
            placement,
            tilt,
            spin,
            rig: null,
            built: false,
            foundAt: 0,
          };
          anchor.onTargetFound = () => {
            rt.foundAt = -1;
            void buildContent(rt);
            callbacksRef.current.onTargetFound?.(page.targetIndex);
          };
          anchor.onTargetLost = () => {
            callbacksRef.current.onTargetLost?.(page.targetIndex);
          };
          runtimes.push(rt);
        }

        const clock = new THREE.Clock();
        renderer.setAnimationLoop(() => {
          clock.getDelta();
          const t = clock.elapsedTime;
          const currentHighlight = highlightRef.current;

          for (const rt of runtimes) {
            if (!rt.anchor.group.visible) continue;
            if (rt.foundAt < 0) rt.foundAt = t;

            const k = Math.min(1, (t - rt.foundAt) / 0.55);
            const pop = easeOutBack(k);
            // Phóng to mượt từ tâm trang giấy + bay nổi lên trục +Z
            rt.placement.scale.setScalar(Math.max(0.001, pop * 1.08));
            rt.placement.position.z =
              FLOAT_HEIGHT_Z * Math.min(1, pop) + Math.sin(t * 2.1) * 0.015;

            if (shouldGentleSway(rt.page.modelType)) {
              rt.spin.rotation.y = Math.sin(t * 0.7) * 0.36;
            } else {
              // Xoay tròn 360° chậm rãi để quan sát đầy đủ chi tiết 3D AR
              rt.spin.rotation.y = t * 0.48;
            }

            // Chạy hoạt ảnh cơ khí (pít-tông, bánh xe, cần gạt nước, kim đồng hồ, túi khí...) + tô sáng bộ phận
            rt.rig?.update(t, currentHighlight);
          }

          renderer.render(scene, camera);
        });

        await mindar.start();
        if (disposed) {
          teardown();
          teardown = null;
          return;
        }

        callbacksRef.current.onReady?.();
      } catch (err) {
        console.error('[AutoAR]', err);
        if (teardown) {
          teardown();
          teardown = null;
        } else {
          releaseTargets?.();
        }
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
