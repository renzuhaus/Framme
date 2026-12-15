import type {
  AspectRatioId,
  CanvasBackground,
  CanvasLayer,
  FrameArchetype,
  FrameConfig,
  FxCategory,
  FxLayer,
  FxType,
  PhotoLayer,
  ProjectMode,
  SavedFxRecipe,
  StickerKind,
  StudioProject,
} from '../types/studio';
import { ASPECT_DIMENSIONS } from '../types/studio';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

export function formatRetroDate(d = new Date()): string {
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `'${yy} ${mm} ${dd}`;
}

export const ANALOG_SWATCHES = [
  { name: 'Instax Cream', hex: '#FAF7F0' },
  { name: 'Pure Cardstock', hex: '#FFFFFF' },
  { name: 'Warm Ivory', hex: '#F2E8D5' },
  { name: 'Obsidian Matte', hex: '#1C1B1E' },
  { name: 'Blush Sakura', hex: '#F7D9D4' },
  { name: 'Sage Mist', hex: '#DCE5DA' },
  { name: 'Sky Film', hex: '#D8E6F2' },
  { name: 'Amber Dusk', hex: '#F3D19C' },
  { name: 'Terracotta', hex: '#D95D39' },
  { name: 'Deep Espresso', hex: '#382B24' },
  { name: 'Lavender Fog', hex: '#E4DCF2' },
  { name: 'Vintage Yellow', hex: '#EFE0B9' },
];

export const FRAME_ARCHETYPES: Array<{
  id: FrameArchetype;
  label: string;
  tag: string;
}> = [
  { id: 'instax-mini', label: 'Instax Mini', tag: 'Tall Chin' },
  { id: 'instax-square', label: 'Instax Square', tag: 'SQ6' },
  { id: 'instax-wide', label: 'Instax Wide', tag: 'Wide' },
  { id: 'polaroid', label: 'Polaroid 600', tag: 'Classic' },
  { id: 'film-35mm', label: '35mm Film', tag: 'Sprockets' },
  { id: 'torn-paper', label: 'Torn Paper', tag: 'Deckled' },
  { id: 'gallery-mat', label: 'Gallery Mat', tag: 'Muse' },
  { id: 'minimal', label: 'Clean Border', tag: 'Minimal' },
  { id: 'none', label: 'Borderless', tag: 'Raw' },
];

export function createFramePreset(archetype: FrameArchetype = 'instax-mini'): FrameConfig {
  const base: FrameConfig = {
    archetype,
    borderTop: 0.08,
    borderSide: 0.08,
    borderBottom: 0.28,
    outerRadius: 10,
    innerRadius: 3,
    fillKind: 'solid',
    color: '#FAF8F3',
    color2: '#EADBC8',
    gradientAngle: 145,
    pattern: 'none',
    finish: 'matte',
    innerBevel: 0.45,
    shadow: {
      enabled: true,
      blur: 32,
      offsetX: 0,
      offsetY: 16,
      opacity: 0.28,
      color: '#1F160E',
    },
    chinCaption: {
      enabled: false,
      text: 'golden hour memory',
      fontFamily: "'Caveat', cursive",
      color: '#342B24',
      size: 36,
      align: 'center',
    },
    dateStamp: {
      enabled: false,
      text: formatRetroDate(),
      style: 'quartz-led',
      color: '#FF7B29',
      position: 'photo-br',
    },
    deckleSeed: 42,
    filmCode: 'FUJI 400 · 36A',
  };

  switch (archetype) {
    case 'instax-mini':
      return { ...base, borderTop: 0.085, borderSide: 0.085, borderBottom: 0.30, outerRadius: 12, finish: 'glossy' };
    case 'instax-square':
      return { ...base, borderTop: 0.075, borderSide: 0.075, borderBottom: 0.24, outerRadius: 10, finish: 'glossy' };
    case 'instax-wide':
      return { ...base, borderTop: 0.06, borderSide: 0.065, borderBottom: 0.21, outerRadius: 10, finish: 'glossy' };
    case 'polaroid':
      return {
        ...base,
        borderTop: 0.07,
        borderSide: 0.07,
        borderBottom: 0.29,
        outerRadius: 5,
        innerRadius: 2,
        color: '#F5F0E4',
        finish: 'aged',
        innerBevel: 0.65,
      };
    case 'film-35mm':
      return {
        ...base,
        borderTop: 0.14,
        borderSide: 0.055,
        borderBottom: 0.14,
        outerRadius: 4,
        innerRadius: 6,
        color: '#171618',
        finish: 'matte',
        innerBevel: 0.2,
        chinCaption: { ...base.chinCaption, color: '#F2C16B' },
      };
    case 'torn-paper':
      return {
        ...base,
        borderTop: 0.09,
        borderSide: 0.09,
        borderBottom: 0.14,
        outerRadius: 0,
        innerRadius: 0,
        color: '#F6F0E4',
        finish: 'linen',
        innerBevel: 0.1,
      };
    case 'gallery-mat':
      return {
        ...base,
        borderTop: 0.15,
        borderSide: 0.15,
        borderBottom: 0.18,
        outerRadius: 2,
        innerRadius: 0,
        color: '#FBF9F4',
        finish: 'linen',
        innerBevel: 0.85,
      };
    case 'minimal':
      return {
        ...base,
        borderTop: 0.035,
        borderSide: 0.035,
        borderBottom: 0.035,
        outerRadius: 14,
        innerRadius: 10,
        innerBevel: 0,
      };
    case 'none':
      return {
        ...base,
        borderTop: 0,
        borderSide: 0,
        borderBottom: 0,
        outerRadius: 10,
        innerRadius: 10,
        innerBevel: 0,
        shadow: { ...base.shadow, enabled: false },
      };
  }
}

export interface FxCatalogEntry {
  type: FxType;
  label: string;
  category: FxCategory;
  shortDesc: string;
  supportsOrigin?: boolean;
  supportsTapPoints?: boolean;
  variants?: Array<{ id: string; label: string }>;
}

