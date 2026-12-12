'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Camera,
  Download,
  Flashlight,
  FlashlightOff,
  GraduationCap,
  Loader2,
  RefreshCw,
  Sparkles,
  Tag,
  Volume2,
  X,
} from 'lucide-react';
import AITutorPanel from '@/components/ar/AITutorPanel';
import type { ARCameraControls } from '@/components/ar/ARImageScanner';
import HandbookView from '@/components/common/HandbookView';
import SkillsPracticeView from '@/components/common/SkillsPracticeView';
import VocabularyCard from '@/components/common/VocabularyCard';
import ChipButton from '@/components/ui/ChipButton';
import IconButton from '@/components/ui/IconButton';
import ModalDialog from '@/components/ui/ModalDialog';
import { vocabToAIContext, type AITutorContext } from '@/lib/api/ai-tutor';
import { loadBookData } from '@/lib/ar/bookLoader';
import type { CameraCapabilitiesInfo } from '@/lib/ar/cameraManager';
import {
  loadARContentManager,
  type ARContentManager,
} from '@/lib/ar/contentManager';
import { loadUnit2SkillsData } from '@/lib/ar/skillsLoader';
import { AR_PATHS, AR_SCANNER_CONFIG } from '@/lib/constants/ar-config';
import type { UnitSkillsData } from '@/lib/constants/skills';
import type { BookData, PageContent, VocabItem } from '@/lib/constants/vocabulary';

// MindAR + Three.js WebGL chỉ chạy phía trình duyệt → tắt SSR hoàn toàn
const ARImageScanner = dynamic(() => import('@/components/ar/ARImageScanner'), {
  ssr: false,
});
const ModelPreview3D = dynamic(() => import('@/components/ar/ModelPreview3D'), {
  ssr: false,
});

type Phase = 'idle' | 'loading' | 'scanning' | 'found';
type MainTab = 'ar' | 'handbook' | 'skills' | 'ai';

