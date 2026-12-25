import { useRef, useState } from 'react';
import { Mic, Square, Volume2, VolumeX } from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { TimelineClip } from '../../types/editor';
import { processImportedFile } from '../../engine/mediaProcessor';

export function AudioPanel({ clip }: { clip: TimelineClip }) {
  const { updateClip, addMediaAsset, addAssetToTimeline, notify } = useEditorStore();
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const a = clip.audio;

  const setAudio = (patch: Partial<typeof a>) => {
    updateClip(clip.id, (c) => ({ ...c, audio: { ...c.audio, ...patch } }));
  };

  const toggleVoiceRecord = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `Voiceover_${Date.now()}.webm`, { type: 'audio/webm' });
        const asset = await processImportedFile(file, 'Audio');
        if (asset) {
          addMediaAsset(asset);
          addAssetToTimeline(asset.id);
          notify('Voiceover recorded to timeline');
        }
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      notify('Recording microphone…');
    } catch {
      notify('Microphone permission denied or unavailable');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setAudio({ muted: !a.muted })}
          className={`h-7 px-2.5 rounded-[5px] text-[11px] font-medium flex items-center gap-1.5 border cursor-pointer ${
            a.muted
              ? 'bg-[#F05A5B]/20 border-[#F05A5B]/50 text-[#F05A5B]'
              : 'bg-[#101114] border-[#2A2E36] text-[#F5F5F5]'
          }`}
        >
          {a.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          {a.muted ? 'Muted' : 'Active'}
        </button>

        <button
          onClick={toggleVoiceRecord}
          className={`h-7 px-2.5 rounded-[5px] text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
            recording
              ? 'bg-[#F05A5B] text-white'
              : 'bg-[#1D2026] hover:bg-[#242830] border border-[#2A2E36] text-[#F5F5F5]'
          }`}
        >
          {recording ? <Square className="w-3 h-3 fill-current" /> : <Mic className="w-3 h-3 text-[#31C48D]" />}
          {recording ? 'Stop' : 'Voiceover'}
        </button>
      </div>

      {/* Volume Meter Bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px]">
          <span className="text-[#9298A3]">Volume</span>
          <span className="font-mono tabular-nums text-[#F5F5F5]">{Math.round(a.volume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={2}
          step={0.05}
          value={a.volume}
          onChange={(e) => setAudio({ volume: Number(e.target.value) })}
          className="w-full h-1 cursor-pointer"
        />
        <div className="h-1.5 w-full bg-[#101114] rounded-full overflow-hidden border border-[#2A2E36]/60">
          <div
            className="h-full bg-[#31C48D] transition-all"
            style={{ width: `${a.muted ? 0 : Math.min(100, a.volume * 50)}%` }}
          />
        </div>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-[#2A2E36]">
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#9298A3]">Stereo Pan</span>
            <span className="font-mono tabular-nums text-[#F5F5F5]">
              {a.pan === 0 ? 'Center' : a.pan < 0 ? `L ${Math.round(Math.abs(a.pan) * 100)}` : `R ${Math.round(a.pan * 100)}`}
            </span>
          </div>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.05}
            value={a.pan}
            onChange={(e) => setAudio({ pan: Number(e.target.value) })}
            className="w-full h-1 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#9298A3]">Fade In</span>
              <span className="font-mono tabular-nums text-[#F5F5F5]">{a.fadeIn.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={0.1}
              value={a.fadeIn}
              onChange={(e) => setAudio({ fadeIn: Number(e.target.value) })}
              className="w-full h-1 cursor-pointer"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#9298A3]">Fade Out</span>
              <span className="font-mono tabular-nums text-[#F5F5F5]">{a.fadeOut.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={0.1}
              value={a.fadeOut}
              onChange={(e) => setAudio({ fadeOut: Number(e.target.value) })}
              className="w-full h-1 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 3-Band EQ */}
      <div className="space-y-2.5 pt-2 border-t border-[#2A2E36]">
        <p className="text-[11px] font-medium text-[#F5F5F5]">Equalizer (3-Band)</p>
        {[
          { key: 'eqLow' as const, label: 'Low (100Hz)', val: a.eqLow },
          { key: 'eqMid' as const, label: 'Mid (1kHz)', val: a.eqMid },
          { key: 'eqHigh' as const, label: 'High (8kHz)', val: a.eqHigh },
        ].map((band) => (
          <div key={band.key} className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[#9298A3]">{band.label}</span>
              <span className="font-mono tabular-nums text-[#F5F5F5]">{band.val > 0 ? `+${band.val}` : band.val} dB</span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={band.val}
              onChange={(e) => setAudio({ [band.key]: Number(e.target.value) })}
              className="w-full h-1 cursor-pointer"
            />
          </div>
        ))}
      </div>

      {/* FX Toggles */}
      <div className="space-y-2 pt-2 border-t border-[#2A2E36]">
        <p className="text-[11px] font-medium text-[#F5F5F5]">Dynamics & Space</p>
        <div className="flex justify-between text-[11px]">
          <span className="text-[#9298A3]">Reverb</span>
          <span className="font-mono tabular-nums text-[#F5F5F5]">{a.reverb}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={a.reverb}
          onChange={(e) => setAudio({ reverb: Number(e.target.value) })}
          className="w-full h-1 cursor-pointer"
        />

        <div className="flex justify-between text-[11px]">
          <span className="text-[#9298A3]">Echo</span>
          <span className="font-mono tabular-nums text-[#F5F5F5]">{a.echo}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={a.echo}
          onChange={(e) => setAudio({ echo: Number(e.target.value) })}
          className="w-full h-1 cursor-pointer"
        />

        <label className="flex items-center justify-between text-[11px] text-[#9298A3] pt-1 cursor-pointer">
          <span>Compressor</span>
          <input
            type="checkbox"
            checked={a.compressor}
            onChange={(e) => setAudio({ compressor: e.target.checked })}
            className="accent-[#8B7CFF]"
          />
        </label>
        <label className="flex items-center justify-between text-[11px] text-[#9298A3] cursor-pointer">
          <span>Noise Reduction</span>
          <input
            type="checkbox"
            checked={a.noiseReduction}
            onChange={(e) => setAudio({ noiseReduction: e.target.checked })}
            className="accent-[#8B7CFF]"
          />
        </label>
      </div>
    </div>
  );
}
