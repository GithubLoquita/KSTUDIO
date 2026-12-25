import { create } from 'zustand';
import {
  AppPreferences,
  ClipTransform,
  ColorGrade,
  DEFAULT_AUDIO,
  DEFAULT_COLOR_GRADE,
  DEFAULT_TRANSFORM,
  EffectInstance,
  EffectType,
  ExportHistoryItem,
  GraphicStyle,
  InspectorTab,
  Keyframe,
  MediaAsset,
  ProjectData,
  SidebarTab,
  TextStyle,
  TimelineClip,
  TimelineTrack,
  ToolType,
  TrackKind,
  TransitionType,
} from '../types/editor';
import {
  DEFAULT_PREFERENCES,
  deleteProjectFromDB,
  getAllProjectsFromDB,
  getExportHistory,
  loadPreferences,
  saveExportRecord,
  savePreferences,
  saveProjectToDB,
} from '../storage/db';
import { rehydrateMediaAssets, releaseAssetResources } from '../engine/mediaProcessor';
import { createBlankProject, createProjectFromTemplate } from '../utils/samples';
import { clamp, createId } from '../utils/time';

const MAX_HISTORY = 45;

function computeProjectDuration(clips: TimelineClip[]): number {
  const maxEnd = clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
  return Math.max(15, Number((maxEnd + 4).toFixed(2)));
}

function cloneProject(p: ProjectData): ProjectData {
  return JSON.parse(JSON.stringify(p)) as ProjectData;
}

export interface EditorState {
  // App navigation
  view: 'dashboard' | 'editor';
  projects: ProjectData[];
  exportHistory: ExportHistoryItem[];
  preferences: AppPreferences;
  initialized: boolean;

  // Active project
  project: ProjectData | null;
  selectedClipId: string | null;
  selectedTrackId: string | null;
  selectedAssetId: string | null;
  clipboardClip: TimelineClip | null;

  // Playback & timeline UI state
  currentTime: number;
  isPlaying: boolean;
  playbackRate: number;
  zoom: number; // px per second
  activeTool: ToolType;
  snapping: boolean;
  compareBeforeAfter: boolean;
  showSafeZones: boolean;
  previewResolution: 'full' | 'half' | 'quarter';

  // Panel tabs
  sidebarTab: SidebarTab;
  inspectorTab: InspectorTab;

  // Save & toast notifications
  lastSavedAt: number | null;
  isDirty: boolean;
  toastMessage: string | null;

  // Undo / Redo stacks
  past: ProjectData[];
  future: ProjectData[];

  // Lifecycle actions
  initApp: () => Promise<void>;
  notify: (msg: string) => void;
  setView: (view: 'dashboard' | 'editor') => void;
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  addExportHistory: (item: ExportHistoryItem) => Promise<void>;

