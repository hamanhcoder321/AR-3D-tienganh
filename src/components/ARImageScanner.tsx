'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { PageContent } from '@/data/arVocabulary';
import { createFigureRelief, type FigureRelief } from '@/lib/createFigureRelief';

export interface ARImageScannerProps {
  /** Nội dung từng trang; chỉ số mảng == targetIndex trong targets.mind */
  pages: PageContent[];
  /** File dữ liệu nhận diện (bản nén gzip nằm cạnh với đuôi .gz) */
  imageTargetSrc?: string;
  /** % tải dữ liệu nhận diện (0–100) */
  onProgress?: (percent: number) => void;
  /** Camera + AI đã sẵn sàng, bắt đầu quét */
  onReady?: () => void;
  /** Camera nhận diện đúng một trang trong sách */
  onTargetFound?: (targetIndex: number) => void;
  /** Mất dấu trang (che khuất / rời khỏi khung hình) */
  onTargetLost?: (targetIndex: number) => void;
  onError?: (message: string) => void;
}

interface TargetRuntime {
  targetIndex: number;
  anchor: import('mind-ar/dist/mindar-image-three.prod.js').MindARAnchor;
  placement: THREE.Group;
  spin: THREE.Group;
  relief: FigureRelief | null;
  built: boolean;
  foundAt: number;
}

/**
 * MindAR so khớp camera với TẤT CẢ ảnh trong .mind ở mỗi khung hình và dừng ở kết quả đầu tiên
 * (kể cả khớp nhầm) → với cả cuốn sách sẽ chậm, và các trang đứng sau dễ bị "bỏ đói".
 * Ta chỉ cho nó thử một cửa sổ nhỏ mỗi khung hình và xoay vòng qua các khung kế tiếp:
 * khung hình nhẹ, vẫn quét hết sách chỉ sau vài khung hình, không trang nào bị bỏ đói.
 */
const MATCH_WINDOW = 6;

interface PatchableController {
  _workerMatch?: (featurePoints: unknown, targetIndexes: number[]) => Promise<unknown>;
}

function limitMatchingWindow(controller: PatchableController) {
  const original = controller._workerMatch;
  if (typeof original !== 'function') return; // phiên bản MindAR khác → giữ hành vi mặc định
  let cursor = 0;
  controller._workerMatch = (featurePoints, targetIndexes) => {
    const n = targetIndexes.length;
    // Bộ đếm khung hình đã thử so khớp — chỉ phục vụ đo hiệu năng khi debug
    (window as unknown as { __autoARMatchFrames?: number }).__autoARMatchFrames =
      ((window as unknown as { __autoARMatchFrames?: number }).__autoARMatchFrames ?? 0) + 1;
    if (n <= MATCH_WINDOW) return original.call(controller, featurePoints, targetIndexes);
    const subset: number[] = [];
    for (let k = 0; k < MATCH_WINDOW; k++) subset.push(targetIndexes[(cursor + k) % n]);
    cursor = (cursor + MATCH_WINDOW) % n;
    return original.call(controller, featurePoints, subset);
  };
}

const LIFT = 0.12; // độ nổi của tấm hình khỏi mặt trang (đơn vị = chiều rộng hình)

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

/**
 * Tải dữ liệu nhận diện. File đóng gói ở dạng .gz (≈10 MB thay vì ≈25 MB) và được giải nén
 * ngay trên trình duyệt, rồi đưa cho MindAR qua blob URL.
 */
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
  // Dự phòng: trình duyệt cũ / không có bản .gz → dùng file .mind thường nếu có
  return { url: src, release: () => undefined };
}

/** Khung viền xanh bám đúng mép trang để người dùng thấy "đã khoá" trang. */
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
  group.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1, aspect),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.07,
        depthWrite: false,
      })
    )
  );
  return group;
}

export default function ARImageScanner({
  pages,
  imageTargetSrc = '/ar/targets.mind',
  onProgress,
  onReady,
  onTargetFound,
  onTargetLost,
  onError,
}: ARImageScannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef(pages);
  const callbacksRef = useRef({ onProgress, onReady, onTargetFound, onTargetLost, onError });

  // Luôn giữ callback mới nhất mà KHÔNG khởi tạo lại camera
  useEffect(() => {
    pagesRef.current = pages;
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
            'Trình duyệt chặn camera vì trang không chạy HTTPS. Hãy mở bằng link https:// (ngrok / Vercel) thay vì http://.'
          );
        }

        const pageList = pagesRef.current;
        const targets = await loadTargets(imageTargetSrc, (p) => callbacksRef.current.onProgress?.(p));
        releaseTargets = targets.release;
        if (disposed) {
          releaseTargets();
          return;
        }

        // Chỉ nạp MindAR ở phía client (tránh lỗi SSR của Next.js)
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
          missTolerance: 10, // giữ mô hình ổn định khi tay rung nhẹ
        });
        // controller chỉ được MindAR tạo bên trong start() → bắt ngay lúc nó được gán để cài cửa sổ so khớp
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
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // nhẹ máy trên mobile

        scene.add(new THREE.AmbientLight(0xffffff, 1.2));
        const sun = new THREE.DirectionalLight(0xffffff, 1.6);
        sun.position.set(0.6, 1.2, 2);
        scene.add(sun);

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
          runtimes.forEach((rt) => rt.relief?.dispose());
          frames.forEach((frame) => disposeObject3D(frame));
          renderer.dispose();
          renderer.forceContextLoss();
          container.replaceChildren();
          releaseTargets?.();
        };

        // Chỉ dựng phù điêu 3D ở lần đầu một hình được nhận ra → khởi động nhanh dù có nhiều hình
        const buildContent = async (rt: TargetRuntime) => {
          if (rt.built) return;
          rt.built = true;
          const page = pageList[rt.targetIndex];
          try {
            const relief = await createFigureRelief(page.figureSrc, page.aspect);
            if (disposed) {
              relief.dispose();
              return;
            }
            rt.relief = relief;
            rt.spin.add(relief.root);
          } catch (err) {
            console.warn('[AutoAR] Không tải được ảnh hình', page.figureSrc, err);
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
          const spin = new THREE.Group();
          placement.add(spin);
          anchor.group.add(placement);

          const rt: TargetRuntime = {
            targetIndex: page.targetIndex,
            anchor,
            placement,
            spin,
            relief: null,
            built: false,
            foundAt: 0,
          };
          anchor.onTargetFound = () => {
            rt.foundAt = -1; // vòng lặp render sẽ gán thời điểm thật → chạy lại hiệu ứng "nổi lên"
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
          for (const rt of runtimes) {
            if (!rt.anchor.group.visible) continue;
            if (rt.foundAt < 0) rt.foundAt = t;
            const k = Math.min(1, (t - rt.foundAt) / 0.6);
            const pop = easeOutBack(k);
            rt.placement.scale.setScalar(Math.max(0.001, pop));
            rt.placement.position.z = LIFT * Math.min(1, pop); // tấm hình nổi dần lên khỏi trang
            rt.spin.rotation.y = Math.sin(t * 0.8) * 0.3; // lắc nhẹ để thấy độ sâu
            rt.spin.rotation.x = Math.sin(t * 0.6) * 0.1;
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
