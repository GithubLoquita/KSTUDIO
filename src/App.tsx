import { useEffect } from 'react';
import { useEditorStore } from './stores/useEditorStore';
import { HomeDashboard } from './components/dashboard/HomeDashboard';
import { EditorWorkspace } from './components/editor/EditorWorkspace';

export default function App() {
  const { view, initialized, initApp } = useEditorStore();

  useEffect(() => {
    initApp();
  }, [initApp]);

  if (!initialized) {
    return (
      <div className="min-h-screen bg-[#101114] text-[#9298A3] flex items-center justify-center text-[13px]">
        Loading KRONIUM STUDIO…
      </div>
    );
  }

  return view === 'editor' ? <EditorWorkspace /> : <HomeDashboard />;
}
