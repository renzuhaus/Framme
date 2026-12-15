import type {
  CanvasBackground,
  CanvasLayer,
  PhotoLayer,
  StudioProject,
  TextLayer,
} from '../types/studio';
import { computeFrameMetrics, getCanvasDimensions, mulberry32, rgba } from './math';
import { renderFrameBackdrop, renderFrameOverlayDetails } from './frames';
import { applyFxStack, buildFilmGradeCssFilter } from './fxEngine';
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
}

// Offscreen scratch for per-photo compositing (photo + film grade + per-photo FX cleanly clipped to cutout)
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

function renderBackground(
  ctx: CanvasRenderingContext2D,
  totalW: number,
  totalH: number,
  bg: CanvasBackground
) {
  ctx.save();

  if (bg.kind === 'gradient') {
    const rad = (bg.gradientAngle * Math.PI) / 180;
    const cx = totalW / 2;
    const cy = totalH / 2;
    const dx = Math.cos(rad) * cx;
    const dy = Math.sin(rad) * cy;
    const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    grad.addColorStop(0, bg.color);
    grad.addColorStop(1, bg.color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, totalW, totalH);
  } else {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, totalW, totalH);
  }

  // Tactile procedural paper/linen/cork/notebook/film textures
  if (bg.kind === 'texture') {
    if (bg.texture === 'paper' || bg.texture === 'dark-grain') {
      const rand = mulberry32(9021);
      const isDark = bg.texture === 'dark-grain';
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.032)' : 'rgba(62,46,28,0.036)';
      const count = Math.min(3200, Math.round((totalW * totalH) / 950));
      for (let i = 0; i < count; i++) {
        ctx.fillRect(rand() * totalW, rand() * totalH, 2.2, 2.2);
      }
    } else if (bg.texture === 'linen') {
      ctx.strokeStyle = 'rgba(72, 54, 34, 0.055)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < totalW; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, totalH);
        ctx.stroke();
      }
      for (let y = 0; y < totalH; y += 12) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(totalW, y);
        ctx.stroke();
      }
    } else if (bg.texture === 'cork') {
      ctx.fillStyle = '#C9A57B';
      ctx.fillRect(0, 0, totalW, totalH);
      const rand = mulberry32(4411);
      for (let i = 0; i < 1600; i++) {
        const x = rand() * totalW;
        const y = rand() * totalH;
        const w = 6 + rand() * 18;
        const h = 3 + rand() * 9;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(135, 92, 49, 0.22)' : 'rgba(235, 204, 165, 0.22)';
        ctx.fillRect(x, y, w, h);
      }
    } else if (bg.texture === 'grid-notebook') {
      ctx.strokeStyle = 'rgba(90, 120, 152, 0.16)';
      ctx.lineWidth = 1.5;
      const step = 48;
      for (let x = 0; x < totalW; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, totalH);
        ctx.stroke();
      }
      for (let y = 0; y < totalH; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(totalW, y);
        ctx.stroke();
      }
    } else if (bg.texture === 'film-mat') {
      ctx.fillStyle = '#1B1A1E';
      ctx.fillRect(0, 0, totalW, totalH);
      const holeW = 24;
      const holeH = 34;
      ctx.fillStyle = 'rgba(246, 242, 234, 0.14)';
      for (let x = 24; x < totalW; x += 56) {
        ctx.beginPath();
        ctx.roundRect(x, 18, holeW, holeH, 5);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(x, totalH - 18 - holeH, holeW, holeH, 5);
        ctx.fill();
      }
    }
  }

  // Panoramic blurred photo backdrop spanning all carousel slides
  if (bg.kind === 'photo' && bg.photoSrc) {
    const img = getCachedImage(bg.photoSrc);
    if (img) {
      ctx.save();
      const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const canvasAspect = totalW / Math.max(1, totalH);
      let dw = totalW;
      let dh = totalH;
      if (imgAspect > canvasAspect) {
        dh = totalH;
        dw = dh * imgAspect;
      } else {
        dw = totalW;
        dh = dw / imgAspect;
      }
      if (bg.photoBlur > 0) {
        ctx.filter = `blur(${bg.photoBlur}px)`;
      }
      ctx.drawImage(img, (totalW - dw) / 2, (totalH - dh) / 2, dw, dh);
      ctx.filter = 'none';
      if (bg.photoOpacity > 0.01) {
        ctx.fillStyle = rgba(bg.photoTint || '#1D1712', bg.photoOpacity);
        ctx.fillRect(0, 0, totalW, totalH);
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

function renderPhotoLayer(
  ctx: CanvasRenderingContext2D,
  layer: PhotoLayer,
  t: number,
  skipFx: boolean
) {
  const metrics = computeFrameMetrics(layer.width, layer.height, layer.frame);

  // 1. Frame outer body, material finishes, patterns, 35mm sprockets, drop shadow
  renderFrameBackdrop(ctx, metrics, layer.frame);

  // 2. Photo content + per-photo FX rendered inside an isolated offscreen canvas
  const scratch = getPhotoScratch(metrics.photoW, metrics.photoH);
  const img = getCachedImage(layer.src);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(metrics.photoX, metrics.photoY, metrics.photoW, metrics.photoH, layer.frame.innerRadius);
  ctx.clip();

  if (scratch) {
    const pctx = scratch.getContext('2d');
    if (pctx) {
      pctx.save();
      pctx.fillStyle = '#25211E';
      pctx.fillRect(0, 0, scratch.width, scratch.height);

      if (img) {
        // Apply CSS film-grade filter if present and not skipping FX
        const gradeFx = !skipFx
          ? layer.fx.find((f) => f.type === 'film-grade' && f.enabled)
          : undefined;
        if (gradeFx) {
          pctx.filter = buildFilmGradeCssFilter(gradeFx);
        }

        // Cover-fit image + inner pan/zoom/rotate transform
        const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const boxAspect = scratch.width / Math.max(1, scratch.height);
        let drawW = scratch.width;
        let drawH = scratch.height;
        if (imgAspect > boxAspect) {
          drawH = scratch.height;
          drawW = drawH * imgAspect;
        } else {
          drawW = scratch.width;
          drawH = drawW / imgAspect;
        }

        const crop = layer.innerCrop;
        pctx.translate(
          scratch.width / 2 + crop.offsetX * scratch.width * 0.5,
          scratch.height / 2 + crop.offsetY * scratch.height * 0.5
        );
        pctx.rotate((crop.rotation * Math.PI) / 180);
        pctx.scale(crop.scale, crop.scale);
        pctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        pctx.filter = 'none';
      } else {
        // Graceful tactile placeholder
        pctx.fillStyle = '#DDD3C3';
        pctx.fillRect(0, 0, scratch.width, scratch.height);
        pctx.fillStyle = '#75685A';
        pctx.font = `600 ${Math.round(scratch.width * 0.06)}px 'IBM Plex Mono', monospace`;
        pctx.textAlign = 'center';
        pctx.textBaseline = 'middle';
        pctx.fillText(layer.placeholderLabel || 'TAP TO ADD PHOTO', scratch.width / 2, scratch.height / 2);
      }
      pctx.restore();

      // Apply stackable per-photo FX (starburst, fire, embers/ash, light leaks, film grain, masks!)
      if (!skipFx && layer.fx.length > 0) {
        applyFxStack(pctx, scratch.width, scratch.height, layer.fx, t, img ?? scratch, layer.id + layer.src.slice(0, 28));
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

  // Optional highlight pill background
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
      // Manual letter spacing for crisp Canvas2D compatibility across all WebViews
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
  for (const layer of project.layers) {
    if (layer.type === 'photo') {
      if (layer.src) urls.push(layer.src);
      for (const fx of layer.fx) {
        if (fx.maskDataUrl) urls.push(fx.maskDataUrl);
      }
    }
  }
  for (const fx of project.globalFx) {
    if (fx.maskDataUrl) urls.push(fx.maskDataUrl);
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

  const scaleX = canvas.width / vpW;
  const scaleY = canvas.height / vpH;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-vpX, -vpY);

  // 1. Background spanning entire carousel / collage
  renderBackground(ctx, totalW, totalH, project.background);

  // 2. Layers ordered by zIndex
  const sortedLayers = [...project.layers]
    .filter((l) => l.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  for (const layer of sortedLayers) {
    ctx.save();
    ctx.globalAlpha = layer.opacity;
    ctx.translate(layer.x, layer.y);
    ctx.rotate((layer.rotation * Math.PI) / 180);

    if (layer.type === 'photo') {
      renderPhotoLayer(ctx, layer, t, skipFx);
    } else if (layer.type === 'text') {
      renderTextLayer(ctx, layer);
    } else if (layer.type === 'sticker') {
      renderStickerLayer(ctx, layer);
    }
    ctx.restore();
  }

  // 3. Global Canvas FX (spills naturally over Instax frames & carousel seams!)
  if (!skipFx && project.globalFx.length > 0) {
    applyFxStack(ctx, totalW, totalH, project.globalFx, t, canvas, `global_${project.id}`);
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
