import { AR_PATHS, DEFAULT_HANDBOOK_ID } from '@/lib/constants/ar-config';
import type { ARModelType, PageContent } from '@/lib/constants/vocabulary';

export type ARContentType = 'model3d' | 'video' | 'image' | 'gif' | 'text';
export type Model3DSource =
  | 'sketchfab'
  | 'polyhaven'
  | 'cgtrader'
  | 'blender'
  | 'ai'
  | 'procedural';
export type PivotMode = 'center' | 'bottom';
export type AutoRotateMode = 'spin' | 'sway' | 'none';
export type Vec3Tuple = [number, number, number];

export interface ARContentLicenseMeta {
  source: Model3DSource;
  license: string;
  author?: string;
  sourceUrl?: string;
  attribution?: string;
  /** Bắt buộc kiểm chứng kỹ thuật/khoa học trước khi đặt true (đặc biệt với model do AI tạo) */
  verifiedTechnicalAccuracy?: boolean;
}

export interface ARContentItem {
  id: string;
  label: string;
  type: ARContentType;
  /** Đường dẫn tài nguyên (GLB/GLTF, MP4, PNG/JPG/WebP, GIF) */
  src?: string;
  /** Văn bản hiển thị cho type === 'text' */
  text?: string;
  /** Fallback mô hình 3D thủ công sẵn có khi chưa nạp file .glb thực tế */
  fallbackProceduralType?: ARModelType;
  /** Kích thước hiển thị (số đơn = tỷ lệ đều 3 trục, hoặc [sx, sy, sz]) */
  scale?: number | Vec3Tuple;
  /** Vị trí tương đối trên mặt phẳng ảnh mục tiêu [x, y, z] (đơn vị = chiều rộng target) */
  position?: Vec3Tuple;
  /** Góc xoay Euler theo độ [rx, ry, rz] */
  rotationDeg?: Vec3Tuple;
  /** Vị trí tâm chuẩn hoá cho model 3D: 'center' hoặc 'bottom' (chạm mặt giấy) */
  pivot?: PivotMode;
  /** Trạng thái hiển thị ban đầu (mặc định true) */
  visible?: boolean;
  /** Điều khiển animation & xoay tự động cho model 3D */
  autoPlayAnimation?: boolean;
  autoRotate?: AutoRotateMode;
  /** Hỗ trợ giải nén GLB Draco / Meshopt */
  enableDraco?: boolean;
  enableMeshopt?: boolean;
  /** Tuỳ chọn cho video / image / gif */
  aspect?: number;
  loop?: boolean;
  muted?: boolean;
  /** Thông tin nguồn gốc, bản quyền & độ chính xác kỹ thuật */
  meta?: ARContentLicenseMeta;
}

export interface ARPartCallout {
  id: string;
  number: number;
  term: string;
  ipa?: string;
  meaningVi: string;
  americanEnglish?: string;
  highlightPart?: string;
}

export interface ARPageMapping {
  handbookId: string;
  pageId: string;
  targetId: string;
  targetIndex: number;
  title: string;
  contents: ARContentItem[];
  callouts?: ARPartCallout[];
}

export interface ARHandbookConfig {
  handbookId: string;
  title: string;
  description?: string;
  imageTargetSrc: string;
  bookDataSrc?: string;
  pages: ARPageMapping[];
}

export interface ARManifestDocument {
  schemaVersion: number;
  defaultHandbookId: string;
  handbooks: ARHandbookConfig[];
}

export interface ManifestValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const VALID_TYPES = new Set<ARContentType>(['model3d', 'video', 'image', 'gif', 'text']);

export function normalizeScaleTuple(scale?: number | Vec3Tuple): Vec3Tuple {
  if (typeof scale === 'number' && Number.isFinite(scale)) {
    return [scale, scale, scale];
  }
  if (Array.isArray(scale) && scale.length === 3) {
    return [
      Number.isFinite(scale[0]) ? scale[0] : 1,
      Number.isFinite(scale[1]) ? scale[1] : 1,
      Number.isFinite(scale[2]) ? scale[2] : 1,
    ];
  }
  return [1, 1, 1];
}

