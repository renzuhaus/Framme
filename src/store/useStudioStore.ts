import { create } from 'zustand';
import type {
  AspectRatioId,
  CanvasBackground,
  CanvasInteractionMode,
  CanvasLayer,
  FrameConfig,
  FxLayer,
  FxType,
  InnerPhotoCrop,
  InspectorTab,
  PhotoLayer,
  ProjectMode,
  SavedFramePreset,
  SavedFxRecipe,
  StickerKind,
  StickerLayer,
  StudioProject,
  TextLayer,
} from '../types/studio';
import { ASPECT_DIMENSIONS } from '../types/studio';
import {
  createBlankProject,
  createFramePreset,
  createFxLayer,
  STARTER_FX_RECIPES,
  STARTER_TEMPLATES,
  STICKER_CATALOG,
  uid,
} from '../data/presets';
import {
  deleteFramePresetFromDb,
  deleteFxRecipeFromDb,
  deleteProjectFromDb,
  listFramePresets,
  listFxRecipes,
  listProjects,
  saveFramePresetToDb,
  saveFxRecipeToDb,
  saveProjectToDb,
} from '../storage/db';

const MAX_HISTORY = 40;

function cloneProject(p: StudioProject): StudioProject {
  return JSON.parse(JSON.stringify(p));
}

let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAutoSave(project: StudioProject, onSaved: (p: StudioProject) => void) {
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    const stamped = { ...project, updatedAt: Date.now() };
    void saveProjectToDb(stamped).then(() => onSaved(stamped));
  }, 450);
}

interface StudioState {
  initialized: boolean;
  screen: 'home' | 'editor';
  darkroom: boolean;
  projects: StudioProject[];
  framePresets: SavedFramePreset[];
  fxRecipes: SavedFxRecipe[];

  project: StudioProject | null;
  past: StudioProject[];
  future: StudioProject[];

  selectedLayerId: string | null;
  selectedFxTarget: 'layer' | 'global';
  selectedFxId: string | null;
  inspectorTab: InspectorTab;
  interactionMode: CanvasInteractionMode;
  maskBrushSize: number;
  maskBrushSoftness: number;

  isPlayingAnimation: boolean;
  isComparingOriginal: boolean;
  activeSlideIndex: number;
  showExportModal: boolean;
  showSwipePreview: boolean;
  toastMessage: string | null;

  // Boot & UI
  initStudio: () => Promise<void>;
  toggleDarkroom: () => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setInteractionMode: (mode: CanvasInteractionMode) => void;
  setMaskBrushSize: (size: number) => void;
  setMaskBrushSoftness: (softness: number) => void;
  setPlayingAnimation: (playing: boolean) => void;
  setComparingOriginal: (comparing: boolean) => void;
  setActiveSlideIndex: (index: number) => void;
  setShowExportModal: (open: boolean) => void;
  setShowSwipePreview: (open: boolean) => void;
  showToast: (msg: string) => void;

  // Project lifecycle
  createProject: (mode: ProjectMode, aspectRatio?: AspectRatioId, slideCount?: number, initialPhotoSrc?: string) => void;
  openTemplate: (templateId: string) => void;
  openProject: (id: string) => void;
  duplicateProject: (id: string) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  closeProject: (thumbnailDataUrl?: string) => Promise<void>;
  saveThumbnail: (thumbnailDataUrl: string) => void;

  // Project settings
  setProjectName: (name: string) => void;
  setAspectRatio: (ar: AspectRatioId) => void;
  setSlideCount: (count: number) => void;
  setAnimationDuration: (sec: number) => void;
  updateBackground: (patch: Partial<CanvasBackground>, recordHistory?: boolean) => void;

  // History
  pushSnapshot: () => void;
  undo: () => void;
  redo: () => void;

  // Selection
  selectLayer: (id: string | null) => void;
  selectFx: (target: 'layer' | 'global', fxId: string | null) => void;

