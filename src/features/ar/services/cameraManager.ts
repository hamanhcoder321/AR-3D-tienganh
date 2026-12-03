export interface CameraCapabilitiesInfo {
  width: number;
  height: number;
  frameRate: number;
  facingMode: string;
  hasTorch: boolean;
  hasFocusControl: boolean;
}

export interface ManagedCameraSession {
  video: HTMLVideoElement;
  stream: MediaStream;
  track: MediaStreamTrack | null;
  info: CameraCapabilitiesInfo;
  setTorch: (enabled: boolean) => Promise<boolean>;
  refocus: () => Promise<boolean>;
  isAlive: () => boolean;
  stop: () => void;
}

// Mở rộng kiểu WebRTC Image Capture capabilities chưa có đủ trong lib.dom.d.ts
interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  focusMode?: string[];
  exposureMode?: string[];
  whiteBalanceMode?: string[];
  torch?: boolean;
}

interface ExtendedConstraintSet extends MediaTrackConstraintSet {
  focusMode?: string;
  exposureMode?: string;
  whiteBalanceMode?: string;
  torch?: boolean;
}

export function describeCameraError(err: unknown): string {
  if (typeof window !== 'undefined' && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)) {
    return 'Trình duyệt chặn camera vì trang không chạy HTTPS. Hãy mở bằng link https:// (Vercel hoặc ngrok) thay vì http://.';
  }

  if (err instanceof Error) {
    const sig = `${err.name} ${err.message}`;
    if (/NotAllowedError|PermissionDeniedError|Permission/i.test(sig)) {
      return 'Quyền truy cập camera đang bị từ chối. Hãy bấm biểu tượng ổ khoá trên thanh địa chỉ → Cho phép Camera rồi tải lại.';
    }
    if (/NotFoundError|DevicesNotFoundError|Requested device not found/i.test(sig)) {
      return 'Không tìm thấy camera khả dụng trên thiết bị này.';
    }
    if (/NotReadableError|TrackStartError|AbortError|in use|Could not start video/i.test(sig)) {
      return 'Camera đang được ứng dụng khác sử dụng hoặc bị gián đoạn. Hãy đóng ứng dụng camera khác rồi thử lại.';
    }
    if (/OverconstrainedError|ConstraintNotSatisfied/i.test(sig)) {
      return 'Camera thiết bị không hỗ trợ cấu hình quét mặc định. Hãy thử mở lại camera.';
    }
    if (/SecurityError/i.test(sig)) {
      return 'Chính sách bảo mật trình duyệt chặn camera (cần HTTPS và quyền Permissions-Policy camera).';
    }
    if (err.message) return err.message;
  }

  return 'Không mở được camera. Hãy kiểm tra quyền camera trong trình duyệt rồi thử lại.';
}

/**
 * Yêu cầu luồng camera tối ưu cho MindAR trên cả điện thoại và laptop:
 * - Ưu tiên 1280×720 @ 30fps (chữ & sơ đồ sắc nét cho Tracker NCC, đồng thời giữ CropDetector = 256px
 *   tránh nhảy lên 512px gây quá tải GPU WebGL di động như khi mở 1080p/4K).
 * - Tự động hạ tầng (fallback) nếu trình duyệt/driver di động kén constraint.
 */
async function acquireOptimalStream(
  environmentDeviceId?: string | null
): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      'Trình duyệt không hỗ trợ truy cập camera (getUserMedia). Hãy dùng Chrome (Android) hoặc Safari (iOS) trên HTTPS.'
    );
  }

  const tiers: MediaStreamConstraints[] = [];

  if (environmentDeviceId) {
    tiers.push({
      audio: false,
      video: {
        deviceId: { exact: environmentDeviceId },
        width: { ideal: 1280, min: 640 },
        height: { ideal: 720, min: 480 },
        frameRate: { ideal: 30, max: 30 },
      },
    });
  }

  // Tier 1: Tối ưu 720p @ 30fps camera sau (tự động đổi chiều portrait/landscape theo thiết bị)
  tiers.push({
    audio: false,
    video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: 1280, min: 640 },
      height: { ideal: 720, min: 480 },
      frameRate: { ideal: 30, max: 30 },
    },
  });

  // Tier 2: Camera sau không ràng buộc độ phân giải (cho một số iOS WebView / Android cũ)
  tiers.push({
    audio: false,
    video: { facingMode: 'environment' },
  });

  // Tier 3: Bất kỳ camera nào khả dụng (webcam laptop)
  tiers.push({
    audio: false,
    video: true,
  });

  let lastError: unknown = null;
  for (const constraints of tiers) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastError = err;
      // Nếu người dùng từ chối quyền thì dừng ngay, không hỏi lặp lại
      if (err instanceof Error && /NotAllowedError|PermissionDeniedError|SecurityError/i.test(err.name)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Không khởi tạo được luồng video từ camera.');
}

