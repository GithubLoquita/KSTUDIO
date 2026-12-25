import {
  ColorGrade,
  CurvePoint,
  EasingType,
  EffectInstance,
  Keyframe,
  MaskShape,
  MediaAsset,
  ProjectData,
  TimelineClip,
} from '../types/editor';
import { getCachedImage, getCachedVideo } from './mediaProcessor';
import { clamp } from '../utils/time';

export const LUT_PRESETS: Record<string, { name: string; filter: string; tint?: string }> = {
  None: { name: 'None', filter: '' },
  'Cinema Cold': { name: 'Cinema Cold', filter: 'contrast(1.08) saturate(0.86) brightness(0.97)', tint: 'rgba(65,110,180,0.08)' },
  'Golden Film': { name: 'Golden Film', filter: 'contrast(1.06) saturate(1.12) sepia(0.14)', tint: 'rgba(235,165,70,0.09)' },
  'Moody Slate': { name: 'Moody Slate', filter: 'contrast(1.14) saturate(0.72) brightness(0.93)', tint: 'rgba(38,48,68,0.12)' },
  'Kodak 2383': { name: 'Kodak 2383', filter: 'contrast(1.18) saturate(1.08) sepia(0.08)', tint: 'rgba(210,165,105,0.07)' },
  'Teal & Amber': { name: 'Teal & Amber', filter: 'contrast(1.12) saturate(1.18)', tint: 'rgba(20,120,130,0.09)' },
  'Bleach Bypass': { name: 'Bleach Bypass', filter: 'contrast(1.32) saturate(0.55) brightness(0.96)' },
  'Noir Mono': { name: 'Noir Mono', filter: 'grayscale(1) contrast(1.28) brightness(0.96)' },
  'Faded Vintage': { name: 'Faded Vintage', filter: 'contrast(0.9) saturate(0.78) brightness(1.04) sepia(0.18)' },
};

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hh = (((h % 360) + 360) % 360) / 360;
  const ss = clamp(s, 0, 1);
  const ll = clamp(l, 0, 1);
  if (ss === 0) return [ll * 255, ll * 255, ll * 255];
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
  const p = 2 * ll - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [hue2rgb(hh + 1 / 3) * 255, hue2rgb(hh) * 255, hue2rgb(hh - 1 / 3) * 255];
}

function isCurveIdentity(pts: CurvePoint[] | undefined): boolean {
  if (!pts || pts.length < 2) return true;
  return pts.every((p) => Math.abs(p.x - p.y) < 0.008);
}

function buildCurveLut256(pts: CurvePoint[] | undefined): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256);
  if (!pts || pts.length < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }
  const sorted = [...pts].sort((a, b) => a.x - b.x);
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    let y = x;
    if (x <= sorted[0].x) {
      y = sorted[0].y;
    } else if (x >= sorted[sorted.length - 1].x) {
      y = sorted[sorted.length - 1].y;
    } else {
      for (let j = 0; j < sorted.length - 1; j++) {
        const p0 = sorted[j];
        const p1 = sorted[j + 1];
        if (x >= p0.x && x <= p1.x) {
          const span = Math.max(0.0001, p1.x - p0.x);
          // Smoothstep interpolation for natural film curve response
          const t = (x - p0.x) / span;
          const st = t * t * (3 - 2 * t);
          y = p0.y + (p1.y - p0.y) * st;
          break;
        }
      }
    }
    lut[i] = Math.round(clamp(y, 0, 1) * 255);
  }
  return lut;
}

function sampleArrayCurve256(arr: number[]): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256);
  const n = arr.length;
  for (let i = 0; i < 256; i++) {
    const pos = (i / 255) * (n - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(n - 1, lo + 1);
    const frac = pos - lo;
    const val = arr[lo] + (arr[hi] - arr[lo]) * frac;
    lut[i] = Math.round(clamp(val, 0, 1) * 255);
  }
  return lut;
}

