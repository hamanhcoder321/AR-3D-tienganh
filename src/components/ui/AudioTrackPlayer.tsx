'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  FileText,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import type { AudioTrackConfig } from '@/lib/constants/skills';
import { isSpeechSupported, speakEnglishTerm, stopSpeech } from '@/lib/utils/speech';

const AUDIO_PLAY_EVENT = 'autoar:audio-play';
const PLAYBACK_RATES = [0.75, 1, 1.25] as const;

interface AudioTrackPlayerProps {
  track: AudioTrackConfig;
  /** Cho phép bật/tắt khung transcript ngay trong player */
  allowTranscript?: boolean;
  /** Tiêu đề nút mở transcript */
  transcriptLabel?: string;
  /** Gọn hơn khi xếp nhiều track liên tiếp (Track 07–11) */
  compact?: boolean;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/**
 * Trình phát âm thanh thống nhất cho module 4 kỹ năng:
 * - Ưu tiên phát file audio thực tế (`public/ar/audio/trackXX.mp3`).
 * - Hỗ trợ Play/Pause, tua -5s, thanh kéo tiến độ, đổi tốc độ 0.75× / 1× / 1.25×.
 * - Tự động dừng track khác khi phát track mới & dọn dẹp sạch khi chuyển bài/unmount.
 * - Tự động fallback sang Web Speech API nếu track chưa có file audio hoặc file lỗi.
 */
export default function AudioTrackPlayer({
  track,
  allowTranscript = true,
  transcriptLabel = 'Xem gợi ý / Transcript',
  compact = false,
}: AudioTrackPlayerProps) {
  const playerId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rateIndex, setRateIndex] = useState(1); // 1x
  const [useFallbackSpeech, setUseFallbackSpeech] = useState(!track.audioUrl);
  const [audioReady, setAudioReady] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const playbackRate = PLAYBACK_RATES[rateIndex];