async function applyOptimalTrackSettings(track: MediaStreamTrack): Promise<{
  hasTorch: boolean;
  hasFocusControl: boolean;
}> {
  let hasTorch = false;
  let hasFocusControl = false;

  try {
    const caps = (track.getCapabilities?.() ?? {}) as ExtendedTrackCapabilities;
    hasTorch = Boolean(caps.torch);
    const focusModes = Array.isArray(caps.focusMode) ? caps.focusMode : [];
    hasFocusControl = focusModes.includes('continuous') || focusModes.includes('single-shot');

    const advanced: ExtendedConstraintSet = {};
    if (focusModes.includes('continuous')) advanced.focusMode = 'continuous';
    if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')) {
      advanced.exposureMode = 'continuous';
    }
    if (Array.isArray(caps.whiteBalanceMode) && caps.whiteBalanceMode.includes('continuous')) {
      advanced.whiteBalanceMode = 'continuous';
    }

    if (Object.keys(advanced).length > 0 && typeof track.applyConstraints === 'function') {
      await track.applyConstraints({ advanced: [advanced] } as MediaTrackConstraints);
    }
  } catch {
    // Safari / một số thiết bị không hỗ trợ Image Capture constraints → bỏ qua an toàn
  }

  return { hasTorch, hasFocusControl };
}

function waitForVideoReady(video: HTMLVideoElement, timeoutMs = 8000): Promise<void> {
  return new Promise((resolve, reject) => {
    if (video.readyState >= 1 && video.videoWidth > 0 && video.videoHeight > 0) {
      resolve();
      return;
    }

    let settled = false;
    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeEventListener('loadedmetadata', onReady);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onError);
      if (err) reject(err);
      else resolve();
    };

    const onReady = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        finish();
      }
    };
    const onError = () => finish(new Error('Không đọc được khung hình từ luồng camera.'));
    const timer = setTimeout(
      () => finish(new Error('Camera phản hồi quá chậm. Hãy kiểm tra thiết bị và thử lại.')),
      timeoutMs
    );

    video.addEventListener('loadedmetadata', onReady);
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('error', onError);
  });
}

export async function startManagedCamera(options: {
  container: HTMLElement;
  environmentDeviceId?: string | null;
  onInterrupted?: (reason: string) => void;
}): Promise<ManagedCameraSession> {
  const { container, environmentDeviceId, onInterrupted } = options;

  const video = document.createElement('video');
  video.setAttribute('autoplay', '');
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.style.position = 'absolute';
  video.style.top = '0px';
  video.style.left = '0px';
  video.style.zIndex = '-2';
  container.appendChild(video);

  let stream: MediaStream;
  try {
    stream = await acquireOptimalStream(environmentDeviceId);
  } catch (err) {
    video.remove();
    throw err;
  }

  const track = stream.getVideoTracks()[0] ?? null;
  video.srcObject = stream;

  try {
    await waitForVideoReady(video);
    try {
      await video.play();
    } catch {
      // Một số trình duyệt tự phát ngay khi gắn srcObject + autoplay
    }
  } catch (err) {
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    video.remove();
    throw err;
  }

  video.setAttribute('width', String(video.videoWidth));
  video.setAttribute('height', String(video.videoHeight));

  const { hasTorch, hasFocusControl } = track
    ? await applyOptimalTrackSettings(track)
    : { hasTorch: false, hasFocusControl: false };

  const settings = track?.getSettings?.() ?? {};
  const info: CameraCapabilitiesInfo = {
    width: video.videoWidth || settings.width || 0,
    height: video.videoHeight || settings.height || 0,
    frameRate: Math.round(settings.frameRate ?? 30),
    facingMode: settings.facingMode ?? 'environment',
    hasTorch,
    hasFocusControl,
  };

  let stopped = false;
  const handleTrackEnded = () => {
    if (!stopped) {
      onInterrupted?.('Camera bị gián đoạn (do chuyển ứng dụng hoặc cuộc gọi). Bấm để kết nối lại.');
    }
  };
  track?.addEventListener('ended', handleTrackEnded);

  const setTorch = async (enabled: boolean): Promise<boolean> => {
    if (!track || !hasTorch || track.readyState !== 'live') return false;
    try {
      await track.applyConstraints({
        advanced: [{ torch: enabled } as ExtendedConstraintSet],
      } as MediaTrackConstraints);
      return true;
    } catch {
      return false;
    }
  };

  const refocus = async (): Promise<boolean> => {
    if (!track || track.readyState !== 'live' || typeof track.applyConstraints !== 'function') {
      return false;
    }
    try {
      const caps = (track.getCapabilities?.() ?? {}) as ExtendedTrackCapabilities;
      const modes = Array.isArray(caps.focusMode) ? caps.focusMode : [];
      if (modes.includes('single-shot')) {
        await track.applyConstraints({
          advanced: [{ focusMode: 'single-shot' } as ExtendedConstraintSet],
        } as MediaTrackConstraints);
        if (modes.includes('continuous')) {
          setTimeout(() => {
            if (!stopped && track.readyState === 'live') {
              void track
                .applyConstraints({
                  advanced: [{ focusMode: 'continuous' } as ExtendedConstraintSet],
                } as MediaTrackConstraints)
                .catch(() => undefined);
            }
          }, 450);
        }
        return true;
      }
      if (modes.includes('continuous')) {
        await track.applyConstraints({
          advanced: [{ focusMode: 'continuous' } as ExtendedConstraintSet],
        } as MediaTrackConstraints);
        return true;
      }
    } catch {
      /* Thiết bị không hỗ trợ ép lấy nét thủ công */
    }
    return false;
  };

  const isAlive = () => !stopped && Boolean(track && track.readyState === 'live');

  const stop = () => {
    if (stopped) return;
    stopped = true;
    track?.removeEventListener('ended', handleTrackEnded);
    stream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        /* ignore */
      }
    });
    video.srcObject = null;
    video.remove();
  };

  return { video, stream, track, info, setTorch, refocus, isAlive, stop };
}
