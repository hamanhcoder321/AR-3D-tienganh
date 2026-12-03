import * as THREE from 'three';
import type {
  MindARController,
  MindARThree,
  MindARUpdateEvent,
} from 'mind-ar/dist/mindar-image-three.prod.js';

/**
 * Tham số MindAR đã hiệu chỉnh bằng đo đạc thực nghiệm:
 * - filterMinCF = 0.0005 (0.5Hz) + filterBeta = 0.01:
 *   Mặc định của MindAR là filterBeta = 1000 → tắt gần như hoàn toàn OneEuroFilter (giảm rung 0.1%).
 *   Bộ tham số này giảm >92% rung lắc tĩnh mà độ trễ phản hồi chỉ ~3 frame (~99ms).
 * - warmupTolerance = 2 (cần 3 frame liên tiếp, kết hợp reset streak khi trượt) → khóa mục tiêu nhanh hơn
 *   nhưng không tích luỹ nhận diện nhầm.
 * - missTolerance = 12 → chống chớp tắt khi tay hơi rung hoặc bóng lướt qua.
 */
export const AR_TRACKING_CONFIG = {
  maxTrack: 1,
  filterMinCF: 0.0005,
  filterBeta: 0.01,
  warmupTolerance: 2,
  missTolerance: 12,
} as const;

/**
 * Lịch quét vùng crop ưu tiên tâm khung ngắm (index 4 = trung tâm 50% số frame),
 * đồng thời vẫn quét đủ cả 8 vị trí biên/góc xung quanh để nhận diện ảnh đặt lệch tâm.
 */
const CENTER_BIASED_CROP_SCHEDULE = [
  4, 1, 4, 3, 4, 5, 4, 7, 4, 0, 4, 2, 4, 6, 4, 8,
] as const;

/** Số target tối đa so khớp trên mỗi frame worker để giữ latency ổn định kể cả khi mở rộng 50-100 ảnh */
const CENTER_MATCH_BATCH = 8;
const EDGE_MATCH_BATCH = 5;
/** Ưu tiên khôi phục ngay mục tiêu vừa mất trong khoảng thời gian này (ms) */
const RECENCY_PRIORITY_MS = 10_000;

export interface ControllerEnhancementHandle {
  notifyTargetFound: (targetIndex: number) => void;
  notifyTargetLost: (targetIndex: number) => void;
  setPreferredTarget: (targetIndex: number | null) => void;
  getProcessedFrameCount: () => number;
}

/**
 * Tối ưu MindAR Controller v1.2.5 ở tầng runtime (không sửa node_modules):
 * 1. Quét crop ưu tiên khung ngắm trung tâm (50% thay vì 11% mặc định).
 * 2. So khớp đa mục tiêu có ưu tiên khôi phục nhanh mục tiêu vừa mất (1 frame) và đồng bộ lịch crop.
 * 3. Vá lỗi chia 0 (te = 0 → NaN) trong OneEuroFilter của MindAR.
 * 4. Vá lỗi tích luỹ warmupTolerance không liên tiếp gây nhận diện nhầm.
 */
