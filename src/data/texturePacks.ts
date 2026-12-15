import type { FxBlendMode } from '../types/studio';

export type TexturePackCategory = 'fire-smoke' | 'light-glass' | 'retro-art' | 'patterns-grunge';

export interface StudioTextureItem {
  id: string;
  label: string;
  src: string;
  hasAlpha: boolean;
}

export interface StudioTexturePack {
  id: string;
  label: string;
  category: TexturePackCategory;
  defaultBlend: FxBlendMode;
  isSequence: boolean;
  usableAsFrameFill: boolean;
  usableAsBackground: boolean;
  items: StudioTextureItem[];
}

export const TEXTURE_PACK_CATEGORIES: Array<{ id: TexturePackCategory; label: string }> = [
  { id: 'fire-smoke', label: 'Fire, Embers & Smoke' },
  { id: 'light-glass', label: 'Glass, Flares & Bolts' },
  { id: 'retro-art', label: 'VHS, Ink & Watercolor' },
  { id: 'patterns-grunge', label: 'Japanese, Chains & Markers' },
];

export const STUDIO_TEXTURE_PACKS: StudioTexturePack[] = [
  {
    "id": "fire-flame",
    "label": "Fire & Flames",
    "category": "fire-smoke",
    "defaultBlend": "screen",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "fire-flame_01",
        "label": "Fire 01",
        "src": "./textures/fire-flame/01.webp",
        "hasAlpha": false
      },
      {
        "id": "fire-flame_02",
        "label": "Fire 02",
        "src": "./textures/fire-flame/02.webp",
        "hasAlpha": false
      },
      {
        "id": "fire-flame_03",
        "label": "Fire 03",
        "src": "./textures/fire-flame/03.webp",
        "hasAlpha": false
      },
      {
        "id": "fire-flame_04",
        "label": "Fire 04",
        "src": "./textures/fire-flame/04.webp",
        "hasAlpha": false
      },
      {
        "id": "fire-flame_05",
        "label": "Fire 05",
        "src": "./textures/fire-flame/05.webp",
        "hasAlpha": false
      },
      {
        "id": "fire-flame_06",
        "label": "Fire 06",
        "src": "./textures/fire-flame/06.webp",
        "hasAlpha": false
      }
    ]
  },
  {
    "id": "bonfire-embers",
    "label": "Bonfire Embers (Animated)",
    "category": "fire-smoke",
    "defaultBlend": "screen",
    "isSequence": true,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "bonfire-embers_01",
        "label": "Bonfire 01",
        "src": "./textures/bonfire-embers/01.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_02",
        "label": "Bonfire 02",
        "src": "./textures/bonfire-embers/02.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_03",
        "label": "Bonfire 03",
        "src": "./textures/bonfire-embers/03.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_04",
        "label": "Bonfire 04",
        "src": "./textures/bonfire-embers/04.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_05",
        "label": "Bonfire 05",
        "src": "./textures/bonfire-embers/05.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_06",
        "label": "Bonfire 06",
        "src": "./textures/bonfire-embers/06.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_07",
        "label": "Bonfire 07",
        "src": "./textures/bonfire-embers/07.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_08",
        "label": "Bonfire 08",
        "src": "./textures/bonfire-embers/08.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_09",
        "label": "Bonfire 09",
        "src": "./textures/bonfire-embers/09.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_10",
        "label": "Bonfire 10",
        "src": "./textures/bonfire-embers/10.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_11",
        "label": "Bonfire 11",
        "src": "./textures/bonfire-embers/11.webp",
        "hasAlpha": true
      },
      {
        "id": "bonfire-embers_12",
        "label": "Bonfire 12",
        "src": "./textures/bonfire-embers/12.webp",
        "hasAlpha": true
      }
    ]
  },
  {
    "id": "spark-hit",
    "label": "Spark Hit Burst (Animated)",
    "category": "fire-smoke",
    "defaultBlend": "screen",
    "isSequence": true,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "spark-hit_01",
        "label": "Spark 01",
        "src": "./textures/spark-hit/01.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_02",
        "label": "Spark 02",
        "src": "./textures/spark-hit/02.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_03",
        "label": "Spark 03",
        "src": "./textures/spark-hit/03.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_04",
        "label": "Spark 04",
        "src": "./textures/spark-hit/04.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_05",
        "label": "Spark 05",
        "src": "./textures/spark-hit/05.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_06",
        "label": "Spark 06",
        "src": "./textures/spark-hit/06.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_07",
        "label": "Spark 07",
        "src": "./textures/spark-hit/07.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_08",
        "label": "Spark 08",
        "src": "./textures/spark-hit/08.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_09",
        "label": "Spark 09",
        "src": "./textures/spark-hit/09.webp",
        "hasAlpha": true
      },
      {
        "id": "spark-hit_10",
        "label": "Spark 10",
        "src": "./textures/spark-hit/10.webp",
        "hasAlpha": true
      }
    ]
  },
  {
    "id": "smoke",
    "label": "Smoke Clouds",
    "category": "fire-smoke",
    "defaultBlend": "screen",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "smoke_01",
        "label": "Smoke 01",
        "src": "./textures/smoke/01.webp",
        "hasAlpha": false
      },
      {
        "id": "smoke_02",
        "label": "Smoke 02",
        "src": "./textures/smoke/02.webp",
        "hasAlpha": false
      },
      {
        "id": "smoke_03",
        "label": "Smoke 03",
        "src": "./textures/smoke/03.webp",
        "hasAlpha": false
      },
      {
        "id": "smoke_04",
        "label": "Smoke 04",
        "src": "./textures/smoke/04.webp",
        "hasAlpha": false
      },
      {
        "id": "smoke_05",
        "label": "Smoke 05",
        "src": "./textures/smoke/05.webp",
        "hasAlpha": false
      },
      {
        "id": "smoke_06",
        "label": "Smoke 06",
        "src": "./textures/smoke/06.webp",
        "hasAlpha": false
      }
    ]
  },
  {
    "id": "fog",
    "label": "Atmospheric Fog",
    "category": "fire-smoke",
    "defaultBlend": "screen",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "fog_01",
        "label": "Atmospheric 01",
        "src": "./textures/fog/01.webp",
        "hasAlpha": false
      },
      {
        "id": "fog_02",
        "label": "Atmospheric 02",
        "src": "./textures/fog/02.webp",
        "hasAlpha": false
      },
      {
        "id": "fog_03",
        "label": "Atmospheric 03",
        "src": "./textures/fog/03.webp",
        "hasAlpha": false
      },
      {
        "id": "fog_04",
        "label": "Atmospheric 04",
        "src": "./textures/fog/04.webp",
        "hasAlpha": false
      },
      {
        "id": "fog_05",
        "label": "Atmospheric 05",
        "src": "./textures/fog/05.webp",
        "hasAlpha": false
      },
      {
        "id": "fog_06",
        "label": "Atmospheric 06",
        "src": "./textures/fog/06.webp",
        "hasAlpha": false
      }
    ]
  },
  {
    "id": "lightning",
    "label": "Lightning Bolts",
    "category": "light-glass",
    "defaultBlend": "screen",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "lightning_01",
        "label": "Lightning 01",
        "src": "./textures/lightning/01.webp",
        "hasAlpha": true
      },
      {
        "id": "lightning_02",
        "label": "Lightning 02",
        "src": "./textures/lightning/02.webp",
        "hasAlpha": true
      },
      {
        "id": "lightning_03",
        "label": "Lightning 03",
        "src": "./textures/lightning/03.webp",
        "hasAlpha": true
      },
      {
        "id": "lightning_04",
        "label": "Lightning 04",
        "src": "./textures/lightning/04.webp",
        "hasAlpha": true
      },
      {
        "id": "lightning_05",
        "label": "Lightning 05",
        "src": "./textures/lightning/05.webp",
        "hasAlpha": true
      },
      {
        "id": "lightning_06",
        "label": "Lightning 06",
        "src": "./textures/lightning/06.webp",
        "hasAlpha": true
      }
    ]
  },
  {
    "id": "lens-flare",
    "label": "Lens Flares",
    "category": "light-glass",
    "defaultBlend": "screen",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "lens-flare_01",
        "label": "Lens 01",
        "src": "./textures/lens-flare/01.webp",
        "hasAlpha": false
      },
      {
        "id": "lens-flare_02",
        "label": "Lens 02",
        "src": "./textures/lens-flare/02.webp",
        "hasAlpha": false
      },
      {
        "id": "lens-flare_03",
        "label": "Lens 03",
        "src": "./textures/lens-flare/03.webp",
        "hasAlpha": false
      },
      {
        "id": "lens-flare_04",
        "label": "Lens 04",
        "src": "./textures/lens-flare/04.webp",
        "hasAlpha": false
      },
      {
        "id": "lens-flare_05",
        "label": "Lens 05",
        "src": "./textures/lens-flare/05.webp",
        "hasAlpha": false
      },
      {
        "id": "lens-flare_06",
        "label": "Lens 06",
        "src": "./textures/lens-flare/06.webp",
        "hasAlpha": false
      }
    ]
  },
  {
    "id": "broken-glass",
    "label": "Broken Glass",
    "category": "light-glass",
    "defaultBlend": "screen",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "broken-glass_01",
        "label": "Broken 01",
        "src": "./textures/broken-glass/01.webp",
        "hasAlpha": false
      },
      {
        "id": "broken-glass_02",
        "label": "Broken 02",
        "src": "./textures/broken-glass/02.webp",
        "hasAlpha": false
      },
      {
        "id": "broken-glass_03",
        "label": "Broken 03",
        "src": "./textures/broken-glass/03.webp",
        "hasAlpha": false
      },
      {
        "id": "broken-glass_04",
        "label": "Broken 04",
        "src": "./textures/broken-glass/04.webp",
        "hasAlpha": false
      },
      {
        "id": "broken-glass_05",
        "label": "Broken 05",
        "src": "./textures/broken-glass/05.webp",
        "hasAlpha": false
      },
      {
        "id": "broken-glass_06",
        "label": "Broken 06",
        "src": "./textures/broken-glass/06.webp",
        "hasAlpha": false
      }
    ]
  },
  {
    "id": "shattered-glass",
    "label": "Shattered Glass",
    "category": "light-glass",
    "defaultBlend": "screen",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "shattered-glass_01",
        "label": "Shattered 01",
        "src": "./textures/shattered-glass/01.webp",
        "hasAlpha": false
      },
      {
        "id": "shattered-glass_02",
        "label": "Shattered 02",
        "src": "./textures/shattered-glass/02.webp",
        "hasAlpha": false
      },
      {
        "id": "shattered-glass_03",
        "label": "Shattered 03",
        "src": "./textures/shattered-glass/03.webp",
        "hasAlpha": false
      },
      {
        "id": "shattered-glass_04",
        "label": "Shattered 04",
        "src": "./textures/shattered-glass/04.webp",
        "hasAlpha": false
      },
      {
        "id": "shattered-glass_05",
        "label": "Shattered 05",
        "src": "./textures/shattered-glass/05.webp",
        "hasAlpha": false
      },
      {
        "id": "shattered-glass_06",
        "label": "Shattered 06",
        "src": "./textures/shattered-glass/06.webp",
        "hasAlpha": false
      }
    ]
  },
  {
    "id": "vhs",
    "label": "Real VHS Scan",
    "category": "retro-art",
    "defaultBlend": "screen",
    "isSequence": false,
    "usableAsFrameFill": true,
    "usableAsBackground": true,
    "items": [
      {
        "id": "vhs_01",
        "label": "Real 01",
        "src": "./textures/vhs/01.webp",
        "hasAlpha": false
      },
      {
        "id": "vhs_02",
        "label": "Real 02",
        "src": "./textures/vhs/02.webp",
        "hasAlpha": false
      },
      {
        "id": "vhs_03",
        "label": "Real 03",
        "src": "./textures/vhs/03.webp",
        "hasAlpha": false
      },
      {
        "id": "vhs_04",
        "label": "Real 04",
        "src": "./textures/vhs/04.webp",
        "hasAlpha": false
      },
      {
        "id": "vhs_05",
        "label": "Real 05",
        "src": "./textures/vhs/05.webp",
        "hasAlpha": false
      },
      {
        "id": "vhs_06",
        "label": "Real 06",
        "src": "./textures/vhs/06.webp",
        "hasAlpha": false
      }
    ]
  },
  {
    "id": "watercolor",
    "label": "Watercolor Wash",
    "category": "retro-art",
    "defaultBlend": "multiply",
    "isSequence": false,
    "usableAsFrameFill": true,
    "usableAsBackground": true,
    "items": [
      {
        "id": "watercolor_01",
        "label": "Watercolor 01",
        "src": "./textures/watercolor/01.webp",
        "hasAlpha": true
      },
      {
        "id": "watercolor_02",
        "label": "Watercolor 02",
        "src": "./textures/watercolor/02.webp",
        "hasAlpha": true
      },
      {
        "id": "watercolor_03",
        "label": "Watercolor 03",
        "src": "./textures/watercolor/03.webp",
        "hasAlpha": true
      },
      {
        "id": "watercolor_04",
        "label": "Watercolor 04",
        "src": "./textures/watercolor/04.webp",
        "hasAlpha": true
      },
      {
        "id": "watercolor_05",
        "label": "Watercolor 05",
        "src": "./textures/watercolor/05.webp",
        "hasAlpha": true
      },
      {
        "id": "watercolor_06",
        "label": "Watercolor 06",
        "src": "./textures/watercolor/06.webp",
        "hasAlpha": true
      }
    ]
  },
  {
    "id": "ink",
    "label": "Organic Ink",
    "category": "retro-art",
    "defaultBlend": "multiply",
    "isSequence": false,
    "usableAsFrameFill": true,
    "usableAsBackground": false,
    "items": [
      {
        "id": "ink_01",
        "label": "Organic 01",
        "src": "./textures/ink/01.webp",
        "hasAlpha": true
      },
      {
        "id": "ink_02",
        "label": "Organic 02",
        "src": "./textures/ink/02.webp",
        "hasAlpha": true
      },
      {
        "id": "ink_03",
        "label": "Organic 03",
        "src": "./textures/ink/03.webp",
        "hasAlpha": true
      },
      {
        "id": "ink_04",
        "label": "Organic 04",
        "src": "./textures/ink/04.webp",
        "hasAlpha": true
      },
      {
        "id": "ink_05",
        "label": "Organic 05",
        "src": "./textures/ink/05.webp",
        "hasAlpha": true
      },
      {
        "id": "ink_06",
        "label": "Organic 06",
        "src": "./textures/ink/06.webp",
        "hasAlpha": true
      }
    ]
  },
  {
    "id": "splatter",
    "label": "Paint Splatter",
    "category": "retro-art",
    "defaultBlend": "source-over",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "splatter_01",
        "label": "Paint 01",
        "src": "./textures/splatter/01.webp",
        "hasAlpha": true
      },
      {
        "id": "splatter_02",
        "label": "Paint 02",
        "src": "./textures/splatter/02.webp",
        "hasAlpha": true
      },
      {
        "id": "splatter_03",
        "label": "Paint 03",
        "src": "./textures/splatter/03.webp",
        "hasAlpha": true
      },
      {
        "id": "splatter_04",
        "label": "Paint 04",
        "src": "./textures/splatter/04.webp",
        "hasAlpha": true
      },
      {
        "id": "splatter_05",
        "label": "Paint 05",
        "src": "./textures/splatter/05.webp",
        "hasAlpha": true
      },
      {
        "id": "splatter_06",
        "label": "Paint 06",
        "src": "./textures/splatter/06.webp",
        "hasAlpha": true
      }
    ]
  },
  {
    "id": "japanese-patterns",
    "label": "Japanese Patterns",
    "category": "patterns-grunge",
    "defaultBlend": "overlay",
    "isSequence": false,
    "usableAsFrameFill": true,
    "usableAsBackground": true,
    "items": [
      {
        "id": "japanese-patterns_01",
        "label": "Japanese 01",
        "src": "./textures/japanese-patterns/01.webp",
        "hasAlpha": false
      },
      {
        "id": "japanese-patterns_02",
        "label": "Japanese 02",
        "src": "./textures/japanese-patterns/02.webp",
        "hasAlpha": false
      },
      {
        "id": "japanese-patterns_03",
        "label": "Japanese 03",
        "src": "./textures/japanese-patterns/03.webp",
        "hasAlpha": false
      },
      {
        "id": "japanese-patterns_04",
        "label": "Japanese 04",
        "src": "./textures/japanese-patterns/04.webp",
        "hasAlpha": false
      },
      {
        "id": "japanese-patterns_05",
        "label": "Japanese 05",
        "src": "./textures/japanese-patterns/05.webp",
        "hasAlpha": false
      },
      {
        "id": "japanese-patterns_06",
        "label": "Japanese 06",
        "src": "./textures/japanese-patterns/06.webp",
        "hasAlpha": false
      },
      {
        "id": "japanese-patterns_07",
        "label": "Japanese 07",
        "src": "./textures/japanese-patterns/07.webp",
        "hasAlpha": false
      },
      {
        "id": "japanese-patterns_08",
        "label": "Japanese 08",
        "src": "./textures/japanese-patterns/08.webp",
        "hasAlpha": false
      }
    ]
  },
  {
    "id": "chains",
    "label": "Metal Chains",
    "category": "patterns-grunge",
    "defaultBlend": "source-over",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "chains_01",
        "label": "Metal 01",
        "src": "./textures/chains/01.webp",
        "hasAlpha": true
      },
      {
        "id": "chains_02",
        "label": "Metal 02",
        "src": "./textures/chains/02.webp",
        "hasAlpha": true
      },
      {
        "id": "chains_03",
        "label": "Metal 03",
        "src": "./textures/chains/03.webp",
        "hasAlpha": true
      },
      {
        "id": "chains_04",
        "label": "Metal 04",
        "src": "./textures/chains/04.webp",
        "hasAlpha": true
      },
      {
        "id": "chains_05",
        "label": "Metal 05",
        "src": "./textures/chains/05.webp",
        "hasAlpha": true
      }
    ]
  },
  {
    "id": "redaction",
    "label": "Redaction Tape",
    "category": "patterns-grunge",
    "defaultBlend": "source-over",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "redaction_01",
        "label": "Redaction 01",
        "src": "./textures/redaction/01.webp",
        "hasAlpha": true
      },
      {
        "id": "redaction_02",
        "label": "Redaction 02",
        "src": "./textures/redaction/02.webp",
        "hasAlpha": true
      },
      {
        "id": "redaction_03",
        "label": "Redaction 03",
        "src": "./textures/redaction/03.webp",
        "hasAlpha": true
      },
      {
        "id": "redaction_04",
        "label": "Redaction 04",
        "src": "./textures/redaction/04.webp",
        "hasAlpha": true
      },
      {
        "id": "redaction_05",
        "label": "Redaction 05",
        "src": "./textures/redaction/05.webp",
        "hasAlpha": true
      },
      {
        "id": "redaction_06",
        "label": "Redaction 06",
        "src": "./textures/redaction/06.webp",
        "hasAlpha": true
      }
    ]
  },
  {
    "id": "markers",
    "label": "Marker Doodles",
    "category": "patterns-grunge",
    "defaultBlend": "source-over",
    "isSequence": false,
    "usableAsFrameFill": false,
    "usableAsBackground": false,
    "items": [
      {
        "id": "markers_01_arrow",
        "label": "Arrow",
        "src": "./textures/markers/01_arrow.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_02_burst",
        "label": "Burst",
        "src": "./textures/markers/02_burst.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_03_crown",
        "label": "Crown",
        "src": "./textures/markers/03_crown.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_04_heart",
        "label": "Heart",
        "src": "./textures/markers/04_heart.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_05_line",
        "label": "Line",
        "src": "./textures/markers/05_line.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_06_scribble",
        "label": "Scribble",
        "src": "./textures/markers/06_scribble.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_07_speech",
        "label": "Speech",
        "src": "./textures/markers/07_speech.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_08_spiral",
        "label": "Spiral",
        "src": "./textures/markers/08_spiral.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_09_star",
        "label": "Star",
        "src": "./textures/markers/09_star.webp",
        "hasAlpha": true
      },
      {
        "id": "markers_10_skull",
        "label": "Skull",
        "src": "./textures/markers/10_skull.webp",
        "hasAlpha": true
      }
    ]
  }
];

