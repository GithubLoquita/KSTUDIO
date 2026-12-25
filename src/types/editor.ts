export type ToolType = 'select' | 'razor' | 'ripple' | 'roll' | 'slip' | 'slide';

export type TrackKind = 'video' | 'overlay' | 'text' | 'audio';

export type MediaKind = 'video' | 'audio' | 'image' | 'svg' | 'gif';

export type SidebarTab =
  | 'media'
  | 'audio'
  | 'effects'
  | 'transitions'
  | 'motion'
  | 'text'
  | 'graphics'
  | 'captions'
  | 'stickers'
  | 'templates';

export type InspectorTab = 'transform' | 'motion' | 'color' | 'effects' | 'audio' | 'text' | 'speed';

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'soft-light'
  | 'difference';

export type TransitionType =
  | 'none'
  | 'cross-dissolve'
  | 'dip-black'
  | 'dip-white'
  | 'fade-in'
  | 'fade-out'
  | 'slide-left'
  | 'slide-right'
  | 'push-left'
  | 'zoom-in'
  | 'blur-dissolve'
  | 'wipe-right'
  | 'spin'
  | 'glitch'
  | 'light-leak';

export type EffectType =
  | 'gaussian-blur'
  | 'directional-blur'
  | 'sharpen'
  | 'glow'
  | 'vignette'
  | 'film-grain'
  | 'noise'
  | 'pixelate'
  | 'mosaic'
  | 'chroma-key'
  | 'mirror'
  | 'flip-v'
  | 'lens-distortion'
  | 'chromatic-shift';

export type EasingType = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'bezier';

export interface Keyframe {
  id: string;
  time: number; // relative to clip start in seconds
  value: number;
  easing: EasingType;
}

export interface ClipTransform {
  x: number; // offset px relative to center in project coords
  y: number;
  scale: number; // 1 = 100%
  rotation: number; // degrees
  opacity: number; // 0..1
  cropTop: number; // 0..0.45
  cropBottom: number;
  cropLeft: number;
  cropRight: number;
  blendMode: BlendMode;
  keyframes: {
    x?: Keyframe[];
    y?: Keyframe[];
    scale?: Keyframe[];
    rotation?: Keyframe[];
    opacity?: Keyframe[];
  };
}

export interface CurvePoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface ColorCurves {
  master: CurvePoint[];
  r: CurvePoint[];
  g: CurvePoint[];
  b: CurvePoint[];
}

export interface SplitTone {
  shadowHue: number; // 0..360
  shadowSat: number; // 0..100
  highlightHue: number; // 0..360
  highlightSat: number; // 0..100
  balance: number; // -100..100
}

export interface CustomLut {
  name: string;
  size: number;
  // Compact 1D curve approximation sampled from 3D/1D .cube LUT (0..1 -> 0..1 per channel)
  rCurve: number[];
  gCurve: number[];
  bCurve: number[];
}

export interface ColorGrade {
  enabled: boolean;
  exposure: number; // -100..100
  contrast: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  whites: number; // -100..100
  blacks: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  saturation: number; // -100..100
  vibrance: number; // -100..100
  clarity?: number; // -100..100
  matteFade?: number; // 0..100
  lift: { r: number; g: number; b: number }; // -1..1
  gamma: { r: number; g: number; b: number }; // -1..1
  gain: { r: number; g: number; b: number }; // -1..1
  curves?: ColorCurves;
  splitTone?: SplitTone;
  lutPreset: string;
  lutIntensity?: number; // 0..100
  customLut?: CustomLut;
}

export type MaskShape = 'none' | 'circle' | 'rounded' | 'cinema-bar' | 'split-vertical' | 'diamond';

export interface ClipMotion {
  presetName?: string;
  shakeAmount: number; // 0..100
  shakeSpeed: number; // 1..20
  floatAmount: number; // 0..100
  floatSpeed: number; // 0.2..4
  maskShape: MaskShape;
  maskScale: number; // 0.2..1.5
  maskInvert: boolean;
  showMotionPath: boolean;
}

export interface EffectInstance {
  id: string;
  type: EffectType;
  name: string;
  enabled: boolean;
  amount: number; // 0..100
  color?: string; // for chroma key
  tolerance?: number; // for chroma key
}

export interface AudioSettings {
  volume: number; // 0..2 (1 = 0dB)
  pan: number; // -1..1
  muted: boolean;
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  eqLow: number; // -12..12 dB
  eqMid: number;
  eqHigh: number;
  pitch: number; // 0.5..2
  compressor: boolean;
  noiseReduction: boolean;
  reverb: number; // 0..100
  echo: number; // 0..100
}

export interface TextStyle {
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  outlineColor: string;
  outlineWidth: number;
  shadow: boolean;
  preset: 'title' | 'subtitle' | 'lower-third' | 'caption' | 'minimal' | 'badge';
  animation: 'none' | 'fade' | 'slide-up' | 'typewriter' | 'pop';
}

