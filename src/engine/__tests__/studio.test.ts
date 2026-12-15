import { describe, expect, it, beforeEach } from 'vitest';
import {
  computeCarouselSlices,
  computeFrameMetrics,
  easeInOutCubic,
  getCanvasDimensions,
  loopProgress,
  mulberry32,
  periodicCos,
  periodicSin,
  projectHasAnimatedContent,
} from '../math';
import {
  BUILTIN_SKIES,
  createFramePreset,
  createFxLayer,
  FX_CATALOG,
  isFrameActive,
  STARTER_FX_RECIPES,
  STARTER_TEMPLATES,
} from '../../data/presets';
import { STUDIO_TEXTURE_PACKS } from '../../data/texturePacks';
import { buildFilmGradeCssFilter } from '../fxEngine';
import { useStudioStore } from '../../store/useStudioStore';
import type { PhotoLayer } from '../../types/studio';

describe('Framme Math & Periodic Seamless Loop Continuity', () => {
  it('ensures periodic loopProgress wraps identically at t = 0 and t = 1', () => {
    for (const speed of [0.5, 1, 1.4, 2, 3]) {
      for (const phase of [0, 0.17, 0.5, 0.83]) {
        const at0 = loopProgress(0, speed, phase);
        const at1 = loopProgress(1, speed, phase);
        expect(Math.abs(at0 - at1)).toBeLessThan(1e-9);
      }
    }
  });

  it('ensures periodicSin and periodicCos match seamlessly at loop boundary', () => {
    for (const cycles of [1, 2, 3]) {
      expect(periodicSin(0, cycles, 0.25)).toBeCloseTo(periodicSin(1, cycles, 0.25), 8);
      expect(periodicCos(0, cycles, 0.4)).toBeCloseTo(periodicCos(1, cycles, 0.4), 8);
    }
  });

  it('mulberry32 produces deterministic repeatable sequences per seed', () => {
    const a = mulberry32(1337);
    const b = mulberry32(1337);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('easeInOutCubic satisfies boundary conditions', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 6);
    expect(easeInOutCubic(1)).toBe(1);
  });
});

describe('Parametric Frame Metrics, Frame ON/OFF Toggle & SCRL Slicing', () => {
  it('computes asymmetric tall chin when ON and zero padding when toggled OFF while preserving settings', () => {
    const frame = createFramePreset('instax-mini');
    expect(isFrameActive(frame)).toBe(true);
    const activeMetrics = computeFrameMetrics(600, 720, frame);
    expect(activeMetrics.padBottom).toBeGreaterThan(activeMetrics.padTop * 2);

    const disabled = { ...frame, enabled: false };
    expect(isFrameActive(disabled)).toBe(false);
    const offMetrics = computeFrameMetrics(600, 720, disabled);
    expect(offMetrics.padTop).toBe(0);
    expect(offMetrics.padSide).toBe(0);
    expect(offMetrics.padBottom).toBe(0);
    expect(offMetrics.outerW).toBe(600);
    expect(offMetrics.outerH).toBe(720);
    // Original archetype & chin are still preserved when toggled back ON
    expect(disabled.archetype).toBe('instax-mini');
    expect(disabled.borderBottom).toBe(frame.borderBottom);
  });

  it('slices 4:5 multi-slide carousels cleanly at 1x (1080p) and 2x (2K HD)', () => {
    const dims = getCanvasDimensions('4:5', 4);
    expect(dims.totalW).toBe(4320);
    expect(dims.totalH).toBe(1350);

    const slices1x = computeCarouselSlices('4:5', 4, 1);
    expect(slices1x).toHaveLength(4);
    expect(slices1x[0]).toEqual({ index: 0, x: 0, y: 0, width: 1080, height: 1350 });
    expect(slices1x[3]).toEqual({ index: 3, x: 3240, y: 0, width: 1080, height: 1350 });

    const slices2x = computeCarouselSlices('4:5', 3, 2);
    expect(slices2x[2]).toEqual({ index: 2, x: 4320, y: 0, width: 2160, height: 2700 });
  });
});

