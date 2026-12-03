'use client';

import { useState } from 'react';
import {
  Eye,
  EyeOff,
  Layers,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ARContentLayerInfo } from '@/features/ar/lib/arContentRenderer';
import type { ARModelPartInfo, ARModelStats } from '@/features/models/lib/modelUtils';

export interface ARActiveContentControls {
  pageId: string;
  title: string;
  hasAnimations: boolean;
  animationPaused: boolean;
  autoRotate: boolean;
  zoomScale: number;
  parts: ARModelPartInfo[];
  layers: ARContentLayerInfo[];
  stats: ARModelStats | null;
  toggleAnimation: () => void;
  toggleAutoRotate: () => void;
  zoomBy: (delta: number) => void;
  resetTransform: () => void;
  togglePart: (partId: string) => void;
  toggleLayer: (layerId: string) => void;
}

interface ARInteractionBarProps {
  controls: ARActiveContentControls;
}

const LAYER_TYPE_BADGE: Record<string, string> = {
  model3d: '3D',
  video: 'MP4',
  image: 'IMG',
  gif: 'GIF',
  text: 'TXT',
};

/**
 * Thanh công cụ tương tác mô hình 3D gọn nhẹ trên màn hình AR (xoay tự động, phát/dừng animation,
 * phóng to/thu nhỏ, đặt lại góc nhìn, và bật/tắt từng bộ phận / lớp nội dung).
 * Mọi thao tác chỉ tác động lên nhóm hiển thị cục bộ, không ảnh hưởng tracking của MindAR.
 */
export default function ARInteractionBar({ controls }: ARInteractionBarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const hasDrawerItems = controls.parts.length > 0 || controls.layers.length > 1;

  return (
    <div className="pointer-events-none flex items-end justify-end gap-2 px-3 pb-2">
      {/* Bảng bật/tắt thành phần 3D & các lớp nội dung trên trang */}
      {drawerOpen && hasDrawerItems && (
        <aside
          aria-label="Quản lý bộ phận và lớp nội dung AR"
          className="pointer-events-auto max-h-64 w-64 overflow-y-auto rounded-2xl border border-cyan-400/35 bg-slate-950/92 p-3 text-xs text-slate-100 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
            <span className="font-semibold text-cyan-300">Bộ phận & Lớp AR</span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Đóng bảng bộ phận"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800 text-slate-200 active:bg-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>

          {controls.layers.length > 0 && (
            <div className="mb-2.5 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Lớp nội dung trên trang
              </p>
              {controls.layers.map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => controls.toggleLayer(layer.id)}
                  aria-pressed={layer.visible}
                  className={`flex min-h-[34px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1 text-left transition-colors ${
                    layer.visible
                      ? 'bg-cyan-400/15 text-cyan-100'
                      : 'bg-slate-900 text-slate-500 line-through'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">
                      {LAYER_TYPE_BADGE[layer.type] ?? layer.type}
                    </span>
                    <span className="truncate">{layer.label}</span>
                  </span>
                  {layer.visible ? (
                    <Eye className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden />
                  )}
                </button>
              ))}
            </div>
          )}

          {controls.parts.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Thành phần mô hình 3D ({controls.parts.length})
              </p>
              <div className="grid grid-cols-1 gap-1">
                {controls.parts.map((part) => (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => controls.togglePart(part.id)}
                    aria-pressed={part.visible}
                    className={`flex min-h-[32px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1 text-left transition-colors ${
                      part.visible
                        ? 'bg-slate-800/90 text-slate-100'
                        : 'bg-slate-900/70 text-slate-500 line-through'
                    }`}
                  >
                    <span className="truncate">{part.label}</span>
                    {part.visible ? (
                      <Eye className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {controls.stats && (
            <p className="mt-2.5 border-t border-slate-800 pt-1.5 font-mono text-[10px] text-slate-400">
              Nguồn: {controls.stats.source} · {controls.stats.triangles.toLocaleString()} tris ·{' '}
              {controls.stats.meshes} mesh
            </p>
          )}
        </aside>
      )}

      {/* Thanh nút dọc gọn bên phải */}
      <div
        role="toolbar"
        aria-label="Điều khiển tương tác mô hình 3D AR"
        className="pointer-events-auto flex flex-col items-center gap-1.5 rounded-2xl border border-slate-700/70 bg-slate-950/80 p-1.5 backdrop-blur-md"
      >
        {controls.hasAnimations && (
          <button
            type="button"
            onClick={controls.toggleAnimation}
            aria-pressed={!controls.animationPaused}
            aria-label={controls.animationPaused ? 'Phát hoạt ảnh 3D' : 'Tạm dừng hoạt ảnh 3D'}
            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors active:scale-95 ${
              controls.animationPaused
                ? 'bg-slate-800 text-slate-300'
                : 'bg-cyan-400/20 text-cyan-300'
            }`}
          >
            {controls.animationPaused ? (
              <Play className="h-4 w-4" aria-hidden />
            ) : (
              <Pause className="h-4 w-4" aria-hidden />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={controls.toggleAutoRotate}
          aria-pressed={controls.autoRotate}
          aria-label={controls.autoRotate ? 'Tắt tự động xoay mô hình' : 'Bật tự động xoay mô hình'}
          className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors active:scale-95 ${
            controls.autoRotate ? 'bg-cyan-400/20 text-cyan-300' : 'bg-slate-800 text-slate-300'
          }`}
        >
          <RotateCw className="h-4 w-4" aria-hidden />
        </button>

        <button
          type="button"
          onClick={() => controls.zoomBy(0.2)}
          aria-label="Phóng to mô hình 3D"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/90 text-slate-100 active:scale-95 active:bg-slate-700"
        >
          <ZoomIn className="h-4 w-4" aria-hidden />
        </button>

        <button
          type="button"
          onClick={() => controls.zoomBy(-0.2)}
          aria-label="Thu nhỏ mô hình 3D"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/90 text-slate-100 active:scale-95 active:bg-slate-700"
        >
          <ZoomOut className="h-4 w-4" aria-hidden />
        </button>

        <button
          type="button"
          onClick={controls.resetTransform}
          aria-label="Đặt lại góc xoay và kích thước mặc định"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/90 text-slate-200 active:scale-95 active:bg-slate-700"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
        </button>

        {hasDrawerItems && (
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            aria-label="Bật tắt bộ phận 3D và lớp nội dung AR"
            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors active:scale-95 ${
              drawerOpen ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800/90 text-cyan-300'
            }`}
          >
            <Layers className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