  // Layer actions
  addPhotoLayer: (src: string, name?: string) => void;
  addMultiplePhotos: (srcs: string[]) => void;
  replacePhotoSrc: (layerId: string, src: string) => void;
  addTextLayer: (initialText?: string) => void;
  addStickerLayer: (kind: StickerKind) => void;
  updateLayer: (id: string, patch: Partial<CanvasLayer>, recordHistory?: boolean) => void;
  updatePhotoFrame: (id: string, framePatch: Partial<FrameConfig>, recordHistory?: boolean) => void;
  applyFrameToLayer: (id: string, frame: FrameConfig) => void;
  updateInnerCrop: (id: string, cropPatch: Partial<InnerPhotoCrop>, recordHistory?: boolean) => void;
  deleteLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  reorderLayer: (id: string, dir: 'up' | 'down' | 'top' | 'bottom') => void;

  // FX actions
  addFx: (target: 'layer' | 'global', type: FxType) => void;
  updateFx: (target: 'layer' | 'global', fxId: string, patch: Partial<FxLayer>, recordHistory?: boolean) => void;
  removeFx: (target: 'layer' | 'global', fxId: string) => void;
  reorderFx: (target: 'layer' | 'global', fxId: string, dir: 'up' | 'down') => void;
  shuffleFxSeed: (target: 'layer' | 'global', fxId: string) => void;
  addFxManualPoint: (target: 'layer' | 'global', fxId: string, x: number, y: number) => void;
  clearFxManualPoints: (target: 'layer' | 'global', fxId: string) => void;
  clearFxMask: (target: 'layer' | 'global', fxId: string) => void;
  applyFxRecipe: (target: 'layer' | 'global', fxList: FxLayer[]) => void;
  applyLayerFxToAllPhotos: (sourceLayerId: string) => void;

  // Saved presets & recipes
  saveCurrentFrameAsPreset: (name: string) => Promise<void>;
  deleteFramePreset: (id: string) => Promise<void>;
  saveCurrentFxAsRecipe: (name: string, target: 'layer' | 'global') => Promise<void>;
  deleteFxRecipe: (id: string) => Promise<void>;
}

let toastTimeout: ReturnType<typeof setTimeout> | null = null;