describe('Expanded 7-Category VFX Catalog, Skies & Starter Templates', () => {
  it('instantiates all 45+ catalog VFX across all categories with valid defaults', () => {
    expect(FX_CATALOG.length).toBeGreaterThanOrEqual(42);
    expect(BUILTIN_SKIES.length).toBeGreaterThanOrEqual(6);
    for (const entry of FX_CATALOG) {
      const fx = createFxLayer(entry.type);
      expect(fx.type).toBe(entry.type);
      expect(fx.intensity).toBeGreaterThan(0);
      expect(fx.intensity).toBeLessThanOrEqual(1);
    }
  });

  it('builds every starter template with valid layers', () => {
    expect(STARTER_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    for (const tpl of STARTER_TEMPLATES) {
      const proj = tpl.build();
      expect(proj.layers.length).toBeGreaterThan(0);
      expect(proj.slideCount).toBe(tpl.slideCount);
      expect(proj.aspectRatio).toBe(tpl.aspectRatio);
    }
  });

  it('builds valid CSS filters for all film-grade profiles', () => {
    const profiles = [
      'instax-soft',
      'classic-chrome',
      'warm-polaroid',
      'pastel-dream',
      'cinestill',
      'moody-noir',
      'golden-hour',
    ];
    for (const variant of profiles) {
      const fx = { ...createFxLayer('film-grade'), variant };
      const css = buildFilmGradeCssFilter(fx);
      expect(css).toContain('brightness(');
      expect(css).toContain('contrast(');
      expect(css).toContain('saturate(');
    }
  });
});

describe('Zustand Studio Store v2 — Frame Toggle, Cutout, Sequences & Undo/Redo', () => {
  beforeEach(() => {
    useStudioStore.setState({
      screen: 'home',
      project: null,
      past: [],
      future: [],
      selectedLayerId: null,
      selectedFxId: null,
      selectedFxTarget: 'layer',
      autoFrameNewPhotos: true,
    });
  });

  it('toggles Frame ON/OFF cleanly, respects autoFrameNewPhotos=false, and disables all frames', () => {
    const store = useStudioStore.getState();
    store.createProject('quick', '4:5', 1);
    let state = useStudioStore.getState();
    const photoId = state.project!.layers[0].id;
    expect(isFrameActive((state.project!.layers[0] as PhotoLayer).frame)).toBe(true);

    // Toggle frame OFF
    state.toggleLayerFrameEnabled(photoId);
    state = useStudioStore.getState();
    expect(isFrameActive((state.project!.layers[0] as PhotoLayer).frame)).toBe(false);

    // Toggle frame back ON — restores Instax Mini seamlessly
    state.toggleLayerFrameEnabled(photoId);
    state = useStudioStore.getState();
    const restored = (state.project!.layers[0] as PhotoLayer).frame;
    expect(isFrameActive(restored)).toBe(true);
    expect(restored.archetype).toBe('instax-mini');

    // Auto-frame OFF spawns frameless photos
    state.setAutoFrameNewPhotos(false);
    state.addPhotoLayer('data:image/png;base64,abc', 'Raw');
    state = useStudioStore.getState();
    const added = state.project!.layers[1] as PhotoLayer;
    expect(isFrameActive(added.frame)).toBe(false);

    // Disable all frames turns off remaining framed photos
    state.disableAllFrames();
    state = useStudioStore.getState();
    for (const l of state.project!.layers) {
      if (l.type === 'photo') expect(isFrameActive(l.frame)).toBe(false);
    }
  });

  it('supports VFX stack, Undo/Redo, recipes, sequences, blend modes, and animation detection', () => {
    const store = useStudioStore.getState();
    store.createProject('collage', '4:5', 1);
    let state = useStudioStore.getState();
    expect(projectHasAnimatedContent(state.project!)).toBe(false);

    state.addSequenceLayer(['a', 'b', 'c'], 'stop-motion', 8);
    state = useStudioStore.getState();
    expect(projectHasAnimatedContent(state.project!)).toBe(true);

    const seqLayer = state.project!.layers[0] as PhotoLayer;
    expect(seqLayer.sequenceFrames).toHaveLength(3);
    expect(seqLayer.sequenceMode).toBe('stop-motion');

    // Double exposure blend mode + AI cutout mask
    state.setLayerBlendMode(seqLayer.id, 'screen');
    state.setPhotoCutoutMask(seqLayer.id, 'data:image/png;base64,mask', true);
    state = useStudioStore.getState();
    const updated = state.project!.layers[0] as PhotoLayer;
    expect(updated.blendMode).toBe('screen');
    expect(updated.cutoutMaskUrl).toBe('data:image/png;base64,mask');
    expect(isFrameActive(updated.frame)).toBe(false);

    // Undo restores pre-cutout state
    state.undo();
    state = useStudioStore.getState();
    expect((state.project!.layers[0] as PhotoLayer).cutoutMaskUrl).toBeUndefined();

    // Redo restores cutout mask
    state.redo();
    state = useStudioStore.getState();
    expect((state.project!.layers[0] as PhotoLayer).cutoutMaskUrl).toBe('data:image/png;base64,mask');

    // Global starter recipe
    state.applyFxRecipe('global', STARTER_FX_RECIPES[2].fx);
    state = useStudioStore.getState();
    expect(state.project!.globalFx.length).toBe(STARTER_FX_RECIPES[2].fx.length);
  });

  it('loads all 17 bundled real texture packs and adds static + animated texture overlays cleanly', () => {
    expect(STUDIO_TEXTURE_PACKS).toHaveLength(17);
    const bonfire = STUDIO_TEXTURE_PACKS.find((p) => p.id === 'bonfire-embers');
    expect(bonfire?.isSequence).toBe(true);
    expect(bonfire?.items.length).toBe(12);

    const store = useStudioStore.getState();
    store.createProject('quick', '4:5', 1);
    store.addTextureFx('layer', 'broken-glass', 'broken-glass_01');
    store.addTextureFx('global', 'bonfire-embers');
    store.addTextureAsLayer('./textures/chains/01.webp', 'Metal Chain', 'source-over');

    const state = useStudioStore.getState();
    const hero = state.project!.layers[0] as PhotoLayer;
    expect(hero.fx.some((f) => f.type === 'texture-overlay' && f.texturePackId === 'broken-glass')).toBe(true);
    expect(state.project!.globalFx.some((f) => f.type === 'texture-overlay' && (f.textureFrames?.length ?? 0) === 12)).toBe(true);
    expect(projectHasAnimatedContent(state.project!)).toBe(true);
    expect(state.project!.layers).toHaveLength(2);
  });
});
