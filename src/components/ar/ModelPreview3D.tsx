'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Eye,
  EyeOff,
  Layers,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PREVIEW_3D_CONFIG } from '@/lib/constants/ar-config';
import type { ARModelType, VocabItem } from '@/lib/constants/vocabulary';
import {
  createCSS2DOverlay,
  createPartCalloutController,
  type PartCalloutController,
} from '@/lib/ar/arContentRenderer';
import type { ARContentItem } from '@/lib/ar/contentManager';
import { loadARModel, setupStudioLighting } from '@/lib/models/modelFactory';
import type { ARModelPartInfo, ARModelRig } from '@/lib/models/modelUtils';

interface ModelPreview3DProps {
  modelType: ARModelType;
  glbUrl?: string;
  /** Cấu hình model từ ARContentManager (tự ưu tiên GLB/GLTF nếu được khai báo trong manifest) */
  contentItem?: ARContentItem | null;
  activeHighlight?: string;
  /** Mục từ vựng đang xem để neo nhãn 2D CSS2DObject trực tiếp lên bộ phận 3D */
  activeVocab?: VocabItem | null;
  className?: string;
}

const { MIN_CAM_Z, MAX_CAM_Z, DEFAULT_CAM_Z } = PREVIEW_3D_CONFIG;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Khung xem mô hình 3D tương tác 360° trực tiếp trong Sổ tay số (không cần bật camera).
 * Dùng chung loader GLB/GLTF (Draco/Meshopt) + mô hình 3D với chế độ AR.
 * Hỗ trợ kéo xoay 360°, chụm 2 ngón / cuộn chuột phóng to-thu nhỏ, phát/tạm dừng animation và bật/tắt bộ phận.
 */
