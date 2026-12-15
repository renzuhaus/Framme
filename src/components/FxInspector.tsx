import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Crosshair,
  Eraser,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Paintbrush,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { FX_CATALOG } from '../data/presets';
import type { FxBlendMode, FxCategory, FxLayer, PhotoLayer } from '../types/studio';

const BLEND_MODES: FxBlendMode[] = [
  'screen',
  'lighter',
  'overlay',
  'soft-light',
  'color-dodge',
  'source-over',
];

export const FxInspector: React.FC = () => {
  const {
    project,
    selectedLayerId,
    selectedFxTarget,
    selectedFxId,
    interactionMode,
    maskBrushSize,
    maskBrushSoftness,
    fxRecipes,
    selectFx,
    addFx,
    updateFx,
    removeFx,
    reorderFx,
    shuffleFxSeed,
    clearFxManualPoints,
    clearFxMask,
    applyFxRecipe,
    applyLayerFxToAllPhotos,
    saveCurrentFxAsRecipe,
    deleteFxRecipe,
    setInteractionMode,
    setMaskBrushSize,
    setMaskBrushSoftness,
  } = useStudioStore();

  const [categoryTab, setCategoryTab] = useState<FxCategory | 'recipes'>('magical');
  const [recipeName, setRecipeName] = useState('');

  if (!project) return null;

  const selectedPhoto = project.layers.find(
    (l): l is PhotoLayer => l.id === selectedLayerId && l.type === 'photo'
  );

  const effectiveTarget: 'layer' | 'global' =
    selectedFxTarget === 'layer' && selectedPhoto ? 'layer' : 'global';

  const fxStack: FxLayer[] =
    effectiveTarget === 'layer' && selectedPhoto ? selectedPhoto.fx : project.globalFx;

  const activeFx = fxStack.find((f) => f.id === selectedFxId) ?? fxStack[0] ?? null;
  const activeMeta = activeFx ? FX_CATALOG.find((c) => c.type === activeFx.type) : null;

  return (
    <div>
      {/* Per-Photo vs Canvas-Wide Scope Toggle */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        <button
          className={`btn ${effectiveTarget === 'layer' ? 'active' : ''}`}
          style={{ flex: 1, fontSize: 12 }}
          disabled={!selectedPhoto}
          onClick={() => selectFx('layer', selectedPhoto?.fx[0]?.id ?? null)}
        >
          Photo FX {selectedPhoto ? `(${selectedPhoto.fx.length})` : ''}
        </button>
        <button
          className={`btn ${effectiveTarget === 'global' ? 'active' : ''}`}
          style={{ flex: 1, fontSize: 12 }}
          onClick={() => selectFx('global', project.globalFx[0]?.id ?? null)}
        >
          Canvas Spill FX ({project.globalFx.length})
        </button>
      </div>

      {/* Add FX Category Pills */}
      <div className="chip-grid" style={{ marginBottom: 8 }}>
        <button
          className={`chip ${categoryTab === 'magical' ? 'active' : ''}`}
          onClick={() => setCategoryTab('magical')}
        >
          ✨ Magical
        </button>
        <button
          className={`chip ${categoryTab === 'elemental' ? 'active' : ''}`}
          onClick={() => setCategoryTab('elemental')}
        >
          🔥 Fire &amp; Ash
        </button>
        <button
          className={`chip ${categoryTab === 'analog' ? 'active' : ''}`}
          onClick={() => setCategoryTab('analog')}
        >
          🎞️ Film &amp; Leaks
        </button>
        <button
          className={`chip ${categoryTab === 'recipes' ? 'active' : ''}`}
          onClick={() => setCategoryTab('recipes')}
        >
          ★ Recipes
        </button>
      </div>

      {/* FX Add Grid or Recipes Drawer */}
      {categoryTab === 'recipes' ? (
        <div className="fx-card" style={{ marginBottom: 12 }}>
          <div className="control-label-row">
            <span>One-Tap Magical &amp; Film Recipes</span>
          </div>
          <div className="chip-grid" style={{ marginBottom: 10 }}>
            {fxRecipes.map((rec) => (
              <div key={rec.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                <button
                  className="chip"
                  onClick={() => applyFxRecipe(effectiveTarget, rec.fx)}
                >
                  <Wand2 size={11} style={{ marginRight: 4 }} />
                  {rec.name}
                </button>
                {!rec.id.startsWith('recipe_') && (
                  <button
                    className="btn btn-ghost btn-icon"
                    style={{ width: 22, height: 22 }}
                    onClick={() => void deleteFxRecipe(rec.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {fxStack.length > 0 && (
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                placeholder="Save current FX stack as recipe…"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  borderRadius: 8,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-surface)',
                  fontSize: 12,
                }}
              />
              <button
                className="btn"
                onClick={() => {
                  void saveCurrentFxAsRecipe(recipeName || 'My Magic Recipe', effectiveTarget);
                  setRecipeName('');
                }}
              >
                <BookmarkPlus size={14} /> Save
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="chip-grid" style={{ marginBottom: 12 }}>
          {FX_CATALOG.filter((item) => item.category === categoryTab).map((item) => (
            <button
              key={item.type}
              className="chip"
              title={item.shortDesc}
              onClick={() => addFx(effectiveTarget, item.type)}
            >
              + {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Batch Apply-to-All Photos in Carousel/Collage */}
      {effectiveTarget === 'layer' &&
        selectedPhoto &&
        selectedPhoto.fx.length > 0 &&
        project.layers.filter((l) => l.type === 'photo').length > 1 && (
          <button
            className="btn"
            style={{ width: '100%', marginBottom: 12, fontSize: 12 }}
            onClick={() => applyLayerFxToAllPhotos(selectedPhoto.id)}
          >
            <Layers size={14} /> Apply Photo FX Stack to All Photos
          </button>
        )}

      {/* Active FX Stack List */}
      {fxStack.length === 0 ? (
        <div
          style={{
            padding: '18px 12px',
            textAlign: 'center',
            borderRadius: 10,
            border: '1px dashed var(--border-strong)',
            color: 'var(--ink-secondary)',
            fontSize: 12,
          }}
        >
          <Flame size={20} style={{ opacity: 0.55, marginBottom: 4 }} />
          <div>
            Tap an effect above to add {effectiveTarget === 'global' ? 'canvas-wide FX that spills over Instax frames' : 'customizable FX to this photo'}.
          </div>
        </div>
      ) : (
        <>
          <div className="control-label-row">
            <span>Active Stack ({fxStack.length})</span>
            <span className="control-value">TAP TO TWEAK</span>
          </div>
          {fxStack.map((fx, idx) => {
            const isSel = activeFx?.id === fx.id;
            return (
              <div
                key={fx.id}
                className={`fx-card ${isSel ? 'selected' : ''}`}
                onClick={() => selectFx(effectiveTarget, fx.id)}
                style={{ cursor: 'pointer' }}
              >
                <div className="fx-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 26, height: 26 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateFx(effectiveTarget, fx.id, { enabled: !fx.enabled }, true);
                      }}
                    >
                      {fx.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <span style={{ fontWeight: 700, fontSize: 12.5 }}>{fx.name}</span>
                    {fx.maskDataUrl && <span className="film-badge">MASKED</span>}
                  </div>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 2 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 24, height: 24 }}
                      disabled={idx === 0}
                      onClick={() => reorderFx(effectiveTarget, fx.id, 'up')}
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 24, height: 24 }}
                      disabled={idx === fxStack.length - 1}
                      onClick={() => reorderFx(effectiveTarget, fx.id, 'down')}
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 24, height: 24, color: 'var(--accent-shutter)' }}
                      onClick={() => removeFx(effectiveTarget, fx.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* Detailed Controls for Currently Selected FX */}
      {activeFx && (
        <div
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{activeFx.name} Controls</span>
            <button
              className="btn"
              style={{ padding: '4px 9px', fontSize: 11 }}
              onClick={() => shuffleFxSeed(effectiveTarget, activeFx.id)}
            >
              <Shuffle size={12} /> Shuffle Seed
            </button>
          </div>

          {/* Interactive Direct Canvas Tools: Aim Origin, Tap Sparkles, Mask Brush */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {activeMeta?.supportsOrigin && (
              <button
                className={`btn ${interactionMode === 'fx-origin' ? 'active' : ''}`}
                style={{ fontSize: 11.5, padding: '6px 9px' }}
                onClick={() =>
                  setInteractionMode(interactionMode === 'fx-origin' ? 'select' : 'fx-origin')
                }
              >
                <Crosshair size={13} /> Aim Origin
              </button>
            )}
            {activeMeta?.supportsTapPoints && (
              <>
                <button
                  className={`btn ${interactionMode === 'fx-tap-point' ? 'active' : ''}`}
                  style={{ fontSize: 11.5, padding: '6px 9px' }}
                  onClick={() =>
                    setInteractionMode(
                      interactionMode === 'fx-tap-point' ? 'select' : 'fx-tap-point'
                    )
                  }
                >
                  <Sparkles size={13} /> Tap to Stamp ({activeFx.manualPoints?.length ?? 0})
                </button>
                {(activeFx.manualPoints?.length ?? 0) > 0 && (
                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: 11, padding: '4px 8px' }}
                    onClick={() => clearFxManualPoints(effectiveTarget, activeFx.id)}
                  >
                    Clear Stamps
                  </button>
                )}
              </>
            )}

            {/* Soft Mask / Erase Brush */}
            <button
              className={`btn ${interactionMode === 'fx-mask-erase' ? 'active' : ''}`}
              style={{ fontSize: 11.5, padding: '6px 9px' }}
              onClick={() =>
                setInteractionMode(
                  interactionMode === 'fx-mask-erase' ? 'select' : 'fx-mask-erase'
                )
              }
            >
              <Eraser size={13} /> Erase Brush
            </button>
            <button
              className={`btn ${interactionMode === 'fx-mask-paint' ? 'active' : ''}`}
              style={{ fontSize: 11.5, padding: '6px 9px' }}
              onClick={() =>
                setInteractionMode(
                  interactionMode === 'fx-mask-paint' ? 'select' : 'fx-mask-paint'
                )
              }
            >
              <Paintbrush size={13} /> Paint Back
            </button>
          </div>

          {/* Mask Brush Settings when masking or when a mask exists */}
          {(interactionMode === 'fx-mask-erase' ||
            interactionMode === 'fx-mask-paint' ||
            activeFx.maskDataUrl) && (
            <div className="fx-card" style={{ marginBottom: 12 }}>
              <div className="control-label-row">
                <span>Brush Size</span>
                <span className="control-value">{maskBrushSize}px</span>
              </div>
              <input
                type="range"
                className="analog-slider"
                min={16}
                max={140}
                value={maskBrushSize}
                onChange={(e) => setMaskBrushSize(Number(e.target.value))}
              />
              <div className="control-label-row" style={{ marginTop: 6 }}>
                <span>Edge Feathering</span>
                <span className="control-value">{Math.round(maskBrushSoftness * 100)}%</span>
              </div>
              <input
                type="range"
                className="analog-slider"
                min={0.1}
                max={0.95}
                step={0.05}
                value={maskBrushSoftness}
                onChange={(e) => setMaskBrushSoftness(Number(e.target.value))}
              />
              {activeFx.maskDataUrl && (
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <button
                    className={`chip ${activeFx.maskInverted ? 'active' : ''}`}
                    onClick={() =>
                      updateFx(
                        effectiveTarget,
                        activeFx.id,
                        { maskInverted: !activeFx.maskInverted },
                        true
                      )
                    }
                  >
                    Invert Mask
                  </button>
                  <button
                    className="chip"
                    onClick={() => clearFxMask(effectiveTarget, activeFx.id)}
                  >
                    <RotateCcw size={11} style={{ marginRight: 3 }} /> Clear Mask
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Variants */}
          {activeMeta?.variants && activeMeta.variants.length > 0 && (
            <div className="control-group">
              <div className="control-label-row">
                <span>Style Variant</span>
              </div>
              <div className="chip-grid">
                {activeMeta.variants.map((v) => (
                  <button
                    key={v.id}
                    className={`chip ${activeFx.variant === v.id ? 'active' : ''}`}
                    onClick={() => updateFx(effectiveTarget, activeFx.id, { variant: v.id }, true)}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Intensity */}
          <div className="control-group">
            <div className="control-label-row">
              <span>Intensity</span>
              <span className="control-value">{Math.round(activeFx.intensity * 100)}%</span>
            </div>
            <input
              type="range"
              className="analog-slider"
              min={0}
              max={1}
              step={0.02}
              value={activeFx.intensity}
              onChange={(e) =>
                updateFx(effectiveTarget, activeFx.id, { intensity: Number(e.target.value) }, false)
              }
            />
          </div>

          {/* Film Grade Tone Sliders */}
          {activeFx.type === 'film-grade' && activeFx.tone && (
            <div className="fx-card" style={{ marginBottom: 12 }}>
              {(
                [
                  ['exposure', 'Exposure', -1, 1],
                  ['contrast', 'Contrast', -1, 1],
                  ['warmth', 'Warmth', -1, 1],
                  ['tint', 'Tint', -1, 1],
                  ['saturation', 'Saturation', -1, 1],
                  ['fade', 'Matte Fade', 0, 0.55],
                ] as const
              ).map(([key, label, min, max]) => (
                <div key={key} style={{ marginBottom: 8 }}>
                  <div className="control-label-row">
                    <span>{label}</span>
                    <span className="control-value">
                      {Math.round((activeFx.tone?.[key] ?? 0) * 100)}
                    </span>
                  </div>
                  <input
                    type="range"
                    className="analog-slider"
                    min={min}
                    max={max}
                    step={0.02}
                    value={activeFx.tone?.[key] ?? 0}
                    onChange={(e) =>
                      updateFx(
                        effectiveTarget,
                        activeFx.id,
                        { tone: { ...activeFx.tone!, [key]: Number(e.target.value) } },
                        false
                      )
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {/* Density / Size / Angle / Glow / Threshold / Speed */}
          {activeFx.type !== 'film-grade' && (
            <>
              {!['vignette', 'film-grain', 'ethereal-glow', 'light-leak', 'prism-flare'].includes(
                activeFx.type
              ) && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Density / Count</span>
                    <span className="control-value">{Math.round(activeFx.density * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="analog-slider"
                    min={0.05}
                    max={1}
                    step={0.02}
                    value={activeFx.density}
                    onChange={(e) =>
                      updateFx(
                        effectiveTarget,
                        activeFx.id,
                        { density: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>
              )}

              <div className="control-group">
                <div className="control-label-row">
                  <span>Scale / Spread</span>
                  <span className="control-value">{Math.round(activeFx.size * 100)}%</span>
                </div>
                <input
                  type="range"
                  className="analog-slider"
                  min={0.1}
                  max={1}
                  step={0.02}
                  value={activeFx.size}
                  onChange={(e) =>
                    updateFx(effectiveTarget, activeFx.id, { size: Number(e.target.value) }, false)
                  }
                />
              </div>

              {['starburst', 'fairy-dust', 'embers-ash', 'atmosphere', 'light-leak', 'prism-flare'].includes(
                activeFx.type
              ) && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Direction / Angle</span>
                    <span className="control-value">{Math.round(activeFx.angle)}°</span>
                  </div>
                  <input
                    type="range"
                    className="analog-slider"
                    min={0}
                    max={360}
                    value={activeFx.angle}
                    onChange={(e) =>
                      updateFx(
                        effectiveTarget,
                        activeFx.id,
                        { angle: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>
              )}

              {['starburst', 'halation'].includes(activeFx.type) && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Highlight Threshold</span>
                    <span className="control-value">{Math.round(activeFx.threshold * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="analog-slider"
                    min={0.35}
                    max={0.95}
                    step={0.02}
                    value={activeFx.threshold}
                    onChange={(e) =>
                      updateFx(
                        effectiveTarget,
                        activeFx.id,
                        { threshold: Number(e.target.value) },
                        false
                      )
                    }
                  />
                </div>
              )}

              {['starburst', 'fairy-dust', 'embers-ash', 'fire-wisps', 'bokeh', 'ethereal-glow', 'prism-flare'].includes(
                activeFx.type
              ) && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Glow / Bloom</span>
                    <span className="control-value">{Math.round(activeFx.glow * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="analog-slider"
                    min={0}
                    max={1}
                    step={0.02}
                    value={activeFx.glow}
                    onChange={(e) =>
                      updateFx(effectiveTarget, activeFx.id, { glow: Number(e.target.value) }, false)
                    }
                  />
                </div>
              )}

              {/* Primary & Secondary FX Colors */}
              {activeFx.type !== 'film-grain' && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>FX Colors</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                        Core
                        <input
                          type="color"
                          value={activeFx.color}
                          onChange={(e) =>
                            updateFx(effectiveTarget, activeFx.id, { color: e.target.value }, false)
                          }
                          style={{ width: 24, height: 22, border: 'none', background: 'transparent' }}
                        />
                      </label>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                        Glow
                        <input
                          type="color"
                          value={activeFx.color2}
                          onChange={(e) =>
                            updateFx(effectiveTarget, activeFx.id, { color2: e.target.value }, false)
                          }
                          style={{ width: 24, height: 22, border: 'none', background: 'transparent' }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Blend Mode & Animation Speed */}
              <div className="control-group">
                <div className="control-label-row">
                  <span>Blend Mode</span>
                </div>
                <div className="chip-grid">
                  {BLEND_MODES.map((bm) => (
                    <button
                      key={bm}
                      className={`chip ${activeFx.blendMode === bm ? 'active' : ''}`}
                      style={{ padding: '4px 8px', fontSize: 11 }}
                      onClick={() => updateFx(effectiveTarget, activeFx.id, { blendMode: bm }, true)}
                    >
                      {bm === 'lighter' ? 'Add' : bm === 'source-over' ? 'Normal' : bm}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span>Loop Motion Cycles</span>
                  <span className="control-value">{Math.max(1, Math.round(activeFx.speed))}x</span>
                </div>
                <input
                  type="range"
                  className="analog-slider"
                  min={1}
                  max={3}
                  step={1}
                  value={Math.max(1, Math.round(activeFx.speed))}
                  onChange={(e) =>
                    updateFx(effectiveTarget, activeFx.id, { speed: Number(e.target.value) }, false)
                  }
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
