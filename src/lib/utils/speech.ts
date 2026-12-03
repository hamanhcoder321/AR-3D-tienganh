/**
 * Tiện ích phát âm tiếng Anh chuyên ngành ô tô sử dụng Web Speech API (window.speechSynthesis).
 * Thiết kế an toàn cho cả Safari iOS (yêu cầu gọi trực tiếp trong sự kiện click) và Chrome Android.
 */

export interface SpeakOptions {
  lang?: 'en-US' | 'en-GB';
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function pickPreferredEnglishVoice(lang: 'en-US' | 'en-GB'): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // Ưu tiên giọng chuẩn tự nhiên (Google / Samantha / Daniel / Siri) khớp mã ngôn ngữ
  const exactMatches = voices.filter(
    (v) => v.lang.toLowerCase() === lang.toLowerCase()
  );
  const preferredExact = exactMatches.find((v) =>
    /(samantha|daniel|google us english|google uk english|karen|alex|natural|enhanced)/i.test(
      v.name
    )
  );
  if (preferredExact) return preferredExact;
  if (exactMatches[0]) return exactMatches[0];

  const anyEnglish = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return anyEnglish ?? null;
}

export function speakEnglishTerm(text: string, options: SpeakOptions = {}): boolean {
  if (!isSpeechSupported()) {
    options.onError?.('Trình duyệt hiện tại không hỗ trợ Web Speech API.');
    return false;
  }

  const trimmed = text.trim();
  if (!trimmed) return false;

  const { lang = 'en-US', rate = 0.92, pitch = 1.0, onStart, onEnd, onError } = options;

  try {
    // Hủy hàng đợi phát âm cũ để tránh đọc chồng chữ khi người dùng bấm liên tục
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = pitch;

    const voice = pickPreferredEnglishVoice(lang);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = (event) => {
      // Bỏ qua lỗi "interrupted" hoặc "canceled" khi người dùng bấm sang từ mới
      if (event.error === 'interrupted' || event.error === 'canceled') {
        onEnd?.();
        return;
      }
      onError?.(`Không thể phát âm (${event.error}).`);
      onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    onError?.(err instanceof Error ? err.message : 'Lỗi phát âm trình duyệt.');
    onEnd?.();
    return false;
  }
}

export function stopSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Bỏ qua lỗi không nghiêm trọng khi dọn dẹp
  }
}
