import { MediaAsset, MediaKind } from '../types/editor';
import { getMediaBlob, saveMediaBlob } from '../storage/db';
import { createId } from '../utils/time';

// Runtime registry of Object URLs and decoded HTML elements
const objectUrlCache = new Map<string, string>();
const imageElementCache = new Map<string, HTMLImageElement>();
const videoElementCache = new Map<string, HTMLVideoElement>();
const audioElementCache = new Map<string, HTMLAudioElement>();

export function detectMediaKind(file: File): MediaKind | null {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (mime.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv', 'm4v'].includes(ext)) return 'video';
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac'].includes(ext)) return 'audio';
  if (ext === 'svg' || mime === 'image/svg+xml') return 'svg';
  if (ext === 'gif' || mime === 'image/gif') return 'gif';
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'bmp'].includes(ext)) return 'image';
  return null;
}

export function registerObjectUrl(assetId: string, blob: Blob): string {
  const existing = objectUrlCache.get(assetId);
  if (existing) URL.revokeObjectURL(existing);
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(assetId, url);
  return url;
}

export async function resolveAssetUrl(asset: MediaAsset): Promise<string | null> {
  if (asset.sourceUrl) return asset.sourceUrl;
  const cached = objectUrlCache.get(asset.id);
  if (cached) return cached;
  if (!asset.hasBlob) return null;
  const blob = await getMediaBlob(asset.id);
  if (!blob) return null;
  return registerObjectUrl(asset.id, blob);
}

export function getCachedImage(asset: MediaAsset): HTMLImageElement | null {
  const existing = imageElementCache.get(asset.id);
  if (existing && existing.complete && existing.naturalWidth > 0) return existing;
  if (existing) return null;

  const url = asset.sourceUrl ?? objectUrlCache.get(asset.id);
  if (!url) {
    if (asset.hasBlob) {
      resolveAssetUrl(asset).then((resolved) => {
        if (resolved && !imageElementCache.has(asset.id)) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = resolved;
          imageElementCache.set(asset.id, img);
        }
      });
    }
    return null;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  imageElementCache.set(asset.id, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getCachedVideo(asset: MediaAsset): HTMLVideoElement | null {
  const existing = videoElementCache.get(asset.id);
  if (existing) return existing;

  const url = asset.sourceUrl ?? objectUrlCache.get(asset.id);
  if (!url) {
    if (asset.hasBlob) {
      resolveAssetUrl(asset).then((resolved) => {
        if (resolved && !videoElementCache.has(asset.id)) {
          const vid = document.createElement('video');
          vid.crossOrigin = 'anonymous';
          vid.playsInline = true;
          vid.preload = 'auto';
          vid.src = resolved;
          videoElementCache.set(asset.id, vid);
        }
      });
    }
    return null;
  }

  const vid = document.createElement('video');
  vid.crossOrigin = 'anonymous';
  vid.playsInline = true;
  vid.preload = 'auto';
  vid.src = url;
  videoElementCache.set(asset.id, vid);
  return vid;
}

export function getCachedAudio(asset: MediaAsset): HTMLAudioElement | null {
  const existing = audioElementCache.get(asset.id);
  if (existing) return existing;

  const url = asset.sourceUrl ?? objectUrlCache.get(asset.id);
  if (!url) {
    if (asset.hasBlob) {
      resolveAssetUrl(asset).then((resolved) => {
        if (resolved && !audioElementCache.has(asset.id)) {
          const audio = new Audio(resolved);
          audio.preload = 'auto';
          audioElementCache.set(asset.id, audio);
        }
      });
    }
    return null;
  }

  const audio = new Audio(url);
  audio.preload = 'auto';
  audioElementCache.set(asset.id, audio);
  return audio;
}

export function releaseAssetResources(assetId: string): void {
  const url = objectUrlCache.get(assetId);
  if (url) {
    URL.revokeObjectURL(url);
    objectUrlCache.delete(assetId);
  }
  imageElementCache.delete(assetId);
  const vid = videoElementCache.get(assetId);
  if (vid) {
    vid.pause();
    vid.removeAttribute('src');
    vid.load();
    videoElementCache.delete(assetId);
  }
  const aud = audioElementCache.get(assetId);
  if (aud) {
    aud.pause();
    aud.removeAttribute('src');
    audioElementCache.delete(assetId);
  }
}

async function generateImageThumbnail(url: string): Promise<{ width: number; height: number; thumbnailUrl: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const targetW = 240;
      const scale = Math.min(1, targetW / Math.max(1, img.naturalWidth));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, w, h);
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        thumbnailUrl: canvas.toDataURL('image/jpeg', 0.72),
      });
    };
    img.onerror = () => resolve({ width: 1920, height: 1080, thumbnailUrl: '' });
    img.src = url;
  });
}