export const FX_CATALOG: FxCatalogEntry[] = [
  // Magical & Celestial
  {
    type: 'starburst',
    label: 'Starburst / Glints',
    category: 'magical',
    shortDesc: 'Highlight-reactive & tap-placed kira-kira sparkles',
    supportsTapPoints: true,
    variants: [
      { id: '4-point', label: '4-Pt Glint' },
      { id: '6-point', label: '6-Pt Star' },
      { id: '8-point', label: '8-Pt Prism' },
    ],
  },
  {
    type: 'fairy-dust',
    label: 'Fairy Dust',
    category: 'magical',
    shortDesc: 'Shimmering floating stardust & iridescent trails',
    variants: [
      { id: 'gold', label: 'Gold Dust' },
      { id: 'iridescent', label: 'Iridescent' },
      { id: 'celestial', label: 'Moonlight' },
    ],
  },
  {
    type: 'bokeh',
    label: 'Dreamy Bokeh',
    category: 'magical',
    shortDesc: 'Soft glowing depth-of-field light orbs',
    variants: [
      { id: 'circle', label: 'Soft Orbs' },
      { id: 'star', label: 'Stars' },
      { id: 'heart', label: 'Hearts' },
      { id: 'hex', label: 'Aperture Hex' },
    ],
  },
  {
    type: 'ethereal-glow',
    label: 'Ethereal Aura',
    category: 'magical',
    shortDesc: 'Dreamy highlight bloom & magical halo diffusion',
    supportsOrigin: true,
    variants: [
      { id: 'bloom', label: 'Dream Bloom' },
      { id: 'aura', label: 'Radial Aura' },
      { id: 'halo', label: 'Soft Halo' },
    ],
  },
  {
    type: 'prism-flare',
    label: 'Prism Flare',
    category: 'magical',
    shortDesc: 'Draggable rainbow refraction & anamorphic streaks',
    supportsOrigin: true,
    variants: [
      { id: 'rainbow', label: 'Prism Arc' },
      { id: 'anamorphic', label: 'Cinema Streak' },
      { id: 'crystal', label: 'Crystal Flare' },
    ],
  },

  // Elemental & Atmospheric
  {
    type: 'fire-wisps',
    label: 'Fire & Flame Wisps',
    category: 'elemental',
    shortDesc: 'Animated rising flames, rim fire & heat glow',
    supportsOrigin: true,
    variants: [
      { id: 'bottom', label: 'Rising Edge' },
      { id: 'radial', label: 'Spell Core' },
      { id: 'border', label: 'Flame Frame' },
    ],
  },
  {
    type: 'embers-ash',
    label: 'Embers & Ash',
    category: 'elemental',
    shortDesc: 'Glowing sparks + tumbling dark ash flakes',
    supportsTapPoints: true,
    variants: [
      { id: 'amber', label: 'Phoenix Fire' },
      { id: 'arcane-blue', label: 'Arcane Blue' },
      { id: 'magenta', label: 'Witchfire' },
      { id: 'ash-heavy', label: 'Charcoal Ash' },
    ],
  },
  {
    type: 'atmosphere',
    label: 'Mist, Petals & Snow',
    category: 'elemental',
    shortDesc: 'Soft drifting fog, sakura petals, or winter snow',
    variants: [
      { id: 'mist', label: 'Soft Mist' },
      { id: 'petals', label: 'Sakura Petals' },
      { id: 'snow', label: 'Snowflakes' },
    ],
  },

  // Analog & Optical
  {
    type: 'light-leak',
    label: 'Light Leak',
    category: 'analog',
    shortDesc: 'Draggable analog film light burn & warm streaks',
    supportsOrigin: true,
    variants: [
      { id: 'warm-edge', label: 'Warm Burn' },
      { id: 'prism-band', label: 'Dual Band' },
      { id: 'corner-wash', label: 'Corner Wash' },
    ],
  },
  {
    type: 'film-grade',
    label: 'Instax & Film Grade',
    category: 'analog',
    shortDesc: 'Instant film color profiles & tone grading sliders',
    variants: [
      { id: 'instax-soft', label: 'Instax Soft' },
      { id: 'classic-chrome', label: 'Classic Chrome' },
      { id: 'warm-polaroid', label: 'Warm Polaroid' },
      { id: 'pastel-dream', label: 'Pastel Dream' },
      { id: 'cinestill', label: 'CineStill 800T' },
      { id: 'moody-noir', label: 'Moody Noir' },
      { id: 'golden-hour', label: 'Golden Hour' },
    ],
  },
  {
    type: 'film-grain',
    label: 'Film Grain',
    category: 'analog',
    shortDesc: 'Organic analog silver-halide grain texture',
    variants: [
      { id: 'fine', label: 'ISO 200 Fine' },
      { id: 'medium', label: 'ISO 800 Classic' },
      { id: 'coarse', label: 'ISO 3200 Grit' },
    ],
  },
  {
    type: 'halation',
    label: 'Film Halation',
    category: 'analog',
    shortDesc: 'Warm crimson highlight bleed like 35mm cinema film',
  },
  {
    type: 'vignette',
    label: 'Lens Vignette',
    category: 'analog',
    shortDesc: 'Soft toy-camera edge falloff',
  },
  {
    type: 'dust-scratches',
    label: 'Dust & Scratches',
    category: 'analog',
    shortDesc: 'Subtle vintage negative specks & emulsion hair',
  },
];

