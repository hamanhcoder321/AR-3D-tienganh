'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { MindARAnchor, MindARController } from 'mind-ar/dist/mindar-image-three.prod.js';
import {
  AR_PATHS,
  AR_SCANNER_CONFIG,
  AR_TRACKING_CONFIG,
  DEFAULT_HANDBOOK_ID,
} from '@/lib/constants/ar-config';
import type { PageContent, VocabItem } from '@/lib/constants/vocabulary';
import {
  buildARPageContentBundle,
  createCSS2DOverlay,
  type ARPageContentBundle,
} from '@/lib/ar/arContentRenderer';
import {
  describeCameraError,
  startManagedCamera,
  type CameraCapabilitiesInfo,
  type ManagedCameraSession,
} from '@/lib/ar/cameraManager';
import { ARContentManager } from '@/lib/ar/contentManager';
import {
  disposeMindARResources,
  enhanceMindARController,
  PoseStabilizer,
  type ControllerEnhancementHandle,
} from '@/lib/ar/mindarOptimizer';
import { setupStudioLighting } from '@/lib/models/modelFactory';

export interface ARCameraControls {
  setTorch: (enabled: boolean) => Promise<boolean>;
  refocus: () => Promise<boolean>;
}

export interface ARImageScannerProps {
  /** Danh sách sơ đồ từ vựng; chỉ số mảng == targetIndex trong targets.mind.gz */
  pages: PageContent[];
  /** AR Content Manager ánh xạ nội dung đa phương tiện & mô hình 3D theo từng trang sách */
  contentManager?: ARContentManager | null;
  /** Bộ phận đang được chọn trên thẻ từ vựng để tô sáng / biến hình mô hình 3D trực tiếp */
  activeHighlight?: string;
  /** Mục từ vựng đang chọn để gắn nhãn 2D CSS2DObject trực tiếp lên bộ phận 3D */
  activeVocab?: VocabItem | null;
  /** Bật/tắt nhãn 2D nổi gắn trên mô hình 3D (mặc định true) */
  showCallout?: boolean;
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
  /** Nhóm chịu thao tác chạm xoay 360° & chụm phóng to/thu nhỏ — độc lập hoàn toàn với MindAR tracking */
  interactionGroup: THREE.Group;
  overlayHolder: THREE.Group;
  frame: THREE.Group | null;
  bundle: ARPageContentBundle | null;
  loadAbort: AbortController | null;
  built: boolean;
  building: boolean;
  foundAt: number;
  lastUsedAt: number;
  /** Thời điểm tạm mất dấu (0 nếu đang bám tốt) — giữ mượt khung hình chống chớp tắt khi tay rung */
  lostAt: number;
}

/** Khoảng đệm giữ mượt mô hình 3D & nhãn 2D khi camera mất tracking thoáng qua (ms) */
const TRACKING_HOLD_MS = 450;

const {
  MAX_RESIDENT_MODELS,
  MIN_USER_SCALE,
  MAX_USER_SCALE,
  AUTO_ROTATE_RESUME_DELAY_MS,
} = AR_SCANNER_CONFIG;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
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

