'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Volume2 } from 'lucide-react';
import type { ARTargetConfig } from '@/data/arVocabulary';
import { isSpeechSupported, speakEnglishTerm, stopSpeech } from '@/lib/speech';

interface VocabularyCardProps {
  target: ARTargetConfig;
  index: number;
  onIndexChange: (index: number) => void;
}

export default function VocabularyCard({ target, index, onIndexChange }: VocabularyCardProps) {
  const [speaking, setSpeaking] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  // Mặc định thu gọn để thẻ không che mô hình 3D nổi trên trang giấy
  const [expanded, setExpanded] = useState(false);
  const total = target.vocabulary.length;
  const item = target.vocabulary[index] ?? target.vocabulary[0];

  // Dừng đọc khi đổi từ hoặc đóng thẻ
  useEffect(() => {
    setSpeechNote(null);
    return () => stopSpeech();
  }, [index, target.targetIndex]);

  const go = (delta: number) => onIndexChange((index + delta + total) % total);

  const handleSpeak = () => {
    // Phải gọi trực tiếp trong sự kiện bấm — Safari iOS không cho tự động đọc
    if (!isSpeechSupported()) {
      setSpeechNote('Trình duyệt này không hỗ trợ phát âm.');
      return;
    }
    setSpeechNote(null);
    speakEnglishTerm(item.speechText, {
      lang: 'en-US',
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: (message) => {
        setSpeaking(false);
        setSpeechNote(message);
      },
    });
  };

  return (
    <section
      aria-label={`Từ vựng: ${item.term}`}
      className="animate-slide-up safe-bottom safe-x pointer-events-auto w-full"
    >
      <div className="mx-auto max-w-lg overflow-hidden rounded-3xl border border-cyan-400/30 bg-slate-950/90 shadow-2xl shadow-cyan-950/50 backdrop-blur-md">
        {/* Chip chuyển từ */}
        <div className="flex gap-2 overflow-x-auto px-4 pt-3 [scrollbar-width:none]">
          {target.vocabulary.map((v, i) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onIndexChange(i)}
              aria-pressed={i === index}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                i === index
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 active:bg-slate-700'
              }`}
            >
              {v.term.split(' / ')[0]}
            </button>
          ))}
        </div>

        <div className="px-4 pb-4 pt-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-2xl font-bold leading-tight text-white">
                {item.term}
              </h2>
              <p className="mt-0.5 font-mono text-sm text-cyan-300">
                {item.ipa} <span className="text-slate-500">· {item.wordClass}</span>
              </p>
              <p className="mt-1.5 text-lg font-semibold text-amber-300">{item.vietnamese}</p>
            </div>

            <button
              type="button"
              onClick={handleSpeak}
              aria-label={`Nghe phát âm từ ${item.term}`}
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-slate-950 shadow-lg transition-transform active:scale-95 ${
                speaking ? 'animate-pulse bg-amber-300' : 'bg-cyan-400'
              }`}
            >
              <Volume2 className="h-7 w-7" aria-hidden />
            </button>
          </div>

          {speechNote && <p className="mt-2 text-xs text-rose-300">{speechNote}</p>}

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="mt-2 flex h-9 items-center gap-1 text-xs font-medium text-cyan-300"
          >
            {expanded ? 'Thu gọn' : 'Xem ví dụ & ghi chú kỹ thuật'}
            <ChevronDown
              className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>

          {expanded && (
            <div className="mb-1 space-y-2 rounded-2xl bg-slate-900/80 p-3 text-sm">
              <p className="text-slate-100">“{item.exampleEn}”</p>
              <p className="text-slate-400">{item.exampleVi}</p>
              <p className="border-t border-slate-800 pt-2 text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Cụm từ:</span> {item.collocation}
              </p>
              <p className="text-xs text-slate-400">💡 {item.technicalNote}</p>
            </div>
          )}

          <div className="mt-1 flex items-center justify-between">
            <button
              type="button"
              onClick={() => go(-1)}
              className="flex h-11 items-center gap-1 rounded-full bg-slate-800 pl-3 pr-4 text-sm font-medium text-slate-100 active:bg-slate-700"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden /> Từ trước
            </button>
            <span className="font-mono text-xs text-slate-500">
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
        </div>
      </div>
    </section>
  );
}
