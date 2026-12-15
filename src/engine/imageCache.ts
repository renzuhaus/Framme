export interface HighlightPeak {
  x: number; // 0..1
  y: number; // 0..1
  brightness: number; // 0..1
}

const imageMap = new Map<string, HTMLImageElement>();
const loadingMap = new Map<string, Promise<HTMLImageElement | null>>();
const highlightCache = new Map<string, HighlightPeak[]>();
const listeners = new Set<() => void>();

export function onImageCacheUpdate(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyLoaded() {
  listeners.forEach((cb) => cb());
}

export function getCachedImage(src: string | undefined): HTMLImageElement | null {
  if (!src) return null;
  const existing = imageMap.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return existing;
  }
  if (!loadingMap.has(src)) {
    void preloadImage(src);
  }
  return null;
}

export function preloadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imageMap.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  const inflight = loadingMap.get(src);
  if (inflight) return inflight;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageMap.set(src, img);
      loadingMap.delete(src);
      notifyLoaded();
      resolve(img);
    };
    img.onerror = () => {
      loadingMap.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  loadingMap.set(src, p);
  return p;
}

/**
 * Samples a downscaled copy of a source canvas or image to locate bright specular
 * highlights for authentic highlight-reactive Starburst / Kira-Kira glints.
 */
export function detectBrightHighlights(
  source: HTMLImageElement | HTMLCanvasElement,
  cacheKey: string,
  threshold = 0.68,
  maxPeaks = 16
): HighlightPeak[] {
  const fullKey = `${cacheKey}_${Math.round(threshold * 100)}_${maxPeaks}`;
  const cached = highlightCache.get(fullKey);
  if (cached) return cached;

  if (typeof document === 'undefined') return [];
  const sampleSize = 48;
  const c = document.createElement('canvas');
  c.width = sampleSize;
  c.height = sampleSize;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  try {
    ctx.drawImage(source, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    const candidates: HighlightPeak[] = [];
    for (let y = 2; y < sampleSize - 2; y += 2) {
      for (let x = 2; x < sampleSize - 2; x += 2) {
        const idx = (y * sampleSize + x) * 4;
        const r = data[idx] / 255;
        const g = data[idx + 1] / 255;
        const b = data[idx + 2] / 255;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum >= threshold) {
          candidates.push({
            x: (x + 0.5) / sampleSize,
            y: (y + 0.5) / sampleSize,
            brightness: lum,
          });
        }
      }
    }

    candidates.sort((a, b) => b.brightness - a.brightness);

    // Non-maximum suppression so sparkles don't clump on one pixel
    const picked: HighlightPeak[] = [];
    const minDistSq = 0.016; // ~12.6% normalized spacing
    for (const cand of candidates) {
      if (picked.length >= maxPeaks) break;
      const tooClose = picked.some((p) => {
        const dx = p.x - cand.x;
        const dy = p.y - cand.y;
        return dx * dx + dy * dy < minDistSq;
      });
      if (!tooClose) picked.push(cand);
    }

    if (highlightCache.size > 120) {
      highlightCache.clear();
    }
    highlightCache.set(fullKey, picked);
    return picked;
  } catch {
    return [];
  }
}
