import { Diamond, RotateCcw, Trash2 } from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import {
  ClipMotion,
  DEFAULT_MOTION,
  EasingType,
  Keyframe,
  MaskShape,
  TimelineClip,
} from '../../types/editor';
import { createId } from '../../utils/time';

interface MotionPreset {
  id: string;
  name: string;
  desc: string;
  apply: (clip: TimelineClip) => Partial<TimelineClip>;
}

const MOTION_PRESETS: MotionPreset[] = [
  {
    id: 'ken-burns-in',
    name: 'Ken Burns In',
    desc: 'Slow smooth zoom push',
    apply: (clip) => ({
      transform: {
        ...clip.transform,
        keyframes: {
          ...clip.transform.keyframes,
          scale: [
            { id: createId('kf'), time: 0, value: 1.0, easing: 'ease-out' },
            { id: createId('kf'), time: Number(clip.duration.toFixed(2)), value: 1.18, easing: 'ease-in-out' },
          ],
        },
      },
    }),
  },
  {
    id: 'ken-burns-out',
    name: 'Ken Burns Out',
    desc: 'Cinematic pull back reveal',
    apply: (clip) => ({
      transform: {
        ...clip.transform,
        keyframes: {
          ...clip.transform.keyframes,
          scale: [
            { id: createId('kf'), time: 0, value: 1.2, easing: 'ease-in-out' },
            { id: createId('kf'), time: Number(clip.duration.toFixed(2)), value: 1.0, easing: 'ease-out' },
          ],
        },
      },
    }),
  },
  {
    id: 'pan-right',
    name: 'Smooth Pan Right',
    desc: 'Tracking dolly drift right',
    apply: (clip) => ({
      transform: {
        ...clip.transform,
        scale: Math.max(clip.transform.scale, 1.14),
        keyframes: {
          ...clip.transform.keyframes,
          x: [
            { id: createId('kf'), time: 0, value: -110, easing: 'ease-in-out' },
            { id: createId('kf'), time: Number(clip.duration.toFixed(2)), value: 110, easing: 'ease-in-out' },
          ],
        },
      },
    }),
  },
  {
    id: 'pan-left',
    name: 'Smooth Pan Left',
    desc: 'Tracking dolly drift left',
    apply: (clip) => ({
      transform: {
        ...clip.transform,
        scale: Math.max(clip.transform.scale, 1.14),
        keyframes: {
          ...clip.transform.keyframes,
          x: [
            { id: createId('kf'), time: 0, value: 110, easing: 'ease-in-out' },
            { id: createId('kf'), time: Number(clip.duration.toFixed(2)), value: -110, easing: 'ease-in-out' },
          ],
        },
      },
    }),
  },
  {
    id: 'slide-up-reveal',
    name: 'Rise & Settle',
    desc: 'Vertical glide with fade',
    apply: (clip) => ({
      transform: {
        ...clip.transform,
        keyframes: {
          ...clip.transform.keyframes,
          y: [
            { id: createId('kf'), time: 0, value: 140, easing: 'ease-out' },
            { id: createId('kf'), time: Math.min(1.0, clip.duration * 0.4), value: 0, easing: 'ease-out' },
          ],
          opacity: [
            { id: createId('kf'), time: 0, value: 0, easing: 'ease-out' },
            { id: createId('kf'), time: Math.min(0.65, clip.duration * 0.3), value: 1, easing: 'ease-out' },
          ],
        },
      },
    }),
  },
  {
    id: 'pop-in',
    name: 'Dynamic Pop',
    desc: 'Punchy overshoot scale-in',
    apply: (clip) => ({
      transform: {
        ...clip.transform,
        keyframes: {
          ...clip.transform.keyframes,
          scale: [
            { id: createId('kf'), time: 0, value: 0.65, easing: 'bezier' },
            { id: createId('kf'), time: Math.min(0.32, clip.duration * 0.2), value: 1.08, easing: 'ease-out' },
            { id: createId('kf'), time: Math.min(0.55, clip.duration * 0.35), value: 1.0, easing: 'ease-in-out' },
          ],
        },
      },
    }),
  },
  {
    id: 'orbit-drift',
    name: 'Slow Orbit Drift',
    desc: 'Subtle diagonal tilt + float',
    apply: (clip) => ({
      transform: {
        ...clip.transform,
        scale: Math.max(clip.transform.scale, 1.12),
        keyframes: {
          ...clip.transform.keyframes,
          rotation: [
            { id: createId('kf'), time: 0, value: -2.5, easing: 'ease-in-out' },
            { id: createId('kf'), time: Number(clip.duration.toFixed(2)), value: 2.5, easing: 'ease-in-out' },
          ],
          x: [
            { id: createId('kf'), time: 0, value: -55, easing: 'ease-in-out' },
            { id: createId('kf'), time: Number(clip.duration.toFixed(2)), value: 55, easing: 'ease-in-out' },
          ],
          y: [
            { id: createId('kf'), time: 0, value: 28, easing: 'ease-in-out' },
            { id: createId('kf'), time: Number(clip.duration.toFixed(2)), value: -28, easing: 'ease-in-out' },
          ],
        },
      },
      motion: { ...(clip.motion ?? DEFAULT_MOTION), floatAmount: 18, floatSpeed: 0.45 },
    }),
  },
  {
    id: 'handheld-cam',
    name: 'Handheld Camera',
    desc: 'Organic micro shake feel',
    apply: (clip) => ({
      transform: { ...clip.transform, scale: Math.max(clip.transform.scale, 1.08) },
      motion: { ...(clip.motion ?? DEFAULT_MOTION), shakeAmount: 28, shakeSpeed: 5 },
    }),
  },
];

