import { CURATED_PAGES, type PageContent, type VocabItem } from '@/data/arVocabulary';

/** Cấu trúc public/ar/book.json do scripts/build_book.py sinh ra từ PDF */
interface BookJson {
  version: number;
  pages: Array<{
    targetIndex: number;
    figureId: string;
    figure: string;
    aspect: number;
    pdfPage: number;
    printedPage: number | null;
    unit: string;
    vocab: Array<{ term: string; ipa: string; vi: string; example: string }>;
  }>;
}

function slug(term: string): string {
  return term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Lọc phần trong ngoặc để Web Speech không đọc "open parenthesis" */
function speechOf(term: string): string {
  return term.replace(/\s*\(.*?\)/g, '').trim();
}

/** Tải book.json và ghép với nội dung biên soạn tay (ưu tiên nội dung biên soạn tay) */
export async function loadBook(): Promise<PageContent[]> {
  const res = await fetch('/ar/book.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('Không tải được dữ liệu sách (book.json).');
  const book = (await res.json()) as BookJson;

  return book.pages.map((p): PageContent => {
    const base = {
      targetIndex: p.targetIndex,
      figureId: p.figureId,
      figureSrc: p.figure,
      aspect: p.aspect,
      pdfPage: p.pdfPage,
      printedPage: p.printedPage,
    };
    const curated = CURATED_PAGES.find((c) => c.figureIds.includes(p.figureId));
    if (curated) {
      return {
        ...base,
        unit: curated.unit,
        titleVi: curated.titleVi,
        vocabulary: curated.vocabulary,
        curated: true,
      };
    }
    const vocabulary: VocabItem[] = p.vocab.map((v) => ({
      id: slug(v.term),
      term: v.term,
      speechText: speechOf(v.term),
      ipa: v.ipa,
      vietnamese: v.vi,
      exampleEn: v.example || undefined,
    }));
    return { ...base, unit: p.unit, vocabulary, curated: false };
  });
}