export function findTextureById(textureId?: string): { pack: StudioTexturePack; item: StudioTextureItem } | null {
  if (!textureId) return null;
  for (const pack of STUDIO_TEXTURE_PACKS) {
    if (pack.isSequence && textureId === `seq_${pack.id}`) {
      return { pack, item: pack.items[0] };
    }
    const found = pack.items.find((it) => it.id === textureId);
    if (found) return { pack, item: found };
  }
  return null;
}

export function findTexturePackById(packId?: string): StudioTexturePack | null {
  if (!packId) return null;
  return STUDIO_TEXTURE_PACKS.find((p) => p.id === packId) ?? null;
}

const LIGHT_THUMB_PACKS = new Set([
  'watercolor',
  'ink',
  'splatter',
  'japanese-patterns',
  'chains',
  'redaction',
  'markers',
]);

const COVER_THUMB_PACKS = new Set([
  'japanese-patterns',
  'vhs',
  'broken-glass',
  'shattered-glass',
]);

export function getTextureThumbClass(packId: string, active = false): string {
  const tone = LIGHT_THUMB_PACKS.has(packId) ? 'thumb-light' : 'thumb-dark';
  const fit = COVER_THUMB_PACKS.has(packId) ? ' thumb-cover' : '';
  return `texture-thumb-btn ${tone}${fit}${active ? ' active' : ''}`;
}