const MASK_OPTIONS: { id: MaskShape; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'cinema-bar', label: 'Cinema 2.39:1' },
  { id: 'circle', label: 'Circle' },
  { id: 'rounded', label: 'Rounded Card' },
  { id: 'split-vertical', label: 'Vertical Split' },
  { id: 'diamond', label: 'Diamond' },
];

const EASING_PATHS: Record<EasingType, string> = {
  linear: 'M 4 36 L 36 4',
  'ease-in': 'M 4 36 Q 28 36 36 4',
  'ease-out': 'M 4 36 Q 12 4 36 4',
  'ease-in-out': 'M 4 36 C 20 36 20 4 36 4',
  bezier: 'M 4 36 C 14 4 26 4 36 4',
};

const PROP_LABELS: Record<keyof TimelineClip['transform']['keyframes'], string> = {
  x: 'Pos X',
  y: 'Pos Y',
  scale: 'Scale',
  rotation: 'Rotate',
  opacity: 'Opacity',
};

export function MotionPanel({ clip: propClip }: { clip?: TimelineClip } = {}) {
  const {
    project,
    selectedClipId,
    currentTime,
    setCurrentTime,
    updateClip,
    addKeyframeAtPlayhead,
    notify,
  } = useEditorStore();

  const clip = propClip ?? project?.clips.find((c) => c.id === selectedClipId);

  if (!clip) {
    return (
      <div className="p-4 text-center space-y-1.5">
        <p className="text-[12px] font-medium text-[#F5F5F5]">No Clip Selected</p>
        <p className="text-[11px] text-[#9298A3]">
          Select any clip on the timeline to build keyframes, motion presets, shake, float, and masks.
        </p>
      </div>
    );
  }

  const motion: ClipMotion = clip.motion ?? DEFAULT_MOTION;
  const setMotion = (patch: Partial<ClipMotion>) => {
    updateClip(clip.id, (c) => ({ ...c, motion: { ...(c.motion ?? DEFAULT_MOTION), ...patch } }));
  };

  const applyPreset = (preset: MotionPreset) => {
    updateClip(
      clip.id,
      (c) => {
        const res = preset.apply(c);
        return {
          ...c,
          ...res,
          motion: {
            ...(res.motion ?? c.motion ?? DEFAULT_MOTION),
            presetName: preset.name,
          },
        };
      },
      true
    );
    notify(`Applied motion: ${preset.name}`);
  };

  const clearAllMotion = () => {
    updateClip(
      clip.id,
      (c) => ({
        ...c,
        transform: { ...c.transform, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, keyframes: {} },
        motion: { ...DEFAULT_MOTION },
      }),
      true
    );
    notify('Motion keyframes reset');
  };

  const updateKeyframeItem = (
    prop: keyof TimelineClip['transform']['keyframes'],
    kfId: string,
    patch: Partial<Keyframe>
  ) => {
    updateClip(clip.id, (c) => {
      const list = c.transform.keyframes[prop] ?? [];
      return {
        ...c,
        transform: {
          ...c.transform,
          keyframes: {
            ...c.transform.keyframes,
            [prop]: list.map((k) => (k.id === kfId ? { ...k, ...patch } : k)),
          },
        },
      };
    });
  };

  const removeKeyframe = (prop: keyof TimelineClip['transform']['keyframes'], kfId: string) => {
    updateClip(
      clip.id,
      (c) => ({
        ...c,
        transform: {
          ...c.transform,
          keyframes: {
            ...c.transform.keyframes,
            [prop]: (c.transform.keyframes[prop] ?? []).filter((k) => k.id !== kfId),
          },
        },
      }),
      true
    );
  };

  const kfEntries = (Object.entries(clip.transform.keyframes) as [
    keyof TimelineClip['transform']['keyframes'],
    Keyframe[] | undefined
  ][]).filter(([, list]) => list && list.length > 0);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[#F5F5F5]">Motion Studio</span>
        <button
          onClick={clearAllMotion}
          className="text-[10px] text-[#9298A3] hover:text-[#F5F5F5] flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      {/* Motion Presets Grid */}
      <div className="space-y-1.5">
        <p className="text-[11px] text-[#9298A3]">One-Click Presets</p>
        <div className="grid grid-cols-2 gap-1.5">
          {MOTION_PRESETS.map((preset) => {
            const active = motion.presetName === preset.name;
            return (
              <button
                key={preset.id}
                onClick={() => applyPreset(preset)}
                className={`text-left p-2 rounded-[5px] border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#8B7CFF]/15 border-[#8B7CFF] text-[#F5F5F5]'
                    : 'bg-[#101114] border-[#2A2E36] hover:border-[#8B7CFF]/60 text-[#F5F5F5]'
                }`}
              >
                <p className="text-[11px] font-medium truncate">{preset.name}</p>
                <p className="text-[9px] text-[#9298A3] truncate">{preset.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mini Keyframe Timeline & Adder */}
      <div className="space-y-2 pt-2 border-t border-[#2A2E36]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#F5F5F5]">Keyframes</span>
          <label className="flex items-center gap-1 text-[10px] text-[#9298A3] cursor-pointer">
            <input
              type="checkbox"
              checked={motion.showMotionPath}
              onChange={(e) => setMotion({ showMotionPath: e.target.checked })}
              className="accent-[#8B7CFF]"
            />
            Show Path
          </label>
        </div>

        {/* Add Keyframe buttons */}
        <div className="grid grid-cols-5 gap-1">
          {(['x', 'y', 'scale', 'rotation', 'opacity'] as const).map((prop) => (
            <button
              key={prop}
              onClick={() => addKeyframeAtPlayhead(clip.id, prop, clip.transform[prop])}
              title={`Add ${PROP_LABELS[prop]} keyframe at playhead`}
              className="h-6 rounded-[4px] bg-[#101114] hover:bg-[#8B7CFF] hover:text-[#101114] border border-[#2A2E36] text-[9px] font-medium text-[#F5F5F5] flex items-center justify-center gap-0.5 cursor-pointer transition-colors"
            >
              <Diamond className="w-2.5 h-2.5" />
              {prop === 'rotation' ? 'Rot' : prop === 'opacity' ? 'Opa' : prop.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Visual Mini Timeline + List */}
        {kfEntries.length === 0 ? (
          <p className="text-[10px] text-[#9298A3] py-2">
            Pick a preset above or stamp a keyframe at the playhead to animate.
          </p>
        ) : (
          <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
            {kfEntries.map(([prop, list]) => (
              <div key={prop} className="p-2 rounded-[5px] bg-[#101114] border border-[#2A2E36] space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-medium text-[#8B7CFF]">{PROP_LABELS[prop]}</span>
                  <span className="font-mono tabular-nums text-[#9298A3]">{list?.length} keys</span>
                </div>

                {/* Track strip with diamonds */}
                <div className="h-4 relative bg-[#17191E] rounded-[3px] border border-[#2A2E36]/70">
                  <div
                    style={{
                      left: `${Math.max(0, Math.min(100, ((currentTime - clip.startTime) / clip.duration) * 100))}%`,
                    }}
                    className="absolute top-0 bottom-0 w-px bg-[#F5F5F5]/60 pointer-events-none"
                  />
                  {list?.map((kf) => (
                    <button
                      key={kf.id}
                      onClick={() => setCurrentTime(clip.startTime + kf.time)}
                      title={`Jump to ${kf.time.toFixed(2)}s (${kf.value})`}
                      style={{ left: `${Math.max(4, Math.min(96, (kf.time / Math.max(0.1, clip.duration)) * 100))}%` }}
                      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#8B7CFF] border border-[#101114] cursor-pointer hover:scale-125 transition-transform"
                    />
                  ))}
                </div>

                {/* Individual keyframe editors */}
                {list?.map((kf) => (
                  <div key={kf.id} className="flex items-center gap-1.5 text-[10px]">
                    <span className="font-mono tabular-nums text-[#9298A3] w-9 shrink-0">
                      {kf.time.toFixed(1)}s
                    </span>
                    <input
                      type="number"
                      step={prop === 'scale' || prop === 'opacity' ? 0.05 : 1}
                      value={kf.value}
                      onChange={(e) => updateKeyframeItem(prop, kf.id, { value: Number(e.target.value) })}
                      className="w-12 h-5 px-1 rounded-[3px] bg-[#17191E] border border-[#2A2E36] font-mono tabular-nums text-[#F5F5F5]"
                    />
                    <select
                      value={kf.easing}
                      onChange={(e) => updateKeyframeItem(prop, kf.id, { easing: e.target.value as EasingType })}
                      className="flex-1 h-5 px-1 rounded-[3px] bg-[#17191E] border border-[#2A2E36] text-[10px] text-[#F5F5F5]"
                    >
                      <option value="linear">Linear</option>
                      <option value="ease-in">Ease In</option>
                      <option value="ease-out">Ease Out</option>
                      <option value="ease-in-out">In-Out</option>
                      <option value="bezier">Bezier</option>
                    </select>
                    <svg viewBox="0 0 40 40" className="w-5 h-5 shrink-0 bg-[#17191E] rounded-[3px] border border-[#2A2E36]">
                      <path d={EASING_PATHS[kf.easing]} fill="none" stroke="#8B7CFF" strokeWidth={2.4} />
                    </svg>
                    <button
                      onClick={() => removeKeyframe(prop, kf.id)}
                      className="p-0.5 text-[#9298A3] hover:text-[#F05A5B] cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Continuous Procedural Motion */}
      <div className="space-y-2.5 pt-2 border-t border-[#2A2E36]">
        <p className="text-[11px] font-medium text-[#F5F5F5]">Procedural Motion</p>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#9298A3]">Camera Shake</span>
            <span className="font-mono tabular-nums text-[#F5F5F5]">{motion.shakeAmount}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={motion.shakeAmount}
            onChange={(e) => setMotion({ shakeAmount: Number(e.target.value) })}
            className="w-full h-1 cursor-pointer"
          />
        </div>

        {motion.shakeAmount > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#9298A3]">Shake Frequency</span>
              <span className="font-mono tabular-nums text-[#F5F5F5]">{motion.shakeSpeed}</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={motion.shakeSpeed}
              onChange={(e) => setMotion({ shakeSpeed: Number(e.target.value) })}
              className="w-full h-1 cursor-pointer"
            />
          </div>
        )}

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#9298A3]">Ambient Float</span>
            <span className="font-mono tabular-nums text-[#F5F5F5]">{motion.floatAmount}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={motion.floatAmount}
            onChange={(e) => setMotion({ floatAmount: Number(e.target.value) })}
            className="w-full h-1 cursor-pointer"
          />
        </div>

        {motion.floatAmount > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#9298A3]">Float Speed</span>
              <span className="font-mono tabular-nums text-[#F5F5F5]">{motion.floatSpeed.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={4}
              step={0.1}
              value={motion.floatSpeed}
              onChange={(e) => setMotion({ floatSpeed: Number(e.target.value) })}
              className="w-full h-1 cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* Motion Masking */}
      <div className="space-y-2.5 pt-2 border-t border-[#2A2E36]">
        <p className="text-[11px] font-medium text-[#F5F5F5]">Frame Mask</p>
        <div className="grid grid-cols-3 gap-1.5">
          {MASK_OPTIONS.map((m) => (
            <button
              key={m.id}
              onClick={() => setMotion({ maskShape: m.id })}
              className={`h-7 px-1.5 rounded-[4px] border text-[10px] font-medium cursor-pointer truncate ${
                motion.maskShape === m.id
                  ? 'bg-[#8B7CFF]/18 border-[#8B7CFF] text-[#F5F5F5]'
                  : 'bg-[#101114] border-[#2A2E36] text-[#9298A3] hover:text-[#F5F5F5]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {motion.maskShape !== 'none' && (
          <>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9298A3]">Mask Scale</span>
                <span className="font-mono tabular-nums text-[#F5F5F5]">{Math.round(motion.maskScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={1.4}
                step={0.02}
                value={motion.maskScale}
                onChange={(e) => setMotion({ maskScale: Number(e.target.value) })}
                className="w-full h-1 cursor-pointer"
              />
            </div>

            <label className="flex items-center justify-between text-[11px] text-[#9298A3] cursor-pointer">
              <span>Invert Mask</span>
              <input
                type="checkbox"
                checked={motion.maskInvert}
                onChange={(e) => setMotion({ maskInvert: e.target.checked })}
                className="accent-[#8B7CFF]"
              />
            </label>
          </>
        )}
      </div>
    </div>
  );
}
