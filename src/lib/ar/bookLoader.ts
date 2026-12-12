import { AR_PATHS } from '@/lib/constants/ar-config';
import type {
  ARModelType,
  BookData,
  BookUsefulPhrase,
  HandbookEntry,
  PageContent,
  VocabItem,
} from '@/lib/constants/vocabulary';

interface RawVocabJson {
  id?: string;
  number?: number;
  term: string;
  speechText?: string;
  ipa?: string;
  wordClass?: string;
  meaningVi?: string;
  vi?: string;
  collocation?: string;
  exampleEn?: string;
  example?: string;
  exampleVi?: string;
  noteEn?: string;
  americanEnglish?: string;
  highlightPart?: string;
}

interface RawBookJson {
  version: number;
  unit?: string;
  titleVi?: string;
  learningFocus?: string;
  pages: Array<{
    targetIndex: number;
    figureId: string;
    figure: string;
    aspect: number;
    pageKind?: 'diagram' | 'handbookPage';
    sourceImage?: string;
    unit: string;
    titleVi?: string;
    modelType?: ARModelType;
    modelLabelVi?: string;
    glbUrl?: string;
    vocab: RawVocabJson[];
  }>;
  extendedVocabulary?: RawVocabJson[];
  usefulPhrases?: BookUsefulPhrase[];
}

function slug(term: string): string {
  return term
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function speechOf(term: string): string {
  return term.replace(/\s*\(.*?\)/g, '').trim();
}

function normalizeVocabItem(raw: RawVocabJson, fallbackNumber: number): VocabItem {
  return {
    id: raw.id ?? `vocab-${fallbackNumber}-${slug(raw.term)}`,
    number: raw.number ?? fallbackNumber,
    term: raw.term,
    speechText: raw.speechText ?? speechOf(raw.term),
    ipa: raw.ipa ?? '',
    wordClass: raw.wordClass,
    meaningVi: raw.meaningVi ?? raw.vi ?? '',
    collocation: raw.collocation,
    exampleEn: raw.exampleEn ?? (raw.example || undefined),
    exampleVi: raw.exampleVi,
    noteEn: raw.noteEn,
    americanEnglish: raw.americanEnglish,
    highlightPart: raw.highlightPart,
  };
}

/**
 * Tải toàn bộ dữ liệu Unit 2 (The Exterior) từ `public/ar/book.json`,
 * bao gồm 2 sơ đồ AR (1–15, 16–27), nhóm từ mở rộng (28–34) và danh sách Sổ tay thống nhất.
 */
export async function loadBookData(): Promise<BookData> {
  const res = await fetch(AR_PATHS.BOOK_DATA, { cache: 'no-cache' });
  if (!res.ok) throw new Error('Không tải được dữ liệu sách (book.json).');
  const raw = (await res.json()) as RawBookJson;

  let seq = 1;
  const pages: PageContent[] = (raw.pages ?? []).map((p): PageContent => {
    const defaultModelType: ARModelType =
      p.figureId.includes('rear') ? 'carExteriorRear' : 'carExteriorFront';
    const vocabulary = (p.vocab ?? []).map((v) => normalizeVocabItem(v, seq++));

    return {
      targetIndex: p.targetIndex,
      figureId: p.figureId,
      figureSrc: p.figure,
      aspect: p.aspect,
      pageKind: p.pageKind,
      sourceImage: p.sourceImage,
      unit: p.unit,
      titleVi: p.titleVi ?? p.unit,
      modelType: p.modelType ?? defaultModelType,
      modelLabelVi: p.modelLabelVi ?? 'Mô hình 3D Ngoại thất ô tô',
      glbUrl: p.glbUrl,
      vocabulary,
    };
  });

  const extendedVocabulary: VocabItem[] = (raw.extendedVocabulary ?? []).map((v) =>
    normalizeVocabItem(v, seq++)
  );

  const unitLabel = raw.unit ?? 'Unit 2. The Exterior';
  const handbookEntries: HandbookEntry[] = [];

  for (const page of pages) {
    // Chỉ lấy 2 sơ đồ chuẩn (#1–#27) vào danh sách Sổ tay để tránh trùng lặp với 17 trang sổ tay AR
    if (page.pageKind === 'handbookPage') continue;
    const isRear = page.modelType === 'carExteriorRear' || page.figureId.includes('rear');
    const groupId = isRear ? 'rear' : 'front';
    const groupLabel = isRear ? 'Góc sau & hông xe (16–27)' : 'Góc trước & thân xe (1–15)';

    for (const item of page.vocabulary) {
      handbookEntries.push({
        ...item,
        groupId,
        groupLabel,
        unitLabel: page.unit,
        modelType: page.modelType,
        modelLabelVi: page.modelLabelVi,
        targetId: page.figureId,
        targetIndex: page.targetIndex,
      });
    }
  }

  for (const item of extendedVocabulary) {
    const useRear = item.highlightPart === 'boot' || item.highlightPart === 'spareTyre';
    handbookEntries.push({
      ...item,
      groupId: 'extended',
      groupLabel: 'Từ mở rộng Unit 2 (28–34)',
      unitLabel,
      modelType: useRear ? 'carExteriorRear' : 'carExteriorFront',
      modelLabelVi: 'Mô hình 3D Ngoại thất ô tô — Thực hành thay lốp & hộp số',
    });
  }

  return {
    version: raw.version,
    unit: unitLabel,
    titleVi: raw.titleVi ?? 'Ngoại thất ô tô',
    learningFocus: raw.learningFocus,
    pages,
    extendedVocabulary,
    handbookEntries,
    usefulPhrases: raw.usefulPhrases ?? [],
  };
}

export async function loadBook(): Promise<PageContent[]> {
  const data = await loadBookData();
  return data.pages;
}