export default function HomePage() {
  const [bookData, setBookData] = useState<BookData | null>(null);
  const [skillsData, setSkillsData] = useState<UnitSkillsData | null>(null);
  const [contentManager, setContentManager] = useState<ARContentManager | null>(null);
  const pages = bookData?.pages ?? null;
  const [tab, setTab] = useState<MainTab>('ar');
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [targetIndex, setTargetIndex] = useState(0);
  const [vocabIndex, setVocabIndex] = useState(0);
  const [insecure, setInsecure] = useState(false);

  // Điều khiển camera AR gọn nhẹ (đèn flash & khôi phục khi gián đoạn)
  const [scannerKey, setScannerKey] = useState(0);
  const [cameraInfo, setCameraInfo] = useState<CameraCapabilitiesInfo | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [showCallout, setShowCallout] = useState(true);
  const [interruptedReason, setInterruptedReason] = useState<string | null>(null);
  const cameraControlsRef = useRef<ARCameraControls | null>(null);

  // Trạng thái modal 15 sơ đồ quét & xem thử 3D / modal Trợ lý AI
  const [selectedDemoPage, setSelectedDemoPage] = useState<PageContent | null>(null);
  const [demoVocabIdx, setDemoVocabIdx] = useState(0);
  const [aiContext, setAiContext] = useState<AITutorContext | null>(null);

  const lostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetRef = useRef(-1);
  const galleryDialogRef = useRef<HTMLDialogElement>(null);
  const aiDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setInsecure(!window.isSecureContext);
    loadBookData()
      .then(async (loaded) => {
        setBookData(loaded);
        const mgr = await loadARContentManager(AR_PATHS.CONTENT_MANIFEST, loaded.pages);
        setContentManager(mgr);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Không tải được dữ liệu Unit 2.')
      );
    loadUnit2SkillsData()
      .then(setSkillsData)
      .catch(() => {
        // Sẽ thử tải lại khi mở tab 4 Kỹ năng
      });
  }, []);

  const running = phase !== 'idle';
  const page = pages?.[targetIndex] ?? pages?.[0] ?? null;
  const activeVocab = page?.vocabulary[vocabIndex] ?? page?.vocabulary[0];

  const clearLostTimer = useCallback(() => {
    if (lostTimer.current) {
      clearTimeout(lostTimer.current);
      lostTimer.current = null;
    }
  }, []);

  useEffect(() => clearLostTimer, [clearLostTimer]);

  const startAR = () => {
    setError(null);
    setProgress(0);
    setInterruptedReason(null);
    setCameraInfo(null);
    setTorchOn(false);
    cameraControlsRef.current = null;
    targetRef.current = -1;
    setPhase('loading');
  };

  const stopAR = () => {
    clearLostTimer();
    setInterruptedReason(null);
    setCameraInfo(null);
    setTorchOn(false);
    cameraControlsRef.current = null;
    setPhase('idle');
  };

  const reconnectAR = useCallback(() => {
    clearLostTimer();
    setInterruptedReason(null);
    setCameraInfo(null);
    setTorchOn(false);
    cameraControlsRef.current = null;
    setProgress(0);
    setPhase('loading');
    setScannerKey((k) => k + 1);
  }, [clearLostTimer]);

  const handleCameraReady = useCallback(
    (info: CameraCapabilitiesInfo, controls: ARCameraControls) => {
      setCameraInfo(info);
      setTorchOn(false);
      cameraControlsRef.current = controls;
    },
    []
  );

  const handleCameraInterrupted = useCallback((reason: string) => {
    setInterruptedReason(reason);
  }, []);

  const handleToggleTorch = useCallback(async () => {
    const controls = cameraControlsRef.current;
    if (!controls) return;
    const next = !torchOn;
    const ok = await controls.setTorch(next);
    if (ok) setTorchOn(next);
  }, [torchOn]);

  const handleReady = useCallback(() => setPhase('scanning'), []);

  const handleFound = useCallback(
    (index: number) => {
      clearLostTimer();
      if (targetRef.current !== index) {
        targetRef.current = index;
        setTargetIndex(index);
        setVocabIndex(0);
      }
      setPhase('found');
    },
    [clearLostTimer]
  );

  const handleLost = useCallback(() => {
    clearLostTimer();
    lostTimer.current = setTimeout(
      () => setPhase('scanning'),
      AR_SCANNER_CONFIG.TARGET_LOST_GRACE_MS
    );
  }, [clearLostTimer]);

  const handleError = useCallback((message: string) => {
    setError(message);
    setPhase('idle');
  }, []);

  const openAIModal = useCallback((ctx: AITutorContext) => {
    setAiContext(ctx);
    aiDialogRef.current?.showModal();
  }, []);

  const handleAskAIFromAR = useCallback(
    (item: VocabItem, p: PageContent) => {
      openAIModal(vocabToAIContext(item, p.unit));
    },
    [openAIModal]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, PageContent[]>();
    (pages ?? []).forEach((p) => {
      const label =
        p.pageKind === 'handbookPage'
          ? 'Sổ tay Từ vựng Độc lập (10 trang · IMG_3735–IMG_3744)'
          : 'Sơ đồ Ngoại thất Tổng thể (2 sơ đồ gốc)';
      map.set(label, [...(map.get(label) ?? []), p]);
    });
    return Array.from(map.entries());
  }, [pages]);

  const diagramCount = useMemo(
    () => (pages ?? []).filter((p) => p.pageKind !== 'handbookPage').length,
    [pages]
  );
  const handbookPageCount = useMemo(
    () => (pages ?? []).filter((p) => p.pageKind === 'handbookPage').length,
    [pages]
  );

  const pageLabel = page ? `Target #${page.targetIndex + 1}` : '';

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-slate-950 text-slate-50">
      {/* Vùng thông báo trạng thái cho trình đọc màn hình */}
      <div className="sr-only" aria-live="polite">
        {phase === 'found' && page
          ? `Đã nhận diện ${page.titleVi} và hiển thị ${page.modelLabelVi}.`
          : ''}
      </div>

      {/* ═══════════════════════ CHẾ ĐỘ CAMERA AR TOÀN MÀN HÌNH ═══════════════════════ */}
      {running && pages && (
        <main className="relative h-full w-full overflow-hidden">
          <div className="absolute inset-0">
            <ARImageScanner
              key={scannerKey}
              pages={pages}
              contentManager={contentManager}
              imageTargetSrc={contentManager?.getImageTargetSrc()}
              activeHighlight={activeVocab?.highlightPart}
              activeVocab={activeVocab ?? null}
              showCallout={showCallout}
              onProgress={setProgress}
              onReady={handleReady}
              onCameraReady={handleCameraReady}
              onCameraInterrupted={handleCameraInterrupted}
              onTargetFound={handleFound}
              onTargetLost={handleLost}
              onError={handleError}
            />
          </div>

          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
            <header className="safe-top safe-x flex items-center justify-between gap-2">
              <div className="pointer-events-auto min-w-0 flex-1 rounded-full border border-white/10 bg-slate-950/70 px-3 py-1.5 text-[11px] backdrop-blur-md">
                {phase === 'loading' && (
                  <span className="text-slate-300">Đang khởi động AR 3D…</span>
                )}
                {phase === 'scanning' && (
                  <span className="text-cyan-300">
                    Quét {diagramCount} sơ đồ hoặc {handbookPageCount} trang sổ tay Unit 2
                  </span>
                )}
                {phase === 'found' && page && (
                  <div className="truncate">
                    <span className="font-semibold text-emerald-300">● {pageLabel}</span>
                    <span className="ml-1.5 text-slate-200">{page.titleVi}</span>
                  </div>
                )}
              </div>

              <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCallout((v) => !v)}
                  aria-pressed={showCallout}
                  aria-label={showCallout ? 'Ẩn nhãn 2D trên mô hình 3D' : 'Hiện nhãn 2D trên mô hình 3D'}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md active:scale-95 ${
                    showCallout
                      ? 'border-cyan-400/60 bg-cyan-400/20 text-cyan-200'
                      : 'border-white/15 bg-slate-950/70 text-slate-300 active:bg-slate-800'
                  }`}
                >
                  <Tag className="h-4 w-4" aria-hidden />
                </button>
                {cameraInfo?.hasTorch && (
                  <button
                    type="button"
                    onClick={() => void handleToggleTorch()}
                    aria-pressed={torchOn}
                    aria-label={torchOn ? 'Tắt đèn flash hỗ trợ sáng' : 'Bật đèn flash hỗ trợ sáng'}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md active:scale-95 ${
                      torchOn
                        ? 'border-amber-400/70 bg-amber-400/25 text-amber-200'
                        : 'border-white/15 bg-slate-950/70 text-white active:bg-slate-800'
                    }`}
                  >
                    {torchOn ? (
                      <FlashlightOff className="h-4 w-4" aria-hidden />
                    ) : (
                      <Flashlight className="h-4 w-4" aria-hidden />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopAR}
                  aria-label="Dừng quét AR và quay lại"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-slate-950/70 text-white backdrop-blur-md active:bg-slate-800"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </header>

            {interruptedReason && (
              <div className="pointer-events-auto mx-4 flex flex-col items-center gap-3 self-center rounded-3xl border border-amber-400/40 bg-slate-950/92 p-5 text-center shadow-2xl backdrop-blur-md">
                <p className="max-w-xs text-sm text-amber-100">{interruptedReason}</p>
                <button
                  type="button"
                  onClick={reconnectAR}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-cyan-400 px-5 text-sm font-bold text-slate-950 active:scale-95"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden /> Kết nối lại camera
                </button>
              </div>
            )}

            {!interruptedReason && phase === 'loading' && (
              <div className="flex flex-col items-center gap-3 self-center px-8 text-center">
                <Loader2 className="h-10 w-10 animate-spin text-cyan-300" aria-hidden />
                <p className="text-sm text-slate-100">
                  {progress > 0 && progress < 100
                    ? `Đang nạp dữ liệu ${pages.length} sơ đồ từ vựng… ${Math.round(progress)}%`
                    : 'Đang bật camera sau (HD) & khởi tạo mô hình 3D AR…'}
                </p>
              </div>
            )}

            {!interruptedReason && phase === 'scanning' && <ScanReticle />}

            <div>
              {phase === 'found' && page && (
                <div className="mb-1 flex justify-center">
                  <span className="rounded-full border border-white/10 bg-slate-950/55 px-2.5 py-0.5 text-[10px] text-slate-300 backdrop-blur-sm">
                    Vuốt xoay 360° · Chụm phóng to · Chạm đúp đặt lại
                  </span>
                </div>
              )}
              {phase === 'found' && page && (
                <VocabularyCard
                  page={page}
                  index={vocabIndex}
                  onIndexChange={setVocabIndex}
                  onAskAI={handleAskAIFromAR}
                />
              )}
              {phase === 'scanning' && (
                <p className="safe-bottom safe-x text-center text-xs text-slate-200 drop-shadow">
                  Giơ camera vào hình sơ đồ bộ phận ô tô trên PDF/sách in (cách 20–35 cm, đủ sáng).
                </p>
              )}
            </div>
          </div>
        </main>
      )}

      {/* ═══════════════════════ GIAO DIỆN ỨNG DỤNG SỔ TAY AR + AI ═══════════════════════ */}
      {!running && (
        <>
          <main className="flex-1 overflow-y-auto">
            {tab === 'ar' && (
              <div className="safe-top safe-x mx-auto flex min-h-full max-w-lg flex-col justify-center gap-5 pb-8 pt-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    Unit 2 · The Exterior · 3D AR + Audio + AI
                  </span>
                  <h1 className="mt-3 text-3xl font-bold leading-tight text-white">
                    Ngoại thất Ô tô 3D AR — Unit 2: The Exterior
                  </h1>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                    Quét camera vào <b>{diagramCount || 2} sơ đồ ngoại thất</b> hoặc{' '}
                    <b>{handbookPageCount || 10} trang sổ tay độc lập</b> (IMG_3735–IMG_3744) — mô hình{' '}
                    <b className="text-cyan-300">3D AR chuyển động</b> sẽ nổi trực tiếp kèm{' '}
                    <b>{bookData ? `${bookData.handbookEntries.length} từ vựng trọng tâm` : '34 từ vựng trọng tâm'}</b>,
                    IPA, Collocations, ví dụ song ngữ, Audio và 4 Kỹ năng.
                  </p>
                </div>

                {/* 4 trụ cột học tập Unit 2 */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-2.5 text-center">
                    <Box className="mx-auto h-5 w-5 text-cyan-300" aria-hidden />
                    <p className="mt-1 text-xs font-semibold text-white">3D AR Động</p>
                    <p className="text-[11px] text-slate-400">
                      {diagramCount || 2} sơ đồ &amp; {handbookPageCount || 10} trang sổ tay
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('handbook')}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-2.5 text-center transition-colors active:bg-slate-800"
                  >
                    <Volume2 className="mx-auto h-5 w-5 text-amber-300" aria-hidden />
                    <p className="mt-1 text-xs font-semibold text-white">Sổ tay 34 từ</p>
                    <p className="text-[11px] text-slate-400">Audio UK/US &amp; BrE/AmE</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('skills')}
                    className="rounded-2xl border border-emerald-500/25 bg-slate-900/70 p-2.5 text-center transition-colors active:bg-slate-800"
                  >
                    <GraduationCap className="mx-auto h-5 w-5 text-emerald-300" aria-hidden />
                    <p className="mt-1 text-xs font-semibold text-white">4 Kỹ năng Unit 2</p>
                    <p className="text-[11px] text-slate-400">Nghe Track 07–13 · Đọc · Nói · 8D</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('ai')}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-2.5 text-center transition-colors active:bg-slate-800"
                  >
                    <Sparkles className="mx-auto h-5 w-5 text-violet-300" aria-hidden />
                    <p className="mt-1 text-xs font-semibold text-white">Trợ lý AI</p>
                    <p className="text-[11px] text-slate-400">Giải thích &amp; Quiz</p>
                  </button>
                </div>

                {insecure && (
                  <p
                    role="alert"
                    className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-200"
                  >
                    Trình duyệt di động yêu cầu <b>HTTPS</b> để mở camera. Bạn vẫn có thể xem mô hình{' '}
                    <b>3D 360°</b>, nghe <b>Audio</b> và dùng <b>Trợ lý AI</b> trong tab Sổ tay, hoặc
                    mở bằng link <b>https://</b> (Vercel / ngrok) để quét AR.
                  </p>
                )}
                {error && (
                  <p
                    role="alert"
                    className="rounded-2xl border border-rose-400/40 bg-rose-400/10 p-3 text-sm text-rose-200"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={startAR}
                    disabled={!pages}
                    className="flex h-14 items-center justify-center gap-2.5 rounded-2xl bg-cyan-400 text-base font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition-transform active:scale-[0.98] disabled:opacity-50"
                  >
                    {pages ? (
                      <Camera className="h-5 w-5" aria-hidden />
                    ) : (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                    )}
                    Bắt đầu quét AR — Unit 2 Ngoại thất
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDemoPage(null);
                      galleryDialogRef.current?.showModal();
                    }}
                    disabled={!pages}
                    className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 text-sm font-semibold text-slate-100 active:bg-slate-800 disabled:opacity-50"
                  >
                    <Box className="h-4 w-4 text-cyan-300" aria-hidden />
                    Xem {diagramCount || 2} sơ đồ &amp; {handbookPageCount || 10} trang sổ tay test AR
                  </button>
                </div>

                {/* Hướng dẫn nhanh 3 bước */}
                <ol className="space-y-1.5 rounded-2xl border border-slate-800/80 bg-slate-900/40 p-3.5 text-xs leading-relaxed text-slate-300">
                  <li>
                    <b className="text-cyan-300">1.</b> Mở 1 trong <b>2 sơ đồ ngoại thất Unit 2</b>{' '}
                    (góc trước 1–15 hoặc góc sau 16–27) trên màn hình laptop hoặc bản in.
                  </li>
                  <li>
                    <b className="text-cyan-300">2.</b> Bấm <b>“Bắt đầu quét AR”</b> và hướng camera
                    sau vào hình sơ đồ — mô hình <b>ô tô 3D</b> sẽ nổi lên ngay trên hình.
                  </li>
                  <li>
                    <b className="text-cyan-300">3.</b> Chạm từng chip đánh số (1–27) để <b>tô sáng đúng bộ phận 3D</b>, nghe phát âm UK/US hoặc bấm <b>Hỏi AI</b>.
                  </li>
                </ol>
              </div>
            )}

            {tab === 'handbook' && (
              <div className="safe-top safe-x mx-auto max-w-2xl pb-8 pt-4">
                <header className="mb-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                    Unit 2 · The Exterior — Vocabulary Handbook
                  </p>
                  <h1 className="mt-1 text-2xl font-bold text-white">
                    Sổ tay Từ vựng Ngoại thất Ô tô (34 từ)
                  </h1>
                </header>
                <HandbookView
                  bookData={bookData}
                  contentManager={contentManager}
                  onOpenAI={openAIModal}
                />
              </div>
            )}

            {tab === 'skills' && (
              <div className="safe-top safe-x mx-auto max-w-2xl pb-8 pt-4">
                <header className="mb-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                    Unit 2 · The Exterior — 4 Skills Practice
                  </p>
                  <h1 className="mt-1 text-2xl font-bold text-white">
                    Luyện 4 Kỹ năng: Nghe · Đọc · Nói · Viết
                  </h1>
                </header>
                <SkillsPracticeView initialData={skillsData} onOpenAI={openAIModal} />
              </div>
            )}

            {tab === 'ai' && (
              <div className="mx-auto h-full max-w-2xl">
                <AITutorPanel context={aiContext} />
              </div>
            )}
          </main>

          {/* Thanh điều hướng dưới cùng cố định (chuẩn mobile >= 44px touch target + safe-area) */}
          <nav
            aria-label="Điều hướng chính"
            className="safe-bottom border-t border-slate-800 bg-slate-950/95 px-2 pt-1.5 backdrop-blur-md"
          >
            <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => setTab('ar')}
                aria-current={tab === 'ar' ? 'page' : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-colors ${
                  tab === 'ar' ? 'bg-cyan-400/15 text-cyan-300' : 'text-slate-400 active:bg-slate-900'
                }`}
              >
                <Camera className="h-5 w-5" aria-hidden />
                <span>Quét AR</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('handbook')}
                aria-current={tab === 'handbook' ? 'page' : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-colors ${
                  tab === 'handbook'
                    ? 'bg-cyan-400/15 text-cyan-300'
                    : 'text-slate-400 active:bg-slate-900'
                }`}
              >
                <BookOpen className="h-5 w-5" aria-hidden />
                <span>Sổ tay 3D</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('skills')}
                aria-current={tab === 'skills' ? 'page' : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-colors ${
                  tab === 'skills'
                    ? 'bg-emerald-400/15 text-emerald-300'
                    : 'text-slate-400 active:bg-slate-900'
                }`}
              >
                <GraduationCap className="h-5 w-5" aria-hidden />
                <span>4 Kỹ năng</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('ai')}
                aria-current={tab === 'ai' ? 'page' : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-colors ${
                  tab === 'ai'
                    ? 'bg-violet-500/20 text-violet-300'
                    : 'text-slate-400 active:bg-slate-900'
                }`}
              >
                <Sparkles className="h-5 w-5" aria-hidden />
                <span>Trợ lý AI</span>
              </button>
            </div>
          </nav>
        </>
      )}

      {/* ═══════════════════════ MODAL 2 SƠ ĐỒ UNIT 2 & XEM THỬ 3D ═══════════════════════ */}
      <ModalDialog
        dialogRef={galleryDialogRef}
        labelledBy="gallery-dialog-title"
        onBackdropClose={() => setSelectedDemoPage(null)}
        className="w-[min(94vw,38rem)] max-h-[90dvh] border-slate-700 bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
          <h1 id="gallery-dialog-title" className="text-base font-bold text-white">
            {selectedDemoPage
              ? selectedDemoPage.titleVi
              : `Sơ đồ & Trang sổ tay quét AR (${pages?.length ?? 0} mục tiêu)`}
          </h1>
          <IconButton
            onClick={() => {
              galleryDialogRef.current?.close();
              setSelectedDemoPage(null);
            }}
            aria-label="Đóng danh sách sơ đồ"
            className="bg-slate-800 text-white active:bg-slate-700"
          >
            <X className="h-5 w-5" aria-hidden />
          </IconButton>
        </div>

        <div className="max-h-[calc(90dvh-4rem)] overflow-y-auto p-4 text-sm">
          {selectedDemoPage ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setSelectedDemoPage(null)}
                className="min-h-[36px] text-xs font-semibold text-cyan-300"
              >
                ← Quay lại danh sách sơ đồ Unit 2
              </button>

              {/* Xem trực tiếp mô hình 3D sẽ nổi lên khi quét sơ đồ này */}
              <ModelPreview3D
                modelType={selectedDemoPage.modelType}
                glbUrl={selectedDemoPage.glbUrl}
                contentItem={contentManager?.getPrimaryModelItem({
                  targetId: selectedDemoPage.figureId,
                  targetIndex: selectedDemoPage.targetIndex,
                  modelType: selectedDemoPage.modelType,
                })}
                activeHighlight={selectedDemoPage.vocabulary[demoVocabIdx]?.highlightPart}
                activeVocab={selectedDemoPage.vocabulary[demoVocabIdx] ?? null}
                className="h-60 w-full"
              />

              <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                {selectedDemoPage.vocabulary.map((v, i) => (
                  <ChipButton
                    key={v.id}
                    active={i === demoVocabIdx}
                    onClick={() => setDemoVocabIdx(i)}
                    aria-pressed={i === demoVocabIdx}
                  >
                    {v.number}. {v.term}
                  </ChipButton>
                ))}
              </div>

              {/* Ảnh gốc dùng để test quét ngay bằng điện thoại */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Ảnh mục tiêu AR (Target #{selectedDemoPage.targetIndex} ·{' '}
                    {selectedDemoPage.vocabulary.length} bộ phận)
                  </span>
                  <a
                    href={selectedDemoPage.figureSrc}
                    download={`${selectedDemoPage.figureId}.jpg`}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-slate-800 px-3 text-xs font-semibold text-cyan-300"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden /> Tải ảnh test
                  </a>
                </div>
                <img
                  src={selectedDemoPage.figureSrc}
                  alt={`Sơ đồ ${selectedDemoPage.titleVi}`}
                  className="mx-auto max-h-56 rounded-xl bg-white object-contain p-1"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-300">
                Unit 2: The Exterior hỗ trợ quét{' '}
                <b className="text-cyan-300">
                  {diagramCount || 2} sơ đồ tổng thể (target 0–1) + {handbookPageCount || 10} trang sổ tay độc lập (target 2–11)
                </b>{' '}
                (IMG_3735–IMG_3744, mỗi trang 2 từ kèm cụm 3D cận cảnh riêng). Bấm vào bất kỳ trang nào để xem thử 3D hoặc tải ảnh test AR ngay.
              </p>

              {grouped.map(([unit, list]) => (
                <div key={unit} className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    {unit}
                  </h2>
                  <ul className="space-y-2">
                    {list.map((p) => (
                      <li
                        key={p.targetIndex}
                        className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-2.5"
                      >
                        <img
                          src={p.figureSrc}
                          alt={p.titleVi}
                          className="h-14 w-16 shrink-0 rounded-xl bg-white object-contain p-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-white">{p.titleVi}</p>
                          <p className="font-mono text-[11px] text-amber-300">
                            Target #{p.targetIndex} · {p.vocabulary.length} bộ phận
                          </p>
                          <p className="truncate text-[11px] text-emerald-300">
                            ✦ {p.modelLabelVi}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDemoPage(p);
                            setDemoVocabIdx(0);
                          }}
                          className="min-h-[38px] shrink-0 rounded-xl bg-cyan-400/15 px-3 text-xs font-semibold text-cyan-300 active:bg-cyan-400/30"
                        >
                          Xem 3D
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </ModalDialog>

      {/* ═══════════════════════ MODAL TRỢ LÝ AI (MỞ NGAY TỪ CAMERA AR / SỔ TAY) ═══════════════════════ */}
      <ModalDialog
        dialogRef={aiDialogRef}
        labelledBy="ai-tutor-title"
        className="h-[min(86dvh,42rem)] w-[min(94vw,34rem)] border-violet-500/35 bg-slate-950"
      >
        <AITutorPanel
          context={aiContext}
          inModal
          onClose={() => aiDialogRef.current?.close()}
        />
      </ModalDialog>
    </div>
  );
}

function ScanReticle() {
  const corner = 'absolute h-9 w-9 border-cyan-300';
  return (
    <div className="flex flex-1 items-center justify-center" aria-hidden>
      <div className="relative h-[50vmin] w-[46vmin] max-h-72 max-w-72">
        <span className={`${corner} left-0 top-0 rounded-tl-xl border-l-4 border-t-4`} />
        <span className={`${corner} right-0 top-0 rounded-tr-xl border-r-4 border-t-4`} />
        <span className={`${corner} bottom-0 left-0 rounded-bl-xl border-b-4 border-l-4`} />
        <span className={`${corner} bottom-0 right-0 rounded-br-xl border-b-4 border-r-4`} />
        <div className="absolute inset-x-2 inset-y-2 overflow-hidden rounded-lg">
          <div className="h-1/3 w-full animate-scan-beam bg-gradient-to-b from-transparent via-cyan-300/50 to-transparent" />
        </div>
      </div>
    </div>
  );
}
