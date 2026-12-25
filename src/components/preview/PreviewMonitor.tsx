import { useEffect, useRef } from 'react';
import {
  Camera,
  Columns2,
  Grid,
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
} from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { renderFrameToCanvas } from '../../engine/renderEngine';
import { getCachedAudio, getCachedVideo } from '../../engine/mediaProcessor';
import { formatTimecode } from '../../utils/time';
import { triggerBlobDownload } from '../../engine/exportEngine';

export function PreviewMonitor() {
  const {
    project,
    currentTime,
    isPlaying,
    playbackRate,
    compareBeforeAfter,
    showSafeZones,
    previewResolution,
    selectedClipId,
    setCurrentTime,
    setIsPlaying,
    togglePlay,
    stepFrame,
    setPlaybackRate,
    toggleCompareBeforeAfter,
    toggleSafeZones,
    setPreviewResolution,
    notify,
  } = useEditorStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  // Playback loop advancing playhead & synchronizing active HTML5 media
  useEffect(() => {
    if (!isPlaying || !project) {
      // Pause all cached video/audio elements when stopped
      if (project) {
        for (const asset of project.media) {
          if (asset.kind === 'video') {
            const v = getCachedVideo(asset);
            if (v && !v.paused) v.pause();
          } else if (asset.kind === 'audio') {
            const a = getCachedAudio(asset);
            if (a && !a.paused) a.pause();
          }
        }
      }
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastFrameRef.current = performance.now();
    const maxEnd = Math.max(
      project.duration,
      project.clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0)
    );

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000) * playbackRate;
      lastFrameRef.current = now;
      const state = useEditorStore.getState();
      const nextTime = state.currentTime + dt;

      if (nextTime >= maxEnd) {
        setCurrentTime(0);
        setIsPlaying(false);
        return;
      }
      setCurrentTime(nextTime);

      // Sync audio/video elements
      if (state.project) {
        const hasAudioSolo = state.project.tracks.some((t) => t.kind === 'audio' && t.solo);
        for (const asset of state.project.media) {
          if (asset.kind !== 'audio' && asset.kind !== 'video') continue;
          const activeClip = state.project.clips.find(
            (c) => c.assetId === asset.id && nextTime >= c.startTime && nextTime < c.startTime + c.duration
          );
          const el = asset.kind === 'video' ? getCachedVideo(asset) : getCachedAudio(asset);
          if (!el) continue;

          if (!activeClip) {
            if (!el.paused) el.pause();
            continue;
          }

          const track = state.project.tracks.find((t) => t.id === activeClip.trackId);
          const muted = Boolean(
            activeClip.audio.muted ||
              track?.muted ||
              (hasAudioSolo && !track?.solo)
          );
          el.muted = muted;
          el.volume = Math.max(0, Math.min(1, activeClip.audio.volume));
          el.playbackRate = Math.max(0.25, Math.min(4, activeClip.speed * playbackRate));

          const targetMediaTime = Math.max(
            0,
            activeClip.sourceStart + (nextTime - activeClip.startTime) * activeClip.speed
          );
          if (Math.abs(el.currentTime - targetMediaTime) > 0.35) {
            try {
              el.currentTime = targetMediaTime;
            } catch {
              // ignore unseekable state
            }
          }
          if (el.paused) {
            el.play().catch(() => {});
          }
        }
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, playbackRate, project, setCurrentTime, setIsPlaying]);

  // Draw current frame whenever state updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !project) return;
    const scale = previewResolution === 'full' ? 1 : previewResolution === 'half' ? 0.5 : 0.35;
    const targetW = Math.max(320, Math.round(project.settings.width * scale));
    const targetH = Math.max(180, Math.round(project.settings.height * scale));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderFrameToCanvas(ctx, project, currentTime, {
      compareBeforeAfter,
      showSafeZones,
      selectedClipId,
      isPlaying,
    });
  }, [project, currentTime, compareBeforeAfter, showSafeZones, previewResolution, selectedClipId, isPlaying]);

  // Trigger a redraw shortly after images/videos decode asynchronously
  useEffect(() => {
    if (!project) return;
    const timer = setInterval(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderFrameToCanvas(ctx, project, useEditorStore.getState().currentTime, {
        compareBeforeAfter: useEditorStore.getState().compareBeforeAfter,
        showSafeZones: useEditorStore.getState().showSafeZones,
        isPlaying: useEditorStore.getState().isPlaying,
      });
    }, 350);
    return () => clearInterval(timer);
  }, [project]);

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen().catch(() => {});
    }
  };

  const handleSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas || !project) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      triggerBlobDownload(blob, `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-frame.png`);
      notify('Frame snapshot saved');
    }, 'image/png');
  };

  if (!project) return null;

  const totalEnd = Math.max(
    project.duration,
    project.clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0)
  );

  return (
    <div ref={containerRef} className="flex-1 min-w-0 flex flex-col bg-[#101114] overflow-hidden">
      {/* Canvas viewport */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 overflow-hidden relative">
        <div
          className="relative max-w-full max-h-full border border-[#2A2E36] bg-black overflow-hidden flex items-center justify-center"
          style={{
            aspectRatio: `${project.settings.width} / ${project.settings.height}`,
            maxHeight: '100%',
            maxWidth: '100%',
          }}
        >
          <canvas
            id="kronium-preview-canvas"
            ref={canvasRef}
            onClick={togglePlay}
            className="w-full h-full object-contain block cursor-pointer"
          />
          {project.clips.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6 bg-black/50">
              <p className="text-[13px] font-medium text-[#F5F5F5]">Empty Sequence</p>
              <p className="text-[11px] text-[#9298A3] mt-1">
                Import media or add a title to begin editing.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Transport controls bar */}
      <div className="shrink-0 border-t border-[#2A2E36] bg-[#17191E] px-2 sm:px-3 py-1.5 sm:py-0 sm:h-11 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        {/* Timecode */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 sm:min-w-[165px]">
          <span className="font-mono text-[11px] sm:text-[12px] font-semibold text-[#8B7CFF] tabular-nums">
            {formatTimecode(currentTime, project.settings.fps)}
          </span>
          <span className="text-[#2A2E36] hidden sm:inline">/</span>
          <span className="font-mono text-[11px] text-[#9298A3] tabular-nums hidden sm:inline">
            {formatTimecode(totalEnd, project.settings.fps)}
          </span>
        </div>

        {/* Center transport buttons */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            onClick={() => setCurrentTime(0)}
            title="Start (Home)"
            className="w-7 h-7 flex items-center justify-center rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => stepFrame(-1)}
            title="Previous Frame (Left)"
            className="w-7 h-7 flex items-center justify-center rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
          >
            <StepBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={togglePlay}
            title="Play / Pause (Space)"
            className="w-8 h-8 mx-1 flex items-center justify-center rounded-full bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
          </button>
          <button
            onClick={() => stepFrame(1)}
            title="Next Frame (Right)"
            className="w-7 h-7 flex items-center justify-center rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setCurrentTime(totalEnd)}
            title="End (End)"
            className="w-7 h-7 flex items-center justify-center rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right monitor options */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 sm:min-w-[165px] justify-end">
          <select
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
            title="Playback Speed"
            className="h-6 px-1 sm:px-1.5 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] font-mono tabular-nums text-[#F5F5F5] cursor-pointer"
          >
            {[0.25, 0.5, 1, 1.5, 2].map((r) => (
              <option key={r} value={r}>
                {r}×
              </option>
            ))}
          </select>

          <select
            value={previewResolution}
            onChange={(e) => setPreviewResolution(e.target.value as 'full' | 'half' | 'quarter')}
            title="Preview Resolution"
            className="hidden sm:block h-6 px-1.5 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] text-[#F5F5F5] cursor-pointer"
          >
            <option value="full">Full</option>
            <option value="half">1/2</option>
            <option value="quarter">1/4</option>
          </select>

          <button
            onClick={toggleCompareBeforeAfter}
            title="Before / After Color Compare"
            className={`w-7 h-7 flex items-center justify-center rounded-[4px] cursor-pointer transition-colors ${
              compareBeforeAfter
                ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]'
                : 'text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={toggleSafeZones}
            title="Safe Area Guides"
            className={`hidden sm:flex w-7 h-7 items-center justify-center rounded-[4px] cursor-pointer transition-colors ${
              showSafeZones
                ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]'
                : 'text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleSnapshot}
            title="Capture Frame Snapshot (PNG)"
            className="hidden sm:flex w-7 h-7 items-center justify-center rounded-[4px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleFullscreen}
            title="Toggle Fullscreen"
            className="w-7 h-7 flex items-center justify-center rounded-[4px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