export function createFxLayer(type: FxType): FxLayer {
  const entry = FX_CATALOG.find((e) => e.type === type);
  const seed = Math.floor(Math.random() * 9000) + 1000;
  const base: FxLayer = {
    id: uid('fx'),
    type,
    name: entry?.label ?? type,
    enabled: true,
    intensity: 0.78,
    blendMode: 'screen',
    seed,
    color: '#FFE7A8',
    color2: '#FF7A38',
    density: 0.55,
    size: 0.5,
    angle: 35,
    glow: 0.65,
    threshold: 0.68,
    speed: 1,
    originX: 0.82,
    originY: 0.18,
    variant: entry?.variants?.[0]?.id ?? 'default',
    manualPoints: [],
  };

  switch (type) {
    case 'starburst':
      return {
        ...base,
        intensity: 0.88,
        blendMode: 'screen',
        color: '#FFF7DC',
        color2: '#A8D8FF',
        density: 0.52,
        size: 0.55,
        angle: 18,
        glow: 0.75,
        threshold: 0.66,
        variant: '4-point',
      };
    case 'fairy-dust':
      return {
        ...base,
        intensity: 0.85,
        blendMode: 'lighter',
        color: '#FFE9A3',
        color2: '#D8B4FE',
        density: 0.62,
        size: 0.45,
        angle: 280,
        glow: 0.8,
        variant: 'iridescent',
      };
    case 'bokeh':
      return {
        ...base,
        intensity: 0.62,
        blendMode: 'screen',
        color: '#FFD79A',
        color2: '#F9A8D4',
        density: 0.48,
        size: 0.58,
        glow: 0.7,
        variant: 'circle',
      };
    case 'ethereal-glow':
      return {
        ...base,
        intensity: 0.58,
        blendMode: 'screen',
        color: '#FFEBD0',
        color2: '#D8B4FE',
        size: 0.65,
        glow: 0.8,
        originX: 0.5,
        originY: 0.42,
        variant: 'bloom',
      };
    case 'prism-flare':
      return {
        ...base,
        intensity: 0.76,
        blendMode: 'screen',
        color: '#FFD166',
        color2: '#7DD3FC',
        size: 0.62,
        angle: 32,
        originX: 0.78,
        originY: 0.22,
        variant: 'rainbow',
      };
    case 'fire-wisps':
      return {
        ...base,
        intensity: 0.84,
        blendMode: 'screen',
        color: '#FF7B29',
        color2: '#FFE066',
        density: 0.64,
        size: 0.58,
        angle: 270,
        glow: 0.82,
        originX: 0.5,
        originY: 0.92,
        variant: 'bottom',
      };
    case 'embers-ash':
      return {
        ...base,
        intensity: 0.9,
        blendMode: 'source-over', // renders both dark ash flakes & additive glowing embers properly!
        color: '#FF8429',
        color2: '#FFE38E',
        density: 0.65,
        size: 0.5,
        angle: 255,
        glow: 0.85,
        variant: 'amber',
      };
    case 'atmosphere':
      return {
        ...base,
        intensity: 0.58,
        blendMode: 'screen',
        color: '#F8DDE6',
        color2: '#FFFFFF',
        density: 0.5,
        size: 0.5,
        angle: 115,
        variant: 'petals',
      };
    case 'light-leak':
      return {
        ...base,
        intensity: 0.72,
        blendMode: 'screen',
        color: '#FF6A2B',
        color2: '#FFB84D',
        size: 0.68,
        angle: 22,
        originX: 0.92,
        originY: 0.35,
        variant: 'warm-edge',
      };
    case 'film-grade':
      return {
        ...base,
        intensity: 0.85,
        blendMode: 'source-over',
        variant: 'instax-soft',
        tone: {
          exposure: 0.04,
          contrast: 0.06,
          warmth: 0.14,
          tint: 0.02,
          saturation: -0.05,
          fade: 0.14,
        },
      };
    case 'film-grain':
      return {
        ...base,
        intensity: 0.36,
        blendMode: 'overlay',
        size: 0.42,
        variant: 'medium',
      };
    case 'halation':
      return {
        ...base,
        intensity: 0.56,
        blendMode: 'screen',
        color: '#FF4B2B',
        color2: '#FF9E5E',
        size: 0.55,
        threshold: 0.72,
      };
    case 'vignette':
      return {
        ...base,
        intensity: 0.45,
        blendMode: 'source-over',
        color: '#140E0A',
        size: 0.52,
      };
    case 'dust-scratches':
      return {
        ...base,
        intensity: 0.42,
        blendMode: 'screen',
        color: '#F5EFE2',
        density: 0.45,
        size: 0.45,
      };
  }
}

export const STARTER_FX_RECIPES: SavedFxRecipe[] = [
  {
    id: 'recipe_phoenix',
    name: 'Phoenix Fire & Ash',
    createdAt: 1700000001000,
    fx: [
      { ...createFxLayer('fire-wisps'), id: 'r_fw', intensity: 0.78, variant: 'bottom' },
      { ...createFxLayer('embers-ash'), id: 'r_ea', intensity: 0.92, density: 0.7, variant: 'amber' },
      { ...createFxLayer('light-leak'), id: 'r_ll', intensity: 0.45, originX: 0.15, originY: 0.82 },
    ],
  },
  {
    id: 'recipe_kirakira',
    name: 'Kira-Kira Starlight',
    createdAt: 1700000002000,
    fx: [
      { ...createFxLayer('starburst'), id: 'r_sb', intensity: 0.92, variant: '4-point', density: 0.6 },
      { ...createFxLayer('fairy-dust'), id: 'r_fd', intensity: 0.65, variant: 'iridescent' },
      { ...createFxLayer('ethereal-glow'), id: 'r_eg', intensity: 0.42, variant: 'bloom' },
    ],
  },
  {
    id: 'recipe_arcane',
    name: 'Arcane Blue Embers',
    createdAt: 1700000003000,
    fx: [
      {
        ...createFxLayer('fire-wisps'),
        id: 'r_afw',
        color: '#38BDF8',
        color2: '#C084FC',
        intensity: 0.72,
        variant: 'radial',
        originX: 0.5,
        originY: 0.62,
      },
      {
        ...createFxLayer('embers-ash'),
        id: 'r_aea',
        color: '#60A5FA',
        color2: '#E0F2FE',
        variant: 'arcane-blue',
        density: 0.68,
      },
      { ...createFxLayer('starburst'), id: 'r_asb', color: '#E0F2FE', color2: '#A78BFA', density: 0.45 },
    ],
  },
  {
    id: 'recipe_golden_film',
    name: 'Golden Instax Leak',
    createdAt: 1700000004000,
    fx: [
      { ...createFxLayer('film-grade'), id: 'r_fg', variant: 'golden-hour' },
      { ...createFxLayer('light-leak'), id: 'r_gll', intensity: 0.74, originX: 0.88, originY: 0.28 },
      { ...createFxLayer('film-grain'), id: 'r_ggr', intensity: 0.32 },
    ],
  },
];

