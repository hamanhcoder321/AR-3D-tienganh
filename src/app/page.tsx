'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Download, FileImage, Loader2, X } from 'lucide-react';
import VocabularyCard from '@/components/VocabularyCard';
import { AR_TARGETS, getTargetByIndex } from '@/data/arVocabulary';

// MindAR + WebGL chỉ chạy được trên trình duyệt → tắt SSR hoàn toàn
const ARImageScanner = dynamic(() => import('@/components/ARImageScanner'), {
  ssr: false,
});

type Phase = 'idle' | 'loading' | 'scanning' | 'found';

export default function HomePage() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [targetIndex, setTargetIndex] = useState(0);
  const [vocabIndex, setVocabIndex] = useState(0);
  const [insecure, setInsecure] = useState(false);
  const lostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const samplesRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setInsecure(!window.isSecureContext);
  }, []);

  const running = phase !== 'idle';
  const target = getTargetByIndex(targetIndex);
  const currentItem = target.vocabulary[vocabIndex] ?? target.vocabulary[0];

  const targetRef = useRef(0);

  const clearLostTimer = useCallback(() => {
    if (lostTimer.current) {
      clearTimeout(lostTimer.current);
      lostTimer.current = null;
    }
  }, []);

  useEffect(() => clearLostTimer, [clearLostTimer]);

  const start = () => {
    setError(null);
    setPhase('loading');
  };

  const stop = () => {
    clearLostTimer();
    setPhase('idle');
  };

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
    // Chờ một chút để thẻ từ vựng không chớp tắt khi tay rung
    clearLostTimer();
    lostTimer.current = setTimeout(() => setPhase('scanning'), 1500);
  }, [clearLostTimer]);

  const handleError = useCallback((message: string) => {
    setError(message);
    setPhase('idle');
  }, []);

  const openSamples = () => samplesRef.current?.showModal();

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-950">
      {/* ───────── Camera AR ───────── */}
      {running && (
        <div className="absolute inset-0">
          <ARImageScanner
            highlight={phase === 'found' ? currentItem.highlightPart : 'all'}
            onReady={handleReady}
            onTargetFound={handleFound}
            onTargetLost={handleLost}
            onError={handleError}
          />
        </div>
      )}

      {/* ───────── Lớp giao diện khi đang quét ───────── */}
      {running && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
          <header className="safe-top safe-x flex items-start justify-between gap-3">
            <div className="pointer-events-auto rounded-2xl bg-slate-950/75 px-3 py-2 text-xs backdrop-blur">
              {phase === 'loading' && <span className="text-slate-300">Đang khởi động…</span>}
              {phase === 'scanning' && (
                <span className="text-cyan-300">Hướng camera vào trang PDF</span>
              )}
              {phase === 'found' && (
                <>
                  <span className="font-semibold text-emerald-300">● Đã nhận diện</span>
                  <span className="ml-2 text-slate-300">{target.titleVi}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={stop}
              aria-label="Dừng quét và quay lại"
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-950/75 text-white backdrop-blur active:bg-slate-800"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </header>

          {phase === 'loading' && (
            <div className="flex flex-col items-center gap-3 self-center px-8 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-cyan-300" aria-hidden />
              <p className="text-sm text-slate-200">
                Đang bật camera & nạp mô hình nhận diện ảnh…
                <br />
                <span className="text-xs text-slate-400">Lần đầu có thể mất vài giây.</span>
              </p>
            </div>
          )}

          {phase === 'scanning' && <ScanReticle />}

          <div>
            {phase === 'found' && (
              <VocabularyCard target={target} index={vocabIndex} onIndexChange={setVocabIndex} />
            )}
            {phase === 'scanning' && (
              <p className="safe-bottom safe-x text-center text-xs text-slate-300 drop-shadow">
                Giữ nguyên cả trang trong khung hình, cách khoảng 20–40 cm, đủ sáng.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ───────── Màn hình chờ ───────── */}
      {!running && (
        <div className="safe-top safe-bottom safe-x relative z-10 mx-auto flex h-full max-w-lg flex-col justify-center gap-6 overflow-y-auto py-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-cyan-300">
              Web-AR · English for Automobile Industry
            </p>
            <h1 className="mt-2 text-3xl font-bold leading-tight text-white">
              Quét sơ đồ PDF, động cơ 3D nổi lên ngay trên trang giấy
            </h1>
            <p className="mt-3 text-sm text-slate-300">
              Mở giáo trình trên máy tính (hoặc in ra), hướng camera điện thoại vào trang có ảnh
              động cơ. Mô hình 3D và thẻ từ vựng kèm phát âm sẽ hiện ra.
            </p>
          </div>

          {insecure && (
            <p
              role="alert"
              className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200"
            >
              Trang đang chạy bằng <b>http://</b> nên điện thoại sẽ chặn camera. Hãy mở bằng link{' '}
              <b>https://</b> (ngrok hoặc Vercel).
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

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={start}
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-cyan-400 text-base font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 active:scale-[0.98]"
            >
              <Camera className="h-5 w-5" aria-hidden /> Bắt đầu quét AR
            </button>
            <button
              type="button"
              onClick={openSamples}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 text-sm font-medium text-slate-100 active:bg-slate-800"
            >
              <FileImage className="h-5 w-5" aria-hidden /> Ảnh mẫu để test ngay
            </button>
          </div>

          <ol className="space-y-2 text-sm text-slate-400">
            <li>
              <b className="text-slate-200">1.</b> Mở ảnh mẫu (hoặc PDF trang 30 / 68) trên máy tính.
            </li>
            <li>
              <b className="text-slate-200">2.</b> Bấm “Bắt đầu quét AR”, cho phép camera.
            </li>
            <li>
              <b className="text-slate-200">3.</b> Hướng camera sau vào cả trang và giữ yên 1–2 giây.
            </li>
          </ol>
        </div>
      )}

      {/* ───────── Hộp thoại ảnh mẫu ───────── */}
      <dialog
        ref={samplesRef}
        className="m-auto w-[min(92vw,34rem)] max-h-[88dvh] rounded-3xl border border-slate-700 bg-slate-900 p-0 text-slate-100"
        onClick={(e) => {
          if (e.target === samplesRef.current) samplesRef.current?.close();
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h2 className="text-base font-semibold">Ảnh mẫu để quét</h2>
          <button
            type="button"
            onClick={() => samplesRef.current?.close()}
            aria-label="Đóng"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="max-h-[calc(88dvh-4rem)] space-y-5 overflow-y-auto p-4">
          <p className="text-sm text-slate-400">
            Mở trang này trên <b>máy tính</b>, rồi dùng <b>điện thoại</b> quét vào ảnh. Đây chính
            là các trang PDF đã được nạp sẵn vào hệ thống nhận diện.
          </p>
          {AR_TARGETS.map((t) => (
            <figure key={t.targetIndex} className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={t.sampleImage}
                alt={`Trang PDF ${t.pdfPage}: ${t.titleVi}`}
                className="w-full rounded-xl bg-white"
                loading="lazy"
              />
              <figcaption className="flex items-center justify-between gap-3 text-xs text-slate-400">
                <span>
                  {t.pdfReference}
                  <br />→ {t.vocabulary.map((v) => v.term.split(' / ')[0]).join(', ')}
                </span>
                <a
                  href={t.sampleImage}
                  download={`page-${String(t.pdfPage).padStart(3, '0')}.png`}
                  className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-cyan-400 px-3 font-medium text-slate-950"
                >
                  <Download className="h-4 w-4" aria-hidden /> Tải
                </a>
              </figcaption>
            </figure>
          ))}
        </div>
      </dialog>
    </main>
  );
}

function ScanReticle() {
  const corner = 'absolute h-9 w-9 border-cyan-300';
  return (
    <div className="flex flex-1 items-center justify-center" aria-hidden>
      <div className="relative h-[52vmin] w-[44vmin] max-h-80 max-w-72">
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
