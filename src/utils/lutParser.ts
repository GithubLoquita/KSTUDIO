import { CustomLut } from '../types/editor';
import { clamp } from './time';

/**
 * Parses a standard Adobe .cube 1D or 3D LUT file and extracts smooth per-channel
 * diagonal transfer curves so it renders fast on HTML5 Canvas across all devices.
 */
export function parseCubeLut(raw: string, fallbackName = 'Custom LUT'): CustomLut | null {
  const lines = raw.split(/\r?\n/);
  let title = fallbackName.replace(/\.cube$/i, '');
  let size3d = 0;
  let size1d = 0;
  const entries: [number, number, number][] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.toUpperCase().startsWith('TITLE')) {
      const m = line.match(/TITLE\s+"?([^"]+)"?/i);
      if (m && m[1]) title = m[1].trim();
      continue;
    }
    if (line.toUpperCase().startsWith('LUT_3D_SIZE')) {
      size3d = parseInt(line.split(/\s+/)[1] || '0', 10);
      continue;
    }
    if (line.toUpperCase().startsWith('LUT_1D_SIZE')) {
      size1d = parseInt(line.split(/\s+/)[1] || '0', 10);
      continue;
    }
    if (
      line.toUpperCase().startsWith('DOMAIN_') ||
      line.toUpperCase().startsWith('LUT_')
    ) {
      continue;
    }
    const parts = line.split(/\s+/).map(Number);
    if (parts.length >= 3 && parts.every((n) => Number.isFinite(n))) {
      entries.push([clamp(parts[0], 0, 1), clamp(parts[1], 0, 1), clamp(parts[2], 0, 1)]);
    }
  }

  if (entries.length < 2) return null;

  const sampleCount = 17;
  const rCurve: number[] = [];
  const gCurve: number[] = [];
  const bCurve: number[] = [];

  if (size3d >= 2 && entries.length >= size3d * size3d * size3d) {
    // Sample diagonal (neutral ramp R=G=B) from the 3D LUT cube
    const n = size3d;
    for (let i = 0; i < sampleCount; i++) {
      const t = (i / (sampleCount - 1)) * (n - 1);
      const lo = Math.floor(t);
      const hi = Math.min(n - 1, lo + 1);
      const frac = t - lo;
      const idxLo = lo + lo * n + lo * n * n;
      const idxHi = hi + hi * n + hi * n * n;
      const a = entries[idxLo] ?? [0, 0, 0];
      const b = entries[idxHi] ?? a;
      rCurve.push(Number((a[0] + (b[0] - a[0]) * frac).toFixed(4)));
      gCurve.push(Number((a[1] + (b[1] - a[1]) * frac).toFixed(4)));
      bCurve.push(Number((a[2] + (b[2] - a[2]) * frac).toFixed(4)));
    }
  } else {
    // Treat as 1D LUT or linear list
    const len = size1d > 1 ? Math.min(size1d, entries.length) : entries.length;
    for (let i = 0; i < sampleCount; i++) {
      const pos = (i / (sampleCount - 1)) * (len - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(len - 1, lo + 1);
      const frac = pos - lo;
      const a = entries[lo] ?? [0, 0, 0];
      const b = entries[hi] ?? a;
      rCurve.push(Number((a[0] + (b[0] - a[0]) * frac).toFixed(4)));
      gCurve.push(Number((a[1] + (b[1] - a[1]) * frac).toFixed(4)));
      bCurve.push(Number((a[2] + (b[2] - a[2]) * frac).toFixed(4)));
    }
  }

  return {
    name: title,
    size: size3d || size1d || entries.length,
    rCurve,
    gCurve,
    bCurve,
  };
}