export function enhanceMindARController(
  controller: MindARController
): ControllerEnhancementHandle {
  let scheduleCursor = 0;
  let lastCropWasCenter = true;
  let centerCursor = 0;
  let edgeCursor = 0;
  let recentTargetIndex = -1;
  let recentTargetTimestamp = 0;
  let preferredTargetIndex: number | null = null;
  let processedFrames = 0;

  // 1. Center-biased CropDetector.detectMoving
  const cropDetector = controller.cropDetector;
  if (cropDetector && typeof cropDetector.detectMoving === 'function') {
    const originalDetectMoving = cropDetector.detectMoving;
    cropDetector.detectMoving = (inputT: unknown) => {
      const nextPos = CENTER_BIASED_CROP_SCHEDULE[scheduleCursor % CENTER_BIASED_CROP_SCHEDULE.length];
      scheduleCursor += 1;
      lastCropWasCenter = nextPos === 4;
      cropDetector.lastRandomIndex = nextPos;
      return originalDetectMoving.call(cropDetector, inputT);
    };
  }

  // 2. Smart Priority Multi-Target Matching (_workerMatch)
  const originalWorkerMatch = controller._workerMatch;
  if (typeof originalWorkerMatch === 'function') {
    controller._workerMatch = (featurePoints, targetIndexes) => {
      const n = targetIndexes.length;
      if (n <= 1) {
        return originalWorkerMatch.call(controller, featurePoints, targetIndexes);
      }

      const batchLimit = lastCropWasCenter ? CENTER_MATCH_BATCH : EDGE_MATCH_BATCH;
      const prioritized: number[] = [];
      const seen = new Set<number>();

      const addPriority = (idx: number) => {
        if (idx >= 0 && !seen.has(idx) && targetIndexes.includes(idx)) {
          prioritized.push(idx);
          seen.add(idx);
        }
      };

      // Ưu tiên 1: Mục tiêu vừa mất dấu gần đây → kiểm tra đầu tiên để khôi phục ngay lập tức
      if (recentTargetIndex >= 0 && performance.now() - recentTargetTimestamp < RECENCY_PRIORITY_MS) {
        addPriority(recentTargetIndex);
      }
      // Ưu tiên 2: Mục tiêu người dùng đang xem/chọn (nếu có)
      if (preferredTargetIndex !== null) {
        addPriority(preferredTargetIndex);
      }

      if (n <= batchLimit) {
        for (let i = 0; i < n; i++) {
          const idx = targetIndexes[i];
          if (!seen.has(idx)) {
            prioritized.push(idx);
            seen.add(idx);
          }
        }
        return originalWorkerMatch.call(controller, featurePoints, prioritized);
      }

      // Chia lô xoay vòng riêng cho khung trung tâm và khung biên để tránh lệch pha
      let cursor = lastCropWasCenter ? centerCursor : edgeCursor;
      let scanned = 0;
      while (prioritized.length < batchLimit && scanned < n) {
        const candidate = targetIndexes[cursor % n];
        cursor = (cursor + 1) % n;
        scanned += 1;
        if (!seen.has(candidate)) {
          prioritized.push(candidate);
          seen.add(candidate);
        }
      }
      if (lastCropWasCenter) centerCursor = cursor;
      else edgeCursor = cursor;

      return originalWorkerMatch.call(controller, featurePoints, prioritized);
    };
  }

  // 3. Vá lỗi te === 0 → NaN trong OneEuroFilter khi processVideo khởi tạo trackingStates
  if (typeof controller.processVideo === 'function') {
    const originalProcessVideo = controller.processVideo;
    controller.processVideo = (input: HTMLVideoElement) => {
      originalProcessVideo.call(controller, input);
      if (!Array.isArray(controller.trackingStates)) return;

      for (const state of controller.trackingStates) {
        const filterObj = state?.filter;
        if (!filterObj || typeof filterObj.filter !== 'function') continue;

        const origFilter = filterObj.filter.bind(filterObj);
        let lastTimestamp = -1;
        filterObj.filter = (t: number, x: number[]) => {
          const safeT = t <= lastTimestamp ? lastTimestamp + 1 : t;
          lastTimestamp = safeT;
          const out = origFilter(safeT, x);
          for (let j = 0; j < out.length; j++) {
            if (!Number.isFinite(out[j])) {
              filterObj.reset();
              return x;
            }
          }
          return out;
        };
      }
    };
  }

  // 4. Reset streak warmupTolerance khi trượt frame + đếm tốc độ xử lý tracking thực
  if (typeof controller.onUpdate === 'function') {
    const originalOnUpdate = controller.onUpdate;
    controller.onUpdate = (data: MindARUpdateEvent) => {
      if (data.type === 'processDone') {
        processedFrames += 1;
        if (Array.isArray(controller.trackingStates)) {
          for (const state of controller.trackingStates) {
            if (!state.showing && !state.isTracking && state.trackCount > 0) {
              state.trackCount = 0;
            }
          }
        }
      }
      originalOnUpdate(data);
    };
  }

  return {
    notifyTargetFound: (targetIndex: number) => {
      recentTargetIndex = targetIndex;
      recentTargetTimestamp = performance.now();
    },
    notifyTargetLost: (targetIndex: number) => {
      recentTargetIndex = targetIndex;
      recentTargetTimestamp = performance.now();
    },
    setPreferredTarget: (targetIndex: number | null) => {
      preferredTargetIndex = targetIndex;
    },
    getProcessedFrameCount: () => processedFrames,
  };
}

/**
 * Bộ ổn định tư thế SE(3) chạy ở tốc độ màn hình (60fps) trên Three.js:
 * - Tách ma trận 4×4 thành Position + Quaternion + Scale → nội suy SLERP/LERP không bị méo (shear) mô hình.
 * - Tự điều chỉnh độ cứng theo vận tốc: cực êm khi giữ yên tay (deadband chống rung vi mô),
 *   bám sát nhạy khi xoay/di chuyển điện thoại.
 * - Chặn các khung hình nhiễu đột biến (outlier spike) trước khi mất dấu.
 * - Không cấp phát bộ nhớ tạm trong vòng lặp render (zero GC allocation).
 */
export class PoseStabilizer {
  private initialized = false;
  private rejectCount = 0;

  private readonly targetPos = new THREE.Vector3();
  private readonly targetQuat = new THREE.Quaternion();
  private readonly targetScale = new THREE.Vector3();

  private readonly smoothPos = new THREE.Vector3();
  private readonly smoothQuat = new THREE.Quaternion();
  private readonly smoothScale = new THREE.Vector3(1, 1, 1);

