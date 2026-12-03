'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { MindARAnchor, MindARController } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { PageContent } from '@/features/vocabulary/data/arVocabulary';
import type { ARActiveContentControls } from '@/features/ar/components/ARInteractionBar';
import {
  buildARPageContentBundle,
  type ARPageContentBundle,
} from '@/features/ar/lib/arContentRenderer';
import {
  describeCameraError,
  startManagedCamera,
  type CameraCapabilitiesInfo,
  type ManagedCameraSession,
} from '@/features/ar/services/cameraManager';
import { ARContentManager } from '@/features/ar/services/contentManager';
import {
  AR_TRACKING_CONFIG,
  disposeMindARResources,
  enhanceMindARController,
  PoseStabilizer,
  type ControllerEnhancementHandle,
} from '@/features/ar/lib/mindarOptimizer';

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
  /** AR Content Manager ánh xạ nội dung đa phương tiện & mô hình 3D theo từng trang sách */
  contentManager?: ARContentManager | null;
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
  /** Trả bộ điều khiển tương tác 3D & lớp nội dung cho trang đang được nhận diện */
  onActiveContentChange?: (controls: ARActiveContentControls | null) => void;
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
  /** Nhóm chịu thao tác xoay / phóng to thu nhỏ từ cử chỉ chạm — độc lập với MindAR tracking */
  interactionGroup: THREE.Group;
  overlayHolder: THREE.Group;
  frame: THREE.Group | null;
  bundle: ARPageContentBundle | null;
  loadAbort: AbortController | null;
  built: boolean;
  building: boolean;
  foundAt: number;
  lastUsedAt: number;
}