export const useStudioStore = create<StudioState>((set, get) => {
  const mutateProject = (
    updater: (p: StudioProject) => StudioProject,
    recordHistory = true
  ) => {
    const state = get();
    if (!state.project) return;
    const prev = state.project;
    const next = updater(prev);
    next.updatedAt = Date.now();

    const nextPast = recordHistory
      ? [...state.past.slice(-(MAX_HISTORY - 1)), cloneProject(prev)]
      : state.past;

    set({
      project: next,
      past: nextPast,
      future: recordHistory ? [] : state.future,
    });

    scheduleAutoSave(next, (saved) => {
      set((s) => {
        const exists = s.projects.some((item) => item.id === saved.id);
        const projects = exists
          ? s.projects.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...s.projects];
        return { projects: projects.sort((a, b) => b.updatedAt - a.updatedAt) };
      });
    });
  };

  return {
    initialized: false,
    screen: 'home',
    darkroom: false,
    projects: [],
    framePresets: [],
    fxRecipes: STARTER_FX_RECIPES,

    project: null,
    past: [],
    future: [],

    selectedLayerId: null,
    selectedFxTarget: 'layer',
    selectedFxId: null,
    inspectorTab: 'frame',
    interactionMode: 'select',
    maskBrushSize: 48,
    maskBrushSoftness: 0.65,

    isPlayingAnimation: true,
    isComparingOriginal: false,
    activeSlideIndex: 0,
    showExportModal: false,
    showSwipePreview: false,
    toastMessage: null,

    initStudio: async () => {
      const [projects, framePresets, savedRecipes] = await Promise.all([
        listProjects(),
        listFramePresets(),
        listFxRecipes(),
      ]);
      set({
        initialized: true,
        projects,
        framePresets,
        fxRecipes: [...savedRecipes, ...STARTER_FX_RECIPES],
      });
    },

    toggleDarkroom: () => set((s) => ({ darkroom: !s.darkroom })),
    setInspectorTab: (inspectorTab) =>
      set((s) => ({
        inspectorTab,
        interactionMode:
          inspectorTab !== 'fx' && s.interactionMode !== 'inner-crop'
            ? 'select'
            : s.interactionMode,
      })),
    setInteractionMode: (interactionMode) => set({ interactionMode }),
    setMaskBrushSize: (maskBrushSize) => set({ maskBrushSize }),
    setMaskBrushSoftness: (maskBrushSoftness) => set({ maskBrushSoftness }),
    setPlayingAnimation: (isPlayingAnimation) => set({ isPlayingAnimation }),
    setComparingOriginal: (isComparingOriginal) => set({ isComparingOriginal }),
    setActiveSlideIndex: (activeSlideIndex) => set({ activeSlideIndex }),
    setShowExportModal: (showExportModal) => set({ showExportModal }),
    setShowSwipePreview: (showSwipePreview) => set({ showSwipePreview }),

    showToast: (msg) => {
      if (toastTimeout) clearTimeout(toastTimeout);
      set({ toastMessage: msg });
      toastTimeout = setTimeout(() => set({ toastMessage: null }), 2800);
    },

    createProject: (mode, aspectRatio = '4:5', slideCount, initialPhotoSrc) => {
      const p = createBlankProject(mode, aspectRatio, slideCount, initialPhotoSrc);
      void saveProjectToDb(p);
      const firstPhoto = p.layers.find((l) => l.type === 'photo');
      set((s) => ({
        screen: 'editor',
        project: p,
        projects: [p, ...s.projects],
        past: [],
        future: [],
        selectedLayerId: firstPhoto?.id ?? null,
        selectedFxTarget: firstPhoto ? 'layer' : 'global',
        selectedFxId: firstPhoto?.type === 'photo' ? firstPhoto.fx[0]?.id ?? null : null,
        inspectorTab: firstPhoto ? 'frame' : 'add',
        interactionMode: 'select',
        activeSlideIndex: 0,
      }));
    },

    openTemplate: (templateId) => {
      const tpl = STARTER_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      const p = tpl.build();
      void saveProjectToDb(p);
      const firstPhoto = p.layers.find((l) => l.type === 'photo');
      set((s) => ({
        screen: 'editor',
        project: p,
        projects: [p, ...s.projects],
        past: [],
        future: [],
        selectedLayerId: firstPhoto?.id ?? null,
        selectedFxTarget: firstPhoto ? 'layer' : 'global',
        selectedFxId: firstPhoto?.type === 'photo' ? firstPhoto.fx[0]?.id ?? null : p.globalFx[0]?.id ?? null,
        inspectorTab: 'frame',
        interactionMode: 'select',
        activeSlideIndex: 0,
      }));
      get().showToast(`Opened "${tpl.name}" — tap any photo to replace it`);
    },

    openProject: (id) => {
      const found = get().projects.find((p) => p.id === id);
      if (!found) return;
      const cloned = cloneProject(found);
      const firstPhoto = cloned.layers.find((l) => l.type === 'photo');
      set({
        screen: 'editor',
        project: cloned,
        past: [],
        future: [],
        selectedLayerId: firstPhoto?.id ?? null,
        selectedFxTarget: firstPhoto ? 'layer' : 'global',
        selectedFxId: null,
        inspectorTab: firstPhoto ? 'frame' : 'add',
        interactionMode: 'select',
        activeSlideIndex: 0,
      });
    },

    duplicateProject: async (id) => {
      const found = get().projects.find((p) => p.id === id);
      if (!found) return;
      const now = Date.now();
      const copy: StudioProject = {
        ...cloneProject(found),
        id: uid('proj'),
        name: `${found.name} Copy`,
        createdAt: now,
        updatedAt: now,
      };
      await saveProjectToDb(copy);
      set((s) => ({ projects: [copy, ...s.projects] }));
      get().showToast('Project duplicated');
    },

    deleteProject: async (id) => {
      await deleteProjectFromDb(id);
      set((s) => ({ projects: s.projects.filter((p) => p.id !== id) }));
      get().showToast('Project deleted');
    },

    closeProject: async (thumbnailDataUrl) => {
      const current = get().project;
      if (current) {
        const finalProj: StudioProject = {
          ...current,
          updatedAt: Date.now(),
          thumbnailDataUrl: thumbnailDataUrl ?? current.thumbnailDataUrl,
        };
        await saveProjectToDb(finalProj);
        set((s) => ({
          screen: 'home',
          project: null,
          past: [],
          future: [],
          selectedLayerId: null,
          selectedFxId: null,
          interactionMode: 'select',
          projects: [
            finalProj,
            ...s.projects.filter((p) => p.id !== finalProj.id),
          ].sort((a, b) => b.updatedAt - a.updatedAt),
        }));
      } else {
        set({ screen: 'home' });
      }
    },

    saveThumbnail: (thumbnailDataUrl) => {
      const current = get().project;
      if (!current) return;
      const updated = { ...current, thumbnailDataUrl };
      set({ project: updated });
      void saveProjectToDb(updated);
    },

    setProjectName: (name) =>
      mutateProject((p) => ({ ...p, name }), false),

    setAspectRatio: (aspectRatio) =>
      mutateProject((p) => ({ ...p, aspectRatio }), true),

    setSlideCount: (count) => {
      const clamped = Math.max(1, Math.min(10, Math.round(count)));
      mutateProject(
        (p) => ({
          ...p,
          slideCount: clamped,
          mode: clamped > 1 ? 'carousel' : p.mode === 'carousel' ? 'collage' : p.mode,
        }),
        true
      );
      set((s) => ({ activeSlideIndex: Math.min(s.activeSlideIndex, clamped - 1) }));
    },

    setAnimationDuration: (sec) =>
      mutateProject((p) => ({ ...p, animationDurationSec: Math.max(3, Math.min(6, sec)) }), false),

    updateBackground: (patch, recordHistory = true) =>
      mutateProject((p) => ({ ...p, background: { ...p.background, ...patch } }), recordHistory),

    pushSnapshot: () => {
      const s = get();
      if (!s.project) return;
      set({
        past: [...s.past.slice(-(MAX_HISTORY - 1)), cloneProject(s.project)],
        future: [],
      });
    },

    undo: () => {
      const s = get();
      if (!s.project || s.past.length === 0) return;
      const prev = s.past[s.past.length - 1];
      set({
        project: prev,
        past: s.past.slice(0, -1),
        future: [cloneProject(s.project), ...s.future].slice(0, MAX_HISTORY),
      });
    },

    redo: () => {
      const s = get();
      if (!s.project || s.future.length === 0) return;
      const next = s.future[0];
      set({
        project: next,
        past: [...s.past, cloneProject(s.project)].slice(-MAX_HISTORY),
        future: s.future.slice(1),
      });
    },

    selectLayer: (id) =>
      set((s) => {
        if (!id) {
          return {
            selectedLayerId: null,
            interactionMode: s.interactionMode === 'inner-crop' ? 'select' : s.interactionMode,
          };
        }
        const layer = s.project?.layers.find((l) => l.id === id);
        return {
          selectedLayerId: id,
          selectedFxTarget: layer?.type === 'photo' ? 'layer' : s.selectedFxTarget,
          selectedFxId: layer?.type === 'photo' ? layer.fx[0]?.id ?? null : s.selectedFxId,
          interactionMode: 'select',
        };
      }),

    selectFx: (selectedFxTarget, selectedFxId) =>
      set({
        selectedFxTarget,
        selectedFxId,
        interactionMode: 'select',
      }),

    addPhotoLayer: (src, name = 'Instax Photo') => {
      const s = get();
      if (!s.project) return;
      const dim = ASPECT_DIMENSIONS[s.project.aspectRatio];
      const slideOffset = s.activeSlideIndex * dim.w;
      const maxZ = s.project.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
      const count = s.project.layers.filter((l) => l.type === 'photo').length;
      const w = Math.round(dim.w * 0.54);
      const h = Math.round(w * 1.15);
      const layer: PhotoLayer = {
        id: uid('photo'),
        type: 'photo',
        name: `${name} ${count + 1}`,
        src,
        x: slideOffset + dim.w * 0.5 + ((count % 3) - 1) * 42,
        y: dim.h * 0.48 + ((count % 2) * 2 - 1) * 32,
        width: w,
        height: h,
        rotation: ((count % 5) - 2) * 2.5,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: maxZ + 1,
        innerCrop: { offsetX: 0, offsetY: 0, scale: 1, rotation: 0 },
        frame: createFramePreset('instax-mini'),
        fx: [],
      };
      mutateProject((p) => ({ ...p, layers: [...p.layers, layer] }), true);
      set({ selectedLayerId: layer.id, selectedFxTarget: 'layer', inspectorTab: 'frame' });
    },

    addMultiplePhotos: (srcs) => {
      const s = get();
      if (!s.project || srcs.length === 0) return;
      const dim = ASPECT_DIMENSIONS[s.project.aspectRatio];
      const maxZ = s.project.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
      const slideCount = s.project.slideCount;
      const newLayers: PhotoLayer[] = srcs.map((src, idx) => {
        const targetSlide = slideCount > 1 ? idx % slideCount : 0;
        const w = Math.round(dim.w * (srcs.length > 2 ? 0.48 : 0.56));
        const h = Math.round(w * 1.15);
        const colJitter = slideCount > 1 ? 0 : ((idx % 2) * 2 - 1) * (dim.w * 0.17);
        const rowJitter = slideCount > 1 ? ((idx % 2) * 2 - 1) * 60 : (Math.floor(idx / 2) - 0.5) * (dim.h * 0.24);
        return {
          id: uid('photo'),
          type: 'photo',
          name: `Photo ${idx + 1}`,
          src,
          x: targetSlide * dim.w + dim.w * 0.5 + colJitter,
          y: Math.max(240, Math.min(dim.h - 240, dim.h * 0.48 + rowJitter)),
          width: w,
          height: h,
          rotation: ((idx % 3) - 1) * 4,
          opacity: 1,
          locked: false,
          visible: true,
          zIndex: maxZ + idx + 1,
          innerCrop: { offsetX: 0, offsetY: 0, scale: 1, rotation: 0 },
          frame: createFramePreset('instax-mini'),
          fx: [],
        };
      });
      mutateProject((p) => ({ ...p, layers: [...p.layers, ...newLayers] }), true);
      set({
        selectedLayerId: newLayers[newLayers.length - 1].id,
        selectedFxTarget: 'layer',
        inspectorTab: 'frame',
      });
      get().showToast(`Added ${srcs.length} photo${srcs.length > 1 ? 's' : ''}`);
    },

    replacePhotoSrc: (layerId, src) => {
      mutateProject(
        (p) => ({
          ...p,
          layers: p.layers.map((l) =>
            l.id === layerId && l.type === 'photo'
              ? { ...l, src, innerCrop: { offsetX: 0, offsetY: 0, scale: 1, rotation: 0 } }
              : l
          ),
        }),
        true
      );
      get().showToast('Photo replaced');
    },

    addTextLayer: (initialText = 'instant memory') => {
      const s = get();
      if (!s.project) return;
      const dim = ASPECT_DIMENSIONS[s.project.aspectRatio];
      const slideOffset = s.activeSlideIndex * dim.w;
      const maxZ = s.project.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
      const layer: TextLayer = {
        id: uid('text'),
        type: 'text',
        name: 'Note Text',
        text: initialText,
        fontFamily: "'Caveat', cursive",
        fontSize: 78,
        color: s.darkroom ? '#FAF6EE' : '#261F19',
        backgroundColor: '',
        backgroundPadding: 14,
        align: 'center',
        letterSpacing: 1,
        lineHeight: 1.15,
        shadow: false,
        x: slideOffset + dim.w * 0.5,
        y: dim.h * 0.2,
        width: 560,
        height: 120,
        rotation: -2,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: maxZ + 1,
      };
      mutateProject((p) => ({ ...p, layers: [...p.layers, layer] }), true);
      set({ selectedLayerId: layer.id, inspectorTab: 'frame' });
    },

    addStickerLayer: (kind) => {
      const s = get();
      if (!s.project) return;
      const meta = STICKER_CATALOG.find((item) => item.kind === kind);
      if (!meta) return;
      const dim = ASPECT_DIMENSIONS[s.project.aspectRatio];
      const slideOffset = s.activeSlideIndex * dim.w;
      const maxZ = s.project.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
      const layer: StickerLayer = {
        id: uid('sticker'),
        type: 'sticker',
        name: meta.label,
        stickerKind: kind,
        tint: meta.defaultTint,
        text: meta.defaultText,
        x: slideOffset + dim.w * 0.5,
        y: dim.h * 0.3,
        width: meta.defaultW,
        height: meta.defaultH,
        rotation: kind.startsWith('washi') ? -10 : 0,
        opacity: 0.94,
        locked: false,
        visible: true,
        zIndex: maxZ + 1,
      };
      mutateProject((p) => ({ ...p, layers: [...p.layers, layer] }), true);
      set({ selectedLayerId: layer.id, inspectorTab: 'frame' });
    },

    updateLayer: (id, patch, recordHistory = true) =>
      mutateProject(
        (p) => ({
          ...p,
          layers: p.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as CanvasLayer) : l)),
        }),
        recordHistory
      ),

    updatePhotoFrame: (id, framePatch, recordHistory = true) =>
      mutateProject(
        (p) => ({
          ...p,
          layers: p.layers.map((l) =>
            l.id === id && l.type === 'photo'
              ? { ...l, frame: { ...l.frame, ...framePatch } }
              : l
          ),
        }),
        recordHistory
      ),

    applyFrameToLayer: (id, frame) =>
      mutateProject(
        (p) => ({
          ...p,
          layers: p.layers.map((l) =>
            l.id === id && l.type === 'photo'
              ? { ...l, frame: JSON.parse(JSON.stringify(frame)) }
              : l
          ),
        }),
        true
      ),

    updateInnerCrop: (id, cropPatch, recordHistory = false) =>
      mutateProject(
        (p) => ({
          ...p,
          layers: p.layers.map((l) =>
            l.id === id && l.type === 'photo'
              ? { ...l, innerCrop: { ...l.innerCrop, ...cropPatch } }
              : l
          ),
        }),
        recordHistory
      ),

    deleteLayer: (id) => {
      mutateProject((p) => ({ ...p, layers: p.layers.filter((l) => l.id !== id) }), true);
      set((s) => ({ selectedLayerId: s.selectedLayerId === id ? null : s.selectedLayerId }));
    },

    duplicateLayer: (id) => {
      const s = get();
      if (!s.project) return;
      const orig = s.project.layers.find((l) => l.id === id);
      if (!orig) return;
      const maxZ = s.project.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
      const copy: CanvasLayer = {
        ...JSON.parse(JSON.stringify(orig)),
        id: uid(orig.type),
        name: `${orig.name} Copy`,
        x: orig.x + 48,
        y: orig.y + 48,
        zIndex: maxZ + 1,
      };
      mutateProject((p) => ({ ...p, layers: [...p.layers, copy] }), true);
      set({ selectedLayerId: copy.id });
    },

    reorderLayer: (id, dir) => {
      mutateProject((p) => {
        const sorted = [...p.layers].sort((a, b) => a.zIndex - b.zIndex);
        const idx = sorted.findIndex((l) => l.id === id);
        if (idx === -1) return p;
        const [item] = sorted.splice(idx, 1);
        if (dir === 'up') sorted.splice(Math.min(sorted.length, idx + 1), 0, item);
        else if (dir === 'down') sorted.splice(Math.max(0, idx - 1), 0, item);
        else if (dir === 'top') sorted.push(item);
        else sorted.unshift(item);
        const reindexed = sorted.map((l, i) => ({ ...l, zIndex: i + 1 }));
        return { ...p, layers: reindexed };
      }, true);
    },

    addFx: (target, type) => {
      const s = get();
      if (!s.project) return;
      const fx = createFxLayer(type);
      if (target === 'global') {
        mutateProject((p) => ({ ...p, globalFx: [...p.globalFx, fx] }), true);
      } else {
        const layerId = s.selectedLayerId;
        if (!layerId) return;
        mutateProject(
          (p) => ({
            ...p,
            layers: p.layers.map((l) =>
              l.id === layerId && l.type === 'photo' ? { ...l, fx: [...l.fx, fx] } : l
            ),
          }),
          true
        );
      }
      set({ selectedFxTarget: target, selectedFxId: fx.id });
    },

    updateFx: (target, fxId, patch, recordHistory = false) => {
      const s = get();
      if (!s.project) return;
      if (target === 'global') {
        mutateProject(
          (p) => ({
            ...p,
            globalFx: p.globalFx.map((f) => (f.id === fxId ? { ...f, ...patch } : f)),
          }),
          recordHistory
        );
      } else {
        const layerId = s.selectedLayerId;
        if (!layerId) return;
        mutateProject(
          (p) => ({
            ...p,
            layers: p.layers.map((l) =>
              l.id === layerId && l.type === 'photo'
                ? { ...l, fx: l.fx.map((f) => (f.id === fxId ? { ...f, ...patch } : f)) }
                : l
            ),
          }),
          recordHistory
        );
      }
    },

    removeFx: (target, fxId) => {
      const s = get();
      if (!s.project) return;
      if (target === 'global') {
        mutateProject(
          (p) => ({ ...p, globalFx: p.globalFx.filter((f) => f.id !== fxId) }),
          true
        );
      } else {
        const layerId = s.selectedLayerId;
        if (!layerId) return;
        mutateProject(
          (p) => ({
            ...p,
            layers: p.layers.map((l) =>
              l.id === layerId && l.type === 'photo'
                ? { ...l, fx: l.fx.filter((f) => f.id !== fxId) }
                : l
            ),
          }),
          true
        );
      }
      set((st) => ({
        selectedFxId: st.selectedFxId === fxId ? null : st.selectedFxId,
        interactionMode: 'select',
      }));
    },

    reorderFx: (target, fxId, dir) => {
      const moveInArr = (arr: FxLayer[]) => {
        const copy = [...arr];
        const idx = copy.findIndex((f) => f.id === fxId);
        if (idx === -1) return arr;
        const nextIdx = dir === 'up' ? Math.max(0, idx - 1) : Math.min(copy.length - 1, idx + 1);
        const [item] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, item);
        return copy;
      };
      if (target === 'global') {
        mutateProject((p) => ({ ...p, globalFx: moveInArr(p.globalFx) }), true);
      } else {
        const layerId = get().selectedLayerId;
        if (!layerId) return;
        mutateProject(
          (p) => ({
            ...p,
            layers: p.layers.map((l) =>
              l.id === layerId && l.type === 'photo' ? { ...l, fx: moveInArr(l.fx) } : l
            ),
          }),
          true
        );
      }
    },

    shuffleFxSeed: (target, fxId) => {
      const nextSeed = Math.floor(Math.random() * 90000) + 1000;
      get().updateFx(target, fxId, { seed: nextSeed }, true);
    },

    addFxManualPoint: (target, fxId, x, y) => {
      const s = get();
      if (!s.project) return;
      const list =
        target === 'global'
          ? s.project.globalFx
          : (s.project.layers.find((l) => l.id === s.selectedLayerId) as PhotoLayer | undefined)?.fx ?? [];
      const fx = list.find((f) => f.id === fxId);
      if (!fx) return;
      const nextPoints = [
        ...(fx.manualPoints ?? []),
        {
          id: uid('pt'),
          x: Math.max(0.01, Math.min(0.99, x)),
          y: Math.max(0.01, Math.min(0.99, y)),
          scale: 0.85 + Math.random() * 0.45,
          rotation: Math.random() * 35,
        },
      ];
      get().updateFx(target, fxId, { manualPoints: nextPoints }, true);
    },

    clearFxManualPoints: (target, fxId) => {
      get().updateFx(target, fxId, { manualPoints: [] }, true);
    },

    clearFxMask: (target, fxId) => {
      get().updateFx(target, fxId, { maskDataUrl: undefined, maskInverted: false }, true);
      get().showToast('Effect mask cleared');
    },

    applyFxRecipe: (target, fxList) => {
      const cloned: FxLayer[] = fxList.map((f) => ({
        ...JSON.parse(JSON.stringify(f)),
        id: uid('fx'),
      }));
      if (target === 'global') {
        mutateProject((p) => ({ ...p, globalFx: [...p.globalFx, ...cloned] }), true);
      } else {
        const layerId = get().selectedLayerId;
        if (!layerId) return;
        mutateProject(
          (p) => ({
            ...p,
            layers: p.layers.map((l) =>
              l.id === layerId && l.type === 'photo' ? { ...l, fx: [...l.fx, ...cloned] } : l
            ),
          }),
          true
        );
      }
      set({ selectedFxTarget: target, selectedFxId: cloned[0]?.id ?? null });
      get().showToast('Applied FX Recipe');
    },

    applyLayerFxToAllPhotos: (sourceLayerId) => {
      const s = get();
      if (!s.project) return;
      const source = s.project.layers.find((l) => l.id === sourceLayerId);
      if (!source || source.type !== 'photo') return;
      mutateProject(
        (p) => ({
          ...p,
          layers: p.layers.map((l) =>
            l.type === 'photo' && l.id !== sourceLayerId
              ? {
                  ...l,
                  fx: source.fx.map((f) => ({
                    ...JSON.parse(JSON.stringify(f)),
                    id: uid('fx'),
                    maskDataUrl: undefined,
                  })),
                }
              : l
          ),
        }),
        true
      );
      get().showToast('Applied FX stack to all photos');
    },

    saveCurrentFrameAsPreset: async (name) => {
      const s = get();
      const layer = s.project?.layers.find((l) => l.id === s.selectedLayerId);
      if (!layer || layer.type !== 'photo') return;
      const preset: SavedFramePreset = {
        id: uid('fpreset'),
        name: name.trim() || 'Custom Frame',
        createdAt: Date.now(),
        frame: JSON.parse(JSON.stringify(layer.frame)),
      };
      await saveFramePresetToDb(preset);
      set((st) => ({ framePresets: [preset, ...st.framePresets] }));
      get().showToast(`Saved frame "${preset.name}"`);
    },

    deleteFramePreset: async (id) => {
      await deleteFramePresetFromDb(id);
      set((st) => ({ framePresets: st.framePresets.filter((p) => p.id !== id) }));
    },

    saveCurrentFxAsRecipe: async (name, target) => {
      const s = get();
      if (!s.project) return;
      const fxList =
        target === 'global'
          ? s.project.globalFx
          : (s.project.layers.find((l) => l.id === s.selectedLayerId) as PhotoLayer | undefined)?.fx ?? [];
      if (fxList.length === 0) return;
      const recipe: SavedFxRecipe = {
        id: uid('recipe'),
        name: name.trim() || 'My FX Recipe',
        createdAt: Date.now(),
        fx: fxList.map((f) => ({
          ...JSON.parse(JSON.stringify(f)),
          maskDataUrl: undefined,
        })),
      };
      await saveFxRecipeToDb(recipe);
      set((st) => ({ fxRecipes: [recipe, ...st.fxRecipes] }));
      get().showToast(`Saved FX recipe "${recipe.name}"`);
    },

    deleteFxRecipe: async (id) => {
      await deleteFxRecipeFromDb(id);
      set((st) => ({ fxRecipes: st.fxRecipes.filter((r) => r.id !== id) }));
    },
  };
});
