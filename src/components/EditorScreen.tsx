import React from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Download,
  Eraser,
  Frame,
  Layers,
  Moon,
  Palette,
  PlusSquare,
  Redo2,
  Scissors,
  Smartphone,
  Sparkles,
  Sun,
  Undo2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { CanvasStage } from './CanvasStage';
import { FrameInspector } from './FrameInspector';
import { FxInspector } from './FxInspector';
import { CleanupInspector } from './CleanupInspector';
import { CompositeInspector } from './CompositeInspector';
import { AddInspector, BackgroundInspector, LayersInspector } from './ToolsInspectors';
import { SwipePreviewModal } from './SwipePreviewModal';
import { ExportModal } from './ExportModal';
import { SequenceModal } from './SequenceModal';
import { generateProjectThumbnail } from '../engine/exporter';
import type { InspectorTab } from '../types/studio';

export const EditorScreen: React.FC = () => {
  const {
    project,
    past,
    future,
    darkroom,
    inspectorTab,
    mobileSheetState,
    toggleDarkroom,
    setInspectorTab,
    setMobileSheetState,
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
    { id: 'frame', label: 'Frame', icon: <Frame size={15} /> },
    { id: 'fx', label: 'VFX', icon: <Sparkles size={15} /> },
    { id: 'cleanup', label: 'Cleanup', icon: <Eraser size={15} /> },
    { id: 'composite', label: 'Composite', icon: <Scissors size={15} /> },
    { id: 'add', label: 'Add', icon: <PlusSquare size={15} /> },
    { id: 'background', label: 'Canvas', icon: <Palette size={15} /> },
    { id: 'layers', label: 'Layers', icon: <Layers size={15} /> },
  ];

  const cycleSheetHeight = () => {
    if (mobileSheetState === 'collapsed') setMobileSheetState('half');
    else if (mobileSheetState === 'half') setMobileSheetState('tall');
    else setMobileSheetState('collapsed');
  };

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
            style={{ padding: '7px 11px', fontSize: 12.5 }}
            onClick={() => setShowExportModal(true)}
          >
            <Download size={14} /> Export
          </button>
        </div>
      </header>

      {/* Main Editor Body: Full-Screen Canvas + Collapsible Mobile Bottom Sheet / Desktop Side Panel */}
      <div className="editor-body">
        <CanvasStage />

        <aside className={`inspector-panel sheet-${mobileSheetState}`}>
          {/* Mobile Sheet Expand / Collapse Handle */}
          {mobileSheetState !== 'collapsed' && (
            <div className="sheet-handle-bar">
              <button
                className="btn btn-ghost"
                style={{ padding: '2px 8px', fontSize: 11, color: 'var(--ink-muted)' }}
                onClick={cycleSheetHeight}
              >
                {mobileSheetState === 'half' ? (
                  <>
                    <ChevronUp size={13} /> Taller
                  </>
                ) : (
                  <>
                    <ChevronDown size={13} /> Collapse
                  </>
                )}
              </button>
              <div className="sheet-grab-pill" onClick={cycleSheetHeight} />
              <button
                className="btn btn-ghost"
                style={{ padding: '2px 8px', fontSize: 11, color: 'var(--ink-secondary)' }}
                onClick={() => setMobileSheetState('collapsed')}
              >
                Hide
              </button>
            </div>
          )}

          {/* Tool Dock Tabs */}
          <nav className="inspector-tabs" aria-label="Editor tools">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={`inspector-tab ${
                  inspectorTab === tab.id && (mobileSheetState !== 'collapsed' || window.innerWidth >= 960)
                    ? 'active'
                    : ''
                }`}
                onClick={() => setInspectorTab(tab.id, true)}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>

          <div className="inspector-scroll">
            {inspectorTab === 'frame' && <FrameInspector />}
            {inspectorTab === 'fx' && <FxInspector />}
            {inspectorTab === 'cleanup' && <CleanupInspector />}
            {inspectorTab === 'composite' && <CompositeInspector />}
            {inspectorTab === 'add' && <AddInspector />}
            {inspectorTab === 'background' && <BackgroundInspector />}
            {inspectorTab === 'layers' && <LayersInspector />}
          </div>
        </aside>
      </div>

      <SwipePreviewModal />
      <ExportModal />
      <SequenceModal />
    </div>
  );
};
