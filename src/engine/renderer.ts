import type {
  CanvasBackground,
  CanvasLayer,
  PhotoLayer,
  StudioProject,
  TextLayer,
} from '../types/studio';
import { computeFrameMetrics, getCanvasDimensions, mulberry32, rgba } from './math';
import { isFrameActive } from '../data/presets';
import { renderFrameBackdrop, renderFrameOverlayDetails } from './frames';
import { applyFxStack, buildFilmGradeCssFilter } from './fxEngine';
import { applyChromaKey, applyLensPerspectiveFix, applySkyReplacement } from './fxPixel';
import { getCachedImage, preloadImage } from './imageCache';
import { renderStickerLayer } from './stickers';

export interface RenderOptions {
  /** Normalized loop time in [0, 1) */
  timeT?: number;
  /** Viewport offset in logical canvas coordinates (for single-slide export or Carousel Pan Reel) */
  viewportX?: number;
  viewportY?: number;
  viewportW?: number;
  viewportH?: number;
  /** Skip all FX (for Hold-to-Compare Before/After) */
  skipFx?: boolean;
  /** Show subtle SCRL slide seam dashed guides in editor preview */
  showSlideSeams?: boolean;
  /** Use fast adaptive proxy resolution for heavy pixel FX during interactive mobile editing */
  isPreview?: boolean;
}

// Offscreen scratch for per-photo compositing
let photoScratchCanvas: HTMLCanvasElement | null = null;
function getPhotoScratch(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!photoScratchCanvas) photoScratchCanvas = document.createElement('canvas');
  const cw = Math.max(1, Math.round(w));
  const ch = Math.max(1, Math.round(h));
  if (photoScratchCanvas.width !== cw || photoScratchCanvas.height !== ch) {
    photoScratchCanvas.width = cw;
    photoScratchCanvas.height = ch;
  }
  const pctx = photoScratchCanvas.getContext('2d');
  pctx?.clearRect(0, 0, cw, ch);
  return photoScratchCanvas;
}

// Cached procedural background canvas — eliminates redrawing 3,200 grain rects on every animation frame!
let bgCacheCanvas: HTMLCanvasElement | null = null;
let bgCacheKey = '';

