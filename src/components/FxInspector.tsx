import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Crosshair,
  Eraser,
  Eye,
  EyeOff,
  Film,
  Flame,
  FlipHorizontal2,
  FlipVertical2,
  Layers,
  Paintbrush,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { FX_CATALOG, FX_CATEGORIES } from '../data/presets';
import {
  getTextureThumbClass,
  STUDIO_TEXTURE_PACKS,
  TEXTURE_PACK_CATEGORIES,
  type TexturePackCategory,
} from '../data/texturePacks';
import type { FxBlendMode, FxCategory, FxLayer, PhotoLayer } from '../types/studio';

const BLEND_MODES: FxBlendMode[] = [
  'screen',
  'lighter',
  'overlay',
  'soft-light',
  'multiply',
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
    favoriteFxTypes,
    fxRecipes,
    selectFx,
    addFx,
    addTextureFx,
    addTextureAsLayer,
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
    toggleFavoriteFx,
    setInteractionMode,
    setMaskBrushSize,
    setMaskBrushSoftness,
    setMobileSheetState,
    setShowSequenceModal,
  } = useStudioStore();

  const [categoryTab, setCategoryTab] = useState<FxCategory | 'textures' | 'favs' | 'recipes'>('textures');
  const [texCat, setTexCat] = useState<TexturePackCategory>('fire-smoke');
  const [selectedPackId, setSelectedPackId] = useState<string>('fire-flame');
  const [texInsertMode, setTexInsertMode] = useState<'overlay' | 'layer'>('overlay');
  const [searchQuery, setSearchQuery] = useState('');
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

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return FX_CATALOG.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.shortDesc.toLowerCase().includes(q) ||
          item.keywords.includes(q)
      );
    }
    if (categoryTab === 'favs') {
      return FX_CATALOG.filter((item) => favoriteFxTypes.includes(item.type));
    }
    return FX_CATALOG.filter((item) => item.category === categoryTab);
  }, [searchQuery, categoryTab, favoriteFxTypes]);

  const matchedTextureItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const out: Array<{ packId: string; packLabel: string; isSequence: boolean; defaultBlend: FxBlendMode; item: (typeof STUDIO_TEXTURE_PACKS)[number]['items'][number] }> = [];
    for (const pack of STUDIO_TEXTURE_PACKS) {
      const packMatch =
        pack.label.toLowerCase().includes(q) ||
        pack.id.toLowerCase().includes(q) ||
        pack.category.toLowerCase().includes(q);
      for (const item of pack.items) {
        if (packMatch || item.label.toLowerCase().includes(q)) {
          out.push({
            packId: pack.id,
            packLabel: pack.label,
            isSequence: pack.isSequence,
            defaultBlend: pack.defaultBlend,
            item,
          });
          if (packMatch && pack.isSequence) break; // show 1 entry for sequence matches
        }
      }
    }
    return out.slice(0, 18);
  }, [searchQuery]);

  const startCanvasTool = (mode: 'fx-origin' | 'fx-tap-point' | 'fx-mask-erase' | 'fx-mask-paint') => {
    const next = interactionMode === mode ? 'select' : mode;
    setInteractionMode(next);
    if (next !== 'select' && window.innerWidth < 960) {
      setMobileSheetState('collapsed');
    }
  };

  return (
    <div>
      {/* Per-Photo vs Canvas-Wide Spill Scope */}
      <div style={{ display: 'flex', gap: 5, marginBottom: 6 }}>
        <button
          className={`btn ${effectiveTarget === 'layer' ? 'active' : ''}`}
          style={{ flex: 1, fontSize: 11.5, padding: '5px 8px' }}
          disabled={!selectedPhoto}
          onClick={() => selectFx('layer', selectedPhoto?.fx[0]?.id ?? null)}
        >
          Photo VFX {selectedPhoto ? `(${selectedPhoto.fx.length})` : ''}
        </button>
        <button
          className={`btn ${effectiveTarget === 'global' ? 'active' : ''}`}
          style={{ flex: 1, fontSize: 11.5, padding: '5px 8px' }}
          onClick={() => selectFx('global', project.globalFx[0]?.id ?? null)}
        >
          Canvas Spill ({project.globalFx.length})
        </button>
      </div>

      {/* Quick VFX & Texture Search Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 9px',
          borderRadius: 9,
          background: 'var(--bg-paper)',
          border: '1px solid var(--border-subtle)',
          marginBottom: 6,
        }}
      >
        <Search size={13} color="var(--ink-muted)" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search textures & 45+ VFX (glass, fire, vhs, japanese…)"
          style={{
            flex: 1,
            border: 'none',
            background: 'transparent',
            outline: 'none',
            fontSize: 11.5,
          }}
        />
        {searchQuery && (
          <button
            className="btn btn-ghost btn-icon"
            style={{ width: 20, height: 20 }}
            onClick={() => setSearchQuery('')}
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* Category Pills */}
      {!searchQuery && (
        <div
          style={{
            display: 'flex',
            gap: 5,
            overflowX: 'auto',
            paddingBottom: 3,
            marginBottom: 6,
            scrollbarWidth: 'none',
          }}
        >
          <button
            className={`chip ${categoryTab === 'textures' ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', padding: '4px 9px', fontSize: 11.5 }}
            onClick={() => setCategoryTab('textures')}
          >
            🖼️ Textures (17)
          </button>
          <button
            className={`chip ${categoryTab === 'favs' ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', padding: '4px 9px', fontSize: 11.5 }}
            onClick={() => setCategoryTab('favs')}
          >
            ★ Favs
          </button>
          {FX_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              className={`chip ${categoryTab === cat.id ? 'active' : ''}`}
              style={{ whiteSpace: 'nowrap', padding: '4px 9px', fontSize: 11.5 }}
              onClick={() => setCategoryTab(cat.id)}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
          <button
            className={`chip ${categoryTab === 'recipes' ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', padding: '4px 9px', fontSize: 11.5 }}
            onClick={() => setCategoryTab('recipes')}
          >
            🪄 Recipes
          </button>
        </div>
      )}

      {/* Motion Sequence Composer shortcut inside Motion category */}
      {!searchQuery && categoryTab === 'motion' && (
        <button
          className="btn btn-primary"
          style={{ width: '100%', marginBottom: 8, fontSize: 12 }}
          onClick={() => setShowSequenceModal(true)}
        >
          <Film size={14} /> Open Burst Sequence &amp; Stop-Motion Composer
        </button>
      )}

      {/* Real Bundled Studio Texture Packs Browser */}
      {!searchQuery && categoryTab === 'textures' ? (() => {
        const packsInCat = STUDIO_TEXTURE_PACKS.filter((p) => p.category === texCat);
        const currentPack = packsInCat.find((p) => p.id === selectedPackId) ?? packsInCat[0];
        return (
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 4, scrollbarWidth: 'none' }}>
              {TEXTURE_PACK_CATEGORIES.map((tc) => (
                <button
                  key={tc.id}
                  className={`chip ${texCat === tc.id ? 'active' : ''}`}
                  style={{ whiteSpace: 'nowrap', fontSize: 10.5, padding: '3px 8px' }}
                  onClick={() => {
                    setTexCat(tc.id);
                    const first = STUDIO_TEXTURE_PACKS.find((p) => p.category === tc.id);
                    if (first) setSelectedPackId(first.id);
                  }}
                >
                  {tc.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 5, scrollbarWidth: 'none' }}>
              {packsInCat.map((p) => (
                <button
                  key={p.id}
                  className={`chip ${currentPack?.id === p.id ? 'active' : ''}`}
                  style={{ whiteSpace: 'nowrap', fontSize: 10.5, padding: '3px 8px' }}
                  onClick={() => setSelectedPackId(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {currentPack && (
              <>
                <div style={{ display: 'flex', gap: 5, marginBottom: 6 }}>
                  {currentPack.isSequence ? (
                    <button
                      className="btn btn-primary"
                      style={{ flex: 1, fontSize: 11.5, padding: '5px 9px' }}
                      onClick={() => addTextureFx(effectiveTarget, currentPack.id)}
                    >
                      <Play size={12} /> Add Real Animated Loop ({currentPack.items.length} frames)
                    </button>
                  ) : (
                    <>
                      <button
                        className={`chip ${texInsertMode === 'overlay' ? 'active' : ''}`}
                        style={{ flex: 1, fontSize: 10.5, padding: '4px 6px', whiteSpace: 'nowrap' }}
                        onClick={() => setTexInsertMode('overlay')}
                      >
                        Overlay FX
                      </button>
                      <button
                        className={`chip ${texInsertMode === 'layer' ? 'active' : ''}`}
                        style={{ flex: 1, fontSize: 10.5, padding: '4px 6px', whiteSpace: 'nowrap' }}
                        onClick={() => setTexInsertMode('layer')}
                      >
                        Sticker Layer
                      </button>
                    </>
                  )}
                </div>

                <div className="texture-thumb-grid">
                  {currentPack.items.map((item) => (
                    <button
                      key={item.id}
                      className={getTextureThumbClass(currentPack.id)}
                      onClick={() => {
                        if (texInsertMode === 'layer' && !currentPack.isSequence) {
                          addTextureAsLayer(
                            item.src,
                            `${currentPack.label.split(' ')[0]} · ${item.label}`,
                            currentPack.defaultBlend === 'color-dodge' || currentPack.defaultBlend === 'lighter'
                              ? 'screen'
                              : currentPack.defaultBlend
                          );
                        } else {
                          addTextureFx(effectiveTarget, currentPack.id, item.id);
                        }
                      }}
                    >
                      <img src={item.src} alt={item.label} loading="lazy" />
                      <span className="texture-thumb-label">{item.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        );
      })() : !searchQuery && categoryTab === 'recipes' ? (
        <div className="fx-card" style={{ marginBottom: 12 }}>
          <div className="control-label-row">
            <span>One-Tap VFX Recipes</span>
          </div>
          <div className="chip-grid" style={{ marginBottom: 10 }}>
            {fxRecipes.map((rec) => (
              <div key={rec.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                <button className="chip" onClick={() => applyFxRecipe(effectiveTarget, rec.fx)}>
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
                placeholder="Save current stack as recipe…"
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
                  void saveCurrentFxAsRecipe(recipeName || 'My VFX Recipe', effectiveTarget);
                  setRecipeName('');
                }}
              >
                <BookmarkPlus size={14} /> Save
              </button>
            </div>
          )}
        </div>
      ) : (
        <div style={{ marginBottom: 12 }}>
          {searchQuery && matchedTextureItems.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div className="control-label-row">
                <span>Real Studio Textures ({matchedTextureItems.length})</span>
              </div>
              <div className="texture-thumb-grid">
                {matchedTextureItems.map((m) => (
                  <button
                    key={`${m.packId}_${m.item.id}`}
                    className={getTextureThumbClass(m.packId)}
                    onClick={() =>
                      addTextureFx(effectiveTarget, m.packId, m.isSequence ? undefined : m.item.id)
                    }
                  >
                    <img src={m.item.src} alt={m.item.label} loading="lazy" />
                    <span className="texture-thumb-label">
                      {m.isSequence ? `▶ ${m.packLabel.split(' ')[0]}` : m.item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="chip-grid">
            {filteredCatalog.map((item) => {
              const isFav = favoriteFxTypes.includes(item.type);
              return (
                <div key={item.type} style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <button
                    className="chip"
                    title={item.shortDesc}
                    style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
                    onClick={() => addFx(effectiveTarget, item.type)}
                  >
                    + {item.label}
                  </button>
                  <button
                    className="chip"
                    title={isFav ? 'Remove favorite' : 'Favorite VFX'}
                    onClick={() => toggleFavoriteFx(item.type)}
                    style={{
                      borderTopLeftRadius: 0,
                      borderBottomLeftRadius: 0,
                      borderLeft: 'none',
                      padding: '6px 6px',
                      color: isFav ? 'var(--accent-amber)' : 'var(--ink-muted)',
                    }}
                  >
                    <Star size={11} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })}
            {filteredCatalog.length === 0 && matchedTextureItems.length === 0 && (
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', padding: '6px 2px' }}>
                No matching VFX found. Try searching &quot;fire&quot;, &quot;glass&quot;, &quot;vhs&quot;, &quot;japanese&quot;, or &quot;thermal&quot;.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Batch Apply-to-All Photos */}
      {effectiveTarget === 'layer' &&
        selectedPhoto &&
        selectedPhoto.fx.length > 0 &&
        project.layers.filter((l) => l.type === 'photo').length > 1 && (
          <button
            className="btn"
            style={{ width: '100%', marginBottom: 12, fontSize: 12 }}
            onClick={() => applyLayerFxToAllPhotos(selectedPhoto.id)}
          >
            <Layers size={14} /> Apply Photo VFX Stack to All Photos
          </button>
        )}

      {/* Active Stack */}
      {fxStack.length === 0 ? (
        <div
          style={{
            padding: '16px 12px',
            textAlign: 'center',
            borderRadius: 10,
            border: '1px dashed var(--border-strong)',
            color: 'var(--ink-secondary)',
            fontSize: 12,
          }}
        >
          <Flame size={19} style={{ opacity: 0.55, marginBottom: 4 }} />
          <div>Tap any effect above to stack customizable VFX.</div>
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

      {/* Selected FX Parameters */}
      {activeFx && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{activeFx.name}</span>
            <button
              className="btn"
              style={{ padding: '4px 9px', fontSize: 11 }}
              onClick={() => shuffleFxSeed(effectiveTarget, activeFx.id)}
            >
              <Shuffle size={12} /> Shuffle
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {activeMeta?.supportsOrigin && (
              <button
                className={`btn ${interactionMode === 'fx-origin' ? 'active' : ''}`}
                style={{ fontSize: 11.5, padding: '6px 9px' }}
                onClick={() => startCanvasTool('fx-origin')}
              >
                <Crosshair size={13} /> Aim Origin
              </button>
            )}
            {activeMeta?.supportsTapPoints && (
              <>
                <button
                  className={`btn ${interactionMode === 'fx-tap-point' ? 'active' : ''}`}
                  style={{ fontSize: 11.5, padding: '6px 9px' }}
                  onClick={() => startCanvasTool('fx-tap-point')}
                >
                  <Sparkles size={13} /> Tap Stamp ({activeFx.manualPoints?.length ?? 0})
                </button>
                {(activeFx.manualPoints?.length ?? 0) > 0 && (
                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: 11, padding: '4px 8px' }}
                    onClick={() => clearFxManualPoints(effectiveTarget, activeFx.id)}
                  >
                    Clear
                  </button>
                )}
              </>
            )}
            <button
              className={`btn ${interactionMode === 'fx-mask-erase' ? 'active' : ''}`}
              style={{ fontSize: 11.5, padding: '6px 9px' }}
              onClick={() => startCanvasTool('fx-mask-erase')}
            >
              <Eraser size={13} /> Erase Brush
            </button>
            <button
              className={`btn ${interactionMode === 'fx-mask-paint' ? 'active' : ''}`}
              style={{ fontSize: 11.5, padding: '6px 9px' }}
              onClick={() => startCanvasTool('fx-mask-paint')}
            >
              <Paintbrush size={13} /> Paint Back
            </button>
            {activeFx.type === 'texture-overlay' && (
              <>
                <button
                  className={`btn ${activeFx.flipX ? 'active' : ''}`}
                  style={{ fontSize: 11.5, padding: '6px 9px' }}
                  onClick={() => updateFx(effectiveTarget, activeFx.id, { flipX: !activeFx.flipX }, true)}
                >
                  <FlipHorizontal2 size={13} /> Flip H
                </button>
                <button
                  className={`btn ${activeFx.flipY ? 'active' : ''}`}
                  style={{ fontSize: 11.5, padding: '6px 9px' }}
                  onClick={() => updateFx(effectiveTarget, activeFx.id, { flipY: !activeFx.flipY }, true)}
                >
                  <FlipVertical2 size={13} /> Flip V
                </button>
              </>
            )}
          </div>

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
                <span>Edge Feather</span>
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
                      updateFx(effectiveTarget, activeFx.id, { maskInverted: !activeFx.maskInverted }, true)
                    }
                  >
                    Invert Mask
                  </button>
                  <button className="chip" onClick={() => clearFxMask(effectiveTarget, activeFx.id)}>
                    <RotateCcw size={11} style={{ marginRight: 3 }} /> Clear Mask
                  </button>
                </div>
              )}
            </div>
          )}

          {activeMeta?.variants && activeMeta.variants.length > 0 && (
            <div className="control-group">
              <div className="control-label-row">
                <span>Variant</span>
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
                    <span className="control-value">{Math.round((activeFx.tone?.[key] ?? 0) * 100)}</span>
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

          {activeFx.type !== 'film-grade' && (
            <>
              <div className="control-group">
                <div className="control-label-row">
                  <span>Density / Detail</span>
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
                    updateFx(effectiveTarget, activeFx.id, { density: Number(e.target.value) }, false)
                  }
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span>Scale / Spread</span>
                  <span className="control-value">{Math.round(activeFx.size * 100)}%</span>
                </div>
                <input
                  type="range"
                  className="analog-slider"
                  min={0.08}
                  max={1}
                  step={0.02}
                  value={activeFx.size}
                  onChange={(e) =>
                    updateFx(effectiveTarget, activeFx.id, { size: Number(e.target.value) }, false)
                  }
                />
              </div>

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
                    updateFx(effectiveTarget, activeFx.id, { angle: Number(e.target.value) }, false)
                  }
                />
              </div>

              {['starburst', 'halation', 'pixel-sort', 'neon-glow'].includes(activeFx.type) && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Threshold</span>
                    <span className="control-value">{Math.round(activeFx.threshold * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="analog-slider"
                    min={0.15}
                    max={0.95}
                    step={0.02}
                    value={activeFx.threshold}
                    onChange={(e) =>
                      updateFx(effectiveTarget, activeFx.id, { threshold: Number(e.target.value) }, false)
                    }
                  />
                </div>
              )}

              <div className="control-group">
                <div className="control-label-row">
                  <span>FX Colors</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                      Primary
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
                      Secondary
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

              {activeMeta?.animated && (
                <div className="control-group">
                  <div className="control-label-row">
                    <span>Animation Speed</span>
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
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
