import { useEffect, useRef, useState } from 'react';
import { Columns2, RotateCcw, Upload, X } from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { LUT_PRESETS, sampleHistogramFromCanvas } from '../../engine/renderEngine';
import {
  ColorCurves,
  CurvePoint,
  DEFAULT_COLOR_GRADE,
  DEFAULT_CURVES,
  DEFAULT_SPLIT_TONE,
  TimelineClip,
} from '../../types/editor';
import { parseCubeLut } from '../../utils/lutParser';

const CINEMA_GRADE_PRESETS: { name: string; patch: Partial<TimelineClip['color']> }[] = [
  {
    name: 'Rec.709 Clean',
    patch: { contrast: 10, saturation: 6, clarity: 10, lutPreset: 'None', matteFade: 0 },
  },
  {
    name: 'Teal & Orange',
    patch: {
      contrast: 16,
      saturation: 12,
      lutPreset: 'Teal & Amber',
      splitTone: { shadowHue: 195, shadowSat: 38, highlightHue: 32, highlightSat: 34, balance: 0 },
      matteFade: 8,
    },
  },
  {
    name: 'Night Blue',
    patch: {
      exposure: -10,
      contrast: 18,
      temperature: -22,
      lutPreset: 'Cinema Cold',
      splitTone: { shadowHue: 222, shadowSat: 40, highlightHue: 45, highlightSat: 16, balance: -12 },
    },
  },
  {
    name: 'Golden Hour',
    patch: {
      exposure: 6,
      temperature: 22,
      vibrance: 18,
      lutPreset: 'Golden Film',
      splitTone: { shadowHue: 25, shadowSat: 20, highlightHue: 42, highlightSat: 36, balance: 15 },
    },
  },
  {
    name: 'Bleach Matte',
    patch: {
      contrast: 24,
      saturation: -32,
      matteFade: 24,
      clarity: 28,
      lutPreset: 'Bleach Bypass',
    },
  },
  {
    name: 'Noir Contrast',
    patch: {
      saturation: -100,
      contrast: 32,
      blacks: -20,
      matteFade: 10,
      lutPreset: 'Noir Mono',
    },
  },
];

function LiveHistogramScope() {
  const scopeCanvasRef = useRef<HTMLCanvasElement>(null);
  const { currentTime, project } = useEditorStore();

  useEffect(() => {
    const paint = () => {
      const src = document.getElementById('kronium-preview-canvas') as HTMLCanvasElement | null;
      const dst = scopeCanvasRef.current;
      if (!src || !dst) return;
      const hist = sampleHistogramFromCanvas(src);
      if (!hist) return;
      const ctx = dst.getContext('2d');
      if (!ctx) return;

      const w = dst.width;
      const h = dst.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0D0E11';
      ctx.fillRect(0, 0, w, h);

      // Subtle IRE grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (const frac of [0.25, 0.5, 0.75]) {
        ctx.beginPath();
        ctx.moveTo(0, h * frac);
        ctx.lineTo(w, h * frac);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w * frac, 0);
        ctx.lineTo(w * frac, h);
        ctx.stroke();
      }

      const drawChannel = (vals: number[], stroke: string, fill: string) => {
        ctx.beginPath();
        ctx.moveTo(0, h);
        vals.forEach((v, i) => {
          const x = (i / (vals.length - 1)) * w;
          const y = h - v * (h - 6);
          ctx.lineTo(x, y);
        });
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      };

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      drawChannel(hist.r, 'rgba(240,90,91,0.85)', 'rgba(240,90,91,0.18)');
      drawChannel(hist.g, 'rgba(49,196,141,0.85)', 'rgba(49,196,141,0.18)');
      drawChannel(hist.b, 'rgba(99,145,255,0.85)', 'rgba(99,145,255,0.18)');
      ctx.restore();
    };

    const id = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(id);
  }, [currentTime, project]);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px] text-[#9298A3]">
        <span>RGB Histogram</span>
        <span className="font-mono">0 — 100 IRE</span>
      </div>
      <canvas
        ref={scopeCanvasRef}
        width={240}
        height={64}
        className="w-full h-16 rounded-[5px] border border-[#2A2E36] block bg-[#0D0E11]"
      />
    </div>
  );
}

