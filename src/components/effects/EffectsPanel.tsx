import { Layers, Plus } from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { EffectType, TransitionType } from '../../types/editor';

export const EFFECT_CATALOG: { type: EffectType; name: string; defaultAmount: number; desc: string }[] = [
  { type: 'gaussian-blur', name: 'Gaussian Blur', defaultAmount: 28, desc: 'Soft omnidirectional defocus' },
  { type: 'directional-blur', name: 'Directional Blur', defaultAmount: 30, desc: 'Motion-style soft blur' },
  { type: 'sharpen', name: 'Sharpen', defaultAmount: 35, desc: 'Boost edge micro-contrast' },
  { type: 'glow', name: 'Glow', defaultAmount: 32, desc: 'Soft highlight bloom' },
  { type: 'vignette', name: 'Vignette', defaultAmount: 42, desc: 'Edge optical darkening' },
  { type: 'film-grain', name: 'Film Grain', defaultAmount: 26, desc: 'Organic 35mm texture' },
  { type: 'noise', name: 'Digital Noise', defaultAmount: 22, desc: 'High-ISO grain overlay' },
  { type: 'pixelate', name: 'Pixelate', defaultAmount: 35, desc: 'Retro block quantization' },
  { type: 'mosaic', name: 'Mosaic', defaultAmount: 45, desc: 'Coarse privacy blur grid' },
  { type: 'chroma-key', name: 'Chroma Key', defaultAmount: 50, desc: 'Green screen removal' },
  { type: 'chromatic-shift', name: 'Lens Shift', defaultAmount: 30, desc: 'Subtle RGB separation' },
  { type: 'mirror', name: 'Mirror Horizontal', defaultAmount: 100, desc: 'Flip clip horizontally' },
  { type: 'flip-v', name: 'Flip Vertical', defaultAmount: 100, desc: 'Flip clip vertically' },
];

export const TRANSITION_CATALOG: { type: TransitionType; name: string; desc: string }[] = [
  { type: 'cross-dissolve', name: 'Cross Dissolve', desc: 'Smooth opacity blend' },
  { type: 'dip-black', name: 'Dip to Black', desc: 'Fade through pure black' },
  { type: 'dip-white', name: 'Dip to White', desc: 'Bright flash cut' },
  { type: 'fade-in', name: 'Fade In', desc: 'Gentle entrance ramp' },
  { type: 'fade-out', name: 'Fade Out', desc: 'Gentle exit ramp' },
  { type: 'slide-left', name: 'Slide Left', desc: 'Horizontal glide in' },
  { type: 'slide-right', name: 'Slide Right', desc: 'Reverse horizontal glide' },
  { type: 'push-left', name: 'Push', desc: 'Directional frame push' },
  { type: 'zoom-in', name: 'Zoom', desc: 'Scale dissolve transition' },
  { type: 'blur-dissolve', name: 'Blur Dissolve', desc: 'Soft focus fade' },
  { type: 'wipe-right', name: 'Wipe', desc: 'Linear edge reveal' },
  { type: 'spin', name: 'Spin', desc: 'Rotational scale sweep' },
  { type: 'glitch', name: 'Glitch', desc: 'Signal jitter cut' },
  { type: 'light-leak', name: 'Light Leak', desc: 'Warm amber flash flare' },
];

export function EffectsPanel({ mode }: { mode: 'effects' | 'transitions' }) {
  const {
    project,
    selectedClipId,
    addEffectToClip,
    applyTransition,
    addAdjustmentLayer,
    notify,
  } = useEditorStore();

  const selectedClip = project?.clips.find((c) => c.id === selectedClipId);

  if (mode === 'effects') {
    return (
      <div className="h-full overflow-y-auto p-3 space-y-3">
        <button
          onClick={addAdjustmentLayer}
          className="w-full h-8 px-3 rounded-[5px] bg-[#1D2026] hover:bg-[#252A33] border border-[#2A2E36] text-[12px] font-medium text-[#F5F5F5] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-[#E8AA50]" />
          New Adjustment Layer
        </button>

        {!selectedClip && (
          <p className="text-[11px] text-[#9298A3] px-1">
            Select a clip on the timeline to apply an effect.
          </p>
        )}

        <div className="space-y-1.5">
          {EFFECT_CATALOG.map((fx) => (
            <button
              key={fx.type}
              onClick={() => {
                if (!selectedClip) {
                  notify('Select a clip first');
                  return;
                }
                addEffectToClip(selectedClip.id, fx.type, fx.name, fx.defaultAmount);
              }}
              className="w-full text-left p-2.5 rounded-[5px] bg-[#17191E] hover:bg-[#1D2026] border border-[#2A2E36] hover:border-[#8B7CFF]/60 transition-colors cursor-pointer flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-[#F5F5F5] truncate">{fx.name}</p>
                <p className="text-[10px] text-[#9298A3] truncate">{fx.desc}</p>
              </div>
              <Plus className="w-3.5 h-3.5 text-[#8B7CFF] shrink-0" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-3 space-y-2">
      {!selectedClip && (
        <p className="text-[11px] text-[#9298A3] px-1 pb-1">
          Select a timeline clip to assign In or Out transitions.
        </p>
      )}
      {TRANSITION_CATALOG.map((tr) => (
        <div
          key={tr.type}
          className="p-2.5 rounded-[5px] bg-[#17191E] border border-[#2A2E36] space-y-2"
        >
          <div>
            <p className="text-[12px] font-medium text-[#F5F5F5]">{tr.name}</p>
            <p className="text-[10px] text-[#9298A3]">{tr.desc}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                if (!selectedClip) return notify('Select a clip first');
                applyTransition(selectedClip.id, 'in', tr.type, 0.7);
              }}
              className="flex-1 h-6 rounded-[4px] bg-[#101114] hover:bg-[#8B7CFF] text-[10px] font-medium text-[#F5F5F5] hover:text-[#101114] border border-[#2A2E36] cursor-pointer transition-colors"
            >
              Apply In
            </button>
            <button
              onClick={() => {
                if (!selectedClip) return notify('Select a clip first');
                applyTransition(selectedClip.id, 'out', tr.type, 0.7);
              }}
              className="flex-1 h-6 rounded-[4px] bg-[#101114] hover:bg-[#8B7CFF] text-[10px] font-medium text-[#F5F5F5] hover:text-[#101114] border border-[#2A2E36] cursor-pointer transition-colors"
            >
              Apply Out
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
