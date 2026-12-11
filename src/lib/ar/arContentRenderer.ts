import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import {
  normalizeScaleTuple,
  normalizeVec3,
  type ARContentItem,
  type ARContentType,
  type ARPageMapping,
  type ARPartCallout,
  type AutoRotateMode,
} from '@/lib/ar/contentManager';
import { disposeObject3DTree, loadConfiguredModel3D } from '@/lib/models/modelLoader';
import { createProceduralARModel } from '@/lib/models/modelFactory';
import type { ARModelPartInfo, ARModelRig, ARModelStats } from '@/lib/models/modelUtils';

export interface CSS2DOverlayHandle {
  renderer: CSS2DRenderer;
  resize: (width: number, height: number) => void;
  render: (scene: THREE.Scene, camera: THREE.Camera) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

/**
 * Tạo lớp phủ CSS2DRenderer đồng bộ kích thước với khung WebGL, dùng pointer-events: none
 * để không cản thao tác vuốt xoay 360° hoặc chụm 2 ngón phóng to trên điện thoại.
 */
export function createCSS2DOverlay(container: HTMLElement, zIndex = 3): CSS2DOverlayHandle {
  const renderer = new CSS2DRenderer();
  const el = renderer.domElement;
  el.style.position = 'absolute';
  el.style.top = '0';
  el.style.left = '0';
  el.style.width = '100%';
  el.style.height = '100%';
  el.style.pointerEvents = 'none';
  el.style.overflow = 'hidden';
  el.style.zIndex = String(zIndex);
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
  container.appendChild(el);

  return {
    renderer,
    resize: (width: number, height: number) => {
      renderer.setSize(Math.max(1, width), Math.max(1, height));
    },
    render: (scene: THREE.Scene, camera: THREE.Camera) => {
      renderer.render(scene, camera);
    },
    setVisible: (visible: boolean) => {
      el.style.visibility = visible ? 'visible' : 'hidden';
    },
    dispose: () => {
      el.remove();
    },
  };
}

export interface PartCalloutController {
  object: CSS2DObject;
  setActiveItem: (item: ARPartCallout | null) => void;
  setVisible: (visible: boolean) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

/**
 * Tạo nhãn 2D nổi (CSS2DObject) neo trực tiếp vào toạ độ 3D của bộ phận đang chọn trên mô hình.
 * Hiển thị số thứ tự, tên tiếng Anh, IPA, nghĩa tiếng Việt và đối chiếu AmE mà không che khuất xe.
 */
export function createPartCalloutController(rig: ARModelRig): PartCalloutController {
  const wrapper = document.createElement('div');
  wrapper.className = 'ar-callout-root';
  wrapper.setAttribute('aria-hidden', 'true');

  const card = document.createElement('div');
  card.className = 'ar-callout-card';

  const header = document.createElement('div');
  header.className = 'ar-callout-header';

  const numBadge = document.createElement('span');
  numBadge.className = 'ar-callout-num';

  const termSpan = document.createElement('span');
  termSpan.className = 'ar-callout-term';
  termSpan.lang = 'en';

  header.appendChild(numBadge);
  header.appendChild(termSpan);

  const ipaLine = document.createElement('div');
  ipaLine.className = 'ar-callout-ipa';

  const viLine = document.createElement('div');
  viLine.className = 'ar-callout-vi';

  const ameLine = document.createElement('div');
  ameLine.className = 'ar-callout-ame';

  card.appendChild(header);
  card.appendChild(ipaLine);
  card.appendChild(viLine);
  card.appendChild(ameLine);

  const stem = document.createElement('div');
  stem.className = 'ar-callout-stem';

  const dot = document.createElement('div');
  dot.className = 'ar-callout-dot';

  wrapper.appendChild(card);
  wrapper.appendChild(stem);
  wrapper.appendChild(dot);

  const calloutObj = new CSS2DObject(wrapper);
  calloutObj.name = 'ARPartCallout2D';
  calloutObj.center.set(0.5, 1.0);
  calloutObj.visible = false;
  rig.root.add(calloutObj);

  const targetPos = new THREE.Vector3(0, 0.3, 0);
  const scratchAnchor = new THREE.Vector3();
  let initializedPos = false;
  let currentId: string | null = null;
  let hasActiveItem = false;
  let externallyVisible = true;

  const syncVisibility = () => {
    const show = hasActiveItem && externallyVisible;
    calloutObj.visible = show;
    wrapper.classList.toggle('is-visible', show);
  };

  return {
    object: calloutObj,
    setActiveItem: (item) => {
      if (!item) {
        hasActiveItem = false;
        currentId = null;
        syncVisibility();
        return;
      }

      hasActiveItem = true;
      if (item.id !== currentId) {
        currentId = item.id;
        numBadge.textContent = `#${item.number}`;
        termSpan.textContent = item.term;
        ipaLine.textContent = item.ipa ?? '';
        ipaLine.style.display = item.ipa ? 'block' : 'none';
        viLine.textContent = item.meaningVi;
        if (item.americanEnglish) {
          ameLine.textContent = `AmE: ${item.americanEnglish}`;
          ameLine.style.display = 'inline-block';
        } else {
          ameLine.textContent = '';
          ameLine.style.display = 'none';
        }
      }

      const partKey = item.highlightPart;
      const resolved =
        partKey && partKey !== 'all' ? rig.getPartAnchor?.(partKey, scratchAnchor) : null;
      if (resolved) {
        targetPos.copy(resolved);
      } else {
        targetPos.set(0, 0.3, 0);
      }

      if (!initializedPos) {
        calloutObj.position.copy(targetPos);
        initializedPos = true;
      }
      syncVisibility();
    },
    setVisible: (visible) => {
      externallyVisible = visible;
      syncVisibility();
    },
    update: (dt) => {
      if (!calloutObj.visible) return;
      const alpha = 1 - Math.exp(-12 * Math.min(0.05, Math.max(0.004, dt)));
      calloutObj.position.lerp(targetPos, alpha);
    },
    dispose: () => {
      calloutObj.removeFromParent();
      wrapper.remove();
    },
  };
}

export interface ARContentLayerInfo {
  id: string;
  label: string;
  type: ARContentType;
  visible: boolean;
  source?: string;
}

interface ActiveLayerHandle {
  item: ARContentItem;
  container: THREE.Group;
  modelRig?: ARModelRig;
  videoEl?: HTMLVideoElement;
  gifCleanup?: () => void;
  autoRotate: AutoRotateMode;
  baseSpinGroup?: THREE.Group;
  basePositionZ: number;
  visible: boolean;
}

export interface ARPageContentBundle {
  pageId: string;
  /** Nhóm chứa model 3D chính chịu thao tác kéo xoay / phóng to thu nhỏ của người dùng */
  interactiveRoot: THREE.Group;
  /** Nhóm chứa các lớp phụ trợ (video, ảnh, GIF, nhãn chữ) bám cố định mặt giấy */
  overlayRoot: THREE.Group;
  update: (elapsedTime: number, dt: number, highlightPart?: string, userDragging?: boolean) => void;
  setTargetVisible: (visible: boolean) => void;
  setActiveCallout: (item: ARPartCallout | null) => void;
  setCalloutVisible: (visible: boolean) => void;
  setAnimationPaused: (paused: boolean) => void;
  isAnimationPaused: () => boolean;
  hasAnimations: () => boolean;
  setAutoRotateEnabled: (enabled: boolean) => void;
  isAutoRotateEnabled: () => boolean;
  getParts: () => ARModelPartInfo[];
  setPartVisible: (partId: string, visible: boolean) => void;
  getLayers: () => ARContentLayerInfo[];
  setLayerVisible: (layerId: string, visible: boolean) => void;
  getPrimaryStats: () => ARModelStats | null;
  dispose: () => void;
}

const DEG_TO_RAD = Math.PI / 180;

function applyConfiguredTransform(group: THREE.Object3D, item: ARContentItem): void {
  const [px, py, pz] = normalizeVec3(item.position, [0, 0, item.type === 'model3d' ? 0.24 : 0.04]);
  const [rx, ry, rz] = normalizeVec3(item.rotationDeg, [0, 0, 0]);
  const [sx, sy, sz] = normalizeScaleTuple(item.scale);

  group.position.set(px, py, pz);
  group.rotation.set(rx * DEG_TO_RAD, ry * DEG_TO_RAD, rz * DEG_TO_RAD);
  group.scale.set(sx, sy, sz);
}

/** Tạo nhãn văn bản sắc nét HiDPI dưới dạng mặt phẳng 3D bám trang sách */
function createTextLayer(item: ARContentItem): THREE.Group {
  const group = new THREE.Group();
  const text = (item.text || item.label || '').trim();
  if (!text) return group;

  const canvas = document.createElement('canvas');
  const width = 1024;
  const height = 192;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    // Nền kính tối bo góc
    const r = 36;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(r, 12);
    ctx.lineTo(width - r, 12);
    ctx.quadraticCurveTo(width - 12, 12, width - 12, r);
    ctx.lineTo(width - 12, height - r);
    ctx.quadraticCurveTo(width - 12, height - 12, width - r, height - 12);
    ctx.lineTo(r, height - 12);
    ctx.quadraticCurveTo(12, height - 12, 12, height - r);
    ctx.lineTo(12, r);
    ctx.quadraticCurveTo(12, 12, r, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 56), width / 2, height / 2, width - 80);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(1, height / width),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  group.add(plane);
  return group;
}

/** Tạo lớp hình ảnh tĩnh hoặc GIF động (dùng ImageDecoder khi trình duyệt hỗ trợ, fallback ảnh tĩnh an toàn) */
async function createImageOrGifLayer(
  item: ARContentItem,
  signal?: AbortSignal
): Promise<{ group: THREE.Group; cleanup?: () => void }> {
  const group = new THREE.Group();
  if (!item.src) return { group };

  // Thử giải mã khung hình GIF động bằng WebCodecs ImageDecoder nếu trình duyệt hỗ trợ
  const hasImageDecoder =
    item.type === 'gif' &&
    typeof window !== 'undefined' &&
    'ImageDecoder' in window;

  if (hasImageDecoder) {
    try {
      const res = await fetch(item.src, { signal });
      if (res.ok && res.body) {
        const buf = await res.arrayBuffer();
        const DecoderCtor = (
          window as unknown as {
            ImageDecoder: new (init: { data: ArrayBuffer; type: string }) => {
              tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } };
              decode: (opts: { frameIndex: number }) => Promise<{
                image: {
                  displayWidth: number;
                  displayHeight: number;
                  duration?: number;
                  close: () => void;
                };
              }>;
              close: () => void;
            };
          }
        ).ImageDecoder;

        const decoder = new DecoderCtor({ data: buf, type: 'image/gif' });
        await decoder.tracks.ready;
        const frameCount = decoder.tracks.selectedTrack?.frameCount ?? 1;
        const first = await decoder.decode({ frameIndex: 0 });
        const w = first.image.displayWidth || 512;
        const h = first.image.displayHeight || 512;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(first.image as unknown as CanvasImageSource, 0, 0, w, h);
        first.image.close();

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        const aspect = item.aspect ?? h / Math.max(1, w);
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1, aspect),
          new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide })
        );
        group.add(mesh);

        let stopped = false;
        let frameIdx = 1;
        let timer: number | null = null;
        if (frameCount > 1) {
          const step = async () => {
            if (stopped) return;
            try {
              const decoded = await decoder.decode({ frameIndex: frameIdx % frameCount });
              if (stopped) {
                decoded.image.close();
                return;
              }
              ctx?.drawImage(decoded.image as unknown as CanvasImageSource, 0, 0, w, h);
              const delayMs = Math.max(40, Math.round((decoded.image.duration ?? 100_000) / 1000));
              decoded.image.close();
              texture.needsUpdate = true;
              frameIdx += 1;
              timer = window.setTimeout(() => void step(), delayMs);
            } catch {
              /* dừng nhẹ nếu frame lỗi */
            }
          };
          timer = window.setTimeout(() => void step(), 100);
        }

        return {
          group,
          cleanup: () => {
            stopped = true;
            if (timer !== null) window.clearTimeout(timer);
            try {
              decoder.close();
            } catch {
              /* ignore */
            }
          },
        };
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      // Fallback sang TextureLoader bên dưới
    }
  }

  const loader = new THREE.TextureLoader();
  const texture = await loader.loadAsync(item.src);
  texture.colorSpace = THREE.SRGBColorSpace;
  const img = texture.image as { width?: number; height?: number } | undefined;
  const aspect =
    item.aspect ??
    (img?.width && img?.height ? img.height / img.width : 0.65);

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, aspect),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide })
  );
  group.add(mesh);
  return { group };
}