export default function ModelPreview3D({
  modelType,
  glbUrl,
  contentItem = null,
  activeHighlight,
  activeVocab = null,
  className = 'h-64 w-full',
}: ModelPreview3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<string | undefined>(activeHighlight);
  const activeVocabRef = useRef<VocabItem | null>(activeVocab);
  const autoRotateRef = useRef(true);
  const showCalloutRef = useRef(true);
  const rigRef = useRef<ARModelRig | null>(null);
  const calloutRef = useRef<PartCalloutController | null>(null);
  const viewStateRef = useRef<{ rotY: number; rotX: number; camZ: number; targetY: number }>({
    rotY: 0.4,
    rotX: 0.14,
    camZ: DEFAULT_CAM_Z,
    targetY: 0,
  });

  const [autoRotate, setAutoRotate] = useState(true);
  const [showCallout, setShowCallout] = useState(true);
  const [animPaused, setAnimPaused] = useState(false);
  const [hasAnim, setHasAnim] = useState(true);
  const [parts, setParts] = useState<ARModelPartInfo[]>([]);
  const [showParts, setShowParts] = useState(false);

  const resolvedSrc = contentItem?.src || glbUrl || '';

  useEffect(() => {
    highlightRef.current = activeHighlight;
    const preset = rigRef.current?.getCameraPreset?.(activeHighlight);
    if (preset) {
      viewStateRef.current.rotY = preset.rotY;
      viewStateRef.current.rotX = preset.rotX;
      viewStateRef.current.camZ = clamp(preset.camZ, MIN_CAM_Z, MAX_CAM_Z);
      viewStateRef.current.targetY = preset.targetY ?? 0;
    }
  }, [activeHighlight]);

  useEffect(() => {
    activeVocabRef.current = activeVocab;
    calloutRef.current?.setActiveItem(activeVocab);
  }, [activeVocab]);

  useEffect(() => {
    showCalloutRef.current = showCallout;
    calloutRef.current?.setVisible(showCallout);
  }, [showCallout]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    const abortController = new AbortController();
    let rig: ARModelRig | null = null;
    rigRef.current = null;
    setParts([]);
    setShowParts(false);
    viewStateRef.current = { rotY: 0.4, rotX: 0.14, camZ: DEFAULT_CAM_Z, targetY: 0 };

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.05,
      50
    );
    camera.position.set(0, 0.36, DEFAULT_CAM_Z);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || 320, host.clientHeight || 256);
    host.replaceChildren(renderer.domElement);

    // Ánh sáng studio PBR (PMREMGenerator + RoomEnvironment) & đổ bóng mềm PCFSoftShadowMap
    const isCoarseMobile =
      typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const studioLighting = setupStudioLighting(renderer, scene, {
      enableShadows: true,
      shadowMapSize: isCoarseMobile ? 512 : 1024,
      exposure: 1.06,
    });

    // Lớp nhãn 2D CSS2DRenderer neo trực tiếp vào bộ phận trên mô hình 3D
    const css2d = createCSS2DOverlay(host, 2);
    let callout: PartCalloutController | null = null;
    calloutRef.current = null;

    const pivot = new THREE.Group();
    scene.add(pivot);

    // Kéo tay / kéo chuột xoay 360° & chụm 2 ngón / cuộn chuột phóng to-thu nhỏ
    const activePointers = new Map<number, { x: number; y: number }>();
    let dragging = false;
    let pinchStartDist = 0;
    let pinchStartZ: number = DEFAULT_CAM_Z;

    const onPointerDown = (e: PointerEvent) => {
      renderer.domElement.setPointerCapture(e.pointerId);
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragging = true;
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        pinchStartDist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        pinchStartZ = viewStateRef.current.camZ;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      const prev = activePointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        viewStateRef.current.camZ = clamp(
          pinchStartZ * (pinchStartDist / dist),
          MIN_CAM_Z,
          MAX_CAM_Z
        );
      } else if (activePointers.size === 1) {
        viewStateRef.current.rotY += dx * 0.012;
        viewStateRef.current.rotX = clamp(viewStateRef.current.rotX + dy * 0.01, -0.85, 0.9);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) dragging = false;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      viewStateRef.current.camZ = clamp(
        viewStateRef.current.camZ + e.deltaY * 0.0014,
        MIN_CAM_Z,
        MAX_CAM_Z
      );
    };

    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      css2d.resize(w, h);
    });
    ro.observe(host);

    void loadARModel(modelType, glbUrl, contentItem, abortController.signal)
      .then((loaded) => {
        if (disposed) {
          loaded.dispose();
          return;
        }
        rig = loaded;
        rigRef.current = loaded;
        pivot.add(loaded.root);
        const initialPreset = loaded.getCameraPreset?.(highlightRef.current);
        if (initialPreset) {
          viewStateRef.current.rotY = initialPreset.rotY;
          viewStateRef.current.rotX = initialPreset.rotX;
          viewStateRef.current.camZ = clamp(initialPreset.camZ, MIN_CAM_Z, MAX_CAM_Z);
          viewStateRef.current.targetY = initialPreset.targetY ?? 0;
        }
        callout = createPartCalloutController(loaded);
        calloutRef.current = callout;
        callout.setVisible(showCalloutRef.current);
        callout.setActiveItem(activeVocabRef.current);
        setParts(loaded.getParts?.() ?? []);
        setHasAnim(Boolean(loaded.hasAnimations?.()));
        setAnimPaused(Boolean(loaded.isAnimationPaused?.()));
      })
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.warn('[ModelPreview3D] Lỗi tải mô hình:', err);
        }
      });

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      if (!dragging && autoRotateRef.current) {
        viewStateRef.current.rotY += dt * 0.52;
      }
      pivot.rotation.y = viewStateRef.current.rotY;
      pivot.rotation.x = viewStateRef.current.rotX;
      camera.position.z += (viewStateRef.current.camZ - camera.position.z) * 0.2;
      camera.lookAt(0, viewStateRef.current.targetY, 0);
      rig?.update(t, highlightRef.current);
      callout?.update(dt);
      renderer.render(scene, camera);
      css2d.render(scene, camera);
    });

    return () => {
      disposed = true;
      abortController.abort();
      ro.disconnect();
      renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      callout?.dispose();
      calloutRef.current = null;
      css2d.dispose();
      studioLighting.dispose();
      rig?.dispose();
      rigRef.current = null;
      renderer.dispose();
      host.replaceChildren();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelType, resolvedSrc]);

  const toggleAnimation = () => {
    const rig = rigRef.current;
    if (!rig) return;
    const next = !animPaused;
    rig.setAnimationPaused?.(next);
    setAnimPaused(next);
  };

  const zoomBy = (deltaZ: number) => {
    viewStateRef.current.camZ = clamp(viewStateRef.current.camZ + deltaZ, MIN_CAM_Z, MAX_CAM_Z);
  };

  const resetView = () => {
    const preset = rigRef.current?.getCameraPreset?.(highlightRef.current);
    viewStateRef.current = preset
      ? {
          rotY: preset.rotY,
          rotX: preset.rotX,
          camZ: clamp(preset.camZ, MIN_CAM_Z, MAX_CAM_Z),
          targetY: preset.targetY ?? 0,
        }
      : { rotY: 0.4, rotX: 0.14, camZ: DEFAULT_CAM_Z, targetY: 0 };
    setAutoRotate(true);
  };

  const togglePart = (partId: string) => {
    const rig = rigRef.current;
    if (!rig) return;
    const target = parts.find((p) => p.id === partId);
    if (!target) return;
    rig.setPartVisible?.(partId, !target.visible);
    setParts(rig.getParts?.() ?? []);
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-cyan-500/25 bg-[radial-gradient(circle_at_50%_35%,rgba(14,165,233,0.18),rgba(2,6,23,0.96))] ${className}`}
    >
      <div ref={hostRef} className="relative h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Bảng bật/tắt thành phần mô hình 3D */}
      {showParts && parts.length > 0 && (
        <div className="absolute right-2.5 top-2.5 z-10 max-h-40 w-48 overflow-y-auto rounded-xl border border-cyan-400/35 bg-slate-950/92 p-2 text-[11px] text-slate-100 shadow-xl backdrop-blur">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
            Thành phần 3D ({parts.length})
          </p>
          <div className="space-y-1">
            {parts.map((part) => (
              <button
                key={part.id}
                type="button"
                onClick={() => togglePart(part.id)}
                aria-pressed={part.visible}
                className={`flex min-h-[28px] w-full items-center justify-between gap-1.5 rounded-lg px-2 py-0.5 text-left ${
                  part.visible
                    ? 'bg-slate-800/90 text-slate-100'
                    : 'bg-slate-900 text-slate-500 line-through'
                }`}
              >
                <span className="truncate">{part.label}</span>
                {part.visible ? (
                  <Eye className="h-3 w-3 shrink-0 text-emerald-300" aria-hidden />
                ) : (
                  <EyeOff className="h-3 w-3 shrink-0 text-slate-500" aria-hidden />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-1.5">
        <span className="hidden rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur sm:inline">
          Kéo xoay · Chụm/Cuộn zoom
        </span>
        <div className="pointer-events-auto ml-auto flex items-center gap-1">
          {hasAnim && (
            <button
              type="button"
              onClick={toggleAnimation}
              aria-label={animPaused ? 'Phát hoạt ảnh 3D' : 'Tạm dừng hoạt ảnh 3D'}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/85 text-cyan-300 backdrop-blur active:bg-slate-800"
            >
              {animPaused ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pause className="h-3.5 w-3.5" aria-hidden />}
            </button>
          )}
          <button
            type="button"
            onClick={() => zoomBy(-0.22)}
            aria-label="Phóng to mô hình"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/85 text-slate-200 backdrop-blur active:bg-slate-800"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(0.22)}
            aria-label="Thu nhỏ mô hình"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/85 text-slate-200 backdrop-blur active:bg-slate-800"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Đặt lại góc nhìn"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/85 text-slate-200 backdrop-blur active:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          </button>
          {activeVocab && (
            <button
              type="button"
              onClick={() => setShowCallout((v) => !v)}
              aria-pressed={showCallout}
              aria-label={showCallout ? 'Ẩn nhãn 2D trên mô hình' : 'Hiện nhãn 2D trên mô hình'}
              className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur ${
                showCallout ? 'bg-cyan-400 text-slate-950' : 'bg-slate-950/85 text-cyan-300'
              }`}
            >
              <Tag className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
          {parts.length > 0 && (
            <button
              type="button"
              onClick={() => setShowParts((v) => !v)}
              aria-expanded={showParts}
              aria-label="Bật tắt bộ phận mô hình 3D"
              className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur ${
                showParts ? 'bg-cyan-400 text-slate-950' : 'bg-slate-950/85 text-cyan-300'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            aria-label={autoRotate ? 'Tạm dừng tự xoay' : 'Bật tự xoay'}
            className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium backdrop-blur active:bg-slate-800 ${
              autoRotate ? 'bg-cyan-400/20 text-cyan-300' : 'bg-slate-950/85 text-slate-300'
            }`}
          >
            <RotateCw className="h-3 w-3" aria-hidden />
            <span className="hidden sm:inline">{autoRotate ? 'Tự xoay' : 'Đã dừng'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
