import React, { useState } from 'react';
import {
  CloudSun,
  CopyPlus,
  Eraser,
  ImagePlus,
  Loader2,
  Paintbrush,
  RotateCcw,
  Scissors,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  BUILTIN_SKIES,
  createDefaultChromaKey,
  createDefaultSkyReplace,
} from '../data/presets';
import type { LayerBlendMode, PhotoLayer } from '../types/studio';
import { pickGalleryPhotos, runOfflineSubjectCutout } from '../native/mediaBridge';

const LAYER_BLENDS: Array<{ id: LayerBlendMode; label: string }> = [
  { id: 'source-over', label: 'Normal' },
  { id: 'screen', label: 'Screen (Double Exp)' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'overlay', label: 'Overlay' },
  { id: 'lighten', label: 'Lighten' },
  { id: 'darken', label: 'Darken' },
  { id: 'soft-light', label: 'Soft Light' },
  { id: 'hard-light', label: 'Hard Light' },
  { id: 'difference', label: 'Difference' },
  { id: 'luminosity', label: 'Luminosity' },
];

export const CompositeInspector: React.FC = () => {
  const {
    project,
    selectedLayerId,
    interactionMode,
    setInteractionMode,
    setMobileSheetState,
    setLayerBlendMode,
    updateLayer,
    duplicateLayer,
    setPhotoCutoutMask,
    togglePhotoCutoutInvert,
    updatePhotoChromaKey,
    updatePhotoSkyReplace,
    showToast,
  } = useStudioStore();

  const [isSegmenting, setIsSegmenting] = useState(false);

  const photo = project?.layers.find(
    (l): l is PhotoLayer => l.id === selectedLayerId && l.type === 'photo'
  );

  if (!photo) {
    return (
      <div style={{ textAlign: 'center', padding: '22px 12px', color: 'var(--ink-secondary)', fontSize: 12.5 }}>
        Tap a photo to run 1-Tap Offline AI Subject Cutout, Sky Replacement, Green Screen Chroma Key, Double Exposure Blend Modes, and Crowd Multiplication.
      </div>
    );
  }

  const chroma = photo.chromaKey ?? createDefaultChromaKey();
  const sky = photo.skyReplace ?? createDefaultSkyReplace();

  const handleAiCutout = async () => {
    if (!photo.src || isSegmenting) return;
    setIsSegmenting(true);
    try {
      const maskUrl = await runOfflineSubjectCutout(photo.src);
      if (maskUrl) {
        setPhotoCutoutMask(photo.id, maskUrl, true);
        showToast('Offline AI Subject Cutout applied — refine edges or swap background!');
      } else {
        showToast('Could not generate subject cutout for this image');
      }
    } finally {
      setIsSegmenting(false);
    }
  };

  const handlePickCustomSky = async () => {
    const picked = await pickGalleryPhotos(false);
    if (picked[0]) {
      updatePhotoSkyReplace(photo.id, { enabled: true, skyId: 'custom', customSkySrc: picked[0] }, true);
    }
  };

  const startCutoutBrush = (mode: 'cutout-erase' | 'cutout-restore') => {
    const next = interactionMode === mode ? 'select' : mode;
    setInteractionMode(next);
    if (next !== 'select' && window.innerWidth < 960) {
      setMobileSheetState('collapsed');
    }
  };

  return (
    <div>
      {/* 1-Tap Offline AI Subject Cutout & Crowd Multiply */}
      <div className="fx-card selected">
        <div className="control-label-row">
          <span>Offline AI Subject Cutout</span>
          <span className="control-value">ON-DEVICE ML</span>
        </div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          <button
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={isSegmenting}
            onClick={() => void handleAiCutout()}
          >
            {isSegmenting ? <Loader2 size={14} className="spin-icon" /> : <Scissors size={14} />}
            {isSegmenting ? 'Cutting Out…' : '1-Tap Subject Cutout'}
          </button>
          <button
            className="btn"
            title="Duplicate subject to relocate or multiply crowd"
            onClick={() => {
              duplicateLayer(photo.id);
              showToast('Duplicated layer — drag to relocate or multiply crowd!');
            }}
          >
            <CopyPlus size={14} /> Clone
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            className={`chip ${interactionMode === 'cutout-erase' ? 'active' : ''}`}
            onClick={() => startCutoutBrush('cutout-erase')}
          >
            <Eraser size={11} style={{ marginRight: 4 }} /> Erase BG Brush
          </button>
          <button
            className={`chip ${interactionMode === 'cutout-restore' ? 'active' : ''}`}
            onClick={() => startCutoutBrush('cutout-restore')}
          >
            <Paintbrush size={11} style={{ marginRight: 4 }} /> Restore Brush
          </button>
          {photo.cutoutMaskUrl && (
            <>
              <button
                className={`chip ${photo.cutoutInverted ? 'active' : ''}`}
                onClick={() => togglePhotoCutoutInvert(photo.id)}
              >
                Invert
              </button>
              <button
                className="chip"
                onClick={() => setPhotoCutoutMask(photo.id, undefined, true)}
              >
                <RotateCcw size={11} style={{ marginRight: 3 }} /> Reset
              </button>
            </>
          )}
        </div>

        {photo.cutoutMaskUrl && (
          <div style={{ marginTop: 10 }}>
            <div className="control-label-row">
              <span>Cutout Edge Feather</span>
              <span className="control-value">{Math.round((photo.edgeFeather ?? 0) * 100)}%</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={0}
              max={1}
              step={0.04}
              value={photo.edgeFeather ?? 0}
              onChange={(e) => updateLayer(photo.id, { edgeFeather: Number(e.target.value) }, false)}
            />
          </div>
        )}
      </div>

      {/* Double Exposure & Multi-Exposure Layer Blend Mode */}
      <div className="control-group">
        <div className="control-label-row">
          <span>Double / Multi-Exposure Blend Mode</span>
          <span className="control-value">{Math.round(photo.opacity * 100)}%</span>
        </div>
        <div className="chip-grid" style={{ marginBottom: 8 }}>
          {LAYER_BLENDS.map((bm) => (
            <button
              key={bm.id}
              className={`chip ${(photo.blendMode ?? 'source-over') === bm.id ? 'active' : ''}`}
              style={{ padding: '4px 8px', fontSize: 11.5 }}
              onClick={() => setLayerBlendMode(photo.id, bm.id)}
            >
              {bm.label}
            </button>
          ))}
        </div>
        <input
          type="range"
          className="analog-slider"
          min={0.1}
          max={1}
          step={0.02}
          value={photo.opacity}
          onChange={(e) => updateLayer(photo.id, { opacity: Number(e.target.value) }, false)}
        />
      </div>

      {/* Sky Replacement */}
      <div className="toggle-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CloudSun size={16} color="var(--accent-shutter)" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 13 }}>Sky Replacement</div>
            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
              Built-in cinematic skies or custom sky photo
            </div>
          </div>
        </div>
        <button
          className={`toggle-switch ${sky.enabled ? 'on' : ''}`}
          aria-label="Toggle Sky Replacement"
          onClick={() => updatePhotoSkyReplace(photo.id, { enabled: !sky.enabled }, true)}
        />
      </div>

      {sky.enabled && (
        <div className="fx-card">
          <div className="chip-grid" style={{ marginBottom: 8 }}>
            {BUILTIN_SKIES.map((s) => (
              <button
                key={s.id}
                className={`chip ${sky.skyId === s.id ? 'active' : ''}`}
                style={{ padding: '4px 8px', fontSize: 11 }}
                onClick={() => updatePhotoSkyReplace(photo.id, { skyId: s.id }, true)}
              >
                {s.label}
              </button>
            ))}
            <button
              className={`chip ${sky.skyId === 'custom' ? 'active' : ''}`}
              style={{ padding: '4px 8px', fontSize: 11 }}
              onClick={() => void handlePickCustomSky()}
            >
              <ImagePlus size={11} style={{ marginRight: 3 }} /> Custom Sky
            </button>
          </div>
          <div className="control-label-row">
            <span>Horizon Height</span>
            <span className="control-value">{Math.round(sky.horizonY * 100)}%</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={0.15}
            max={0.85}
            step={0.02}
            value={sky.horizonY}
            onChange={(e) => updatePhotoSkyReplace(photo.id, { horizonY: Number(e.target.value) })}
          />
          <div className="control-label-row" style={{ marginTop: 8 }}>
            <span>Horizon Feather Blend</span>
            <span className="control-value">{Math.round(sky.feather * 100)}%</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={0.05}
            max={0.45}
            step={0.02}
            value={sky.feather}
            onChange={(e) => updatePhotoSkyReplace(photo.id, { feather: Number(e.target.value) })}
          />
          <div className="control-label-row" style={{ marginTop: 8 }}>
            <span>Sky Opacity</span>
            <span className="control-value">{Math.round(sky.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={0.1}
            max={1}
            step={0.02}
            value={sky.opacity}
            onChange={(e) => updatePhotoSkyReplace(photo.id, { opacity: Number(e.target.value) })}
          />
        </div>
      )}

      {/* Green Screen / Chroma & Luma Key */}
      <div className="toggle-row">
        <div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Green Screen / Chroma Key</div>
          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
            Key out green/blue screen or dark/light plate
          </div>
        </div>
        <button
          className={`toggle-switch ${chroma.enabled ? 'on' : ''}`}
          aria-label="Toggle Chroma Key"
          onClick={() => updatePhotoChromaKey(photo.id, { enabled: !chroma.enabled }, true)}
        />
      </div>

      {chroma.enabled && (
        <div className="fx-card">
          <div className="chip-grid" style={{ marginBottom: 8 }}>
            {(
              [
                ['chroma', 'Color Screen'],
                ['luma-dark', 'Remove Blacks'],
                ['luma-light', 'Remove Whites'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                className={`chip ${chroma.mode === m ? 'active' : ''}`}
                style={{ padding: '4px 8px', fontSize: 11 }}
                onClick={() => updatePhotoChromaKey(photo.id, { mode: m }, true)}
              >
                {label}
              </button>
            ))}
          </div>

          {chroma.mode === 'chroma' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 11.5, fontWeight: 600 }}>Screen Color:</span>
              {['#00D146', '#0055FF', '#FFFFFF', '#000000'].map((hex) => (
                <button
                  key={hex}
                  className={`swatch ${chroma.keyColor.toLowerCase() === hex.toLowerCase() ? 'active' : ''}`}
                  style={{ background: hex, width: 24, height: 24 }}
                  onClick={() => updatePhotoChromaKey(photo.id, { keyColor: hex }, true)}
                />
              ))}
              <input
                type="color"
                value={chroma.keyColor}
                onChange={(e) => updatePhotoChromaKey(photo.id, { keyColor: e.target.value })}
                style={{ width: 26, height: 24, border: 'none', background: 'transparent' }}
              />
            </div>
          )}

          <div className="control-label-row">
            <span>Tolerance</span>
            <span className="control-value">{Math.round(chroma.tolerance * 100)}%</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={0.05}
            max={0.7}
            step={0.02}
            value={chroma.tolerance}
            onChange={(e) => updatePhotoChromaKey(photo.id, { tolerance: Number(e.target.value) })}
          />
          <div className="control-label-row" style={{ marginTop: 8 }}>
            <span>Edge Softness</span>
            <span className="control-value">{Math.round(chroma.softness * 100)}%</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={0.02}
            max={0.4}
            step={0.02}
            value={chroma.softness}
            onChange={(e) => updatePhotoChromaKey(photo.id, { softness: Number(e.target.value) })}
          />
        </div>
      )}
    </div>
  );
};