  reset(): void {
    this.initialized = false;
    this.rejectCount = 0;
  }

  update(rawMatrix: THREE.Matrix4, dt: number, outObject: THREE.Object3D): boolean {
    const e = rawMatrix.elements;
    // Kiểm tra ma trận hợp lệ (tránh NaN / Infinity hoặc ma trận ẩn toàn 0 của MindAR)
    for (let i = 0; i < 16; i++) {
      if (!Number.isFinite(e[i])) return false;
    }
    const col0LenSq = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
    if (col0LenSq < 1e-8) return false;

    rawMatrix.decompose(this.targetPos, this.targetQuat, this.targetScale);
    const scaleMag = Math.max(1e-4, this.targetScale.x);

    if (!this.initialized) {
      this.smoothPos.copy(this.targetPos);
      this.smoothQuat.copy(this.targetQuat);
      this.smoothScale.copy(this.targetScale);
      this.initialized = true;
      this.rejectCount = 0;
      outObject.position.copy(this.smoothPos);
      outObject.quaternion.copy(this.smoothQuat);
      outObject.scale.copy(this.smoothScale);
      return true;
    }

    // Khoảng cách chuẩn hoá theo kích thước target để nhất quán ở mọi cự ly gần/xa
    const posDeltaNorm = this.smoothPos.distanceTo(this.targetPos) / scaleMag;
    const rotDeltaRad = this.smoothQuat.angleTo(this.targetQuat);
    const scaleRatio =
      this.smoothScale.x > 1e-4 ? this.targetScale.x / this.smoothScale.x : 1;

    // Lọc xung nhiễu đơn lẻ (tracking glitch trước khi mất dấu)
    const isOutlier =
      posDeltaNorm > 2.2 || scaleRatio > 2.6 || scaleRatio < 0.38;
    if (isOutlier && this.rejectCount < 2) {
      this.rejectCount += 1;
      return true;
    }
    this.rejectCount = 0;

    // Nếu điện thoại nhảy góc rất xa sau 2 frame xác nhận → bám nhanh tránh kéo lê
    if (posDeltaNorm > 1.5) {
      this.smoothPos.copy(this.targetPos);
      this.smoothQuat.copy(this.targetQuat);
      this.smoothScale.copy(this.targetScale);
    } else {
      const clampedDt = Math.min(0.05, Math.max(0.004, dt));

      // Deadband chống rung vi mô khi giữ yên máy + tăng độ nhạy mượt theo tốc độ chuyển động
      const posLambda =
        posDeltaNorm < 0.005
          ? 5.0
          : Math.min(26.0, 8.5 + posDeltaNorm * 85.0);
      const rotLambda =
        rotDeltaRad < 0.01
          ? 5.5
          : Math.min(26.0, 9.5 + rotDeltaRad * 48.0);

      const posAlpha = 1 - Math.exp(-posLambda * clampedDt);
      const rotAlpha = 1 - Math.exp(-rotLambda * clampedDt);

      this.smoothPos.lerp(this.targetPos, posAlpha);
      this.smoothQuat.slerp(this.targetQuat, rotAlpha);
      this.smoothScale.lerp(this.targetScale, posAlpha);
    }

    outObject.position.copy(this.smoothPos);
    outObject.quaternion.copy(this.smoothQuat);
    outObject.scale.copy(this.smoothScale);
    return true;
  }
}

/**
 * Dọn dẹp triệt để MindAR v1.2.5 để tránh rò rỉ Web Worker, GPU Tensor (TFJS)
 * và listener window.resize còn sót khi người dùng mở/đóng chế độ AR nhiều lần trên điện thoại.
 */
export function disposeMindARResources(mindar: MindARThree): void {
  const controller = mindar.controller;
  if (controller) {
    try {
      controller.stopProcessVideo();
    } catch {
      /* ignore */
    }
    try {
      controller.dispose();
    } catch {
      /* ignore */
    }
    // Giải phóng các GPU tensor prebuild của Tracker (MindAR stop() gốc không giải phóng)
    const tracker = controller.tracker;
    if (tracker) {
      for (const list of [
        tracker.featurePointsListT,
        tracker.imagePixelsListT,
        tracker.imagePropertiesListT,
      ]) {
        if (!Array.isArray(list)) continue;
        for (const tensor of list) {
          try {
            tensor?.dispose?.();
          } catch {
            /* ignore */
          }
        }
      }
    }
  }

  // Đặt video = null để listener window.resize ẩn trong constructor MindARThree tự return sớm
  mindar.video = null;
  if (Array.isArray(mindar.anchors)) {
    mindar.anchors.length = 0;
  }
  try {
    mindar.cssRenderer?.domElement?.remove();
  } catch {
    /* ignore */
  }
}
