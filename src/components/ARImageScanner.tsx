'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { MindARAnchor, MindARController } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { PageContent } from '@/data/arVocabulary';
import {
  describeCameraError,
  startManagedCamera,
  type CameraCapabilitiesInfo,
  type ManagedCameraSession,
} from '@/lib/ar/cameraManager';
import {
  AR_TRACKING_CONFIG,
  disposeMindARResources,
  enhanceMindARController,
  PoseStabilizer,
  type ControllerEnhancementHandle,
} from '@/lib/ar/mindarOptimizer';
import { loadARModel } from '@/lib/createARModels';
import type { ARModelRig } from '@/lib/models/modelUtils';

export interface ARCameraControls {
  setTorch: (enabled: boolean) => Promise<boolean>;
  refocus: () => Promise<boolean>;
}

export interface ARRuntimeMetrics {
  renderFps: number;
  trackingFps: number;
  cameraWidth: number;
  cameraHeight: number;
  residentModels: number;
}

export interface ARImageScannerProps {
  /** Danh sách sơ đồ từ vựng; chỉ số mảng == targetIndex trong targets.mind.gz */
  pages: PageContent[];
  /** Bộ phận đang được chọn trên thẻ từ vựng để tô sáng / biến hình mô hình 3D trực tiếp */
  activeHighlight?: string;
  /** File dữ liệu nhận diện (bản nén gzip nằm cạnh với đuôi .gz) */
  imageTargetSrc?: string;
  /** Gợi ý ưu tiên nhận diện trước một targetIndex cụ thể (tùy chọn) */
  preferredTargetIndex?: number | null;
  /** % tải dữ liệu nhận diện (0–100) */
  onProgress?: (percent: number) => void;
  /** Camera + AI đã sẵn sàng, bắt đầu quét */
  onReady?: () => void;
  /** Trả thông tin camera & điều khiển đèn flash / lấy nét */
  onCameraReady?: (info: CameraCapabilitiesInfo, controls: ARCameraControls) => void;
  /** Camera bị gián đoạn (cuộc gọi / chuyển ứng dụng / WebGL context lost) */
  onCameraInterrupted?: (reason: string) => void;
  /** Cập nhật thông số hiệu năng thời gian thực (~1 lần/giây) */
  onMetrics?: (metrics: ARRuntimeMetrics) => void;
  /** Camera nhận diện đúng một sơ đồ từ vựng trong sách */
  onTargetFound?: (targetIndex: number) => void;
  /** Mất dấu trang (che khuất / rời khỏi khung hình) */
  onTargetLost?: (targetIndex: number) => void;
  onError?: (message: string) => void;
}

interface TargetRuntime {
  targetIndex: number;
  page: PageContent;
  anchor: MindARAnchor;
  stabilizedGroup: THREE.Group;
  stabilizer: PoseStabilizer;
  placement: THREE.Group;
  tilt: THREE.Group;
  spin: THREE.Group;
  frame: THREE.Group | null;
  rig: ARModelRig | null;
  built: boolean;
  building: boolean;
  foundAt: number;
  lastUsedAt: number;
}

/** Độ nổi của mô hình 3D khỏi mặt phẳng ảnh PDF (đơn vị = chiều rộng ảnh target) */
const FLOAT_HEIGHT_Z = 0.24;

/** Giới hạn số mô hình 3D giữ đồng thời trong VRAM (LRU) để tối ưu bộ nhớ khi quét nhiều ảnh trên mobile */
const MAX_RESIDENT_MODELS = 4;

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
      if (!mat) return;
      Object.values(mat).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose();
      });
      mat.dispose();
    });
  });
}