function InteractiveCurveEditor({
  curves,
  onChange,
}: {
  curves: ColorCurves;
  onChange: (next: ColorCurves) => void;
}) {
  const [channel, setChannel] = useState<'master' | 'r' | 'g' | 'b'>('master');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const pts = curves[channel];
  const colorMap = {
    master: '#F5F5F5',
    r: '#F05A5B',
    g: '#31C48D',
    b: '#6391FF',
  };

  const toCoords = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    return { x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
  };

  const updatePoint = (idx: number, nextPt: CurvePoint) => {
    const copy = [...pts];
    if (idx === 0) copy[idx] = { x: 0, y: nextPt.y };
    else if (idx === copy.length - 1) copy[idx] = { x: 1, y: nextPt.y };
    else {
      const prevX = copy[idx - 1].x + 0.04;
      const nextX = copy[idx + 1].x - 0.04;
      copy[idx] = { x: Math.max(prevX, Math.min(nextX, nextPt.x)), y: nextPt.y };
    }
    onChange({ ...curves, [channel]: copy });
  };

  const pathD = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x * 100} ${(1 - p.y) * 100}`)
    .join(' ');

  return (
    <div className="space-y-2 pt-2 border-t border-[#2A2E36]">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[#F5F5F5]">RGB Tone Curves</span>
        <div className="flex items-center gap-1">
          {(['master', 'r', 'g', 'b'] as const).map((ch) => (
            <button
              key={ch}
              onClick={() => setChannel(ch)}
              className={`h-5 px-1.5 rounded-[3px] text-[10px] font-semibold uppercase cursor-pointer ${
                channel === ch ? 'bg-[#1D2026] text-[#F5F5F5]' : 'text-[#9298A3] hover:text-[#F5F5F5]'
              }`}
              style={{ color: channel === ch ? colorMap[ch] : undefined }}
            >
              {ch === 'master' ? 'RGB' : ch}
            </button>
          ))}
          <button
            onClick={() => onChange({ ...curves, [channel]: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }] })}
            title="Reset active curve"
            className="p-0.5 text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer ml-0.5"
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 100 100"
        className="w-full h-32 bg-[#0D0E11] border border-[#2A2E36] rounded-[5px] cursor-crosshair touch-none"
        onPointerMove={(e) => {
          if (dragIdx === null) return;
          updatePoint(dragIdx, toCoords(e));
        }}
        onPointerUp={() => setDragIdx(null)}
        onPointerLeave={() => setDragIdx(null)}
        onDoubleClick={(e) => {
          if (pts.length >= 5) return;
          const pt = toCoords(e);
          const next = [...pts, pt].sort((a, b) => a.x - b.x);
          onChange({ ...curves, [channel]: next });
        }}
      >
        {[25, 50, 75].map((g) => (
          <g key={g}>
            <line x1={g} y1={0} x2={g} y2={100} stroke="rgba(255,255,255,0.06)" strokeWidth={0.6} />
            <line x1={0} y1={g} x2={100} y2={g} stroke="rgba(255,255,255,0.06)" strokeWidth={0.6} />
          </g>
        ))}
        <line x1={0} y1={100} x2={100} y2={0} stroke="rgba(255,255,255,0.14)" strokeWidth={0.6} strokeDasharray="2 2" />
        <path d={pathD} fill="none" stroke={colorMap[channel]} strokeWidth={1.8} />
        {pts.map((p, idx) => (
          <circle
            key={idx}
            cx={p.x * 100}
            cy={(1 - p.y) * 100}
            r={3.2}
            fill="#101114"
            stroke={colorMap[channel]}
            strokeWidth={1.4}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget.ownerSVGElement as SVGSVGElement)?.setPointerCapture(e.pointerId);
              setDragIdx(idx);
            }}
          />
        ))}
      </svg>
      <p className="text-[10px] text-[#9298A3]">Drag points to shape contrast · Double-click to add point</p>
    </div>
  );
}

function ColorWheel({
  label,
  value,
  onChange,
}: {
  label: string;
  value: { r: number; g: number; b: number };
  onChange: (next: { r: number; g: number; b: number }) => void;
}) {
  const handlePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = Math.max(-1, Math.min(1, (e.clientX - rect.left - cx) / cx));
    const dy = Math.max(-1, Math.min(1, (e.clientY - rect.top - cy) / cy));
    onChange({
      r: Number((dx * 0.85 - dy * 0.25).toFixed(2)),
      g: Number((-dx * 0.2 - dy * 0.7).toFixed(2)),
      b: Number((-dx * 0.85 + dy * 0.45).toFixed(2)),
    });
  };

  const dotX = 50 + value.r * 36;
  const dotY = 50 - value.g * 36;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          handlePointer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) handlePointer(e);
        }}
        onDoubleClick={() => onChange({ r: 0, g: 0, b: 0 })}
        title={`${label} (double-click to reset)`}
        className="w-16 h-16 rounded-full border border-[#2A2E36] relative cursor-crosshair touch-none"
        style={{
          background:
            'radial-gradient(circle at center, #2A2E36 0%, transparent 65%), conic-gradient(from 0deg, #ff6b6b, #ffd93d, #6bcb77, #4d96ff, #c77dff, #ff6b6b)',
        }}
      >
        <div className="absolute inset-0 rounded-full bg-black/45 pointer-events-none" />
        <div
          className="absolute w-2.5 h-2.5 rounded-full bg-white border border-black -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{ left: `${Math.max(12, Math.min(88, dotX))}%`, top: `${Math.max(12, Math.min(88, dotY))}%` }}
        />
      </div>
      <span className="text-[10px] text-[#9298A3]">{label}</span>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#9298A3]">{label}</span>
        <span className="font-mono tabular-nums text-[#F5F5F5]">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 cursor-pointer"
      />
    </div>
  );
}

export function ColorPanel({ clip }: { clip: TimelineClip }) {
  const { updateClipColor, resetClipColor, compareBeforeAfter, toggleCompareBeforeAfter, notify } =
    useEditorStore();
  const lutInputRef = useRef<HTMLInputElement>(null);
  const c = clip.color;
  const curves = c.curves ?? DEFAULT_CURVES;
  const splitTone = c.splitTone ?? DEFAULT_SPLIT_TONE;

  const handleCubeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const parsed = parseCubeLut(raw, file.name);
    if (!parsed) {
      notify('Could not parse .cube LUT file');
    } else {
      updateClipColor(clip.id, { customLut: parsed, lutIntensity: 100 });
      notify(`Loaded LUT: ${parsed.name}`);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Header controls */}
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-[11px] font-medium text-[#F5F5F5] cursor-pointer">
          <input
            type="checkbox"
            checked={c.enabled}
            onChange={(e) => updateClipColor(clip.id, { enabled: e.target.checked })}
            className="accent-[#8B7CFF]"
          />
          Color Grade
        </label>
        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleCompareBeforeAfter}
            title="Before / After split preview"
            className={`h-6 px-1.5 rounded-[4px] text-[10px] font-medium flex items-center gap-1 cursor-pointer ${
              compareBeforeAfter
                ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]'
                : 'text-[#9298A3] hover:text-[#F5F5F5] bg-[#101114] border border-[#2A2E36]'
            }`}
          >
            <Columns2 className="w-3 h-3" />
            Compare
          </button>
          <button
            onClick={() => resetClipColor(clip.id)}
            title="Reset all color grading"
            className="h-6 px-1.5 rounded-[4px] text-[10px] text-[#9298A3] hover:text-[#F5F5F5] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Real-time RGB Histogram Scope */}
      <LiveHistogramScope />

      {/* One-Click Cinematic Grade Presets */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-[#F5F5F5]">Grade Presets</p>
        <div className="grid grid-cols-2 gap-1.5">
          {CINEMA_GRADE_PRESETS.map((preset) => (
            <button
              key={preset.name}
              onClick={() => updateClipColor(clip.id, { ...DEFAULT_COLOR_GRADE, ...preset.patch, enabled: true })}
              className="h-7 px-2 rounded-[4px] bg-[#101114] hover:bg-[#1D2026] border border-[#2A2E36] hover:border-[#8B7CFF]/60 text-[10px] font-medium text-[#F5F5F5] truncate text-left cursor-pointer transition-colors"
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Built-in & Custom .cube LUT */}
      <div className="space-y-2 pt-2 border-t border-[#2A2E36]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#F5F5F5]">Look / .cube LUT</span>
          <button
            onClick={() => lutInputRef.current?.click()}
            className="h-6 px-2 rounded-[4px] bg-[#101114] hover:bg-[#1D2026] border border-[#2A2E36] text-[10px] text-[#8B7CFF] flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-2.5 h-2.5" />
            Import .cube
          </button>
          <input ref={lutInputRef} type="file" accept=".cube" onChange={handleCubeUpload} className="hidden" />
        </div>

        <select
          value={c.lutPreset}
          onChange={(e) => updateClipColor(clip.id, { lutPreset: e.target.value })}
          className="w-full h-8 px-2 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] text-[#F5F5F5]"
        >
          {Object.keys(LUT_PRESETS).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        {c.customLut && (
          <div className="flex items-center justify-between px-2 py-1 rounded-[4px] bg-[#8B7CFF]/12 border border-[#8B7CFF]/40 text-[10px]">
            <span className="text-[#F5F5F5] truncate">{c.customLut.name} ({c.customLut.size}³)</span>
            <button
              onClick={() => updateClipColor(clip.id, { customLut: undefined })}
              className="text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer ml-1"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <SliderRow
          label="LUT Intensity"
          value={c.lutIntensity ?? 100}
          min={0}
          max={100}
          onChange={(v) => updateClipColor(clip.id, { lutIntensity: v })}
        />
      </div>

      {/* Interactive RGB Curves */}
      <InteractiveCurveEditor
        curves={curves}
        onChange={(next) => updateClipColor(clip.id, { curves: next })}
      />

      {/* Light & Tone */}
      <div className="space-y-2.5 pt-2 border-t border-[#2A2E36]">
        <p className="text-[11px] font-medium text-[#F5F5F5]">Light & Detail</p>
        <SliderRow label="Exposure" value={c.exposure} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { exposure: v })} />
        <SliderRow label="Contrast" value={c.contrast} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { contrast: v })} />
        <SliderRow label="Highlights" value={c.highlights} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { highlights: v })} />
        <SliderRow label="Shadows" value={c.shadows} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { shadows: v })} />
        <SliderRow label="Whites" value={c.whites} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { whites: v })} />
        <SliderRow label="Blacks" value={c.blacks} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { blacks: v })} />
        <SliderRow label="Clarity" value={c.clarity ?? 0} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { clarity: v })} />
        <SliderRow label="Matte Fade" value={c.matteFade ?? 0} min={0} max={100} onChange={(v) => updateClipColor(clip.id, { matteFade: v })} />
      </div>

      {/* Color Balance */}
      <div className="space-y-2.5 pt-2 border-t border-[#2A2E36]">
        <p className="text-[11px] font-medium text-[#F5F5F5]">Color Balance</p>
        <SliderRow label="Temperature" value={c.temperature} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { temperature: v })} />
        <SliderRow label="Tint" value={c.tint} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { tint: v })} />
        <SliderRow label="Saturation" value={c.saturation} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { saturation: v })} />
        <SliderRow label="Vibrance" value={c.vibrance} min={-100} max={100} onChange={(v) => updateClipColor(clip.id, { vibrance: v })} />
      </div>

      {/* Split Toning */}
      <div className="space-y-2.5 pt-2 border-t border-[#2A2E36]">
        <p className="text-[11px] font-medium text-[#F5F5F5]">Split Toning</p>
        <SliderRow
          label="Shadow Hue"
          value={splitTone.shadowHue}
          min={0}
          max={360}
          onChange={(v) => updateClipColor(clip.id, { splitTone: { ...splitTone, shadowHue: v } })}
        />
        <SliderRow
          label="Shadow Tint Amount"
          value={splitTone.shadowSat}
          min={0}
          max={100}
          onChange={(v) => updateClipColor(clip.id, { splitTone: { ...splitTone, shadowSat: v } })}
        />
        <SliderRow
          label="Highlight Hue"
          value={splitTone.highlightHue}
          min={0}
          max={360}
          onChange={(v) => updateClipColor(clip.id, { splitTone: { ...splitTone, highlightHue: v } })}
        />
        <SliderRow
          label="Highlight Tint Amount"
          value={splitTone.highlightSat}
          min={0}
          max={100}
          onChange={(v) => updateClipColor(clip.id, { splitTone: { ...splitTone, highlightSat: v } })}
        />
        <SliderRow
          label="Tone Balance"
          value={splitTone.balance}
          min={-100}
          max={100}
          onChange={(v) => updateClipColor(clip.id, { splitTone: { ...splitTone, balance: v } })}
        />
      </div>

      {/* Lift / Gamma / Gain Wheels */}
      <div className="pt-2 border-t border-[#2A2E36]">
        <p className="text-[11px] font-medium text-[#F5F5F5] mb-3">Primary Color Wheels</p>
        <div className="grid grid-cols-3 gap-2">
          <ColorWheel label="Lift" value={c.lift} onChange={(next) => updateClipColor(clip.id, { lift: next })} />
          <ColorWheel label="Gamma" value={c.gamma} onChange={(next) => updateClipColor(clip.id, { gamma: next })} />
          <ColorWheel label="Gain" value={c.gain} onChange={(next) => updateClipColor(clip.id, { gain: next })} />
        </div>
      </div>
    </div>
  );
}