/** Tạo lớp Video MP4 (THREE.VideoTexture) bám mặt giấy, tự pause khi mất tracking để tiết kiệm pin */
function createVideoLayer(item: ARContentItem): { group: THREE.Group; videoEl: HTMLVideoElement } {
  const group = new THREE.Group();
  const video = document.createElement('video');
  video.src = item.src ?? '';
  video.crossOrigin = 'anonymous';
  video.loop = item.loop !== false;
  video.muted = item.muted !== false;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');
  video.preload = 'metadata';

  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const initialAspect = item.aspect ?? 9 / 16;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, initialAspect),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
  );

  video.addEventListener(
    'loadedmetadata',
    () => {
      if (!item.aspect && video.videoWidth > 0 && video.videoHeight > 0) {
        const realAspect = video.videoHeight / video.videoWidth;
        mesh.scale.y = realAspect / initialAspect;
      }
    },
    { once: true }
  );

  group.add(mesh);
  return { group, videoEl: video };
}

/**
 * Dựng toàn bộ gói nội dung AR cho một trang sách (hỗ trợ đồng thời model 3D, video, ảnh, GIF, chữ)
 * theo đúng cấu hình trong ARContentManager.
 */
export async function buildARPageContentBundle(
  pageMapping: ARPageMapping,
  signal?: AbortSignal
): Promise<ARPageContentBundle> {
  const interactiveRoot = new THREE.Group();
  interactiveRoot.name = `Interactive-${pageMapping.pageId}`;
  const overlayRoot = new THREE.Group();
  overlayRoot.name = `Overlay-${pageMapping.pageId}`;

  const layers: ActiveLayerHandle[] = [];
  let primaryModelRig: ARModelRig | null = null;
  let calloutController: PartCalloutController | null = null;
  let targetVisible = false;
  let calloutEnabled = true;
  let animationPaused = false;
  let autoRotateEnabled = true;
  let spinAngle = 0;

  for (const item of pageMapping.contents) {
    if (signal?.aborted) break;

    const container = new THREE.Group();
    container.name = `Layer-${item.id}`;
    applyConfiguredTransform(container, item);
    const initialVisible = item.visible !== false;
    container.visible = initialVisible;

    if (item.type === 'model3d') {
      try {
        const rig = await loadConfiguredModel3D(item, createProceduralARModel, signal);
        if (signal?.aborted) {
          rig.dispose();
          break;
        }
        const baseSpinGroup = new THREE.Group();
        baseSpinGroup.add(rig.root);
        container.add(baseSpinGroup);
        interactiveRoot.add(container);

        if (!primaryModelRig) {
          primaryModelRig = rig;
          calloutController = createPartCalloutController(rig);
          calloutController.setVisible(targetVisible && calloutEnabled);
          animationPaused = item.autoPlayAnimation === false;
          autoRotateEnabled = (item.autoRotate ?? 'spin') !== 'none';
        }

        layers.push({
          item,
          container,
          modelRig: rig,
          autoRotate: item.autoRotate ?? 'spin',
          baseSpinGroup,
          basePositionZ: container.position.z,
          visible: initialVisible,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        console.warn(`[ARContentRenderer] Bỏ qua model "${item.id}" do lỗi tải:`, err);
      }
    } else if (item.type === 'video' && item.src) {
      const { group, videoEl } = createVideoLayer(item);
      container.add(group);
      overlayRoot.add(container);
      layers.push({
        item,
        container,
        videoEl,
        autoRotate: 'none',
        basePositionZ: container.position.z,
        visible: initialVisible,
      });
    } else if ((item.type === 'image' || item.type === 'gif') && item.src) {
      try {
        const { group, cleanup } = await createImageOrGifLayer(item, signal);
        if (signal?.aborted) {
          cleanup?.();
          disposeObject3DTree(group);
          break;
        }
        container.add(group);
        overlayRoot.add(container);
        layers.push({
          item,
          container,
          gifCleanup: cleanup,
          autoRotate: 'none',
          basePositionZ: container.position.z,
          visible: initialVisible,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        console.warn(`[ARContentRenderer] Không tải được ảnh/GIF "${item.src}":`, err);
      }
    } else if (item.type === 'text') {
      const textGroup = createTextLayer(item);
      container.add(textGroup);
      overlayRoot.add(container);
      layers.push({
        item,
        container,
        autoRotate: 'none',
        basePositionZ: container.position.z,
        visible: initialVisible,
      });
    }
  }

  return {
    pageId: pageMapping.pageId,
    interactiveRoot,
    overlayRoot,
    update: (elapsedTime, dt, highlightPart, userDragging = false) => {
      if (autoRotateEnabled && !userDragging) {
        spinAngle += dt * 0.48;
      }

      for (let i = 0; i < layers.length; i++) {
        const layer = layers[i];
        if (!layer.visible) continue;

        if (layer.modelRig && layer.baseSpinGroup) {
          if (layer.autoRotate === 'sway') {
            layer.baseSpinGroup.rotation.y = autoRotateEnabled
              ? Math.sin(spinAngle * 1.45) * 0.36
              : layer.baseSpinGroup.rotation.y;
          } else if (layer.autoRotate === 'spin') {
            layer.baseSpinGroup.rotation.y = spinAngle;
          }

          // Nhịp bay nổi nhẹ trên trục +Z
          layer.container.position.z =
            layer.basePositionZ + Math.sin(elapsedTime * 2.1) * 0.014;

          layer.modelRig.update(elapsedTime, highlightPart);
        }
      }
      calloutController?.update(dt);
    },
    setTargetVisible: (visible) => {
      targetVisible = visible;
      calloutController?.setVisible(visible && calloutEnabled);
      for (const layer of layers) {
        if (!layer.videoEl) continue;
        if (visible && layer.visible && !animationPaused) {
          void layer.videoEl.play().catch(() => undefined);
        } else {
          layer.videoEl.pause();
        }
      }
    },
    setActiveCallout: (item) => {
      calloutController?.setActiveItem(item);
    },
    setCalloutVisible: (visible) => {
      calloutEnabled = visible;
      calloutController?.setVisible(targetVisible && calloutEnabled);
    },
    setAnimationPaused: (paused) => {
      animationPaused = paused;
      for (const layer of layers) {
        layer.modelRig?.setAnimationPaused?.(paused);
        if (layer.videoEl) {
          if (paused) layer.videoEl.pause();
          else if (layer.visible) void layer.videoEl.play().catch(() => undefined);
        }
      }
    },
    isAnimationPaused: () => animationPaused,
    hasAnimations: () =>
      layers.some((l) => Boolean(l.modelRig?.hasAnimations?.() || l.videoEl)),
    setAutoRotateEnabled: (enabled) => {
      autoRotateEnabled = enabled;
    },
    isAutoRotateEnabled: () => autoRotateEnabled,
    getParts: () => primaryModelRig?.getParts?.() ?? [],
    setPartVisible: (partId, visible) => {
      primaryModelRig?.setPartVisible?.(partId, visible);
    },
    getLayers: () =>
      layers.map((l) => ({
        id: l.item.id,
        label: l.item.label,
        type: l.item.type,
        visible: l.visible,
        source: l.item.meta?.source,
      })),
    setLayerVisible: (layerId, visible) => {
      const found = layers.find((l) => l.item.id === layerId);
      if (!found) return;
      found.visible = visible;
      found.container.visible = visible;
      if (found.videoEl) {
        if (visible && !animationPaused) void found.videoEl.play().catch(() => undefined);
        else found.videoEl.pause();
      }
    },
    getPrimaryStats: () => primaryModelRig?.getStats?.() ?? null,
    dispose: () => {
      calloutController?.dispose();
      calloutController = null;
      for (const layer of layers) {
        layer.gifCleanup?.();
        if (layer.videoEl) {
          layer.videoEl.pause();
          layer.videoEl.removeAttribute('src');
          layer.videoEl.load();
        }
        if (layer.modelRig) {
          layer.modelRig.dispose();
        } else {
          disposeObject3DTree(layer.container);
        }
      }
      layers.length = 0;
      primaryModelRig = null;
    },
  };
}