/** Giới hạn số trang có tài nguyên 3D/media giữ đồng thời trong VRAM (LRU) trên mobile */
const MAX_RESIDENT_MODELS = 4;
const MIN_USER_SCALE = 0.5;
const MAX_USER_SCALE = 2.2;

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
  imageTargetSrc = '/ar/targets/targets.mind',
  preferredTargetIndex = null,
  onProgress,
  onReady,
  onCameraReady,
  onCameraInterrupted,
  onActiveContentChange,
  onMetrics,
  onTargetFound,
  onTargetLost,
  onError,
}: ARImageScannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef(pages);
  const contentManagerRef = useRef<ARContentManager | null>(contentManager ?? null);
  const highlightRef = useRef<string | undefined>(activeHighlight);
  const enhancerRef = useRef<ControllerEnhancementHandle | null>(null);
  const cameraSessionRef = useRef<ManagedCameraSession | null>(null);
  const activeTargetIndexRef = useRef<number>(-1);
  const runtimesRef = useRef<TargetRuntime[]>([]);

  // Trạng thái cử chỉ tương tác của người dùng (xoay 1 ngón, chụm zoom 2 ngón, cuộn chuột)
  const interactionRef = useRef({
    rotX: 0,
    rotY: 0,
    scale: 1,
    dragging: false,
  });
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureMetaRef = useRef({
    totalMove: 0,
    pinched: false,
    pinchStartDist: 0,
    pinchStartScale: 1,
  });

  const callbacksRef = useRef({
    onProgress,
    onReady,
    onCameraReady,
    onCameraInterrupted,
    onActiveContentChange,
    onMetrics,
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
    callbacksRef.current = {
      onProgress,
      onReady,
      onCameraReady,
      onCameraInterrupted,
      onActiveContentChange,
      onMetrics,
      onTargetFound,
      onTargetLost,
      onError,
    };
  });

  useEffect(() => {
    enhancerRef.current?.setPreferredTarget(preferredTargetIndex ?? null);
  }, [preferredTargetIndex]);

  const emitActiveControls = useCallback((rt: TargetRuntime | null) => {
    if (!rt || !rt.bundle) {
      callbacksRef.current.onActiveContentChange?.(null);
      return;
    }
    const bundle = rt.bundle;
    const mgr = contentManagerRef.current;

    const snapshot = (): ARActiveContentControls => ({
      pageId: bundle.pageId,
      title: rt.page.titleVi,
      hasAnimations: bundle.hasAnimations(),
      animationPaused: bundle.isAnimationPaused(),
      autoRotate: bundle.isAutoRotateEnabled(),
      zoomScale: interactionRef.current.scale,
      parts: bundle.getParts(),
      layers: bundle.getLayers(),
      stats: bundle.getPrimaryStats(),
      toggleAnimation: () => {
        bundle.setAnimationPaused(!bundle.isAnimationPaused());
        callbacksRef.current.onActiveContentChange?.(snapshot());
      },
      toggleAutoRotate: () => {
        bundle.setAutoRotateEnabled(!bundle.isAutoRotateEnabled());
        callbacksRef.current.onActiveContentChange?.(snapshot());
      },
      zoomBy: (delta: number) => {
        interactionRef.current.scale = clamp(
          interactionRef.current.scale + delta,
          MIN_USER_SCALE,
          MAX_USER_SCALE
        );
        callbacksRef.current.onActiveContentChange?.(snapshot());
      },
      resetTransform: () => {
        interactionRef.current.rotX = 0;
        interactionRef.current.rotY = 0;
        interactionRef.current.scale = 1;
        bundle.setAutoRotateEnabled(true);
        callbacksRef.current.onActiveContentChange?.(snapshot());
      },
      togglePart: (partId: string) => {
        const current = bundle.getParts().find((p) => p.id === partId);
        if (!current) return;
        bundle.setPartVisible(partId, !current.visible);
        callbacksRef.current.onActiveContentChange?.(snapshot());
      },
      toggleLayer: (layerId: string) => {
        const current = bundle.getLayers().find((l) => l.id === layerId);
        if (!current) return;
        const nextVisible = !current.visible;
        bundle.setLayerVisible(layerId, nextVisible);
        mgr?.setItemVisibility(bundle.pageId, layerId, nextVisible);
        callbacksRef.current.onActiveContentChange?.(snapshot());
      },
    });

    callbacksRef.current.onActiveContentChange?.(snapshot());
  }, []);

  const triggerFocusPulse = useCallback((clientX: number, clientY: number, host: HTMLElement) => {
    const session = cameraSessionRef.current;
    if (!session || !session.isAlive()) return;
    const rect = host.getBoundingClientRect();
    setFocusPulse({ x: clientX - rect.left, y: clientY - rect.top, key: Date.now() });
    void session.refocus();
    window.setTimeout(() => {
      setFocusPulse((prev) => (prev && Date.now() - prev.key >= 650 ? null : prev));
    }, 700);
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      gestureMetaRef.current.totalMove = 0;
      gestureMetaRef.current.pinched = false;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      gestureMetaRef.current.pinched = true;
      gestureMetaRef.current.pinchStartDist = Math.max(
        1,
        Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      );
      gestureMetaRef.current.pinchStartScale = interactionRef.current.scale;
      interactionRef.current.dragging = true;
    }
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activeTargetIndexRef.current < 0) {
      gestureMetaRef.current.totalMove += Math.hypot(dx, dy);
      return;
    }

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / Math.max(1, gestureMetaRef.current.pinchStartDist);
      interactionRef.current.scale = clamp(
        gestureMetaRef.current.pinchStartScale * ratio,
        MIN_USER_SCALE,
        MAX_USER_SCALE
      );
      interactionRef.current.dragging = true;
    } else if (pointersRef.current.size === 1 && !gestureMetaRef.current.pinched) {
      gestureMetaRef.current.totalMove += Math.hypot(dx, dy);
      if (gestureMetaRef.current.totalMove > 6) {
        interactionRef.current.dragging = true;
        interactionRef.current.rotY += dx * 0.011;
        interactionRef.current.rotX = clamp(interactionRef.current.rotX + dy * 0.009, -1.1, 1.1);
      }
    }
  }, []);

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      pointersRef.current.delete(e.pointerId);

      if (pointersRef.current.size === 0) {
        const wasTap = !gestureMetaRef.current.pinched && gestureMetaRef.current.totalMove <= 8;
        interactionRef.current.dragging = false;
        if (wasTap) {
          triggerFocusPulse(e.clientX, e.clientY, e.currentTarget);
        }
      }
    },
    [triggerFocusPulse]
  );

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (activeTargetIndexRef.current < 0) return;
    interactionRef.current.scale = clamp(
      interactionRef.current.scale - e.deltaY * 0.001,
      MIN_USER_SCALE,
      MAX_USER_SCALE
    );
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
          contentManagerRef.current ?? ARContentManager.fromPages(pageList, 'auto-vocab-v1', imageTargetSrc);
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
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        // Hệ thống ánh sáng studio 3 điểm tương thích cả vật liệu PBR GLB và mô hình thủ công
        scene.add(new THREE.AmbientLight(0xffffff, 0.85));
        scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.8));

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
        keyLight.position.set(1.2, 2.0, 2.6);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
        rimLight.position.set(-1.6, 1.2, -1.2);
        scene.add(rimLight);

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
            if (activeTargetIndexRef.current === rt.targetIndex) emitActiveControls(rt);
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
            bundle.setTargetVisible(rt.anchor.group.visible);
            evictOldBundlesIfNeeded(rt.targetIndex);

            if (activeTargetIndexRef.current === rt.targetIndex) {
              emitActiveControls(rt);
            }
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
          };

          anchor.onTargetFound = () => {
            // Đảm bảo tính độc lập nghiêm ngặt giữa các trang: ẩn mọi trang khác ngay lập tức
            for (const other of runtimes) {
              if (other.targetIndex !== rt.targetIndex) {
                other.stabilizedGroup.visible = false;
                other.stabilizer.reset();
                other.bundle?.setTargetVisible(false);
              }
            }

            if (activeTargetIndexRef.current !== rt.targetIndex) {
              interactionRef.current.rotX = 0;
              interactionRef.current.rotY = 0;
              interactionRef.current.scale = 1;
            }
            activeTargetIndexRef.current = rt.targetIndex;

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
            rt.bundle?.setTargetVisible(false);
            if (activeTargetIndexRef.current === rt.targetIndex) {
              activeTargetIndexRef.current = -1;
              emitActiveControls(null);
            }
            enhancer?.notifyTargetLost(page.targetIndex);
            callbacksRef.current.onTargetLost?.(page.targetIndex);
          };

          runtimes.push(rt);
        }

        // Vòng lặp render tối ưu: bỏ qua GPU render khi đang quét trống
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
          const activeIdx = activeTargetIndexRef.current;

          let anyVisible = false;
          for (let i = 0; i < runtimes.length; i++) {
            const rt = runtimes[i];
            const shouldShow =
              rt.anchor.group.visible && (activeIdx === -1 || activeIdx === rt.targetIndex);

            if (!shouldShow) {
              if (rt.stabilizedGroup.visible) rt.stabilizedGroup.visible = false;
              continue;
            }

            const validPose = rt.stabilizer.update(rt.anchor.group.matrix, dt, rt.stabilizedGroup);
            rt.stabilizedGroup.visible = validPose;
            if (!validPose) continue;

            anyVisible = true;
            if (rt.foundAt < 0) rt.foundAt = t;

            const k = Math.min(1, (t - rt.foundAt) / 0.52);
            const pop = easeOutBack(k);
            rt.placement.scale.setScalar(Math.max(0.001, pop));

            // Áp dụng xoay & phóng to/thu nhỏ của người dùng lên interactionGroup (không đụng MindAR anchor)
            const user = interactionRef.current;
            rt.interactionGroup.rotation.x = user.rotX;
            rt.interactionGroup.rotation.y = user.rotY;
            rt.interactionGroup.scale.setScalar(user.scale);

            rt.bundle?.update(t, dt, currentHighlight, user.dragging);
          }

          if (anyVisible) {
            renderer.render(scene, camera);
            canvasCleared = false;
            renderFrames += 1;
          } else if (!canvasCleared) {
            renderer.clear();
            canvasCleared = true;
          }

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
              residentModels: runtimes.filter((r) => r.built && r.bundle).length,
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

        const handleVisibilityChange = () => {
          if (disposed) return;
          if (document.hidden) {
            stopRenderLoop();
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
          callbacksRef.current.onActiveContentChange?.(null);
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
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      style={{ touchAction: 'none' }}
      className="relative h-full w-full select-none"
    >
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
