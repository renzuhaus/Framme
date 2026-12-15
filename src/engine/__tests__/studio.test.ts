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
} from '../math';
import {
  createFramePreset,
  createFxLayer,
  STARTER_FX_RECIPES,
  STARTER_TEMPLATES,
} from '../../data/presets';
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

describe('Parametric Frame Metrics & SCRL Carousel Slicing', () => {
  it('computes authentic asymmetric tall chin for Instax Mini and zero padding for none', () => {
    const instax = computeFrameMetrics(600, 720, createFramePreset('instax-mini'));
    expect(instax.padBottom).toBeGreaterThan(instax.padTop * 2);
    expect(instax.outerW).toBe(600 + instax.padSide * 2);
    expect(instax.outerH).toBe(720 + instax.padTop + instax.padBottom);
    expect(instax.chinCenterY).toBeGreaterThan(instax.photoY + instax.photoH);

    const raw = computeFrameMetrics(600, 720, createFramePreset('none'));
    expect(raw.padTop).toBe(0);
    expect(raw.padSide).toBe(0);
    expect(raw.padBottom).toBe(0);
    expect(raw.outerW).toBe(600);
    expect(raw.outerH).toBe(720);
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

describe('Starter Templates & Film Grading Engine', () => {
  it('builds every starter template with valid layers and seamless carousel spans', () => {
    expect(STARTER_TEMPLATES.length).toBeGreaterThanOrEqual(5);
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

describe('Zustand Studio Store — Layers, FX, Recipes & Undo/Redo', () => {
  beforeEach(() => {
    useStudioStore.setState({
      screen: 'home',
      project: null,
      past: [],
      future: [],
      selectedLayerId: null,
      selectedFxId: null,
      selectedFxTarget: 'layer',
    });
  });

  it('creates Quick Single-Photo project, mutates frame/FX, and supports Undo/Redo', () => {
    const store = useStudioStore.getState();
    store.createProject('quick', '4:5', 1);

    let state = useStudioStore.getState();
    expect(state.screen).toBe('editor');
    expect(state.project?.layers.length).toBe(1);
    const photoId = state.project!.layers[0].id;

    // Add Fire & Ash FX to photo and stamp a manual ember burst
    state.addFx('layer', 'embers-ash');
    state = useStudioStore.getState();
    const photo = state.project!.layers[0] as PhotoLayer;
    const emberFx = photo.fx.find((f) => f.type === 'embers-ash');
    expect(emberFx).toBeDefined();

    state.addFxManualPoint('layer', emberFx!.id, 0.42, 0.58);
    state = useStudioStore.getState();
    const updatedEmber = (state.project!.layers[0] as PhotoLayer).fx.find((f) => f.id === emberFx!.id);
    expect(updatedEmber?.manualPoints?.length).toBe(1);

    // Undo restores previous point count
    state.undo();
    state = useStudioStore.getState();
    const afterUndo = (state.project!.layers[0] as PhotoLayer).fx.find((f) => f.id === emberFx!.id);
    expect(afterUndo?.manualPoints?.length).toBe(0);

    // Redo restores the stamped point
    state.redo();
    state = useStudioStore.getState();
    const afterRedo = (state.project!.layers[0] as PhotoLayer).fx.find((f) => f.id === emberFx!.id);
    expect(afterRedo?.manualPoints?.length).toBe(1);

    // Apply starter recipe globally & verify globalFx updates
    state.applyFxRecipe('global', STARTER_FX_RECIPES[0].fx);
    state = useStudioStore.getState();
    expect(state.project!.globalFx.length).toBe(STARTER_FX_RECIPES[0].fx.length);

    // Add second photo and batch apply first photo's FX to all photos
    state.addPhotoLayer('data:image/png;base64,test', 'Second');
    state.applyLayerFxToAllPhotos(photoId);
    state = useStudioStore.getState();
    const photos = state.project!.layers.filter((l): l is PhotoLayer => l.type === 'photo');
    expect(photos).toHaveLength(2);
    expect(photos[1].fx.length).toBe(photos[0].fx.length);
  });
});
