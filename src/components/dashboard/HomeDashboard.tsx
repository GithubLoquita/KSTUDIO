import { useMemo, useRef, useState } from 'react';
import {
  Clock,
  Copy,
  Download,
  FolderOpen,
  HelpCircle,
  LayoutGrid,
  Menu,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEditorStore } from '../../stores/useEditorStore';
import { PROJECT_PRESETS } from '../../types/editor';
import { STARTER_TEMPLATES } from '../../utils/samples';
import { formatFileSize, formatRelativeTime, formatShortTime } from '../../utils/time';
import { BrandMark } from '../BrandMark';

type DashboardSection = 'projects' | 'templates' | 'exports' | 'settings' | 'help';

export function HomeDashboard() {
  const {
    projects,
    exportHistory,
    preferences,
    createNewProject,
    openTemplate,
    openProject,
    duplicateProject,
    deleteProject,
    importProjectJson,
    updatePreferences,
    notify,
  } = useEditorStore();

  const [section, setSection] = useState<DashboardSection>('projects');
  const [search, setSearch] = useState('');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // New project dialog state
  const [projName, setProjName] = useState('Untitled Sequence');
  const [selectedPresetId, setSelectedPresetId] = useState('youtube');
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [fps, setFps] = useState(30);
  const [aspectRatio, setAspectRatio] = useState('16:9');

  const jsonInputRef = useRef<HTMLInputElement>(null);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => p.name.toLowerCase().includes(q));
  }, [projects, search]);

  const applyPreset = (id: string) => {
    setSelectedPresetId(id);
    const p = PROJECT_PRESETS.find((item) => item.id === id);
    if (p) {
      setWidth(p.width);
      setHeight(p.height);
      setFps(p.fps);
      setAspectRatio(p.aspectRatio);
    }
  };

  const handleCreate = async () => {
    const w = Math.max(320, Math.min(4096, Number(width) || 1920));
    const h = Math.max(240, Math.min(4096, Number(height) || 1080));
    const f = Math.max(12, Math.min(120, Number(fps) || 30));
    await createNewProject(projName, w, h, f, aspectRatio);
    setNewModalOpen(false);
  };

  const handleImportProjectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await importProjectJson(text);
    e.target.value = '';
  };

  const exportProjectFile = (id: string) => {
    const p = projects.find((item) => item.id === id);
    if (!p) return;
    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.kronium.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify('Project file exported');
  };

  const navItems: { id: DashboardSection; label: string; icon: React.ReactNode }[] = [
    { id: 'projects', label: 'Recent Projects', icon: <Clock className="w-4 h-4" /> },
    { id: 'templates', label: 'Templates', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'exports', label: 'Export History', icon: <Download className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'help', label: 'Help Center', icon: <HelpCircle className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#101114] text-[#F5F5F5] flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Sidebar */}
      <aside className="hidden lg:flex w-[236px] shrink-0 bg-[#17191E] border-r border-[#2A2E36] flex-col justify-between p-4 sticky top-0 h-[100dvh]">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-1">
            <BrandMark size={26} />
            <span className="text-[14px] font-semibold tracking-tight text-[#F5F5F5] whitespace-nowrap">
              KRONIUM STUDIO
            </span>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => setNewModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 h-9 px-3 rounded-[6px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] font-semibold text-[13px] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Project
            </button>
            <button
              onClick={() => jsonInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 h-9 px-3 rounded-[6px] bg-[#1D2026] hover:bg-[#242830] border border-[#2A2E36] text-[#F5F5F5] font-medium text-[13px] transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 text-[#9298A3]" />
              Open Project
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json"
              onChange={handleImportProjectFile}
              className="hidden"
            />
          </div>

          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center gap-2.5 h-8 px-2.5 rounded-[5px] text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D2026] text-[#F5F5F5]'
                      : 'text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026]/50'
                  }`}
                >
                  <span className={active ? 'text-[#8B7CFF]' : 'text-[#9298A3]'}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#2A2E36] px-1">
          <p className="text-[12px] text-[#9298A3] leading-relaxed">
            Create Without Limits
          </p>
          <p className="text-[11px] text-[#9298A3]/75 mt-1">
            Local IndexedDB storage · No account required
          </p>
        </div>
      </aside>

      {/* Mobile & Tablet Slide-out Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 bg-black/65 lg:hidden flex"
          >
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-[260px] max-w-[82vw] h-full bg-[#17191E] border-r border-[#2A2E36] flex flex-col justify-between p-4 pt-safe pb-safe"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <BrandMark size={24} />
                    <span className="text-[14px] font-semibold tracking-tight text-[#F5F5F5] whitespace-nowrap">
                      KRONIUM STUDIO
                    </span>
                  </div>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close menu"
                    className="w-9 h-9 flex items-center justify-center rounded-[5px] text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setNewModalOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 h-10 px-3 rounded-[6px] bg-[#8B7CFF] text-[#101114] font-semibold text-[13px] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    New Project
                  </button>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      jsonInputRef.current?.click();
                    }}
                    className="w-full flex items-center justify-center gap-2 h-10 px-3 rounded-[6px] bg-[#1D2026] border border-[#2A2E36] text-[#F5F5F5] font-medium text-[13px] cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4 text-[#9298A3]" />
                    Open Project
                  </button>
                </div>

                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setSection(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 h-10 px-3 rounded-[5px] text-[13px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1D2026] text-[#F5F5F5]'
                            : 'text-[#9298A3] hover:text-[#F5F5F5]'
                        }`}
                      >
                        <span className={active ? 'text-[#8B7CFF]' : 'text-[#9298A3]'}>{item.icon}</span>
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-[#2A2E36]">
                <p className="text-[12px] text-[#9298A3]">Create Without Limits</p>
                <p className="text-[11px] text-[#9298A3]/75 mt-1">Local storage · No account needed</p>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-14 bg-[#101114]/95 backdrop-blur-md border-b border-[#2A2E36] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 shrink-0 pt-safe">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-9 h-9 -ml-1.5 flex items-center justify-center rounded-[6px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#17191E] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden shrink-0">
              <BrandMark size={22} />
            </div>
            <h1 className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#F5F5F5] whitespace-nowrap truncate">
              {section === 'projects' && 'Projects'}
              {section === 'templates' && 'Templates'}
              {section === 'exports' && 'Exports'}
              {section === 'settings' && 'Preferences'}
              {section === 'help' && 'Help Center'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {section === 'projects' && (
              <div className="relative hidden sm:block w-48 md:w-64">
                <Search className="w-3.5 h-3.5 text-[#9298A3] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search projects..."
                  className="w-full h-8 pl-8 pr-3 rounded-[5px] bg-[#17191E] border border-[#2A2E36] text-[12px] text-[#F5F5F5] placeholder:text-[#9298A3] focus:outline-none focus:border-[#8B7CFF]"
                />
              </div>
            )}
            <button
              onClick={() => setNewModalOpen(true)}
              className="lg:hidden h-8 px-3 rounded-[6px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] text-[12px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-8 max-w-[1200px] w-full">
          {section === 'projects' && (
            <div className="sm:hidden relative mb-5">
              <Search className="w-3.5 h-3.5 text-[#9298A3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects..."
                className="w-full h-9 pl-9 pr-3 rounded-[6px] bg-[#17191E] border border-[#2A2E36] text-[13px] text-[#F5F5F5] placeholder:text-[#9298A3] focus:outline-none focus:border-[#8B7CFF]"
              />
            </div>
          )}
          {section === 'projects' && (
            <div className="space-y-8">
              {/* Quick Format Presets Row */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[12px] font-medium text-[#9298A3]">Start from Format</h2>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {PROJECT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => createNewProject(preset.name, preset.width, preset.height, preset.fps, preset.aspectRatio)}
                      className="text-left p-3 rounded-[6px] bg-[#17191E] hover:bg-[#1D2026] border border-[#2A2E36] hover:border-[#8B7CFF]/60 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[12px] font-medium text-[#F5F5F5] truncate">{preset.aspectRatio}</span>
                        <span className="text-[11px] font-mono tabular-nums text-[#9298A3]">{preset.fps}fps</span>
                      </div>
                      <p className="text-[12px] font-medium text-[#F5F5F5] truncate group-hover:text-[#8B7CFF] transition-colors">
                        {preset.name.replace(/\s+\d.*/, '')}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#9298A3] mt-0.5">
                        {preset.width}×{preset.height}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Projects */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[12px] font-medium text-[#9298A3]">
                    Recent Projects
                  </h2>
                  <span className="text-[12px] text-[#9298A3] tabular-nums">
                    {filteredProjects.length} saved locally
                  </span>
                </div>

                {filteredProjects.length === 0 ? (
                  <div className="border border-dashed border-[#2A2E36] rounded-[8px] bg-[#17191E]/60 px-6 py-12 text-center">
                    <p className="text-[14px] font-medium text-[#F5F5F5]">No saved projects yet</p>
                    <p className="text-[12px] text-[#9298A3] mt-1 max-w-md mx-auto">
                      Create a blank timeline or open a ready-made cinematic template to begin editing immediately.
                    </p>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 mt-5">
                      <button
                        onClick={() => setNewModalOpen(true)}
                        className="h-10 sm:h-9 px-4 rounded-[6px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] font-semibold text-[13px] transition-colors cursor-pointer"
                      >
                        Create Blank Project
                      </button>
                      <button
                        onClick={() => openTemplate('tpl-cinema-reel')}
                        className="h-10 sm:h-9 px-4 rounded-[6px] bg-[#1D2026] hover:bg-[#242830] border border-[#2A2E36] text-[#F5F5F5] font-medium text-[13px] transition-colors cursor-pointer"
                      >
                        Open Demo Sequence
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredProjects.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-[6px] bg-[#17191E] border border-[#2A2E36] hover:border-[#8B7CFF]/50 overflow-hidden transition-colors group"
                      >
                        <button
                          onClick={() => openProject(p.id)}
                          className="block w-full aspect-video bg-[#101114] relative overflow-hidden cursor-pointer"
                        >
                          {p.thumbnailUrl ? (
                            <img
                              src={p.thumbnailUrl}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#9298A3] text-[12px]">
                              {p.settings.width}×{p.settings.height}
                            </div>
                          )}
                          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-[4px] bg-[#101114]/85 text-[11px] font-mono tabular-nums text-[#F5F5F5]">
                            {formatShortTime(p.duration)}
                          </span>
                        </button>
                        <div className="p-3 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <button
                              onClick={() => openProject(p.id)}
                              className="text-[13px] font-medium text-[#F5F5F5] truncate block hover:text-[#8B7CFF] cursor-pointer"
                            >
                              {p.name}
                            </button>
                            <div className="text-[11px] text-[#9298A3] mt-0.5 flex items-center gap-1.5 tabular-nums">
                              <span>{p.settings.aspectRatio}</span>
                              <span>·</span>
                              <span>{p.settings.fps} fps</span>
                              <span>·</span>
                              <span>{formatRelativeTime(p.updatedAt)}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => exportProjectFile(p.id)}
                              title="Download project JSON"
                              className="p-1.5 rounded-[4px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => duplicateProject(p.id)}
                              title="Duplicate project"
                              className="p-1.5 rounded-[4px] text-[#9298A3] hover:text-[#F5F5F5] hover:bg-[#1D2026] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deleteProject(p.id)}
                              title="Delete project"
                              className="p-1.5 rounded-[4px] text-[#9298A3] hover:text-[#F05A5B] hover:bg-[#1D2026] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Starter Templates Preview */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[12px] font-medium text-[#9298A3]">Starter Templates</h2>
                  <button
                    onClick={() => setSection('templates')}
                    className="text-[12px] text-[#8B7CFF] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {STARTER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      onClick={() => openTemplate(tpl.id)}
                      className="text-left rounded-[6px] bg-[#17191E] border border-[#2A2E36] hover:border-[#8B7CFF]/60 overflow-hidden transition-colors cursor-pointer group"
                    >
                      <div className="aspect-video bg-[#101114] relative overflow-hidden">
                        <img
                          src={tpl.thumbnail}
                          alt={tpl.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-[4px] bg-[#101114]/85 text-[11px] font-mono tabular-nums text-[#F5F5F5]">
                          {formatShortTime(tpl.duration)}
                        </span>
                      </div>
                      <div className="p-3">
                        <p className="text-[13px] font-medium text-[#F5F5F5] truncate group-hover:text-[#8B7CFF] transition-colors">
                          {tpl.name}
                        </p>
                        <p className="text-[11px] text-[#9298A3] mt-0.5">
                          {tpl.category} · {tpl.aspectRatio} · {tpl.fps} fps
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'templates' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {STARTER_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-[6px] bg-[#17191E] border border-[#2A2E36] overflow-hidden flex flex-col"
                >
                  <div className="aspect-video bg-[#101114] overflow-hidden">
                    <img
                      src={tpl.thumbnail}
                      alt={tpl.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-[11px] text-[#9298A3] mb-1">
                        {tpl.category} · {tpl.width}×{tpl.height} · {tpl.fps} fps
                      </div>
                      <h3 className="text-[15px] font-semibold text-[#F5F5F5]">{tpl.name}</h3>
                      <p className="text-[12px] text-[#9298A3] mt-1 leading-relaxed">
                        {tpl.description}
                      </p>
                    </div>
                    <button
                      onClick={() => openTemplate(tpl.id)}
                      className="h-9 px-4 rounded-[6px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] font-semibold text-[13px] transition-colors cursor-pointer w-fit"
                    >
                      Use Template
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {section === 'exports' && (
            <div>
              {exportHistory.length === 0 ? (
                <div className="border border-dashed border-[#2A2E36] rounded-[8px] bg-[#17191E]/60 px-6 py-12 text-center">
                  <p className="text-[14px] font-medium text-[#F5F5F5]">No exports recorded yet</p>
                  <p className="text-[12px] text-[#9298A3] mt-1">
                    Rendered videos from the editor export modal will be logged here automatically.
                  </p>
                </div>
              ) : (
                <div className="border border-[#2A2E36] rounded-[6px] overflow-x-auto bg-[#17191E]">
                  <table className="w-full min-w-[560px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#2A2E36] text-[11px] font-medium text-[#9298A3]">
                        <th className="py-2.5 px-4">Filename</th>
                        <th className="py-2.5 px-4">Project</th>
                        <th className="py-2.5 px-4">Format</th>
                        <th className="py-2.5 px-4">Resolution</th>
                        <th className="py-2.5 px-4 text-right">Size</th>
                        <th className="py-2.5 px-4 text-right">Exported</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2A2E36] text-[12px]">
                      {exportHistory.map((item) => (
                        <tr key={item.id} className="hover:bg-[#1D2026]/60">
                          <td className="py-2.5 px-4 font-medium text-[#F5F5F5]">{item.filename}</td>
                          <td className="py-2.5 px-4 text-[#9298A3]">{item.projectName}</td>
                          <td className="py-2.5 px-4 text-[#31C48D] font-mono">{item.format}</td>
                          <td className="py-2.5 px-4 text-[#9298A3] font-mono tabular-nums">{item.resolution}</td>
                          <td className="py-2.5 px-4 text-right text-[#F5F5F5] font-mono tabular-nums">{formatFileSize(item.sizeBytes)}</td>
                          <td className="py-2.5 px-4 text-right text-[#9298A3] tabular-nums">{formatRelativeTime(item.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {section === 'settings' && (
            <div className="max-w-xl space-y-6">
              <div className="p-4 rounded-[6px] bg-[#17191E] border border-[#2A2E36] space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-[#F5F5F5]">Autosave Interval</p>
                    <p className="text-[11px] text-[#9298A3]">Automatically saves active edits to IndexedDB.</p>
                  </div>
                  <select
                    value={preferences.autoSaveIntervalSec}
                    onChange={(e) => updatePreferences({ autoSaveIntervalSec: Number(e.target.value) })}
                    className="h-8 px-2.5 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] text-[#F5F5F5]"
                  >
                    <option value={10}>10 sec</option>
                    <option value={15}>15 sec</option>
                    <option value={30}>30 sec</option>
                    <option value={60}>60 sec</option>
                  </select>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#2A2E36]">
                  <div>
                    <p className="text-[13px] font-medium text-[#F5F5F5]">Default Preview Quality</p>
                    <p className="text-[11px] text-[#9298A3]">Lower resolution improves playback on heavy effects.</p>
                  </div>
                  <select
                    value={preferences.previewQuality}
                    onChange={(e) =>
                      updatePreferences({ previewQuality: e.target.value as 'full' | 'half' | 'quarter' })
                    }
                    className="h-8 px-2.5 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] text-[#F5F5F5]"
                  >
                    <option value="full">Full (100%)</option>
                    <option value="half">Half (50%)</option>
                    <option value="quarter">Quarter (25%)</option>
                  </select>
                </div>

                <label className="flex items-center justify-between pt-3 border-t border-[#2A2E36] cursor-pointer">
                  <div>
                    <p className="text-[13px] font-medium text-[#F5F5F5]">Timeline Snapping</p>
                    <p className="text-[11px] text-[#9298A3]">Snap clips to playhead, markers, and clip edges.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.snappingEnabled}
                    onChange={(e) => updatePreferences({ snappingEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#8B7CFF]"
                  />
                </label>

                <label className="flex items-center justify-between pt-3 border-t border-[#2A2E36] cursor-pointer">
                  <div>
                    <p className="text-[13px] font-medium text-[#F5F5F5]">Title & Action Safe Guides</p>
                    <p className="text-[11px] text-[#9298A3]">Show broadcast framing guides on the preview monitor.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.showSafeZones}
                    onChange={(e) => updatePreferences({ showSafeZones: e.target.checked })}
                    className="w-4 h-4 accent-[#8B7CFF]"
                  />
                </label>
              </div>

              <div className="p-4 rounded-[6px] bg-[#17191E] border border-[#2A2E36] text-[12px] text-[#9298A3] space-y-1.5">
                <p className="text-[13px] font-medium text-[#F5F5F5]">Browser Capabilities</p>
                <p>IndexedDB storage: {typeof indexedDB !== 'undefined' ? 'Available' : 'Unavailable'}</p>
                <p>MediaRecorder export: {typeof MediaRecorder !== 'undefined' ? 'Available' : 'Unavailable'}</p>
                <p>WebCodecs API: {'VideoEncoder' in window ? 'Available' : 'Not detected (Canvas fallback active)'}</p>
                <p>Web Audio API: {typeof AudioContext !== 'undefined' ? 'Available' : 'Unavailable'}</p>
              </div>
            </div>
          )}

          {section === 'help' && (
            <div className="max-w-2xl space-y-6">
              <div className="p-5 rounded-[6px] bg-[#17191E] border border-[#2A2E36]">
                <h3 className="text-[14px] font-semibold text-[#F5F5F5] mb-3">Keyboard Shortcuts</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-8 text-[12px]">
                  {[
                    ['Space', 'Play / Pause'],
                    ['V', 'Selection Tool'],
                    ['C', 'Razor Split Tool'],
                    ['B', 'Ripple Edit Tool'],
                    ['Ctrl + Z', 'Undo'],
                    ['Ctrl + Shift + Z', 'Redo'],
                    ['Ctrl + S', 'Save Project'],
                    ['Ctrl + C / V', 'Copy / Paste Clip'],
                    ['Delete / Backspace', 'Delete Selected Clip'],
                    ['Left / Right Arrow', 'Step 1 Frame'],
                    ['Home / End', 'Jump Start / End'],
                    ['+ / -', 'Zoom Timeline'],
                    ['M', 'Add Timeline Marker'],
                    ['S', 'Split at Playhead'],
                  ].map(([key, desc]) => (
                    <div key={key} className="flex items-center justify-between py-1 border-b border-[#2A2E36]/60">
                      <span className="text-[#9298A3]">{desc}</span>
                      <kbd className="px-1.5 py-0.5 rounded-[4px] bg-[#101114] border border-[#2A2E36] text-[11px] font-mono text-[#F5F5F5]">
                        {key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 rounded-[6px] bg-[#17191E] border border-[#2A2E36] space-y-2 text-[12px] text-[#9298A3] leading-relaxed">
                <h3 className="text-[14px] font-semibold text-[#F5F5F5] mb-1">Local-First Privacy</h3>
                <p>
                  KRONIUM STUDIO runs directly inside your browser without accounts, uploads, or external rendering servers.
                  Imported media stays in local IndexedDB storage on your device and is never modified or deleted from disk.
                </p>
                <p className="flex items-center gap-2 pt-1 text-[#F5F5F5]">
                  <Upload className="w-3.5 h-3.5 text-[#8B7CFF]" />
                  Export your project as a JSON file at any time to back up or move sequences.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 lg:hidden bg-[#17191E]/95 backdrop-blur-md border-t border-[#2A2E36] grid grid-cols-4 pb-safe">
        {navItems.slice(0, 4).map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`h-14 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
                active ? 'text-[#8B7CFF]' : 'text-[#9298A3]'
              }`}
            >
              {item.icon}
              <span className="truncate">
                {item.id === 'projects'
                  ? 'Projects'
                  : item.id === 'templates'
                  ? 'Templates'
                  : item.id === 'exports'
                  ? 'Exports'
                  : 'Settings'}
              </span>
            </button>
          );
        })}
      </nav>

      {/* New Project Modal */}
      <AnimatePresence>
        {newModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
            onClick={() => setNewModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-[8px] bg-[#17191E] border border-[#2A2E36] overflow-hidden"
            >
              <div className="h-12 px-5 border-b border-[#2A2E36] flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#F5F5F5]">New Project</h2>
                <button
                  onClick={() => setNewModalOpen(false)}
                  className="p-1 text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-[11px] font-medium text-[#9298A3] mb-1.5">Project Name</label>
                  <input
                    type="text"
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    placeholder="My Edit"
                    className="w-full h-9 px-3 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[13px] text-[#F5F5F5] focus:outline-none focus:border-[#8B7CFF]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#9298A3] mb-1.5">Quick Preset</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {PROJECT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className={`text-left px-2.5 py-2 rounded-[5px] border text-[11px] transition-colors cursor-pointer ${
                          selectedPresetId === p.id
                            ? 'border-[#8B7CFF] bg-[#8B7CFF]/12 text-[#F5F5F5]'
                            : 'border-[#2A2E36] bg-[#101114] text-[#9298A3] hover:text-[#F5F5F5]'
                        }`}
                      >
                        <div className="font-medium truncate">{p.name}</div>
                        <div className="font-mono tabular-nums opacity-80 mt-0.5">{p.width}×{p.height}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#9298A3] mb-1">Width (px)</label>
                    <input
                      type="number"
                      value={width}
                      onChange={(e) => {
                        setWidth(Number(e.target.value));
                        setSelectedPresetId('custom');
                      }}
                      className="w-full h-8 px-2.5 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] font-mono tabular-nums text-[#F5F5F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#9298A3] mb-1">Height (px)</label>
                    <input
                      type="number"
                      value={height}
                      onChange={(e) => {
                        setHeight(Number(e.target.value));
                        setSelectedPresetId('custom');
                      }}
                      className="w-full h-8 px-2.5 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] font-mono tabular-nums text-[#F5F5F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#9298A3] mb-1">Frame Rate</label>
                    <select
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value))}
                      className="w-full h-8 px-2 rounded-[5px] bg-[#101114] border border-[#2A2E36] text-[12px] font-mono tabular-nums text-[#F5F5F5]"
                    >
                      {[24, 25, 30, 50, 60].map((r) => (
                        <option key={r} value={r}>{r} fps</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="h-14 px-5 border-t border-[#2A2E36] flex items-center justify-end gap-2.5">
                <button
                  onClick={() => setNewModalOpen(false)}
                  className="h-8 px-3.5 rounded-[5px] text-[12px] font-medium text-[#9298A3] hover:text-[#F5F5F5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  className="h-8 px-4 rounded-[5px] bg-[#8B7CFF] hover:bg-[#7A6AF0] text-[#101114] text-[12px] font-semibold transition-colors cursor-pointer"
                >
                  Create Project
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
