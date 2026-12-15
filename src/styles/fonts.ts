// Bundled 100% offline fonts so Framme renders identically in Android APK with zero network access
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';

import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';

import '@fontsource/caveat/400.css';
import '@fontsource/caveat/600.css';
import '@fontsource/caveat/700.css';

import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';

import '@fontsource/special-elite/400.css';
import '@fontsource/vt323/400.css';

export interface FontOption {
  id: string;
  label: string;
  family: string;
  category: 'handwritten' | 'editorial' | 'typewriter' | 'modern' | 'retro';
}

export const STUDIO_FONTS: FontOption[] = [
  { id: 'caveat', label: 'Sharpie Note', family: "'Caveat', cursive", category: 'handwritten' },
  { id: 'instrument', label: 'Editorial Serif', family: "'Instrument Serif', Georgia, serif", category: 'editorial' },
  { id: 'special-elite', label: 'Typewriter', family: "'Special Elite', monospace", category: 'typewriter' },
  { id: 'ibm-mono', label: 'Film Code', family: "'IBM Plex Mono', monospace", category: 'typewriter' },
  { id: 'dm-sans', label: 'Clean Sans', family: "'DM Sans', sans-serif", category: 'modern' },
  { id: 'vt323', label: 'Quartz LED', family: "'VT323', monospace", category: 'retro' },
];
