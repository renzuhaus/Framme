export type AspectRatioId = '4:5' | '1:1' | '9:16' | '16:9' | '3:2';

export interface AspectDimension {
  id: AspectRatioId;
  w: number;
  h: number;
  label: string;
  shortLabel: string;
}

export const ASPECT_DIMENSIONS: Record<AspectRatioId, AspectDimension> = {
  '4:5': { id: '4:5', w: 1080, h: 1350, label: '4:5 Portrait (IG)', shortLabel: '4:5' },
  '1:1': { id: '1:1', w: 1080, h: 1080, label: '1:1 Square', shortLabel: '1:1' },
  '9:16': { id: '9:16', w: 1080, h: 1920, label: '9:16 Story / Reel', shortLabel: '9:16' },
  '3:2': { id: '3:2', w: 1620, h: 1080, label: '3:2 Film 35mm', shortLabel: '3:2' },
  '16:9': { id: '16:9', w: 1920, h: 1080, label: '16:9 Widescreen', shortLabel: '16:9' },
};

export type BackgroundKind = 'solid' | 'gradient' | 'texture' | 'photo';
export type BackgroundTexture = 'paper' | 'linen' | 'cork' | 'film-mat' | 'dark-grain' | 'grid-notebook';

export interface CanvasBackground {
  kind: BackgroundKind;
  color: string;
  color2: string;
  gradientAngle: number;
  texture: BackgroundTexture;
  photoSrc?: string;
  photoBlur: number;
  photoTint: string;
  photoOpacity: number;
}

export type FrameArchetype =
  | 'none'
  | 'instax-mini'
  | 'instax-square'
  | 'instax-wide'
  | 'polaroid'
  | 'film-35mm'
  | 'torn-paper'
  | 'gallery-mat'
  | 'minimal';

export type FrameFillKind = 'solid' | 'gradient' | 'pattern';
export type FramePattern = 'none' | 'dots' | 'stripes' | 'grid' | 'checker';
export type FrameFinish = 'matte' | 'glossy' | 'aged' | 'linen' | 'holographic';

export interface FrameShadow {
  enabled: boolean;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity: number;
  color: string;
}

export interface FrameChinCaption {
  enabled: boolean;
  text: string;
  fontFamily: string;
  color: string;
  size: number;
  align: 'left' | 'center' | 'right';
}

export interface FrameDateStamp {
  enabled: boolean;
  text: string;
  style: 'quartz-led' | 'film-code' | 'handwritten';
  color: string;
  position: 'photo-br' | 'chin-right';
}

export interface FrameConfig {
  archetype: FrameArchetype;
  borderTop: number; // fraction of photo width (0..0.35)
  borderSide: number;
  borderBottom: number; // chin thickness (0..0.45)
  outerRadius: number;
  innerRadius: number;
  fillKind: FrameFillKind;
  color: string;
  color2: string;
  gradientAngle: number;
  pattern: FramePattern;
  finish: FrameFinish;
  innerBevel: number; // 0..1
  shadow: FrameShadow;
  chinCaption: FrameChinCaption;
  dateStamp: FrameDateStamp;
  deckleSeed: number;
  filmCode: string;
}

export type FxCategory = 'magical' | 'elemental' | 'analog';

export type FxType =
  | 'starburst'
  | 'fairy-dust'
  | 'bokeh'
  | 'ethereal-glow'
  | 'prism-flare'
  | 'fire-wisps'
  | 'embers-ash'
  | 'atmosphere'
  | 'light-leak'
  | 'film-grade'
  | 'film-grain'
  | 'halation'
  | 'vignette'
  | 'dust-scratches';

export type FxBlendMode =
  | 'screen'
  | 'lighter'
  | 'overlay'
  | 'soft-light'
  | 'source-over'
  | 'color-dodge';

export interface FxManualPoint {
  id: string;
  x: number; // 0..1 normalized in target rect
  y: number; // 0..1 normalized in target rect
  scale: number;
  rotation: number;
}

export interface FilmToneParams {
  exposure: number; // -1..1
  contrast: number; // -1..1
  warmth: number; // -1..1
  tint: number; // -1..1
  saturation: number; // -1..1
  fade: number; // 0..1
}

export interface FxLayer {
  id: string;
  type: FxType;
  name: string;
  enabled: boolean;
  intensity: number; // 0..1
  blendMode: FxBlendMode;
  seed: number;
  color: string;
  color2: string;
  density: number; // 0..1
  size: number; // 0..1
  angle: number; // 0..360
  glow: number; // 0..1
  threshold: number; // 0..1
  speed: number; // 0.25..2
  originX: number; // 0..1
  originY: number; // 0..1
  variant: string;
  manualPoints?: FxManualPoint[];
  tone?: FilmToneParams;
  maskDataUrl?: string; // white = keep FX, transparent = masked/erased
  maskInverted?: boolean;
}

export interface InnerPhotoCrop {
  offsetX: number; // -1..1 normalized pan
  offsetY: number; // -1..1 normalized pan
  scale: number; // 1..3.5 zoom
  rotation: number; // degrees inside cutout
}

export interface BaseLayer {
  id: string;
  name: string;
  x: number; // center X in canvas logical pixels
  y: number; // center Y in canvas logical pixels
  width: number; // logical width of photo content / text box / sticker
  height: number; // logical height
  rotation: number; // degrees
  opacity: number; // 0..1
  locked: boolean;
  visible: boolean;
  zIndex: number;
}

export interface PhotoLayer extends BaseLayer {
  type: 'photo';
  src: string; // data URL or blob URL or '' for template placeholder
  placeholderLabel?: string;
  innerCrop: InnerPhotoCrop;
  frame: FrameConfig;
  fx: FxLayer[];
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  backgroundColor: string; // '' or rgba/hex
  backgroundPadding: number;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  shadow: boolean;
}

export type StickerKind =
  | 'washi-kraft'
  | 'washi-cream'
  | 'washi-coral'
  | 'washi-sage'
  | 'washi-grid'
  | 'masking-tape'
  | 'paper-clip'
  | 'photo-corners'
  | 'film-sprocket'
  | 'hand-arrow'
  | 'sparkle-doodle'
  | 'heart-stamp'
  | 'film-badge'
  | 'date-led';

export interface StickerLayer extends BaseLayer {
  type: 'sticker';
  stickerKind: StickerKind;
  tint: string;
  text?: string;
}

export type CanvasLayer = PhotoLayer | TextLayer | StickerLayer;

export type ProjectMode = 'quick' | 'collage' | 'carousel';

export interface StudioProject {
  id: string;
  name: string;
  mode: ProjectMode;
  aspectRatio: AspectRatioId;
  slideCount: number; // 1..10
  background: CanvasBackground;
  layers: CanvasLayer[];
  globalFx: FxLayer[];
  animationDurationSec: number; // 3..6
  createdAt: number;
  updatedAt: number;
  thumbnailDataUrl?: string;
}

export interface SavedFramePreset {
  id: string;
  name: string;
  createdAt: number;
  frame: FrameConfig;
}

export interface SavedFxRecipe {
  id: string;
  name: string;
  createdAt: number;
  fx: FxLayer[];
}

export type InspectorTab = 'frame' | 'fx' | 'add' | 'background' | 'layers';

export type CanvasInteractionMode =
  | 'select'
  | 'inner-crop'
  | 'fx-origin'
  | 'fx-tap-point'
  | 'fx-mask-erase'
  | 'fx-mask-paint';

export interface SnapGuide {
  orientation: 'v' | 'h';
  position: number;
  kind: 'seam' | 'center' | 'edge' | 'sibling';
}
