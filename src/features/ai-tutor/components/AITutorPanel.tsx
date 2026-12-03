'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import type { VocabItem } from '@/features/vocabulary/data/arVocabulary';
import { speakEnglishTerm } from '@/lib/utils/speech';

export interface AITutorContext {
  term?: string;
  ipa?: string;
  vietnamese?: string;
  unit?: string;
  collocation?: string;
  exampleEn?: string;
  technicalNote?: string;
  brE?: string;
  amE?: string;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  quiz?: QuizQuestion[];
  provider?: string;
}

interface AITutorPanelProps {
  context?: AITutorContext | null;
  onClose?: () => void;
  /** True khi nhúng trong modal <dialog> để dùng h1 theo Modern Web Guidance */
  inModal?: boolean;
}

export function vocabToAIContext(item: VocabItem, unit?: string): AITutorContext {
  return {
    term: item.term,
    ipa: item.ipa,
    vietnamese: item.vietnamese,
    unit,
    collocation: item.collocation,
    exampleEn: item.exampleEn,
    technicalNote: item.technicalNote,
    brE: item.brE,
    amE: item.amE,
  };
}

/** Hiển thị văn bản AI có định dạng **đậm** và *nghiêng* gọn nhẹ, an toàn (không dùng dangerouslySetInnerHTML) */
function FormattedAIText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
        return (
          <p key={i} className="text-slate-100">
            {parts.map((seg, j) => {
              if (seg.startsWith('**') && seg.endsWith('**')) {
                return (
                  <strong key={j} className="font-semibold text-cyan-200">
                    {seg.slice(2, -2)}
                  </strong>
                );
              }
              if (seg.startsWith('*') && seg.endsWith('*')) {
                return (
                  <em key={j} className="text-slate-300">
                    {seg.slice(1, -1)}
                  </em>
                );
              }
              return <span key={j}>{seg}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export default function AITutorPanel({
  context,
  onClose,
  inModal = false,
}: AITutorPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  // Chào mừng theo ngữ cảnh từ vựng đang quét / đang xem
  useEffect(() => {
    setAnswers({});
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: context?.term
          ? `Chào bạn! Mình là **Trợ lý AI Từ vựng Ô tô**. Bạn đang học từ **${context.term}** (${context.vietnamese ?? ''}). Hãy bấm 1 nút gợi ý bên dưới hoặc đặt câu hỏi bất kỳ nhé!`
          : 'Chào bạn! Mình là **Trợ lý AI Từ vựng Ô tô (AutoAR)**. Bạn có thể hỏi bất kỳ thuật ngữ, chữ viết tắt (ABS, ECU, GDI, OBD…), yêu cầu hội thoại xưởng dịch vụ hoặc làm trắc nghiệm nhanh!',
      },
    ]);
  }, [context?.term, context?.vietnamese]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const ask = async (
    mode: 'chat' | 'explain' | 'dialogue' | 'quiz' | 'tips',
    userLabel: string,
    questionText?: string
  ) => {
    if (loading) return;
    const uid = `u-${Date.now()}`;
    setMessages((prev) => [...prev, { id: uid, role: 'user', text: userLabel }]);
    setLoading(true);
    try {
      const res = await fetch('/api/ai-tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          question: questionText ?? userLabel,
          context: context ?? undefined,
        }),
      });
      const data = (await res.json()) as {
        reply: string;
        quiz?: QuizQuestion[];
        provider?: string;
      };
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          quiz: data.quiz,
          provider: data.provider,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Không thể kết nối máy chủ AI lúc này. Bạn hãy thử lại sau giây lát.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    setInput('');
    void ask('chat', q, q);
  };

  const HeadingTag = inModal ? 'h1' : 'h2';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Đầu khung AI */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-4 py-3">
        <div className="min-w-0">
          <HeadingTag
            id="ai-tutor-title"
            className="flex items-center gap-2 text-base font-bold text-white"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-violet-400" aria-hidden />
            Trợ lý AI Ô tô
          </HeadingTag>
          {context?.term && (
            <p className="truncate text-xs text-cyan-300">
              Đang hỗ trợ từ: <span lang="en">{context.term}</span> — {context.vietnamese}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {context?.term && (
            <button
              type="button"
              onClick={() => speakEnglishTerm(context.term!.replace(/\s*\(.*?\)/g, ''))}
              aria-label={`Nghe phát âm ${context.term}`}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-cyan-300 active:bg-slate-700"
            >
              <Volume2 className="h-4 w-4" aria-hidden />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng trợ lý AI"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-slate-200 active:bg-slate-700"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          )}
        </div>
      </div>

      {/* 4 nút gợi ý nhanh 1 chạm */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800/80 bg-slate-900/40 px-4 py-2.5 [scrollbar-width:none]">
        <button
          type="button"
          onClick={() =>
            void ask(
              'explain',
              context?.term ? `Giải thích nguyên lý "${context.term}"` : 'Giải thích động cơ GDI'
            )
          }
          className="min-h-[36px] shrink-0 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 text-xs font-medium text-cyan-200 active:bg-cyan-500/25"
        >
          ⚙️ Giải thích nguyên lý
        </button>
        <button
          type="button"
          onClick={() =>
            void ask(
              'dialogue',
              context?.term
                ? `Hội thoại xưởng dịch vụ dùng "${context.term}"`
                : 'Tạo hội thoại xưởng dịch vụ ô tô'
            )
          }
          className="min-h-[36px] shrink-0 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-200 active:bg-emerald-500/25"
        >
          💬 Hội thoại xưởng
        </button>
        <button
          type="button"
          onClick={() => void ask('quiz', 'Tạo 3 câu trắc nghiệm nhanh')}
          className="min-h-[36px] shrink-0 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 text-xs font-medium text-amber-200 active:bg-amber-500/25"
        >
          📝 Trắc nghiệm 3 câu
        </button>
        <button
          type="button"
          onClick={() =>
            void ask(
              'tips',
              context?.term ? `Mẹo nhớ & BrE/AmE cho "${context.term}"` : 'Phân biệt bonnet và hood'
            )
          }
          className="min-h-[36px] shrink-0 rounded-full border border-violet-500/35 bg-violet-500/10 px-3 text-xs font-medium text-violet-200 active:bg-violet-500/25"
        >
          🎯 Mẹo nhớ & Cụm từ
        </button>
      </div>

      {/* Khu vực tin nhắn & trắc nghiệm tương tác */}
      <div
        ref={scrollRef}
        aria-live="polite"
        className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 ${
                msg.role === 'user'
                  ? 'bg-cyan-500 text-sm font-medium text-slate-950'
                  : 'border border-slate-800 bg-slate-900/90 text-slate-100'
              }`}
            >
              {msg.role === 'user' ? (
                <p>{msg.text}</p>
              ) : (
                <>
                  <FormattedAIText text={msg.text} />
                  {msg.quiz && (
                    <div className="mt-3 space-y-3 border-t border-slate-800 pt-3">
                      {msg.quiz.map((q, qIdx) => {
                        const key = `${msg.id}-${qIdx}`;
                        const picked = answers[key];
                        const answered = picked !== undefined;
                        return (
                          <div key={key} className="rounded-xl bg-slate-950/70 p-3">
                            <p className="text-xs font-semibold text-white">
                              Câu {qIdx + 1}: {q.question}
                            </p>
                            <div className="mt-2 grid gap-1.5">
                              {q.options.map((opt, optIdx) => {
                                const isRight = optIdx === q.correctIndex;
                                const isSelected = picked === optIdx;
                                let style =
                                  'border-slate-700 bg-slate-900 text-slate-200 active:bg-slate-800';
                                if (answered) {
                                  if (isRight) {
                                    style =
                                      'border-emerald-400/70 bg-emerald-500/20 text-emerald-100';
                                  } else if (isSelected) {
                                    style = 'border-rose-400/70 bg-rose-500/20 text-rose-100';
                                  } else {
                                    style = 'border-slate-800 bg-slate-900/40 text-slate-500';
                                  }
                                }
                                return (
                                  <button
                                    key={optIdx}
                                    type="button"
                                    disabled={answered}
                                    onClick={() =>
                                      setAnswers((prev) => ({ ...prev, [key]: optIdx }))
                                    }
                                    className={`flex min-h-[38px] items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-medium transition-colors ${style}`}
                                  >
                                    <span>{opt}</span>
                                    {answered && isRight && (
                                      <CheckCircle2
                                        className="h-4 w-4 shrink-0 text-emerald-400"
                                        aria-hidden
                                      />
                                    )}
                                    {answered && isSelected && !isRight && (
                                      <XCircle
                                        className="h-4 w-4 shrink-0 text-rose-400"
                                        aria-hidden
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (
                              <p className="mt-2 text-[11px] leading-relaxed text-cyan-200/90">
                                💡 {q.explanation}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {msg.provider === 'gemini-live' && (
                    <p className="mt-1.5 text-[10px] text-violet-300/80">✦ Gemini AI Live</p>
                  )}
                </>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-violet-400" aria-hidden />
            AI đang soạn câu trả lời chuyên ngành…
          </div>
        )}
      </div>

      {/* Ô nhập câu hỏi tự do */}
      <form
        onSubmit={handleSubmit}
        className="safe-bottom flex items-center gap-2 border-t border-slate-800 bg-slate-900/90 px-3 py-2.5"
      >
        <label htmlFor="ai-tutor-input" className="sr-only">
          Nhập câu hỏi tiếng Anh ô tô cho AI
        </label>
        <input
          id="ai-tutor-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Hỏi về từ vựng, ABS, ECU, GDI, dịch câu..."
          className="h-11 min-w-0 flex-1 rounded-2xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Gửi câu hỏi cho AI"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-500 text-white active:bg-violet-400 disabled:opacity-40"
        >
          <Send className="h-4 w-4" aria-hidden />
        </button>
      </form>
    </div>
  );
}
