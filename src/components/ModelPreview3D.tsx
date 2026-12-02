'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCw, Pause } from 'lucide-react';
import type { ARModelType } from '@/data/arVocabulary';
import { loadARModel } from '@/lib/createARModels';
import type { ARModelRig } from '@/lib/models/modelUtils';

interface ModelPreview3DProps {
  modelType: ARModelType;
  glbUrl?: string;
  activeHighlight?: string;
  className?: string;
}

/**
 * Khung xem mô hình 3D tương tác 360° trực tiếp trong Sổ tay số (không cần bật camera).
 * Hỗ trợ kéo chạm tay / kéo chuột để xoay mô hình theo mọi góc nhìn và tự động tô sáng
 * đúng chi tiết theo từ vựng đang chọn.
 */
export default function ModelPreview3D({
  modelType,
  glbUrl,
  activeHighlight,
  className = 'h-64 w-full',
}: ModelPreview3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<string | undefined>(activeHighlight);
  const autoRotateRef = useRef(true);
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    highlightRef.current = activeHighlight;
  }, [activeHighlight]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let rig: ARModelRig | null = null;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.05,
      50
    );
    camera.position.set(0, 0.36, 1.55);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || 320, host.clientHeight || 256);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.replaceChildren(renderer.domElement);

    // Ánh sáng 3 điểm studio
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.85);
    key.position.set(1.6, 2.2, 2.5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.2);
    rim.position.set(-1.8, 1.1, -1.6);
    scene.add(rim);

    const pivot = new THREE.Group();
    scene.add(pivot);

    // Kéo tay / kéo chuột xoay 360°
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let rotY = 0.4;
    let rotX = 0.14;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY += dx * 0.012;
      rotX = Math.max(-0.75, Math.min(0.85, rotX + dy * 0.01));
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
    };

    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(host);

    void loadARModel(modelType, glbUrl).then((loaded) => {
      if (disposed) {
        loaded.dispose();
        return;
      }
      rig = loaded;
      pivot.add(loaded.root);
    });

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = clock.getDelta();
      const t = clock.elapsedTime;
      if (!dragging && autoRotateRef.current) {
        rotY += dt * 0.52;
      }
      pivot.rotation.y = rotY;
      pivot.rotation.x = rotX;
      rig?.update(t, highlightRef.current);
      renderer.render(scene, camera);
    });

    return () => {
      disposed = true;
      ro.disconnect();
      renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      rig?.dispose();
      renderer.dispose();
      host.replaceChildren();
    };
  }, [modelType, glbUrl]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-cyan-500/25 bg-[radial-gradient(circle_at_50%_35%,rgba(14,165,233,0.18),rgba(2,6,23,0.96))] ${className}`}
    >
      <div ref={hostRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2">
        <span className="rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur">
          Kéo xoay 360°
        </span>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          aria-label={autoRotate ? 'Tạm dừng tự xoay' : 'Bật tự xoay'}
          className="pointer-events-auto flex h-9 items-center gap-1.5 rounded-full bg-slate-950/80 px-3 text-[11px] font-medium text-cyan-300 backdrop-blur active:bg-slate-800"
        >
          {autoRotate ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden /> Dừng xoay
            </>
          ) : (
            <>
              <RotateCw className="h-3.5 w-3.5" aria-hidden /> Tự xoay
            </>
          )}
        </button>
      </div>
    </div>
  );
}