async function loadTargets(
  src: string,
  signal: AbortSignal,
  onProgress?: (percent: number) => void
): Promise<{ url: string; release: () => void }> {
  const res = await fetch(`${src}.gz`, { signal });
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
  preferredTargetIndex = null,
  onProgress,
  onReady,
  onCameraReady,
  onCameraInterrupted,
  onMetrics,
  onTargetFound,
  onTargetLost,
  onError,
}: ARImageScannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef(pages);
  const highlightRef = useRef<string | undefined>(activeHighlight);
  const enhancerRef = useRef<ControllerEnhancementHandle | null>(null);
  const cameraSessionRef = useRef<ManagedCameraSession | null>(null);
  const callbacksRef = useRef({
    onProgress,
    onReady,
    onCameraReady,
    onCameraInterrupted,
    onMetrics,
    onTargetFound,
    onTargetLost,
    onError,
  });

  const [focusPulse, setFocusPulse] = useState<{ x: number; y: number; key: number } | null>(null);

  // Đồng bộ highlight & callback mới nhất vào render loop mà KHÔNG khởi tạo lại camera
  useEffect(() => {
    pagesRef.current = pages;
    highlightRef.current = activeHighlight;
    callbacksRef.current = {
      onProgress,
      onReady,
      onCameraReady,
      onCameraInterrupted,
      onMetrics,
      onTargetFound,
      onTargetLost,
      onError,
    };
  });

  useEffect(() => {
    enhancerRef.current?.setPreferredTarget(preferredTargetIndex ?? null);
  }, [preferredTargetIndex]);

  const handleTapToFocus = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const session = cameraSessionRef.current;
    if (!session || !session.isAlive()) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setFocusPulse({ x, y, key: Date.now() });
    void session.refocus();
    window.setTimeout(() => {
      setFocusPulse((prev) => (prev && Date.now() - prev.key >= 650 ? null : prev));
    }, 700);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let teardown: (() => void) | null = null;
    const abortController = new AbortController();

    const run = async () => {
      let releaseTargets: (() => void) | null = null;

      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            'Trình duyệt chặn camera vì trang không chạy HTTPS. Hãy mở bằng link https:// (Vercel hoặc ngrok) thay vì http://.'
          );
        }

        const pageList = pagesRef.current;
        const targets = await loadTargets(imageTargetSrc, abortController.signal, (p) =>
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
          ...AR_TRACKING_CONFIG,
          uiLoading: 'no',
          uiScanning: 'no',
          uiError: 'no',
        });

        // Ẩn lớp CSS3DRenderer không sử dụng của MindAR để tránh tốn lớp DOM/compositor thừa
        if (mindar.cssRenderer?.domElement) {
          mindar.cssRenderer.domElement.style.display = 'none';
          mindar.cssRenderer.domElement.style.pointerEvents = 'none';
        }

        // Gắn trình quản lý camera tối ưu (720p@30fps, lấy nét liên tục, xử lý gián đoạn & đèn flash)
        mindar._startVideo = async () => {
          const session = await startManagedCamera({
            container,
            environmentDeviceId: mindar.environmentDeviceId,
            onInterrupted: (reason) => {
              if (!disposed) callbacksRef.current.onCameraInterrupted?.(reason);
            },
          });
          cameraSessionRef.current = session;
          mindar.video = session.video;
        };

        // Gắn bộ tối ưu MindAR Controller ngay khi _startAR() khởi tạo controller
        let controllerRef: MindARController | undefined;
        let enhancer: ControllerEnhancementHandle | null = null;
        Object.defineProperty(mindar, 'controller', {
          configurable: true,
          get: () => controllerRef,
          set: (value: MindARController | undefined) => {
            controllerRef = value;
            if (value) {
              enhancer = enhanceMindARController(value);
              enhancer.setPreferredTarget(preferredTargetIndex ?? null);
              enhancerRef.current = enhancer;
            }
          },
        });

        const { renderer, scene, camera } = mindar;
        const isCoarseMobile =
          typeof window !== 'undefined' &&
          Boolean(window.matchMedia?.('(pointer: coarse)').matches);
        // Mobile Retina (DPR 2-3): giới hạn 1.5 giảm ~44% tải fragment shader, nhường GPU cho MindAR WebGL
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarseMobile ? 1.5 : 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        // Hệ thống ánh sáng studio 3 điểm giúp mô hình 3D kim loại & kính nổi khối
        scene.add(new THREE.AmbientLight(0xffffff, 0.85));
        scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.8));

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
        keyLight.position.set(1.2, 2.0, 2.6);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
        rimLight.position.set(-1.6, 1.2, -1.2);
        scene.add(rimLight);

        const runtimes: TargetRuntime[] = [];

        // Quản lý bộ nhớ LRU: chỉ giữ tối đa MAX_RESIDENT_MODELS mô hình 3D đang dùng gần nhất trong VRAM
        const evictOldRigsIfNeeded = (keepIndex: number) => {
          const builtOffscreen = runtimes
            .filter((r) => r.built && r.rig && r.targetIndex !== keepIndex && !r.anchor.group.visible)
            .sort((a, b) => a.lastUsedAt - b.lastUsedAt);

          let residentCount = runtimes.filter((r) => r.built && r.rig).length;
          while (residentCount > MAX_RESIDENT_MODELS && builtOffscreen.length > 0) {
            const victim = builtOffscreen.shift()!;
            if (victim.rig) {
              victim.spin.remove(victim.rig.root);
              victim.rig.dispose();
              victim.rig = null;
            }
            victim.built = false;
            residentCount -= 1;
          }
        };

        const buildContent = async (rt: TargetRuntime) => {
          rt.lastUsedAt = performance.now();
          if (rt.built || rt.building) return;
          rt.building = true;
          try {
            const rig = await loadARModel(rt.page.modelType, rt.page.glbUrl);
            if (disposed) {
              rig.dispose();
              return;
            }
            rt.rig = rig;
            rt.built = true;
            rt.spin.add(rig.root);
            evictOldRigsIfNeeded(rt.targetIndex);
          } catch (err) {
            console.warn('[AutoAR] Lỗi dựng mô hình 3D:', rt.page.modelType, err);
          } finally {
            rt.building = false;
          }

          if (!rt.frame) {
            const dim = mindar.controller?.markerDimensions?.[rt.targetIndex];
            const aspect = dim ? dim[1] / dim[0] : rt.page.aspect;
            const frame = createTargetFrame(aspect);
            rt.frame = frame;
            rt.stabilizedGroup.add(frame);
          }
        };

        for (const page of pageList) {
          const anchor = mindar.addAnchor(page.targetIndex);
          const stabilizedGroup = new THREE.Group();
          stabilizedGroup.visible = false;
          scene.add(stabilizedGroup);

          const placement = new THREE.Group();
          placement.scale.setScalar(0.001);

          // Nghiêng nhẹ khối 3D về phía người xem để khi quét màn hình laptop / sách đặt phẳng đều thấy góc 3/4 nổi khối
          const tilt = new THREE.Group();
          tilt.rotation.x = page.modelType === 'instrumentPanel' ? 0.14 : 0.34;
          const spin = new THREE.Group();
          tilt.add(spin);
          placement.add(tilt);
          stabilizedGroup.add(placement);

          const rt: TargetRuntime = {
            targetIndex: page.targetIndex,
            page,
            anchor,
            stabilizedGroup,
            stabilizer: new PoseStabilizer(),
            placement,
            tilt,
            spin,
            frame: null,
            rig: null,
            built: false,
            building: false,
            foundAt: 0,
            lastUsedAt: 0,
          };

          anchor.onTargetFound = () => {
            rt.foundAt = -1;
            rt.lastUsedAt = performance.now();
            rt.stabilizer.reset();
            enhancer?.notifyTargetFound(page.targetIndex);
            void buildContent(rt);
            callbacksRef.current.onTargetFound?.(page.targetIndex);
          };

          anchor.onTargetLost = () => {
            rt.stabilizedGroup.visible = false;
            rt.stabilizer.reset();
            enhancer?.notifyTargetLost(page.targetIndex);
            callbacksRef.current.onTargetLost?.(page.targetIndex);
          };

          runtimes.push(rt);
        }

        // Vòng lặp render tối ưu: bỏ qua GPU render khi đang quét trống (nhường toàn bộ GPU cho MindAR TFJS)
        const clock = new THREE.Clock();
        let canvasCleared = true;
        let renderFrames = 0;
        let lastMetricsTime = performance.now();
        let lastTrackedFrames = 0;
        let loopActive = false;

        const renderFrame = () => {
          const dt = Math.min(0.05, Math.max(0.001, clock.getDelta()));
          const t = clock.elapsedTime;
          const currentHighlight = highlightRef.current;

          let anyVisible = false;
          for (let i = 0; i < runtimes.length; i++) {
            const rt = runtimes[i];
            if (!rt.anchor.group.visible) {
              if (rt.stabilizedGroup.visible) rt.stabilizedGroup.visible = false;
              continue;
            }

            const validPose = rt.stabilizer.update(rt.anchor.group.matrix, dt, rt.stabilizedGroup);
            rt.stabilizedGroup.visible = validPose;
            if (!validPose) continue;

            anyVisible = true;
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

            // Chạy hoạt ảnh cơ khí + tô sáng bộ phận
            rt.rig?.update(t, currentHighlight);
          }

          if (anyVisible) {
            renderer.render(scene, camera);
            canvasCleared = false;
            renderFrames += 1;
          } else if (!canvasCleared) {
            renderer.clear();
            canvasCleared = true;
          }

          // Báo cáo thông số FPS/Tracking mỗi ~1 giây nếu có listener
          const now = performance.now();
          if (now - lastMetricsTime >= 1000) {
            const elapsedSec = (now - lastMetricsTime) / 1000;
            const totalTracked = enhancer?.getProcessedFrameCount() ?? 0;
            const trackingFps = Math.round((totalTracked - lastTrackedFrames) / elapsedSec);
            const renderFps = Math.round(renderFrames / elapsedSec);
            lastTrackedFrames = totalTracked;
            renderFrames = 0;
            lastMetricsTime = now;

            callbacksRef.current.onMetrics?.({
              renderFps,
              trackingFps,
              cameraWidth: cameraSessionRef.current?.info.width ?? 0,
              cameraHeight: cameraSessionRef.current?.info.height ?? 0,
              residentModels: runtimes.filter((r) => r.built && r.rig).length,
            });
          }
        };

        const startRenderLoop = () => {
          if (loopActive || disposed) return;
          loopActive = true;
          clock.getDelta();
          renderer.setAnimationLoop(renderFrame);
        };

        const stopRenderLoop = () => {
          if (!loopActive) return;
          loopActive = false;
          renderer.setAnimationLoop(null);
        };

        // Xử lý chuyển tab / khóa màn hình di động (tránh hao pin & kẹt camera khi quay lại)
        const handleVisibilityChange = () => {
          if (disposed) return;
          if (document.hidden) {
            stopRenderLoop();
            try {
              mindar.controller?.stopProcessVideo();
            } catch {
              /* ignore */
            }
          } else {
            const activeCam = cameraSessionRef.current;
            if (!activeCam?.isAlive()) {
              callbacksRef.current.onCameraInterrupted?.(
                'Camera đã tạm ngắt khi chuyển ứng dụng. Bấm để kết nối lại.'
              );
              return;
            }
            void activeCam.video.play().catch(() => undefined);
            try {
              if (mindar.controller && !mindar.controller.processingVideo && mindar.video) {
                mindar.controller.processVideo(mindar.video);
              }
            } catch {
              /* ignore */
            }
            startRenderLoop();
          }
        };

        // Đồng bộ lại kích thước & FOV khi xoay màn hình điện thoại (ResizeObserver + orientationchange)
        let resizeTimer: number | null = null;
        const scheduleResize = () => {
          if (disposed || !mindar.video || !mindar.controller) return;
          if (resizeTimer !== null) window.clearTimeout(resizeTimer);
          resizeTimer = window.setTimeout(() => {
            resizeTimer = null;
            if (!disposed && mindar.video && mindar.controller) {
              try {
                mindar.resize();
              } catch {
                /* ignore */
              }
            }
          }, 80);
        };

        const ro = new ResizeObserver(scheduleResize);
        ro.observe(container);

        // Xử lý mất WebGL Context trên mobile khi thiếu RAM
        const handleContextLost = (ev: Event) => {
          ev.preventDefault();
          stopRenderLoop();
          if (!disposed) {
            callbacksRef.current.onCameraInterrupted?.(
              'Trình duyệt vừa giải phóng bộ nhớ đồ hoạ WebGL. Bấm để khởi động lại AR.'
            );
          }
        };
        const handleContextRestored = () => {
          if (!disposed && !document.hidden) startRenderLoop();
        };

        renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('orientationchange', scheduleResize);

        teardown = () => {
          if (resizeTimer !== null) window.clearTimeout(resizeTimer);
          ro.disconnect();
          document.removeEventListener('visibilitychange', handleVisibilityChange);
          window.removeEventListener('orientationchange', scheduleResize);
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
          renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
          stopRenderLoop();
          disposeMindARResources(mindar);
          cameraSessionRef.current?.stop();
          cameraSessionRef.current = null;
          enhancerRef.current = null;
          runtimes.forEach((rt) => {
            rt.rig?.dispose();
            rt.rig = null;
            if (rt.frame) {
              disposeObject3D(rt.frame);
              rt.frame = null;
            }
          });
          renderer.dispose();
          renderer.forceContextLoss();
          container.replaceChildren();
          releaseTargets?.();
        };

        startRenderLoop();
        await mindar.start();
        if (disposed) {
          teardown();
          teardown = null;
          return;
        }

        const activeSession = cameraSessionRef.current;
        if (activeSession) {
          callbacksRef.current.onCameraReady?.(activeSession.info, {
            setTorch: activeSession.setTorch,
            refocus: activeSession.refocus,
          });
        }
        callbacksRef.current.onReady?.();
      } catch (err) {
        if (disposed || (err instanceof DOMException && err.name === 'AbortError')) {
          releaseTargets?.();
          cameraSessionRef.current?.stop();
          cameraSessionRef.current = null;
          return;
        }
        console.error('[AutoAR]', err);
        if (teardown) {
          teardown();
          teardown = null;
        } else {
          cameraSessionRef.current?.stop();
          cameraSessionRef.current = null;
          releaseTargets?.();
        }
        if (!disposed) callbacksRef.current.onError?.(describeCameraError(err));
      }
    };

    void run();

    return () => {
      disposed = true;
      abortController.abort();
      teardown?.();
      teardown = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageTargetSrc]);

  return (
    <div onClick={handleTapToFocus} className="relative h-full w-full">
      <div ref={containerRef} className="mindar-container" aria-label="Khung camera AR" />
      {focusPulse && (
        <span
          key={focusPulse.key}
          aria-hidden
          style={{ left: focusPulse.x, top: focusPulse.y }}
          className="pointer-events-none absolute z-20 h-14 w-14 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-cyan-300/80"
        />
      )}
    </div>
  );
}