function getCachedBackgroundCanvas(
  totalW: number,
  totalH: number,
  bg: CanvasBackground
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const maxW = 1600;
  const scale = Math.min(1, maxW / Math.max(totalW, totalH));
  const bw = Math.max(2, Math.round(totalW * scale));
  const bh = Math.max(2, Math.round(totalH * scale));
  const activeBgSrc =
    bg.kind === 'photo'
      ? bg.photoSrc || ''
      : bg.kind === 'studio-texture'
      ? bg.studioTextureSrc || ''
      : '';
  const photoImg = activeBgSrc ? getCachedImage(activeBgSrc) : null;
  const srcKey = photoImg ? `${activeBgSrc.length}:${activeBgSrc.slice(0, 96)}:${activeBgSrc.slice(-24)}` : 'none';
  const key = `${bw}x${bh}|${bg.kind}|${bg.color}|${bg.color2}|${bg.gradientAngle}|${bg.texture}|${bg.photoBlur}|${bg.photoTint}|${bg.photoOpacity}|${srcKey}`;

  if (bgCacheCanvas && bgCacheKey === key) {
    return bgCacheCanvas;
  }

  if (!bgCacheCanvas) bgCacheCanvas = document.createElement('canvas');
  bgCacheCanvas.width = bw;
  bgCacheCanvas.height = bh;
  const ctx = bgCacheCanvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  if (bg.kind === 'gradient') {
    const rad = (bg.gradientAngle * Math.PI) / 180;
    const cx = bw / 2;
    const cy = bh / 2;
    const dx = Math.cos(rad) * cx;
    const dy = Math.sin(rad) * cy;
    const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    grad.addColorStop(0, bg.color);
    grad.addColorStop(1, bg.color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, bw, bh);
  } else {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, bw, bh);
  }

  if (bg.kind === 'texture') {
    if (bg.texture === 'paper' || bg.texture === 'dark-grain') {
      const rand = mulberry32(9021);
      const isDark = bg.texture === 'dark-grain';
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.036)' : 'rgba(62,46,28,0.04)';
      const count = Math.min(2600, Math.round((bw * bh) / 480));
      for (let i = 0; i < count; i++) {
        ctx.fillRect(rand() * bw, rand() * bh, 1.8, 1.8);
      }
    } else if (bg.texture === 'linen') {
      ctx.strokeStyle = 'rgba(72, 54, 34, 0.055)';
      ctx.lineWidth = 1;
      const step = Math.max(6, Math.round(12 * scale));
      for (let x = 0; x < bw; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, bh);
        ctx.stroke();
      }
      for (let y = 0; y < bh; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(bw, y);
        ctx.stroke();
      }
    } else if (bg.texture === 'cork') {
      ctx.fillStyle = '#C9A57B';
      ctx.fillRect(0, 0, bw, bh);
      const rand = mulberry32(4411);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(135, 92, 49, 0.22)' : 'rgba(235, 204, 165, 0.22)';
        ctx.fillRect(rand() * bw, rand() * bh, 4 + rand() * 12, 2 + rand() * 6);
      }
    } else if (bg.texture === 'grid-notebook') {
      ctx.strokeStyle = 'rgba(90, 120, 152, 0.16)';
      ctx.lineWidth = 1;
      const step = Math.max(16, Math.round(48 * scale));
      for (let x = 0; x < bw; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, bh);
        ctx.stroke();
      }
      for (let y = 0; y < bh; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(bw, y);
        ctx.stroke();
      }
    } else if (bg.texture === 'film-mat') {
      ctx.fillStyle = '#1B1A1E';
      ctx.fillRect(0, 0, bw, bh);
      const holeW = Math.max(8, Math.round(24 * scale));
      const holeH = Math.max(12, Math.round(34 * scale));
      const step = Math.max(20, Math.round(56 * scale));
      const pad = Math.max(8, Math.round(18 * scale));
      ctx.fillStyle = 'rgba(246, 242, 234, 0.15)';
      for (let x = pad; x < bw; x += step) {
        ctx.beginPath();
        ctx.roundRect(x, pad, holeW, holeH, 3);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(x, bh - pad - holeH, holeW, holeH, 3);
        ctx.fill();
      }
    }
  }

  if ((bg.kind === 'photo' || bg.kind === 'studio-texture') && photoImg) {
    if (bg.kind === 'studio-texture' && activeBgSrc.includes('japanese-patterns')) {
      // Seamlessly tile Japanese patterns across 1..10 SCRL panoramic slides
      const tileSize = Math.max(240, Math.round(bh * 0.85));
      for (let ty = 0; ty < bh; ty += tileSize) {
        for (let tx = 0; tx < bw; tx += tileSize) {
          ctx.drawImage(photoImg, tx, ty, tileSize, tileSize);
        }
      }
    } else {
      const imgAspect = photoImg.naturalWidth / Math.max(1, photoImg.naturalHeight);
      const canvasAspect = bw / Math.max(1, bh);
      let dw = bw;
      let dh = bh;
      if (imgAspect > canvasAspect) {
        dh = bh;
        dw = dh * imgAspect;
      } else {
        dw = bw;
        dh = dw / imgAspect;
      }
      if (bg.kind === 'photo' && bg.photoBlur > 0) {
        ctx.filter = `blur(${Math.round(bg.photoBlur * scale)}px)`;
      }
      if (bg.kind === 'studio-texture' && activeBgSrc.includes('watercolor')) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = 0.88;
      }
      ctx.drawImage(photoImg, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.filter = 'none';
      if (bg.kind === 'photo' && bg.photoOpacity > 0.01) {
        ctx.fillStyle = rgba(bg.photoTint || '#1D1712', bg.photoOpacity);
        ctx.fillRect(0, 0, bw, bh);
      }
    }
  }
  ctx.restore();

  bgCacheKey = key;
  return bgCacheCanvas;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sw: number,
  sh: number,
  crop: PhotoLayer['innerCrop']
) {
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAspect = sw / Math.max(1, sh);
  let drawW = sw;
  let drawH = sh;
  if (imgAspect > boxAspect) {
    drawH = sh;
    drawW = drawH * imgAspect;
  } else {
    drawW = sw;
    drawH = drawW / imgAspect;
  }
  ctx.save();
  ctx.translate(sw / 2 + crop.offsetX * sw * 0.5, sh / 2 + crop.offsetY * sh * 0.5);
  ctx.rotate((crop.rotation * Math.PI) / 180);
  ctx.scale(crop.scale, crop.scale);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function renderPhotoLayer(
  ctx: CanvasRenderingContext2D,
  layer: PhotoLayer,
  t: number,
  skipFx: boolean,
  isPreview: boolean
) {
  const metrics = computeFrameMetrics(layer.width, layer.height, layer.frame);
  const frameOn = isFrameActive(layer.frame);

  // Optional grounded Contact Shadow beneath subject / frame
  if (layer.contactShadow?.enabled) {
    const cs = layer.contactShadow;
    ctx.save();
    const rx = metrics.outerW * cs.spreadX * 0.5;
    const ry = Math.max(8, metrics.outerH * cs.height * 0.5);
    const cy = metrics.outerY + metrics.outerH + metrics.outerH * cs.offsetY;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(10, 7, 5, ${cs.opacity.toFixed(2)})`);
    g.addColorStop(0.6, `rgba(10, 7, 5, ${(cs.opacity * 0.4).toFixed(2)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.translate(0, cy);
    ctx.scale(1, ry / Math.max(1, rx));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1. Frame outer body, material finishes, patterns, 35mm sprockets, drop shadow
  renderFrameBackdrop(ctx, metrics, layer.frame);

  // 2. Photo content + cleanup + compositing + per-photo FX inside isolated scratch canvas
  // Cap internal preview photo scratch to 640px max edge for buttery mobile editing; full size on export!
  const previewCap = isPreview ? Math.min(1, 640 / Math.max(metrics.photoW, metrics.photoH)) : 1;
  const sw = Math.max(2, Math.round(metrics.photoW * previewCap));
  const sh = Math.max(2, Math.round(metrics.photoH * previewCap));
  const scratch = getPhotoScratch(sw, sh);

  ctx.save();
  if (frameOn && layer.frame.innerRadius > 0) {
    ctx.beginPath();
    ctx.roundRect(metrics.photoX, metrics.photoY, metrics.photoW, metrics.photoH, layer.frame.innerRadius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(metrics.photoX, metrics.photoY, metrics.photoW, metrics.photoH);
    ctx.clip();
  }

  if (scratch) {
    const pctx = scratch.getContext('2d');
    if (pctx) {
      pctx.save();

      // Determine active image (single photo or multi-photo sequence!)
      const seq = layer.sequenceFrames && layer.sequenceFrames.length > 1 ? layer.sequenceFrames : null;
      const gradeFx = !skipFx
        ? layer.fx.find((f) => f.type === 'film-grade' && f.enabled)
        : undefined;
      if (gradeFx) {
        pctx.filter = buildFilmGradeCssFilter(gradeFx);
      }

      let primaryImg: HTMLImageElement | null = null;

      if (seq) {
        if (layer.sequenceMode === 'stop-motion') {
          const idx = Math.floor(t * seq.length) % seq.length;
          primaryImg = getCachedImage(seq[idx]) ?? getCachedImage(layer.src);
          if (primaryImg) drawCoverImage(pctx, primaryImg, sw, sh, layer.innerCrop);
        } else if (layer.sequenceMode === 'time-slice') {
          const sliceW = sw / seq.length;
          seq.forEach((src, idx) => {
            const im = getCachedImage(src);
            if (!im) return;
            if (idx === 0) primaryImg = im;
            pctx.save();
            pctx.beginPath();
            pctx.rect(idx * sliceW, 0, sliceW + 1, sh);
            pctx.clip();
            drawCoverImage(pctx, im, sw, sh, layer.innerCrop);
            pctx.restore();
          });
        } else {
          // Stroboscopic multi-exposure action composite!
          seq.forEach((src, idx) => {
            const im = getCachedImage(src);
            if (!im) return;
            if (idx === 0) primaryImg = im;
            pctx.save();
            pctx.globalAlpha = idx === 0 ? 1 : 1 / (idx + 1.15);
            pctx.globalCompositeOperation = idx === 0 ? 'source-over' : 'lighten';
            drawCoverImage(pctx, im, sw, sh, layer.innerCrop);
            pctx.restore();
          });
        }
      } else {
        primaryImg = getCachedImage(layer.src);
        if (primaryImg) {
          drawCoverImage(pctx, primaryImg, sw, sh, layer.innerCrop);
        } else {
          pctx.fillStyle = '#DDD3C3';
          pctx.fillRect(0, 0, sw, sh);
          pctx.fillStyle = '#75685A';
          pctx.font = `600 ${Math.round(sw * 0.06)}px 'IBM Plex Mono', monospace`;
          pctx.textAlign = 'center';
          pctx.textBaseline = 'middle';
          pctx.fillText(layer.placeholderLabel || 'TAP TO ADD PHOTO', sw / 2, sh / 2);
        }
      }
      pctx.filter = 'none';
      pctx.restore();

      // 2b. Non-destructive painted Cleanup overlay (Healing / Clone Stamp / Skin Smooth)
      if (!skipFx && layer.cleanupOverlayUrl) {
        const cleanImg = getCachedImage(layer.cleanupOverlayUrl);
        if (cleanImg) {
          pctx.drawImage(cleanImg, 0, 0, sw, sh);
        }
      }

      // 2c. Lens Distortion, Perspective Keystone, Glare & Lighting Match
      if (!skipFx && layer.lensFix?.enabled) {
        applyLensPerspectiveFix(pctx, sw, sh, layer.lensFix, isPreview);
      }

      // 2d. Sky Replacement (feathered horizon blend)
      if (!skipFx && layer.skyReplace?.enabled) {
        applySkyReplacement(pctx, sw, sh, layer.skyReplace);
      }

      // 2e. Stackable Per-Photo VFX across all 7 categories
      if (!skipFx && layer.fx.length > 0) {
        applyFxStack(
          pctx,
          sw,
          sh,
          layer.fx,
          t,
          primaryImg ?? scratch,
          layer.id + layer.src.slice(0, 28),
          isPreview
        );
      }

      // 2f. Green Screen / Chroma & Luma Key Cutout
      if (!skipFx && layer.chromaKey?.enabled) {
        applyChromaKey(pctx, sw, sh, layer.chromaKey, isPreview);
      }

      // 2g. Offline AI Subject Cutout / Manual Cutout Mask (plus optional edge feather)
      if (!skipFx && layer.cutoutMaskUrl) {
        const cutImg = getCachedImage(layer.cutoutMaskUrl);
        if (cutImg) {
          pctx.save();
          pctx.globalCompositeOperation = layer.cutoutInverted ? 'destination-out' : 'destination-in';
          if ((layer.edgeFeather ?? 0) > 0.02) {
            pctx.filter = `blur(${Math.round((layer.edgeFeather ?? 0) * 10)}px)`;
          }
          pctx.drawImage(cutImg, 0, 0, sw, sh);
          pctx.filter = 'none';
          pctx.restore();
        }
      }

      ctx.drawImage(scratch, metrics.photoX, metrics.photoY, metrics.photoW, metrics.photoH);
    }
  }
  ctx.restore();

  // 3. Inner bevel, anchored chin caption, and retro date stamp
  renderFrameOverlayDetails(ctx, metrics, layer.frame);
}

function renderTextLayer(ctx: CanvasRenderingContext2D, layer: TextLayer) {
  ctx.save();
  ctx.font = `600 ${layer.fontSize}px ${layer.fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = layer.align;

  const lines = layer.text.split('\n');
  const lineH = layer.fontSize * layer.lineHeight;
  const totalH = lines.length * lineH;

  let maxLineW = 0;
  for (const line of lines) {
    const m = ctx.measureText(line);
    const w = m.width + Math.max(0, line.length - 1) * layer.letterSpacing;
    if (w > maxLineW) maxLineW = w;
  }

  if (layer.backgroundColor) {
    const pad = layer.backgroundPadding || 14;
    const bx =
      layer.align === 'left'
        ? -layer.width / 2 - pad
        : layer.align === 'right'
        ? layer.width / 2 - maxLineW - pad
        : -maxLineW / 2 - pad;
    ctx.fillStyle = layer.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(bx, -totalH / 2 - pad * 0.65, maxLineW + pad * 2, totalH + pad * 1.3, 12);
    ctx.fill();
  }

  if (layer.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
  }

  ctx.fillStyle = layer.color;
  const anchorX =
    layer.align === 'left'
      ? -layer.width / 2
      : layer.align === 'right'
      ? layer.width / 2
      : 0;

  lines.forEach((line, i) => {
    const y = -totalH / 2 + lineH * (i + 0.5);
    if (Math.abs(layer.letterSpacing) < 0.2) {
      ctx.fillText(line, anchorX, y);
    } else {
      const chars = Array.from(line);
      const totalLineW =
        chars.reduce((acc, ch) => acc + ctx.measureText(ch).width, 0) +
        Math.max(0, chars.length - 1) * layer.letterSpacing;
      let cursor =
        layer.align === 'left'
          ? anchorX
          : layer.align === 'right'
          ? anchorX - totalLineW
          : anchorX - totalLineW / 2;
      ctx.textAlign = 'left';
      for (const ch of chars) {
        ctx.fillText(ch, cursor, y);
        cursor += ctx.measureText(ch).width + layer.letterSpacing;
      }
      ctx.textAlign = layer.align;
    }
  });
  ctx.restore();
}

export async function preloadProjectAssets(project: StudioProject): Promise<void> {
  const urls: string[] = [];
  if (project.background.kind === 'photo' && project.background.photoSrc) {
    urls.push(project.background.photoSrc);
  }
  if (project.background.kind === 'studio-texture' && project.background.studioTextureSrc) {
    urls.push(project.background.studioTextureSrc);
  }
  for (const layer of project.layers) {
    if (layer.type === 'photo') {
      if (layer.src) urls.push(layer.src);
      if (layer.frame.textureSrc) urls.push(layer.frame.textureSrc);
      if (layer.cleanupOverlayUrl) urls.push(layer.cleanupOverlayUrl);
      if (layer.cutoutMaskUrl) urls.push(layer.cutoutMaskUrl);
      if (layer.skyReplace?.customSkySrc) urls.push(layer.skyReplace.customSkySrc);
      if (layer.sequenceFrames) urls.push(...layer.sequenceFrames);
      for (const fx of layer.fx) {
        if (fx.maskDataUrl) urls.push(fx.maskDataUrl);
        if (fx.textureSrc) urls.push(fx.textureSrc);
        if (fx.textureFrames) urls.push(...fx.textureFrames);
      }
    }
  }
  for (const fx of project.globalFx) {
    if (fx.maskDataUrl) urls.push(fx.maskDataUrl);
    if (fx.textureSrc) urls.push(fx.textureSrc);
    if (fx.textureFrames) urls.push(...fx.textureFrames);
  }
  await Promise.all(urls.map((u) => preloadImage(u)));
}

export function renderProjectToCanvas(
  canvas: HTMLCanvasElement,
  project: StudioProject,
  options: RenderOptions = {}
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { slideW, totalW, totalH } = getCanvasDimensions(project.aspectRatio, project.slideCount);
  const vpX = options.viewportX ?? 0;
  const vpY = options.viewportY ?? 0;
  const vpW = options.viewportW ?? totalW;
  const vpH = options.viewportH ?? totalH;
  const t = options.timeT ?? 0;
  const skipFx = options.skipFx ?? false;
  const isPreview = options.isPreview ?? false;

  const scaleX = canvas.width / vpW;
  const scaleY = canvas.height / vpH;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-vpX, -vpY);

  // 1. Cached Background (fast single drawImage!)
  const bgCanvas = getCachedBackgroundCanvas(totalW, totalH, project.background);
  if (bgCanvas) {
    ctx.drawImage(bgCanvas, 0, 0, totalW, totalH);
  } else {
    ctx.fillStyle = project.background.color;
    ctx.fillRect(0, 0, totalW, totalH);
  }

  // 2. Layers ordered by zIndex (supporting per-layer Blend Modes for Double/Multi-Exposure!)
  const sortedLayers = [...project.layers]
    .filter((l) => l.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  for (const layer of sortedLayers) {
    ctx.save();
    ctx.globalAlpha = layer.opacity;
    if (layer.blendMode && layer.blendMode !== 'source-over') {
      ctx.globalCompositeOperation = layer.blendMode;
    }
    ctx.translate(layer.x, layer.y);
    ctx.rotate((layer.rotation * Math.PI) / 180);

    if (layer.type === 'photo') {
      renderPhotoLayer(ctx, layer, t, skipFx, isPreview);
    } else if (layer.type === 'text') {
      renderTextLayer(ctx, layer);
    } else if (layer.type === 'sticker') {
      renderStickerLayer(ctx, layer);
    }
    ctx.restore();
  }

  // 3. Global Canvas FX (spills over Instax frames & SCRL carousel seams!)
  if (!skipFx && project.globalFx.length > 0) {
    applyFxStack(ctx, totalW, totalH, project.globalFx, t, canvas, `global_${project.id}`, isPreview);
  }

  // 4. Optional subtle SCRL slide seam dashed lines in editor preview
  if (options.showSlideSeams && project.slideCount > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 93, 57, 0.65)';
    ctx.lineWidth = Math.max(2, 2.5 / scaleX);
    ctx.setLineDash([16 / scaleX, 12 / scaleX]);
    for (let i = 1; i < project.slideCount; i++) {
      const seamX = i * slideW;
      ctx.beginPath();
      ctx.moveTo(seamX, 0);
      ctx.lineTo(seamX, totalH);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export function getLayerHitBox(layer: CanvasLayer): { w: number; h: number } {
  if (layer.type === 'photo') {
    const m = computeFrameMetrics(layer.width, layer.height, layer.frame);
    return { w: m.outerW, h: m.outerH };
  }
  return { w: layer.width, h: layer.height };
}