export default function ARImageScanner({
  pages,
  contentManager,
  activeHighlight,
  activeVocab = null,
  showCallout = true,
  imageTargetSrc = AR_PATHS.TARGETS_MIND,
  preferredTargetIndex = null,
  onProgress,
  onReady,
  onCameraReady,
  onCameraInterrupted,
  onTargetFound,
  onTargetLost,
  onError,
}: ARImageScannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const touchSurfaceRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef(pages);
  const contentManagerRef = useRef<ARContentManager | null>(contentManager ?? null);
  const highlightRef = useRef<string | undefined>(activeHighlight);
  const activeVocabRef = useRef<VocabItem | null>(activeVocab);
  const showCalloutRef = useRef<boolean>(showCallout);
  const runtimesRef = useRef<TargetRuntime[]>([]);
  const enhancerRef = useRef<ControllerEnhancementHandle | null>(null);
  const cameraSessionRef = useRef<ManagedCameraSession | null>(null);
  const activeTargetIndexRef = useRef<number>(-1);

  // Trạng thái chạm xoay 360° có quán tính & chụm 2 ngón phóng to/thu nhỏ
  const interactionRef = useRef({
    rotX: 0,
    rotY: 0,
    velX: 0,
    velY: 0,
    scale: 1,
    dragging: false,
    lastInteractAt: 0,
  });

  const callbacksRef = useRef({
    onProgress,
    onReady,
    onCameraReady,
    onCameraInterrupted,
    onTargetFound,
    onTargetLost,
    onError,
  });

  const [focusPulse, setFocusPulse] = useState<{ x: number; y: number; key: number } | null>(null);

  // Đồng bộ props mới nhất vào render loop mà KHÔNG khởi tạo lại camera
  useEffect(() => {
    pagesRef.current = pages;
    contentManagerRef.current = contentManager ?? null;
    highlightRef.current = activeHighlight;
    activeVocabRef.current = activeVocab;
    showCalloutRef.current = showCallout;
    callbacksRef.current = {
      onProgress,
      onReady,
      onCameraReady,
      onCameraInterrupted,
      onTargetFound,
      onTargetLost,
      onError,
    };

    const activeIdx = activeTargetIndexRef.current;
    for (const rt of runtimesRef.current) {
      if (!rt.bundle) continue;
      rt.bundle.setCalloutVisible(showCallout);
      if (rt.targetIndex === activeIdx) {
        rt.bundle.setActiveCallout(activeVocab ?? rt.page.vocabulary[0] ?? null);
      }
    }
  });

  useEffect(() => {
    enhancerRef.current?.setPreferredTarget(preferredTargetIndex ?? null);
  }, [preferredTargetIndex]);

  // Lớp bắt cử chỉ cảm ứng native ({ passive: false }) đảm bảo xoay 360° & chụm zoom mượt 100% trên Safari iOS & Chrome Android
  useEffect(() => {
    const surface = touchSurfaceRef.current;
    if (!surface) return;

    let mode: 'none' | 'drag' | 'pinch' = 'none';
    let lastX = 0;
    let lastY = 0;
    let totalMove = 0;
    let pinchStartDist = 1;
    let pinchStartScale = 1;
    let lastTapAt = 0;
    let mouseDown = false;

    const triggerFocus = (clientX: number, clientY: number) => {
      const session = cameraSessionRef.current;
      if (!session || !session.isAlive()) return;
      const rect = surface.getBoundingClientRect();
      const key = Date.now();
      setFocusPulse({ x: clientX - rect.left, y: clientY - rect.top, key });
      void session.refocus();
      window.setTimeout(() => {
        setFocusPulse((prev) => (prev && prev.key === key ? null : prev));
      }, 650);
    };

    const resetRotationAndScale = () => {
      const u = interactionRef.current;
      u.rotX = 0;
      u.rotY = 0;
      u.velX = 0;
      u.velY = 0;
      u.scale = 1;
      u.lastInteractAt = 0;
    };

    const touchDist = (t0: Touch, t1: Touch) =>
      Math.max(1, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        mode = 'drag';
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
        totalMove = 0;
        interactionRef.current.velX = 0;
        interactionRef.current.velY = 0;
      } else if (e.touches.length >= 2) {
        mode = 'pinch';
        pinchStartDist = touchDist(e.touches[0], e.touches[1]);
        pinchStartScale = interactionRef.current.scale;
        interactionRef.current.dragging = true;
        interactionRef.current.lastInteractAt = performance.now();
        e.preventDefault();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (activeTargetIndexRef.current < 0) return;

      if (e.touches.length >= 2) {
        if (mode !== 'pinch') {
          mode = 'pinch';
          pinchStartDist = touchDist(e.touches[0], e.touches[1]);
          pinchStartScale = interactionRef.current.scale;
        }
        e.preventDefault();
        const dist = touchDist(e.touches[0], e.touches[1]);
        interactionRef.current.scale = clamp(
          pinchStartScale * (dist / pinchStartDist),
          MIN_USER_SCALE,
          MAX_USER_SCALE
        );
        interactionRef.current.dragging = true;
        interactionRef.current.lastInteractAt = performance.now();
        return;
      }

      if (mode === 'drag' && e.touches.length === 1) {
        const tx = e.touches[0].clientX;
        const ty = e.touches[0].clientY;
        const dx = tx - lastX;
        const dy = ty - lastY;
        lastX = tx;
        lastY = ty;
        totalMove += Math.hypot(dx, dy);

        if (totalMove > 4) {
          e.preventDefault();
          const u = interactionRef.current;
          const stepY = dx * 0.015;
          const stepX = dy * 0.012;
          u.rotY += stepY;
          u.rotX += stepX;
          u.velY = stepY;
          u.velX = stepX;
          u.dragging = true;
          u.lastInteractAt = performance.now();
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        // Chuyển từ 2 ngón về 1 ngón mượt mà không nhảy góc
        mode = 'drag';
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
        totalMove = 10;
        return;
      }

      if (e.touches.length === 0) {
        const wasTap = mode === 'drag' && totalMove <= 8;
        mode = 'none';
        interactionRef.current.dragging = false;

        if (wasTap) {
          const now = performance.now();
          if (activeTargetIndexRef.current >= 0 && now - lastTapAt < 300) {
            // Chạm đúp để đặt lại góc xoay & kích thước mặc định
            resetRotationAndScale();
            lastTapAt = 0;
          } else {
            lastTapAt = now;
            const changed = e.changedTouches[0];
            if (changed) triggerFocus(changed.clientX, changed.clientY);
          }
        }
      }
    };

    // Hỗ trợ kéo xoay 360° & cuộn zoom bằng chuột trên laptop/desktop
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      mouseDown = true;
      lastX = e.clientX;
      lastY = e.clientY;
      totalMove = 0;
      interactionRef.current.velX = 0;
      interactionRef.current.velY = 0;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!mouseDown || activeTargetIndexRef.current < 0) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalMove += Math.hypot(dx, dy);
      if (totalMove > 4) {
        const u = interactionRef.current;
        const stepY = dx * 0.013;
        const stepX = dy * 0.011;
        u.rotY += stepY;
        u.rotX += stepX;
        u.velY = stepY;
        u.velX = stepX;
        u.dragging = true;
        u.lastInteractAt = performance.now();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (!mouseDown) return;
      mouseDown = false;
      interactionRef.current.dragging = false;
      if (totalMove <= 6) {
        triggerFocus(e.clientX, e.clientY);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (activeTargetIndexRef.current < 0) return;
      e.preventDefault();
      interactionRef.current.scale = clamp(
        interactionRef.current.scale - e.deltaY * 0.001,
        MIN_USER_SCALE,
        MAX_USER_SCALE
      );
      interactionRef.current.lastInteractAt = performance.now();
    };

    surface.addEventListener('touchstart', onTouchStart, { passive: false });
    surface.addEventListener('touchmove', onTouchMove, { passive: false });
    surface.addEventListener('touchend', onTouchEnd, { passive: true });
    surface.addEventListener('touchcancel', onTouchEnd, { passive: true });
    surface.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    surface.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      surface.removeEventListener('touchstart', onTouchStart);
      surface.removeEventListener('touchmove', onTouchMove);
      surface.removeEventListener('touchend', onTouchEnd);
      surface.removeEventListener('touchcancel', onTouchEnd);
      surface.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      surface.removeEventListener('wheel', onWheel);
    };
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
        const resolvedManager =
          contentManagerRef.current ??
          ARContentManager.fromPages(pageList, DEFAULT_HANDBOOK_ID, imageTargetSrc);
        contentManagerRef.current = resolvedManager;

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

        // Ẩn lớp CSS3DRenderer không sử dụng của MindAR
        if (mindar.cssRenderer?.domElement) {
          mindar.cssRenderer.domElement.style.display = 'none';
          mindar.cssRenderer.domElement.style.pointerEvents = 'none';
        }

        // Trình quản lý camera tối ưu (720p@30fps, lấy nét liên tục, xử lý gián đoạn & đèn flash)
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
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarseMobile ? 1.5 : 2));

        // Ánh sáng studio PBR (PMREMGenerator + RoomEnvironment) + đổ bóng mềm cân bằng exposure cho mobile
        const studioLighting = setupStudioLighting(renderer, scene, {
          enableShadows: true,
          shadowMapSize: isCoarseMobile ? 512 : 1024,
          exposure: 1.05,
        });

        // Lớp phủ nhãn gọi tên bộ phận 2D (CSS2DRenderer) neo trực tiếp trong không gian 3D
        const css2d = createCSS2DOverlay(container, 3);
        css2d.setVisible(false);

        const runtimes: TargetRuntime[] = [];
        runtimesRef.current = runtimes;

        // Quản lý bộ nhớ LRU: tự động giải phóng tài nguyên trang cũ khi vượt quá MAX_RESIDENT_MODELS
        const evictOldBundlesIfNeeded = (keepIndex: number) => {
          const offscreen = runtimes
            .filter((r) => r.built && r.bundle && r.targetIndex !== keepIndex && !r.anchor.group.visible)
            .sort((a, b) => a.lastUsedAt - b.lastUsedAt);

          let residentCount = runtimes.filter((r) => r.built && r.bundle).length;
          while (residentCount > MAX_RESIDENT_MODELS && offscreen.length > 0) {
            const victim = offscreen.shift()!;
            if (victim.bundle) {
              victim.interactionGroup.remove(victim.bundle.interactiveRoot);
              victim.overlayHolder.remove(victim.bundle.overlayRoot);
              victim.bundle.dispose();
              victim.bundle = null;
            }
            victim.built = false;
            residentCount -= 1;
          }
        };

        const buildContent = async (rt: TargetRuntime) => {
          rt.lastUsedAt = performance.now();
          if (rt.built && rt.bundle) {
            rt.bundle.setTargetVisible(true);
            return;
          }
          if (rt.building) return;

          rt.building = true;
          rt.loadAbort?.abort();
          const loadAbort = new AbortController();
          rt.loadAbort = loadAbort;

          try {
            const mgr = contentManagerRef.current ?? resolvedManager;
            const pageMapping =
              mgr.getPageByTargetIndex(rt.targetIndex) ??
              mgr.getPageByTargetId(rt.page.figureId) ??
              ARContentManager.fromPages([rt.page]).getPageByTargetIndex(rt.targetIndex)!;

            const bundle = await buildARPageContentBundle(pageMapping, loadAbort.signal);
            if (disposed || loadAbort.signal.aborted) {
              bundle.dispose();
              return;
            }

            rt.bundle = bundle;
            rt.built = true;
            rt.interactionGroup.add(bundle.interactiveRoot);
            rt.overlayHolder.add(bundle.overlayRoot);
            bundle.setCalloutVisible(showCalloutRef.current);
            bundle.setActiveCallout(
              activeTargetIndexRef.current === rt.targetIndex
                ? activeVocabRef.current ?? rt.page.vocabulary[0] ?? null
                : rt.page.vocabulary[0] ?? null
            );
            bundle.setTargetVisible(rt.anchor.group.visible || rt.lostAt > 0);
            evictOldBundlesIfNeeded(rt.targetIndex);
          } catch (err) {
            if (!(err instanceof DOMException && err.name === 'AbortError')) {
              console.warn('[AutoAR] Lỗi dựng nội dung AR trang:', rt.page.figureId, err);
            }
          } finally {
            rt.building = false;
            if (rt.loadAbort === loadAbort) rt.loadAbort = null;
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

          const interactionGroup = new THREE.Group();
          const overlayHolder = new THREE.Group();
          placement.add(interactionGroup);
          placement.add(overlayHolder);
          stabilizedGroup.add(placement);

          const rt: TargetRuntime = {
            targetIndex: page.targetIndex,
            page,
            anchor,
            stabilizedGroup,
            stabilizer: new PoseStabilizer(),
            placement,
            interactionGroup,
            overlayHolder,
            frame: null,
            bundle: null,
            loadAbort: null,
            built: false,
            building: false,
            foundAt: 0,
            lastUsedAt: 0,
            lostAt: 0,
          };

          anchor.onTargetFound = () => {
            const wasHoldingSameTarget =
              activeTargetIndexRef.current === rt.targetIndex && rt.lostAt > 0;
            rt.lostAt = 0;

            // Đảm bảo chỉ hiển thị đúng 1 trang mục tiêu tại một thời điểm
            for (const other of runtimes) {
              if (other.targetIndex !== rt.targetIndex) {
                other.lostAt = 0;
                other.stabilizedGroup.visible = false;
                other.stabilizer.reset();
                other.bundle?.setTargetVisible(false);
              }
            }

            if (activeTargetIndexRef.current !== rt.targetIndex) {
              interactionRef.current.rotX = 0;
              interactionRef.current.rotY = 0;
              interactionRef.current.velX = 0;
              interactionRef.current.velY = 0;
              interactionRef.current.scale = 1;
              interactionRef.current.lastInteractAt = 0;
            }
            activeTargetIndexRef.current = rt.targetIndex;

            if (!wasHoldingSameTarget) {
              rt.foundAt = -1;
              rt.stabilizer.reset();
            }
            rt.lastUsedAt = performance.now();
            rt.bundle?.setCalloutVisible(showCalloutRef.current);
            rt.bundle?.setActiveCallout(activeVocabRef.current ?? rt.page.vocabulary[0] ?? null);
            rt.bundle?.setTargetVisible(true);
            enhancer?.notifyTargetFound(page.targetIndex);
            void buildContent(rt);
            callbacksRef.current.onTargetFound?.(page.targetIndex);
          };

          anchor.onTargetLost = () => {
            // Giữ mượt tư thế cuối trong TRACKING_HOLD_MS trước khi ẩn để tránh chớp tắt 2D/3D khi rung tay
            rt.lostAt = performance.now();
            enhancer?.notifyTargetLost(page.targetIndex);
          };

          runtimes.push(rt);
        }

        // Vòng lặp render tối ưu: bỏ qua GPU render khi đang quét trống
        const clock = new THREE.Clock();
        let canvasCleared = true;
        let loopActive = false;

        const renderFrame = () => {
          const dt = Math.min(0.05, Math.max(0.001, clock.getDelta()));
          const t = clock.elapsedTime;
          const nowMs = performance.now();
          const currentHighlight = highlightRef.current;
          const activeIdx = activeTargetIndexRef.current;

          // Quán tính mượt sau khi người dùng vuốt tay xoay 360°
          const user = interactionRef.current;
          if (!user.dragging && (Math.abs(user.velX) > 1e-4 || Math.abs(user.velY) > 1e-4)) {
            const damping = Math.pow(0.9, dt * 60);
            user.rotY += user.velY;
            user.rotX += user.velX;
            user.velY *= damping;
            user.velX *= damping;
          }
          const userRecentlyInteracted =
            user.dragging ||
            (user.lastInteractAt > 0 && nowMs - user.lastInteractAt < AUTO_ROTATE_RESUME_DELAY_MS);

          let anyVisible = false;
          for (let i = 0; i < runtimes.length; i++) {
            const rt = runtimes[i];
            const isHolding = rt.lostAt > 0 && nowMs - rt.lostAt < TRACKING_HOLD_MS;

            // Hết thời gian đệm giữ mượt sau khi mất dấu → ẩn hoàn toàn & báo onTargetLost
            if (rt.lostAt > 0 && !isHolding) {
              rt.lostAt = 0;
              rt.stabilizedGroup.visible = false;
              rt.stabilizer.reset();
              rt.bundle?.setTargetVisible(false);
              if (activeTargetIndexRef.current === rt.targetIndex) {
                activeTargetIndexRef.current = -1;
              }
              callbacksRef.current.onTargetLost?.(rt.targetIndex);
              continue;
            }

            const shouldShow =
              (rt.anchor.group.visible || isHolding) &&
              (activeIdx === -1 || activeIdx === rt.targetIndex);

            if (!shouldShow) {
              if (rt.stabilizedGroup.visible) {
                rt.stabilizedGroup.visible = false;
                rt.bundle?.setTargetVisible(false);
              }
              continue;
            }

            if (rt.anchor.group.visible) {
              const validPose = rt.stabilizer.update(rt.anchor.group.matrix, dt, rt.stabilizedGroup);
              rt.stabilizedGroup.visible = validPose;
              if (!validPose) continue;
            } else if (!rt.stabilizedGroup.visible) {
              continue;
            }

            anyVisible = true;
            if (rt.foundAt < 0) rt.foundAt = t;

            const k = Math.min(1, (t - rt.foundAt) / 0.52);
            const pop = easeOutBack(k);
            rt.placement.scale.setScalar(Math.max(0.001, pop));

            // Áp dụng xoay 360° & phóng to/thu nhỏ của người dùng độc lập với MindAR anchor
            rt.interactionGroup.rotation.x = user.rotX;
            rt.interactionGroup.rotation.y = user.rotY;
            rt.interactionGroup.scale.setScalar(user.scale);

            rt.bundle?.update(t, dt, currentHighlight, userRecentlyInteracted);
          }

          if (anyVisible) {
            renderer.render(scene, camera);
            css2d.setVisible(true);
            css2d.render(scene, camera);
            canvasCleared = false;
          } else if (!canvasCleared) {
            renderer.clear();
            css2d.setVisible(false);
            canvasCleared = true;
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

        const handleVisibilityChange = () => {
          if (disposed) return;
          if (document.hidden) {
            stopRenderLoop();
            css2d.setVisible(false);
            runtimes.forEach((rt) => rt.bundle?.setTargetVisible(false));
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

        let resizeTimer: number | null = null;
        const scheduleResize = () => {
          if (disposed || !mindar.video || !mindar.controller) return;
          if (resizeTimer !== null) window.clearTimeout(resizeTimer);
          resizeTimer = window.setTimeout(() => {
            resizeTimer = null;
            if (!disposed && mindar.video && mindar.controller) {
              try {
                mindar.resize();
                css2d.resize(container.clientWidth, container.clientHeight);
              } catch {
                /* ignore */
              }
            }
          }, 80);
        };

        const ro = new ResizeObserver(scheduleResize);
        ro.observe(container);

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
          activeTargetIndexRef.current = -1;
          runtimes.forEach((rt) => {
            rt.loadAbort?.abort();
            rt.loadAbort = null;
            rt.bundle?.dispose();
            rt.bundle = null;
            if (rt.frame) {
              disposeObject3D(rt.frame);
              rt.frame = null;
            }
          });
          runtimesRef.current = [];
          css2d.dispose();
          studioLighting.dispose();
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
        css2d.resize(container.clientWidth, container.clientHeight);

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
    <div className="relative h-full w-full select-none">
      <div ref={containerRef} className="mindar-container" aria-label="Khung camera AR" />
      {/* Lớp cảm ứng trong suốt đặt trên video/canvas để chạm xoay 360° & chụm zoom mượt trên iOS/Android */}
      <div
        ref={touchSurfaceRef}
        style={{ touchAction: 'none' }}
        className="absolute inset-0 z-[5] cursor-grab active:cursor-grabbing"
        aria-label="Chạm kéo xoay mô hình 3D 360 độ hoặc chụm hai ngón để phóng to thu nhỏ"
      />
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
