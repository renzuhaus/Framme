import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Copy,
  Eye,
  EyeOff,
  Film,
  ImagePlus,
  Lock,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  ANALOG_SWATCHES,
  createDemoPhotoUri,
  STICKER_CATALOG,
  type DemoSceneId,
} from '../data/presets';
import { getTextureThumbClass, STUDIO_TEXTURE_PACKS } from '../data/texturePacks';
import { preloadImage } from '../engine/imageCache';
import {
  ASPECT_DIMENSIONS,
  type AspectRatioId,
  type BackgroundKind,
  type BackgroundTexture,
} from '../types/studio';
import { captureCameraPhoto, pickGalleryPhotos } from '../native/mediaBridge';

export const AddInspector: React.FC = () => {
  const {
    autoFrameNewPhotos,
    setAutoFrameNewPhotos,
    addPhotoLayer,
    addMultiplePhotos,
    addTextLayer,
    addStickerLayer,
    setShowSequenceModal,
  } = useStudioStore();

  const handleGallery = async () => {
    const photos = await pickGalleryPhotos(true);
    if (photos.length === 1) addPhotoLayer(photos[0]);
    else if (photos.length > 1) addMultiplePhotos(photos);
  };

  const handleCamera = async () => {
    const shot = await captureCameraPhoto();
    if (shot) addPhotoLayer(shot, 'Camera Shot');
  };

  const demoScenes: Array<{ id: DemoSceneId; label: string }> = [
    { id: 'campfire', label: 'Campfire' },
    { id: 'sunset', label: 'Sunset' },
    { id: 'neon', label: 'Neon Night' },
    { id: 'meadow', label: 'Meadow' },
    { id: 'coast', label: 'Coast' },
  ];

  return (
    <div>
      <div className="control-group">
        <div className="control-label-row">
          <span>Add Photos</span>
          <span className="control-value">MULTI-SELECT</span>
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => void handleGallery()}>
            <ImagePlus size={15} /> Gallery Photos
          </button>
          <button className="btn" onClick={() => void handleCamera()}>
            <Camera size={15} /> Snap
          </button>
        </div>
        <div className="toggle-row" style={{ marginBottom: 8, padding: '7px 10px' }}>
          <span style={{ fontSize: 12, fontWeight: 600 }}>Auto-Frame New Photos</span>
          <button
            className={`toggle-switch ${autoFrameNewPhotos ? 'on' : ''}`}
            aria-label="Toggle Auto-Frame New Photos"
            onClick={() => setAutoFrameNewPhotos(!autoFrameNewPhotos)}
          />
        </div>
        <button
          className="btn"
          style={{ width: '100%', fontSize: 12 }}
          onClick={() => setShowSequenceModal(true)}
        >
          <Film size={14} /> Burst Sequence / Stop-Motion Composer
        </button>
      </div>

      <div className="control-group">
        <div className="control-label-row">
          <span>Sample Film Shots (Quick Test)</span>
        </div>
        <div className="chip-grid">
          {demoScenes.map((s) => (
            <button
              key={s.id}
              className="chip"
              onClick={() => addPhotoLayer(createDemoPhotoUri(s.id), s.label)}
            >
              + {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-group">
        <div className="control-label-row">
          <span>Handwritten &amp; Editorial Text</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" style={{ flex: 1 }} onClick={() => addTextLayer('golden hour ✨')}>
            <Type size={14} /> Add Note Text
          </button>
          <button className="btn" onClick={() => addTextLayer('FILM ROLL · 01')}>
            + Heading
          </button>
        </div>
      </div>

      <div className="control-group">
        <div className="control-label-row">
          <span>Analog Scrapbook Stickers</span>
        </div>
        <div className="chip-grid">
          {STICKER_CATALOG.map((st) => (
            <button
              key={st.kind}
              className="chip"
              onClick={() => addStickerLayer(st.kind)}
            >
              <span
                style={{
                  display: 'inline-block',
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: st.defaultTint,
                  marginRight: 6,
                }}
              />
              {st.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const BackgroundInspector: React.FC = () => {
  const {
    project,
    setAspectRatio,
    setSlideCount,
    setAnimationDuration,
    updateBackground,
  } = useStudioStore();

  if (!project) return null;
  const bg = project.background;

  const pickBackdropPhoto = async () => {
    const picked = await pickGalleryPhotos(false);
    if (picked[0]) {
      updateBackground({ kind: 'photo', photoSrc: picked[0] }, true);
    }
  };

  return (
    <div>
      {/* SCRL Format & Slides */}
      <div className="control-group">
        <div className="control-label-row">
          <span>Aspect Ratio</span>
        </div>
        <div className="chip-grid">
          {(Object.keys(ASPECT_DIMENSIONS) as AspectRatioId[]).map((ar) => (
            <button
              key={ar}
              className={`chip ${project.aspectRatio === ar ? 'active' : ''}`}
              onClick={() => setAspectRatio(ar)}
            >
              {ASPECT_DIMENSIONS[ar].shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="control-group">
        <div className="control-label-row">
          <span>SCRL Carousel Slides</span>
          <span className="control-value">{project.slideCount} SLIDE{project.slideCount > 1 ? 'S' : ''}</span>
        </div>
        <input
          type="range"
          className="analog-slider"
          min={1}
          max={10}
          value={project.slideCount}
          onChange={(e) => setSlideCount(Number(e.target.value))}
        />
      </div>

      <div className="control-group">
        <div className="control-label-row">
          <span>FX Animation Loop Duration</span>
          <span className="control-value">{project.animationDurationSec}s</span>
        </div>
        <input
          type="range"
          className="analog-slider"
          min={3}
          max={6}
          step={1}
          value={project.animationDurationSec}
          onChange={(e) => setAnimationDuration(Number(e.target.value))}
        />
      </div>

      {/* Background Kind */}
      <div className="control-group">
        <div className="control-label-row">
          <span>Canvas Background</span>
        </div>
        <div className="chip-grid">
          {(
            [
              ['texture', 'Paper / Surface'],
              ['studio-texture', 'Art & Patterns'],
              ['solid', 'Solid'],
              ['gradient', 'Gradient'],
              ['photo', 'Blurred Photo'],
            ] as Array<[BackgroundKind, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              className={`chip ${bg.kind === k ? 'active' : ''}`}
              onClick={() => {
                const defaultTex =
                  STUDIO_TEXTURE_PACKS.find((p) => p.id === 'japanese-patterns')?.items[0]?.src;
                updateBackground(
                  {
                    kind: k,
                    studioTextureSrc:
                      k === 'studio-texture' && !bg.studioTextureSrc ? defaultTex : bg.studioTextureSrc,
                  },
                  true
                );
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {bg.kind === 'studio-texture' && (
        <div className="control-group">
          <div className="control-label-row">
            <span>Japanese Patterns, Watercolor &amp; VHS Backdrops</span>
          </div>
          <div className="texture-thumb-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            {[...STUDIO_TEXTURE_PACKS]
              .filter((p) => p.usableAsBackground)
              .sort((a, b) => (a.id === 'japanese-patterns' ? -1 : b.id === 'japanese-patterns' ? 1 : 0))
              .flatMap((p) => p.items.map((it) => ({ packId: p.id, it })))
              .map(({ packId, it }) => (
                <button
                  key={it.id}
                  className={getTextureThumbClass(packId, bg.studioTextureSrc === it.src)}
                  onClick={() => {
                    void preloadImage(it.src);
                    updateBackground({ kind: 'studio-texture', studioTextureSrc: it.src }, true);
                  }}
                >
                  <img src={it.src} alt={it.label} loading="lazy" />
                  <span className="texture-thumb-label">{it.label}</span>
                </button>
              ))}
          </div>
        </div>
      )}

      {bg.kind === 'texture' && (
        <div className="control-group">
          <div className="control-label-row">
            <span>Tactile Surface</span>
          </div>
          <div className="chip-grid">
            {(
              [
                ['paper', 'Warm Paper'],
                ['linen', 'Linen Weave'],
                ['cork', 'Corkboard'],
                ['grid-notebook', 'Grid Note'],
                ['film-mat', 'Film Mat'],
                ['dark-grain', 'Darkroom Grain'],
              ] as Array<[BackgroundTexture, string]>
            ).map(([tex, label]) => (
              <button
                key={tex}
                className={`chip ${bg.texture === tex ? 'active' : ''}`}
                onClick={() =>
                  updateBackground(
                    {
                      texture: tex,
                      color:
                        tex === 'dark-grain' || tex === 'film-mat'
                          ? '#171619'
                          : bg.color === '#171619'
                          ? '#F1EAE0'
                          : bg.color,
                    },
                    true
                  )
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {(bg.kind === 'solid' || bg.kind === 'gradient' || bg.kind === 'texture') && (
        <div className="control-group">
          <div className="control-label-row">
            <span>Base Color</span>
          </div>
          <div className="swatch-row">
            {ANALOG_SWATCHES.map((s) => (
              <button
                key={s.hex}
                className={`swatch ${bg.color.toLowerCase() === s.hex.toLowerCase() ? 'active' : ''}`}
                style={{ background: s.hex }}
                onClick={() => updateBackground({ color: s.hex }, true)}
              />
            ))}
            <input
              type="color"
              value={bg.color}
              onChange={(e) => updateBackground({ color: e.target.value }, false)}
              style={{ width: 26, height: 26, border: 'none', background: 'transparent' }}
            />
          </div>
        </div>
      )}

      {bg.kind === 'gradient' && (
        <div className="control-group">
          <div className="control-label-row">
            <span>Second Color &amp; Angle</span>
            <span className="control-value">{bg.gradientAngle}°</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              type="color"
              value={bg.color2}
              onChange={(e) => updateBackground({ color2: e.target.value }, false)}
              style={{ width: 32, height: 28, border: 'none', background: 'transparent' }}
            />
            <input
              type="range"
              className="analog-slider"
              min={0}
              max={360}
              value={bg.gradientAngle}
              onChange={(e) => updateBackground({ gradientAngle: Number(e.target.value) }, false)}
            />
          </div>
        </div>
      )}

      {bg.kind === 'photo' && (
        <div className="fx-card">
          <button
            className="btn btn-primary"
            style={{ width: '100%', marginBottom: 10 }}
            onClick={() => void pickBackdropPhoto()}
          >
            <ImagePlus size={14} /> Choose Panoramic Backdrop Photo
          </button>
          <div className="control-label-row">
            <span>Blur Softness</span>
            <span className="control-value">{bg.photoBlur}px</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={0}
            max={60}
            value={bg.photoBlur}
            onChange={(e) => updateBackground({ photoBlur: Number(e.target.value) }, false)}
          />
          <div className="control-label-row" style={{ marginTop: 8 }}>
            <span>Tint Veil</span>
            <span className="control-value">{Math.round(bg.photoOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            className="analog-slider"
            min={0}
            max={0.85}
            step={0.02}
            value={bg.photoOpacity}
            onChange={(e) => updateBackground({ photoOpacity: Number(e.target.value) }, false)}
          />
        </div>
      )}
    </div>
  );
};

export const LayersInspector: React.FC = () => {
  const {
    project,
    selectedLayerId,
    selectLayer,
    updateLayer,
    reorderLayer,
    duplicateLayer,
    deleteLayer,
  } = useStudioStore();

  if (!project) return null;

  const sorted = [...project.layers].sort((a, b) => b.zIndex - a.zIndex);

  if (sorted.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 20, color: 'var(--ink-secondary)', fontSize: 12 }}>
        No layers yet. Open the Add tab to drop in photos, text, or stickers.
      </div>
    );
  }

  return (
    <div>
      {sorted.map((layer) => {
        const isSel = layer.id === selectedLayerId;
        return (
          <div
            key={layer.id}
            className={`fx-card ${isSel ? 'selected' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => selectLayer(layer.id)}
          >
            <div className="fx-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span className="film-badge" style={{ fontSize: 9 }}>
                  {layer.type}
                </span>
                <span
                  style={{
                    fontWeight: 600,
                    fontSize: 12.5,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {layer.name}
                </span>
              </div>
              <div
                style={{ display: 'flex', alignItems: 'center', gap: 2 }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 25, height: 25 }}
                  title="Bring Forward"
                  onClick={() => reorderLayer(layer.id, 'up')}
                >
                  <ArrowUp size={12} />
                </button>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 25, height: 25 }}
                  title="Send Backward"
                  onClick={() => reorderLayer(layer.id, 'down')}
                >
                  <ArrowDown size={12} />
                </button>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 25, height: 25 }}
                  title="Toggle Visibility"
                  onClick={() => updateLayer(layer.id, { visible: !layer.visible }, true)}
                >
                  {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                </button>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 25, height: 25 }}
                  title="Lock / Unlock"
                  onClick={() => updateLayer(layer.id, { locked: !layer.locked }, true)}
                >
                  {layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
                </button>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 25, height: 25 }}
                  title="Duplicate"
                  onClick={() => duplicateLayer(layer.id)}
                >
                  <Copy size={12} />
                </button>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 25, height: 25, color: 'var(--accent-shutter)' }}
                  title="Delete"
                  onClick={() => deleteLayer(layer.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
