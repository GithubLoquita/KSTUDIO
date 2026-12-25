import { ProjectData } from '../types/editor';
import { renderFrameToCanvas } from './renderEngine';
import { getCachedVideo, getCachedAudio } from './mediaProcessor';
import { clamp } from '../utils/time';

export interface ExportConfig {
  filename: string;
  format: 'webm' | 'mp4' | 'png-frame';
  width: number;
  height: number;
  fps: number;
  videoBitrateMbps: number;
  includeAudio: boolean;
}

export interface ExportProgress {
  percent: number;
  currentTime: number;
  totalDuration: number;
  status: string;
}

export function getSupportedMimeType(preferred: 'webm' | 'mp4'): { mimeType: string; actualExt: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', actualExt: 'webm' };
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=h264',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
  ];

  const list = preferred === 'mp4' ? [...mp4Candidates, ...webmCandidates] : [...webmCandidates, ...mp4Candidates];
  for (const mime of list) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, actualExt: mime.includes('mp4') ? 'mp4' : 'webm' };
    }
  }
  return { mimeType: '', actualExt: 'webm' };
}

export async function exportProjectVideo(
  project: ProjectData,
  config: ExportConfig,
  onProgress: (p: ExportProgress) => void,
  signal: AbortSignal
): Promise<{ blob: Blob; filename: string; format: string }> {
  const maxClipEnd = project.clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
  const totalDuration = Math.max(1, maxClipEnd > 0 ? maxClipEnd : project.duration);

  const offscreen = document.createElement('canvas');
  offscreen.width = config.width;
  offscreen.height = config.height;
  const ctx = offscreen.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize 2D rendering canvas for export.');

  // Single PNG snapshot option
  if (config.format === 'png-frame') {
    renderFrameToCanvas(ctx, project, 0, { isPlaying: false });
    const blob = await new Promise<Blob>((resolve, reject) => {
      offscreen.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG snapshot.'))), 'image/png');
    });
    const filename = `${config.filename.replace(/\.[^.]+$/, '')}.png`;
    onProgress({ percent: 100, currentTime: 0, totalDuration, status: 'Snapshot ready' });
    return { blob, filename, format: 'PNG' };
  }

  const { mimeType, actualExt } = getSupportedMimeType(config.format);
  if (!mimeType) {
    throw new Error('This browser does not support MediaRecorder video encoding. Try Chrome, Edge, or Firefox.');
  }

  const canvasStream = offscreen.captureStream(config.fps);

  // Mix any active video/audio element streams when available
  const audioTracks: MediaStreamTrack[] = [];
  if (config.includeAudio) {
    try {
      const hasAudioClip = project.clips.some((c) => c.kind === 'audio' || c.kind === 'video');
      if (hasAudioClip) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const actx = new AudioCtx();
          const dest = actx.createMediaStreamDestination();
          for (const clip of project.clips) {
            if (!clip.assetId || clip.audio.muted) continue;
            const asset = project.media.find((m) => m.id === clip.assetId);
            if (!asset) continue;
            if (asset.kind === 'audio') {
              const a = getCachedAudio(asset);
              if (a) {
                try {
                  a.currentTime = clip.sourceStart;
                  const src = actx.createMediaElementSource(a);
                  const gain = actx.createGain();
                  gain.gain.value = clamp(clip.audio.volume, 0, 2);
                  src.connect(gain);
                  gain.connect(dest);
                } catch {
                  // Media element already routed to another context
                }
              }
            } else if (asset.kind === 'video') {
              const v = getCachedVideo(asset);
              if (v) {
                try {
                  const src = actx.createMediaElementSource(v);
                  const gain = actx.createGain();
                  gain.gain.value = clamp(clip.audio.volume, 0, 2);
                  src.connect(gain);
                  gain.connect(dest);
                } catch {
                  // Media element already routed
                }
              }
            }
          }
          audioTracks.push(...dest.stream.getAudioTracks());
        }
      }
    } catch {
      // Proceed silently with video-only export if audio graph cannot attach
    }
  }

  const combinedStream = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: Math.max(500_000, config.videoBitrateMbps * 1_000_000),
  });

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = (ev) => {
      reject(new Error(`Encoding error: ${String(ev)}`));
    };
  });

  onProgress({ percent: 1, currentTime: 0, totalDuration, status: 'Initializing encoder…' });
  recorder.start(200);

  const frameStep = 1000 / config.fps;
  const startWall = performance.now();

  await new Promise<void>((resolve, reject) => {
    const abortHandler = () => {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
      reject(new Error('Export cancelled.'));
    };
    signal.addEventListener('abort', abortHandler, { once: true });

    const tick = () => {
      if (signal.aborted) return;
      const elapsedSec = (performance.now() - startWall) / 1000;
      const currentTime = Math.min(totalDuration, elapsedSec);

      renderFrameToCanvas(ctx, project, currentTime, { isPlaying: true });

      const percent = Math.min(99, Math.round((currentTime / totalDuration) * 100));
      onProgress({
        percent,
        currentTime,
        totalDuration,
        status: `Rendering ${currentTime.toFixed(1)}s / ${totalDuration.toFixed(1)}s`,
      });

      if (currentTime >= totalDuration) {
        signal.removeEventListener('abort', abortHandler);
        resolve();
      } else {
        setTimeout(tick, Math.max(8, frameStep * 0.85));
      }
    };
    tick();
  });

  recorder.stop();
  const blob = await stopPromise;
  const safeBase = config.filename.trim().replace(/\.[^.]+$/, '') || 'kronium-export';
  const filename = `${safeBase}.${actualExt}`;

  onProgress({ percent: 100, currentTime: totalDuration, totalDuration, status: 'Complete' });
  return { blob, filename, format: actualExt.toUpperCase() };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
