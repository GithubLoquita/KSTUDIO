import { useRef } from 'react';
import { Download, Plus, Upload } from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { exportClipsToSrt, parseSrt } from '../../utils/srt';
import { triggerBlobDownload } from '../../engine/exportEngine';

const TITLE_PRESETS = [
  {
    name: 'Hero Title',
    desc: 'Bold centered display headline',
    patch: {
      content: 'MAIN TITLE',
      fontSize: 88,
      fontWeight: 700,
      letterSpacing: 6,
      preset: 'title' as const,
      animation: 'slide-up' as const,
    },
  },
  {
    name: 'Lower Third',
    desc: 'Speaker name & role plate',
    patch: {
      content: 'Alex Morgan\nDirector of Photography',
      fontSize: 34,
      fontWeight: 500,
      align: 'left' as const,
      backgroundColor: '#101114',
      backgroundOpacity: 0.78,
      outlineColor: '#2A2E36',
      outlineWidth: 1,
      shadow: false,
      preset: 'lower-third' as const,
      animation: 'fade' as const,
    },
  },
  {
    name: 'Clean Subtitle',
    desc: 'High-contrast caption strip',
    patch: {
      content: 'Subtitle line appears here',
      fontSize: 40,
      fontWeight: 500,
      backgroundColor: '#000000',
      backgroundOpacity: 0.72,
      shadow: false,
      preset: 'caption' as const,
      animation: 'none' as const,
    },
  },
  {
    name: 'Minimal Kicker',
    desc: 'Subtle wide-tracked chapter label',
    patch: {
      content: 'CHAPTER ONE',
      fontSize: 32,
      fontWeight: 500,
      letterSpacing: 8,
      preset: 'minimal' as const,
      animation: 'typewriter' as const,
    },
  },
  {
    name: 'Pop Callout',
    desc: 'Energetic kinetic text reveal',
    patch: {
      content: 'NEW RELEASE',
      fontSize: 64,
      fontWeight: 700,
      color: '#F5F5F5',
      backgroundColor: '#8B7CFF',
      backgroundOpacity: 0.9,
      shadow: false,
      preset: 'badge' as const,
      animation: 'pop' as const,
    },
  },
];

export function CaptionsPanel({ mode }: { mode: 'text' | 'captions' }) {
  const { project, addTextClip, importSrtCaptions, selectClip, notify } = useEditorStore();
  const srtInputRef = useRef<HTMLInputElement>(null);

  if (!project) return null;

  const captionClips = project.clips
    .filter((c) => c.kind === 'text')
    .sort((a, b) => a.startTime - b.startTime);

  const handleImportSrt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const items = parseSrt(raw);
    if (items.length === 0) {
      notify('No valid SRT entries found');
    } else {
      importSrtCaptions(items);
    }
    e.target.value = '';
  };

  const handleExportSrt = () => {
    const srt = exportClipsToSrt(project.clips);
    if (!srt) {
      notify('No text clips to export');
      return;
    }
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.srt`);
    notify('SRT captions exported');
  };

  if (mode === 'text') {
    return (
      <div className="h-full overflow-y-auto p-3 space-y-2.5">
        <button
          onClick={() => addTextClip({ content: 'Your Text Here' }, undefined, 4, 'Title')}
          className="w-full h-8 rounded-[5px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Blank Text
        </button>

        <div className="space-y-1.5 pt-1">
          {TITLE_PRESETS.map((preset) => (
            <button
              key={preset.name}
              onClick={() => addTextClip(preset.patch, undefined, 4, preset.name)}
              className="w-full text-left p-2.5 rounded-[5px] bg-[#17191E] hover:bg-[#1D2026] border border-[#2A2E36] hover:border-[#8B7CFF]/60 transition-colors cursor-pointer"
            >
              <p className="text-[12px] font-medium text-[#F5F5F5]">{preset.name}</p>
              <p className="text-[10px] text-[#9298A3] mt-0.5">{preset.desc}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-[#2A2E36] space-y-2">
        <div className="flex gap-1.5">
          <button
            onClick={() => srtInputRef.current?.click()}
            className="flex-1 h-8 rounded-[5px] bg-[#1D2026] hover:bg-[#242830] border border-[#2A2E36] text-[11px] font-medium text-[#F5F5F5] flex items-center justify-center gap-1 cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            Import SRT
          </button>
          <button
            onClick={handleExportSrt}
            className="flex-1 h-8 rounded-[5px] bg-[#1D2026] hover:bg-[#242830] border border-[#2A2E36] text-[11px] font-medium text-[#F5F5F5] flex items-center justify-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            Export SRT
          </button>
        </div>
        <input
          ref={srtInputRef}
          type="file"
          accept=".srt,.txt"
          onChange={handleImportSrt}
          className="hidden"
        />
        <button
          onClick={() =>
            addTextClip(
              {
                content: 'New Caption Line',
                fontSize: 40,
                backgroundColor: '#000000',
                backgroundOpacity: 0.72,
                preset: 'caption',
              },
              undefined,
              3,
              'Caption'
            )
          }
          className="w-full h-7 rounded-[5px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Add Caption at Playhead
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {captionClips.length === 0 ? (
          <p className="text-[11px] text-[#9298A3] text-center py-6">
            Import an SRT file or add captions manually.
          </p>
        ) : (
          captionClips.map((c) => (
            <button
              key={c.id}
              onClick={() => selectClip(c.id)}
              className="w-full text-left p-2 rounded-[5px] bg-[#17191E] hover:bg-[#1D2026] border border-[#2A2E36] cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#8B7CFF]">
                <span>{c.startTime.toFixed(1)}s</span>
                <span>{(c.startTime + c.duration).toFixed(1)}s</span>
              </div>
              <p className="text-[11px] text-[#F5F5F5] mt-0.5 line-clamp-2">
                {c.text?.content}
              </p>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
