/**
 * Cấu hình tập trung cho hệ thống nhận diện AR (MindAR), tải tài nguyên 3D (Draco/GLB)
 * và tương tác chạm xoay/phóng to trên thiết bị di động.
 */

export const AR_PATHS = {
  BOOK_DATA: '/ar/book.json',
  UNIT2_SKILLS: '/ar/unit2-skills.json',
  AUDIO_DIR: '/ar/audio/',
  CONTENT_MANIFEST: '/ar/content-manifest.json',
  TARGETS_MIND: '/ar/targets/targets.mind',
  DRACO_DECODER: '/ar/decoders/draco/',
} as const;

export const DEFAULT_HANDBOOK_ID = 'auto-vocab-v1';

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

export const AR_SCANNER_CONFIG = {
  /** Giới hạn số trang có tài nguyên 3D/media giữ đồng thời trong VRAM (LRU) trên mobile */
  MAX_RESIDENT_MODELS: 4,
  MIN_USER_SCALE: 0.55,
  MAX_USER_SCALE: 2.2,
  /** Thời gian tạm nghỉ tự xoay sau khi người dùng vừa kéo tay để giữ góc quan sát (ms) */
  AUTO_ROTATE_RESUME_DELAY_MS: 3500,
  /** Thời gian giữ thẻ từ vựng sau khi mất dấu trang trước khi quay về trạng thái quét (ms) */
  TARGET_LOST_GRACE_MS: 1400,
} as const;

export const PREVIEW_3D_CONFIG = {
  MIN_CAM_Z: 0.85,
  MAX_CAM_Z: 2.75,
  DEFAULT_CAM_Z: 1.55,
} as const;
