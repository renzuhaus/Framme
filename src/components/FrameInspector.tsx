import React, { useState } from 'react';
import {
  BookmarkPlus,
  Camera,
  Copy,
  Crop,
  ImagePlus,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  ANALOG_SWATCHES,
  createFramePreset,
  FRAME_ARCHETYPES,
  isFrameActive,
} from '../data/presets';
import { getTextureThumbClass, STUDIO_TEXTURE_PACKS } from '../data/texturePacks';
import { preloadImage } from '../engine/imageCache';
import { STUDIO_FONTS } from '../styles/fonts';
import type {
  FrameArchetype,
  FrameFillKind,
  FrameFinish,
  FramePattern,
} from '../types/studio';
import { captureCameraPhoto, pickGalleryPhotos } from '../native/mediaBridge';

export const FrameInspector: React.FC = () => {
  const {
    project,
    selectedLayerId,
    framePresets,
    autoFrameNewPhotos,
    interactionMode,
    setAutoFrameNewPhotos,
    setInteractionMode,
    updateLayer,
    updatePhotoFrame,
    toggleLayerFrameEnabled,
    disableAllFrames,
    applyFrameToLayer,
    updateInnerCrop,
    replacePhotoSrc,
    duplicateLayer,
    deleteLayer,
    saveCurrentFrameAsPreset,
    deleteFramePreset,
    setInspectorTab,
  } = useStudioStore();

  const [presetName, setPresetName] = useState('');

  const layer = project?.layers.find((l) => l.id === selectedLayerId);

  if (!layer) {
    return (
      <div style={{ textAlign: 'center', padding: '24px 10px', color: 'var(--ink-secondary)' }}>
        <div style={{ fontWeight: 600, color: 'var(--ink-primary)', marginBottom: 6 }}>
          Tap any layer on the canvas
        </div>
        <div style={{ fontSize: 12, marginBottom: 14 }}>
          Select a photo to customize its Instax frame, border chin, finish &amp; shadow—or add new photos, text, and stickers.
        </div>
        <button className="btn btn-primary" onClick={() => setInspectorTab('add')}>
          Add Photos / Text / Stickers
        </button>
      </div>
    );
  }

  // TEXT LAYER INSPECTOR
  if (layer.type === 'text') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span className="film-badge">TEXT LAYER</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-icon" onClick={() => duplicateLayer(layer.id)} title="Duplicate">
              <Copy size={14} />
            </button>
            <button
              className="btn btn-icon"
              style={{ color: 'var(--accent-shutter)' }}
              onClick={() => deleteLayer(layer.id)}
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Caption Text</span>
          </div>
          <textarea
            rows={2}
            value={layer.text}
            onChange={(e) => updateLayer(layer.id, { text: e.target.value }, false)}
            style={{
              width: '100%',
              padding: 8,
              borderRadius: 8,
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-paper)',
              resize: 'vertical',
            }}
          />
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Font Style</span>
          </div>
          <div className="chip-grid">
            {STUDIO_FONTS.map((f) => (
              <button
                key={f.id}
                className={`chip ${layer.fontFamily === f.family ? 'active' : ''}`}
                style={{ fontFamily: f.family, fontSize: 14 }}
                onClick={() => updateLayer(layer.id, { fontFamily: f.family }, true)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Size</span>
            <span className="control-value">{layer.fontSize}px</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={24}
            max={180}
            value={layer.fontSize}
            onChange={(e) => updateLayer(layer.id, { fontSize: Number(e.target.value) }, false)}
          />
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Letter Spacing</span>
            <span className="control-value">{layer.letterSpacing}px</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={-2}
            max={24}
            value={layer.letterSpacing}
            onChange={(e) => updateLayer(layer.id, { letterSpacing: Number(e.target.value) }, false)}
          />
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Text Color</span>
          </div>
          <div className="swatch-row">
            {ANALOG_SWATCHES.map((s) => (
              <button
                key={s.hex}
                className={`swatch ${layer.color.toLowerCase() === s.hex.toLowerCase() ? 'active' : ''}`}
                style={{ background: s.hex }}
                onClick={() => updateLayer(layer.id, { color: s.hex }, true)}
                title={s.name}
              />
            ))}
            <input
              type="color"
              value={layer.color}
              onChange={(e) => updateLayer(layer.id, { color: e.target.value }, false)}
              style={{ width: 28, height: 28, border: 'none', background: 'transparent', cursor: 'pointer' }}
            />
          </div>
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Highlight Pill</span>
            <button
              className={`chip ${layer.backgroundColor ? 'active' : ''}`}
              onClick={() =>
                updateLayer(layer.id, { backgroundColor: layer.backgroundColor ? '' : '#FAF5EB' }, true)
              }
            >
              {layer.backgroundColor ? 'On' : 'Off'}
            </button>
          </div>
          {layer.backgroundColor && (
            <div className="swatch-row">
              {ANALOG_SWATCHES.slice(0, 8).map((s) => (
                <button
                  key={s.hex}
                  className={`swatch ${layer.backgroundColor === s.hex ? 'active' : ''}`}
                  style={{ background: s.hex }}
                  onClick={() => updateLayer(layer.id, { backgroundColor: s.hex }, true)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Alignment &amp; Shadow</span>
          </div>
          <div className="chip-grid">
            {(['left', 'center', 'right'] as const).map((a) => (
              <button
                key={a}
                className={`chip ${layer.align === a ? 'active' : ''}`}
                onClick={() => updateLayer(layer.id, { align: a }, true)}
              >
                {a[0].toUpperCase() + a.slice(1)}
              </button>
            ))}
            <button
              className={`chip ${layer.shadow ? 'active' : ''}`}
              onClick={() => updateLayer(layer.id, { shadow: !layer.shadow }, true)}
            >
              Drop Shadow
            </button>
          </div>
        </div>
      </div>
    );
  }

  // STICKER LAYER INSPECTOR
  if (layer.type === 'sticker') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span className="film-badge">STICKER · {layer.name}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-icon" onClick={() => duplicateLayer(layer.id)} title="Duplicate">
              <Copy size={14} />
            </button>
            <button
              className="btn btn-icon"
              style={{ color: 'var(--accent-shutter)' }}
              onClick={() => deleteLayer(layer.id)}
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {(layer.stickerKind === 'film-badge' || layer.stickerKind === 'date-led') && (
          <div className="control-group">
            <div className="control-label-row">
              <span>Stamp Text</span>
            </div>
            <input
              type="text"
              value={layer.text ?? ''}
              onChange={(e) => updateLayer(layer.id, { text: e.target.value }, false)}
              style={{
                width: '100%',
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-paper)',
              }}
            />
          </div>
        )}

        <div className="control-group">
          <div className="control-label-row">
            <span>Color / Tint</span>
          </div>
          <div className="swatch-row">
            {ANALOG_SWATCHES.map((s) => (
              <button
                key={s.hex}
                className={`swatch ${layer.tint.toLowerCase() === s.hex.toLowerCase() ? 'active' : ''}`}
                style={{ background: s.hex }}
                onClick={() => updateLayer(layer.id, { tint: s.hex }, true)}
              />
            ))}
            <input
              type="color"
              value={layer.tint}
              onChange={(e) => updateLayer(layer.id, { tint: e.target.value }, false)}
              style={{ width: 28, height: 28, border: 'none', background: 'transparent' }}
            />
          </div>
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Opacity</span>
            <span className="control-value">{Math.round(layer.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={0.15}
            max={1}
            step={0.02}
            value={layer.opacity}
            onChange={(e) => updateLayer(layer.id, { opacity: Number(e.target.value) }, false)}
          />
        </div>

        <div className="control-group">
          <div className="control-label-row">
            <span>Rotation</span>
            <span className="control-value">{Math.round(layer.rotation)}°</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={-180}
            max={180}
            value={layer.rotation}
            onChange={(e) => updateLayer(layer.id, { rotation: Number(e.target.value) }, false)}
          />
        </div>
      </div>
    );
  }

  // PHOTO LAYER + FULL PARAMETRIC FRAME ENGINE INSPECTOR
  const frame = layer.frame;
  const frameOn = isFrameActive(frame);

  const handleReplacePhoto = async (useCamera: boolean) => {
    if (useCamera) {
      const shot = await captureCameraPhoto();
      if (shot) replacePhotoSrc(layer.id, shot);
    } else {
      const picked = await pickGalleryPhotos(false);
      if (picked[0]) replacePhotoSrc(layer.id, picked[0]);
    }
  };

  const applyArchetype = (arch: FrameArchetype) => {
    const preset = createFramePreset(arch);
    // Preserve user's custom caption & date text when switching frame archetypes
    preset.chinCaption.text = frame.chinCaption.text;
    preset.chinCaption.enabled = arch === 'none' ? false : frame.chinCaption.enabled;
    preset.dateStamp = { ...frame.dateStamp };
    applyFrameToLayer(layer.id, preset);
  };

  return (
    <div>
      {/* Master Frame ON/OFF Toggle */}
      <div className="toggle-row">
        <div>
          <div style={{ fontWeight: 700, fontSize: 13.5 }}>Photo Frame</div>
          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
            {frameOn ? `${frame.archetype} active — tap to turn off` : 'Frame OFF — raw frameless photo'}
          </div>
        </div>
        <button
          className={`toggle-switch ${frameOn ? 'on' : ''}`}
          aria-label="Toggle Photo Frame"
          onClick={() => toggleLayerFrameEnabled(layer.id)}
        />
      </div>

      {/* Auto-Frame New Photos & Disable All Frames */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 12,
          flexWrap: 'wrap',
        }}
      >
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--ink-secondary)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={autoFrameNewPhotos}
            onChange={(e) => setAutoFrameNewPhotos(e.target.checked)}
          />
          Auto-frame new photos
        </label>
        {project && project.layers.filter((l) => l.type === 'photo').length > 1 && (
          <button
            className="chip"
            style={{ padding: '4px 8px', fontSize: 11 }}
            onClick={disableAllFrames}
          >
            Disable All Frames
          </button>
        )}
      </div>

      {/* Quick Photo Actions */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        <button className="btn" style={{ flex: 1 }} onClick={() => void handleReplacePhoto(false)}>
          <ImagePlus size={14} /> Replace
        </button>
        <button className="btn btn-icon" onClick={() => void handleReplacePhoto(true)} title="Snap with camera">
          <Camera size={14} />
        </button>
        <button
          className={`btn ${interactionMode === 'inner-crop' ? 'active' : ''}`}
          onClick={() =>
            setInteractionMode(interactionMode === 'inner-crop' ? 'select' : 'inner-crop')
          }
          title="Pan & zoom photo inside frame"
        >
          <Crop size={14} /> Crop
        </button>
        <button className="btn btn-icon" onClick={() => duplicateLayer(layer.id)} title="Duplicate">
          <Copy size={14} />
        </button>
        <button
          className="btn btn-icon"
          style={{ color: 'var(--accent-shutter)' }}
          onClick={() => deleteLayer(layer.id)}
          title="Delete"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* Inner Photo Crop Controls */}
      {interactionMode === 'inner-crop' && (
        <div className="fx-card selected">
          <div className="control-label-row">
            <span>Inner Photo Zoom</span>
            <span className="control-value">{layer.innerCrop.scale.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={1}
            max={3}
            step={0.02}
            value={layer.innerCrop.scale}
            onChange={(e) => updateInnerCrop(layer.id, { scale: Number(e.target.value) })}
          />
          <div className="control-label-row" style={{ marginTop: 8 }}>
            <span>Inner Rotation</span>
            <span className="control-value">{Math.round(layer.innerCrop.rotation)}°</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={-45}
            max={45}
            value={layer.innerCrop.rotation}
            onChange={(e) => updateInnerCrop(layer.id, { rotation: Number(e.target.value) })}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <button
              className="chip"
              onClick={() =>
                updateInnerCrop(layer.id, { offsetX: 0, offsetY: 0, scale: 1, rotation: 0 }, true)
              }
            >
              Reset Crop
            </button>
            <button className="chip active" onClick={() => setInteractionMode('select')}>
              Done
            </button>
          </div>
        </div>
      )}

      {/* Frame Archetype Picker — cleanly hidden when Frame is turned OFF */}
      {frameOn && (
        <>
          <div className="control-group">
            <div className="control-label-row">
              <span>Frame Style</span>
              <span className="control-value">{frame.archetype.toUpperCase()}</span>
            </div>
            <div className="chip-grid">
              {FRAME_ARCHETYPES.filter((a) => a.id !== 'none').map((arch) => (
                <button
                  key={arch.id}
                  className={`chip ${frame.archetype === arch.id ? 'active' : ''}`}
                  onClick={() => applyArchetype(arch.id)}
                >
                  {arch.label}
                </button>
              ))}
            </div>
          </div>
          {/* Fill Kind & Color Swatches */}
          <div className="control-group">
            <div className="control-label-row">
              <span>Frame Fill</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {(['solid', 'gradient', 'pattern', 'texture'] as FrameFillKind[]).map((fk) => (
                  <button
                    key={fk}
                    className={`chip ${frame.fillKind === fk ? 'active' : ''}`}
                    style={{ padding: '3px 7px', fontSize: 11 }}
                    onClick={() => {
                      const defaultTex =
                        STUDIO_TEXTURE_PACKS.find((p) => p.id === 'japanese-patterns')?.items[0]?.src;
                      updatePhotoFrame(
                        layer.id,
                        {
                          fillKind: fk,
                          pattern: fk === 'pattern' && frame.pattern === 'none' ? 'dots' : frame.pattern,
                          textureSrc: fk === 'texture' && !frame.textureSrc ? defaultTex : frame.textureSrc,
                        },
                        true
                      );
                    }}
                  >
                    {fk[0].toUpperCase() + fk.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {frame.fillKind === 'texture' && (
              <div style={{ marginTop: 6, marginBottom: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Japanese Patterns, Watercolor, Ink &amp; VHS Frame Skins
                </div>
                <div className="texture-thumb-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                  {[...STUDIO_TEXTURE_PACKS]
                    .filter((p) => p.usableAsFrameFill)
                    .sort((a, b) => (a.id === 'japanese-patterns' ? -1 : b.id === 'japanese-patterns' ? 1 : 0))
                    .flatMap((p) =>
                      p.items.slice(0, p.id === 'japanese-patterns' ? 8 : 4).map((it) => ({ packId: p.id, it }))
                    )
                    .map(({ packId, it }) => (
                      <button
                        key={it.id}
                        className={getTextureThumbClass(packId, frame.textureSrc === it.src)}
                        onClick={() => {
                          void preloadImage(it.src);
                          updatePhotoFrame(layer.id, { fillKind: 'texture', textureSrc: it.src }, true);
                        }}
                      >
                        <img src={it.src} alt={it.label} loading="lazy" />
                      </button>
                    ))}
                </div>
              </div>
            )}

            <div className="swatch-row">
              {ANALOG_SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  className={`swatch ${frame.color.toLowerCase() === s.hex.toLowerCase() ? 'active' : ''}`}
                  style={{ background: s.hex }}
                  title={s.name}
                  onClick={() => updatePhotoFrame(layer.id, { color: s.hex }, true)}
                />
              ))}
              <input
                type="color"
                value={frame.color}
                title="Custom frame color"
                onChange={(e) => updatePhotoFrame(layer.id, { color: e.target.value }, false)}
                style={{ width: 26, height: 26, border: 'none', background: 'transparent', cursor: 'pointer' }}
              />
            </div>

            {(frame.fillKind === 'gradient' || frame.fillKind === 'pattern') && (
              <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>Accent:</span>
                <input
                  type="color"
                  value={frame.color2}
                  onChange={(e) => updatePhotoFrame(layer.id, { color2: e.target.value }, false)}
                  style={{ width: 28, height: 24, border: 'none', background: 'transparent' }}
                />
                {frame.fillKind === 'pattern' &&
                  (['dots', 'stripes', 'grid', 'checker'] as FramePattern[]).map((pat) => (
                    <button
                      key={pat}
                      className={`chip ${frame.pattern === pat ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 11 }}
                      onClick={() => updatePhotoFrame(layer.id, { pattern: pat }, true)}
                    >
                      {pat}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Paper / Material Finish */}
          <div className="control-group">
            <div className="control-label-row">
              <span>Material Finish</span>
            </div>
            <div className="chip-grid">
              {(['matte', 'glossy', 'aged', 'linen', 'holographic'] as FrameFinish[]).map((fin) => (
                <button
                  key={fin}
                  className={`chip ${frame.finish === fin ? 'active' : ''}`}
                  onClick={() => updatePhotoFrame(layer.id, { finish: fin }, true)}
                >
                  {fin[0].toUpperCase() + fin.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Parametric Border & Chin Geometry */}
          <div className="control-group">
            <div className="control-label-row">
              <span>Bottom Chin Width</span>
              <span className="control-value">{Math.round(frame.borderBottom * 100)}%</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={0.02}
              max={0.44}
              step={0.01}
              value={frame.borderBottom}
              onChange={(e) => updatePhotoFrame(layer.id, { borderBottom: Number(e.target.value) }, false)}
            />
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>Side &amp; Top Borders</span>
              <span className="control-value">{Math.round(frame.borderSide * 100)}%</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={0.01}
              max={0.25}
              step={0.005}
              value={frame.borderSide}
              onChange={(e) => {
                const v = Number(e.target.value);
                updatePhotoFrame(layer.id, { borderSide: v, borderTop: v }, false);
              }}
            />
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>Corner Roundness</span>
              <span className="control-value">{frame.outerRadius}px</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={0}
              max={42}
              value={frame.outerRadius}
              onChange={(e) => updatePhotoFrame(layer.id, { outerRadius: Number(e.target.value) }, false)}
            />
          </div>

          {frame.archetype === 'torn-paper' && (
            <div className="control-group">
              <button
                className="btn"
                style={{ width: '100%' }}
                onClick={() =>
                  updatePhotoFrame(layer.id, { deckleSeed: Math.floor(Math.random() * 9999) }, true)
                }
              >
                <Shuffle size={14} /> Shuffle Torn Edge Pattern
              </button>
            </div>
          )}

          {frame.archetype === 'film-35mm' && (
            <div className="control-group">
              <div className="control-label-row">
                <span>Film Edge Code</span>
              </div>
              <input
                type="text"
                value={frame.filmCode}
                onChange={(e) => updatePhotoFrame(layer.id, { filmCode: e.target.value }, false)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-paper)',
                  fontFamily: 'var(--font-mono)',
                }}
              />
            </div>
          )}

          {/* Anchored Chin Caption */}
          <div className="fx-card">
            <div className="fx-card-header">
              <span style={{ fontWeight: 700, fontSize: 12 }}>Chin Caption</span>
              <button
                className={`chip ${frame.chinCaption.enabled ? 'active' : ''}`}
                style={{ padding: '3px 9px', fontSize: 11 }}
                onClick={() =>
                  updatePhotoFrame(
                    layer.id,
                    { chinCaption: { ...frame.chinCaption, enabled: !frame.chinCaption.enabled } },
                    true
                  )
                }
              >
                {frame.chinCaption.enabled ? 'Enabled' : 'Off'}
              </button>
            </div>
            {frame.chinCaption.enabled && (
              <div style={{ marginTop: 8 }}>
                <input
                  type="text"
                  value={frame.chinCaption.text}
                  placeholder="Write on Instax chin…"
                  onChange={(e) =>
                    updatePhotoFrame(
                      layer.id,
                      { chinCaption: { ...frame.chinCaption, text: e.target.value } },
                      false
                    )
                  }
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-surface)',
                    marginBottom: 8,
                  }}
                />
                <div className="chip-grid" style={{ marginBottom: 6 }}>
                  {STUDIO_FONTS.slice(0, 4).map((f) => (
                    <button
                      key={f.id}
                      className={`chip ${frame.chinCaption.fontFamily === f.family ? 'active' : ''}`}
                      style={{ fontFamily: f.family, padding: '3px 8px', fontSize: 13 }}
                      onClick={() =>
                        updatePhotoFrame(
                          layer.id,
                          { chinCaption: { ...frame.chinCaption, fontFamily: f.family } },
                          true
                        )
                      }
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="color"
                    value={frame.chinCaption.color}
                    onChange={(e) =>
                      updatePhotoFrame(
                        layer.id,
                        { chinCaption: { ...frame.chinCaption, color: e.target.value } },
                        false
                      )
                    }
                    style={{ width: 26, height: 24, border: 'none', background: 'transparent' }}
                  />
                  {(['left', 'center', 'right'] as const).map((al) => (
                    <button
                      key={al}
                      className={`chip ${frame.chinCaption.align === al ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 11 }}
                      onClick={() =>
                        updatePhotoFrame(
                          layer.id,
                          { chinCaption: { ...frame.chinCaption, align: al } },
                          true
                        )
                      }
                    >
                      {al}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {/* Retro Date Stamp */}
          <div className="fx-card">
            <div className="fx-card-header">
              <span style={{ fontWeight: 700, fontSize: 12 }}>Retro Date Stamp</span>
              <button
                className={`chip ${frame.dateStamp.enabled ? 'active' : ''}`}
                style={{ padding: '3px 9px', fontSize: 11 }}
                onClick={() =>
                  updatePhotoFrame(
                    layer.id,
                    { dateStamp: { ...frame.dateStamp, enabled: !frame.dateStamp.enabled } },
                    true
                  )
                }
              >
                {frame.dateStamp.enabled ? 'Enabled' : 'Off'}
              </button>
            </div>
            {frame.dateStamp.enabled && (
              <div style={{ marginTop: 8 }}>
                <input
                  type="text"
                  value={frame.dateStamp.text}
                  onChange={(e) =>
                    updatePhotoFrame(
                      layer.id,
                      { dateStamp: { ...frame.dateStamp, text: e.target.value } },
                      false
                    )
                  }
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-surface)',
                    fontFamily: 'var(--font-mono)',
                    marginBottom: 8,
                  }}
                />
                <div className="chip-grid">
                  {(['quartz-led', 'film-code', 'handwritten'] as const).map((st) => (
                    <button
                      key={st}
                      className={`chip ${frame.dateStamp.style === st ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 11 }}
                      onClick={() =>
                        updatePhotoFrame(layer.id, { dateStamp: { ...frame.dateStamp, style: st } }, true)
                      }
                    >
                      {st}
                    </button>
                  ))}
                  <button
                    className="chip"
                    style={{ padding: '3px 8px', fontSize: 11 }}
                    onClick={() =>
                      updatePhotoFrame(
                        layer.id,
                        {
                          dateStamp: {
                            ...frame.dateStamp,
                            position: frame.dateStamp.position === 'photo-br' ? 'chin-right' : 'photo-br',
                          },
                        },
                        true
                      )
                    }
                  >
                    Pos: {frame.dateStamp.position === 'photo-br' ? 'Photo' : 'Chin'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Physical Drop Shadow */}
          <div className="fx-card">
            <div className="fx-card-header">
              <span style={{ fontWeight: 700, fontSize: 12 }}>Print Drop Shadow</span>
              <button
                className={`chip ${frame.shadow.enabled ? 'active' : ''}`}
                style={{ padding: '3px 9px', fontSize: 11 }}
                onClick={() =>
                  updatePhotoFrame(
                    layer.id,
                    { shadow: { ...frame.shadow, enabled: !frame.shadow.enabled } },
                    true
                  )
                }
              >
                {frame.shadow.enabled ? 'On' : 'Off'}
              </button>
            </div>
            {frame.shadow.enabled && (
              <div style={{ marginTop: 8 }}>
                <div className="control-label-row">
                  <span>Blur</span>
                  <span className="control-value">{frame.shadow.blur}px</span>
                </div>
                <input
                  type="range"
                  className="analog-slider"
                  min={4}
                  max={80}
                  value={frame.shadow.blur}
                  onChange={(e) =>
                    updatePhotoFrame(
                      layer.id,
                      { shadow: { ...frame.shadow, blur: Number(e.target.value) } },
                      false
                    )
                  }
                />
                <div className="control-label-row" style={{ marginTop: 6 }}>
                  <span>Depth Opacity</span>
                  <span className="control-value">{Math.round(frame.shadow.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  className="analog-slider"
                  min={0.05}
                  max={0.75}
                  step={0.02}
                  value={frame.shadow.opacity}
                  onChange={(e) =>
                    updatePhotoFrame(
                      layer.id,
                      { shadow: { ...frame.shadow, opacity: Number(e.target.value) } },
                      false
                    )
                  }
                />
              </div>
            )}
          </div>

          {/* Saved Custom Frame Presets ("My Frames") */}
          <div className="control-group" style={{ marginTop: 14 }}>
            <div className="control-label-row">
              <span>My Saved Frames</span>
              <span className="control-value">{framePresets.length}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              <input
                type="text"
                placeholder="Name this frame style…"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                style={{
                  flex: 1,
                  padding: '6px 9px',
                  borderRadius: 8,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-paper)',
                  fontSize: 12,
                }}
              />
              <button
                className="btn"
                onClick={() => {
                  void saveCurrentFrameAsPreset(presetName || `${frame.archetype} custom`);
                  setPresetName('');
                }}
              >
                <BookmarkPlus size={14} /> Save
              </button>
            </div>

            {framePresets.length > 0 && (
              <div className="chip-grid">
                {framePresets.map((fp) => (
                  <div
                    key={fp.id}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}
                  >
                    <button
                      className="chip"
                      onClick={() => applyFrameToLayer(layer.id, fp.frame)}
                    >
                      {fp.name}
                    </button>
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 22, height: 22 }}
                      onClick={() => void deleteFramePreset(fp.id)}
                      title="Delete preset"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
