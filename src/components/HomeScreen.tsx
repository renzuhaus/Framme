import React, { useState } from 'react';
import {
  Camera,
  Copy,
  Film,
  ImagePlus,
  LayoutGrid,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { ASPECT_DIMENSIONS, type AspectRatioId, type ProjectMode } from '../types/studio';
import { STARTER_TEMPLATES } from '../data/presets';
import { captureCameraPhoto, pickGalleryPhotos } from '../native/mediaBridge';

export const HomeScreen: React.FC = () => {
  const {
    projects,
    darkroom,
    autoFrameNewPhotos,
    toggleDarkroom,
    setAutoFrameNewPhotos,
    createProject,
    openTemplate,
    openProject,
    duplicateProject,
    deleteProject,
  } = useStudioStore();

  const [showNewModal, setShowNewModal] = useState(false);
  const [newMode, setNewMode] = useState<ProjectMode>('carousel');
  const [newAspect, setNewAspect] = useState<AspectRatioId>('4:5');
  const [newSlides, setNewSlides] = useState<number>(3);

  const handleQuickSinglePhoto = async (useCamera = false) => {
    if (useCamera) {
      const shot = await captureCameraPhoto();
      if (shot) {
        createProject('quick', '4:5', 1, shot);
      }
      return;
    }
    const picked = await pickGalleryPhotos(false);
    if (picked[0]) {
      createProject('quick', '4:5', 1, picked[0]);
    }
  };

  const openCreator = (mode: ProjectMode) => {
    setNewMode(mode);
    setNewSlides(mode === 'carousel' ? 3 : 1);
    setNewAspect('4:5');
    setShowNewModal(true);
  };

  const confirmCreate = () => {
    setShowNewModal(false);
    createProject(newMode, newAspect, newMode === 'carousel' ? newSlides : 1);
  };

  return (
    <div className="app-shell paper-grain">
      <header className="home-header">
        <div className="brand-mark">
          <div className="brand-logo">
            <img src="./icon.svg" alt="Framme" width={34} height={34} />
          </div>
          <div>
            <div className="brand-title">Framme</div>
            <div className="brand-sub">INSTAX · SCRL · MAGIC FX</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="film-badge">
            <Film size={12} /> {projects.length} ROLL{projects.length === 1 ? '' : 'S'}
          </span>
          <button
            className="btn btn-icon"
            onClick={toggleDarkroom}
            title={darkroom ? 'Switch to Paper Studio' : 'Switch to Darkroom'}
            aria-label="Toggle Darkroom"
          >
            {darkroom ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>

      <main className="home-scroll">
        {/* Hero Launch Actions */}
        <section className="quick-hero-grid">
          <div className="hero-card hero-card-accent" role="region" aria-label="Quick Single Photo">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="hero-card-icon">
                <Sparkles size={20} />
              </div>
              <span className="film-badge">1-TAP</span>
            </div>
            <div className="hero-card-title">Quick Frame &amp; FX</div>
            <div className="hero-card-desc">
              Jump straight into Instax framing + fire, starbursts &amp; light leaks.
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary"
                style={{ flex: 1, padding: '7px 10px', fontSize: 12 }}
                onClick={() => handleQuickSinglePhoto(false)}
              >
                <ImagePlus size={14} /> Gallery
              </button>
              <button
                className="btn"
                style={{ padding: '7px 10px', fontSize: 12 }}
                onClick={() => handleQuickSinglePhoto(true)}
                title="Capture with camera"
              >
                <Camera size={14} /> Snap
              </button>
              <button
                className="btn"
                style={{ padding: '7px 10px', fontSize: 12 }}
                onClick={() => createProject('quick', '4:5', 1)}
              >
                Demo
              </button>
            </div>
          </div>

          <button className="hero-card" onClick={() => openCreator('carousel')}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <div className="hero-card-icon">
                <Film size={20} />
              </div>
              <span className="film-badge">2–10 SLIDES</span>
            </div>
            <div className="hero-card-title">SCRL Carousel</div>
            <div className="hero-card-desc">
              Seamless multi-slide strips with auto-slice export &amp; gliding Pan Reel video.
            </div>
          </button>

          <button className="hero-card" onClick={() => openCreator('collage')}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <div className="hero-card-icon">
                <LayoutGrid size={20} />
              </div>
              <span className="film-badge">FREEFORM</span>
            </div>
            <div className="hero-card-title">Instax Collage</div>
            <div className="hero-card-desc">
              Layered scrapbook boards with washi tape, torn paper &amp; animated magic loops.
            </div>
          </button>
        </section>

        {/* Starter Templates Rail */}
        <div className="section-header">
          <h2 className="section-title" style={{ margin: 0 }}>
            Starter Templates
          </h2>
          <span className="film-badge">EDITABLE</span>
        </div>
        <div className="template-rail">
          {STARTER_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              className="template-card"
              onClick={() => openTemplate(tpl.id)}
            >
              <div
                className="template-preview-box"
                style={{ background: tpl.previewBg }}
              >
                {/* Stylised miniature Instax print stack preview */}
                <div
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: 12,
                    width: 48,
                    height: 62,
                    borderRadius: 4,
                    background: '#FAF7F0',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.22)',
                    transform: 'rotate(-7deg)',
                    padding: '4px 4px 14px',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: 2,
                      background: `linear-gradient(135deg, ${tpl.accent}, #2A2135)`,
                    }}
                  />
                </div>
                <div
                  style={{
                    position: 'absolute',
                    right: 16,
                    top: 18,
                    width: 50,
                    height: 60,
                    borderRadius: 4,
                    background: '#FFFFFF',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.26)',
                    transform: 'rotate(5deg)',
                    padding: '4px 4px 14px',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: 2,
                      background: `linear-gradient(155deg, #F4A261, ${tpl.accent})`,
                    }}
                  />
                </div>
                <span
                  style={{
                    position: 'absolute',
                    bottom: 5,
                    right: 6,
                    fontSize: 10,
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 600,
                    padding: '2px 5px',
                    borderRadius: 4,
                    background: 'rgba(20,16,12,0.72)',
                    color: '#FFFDF9',
                  }}
                >
                  {tpl.slideCount > 1 ? `${tpl.slideCount} SLIDES` : tpl.aspectRatio}
                </span>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{tpl.name}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {tpl.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Saved Local Projects */}
        <div className="section-header">
          <h2 className="section-title" style={{ margin: 0 }}>
            Your Film Rolls
          </h2>
          <button className="btn btn-pill" onClick={() => openCreator('collage')}>
            <Plus size={14} /> New Canvas
          </button>
        </div>

        {projects.length === 0 ? (
          <div
            style={{
              padding: '32px 20px',
              textAlign: 'center',
              borderRadius: 'var(--radius-md)',
              border: '1.5px dashed var(--border-strong)',
              background: 'var(--bg-surface)',
              color: 'var(--ink-secondary)',
            }}
          >
            <Film size={28} style={{ opacity: 0.55, marginBottom: 8 }} />
            <div style={{ fontWeight: 600, color: 'var(--ink-primary)', marginBottom: 4 }}>
              No saved rolls yet
            </div>
            <div style={{ fontSize: 12 }}>
              Start from a Quick Frame, open a SCRL template above, or create a blank canvas. Everything auto-saves offline on your device.
            </div>
          </div>
        ) : (
          <div className="projects-grid">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="project-card"
                onClick={() => openProject(proj.id)}
              >
                <div className="project-thumb">
                  {proj.thumbnailDataUrl ? (
                    <img src={proj.thumbnailDataUrl} alt={proj.name} />
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        color: 'var(--ink-muted)',
                      }}
                    >
                      <Film size={22} />
                      <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                        {proj.layers.length} LAYER{proj.layers.length === 1 ? '' : 'S'}
                      </span>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4 }}>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 13,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {proj.name}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--ink-muted)',
                        marginTop: 2,
                      }}
                    >
                      {proj.aspectRatio} · {proj.slideCount}S
                    </div>
                  </div>
                  <div
                    style={{ display: 'flex', gap: 2 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 28, height: 28 }}
                      title="Duplicate project"
                      onClick={() => void duplicateProject(proj.id)}
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 28, height: 28, color: 'var(--accent-shutter)' }}
                      title="Delete project"
                      onClick={() => void deleteProject(proj.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* New Studio Project Modal */}
      {showNewModal && (
        <div className="modal-backdrop" onClick={() => setShowNewModal(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22 }}>
                New {newMode === 'carousel' ? 'SCRL Carousel' : 'Instax Collage'}
              </div>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowNewModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="control-group">
                <div className="control-label-row">
                  <span>Project Format</span>
                </div>
                <div className="chip-grid">
                  <button
                    className={`chip ${newMode === 'carousel' ? 'active' : ''}`}
                    onClick={() => {
                      setNewMode('carousel');
                      if (newSlides < 2) setNewSlides(3);
                    }}
                  >
                    Seamless Carousel (2–10 Slides)
                  </button>
                  <button
                    className={`chip ${newMode === 'collage' ? 'active' : ''}`}
                    onClick={() => {
                      setNewMode('collage');
                      setNewSlides(1);
                    }}
                  >
                    Single-Page Collage
                  </button>
                </div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span>Aspect Ratio</span>
                </div>
                <div className="chip-grid">
                  {(Object.keys(ASPECT_DIMENSIONS) as AspectRatioId[]).map((ar) => (
                    <button
                      key={ar}
                      className={`chip ${newAspect === ar ? 'active' : ''}`}
                      onClick={() => setNewAspect(ar)}
                    >
                      {ASPECT_DIMENSIONS[ar].label}
                    </button>
                  ))}
                </div>
              </div>

              {newMode === 'carousel' && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Slide Count</span>
                    <span className="control-value">{newSlides} SLIDES</span>
                  </div>
                  <input
                    type="range"
                    className="analog-slider"
                    min={2}
                    max={10}
                    value={newSlides}
                    onChange={(e) => setNewSlides(Number(e.target.value))}
                  />
                </div>
              )}

              <div className="toggle-row" style={{ marginBottom: 0 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>Auto-Frame New Photos</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    Turn off for raw frameless collages &amp; full-bleed VFX
                  </div>
                </div>
                <button
                  className={`toggle-switch ${autoFrameNewPhotos ? 'on' : ''}`}
                  aria-label="Toggle Auto-Frame New Photos"
                  onClick={() => setAutoFrameNewPhotos(!autoFrameNewPhotos)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setShowNewModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={confirmCreate}>
                Open Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
