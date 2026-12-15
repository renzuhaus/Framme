import React, { useState } from 'react';
import { Film, ImagePlus, Sparkles, Trash2, X } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { createDemoPhotoUri } from '../data/presets';
import { pickGalleryPhotos } from '../native/mediaBridge';

export const SequenceModal: React.FC = () => {
  const { showSequenceModal, setShowSequenceModal, addSequenceLayer } = useStudioStore();

  const [frames, setFrames] = useState<string[]>([]);
  const [mode, setMode] = useState<'stroboscopic' | 'time-slice' | 'stop-motion'>('stroboscopic');
  const [fps, setFps] = useState<number>(8);

  if (!showSequenceModal) return null;

  const pickBurst = async () => {
    const picked = await pickGalleryPhotos(true);
    if (picked.length > 0) {
      setFrames((prev) => [...prev, ...picked].slice(0, 8));
    }
  };

  const loadDemoBurst = () => {
    setFrames([
      createDemoPhotoUri('sunset'),
      createDemoPhotoUri('campfire'),
      createDemoPhotoUri('neon'),
      createDemoPhotoUri('coast'),
    ]);
  };

  const removeFrame = (idx: number) => {
    setFrames((prev) => prev.filter((_, i) => i !== idx));
  };

  const applySequence = () => {
    if (frames.length < 2) return;
    addSequenceLayer(frames, mode, fps);
    setFrames([]);
  };

  return (
    <div className="modal-backdrop" onClick={() => setShowSequenceModal(false)}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 21 }}>
              Burst Sequence &amp; Stop-Motion Composer
            </div>
            <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
              2–8 PHOTOS · STROBOSCOPIC · TIME-SLICE · STOP-MOTION
            </div>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={() => setShowSequenceModal(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => void pickBurst()}>
              <ImagePlus size={14} /> Pick 2–8 Burst Photos
            </button>
            <button className="btn" onClick={loadDemoBurst}>
              <Sparkles size={14} /> Demo Burst
            </button>
          </div>

          {frames.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: 8,
                marginBottom: 14,
              }}
            >
              {frames.map((src, idx) => (
                <div
                  key={idx}
                  style={{
                    position: 'relative',
                    aspectRatio: '4 / 5',
                    borderRadius: 8,
                    overflow: 'hidden',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  <img
                    src={src}
                    alt={`Frame ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: 4,
                      left: 4,
                      fontSize: 10,
                      fontFamily: 'var(--font-mono)',
                      padding: '1px 5px',
                      borderRadius: 4,
                      background: 'rgba(0,0,0,0.68)',
                      color: '#fff',
                    }}
                  >
                    #{idx + 1}
                  </span>
                  <button
                    onClick={() => removeFrame(idx)}
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      border: 'none',
                      background: 'rgba(217,93,57,0.9)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: '22px 14px',
                textAlign: 'center',
                borderRadius: 10,
                border: '1.5px dashed var(--border-strong)',
                color: 'var(--ink-secondary)',
                fontSize: 12,
                marginBottom: 14,
              }}
            >
              Select 2–8 burst shots to create a stroboscopic action composite, a multi-moment Time-Slice still, or an animated Stop-Motion MP4/GIF.
            </div>
          )}

          <div className="control-group">
            <div className="control-label-row">
              <span>Composition Mode</span>
            </div>
            <div className="chip-grid">
              <button
                className={`chip ${mode === 'stroboscopic' ? 'active' : ''}`}
                onClick={() => setMode('stroboscopic')}
              >
                Stroboscopic Multi-Exposure Still
              </button>
              <button
                className={`chip ${mode === 'time-slice' ? 'active' : ''}`}
                onClick={() => setMode('time-slice')}
              >
                Time-Slice Composite Strips
              </button>
              <button
                className={`chip ${mode === 'stop-motion' ? 'active' : ''}`}
                onClick={() => setMode('stop-motion')}
              >
                Stop-Motion Sequence (MP4 / GIF)
              </button>
            </div>
          </div>

          {mode === 'stop-motion' && (
            <div className="control-group">
              <div className="control-label-row">
                <span>Stop-Motion Cadence</span>
                <span className="control-value">{fps} FPS</span>
              </div>
              <input
                type="range"
                className="analog-slider"
                min={4}
                max={15}
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
              />
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={() => setShowSequenceModal(false)}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={frames.length < 2}
            onClick={applySequence}
          >
            <Film size={14} /> Add to Canvas ({frames.length})
          </button>
        </div>
      </div>
    </div>
  );
};
