import { useRef, useState } from 'react';
import { CheckCircle2, Download, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useEditorStore } from '../../stores/useEditorStore';
import {
  exportProjectVideo,
  getSupportedMimeType,
  triggerBlobDownload,
} from '../../engine/exportEngine';
import { createId, formatFileSize } from '../../utils/time';

const RESOLUTION_MAP = [
  { id: '480p', label: '480p SD', w: 854, h: 480 },
  { id: '720p', label: '720p HD', w: 1280, h: 720 },
  { id: '1080p', label: '1080p Full HD', w: 1920, h: 1080 },
  { id: '1440p', label: '1440p 2K', w: 2560, h: 1440 },
  { id: '2160p', label: '2160p 4K', w: 3840, h: 2160 },
];

export function ExportModal({ onClose }: { onClose: () => void }) {
  const { project, addExportHistory, notify } = useEditorStore();
  const [filename, setFilename] = useState(
    (project?.name || 'kronium-export').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  );
  const [format, setFormat] = useState<'webm' | 'mp4' | 'png-frame'>('webm');
  const [resId, setResId] = useState('1080p');
  const [fps, setFps] = useState(project?.settings.fps || 30);
  const [bitrateMbps, setBitrateMbps] = useState(8);
  const [includeAudio, setIncludeAudio] = useState(true);

  const [exporting, setExporting] = useState(false);
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; format: string } | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  if (!project) return null;

  const detected = getSupportedMimeType(format === 'png-frame' ? 'webm' : format);
  const isVertical = project.settings.height > project.settings.width;
  const chosenRes = RESOLUTION_MAP.find((r) => r.id === resId) ?? RESOLUTION_MAP[2];
  const outWidth = isVertical ? chosenRes.h : chosenRes.w;
  const outHeight = isVertical ? chosenRes.w : chosenRes.h;

  const startExport = async () => {
    setError(null);
    setResult(null);
    setExporting(true);
    setPercent(0);
    setStatus('Preparing canvas renderer…');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await exportProjectVideo(
        project,
        {
          filename,
          format,
          width: outWidth,
          height: outHeight,
          fps,
          videoBitrateMbps: bitrateMbps,
          includeAudio,
        },
        (p) => {
          setPercent(p.percent);
          setStatus(p.status);
        },
        controller.signal
      );

      setResult(res);
      triggerBlobDownload(res.blob, res.filename);
      await addExportHistory({
        id: createId('exp'),
        projectId: project.id,
        projectName: project.name,
        filename: res.filename,
        format: res.format,
        resolution: `${outWidth}×${outHeight}`,
        fps,
        duration: project.duration,
        sizeBytes: res.blob.size,
        createdAt: Date.now(),
      });
      notify(`Exported ${res.filename}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const cancelExport = () => {
    abortRef.current?.abort();
    setExporting(false);
    setStatus('Cancelled');
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={() => !exporting && onClose()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 6 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[8px] bg-[#17191E] border border-[#2A2E36] overflow-hidden"
      >
        <div className="h-12 px-5 border-b border-[#2A2E36] flex items-center justify-between">
          <h2 className="text-[14px] font-semibold text-[#F5F5F5]">Export Video</h2>
          <button
            onClick={() => (exporting ? cancelExport() : onClose())}
            className="p-1 text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-[11px] text-[#9298A3] mb-1">Output Filename</label>
            <input
              type="text"
              value={filename}
              disabled={exporting}
              onChange={(e) => setFilename(e.target.value)}
              className="w-full h-8 px-3 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] text-[#F5F5F5]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#9298A3] mb-1">Format</label>
              <select
                value={format}
                disabled={exporting}
                onChange={(e) => setFormat(e.target.value as 'webm' | 'mp4' | 'png-frame')}
                className="w-full h-8 px-2 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] text-[#F5F5F5]"
              >
                <option value="webm">WebM (VP9 / VP8)</option>
                <option value="mp4">MP4 (if supported)</option>
                <option value="png-frame">PNG Frame Snapshot</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#9298A3] mb-1">Resolution</label>
              <select
                value={resId}
                disabled={exporting}
                onChange={(e) => setResId(e.target.value)}
                className="w-full h-8 px-2 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] text-[#F5F5F5]"
              >
                {RESOLUTION_MAP.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {format !== 'png-frame' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#9298A3] mb-1">Frame Rate</label>
                  <select
                    value={fps}
                    disabled={exporting}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="w-full h-8 px-2 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] font-mono text-[#F5F5F5]"
                  >
                    {[24, 25, 30, 50, 60].map((r) => (
                      <option key={r} value={r}>
                        {r} FPS
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#9298A3] mb-1">Bitrate (Mbps)</label>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    disabled={exporting}
                    value={bitrateMbps}
                    onChange={(e) => setBitrateMbps(Number(e.target.value))}
                    className="w-full h-8 px-2.5 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] font-mono tabular-nums text-[#F5F5F5]"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between text-[12px] text-[#F5F5F5] cursor-pointer">
                <span>Include Audio Track</span>
                <input
                  type="checkbox"
                  checked={includeAudio}
                  disabled={exporting}
                  onChange={(e) => setIncludeAudio(e.target.checked)}
                  className="accent-[#8B7CFF]"
                />
              </label>

              <p className="text-[11px] text-[#9298A3]">
                Browser encoder: <span className="font-mono text-[#F5F5F5]">{detected.actualExt.toUpperCase()}</span> · {outWidth}×{outHeight}
              </p>
            </>
          )}

          {exporting && (
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9298A3]">{status}</span>
                <span className="font-mono tabular-nums text-[#8B7CFF]">{percent}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#101114] overflow-hidden border border-[#2A2E36]">
                <div
                  className="h-full bg-[#8B7CFF] transition-all duration-150"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-[12px] text-[#F05A5B] bg-[#F05A5B]/10 border border-[#F05A5B]/30 rounded-[5px] p-2.5">
              {error}
            </p>
          )}

          {result && (
            <div className="p-3 rounded-[5px] bg-[#31C48D]/12 border border-[#31C48D]/30 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#31C48D] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-[#F5F5F5] truncate">{result.filename}</p>
                  <p className="text-[10px] font-mono tabular-nums text-[#9298A3]">
                    {formatFileSize(result.blob.size)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => triggerBlobDownload(result.blob, result.filename)}
                className="h-7 px-2.5 rounded-[4px] bg-[#31C48D] text-[#101114] text-[11px] font-semibold cursor-pointer shrink-0"
              >
                Save Again
              </button>
            </div>
          )}
        </div>

        <div className="h-14 px-5 border-t border-[#2A2E36] flex items-center justify-end gap-2">
          {exporting ? (
            <button
              onClick={cancelExport}
              className="h-8 px-4 rounded-[5px] bg-[#1D2026] hover:bg-[#242830] border border-[#2A2E36] text-[12px] font-medium text-[#F5F5F5] cursor-pointer"
            >
              Cancel Render
            </button>
          ) : (
            <>
              <button
                onClick={onClose}
                className="h-8 px-3.5 rounded-[5px] text-[12px] font-medium text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={startExport}
                className="h-8 px-4 rounded-[5px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Start Export
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
