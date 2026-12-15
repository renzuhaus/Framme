import type {
  AspectRatioId,
  BuiltinSkyId,
  CanvasBackground,
  CanvasLayer,
  ChromaKeyConfig,
  ContactShadowConfig,
  FrameArchetype,
  FrameConfig,
  FxCategory,
  FxLayer,
  FxType,
  LensPerspectiveConfig,
  PhotoLayer,
  ProjectMode,
  SavedFxRecipe,
  SkyReplaceConfig,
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

export function isFrameActive(frame: FrameConfig): boolean {
  return frame.enabled !== false && frame.archetype !== 'none';
}

export function createFramePreset(archetype: FrameArchetype = 'instax-mini'): FrameConfig {
  const base: FrameConfig = {
    enabled: archetype !== 'none',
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
        enabled: false,
        borderTop: 0,
        borderSide: 0,
        borderBottom: 0,
        outerRadius: 0,
        innerRadius: 0,
        innerBevel: 0,
        shadow: { ...base.shadow, enabled: false },
      };
  }
}

export function createDefaultLensFix(): LensPerspectiveConfig {
  return {
    enabled: false,
    distortion: 0,
    tiltX: 0,
    tiltY: 0,
    glareReduce: 0,
    colorMatchWarmth: 0,
    colorMatchExposure: 0,
  };
}

export function createDefaultChromaKey(): ChromaKeyConfig {
  return {
    enabled: false,
    mode: 'chroma',
    keyColor: '#00D146',
    tolerance: 0.26,
    softness: 0.12,
    spillSuppress: 0.5,
  };
}

export function createDefaultSkyReplace(): SkyReplaceConfig {
  return {
    enabled: false,
    skyId: 'golden-sunset',
    horizonY: 0.48,
    feather: 0.22,
    opacity: 0.9,
    warmthBlend: 0.25,
  };
}

export function createDefaultContactShadow(): ContactShadowConfig {
  return {
    enabled: false,
    offsetY: 0.02,
    spreadX: 0.68,
    height: 0.11,
    blur: 24,
    opacity: 0.52,
  };
}

export const BUILTIN_SKIES: Array<{
  id: BuiltinSkyId;
  label: string;
  colors: string[];
  stars?: boolean;
  aurora?: boolean;
  clouds?: boolean;
}> = [
  { id: 'golden-sunset', label: 'Golden Sunset', colors: ['#2C2147', '#C85D60', '#F4A261', '#FDE7BC'], clouds: true },
  { id: 'aurora', label: 'Northern Aurora', colors: ['#071224', '#0E3342', '#174B57', '#0A1629'], stars: true, aurora: true },
  { id: 'milky-way', label: 'Milky Way Night', colors: ['#060814', '#141B38', '#292249', '#0B0F20'], stars: true },
  { id: 'dramatic-storm', label: 'Storm Clouds', colors: ['#1E2530', '#3D4858', '#6B7280', '#9CA3AF'], clouds: true },
  { id: 'pastel-dusk', label: 'Pastel Dusk', colors: ['#5B7DB1', '#B892C7', '#F2B8C6', '#FCE5CD'], clouds: true },
  { id: 'cyberpunk', label: 'Neon Twilight', colors: ['#100A24', '#3B1554', '#A2256E', '#FF7A5A'], stars: true },
];

export interface FxCatalogEntry {
  type: FxType;
  label: string;
  category: FxCategory;
  shortDesc: string;
  keywords: string;
  animated?: boolean;
  supportsOrigin?: boolean;
  supportsTapPoints?: boolean;
  variants?: Array<{ id: string; label: string }>;
}

export const FX_CATEGORIES: Array<{ id: FxCategory; label: string; emoji: string }> = [
  { id: 'particles', label: 'Particles', emoji: '✨' },
  { id: 'practical', label: 'Practical', emoji: '🔥' },
  { id: 'light-lens', label: 'Light & Lens', emoji: '☀️' },
  { id: 'motion', label: 'Motion', emoji: '⚡' },
  { id: 'retro-glitch', label: 'Retro & Glitch', emoji: '📼' },
];

