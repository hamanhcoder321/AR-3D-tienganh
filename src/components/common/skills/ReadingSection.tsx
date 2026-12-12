'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Languages,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import ChipButton from '@/components/ui/ChipButton';
import type { AITutorContext } from '@/lib/api/ai-tutor';
import type { ReadingSectionData } from '@/lib/constants/skills';
import { speakEnglishTerm } from '@/lib/utils/speech';

type ReadingPassageTab = 'builtToOrder' | 'smartCar';

interface ReadingSectionProps {
  data: ReadingSectionData;
  onOpenAI?: (context: AITutorContext) => void;
}

export default function ReadingSection({ data, onOpenAI }: ReadingSectionProps) {
  const [passageTab, setPassageTab] = useState<ReadingPassageTab>('builtToOrder');
  const [showTranslation, setShowTranslation] = useState(true);

  // State bài tập Thể bị động (Exercise 04)
  const [passiveInputs, setPassiveInputs] = useState<Record<number, string>>({
    1: 'is produced',
  });
  const [passiveChecked, setPassiveChecked] = useState(false);

  // Ghi chú câu hỏi thảo luận Over to You
  const [smartNotes, setSmartNotes] = useState<Record<number, string>>({});

  const built = data.builtToOrder;
  const smart = data.smartCar;

  const isPassiveRight = (num: number, accepted: string[]) => {
    const val = (passiveInputs[num] ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    return accepted.some((ans) => ans.toLowerCase() === val);
  };

  const passiveScore = built.passiveGrammar.exercises.filter((ex) =>
    isPassiveRight(ex.number, ex.acceptedAnswers)
  ).length;

  return (
    <div className="space-y-4">
      {/* Chọn bài đọc + công tắc song ngữ */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Chọn bài đọc Unit 2"
          className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]"
        >
          <ChipButton
            role="tab"
            variant="tab"
            active={passageTab === 'builtToOrder'}
            aria-selected={passageTab === 'builtToOrder'}
            onClick={() => setPassageTab('builtToOrder')}
          >
            1. Built to Order (9 bước)
          </ChipButton>
          <ChipButton
            role="tab"
            variant="tab"
            active={passageTab === 'smartCar'}
            aria-selected={passageTab === 'smartCar'}
            onClick={() => setPassageTab('smartCar')}
          >
            2. The smart
          </ChipButton>
        </div>

        <button
          type="button"
          onClick={() => setShowTranslation((v) => !v)}
          aria-pressed={showTranslation}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
            showTranslation
              ? 'border-amber-400/45 bg-amber-400/15 text-amber-200'
              : 'border-slate-700 bg-slate-900 text-slate-300'
          }`}
        >
          <Languages className="h-3.5 w-3.5" aria-hidden />
          {showTranslation ? 'Đang hiện dịch Việt' : 'Chỉ hiện Tiếng Anh'}
        </button>
      </div>

      {/* ══════════════════ BÀI ĐỌC 1: BUILT TO ORDER ══════════════════ */}
      {passageTab === 'builtToOrder' && (
        <div className="space-y-4">
          {/* Văn bản chính song ngữ */}
          <article className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                  {built.titleEn}
                </p>
                <h2 className="mt-0.5 text-base font-bold text-white">{built.titleVi}</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakEnglishTerm(built.paragraphs.map((p) => p.en).join(' '), {
                    lang: 'en-GB',
                    rate: 0.92,
                  })
                }
                aria-label="Nghe đọc toàn bộ bài Built to Order"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950 active:scale-95"
              >
                <Volume2 className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="space-y-3">
              {built.paragraphs.map((para, idx) => (
                <div key={idx} className="rounded-xl bg-slate-950/65 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p lang="en" className="text-xs leading-relaxed text-slate-100 sm:text-sm">
                      {para.en}
                    </p>
                    <button
                      type="button"
                      onClick={() => speakEnglishTerm(para.en, { lang: 'en-GB', rate: 0.92 })}
                      aria-label={`Nghe đoạn ${idx + 1}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-cyan-300 active:bg-slate-800"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                  {showTranslation && (
                    <p className="mt-1.5 border-t border-slate-800/80 pt-1.5 text-xs leading-relaxed text-slate-400">
                      {para.vi}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </article>

          {/* Sơ đồ 9 bước quy trình sản xuất */}
          <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <h3 className="text-sm font-bold text-white">
              Sơ đồ 9 bước quy trình sản xuất (Production Process Diagram)
            </h3>
            <ol className="space-y-2">
              {built.steps.map((st) => (
                <li
                  key={st.step}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/65 p-2.5"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-400/20 font-mono text-xs font-bold text-cyan-300">
                    {st.step}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p lang="en" className="text-xs font-medium text-slate-100">
                      {st.en}
                    </p>
                    {showTranslation && (
                      <p className="mt-0.5 text-[11px] text-slate-400">{st.vi}</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Cấu trúc Thể bị động + Bài tập 7 câu */}
          <section className="space-y-3 rounded-2xl border border-violet-500/30 bg-slate-900/75 p-4">
            <div>
              <p className="font-mono text-[11px] uppercase text-violet-300">
                {built.passiveGrammar.titleEn}
              </p>
              <h3 className="mt-0.5 text-sm font-bold text-white">
                {built.passiveGrammar.titleVi}
              </h3>
              <p lang="en" className="mt-1 text-xs text-slate-300">
                {built.passiveGrammar.explanationEn}
              </p>
              {showTranslation && (
                <p className="mt-1 text-xs text-slate-400">{built.passiveGrammar.explanationVi}</p>
              )}
            </div>

            <div className="space-y-1.5 rounded-xl bg-slate-950/75 p-3">
              {built.passiveGrammar.formulas.map((f, i) => (
                <p key={i} className="font-mono text-xs font-semibold text-cyan-300">
                  • {f}
                </p>
              ))}
            </div>

            <div className="space-y-1.5">
              {built.passiveGrammar.examples.map((ex, i) => (
                <div key={i} className="rounded-xl bg-slate-950/55 px-3 py-2 text-xs">
                  <p lang="en" className="text-slate-100">
                    “{ex.en}”
                  </p>
                  {showTranslation && <p className="mt-0.5 text-slate-400">{ex.vi}</p>}
                </div>
              ))}
            </div>

            {/* Bài tập thực hành Exercise 04 */}
            <div className="space-y-2.5 border-t border-slate-800 pt-3">
              <p className="text-xs font-bold text-amber-300">
                Luyện tập nhanh (Exercise 04): Chia động từ ở thể bị động
              </p>
              <div className="space-y-2">
                {built.passiveGrammar.exercises.map((ex) => {
                  const inputId = `passive-ex-${ex.number}`;
                  const right = isPassiveRight(ex.number, ex.acceptedAnswers);
                  return (
                    <div
                      key={ex.number}
                      className={`rounded-xl border p-2.5 text-xs ${
                        passiveChecked
                          ? right
                            ? 'border-emerald-500/45 bg-emerald-500/10'
                            : 'border-rose-500/45 bg-rose-500/10'
                          : 'border-slate-800 bg-slate-950/70'
                      }`}
                    >
                      <label htmlFor={inputId} className="block leading-relaxed text-slate-200">
                        <span className="mr-1 font-mono font-bold text-cyan-300">
                          {ex.number}.
                        </span>
                        <span lang="en">{ex.promptBefore}</span>{' '}
                        <span className="font-mono text-amber-300">({ex.verbCue})</span>{' '}
                        <span lang="en">{ex.promptAfter}</span>
                      </label>
                      <input
                        id={inputId}
                        type="text"
                        value={passiveInputs[ex.number] ?? ''}
                        onChange={(e) => {
                          setPassiveChecked(false);
                          setPassiveInputs((prev) => ({
                            ...prev,
                            [ex.number]: e.target.value,
                          }));
                        }}
                        placeholder="Ví dụ: are sold / can be placed..."
                        className="mt-1.5 h-9 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                      {passiveChecked && (
                        <div className="mt-1.5 flex items-start gap-1.5 text-[11px]">
                          {right ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden />
                          ) : (
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden />
                          )}
                          <div>
                            <p lang="en" className="text-slate-100">
                              {ex.fullSentenceEn}
                            </p>
                            <p className="text-slate-400">{ex.meaningVi}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPassiveChecked(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-cyan-400 px-3.5 text-xs font-bold text-slate-950 active:scale-95"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                  Kiểm tra
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const filled: Record<number, string> = {};
                    built.passiveGrammar.exercises.forEach((ex) => {
                      filled[ex.number] = ex.acceptedAnswers[0];
                    });
                    setPassiveInputs(filled);
                    setPassiveChecked(true);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-200"
                >
                  <Eye className="h-3.5 w-3.5 text-cyan-300" aria-hidden />
                  Xem đáp án
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPassiveInputs({ 1: 'is produced' });
                    setPassiveChecked(false);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  Làm lại
                </button>
                {passiveChecked && (
                  <span className="ml-auto font-mono text-xs font-bold text-cyan-300">
                    Đúng: {passiveScore} / {built.passiveGrammar.exercises.length}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Bảng từ vựng quy trình sản xuất (15 từ) */}
          <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <h3 className="text-sm font-bold text-white">
              Bảng từ vựng quy trình sản xuất ({built.glossary.length} thuật ngữ)
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {built.glossary.map((g) => (
                <button
                  key={g.term}
                  type="button"
                  onClick={() => speakEnglishTerm(g.term.replace(/\s*\/.*$/, ''), { lang: 'en-GB' })}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-left active:bg-slate-800"
                >
                  <div className="min-w-0">
                    <p lang="en" className="truncate text-xs font-bold text-cyan-300">
                      {g.term}
                    </p>
                    <p className="text-[11px] text-slate-300">{g.meaningVi}</p>
                  </div>
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ══════════════════ BÀI ĐỌC 2: THE SMART ══════════════════ */}
      {passageTab === 'smartCar' && (
        <div className="space-y-4">
          <article className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                  {smart.titleEn}
                </p>
                <h2 className="mt-0.5 text-base font-bold text-white">{smart.titleVi}</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakEnglishTerm(smart.paragraphs.map((p) => p.en).join(' '), {
                    lang: 'en-GB',
                    rate: 0.92,
                  })
                }
                aria-label="Nghe đọc toàn bộ bài The smart"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950 active:scale-95"
              >
                <Volume2 className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="space-y-3">
              {smart.paragraphs.map((para, idx) => (
                <div key={idx} className="rounded-xl bg-slate-950/65 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p lang="en" className="text-xs leading-relaxed text-slate-100 sm:text-sm">
                      {para.en}
                    </p>
                    <button
                      type="button"
                      onClick={() => speakEnglishTerm(para.en, { lang: 'en-GB', rate: 0.92 })}
                      aria-label={`Nghe đoạn ${idx + 1} bài The smart`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-cyan-300 active:bg-slate-800"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                  {showTranslation && (
                    <p className="mt-1.5 border-t border-slate-800/80 pt-1.5 text-xs leading-relaxed text-slate-400">
                      {para.vi}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </article>

          {/* Từ vựng nổi bật bài The smart */}
          <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <h3 className="text-sm font-bold text-white">
              Từ vựng nổi bật ({smart.glossary.length} từ)
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {smart.glossary.map((g) => (
                <button
                  key={g.term}
                  type="button"
                  onClick={() => speakEnglishTerm(g.term, { lang: 'en-GB' })}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-left active:bg-slate-800"
                >
                  <div className="min-w-0">
                    <p lang="en" className="truncate text-xs font-bold text-amber-300">
                      {g.term}
                    </p>
                    <p className="text-[11px] text-slate-300">{g.meaningVi}</p>
                  </div>
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                </button>
              ))}
            </div>
          </section>

          {/* Over to You — Câu hỏi đọc hiểu & thảo luận */}
          <section className="space-y-3 rounded-2xl border border-cyan-500/30 bg-slate-900/75 p-4">
            <h3 className="text-sm font-bold text-cyan-300">
              OVER TO YOU — Câu hỏi đọc hiểu &amp; thảo luận
            </h3>
            <div className="space-y-2.5">
              {smart.discussionQuestions.map((q, i) => {
                const noteId = `smart-q-${i}`;
                return (
                  <div key={i} className="space-y-1.5 rounded-xl bg-slate-950/70 p-3">
                    <label htmlFor={noteId} className="block text-xs font-semibold text-white">
                      {i + 1}. <span lang="en">{q.en}</span>
                    </label>
                    {showTranslation && <p className="text-[11px] text-slate-400">{q.vi}</p>}
                    <textarea
                      id={noteId}
                      rows={2}
                      value={smartNotes[i] ?? ''}
                      onChange={(e) =>
                        setSmartNotes((prev) => ({ ...prev, [i]: e.target.value }))
                      }
                      placeholder="Ghi ý trả lời của bạn bằng tiếng Anh..."
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    {onOpenAI && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenAI({
                            unit: 'Unit 2: The Exterior — Reading (The smart)',
                            term: q.en,
                            meaningVi: q.vi,
                          })
                        }
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/15 px-3 text-[11px] font-semibold text-violet-200"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden />
                        Nhờ AI gợi ý trả lời
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
