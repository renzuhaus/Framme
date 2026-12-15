import React, { useState } from 'react';
import { CheckCircle2, Download, Film, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  exportAnimatedProject,
  exportStaticProject,
  type AnimatedExportFormat,
  type StaticExportFormat,
} from '../engine/exporter';
import { ASPECT_DIMENSIONS } from '../types/studio';
import { isNativeAndroid } from '../native/mediaBridge';

export const ExportModal: React.FC = () => {
  const { project, showExportModal, setShowExportModal, showToast } = useStudioStore();

  const [exportKind, setExportKind] = useState<'static' | 'animated'>('static');
  const [staticFormat, setStaticFormat] = useState<StaticExportFormat>('png');
  const [staticRes, setStaticRes] = useState<1 | 2>(1);
  const [staticMode, setStaticMode] = useState<'slides' | 'panorama'>('slides');

  const [animFormat, setAnimFormat] = useState<AnimatedExportFormat>('mp4');
  const [animMode, setAnimMode] = useState<'per-slide' | 'pan-reel'>('per-slide');
  const [animFps, setAnimFps] = useState<number>(24);

  const [isExporting, setIsExporting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [doneFiles, setDoneFiles] = useState<string[] | null>(null);

  if (!showExportModal || !project) return null;

  const dim = ASPECT_DIMENSIONS[project.aspectRatio];

  const runExport = async () => {
    setIsExporting(true);
    setProgressPct(4);
    setProgressLabel('Preparing high-res compositor…');
    setDoneFiles(null);
    try {
      let files: string[] = [];
      if (exportKind === 'static') {
        files = await exportStaticProject(project, {
          format: staticFormat,
          quality: 0.96,
          resolutionMultiplier: staticRes,
          mode: project.slideCount > 1 ? staticMode : 'slides',
          onProgress: (pct, label) => {
            setProgressPct(pct);
            setProgressLabel(label);
          },
        });
      } else {
        files = await exportAnimatedProject(project, {
          format: animFormat,
          mode: project.slideCount > 1 ? animMode : 'per-slide',
          durationSec: project.animationDurationSec,
          fps: animFormat === 'gif' ? 14 : animFps,
          onProgress: (pct, label) => {
            setProgressPct(pct);
            setProgressLabel(label);
          },
        });
      }
      setDoneFiles(files);
      showToast(
        isNativeAndroid()
          ? `Saved ${files.length} file${files.length > 1 ? 's' : ''} to Gallery`
          : `Downloaded ${files.length} file${files.length > 1 ? 's' : ''}`
      );
    } catch (err) {
      console.error(err);
      showToast('Export failed — please try again');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !isExporting && setShowExportModal(false)}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22 }}>Export Studio</div>
            <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
              {project.name} · {project.aspectRatio} · {project.slideCount} SLIDE{project.slideCount > 1 ? 'S' : ''} · ZERO WATERMARK
            </div>
          </div>
          <button
            className="btn btn-ghost btn-icon"
            disabled={isExporting}
            onClick={() => setShowExportModal(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Static vs Animated Toggle */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button
              className={`btn ${exportKind === 'static' ? 'active' : ''}`}
              style={{ flex: 1 }}
              disabled={isExporting}
              onClick={() => {
                setExportKind('static');
                setDoneFiles(null);
              }}
            >
              <ImageIcon size={15} /> High-Res Image
            </button>
            <button
              className={`btn ${exportKind === 'animated' ? 'active' : ''}`}
              style={{ flex: 1 }}
              disabled={isExporting}
              onClick={() => {
                setExportKind('animated');
                setDoneFiles(null);
              }}
            >
              <Film size={15} /> Animated Loop / Reel
            </button>
          </div>

          {exportKind === 'static' ? (
            <>
              <div className="control-group">
                <div className="control-label-row">
                  <span>File Format</span>
                </div>
                <div className="chip-grid">
                  <button
                    className={`chip ${staticFormat === 'png' ? 'active' : ''}`}
                    onClick={() => setStaticFormat('png')}
                  >
                    PNG (Lossless Crisp)
                  </button>
                  <button
                    className={`chip ${staticFormat === 'jpeg' ? 'active' : ''}`}
                    onClick={() => setStaticFormat('jpeg')}
                  >
                    JPEG (96% Compact)
                  </button>
                </div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span>Output Resolution</span>
                  <span className="control-value">
                    {dim.w * staticRes}×{dim.h * staticRes}px / SLIDE
                  </span>
                </div>
                <div className="chip-grid">
                  <button
                    className={`chip ${staticRes === 1 ? 'active' : ''}`}
                    onClick={() => setStaticRes(1)}
                  >
                    1x Standard HD (Instagram Native)
                  </button>
                  <button
                    className={`chip ${staticRes === 2 ? 'active' : ''}`}
                    onClick={() => setStaticRes(2)}
                  >
                    2x Ultra 2K HD
                  </button>
                </div>
              </div>

              {project.slideCount > 1 && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>SCRL Carousel Slicing</span>
                  </div>
                  <div className="chip-grid">
                    <button
                      className={`chip ${staticMode === 'slides' ? 'active' : ''}`}
                      onClick={() => setStaticMode('slides')}
                    >
                      Auto-Slice {project.slideCount} Ordered Slides (IG Ready)
                    </button>
                    <button
                      className={`chip ${staticMode === 'panorama' ? 'active' : ''}`}
                      onClick={() => setStaticMode('panorama')}
                    >
                      Full Stitched Panorama Strip
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="control-group">
                <div className="control-label-row">
                  <span>Animated Format</span>
                </div>
                <div className="chip-grid">
                  <button
                    className={`chip ${animFormat === 'mp4' ? 'active' : ''}`}
                    onClick={() => setAnimFormat('mp4')}
                  >
                    MP4 Video (H.264 Reels &amp; IG Carousel)
                  </button>
                  <button
                    className={`chip ${animFormat === 'gif' ? 'active' : ''}`}
                    onClick={() => setAnimFormat('gif')}
                  >
                    Animated GIF Loop
                  </button>
                </div>
              </div>

              {project.slideCount > 1 && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Carousel Animation Mode</span>
                  </div>
                  <div className="chip-grid">
                    <button
                      className={`chip ${animMode === 'per-slide' ? 'active' : ''}`}
                      onClick={() => setAnimMode('per-slide')}
                    >
                      Per-Slide Seamless Loops ({project.slideCount} files)
                    </button>
                    <button
                      className={`chip ${animMode === 'pan-reel' ? 'active' : ''}`}
                      onClick={() => setAnimMode('pan-reel')}
                    >
                      Carousel Pan Reel (Glides Slide 1 → {project.slideCount})
                    </button>
                  </div>
                </div>
              )}

              {animFormat === 'mp4' && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Frame Rate</span>
                    <span className="control-value">{project.animationDurationSec}s LOOP</span>
                  </div>
                  <div className="chip-grid">
                    <button
                      className={`chip ${animFps === 24 ? 'active' : ''}`}
                      onClick={() => setAnimFps(24)}
                    >
                      24 fps (Cinematic Film)
                    </button>
                    <button
                      className={`chip ${animFps === 30 ? 'active' : ''}`}
                      onClick={() => setAnimFps(30)}
                    >
                      30 fps (Smooth Reels)
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Export Progress Bar */}
          {isExporting && (
            <div className="fx-card selected" style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Loader2 size={16} className="spin-icon" />
                <span style={{ fontWeight: 600, fontSize: 12.5 }}>{progressLabel}</span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: 8,
                  borderRadius: 999,
                  background: 'var(--border-strong)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${progressPct}%`,
                    height: '100%',
                    background: 'var(--accent-shutter)',
                    transition: 'width 0.15s ease',
                  }}
                />
              </div>
            </div>
          )}

          {/* Export Complete Summary */}
          {doneFiles && !isExporting && (
            <div
              className="fx-card"
              style={{
                marginTop: 12,
                borderColor: 'var(--accent-sage)',
                background: 'rgba(77, 116, 91, 0.1)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--accent-sage)' }}>
                <CheckCircle2 size={17} />
                <span>
                  Exported {doneFiles.length} file{doneFiles.length > 1 ? 's' : ''} cleanly!
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 6 }}>
                {isNativeAndroid()
                  ? 'Saved directly to your Android Gallery inside the Framme album.'
                  : `Saved: ${doneFiles.join(', ')}`}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn" disabled={isExporting} onClick={() => setShowExportModal(false)}>
            Close
          </button>
          <button className="btn btn-primary" disabled={isExporting} onClick={() => void runExport()}>
            <Download size={15} />
            {isExporting
              ? 'Exporting…'
              : exportKind === 'static'
              ? 'Export to Gallery'
              : `Export ${animFormat.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
};
