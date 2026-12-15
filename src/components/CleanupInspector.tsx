import React from 'react';
import { RotateCcw, Sparkles, Stamp, Wand2 } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { createDefaultContactShadow, createDefaultLensFix } from '../data/presets';
import type { PhotoLayer } from '../types/studio';

export const CleanupInspector: React.FC = () => {
  const {
    project,
    selectedLayerId,
    interactionMode,
    maskBrushSize,
    cloneSourcePoint,
    setInteractionMode,
    setMaskBrushSize,
    setPhotoCleanupOverlay,
    updatePhotoLensFix,
    updatePhotoContactShadow,
    setMobileSheetState,
  } = useStudioStore();

  const photo = project?.layers.find(
    (l): l is PhotoLayer => l.id === selectedLayerId && l.type === 'photo'
  );

  if (!photo) {
    return (
      <div style={{ textAlign: 'center', padding: '22px 12px', color: 'var(--ink-secondary)', fontSize: 12.5 }}>
        Tap a photo on the canvas to access Cleanup &amp; Invisible VFX (object/logo/power-line removal, clone stamp, skin retouch, glare cleanup, perspective fix &amp; contact shadows).
      </div>
    );
  }

  const lens = photo.lensFix ?? createDefaultLensFix();
  const shadow = photo.contactShadow ?? createDefaultContactShadow();

  const startBrushMode = (mode: 'cleanup-heal' | 'cleanup-clone-pick' | 'cleanup-skin') => {
    const next = interactionMode === mode ? 'select' : mode;
    setInteractionMode(next);
    if (next !== 'select' && window.innerWidth < 960) {
      setMobileSheetState('collapsed');
    }
  };

  return (
    <div>
      {/* Interactive Retouch & Removal Brushes */}
      <div className="control-group">
        <div className="control-label-row">
          <span>Invisible Retouch &amp; Removal Brushes</span>
          <span className="control-value">ON-CANVAS</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
          <button
            className={`btn ${interactionMode === 'cleanup-heal' ? 'active' : ''}`}
            style={{ flexDirection: 'column', padding: '9px 6px', fontSize: 11.5 }}
            onClick={() => startBrushMode('cleanup-heal')}
          >
            <Wand2 size={15} />
            <span>Heal / Remove</span>
          </button>
          <button
            className={`btn ${
              interactionMode === 'cleanup-clone-pick' || interactionMode === 'cleanup-clone-paint'
                ? 'active'
                : ''
            }`}
            style={{ flexDirection: 'column', padding: '9px 6px', fontSize: 11.5 }}
            onClick={() => startBrushMode('cleanup-clone-pick')}
          >
            <Stamp size={15} />
            <span>Clone Stamp</span>
          </button>
          <button
            className={`btn ${interactionMode === 'cleanup-skin' ? 'active' : ''}`}
            style={{ flexDirection: 'column', padding: '9px 6px', fontSize: 11.5 }}
            onClick={() => startBrushMode('cleanup-skin')}
          >
            <Sparkles size={15} />
            <span>Skin &amp; Glare</span>
          </button>
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 6 }}>
          Remove distractions, logos, power lines, blemishes &amp; wrinkles with Heal; pick a point with Clone Stamp to clean backgrounds or duplicate details.
        </div>
      </div>

      {/* Brush Size & Reset */}
      <div className="fx-card">
        <div className="control-label-row">
          <span>Retouch Brush Size</span>
          <span className="control-value">{maskBrushSize}px</span>
        </div>
        <input
          type="range"
          className="analog-slider"
          min={14}
          max={120}
          value={maskBrushSize}
          onChange={(e) => setMaskBrushSize(Number(e.target.value))}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
          <span style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
            {cloneSourcePoint ? 'Clone anchor set ✓' : 'Tip: Pinch with 2 fingers to zoom in first'}
          </span>
          {photo.cleanupOverlayUrl && (
            <button
              className="chip"
              onClick={() => setPhotoCleanupOverlay(photo.id, undefined, true)}
            >
              <RotateCcw size={11} style={{ marginRight: 4 }} /> Clear Strokes
            </button>
          )}
        </div>
      </div>

      {/* Lens Distortion, Perspective Keystone, Glare & Lighting Match */}
      <div className="toggle-row" style={{ marginTop: 12 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Lens, Perspective &amp; Glare Fix</div>
          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
            Distortion, keystone tilt, glare &amp; lighting match
          </div>
        </div>
        <button
          className={`toggle-switch ${lens.enabled ? 'on' : ''}`}
          aria-label="Toggle Lens & Perspective Fix"
          onClick={() => updatePhotoLensFix(photo.id, { enabled: !lens.enabled }, true)}
        />
      </div>

      {lens.enabled && (
        <div className="fx-card">
          <div className="control-group">
            <div className="control-label-row">
              <span>Lens Distortion (Barrel / Pincushion)</span>
              <span className="control-value">{Math.round(lens.distortion * 100)}</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={-0.5}
              max={0.5}
              step={0.02}
              value={lens.distortion}
              onChange={(e) => updatePhotoLensFix(photo.id, { distortion: Number(e.target.value) })}
            />
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>Horizontal Keystone Tilt</span>
              <span className="control-value">{Math.round(lens.tiltX * 100)}</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={-0.35}
              max={0.35}
              step={0.02}
              value={lens.tiltX}
              onChange={(e) => updatePhotoLensFix(photo.id, { tiltX: Number(e.target.value) })}
            />
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>Vertical Keystone Tilt</span>
              <span className="control-value">{Math.round(lens.tiltY * 100)}</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={-0.35}
              max={0.35}
              step={0.02}
              value={lens.tiltY}
              onChange={(e) => updatePhotoLensFix(photo.id, { tiltY: Number(e.target.value) })}
            />
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>Reflection / Glare Cleanup</span>
              <span className="control-value">{Math.round(lens.glareReduce * 100)}%</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={0}
              max={1}
              step={0.02}
              value={lens.glareReduce}
              onChange={(e) => updatePhotoLensFix(photo.id, { glareReduce: Number(e.target.value) })}
            />
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>Lighting Match · Exposure</span>
              <span className="control-value">{Math.round(lens.colorMatchExposure * 100)}</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={-0.8}
              max={0.8}
              step={0.02}
              value={lens.colorMatchExposure}
              onChange={(e) =>
                updatePhotoLensFix(photo.id, { colorMatchExposure: Number(e.target.value) })
              }
            />
          </div>

          <div className="control-group" style={{ marginBottom: 4 }}>
            <div className="control-label-row">
              <span>Lighting Match · Warmth</span>
              <span className="control-value">{Math.round(lens.colorMatchWarmth * 100)}</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={-1}
              max={1}
              step={0.02}
              value={lens.colorMatchWarmth}
              onChange={(e) =>
                updatePhotoLensFix(photo.id, { colorMatchWarmth: Number(e.target.value) })
              }
            />
          </div>
        </div>
      )}

      {/* Grounded Contact Shadow */}
      <div className="toggle-row">
        <div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Contact Shadow</div>
          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
            Ground cutout subjects &amp; objects realistically
          </div>
        </div>
        <button
          className={`toggle-switch ${shadow.enabled ? 'on' : ''}`}
          aria-label="Toggle Contact Shadow"
          onClick={() => updatePhotoContactShadow(photo.id, { enabled: !shadow.enabled }, true)}
        />
      </div>

      {shadow.enabled && (
        <div className="fx-card">
          <div className="control-group">
            <div className="control-label-row">
              <span>Shadow Opacity</span>
              <span className="control-value">{Math.round(shadow.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={0.05}
              max={0.9}
              step={0.02}
              value={shadow.opacity}
              onChange={(e) => updatePhotoContactShadow(photo.id, { opacity: Number(e.target.value) })}
            />
          </div>
          <div className="control-group" style={{ marginBottom: 4 }}>
            <div className="control-label-row">
              <span>Width Spread</span>
              <span className="control-value">{Math.round(shadow.spreadX * 100)}%</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={0.2}
              max={1.2}
              step={0.02}
              value={shadow.spreadX}
              onChange={(e) => updatePhotoContactShadow(photo.id, { spreadX: Number(e.target.value) })}
            />
          </div>
        </div>
      )}
    </div>
  );
};