export const FX_CATALOG: FxCatalogEntry[] = [
  // === PRACTICAL & IN-CAMERA VFX ===
  {
    type: 'fire-wisps',
    label: 'Fire & Flames',
    category: 'practical',
    shortDesc: 'Animated rising flames, spell core fire & rim heat glow',
    keywords: 'fire flame burn heat inferno edge practical',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'bottom', label: 'Rising Edge' },
      { id: 'radial', label: 'Spell Core' },
      { id: 'border', label: 'Flame Frame' },
    ],
  },
  {
    type: 'explosion-pyro',
    label: 'Pyro & Explosion',
    category: 'practical',
    shortDesc: 'Practical fireball blast, shockwave ring & flying sparks',
    keywords: 'explosion pyrotechnics blast fireball shockwave boom action',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'fireball', label: 'Fireball' },
      { id: 'shockwave', label: 'Shockwave' },
      { id: 'arcane-blast', label: 'Plasma Blast' },
    ],
  },
  {
    type: 'smoke-plumes',
    label: 'Smoke & Haze Plumes',
    category: 'practical',
    shortDesc: 'Rising billowing smoke clouds, stage fog & atmospheric haze',
    keywords: 'smoke fog haze cloud plume fume atmospheric',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'rising', label: 'Rising Plumes' },
      { id: 'ground-fog', label: 'Ground Fog' },
      { id: 'colored-smoke', label: 'Color Bomb' },
    ],
  },
  {
    type: 'water-splashes',
    label: 'Water & Liquid Splash',
    category: 'practical',
    shortDesc: 'High-speed liquid splash arcs, mist spray & dynamic droplets',
    keywords: 'water splash liquid spray droplets high speed destruction',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'water', label: 'Clear Water' },
      { id: 'paint', label: 'Color Splash' },
      { id: 'gold-liquid', label: 'Liquid Gold' },
    ],
  },
  {
    type: 'light-painting',
    label: 'Light Painting',
    category: 'practical',
    shortDesc: 'Long-exposure neon ribbons & swirling steel-wool light arcs',
    keywords: 'light painting long exposure neon ribbon glow trail',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'ribbons', label: 'Neon Ribbons' },
      { id: 'orb-rings', label: 'Light Orbs' },
      { id: 'steel-wool', label: 'Spark Wheel' },
    ],
  },
  {
    type: 'projection-map',
    label: 'Projection Mapping',
    category: 'practical',
    shortDesc: 'Shadow gobos, window blinds, botanical leaves & prism grids',
    keywords: 'projection mapping blinds shadow gobo leaves grid stripes window',
    animated: false,
    variants: [
      { id: 'blinds', label: 'Window Blinds' },
      { id: 'botanical', label: 'Leaf Shadows' },
      { id: 'prism-grid', label: 'Neon Grid' },
      { id: 'cinema-bars', label: 'Cyber Lines' },
    ],
  },
  {
    type: 'reflection-fx',
    label: 'Water / Mirror Reflect',
    category: 'practical',
    shortDesc: 'Rippled puddle water reflection or sleek glass mirror surface',
    keywords: 'reflection mirror glass water puddle ripple wet',
    animated: true,
    variants: [
      { id: 'water-ripple', label: 'Rippled Water' },
      { id: 'mirror', label: 'Clean Mirror' },
      { id: 'glass-prism', label: 'Glass Split' },
    ],
  },

  // === PARTICLE & SIMULATION FX ===
  {
    type: 'embers-ash',
    label: 'Embers & Ash',
    category: 'particles',
    shortDesc: 'Glowing fire sparks + tumbling dark charcoal ash flakes',
    keywords: 'embers sparks ash fire particles floating charcoal',
    animated: true,
    supportsTapPoints: true,
    variants: [
      { id: 'amber', label: 'Phoenix Fire' },
      { id: 'arcane-blue', label: 'Arcane Blue' },
      { id: 'magenta', label: 'Witchfire' },
      { id: 'ash-heavy', label: 'Charcoal Ash' },
    ],
  },
  {
    type: 'ash-disintegration',
    label: 'Ash Disintegration',
    category: 'particles',
    shortDesc: 'Wind-swept crumbling flecks & glowing ember disintegration',
    keywords: 'disintegration snap crumble scatter ash dissolve particles',
    animated: true,
    variants: [
      { id: 'ember-dust', label: 'Ember Scatter' },
      { id: 'dark-ash', label: 'Shadow Dust' },
      { id: 'golden-flakes', label: 'Gold Flakes' },
    ],
  },
  {
    type: 'fairy-dust',
    label: 'Magic Fairy Dust',
    category: 'particles',
    shortDesc: 'Shimmering floating stardust & iridescent sparkle trails',
    keywords: 'magic fairy dust glitter sparkle stardust celestial',
    animated: true,
    variants: [
      { id: 'iridescent', label: 'Iridescent' },
      { id: 'gold', label: 'Gold Dust' },
      { id: 'celestial', label: 'Moonlight' },
    ],
  },
  {
    type: 'energy-trails',
    label: 'Energy & Lightning',
    category: 'particles',
    shortDesc: 'Crackling plasma bolts, aura streams & magical energy arcs',
    keywords: 'energy lightning electric plasma bolts aura magic power',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'lightning', label: 'Lightning Arcs' },
      { id: 'plasma-stream', label: 'Plasma Stream' },
      { id: 'cyber-pulse', label: 'Cyber Rings' },
    ],
  },
  {
    type: 'dust-debris',
    label: 'Dust & Debris',
    category: 'particles',
    shortDesc: 'Floating sun-beam dust motes, stone chips & cinema debris',
    keywords: 'dust debris floating specks rubble particles action',
    animated: true,
    variants: [
      { id: 'sun-motes', label: 'Sun Motes' },
      { id: 'debris', label: 'Action Debris' },
      { id: 'spores', label: 'Forest Spores' },
    ],
  },
  {
    type: 'god-rays',
    label: 'Volumetric God Rays',
    category: 'particles',
    shortDesc: 'Draggable atmospheric light shafts & sunbeams through haze',
    keywords: 'god rays volumetric light shafts sunbeams crepuscular haze',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'sunbeam', label: 'Golden Beams' },
      { id: 'ethereal', label: 'Silver Mist' },
      { id: 'prism-rays', label: 'Prism Shafts' },
    ],
  },
  {
    type: 'ink-cloud',
    label: 'Ink & Cloud Swirl',
    category: 'particles',
    shortDesc: 'Fluid watercolor ink blooms & dreamy smoke transition edges',
    keywords: 'ink cloud watercolor fluid transition smoke swirl',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'ink-bloom', label: 'Ink Bloom' },
      { id: 'pastel-cloud', label: 'Dream Cloud' },
      { id: 'void-smoke', label: 'Dark Void' },
    ],
  },
  {
    type: 'atmosphere',
    label: 'Rain, Snow & Petals',
    category: 'particles',
    shortDesc: 'Falling rain streaks, winter snowflakes, sakura petals or mist',
    keywords: 'rain snow petals mist weather storm winter spring',
    animated: true,
    variants: [
      { id: 'rain', label: 'Falling Rain' },
      { id: 'snow', label: 'Snowflakes' },
      { id: 'petals', label: 'Sakura Petals' },
      { id: 'mist', label: 'Soft Mist' },
    ],
  },

  // === LIGHT & LENS FX ===
  {
    type: 'starburst',
    label: 'Starburst / Glints',
    category: 'light-lens',
    shortDesc: 'Highlight-reactive & tap-placed kira-kira star sparkles',
    keywords: 'starburst glint sparkle kira star diamond flare',
    animated: true,
    supportsTapPoints: true,
    variants: [
      { id: '4-point', label: '4-Pt Glint' },
      { id: '6-point', label: '6-Pt Star' },
      { id: '8-point', label: '8-Pt Prism' },
    ],
  },
  {
    type: 'light-leak',
    label: 'Light Leak',
    category: 'light-lens',
    shortDesc: 'Draggable analog 35mm light burn & warm film edge leaks',
    keywords: 'light leak film burn warm orange retro analog',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'warm-edge', label: 'Warm Burn' },
      { id: 'prism-band', label: 'Dual Band' },
      { id: 'corner-wash', label: 'Corner Wash' },
    ],
  },
  {
    type: 'prism-flare',
    label: 'Lens & Anamorphic Flare',
    category: 'light-lens',
    shortDesc: 'Draggable cinema anamorphic streaks, optical ghosts & prism',
    keywords: 'lens flare anamorphic cinema prism streak rainbow optical',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'rainbow', label: 'Prism Arc' },
      { id: 'anamorphic', label: 'Anamorphic' },
      { id: 'crystal', label: 'Crystal Flare' },
    ],
  },
  {
    type: 'relighting',
    label: 'Studio Relighting',
    category: 'light-lens',
    shortDesc: 'Draggable directional spotlight, neon split-light & rim glow',
    keywords: 'relighting spotlight rim light studio gel color lighting',
    animated: false,
    supportsOrigin: true,
    variants: [
      { id: 'spotlight', label: 'Spotlight' },
      { id: 'dual-gel', label: 'Bi-Color Gel' },
      { id: 'rim-light', label: 'Rim Edge' },
    ],
  },
  {
    type: 'rain-on-lens',
    label: 'Rain-on-Lens & Dirt',
    category: 'light-lens',
    shortDesc: 'Water droplets on camera glass, lens bokeh smears & grit',
    keywords: 'rain on lens droplets glass dirt camera smudge wet',
    animated: true,
    variants: [
      { id: 'droplets', label: 'Rain Drops' },
      { id: 'lens-dirt', label: 'Optical Dirt' },
      { id: 'condensation', label: 'Steamy Glass' },
    ],
  },
  {
    type: 'chromatic-aberration',
    label: 'Chromatic Aberration',
    category: 'light-lens',
    shortDesc: 'Optical RGB channel split & toy-camera color fringing',
    keywords: 'chromatic aberration rgb split fringe 3d anaglyph lens',
    animated: false,
    variants: [
      { id: 'linear', label: 'Linear RGB' },
      { id: 'radial', label: 'Edge Fringe' },
    ],
  },
  {
    type: 'neon-glow',
    label: 'Neon & Edge Glow',
    category: 'light-lens',
    shortDesc: 'Luminous glowing cyberpunk neon outlines & bright aura bloom',
    keywords: 'neon glow cyberpunk outline electric bright luminous',
    animated: true,
    variants: [
      { id: 'neon-edges', label: 'Edge Neon' },
      { id: 'cyber-bloom', label: 'Cyber Bloom' },
    ],
  },
  {
    type: 'bokeh',
    label: 'Dreamy Bokeh',
    category: 'light-lens',
    shortDesc: 'Soft glowing depth-of-field light orbs, stars, hearts & hex',
    keywords: 'bokeh orbs circles hearts stars depth of field lights',
    animated: true,
    variants: [
      { id: 'circle', label: 'Soft Orbs' },
      { id: 'star', label: 'Stars' },
      { id: 'heart', label: 'Hearts' },
      { id: 'hex', label: 'Aperture Hex' },
    ],
  },
  {
    type: 'ethereal-glow',
    label: 'Glow & Ethereal Bloom',
    category: 'light-lens',
    shortDesc: 'Dreamy soft-focus diffusion bloom & magical spell aura',
    keywords: 'glow bloom ethereal aura halo dreamy soft focus',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'bloom', label: 'Dream Bloom' },
      { id: 'aura', label: 'Radial Aura' },
      { id: 'halo', label: 'Soft Halo' },
    ],
  },
  {
    type: 'film-grade',
    label: 'Stylized Color Grade',
    category: 'light-lens',
    shortDesc: 'Instax, Kodak, CineStill, Moody & full tone grading sliders',
    keywords: 'color grade film instax filter lut tone exposure warmth',
    animated: false,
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
    type: 'halation',
    label: 'Film Halation',
    category: 'light-lens',
    shortDesc: 'Warm crimson highlight bleed like 35mm cinema stock',
    keywords: 'halation red glow highlight cinestill 35mm film',
    animated: false,
  },
  {
    type: 'film-grain',
    label: 'Film Grain',
    category: 'light-lens',
    shortDesc: 'Organic analog silver-halide noise texture',
    keywords: 'film grain noise iso texture analog grit',
    animated: true,
    variants: [
      { id: 'fine', label: 'ISO 200 Fine' },
      { id: 'medium', label: 'ISO 800 Classic' },
      { id: 'coarse', label: 'ISO 3200 Grit' },
    ],
  },
  {
    type: 'vignette',
    label: 'Lens Vignette',
    category: 'light-lens',
    shortDesc: 'Smooth dark or warm optical corner falloff',
    keywords: 'vignette dark corners shadow frame lens falloff',
    animated: false,
  },
  {
    type: 'dust-scratches',
    label: 'Dust & Scratches',
    category: 'light-lens',
    shortDesc: 'Vintage film negative specks, micro scratches & hairs',
    keywords: 'dust scratches vintage film grunge negative overlay',
    animated: true,
  },

  // === MOTION & TIME-BASED FX IN STILLS ===
  {
    type: 'motion-blur',
    label: 'Motion & Panning Blur',
    category: 'motion',
    shortDesc: 'Directional speed blur & camera panning streaks',
    keywords: 'motion blur panning speed directional smear action',
    animated: false,
    variants: [
      { id: 'directional', label: 'Linear Motion' },
      { id: 'panning', label: 'Panning Streak' },
    ],
  },
  {
    type: 'zoom-blur',
    label: 'Zoom / Radial Blur',
    category: 'motion',
    shortDesc: 'Draggable focal point action zoom burst & spin blur',
    keywords: 'zoom blur radial spin burst speed focus tunnel',
    animated: false,
    supportsOrigin: true,
    variants: [
      { id: 'zoom', label: 'Zoom Burst' },
      { id: 'spin', label: 'Radial Spin' },
    ],
  },
  {
    type: 'ghost-echo',
    label: 'Stroboscopic Ghost Echo',
    category: 'motion',
    shortDesc: 'Multi-exposure action echo trails & kinetic ghosting',
    keywords: 'ghost echo stroboscopic trail multi exposure freeze motion',
    animated: true,
    variants: [
      { id: 'trail', label: 'Echo Trail' },
      { id: 'prism-echo', label: 'RGB Ghosts' },
      { id: 'radial-echo', label: 'Pulse Echo' },
    ],
  },
  {
    type: 'light-trails',
    label: 'Long-Exposure Trails',
    category: 'motion',
    shortDesc: 'Streaking car taillights, star trails & neon motion arcs',
    keywords: 'long exposure light trails traffic neon streaks speed',
    animated: true,
    variants: [
      { id: 'traffic', label: 'City Trails' },
      { id: 'star-trails', label: 'Star Trails' },
      { id: 'warp-lines', label: 'Speed Warp' },
    ],
  },
  {
    type: 'action-streaks',
    label: 'Action Speed Lines',
    category: 'motion',
    shortDesc: 'Kinetic comic/cinema speed lines & rapid-cut impact bursts',
    keywords: 'action speed lines anime rapid cut burst kinetic',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'radial-burst', label: 'Impact Burst' },
      { id: 'horizontal', label: 'Rush Lines' },
    ],
  },

  // === STYLIZED & RETRO FX ===
  {
    type: 'glitch-datamosh',
    label: 'Glitch & Datamosh',
    category: 'retro-glitch',
    shortDesc: 'Block displacement, horizontal RGB tearing & digital corrupt',
    keywords: 'glitch datamosh corrupt cyber error block tear rgb',
    animated: true,
    variants: [
      { id: 'slice-glitch', label: 'RGB Slice' },
      { id: 'datamosh', label: 'Block Mosh' },
      { id: 'signal-drop', label: 'Signal Drop' },
    ],
  },
  {
    type: 'pixel-sort',
    label: 'Pixel Sort',
    category: 'retro-glitch',
    shortDesc: 'Luminance-threshold vertical or horizontal pixel streak melt',
    keywords: 'pixel sort melt drip glitch abstract art streaks',
    animated: false,
    variants: [
      { id: 'vertical', label: 'Vertical Melt' },
      { id: 'horizontal', label: 'Horizontal Drift' },
    ],
  },
  {
    type: 'vhs-tape',
    label: 'VHS / Retro Tape',
    category: 'retro-glitch',
    shortDesc: 'Analog camcorder chroma smear, tracking noise & PLAY OSD',
    keywords: 'vhs tape camcorder 90s retro tracking static play',
    animated: true,
    variants: [
      { id: 'vhs-90s', label: '90s VHS' },
      { id: 'hi8', label: 'Hi8 Cam' },
    ],
  },
  {
    type: 'crt-scanlines',
    label: 'CRT Scanlines',
    category: 'retro-glitch',
    shortDesc: 'Phosphor TV scanlines, RGB grille & curved screen glow',
    keywords: 'crt scanlines tv monitor retro phosphor arcade',
    animated: true,
    variants: [
      { id: 'arcade', label: 'Arcade CRT' },
      { id: 'aperture', label: 'Trinitron' },
    ],
  },
  {
    type: 'film-burn',
    label: 'Film Burn & Melt',
    category: 'retro-glitch',
    shortDesc: 'Celluloid projector melt, scorched sprocket edges & flash',
    keywords: 'film burn melt projector flash damage celluloid',
    animated: true,
    supportsOrigin: true,
    variants: [
      { id: 'edge-burn', label: 'Edge Scorch' },
      { id: 'flash-burn', label: 'White Flash' },
    ],
  },
  {
    type: 'duotone',
    label: 'Duotone / False Color',
    category: 'retro-glitch',
    shortDesc: 'Two-tone editorial print gradient map (shadow → highlight)',
    keywords: 'duotone false color gradient map poster spotify print',
    animated: false,
    variants: [
      { id: 'custom', label: 'Custom Duo' },
      { id: 'cyber-pink', label: 'Cyber Pink' },
      { id: 'cyan-amber', label: 'Teal & Gold' },
    ],
  },
  {
    type: 'infrared',
    label: 'Infrared Aerochrome',
    category: 'retro-glitch',
    shortDesc: 'Surreal Kodak Aerochrome crimson foliage & deep teal skies',
    keywords: 'infrared aerochrome false color crimson foliage surreal',
    animated: false,
    variants: [
      { id: 'aerochrome', label: 'Aerochrome Red' },
      { id: 'pink-ir', label: 'Sakura IR' },
    ],
  },
  {
    type: 'thermal',
    label: 'Thermal Heat Vision',
    category: 'retro-glitch',
    shortDesc: 'FLIR infrared heat-signature rainbow palette (indigo → white)',
    keywords: 'thermal flir heat predator infrared temperature camera',
    animated: false,
    variants: [
      { id: 'flir-iron', label: 'FLIR Iron' },
      { id: 'predator', label: 'Spectrum' },
    ],
  },
  {
    type: 'night-vision',
    label: 'Night Vision (NVG)',
    category: 'retro-glitch',
    shortDesc: 'Phosphor green tactical night vision with tube vignette & grain',
    keywords: 'night vision nvg green phosphor tactical camera dark',
    animated: true,
    variants: [
      { id: 'green-nvg', label: 'Phosphor Green' },
      { id: 'white-phos', label: 'White Phosphor' },
    ],
  },
  {
    type: 'x-ray',
    label: 'X-Ray Radiograph',
    category: 'retro-glitch',
    shortDesc: 'Inverted cool-blue medical radiograph contrast look',
    keywords: 'x-ray xray radiograph invert negative bones cyan',
    animated: false,
  },
  {
    type: 'comic-halftone',
    label: 'Comic / Halftone',
    category: 'retro-glitch',
    shortDesc: 'Retro Ben-Day ink dot screen & pop-art comic print contrast',
    keywords: 'comic halftone pop art dots manga print newspaper',
    animated: false,
    variants: [
      { id: 'color-pop', label: 'Color Comic' },
      { id: 'noir-ink', label: 'Noir Manga' },
    ],
  },
  {
    type: 'dreamscape',
    label: 'Dreamscape / Hypnagogic',
    category: 'retro-glitch',
    shortDesc: 'Surreal prismatic double-vision shimmer & hypnagogic haze',
    keywords: 'dreamscape hypnagogic surreal psychedelic soft prism',
    animated: true,
    variants: [
      { id: 'prism-dream', label: 'Prism Dream' },
      { id: 'mirror-warp', label: 'Kaleido Haze' },
    ],
  },
  {
    type: 'texture-overlay',
    label: 'Real Studio Texture',
    category: 'practical',
    shortDesc: 'Real photo/video overlay (glass, fire, smoke, flares, VHS, ink, embers)',
    keywords: 'texture overlay real glass fire smoke fog flare lightning vhs embers sparks watercolor ink splatter chain marker redaction japanese',
    animated: true,
    supportsOrigin: true,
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
      return { ...base, intensity: 0.88, color: '#FFF7DC', color2: '#A8D8FF', density: 0.52, size: 0.55, angle: 18, glow: 0.75, threshold: 0.66, variant: '4-point' };
    case 'fairy-dust':
      return { ...base, intensity: 0.85, blendMode: 'lighter', color: '#FFE9A3', color2: '#D8B4FE', density: 0.62, size: 0.45, angle: 280, glow: 0.8, variant: 'iridescent' };
    case 'bokeh':
      return { ...base, intensity: 0.62, color: '#FFD79A', color2: '#F9A8D4', density: 0.48, size: 0.58, glow: 0.7, variant: 'circle' };
    case 'ethereal-glow':
      return { ...base, intensity: 0.58, color: '#FFEBD0', color2: '#D8B4FE', size: 0.65, glow: 0.8, originX: 0.5, originY: 0.42, variant: 'bloom' };
    case 'prism-flare':
      return { ...base, intensity: 0.76, color: '#FFD166', color2: '#7DD3FC', size: 0.62, angle: 32, originX: 0.78, originY: 0.22, variant: 'rainbow' };
    case 'fire-wisps':
      return { ...base, intensity: 0.84, color: '#FF7B29', color2: '#FFE066', density: 0.64, size: 0.58, angle: 270, glow: 0.82, originX: 0.5, originY: 0.92, variant: 'bottom' };
    case 'explosion-pyro':
      return { ...base, intensity: 0.9, blendMode: 'screen', color: '#FF6B1A', color2: '#FFF3B0', density: 0.7, size: 0.55, glow: 0.9, originX: 0.5, originY: 0.55, variant: 'fireball' };
    case 'smoke-plumes':
      return { ...base, intensity: 0.64, blendMode: 'screen', color: '#D8D4CE', color2: '#8B8589', density: 0.55, size: 0.6, angle: 270, originX: 0.5, originY: 0.85, variant: 'rising' };
    case 'water-splashes':
      return { ...base, intensity: 0.82, blendMode: 'screen', color: '#E0F7FF', color2: '#38BDF8', density: 0.6, size: 0.55, angle: 270, originX: 0.5, originY: 0.65, variant: 'water' };
    case 'light-painting':
      return { ...base, intensity: 0.88, blendMode: 'lighter', color: '#38BDF8', color2: '#F472B6', density: 0.55, size: 0.58, glow: 0.85, originX: 0.5, originY: 0.5, variant: 'ribbons' };
    case 'projection-map':
      return { ...base, intensity: 0.55, blendMode: 'multiply', color: '#141218', color2: '#38BDF8', density: 0.55, size: 0.5, angle: 18, variant: 'blinds' };
    case 'reflection-fx':
      return { ...base, intensity: 0.72, blendMode: 'source-over', color: '#9CC8DB', color2: '#FFFFFF', size: 0.36, density: 0.5, variant: 'water-ripple' };
    case 'embers-ash':
      return { ...base, intensity: 0.9, blendMode: 'source-over', color: '#FF8429', color2: '#FFE38E', density: 0.65, size: 0.5, angle: 255, glow: 0.85, variant: 'amber' };
    case 'ash-disintegration':
      return { ...base, intensity: 0.88, blendMode: 'source-over', color: '#26211F', color2: '#FF8B3D', density: 0.7, size: 0.5, angle: 345, variant: 'ember-dust' };
    case 'dust-debris':
      return { ...base, intensity: 0.7, blendMode: 'screen', color: '#F5E6C8', color2: '#8A7E72', density: 0.6, size: 0.45, angle: 20, variant: 'sun-motes' };
    case 'energy-trails':
      return { ...base, intensity: 0.9, blendMode: 'lighter', color: '#38BDF8', color2: '#C084FC', density: 0.58, size: 0.55, glow: 0.9, originX: 0.5, originY: 0.5, variant: 'lightning' };
    case 'ink-cloud':
      return { ...base, intensity: 0.68, blendMode: 'overlay', color: '#312E81', color2: '#EC4899', density: 0.55, size: 0.62, originX: 0.5, originY: 0.5, variant: 'ink-bloom' };
    case 'god-rays':
      return { ...base, intensity: 0.68, blendMode: 'screen', color: '#FFF0C2', color2: '#FFB85C', density: 0.6, size: 0.72, angle: 120, originX: 0.22, originY: 0.05, variant: 'sunbeam' };
    case 'atmosphere':
      return { ...base, intensity: 0.65, blendMode: 'screen', color: '#DCEEFF', color2: '#FFFFFF', density: 0.58, size: 0.5, angle: 102, variant: 'rain' };
    case 'relighting':
      return { ...base, intensity: 0.65, blendMode: 'soft-light', color: '#FFB85C', color2: '#38BDF8', size: 0.68, originX: 0.25, originY: 0.25, variant: 'dual-gel' };
    case 'rain-on-lens':
      return { ...base, intensity: 0.78, blendMode: 'source-over', color: '#E8F6FF', color2: '#FFFFFF', density: 0.55, size: 0.52, variant: 'droplets' };
    case 'chromatic-aberration':
      return { ...base, intensity: 0.65, blendMode: 'source-over', size: 0.42, angle: 0, variant: 'linear' };
    case 'neon-glow':
      return { ...base, intensity: 0.82, blendMode: 'screen', color: '#FF3E9D', color2: '#00E5FF', threshold: 0.58, glow: 0.85, variant: 'neon-edges' };
    case 'light-leak':
      return { ...base, intensity: 0.72, color: '#FF6A2B', color2: '#FFB84D', size: 0.68, angle: 22, originX: 0.92, originY: 0.35, variant: 'warm-edge' };
    case 'film-grade':
      return {
        ...base,
        intensity: 0.85,
        blendMode: 'source-over',
        variant: 'instax-soft',
        tone: { exposure: 0.04, contrast: 0.06, warmth: 0.14, tint: 0.02, saturation: -0.05, fade: 0.14 },
      };
    case 'film-grain':
      return { ...base, intensity: 0.36, blendMode: 'overlay', size: 0.42, variant: 'medium' };
    case 'halation':
      return { ...base, intensity: 0.56, color: '#FF4B2B', color2: '#FF9E5E', size: 0.55, threshold: 0.72 };
    case 'vignette':
      return { ...base, intensity: 0.45, blendMode: 'source-over', color: '#140E0A', size: 0.52 };
    case 'dust-scratches':
      return { ...base, intensity: 0.42, color: '#F5EFE2', density: 0.45, size: 0.45 };
    case 'contact-shadow':
      return { ...base, intensity: 0.58, blendMode: 'multiply', color: '#0E0A08', size: 0.5, originX: 0.5, originY: 0.92 };
    case 'motion-blur':
      return { ...base, intensity: 0.65, blendMode: 'source-over', size: 0.5, angle: 0, variant: 'directional' };
    case 'zoom-blur':
      return { ...base, intensity: 0.65, blendMode: 'source-over', size: 0.52, originX: 0.5, originY: 0.5, variant: 'zoom' };
    case 'ghost-echo':
      return { ...base, intensity: 0.72, blendMode: 'screen', color: '#38BDF8', color2: '#F472B6', density: 0.5, size: 0.48, angle: 0, variant: 'trail' };
    case 'light-trails':
      return { ...base, intensity: 0.84, blendMode: 'lighter', color: '#FF4D4D', color2: '#FFE066', density: 0.58, size: 0.55, angle: 12, variant: 'traffic' };
    case 'action-streaks':
      return { ...base, intensity: 0.74, blendMode: 'screen', color: '#FFFFFF', color2: '#FFE082', density: 0.62, size: 0.55, originX: 0.5, originY: 0.5, variant: 'radial-burst' };
    case 'glitch-datamosh':
      return { ...base, intensity: 0.72, blendMode: 'source-over', density: 0.55, size: 0.48, variant: 'slice-glitch' };
    case 'pixel-sort':
      return { ...base, intensity: 0.82, blendMode: 'source-over', threshold: 0.48, size: 0.55, variant: 'vertical' };
    case 'vhs-tape':
      return { ...base, intensity: 0.76, blendMode: 'source-over', density: 0.5, size: 0.5, variant: 'vhs-90s' };
    case 'crt-scanlines':
      return { ...base, intensity: 0.64, blendMode: 'source-over', density: 0.55, size: 0.5, variant: 'arcade' };
    case 'film-burn':
      return { ...base, intensity: 0.78, blendMode: 'screen', color: '#FF5400', color2: '#FFF0A8', size: 0.58, originX: 0.14, originY: 0.24, variant: 'edge-burn' };
    case 'duotone':
      return { ...base, intensity: 0.88, blendMode: 'source-over', color: '#1E1B4B', color2: '#FB7185', variant: 'custom' };
    case 'infrared':
      return { ...base, intensity: 0.88, blendMode: 'source-over', variant: 'aerochrome' };
    case 'thermal':
      return { ...base, intensity: 0.9, blendMode: 'source-over', variant: 'flir-iron' };
    case 'night-vision':
      return { ...base, intensity: 0.9, blendMode: 'source-over', color: '#39FF14', variant: 'green-nvg' };
    case 'x-ray':
      return { ...base, intensity: 0.92, blendMode: 'source-over', color: '#5EEAD4' };
    case 'comic-halftone':
      return { ...base, intensity: 0.82, blendMode: 'source-over', size: 0.48, variant: 'color-pop' };
    case 'dreamscape':
      return { ...base, intensity: 0.72, blendMode: 'screen', color: '#F9A8D4', color2: '#7DD3FC', size: 0.52, variant: 'prism-dream' };
    case 'texture-overlay':
      return {
        ...base,
        intensity: 0.85,
        blendMode: 'screen',
        size: 0.5,
        angle: 0,
        originX: 0.5,
        originY: 0.5,
        speed: 1,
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
      { ...createFxLayer('smoke-plumes'), id: 'r_sm', intensity: 0.36 },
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
    id: 'recipe_cyber_vhs',
    name: 'Cyberpunk Glitch VHS',
    createdAt: 1700000003000,
    fx: [
      { ...createFxLayer('glitch-datamosh'), id: 'r_gl', intensity: 0.55 },
      { ...createFxLayer('vhs-tape'), id: 'r_vhs', intensity: 0.68 },
      { ...createFxLayer('neon-glow'), id: 'r_ng', intensity: 0.52 },
    ],
  },
  {
    id: 'recipe_cinematic_rays',
    name: 'God Rays & Rain Lens',
    createdAt: 1700000004000,
    fx: [
      { ...createFxLayer('god-rays'), id: 'r_gr', intensity: 0.72 },
      { ...createFxLayer('dust-debris'), id: 'r_dd', intensity: 0.58 },
      { ...createFxLayer('rain-on-lens'), id: 'r_rl', intensity: 0.52 },
    ],
  },
  {
    id: 'recipe_action_blast',
    name: 'Pyro Blast & Motion',
    createdAt: 1700000005000,
    fx: [
      { ...createFxLayer('explosion-pyro'), id: 'r_ex', intensity: 0.82 },
      { ...createFxLayer('embers-ash'), id: 'r_ea2', intensity: 0.85 },
      { ...createFxLayer('zoom-blur'), id: 'r_zb', intensity: 0.42 },
    ],
  },
  {
    id: 'recipe_golden_film',
    name: 'Golden Instax Leak',
    createdAt: 1700000006000,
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
    blendMode: overrides.blendMode ?? 'source-over',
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
  initialPhotoSrc?: string,
  autoFrame = true
): StudioProject {
  const dim = ASPECT_DIMENSIONS[aspectRatio];
  const now = Date.now();
  const layers: CanvasLayer[] = [];

  if (mode === 'quick' || initialPhotoSrc) {
    const photoW = Math.round(dim.w * (autoFrame ? 0.66 : 0.92));
    const photoH = Math.round(autoFrame ? photoW * 1.18 : dim.h * 0.92);
    const frameCfg = autoFrame
      ? {
          ...createFramePreset('instax-mini'),
          chinCaption: {
            enabled: true,
            text: 'midnight sparks ✨',
            fontFamily: "'Caveat', cursive",
            color: '#342B24',
            size: 46,
            align: 'center' as const,
          },
          dateStamp: {
            enabled: true,
            text: formatRetroDate(),
            style: 'quartz-led' as const,
            color: '#FF7B29',
            position: 'photo-br' as const,
          },
        }
      : { ...createFramePreset('instax-mini'), enabled: false };

    layers.push(
      makePhotoLayer({
        name: 'Hero Photo',
        src: initialPhotoSrc || createDemoPhotoUri('campfire'),
        x: dim.w * 0.5,
        y: dim.h * 0.49,
        width: photoW,
        height: photoH,
        rotation: autoFrame ? -1.5 : 0,
        zIndex: 1,
        frame: frameCfg,
        fx: [
          { ...createFxLayer('starburst'), density: 0.55, intensity: 0.85 },
          { ...createFxLayer('light-leak'), intensity: 0.48, originX: 0.88, originY: 0.2 },
        ],
      })
    );
  }

  return {
    id: uid('proj'),
    name: mode === 'carousel' ? 'Seamless Carousel' : mode === 'quick' ? 'Quick Studio' : 'Instax Collage',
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
        background: { ...createDefaultBackground(), kind: 'gradient', color: '#17141D', color2: '#2B1B24', gradientAngle: 120 },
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
          makePhotoLayer({ name: 'Torn Cover', src: createDemoPhotoUri('meadow'), x: 560, y: 675, width: 720, height: 860, rotation: -2, zIndex: 1, frame: createFramePreset('torn-paper') }),
          makePhotoLayer({ name: 'Seam Gallery', src: createDemoPhotoUri('coast'), x: 1560, y: 610, width: 760, height: 760, rotation: 1.5, zIndex: 2, frame: createFramePreset('gallery-mat') }),
          makePhotoLayer({ name: 'Final Tear', src: createDemoPhotoUri('sunset'), x: 2660, y: 710, width: 700, height: 820, rotation: -3, zIndex: 3, frame: createFramePreset('torn-paper'), fx: [{ ...createFxLayer('light-leak'), intensity: 0.55 }] }),
          { id: uid('sticker'), type: 'sticker', name: 'Sage Washi', stickerKind: 'washi-sage', tint: '#8FA992', x: 1080, y: 340, width: 300, height: 70, rotation: 12, opacity: 0.92, locked: false, visible: true, zIndex: 5 },
          { id: uid('sticker'), type: 'sticker', name: 'Paper Clip', stickerKind: 'paper-clip', tint: '#3D352E', x: 2350, y: 260, width: 96, height: 184, rotation: -10, opacity: 0.95, locked: false, visible: true, zIndex: 6 },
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
          makePhotoLayer({ name: 'Top Left Instax', src: createDemoPhotoUri('sunset'), x: 340, y: 430, width: 440, height: 520, rotation: -7, zIndex: 1, frame: createFramePreset('instax-mini') }),
          makePhotoLayer({ name: 'Top Right Instax', src: createDemoPhotoUri('coast'), x: 745, y: 495, width: 440, height: 520, rotation: 6, zIndex: 2, frame: createFramePreset('instax-mini') }),
          makePhotoLayer({
            name: 'Bottom Hero Instax',
            src: createDemoPhotoUri('campfire'),
            x: 540,
            y: 920,
            width: 520,
            height: 410,
            rotation: -1.5,
            zIndex: 3,
            frame: { ...createFramePreset('instax-wide'), chinCaption: { enabled: true, text: 'summer archive', fontFamily: "'Caveat', cursive", color: '#342B24', size: 46, align: 'center' } },
            fx: [{ ...createFxLayer('starburst'), intensity: 0.8, density: 0.5 }],
          }),
          { id: uid('sticker'), type: 'sticker', name: 'Coral Tape', stickerKind: 'washi-coral', tint: '#E07A5F', x: 320, y: 120, width: 240, height: 62, rotation: -16, opacity: 0.88, locked: false, visible: true, zIndex: 5 },
          { id: uid('sticker'), type: 'sticker', name: 'Date Stamp', stickerKind: 'date-led', tint: '#FF7A26', text: formatRetroDate(), x: 840, y: 1240, width: 280, height: 64, rotation: 0, opacity: 0.92, locked: false, visible: true, zIndex: 6 },
        ],
        globalFx: [{ ...createFxLayer('light-leak'), intensity: 0.38, originX: 0.1, originY: 0.15 }],
        animationDurationSec: 4,
        createdAt: now,
        updatedAt: now,
      };
    },
  },
  {
    id: 'tpl_collage_vfx_raw',
    name: 'Frameless VFX Lab',
    category: 'collage',
    subtitle: 'Full-bleed frameless cyber VFX canvas',
    slideCount: 1,
    aspectRatio: '9:16',
    previewBg: '#121322',
    accent: '#38BDF8',
    build: () => {
      const now = Date.now();
      return {
        id: uid('proj'),
        name: 'Frameless VFX Lab',
        mode: 'collage',
        aspectRatio: '9:16',
        slideCount: 1,
        background: { ...createDefaultBackground(), kind: 'solid', color: '#0B0C14' },
        layers: [
          makePhotoLayer({
            name: 'Full Bleed Photo',
            src: createDemoPhotoUri('neon'),
            x: 540,
            y: 960,
            width: 1080,
            height: 1920,
            rotation: 0,
            zIndex: 1,
            frame: { ...createFramePreset('instax-mini'), enabled: false },
            fx: [
              { ...createFxLayer('god-rays'), intensity: 0.55 },
              { ...createFxLayer('energy-trails'), intensity: 0.72 },
              { ...createFxLayer('rain-on-lens'), intensity: 0.55 },
            ],
          }),
        ],
        globalFx: [{ ...createFxLayer('vhs-tape'), intensity: 0.35 }],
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
      const coords = [[305, 310], [775, 310], [305, 765], [775, 765]];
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
