import React from 'react';
import {
  ArrowLeft,
  Download,
  Frame,
  Layers,
  Moon,
  Palette,
  PlusSquare,
  Redo2,
  Smartphone,
  Sparkles,
  Sun,
  Undo2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { CanvasStage } from './CanvasStage';
import { FrameInspector } from './FrameInspector';
import { FxInspector } from './FxInspector';
import { AddInspector, BackgroundInspector, LayersInspector } from './ToolsInspectors';
import { SwipePreviewModal } from './SwipePreviewModal';
import { ExportModal } from './ExportModal';
import { generateProjectThumbnail } from '../engine/exporter';
import type { InspectorTab } from '../types/studio';

export const EditorScreen: React.FC = () => {
  const {
    project,
    past,
    future,
    darkroom,
    inspectorTab,
    toggleDarkroom,
    setInspectorTab,
    setProjectName,
    undo,
    redo,
    closeProject,
    setShowExportModal,
    setShowSwipePreview,
  } = useStudioStore();

  if (!project) return null;

  const handleBack = async () => {
    let thumb: string | undefined;
    try {
      thumb = generateProjectThumbnail(project);
    } catch {
      thumb = undefined;
    }
    await closeProject(thumb);
  };

  const tabs: Array<{ id: InspectorTab; label: string; icon: React.ReactNode }> = [
    { id: 'frame', label: 'Frame', icon: <Frame size={14} /> },
    { id: 'fx', label: 'Magic FX', icon: <Sparkles size={14} /> },
    { id: 'add', label: 'Add', icon: <PlusSquare size={14} /> },
    { id: 'background', label: 'Canvas', icon: <Palette size={14} /> },
    { id: 'layers', label: `Layers`, icon: <Layers size={14} /> },
  ];

  return (
    <div className="editor-shell">
      {/* Compact Tactile Top Bar */}
      <header className="editor-topbar">
        <div className="editor-topbar-group">
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => void handleBack()}
            title="Save & Return to Rolls"
            aria-label="Back to Home"
          >
            <ArrowLeft size={18} />
          </button>
          <input
            className="project-name-input"
            value={project.name}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project name"
          />
        </div>

        <div className="editor-topbar-group">
          <button
            className="btn btn-ghost btn-icon"
            disabled={past.length === 0}
            onClick={undo}
            title="Undo"
            aria-label="Undo"
          >
            <Undo2 size={16} />
          </button>
          <button
            className="btn btn-ghost btn-icon"
            disabled={future.length === 0}
            onClick={redo}
            title="Redo"
            aria-label="Redo"
          >
            <Redo2 size={16} />
          </button>
          <button
            className="btn btn-ghost btn-icon"
            onClick={toggleDarkroom}
            title={darkroom ? 'Paper Studio Mode' : 'Darkroom Mode'}
            aria-label="Toggle Darkroom"
          >
            {darkroom ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            className="btn btn-icon"
            onClick={() => setShowSwipePreview(true)}
            title="Instagram Swipe & Reel Preview"
            aria-label="IG Swipe Preview"
          >
            <Smartphone size={16} />
          </button>
          <button
            className="btn btn-primary"
            style={{ padding: '7px 12px', fontSize: 12.5 }}
            onClick={() => setShowExportModal(true)}
          >
            <Download size={14} /> Export
          </button>
        </div>
      </header>

      {/* Main Editor Body: Interactive SCRL Canvas + Context Inspector */}
      <div className="editor-body">
        <CanvasStage />

        <aside className="inspector-panel">
          <nav className="inspector-tabs" aria-label="Editor tools">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={`inspector-tab ${inspectorTab === tab.id ? 'active' : ''}`}
                onClick={() => setInspectorTab(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>

          <div className="inspector-scroll">
            {inspectorTab === 'frame' && <FrameInspector />}
            {inspectorTab === 'fx' && <FxInspector />}
            {inspectorTab === 'add' && <AddInspector />}
            {inspectorTab === 'background' && <BackgroundInspector />}
            {inspectorTab === 'layers' && <LayersInspector />}
          </div>
        </aside>
      </div>

      <SwipePreviewModal />
      <ExportModal />
    </div>
  );
};