export const STICKER_CATALOG: Array<{
  kind: StickerKind;
  label: string;
  defaultW: number;
  defaultH: number;
  defaultTint: string;
  defaultText?: string;
}> = [
  { kind: 'washi-kraft', label: 'Kraft Washi', defaultW: 260, defaultH: 68, defaultTint: '#D8B98A' },
  { kind: 'washi-cream', label: 'Cream Tape', defaultW: 250, defaultH: 64, defaultTint: '#F2E7D3' },
  { kind: 'washi-coral', label: 'Coral Washi', defaultW: 250, defaultH: 64, defaultTint: '#E07A5F' },
  { kind: 'washi-sage', label: 'Sage Washi', defaultW: 250, defaultH: 64, defaultTint: '#8FA992' },
  { kind: 'washi-grid', label: 'Grid Washi', defaultW: 260, defaultH: 66, defaultTint: '#E9DFCE' },
  { kind: 'masking-tape', label: 'Masking Tape', defaultW: 230, defaultH: 72, defaultTint: '#E8DEC3' },
  { kind: 'paper-clip', label: 'Paper Clip', defaultW: 96, defaultH: 184, defaultTint: '#4A433D' },
  { kind: 'photo-corners', label: 'Photo Corner', defaultW: 110, defaultH: 110, defaultTint: '#2B2420' },
  { kind: 'film-sprocket', label: 'Film Strip', defaultW: 520, defaultH: 88, defaultTint: '#1D1B1E' },
  { kind: 'hand-arrow', label: 'Hand Arrow', defaultW: 190, defaultH: 110, defaultTint: '#2E251F' },
  { kind: 'sparkle-doodle', label: 'Star Doodle', defaultW: 150, defaultH: 150, defaultTint: '#E59838' },
  { kind: 'heart-stamp', label: 'Ink Heart', defaultW: 130, defaultH: 130, defaultTint: '#D95D39' },
  { kind: 'film-badge', label: 'Film Roll Tag', defaultW: 240, defaultH: 84, defaultTint: '#D95D39', defaultText: 'ISO 400 · EXP 36' },
  { kind: 'date-led', label: 'LED Date', defaultW: 280, defaultH: 72, defaultTint: '#FF7A26', defaultText: formatRetroDate() },
];

export function createDefaultBackground(): CanvasBackground {
  return {
    kind: 'texture',
    color: '#F1EAE0',
    color2: '#DDD1BF',
    gradientAngle: 135,
    texture: 'paper',
    photoBlur: 24,
    photoTint: '#261C15',
    photoOpacity: 0.35,
  };
}

// Gorgeous built-in SVG sample photography so users see real Instax & magical FX immediately
// and can replace any image with their own gallery/camera photo in one tap.
export type DemoSceneId = 'campfire' | 'sunset' | 'neon' | 'meadow' | 'coast';

