import { useRef, useState } from 'react';
import {
  FileAudio,
  FileImage,
  FileVideo,
  FolderPlus,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEditorStore } from '../../stores/useEditorStore';
import { processImportedFile } from '../../engine/mediaProcessor';
import { formatFileSize, formatShortTime } from '../../utils/time';
import { MediaAsset } from '../../types/editor';

export function MediaPanel({ filterKind }: { filterKind?: 'audio' }) {
  const {
    project,
    selectedAssetId,
    selectAsset,
    addMediaAsset,
    deleteMediaAsset,
    renameMediaAsset,
    relinkMediaAsset,
    addFolder,
    addAssetToTimeline,
    notify,
  } = useEditorStore();

  const [search, setSearch] = useState('');
  const [activeFolder, setActiveFolder] = useState<string>('All');
  const [isDragging, setIsDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const relinkInputRef = useRef<HTMLInputElement>(null);
  const [relinkTargetId, setRelinkTargetId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  if (!project) return null;

  const filtered = project.media.filter((asset) => {
    if (filterKind === 'audio' && asset.kind !== 'audio') return false;
    if (activeFolder !== 'All' && asset.folder !== activeFolder) return false;
    if (search.trim() && !asset.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleFiles = async (files: FileList | File[]) => {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    setImporting(true);
    let added = 0;
    for (const file of arr) {
      const targetFolder = filterKind === 'audio' ? 'Audio' : activeFolder === 'All' ? 'Footage' : activeFolder;
      const asset = await processImportedFile(file, targetFolder);
      if (asset) {
        addMediaAsset(asset);
        added++;
      }
    }
    setImporting(false);
    if (added > 0) notify(`Imported ${added} media file${added > 1 ? 's' : ''}`);
    else notify('Unsupported file format');
  };

  const handleRelinkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !relinkTargetId) return;
    const processed = await processImportedFile(file);
    if (processed) relinkMediaAsset(relinkTargetId, processed);
    setRelinkTargetId(null);
    e.target.value = '';
  };

  const handleDragStartAsset = (e: React.DragEvent, asset: MediaAsset) => {
    e.dataTransfer.setData('application/kronium-asset', asset.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div
      className={`h-full flex flex-col ${isDragging ? 'ring-1 ring-inset ring-[#8B7CFF]' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length > 0) {
          handleFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Import Header */}
      <div className="p-3 space-y-2.5 border-b border-[#2A2E36]">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="w-full h-8 flex items-center justify-center gap-1.5 rounded-[5px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
        >
          <Upload className="w-3.5 h-3.5" />
          {importing ? 'Importing…' : filterKind === 'audio' ? 'Import Audio' : 'Import Media'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={
            filterKind === 'audio'
              ? 'audio/*,.mp3,.wav,.aac,.m4a,.ogg'
              : 'video/*,audio/*,image/*,.mp4,.mov,.webm,.mkv,.mp3,.wav,.aac,.png,.jpg,.jpeg,.svg,.gif'
          }
          onChange={(e) => {
            if (e.target.files) handleFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
        <input
          ref={relinkInputRef}
          type="file"
          onChange={handleRelinkFile}
          className="hidden"
        />

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#9298A3] absolute left-2 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bin..."
            className="w-full h-7 pl-7 pr-2 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] text-[#F5F5F5] placeholder:text-[#9298A3] focus:outline-none focus:border-[#8B7CFF]"
          />
        </div>

        {!filterKind && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {['All', ...project.folders].map((folder) => (
              <button
                key={folder}
                onClick={() => setActiveFolder(folder)}
                className={`px-2 py-0.5 rounded-[4px] text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFolder === folder
                    ? 'bg-[#1D2026] text-[#F5F5F5]'
                    : 'text-[#9298A3] hover:text-[#F5F5F5]'
                }`}
              >
                {folder}
              </button>
            ))}
            <button
              onClick={() => {
                const name = `Folder ${project.folders.length + 1}`;
                addFolder(name);
                setActiveFolder(name);
              }}
              title="New folder"
              className="p-1 text-[#9298A3] hover:text-[#F5F5F5] shrink-0 cursor-pointer"
            >
              <FolderPlus className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Assets Grid / List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filtered.length === 0 ? (
          <div className="border border-dashed border-[#2A2E36] rounded-[6px] p-5 text-center mt-2">
            <p className="text-[12px] font-medium text-[#F5F5F5]">Drop files here</p>
            <p className="text-[11px] text-[#9298A3] mt-1">
              {filterKind === 'audio'
                ? 'MP3, WAV, AAC, OGG supported.'
                : 'MP4, MOV, WebM, MP3, WAV, PNG, JPG, SVG, GIF.'}
            </p>
          </div>
        ) : (
          filtered.map((asset) => {
            const selected = selectedAssetId === asset.id;
            return (
              <div
                key={asset.id}
                draggable={!asset.missing}
                onDragStart={(e) => handleDragStartAsset(e, asset)}
                onClick={() => selectAsset(asset.id)}
                className={`p-2 rounded-[5px] border transition-colors cursor-pointer group ${
                  selected
                    ? 'bg-[#1D2026] border-[#8B7CFF]'
                    : 'bg-[#17191E] border-[#2A2E36] hover:border-[#3A3F4A]'
                }`}
              >
                <div className="flex gap-2.5">
                  <div className="w-16 h-11 rounded-[4px] bg-[#101114] border border-[#2A2E36] overflow-hidden shrink-0 flex items-center justify-center relative">
                    {asset.thumbnailUrl ? (
                      <img
                        src={asset.thumbnailUrl}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : asset.kind === 'audio' ? (
                      <FileAudio className="w-4 h-4 text-[#31C48D]" />
                    ) : asset.kind === 'video' ? (
                      <FileVideo className="w-4 h-4 text-[#8B7CFF]" />
                    ) : (
                      <FileImage className="w-4 h-4 text-[#9298A3]" />
                    )}
                    <span className="absolute bottom-0.5 right-0.5 px-1 rounded-[2px] bg-[#101114]/90 text-[9px] font-mono tabular-nums text-[#F5F5F5]">
                      {formatShortTime(asset.duration)}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    {renamingId === asset.id ? (
                      <input
                        autoFocus
                        type="text"
                        value={renameDraft}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={() => {
                          if (renameDraft.trim()) renameMediaAsset(asset.id, renameDraft);
                          setRenamingId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (renameDraft.trim()) renameMediaAsset(asset.id, renameDraft);
                            setRenamingId(null);
                          } else if (e.key === 'Escape') {
                            setRenamingId(null);
                          }
                        }}
                        className="w-full h-5 px-1 rounded-[3px] bg-[#101114] border border-[#8B7CFF] text-[11px] text-[#F5F5F5] focus:outline-none"
                      />
                    ) : (
                      <p
                        className="text-[11px] font-medium text-[#F5F5F5] truncate"
                        title={`${asset.name} (double-click to rename)`}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setRenamingId(asset.id);
                          setRenameDraft(asset.name);
                        }}
                      >
                        {asset.name}
                      </p>
                    )}
                    <p className="text-[10px] text-[#9298A3] mt-0.5 tabular-nums">
                      {asset.width > 0 ? `${asset.width}×${asset.height} · ` : ''}
                      {formatFileSize(asset.size)}
                    </p>
                    {asset.missing && (
                      <p className="text-[10px] text-[#E8AA50] mt-0.5">Missing source — relink</p>
                    )}

                    <div className="flex items-center gap-1 mt-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          addAssetToTimeline(asset.id);
                        }}
                        disabled={asset.missing}
                        className="h-5 px-1.5 flex items-center gap-0.5 rounded-[3px] bg-[#101114] hover:bg-[#8B7CFF] text-[#F5F5F5] hover:text-[#101114] text-[10px] font-medium transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        Add
                      </button>
                      {asset.missing && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRelinkTargetId(asset.id);
                            relinkInputRef.current?.click();
                          }}
                          className="h-5 px-1.5 flex items-center gap-0.5 rounded-[3px] bg-[#E8AA50]/20 text-[#E8AA50] text-[10px] cursor-pointer"
                        >
                          <RefreshCw className="w-2.5 h-2.5" />
                          Relink
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteMediaAsset(asset.id);
                        }}
                        title="Remove asset"
                        className="h-5 w-5 ml-auto flex items-center justify-center rounded-[3px] text-[#9298A3] hover:text-[#F05A5B] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
