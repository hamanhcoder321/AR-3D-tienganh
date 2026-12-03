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
import {
  ALL_HANDBOOK_ENTRIES,
  AUTOMOTIVE_ABBREVIATIONS,
  HANDBOOK_UNITS,
  type HandbookEntry,
} from '@/features/handbook/data/handbookData';
import type { PageContent } from '@/features/vocabulary/data/arVocabulary';
import type { ARContentManager } from '@/features/ar/services/contentManager';
import { speakEnglishTerm } from '@/lib/utils/speech';
import {
  vocabToAIContext,
  type AITutorContext,
} from '@/features/ai-tutor/components/AITutorPanel';

const ModelPreview3D = dynamic(() => import('@/features/models/components/ModelPreview3D'), {
  ssr: false,
});

interface HandbookViewProps {
  pages: PageContent[] | null;
  contentManager?: ARContentManager | null;
  onOpenAI: (context: AITutorContext) => void;
}

export default function HandbookView({ pages, contentManager, onOpenAI }: HandbookViewProps) {
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [accent, setAccent] = useState<'en-GB' | 'en-US'>('en-GB');
  const [previewEntry, setPreviewEntry] = useState<HandbookEntry | null>(null);
  const previewDialogRef = useRef<HTMLDialogElement>(null);

  const q = query.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    if (selectedUnit === 'abbr') return [];
    return ALL_HANDBOOK_ENTRIES.filter((entry) => {
      if (selectedUnit !== 'all' && entry.unitId !== selectedUnit) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.vietnamese.toLowerCase().includes(q) ||
        (entry.collocation?.toLowerCase().includes(q) ?? false) ||
        entry.unitLabel.toLowerCase().includes(q)
      );
    });
  }, [selectedUnit, q]);

  const filteredAbbrs = useMemo(() => {
    if (selectedUnit !== 'abbr' && !q) return [];
    return AUTOMOTIVE_ABBREVIATIONS.filter((a) => {
      if (!q) return true;
      return (
        a.abbr.toLowerCase().includes(q) ||
        a.fullForm.toLowerCase().includes(q) ||
        a.vietnamese.toLowerCase().includes(q)
      );
    });
  }, [selectedUnit, q]);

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
    return ALL_HANDBOOK_ENTRIES.filter((e) => e.modelType === previewEntry.modelType);
  }, [previewEntry]);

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
            Tìm từ vựng tiếng Anh hoặc nghĩa tiếng Việt
          </label>
          <input
            id="handbook-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm từ tiếng Anh, nghĩa Việt, ABS, GDI..."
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

      {/* Bộ lọc 8 Unit + Viết tắt */}
      <div
        role="tablist"
        aria-label="Chọn chủ đề trong Sổ tay từ vựng"
        className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]"
      >
        {HANDBOOK_UNITS.map((u) => (
          <button
            key={u.id}
            type="button"
            role="tab"
            aria-selected={selectedUnit === u.id}
            onClick={() => setSelectedUnit(u.id)}
            className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors ${
              selectedUnit === u.id
                ? 'bg-cyan-400 text-slate-950'
                : 'border border-slate-800 bg-slate-900 text-slate-300 active:bg-slate-800'
            }`}
          >
            {u.label}
          </button>
        ))}
      </div>

      {/* Bảng viết tắt chuyên ngành (Phụ lục B) */}
      {(selectedUnit === 'abbr' || (q && filteredAbbrs.length > 0)) && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Viết tắt kỹ thuật ô tô ({filteredAbbrs.length})
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {filteredAbbrs.map((item) => (
              <div
                key={item.abbr}
                className="flex items-start justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                      {item.abbr}
                    </span>
                    <span lang="en" className="truncate text-xs font-medium text-slate-200">
                      {item.fullForm}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{item.vietnamese}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speakEnglishTerm(item.fullForm, { lang: accent })}
                  aria-label={`Nghe phát âm ${item.fullForm}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-cyan-300 active:bg-slate-700"
                >
                  <Volume2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Danh sách thẻ từ vựng Sổ tay */}
      {selectedUnit !== 'abbr' && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Hiển thị <b className="text-slate-200">{filteredEntries.length}</b> thuật ngữ chuẩn hóa
              {pages ? ` · ${pages.length} sơ đồ AR 3D` : ''}
            </span>
          </div>

          {filteredEntries.length === 0 ? (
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
                          {entry.unitLabel}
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
                          {entry.vietnamese}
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
      )}

      {/* Modal xem trước mô hình 3D 360° trực tiếp (Native <dialog> theo Modern Web Guidance) */}
      <dialog
        ref={previewDialogRef}
        aria-labelledby="preview-3d-title"
        onClose={() => setPreviewEntry(null)}
        onClick={(e) => {
          const dialog = previewDialogRef.current;
          if (!dialog) return;
          const r = dialog.getBoundingClientRect();
          const outside =
            e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
          if (outside) close3DPreview();
        }}
        className="m-auto w-[min(94vw,34rem)] max-h-[90dvh] overflow-hidden rounded-3xl border border-cyan-500/30 bg-slate-950 p-0 text-slate-100 shadow-2xl"
      >
        {previewEntry && (
          <div className="flex max-h-[90dvh] flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
              <div className="min-w-0">
                <h1 id="preview-3d-title" className="truncate text-base font-bold text-white">
                  {previewEntry.modelLabelVi}
                </h1>
                <p className="text-xs text-cyan-300">{previewEntry.unitLabel}</p>
              </div>
              <button
                type="button"
                onClick={close3DPreview}
                aria-label="Đóng khung xem 3D"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-white active:bg-slate-700"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto p-4">
              <ModelPreview3D
                modelType={previewEntry.modelType}
                contentItem={contentManager?.getPrimaryModelItem({ modelType: previewEntry.modelType })}
                activeHighlight={previewEntry.highlightPart}
                className="h-64 w-full"
              />

              {/* Chip chuyển đổi nhanh các bộ phận trên cùng mô hình 3D */}
              {relatedPreviewTerms.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                  {relatedPreviewTerms.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => setPreviewEntry(rel)}
                      aria-pressed={rel.id === previewEntry.id}
                      className={`min-h-[34px] shrink-0 rounded-full px-3 text-xs font-medium ${
                        rel.id === previewEntry.id
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {rel.term.split(' / ')[0].replace(/\s*\(.*?\)/g, '')}
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 lang="en" className="text-xl font-bold text-white">
                      {previewEntry.term}
                    </h2>
                    <p className="font-mono text-xs text-cyan-300">{previewEntry.ipa}</p>
                    <p className="mt-1 text-base font-semibold text-amber-300">
                      {previewEntry.vietnamese}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakEnglishTerm(previewEntry.speechText, { lang: accent })}
                    aria-label={`Nghe phát âm ${previewEntry.term}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950"
                  >
                    <Volume2 className="h-5 w-5" aria-hidden />
                  </button>
                </div>
                {previewEntry.technicalNote && (
                  <p className="mt-2 text-xs text-slate-300">🔧 {previewEntry.technicalNote}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
