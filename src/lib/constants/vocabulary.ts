/**
 * Định nghĩa các kiểu dữ liệu TypeScript cho hệ thống Sổ tay Từ vựng & AR 3D.
 * Dữ liệu từ vựng thực tế được nạp động từ `public/ar/book.json` (không hardcode dữ liệu tại đây).
 */

export type ARModelType =
  | 'carTypes'
  | 'carExteriorFront'
  | 'carExteriorRear'
  | 'exteriorPartShowcase'
  | 'carInterior'
  | 'instrumentPanel'
  | 'drivetrain'
  | 'v8Engine'
  | 'engineLayouts'
  | 'gdiCylinder'
  | 'carDimensions'
  | 'spaceFrame'
  | 'safetyAirbag'
  | 'fuelCellCar'
  | 'engineBayA'
  | 'engineBayB';

export type VocabGroupId = 'front' | 'rear' | 'extended';

export interface VocabItem {
  id: string;
  /** Số thứ tự trong Unit 2 (1–34) */
  number: number;
  term: string;
  /** Văn bản đưa vào Web Speech API */
  speechText: string;
  ipa: string;
  wordClass?: string;
  /** Nghĩa tiếng Việt */
  meaningVi: string;
  collocation?: string;
  exampleEn?: string;
  exampleVi?: string;
  /** Mô tả chức năng bằng tiếng Anh (từ bảng Key 1–27 & giải thích chuyên ngành) */
  noteEn?: string;
  /** Thuật ngữ tương đương trong tiếng Anh-Mỹ (AmE), nếu có */
  americanEnglish?: string;
  /** Nhóm bộ phận trên mô hình 3D cần phát sáng / làm nổi bật khi chọn từ này */
  highlightPart?: string;
}

/** Nội dung hiển thị khi quét một sơ đồ hoặc trang sổ tay (targetIndex khớp thứ tự trong targets.mind.gz) */
export interface PageContent {
  targetIndex: number;
  figureId: string;
  figureSrc: string;
  aspect: number;
  /** Phân loại mục tiêu AR: sơ đồ tổng thể hay trang sổ tay 2 từ vựng */
  pageKind?: 'diagram' | 'handbookPage';
  /** Tên file ảnh gốc của trang sổ tay (ví dụ: IMG_3735.JPG) */
  sourceImage?: string;
  unit: string;
  titleVi: string;
  modelType: ARModelType;
  modelLabelVi: string;
  /** Đường dẫn tuỳ chọn tới file .glb trong public/models/ (nếu có sẽ ưu tiên nạp) */
  glbUrl?: string;
  vocabulary: VocabItem[];
}

export interface BookUsefulPhrase {
  en: string;
  vi: string;
}

export interface HandbookEntry extends VocabItem {
  groupId: VocabGroupId;
  groupLabel: string;
  unitLabel: string;
  modelType: ARModelType;
  modelLabelVi: string;
  targetId?: string;
  targetIndex?: number;
}

export interface BookData {
  version: number;
  unit: string;
  titleVi: string;
  learningFocus?: string;
  pages: PageContent[];
  extendedVocabulary: VocabItem[];
  handbookEntries: HandbookEntry[];
  usefulPhrases: BookUsefulPhrase[];
}
