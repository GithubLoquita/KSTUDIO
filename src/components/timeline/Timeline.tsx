import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Flag,
  Lock,
  Magnet,
  Minus,
  MousePointer2,
  Plus,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { TimelineClip, ToolType, TrackKind } from '../../types/editor';
import { formatShortTime } from '../../utils/time';

const DESKTOP_TRACK_HEADER_WIDTH = 164;
const MOBILE_TRACK_HEADER_WIDTH = 104;

interface DragState {
  mode: 'move' | 'trim-left' | 'trim-right';
  clipId: string;
  startX: number;
  startY: number;
  initialStart: number;
  initialDur: number;
  initialTrackId: string;
}

export function Timeline() {
  const {
    project,
    currentTime,
    zoom,
    activeTool,
    snapping,
    selectedClipId,
    setCurrentTime,
    setZoom,
    setActiveTool,
    toggleSnapping,
    selectClip,
    addTrack,
    toggleTrackFlag,
    addMarker,
    deleteMarker,
    moveClip,
    trimClip,
    splitClipAt,
    splitAtPlayhead,
    duplicateSelectedClip,
    deleteSelectedClip,
    addAssetToTimeline,
    commitHistorySnapshot,
  } = useEditorStore();

  const scrollRef = useRef<HTMLDivElement>(null);
  const tracksAreaRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [isCompact, setIsCompact] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsCompact(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const TRACK_HEADER_WIDTH = isCompact ? MOBILE_TRACK_HEADER_WIDTH : DESKTOP_TRACK_HEADER_WIDTH;

  const totalDuration = useMemo(() => {
    if (!project) return 30;
    const maxClip = project.clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
    return Math.max(project.duration, maxClip + 12, 30);
  }, [project]);

  const timelineWidth = Math.max(900, Math.ceil(totalDuration * zoom));

  const rulerStep = useMemo(() => {
    if (zoom >= 130) return 1;
    if (zoom >= 65) return 2;
    if (zoom >= 32) return 5;
    return 10;
  }, [zoom]);

  const rulerTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let t = 0; t <= totalDuration; t += rulerStep) ticks.push(t);
    return ticks;
  }, [totalDuration, rulerStep]);

  if (!project) return null;

  const assetMap = new Map(project.media.map((m) => [m.id, m]));

  const xToTime = (clientX: number): number => {
    const el = scrollRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft - TRACK_HEADER_WIDTH;
    return Math.max(0, x / zoom);
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrubbing(true);
    setCurrentTime(xToTime(e.clientX));
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbing) return;
    setCurrentTime(xToTime(e.clientX));
  };

  const handleRulerPointerUp = () => {
    setScrubbing(false);
  };

  const startClipDrag = (
    e: React.PointerEvent,
    clip: TimelineClip,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => {
    e.stopPropagation();
    if (activeTool === 'razor' && mode === 'move') {
      const clickTime = xToTime(e.clientX);
      splitClipAt(clip.id, clickTime);
      return;
    }
    const track = project.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    selectClip(clip.id);
    commitHistorySnapshot();
    setDragState({
      mode,
      clipId: clip.id,
      startX: e.clientX,
      startY: e.clientY,
      initialStart: clip.startTime,
      initialDur: clip.duration,
      initialTrackId: clip.trackId,
    });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleClipPointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const deltaSec = (e.clientX - dragState.startX) / zoom;

    if (dragState.mode === 'move') {
      let targetTrackId = dragState.initialTrackId;
      if (tracksAreaRef.current) {
        const rect = tracksAreaRef.current.getBoundingClientRect();
        const relY = e.clientY - rect.top;
        let acc = 0;
        for (const t of project.tracks) {
          if (relY >= acc && relY <= acc + t.height) {
            targetTrackId = t.id;
            break;
          }
          acc += t.height;
        }
      }
      moveClip(dragState.clipId, Math.max(0, dragState.initialStart + deltaSec), targetTrackId);
    } else if (dragState.mode === 'trim-left') {
      const clip = project.clips.find((c) => c.id === dragState.clipId);
      if (!clip) return;
      const desiredStart = Math.max(0, dragState.initialStart + deltaSec);
      const stepDelta = desiredStart - clip.startTime;
      trimClip(dragState.clipId, 'left', stepDelta, activeTool === 'ripple');
    } else if (dragState.mode === 'trim-right') {
      const clip = project.clips.find((c) => c.id === dragState.clipId);
      if (!clip) return;
      const desiredDur = Math.max(0.25, dragState.initialDur + deltaSec);
      const stepDelta = desiredDur - clip.duration;
      trimClip(dragState.clipId, 'right', stepDelta, activeTool === 'ripple');
    }
  };

  const endClipDrag = () => {
    setDragState(null);
  };

  const handleTrackDrop = (e: React.DragEvent<HTMLDivElement>, trackId: string) => {
    e.preventDefault();
    const assetId = e.dataTransfer.getData('application/kronium-asset');
    if (assetId) {
      const dropTime = xToTime(e.clientX);
      addAssetToTimeline(assetId, trackId, dropTime);
    }
  };

  const tools: { id: ToolType; label: string; key: string; icon: React.ReactNode }[] = [
    { id: 'select', label: 'Select', key: 'V', icon: <MousePointer2 className="w-3.5 h-3.5" /> },
    { id: 'razor', label: 'Razor', key: 'C', icon: <Scissors className="w-3.5 h-3.5" /> },
    { id: 'ripple', label: 'Ripple', key: 'B', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="h-[205px] sm:h-[245px] lg:h-[290px] shrink-0 bg-[#17191E] border-t border-[#2A2E36] flex flex-col select-none">
      {/* Timeline Toolbar */}
      <div className="h-9 px-2 sm:px-3 border-b border-[#2A2E36] flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0">
          {tools.map((tool) => (
            <button
              key={tool.id}
              onClick={() => setActiveTool(tool.id)}
              title={`${tool.label} (${tool.key})`}
              className={`h-6 px-2 flex items-center gap-1.5 rounded-[4px] text-[11px] font-medium transition-colors cursor-pointer ${
                activeTool === tool.id
                  ? 'bg-[#8B7CFF] text-[#101114]'
                  : 'text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026]'
              }`}
            >
              {tool.icon}
              <span>{tool.label}</span>
            </button>
          ))}

          <span className="w-px h-4 bg-[#2A2E36] mx-1.5" />

          <button
            onClick={splitAtPlayhead}
            title="Split clip at playhead (S)"
            className="h-6 px-2 flex items-center gap-1 rounded-[4px] text-[11px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
          >
            <Scissors className="w-3 h-3" />
            <span>Split</span>
          </button>
          <button
            onClick={duplicateSelectedClip}
            disabled={!selectedClipId}
            title="Duplicate selected clip"
            className="h-6 px-2 flex items-center gap-1 rounded-[4px] text-[11px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] disabled:opacity-40 cursor-pointer"
          >
            <Copy className="w-3 h-3" />
          </button>
          <button
            onClick={() => deleteSelectedClip(activeTool === 'ripple')}
            disabled={!selectedClipId}
            title="Delete selected clip (Del)"
            className="h-6 px-2 flex items-center gap-1 rounded-[4px] text-[11px] text-[#9298A3] hover:text-[#F05A5B] hover:bg-[#1D2026] disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
          <button
            onClick={() => addMarker()}
            title="Add timeline marker (M)"
            className="h-6 px-2 flex items-center gap-1 rounded-[4px] text-[11px] text-[#9298A3] hover:text-[#E8AA50] hover:bg-[#1D2026] cursor-pointer"
          >
            <Flag className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={toggleSnapping}
            title="Toggle magnetic snapping"
            className={`h-6 px-2 flex items-center gap-1 rounded-[4px] text-[11px] font-medium cursor-pointer transition-colors ${
              snapping
                ? 'bg-[#8B7CFF]/18 text-[#8B7CFF]'
                : 'text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026]'
            }`}
          >
            <Magnet className="w-3 h-3" />
            <span>Snap</span>
          </button>

          <span className="w-px h-4 bg-[#2A2E36]" />

          <div className="flex items-center gap-1">
            {(['video', 'audio', 'text'] as TrackKind[]).map((kind) => (
              <button
                key={kind}
                onClick={() => addTrack(kind)}
                className="h-6 px-1.5 flex items-center gap-0.5 rounded-[4px] text-[11px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer capitalize"
                title={`Add ${kind} track`}
              >
                <Plus className="w-3 h-3" />
                {kind}
              </button>
            ))}
          </div>

          <span className="w-px h-4 bg-[#2A2E36]" />

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setZoom(zoom - 16)}
              title="Zoom out (-)"
              className="p-1 text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={16}
              max={240}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-20 h-1 cursor-pointer"
            />
            <button
              onClick={() => setZoom(zoom + 16)}
              title="Zoom in (+)"
              className="p-1 text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Multitrack Scroll Area */}
      <div ref={scrollRef} className="flex-1 overflow-auto relative bg-[#101114]">
        <div style={{ width: TRACK_HEADER_WIDTH + timelineWidth }} className="min-h-full relative">
          {/* Ruler row */}
          <div className="sticky top-0 z-20 flex h-7 bg-[#17191E] border-b border-[#2A2E36]">
            <div
              style={{ width: TRACK_HEADER_WIDTH }}
              className="sticky left-0 z-30 shrink-0 bg-[#17191E] border-r border-[#2A2E36] px-3 flex items-center justify-between text-[10px] font-medium text-[#9298A3]"
            >
              <span>Tracks</span>
              <span className="font-mono tabular-nums">{project.settings.fps} fps</span>
            </div>

            <div
              className="relative flex-1 cursor-ew-resize touch-none"
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
            >
              {rulerTicks.map((t) => (
                <div
                  key={t}
                  style={{ left: t * zoom }}
                  className="absolute top-0 bottom-0 border-l border-[#2A2E36]"
                >
                  <span className="text-[10px] font-mono tabular-nums text-[#9298A3] pl-1 leading-none pt-1 block">
                    {formatShortTime(t)}
                  </span>
                </div>
              ))}

              {/* Timeline markers */}
              {project.markers.map((mk) => (
                <button
                  key={mk.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentTime(mk.time);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    deleteMarker(mk.id);
                  }}
                  title={`${mk.label} (${mk.time.toFixed(1)}s) — Right-click to remove`}
                  style={{ left: mk.time * zoom }}
                  className="absolute top-0 -translate-x-1/2 w-3 h-4 flex items-start justify-center cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-b-[2px]"
                    style={{ backgroundColor: mk.color }}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Tracks Container */}
          <div ref={tracksAreaRef} className="relative">
            {project.tracks.map((track) => {
              const trackClips = project.clips.filter((c) => c.trackId === track.id);
              return (
                <div
                  key={track.id}
                  style={{ height: track.height }}
                  className="flex border-b border-[#2A2E36]/70"
                >
                  {/* Sticky Track Header */}
                  <div
                    style={{ width: TRACK_HEADER_WIDTH }}
                    className="sticky left-0 z-10 shrink-0 bg-[#17191E] border-r border-[#2A2E36] px-2.5 flex items-center justify-between gap-1"
                  >
                    <span className="text-[11px] font-medium text-[#F5F5F5] truncate">
                      {track.name}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {track.kind !== 'audio' ? (
                        <button
                          onClick={() => toggleTrackFlag(track.id, 'visible')}
                          title={track.visible ? 'Hide track' : 'Show track'}
                          className={`p-1 rounded-[3px] cursor-pointer ${
                            track.visible ? 'text-[#9298A3] hover:text-[#F5F5F5]' : 'text-[#E8AA50]'
                          }`}
                        >
                          {track.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      ) : (
                        <button
                          onClick={() => toggleTrackFlag(track.id, 'muted')}
                          title={track.muted ? 'Unmute' : 'Mute'}
                          className={`p-1 rounded-[3px] cursor-pointer ${
                            track.muted ? 'text-[#F05A5B]' : 'text-[#9298A3] hover:text-[#F5F5F5]'
                          }`}
                        >
                          {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        </button>
                      )}
                      <button
                        onClick={() => toggleTrackFlag(track.id, 'solo')}
                        title="Solo track"
                        className={`px-1 h-4 text-[9px] font-semibold rounded-[3px] cursor-pointer ${
                          track.solo
                            ? 'bg-[#E8AA50] text-[#101114]'
                            : 'text-[#9298A3] hover:text-[#F5F5F5]'
                        }`}
                      >
                        S
                      </button>
                      <button
                        onClick={() => toggleTrackFlag(track.id, 'locked')}
                        title={track.locked ? 'Unlock track' : 'Lock track'}
                        className={`p-1 rounded-[3px] cursor-pointer ${
                          track.locked ? 'text-[#8B7CFF]' : 'text-[#9298A3] hover:text-[#F5F5F5]'
                        }`}
                      >
                        {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>

                  {/* Track Lane */}
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleTrackDrop(e, track.id)}
                    onClick={() => selectClip(null)}
                    className={`relative flex-1 ${
                      track.locked ? 'bg-[#101114]/90 opacity-65' : 'bg-[#121418]'
                    }`}
                  >
                    {trackClips.map((clip) => {
                      const selected = selectedClipId === clip.id;
                      const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
                      const widthPx = Math.max(18, clip.duration * zoom);
                      const leftPx = clip.startTime * zoom;
                      const hasPeaks = asset?.waveformPeaks && asset.waveformPeaks.length > 0;

                      return (
                        <div
                          key={clip.id}
                          style={{
                            left: leftPx,
                            width: widthPx,
                            backgroundColor:
                              clip.kind === 'audio'
                                ? 'rgba(49,196,141,0.22)'
                                : clip.kind === 'text'
                                ? 'rgba(139,124,255,0.26)'
                                : clip.kind === 'graphic' || clip.kind === 'adjustment'
                                ? 'rgba(232,170,80,0.24)'
                                : 'rgba(79,109,245,0.28)',
                            borderColor: selected
                              ? '#8B7CFF'
                              : clip.kind === 'audio'
                              ? 'rgba(49,196,141,0.5)'
                              : clip.kind === 'text'
                              ? 'rgba(139,124,255,0.5)'
                              : 'rgba(255,255,255,0.16)',
                          }}
                          onPointerDown={(e) => startClipDrag(e, clip, 'move')}
                          onPointerMove={handleClipPointerMove}
                          onPointerUp={endClipDrag}
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute top-1 bottom-1 rounded-[4px] border overflow-hidden group ${
                            activeTool === 'razor' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                          } ${selected ? 'ring-1 ring-[#8B7CFF] z-10' : ''}`}
                        >
                          {/* Background thumbnail strip for video/image */}
                          {asset?.thumbnailUrl && clip.kind !== 'audio' && (
                            <div
                              className="absolute inset-0 opacity-30 bg-repeat-x bg-contain pointer-events-none"
                              style={{ backgroundImage: `url(${asset.thumbnailUrl})` }}
                            />
                          )}

                          {/* Waveform bars for audio */}
                          {hasPeaks && clip.kind === 'audio' && (
                            <div className="absolute inset-0 flex items-center gap-[1px] px-1 opacity-70 pointer-events-none">
                              {asset!.waveformPeaks!.slice(0, Math.min(80, Math.floor(widthPx / 3))).map((pk, idx) => (
                                <div
                                  key={idx}
                                  className="flex-1 bg-[#31C48D] rounded-[1px]"
                                  style={{ height: `${Math.max(12, pk * 82)}%` }}
                                />
                              ))}
                            </div>
                          )}

                          {/* Transition indicator badges */}
                          {clip.transitionIn.type !== 'none' && (
                            <div
                              title={`In: ${clip.transitionIn.type}`}
                              style={{ width: Math.min(widthPx * 0.4, clip.transitionIn.duration * zoom) }}
                              className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-white/20 to-transparent pointer-events-none"
                            />
                          )}
                          {clip.transitionOut.type !== 'none' && (
                            <div
                              title={`Out: ${clip.transitionOut.type}`}
                              style={{ width: Math.min(widthPx * 0.4, clip.transitionOut.duration * zoom) }}
                              className="absolute right-0 top-0 bottom-0 bg-gradient-to-l from-white/20 to-transparent pointer-events-none"
                            />
                          )}

                          {/* Clip label */}
                          <div className="relative px-2 py-0.5 flex items-center justify-between gap-1 pointer-events-none">
                            <span className="text-[11px] font-medium text-[#F5F5F5] truncate drop-shadow-sm">
                              {clip.kind === 'text' ? clip.text?.content || clip.name : clip.name}
                            </span>
                            {widthPx > 85 && (
                              <span className="text-[10px] font-mono tabular-nums text-[#F5F5F5]/75 shrink-0">
                                {clip.duration.toFixed(1)}s
                              </span>
                            )}
                          </div>

                          {/* Left trim handle */}
                          <div
                            onPointerDown={(e) => startClipDrag(e, clip, 'trim-left')}
                            onPointerMove={handleClipPointerMove}
                            onPointerUp={endClipDrag}
                            className="absolute left-0 top-0 bottom-0 w-3 sm:w-2 cursor-ew-resize touch-none bg-transparent group-hover:bg-white/20 transition-colors"
                          />
                          {/* Right trim handle */}
                          <div
                            onPointerDown={(e) => startClipDrag(e, clip, 'trim-right')}
                            onPointerMove={handleClipPointerMove}
                            onPointerUp={endClipDrag}
                            className="absolute right-0 top-0 bottom-0 w-3 sm:w-2 cursor-ew-resize touch-none bg-transparent group-hover:bg-white/20 transition-colors"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Playhead line spanning ruler and all tracks */}
          <div
            style={{ left: TRACK_HEADER_WIDTH + currentTime * zoom }}
            className="pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-[#8B7CFF]"
          >
            <div className="w-2.5 h-2.5 -translate-x-1/2 bg-[#8B7CFF] rounded-b-[2px]" />
          </div>
        </div>
      </div>

      {/* Tiny track count hint removed for clean studio minimalism */}
      <div className="sr-only">
        <Minus />
      </div>
    </div>
  );
}