async function extractVideoMetadata(url: string): Promise<{ duration: number; width: number; height: number; thumbnailUrl: string }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    const fallbackTimer = setTimeout(() => {
      resolve({ duration: 5, width: 1920, height: 1080, thumbnailUrl: '' });
    }, 6000);

    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5;
      const w = video.videoWidth || 1920;
      const h = video.videoHeight || 1080;
      video.currentTime = Math.min(0.5, dur * 0.25);

      video.onseeked = () => {
        clearTimeout(fallbackTimer);
        const tw = 240;
        const th = Math.max(1, Math.round((h / w) * tw));
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(video, 0, 0, tw, th);
        resolve({
          duration: dur,
          width: w,
          height: h,
          thumbnailUrl: canvas.toDataURL('image/jpeg', 0.72),
        });
      };
    };

    video.onerror = () => {
      clearTimeout(fallbackTimer);
      resolve({ duration: 5, width: 1920, height: 1080, thumbnailUrl: '' });
    };
  });
}

async function extractAudioMetadataAndPeaks(blob: Blob, url: string): Promise<{ duration: number; peaks: number[] }> {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      const channel = audioBuffer.getChannelData(0);
      const bucketCount = 120;
      const blockSize = Math.max(1, Math.floor(channel.length / bucketCount));
      const peaks: number[] = [];
      for (let i = 0; i < bucketCount; i++) {
        let sum = 0;
        const start = i * blockSize;
        const end = Math.min(channel.length, start + blockSize);
        for (let j = start; j < end; j++) {
          const v = Math.abs(channel[j]);
          if (v > sum) sum = v;
        }
        peaks.push(Number(sum.toFixed(3)));
      }
      await ctx.close();
      return { duration: Math.max(0.2, audioBuffer.duration), peaks };
    }
  } catch {
    // Fallback to HTMLAudioElement metadata
  }

  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 10;
      const peaks = Array.from({ length: 80 }, (_, i) => Number((0.2 + Math.abs(Math.sin(i * 0.45)) * 0.65).toFixed(2)));
      resolve({ duration: dur, peaks });
    };
    audio.onerror = () => resolve({ duration: 10, peaks: Array(80).fill(0.3) });
  });
}

export async function processImportedFile(file: File, folder = 'Footage'): Promise<MediaAsset | null> {
  const kind = detectMediaKind(file);
  if (!kind) return null;

  const id = createId('asset');
  await saveMediaBlob(id, file);
  const url = registerObjectUrl(id, file);

  let duration = 5;
  let width = 1920;
  let height = 1080;
  let thumbnailUrl = '';
  let waveformPeaks: number[] | undefined;

  if (kind === 'image' || kind === 'svg' || kind === 'gif') {
    const meta = await generateImageThumbnail(url);
    width = meta.width;
    height = meta.height;
    thumbnailUrl = meta.thumbnailUrl || url;
    duration = 5;
  } else if (kind === 'video') {
    const meta = await extractVideoMetadata(url);
    duration = meta.duration;
    width = meta.width;
    height = meta.height;
    thumbnailUrl = meta.thumbnailUrl;
    const audioMeta = await extractAudioMetadataAndPeaks(file, url).catch(() => null);
    if (audioMeta) waveformPeaks = audioMeta.peaks;
  } else if (kind === 'audio') {
    const meta = await extractAudioMetadataAndPeaks(file, url);
    duration = meta.duration;
    waveformPeaks = meta.peaks;
    width = 0;
    height = 0;
    folder = folder === 'Footage' ? 'Audio' : folder;
  }

  return {
    id,
    name: file.name,
    kind,
    mimeType: file.type || `${kind}/unknown`,
    size: file.size,
    duration,
    width,
    height,
    folder,
    thumbnailUrl,
    waveformPeaks,
    hasBlob: true,
    missing: false,
    addedAt: Date.now(),
  };
}

export async function rehydrateMediaAssets(assets: MediaAsset[]): Promise<MediaAsset[]> {
  const updated: MediaAsset[] = [];
  for (const asset of assets) {
    if (asset.sourceUrl) {
      updated.push({ ...asset, missing: false });
      continue;
    }
    if (!asset.hasBlob) {
      updated.push({ ...asset, missing: true });
      continue;
    }
    const blob = await getMediaBlob(asset.id);
    if (!blob) {
      updated.push({ ...asset, missing: true });
      continue;
    }
    registerObjectUrl(asset.id, blob);
    updated.push({ ...asset, missing: false });
  }
  return updated;
}
