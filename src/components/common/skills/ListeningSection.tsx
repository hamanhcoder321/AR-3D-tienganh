'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import AudioTrackPlayer from '@/components/ui/AudioTrackPlayer';
import ChipButton from '@/components/ui/ChipButton';
import type { ListeningSectionData } from '@/lib/constants/skills';

type ListeningSubTask = 'parts' | 'tyre' | 'dialogue';

interface ListeningSectionProps {
  data: ListeningSectionData;
}

export default function ListeningSection({ data }: ListeningSectionProps) {
  const [subTask, setSubTask] = useState<ListeningSubTask>('parts');

  // State Bài 1: Nghe 5 bộ phận (Track 07–11)
  const [partSelections, setPartSelections] = useState<Record<number, string>>({});
  const [partChecked, setPartChecked] = useState(false);

  // State Bài 2: Sắp xếp 10 bước thay lốp (Track 12)
  const initialTyreOrder = useMemo(
    () => ['e', ...data.tyreProcedure.steps.map((s) => s.id).filter((id) => id !== 'e')],
    [data.tyreProcedure.steps]
  );
  const [tyreOrder, setTyreOrder] = useState<string[]>(initialTyreOrder);
  const [tyreChecked, setTyreChecked] = useState(false);

  // State Bài 3: Hội thoại khiếu nại lô đèn pha A348 (Track 13)
  const initialDialogueMap = useMemo(() => {
    const map: Record<number, string> = {};
    data.complaintDialogue.turns.forEach((turn) => {
      if (turn.prefilled) {
        map[turn.lineNumber] = turn.correctOptionId;
      }
    });
    return map;
  }, [data.complaintDialogue.turns]);
  const [dialogueAnswers, setDialogueAnswers] = useState<Record<number, string>>(initialDialogueMap);
  const [dialogueChecked, setDialogueChecked] = useState(false);
  const [showDialogueAnalysis, setShowDialogueAnalysis] = useState(false);

  const stepById = useMemo(() => {
    const map = new Map<string, (typeof data.tyreProcedure.steps)[number]>();
    data.tyreProcedure.steps.forEach((s) => map.set(s.id, s));
    return map;
  }, [data.tyreProcedure.steps]);

  const optionById = useMemo(() => {
    const map = new Map<string, (typeof data.complaintDialogue.options)[number]>();
    data.complaintDialogue.options.forEach((o) => map.set(o.id, o));
    return map;
  }, [data.complaintDialogue.options]);

  const moveTyreStep = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= tyreOrder.length) return;
    setTyreChecked(false);
    setTyreOrder((prev) => {
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const partScore = data.partDescriptions.items.filter(
    (item) => partSelections[item.speaker] === item.pictureCode
  ).length;

  const tyreScore = tyreOrder.filter(
    (stepId, idx) => stepId === data.tyreProcedure.correctOrder[idx]
  ).length;

  const dialogueScore = data.complaintDialogue.turns.filter(
    (t) => dialogueAnswers[t.lineNumber] === t.correctOptionId
  ).length;

  return (
    <div className="space-y-4">
      {/* Chọn nhanh 1 trong 3 bài nghe */}
      <div
        role="tablist"
        aria-label="Chọn bài luyện nghe Unit 2"
        className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]"
      >
        <ChipButton
          role="tab"
          variant="tab"
          active={subTask === 'parts'}
          aria-selected={subTask === 'parts'}
          onClick={() => setSubTask('parts')}
        >
          1. Bộ phận (Track 07–11)
        </ChipButton>
        <ChipButton
          role="tab"
          variant="tab"
          active={subTask === 'tyre'}
          aria-selected={subTask === 'tyre'}
          onClick={() => setSubTask('tyre')}
        >
          2. Thay lốp (Track 12)
        </ChipButton>
        <ChipButton
          role="tab"
          variant="tab"
          active={subTask === 'dialogue'}
          aria-selected={subTask === 'dialogue'}
          onClick={() => setSubTask('dialogue')}
        >
          3. Khiếu nại A348 (Track 13)
        </ChipButton>
      </div>

      {/* ══════════════════ BÀI 1: TRACK 07–11 MÔ TẢ BỘ PHẬN ══════════════════ */}
      {subTask === 'parts' && (
        <section className="space-y-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <h2 className="text-sm font-bold text-white">{data.partDescriptions.titleVi}</h2>
            <p lang="en" className="mt-1 text-xs leading-relaxed text-slate-300">
              {data.partDescriptions.instructionEn}
            </p>
            {/* Bảng ngân hàng đáp án A–E */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {data.partDescriptions.options.map((opt) => (
                <span
                  key={opt.code}
                  className="rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1 text-[11px] text-slate-200"
                >
                  <b className="text-cyan-300">{opt.code}.</b>{' '}
                  <span lang="en">{opt.labelEn}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {data.partDescriptions.items.map((item) => {
              const selected = partSelections[item.speaker] ?? '';
              const isCorrect = selected === item.pictureCode;
              const selectId = `listening-part-${item.speaker}`;

              return (
                <div
                  key={item.speaker}
                  className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-3"
                >
                  <AudioTrackPlayer
                    track={item.track}
                    compact
                    transcriptLabel="Xem từ khóa & đáp án gợi ý"
                  />

                  <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                    <label
                      htmlFor={selectId}
                      className="text-xs font-semibold text-slate-200"
                    >
                      Speaker {item.speaker} đang mô tả bộ phận nào?
                    </label>
                    <select
                      id={selectId}
                      value={selected}
                      onChange={(e) => {
                        setPartChecked(false);
                        setPartSelections((prev) => ({
                          ...prev,
                          [item.speaker]: e.target.value,
                        }));
                      }}
                      className="h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none sm:min-w-[230px]"
                    >
                      <option value="">-- Chọn đáp án (A–E) --</option>
                      {data.partDescriptions.options.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.code}. {opt.labelEn} — {opt.labelVi}
                        </option>
                      ))}
                    </select>
                  </div>

                  {partChecked && (
                    <div
                      className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                        isCorrect
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden />
                      )}
                      <div>
                        <p className="font-semibold">
                          Đáp án: {item.pictureCode} — <span lang="en">{item.partNameEn}</span> ({item.partNameVi})
                        </p>
                        <p className="mt-0.5 text-slate-300">
                          Từ khóa nghe: <span lang="en" className="italic">“{item.keyClueEn}”</span>
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPartChecked(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-cyan-400 px-4 text-xs font-bold text-slate-950 active:scale-95"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Kiểm tra đáp án
            </button>
            <button
              type="button"
              onClick={() => {
                const filled: Record<number, string> = {};
                data.partDescriptions.items.forEach((it) => {
                  filled[it.speaker] = it.pictureCode;
                });
                setPartSelections(filled);
                setPartChecked(true);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-semibold text-slate-200 active:bg-slate-800"
            >
              <Eye className="h-4 w-4 text-cyan-300" aria-hidden />
              Hiện đáp án mẫu
            </button>
            <button
              type="button"
              onClick={() => {
                setPartSelections({});
                setPartChecked(false);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs font-medium text-slate-400 active:bg-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Làm lại
            </button>
            {partChecked && (
              <span className="ml-auto font-mono text-xs font-bold text-cyan-300">
                Kết quả: {partScore} / {data.partDescriptions.items.length}
              </span>
            )}
          </div>
        </section>
      )}

      {/* ══════════════════ BÀI 2: TRACK 12 QUY TRÌNH THAY LỐP 10 BƯỚC ══════════════════ */}
      {subTask === 'tyre' && (
        <section className="space-y-3">
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <h2 className="text-sm font-bold text-white">{data.tyreProcedure.titleVi}</h2>
            <p lang="en" className="text-xs leading-relaxed text-slate-300">
              {data.tyreProcedure.instructionEn}
            </p>
            <p className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
              💡 <span lang="en">{data.tyreProcedure.starterHintEn}</span>
            </p>
            <AudioTrackPlayer
              track={data.tyreProcedure.track}
              transcriptLabel="Xem trình tự chuẩn (10 bước)"
            />
          </div>

          <p className="text-xs text-slate-400">
            Dùng nút <b>▲ / ▼</b> bên phải mỗi bước để sắp xếp đúng thứ tự thay lốp từ <b>Bước 1 → Bước 10</b>:
          </p>

          <ol className="space-y-2">
            {tyreOrder.map((stepId, idx) => {
              const step = stepById.get(stepId);
              if (!step) return null;
              const expectedId = data.tyreProcedure.correctOrder[idx];
              const isRight = stepId === expectedId;

              return (
                <li
                  key={step.id}
                  className={`flex items-start gap-2.5 rounded-2xl border p-3 transition-colors ${
                    tyreChecked
                      ? isRight
                        ? 'border-emerald-500/45 bg-emerald-500/10'
                        : 'border-rose-500/45 bg-rose-500/10'
                      : 'border-slate-800 bg-slate-900/75'
                  }`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 font-mono text-xs font-bold text-cyan-300">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p lang="en" className="text-xs font-medium leading-relaxed text-slate-100">
                      <span className="mr-1.5 inline-block rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-amber-300">
                        {step.id}
                      </span>
                      {step.textEn}
                    </p>
                    {tyreChecked && (
                      <p className="mt-1 text-[11px] text-slate-300">
                        {step.textVi}
                        {!isRight && (
                          <span className="ml-1.5 font-mono font-semibold text-rose-300">
                            (Vị trí này đúng là bước {expectedId.toUpperCase()})
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveTyreStep(idx, -1)}
                      aria-label={`Đưa bước ${step.id} lên trên`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:bg-slate-800 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tyreOrder.length - 1}
                      onClick={() => moveTyreStep(idx, 1)}
                      aria-label={`Đưa bước ${step.id} xuống dưới`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:bg-slate-800 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTyreChecked(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-cyan-400 px-4 text-xs font-bold text-slate-950 active:scale-95"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Kiểm tra thứ tự
            </button>
            <button
              type="button"
              onClick={() => {
                setTyreOrder([...data.tyreProcedure.correctOrder]);
                setTyreChecked(true);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-semibold text-slate-200 active:bg-slate-800"
            >
              <Eye className="h-4 w-4 text-cyan-300" aria-hidden />
              Xếp theo đáp án chuẩn
            </button>
            <button
              type="button"
              onClick={() => {
                setTyreOrder(initialTyreOrder);
                setTyreChecked(false);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs font-medium text-slate-400 active:bg-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Đặt lại
            </button>
            {tyreChecked && (
              <span className="ml-auto font-mono text-xs font-bold text-cyan-300">
                Đúng: {tyreScore} / {data.tyreProcedure.correctOrder.length}
              </span>
            )}
          </div>
        </section>
      )}

      {/* ══════════════════ BÀI 3: TRACK 13 HỘI THOẠI KHIẾU NẠI A348 ══════════════════ */}
      {subTask === 'dialogue' && (
        <section className="space-y-3">
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <h2 className="text-sm font-bold text-white">{data.complaintDialogue.titleVi}</h2>
            <p lang="en" className="text-xs leading-relaxed text-slate-300">
              {data.complaintDialogue.instructionEn}
            </p>
            <AudioTrackPlayer
              track={data.complaintDialogue.track}
              transcriptLabel="Xem chuỗi đáp án (1–9)"
            />
          </div>

          {/* Danh sách câu trả lời của Manufacturer (a–i) để tham khảo nhanh */}
          <details className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
            <summary className="cursor-pointer text-xs font-semibold text-cyan-300">
              Xem danh sách 9 lời thoại của hãng sản xuất (a–i)
            </summary>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              {data.complaintDialogue.options.map((opt) => (
                <li key={opt.id} className="rounded-xl bg-slate-950/75 px-2.5 py-2">
                  <span className="mr-1.5 font-mono font-bold uppercase text-amber-300">
                    {opt.id}.
                  </span>
                  <span lang="en" className="text-slate-100">
                    {opt.textEn}
                  </span>
                </li>
              ))}
            </ul>
          </details>

          {/* 9 lượt hội thoại 1–9 */}
          <div className="space-y-2.5">
            {data.complaintDialogue.turns.map((turn) => {
              const pickedId = dialogueAnswers[turn.lineNumber] ?? '';
              const pickedOption = pickedId ? optionById.get(pickedId) : null;
              const correctOption = optionById.get(turn.correctOptionId);
              const isRight = pickedId === turn.correctOptionId;
              const selectId = `dialogue-turn-${turn.lineNumber}`;

              return (
                <div
                  key={turn.lineNumber}
                  className={`space-y-2 rounded-2xl border p-3 ${
                    dialogueChecked
                      ? isRight
                        ? 'border-emerald-500/45 bg-emerald-500/10'
                        : 'border-rose-500/45 bg-rose-500/10'
                      : 'border-slate-800 bg-slate-900/75'
                  }`}
                >
                  {/* Lời của Nhà cung cấp (Supplier) */}
                  <div>
                    <p className="text-[11px] font-semibold text-cyan-300">
                      #{turn.lineNumber} · Supplier ({data.complaintDialogue.supplierName})
                    </p>
                    <p lang="en" className="mt-0.5 text-xs leading-relaxed text-white">
                      {turn.supplierEn}
                    </p>
                    {dialogueChecked && (
                      <p className="mt-0.5 text-[11px] text-slate-400">{turn.supplierVi}</p>
                    )}
                  </div>

                  {/* Chọn câu đáp lại của Nhà sản xuất (Manufacturer a–i) */}
                  <div className="rounded-xl bg-slate-950/70 p-2.5">
                    <label
                      htmlFor={selectId}
                      className="block text-[11px] font-semibold text-amber-300"
                    >
                      Manufacturer ({data.complaintDialogue.manufacturerName}) trả lời:
                    </label>
                    <select
                      id={selectId}
                      value={pickedId}
                      onChange={(e) => {
                        setDialogueChecked(false);
                        setDialogueAnswers((prev) => ({
                          ...prev,
                          [turn.lineNumber]: e.target.value,
                        }));
                      }}
                      className="mt-1.5 h-10 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    >
                      <option value="">-- Chọn lời thoại (a–i) --</option>
                      {data.complaintDialogue.options.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.id}. {opt.textEn}
                        </option>
                      ))}
                    </select>

                    {pickedOption && (
                      <p className="mt-1.5 text-[11px] text-slate-300">
                        <span lang="en">“{pickedOption.textEn}”</span>
                        {dialogueChecked && (
                          <span className="mt-0.5 block text-slate-400">{pickedOption.textVi}</span>
                        )}
                      </p>
                    )}

                    {dialogueChecked && !isRight && correctOption && (
                      <p className="mt-1.5 text-[11px] font-semibold text-emerald-300">
                        ✓ Đáp án đúng ({correctOption.id}):{' '}
                        <span lang="en" className="font-normal text-slate-200">
                          {correctOption.textEn}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDialogueChecked(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-cyan-400 px-4 text-xs font-bold text-slate-950 active:scale-95"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Kiểm tra hội thoại
            </button>
            <button
              type="button"
              onClick={() => {
                const filled: Record<number, string> = {};
                data.complaintDialogue.turns.forEach((t) => {
                  filled[t.lineNumber] = t.correctOptionId;
                });
                setDialogueAnswers(filled);
                setDialogueChecked(true);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-semibold text-slate-200 active:bg-slate-800"
            >
              <Eye className="h-4 w-4 text-cyan-300" aria-hidden />
              Điền đáp án chuẩn
            </button>
            <button
              type="button"
              onClick={() => {
                setDialogueAnswers(initialDialogueMap);
                setDialogueChecked(false);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-950 px-3 text-xs font-medium text-slate-400 active:bg-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Làm lại
            </button>
            {dialogueChecked && (
              <span className="ml-auto font-mono text-xs font-bold text-cyan-300">
                Đúng: {dialogueScore} / {data.complaintDialogue.turns.length}
              </span>
            )}
          </div>

          {/* Câu hỏi phân tích sự cố & nguyên nhân + Bài 4: 7 cụm từ đồng nghĩa */}
          <div className="rounded-2xl border border-amber-500/30 bg-slate-900/75 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-amber-300">
                Phân tích sự cố lô hàng {data.complaintDialogue.consignmentNumber} &amp; 7 mẫu câu điện thoại
              </h3>
              <button
                type="button"
                onClick={() => setShowDialogueAnalysis((v) => !v)}
                aria-expanded={showDialogueAnalysis}
                className="min-h-[32px] rounded-full border border-amber-400/35 bg-amber-500/15 px-3 text-[11px] font-semibold text-amber-200"
              >
                {showDialogueAnalysis ? 'Thu gọn' : 'Xem đáp án'}
              </button>
            </div>

            {showDialogueAnalysis && (
              <div className="mt-3 space-y-3 text-xs">
                <div className="rounded-xl bg-slate-950/75 p-3">
                  <p className="font-semibold text-cyan-300">
                    1. What is the problem exactly? (Sự cố chính xác là gì?)
                  </p>
                  <p lang="en" className="mt-1 text-slate-100">
                    {data.complaintDialogue.exactProblemEn}
                  </p>
                  <p className="mt-0.5 text-slate-400">{data.complaintDialogue.exactProblemVi}</p>
                </div>

                <div className="rounded-xl bg-slate-950/75 p-3">
                  <p className="font-semibold text-cyan-300">
                    2. What could the cause be? (Nguyên nhân có thể là gì?)
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-100">
                    {data.complaintDialogue.possibleCausesEn.map((cause, i) => (
                      <li key={i} lang="en">
                        {cause}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-slate-400">{data.complaintDialogue.possibleCausesVi}</p>
                </div>

                <div className="rounded-xl bg-slate-950/75 p-3">
                  <p className="font-semibold text-cyan-300">
                    3. Exercise 04 — Cụm từ đồng nghĩa trong hội thoại điện thoại
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {data.complaintDialogue.phraseMatches.map((pm) => (
                      <li
                        key={pm.number}
                        className="rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-2"
                      >
                        <p lang="en" className="text-slate-300">
                          {pm.number}. {pm.promptEn} →{' '}
                          <b className="text-emerald-300">{pm.dialoguePhraseEn}</b>
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {pm.meaningVi} · <span className="font-mono">{pm.sourceRef}</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