  const stopAllLocal = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    stopSpeech();
    setIsPlaying(false);
  }, []);

  // Reset trạng thái khi đổi track và dọn dẹp khi unmount
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioReady(false);
    setUseFallbackSpeech(!track.audioUrl);
    setStatusMessage(null);

    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }

    return () => {
      if (audio) {
        audio.pause();
      }
      stopSpeech();
    };
  }, [track.id, track.audioUrl]);

  // Đồng bộ tốc độ phát với thẻ <audio>
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Tự tạm dừng nếu người dùng bấm phát một AudioTrackPlayer khác trên cùng trang
  useEffect(() => {
    const handleOtherPlay = (event: Event) => {
      const custom = event as CustomEvent<{ sourceId: string }>;
      if (custom.detail?.sourceId !== playerId) {
        const audio = audioRef.current;
        if (audio && !audio.paused) {
          audio.pause();
        }
        setIsPlaying(false);
      }
    };
    window.addEventListener(AUDIO_PLAY_EVENT, handleOtherPlay);
    return () => window.removeEventListener(AUDIO_PLAY_EVENT, handleOtherPlay);
  }, [playerId]);

  const notifyGlobalPlay = () => {
    window.dispatchEvent(new CustomEvent(AUDIO_PLAY_EVENT, { detail: { sourceId: playerId } }));
  };

  const playWithSpeechFallback = () => {
    if (!isSpeechSupported()) {
      setStatusMessage('Trình duyệt không hỗ trợ Web Speech API. Vui lòng xem Transcript bên dưới.');
      return;
    }
    notifyGlobalPlay();
    setStatusMessage(null);
    speakEnglishTerm(track.fallbackSpeechText, {
      lang: 'en-GB',
      rate: playbackRate,
      onStart: () => setIsPlaying(true),
      onEnd: () => setIsPlaying(false),
      onError: (msg) => {
        setIsPlaying(false);
        setStatusMessage(msg);
      },
    });
  };

  const togglePlay = async () => {
    if (isPlaying) {
      stopAllLocal();
      return;
    }

    if (useFallbackSpeech || !track.audioUrl) {
      playWithSpeechFallback();
      return;
    }

    const audio = audioRef.current;
    if (!audio) {
      playWithSpeechFallback();
      return;
    }

    notifyGlobalPlay();
    stopSpeech();
    setStatusMessage(null);

    try {
      audio.playbackRate = playbackRate;
      await audio.play();
      setIsPlaying(true);
    } catch {
      setUseFallbackSpeech(true);
      setStatusMessage('Không phát được file audio — chuyển sang đọc mẫu Web Speech API.');
      playWithSpeechFallback();
    }
  };

  const rewind5s = () => {
    const audio = audioRef.current;
    if (!audio || useFallbackSpeech) return;
    const next = Math.max(0, audio.currentTime - 5);
    audio.currentTime = next;
    setCurrentTime(next);
  };

  const handleSeek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || useFallbackSpeech) return;
    audio.currentTime = value;
    setCurrentTime(value);
  };

  const cycleRate = () => {
    setRateIndex((prev) => (prev + 1) % PLAYBACK_RATES.length);
  };

  const hasTranscript = Boolean(track.transcriptEn || track.transcriptVi);

  return (
    <div
      className={`rounded-2xl border border-slate-800 bg-slate-950/75 ${
        compact ? 'p-2.5' : 'p-3'
      }`}
    >
      {/* Phần tử <audio> ẩn được điều khiển qua ref, nạp từ public/ar/audio/ */}
      {track.audioUrl && (
        <audio
          ref={audioRef}
          src={track.audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration || 0);
            setAudioReady(true);
            setUseFallbackSpeech(false);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
          onError={() => {
            setUseFallbackSpeech(true);
            setAudioReady(false);
            setIsPlaying(false);
          }}
        />
      )}

      {/* Hàng tiêu đề & nguồn âm thanh */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {useFallbackSpeech ? (
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden />
          ) : (
            <Headphones className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden />
          )}
          <span className="truncate text-xs font-semibold text-slate-100">{track.label}</span>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
            useFallbackSpeech
              ? 'bg-amber-500/15 text-amber-300'
              : audioReady
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-cyan-500/15 text-cyan-300'
          }`}
        >
          {useFallbackSpeech ? 'Web Speech' : 'MP3 Audio'}
        </span>
      </div>

      {/* Hàng điều khiển chính */}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={isPlaying ? `Tạm dừng ${track.label}` : `Phát ${track.label}`}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow transition-transform active:scale-95 ${
            isPlaying ? 'bg-amber-300 text-slate-950' : 'bg-cyan-400 text-slate-950'
          }`}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden />
          )}
        </button>

        {!useFallbackSpeech ? (
          <>
            <button
              type="button"
              onClick={rewind5s}
              aria-label={`Tua lùi 5 giây ${track.label}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-slate-300 active:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            </button>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label={`Thanh tiến độ âm thanh ${track.label}`}
                className="h-1.5 w-full cursor-pointer accent-cyan-400"
              />
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>{formatTime(currentTime)}</span>
                <span>{duration > 0 ? formatTime(duration) : '--:--'}</span>
              </div>
            </div>
          </>
        ) : (
          <div className="min-w-0 flex-1 text-xs text-slate-400">
            Đọc mẫu tiếng Anh qua Web Speech API (chưa có file MP3 cho track này).
          </div>
        )}

        <button
          type="button"
          onClick={cycleRate}
          aria-label={`Đổi tốc độ phát ${track.label}, hiện tại ${playbackRate}x`}
          className="flex h-9 min-w-[44px] shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-900 px-2 font-mono text-[11px] font-semibold text-cyan-200 active:bg-slate-800"
        >
          {playbackRate}×
        </button>
      </div>

      {statusMessage && <p className="mt-1.5 text-[11px] text-amber-300">{statusMessage}</p>}

      {allowTranscript && hasTranscript && (
        <div className="mt-2 border-t border-slate-800/80 pt-2">
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            aria-expanded={showTranscript}
            className="inline-flex min-h-[30px] items-center gap-1.5 text-xs font-medium text-cyan-300"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden />
            {showTranscript ? 'Ẩn gợi ý / Transcript' : transcriptLabel}
          </button>
          {showTranscript && (
            <div className="mt-1.5 space-y-1 rounded-xl bg-slate-900/90 p-2.5 text-xs leading-relaxed">
              {track.transcriptEn && (
                <p lang="en" className="text-slate-200">
                  {track.transcriptEn}
                </p>
              )}
              {track.transcriptVi && <p className="text-slate-400">{track.transcriptVi}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
