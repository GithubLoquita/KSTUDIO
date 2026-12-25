import {
  DEFAULT_AUDIO,
  DEFAULT_COLOR_GRADE,
  DEFAULT_TRANSFORM,
  MediaAsset,
  ProjectData,
  TimelineClip,
  TimelineTrack,
} from '../types/editor';
import { createId } from './time';

export const SAMPLE_IMAGES = {
  tokyo: '/src/assets/images/template_tokyo_night_1798175624130.jpg',
  coastal: '/src/assets/images/template_coastal_film_1798175626133.jpg',
  lens: '/src/assets/images/template_studio_product_1798175625514.jpg',
};

export interface ProjectTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  width: number;
  height: number;
  fps: number;
  aspectRatio: string;
  duration: number;
  thumbnail: string;
}

export const STARTER_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'tpl-cinema-reel',
    name: 'Midnight Cinema Reel',
    category: 'Short Film',
    description: 'Three-shot sequence with cross dissolves, subtle push zoom, color grade, and editorial lower third.',
    width: 1920,
    height: 1080,
    fps: 24,
    aspectRatio: '16:9',
    duration: 15,
    thumbnail: SAMPLE_IMAGES.tokyo,
  },
  {
    id: 'tpl-coastal-doc',
    name: 'Coastal Documentary',
    category: 'Documentary',
    description: 'Wide golden-hour opener with film grain, letterbox title card, and balanced warm color grading.',
    width: 1920,
    height: 1080,
    fps: 30,
    aspectRatio: '16:9',
    duration: 12,
    thumbnail: SAMPLE_IMAGES.coastal,
  },
  {
    id: 'tpl-product-spot',
    name: 'Hardware Launch Spot',
    category: 'Commercial',
    description: 'Dark studio macro showcase engineered for crisp typography, slow Ken Burns motion, and clean cuts.',
    width: 1920,
    height: 1080,
    fps: 30,
    aspectRatio: '16:9',
    duration: 10,
    thumbnail: SAMPLE_IMAGES.lens,
  },
  {
    id: 'tpl-vertical-reel',
    name: 'Vertical Story Cut',
    category: 'Social 9:16',
    description: 'Mobile-first portrait canvas with kinetic title overlays and fast pacing for Reels and TikTok.',
    width: 1080,
    height: 1920,
    fps: 30,
    aspectRatio: '9:16',
    duration: 10,
    thumbnail: SAMPLE_IMAGES.tokyo,
  },
];

export function createDefaultTracks(): TimelineTrack[] {
  return [
    { id: 'track_t1', name: 'Text 1', kind: 'text', muted: false, solo: false, locked: false, visible: true, height: 42 },
    { id: 'track_v2', name: 'Overlay V2', kind: 'overlay', muted: false, solo: false, locked: false, visible: true, height: 54 },
    { id: 'track_v1', name: 'Video V1', kind: 'video', muted: false, solo: false, locked: false, visible: true, height: 64 },
    { id: 'track_a1', name: 'Audio A1', kind: 'audio', muted: false, solo: false, locked: false, visible: true, height: 54 },
    { id: 'track_a2', name: 'Audio A2', kind: 'audio', muted: false, solo: false, locked: false, visible: true, height: 48 },
  ];
}

export function createBlankProject(
  name: string,
  width = 1920,
  height = 1080,
  fps = 30,
  aspectRatio = '16:9'
): ProjectData {
  const now = Date.now();
  return {
    id: createId('proj'),
    name: name.trim() || 'Untitled Project',
    settings: {
      width,
      height,
      fps,
      aspectRatio,
      backgroundColor: '#000000',
    },
    tracks: createDefaultTracks(),
    clips: [],
    media: [],
    markers: [],
    folders: ['Footage', 'Audio', 'Graphics'],
    createdAt: now,
    updatedAt: now,
    duration: 30,
  };
}