export interface GraphicStyle {
  kind: 'rect' | 'circle' | 'line' | 'pill' | 'arrow' | 'sticker';
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  width: number;
  height: number;
  radius: number;
  label?: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  mimeType: string;
  size: number;
  duration: number; // seconds (images default to 5s)
  width: number;
  height: number;
  folder: string;
  thumbnailUrl?: string;
  waveformPeaks?: number[];
  sourceUrl?: string; // built-in static URL if template asset
  hasBlob: boolean; // stored in IndexedDB media store
  missing?: boolean;
  addedAt: number;
}

export interface TimelineClip {
  id: string;
  trackId: string;
  assetId?: string;
  name: string;
  kind: 'video' | 'image' | 'audio' | 'text' | 'graphic' | 'adjustment';
  startTime: number; // timeline start (s)
  duration: number; // timeline duration (s)
  sourceStart: number; // trim in (s)
  sourceDuration: number; // original media duration (s)
  speed: number; // 0.25..4
  reverse: boolean;
  freezeFrame: boolean;
  colorTag: string;
  transform: ClipTransform;
  motion?: ClipMotion;
  color: ColorGrade;
  effects: EffectInstance[];
  audio: AudioSettings;
  transitionIn: {
    type: TransitionType;
    duration: number;
  };
  transitionOut: {
    type: TransitionType;
    duration: number;
  };
  text?: TextStyle;
  graphic?: GraphicStyle;
}

export interface TimelineTrack {
  id: string;
  name: string;
  kind: TrackKind;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  visible: boolean;
  height: number;
}

export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  color: string;
}

export interface ProjectSettings {
  width: number;
  height: number;
  fps: number;
  aspectRatio: string;
  backgroundColor: string;
}

export interface ProjectData {
  id: string;
  name: string;
  settings: ProjectSettings;
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  media: MediaAsset[];
  markers: TimelineMarker[];
  folders: string[];
  thumbnailUrl?: string;
  createdAt: number;
  updatedAt: number;
  duration: number;
}

export interface ExportHistoryItem {
  id: string;
  projectId: string;
  projectName: string;
  filename: string;
  format: string;
  resolution: string;
  fps: number;
  duration: number;
  sizeBytes: number;
  createdAt: number;
}

export interface AppPreferences {
  autoSaveIntervalSec: number;
  defaultFps: number;
  defaultResolution: string;
  showSafeZones: boolean;
  snappingEnabled: boolean;
  previewQuality: 'full' | 'half' | 'quarter';
  hardwareAccelerationHint: boolean;
}

export const DEFAULT_CURVES: ColorCurves = {
  master: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  r: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  g: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  b: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
};

export const DEFAULT_SPLIT_TONE: SplitTone = {
  shadowHue: 215,
  shadowSat: 0,
  highlightHue: 36,
  highlightSat: 0,
  balance: 0,
};

export const DEFAULT_MOTION: ClipMotion = {
  shakeAmount: 0,
  shakeSpeed: 6,
  floatAmount: 0,
  floatSpeed: 0.8,
  maskShape: 'none',
  maskScale: 0.88,
  maskInvert: false,
  showMotionPath: true,
};

export const DEFAULT_COLOR_GRADE: ColorGrade = {
  enabled: true,
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  temperature: 0,
  tint: 0,
  saturation: 0,
  vibrance: 0,
  clarity: 0,
  matteFade: 0,
  lift: { r: 0, g: 0, b: 0 },
  gamma: { r: 0, g: 0, b: 0 },
  gain: { r: 0, g: 0, b: 0 },
  curves: DEFAULT_CURVES,
  splitTone: DEFAULT_SPLIT_TONE,
  lutPreset: 'None',
  lutIntensity: 100,
};

export const DEFAULT_TRANSFORM: ClipTransform = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  opacity: 1,
  cropTop: 0,
  cropBottom: 0,
  cropLeft: 0,
  cropRight: 0,
  blendMode: 'source-over',
  keyframes: {},
};

export const DEFAULT_AUDIO: AudioSettings = {
  volume: 1,
  pan: 0,
  muted: false,
  fadeIn: 0,
  fadeOut: 0,
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  pitch: 1,
  compressor: false,
  noiseReduction: false,
  reverb: 0,
  echo: 0,
};

export const PROJECT_PRESETS = [
  { id: 'youtube', name: 'YouTube 16:9', width: 1920, height: 1080, fps: 30, aspectRatio: '16:9' },
  { id: 'reels', name: 'Instagram Reels 9:16', width: 1080, height: 1920, fps: 30, aspectRatio: '9:16' },
  { id: 'tiktok', name: 'TikTok 9:16', width: 1080, height: 1920, fps: 60, aspectRatio: '9:16' },
  { id: 'square', name: 'Instagram Post 1:1', width: 1080, height: 1080, fps: 30, aspectRatio: '1:1' },
  { id: 'cinema', name: 'Cinema 2.39:1', width: 2560, height: 1072, fps: 24, aspectRatio: '2.39:1' },
  { id: '4k', name: 'Ultra HD 4K', width: 3840, height: 2160, fps: 30, aspectRatio: '16:9' },
];