  // Project management
  createNewProject: (name: string, width: number, height: number, fps: number, aspectRatio: string) => Promise<void>;
  openTemplate: (templateId: string) => Promise<void>;
  openProject: (projectId: string) => Promise<void>;
  renameProject: (projectId: string, name: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  saveCurrentProject: (silent?: boolean) => Promise<void>;
  importProjectJson: (raw: string) => Promise<boolean>;

  // UI state setters
  setCurrentTime: (time: number) => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  stepFrame: (delta: number) => void;
  setPlaybackRate: (rate: number) => void;
  setZoom: (zoom: number) => void;
  setActiveTool: (tool: ToolType) => void;
  toggleSnapping: () => void;
  toggleCompareBeforeAfter: () => void;
  toggleSafeZones: () => void;
  setPreviewResolution: (res: 'full' | 'half' | 'quarter') => void;
  setSidebarTab: (tab: SidebarTab) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  selectClip: (id: string | null) => void;
  selectTrack: (id: string | null) => void;
  selectAsset: (id: string | null) => void;

  // Undo/Redo
  undo: () => void;
  redo: () => void;

  // Media bin actions
  addMediaAsset: (asset: MediaAsset) => void;
  renameMediaAsset: (assetId: string, name: string) => void;
  deleteMediaAsset: (assetId: string) => void;
  moveMediaToFolder: (assetId: string, folder: string) => void;
  addFolder: (name: string) => void;
  relinkMediaAsset: (oldAssetId: string, newAsset: MediaAsset) => void;

  // Track actions
  addTrack: (kind: TrackKind) => void;
  toggleTrackFlag: (trackId: string, flag: 'muted' | 'solo' | 'locked' | 'visible') => void;
  deleteTrack: (trackId: string) => void;

  // Marker actions
  addMarker: (label?: string) => void;
  deleteMarker: (markerId: string) => void;

  // Clip editing actions
  addAssetToTimeline: (assetId: string, targetTrackId?: string, startTime?: number) => void;
  addTextClip: (text: Partial<TextStyle>, startTime?: number, duration?: number, name?: string) => void;
  addGraphicClip: (graphic: GraphicStyle, name: string) => void;
  addAdjustmentLayer: () => void;
  moveClip: (clipId: string, startTime: number, targetTrackId?: string) => void;
  trimClip: (clipId: string, edge: 'left' | 'right', deltaSec: number, ripple?: boolean) => void;
  splitClipAt: (clipId: string, splitTime: number) => void;
  splitAtPlayhead: () => void;
  duplicateSelectedClip: () => void;
  copySelectedClip: () => void;
  pasteClipAtPlayhead: () => void;
  deleteClip: (clipId: string, ripple?: boolean) => void;
  deleteSelectedClip: (ripple?: boolean) => void;
  updateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip, pushHistory?: boolean) => void;
  updateClipTransform: (clipId: string, patch: Partial<ClipTransform>) => void;
  addKeyframeAtPlayhead: (clipId: string, prop: keyof ClipTransform['keyframes'], value: number) => void;
  updateClipColor: (clipId: string, patch: Partial<ColorGrade>) => void;
  resetClipColor: (clipId: string) => void;
  addEffectToClip: (clipId: string, type: EffectType, name: string, amount?: number) => void;
  updateEffectOnClip: (clipId: string, effectId: string, patch: Partial<EffectInstance>) => void;
  removeEffectFromClip: (clipId: string, effectId: string) => void;
  applyTransition: (clipId: string, edge: 'in' | 'out', type: TransitionType, duration: number) => void;
  importSrtCaptions: (items: { startTime: number; duration: number; text: string }[]) => void;
  commitHistorySnapshot: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function pushPast(state: EditorState, current: ProjectData): ProjectData[] {
  const next = [...state.past, cloneProject(current)];
  return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  view: 'dashboard',
  projects: [],
  exportHistory: [],
  preferences: DEFAULT_PREFERENCES,
  initialized: false,

  project: null,
  selectedClipId: null,
  selectedTrackId: null,
  selectedAssetId: null,
  clipboardClip: null,

  currentTime: 0,
  isPlaying: false,
  playbackRate: 1,
  zoom: 68,
  activeTool: 'select',
  snapping: true,
  compareBeforeAfter: false,
  showSafeZones: false,
  previewResolution: 'full',

  sidebarTab: 'media',
  inspectorTab: 'transform',

  lastSavedAt: null,
  isDirty: false,
  toastMessage: null,

  past: [],
  future: [],

  initApp: async () => {
    try {
      const [projects, exportHistory, preferences] = await Promise.all([
        getAllProjectsFromDB(),
        getExportHistory(),
        loadPreferences(),
      ]);

      set({
        projects,
        exportHistory,
        preferences,
        snapping: preferences.snappingEnabled,
        showSafeZones: preferences.showSafeZones,
        previewResolution: preferences.previewQuality,
        initialized: true,
      });
    } catch {
      set({ initialized: true });
    }
  },

  notify: (msg: string) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => set({ toastMessage: null }), 2600);
  },

  setView: (view) => set({ view, isPlaying: false }),

  updatePreferences: async (patch) => {
    const next = { ...get().preferences, ...patch };
    set({
      preferences: next,
      snapping: next.snappingEnabled,
      showSafeZones: next.showSafeZones,
      previewResolution: next.previewQuality,
    });
    await savePreferences(next).catch(() => {});
  },

  addExportHistory: async (item) => {
    const next = [item, ...get().exportHistory].slice(0, 50);
    set({ exportHistory: next });
    await saveExportRecord(item).catch(() => {});
  },

  createNewProject: async (name, width, height, fps, aspectRatio) => {
    const proj = createBlankProject(name, width, height, fps, aspectRatio);
    await saveProjectToDB(proj).catch(() => {});
    set((s) => ({
      projects: [proj, ...s.projects],
      project: proj,
      view: 'editor',
      currentTime: 0,
      isPlaying: false,
      selectedClipId: null,
      selectedAssetId: null,
      past: [],
      future: [],
      lastSavedAt: Date.now(),
      isDirty: false,
    }));
    get().notify(`Created "${proj.name}"`);
  },

  openTemplate: async (templateId) => {
    const proj = createProjectFromTemplate(templateId);
    await saveProjectToDB(proj).catch(() => {});
    set((s) => ({
      projects: [proj, ...s.projects],
      project: proj,
      view: 'editor',
      currentTime: 0,
      isPlaying: false,
      selectedClipId: proj.clips[0]?.id ?? null,
      selectedAssetId: proj.media[0]?.id ?? null,
      past: [],
      future: [],
      lastSavedAt: Date.now(),
      isDirty: false,
    }));
    get().notify(`Loaded template "${proj.name}"`);
  },

  openProject: async (projectId) => {
    const found = get().projects.find((p) => p.id === projectId);
    if (!found) return;
    const rehydratedMedia = await rehydrateMediaAssets(found.media);
    const hydrated: ProjectData = { ...cloneProject(found), media: rehydratedMedia };
    set({
      project: hydrated,
      view: 'editor',
      currentTime: 0,
      isPlaying: false,
      selectedClipId: hydrated.clips[0]?.id ?? null,
      selectedAssetId: null,
      past: [],
      future: [],
      lastSavedAt: found.updatedAt,
      isDirty: false,
    });
    const missingCount = rehydratedMedia.filter((m) => m.missing).length;
    if (missingCount > 0) {
      get().notify(`${missingCount} media file(s) need relinking`);
    }
  },

  renameProject: async (projectId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const projects = get().projects.map((p) =>
      p.id === projectId ? { ...p, name: trimmed, updatedAt: Date.now() } : p
    );
    const updated = projects.find((p) => p.id === projectId);
    if (updated) await saveProjectToDB(updated).catch(() => {});
    set((s) => ({
      projects,
      project: s.project?.id === projectId ? { ...s.project, name: trimmed, updatedAt: Date.now() } : s.project,
    }));
  },

  duplicateProject: async (projectId) => {
    const found = get().projects.find((p) => p.id === projectId);
    if (!found) return;
    const now = Date.now();
    const copy: ProjectData = {
      ...cloneProject(found),
      id: createId('proj'),
      name: `${found.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    await saveProjectToDB(copy).catch(() => {});
    set((s) => ({ projects: [copy, ...s.projects] }));
    get().notify(`Duplicated "${found.name}"`);
  },

  deleteProject: async (projectId) => {
    await deleteProjectFromDB(projectId).catch(() => {});
    set((s) => ({
      projects: s.projects.filter((p) => p.id !== projectId),
      project: s.project?.id === projectId ? null : s.project,
      view: s.project?.id === projectId ? 'dashboard' : s.view,
    }));
    get().notify('Project deleted');
  },

  saveCurrentProject: async (silent = false) => {
    const proj = get().project;
    if (!proj) return;
    const updated: ProjectData = {
      ...proj,
      updatedAt: Date.now(),
      duration: computeProjectDuration(proj.clips),
    };
    await saveProjectToDB(updated).catch(() => {});
    set((s) => ({
      project: updated,
      projects: s.projects.some((p) => p.id === updated.id)
        ? s.projects.map((p) => (p.id === updated.id ? updated : p))
        : [updated, ...s.projects],
      lastSavedAt: updated.updatedAt,
      isDirty: false,
    }));
    if (!silent) get().notify('Project saved locally');
  },

  importProjectJson: async (raw) => {
    try {
      const parsed = JSON.parse(raw) as ProjectData;
      if (!parsed || !parsed.settings || !Array.isArray(parsed.tracks) || !Array.isArray(parsed.clips)) {
        throw new Error('Invalid project file');
      }
      const now = Date.now();
      const imported: ProjectData = {
        ...parsed,
        id: createId('proj'),
        name: `${parsed.name || 'Imported Project'}`,
        createdAt: now,
        updatedAt: now,
      };
      await saveProjectToDB(imported).catch(() => {});
      set((s) => ({ projects: [imported, ...s.projects] }));
      await get().openProject(imported.id);
      get().notify('Project imported');
      return true;
    } catch {
      get().notify('Could not read project JSON');
      return false;
    }
  },

  setCurrentTime: (time) => {
    const proj = get().project;
    const maxT = proj ? Math.max(proj.duration, 15) : 60;
    set({ currentTime: clamp(time, 0, maxT) });
  },

  setIsPlaying: (playing) => set({ isPlaying: playing }),
  togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),

  stepFrame: (delta) => {
    const proj = get().project;
    const fps = proj?.settings.fps ?? 30;
    const next = get().currentTime + delta / fps;
    get().setCurrentTime(next);
    set({ isPlaying: false });
  },

  setPlaybackRate: (rate) => set({ playbackRate: clamp(rate, 0.25, 4) }),
  setZoom: (zoom) => set({ zoom: clamp(zoom, 16, 280) }),
  setActiveTool: (tool) => set({ activeTool: tool }),
  toggleSnapping: () => set((s) => ({ snapping: !s.snapping })),
  toggleCompareBeforeAfter: () => set((s) => ({ compareBeforeAfter: !s.compareBeforeAfter })),
  toggleSafeZones: () => set((s) => ({ showSafeZones: !s.showSafeZones })),
  setPreviewResolution: (res) => set({ previewResolution: res }),
  setSidebarTab: (tab) => set({ sidebarTab: tab }),
  setInspectorTab: (tab) => set({ inspectorTab: tab }),
  selectClip: (id) => {
    const proj = get().project;
    const clip = proj?.clips.find((c) => c.id === id);
    let nextTab = get().inspectorTab;
    if (clip) {
      if (clip.kind === 'text') nextTab = 'text';
      else if (clip.kind === 'audio') nextTab = 'audio';
      else if (nextTab === 'text') nextTab = 'transform';
    }
    set({ selectedClipId: id, inspectorTab: nextTab });
  },
  selectTrack: (id) => set({ selectedTrackId: id }),
  selectAsset: (id) => set({ selectedAssetId: id }),

  commitHistorySnapshot: () => {
    const proj = get().project;
    if (!proj) return;
    set((s) => ({ past: pushPast(s, proj), future: [] }));
  },

  undo: () => {
    const { past, project, future } = get();
    if (past.length === 0 || !project) return;
    const previous = past[past.length - 1];
    set({
      project: previous,
      past: past.slice(0, -1),
      future: [cloneProject(project), ...future].slice(0, MAX_HISTORY),
      isDirty: true,
    });
    get().notify('Undo');
  },

  redo: () => {
    const { past, project, future } = get();
    if (future.length === 0 || !project) return;
    const next = future[0];
    set({
      project: next,
      past: [...past, cloneProject(project)].slice(-MAX_HISTORY),
      future: future.slice(1),
      isDirty: true,
    });
    get().notify('Redo');
  },

  addMediaAsset: (asset) => {
    const proj = get().project;
    if (!proj) return;
    const updated: ProjectData = {
      ...proj,
      media: [asset, ...proj.media],
      thumbnailUrl: proj.thumbnailUrl || asset.thumbnailUrl,
    };
    set((s) => ({ past: pushPast(s, proj), future: [], project: updated, isDirty: true, selectedAssetId: asset.id }));
  },

  renameMediaAsset: (assetId, name) => {
    const proj = get().project;
    if (!proj || !name.trim()) return;
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: {
        ...proj,
        media: proj.media.map((m) => (m.id === assetId ? { ...m, name: name.trim() } : m)),
      },
      isDirty: true,
    }));
  },

  deleteMediaAsset: (assetId) => {
    const proj = get().project;
    if (!proj) return;
    releaseAssetResources(assetId);
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: {
        ...proj,
        media: proj.media.filter((m) => m.id !== assetId),
        clips: proj.clips.filter((c) => c.assetId !== assetId),
      },
      selectedAssetId: s.selectedAssetId === assetId ? null : s.selectedAssetId,
      isDirty: true,
    }));
    get().notify('Asset removed');
  },

  moveMediaToFolder: (assetId, folder) => {
    const proj = get().project;
    if (!proj) return;
    set({
      project: {
        ...proj,
        media: proj.media.map((m) => (m.id === assetId ? { ...m, folder } : m)),
      },
      isDirty: true,
    });
  },

  addFolder: (name) => {
    const proj = get().project;
    const clean = name.trim();
    if (!proj || !clean || proj.folders.includes(clean)) return;
    set({
      project: { ...proj, folders: [...proj.folders, clean] },
      isDirty: true,
    });
  },

  relinkMediaAsset: (oldAssetId, newAsset) => {
    const proj = get().project;
    if (!proj) return;
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: {
        ...proj,
        media: proj.media.map((m) => (m.id === oldAssetId ? { ...newAsset, id: oldAssetId, missing: false } : m)),
      },
      isDirty: true,
    }));
    get().notify('Media relinked');
  },

  addTrack: (kind) => {
    const proj = get().project;
    if (!proj) return;
    const count = proj.tracks.filter((t) => t.kind === kind).length + 1;
    const label =
      kind === 'video' ? `Video V${count}` : kind === 'overlay' ? `Overlay ${count}` : kind === 'text' ? `Text ${count}` : `Audio A${count}`;
    const newTrack: TimelineTrack = {
      id: createId('track'),
      name: label,
      kind,
      muted: false,
      solo: false,
      locked: false,
      visible: true,
      height: kind === 'video' ? 60 : kind === 'text' ? 42 : 50,
    };
    const nextTracks =
      kind === 'audio' ? [...proj.tracks, newTrack] : [newTrack, ...proj.tracks];
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, tracks: nextTracks },
      isDirty: true,
    }));
  },

  toggleTrackFlag: (trackId, flag) => {
    const proj = get().project;
    if (!proj) return;
    set({
      project: {
        ...proj,
        tracks: proj.tracks.map((t) => (t.id === trackId ? { ...t, [flag]: !t[flag] } : t)),
      },
      isDirty: true,
    });
  },

  deleteTrack: (trackId) => {
    const proj = get().project;
    if (!proj || proj.tracks.length <= 1) return;
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: {
        ...proj,
        tracks: proj.tracks.filter((t) => t.id !== trackId),
        clips: proj.clips.filter((c) => c.trackId !== trackId),
      },
      isDirty: true,
    }));
  },

  addMarker: (label) => {
    const proj = get().project;
    if (!proj) return;
    const time = Number(get().currentTime.toFixed(2));
    const idx = proj.markers.length + 1;
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: {
        ...proj,
        markers: [
          ...proj.markers,
          { id: createId('mk'), time, label: label || `Marker ${idx}`, color: '#E8AA50' },
        ],
      },
      isDirty: true,
    }));
    get().notify(`Marker added at ${time.toFixed(1)}s`);
  },

  deleteMarker: (markerId) => {
    const proj = get().project;
    if (!proj) return;
    set({
      project: { ...proj, markers: proj.markers.filter((m) => m.id !== markerId) },
      isDirty: true,
    });
  },

  addAssetToTimeline: (assetId, targetTrackId, startTime) => {
    const proj = get().project;
    if (!proj) return;
    const asset = proj.media.find((m) => m.id === assetId);
    if (!asset) return;

    const preferredKind: TrackKind = asset.kind === 'audio' ? 'audio' : 'video';
    const track =
      proj.tracks.find((t) => t.id === targetTrackId) ??
      proj.tracks.find((t) => t.kind === preferredKind && !t.locked) ??
      proj.tracks.find((t) => t.kind !== 'text' && !t.locked) ??
      proj.tracks[0];
    if (!track) return;

    const trackClips = proj.clips.filter((c) => c.trackId === track.id);
    const defaultStart =
      startTime !== undefined
        ? Math.max(0, startTime)
        : trackClips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);

    const newClip: TimelineClip = {
      id: createId('clip'),
      trackId: track.id,
      assetId: asset.id,
      name: asset.name,
      kind: asset.kind === 'audio' ? 'audio' : asset.kind === 'video' ? 'video' : 'image',
      startTime: Number(defaultStart.toFixed(2)),
      duration: Math.max(0.5, Number(asset.duration.toFixed(2))),
      sourceStart: 0,
      sourceDuration: Math.max(0.5, Number(asset.duration.toFixed(2))),
      speed: 1,
      reverse: false,
      freezeFrame: false,
      colorTag: asset.kind === 'audio' ? '#31C48D' : asset.kind === 'video' ? '#4F6DF5' : '#6C7CE0',
      transform: { ...DEFAULT_TRANSFORM },
      color: { ...DEFAULT_COLOR_GRADE },
      effects: [],
      audio: { ...DEFAULT_AUDIO },
      transitionIn: { type: 'none', duration: 0.5 },
      transitionOut: { type: 'none', duration: 0.5 },
    };

    const nextClips = [...proj.clips, newClip];
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      selectedClipId: newClip.id,
      isDirty: true,
    }));
    get().notify(`Added "${asset.name}" to ${track.name}`);
  },

  addTextClip: (textPatch, startTime, duration = 4, name = 'Title') => {
    const proj = get().project;
    if (!proj) return;
    const textTrack =
      proj.tracks.find((t) => t.kind === 'text' && !t.locked) ??
      proj.tracks.find((t) => !t.locked) ??
      proj.tracks[0];
    if (!textTrack) return;

    const start = startTime !== undefined ? startTime : get().currentTime;
    const newClip: TimelineClip = {
      id: createId('clip'),
      trackId: textTrack.id,
      name,
      kind: 'text',
      startTime: Number(Math.max(0, start).toFixed(2)),
      duration,
      sourceStart: 0,
      sourceDuration: duration,
      speed: 1,
      reverse: false,
      freezeFrame: false,
      colorTag: '#8B7CFF',
      transform: { ...DEFAULT_TRANSFORM },
      color: { ...DEFAULT_COLOR_GRADE },
      effects: [],
      audio: { ...DEFAULT_AUDIO },
      transitionIn: { type: 'fade-in', duration: 0.35 },
      transitionOut: { type: 'fade-out', duration: 0.35 },
      text: {
        content: 'New Title Text',
        fontFamily: 'Inter',
        fontSize: 64,
        fontWeight: 600,
        color: '#F5F5F5',
        backgroundColor: '#101114',
        backgroundOpacity: 0,
        align: 'center',
        letterSpacing: 1,
        lineHeight: 1.2,
        outlineColor: '#000000',
        outlineWidth: 0,
        shadow: true,
        preset: 'title',
        animation: 'fade',
        ...textPatch,
      },
    };

    const nextClips = [...proj.clips, newClip];
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      selectedClipId: newClip.id,
      inspectorTab: 'text',
      isDirty: true,
    }));
  },

  addGraphicClip: (graphic, name) => {
    const proj = get().project;
    if (!proj) return;
    const track =
      proj.tracks.find((t) => t.kind === 'overlay' && !t.locked) ??
      proj.tracks.find((t) => t.kind === 'video' && !t.locked) ??
      proj.tracks[0];
    if (!track) return;

    const newClip: TimelineClip = {
      id: createId('clip'),
      trackId: track.id,
      name,
      kind: 'graphic',
      startTime: Number(get().currentTime.toFixed(2)),
      duration: 4,
      sourceStart: 0,
      sourceDuration: 4,
      speed: 1,
      reverse: false,
      freezeFrame: false,
      colorTag: '#E8AA50',
      transform: { ...DEFAULT_TRANSFORM },
      color: { ...DEFAULT_COLOR_GRADE },
      effects: [],
      audio: { ...DEFAULT_AUDIO },
      transitionIn: { type: 'fade-in', duration: 0.3 },
      transitionOut: { type: 'fade-out', duration: 0.3 },
      graphic,
    };

    const nextClips = [...proj.clips, newClip];
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      selectedClipId: newClip.id,
      inspectorTab: 'transform',
      isDirty: true,
    }));
  },

  addAdjustmentLayer: () => {
    const proj = get().project;
    if (!proj) return;
    const track =
      proj.tracks.find((t) => t.kind === 'overlay' && !t.locked) ?? proj.tracks[0];
    if (!track) return;
    const newClip: TimelineClip = {
      id: createId('clip'),
      trackId: track.id,
      name: 'Adjustment Layer',
      kind: 'adjustment',
      startTime: Number(get().currentTime.toFixed(2)),
      duration: 5,
      sourceStart: 0,
      sourceDuration: 5,
      speed: 1,
      reverse: false,
      freezeFrame: false,
      colorTag: '#E8AA50',
      transform: { ...DEFAULT_TRANSFORM },
      color: { ...DEFAULT_COLOR_GRADE },
      effects: [],
      audio: { ...DEFAULT_AUDIO },
      transitionIn: { type: 'none', duration: 0 },
      transitionOut: { type: 'none', duration: 0 },
    };
    const nextClips = [...proj.clips, newClip];
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      selectedClipId: newClip.id,
      inspectorTab: 'color',
      isDirty: true,
    }));
    get().notify('Adjustment Layer added');
  },

  moveClip: (clipId, startTime, targetTrackId) => {
    const proj = get().project;
    if (!proj) return;
    const clip = proj.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const srcTrack = proj.tracks.find((t) => t.id === clip.trackId);
    if (srcTrack?.locked) return;

    const nextTrackId = targetTrackId ?? clip.trackId;
    const dstTrack = proj.tracks.find((t) => t.id === nextTrackId);
    if (dstTrack?.locked) return;

    let snappedStart = Math.max(0, startTime);
    if (get().snapping) {
      const snapPoints = [0, get().currentTime, ...proj.markers.map((m) => m.time)];
      for (const other of proj.clips) {
        if (other.id === clipId) continue;
        snapPoints.push(other.startTime, other.startTime + other.duration);
      }
      const threshold = 10 / get().zoom;
      for (const pt of snapPoints) {
        if (Math.abs(snappedStart - pt) < threshold) {
          snappedStart = pt;
          break;
        }
        if (Math.abs(snappedStart + clip.duration - pt) < threshold) {
          snappedStart = Math.max(0, pt - clip.duration);
          break;
        }
      }
    }

    const nextClips = proj.clips.map((c) =>
      c.id === clipId
        ? { ...c, startTime: Number(snappedStart.toFixed(3)), trackId: nextTrackId }
        : c
    );
    set({
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      isDirty: true,
    });
  },

  trimClip: (clipId, edge, deltaSec, ripple = false) => {
    const proj = get().project;
    if (!proj) return;
    const clip = proj.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = proj.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    const minDur = 0.25;
    let nextClips: TimelineClip[];

    if (edge === 'left') {
      const maxDelta = clip.duration - minDur;
      const clampedDelta = clamp(deltaSec, -clip.startTime, maxDelta);
      const newStart = clip.startTime + clampedDelta;
      const newDur = clip.duration - clampedDelta;
      const newSourceStart = Math.max(0, clip.sourceStart + clampedDelta * clip.speed);

      nextClips = proj.clips.map((c) => {
        if (c.id === clipId) {
          return {
            ...c,
            startTime: Number(newStart.toFixed(3)),
            duration: Number(newDur.toFixed(3)),
            sourceStart: Number(newSourceStart.toFixed(3)),
          };
        }
        if (ripple && c.trackId === clip.trackId && c.startTime > clip.startTime) {
          return { ...c, startTime: Math.max(0, Number((c.startTime - clampedDelta).toFixed(3))) };
        }
        return c;
      });
    } else {
      const newDur = Math.max(minDur, clip.duration + deltaSec);
      const actualDelta = newDur - clip.duration;
      nextClips = proj.clips.map((c) => {
        if (c.id === clipId) {
          return { ...c, duration: Number(newDur.toFixed(3)) };
        }
        if (ripple && c.trackId === clip.trackId && c.startTime >= clip.startTime + clip.duration - 0.05) {
          return { ...c, startTime: Math.max(0, Number((c.startTime + actualDelta).toFixed(3))) };
        }
        return c;
      });
    }

    set({
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      isDirty: true,
    });
  },

  splitClipAt: (clipId, splitTime) => {
    const proj = get().project;
    if (!proj) return;
    const clip = proj.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = proj.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    if (splitTime <= clip.startTime + 0.1 || splitTime >= clip.startTime + clip.duration - 0.1) {
      return;
    }

    const leftDur = Number((splitTime - clip.startTime).toFixed(3));
    const rightDur = Number((clip.duration - leftDur).toFixed(3));

    const leftClip: TimelineClip = {
      ...cloneProject({ ...proj, clips: [clip] }).clips[0],
      duration: leftDur,
      transitionOut: { type: 'none', duration: 0 },
    };

    const rightClip: TimelineClip = {
      ...cloneProject({ ...proj, clips: [clip] }).clips[0],
      id: createId('clip'),
      startTime: Number(splitTime.toFixed(3)),
      duration: rightDur,
      sourceStart: Number((clip.sourceStart + leftDur * clip.speed).toFixed(3)),
      transitionIn: { type: 'none', duration: 0 },
    };

    const nextClips = proj.clips.flatMap((c) => (c.id === clipId ? [leftClip, rightClip] : [c]));
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips },
      selectedClipId: rightClip.id,
      isDirty: true,
    }));
    get().notify('Clip split');
  },

  splitAtPlayhead: () => {
    const proj = get().project;
    if (!proj) return;
    const t = get().currentTime;
    const selectedId = get().selectedClipId;
    const target =
      (selectedId && proj.clips.find((c) => c.id === selectedId && t > c.startTime + 0.1 && t < c.startTime + c.duration - 0.1)) ||
      proj.clips.find((c) => t > c.startTime + 0.1 && t < c.startTime + c.duration - 0.1);
    if (!target) {
      get().notify('Move playhead inside a clip to split');
      return;
    }
    get().splitClipAt(target.id, t);
  },

  duplicateSelectedClip: () => {
    const proj = get().project;
    const id = get().selectedClipId;
    if (!proj || !id) return;
    const clip = proj.clips.find((c) => c.id === id);
    if (!clip) return;
    const dup: TimelineClip = {
      ...JSON.parse(JSON.stringify(clip)),
      id: createId('clip'),
      startTime: Number((clip.startTime + clip.duration).toFixed(3)),
    };
    const nextClips = [...proj.clips, dup];
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      selectedClipId: dup.id,
      isDirty: true,
    }));
    get().notify('Clip duplicated');
  },

  copySelectedClip: () => {
    const proj = get().project;
    const id = get().selectedClipId;
    if (!proj || !id) return;
    const clip = proj.clips.find((c) => c.id === id);
    if (!clip) return;
    set({ clipboardClip: JSON.parse(JSON.stringify(clip)) });
    get().notify('Clip copied');
  },

  pasteClipAtPlayhead: () => {
    const proj = get().project;
    const cb = get().clipboardClip;
    if (!proj || !cb) return;
    const pasted: TimelineClip = {
      ...JSON.parse(JSON.stringify(cb)),
      id: createId('clip'),
      startTime: Number(get().currentTime.toFixed(3)),
    };
    const nextClips = [...proj.clips, pasted];
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      selectedClipId: pasted.id,
      isDirty: true,
    }));
    get().notify('Clip pasted');
  },

  deleteClip: (clipId, ripple = false) => {
    const proj = get().project;
    if (!proj) return;
    const target = proj.clips.find((c) => c.id === clipId);
    if (!target) return;
    const track = proj.tracks.find((t) => t.id === target.trackId);
    if (track?.locked) return;

    const nextClips = proj.clips
      .filter((c) => c.id !== clipId)
      .map((c) => {
        if (ripple && c.trackId === target.trackId && c.startTime > target.startTime) {
          return { ...c, startTime: Math.max(0, Number((c.startTime - target.duration).toFixed(3))) };
        }
        return c;
      });

    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      selectedClipId: s.selectedClipId === clipId ? null : s.selectedClipId,
      isDirty: true,
    }));
  },

  deleteSelectedClip: (ripple = false) => {
    const id = get().selectedClipId;
    if (id) get().deleteClip(id, ripple);
  },

  updateClip: (clipId, updater, pushHistory = false) => {
    const proj = get().project;
    if (!proj) return;
    const nextClips = proj.clips.map((c) => (c.id === clipId ? updater(c) : c));
    set((s) => ({
      past: pushHistory ? pushPast(s, proj) : s.past,
      future: pushHistory ? [] : s.future,
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      isDirty: true,
    }));
  },

  updateClipTransform: (clipId, patch) => {
    get().updateClip(clipId, (c) => ({ ...c, transform: { ...c.transform, ...patch } }));
  },

  addKeyframeAtPlayhead: (clipId, prop, value) => {
    const proj = get().project;
    if (!proj) return;
    const clip = proj.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const localTime = clamp(get().currentTime - clip.startTime, 0, clip.duration);
    const existing = clip.transform.keyframes[prop] ?? [];
    const withoutNear = existing.filter((k) => Math.abs(k.time - localTime) > 0.08);
    const nextKf: Keyframe = {
      id: createId('kf'),
      time: Number(localTime.toFixed(2)),
      value,
      easing: 'ease-in-out',
    };
    const nextList = [...withoutNear, nextKf].sort((a, b) => a.time - b.time);
    get().updateClip(
      clipId,
      (c) => ({
        ...c,
        transform: {
          ...c.transform,
          keyframes: { ...c.transform.keyframes, [prop]: nextList },
        },
      }),
      true
    );
    get().notify(`Keyframe added (${prop})`);
  },

  updateClipColor: (clipId, patch) => {
    get().updateClip(clipId, (c) => ({ ...c, color: { ...c.color, ...patch } }));
  },

  resetClipColor: (clipId) => {
    get().updateClip(clipId, (c) => ({ ...c, color: { ...DEFAULT_COLOR_GRADE } }), true);
    get().notify('Color reset');
  },

  addEffectToClip: (clipId, type, name, amount = 45) => {
    get().updateClip(
      clipId,
      (c) => ({
        ...c,
        effects: [
          ...c.effects,
          {
            id: createId('fx'),
            type,
            name,
            enabled: true,
            amount,
            ...(type === 'chroma-key' ? { color: '#00FF00', tolerance: 42 } : {}),
          },
        ],
      }),
      true
    );
    get().notify(`Applied ${name}`);
  },

  updateEffectOnClip: (clipId, effectId, patch) => {
    get().updateClip(clipId, (c) => ({
      ...c,
      effects: c.effects.map((f) => (f.id === effectId ? { ...f, ...patch } : f)),
    }));
  },

  removeEffectFromClip: (clipId, effectId) => {
    get().updateClip(
      clipId,
      (c) => ({ ...c, effects: c.effects.filter((f) => f.id !== effectId) }),
      true
    );
  },

  applyTransition: (clipId, edge, type, duration) => {
    get().updateClip(
      clipId,
      (c) => ({
        ...c,
        transitionIn: edge === 'in' ? { type, duration } : c.transitionIn,
        transitionOut: edge === 'out' ? { type, duration } : c.transitionOut,
      }),
      true
    );
    get().notify(`Transition ${edge === 'in' ? 'In' : 'Out'} set`);
  },

  importSrtCaptions: (items) => {
    const proj = get().project;
    if (!proj || items.length === 0) return;
    const textTrack =
      proj.tracks.find((t) => t.kind === 'text' && !t.locked) ?? proj.tracks[0];
    if (!textTrack) return;

    const newClips: TimelineClip[] = items.map((item, idx) => ({
      id: createId('cap'),
      trackId: textTrack.id,
      name: `Caption ${idx + 1}`,
      kind: 'text',
      startTime: item.startTime,
      duration: item.duration,
      sourceStart: 0,
      sourceDuration: item.duration,
      speed: 1,
      reverse: false,
      freezeFrame: false,
      colorTag: '#8B7CFF',
      transform: { ...DEFAULT_TRANSFORM, y: Math.round(proj.settings.height * 0.36) },
      color: { ...DEFAULT_COLOR_GRADE },
      effects: [],
      audio: { ...DEFAULT_AUDIO },
      transitionIn: { type: 'fade-in', duration: 0.15 },
      transitionOut: { type: 'fade-out', duration: 0.15 },
      text: {
        content: item.text,
        fontFamily: 'Inter',
        fontSize: Math.round(proj.settings.height * 0.04),
        fontWeight: 500,
        color: '#F5F5F5',
        backgroundColor: '#101114',
        backgroundOpacity: 0.78,
        align: 'center',
        letterSpacing: 0,
        lineHeight: 1.3,
        outlineColor: '#000000',
        outlineWidth: 0,
        shadow: false,
        preset: 'caption',
        animation: 'none',
      },
    }));

    const nextClips = [...proj.clips, ...newClips];
    set((s) => ({
      past: pushPast(s, proj),
      future: [],
      project: { ...proj, clips: nextClips, duration: computeProjectDuration(nextClips) },
      isDirty: true,
    }));
    get().notify(`Imported ${newClips.length} captions`);
  },
}));