function applyAdvancedColorGradingPixels(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: ColorGrade
): void {
  if (!color.enabled) return;

  const hasCurves =
    color.curves &&
    (!isCurveIdentity(color.curves.master) ||
      !isCurveIdentity(color.curves.r) ||
      !isCurveIdentity(color.curves.g) ||
      !isCurveIdentity(color.curves.b));
  const hasSplitTone =
    color.splitTone && (color.splitTone.shadowSat > 0 || color.splitTone.highlightSat > 0);
  const hasCustomLut = Boolean(color.customLut);
  const fade = clamp(color.matteFade ?? 0, 0, 100);
  const lutMix = clamp((color.lutIntensity ?? 100) / 100, 0, 1);

  if (!hasCurves && !hasSplitTone && !hasCustomLut && fade <= 0) return;

  const mLut = buildCurveLut256(color.curves?.master);
  const rLut = buildCurveLut256(color.curves?.r);
  const gLut = buildCurveLut256(color.curves?.g);
  const bLut = buildCurveLut256(color.curves?.b);

  const cRLut = color.customLut ? sampleArrayCurve256(color.customLut.rCurve) : null;
  const cGLut = color.customLut ? sampleArrayCurve256(color.customLut.gCurve) : null;
  const cBLut = color.customLut ? sampleArrayCurve256(color.customLut.bCurve) : null;

  const shRgb = color.splitTone
    ? hslToRgb(color.splitTone.shadowHue, color.splitTone.shadowSat / 100, 0.5)
    : [128, 128, 128];
  const hiRgb = color.splitTone
    ? hslToRgb(color.splitTone.highlightHue, color.splitTone.highlightSat / 100, 0.5)
    : [128, 128, 128];
  const shAmt = (color.splitTone?.shadowSat ?? 0) / 260;
  const hiAmt = (color.splitTone?.highlightSat ?? 0) / 260;
  const balanceShift = (color.splitTone?.balance ?? 0) / 200;
  const fadeFloor = fade * 0.55; // matte shadow lift

  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];

      if (hasCurves) {
        r = rLut[mLut[r]];
        g = gLut[mLut[g]];
        b = bLut[mLut[b]];
      }

      if (hasCustomLut && cRLut && cGLut && cBLut) {
        r = r + (cRLut[r] - r) * lutMix;
        g = g + (cGLut[g] - g) * lutMix;
        b = b + (cBLut[b] - b) * lutMix;
      }

      if (hasSplitTone) {
        const lum = clamp((0.299 * r + 0.587 * g + 0.114 * b) / 255 + balanceShift, 0, 1);
        const sWeight = (1 - lum) * (1 - lum) * shAmt;
        const hWeight = lum * lum * hiAmt;
        r += (shRgb[0] - 128) * sWeight + (hiRgb[0] - 128) * hWeight;
        g += (shRgb[1] - 128) * sWeight + (hiRgb[1] - 128) * hWeight;
        b += (shRgb[2] - 128) * sWeight + (hiRgb[2] - 128) * hWeight;
      }

      if (fade > 0) {
        r = fadeFloor + (r / 255) * (255 - fadeFloor);
        g = fadeFloor + (g / 255) * (255 - fadeFloor);
        b = fadeFloor + (b / 255) * (255 - fadeFloor);
      }

      d[i] = clamp(r, 0, 255);
      d[i + 1] = clamp(g, 0, 255);
      d[i + 2] = clamp(b, 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Ignore tainted canvas
  }
}

function applyMaskClip(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shape: MaskShape,
  scale: number,
  invert: boolean
) {
  if (!shape || shape === 'none') return;
  const cx = w / 2;
  const cy = h / 2;
  const s = clamp(scale, 0.2, 1.5);

  ctx.beginPath();
  if (invert) {
    ctx.rect(0, 0, w, h);
  }

  if (shape === 'circle') {
    const rad = Math.min(w, h) * 0.48 * s;
    ctx.arc(cx, cy, rad, 0, Math.PI * 2, invert);
  } else if (shape === 'rounded') {
    const mw = w * 0.86 * s;
    const mh = h * 0.82 * s;
    const x = cx - mw / 2;
    const y = cy - mh / 2;
    const r = Math.min(mw, mh) * 0.14;
    if (invert) {
      ctx.roundRect(x, y, mw, mh, r);
      ctx.clip('evenodd');
      return;
    }
    drawRoundedRect(ctx, x, y, mw, mh, r);
  } else if (shape === 'cinema-bar') {
    const mh = Math.min(h, w / 2.39) * clamp(s + 0.12, 0.4, 1.2);
    if (invert) {
      ctx.rect(0, cy - mh / 2, w, mh);
      ctx.clip('evenodd');
      return;
    }
    ctx.rect(0, cy - mh / 2, w, mh);
  } else if (shape === 'split-vertical') {
    const mw = w * 0.5 * s;
    if (invert) {
      ctx.rect(cx - mw / 2, 0, mw, h);
      ctx.clip('evenodd');
      return;
    }
    ctx.rect(cx - mw / 2, 0, mw, h);
  } else if (shape === 'diamond') {
    const hw = w * 0.4 * s;
    const hh = h * 0.48 * s;
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    if (invert) {
      ctx.clip('evenodd');
      return;
    }
  }

  ctx.clip(invert ? 'evenodd' : 'nonzero');
}

