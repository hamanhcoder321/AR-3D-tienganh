'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Camera, Loader2, X } from 'lucide-react';
import VocabularyCard from '@/components/VocabularyCard';
import type { PageContent } from '@/data/arVocabulary';
import { loadBook } from '@/data/book';

// MindAR + WebGL chỉ chạy được trên trình duyệt → tắt SSR hoàn toàn
const ARImageScanner = dynamic(() => import('@/components/ARImageScanner'), {
  ssr: false,
});

type Phase = 'idle' | 'loading' | 'scanning' | 'found';

export default function HomePage() {
  const [pages, setPages] = useState<PageContent[] | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [targetIndex, setTargetIndex] = useState(0);
  const [vocabIndex, setVocabIndex] = useState(0);
  const [insecure, setInsecure] = useState(false);
  const lostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetRef = useRef(0);
  const listRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setInsecure(!window.isSecureContext);
    loadBook()
      .then(setPages)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Không tải được dữ liệu sách.'));
  }, []);

  const running = phase !== 'idle';
  const page = pages?.[targetIndex] ?? pages?.[0] ?? null;

  const clearLostTimer = useCallback(() => {
    if (lostTimer.current) {
      clearTimeout(lostTimer.current);
      lostTimer.current = null;
    }
  }, []);

  useEffect(() => clearLostTimer, [clearLostTimer]);

  const start = () => {
    setError(null);
    setProgress(0);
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

  // Danh sách trang quét được, gom theo Unit
  const grouped = useMemo(() => {
    const map = new Map<string, PageContent[]>();
    (pages ?? []).forEach((p) => map.set(p.unit, [...(map.get(p.unit) ?? []), p]));
    return Array.from(map.entries());
  }, [pages]);

  const pageLabel = page ? (page.printedPage ? `Trang ${page.printedPage}` : `PDF trang ${page.pdfPage}`) : '';

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-950">
      {/* ───────── Camera AR ───────── */}
      {running && pages && (
        <div className="absolute inset-0">
          <ARImageScanner
            pages={pages}
            onProgress={setProgress}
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
                <span className="text-cyan-300">Hướng camera vào một hình bất kỳ</span>
              )}
              {phase === 'found' && page && (
                <>
                  <span className="font-semibold text-emerald-300">● {pageLabel}</span>
                  <span className="ml-2 text-slate-300">{page.titleVi ?? page.unit}</span>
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
                {progress > 0 && progress < 100
                  ? `Đang tải dữ liệu nhận diện cả cuốn sách… ${Math.round(progress)}%`
                  : 'Đang bật camera & nạp mô hình nhận diện…'}
                <br />
                <span className="text-xs text-slate-400">
                  Lần đầu có thể mất vài giây, các lần sau nhanh hơn.
                </span>
              </p>
            </div>
          )}

          {phase === 'scanning' && <ScanReticle />}

          <div>
            {phase === 'found' && page && (
              <VocabularyCard page={page} index={vocabIndex} onIndexChange={setVocabIndex} />
            )}
            {phase === 'scanning' && (
              <p className="safe-bottom safe-x text-center text-xs text-slate-300 drop-shadow">
                Đưa cả tấm hình vào khung, cách khoảng 20–40 cm, đủ sáng, giữ yên 1–2 giây.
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
              Giơ điện thoại lên bất kỳ hình nào trong sách, hình nổi 3D ngay
            </h1>
            <p className="mt-3 text-sm text-slate-300">
              Tự động nhận diện {pages ? `${pages.length} hình` : 'các hình'} minh hoạ trong giáo
              trình (PDF hoặc bản in). Chính tấm hình đó nổi 3D lên khỏi trang, kèm từ vựng, phiên
              âm IPA và phát âm.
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
              disabled={!pages}
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-cyan-400 text-base font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 active:scale-[0.98] disabled:opacity-50"
            >
              {pages ? (
                <Camera className="h-5 w-5" aria-hidden />
              ) : (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
              )}
              Bắt đầu quét AR
            </button>
            <button
              type="button"
              onClick={() => listRef.current?.showModal()}
              disabled={!pages}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 text-sm font-medium text-slate-100 active:bg-slate-800 disabled:opacity-50"
            >
              <BookOpen className="h-5 w-5" aria-hidden /> Xem các hình quét được
            </button>
          </div>

          <ol className="space-y-2 text-sm text-slate-400">
            <li>
              <b className="text-slate-200">1.</b> Mở giáo trình PDF trên máy tính (hoặc cầm sách in).
            </li>
            <li>
              <b className="text-slate-200">2.</b> Bấm “Bắt đầu quét AR”, cho phép camera.
            </li>
            <li>
              <b className="text-slate-200">3.</b> Hướng camera sau vào <b>một tấm hình</b> trong sách
              (hoặc cả trang), giữ yên 1–2 giây — không cần chọn gì trước.
            </li>
          </ol>
        </div>
      )}

      {/* ───────── Danh sách trang quét được ───────── */}
      <dialog
        ref={listRef}
        className="m-auto w-[min(92vw,34rem)] max-h-[88dvh] rounded-3xl border border-slate-700 bg-slate-900 p-0 text-slate-100"
        onClick={(e) => {
          if (e.target === listRef.current) listRef.current?.close();
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h2 className="text-base font-semibold">Các hình quét được ({pages?.length ?? 0})</h2>
          <button
            type="button"
            onClick={() => listRef.current?.close()}
            aria-label="Đóng"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="max-h-[calc(88dvh-4rem)] space-y-4 overflow-y-auto p-4 text-sm">
          <p className="text-slate-400">
            Quét hình nào trong danh sách này cũng được nhận ra. “Tr.” là số trang in trên sách,
            “PDF” là thứ tự trang trong file.
          </p>
          {grouped.map(([unit, list]) => (
            <div key={unit}>
              <h3 className="mb-1 font-semibold text-cyan-300">{unit}</h3>
              <ul className="space-y-1.5">
                {list.map((p) => (
                  <li key={p.targetIndex} className="rounded-xl bg-slate-800/60 px-3 py-2">
                    <span className="font-mono text-xs text-amber-300">
                      {p.printedPage ? `Tr. ${p.printedPage}` : 'Bìa'} · PDF {p.pdfPage} · {p.figureId.split('_')[1] === '0' ? 'hình 1' : `hình ${Number(p.figureId.split('_')[1]) + 1}`}
                    </span>
                    <span className="ml-2 text-xs text-slate-400">
                      {p.vocabulary.length
                        ? p.vocabulary
                            .slice(0, 4)
                            .map((v) => v.term.replace(/\s*\(.*?\)/g, ''))
                            .join(', ')
                        : 'hội thoại / bài tập'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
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