export function normalizeVec3(v?: Vec3Tuple, fallback: Vec3Tuple = [0, 0, 0]): Vec3Tuple {
  if (Array.isArray(v) && v.length === 3) {
    return [
      Number.isFinite(v[0]) ? v[0] : fallback[0],
      Number.isFinite(v[1]) ? v[1] : fallback[1],
      Number.isFinite(v[2]) ? v[2] : fallback[2],
    ];
  }
  return fallback;
}

/**
 * Kiểm định cấu trúc manifest để phát hiện sớm trùng targetIndex, thiếu trường bắt buộc
 * hoặc model ngoài chưa khai báo giấy phép sử dụng.
 */
export function validateManifest(doc: ARManifestDocument): ManifestValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!doc || !Array.isArray(doc.handbooks) || doc.handbooks.length === 0) {
    errors.push('Manifest phải chứa ít nhất 1 cuốn sổ tay (handbooks[]).');
    return { valid: false, errors, warnings };
  }

  const seenHandbookIds = new Set<string>();
  for (const hb of doc.handbooks) {
    if (!hb.handbookId) {
      errors.push('Thiếu handbookId trong cấu hình sổ tay.');
      continue;
    }
    if (seenHandbookIds.has(hb.handbookId)) {
      errors.push(`Trùng handbookId: "${hb.handbookId}".`);
    }
    seenHandbookIds.add(hb.handbookId);

    if (!hb.imageTargetSrc) {
      errors.push(`Sổ tay "${hb.handbookId}" thiếu imageTargetSrc.`);
    }

    const seenTargetIndexes = new Set<number>();
    const seenPageIds = new Set<string>();

    for (const page of hb.pages ?? []) {
      if (!page.pageId) errors.push(`Sổ tay "${hb.handbookId}" có trang thiếu pageId.`);
      if (seenPageIds.has(page.pageId)) {
        errors.push(`Trùng pageId "${page.pageId}" trong sổ tay "${hb.handbookId}".`);
      }
      seenPageIds.add(page.pageId);

      if (!Number.isInteger(page.targetIndex) || page.targetIndex < 0) {
        errors.push(`Trang "${page.pageId}" có targetIndex không hợp lệ (${page.targetIndex}).`);
      } else if (seenTargetIndexes.has(page.targetIndex)) {
        errors.push(
          `Trùng targetIndex=${page.targetIndex} trong sổ tay "${hb.handbookId}" → dễ hiển thị nhầm trang.`
        );
      } else {
        seenTargetIndexes.add(page.targetIndex);
      }

      const seenItemIds = new Set<string>();
      for (const item of page.contents ?? []) {
        if (!item.id) errors.push(`Trang "${page.pageId}" có nội dung thiếu id.`);
        if (seenItemIds.has(item.id)) {
          errors.push(`Trùng content id "${item.id}" trên trang "${page.pageId}".`);
        }
        seenItemIds.add(item.id);

        if (!VALID_TYPES.has(item.type)) {
          errors.push(`Nội dung "${item.id}" trên trang "${page.pageId}" có type không hợp lệ: "${item.type}".`);
        }
        if ((item.type === 'video' || item.type === 'image' || item.type === 'gif') && !item.src) {
          errors.push(`Nội dung "${item.id}" (${item.type}) trên trang "${page.pageId}" thiếu đường dẫn src.`);
        }
        if (item.type === 'model3d' && !item.src && !item.fallbackProceduralType) {
          errors.push(`Model "${item.id}" trên trang "${page.pageId}" phải có src (.glb/.gltf) hoặc fallbackProceduralType.`);
        }
        if (item.type === 'model3d' && item.src && !item.meta?.license) {
          warnings.push(`Model "${item.id}" (${item.src}) chưa khai báo giấy phép sử dụng (meta.license).`);
        }
        if (item.meta?.source === 'ai' && item.meta.verifiedTechnicalAccuracy !== true) {
          warnings.push(`Model AI "${item.id}" trên trang "${page.pageId}" chưa được xác nhận độ chính xác kỹ thuật.`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Bộ quản lý nội dung AR theo dữ liệu cấu hình (tách biệt hoàn toàn khỏi code nhận diện MindAR).
 * Hỗ trợ nhiều cuốn sổ tay, nhiều loại tài nguyên trên cùng 1 trang và bật/tắt trạng thái hiển thị động.
 */
export class ARContentManager {
  private readonly doc: ARManifestDocument;
  private activeHandbookId: string;
  private readonly visibilityOverrides = new Map<string, boolean>();

  constructor(doc: ARManifestDocument, handbookId?: string) {
    this.doc = doc;
    const exists = handbookId && doc.handbooks.some((h) => h.handbookId === handbookId);
    this.activeHandbookId = exists
      ? handbookId
      : doc.defaultHandbookId || doc.handbooks[0]?.handbookId || '';
  }

  listHandbooks(): ARHandbookConfig[] {
    return this.doc.handbooks;
  }

  getActiveHandbookId(): string {
    return this.activeHandbookId;
  }

  setActiveHandbook(handbookId: string): boolean {
    if (!this.doc.handbooks.some((h) => h.handbookId === handbookId)) return false;
    this.activeHandbookId = handbookId;
    return true;
  }

  getHandbook(handbookId?: string): ARHandbookConfig | null {
    const id = handbookId ?? this.activeHandbookId;
    return this.doc.handbooks.find((h) => h.handbookId === id) ?? null;
  }

  getImageTargetSrc(handbookId?: string): string {
    return this.getHandbook(handbookId)?.imageTargetSrc ?? AR_PATHS.TARGETS_MIND;
  }

  getPageByTargetIndex(targetIndex: number, handbookId?: string): ARPageMapping | null {
    const hb = this.getHandbook(handbookId);
    if (!hb) return null;
    const found = hb.pages.find((p) => p.targetIndex === targetIndex);
    return found ? this.withVisibilityOverrides(found) : null;
  }

  getPageByTargetId(targetId: string, handbookId?: string): ARPageMapping | null {
    const hb = this.getHandbook(handbookId);
    if (!hb) return null;
    const found = hb.pages.find((p) => p.targetId === targetId);
    return found ? this.withVisibilityOverrides(found) : null;
  }

  getPageByPageId(pageId: string, handbookId?: string): ARPageMapping | null {
    const hb = this.getHandbook(handbookId);
    if (!hb) return null;
    const found = hb.pages.find((p) => p.pageId === pageId);
    return found ? this.withVisibilityOverrides(found) : null;
  }

  /** Tra cứu cấu hình model 3D chính theo targetId hoặc fallbackProceduralType (dùng chung cho Sổ tay 3D & AR) */
  getPrimaryModelItem(query: {
    targetId?: string;
    targetIndex?: number;
    modelType?: ARModelType;
    handbookId?: string;
  }): ARContentItem | null {
    const hb = this.getHandbook(query.handbookId);
    if (!hb) return null;

    let page: ARPageMapping | undefined;
    if (query.targetId) {
      page = hb.pages.find((p) => p.targetId === query.targetId);
    }
    if (!page && typeof query.targetIndex === 'number') {
      page = hb.pages.find((p) => p.targetIndex === query.targetIndex);
    }
    if (page) {
      const m = page.contents.find((c) => c.type === 'model3d');
      if (m) return this.applyItemOverride(page.pageId, m);
    }
    if (query.modelType) {
      for (const p of hb.pages) {
        const m = p.contents.find(
          (c) => c.type === 'model3d' && c.fallbackProceduralType === query.modelType
        );
        if (m) return this.applyItemOverride(p.pageId, m);
      }
    }
    return null;
  }

  setItemVisibility(pageId: string, itemId: string, visible: boolean): void {
    this.visibilityOverrides.set(`${pageId}::${itemId}`, visible);
  }

  isItemVisible(pageId: string, item: ARContentItem): boolean {
    const key = `${pageId}::${item.id}`;
    if (this.visibilityOverrides.has(key)) {
      return Boolean(this.visibilityOverrides.get(key));
    }
    return item.visible !== false;
  }

  private applyItemOverride(pageId: string, item: ARContentItem): ARContentItem {
    return {
      ...item,
      visible: this.isItemVisible(pageId, item),
    };
  }

  private withVisibilityOverrides(page: ARPageMapping): ARPageMapping {
    return {
      ...page,
      contents: page.contents.map((item) => this.applyItemOverride(page.pageId, item)),
    };
  }

  /** Dựng manifest dự phòng từ danh sách PageContent[] khi không tải được file JSON */
  static fromPages(
    pages: PageContent[],
    handbookId = DEFAULT_HANDBOOK_ID,
    imageTargetSrc: string = AR_PATHS.TARGETS_MIND
  ): ARContentManager {
    const mapped: ARPageMapping[] = pages.map((p) => ({
      handbookId,
      pageId: `${handbookId}-${p.figureId}`,
      targetId: p.figureId,
      targetIndex: p.targetIndex,
      title: p.titleVi,
      callouts: p.vocabulary.map((v) => ({
        id: v.id,
        number: v.number,
        term: v.term,
        ipa: v.ipa,
        meaningVi: v.meaningVi,
        americanEnglish: v.americanEnglish,
        highlightPart: v.highlightPart,
      })),
      contents: [
        {
          id: 'model-main',
          label: p.modelLabelVi,
          type: 'model3d',
          src: p.glbUrl,
          fallbackProceduralType: p.modelType,
          scale: 1.08,
          position: [0, 0, 0.24],
          rotationDeg: [p.modelType === 'instrumentPanel' ? 8 : 19.5, 0, 0],
          pivot: 'center',
          visible: true,
          autoPlayAnimation: true,
          autoRotate:
            p.modelType === 'instrumentPanel' || p.modelType === 'carInterior' ? 'sway' : 'spin',
          enableDraco: true,
          enableMeshopt: true,
          meta: {
            source: p.glbUrl ? 'blender' : 'procedural',
            license: 'Internal Project Asset',
            verifiedTechnicalAccuracy: true,
          },
        },
      ],
    }));

    return new ARContentManager(
      {
        schemaVersion: 1,
        defaultHandbookId: handbookId,
        handbooks: [
          {
            handbookId,
            title: 'Sổ tay Từ vựng Ô tô 3D AR',
            imageTargetSrc,
            pages: mapped,
          },
        ],
      },
      handbookId
    );
  }
}

export async function loadARContentManager(
  manifestUrl: string = AR_PATHS.CONTENT_MANIFEST,
  fallbackPages?: PageContent[],
  handbookId?: string
): Promise<ARContentManager> {
  try {
    const res = await fetch(manifestUrl, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const doc = (await res.json()) as ARManifestDocument;
    const validation = validateManifest(doc);
    if (!validation.valid) {
      console.warn('[ARContentManager] Manifest có lỗi cấu trúc:', validation.errors);
    } else if (validation.warnings.length > 0) {
      console.info('[ARContentManager] Cảnh báo tài nguyên:', validation.warnings);
    }
    return new ARContentManager(doc, handbookId);
  } catch (err) {
    console.warn('[ARContentManager] Không tải được manifest, dùng cấu hình mặc định:', err);
    if (fallbackPages) {
      return ARContentManager.fromPages(fallbackPages, handbookId);
    }
    return new ARContentManager({
      schemaVersion: 1,
      defaultHandbookId: 'empty',
      handbooks: [],
    });
  }
}