export function sampleHistogramFromCanvas(
  canvas: HTMLCanvasElement
): { r: number[]; g: number[]; b: number[]; luma: number[] } | null {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width === 0 || canvas.height === 0) return null;
  const r = new Array<number>(64).fill(0);
  const g = new Array<number>(64).fill(0);
  const b = new Array<number>(64).fill(0);
  const luma = new Array<number>(64).fill(0);
  try {
    const step = Math.max(1, Math.floor((canvas.width * canvas.height) / 14000));
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 0; i < data.length; i += 4 * step) {
      const rv = data[i];
      const gv = data[i + 1];
      const bv = data[i + 2];
      const lv = Math.min(255, Math.round(0.299 * rv + 0.587 * gv + 0.114 * bv));
      r[rv >> 2]++;
      g[gv >> 2]++;
      b[bv >> 2]++;
      luma[lv >> 2]++;
    }
    const maxVal = Math.max(1, ...r, ...g, ...b, ...luma);
    return {
      r: r.map((v) => v / maxVal),
      g: g.map((v) => v / maxVal),
      b: b.map((v) => v / maxVal),
      luma: luma.map((v) => v / maxVal),
    };
  } catch {
    return null;
  }
}

function applyEasing(t: number, easing: EasingType): number {
  const x = clamp(t, 0, 1);
  switch (easing) {
    case 'ease-in':
      return x * x;
    case 'ease-out':
      return 1 - (1 - x) * (1 - x);
    case 'ease-in-out':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'bezier':
      return x * x * (3 - 2 * x);
    default:
      return x;
  }
}

export function evaluateKeyframe(
  keyframes: Keyframe[] | undefined,
  localTime: number,
  fallback: number
): number {
  if (!keyframes || keyframes.length === 0) return fallback;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (localTime <= sorted[0].time) return sorted[0].value;
  if (localTime >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value;

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (localTime >= k0.time && localTime <= k1.time) {
      const span = Math.max(0.0001, k1.time - k0.time);
      const ratio = applyEasing((localTime - k0.time) / span, k1.easing);
      return k0.value + (k1.value - k0.value) * ratio;
    }
  }
  return fallback;
}

