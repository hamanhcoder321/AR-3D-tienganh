'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  FileCheck2,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import ChipButton from '@/components/ui/ChipButton';
import type { AITutorContext } from '@/lib/api/ai-tutor';
import type { WritingSectionData } from '@/lib/constants/skills';
import { speakEnglishTerm } from '@/lib/utils/speech';

type WritingSubTab = 'process' | 'report8d';

const PROCESS_DRAFTS_STORAGE_KEY = 'autoar_unit2_writing_process_v1';

interface WritingSectionProps {
  data: WritingSectionData;
  onOpenAI?: (context: AITutorContext) => void;
}

export default function WritingSection({ data, onOpenAI }: WritingSectionProps) {
  const [subTab, setSubTab] = useState<WritingSubTab>('process');

  /* ── Bài 1: Viết quy trình (5 chủ đề) ── */
  const [selectedTaskId, setSelectedTaskId] = useState(
    data.processWriting.tasks[0]?.id ?? 'fill-petrol'
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [showCompareModel, setShowCompareModel] = useState(false);

  /* ── Bài 2: 8D Report (Nối a–h + Biểu mẫu tương tác) ── */
  const [matchAnswers, setMatchAnswers] = useState<Record<number, string>>({ 1: 'none' });
  const [matchChecked, setMatchChecked] = useState(false);

  const emptyMeta = useMemo(
    () => ({
      customer: '',
      customerRef: '',
      supplierRef: '',
      date: '',
      to: '',
      product: '',
      dateOfClose: '',
    }),
    []
  );
  const [reportMeta, setReportMeta] = useState(emptyMeta);
  const [reportStages, setReportStages] = useState<Record<number, string>>({});
  const [showReportSamples, setShowReportSamples] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  // Khôi phục bản nháp bài viết từ localStorage (nếu có)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PROCESS_DRAFTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, string>;
        if (parsed && typeof parsed === 'object') {
          setDrafts(parsed);
        }
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  }, []);

  const updateDraft = (taskId: string, text: string) => {
    setDrafts((prev) => {
      const next = { ...prev, [taskId]: text };
      try {
        window.localStorage.setItem(PROCESS_DRAFTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Không nghiêm trọng
      }
      return next;
    });
  };

  const activeTask =
    data.processWriting.tasks.find((t) => t.id === selectedTaskId) ??
    data.processWriting.tasks[0];

  const currentDraft = drafts[activeTask.id] ?? '';
  const wordCount = currentDraft.trim() ? currentDraft.trim().split(/\s+/).length : 0;

  const appendSnippet = (snippet: string) => {
    const trimmed = currentDraft.trimEnd();
    const spacer = trimmed.length === 0 ? '' : ' ';
    updateDraft(activeTask.id, `${trimmed}${spacer}${snippet} `);
  };

  const matchedConnectorsCount = data.processWriting.connectors.filter((c) =>
    currentDraft.toLowerCase().includes(c.replace(/,$/, '').toLowerCase())
  ).length;

  const matchedKeywordsCount = activeTask.keywords.filter((kw) =>
    currentDraft.toLowerCase().includes(kw.toLowerCase())
  ).length;

  const isStageMatchRight = (stageNum: number, correctId: string, secondaryId?: string) => {
    const val = matchAnswers[stageNum] ?? '';
    return val === correctId || (Boolean(secondaryId) && val === secondaryId);
  };

  const matchScore = data.eightDReport.stages.filter((s) =>
    isStageMatchRight(s.stage, s.correctOptionId, s.secondaryOptionId)
  ).length;

  const fill8DSample = () => {
    setReportMeta({ ...data.eightDReport.sampleMetadata });
    const sampleStages: Record<number, string> = {};
    data.eightDReport.stages.forEach((s) => {
      sampleStages[s.stage] = s.sampleEn;
    });
    setReportStages(sampleStages);
  };

  const reset8DForm = () => {
    setReportMeta(emptyMeta);
    setReportStages({});
  };

  const copy8DReport = async () => {
    const lines = [
      '=== 8D QUALITY REPORT (UNIT 2: THE EXTERIOR) ===',
      `Customer: ${reportMeta.customer || '-'} | Customer Ref: ${reportMeta.customerRef || '-'}`,
      `Supplier Ref: ${reportMeta.supplierRef || '-'} | Date: ${reportMeta.date || '-'}`,
      `To: ${reportMeta.to || '-'} | Product: ${reportMeta.product || '-'}`,
      '',
      ...data.eightDReport.stages.map(
        (s) => `${s.stage}. ${s.headingEn}:\n   ${reportStages[s.stage] || '(Chưa điền)'}`
      ),
      '',
      `Date of close: ${reportMeta.dateOfClose || '-'}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2200);
    } catch {
      setCopiedReport(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Chọn bài viết 1 hoặc 2 */}
      <div
        role="tablist"
        aria-label="Chọn bài luyện viết Unit 2"
        className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]"
      >
        <ChipButton
          role="tab"
          variant="tab"
          active={subTab === 'process'}
          aria-selected={subTab === 'process'}
          onClick={() => setSubTab('process')}
        >
          1. Viết quy trình (5 chủ đề)
        </ChipButton>
        <ChipButton
          role="tab"
          variant="tab"
          active={subTab === 'report8d'}
          aria-selected={subTab === 'report8d'}
          onClick={() => setSubTab('report8d')}
        >
          2. Biểu mẫu 8D Report
        </ChipButton>
      </div>

      {/* ══════════════════ BÀI 1: VIẾT QUY TRÌNH 5 CHỦ ĐỀ ══════════════════ */}
      {subTab === 'process' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <h2 className="text-sm font-bold text-white">{data.processWriting.titleVi}</h2>
            <p lang="en" className="mt-1 text-xs leading-relaxed text-slate-300">
              {data.processWriting.instructionEn}
            </p>

            {/* Chọn 1 trong 5 chủ đề quy trình */}
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
              {data.processWriting.tasks.map((task, idx) => (
                <ChipButton
                  key={task.id}
                  active={task.id === activeTask.id}
                  aria-pressed={task.id === activeTask.id}
                  onClick={() => setSelectedTaskId(task.id)}
                >
                  {idx + 1}. {task.titleVi}
                </ChipButton>
              ))}
            </div>
          </div>

          {/* Từ vựng hữu ích & Cụm từ nối (chạm để chèn vào bài viết) */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                Từ vựng hữu ích (chạm để chèn vào bài viết)
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {data.processWriting.usefulVocabulary.map((v) => (
                  <div
                    key={v.term}
                    className="inline-flex items-center overflow-hidden rounded-full border border-slate-700 bg-slate-950 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => appendSnippet(v.term)}
                      className="min-h-[32px] px-2.5 text-left text-amber-200 active:bg-slate-800"
                    >
                      <span lang="en" className="font-semibold">
                        {v.term}
                      </span>{' '}
                      <span className="text-[11px] text-slate-400">({v.meaningVi})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglishTerm(v.term, { lang: 'en-GB' })}
                      aria-label={`Nghe phát âm ${v.term}`}
                      className="flex h-8 w-7 items-center justify-center border-l border-slate-800 text-cyan-300 active:bg-slate-800"
                    >
                      <Volume2 className="h-3 w-3" aria-hidden />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Cụm từ nối thứ tự bước (chạm để chèn nhanh)
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {data.processWriting.connectors.map((conn) => (
                  <button
                    key={conn}
                    type="button"
                    onClick={() => appendSnippet(conn)}
                    className="min-h-[30px] rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-200 active:bg-emerald-500/25"
                  >
                    <span lang="en">{conn}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Khung soạn thảo bài viết của người học */}
          <section className="space-y-2.5 rounded-2xl border border-cyan-500/30 bg-slate-900/75 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p lang="en" className="font-mono text-xs font-bold text-cyan-300">
                  Topic: {activeTask.titleEn}
                </p>
                <h3 className="text-sm font-bold text-white">{activeTask.titleVi}</h3>
              </div>
              <span className="rounded-full bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                {wordCount} từ
              </span>
            </div>

            <p className="rounded-xl bg-slate-950/75 p-2.5 text-xs leading-relaxed text-slate-300">
              💡 {activeTask.promptHintVi}
            </p>

            {/* Checklist từ khóa tự động */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Từ khóa gợi ý:</span>
              {activeTask.keywords.map((kw) => {
                const used = currentDraft.toLowerCase().includes(kw.toLowerCase());
                return (
                  <span
                    key={kw}
                    lang="en"
                    className={`rounded-md px-2 py-0.5 font-mono ${
                      used
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {used ? '✓ ' : ''}
                    {kw}
                  </span>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="process-writing-textarea"
                className="block text-xs font-semibold text-slate-200"
              >
                Bài viết của bạn (English):
              </label>
              <textarea
                id="process-writing-textarea"
                rows={6}
                value={currentDraft}
                onChange={(e) => updateDraft(activeTask.id, e.target.value)}
                placeholder="Bắt đầu viết quy trình bằng tiếng Anh... (Ví dụ: Firstly, ... Secondly, ... Finally, ...)"
                className="mt-1.5 w-full rounded-2xl border border-slate-700 bg-slate-950 p-3 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>
                  Đã dùng <b className="text-emerald-300">{matchedConnectorsCount}</b> từ nối ·{' '}
                  <b className="text-cyan-300">
                    {matchedKeywordsCount}/{activeTask.keywords.length}
                  </b>{' '}
                  từ khóa trọng tâm
                </span>
                <span>Tự động lưu nháp trên thiết bị</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCompareModel((v) => !v)}
                aria-expanded={showCompareModel}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl bg-cyan-400 px-4 text-xs font-bold text-slate-950 active:scale-95"
              >
                <Eye className="h-4 w-4" aria-hidden />
                {showCompareModel ? 'Ẩn bài mẫu đối chiếu' : 'So sánh với gợi ý chuẩn'}
              </button>
              <button
                type="button"
                onClick={() => updateDraft(activeTask.id, '')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs font-medium text-slate-400 active:bg-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                Xóa nháp
              </button>
              {onOpenAI && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenAI({
                      unit: 'Unit 2: The Exterior — Writing Process',
                      term: activeTask.titleEn,
                      meaningVi: activeTask.titleVi,
                      noteEn: currentDraft
                        ? `Learner draft: ${currentDraft}`
                        : `Model reference: ${activeTask.modelEn}`,
                    })
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-violet-500/40 bg-violet-500/15 px-3.5 text-xs font-semibold text-violet-200"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  Nhờ AI góp ý
                </button>
              )}
            </div>

            {/* Khung đối chiếu bài làm và bài mẫu chuẩn */}
            {showCompareModel && (
              <div className="mt-3 grid gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Bài làm của bạn
                  </p>
                  <p lang="en" className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-200">
                    {currentDraft.trim() || '(Bạn chưa nhập bài viết — hãy thử tự viết trước nhé!)'}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase text-emerald-300">
                      Gợi ý chuẩn (UNIT 2)
                    </p>
                    <button
                      type="button"
                      onClick={() => speakEnglishTerm(activeTask.modelEn, { lang: 'en-GB' })}
                      aria-label={`Nghe bài mẫu ${activeTask.titleEn}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-200"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                  <p lang="en" className="mt-1.5 text-xs leading-relaxed text-slate-100">
                    {activeTask.modelEn}
                  </p>
                  <p className="mt-2 border-t border-emerald-500/20 pt-1.5 text-[11px] leading-relaxed text-slate-300">
                    {activeTask.modelVi}
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ══════════════════ BÀI 2: BIỂU MẪU 8D REPORT ══════════════════ */}
      {subTab === 'report8d' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <h2 className="text-sm font-bold text-white">{data.eightDReport.titleVi}</h2>
            <p lang="en" className="mt-1 text-xs leading-relaxed text-slate-300">
              {data.eightDReport.instructionEn}
            </p>
          </div>

          {/* Phần A: Bài tập nối nhanh a–h vào 8 giai đoạn 8D */}
          <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <h3 className="text-sm font-bold text-cyan-300">
              Phần A — Nối giải pháp (a–h) vào đúng giai đoạn 8D (1–8)
            </h3>

            <div className="grid gap-1.5 sm:grid-cols-2">
              {data.eightDReport.options.map((opt) => (
                <div
                  key={opt.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs"
                >
                  <span className="mr-1.5 font-mono font-bold uppercase text-amber-300">
                    {opt.id}.
                  </span>
                  <span lang="en" className="text-slate-100">
                    {opt.textEn}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              {data.eightDReport.stages.map((st) => {
                const selId = `match-8d-${st.stage}`;
                const selected = matchAnswers[st.stage] ?? '';
                const right = isStageMatchRight(st.stage, st.correctOptionId, st.secondaryOptionId);
                return (
                  <div
                    key={st.stage}
                    className={`rounded-xl border p-2.5 text-xs ${
                      matchChecked
                        ? right
                          ? 'border-emerald-500/45 bg-emerald-500/10'
                          : 'border-rose-500/45 bg-rose-500/10'
                        : 'border-slate-800 bg-slate-950/65'
                    }`}
                  >
                    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                      <label htmlFor={selId} className="font-semibold text-white">
                        <span className="mr-1 font-mono text-cyan-300">D{st.stage}.</span>
                        <span lang="en">{st.headingEn}</span>
                        <span className="ml-1 font-normal text-slate-400">({st.headingVi})</span>
                      </label>
                      <select
                        id={selId}
                        value={selected}
                        onChange={(e) => {
                          setMatchChecked(false);
                          setMatchAnswers((prev) => ({
                            ...prev,
                            [st.stage]: e.target.value,
                          }));
                        }}
                        className="h-9 rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none sm:max-w-[260px]"
                      >
                        <option value="">-- Chọn (a–h / tự điền) --</option>
                        <option value="none">Không nối (tự điền tên nhóm)</option>
                        {data.eightDReport.options.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.id}. {opt.textEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    {matchChecked && (
                      <div className="mt-1.5 flex items-start gap-1.5 text-[11px]">
                        {right ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden />
                        ) : (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden />
                        )}
                        <p className="text-slate-300">
                          Đáp án:{' '}
                          <b className="font-mono uppercase text-emerald-300">
                            {st.correctOptionId === 'none'
                              ? 'Tự điền tên nhóm'
                              : st.secondaryOptionId
                                ? `${st.correctOptionId} (+ ${st.secondaryOptionId})`
                                : st.correctOptionId}
                          </b>{' '}
                          — {st.sampleVi}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMatchChecked(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-cyan-400 px-3.5 text-xs font-bold text-slate-950 active:scale-95"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                Kiểm tra bài nối
              </button>
              <button
                type="button"
                onClick={() => {
                  const filled: Record<number, string> = {};
                  data.eightDReport.stages.forEach((s) => {
                    filled[s.stage] = s.correctOptionId;
                  });
                  setMatchAnswers(filled);
                  setMatchChecked(true);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-200"
              >
                <Eye className="h-3.5 w-3.5 text-cyan-300" aria-hidden />
                Hiện đáp án
              </button>
              <button
                type="button"
                onClick={() => {
                  setMatchAnswers({ 1: 'none' });
                  setMatchChecked(false);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-400"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                Làm lại
              </button>
              {matchChecked && (
                <span className="ml-auto font-mono text-xs font-bold text-cyan-300">
                  Đúng: {matchScore} / {data.eightDReport.stages.length}
                </span>
              )}
            </div>
          </section>

          {/* Phần B: Biểu mẫu 8D Report tương tác đầy đủ */}
          <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-slate-900/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-amber-300">
                  <FileCheck2 className="h-4 w-4" aria-hidden />
                  Phần B — Biểu mẫu tương tác 8D Report (1 → 8)
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Tự điền báo cáo sự cố thực tế hoặc nạp mẫu chuẩn từ Unit 2 để đối chiếu.
                </p>
              </div>
            </div>

            {/* Thanh công cụ biểu mẫu */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={fill8DSample}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950 active:scale-95"
              >
                Điền mẫu chuẩn (UNIT 2)
              </button>
              <button
                type="button"
                onClick={() => setShowReportSamples((v) => !v)}
                aria-expanded={showReportSamples}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-semibold text-cyan-300"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden />
                {showReportSamples ? 'Ẩn gợi ý đối chiếu' : 'So sánh với đáp án mẫu'}
              </button>
              <button
                type="button"
                onClick={() => void copy8DReport()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-semibold text-slate-200"
              >
                {copiedReport ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden /> Đã sao chép
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden /> Sao chép báo cáo
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={reset8DForm}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-400"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                Xóa
              </button>
            </div>

            {/* Thông tin đầu báo cáo */}
            <div className="grid gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 sm:grid-cols-2">
              {(
                [
                  { key: 'customer', label: 'Customer (Khách hàng)' },
                  { key: 'product', label: 'Product (Sản phẩm / Bộ phận)' },
                  { key: 'customerRef', label: 'Customer Ref' },
                  { key: 'supplierRef', label: 'Supplier Ref' },
                  { key: 'to', label: 'To (Người nhận)' },
                  { key: 'date', label: 'Date (Ngày lập)' },
                ] as const
              ).map((field) => {
                const id = `8d-meta-${field.key}`;
                return (
                  <div key={field.key}>
                    <label htmlFor={id} className="block text-[11px] font-medium text-slate-400">
                      {field.label}
                    </label>
                    <input
                      id={id}
                      type="text"
                      value={reportMeta[field.key]}
                      onChange={(e) =>
                        setReportMeta((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="mt-1 h-9 w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>

            {/* 8 giai đoạn 8D Report */}
            <div className="space-y-2.5">
              {data.eightDReport.stages.map((st) => {
                const fieldId = `8d-stage-${st.stage}`;
                return (
                  <div
                    key={st.stage}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                  >
                    <label htmlFor={fieldId} className="block text-xs font-bold text-white">
                      <span className="mr-1.5 rounded bg-cyan-400/20 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
                        {st.stage}
                      </span>
                      <span lang="en">{st.headingEn}</span>
                      <span className="ml-1.5 font-normal text-slate-400">— {st.headingVi}</span>
                    </label>
                    <textarea
                      id={fieldId}
                      rows={2}
                      value={reportStages[st.stage] ?? ''}
                      onChange={(e) =>
                        setReportStages((prev) => ({ ...prev, [st.stage]: e.target.value }))
                      }
                      placeholder={st.placeholderVi}
                      className="mt-1.5 w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    {showReportSamples && (
                      <div className="mt-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px]">
                        <p lang="en" className="text-emerald-200">
                          <b>Mẫu chuẩn:</b> {st.sampleEn}
                        </p>
                        <p className="text-slate-300">{st.sampleVi}</p>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Date of close */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <label
                  htmlFor="8d-date-close"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Date of close (Ngày đóng báo cáo)
                </label>
                <input
                  id="8d-date-close"
                  type="text"
                  value={reportMeta.dateOfClose}
                  onChange={(e) =>
                    setReportMeta((prev) => ({ ...prev, dateOfClose: e.target.value }))
                  }
                  placeholder="YYYY-MM-DD"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none sm:max-w-[220px]"
                />
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