export function createDemoPhotoUri(scene: DemoSceneId): string {
  const scenes: Record<DemoSceneId, string> = {
    campfire: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
      <defs>
        <linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#111526"/><stop offset="52%" stop-color="#2B213A"/><stop offset="100%" stop-color="#7A3422"/>
        </linearGradient>
        <radialGradient id="f" cx="50%" cy="74%" r="48%">
          <stop offset="0%" stop-color="#FFF5C0"/><stop offset="35%" stop-color="#FF9736" stop-opacity="0.85"/><stop offset="100%" stop-color="#FF5412" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#s)"/>
      <circle cx="170" cy="180" r="3" fill="#FFF7D6"/><circle cx="620" cy="140" r="2.5" fill="#FFF7D6"/><circle cx="480" cy="210" r="2" fill="#FFF7D6"/>
      <circle cx="650" cy="240" r="42" fill="#FCEFD2" opacity="0.88"/>
      <path d="M0 640 L180 470 L370 610 L580 430 L800 620 L800 1000 L0 1000 Z" fill="#17121E"/>
      <path d="M0 740 Q240 690 420 755 T800 730 L800 1000 L0 1000 Z" fill="#1E1314"/>
      <rect width="800" height="1000" fill="url(#f)"/>
      <path d="M350 860 Q395 690 410 610 Q445 710 462 860 Z" fill="#FFAA3B" opacity="0.92"/>
      <path d="M376 860 Q405 740 412 690 Q432 760 442 860 Z" fill="#FFF5C2"/>
      <rect x="310" y="852" width="190" height="22" rx="10" transform="rotate(-7 400 860)" fill="#3B231A"/>
      <rect x="310" y="852" width="190" height="22" rx="10" transform="rotate(9 400 860)" fill="#2C1A14"/>
    </svg>`,
    sunset: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stop-color="#3C2B54"/><stop offset="42%" stop-color="#C95E63"/><stop offset="72%" stop-color="#F4A261"/><stop offset="100%" stop-color="#FDE2B8"/>
        </linearGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#g)"/>
      <circle cx="420" cy="520" r="118" fill="#FFF4CF" opacity="0.95"/>
      <ellipse cx="420" cy="790" rx="220" ry="26" fill="#FFE6AE" opacity="0.5"/>
      <path d="M0 640 Q180 570 360 635 T800 610 L800 1000 L0 1000 Z" fill="#321F35" opacity="0.88"/>
      <path d="M0 730 Q260 700 500 750 T800 720 L800 1000 L0 1000 Z" fill="#1C1422"/>
    </svg>`,
    neon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
      <defs>
        <linearGradient id="n" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0D1024"/><stop offset="55%" stop-color="#22173B"/><stop offset="100%" stop-color="#3D1C42"/>
        </linearGradient>
        <radialGradient id="p" cx="72%" cy="32%" r="42%"><stop offset="0%" stop-color="#FF66B3"/><stop offset="100%" stop-color="#FF66B3" stop-opacity="0"/></radialGradient>
        <radialGradient id="c" cx="28%" cy="56%" r="44%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#n)"/>
      <rect width="800" height="1000" fill="url(#p)" opacity="0.65"/>
      <rect width="800" height="1000" fill="url(#c)" opacity="0.6"/>
      <rect x="90" y="210" width="160" height="580" fill="#141326" opacity="0.85"/>
      <rect x="530" y="150" width="190" height="640" fill="#111022" opacity="0.88"/>
      <rect x="560" y="240" width="120" height="22" rx="11" fill="#FF8AD4"/>
      <rect x="120" y="340" width="90" height="18" rx="9" fill="#7DD3FC"/>
      <circle cx="410" cy="480" r="14" fill="#FFF6D6"/>
      <circle cx="350" cy="540" r="10" fill="#FF8AD4"/>
      <circle cx="480" cy="590" r="12" fill="#7DD3FC"/>
      <path d="M0 780 L800 780 L800 1000 L0 1000 Z" fill="#0B0B17"/>
      <ellipse cx="410" cy="870" rx="180" ry="20" fill="#FF8AD4" opacity="0.28"/>
    </svg>`,
    meadow: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
      <defs>
        <linearGradient id="m" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#A7C8DE"/><stop offset="48%" stop-color="#F6DFBE"/><stop offset="100%" stop-color="#9EB584"/>
        </linearGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#m)"/>
      <circle cx="620" cy="230" r="88" fill="#FFF9E3" opacity="0.92"/>
      <path d="M0 590 Q240 500 500 570 T800 540 L800 1000 L0 1000 Z" fill="#6F8C58"/>
      <path d="M0 700 Q290 640 550 720 T800 690 L800 1000 L0 1000 Z" fill="#465E3B"/>
      <circle cx="190" cy="760" r="12" fill="#FFF4CC"/><circle cx="310" cy="820" r="10" fill="#FFD9A8"/>
      <circle cx="520" cy="790" r="13" fill="#FFF4CC"/><circle cx="660" cy="850" r="11" fill="#FDE0B6"/>
    </svg>`,
    coast: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
      <defs>
        <linearGradient id="k" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F7D4B6"/><stop offset="42%" stop-color="#E7A58F"/><stop offset="44%" stop-color="#567C92"/><stop offset="100%" stop-color="#274759"/>
        </linearGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#k)"/>
      <circle cx="390" cy="360" r="86" fill="#FFF6DC" opacity="0.9"/>
      <path d="M0 740 Q250 700 470 760 T800 730 L800 1000 L0 1000 Z" fill="#E3C7A3"/>
      <path d="M0 742 Q250 704 470 764 T800 734 L800 765 Q470 795 250 738 L0 770 Z" fill="#FFFDF7" opacity="0.72"/>
    </svg>`,
  };
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(scenes[scene])}`;
}

export interface StudioTemplate {
  id: string;
  name: string;
  category: 'carousel' | 'collage';
  subtitle: string;
  slideCount: number;
  aspectRatio: AspectRatioId;
  previewBg: string;
  accent: string;
  build: () => StudioProject;
}

function makePhotoLayer(
  overrides: Partial<PhotoLayer> & { x: number; y: number; width: number; height: number }
): PhotoLayer {
  return {
    id: uid('photo'),
    type: 'photo',
    name: overrides.name ?? 'Instax Photo',
    src: overrides.src ?? createDemoPhotoUri('sunset'),
    x: overrides.x,
    y: overrides.y,
    width: overrides.width,
    height: overrides.height,
    rotation: overrides.rotation ?? 0,
    opacity: overrides.opacity ?? 1,
    locked: false,
    visible: true,
    zIndex: overrides.zIndex ?? 1,
    innerCrop: overrides.innerCrop ?? { offsetX: 0, offsetY: 0, scale: 1, rotation: 0 },
    frame: overrides.frame ?? createFramePreset('instax-mini'),
    fx: overrides.fx ?? [],
    placeholderLabel: overrides.placeholderLabel,
  };
}

export function createBlankProject(
  mode: ProjectMode,
  aspectRatio: AspectRatioId = '4:5',
  slideCount = mode === 'carousel' ? 3 : 1,
  initialPhotoSrc?: string
): StudioProject {
  const dim = ASPECT_DIMENSIONS[aspectRatio];
  const now = Date.now();
  const layers: CanvasLayer[] = [];

  if (mode === 'quick' || initialPhotoSrc) {
    const photoW = Math.round(dim.w * 0.66);
    const photoH = Math.round(photoW * 1.18);
    layers.push(
      makePhotoLayer({
        name: 'Hero Instax',
        src: initialPhotoSrc || createDemoPhotoUri('campfire'),
        x: dim.w * 0.5,
        y: dim.h * 0.48,
        width: photoW,
        height: photoH,
        rotation: -1.5,
        zIndex: 1,
        frame: {
          ...createFramePreset('instax-mini'),
          chinCaption: {
            enabled: true,
            text: 'midnight sparks ✨',
            fontFamily: "'Caveat', cursive",
            color: '#342B24',
            size: 46,
            align: 'center',
          },
          dateStamp: {
            enabled: true,
            text: formatRetroDate(),
            style: 'quartz-led',
            color: '#FF7B29',
            position: 'photo-br',
          },
        },
        fx: [
          { ...createFxLayer('starburst'), density: 0.55, intensity: 0.85 },
          { ...createFxLayer('light-leak'), intensity: 0.48, originX: 0.88, originY: 0.2 },
        ],
      })
    );
  }

  return {
    id: uid('proj'),
    name: mode === 'carousel' ? 'Seamless Carousel' : mode === 'quick' ? 'Quick Instax' : 'Instax Collage',
    mode,
    aspectRatio,
    slideCount: Math.max(1, Math.min(10, slideCount)),
    background: createDefaultBackground(),
    layers,
    globalFx: [],
    animationDurationSec: 4,
    createdAt: now,
    updatedAt: now,
  };
}

export const STARTER_TEMPLATES: StudioTemplate[] = [
  {
    id: 'tpl_scrl_film_diary',
    name: 'Film Diary Strip',
    category: 'carousel',
    subtitle: '3-slide seamless SCRL journey',
    slideCount: 3,
    aspectRatio: '4:5',
    previewBg: '#EFE7DA',
    accent: '#D95D39',
    build: () => {
      const now = Date.now();
      return {
        id: uid('proj'),
        name: 'Film Diary Strip',
        mode: 'carousel',
        aspectRatio: '4:5',
        slideCount: 3,
        background: { ...createDefaultBackground(), kind: 'texture', color: '#F2ECE1', texture: 'paper' },
        layers: [
          makePhotoLayer({
            name: 'Cover Print',
            src: createDemoPhotoUri('sunset'),
            x: 520,
            y: 710,
            width: 620,
            height: 730,
            rotation: -3,
            zIndex: 1,
            frame: {
              ...createFramePreset('instax-mini'),
              chinCaption: { enabled: true, text: 'chasing dusk', fontFamily: "'Caveat', cursive", color: '#332922', size: 48, align: 'center' },
            },
            fx: [{ ...createFxLayer('light-leak'), intensity: 0.62, originX: 0.88, originY: 0.25 }],
          }),
          // Spans right across Slide 1 -> Slide 2 seam (x = 1080)!
          makePhotoLayer({
            name: 'Seam Bridge Print',
            src: createDemoPhotoUri('coast'),
            x: 1120,
            y: 830,
            width: 540,
            height: 540,
            rotation: 4.5,
            zIndex: 3,
            frame: createFramePreset('instax-square'),
            fx: [{ ...createFxLayer('starburst'), density: 0.5, intensity: 0.8 }],
          }),
          makePhotoLayer({
            name: 'Mid Story',
            src: createDemoPhotoUri('meadow'),
            x: 1700,
            y: 520,
            width: 640,
            height: 460,
            rotation: -2.5,
            zIndex: 2,
            frame: {
              ...createFramePreset('instax-wide'),
              chinCaption: { enabled: true, text: 'golden fields', fontFamily: "'Special Elite', monospace", color: '#3D322A', size: 30, align: 'left' },
            },
          }),
          // Spans Slide 2 -> Slide 3 seam (x = 2160)!
          makePhotoLayer({
            name: 'Campfire Finale',
            src: createDemoPhotoUri('campfire'),
            x: 2420,
            y: 680,
            width: 680,
            height: 780,
            rotation: 2.5,
            zIndex: 4,
            frame: {
              ...createFramePreset('polaroid'),
              color: '#FAF3E6',
              chinCaption: { enabled: true, text: 'night embers', fontFamily: "'Caveat', cursive", color: '#2F251E', size: 52, align: 'center' },
            },
            fx: [
              { ...createFxLayer('embers-ash'), intensity: 0.88, density: 0.65 },
              { ...createFxLayer('fire-wisps'), intensity: 0.65 },
            ],
          }),
          {
            id: uid('sticker'),
            type: 'sticker',
            name: 'Kraft Tape',
            stickerKind: 'washi-kraft',
            tint: '#D8B98A',
            x: 420,
            y: 230,
            width: 280,
            height: 70,
            rotation: -14,
            opacity: 0.9,
            locked: false,
            visible: true,
            zIndex: 6,
          },
          {
            id: uid('sticker'),
            type: 'sticker',
            name: 'Film Strip Edge',
            stickerKind: 'film-sprocket',
            tint: '#1D1B1E',
            x: 1620,
            y: 1180,
            width: 1180,
            height: 92,
            rotation: 0,
            opacity: 0.88,
            locked: false,
            visible: true,
            zIndex: 5,
          },
          {
            id: uid('text'),
            type: 'text',
            name: 'Title Note',
            text: 'WEEKEND ROLL · 01',
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: 34,
            color: '#4B3E33',
            backgroundColor: '#FAF5EB',
            backgroundPadding: 16,
            align: 'left',
            letterSpacing: 4,
            lineHeight: 1.2,
            shadow: false,
            x: 340,
            y: 104,
            width: 540,
            height: 74,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            zIndex: 7,
          },
        ],
        globalFx: [{ ...createFxLayer('film-grain'), intensity: 0.24 }],
        animationDurationSec: 4,
        createdAt: now,
        updatedAt: now,
      };
    },
  },
  {
    id: 'tpl_scrl_ember_nights',
    name: 'Ember & Starlight',
    category: 'carousel',
    subtitle: '4-slide darkroom magical carousel',
    slideCount: 4,
    aspectRatio: '4:5',
    previewBg: '#19161D',
    accent: '#FF8429',
    build: () => {
      const now = Date.now();
      return {
        id: uid('proj'),
        name: 'Ember & Starlight',
        mode: 'carousel',
        aspectRatio: '4:5',
        slideCount: 4,
        background: {
          ...createDefaultBackground(),
          kind: 'gradient',
          color: '#17141D',
          color2: '#2B1B24',
          gradientAngle: 120,
        },
        layers: [
          makePhotoLayer({
            name: 'Slide 1 Hero',
            src: createDemoPhotoUri('campfire'),
            x: 610,
            y: 690,
            width: 680,
            height: 820,
            rotation: -2,
            zIndex: 1,
            frame: { ...createFramePreset('film-35mm'), color: '#141316' },
            fx: [{ ...createFxLayer('fire-wisps'), intensity: 0.72 }],
          }),
          makePhotoLayer({
            name: 'Seam Neon',
            src: createDemoPhotoUri('neon'),
            x: 1480,
            y: 590,
            width: 720,
            height: 840,
            rotation: 3,
            zIndex: 2,
            frame: { ...createFramePreset('instax-mini'), color: '#1F1D24', finish: 'matte' },
            fx: [{ ...createFxLayer('starburst'), intensity: 0.9, density: 0.65 }],
          }),
          makePhotoLayer({
            name: 'Dusk Bridge',
            src: createDemoPhotoUri('sunset'),
            x: 2450,
            y: 740,
            width: 700,
            height: 680,
            rotation: -4,
            zIndex: 3,
            frame: { ...createFramePreset('instax-square'), color: '#FAF6EE' },
            fx: [{ ...createFxLayer('prism-flare'), intensity: 0.75 }],
          }),
          makePhotoLayer({
            name: 'Closing Glow',
            src: createDemoPhotoUri('coast'),
            x: 3680,
            y: 660,
            width: 700,
            height: 820,
            rotation: 2,
            zIndex: 4,
            frame: {
              ...createFramePreset('instax-mini'),
              color: '#FAF6EE',
              chinCaption: { enabled: true, text: 'afterglow', fontFamily: "'Instrument Serif', Georgia, serif", color: '#241D18', size: 54, align: 'center' },
            },
          }),
          {
            id: uid('text'),
            type: 'text',
            name: 'Editorial Heading',
            text: 'After Dark',
            fontFamily: "'Instrument Serif', Georgia, serif",
            fontSize: 120,
            color: '#FFF4E2',
            backgroundColor: '',
            backgroundPadding: 0,
            align: 'left',
            letterSpacing: 2,
            lineHeight: 1.05,
            shadow: true,
            x: 1120,
            y: 190,
            width: 680,
            height: 150,
            rotation: 0,
            opacity: 0.95,
            locked: false,
            visible: true,
            zIndex: 6,
          },
        ],
        globalFx: [
          { ...createFxLayer('embers-ash'), intensity: 0.85, density: 0.55 },
          { ...createFxLayer('starburst'), intensity: 0.72, density: 0.35 },
        ],
        animationDurationSec: 5,
        createdAt: now,
        updatedAt: now,
      };
    },
  },
  {
    id: 'tpl_scrl_torn_zine',
    name: 'Torn-Paper Zine',
    category: 'carousel',
    subtitle: '3-slide editorial scrapbook spread',
    slideCount: 3,
    aspectRatio: '4:5',
    previewBg: '#E6DDD0',
    accent: '#4D745B',
    build: () => {
      const now = Date.now();
      return {
        id: uid('proj'),
        name: 'Torn-Paper Zine',
        mode: 'carousel',
        aspectRatio: '4:5',
        slideCount: 3,
        background: { ...createDefaultBackground(), kind: 'texture', color: '#E8DFD1', texture: 'linen' },
        layers: [
          makePhotoLayer({
            name: 'Torn Cover',
            src: createDemoPhotoUri('meadow'),
            x: 560,
            y: 675,
            width: 720,
            height: 860,
            rotation: -2,
            zIndex: 1,
            frame: createFramePreset('torn-paper'),
          }),
          makePhotoLayer({
            name: 'Seam Gallery',
            src: createDemoPhotoUri('coast'),
            x: 1560,
            y: 610,
            width: 760,
            height: 760,
            rotation: 1.5,
            zIndex: 2,
            frame: createFramePreset('gallery-mat'),
          }),
          makePhotoLayer({
            name: 'Final Tear',
            src: createDemoPhotoUri('sunset'),
            x: 2660,
            y: 710,
            width: 700,
            height: 820,
            rotation: -3,
            zIndex: 3,
            frame: createFramePreset('torn-paper'),
            fx: [{ ...createFxLayer('light-leak'), intensity: 0.55 }],
          }),
          {
            id: uid('sticker'),
            type: 'sticker',
            name: 'Sage Washi',
            stickerKind: 'washi-sage',
            tint: '#8FA992',
            x: 1080,
            y: 340,
            width: 300,
            height: 70,
            rotation: 12,
            opacity: 0.92,
            locked: false,
            visible: true,
            zIndex: 5,
          },
          {
            id: uid('sticker'),
            type: 'sticker',
            name: 'Paper Clip',
            stickerKind: 'paper-clip',
            tint: '#3D352E',
            x: 2350,
            y: 260,
            width: 96,
            height: 184,
            rotation: -10,
            opacity: 0.95,
            locked: false,
            visible: true,
            zIndex: 6,
          },
        ],
        globalFx: [{ ...createFxLayer('atmosphere'), variant: 'petals', intensity: 0.52 }],
        animationDurationSec: 4,
        createdAt: now,
        updatedAt: now,
      };
    },
  },
  {
    id: 'tpl_collage_trio',
    name: 'Scrapbook Trio',
    category: 'collage',
    subtitle: '3 overlapping taped Instax prints',
    slideCount: 1,
    aspectRatio: '4:5',
    previewBg: '#F4EDE2',
    accent: '#D95D39',
    build: () => {
      const now = Date.now();
      return {
        id: uid('proj'),
        name: 'Scrapbook Trio',
        mode: 'collage',
        aspectRatio: '4:5',
        slideCount: 1,
        background: { ...createDefaultBackground(), kind: 'texture', color: '#F2EADF', texture: 'paper' },
        layers: [
          makePhotoLayer({
            name: 'Top Left Instax',
            src: createDemoPhotoUri('sunset'),
            x: 340,
            y: 430,
            width: 440,
            height: 520,
            rotation: -7,
            zIndex: 1,
            frame: createFramePreset('instax-mini'),
          }),
          makePhotoLayer({
            name: 'Top Right Instax',
            src: createDemoPhotoUri('coast'),
            x: 745,
            y: 495,
            width: 440,
            height: 520,
            rotation: 6,
            zIndex: 2,
            frame: createFramePreset('instax-mini'),
          }),
          makePhotoLayer({
            name: 'Bottom Hero Instax',
            src: createDemoPhotoUri('campfire'),
            x: 540,
            y: 920,
            width: 520,
            height: 410,
            rotation: -1.5,
            zIndex: 3,
            frame: {
              ...createFramePreset('instax-wide'),
              chinCaption: { enabled: true, text: 'summer archive', fontFamily: "'Caveat', cursive", color: '#342B24', size: 46, align: 'center' },
            },
            fx: [{ ...createFxLayer('starburst'), intensity: 0.8, density: 0.5 }],
          }),
          {
            id: uid('sticker'),
            type: 'sticker',
            name: 'Coral Tape',
            stickerKind: 'washi-coral',
            tint: '#E07A5F',
            x: 320,
            y: 120,
            width: 240,
            height: 62,
            rotation: -16,
            opacity: 0.88,
            locked: false,
            visible: true,
            zIndex: 5,
          },
          {
            id: uid('sticker'),
            type: 'sticker',
            name: 'Date Stamp',
            stickerKind: 'date-led',
            tint: '#FF7A26',
            text: formatRetroDate(),
            x: 840,
            y: 1240,
            width: 280,
            height: 64,
            rotation: 0,
            opacity: 0.92,
            locked: false,
            visible: true,
            zIndex: 6,
          },
        ],
        globalFx: [{ ...createFxLayer('light-leak'), intensity: 0.38, originX: 0.1, originY: 0.15 }],
        animationDurationSec: 4,
        createdAt: now,
        updatedAt: now,
      };
    },
  },
  {
    id: 'tpl_collage_magic_card',
    name: 'Kira-Kira Poster',
    category: 'collage',
    subtitle: '9:16 Story/Reel with magic glints',
    slideCount: 1,
    aspectRatio: '9:16',
    previewBg: '#1D1827',
    accent: '#A78BFA',
    build: () => {
      const now = Date.now();
      return {
        id: uid('proj'),
        name: 'Kira-Kira Poster',
        mode: 'collage',
        aspectRatio: '9:16',
        slideCount: 1,
        background: {
          ...createDefaultBackground(),
          kind: 'gradient',
          color: '#191426',
          color2: '#3B234A',
          gradientAngle: 165,
        },
        layers: [
          makePhotoLayer({
            name: 'Starlight Print',
            src: createDemoPhotoUri('neon'),
            x: 540,
            y: 910,
            width: 720,
            height: 880,
            rotation: -2,
            zIndex: 2,
            frame: {
              ...createFramePreset('instax-mini'),
              color: '#FAF7F2',
              finish: 'holographic',
              chinCaption: { enabled: true, text: 'electric dreams ✨', fontFamily: "'Caveat', cursive", color: '#2A2233', size: 54, align: 'center' },
            },
            fx: [
              { ...createFxLayer('starburst'), intensity: 0.92, density: 0.62, variant: '6-point' },
              { ...createFxLayer('prism-flare'), intensity: 0.65 },
            ],
          }),
          {
            id: uid('text'),
            type: 'text',
            name: 'Poster Title',
            text: 'STARLIGHT',
            fontFamily: "'Instrument Serif', Georgia, serif",
            fontSize: 112,
            color: '#FFF5E6',
            backgroundColor: '',
            backgroundPadding: 0,
            align: 'center',
            letterSpacing: 12,
            lineHeight: 1,
            shadow: true,
            x: 540,
            y: 230,
            width: 820,
            height: 130,
            rotation: 0,
            opacity: 0.94,
            locked: false,
            visible: true,
            zIndex: 4,
          },
        ],
        globalFx: [
          { ...createFxLayer('fairy-dust'), intensity: 0.85, density: 0.68, variant: 'iridescent' },
          { ...createFxLayer('bokeh'), intensity: 0.55, variant: 'star' },
        ],
        animationDurationSec: 4,
        createdAt: now,
        updatedAt: now,
      };
    },
  },
  {
    id: 'tpl_collage_film_contact',
    name: '35mm Contact Sheet',
    category: 'collage',
    subtitle: '2x2 darkroom film strip grid',
    slideCount: 1,
    aspectRatio: '1:1',
    previewBg: '#161517',
    accent: '#E59838',
    build: () => {
      const now = Date.now();
      const scenes: DemoSceneId[] = ['sunset', 'campfire', 'neon', 'coast'];
      const coords = [
        [305, 310],
        [775, 310],
        [305, 765],
        [775, 765],
      ];
      return {
        id: uid('proj'),
        name: '35mm Contact Sheet',
        mode: 'collage',
        aspectRatio: '1:1',
        slideCount: 1,
        background: { ...createDefaultBackground(), kind: 'texture', color: '#171619', texture: 'dark-grain' },
        layers: scenes.map((scene, idx) =>
          makePhotoLayer({
            name: `Frame ${idx + 1}`,
            src: createDemoPhotoUri(scene),
            x: coords[idx][0],
            y: coords[idx][1],
            width: 390,
            height: 310,
            rotation: 0,
            zIndex: idx + 1,
            frame: { ...createFramePreset('film-35mm'), filmCode: `FRAMME 400 · ${32 + idx}A` },
            fx: [{ ...createFxLayer('film-grade'), variant: 'cinestill', intensity: 0.72 }],
          })
        ),
        globalFx: [{ ...createFxLayer('halation'), intensity: 0.45 }],
        animationDurationSec: 4,
        createdAt: now,
        updatedAt: now,
      };
    },
  },
];
