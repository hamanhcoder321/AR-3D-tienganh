'use client';

import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Sparkles,
  Square,
  Users,
  Volume2,
} from 'lucide-react';
import ChipButton from '@/components/ui/ChipButton';
import type { AITutorContext } from '@/lib/api/ai-tutor';
import type { SpeakingSectionData } from '@/lib/constants/skills';
import { speakEnglishTerm, stopSpeech } from '@/lib/utils/speech';

type SpeakingSubTab = 'process' | 'discussion';
type PairRoleMode = 'both' | 'A' | 'B';

interface SpeakingSectionProps {
  data: SpeakingSectionData;
  onOpenAI?: (context: AITutorContext) => void;
}

export default function SpeakingSection({ data, onOpenAI }: SpeakingSectionProps) {
  const [subTab, setSubTab] = useState<SpeakingSubTab>('process');
  const [accent, setAccent] = useState<'en-GB' | 'en-US'>('en-GB');
  const [slow, setSlow] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [pairRole, setPairRole] = useState<PairRoleMode>('both');
  const [showModelProcess, setShowModelProcess] = useState(true);
  const [openQuestionIds, setOpenQuestionIds] = useState<Record<number, boolean>>({ 1: true });

  useEffect(() => () => stopSpeech(), [subTab]);

  const playLine = (id: string, text: string) => {
    if (speakingId === id) {
      stopSpeech();
      setSpeakingId(null);
      return;
    }
    speakEnglishTerm(text, {
      lang: accent,
      rate: slow ? 0.78 : 0.94,
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const process = data.processDescription;
  const discussion = data.workplaceDiscussion;

  return (
    <div className="space-y-4">
      {/* Chọn bài nói + tùy chọn giọng đọc mẫu */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Chọn bài luyện nói Unit 2"
          className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]"
        >
          <ChipButton
            role="tab"
            variant="tab"
            active={subTab === 'process'}
            aria-selected={subTab === 'process'}
            onClick={() => setSubTab('process')}
          >
            1. Quy trình 9 bước
          </ChipButton>
          <ChipButton
            role="tab"
            variant="tab"
            active={subTab === 'discussion'}
            aria-selected={subTab === 'discussion'}
            onClick={() => setSubTab('discussion')}
          >
            2. Phỏng vấn &amp; Sự cố
          </ChipButton>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAccent((a) => (a === 'en-GB' ? 'en-US' : 'en-GB'))}
            aria-label="Chuyển giọng đọc mẫu Anh-Anh hoặc Anh-Mỹ"
            className="min-h-[34px] rounded-full border border-slate-700 bg-slate-900 px-2.5 font-mono text-[11px] font-semibold text-cyan-300"
          >
            {accent === 'en-GB' ? 'UK' : 'US'}
          </button>
          <button
            type="button"
            onClick={() => setSlow((s) => !s)}
            aria-pressed={slow}
            aria-label="Chuyển tốc độ đọc mẫu chậm"
            className={`min-h-[34px] rounded-full border px-2.5 font-mono text-[11px] font-semibold ${
              slow
                ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {slow ? '0.8×' : '1×'}
          </button>
        </div>
      </div>

      {/* ══════════════════ BÀI 1: MÔ TẢ QUY TRÌNH 9 BƯỚC ══════════════════ */}
      {subTab === 'process' && (
        <div className="space-y-4">
          {/* Language Box — Cụm từ nối */}
          <section className="space-y-2.5 rounded-2xl border border-cyan-500/30 bg-slate-900/75 p-4">
            <h2 className="text-sm font-bold text-white">{process.titleVi}</h2>
            <p lang="en" className="text-xs leading-relaxed text-slate-300">
              {process.instructionEn}
            </p>
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                Language Box — Cụm từ nối quy trình (chạm để nghe phát âm)
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {process.languageBoxPhrases.map((phrase, idx) => {
                  const id = `langbox-${idx}`;
                  const active = speakingId === id;
                  return (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => playLine(id, phrase.replace(/\.\.\./g, ''))}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                        active
                          ? 'border-amber-300 bg-amber-300/20 text-amber-100'
                          : 'border-slate-700 bg-slate-950/80 text-cyan-100 active:bg-slate-800'
                      }`}
                    >
                      <Volume2 className="h-3 w-3 shrink-0 text-cyan-300" aria-hidden />
                      <span lang="en">{phrase}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Tóm tắt 9 bước gợi ý nói */}
          <section className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <h3 className="text-sm font-bold text-white">
              Tóm tắt 9 bước gợi ý nói (nhìn từ khóa &amp; tự diễn đạt)
            </h3>
            <ol className="grid gap-1.5 sm:grid-cols-2">
              {process.stepsSummary.map((st) => (
                <li
                  key={st.step}
                  className="flex items-start gap-2 rounded-xl bg-slate-950/70 px-2.5 py-2 text-xs"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400/20 font-mono text-[11px] font-bold text-cyan-300">
                    {st.step}
                  </span>
                  <div className="min-w-0">
                    <p lang="en" className="font-medium text-slate-100">
                      {st.en}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{st.vi}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Bài mô tả mẫu (Model Answer) có nút nghe từng câu & nghe cả bài */}
          <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Bài mô tả mẫu (Model Answer)
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    playLine(
                      'model-all',
                      process.modelAnswer.map((m) => m.en).join(' ')
                    )
                  }
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-bold ${
                    speakingId === 'model-all'
                      ? 'bg-amber-300 text-slate-950'
                      : 'bg-cyan-400 text-slate-950'
                  }`}
                >
                  {speakingId === 'model-all' ? (
                    <>
                      <Square className="h-3 w-3 fill-current" aria-hidden /> Dừng đọc
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden /> Nghe toàn bài
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowModelProcess((v) => !v)}
                  aria-expanded={showModelProcess}
                  className="min-h-[34px] rounded-full border border-slate-700 bg-slate-950 px-3 text-xs text-slate-300"
                >
                  {showModelProcess ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
            </div>

            {showModelProcess && (
              <div className="space-y-2">
                {process.modelAnswer.map((seg, i) => {
                  const id = `model-seg-${i}`;
                  const active = speakingId === id;
                  return (
                    <div
                      key={i}
                      className="flex items-start justify-between gap-2.5 rounded-xl bg-slate-950/70 p-3 text-xs"
                    >
                      <div>
                        <p lang="en" className="leading-relaxed text-slate-100">
                          {seg.en}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">{seg.vi}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => playLine(id, seg.en)}
                        aria-label={`Nghe câu mẫu ${i + 1}`}
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                          active
                            ? 'border-amber-300 bg-amber-300/20 text-amber-200'
                            : 'border-slate-700 bg-slate-900 text-cyan-300'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Luyện nói cặp đôi Student A / Student B */}
          <section className="space-y-3 rounded-2xl border border-emerald-500/30 bg-slate-900/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-300">
                <Users className="h-4 w-4" aria-hidden />
                Mẫu luyện nói cặp đôi (Pair Work · Student A / B)
              </h3>
              <div className="flex gap-1">
                {(
                  [
                    { id: 'both', label: 'Xem cả 2' },
                    { id: 'A', label: 'Tôi nói vai A' },
                    { id: 'B', label: 'Tôi nói vai B' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPairRole(mode.id)}
                    aria-pressed={pairRole === mode.id}
                    className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-semibold ${
                      pairRole === mode.id
                        ? 'bg-emerald-400 text-slate-950'
                        : 'border border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {process.pairWork.map((ex) => {
                const aId = `pair-a-${ex.round}`;
                const bId = `pair-b-${ex.round}`;
                return (
                  <div
                    key={ex.round}
                    className="grid gap-2 rounded-2xl border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-2"
                  >
                    <div
                      className={`rounded-xl border p-2.5 text-xs ${
                        pairRole === 'A'
                          ? 'border-cyan-400/50 bg-cyan-500/10'
                          : 'border-slate-800 bg-slate-900/75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-cyan-300">
                          Student A {pairRole === 'A' ? '· Lượt của bạn' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => playLine(aId, ex.studentAEn)}
                          aria-label={`Nghe lượt ${ex.round} Student A`}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800 text-cyan-300"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                      <p lang="en" className="mt-1 leading-relaxed text-slate-100">
                        {ex.studentAEn}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{ex.studentAVi}</p>
                    </div>

                    <div
                      className={`rounded-xl border p-2.5 text-xs ${
                        pairRole === 'B'
                          ? 'border-amber-400/50 bg-amber-500/10'
                          : 'border-slate-800 bg-slate-900/75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-amber-300">
                          Student B {pairRole === 'B' ? '· Lượt của bạn' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => playLine(bId, ex.studentBEn)}
                          aria-label={`Nghe lượt ${ex.round} Student B`}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800 text-amber-300"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                      <p lang="en" className="mt-1 leading-relaxed text-slate-100">
                        {ex.studentBEn}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{ex.studentBVi}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ══════════════════ BÀI 2: PHỎNG VẤN & THẢO LUẬN SỰ CỐ ══════════════════ */}
      {subTab === 'discussion' && (
        <section className="space-y-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <h2 className="text-sm font-bold text-white">{discussion.titleVi}</h2>
            <p lang="en" className="mt-1 text-xs leading-relaxed text-slate-300">
              {discussion.instructionEn}
            </p>
          </div>

          <div className="space-y-3">
            {discussion.questions.map((q) => {
              const isOpen = Boolean(openQuestionIds[q.number]);
              const qAudioId = `disc-q-${q.number}`;
              const aAudioId = `disc-a-${q.number}`;

              return (
                <div
                  key={q.number}
                  className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-cyan-300">
                        Question {q.number}
                      </span>
                      <h3 lang="en" className="mt-0.5 text-sm font-bold text-white">
                        {q.questionEn}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400">{q.questionVi}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => playLine(qAudioId, q.questionEn)}
                      aria-label={`Nghe câu hỏi ${q.number}`}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        speakingId === qAudioId
                          ? 'bg-amber-300 text-slate-950'
                          : 'bg-cyan-400 text-slate-950'
                      }`}
                    >
                      <Volume2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenQuestionIds((prev) => ({
                          ...prev,
                          [q.number]: !prev[q.number],
                        }))
                      }
                      aria-expanded={isOpen}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-slate-700 bg-slate-950 px-3 text-xs font-semibold text-cyan-300"
                    >
                      {isOpen ? 'Ẩn gợi ý trả lời' : 'Xem gợi ý trả lời mẫu'}
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        aria-hidden
                      />
                    </button>

                    {onOpenAI && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenAI({
                            unit: 'Unit 2: The Exterior — Speaking',
                            term: q.questionEn,
                            meaningVi: q.questionVi,
                            noteEn: q.sampleAnswerEn,
                          })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/15 px-3 text-xs font-semibold text-violet-200"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden />
                        Luyện nói cùng AI
                      </button>
                    )}
                  </div>

                  {isOpen && (
                    <div className="mt-2.5 rounded-xl border border-slate-800 bg-slate-950/75 p-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <p lang="en" className="leading-relaxed text-slate-100">
                          “{q.sampleAnswerEn}”
                        </p>
                        <button
                          type="button"
                          onClick={() => playLine(aAudioId, q.sampleAnswerEn)}
                          aria-label={`Nghe câu trả lời mẫu ${q.number}`}
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                            speakingId === aAudioId
                              ? 'border-amber-300 bg-amber-300/20 text-amber-200'
                              : 'border-slate-700 bg-slate-900 text-cyan-300'
                          }`}
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                      <p className="mt-1.5 border-t border-slate-800/80 pt-1.5 text-slate-400">
                        {q.sampleAnswerVi}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