export function createProjectFromTemplate(templateId: string): ProjectData {
  const tpl = STARTER_TEMPLATES.find((t) => t.id === templateId) ?? STARTER_TEMPLATES[0];
  const now = Date.now();
  const tracks = createDefaultTracks();

  const media: MediaAsset[] = [
    {
      id: createId('asset'),
      name: 'Tokyo_Rain_BlueHour.jpg',
      kind: 'image',
      mimeType: 'image/jpeg',
      size: 620000,
      duration: 5,
      width: 1920,
      height: 1080,
      folder: 'Footage',
      thumbnailUrl: SAMPLE_IMAGES.tokyo,
      sourceUrl: SAMPLE_IMAGES.tokyo,
      hasBlob: false,
      addedAt: now,
    },
    {
      id: createId('asset'),
      name: 'Coastal_Highway_Aerial.jpg',
      kind: 'image',
      mimeType: 'image/jpeg',
      size: 580000,
      duration: 5,
      width: 1920,
      height: 1080,
      folder: 'Footage',
      thumbnailUrl: SAMPLE_IMAGES.coastal,
      sourceUrl: SAMPLE_IMAGES.coastal,
      hasBlob: false,
      addedAt: now,
    },
    {
      id: createId('asset'),
      name: 'Cinema_Prime_50mm.jpg',
      kind: 'image',
      mimeType: 'image/jpeg',
      size: 490000,
      duration: 5,
      width: 1920,
      height: 1080,
      folder: 'Footage',
      thumbnailUrl: SAMPLE_IMAGES.lens,
      sourceUrl: SAMPLE_IMAGES.lens,
      hasBlob: false,
      addedAt: now,
    },
  ];

  const orderedMedia =
    tpl.id === 'tpl-coastal-doc'
      ? [media[1], media[0], media[2]]
      : tpl.id === 'tpl-product-spot'
      ? [media[2], media[0], media[1]]
      : [media[0], media[1], media[2]];

  const clipDuration = tpl.duration / 3;

  const videoClips: TimelineClip[] = orderedMedia.map((asset, idx) => ({
    id: createId('clip'),
    trackId: tracks[2].id,
    assetId: asset.id,
    name: asset.name,
    kind: 'image',
    startTime: Number((idx * clipDuration).toFixed(2)),
    duration: Number(clipDuration.toFixed(2)),
    sourceStart: 0,
    sourceDuration: Number(clipDuration.toFixed(2)),
    speed: 1,
    reverse: false,
    freezeFrame: false,
    colorTag: '#4F6DF5',
    transform: {
      ...DEFAULT_TRANSFORM,
      scale: tpl.aspectRatio === '9:16' ? 2.1 : 1.05,
      keyframes: {
        scale: [
          { id: createId('kf'), time: 0, value: tpl.aspectRatio === '9:16' ? 2.0 : 1.0, easing: 'ease-out' },
          { id: createId('kf'), time: Number(clipDuration.toFixed(2)), value: tpl.aspectRatio === '9:16' ? 2.18 : 1.1, easing: 'ease-in-out' },
        ],
      },
    },
    color: {
      ...DEFAULT_COLOR_GRADE,
      lutPreset: idx === 0 ? 'Cinema Cold' : idx === 1 ? 'Golden Film' : 'Moody Slate',
      contrast: 8,
    },
    effects: [
      { id: createId('fx'), type: 'vignette', name: 'Vignette', enabled: true, amount: 28 },
      ...(tpl.id === 'tpl-coastal-doc'
        ? [{ id: createId('fx'), type: 'film-grain' as const, name: 'Film Grain', enabled: true, amount: 18 }]
        : []),
    ],
    audio: { ...DEFAULT_AUDIO },
    transitionIn: {
      type: idx === 0 ? 'fade-in' : 'cross-dissolve',
      duration: idx === 0 ? 0.8 : 0.75,
    },
    transitionOut: {
      type: idx === orderedMedia.length - 1 ? 'dip-black' : 'none',
      duration: idx === orderedMedia.length - 1 ? 0.8 : 0,
    },
  }));

  const titleClip: TimelineClip = {
    id: createId('clip'),
    trackId: tracks[0].id,
    name: 'Opening Title',
    kind: 'text',
    startTime: 0.6,
    duration: Math.min(4.2, clipDuration),
    sourceStart: 0,
    sourceDuration: Math.min(4.2, clipDuration),
    speed: 1,
    reverse: false,
    freezeFrame: false,
    colorTag: '#8B7CFF',
    transform: {
      ...DEFAULT_TRANSFORM,
      y: tpl.aspectRatio === '9:16' ? -120 : 0,
    },
    color: { ...DEFAULT_COLOR_GRADE },
    effects: [],
    audio: { ...DEFAULT_AUDIO },
    transitionIn: { type: 'fade-in', duration: 0.5 },
    transitionOut: { type: 'fade-out', duration: 0.5 },
    text: {
      content: tpl.id === 'tpl-coastal-doc' ? 'PACIFIC EDGE' : tpl.id === 'tpl-product-spot' ? 'PRIME 50MM' : 'KRONIUM STUDIO',
      fontFamily: 'Inter',
      fontSize: tpl.aspectRatio === '9:16' ? 74 : 84,
      fontWeight: 600,
      color: '#F5F5F5',
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      align: 'center',
      letterSpacing: 6,
      lineHeight: 1.15,
      outlineColor: '#000000',
      outlineWidth: 0,
      shadow: true,
      preset: 'title',
      animation: 'slide-up',
    },
  };

  const lowerThirdClip: TimelineClip = {
    id: createId('clip'),
    trackId: tracks[0].id,
    name: 'Lower Third',
    kind: 'text',
    startTime: Number((clipDuration + 0.5).toFixed(2)),
    duration: 3.4,
    sourceStart: 0,
    sourceDuration: 3.4,
    speed: 1,
    reverse: false,
    freezeFrame: false,
    colorTag: '#8B7CFF',
    transform: {
      ...DEFAULT_TRANSFORM,
      x: tpl.aspectRatio === '9:16' ? 0 : -520,
      y: tpl.aspectRatio === '9:16' ? 540 : 350,
    },
    color: { ...DEFAULT_COLOR_GRADE },
    effects: [],
    audio: { ...DEFAULT_AUDIO },
    transitionIn: { type: 'fade-in', duration: 0.35 },
    transitionOut: { type: 'fade-out', duration: 0.35 },
    text: {
      content: 'Create Without Limits\nBrowser Non-Linear Editor',
      fontFamily: 'Inter',
      fontSize: tpl.aspectRatio === '9:16' ? 38 : 34,
      fontWeight: 500,
      color: '#F5F5F5',
      backgroundColor: '#101114',
      backgroundOpacity: 0.72,
      align: tpl.aspectRatio === '9:16' ? 'center' : 'left',
      letterSpacing: 0.5,
      lineHeight: 1.35,
      outlineColor: '#2A2E36',
      outlineWidth: 1,
      shadow: false,
      preset: 'lower-third',
      animation: 'fade',
    },
  };

  return {
    id: createId('proj'),
    name: tpl.name,
    settings: {
      width: tpl.width,
      height: tpl.height,
      fps: tpl.fps,
      aspectRatio: tpl.aspectRatio,
      backgroundColor: '#000000',
    },
    tracks,
    clips: [...videoClips, titleClip, lowerThirdClip],
    media,
    markers: [
      { id: createId('m'), time: Number(clipDuration.toFixed(2)), label: 'Cut 1', color: '#E8AA50' },
      { id: createId('m'), time: Number((clipDuration * 2).toFixed(2)), label: 'Cut 2', color: '#31C48D' },
    ],
    folders: ['Footage', 'Audio', 'Graphics'],
    thumbnailUrl: tpl.thumbnail,
    createdAt: now,
    updatedAt: now,
    duration: tpl.duration,
  };
}
