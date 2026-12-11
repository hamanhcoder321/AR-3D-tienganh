'use client';

import dynamic from 'next/dynamic';
import { useMemo, useRef, useState } from 'react';
import {
  Box,
  ExternalLink,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import ChipButton from '@/components/ui/ChipButton';
import IconButton from '@/components/ui/IconButton';
import ModalDialog from '@/components/ui/ModalDialog';
import {
  vocabToAIContext,
  type AITutorContext,
} from '@/lib/api/ai-tutor';
import type { ARContentManager } from '@/lib/ar/contentManager';
import type { BookData, HandbookEntry } from '@/lib/constants/vocabulary';
import { speakEnglishTerm } from '@/lib/utils/speech';

const ModelPreview3D = dynamic(() => import('@/components/ar/ModelPreview3D'), {
  ssr: false,
});

interface HandbookViewProps {
  bookData: BookData | null;
  contentManager?: ARContentManager | null;
  onOpenAI: (context: AITutorContext) => void;
}

type FilterGroup = 'all' | 'front' | 'rear' | 'extended' | 'ame';

export default function HandbookView({ bookData, contentManager, onOpenAI }: HandbookViewProps) {
  const [selectedGroup, setSelectedGroup] = useState<FilterGroup>('all');
  const [query, setQuery] = useState('');
  const [accent, setAccent] = useState<'en-GB' | 'en-US'>('en-GB');
  const [previewEntry, setPreviewEntry] = useState<HandbookEntry | null>(null);
  const previewDialogRef = useRef<HTMLDialogElement>(null);

  const entries = useMemo(() => bookData?.handbookEntries ?? [], [bookData]);
  const q = query.trim().toLowerCase();

  const filterTabs = useMemo(() => {
    const frontCount = entries.filter((e) => e.groupId === 'front').length;
    const rearCount = entries.filter((e) => e.groupId === 'rear').length;
    const extCount = entries.filter((e) => e.groupId === 'extended').length;
    const ameCount = entries.filter((e) => Boolean(e.americanEnglish)).length;

    return [
      { id: 'all' as const, label: `Tất cả (${entries.length})` },
      { id: 'front' as const, label: `Góc trước 1–15 (${frontCount})` },
      { id: 'rear' as const, label: `Góc sau 16–27 (${rearCount})` },
      { id: 'extended' as const, label: `Mở rộng 28–34 (${extCount})` },
      { id: 'ame' as const, label: `BrE / AmE (${ameCount})` },
    ];
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (selectedGroup === 'ame') {
        if (!entry.americanEnglish) return false;
      } else if (selectedGroup !== 'all' && entry.groupId !== selectedGroup) {
        return false;
      }
      if (!q) return true;
      return (
        String(entry.number) === q.replace(/^#/, '') ||
        entry.term.toLowerCase().includes(q) ||
        entry.meaningVi.toLowerCase().includes(q) ||
        (entry.americanEnglish?.toLowerCase().includes(q) ?? false) ||
        (entry.collocation?.toLowerCase().includes(q) ?? false) ||
        (entry.noteEn?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [entries, selectedGroup, q]);

  const open3DPreview = (entry: HandbookEntry) => {
    setPreviewEntry(entry);
    previewDialogRef.current?.showModal();
  };

  const close3DPreview = () => {
    previewDialogRef.current?.close();
    setPreviewEntry(null);
  };

  const relatedPreviewTerms = useMemo(() => {
    if (!previewEntry) return [];
    return entries.filter((e) => e.groupId === previewEntry.groupId);
  }, [entries, previewEntry]);

  return (
    <div className="space-y-4">
      {/* Thanh tìm kiếm & chọn giọng Audio */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <label htmlFor="handbook-search" className="sr-only">
            Tìm từ vựng Unit 2 theo tiếng Anh, tiếng Việt hoặc số thứ tự 1–34
          </label>
          <input
            id="handbook-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm từ Unit 2: bonnet, wing, hood, rear light, #25..."
            className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-900 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setAccent((a) => (a === 'en-GB' ? 'en-US' : 'en-GB'))}
          aria-label="Chuyển giọng phát âm Anh-Anh hoặc Anh-Mỹ"
          className="flex h-11 shrink-0 items-center gap-1 rounded-2xl border border-slate-800 bg-slate-900 px-3 font-mono text-xs font-semibold text-cyan-300 active:bg-slate-800"
        >
          <Volume2 className="h-4 w-4" aria-hidden />
          {accent === 'en-GB' ? 'UK' : 'US'}
        </button>
      </div>

      {/* Bộ lọc nhóm từ Unit 2 */}
      <div
        role="tablist"
        aria-label="Chọn nhóm từ vựng Unit 2"
        className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]"
      >
        {filterTabs.map((t) => (
          <ChipButton
            key={t.id}
            role="tab"
            variant="tab"
            active={selectedGroup === t.id}
            aria-selected={selectedGroup === t.id}
            onClick={() => setSelectedGroup(t.id)}
          >
            {t.label}
          </ChipButton>
        ))}
      </div>

      {/* Danh sách thẻ từ vựng Unit 2 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Hiển thị <b className="text-slate-200">{filteredEntries.length}</b> / {entries.length}{' '}
            từ vựng trọng tâm Unit 2
            {bookData?.pages ? ` · ${bookData.pages.length} sơ đồ AR 3D` : ''}
          </span>
        </div>

        {!bookData ? (
          <p className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
            Đang nạp bộ 34 từ vựng Unit 2…
          </p>
        ) : filteredEntries.length === 0 ? (
          <p className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
            Không tìm thấy từ vựng khớp với “{query}”.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {filteredEntries.map((entry) => {
              const primaryWord = entry.speechText.split(',')[0].trim();
              const dictUrl = `https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(
                primaryWord.toLowerCase().replace(/\s+/g, '-')
              )}`;
              return (
                <li
                  key={entry.id}
                  className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-cyan-300/90">
                        #{entry.number} · {entry.groupLabel}
                      </span>
                      <h3 lang="en" className="mt-0.5 text-lg font-bold text-white">
                        {entry.term}
                      </h3>
                      <p className="font-mono text-xs text-cyan-300">
                        {entry.ipa}
                        {entry.wordClass && (
                          <span className="text-slate-500"> · {entry.wordClass}</span>
                        )}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-amber-300">
                        {entry.meaningVi}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglishTerm(entry.speechText, { lang: accent })}
                      aria-label={`Nghe phát âm ${entry.term}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950 shadow active:scale-95"
                    >
                      <Volume2 className="h-5 w-5" aria-hidden />
                    </button>
                  </div>

                  {entry.americanEnglish && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-sky-200">
                        <b>BrE:</b> <span lang="en">{entry.term}</span>
                      </span>
                      <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-indigo-200">
                        <b>AmE:</b> <span lang="en">{entry.americanEnglish}</span>
                      </span>
                    </div>
                  )}

                  {entry.noteEn && (
                    <p className="mt-2 text-xs text-slate-300">
                      🔧 <span lang="en">{entry.noteEn}</span>
                    </p>
                  )}

                  {entry.collocation && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      <span className="font-semibold text-slate-300">Collocations:</span>{' '}
                      <span lang="en">{entry.collocation}</span>
                    </p>
                  )}

                  {entry.exampleEn && (
                    <div className="mt-2 rounded-xl bg-slate-950/60 px-3 py-2 text-xs">
                      <p lang="en" className="text-slate-200">
                        “{entry.exampleEn}”
                      </p>
                      {entry.exampleVi && <p className="mt-0.5 text-slate-400">{entry.exampleVi}</p>}
                    </div>
                  )}

                  {/* Các nút hành động: Xem 3D tương tác · Hỏi AI · Link Audio */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => open3DPreview(entry)}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-3 text-xs font-semibold text-cyan-200 active:bg-cyan-500/30"
                    >
                      <Box className="h-3.5 w-3.5" aria-hidden />
                      Xem mô hình 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAI(vocabToAIContext(entry, entry.unitLabel))}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-full border border-violet-500/40 bg-violet-500/15 px-3 text-xs font-semibold text-violet-200 active:bg-violet-500/30"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden />
                      Hỏi AI
                    </button>
                    <a
                      href={dictUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto inline-flex min-h-[36px] items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-cyan-300"
                    >
                      Audio từ điển <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Modal xem trước mô hình 3D 360° trực tiếp */}
      <ModalDialog
        dialogRef={previewDialogRef}
        labelledBy="preview-3d-title"
        onClose={() => setPreviewEntry(null)}
        onBackdropClose={() => setPreviewEntry(null)}
        className="w-[min(94vw,34rem)] max-h-[90dvh] border-cyan-500/30 bg-slate-950"
      >
        {previewEntry && (
          <div className="flex max-h-[90dvh] flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
              <div className="min-w-0">
                <h1 id="preview-3d-title" className="truncate text-base font-bold text-white">
                  {previewEntry.modelLabelVi}
                </h1>
                <p className="text-xs text-cyan-300">
                  #{previewEntry.number} · {previewEntry.groupLabel}
                </p>
              </div>
              <IconButton
                onClick={close3DPreview}
                aria-label="Đóng khung xem 3D"
                className="bg-slate-800 text-white active:bg-slate-700"
              >
                <X className="h-5 w-5" aria-hidden />
              </IconButton>
            </div>

            <div className="space-y-3 overflow-y-auto p-4">
              <ModelPreview3D
                modelType={previewEntry.modelType}
                contentItem={contentManager?.getPrimaryModelItem({
                  targetId: previewEntry.targetId,
                  targetIndex: previewEntry.targetIndex,
                  modelType: previewEntry.modelType,
                })}
                activeHighlight={previewEntry.highlightPart}
                activeVocab={previewEntry}
                className="h-64 w-full"
              />

              {/* Chip chuyển đổi nhanh các bộ phận trên cùng nhóm sơ đồ */}
              {relatedPreviewTerms.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                  {relatedPreviewTerms.map((rel) => (
                    <ChipButton
                      key={rel.id}
                      active={rel.id === previewEntry.id}
                      onClick={() => setPreviewEntry(rel)}
                      aria-pressed={rel.id === previewEntry.id}
                    >
                      {rel.number}. {rel.term}
                    </ChipButton>
                  ))}
                </div>
              )}

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 lang="en" className="text-xl font-bold text-white">
                      {previewEntry.number}. {previewEntry.term}
                    </h2>
                    <p className="font-mono text-xs text-cyan-300">{previewEntry.ipa}</p>
                    <p className="mt-1 text-base font-semibold text-amber-300">
                      {previewEntry.meaningVi}
                    </p>
                    {previewEntry.americanEnglish && (
                      <p className="mt-0.5 text-xs text-sky-300">
                        AmE: <span lang="en">{previewEntry.americanEnglish}</span>
                      </p>
                    )}
                  </div>
                  <IconButton
                    size="lg"
                    onClick={() => speakEnglishTerm(previewEntry.speechText, { lang: accent })}
                    aria-label={`Nghe phát âm ${previewEntry.term}`}
                    className="bg-cyan-400 text-slate-950"
                  >
                    <Volume2 className="h-5 w-5" aria-hidden />
                  </IconButton>
                </div>
                {previewEntry.noteEn && (
                  <p className="mt-2 text-xs text-slate-300">
                    🔧 <span lang="en">{previewEntry.noteEn}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
