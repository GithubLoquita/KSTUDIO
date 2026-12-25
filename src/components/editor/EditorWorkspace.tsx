import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Captions,
  Download,
  Film,
  LayoutTemplate,
  Maximize2,
  Move,
  Music,
  PanelLeft,
  PanelRight,
  Redo2,
  Save,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  SquareStack,
  Sticker,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEditorStore } from '../../stores/useEditorStore';
import { SidebarTab } from '../../types/editor';
import { STARTER_TEMPLATES } from '../../utils/samples';
import { BrandMark } from '../BrandMark';
import { MediaPanel } from '../media/MediaPanel';
import { EffectsPanel } from '../effects/EffectsPanel';
import { CaptionsPanel } from '../captions/CaptionsPanel';
import { MotionPanel } from '../motion/MotionPanel';
import { PreviewMonitor } from '../preview/PreviewMonitor';
import { InspectorPanel } from '../inspector/InspectorPanel';
import { Timeline } from '../timeline/Timeline';
import { ExportModal } from '../export/ExportModal';

const SIDEBAR_ITEMS: { id: SidebarTab; label: string; icon: React.ReactNode }[] = [
  { id: 'media', label: 'Media', icon: <Film className="w-4 h-4" /> },
  { id: 'audio', label: 'Audio', icon: <Music className="w-4 h-4" /> },
  { id: 'effects', label: 'Effects', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'motion', label: 'Motion', icon: <Move className="w-4 h-4" /> },
  { id: 'transitions', label: 'Trans.', icon: <SquareStack className="w-4 h-4" /> },
  { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
  { id: 'graphics', label: 'Shapes', icon: <Shapes className="w-4 h-4" /> },
  { id: 'captions', label: 'Captions', icon: <Captions className="w-4 h-4" /> },
  { id: 'stickers', label: 'Stickers', icon: <Sticker className="w-4 h-4" /> },
  { id: 'templates', label: 'Presets', icon: <LayoutTemplate className="w-4 h-4" /> },
];

export function EditorWorkspace() {
  const {
    project,
    sidebarTab,
    isDirty,
    past,
    future,
    toastMessage,
    preferences,
    setView,
    setSidebarTab,
    renameProject,
    saveCurrentProject,
    undo,
    redo,
    togglePlay,
    setActiveTool,
    splitAtPlayhead,
    copySelectedClip,
    pasteClipAtPlayhead,
    deleteSelectedClip,
    stepFrame,
    setCurrentTime,
    setZoom,
    zoom,
    addMarker,
    addGraphicClip,
    openTemplate,
  } = useEditorStore();

  const [exportOpen, setExportOpen] = useState(false);
  // Responsive drawers for tablet (<xl) and mobile (<md)
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);

  // Periodic IndexedDB autosave
  useEffect(() => {
    const intervalMs = Math.max(5, preferences.autoSaveIntervalSec) * 1000;
    const timer = setInterval(() => {
      if (useEditorStore.getState().isDirty) {
        useEditorStore.getState().saveCurrentProject(true);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [preferences.autoSaveIntervalSec]);

  // Professional Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (inInput) return;

      const mod = e.ctrlKey || e.metaKey;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (mod && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        redo();
      } else if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveCurrentProject(false);
      } else if (mod && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setExportOpen(true);
      } else if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelectedClip();
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteClipAtPlayhead();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelectedClip(false);
      } else if (e.key.toLowerCase() === 'v') {
        setActiveTool('select');
      } else if (e.key.toLowerCase() === 'c') {
        setActiveTool('razor');
      } else if (e.key.toLowerCase() === 'b') {
        setActiveTool('ripple');
      } else if (e.key.toLowerCase() === 's') {
        splitAtPlayhead();
      } else if (e.key.toLowerCase() === 'm') {
        addMarker();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepFrame(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepFrame(1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setCurrentTime(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        const p = useEditorStore.getState().project;
        if (p) setCurrentTime(p.duration);
      } else if (e.key === '+' || e.key === '=') {
        setZoom(zoom + 16);
      } else if (e.key === '-') {
        setZoom(zoom - 16);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    togglePlay,
    undo,
    redo,
    saveCurrentProject,
    copySelectedClip,
    pasteClipAtPlayhead,
    deleteSelectedClip,
    setActiveTool,
    splitAtPlayhead,
    addMarker,
    stepFrame,
    setCurrentTime,
    setZoom,
    zoom,
  ]);

  if (!project) return null;

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const renderSidebarContent = () => (
    <>
      {sidebarTab === 'media' && <MediaPanel />}
      {sidebarTab === 'audio' && <MediaPanel filterKind="audio" />}
      {sidebarTab === 'effects' && <EffectsPanel mode="effects" />}
      {sidebarTab === 'motion' && (
        <div className="h-full overflow-y-auto p-3">
          <MotionPanel />
        </div>
      )}
      {sidebarTab === 'transitions' && <EffectsPanel mode="transitions" />}
      {sidebarTab === 'text' && <CaptionsPanel mode="text" />}
      {sidebarTab === 'captions' && <CaptionsPanel mode="captions" />}

      {sidebarTab === 'graphics' && (
        <div className="h-full overflow-y-auto p-3 grid grid-cols-2 gap-2 content-start">
          {[
            { name: 'Rectangle', kind: 'rect' as const, w: 420, h: 240, fill: '#8B7CFF' },
            { name: 'Pill Shape', kind: 'pill' as const, w: 380, h: 90, fill: '#1D2026' },
            { name: 'Circle', kind: 'circle' as const, w: 240, h: 240, fill: '#31C48D' },
            { name: 'Divider Line', kind: 'line' as const, w: 620, h: 8, fill: '#F5F5F5' },
            { name: 'Arrow', kind: 'arrow' as const, w: 360, h: 60, fill: '#E8AA50' },
          ].map((shape) => (
            <button
              key={shape.name}
              onClick={() =>
                addGraphicClip(
                  {
                    kind: shape.kind,
                    fillColor: shape.fill,
                    strokeColor: '#F5F5F5',
                    strokeWidth: shape.kind === 'line' || shape.kind === 'arrow' ? 6 : 2,
                    width: shape.w,
                    height: shape.h,
                    radius: 14,
                  },
                  shape.name
                )
              }
              className="p-3 rounded-[5px] bg-[#1D2026] hover:bg-[#252A33] border border-[#2A2E36] text-[11px] font-medium text-[#F5F5F5] cursor-pointer text-center"
            >
              {shape.name}
            </button>
          ))}
        </div>
      )}

      {sidebarTab === 'stickers' && (
        <div className="h-full overflow-y-auto p-3 grid grid-cols-2 gap-2 content-start">
          {['NEW', 'LIVE', 'REC', 'HD 4K', 'INTRO', 'OUTRO', 'SUBSCRIBE', 'CHAPTER'].map((label) => (
            <button
              key={label}
              onClick={() =>
                addGraphicClip(
                  {
                    kind: 'sticker',
                    fillColor: label === 'REC' || label === 'LIVE' ? '#D9434F' : '#8B7CFF',
                    strokeColor: '#101114',
                    strokeWidth: 0,
                    width: 240,
                    height: 74,
                    radius: 10,
                    label,
                  },
                  label
                )
              }
              className="h-12 rounded-[5px] bg-[#1D2026] hover:bg-[#252A33] border border-[#2A2E36] text-[12px] font-semibold text-[#F5F5F5] cursor-pointer"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {sidebarTab === 'templates' && (
        <div className="h-full overflow-y-auto p-3 space-y-2">
          {STARTER_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              onClick={() => {
                openTemplate(tpl.id);
                setLeftDrawerOpen(false);
              }}
              className="w-full text-left rounded-[5px] bg-[#1D2026] hover:border-[#8B7CFF]/60 border border-[#2A2E36] overflow-hidden cursor-pointer"
            >
              <img
                src={tpl.thumbnail}
                alt={tpl.name}
                referrerPolicy="no-referrer"
                className="w-full h-20 object-cover"
              />
              <div className="p-2">
                <p className="text-[11px] font-medium text-[#F5F5F5] truncate">{tpl.name}</p>
                <p className="text-[10px] text-[#9298A3]">
                  {tpl.aspectRatio} · {tpl.fps} fps
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </>
  );

  const openMobileTab = (tab: SidebarTab) => {
    if (leftDrawerOpen && sidebarTab === tab) {
      setLeftDrawerOpen(false);
      return;
    }
    setSidebarTab(tab);
    setRightDrawerOpen(false);
    setLeftDrawerOpen(true);
  };

  return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-[#101114] text-[#F5F5F5] flex flex-col">
      {/* Top Toolbar */}
      <header className="h-12 shrink-0 bg-[#17191E] border-b border-[#2A2E36] px-2 sm:px-3 flex items-center justify-between gap-2 pt-safe">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            onClick={() => setView('dashboard')}
            title="Back to Home Dashboard"
            className="h-8 px-1.5 sm:px-2 rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] flex items-center gap-1.5 text-[12px] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline-flex">
              <BrandMark size={20} />
            </span>
          </button>

          <span className="w-px h-4 bg-[#2A2E36] hidden sm:block" />

          <input
            type="text"
            value={project.name}
            onChange={(e) => renameProject(project.id, e.target.value)}
            className="bg-transparent text-[12px] sm:text-[13px] font-semibold text-[#F5F5F5] px-1 py-0.5 rounded-[4px] border border-transparent hover:border-[#2A2E36] focus:border-[#8B7CFF] focus:outline-none truncate max-w-[115px] sm:max-w-[180px] md:max-w-[220px]"
          />

          <span className="text-[11px] font-mono tabular-nums text-[#9298A3] whitespace-nowrap hidden lg:inline">
            {project.settings.width}×{project.settings.height} · {project.settings.fps} fps
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Tablet drawer toggles */}
          <button
            onClick={() => {
              setRightDrawerOpen(false);
              setLeftDrawerOpen((v) => !v);
            }}
            title="Toggle Media & Tools"
            className={`hidden md:flex xl:hidden w-8 h-8 items-center justify-center rounded-[5px] cursor-pointer ${
              leftDrawerOpen ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]' : 'text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026]'
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setLeftDrawerOpen(false);
              setRightDrawerOpen((v) => !v);
            }}
            title="Toggle Inspector"
            className={`hidden md:flex xl:hidden w-8 h-8 items-center justify-center rounded-[5px] cursor-pointer ${
              rightDrawerOpen ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]' : 'text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026]'
            }`}
          >
            <PanelRight className="w-4 h-4" />
          </button>

          <button
            onClick={undo}
            disabled={past.length === 0}
            title="Undo (Ctrl+Z)"
            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            className="hidden sm:flex w-8 h-8 items-center justify-center rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => saveCurrentProject(false)}
            title="Save project locally (Ctrl+S)"
            className="h-8 px-2 sm:px-2.5 rounded-[5px] bg-[#1D2026] hover:bg-[#252A33] border border-[#2A2E36] text-[12px] font-medium text-[#F5F5F5] flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#31C48D]" />
            <span className="hidden sm:inline">{isDirty ? 'Save*' : 'Saved'}</span>
          </button>

          <button
            onClick={toggleFullscreen}
            title="Fullscreen"
            className="hidden md:flex w-8 h-8 items-center justify-center rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setExportOpen(true)}
            className="h-8 px-2.5 sm:px-3 rounded-[5px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Desktop Left Icon Rail */}
        <nav className="hidden xl:flex w-[58px] shrink-0 bg-[#17191E] border-r border-[#2A2E36] py-2 flex-col items-center gap-1 overflow-y-auto">
          {SIDEBAR_ITEMS.map((item) => {
            const active = sidebarTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSidebarTab(item.id)}
                className={`w-12 py-1.5 rounded-[5px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1D2026] text-[#8B7CFF]'
                    : 'text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026]/50'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop Left Drawer Panel */}
        <aside className="hidden xl:flex w-[260px] shrink-0 bg-[#17191E] border-r border-[#2A2E36] flex-col overflow-hidden">
          <div className="h-9 px-3 border-b border-[#2A2E36] flex items-center text-[11px] font-semibold text-[#F5F5F5] capitalize shrink-0">
            {sidebarTab}
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">{renderSidebarContent()}</div>
        </aside>

        {/* Center Preview Monitor */}
        <PreviewMonitor />

        {/* Desktop Right Inspector */}
        <div className="hidden xl:flex shrink-0">
          <InspectorPanel />
        </div>

        {/* Tablet/Mobile Slide-Over / Bottom-Sheet Left Tools Drawer */}
        <AnimatePresence>
          {leftDrawerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setLeftDrawerOpen(false)}
              className="xl:hidden fixed inset-0 z-40 bg-black/55 flex flex-col justify-end md:flex-row md:justify-start md:pt-12"
            >
              <motion.div
                initial={{ y: 260, opacity: 0.85 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 260, opacity: 0.85 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full h-[64vh] md:h-full md:w-[320px] bg-[#17191E] border-t md:border-t-0 md:border-r border-[#2A2E36] rounded-t-[14px] md:rounded-none flex flex-col overflow-hidden pb-safe"
              >
                <div className="md:hidden flex justify-center pt-2 pb-1 shrink-0">
                  <div className="w-10 h-1 rounded-full bg-[#2A2E36]" />
                </div>
                <div className="h-10 px-3 border-b border-[#2A2E36] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {SIDEBAR_ITEMS.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setSidebarTab(item.id)}
                        className={`h-7 px-2.5 rounded-[5px] text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          sidebarTab === item.id
                            ? 'bg-[#1D2026] text-[#8B7CFF]'
                            : 'text-[#9298A3] hover:text-[#F5F5F5]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setLeftDrawerOpen(false)}
                    aria-label="Close panel"
                    className="w-7 h-7 flex items-center justify-center text-[#9298A3] hover:text-[#F5F5F5] shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">{renderSidebarContent()}</div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tablet/Mobile Slide-Over / Bottom-Sheet Right Inspector */}
        <AnimatePresence>
          {rightDrawerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setRightDrawerOpen(false)}
              className="xl:hidden fixed inset-0 z-40 bg-black/55 flex flex-col justify-end md:flex-row md:justify-end md:pt-12"
            >
              <motion.div
                initial={{ y: 260, opacity: 0.85 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 260, opacity: 0.85 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full h-[64vh] md:h-full md:w-[320px] bg-[#17191E] border-t md:border-t-0 md:border-l border-[#2A2E36] rounded-t-[14px] md:rounded-none flex flex-col overflow-hidden pb-safe"
              >
                <div className="md:hidden flex justify-center pt-2 pb-1 shrink-0">
                  <div className="w-10 h-1 rounded-full bg-[#2A2E36]" />
                </div>
                <div className="h-9 px-3 border-b border-[#2A2E36] flex items-center justify-between shrink-0">
                  <span className="text-[11px] font-semibold text-[#F5F5F5]">Clip Inspector</span>
                  <button
                    onClick={() => setRightDrawerOpen(false)}
                    aria-label="Close inspector"
                    className="w-7 h-7 flex items-center justify-center text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 flex overflow-hidden">
                  <InspectorPanel fluid />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Multitrack Timeline */}
      <Timeline />

      {/* Mobile Bottom Tool Dock */}
      <nav className="md:hidden shrink-0 bg-[#17191E] border-t border-[#2A2E36] grid grid-cols-5 pb-safe">
        <button
          onClick={() => openMobileTab('media')}
          className={`h-13 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            leftDrawerOpen && (sidebarTab === 'media' || sidebarTab === 'audio') ? 'text-[#8B7CFF]' : 'text-[#9298A3]'
          }`}
        >
          <Film className="w-4 h-4" />
          <span>Media</span>
        </button>
        <button
          onClick={() => openMobileTab('effects')}
          className={`h-13 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            leftDrawerOpen && (sidebarTab === 'effects' || sidebarTab === 'transitions') ? 'text-[#8B7CFF]' : 'text-[#9298A3]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Effects</span>
        </button>
        <button
          onClick={() => openMobileTab('text')}
          className={`h-13 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            leftDrawerOpen && (sidebarTab === 'text' || sidebarTab === 'captions') ? 'text-[#8B7CFF]' : 'text-[#9298A3]'
          }`}
        >
          <Type className="w-4 h-4" />
          <span>Text</span>
        </button>
        <button
          onClick={() => openMobileTab('graphics')}
          className={`h-13 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            leftDrawerOpen && (sidebarTab === 'graphics' || sidebarTab === 'stickers') ? 'text-[#8B7CFF]' : 'text-[#9298A3]'
          }`}
        >
          <Shapes className="w-4 h-4" />
          <span>Shapes</span>
        </button>
        <button
          onClick={() => {
            setLeftDrawerOpen(false);
            setRightDrawerOpen((v) => !v);
          }}
          className={`h-13 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            rightDrawerOpen ? 'text-[#8B7CFF]' : 'text-[#9298A3]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Adjust</span>
        </button>
      </nav>

      {/* Export Dialog */}
      <AnimatePresence>
        {exportOpen && <ExportModal onClose={() => setExportOpen(false)} />}
      </AnimatePresence>

      {/* Subtle Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.16 }}
            className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-5 z-50 px-3.5 py-2 rounded-[6px] bg-[#1D2026] border border-[#2A2E36] text-[12px] font-medium text-[#F5F5F5] whitespace-nowrap"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
