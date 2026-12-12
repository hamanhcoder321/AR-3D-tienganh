'use client';

import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Volume2,
} from 'lucide-react';
import ChipButton from '@/components/ui/ChipButton';
import type { PageContent, VocabItem } from '@/lib/constants/vocabulary';
import { isSpeechSupported, speakEnglishTerm, stopSpeech } from '@/lib/utils/speech';

interface VocabularyCardProps {
  page: PageContent;
  index: number;
  onIndexChange: (index: number) => void;
  onAskAI?: (item: VocabItem, page: PageContent) => void;
}

export default function VocabularyCard({
  page,
  index,
  onIndexChange,
  onAskAI,
}: VocabularyCardProps) {
  const [speaking, setSpeaking] = useState<'term' | 'example' | null>(null);
  const [accent, setAccent] = useState<'en-US' | 'en-GB'>('en-GB');
  const [slow, setSlow] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  // Mặc định thu gọn để thẻ không che mô hình 3D AR đang chuyển động phía trên
  const [expanded, setExpanded] = useState(false);

  const total = page.vocabulary.length;
  const item = page.vocabulary[index] ?? page.vocabulary[0];

  useEffect(() => {
    setSpeechNote(null);
    return () => stopSpeech();
  }, [index, page.targetIndex]);

  if (!item) return null;

  const hasDetails = Boolean(
    item.exampleEn || item.exampleVi || item.collocation || item.noteEn || item.americanEnglish
  );
  const go = (delta: number) => onIndexChange((index + delta + total) % total);

  const speak = (text: string, kind: 'term' | 'example') => {
    if (!isSpeechSupported()) {
      setSpeechNote('Trình duyệt hiện tại không hỗ trợ đọc phát âm tự động.');
      return;
    }
    setSpeechNote(null);
    speakEnglishTerm(text, {
      lang: accent,
      rate: slow ? 0.72 : 0.94,
      onStart: () => setSpeaking(kind),
      onEnd: () => setSpeaking(null),
      onError: (message) => {
        setSpeaking(null);
        setSpeechNote(message);
      },
    });
  };

  return (
    <section
      aria-label={`Từ vựng #${item.number}: ${item.term}`}
      className="animate-slide-up safe-bottom safe-x pointer-events-auto w-full"
    >
      <div className="mx-auto max-w-lg overflow-hidden rounded-3xl border border-cyan-400/30 bg-slate-950/88 shadow-2xl shadow-cyan-950/50 backdrop-blur-md">
        {/* Thanh chuyển từ trên trang đang quét: trang sổ tay 2 từ hiển thị dạng 2 nút lớn cân đối */}
        {page.vocabulary.length === 2 ? (
          <div className="grid grid-cols-2 gap-1.5 px-3.5 pt-2.5">
            {page.vocabulary.map((v, i) => (
              <ChipButton
                key={v.id}
                active={i === index}
                onClick={() => onIndexChange(i)}
                aria-pressed={i === index}
                className="w-full justify-center truncate text-center"
              >
                {v.number}. {v.term}
              </ChipButton>
            ))}
          </div>
        ) : (
          <div className="flex gap-1.5 overflow-x-auto px-3.5 pt-2.5 [scrollbar-width:none]">
            {page.vocabulary.map((v, i) => (
              <ChipButton
                key={v.id}
                active={i === index}
                onClick={() => onIndexChange(i)}
                aria-pressed={i === index}
              >
                {v.number}. {v.term}
              </ChipButton>
            ))}
          </div>
        )}

        <div className="px-3.5 pb-3 pt-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-emerald-300/90">
                ✦ #{item.number} ·{' '}
                {page.pageKind === 'handbookPage'
                  ? `Trang sổ tay${page.sourceImage ? ` (${page.sourceImage.replace(/\.JPG$/i, '')})` : ''}`
                  : page.modelLabelVi}
              </p>
              <h2
                lang="en"
                className="mt-0.5 break-words text-xl font-bold leading-tight text-white sm:text-2xl"
              >
                {item.term}
              </h2>
              {(item.ipa || item.wordClass) && (
                <p className="mt-0.5 font-mono text-xs text-cyan-300 sm:text-sm">
                  {item.ipa}
                  {item.wordClass && <span className="text-slate-400"> · {item.wordClass}</span>}
                </p>
              )}
              <p className="mt-1 text-base font-semibold text-amber-300 sm:text-lg">
                {item.meaningVi}
              </p>
              {item.americanEnglish && (
                <p className="mt-0.5 text-[11px] text-sky-300">
                  <b>BrE:</b> <span lang="en">{item.term}</span> · <b>AmE:</b>{' '}
                  <span lang="en">{item.americanEnglish}</span>
                </p>
              )}
              {page.pageKind === 'handbookPage' && !expanded && (item.collocation || item.exampleEn) && (
                <div className="mt-1 space-y-0.5 text-[11px] leading-snug">
                  {item.collocation && (
                    <p className="truncate text-slate-300">
                      <span className="text-slate-400">Collocations:</span>{' '}
                      <span lang="en">{item.collocation}</span>
                    </p>
                  )}
                  {item.exampleEn && (
                    <p lang="en" className="truncate text-slate-200/90">
                      “{item.exampleEn}”
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Nút phát âm chính + công tắc giọng UK/US & tốc độ */}
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <button
                type="button"
                onClick={() => speak(item.speechText, 'term')}
                aria-label={`Nghe phát âm từ ${item.term}`}
                className={`flex h-12 w-12 items-center justify-center rounded-full text-slate-950 shadow-lg transition-transform active:scale-95 ${
                  speaking === 'term' ? 'animate-pulse bg-amber-300' : 'bg-cyan-400'
                }`}
              >
                <Volume2 className="h-6 w-6" aria-hidden />
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAccent((a) => (a === 'en-GB' ? 'en-US' : 'en-GB'))}
                  aria-label="Đổi giọng Anh-Anh hoặc Anh-Mỹ"
                  className="min-h-[28px] rounded-full border border-slate-700 bg-slate-900 px-2 font-mono text-[10px] font-semibold text-slate-200 active:bg-slate-800"
                >
                  {accent === 'en-GB' ? 'UK' : 'US'}
                </button>
                <button
                  type="button"
                  onClick={() => setSlow((s) => !s)}
                  aria-pressed={slow}
                  aria-label="Chuyển tốc độ phát âm chậm"
                  className={`min-h-[28px] rounded-full border px-2 font-mono text-[10px] font-semibold ${
                    slow
                      ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {slow ? '0.7×' : '1×'}
                </button>
              </div>
            </div>
          </div>

          {speechNote && <p className="mt-1.5 text-xs text-rose-300">{speechNote}</p>}

          {/* Thanh hành động nhanh: Xem chi tiết · Hỏi AI */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {hasDetails ? (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="flex min-h-[36px] items-center gap-1 text-xs font-medium text-cyan-300"
              >
                {expanded ? 'Thu gọn chi tiết' : 'Ví dụ & ghi chú'}
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  aria-hidden
                />
              </button>
            ) : (
              <span />
            )}

            {onAskAI && (
              <button
                type="button"
                onClick={() => onAskAI(item, page)}
                className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/20 px-3 text-xs font-semibold text-violet-200 active:bg-violet-500/35"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-300" aria-hidden />
                Hỏi AI từ này
              </button>
            )}
          </div>

          {expanded && (
            <div className="mb-2 mt-1 space-y-2 rounded-2xl bg-slate-900/85 p-3 text-xs sm:text-sm">
              {item.noteEn && (
                <p className="text-xs text-slate-200">
                  🔧 <span lang="en">{item.noteEn}</span>
                </p>
              )}

              {item.exampleEn && (
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p lang="en" className="text-slate-100">
                      “{item.exampleEn}”
                    </p>
                    {item.exampleVi && <p className="mt-0.5 text-slate-400">{item.exampleVi}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => speak(item.exampleEn!, 'example')}
                    aria-label="Nghe đọc câu ví dụ"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                      speaking === 'example'
                        ? 'border-amber-300 bg-amber-300/20 text-amber-200'
                        : 'border-slate-700 bg-slate-800 text-cyan-300'
                    }`}
                  >
                    <Volume2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              )}

              {item.collocation && (
                <p className="border-t border-slate-800 pt-1.5 text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">Collocations:</span>{' '}
                  <span lang="en">{item.collocation}</span>
                </p>
              )}

              <div className="border-t border-slate-800 pt-1.5 text-[11px] text-slate-400">
                <span>
                  #{item.number} · {page.unit}
                </span>
              </div>
            </div>
          )}

          {/* Điều hướng từ trước / từ tiếp (ẩn khi trang sổ tay chỉ có 2 từ vì đã có 2 nút lớn phía trên) */}
          {total > 2 && (
            <div className="mt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => go(-1)}
                className="flex h-11 items-center gap-1 rounded-full bg-slate-800 pl-3 pr-4 text-sm font-medium text-slate-100 active:bg-slate-700"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden /> Từ trước
              </button>
              <span className="font-mono text-xs text-slate-400">
                {index + 1} / {total}
              </span>
              <button
                type="button"
                onClick={() => go(1)}
                className="flex h-11 items-center gap-1 rounded-full bg-slate-800 pl-4 pr-3 text-sm font-medium text-slate-100 active:bg-slate-700"
              >
                Từ tiếp <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
