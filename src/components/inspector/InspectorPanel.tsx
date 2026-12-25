import { Diamond, Eye, EyeOff, Trash2 } from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { BlendMode, InspectorTab, TransitionType } from '../../types/editor';
import { ColorPanel } from '../color/ColorPanel';
import { AudioPanel } from '../audio/AudioPanel';
import { MotionPanel } from '../motion/MotionPanel';
import { TRANSITION_CATALOG } from '../effects/EffectsPanel';

const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'difference', label: 'Difference' },
];

export function InspectorPanel({ fluid = false }: { fluid?: boolean } = {}) {
  const {
    project,
    selectedClipId,
    inspectorTab,
    setInspectorTab,
    updateClip,
    updateClipTransform,
    addKeyframeAtPlayhead,
    updateEffectOnClip,
    removeEffectFromClip,
    applyTransition,
  } = useEditorStore();

  const clip = project?.clips.find((c) => c.id === selectedClipId);

  const tabs: { id: InspectorTab; label: string }[] = [
    { id: 'transform', label: 'Transform' },
    { id: 'motion', label: 'Motion' },
    { id: 'color', label: 'Color' },
    { id: 'effects', label: 'FX' },
    { id: 'audio', label: 'Audio' },
    { id: 'speed', label: 'Speed' },
    ...(clip?.kind === 'text' ? [{ id: 'text' as InspectorTab, label: 'Text' }] : []),
  ];

  return (
    <aside
      className={`${
        fluid ? 'w-full h-full border-l-0' : 'w-[292px] border-l border-[#2A2E36]'
      } shrink-0 bg-[#17191E] flex flex-col overflow-hidden`}
    >
      {/* Header Tabs */}
      <div className="h-9 border-b border-[#2A2E36] px-2 flex items-center gap-0.5 overflow-x-auto shrink-0">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setInspectorTab(tab.id)}
            className={`h-6 px-2 rounded-[4px] text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              inspectorTab === tab.id
                ? 'bg-[#1D2026] text-[#8B7CFF]'
                : 'text-[#9298A3] hover:text-[#F5F5F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {!clip ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-[12px] font-medium text-[#F5F5F5]">No Clip Selected</p>
            <p className="text-[11px] text-[#9298A3] leading-relaxed">
              Click any clip on the timeline to inspect transform, color, effects, audio, or speed properties.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Active clip header */}
            <div className="pb-2.5 border-b border-[#2A2E36]">
              <p className="text-[12px] font-semibold text-[#F5F5F5] truncate">{clip.name}</p>
              <p className="text-[10px] text-[#9298A3] font-mono tabular-nums mt-0.5">
                {clip.startTime.toFixed(2)}s — {(clip.startTime + clip.duration).toFixed(2)}s ({clip.duration.toFixed(2)}s)
              </p>
            </div>

            {inspectorTab === 'transform' && (
              <div className="space-y-3.5">
                {/* Position */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#F5F5F5]">Position</span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => addKeyframeAtPlayhead(clip.id, 'x', clip.transform.x)}
                        title="Add X keyframe at playhead"
                        className="p-0.5 text-[#9298A3] hover:text-[#8B7CFF] cursor-pointer"
                      >
                        <Diamond className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[10px] text-[#9298A3]">
                      X (px)
                      <input
                        type="number"
                        value={Math.round(clip.transform.x)}
                        onChange={(e) => updateClipTransform(clip.id, { x: Number(e.target.value) })}
                        className="w-full h-7 mt-0.5 px-2 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] font-mono tabular-nums text-[#F5F5F5]"
                      />
                    </label>
                    <label className="text-[10px] text-[#9298A3]">
                      Y (px)
                      <input
                        type="number"
                        value={Math.round(clip.transform.y)}
                        onChange={(e) => updateClipTransform(clip.id, { y: Number(e.target.value) })}
                        className="w-full h-7 mt-0.5 px-2 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] font-mono tabular-nums text-[#F5F5F5]"
                      />
                    </label>
                  </div>
                </div>

                {/* Scale */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9298A3]">Scale</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono tabular-nums text-[#F5F5F5]">
                        {Math.round(clip.transform.scale * 100)}%
                      </span>
                      <button
                        onClick={() => addKeyframeAtPlayhead(clip.id, 'scale', clip.transform.scale)}
                        title="Add Scale keyframe"
                        className="text-[#9298A3] hover:text-[#8B7CFF] cursor-pointer"
                      >
                        <Diamond className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={3.5}
                    step={0.01}
                    value={clip.transform.scale}
                    onChange={(e) => updateClipTransform(clip.id, { scale: Number(e.target.value) })}
                    className="w-full h-1 cursor-pointer"
                  />
                </div>

                {/* Rotation */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9298A3]">Rotation</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono tabular-nums text-[#F5F5F5]">
                        {Math.round(clip.transform.rotation)}°
                      </span>
                      <button
                        onClick={() => addKeyframeAtPlayhead(clip.id, 'rotation', clip.transform.rotation)}
                        title="Add Rotation keyframe"
                        className="text-[#9298A3] hover:text-[#8B7CFF] cursor-pointer"
                      >
                        <Diamond className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={clip.transform.rotation}
                    onChange={(e) => updateClipTransform(clip.id, { rotation: Number(e.target.value) })}
                    className="w-full h-1 cursor-pointer"
                  />
                </div>

                {/* Opacity */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9298A3]">Opacity</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono tabular-nums text-[#F5F5F5]">
                        {Math.round(clip.transform.opacity * 100)}%
                      </span>
                      <button
                        onClick={() => addKeyframeAtPlayhead(clip.id, 'opacity', clip.transform.opacity)}
                        title="Add Opacity keyframe"
                        className="text-[#9298A3] hover:text-[#8B7CFF] cursor-pointer"
                      >
                        <Diamond className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={clip.transform.opacity}
                    onChange={(e) => updateClipTransform(clip.id, { opacity: Number(e.target.value) })}
                    className="w-full h-1 cursor-pointer"
                  />
                </div>

                {/* Blend Mode */}
                <div>
                  <label className="block text-[11px] text-[#9298A3] mb-1">Blend Mode</label>
                  <select
                    value={clip.transform.blendMode}
                    onChange={(e) => updateClipTransform(clip.id, { blendMode: e.target.value as BlendMode })}
                    className="w-full h-8 px-2 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] text-[#F5F5F5]"
                  >
                    {BLEND_MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Crop */}
                <div className="space-y-2 pt-2 border-t border-[#2A2E36]">
                  <p className="text-[11px] font-medium text-[#F5F5F5]">Crop</p>
                  <div className="grid grid-cols-2 gap-2.5 text-[10px] text-[#9298A3]">
                    {(['cropTop', 'cropBottom', 'cropLeft', 'cropRight'] as const).map((side) => (
                      <div key={side} className="space-y-1">
                        <div className="flex justify-between">
                          <span>{side.replace('crop', '')}</span>
                          <span className="font-mono tabular-nums text-[#F5F5F5]">
                            {Math.round(clip.transform[side] * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={0.4}
                          step={0.01}
                          value={clip.transform[side]}
                          onChange={(e) => updateClipTransform(clip.id, { [side]: Number(e.target.value) })}
                          className="w-full h-1 cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Active keyframes summary */}
                {Object.values(clip.transform.keyframes).some((arr) => arr && arr.length > 0) && (
                  <div className="pt-2 border-t border-[#2A2E36] space-y-1">
                    <p className="text-[11px] font-medium text-[#F5F5F5]">Keyframes</p>
                    {Object.entries(clip.transform.keyframes).map(([prop, list]) =>
                      list && list.length > 0 ? (
                        <div key={prop} className="flex items-center justify-between text-[10px] text-[#9298A3]">
                          <span className="capitalize">{prop}</span>
                          <span className="font-mono tabular-nums text-[#8B7CFF]">{list.length} pts</span>
                        </div>
                      ) : null
                    )}
                  </div>
                )}
              </div>
            )}

            {inspectorTab === 'motion' && <MotionPanel clip={clip} />}

            {inspectorTab === 'color' && <ColorPanel clip={clip} />}

            {inspectorTab === 'effects' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-[#F5F5F5]">Transitions</p>
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <select
                        value={clip.transitionIn.type}
                        onChange={(e) => applyTransition(clip.id, 'in', e.target.value as TransitionType, clip.transitionIn.duration || 0.7)}
                        className="flex-1 h-7 px-2 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] text-[#F5F5F5]"
                      >
                        <option value="none">In: None</option>
                        {TRANSITION_CATALOG.map((t) => (
                          <option key={t.type} value={t.type}>
                            In: {t.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0.1}
                        max={4}
                        step={0.1}
                        value={clip.transitionIn.duration}
                        onChange={(e) => applyTransition(clip.id, 'in', clip.transitionIn.type, Number(e.target.value))}
                        className="w-14 h-7 px-1.5 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] font-mono tabular-nums text-[#F5F5F5]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={clip.transitionOut.type}
                        onChange={(e) => applyTransition(clip.id, 'out', e.target.value as TransitionType, clip.transitionOut.duration || 0.7)}
                        className="flex-1 h-7 px-2 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] text-[#F5F5F5]"
                      >
                        <option value="none">Out: None</option>
                        {TRANSITION_CATALOG.map((t) => (
                          <option key={t.type} value={t.type}>
                            Out: {t.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0.1}
                        max={4}
                        step={0.1}
                        value={clip.transitionOut.duration}
                        onChange={(e) => applyTransition(clip.id, 'out', clip.transitionOut.type, Number(e.target.value))}
                        className="w-14 h-7 px-1.5 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] font-mono tabular-nums text-[#F5F5F5]"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#2A2E36]">
                  <p className="text-[11px] font-medium text-[#F5F5F5]">
                    Applied Effects ({clip.effects.length})
                  </p>
                  {clip.effects.length === 0 ? (
                    <p className="text-[11px] text-[#9298A3]">
                      Add effects from the Effects tab in the left sidebar.
                    </p>
                  ) : (
                    clip.effects.map((fx) => (
                      <div
                        key={fx.id}
                        className="p-2.5 rounded-[5px] bg-[#101114] border border-[#2A2E36] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-[#F5F5F5] truncate">{fx.name}</span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => updateEffectOnClip(clip.id, fx.id, { enabled: !fx.enabled })}
                              className="p-1 text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
                            >
                              {fx.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-[#E8AA50]" />}
                            </button>
                            <button
                              onClick={() => removeEffectFromClip(clip.id, fx.id)}
                              className="p-1 text-[#9298A3] hover:text-[#F05A5B] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {fx.type !== 'mirror' && fx.type !== 'flip-v' && (
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px]">
                              <span className="text-[#9298A3]">Intensity</span>
                              <span className="font-mono tabular-nums text-[#F5F5F5]">{fx.amount}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={fx.amount}
                              onChange={(e) => updateEffectOnClip(clip.id, fx.id, { amount: Number(e.target.value) })}
                              className="w-full h-1 cursor-pointer"
                            />
                          </div>
                        )}

                        {fx.type === 'chroma-key' && (
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="text-[#9298A3]">Key Color</span>
                            <input
                              type="color"
                              value={fx.color || '#00FF00'}
                              onChange={(e) => updateEffectOnClip(clip.id, fx.id, { color: e.target.value })}
                              className="w-8 h-5 bg-transparent border-0 cursor-pointer"
                            />
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {inspectorTab === 'audio' && <AudioPanel clip={clip} />}

            {inspectorTab === 'speed' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#9298A3]">Playback Speed</span>
                    <span className="font-mono tabular-nums text-[#F5F5F5]">{clip.speed.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={4}
                    step={0.05}
                    value={clip.speed}
                    onChange={(e) => updateClip(clip.id, (c) => ({ ...c, speed: Number(e.target.value) }))}
                    className="w-full h-1 cursor-pointer"
                  />
                  <div className="grid grid-cols-5 gap-1 pt-1">
                    {[0.25, 0.5, 1, 1.5, 2].map((r) => (
                      <button
                        key={r}
                        onClick={() => updateClip(clip.id, (c) => ({ ...c, speed: r }), true)}
                        className={`h-6 rounded-[4px] text-[10px] font-mono tabular-nums cursor-pointer ${
                          clip.speed === r
                            ? 'bg-[#8B7CFF] text-[#101114] font-semibold'
                            : 'bg-[#101114] border border-[#2A2E36] text-[#9298A3] hover:text-[#F5F5F5]'
                        }`}
                      >
                        {r}×
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between pt-2 border-t border-[#2A2E36] text-[12px] text-[#F5F5F5] cursor-pointer">
                  <span>Reverse Clip</span>
                  <input
                    type="checkbox"
                    checked={clip.reverse}
                    onChange={(e) => updateClip(clip.id, (c) => ({ ...c, reverse: e.target.checked }), true)}
                    className="accent-[#8B7CFF]"
                  />
                </label>

                <label className="flex items-center justify-between text-[12px] text-[#F5F5F5] cursor-pointer">
                  <span>Freeze Frame</span>
                  <input
                    type="checkbox"
                    checked={clip.freezeFrame}
                    onChange={(e) => updateClip(clip.id, (c) => ({ ...c, freezeFrame: e.target.checked }), true)}
                    className="accent-[#8B7CFF]"
                  />
                </label>
              </div>
            )}

            {inspectorTab === 'text' && clip.text && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-[#9298A3] mb-1">Text Content</label>
                  <textarea
                    rows={3}
                    value={clip.text.content}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => (c.text ? { ...c, text: { ...c.text, content: e.target.value } } : c))
                    }
                    className="w-full p-2 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] text-[#F5F5F5] focus:outline-none focus:border-[#8B7CFF]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-[#9298A3]">
                    Size (px)
                    <input
                      type="number"
                      min={14}
                      max={200}
                      value={clip.text.fontSize}
                      onChange={(e) =>
                        updateClip(clip.id, (c) =>
                          c.text ? { ...c, text: { ...c.text, fontSize: Number(e.target.value) } } : c
                        )
                      }
                      className="w-full h-7 mt-0.5 px-2 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] font-mono text-[#F5F5F5]"
                    />
                  </label>
                  <label className="text-[10px] text-[#9298A3]">
                    Weight
                    <select
                      value={clip.text.fontWeight}
                      onChange={(e) =>
                        updateClip(clip.id, (c) =>
                          c.text ? { ...c, text: { ...c.text, fontWeight: Number(e.target.value) } } : c
                        )
                      }
                      className="w-full h-7 mt-0.5 px-1.5 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] text-[#F5F5F5]"
                    >
                      <option value={400}>Regular</option>
                      <option value={500}>Medium</option>
                      <option value={600}>Semibold</option>
                      <option value={700}>Bold</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-[#9298A3]">
                    Align
                    <select
                      value={clip.text.align}
                      onChange={(e) =>
                        updateClip(clip.id, (c) =>
                          c.text ? { ...c, text: { ...c.text, align: e.target.value as 'left' | 'center' | 'right' } } : c
                        )
                      }
                      className="w-full h-7 mt-0.5 px-1.5 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] text-[#F5F5F5]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                  <label className="text-[10px] text-[#9298A3]">
                    Animation
                    <select
                      value={clip.text.animation}
                      onChange={(e) =>
                        updateClip(clip.id, (c) =>
                          c.text
                            ? {
                                ...c,
                                text: {
                                  ...c.text,
                                  animation: e.target.value as 'none' | 'fade' | 'slide-up' | 'typewriter' | 'pop',
                                },
                              }
                            : c
                        )
                      }
                      className="w-full h-7 mt-0.5 px-1.5 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] text-[#F5F5F5]"
                    >
                      <option value="none">None</option>
                      <option value="fade">Fade</option>
                      <option value="slide-up">Slide Up</option>
                      <option value="typewriter">Typewriter</option>
                      <option value="pop">Pop</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#9298A3]">Text Color</span>
                  <input
                    type="color"
                    value={clip.text.color}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => (c.text ? { ...c, text: { ...c.text, color: e.target.value } } : c))
                    }
                    className="w-8 h-5 bg-transparent border-0 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#9298A3]">Letter Spacing</span>
                    <span className="font-mono tabular-nums text-[#F5F5F5]">{clip.text.letterSpacing}</span>
                  </div>
                  <input
                    type="range"
                    min={-2}
                    max={18}
                    step={0.5}
                    value={clip.text.letterSpacing}
                    onChange={(e) =>
                      updateClip(clip.id, (c) =>
                        c.text ? { ...c, text: { ...c.text, letterSpacing: Number(e.target.value) } } : c
                      )
                    }
                    className="w-full h-1 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#9298A3]">Background Opacity</span>
                    <span className="font-mono tabular-nums text-[#F5F5F5]">
                      {Math.round(clip.text.backgroundOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={clip.text.backgroundOpacity}
                    onChange={(e) =>
                      updateClip(clip.id, (c) =>
                        c.text ? { ...c, text: { ...c.text, backgroundOpacity: Number(e.target.value) } } : c
                      )
                    }
                    className="w-full h-1 cursor-pointer"
                  />
                </div>

                <label className="flex items-center justify-between text-[11px] text-[#9298A3] cursor-pointer">
                  <span>Drop Shadow</span>
                  <input
                    type="checkbox"
                    checked={clip.text.shadow}
                    onChange={(e) =>
                      updateClip(clip.id, (c) => (c.text ? { ...c, text: { ...c.text, shadow: e.target.checked } } : c))
                    }
                    className="accent-[#8B7CFF]"
                  />
                </label>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