function buildFilterString(color: ColorGrade, effects: EffectInstance[]): string {
  const parts: string[] = [];

  if (color.enabled) {
    const clarityBoost = (color.clarity ?? 0) / 260;
    const brightness = clamp(1 + color.exposure / 100 + color.whites / 260 + color.shadows / 320, 0.2, 2.2);
    const contrast = clamp(1 + color.contrast / 100 + (color.highlights - color.blacks) / 360 + clarityBoost, 0.2, 2.5);
    const saturate = clamp(1 + (color.saturation + color.vibrance * 0.6) / 100, 0, 3);
    const sepia = color.temperature > 0 ? clamp(color.temperature / 200, 0, 0.5) : 0;
    const hueRotate = color.tint * 0.45 + (color.temperature < 0 ? color.temperature * 0.2 : 0);

    parts.push(`brightness(${brightness.toFixed(3)})`);
    parts.push(`contrast(${contrast.toFixed(3)})`);
    parts.push(`saturate(${saturate.toFixed(3)})`);
    if (sepia > 0.005) parts.push(`sepia(${sepia.toFixed(3)})`);
    if (Math.abs(hueRotate) > 0.5) parts.push(`hue-rotate(${hueRotate.toFixed(1)}deg)`);

    const lut = LUT_PRESETS[color.lutPreset];
    if (lut && lut.filter) parts.push(lut.filter);
  }

  for (const fx of effects) {
    if (!fx.enabled) continue;
    const amt = clamp(fx.amount, 0, 100);
    if (fx.type === 'gaussian-blur') parts.push(`blur(${(amt * 0.22).toFixed(2)}px)`);
    if (fx.type === 'directional-blur') parts.push(`blur(${(amt * 0.14).toFixed(2)}px)`);
    if (fx.type === 'sharpen') parts.push(`contrast(${(1 + amt / 180).toFixed(2)})`);
    if (fx.type === 'glow') parts.push(`brightness(${(1 + amt / 160).toFixed(2)}) saturate(${(1 + amt / 200).toFixed(2)})`);
  }

  return parts.join(' ') || 'none';
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 0, g: 255, b: 0 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function applyPixelEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  effects: EffectInstance[],
  time: number
) {
  for (const fx of effects) {
    if (!fx.enabled || fx.amount <= 0) continue;
    const intensity = fx.amount / 100;

    if (fx.type === 'vignette') {
      const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${clamp(intensity * 0.85, 0, 0.92)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    if (fx.type === 'film-grain' || fx.type === 'noise') {
      const count = Math.min(2800, Math.round(intensity * 1800));
      const seed = Math.floor(time * 24);
      ctx.save();
      ctx.fillStyle = fx.type === 'film-grain' ? 'rgba(255,250,240,0.09)' : 'rgba(255,255,255,0.14)';
      for (let i = 0; i < count; i++) {
        const px = Math.abs(Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1;
        const py = Math.abs(Math.sin((i + 1) * 39.3468 + seed * 11.135) * 24634.6345) % 1;
        const sz = fx.type === 'noise' ? 2.2 : 1.5;
        ctx.fillRect(px * w, py * h, sz, sz);
      }
      ctx.restore();
    }

    if (fx.type === 'pixelate' || fx.type === 'mosaic') {
      const factor = Math.max(2, Math.round(intensity * 26));
      const sw = Math.max(8, Math.round(w / factor));
      const sh = Math.max(8, Math.round(h / factor));
      const tmp = document.createElement('canvas');
      tmp.width = sw;
      tmp.height = sh;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, sw, sh);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmp, 0, 0, sw, sh, 0, 0, w, h);
        ctx.restore();
      }
    }

    if (fx.type === 'chroma-key') {
      const target = hexToRgb(fx.color || '#00FF00');
      const tol = (fx.tolerance ?? 42) * 2.4;
      try {
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const dr = d[i] - target.r;
          const dg = d[i + 1] - target.g;
          const db = d[i + 2] - target.b;
          const dist = Math.sqrt(dr * dr + dg * dg + db * db);
          if (dist < tol) {
            d[i + 3] = 0;
          } else if (dist < tol + 24) {
            d[i + 3] = Math.round(((dist - tol) / 24) * d[i + 3]);
          }
        }
        ctx.putImageData(imgData, 0, 0);
      } catch {
        // Ignore tainted canvas errors
      }
    }

    if (fx.type === 'chromatic-shift') {
      ctx.save();
      ctx.globalAlpha = clamp(intensity * 0.28, 0.05, 0.3);
      ctx.globalCompositeOperation = 'screen';
      const offset = intensity * 12;
      ctx.drawImage(ctx.canvas, -offset, 0, w, h);
      ctx.drawImage(ctx.canvas, offset, 0, w, h);
      ctx.restore();
    }
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function renderClipTransition(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  localTime: number,
  w: number,
  h: number
): { alpha: number; offsetX: number; offsetY: number; scale: number; rotation: number; overlayColor?: string; overlayAlpha?: number; wipeRatio?: number } {
  let alpha = 1;
  let offsetX = 0;
  let offsetY = 0;
  let scale = 1;
  let rotation = 0;
  let overlayColor: string | undefined;
  let overlayAlpha = 0;
  let wipeRatio: number | undefined;

  // Transition IN
  if (clip.transitionIn.type !== 'none' && clip.transitionIn.duration > 0 && localTime < clip.transitionIn.duration) {
    const p = clamp(localTime / clip.transitionIn.duration, 0, 1);
    const e = applyEasing(p, 'ease-out');
    switch (clip.transitionIn.type) {
      case 'cross-dissolve':
      case 'fade-in':
        alpha *= e;
        break;
      case 'dip-black':
        overlayColor = '#000000';
        overlayAlpha = Math.max(overlayAlpha, 1 - e);
        break;
      case 'dip-white':
        overlayColor = '#FFFFFF';
        overlayAlpha = Math.max(overlayAlpha, 1 - e);
        break;
      case 'slide-left':
      case 'push-left':
        offsetX += (1 - e) * w;
        break;
      case 'slide-right':
        offsetX -= (1 - e) * w;
        break;
      case 'zoom-in':
        scale *= 0.8 + e * 0.2;
        alpha *= e;
        break;
      case 'spin':
        rotation += (1 - e) * 180;
        scale *= 0.65 + e * 0.35;
        alpha *= e;
        break;
      case 'wipe-right':
        wipeRatio = e;
        break;
      case 'glitch':
        offsetX += (Math.sin(p * 60) * (1 - p)) * 32;
        alpha *= 0.7 + e * 0.3;
        break;
      case 'light-leak':
        overlayColor = '#FFB36B';
        overlayAlpha = Math.sin(p * Math.PI) * 0.55;
        break;
      case 'blur-dissolve':
        alpha *= e;
        break;
    }
  }

  // Transition OUT
  const timeLeft = clip.duration - localTime;
  if (clip.transitionOut.type !== 'none' && clip.transitionOut.duration > 0 && timeLeft < clip.transitionOut.duration) {
    const p = clamp(timeLeft / clip.transitionOut.duration, 0, 1);
    const e = applyEasing(p, 'ease-in');
    switch (clip.transitionOut.type) {
      case 'cross-dissolve':
      case 'fade-out':
        alpha *= e;
        break;
      case 'dip-black':
        overlayColor = '#000000';
        overlayAlpha = Math.max(overlayAlpha, 1 - e);
        break;
      case 'dip-white':
        overlayColor = '#FFFFFF';
        overlayAlpha = Math.max(overlayAlpha, 1 - e);
        break;
      case 'slide-left':
        offsetX -= (1 - e) * w;
        break;
      case 'zoom-in':
        scale *= 1 + (1 - e) * 0.25;
        alpha *= e;
        break;
      case 'light-leak':
        overlayColor = '#FFB36B';
        overlayAlpha = Math.max(overlayAlpha, Math.sin(p * Math.PI) * 0.55);
        break;
    }
  }

  return { alpha, offsetX, offsetY, scale, rotation, overlayColor, overlayAlpha, wipeRatio };
}

function renderTextClip(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  localTime: number,
  width: number,
  height: number
) {
  if (!clip.text) return;
  const st = clip.text;
  const lines = (st.content || '').split('\n');
  let displayedText = st.content;

  if (st.animation === 'typewriter') {
    const progress = clamp(localTime / Math.min(2, clip.duration * 0.6), 0, 1);
    const len = Math.ceil(displayedText.length * progress);
    displayedText = displayedText.slice(0, len);
  }

  const finalLines = displayedText.split('\n');
  const fontSize = st.fontSize;
  const lineH = fontSize * st.lineHeight;
  let animOffsetY = 0;
  let animAlpha = 1;
  let animScale = 1;

  if (st.animation === 'slide-up' && localTime < 0.6) {
    const e = applyEasing(localTime / 0.6, 'ease-out');
    animOffsetY = (1 - e) * 44;
    animAlpha = e;
  } else if (st.animation === 'pop' && localTime < 0.35) {
    const e = applyEasing(localTime / 0.35, 'ease-out');
    animScale = 0.72 + e * 0.28;
    animAlpha = e;
  } else if (st.animation === 'fade' && localTime < 0.45) {
    animAlpha = applyEasing(localTime / 0.45, 'ease-out');
  }

  ctx.save();
  ctx.globalAlpha *= animAlpha;
  ctx.translate(0, animOffsetY);
  ctx.scale(animScale, animScale);
  ctx.font = `${st.fontWeight} ${fontSize}px "${st.fontFamily}", Inter, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = st.align;

  const maxLineWidth = Math.max(
    60,
    ...lines.map((l) => ctx.measureText(l).width + st.letterSpacing * l.length)
  );
  const blockH = finalLines.length * lineH;

  if (st.backgroundOpacity > 0) {
    const padX = 26;
    const padY = 16;
    const boxX =
      st.align === 'center'
        ? -maxLineWidth / 2 - padX
        : st.align === 'right'
        ? -maxLineWidth - padX
        : -padX;
    ctx.save();
    ctx.globalAlpha *= st.backgroundOpacity;
    ctx.fillStyle = st.backgroundColor;
    drawRoundedRect(ctx, boxX, -blockH / 2 - padY, maxLineWidth + padX * 2, blockH + padY * 2, 8);
    ctx.fill();
    ctx.restore();
  }

  if (st.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
  }

  finalLines.forEach((line, i) => {
    const y = -blockH / 2 + lineH / 2 + i * lineH;
    const drawLine = (text: string, x: number, yPos: number, stroke: boolean) => {
      if (st.letterSpacing === 0) {
        if (stroke) ctx.strokeText(text, x, yPos);
        else ctx.fillText(text, x, yPos);
        return;
      }
      // Manual letter-spacing render
      const total = ctx.measureText(text).width + st.letterSpacing * Math.max(0, text.length - 1);
      let cursor =
        st.align === 'center' ? x - total / 2 : st.align === 'right' ? x - total : x;
      const savedAlign = ctx.textAlign;
      ctx.textAlign = 'left';
      for (const ch of text) {
        if (stroke) ctx.strokeText(ch, cursor, yPos);
        else ctx.fillText(ch, cursor, yPos);
        cursor += ctx.measureText(ch).width + st.letterSpacing;
      }
      ctx.textAlign = savedAlign;
    };

    if (st.outlineWidth > 0) {
      ctx.strokeStyle = st.outlineColor;
      ctx.lineWidth = st.outlineWidth * 2;
      ctx.lineJoin = 'round';
      drawLine(line, 0, y, true);
    }
    ctx.fillStyle = st.color;
    drawLine(line, 0, y, false);
  });

  // Subtle decorative baseline indicator for lower-thirds inside canvas
  if (st.preset === 'lower-third') {
    const barW = 4;
    const boxLeft =
      st.align === 'center' ? -maxLineWidth / 2 - 26 : st.align === 'right' ? -maxLineWidth - 26 : -26;
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#8B7CFF';
    ctx.fillRect(boxLeft, -blockH / 2 - 16, barW, blockH + 32);
  }

  void width;
  void height;
  ctx.restore();
}

function renderGraphicClip(ctx: CanvasRenderingContext2D, clip: TimelineClip) {
  if (!clip.graphic) return;
  const g = clip.graphic;
  ctx.save();
  ctx.fillStyle = g.fillColor;
  ctx.strokeStyle = g.strokeColor;
  ctx.lineWidth = g.strokeWidth;

  if (g.kind === 'rect' || g.kind === 'pill') {
    const rad = g.kind === 'pill' ? g.height / 2 : g.radius;
    drawRoundedRect(ctx, -g.width / 2, -g.height / 2, g.width, g.height, rad);
    ctx.fill();
    if (g.strokeWidth > 0) ctx.stroke();
  } else if (g.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, g.width / 2, 0, Math.PI * 2);
    ctx.fill();
    if (g.strokeWidth > 0) ctx.stroke();
  } else if (g.kind === 'line') {
    ctx.beginPath();
    ctx.moveTo(-g.width / 2, 0);
    ctx.lineTo(g.width / 2, 0);
    ctx.stroke();
  } else if (g.kind === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(-g.width / 2, 0);
    ctx.lineTo(g.width / 2 - 24, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(g.width / 2, 0);
    ctx.lineTo(g.width / 2 - 34, -18);
    ctx.lineTo(g.width / 2 - 34, 18);
    ctx.closePath();
    ctx.fill();
  } else if (g.kind === 'sticker' && g.label) {
    drawRoundedRect(ctx, -g.width / 2, -g.height / 2, g.width, g.height, 14);
    ctx.fill();
    if (g.strokeWidth > 0) ctx.stroke();
    ctx.fillStyle = '#F5F5F5';
    ctx.font = '600 32px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(g.label, 0, 2);
  }
  ctx.restore();
}

export interface RenderOptions {
  compareBeforeAfter?: boolean;
  showSafeZones?: boolean;
  selectedClipId?: string | null;
  skipEffects?: boolean;
  isPlaying?: boolean;
}

export function renderFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  project: ProjectData,
  time: number,
  options: RenderOptions = {}
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const scaleX = w / project.settings.width;
  const scaleY = h / project.settings.height;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = project.settings.backgroundColor || '#000000';
  ctx.fillRect(0, 0, w, h);

  const assetMap = new Map<string, MediaAsset>();
  for (const a of project.media) assetMap.set(a.id, a);

  const hasSolo = project.tracks.some((t) => t.solo && t.kind !== 'audio');

  // Render tracks bottom-to-top (last track in UI list is bottom layer)
  const visualTracks = [...project.tracks]
    .filter((t) => t.kind !== 'audio' && t.visible && (!hasSolo || t.solo))
    .reverse();

  const renderPass = (disableGrading: boolean) => {
    for (const track of visualTracks) {
      const activeClips = project.clips
        .filter(
          (c) =>
            c.trackId === track.id &&
            time >= c.startTime &&
            time < c.startTime + c.duration
        )
        .sort((a, b) => a.startTime - b.startTime);

      for (const clip of activeClips) {
        const localTime = Math.max(0, time - clip.startTime);
        const tr = clip.transform;
        const motion = clip.motion;

        // Procedural handheld camera shake & ambient float motion
        let shakeX = 0;
        let shakeY = 0;
        let shakeRot = 0;
        if (motion && motion.shakeAmount > 0) {
          const sp = motion.shakeSpeed || 6;
          const amp = (motion.shakeAmount / 100) * 28;
          shakeX = (Math.sin(localTime * sp * 3.1) + Math.cos(localTime * sp * 7.3) * 0.5) * amp * scaleX;
          shakeY = (Math.cos(localTime * sp * 4.3) + Math.sin(localTime * sp * 6.7) * 0.5) * amp * scaleY;
          shakeRot = Math.sin(localTime * sp * 2.7) * (motion.shakeAmount / 100) * 3.2;
        }
        let floatY = 0;
        let floatRot = 0;
        if (motion && motion.floatAmount > 0) {
          const fsp = motion.floatSpeed || 0.8;
          const famp = (motion.floatAmount / 100) * 34;
          floatY = Math.sin(localTime * fsp * Math.PI * 2) * famp * scaleY;
          floatRot = Math.sin(localTime * fsp * Math.PI * 1.4) * (motion.floatAmount / 100) * 2.5;
        }

        const posX = evaluateKeyframe(tr.keyframes.x, localTime, tr.x) * scaleX + shakeX;
        const posY = evaluateKeyframe(tr.keyframes.y, localTime, tr.y) * scaleY + shakeY + floatY;
        const scale = evaluateKeyframe(tr.keyframes.scale, localTime, tr.scale);
        const rotation = evaluateKeyframe(tr.keyframes.rotation, localTime, tr.rotation) + shakeRot + floatRot;
        const opacity = evaluateKeyframe(tr.keyframes.opacity, localTime, tr.opacity);

        const trans = renderClipTransition(ctx, clip, localTime, w, h);
        const mirror = clip.effects.some((f) => f.enabled && f.type === 'mirror');
        const flipV = clip.effects.some((f) => f.enabled && f.type === 'flip-v');

        // Adjustment layer applies grading/effects to entire frame so far
        if (clip.kind === 'adjustment') {
          if (!disableGrading) {
            const filter = buildFilterString(clip.color, clip.effects);
            if (filter !== 'none') {
              const snap = document.createElement('canvas');
              snap.width = w;
              snap.height = h;
              const sctx = snap.getContext('2d');
              if (sctx) {
                sctx.drawImage(ctx.canvas, 0, 0);
                ctx.save();
                ctx.clearRect(0, 0, w, h);
                ctx.filter = filter;
                ctx.drawImage(snap, 0, 0);
                ctx.restore();
              }
            }
            applyAdvancedColorGradingPixels(ctx, w, h, clip.color);
            applyPixelEffects(ctx, w, h, clip.effects, time);
          }
          continue;
        }

        ctx.save();
        ctx.globalCompositeOperation = tr.blendMode;
        ctx.globalAlpha = clamp(opacity * trans.alpha, 0, 1);

        if (trans.wipeRatio !== undefined) {
          ctx.beginPath();
          ctx.rect(0, 0, w * trans.wipeRatio, h);
          ctx.clip();
        }

        if (motion && motion.maskShape && motion.maskShape !== 'none') {
          applyMaskClip(ctx, w, h, motion.maskShape, motion.maskScale, motion.maskInvert);
        }

        ctx.translate(w / 2 + posX + trans.offsetX, h / 2 + posY + trans.offsetY);
        ctx.rotate(((rotation + trans.rotation) * Math.PI) / 180);
        ctx.scale(
          scale * trans.scale * (mirror ? -1 : 1),
          scale * trans.scale * (flipV ? -1 : 1)
        );

        const activeFilter =
          disableGrading || options.skipEffects
            ? 'none'
            : buildFilterString(clip.color, clip.effects);
        ctx.filter = activeFilter;

        if (clip.kind === 'image' && clip.assetId) {
          const asset = assetMap.get(clip.assetId);
          if (asset) {
            const img = getCachedImage(asset);
            if (img && img.naturalWidth > 0) {
              const srcX = img.naturalWidth * clamp(tr.cropLeft, 0, 0.45);
              const srcY = img.naturalHeight * clamp(tr.cropTop, 0, 0.45);
              const srcW = Math.max(1, img.naturalWidth * (1 - tr.cropLeft - tr.cropRight));
              const srcH = Math.max(1, img.naturalHeight * (1 - tr.cropTop - tr.cropBottom));

              const fit = Math.min(w / srcW, h / srcH);
              const dw = srcW * fit;
              const dh = srcH * fit;
              ctx.drawImage(img, srcX, srcY, srcW, srcH, -dw / 2, -dh / 2, dw, dh);
            }
          }
        } else if (clip.kind === 'video' && clip.assetId) {
          const asset = assetMap.get(clip.assetId);
          if (asset) {
            const vid = getCachedVideo(asset);
            if (vid) {
              const mediaTime = clip.freezeFrame
                ? clip.sourceStart
                : clip.reverse
                ? clamp(
                    clip.sourceStart + clip.duration * clip.speed - localTime * clip.speed,
                    0,
                    Math.max(0.01, (vid.duration || asset.duration) - 0.04)
                  )
                : clamp(
                    clip.sourceStart + localTime * clip.speed,
                    0,
                    Math.max(0.01, (vid.duration || asset.duration) - 0.04)
                  );

              const drift = Math.abs(vid.currentTime - mediaTime);
              if (drift > (options.isPlaying ? 0.25 : 0.04)) {
                try {
                  vid.currentTime = mediaTime;
                } catch {
                  // Video not seekable yet
                }
              }

              if (vid.readyState >= 2 && vid.videoWidth > 0) {
                const srcX = vid.videoWidth * clamp(tr.cropLeft, 0, 0.45);
                const srcY = vid.videoHeight * clamp(tr.cropTop, 0, 0.45);
                const srcW = Math.max(1, vid.videoWidth * (1 - tr.cropLeft - tr.cropRight));
                const srcH = Math.max(1, vid.videoHeight * (1 - tr.cropTop - tr.cropBottom));

                const fit = Math.min(w / srcW, h / srcH);
                const dw = srcW * fit;
                const dh = srcH * fit;
                ctx.drawImage(vid, srcX, srcY, srcW, srcH, -dw / 2, -dh / 2, dw, dh);
              }
            }
          }
        } else if (clip.kind === 'text') {
          ctx.scale(scaleX, scaleY);
          renderTextClip(ctx, clip, localTime, project.settings.width, project.settings.height);
        } else if (clip.kind === 'graphic') {
          ctx.scale(scaleX, scaleY);
          renderGraphicClip(ctx, clip);
        }

        ctx.filter = 'none';
        ctx.restore();

        // Color LUT tint overlay
        if (!disableGrading && clip.color.enabled && clip.color.lutPreset !== 'None') {
          const lut = LUT_PRESETS[clip.color.lutPreset];
          if (lut?.tint) {
            ctx.save();
            ctx.globalAlpha = clamp((clip.color.lutIntensity ?? 100) / 100, 0, 1);
            ctx.fillStyle = lut.tint;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
          }
        }

        // Lift/Gamma/Gain subtle tint wash
        if (!disableGrading && clip.color.enabled) {
          const rShift = (clip.color.gain.r + clip.color.gamma.r * 0.6 + clip.color.lift.r * 0.4) * 55;
          const gShift = (clip.color.gain.g + clip.color.gamma.g * 0.6 + clip.color.lift.g * 0.4) * 55;
          const bShift = (clip.color.gain.b + clip.color.gamma.b * 0.6 + clip.color.lift.b * 0.4) * 55;
          if (Math.abs(rShift) + Math.abs(gShift) + Math.abs(bShift) > 2) {
            ctx.save();
            ctx.globalCompositeOperation = 'soft-light';
            ctx.fillStyle = `rgba(${clamp(128 + rShift, 0, 255)},${clamp(128 + gShift, 0, 255)},${clamp(128 + bShift, 0, 255)},0.35)`;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
          }
        }

        // Advanced per-pixel curves, split toning, matte fade, and custom .cube LUT
        if (!disableGrading && !options.skipEffects && clip.kind !== 'text') {
          applyAdvancedColorGradingPixels(ctx, w, h, clip.color);
        }

        // Transition overlay flash / dip
        if (trans.overlayColor && (trans.overlayAlpha ?? 0) > 0.005) {
          ctx.save();
          ctx.fillStyle = trans.overlayColor;
          ctx.globalAlpha = clamp(trans.overlayAlpha ?? 0, 0, 1);
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // Pixel-level effects (vignette, grain, chroma key, pixelate, chromatic shift)
        if (!disableGrading && !options.skipEffects && clip.effects.length > 0 && clip.kind !== 'text') {
          applyPixelEffects(ctx, w, h, clip.effects, time);
        }
      }
    }
  };

  if (options.compareBeforeAfter) {
    // Left half = before (raw), right half = after (graded + FX)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w / 2, h);
    ctx.clip();
    renderPass(true);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(w / 2, 0, w / 2, h);
    ctx.clip();
    renderPass(false);
    ctx.restore();

    // Divider line
    ctx.save();
    ctx.strokeStyle = '#F5F5F5';
    ctx.lineWidth = Math.max(1.5, 2 * scaleX);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();

    ctx.font = `600 ${Math.max(11, Math.round(13 * scaleX))}px Inter, sans-serif`;
    ctx.fillStyle = 'rgba(16,17,20,0.72)';
    ctx.fillRect(14, 14, 72, 24);
    ctx.fillRect(w / 2 + 14, 14, 62, 24);
    ctx.fillStyle = '#F5F5F5';
    ctx.fillText('BEFORE', 24, 30);
    ctx.fillText('AFTER', w / 2 + 24, 30);
    ctx.restore();
  } else {
    renderPass(false);
  }

  // Title/Action safe guides
  if (options.showSafeZones) {
    ctx.save();
    ctx.strokeStyle = 'rgba(139, 124, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
    ctx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
    ctx.restore();
  }

  // Motion Path overlay for selected clip with position keyframes
  if (options.selectedClipId && !options.isPlaying) {
    const sel = project.clips.find((c) => c.id === options.selectedClipId);
    const hasPosKf =
      (sel?.transform.keyframes.x?.length ?? 0) > 1 ||
      (sel?.transform.keyframes.y?.length ?? 0) > 1;
    if (sel && hasPosKf && sel.motion?.showMotionPath !== false) {
      const steps = 28;
      ctx.save();
      ctx.strokeStyle = 'rgba(139, 124, 255, 0.82)';
      ctx.lineWidth = Math.max(1.5, 2 * scaleX);
      ctx.setLineDash([5 * scaleX, 4 * scaleX]);
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const lt = (i / steps) * sel.duration;
        const px = w / 2 + evaluateKeyframe(sel.transform.keyframes.x, lt, sel.transform.x) * scaleX;
        const py = h / 2 + evaluateKeyframe(sel.transform.keyframes.y, lt, sel.transform.y) * scaleY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw keyframe node markers
      const keyTimes = new Set<number>([
        ...(sel.transform.keyframes.x?.map((k) => k.time) ?? []),
        ...(sel.transform.keyframes.y?.map((k) => k.time) ?? []),
      ]);
      for (const kt of keyTimes) {
        const px = w / 2 + evaluateKeyframe(sel.transform.keyframes.x, kt, sel.transform.x) * scaleX;
        const py = h / 2 + evaluateKeyframe(sel.transform.keyframes.y, kt, sel.transform.y) * scaleY;
        ctx.fillStyle = '#101114';
        ctx.strokeStyle = '#8B7CFF';
        ctx.lineWidth = Math.max(1.5, 2 * scaleX);
        ctx.beginPath();
        ctx.arc(px, py, Math.max(4, 5 * scaleX), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}
