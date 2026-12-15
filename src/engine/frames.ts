import type { FrameConfig } from '../types/studio';
import type { FrameMetrics } from './math';
import { mulberry32, rgba } from './math';
import { isFrameActive } from '../data/presets';
import { getCachedImage } from './imageCache';

function traceDeckledPaperPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number
) {
  const rand = mulberry32(seed);
  const seg = Math.max(12, Math.min(w, h) * 0.028);
  const amp = Math.max(4, Math.min(w, h) * 0.015);

  ctx.beginPath();
  ctx.moveTo(x, y);

  // Top edge
  for (let px = x + seg; px < x + w; px += seg) {
    ctx.lineTo(px, y + (rand() - 0.5) * amp * 2);
  }
  ctx.lineTo(x + w, y);

  // Right edge
  for (let py = y + seg; py < y + h; py += seg) {
    ctx.lineTo(x + w + (rand() - 0.5) * amp * 2, py);
  }
  ctx.lineTo(x + w, y + h);

  // Bottom edge
  for (let px = x + w - seg; px > x; px -= seg) {
    ctx.lineTo(px, y + h + (rand() - 0.5) * amp * 2);
  }
  ctx.lineTo(x, y + h);

  // Left edge
  for (let py = y + h - seg; py > y; py -= seg) {
    ctx.lineTo(x + (rand() - 0.5) * amp * 2, py);
  }
  ctx.closePath();
}

export function traceFrameOuterPath(
  ctx: CanvasRenderingContext2D,
  metrics: FrameMetrics,
  frame: FrameConfig
) {
  if (frame.archetype === 'torn-paper') {
    traceDeckledPaperPath(
      ctx,
      metrics.outerX,
      metrics.outerY,
      metrics.outerW,
      metrics.outerH,
      frame.deckleSeed
    );
  } else {
    ctx.beginPath();
    ctx.roundRect(
      metrics.outerX,
      metrics.outerY,
      metrics.outerW,
      metrics.outerH,
      frame.outerRadius
    );
  }
}

export function renderFrameBackdrop(
  ctx: CanvasRenderingContext2D,
  metrics: FrameMetrics,
  frame: FrameConfig
): void {
  if (!isFrameActive(frame)) {
    return;
  }

  // 1. Outer drop shadow + Base Fill
  ctx.save();
  if (frame.shadow.enabled) {
    ctx.shadowColor = rgba(frame.shadow.color, frame.shadow.opacity);
    ctx.shadowBlur = frame.shadow.blur;
    ctx.shadowOffsetX = frame.shadow.offsetX;
    ctx.shadowOffsetY = frame.shadow.offsetY;
  }

  traceFrameOuterPath(ctx, metrics, frame);

  if (frame.fillKind === 'gradient') {
    const rad = (frame.gradientAngle * Math.PI) / 180;
    const dx = Math.cos(rad) * metrics.outerW * 0.55;
    const dy = Math.sin(rad) * metrics.outerH * 0.55;
    const grad = ctx.createLinearGradient(-dx, -dy, dx, dy);
    grad.addColorStop(0, frame.color);
    grad.addColorStop(1, frame.color2);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = frame.color;
  }
  ctx.fill();
  ctx.restore();

  // 2. Clipped surface patterns, finishes, and 35mm sprockets
  ctx.save();
  traceFrameOuterPath(ctx, metrics, frame);
  ctx.clip();

  // Real Bundled Studio Texture Fill (Japanese Patterns, Watercolor, VHS, Ink!)
  if (frame.fillKind === 'texture' && frame.textureSrc) {
    const texImg = getCachedImage(frame.textureSrc);
    if (texImg) {
      ctx.save();
      if (frame.textureSrc.includes('japanese-patterns')) {
        // Tile seamless Japanese art richly across all borders and bottom chin
        const tileSize = Math.max(180, Math.round(metrics.outerW * 0.58));
        const pat = ctx.createPattern(texImg, 'repeat');
        if (pat && typeof DOMMatrix !== 'undefined' && pat.setTransform) {
          const s = tileSize / Math.max(1, texImg.naturalWidth);
          pat.setTransform(new DOMMatrix().translate(metrics.outerX, metrics.outerY).scale(s, s));
          ctx.fillStyle = pat;
          ctx.fillRect(metrics.outerX, metrics.outerY, metrics.outerW, metrics.outerH);
        } else {
          for (let ty = metrics.outerY; ty < metrics.outerY + metrics.outerH; ty += tileSize) {
            for (let tx = metrics.outerX; tx < metrics.outerX + metrics.outerW; tx += tileSize) {
              ctx.drawImage(texImg, tx, ty, tileSize, tileSize);
            }
          }
        }
      } else {
        if (frame.textureSrc.includes('watercolor') || frame.textureSrc.includes('/ink/')) {
          ctx.globalCompositeOperation = 'multiply';
          ctx.globalAlpha = 0.85;
        }
        const imgAspect = texImg.naturalWidth / Math.max(1, texImg.naturalHeight);
        const boxAspect = metrics.outerW / Math.max(1, metrics.outerH);
        let dw = metrics.outerW;
        let dh = metrics.outerH;
        if (imgAspect > boxAspect) {
          dh = metrics.outerH;
          dw = dh * imgAspect;
        } else {
          dw = metrics.outerW;
          dh = dw / imgAspect;
        }
        ctx.drawImage(texImg, -dw / 2, -dh / 2, dw, dh);
      }
      ctx.restore();
    }
  }

  // Pattern overlay
  if (frame.fillKind === 'pattern' && frame.pattern !== 'none') {
    ctx.save();
    ctx.strokeStyle = rgba(frame.color2, 0.35);
    ctx.fillStyle = rgba(frame.color2, 0.35);
    const step = Math.max(18, Math.round(metrics.outerW * 0.045));
    if (frame.pattern === 'dots') {
      for (let y = metrics.outerY + step / 2; y < metrics.outerY + metrics.outerH; y += step) {
        for (let x = metrics.outerX + step / 2; x < metrics.outerX + metrics.outerW; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, step * 0.14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (frame.pattern === 'stripes') {
      ctx.lineWidth = step * 0.35;
      for (let x = metrics.outerX - metrics.outerH; x < metrics.outerX + metrics.outerW + metrics.outerH; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, metrics.outerY);
        ctx.lineTo(x + metrics.outerH * 0.45, metrics.outerY + metrics.outerH);
        ctx.stroke();
      }
    } else if (frame.pattern === 'grid') {
      ctx.lineWidth = 1.5;
      for (let x = metrics.outerX; x < metrics.outerX + metrics.outerW; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, metrics.outerY);
        ctx.lineTo(x, metrics.outerY + metrics.outerH);
        ctx.stroke();
      }
      for (let y = metrics.outerY; y < metrics.outerY + metrics.outerH; y += step) {
        ctx.beginPath();
        ctx.moveTo(metrics.outerX, y);
        ctx.lineTo(metrics.outerX + metrics.outerW, y);
        ctx.stroke();
      }
    } else if (frame.pattern === 'checker') {
      let row = 0;
      for (let y = metrics.outerY; y < metrics.outerY + metrics.outerH; y += step) {
        let col = row % 2;
        for (let x = metrics.outerX; x < metrics.outerX + metrics.outerW; x += step) {
          if (col % 2 === 0) ctx.fillRect(x, y, step, step);
          col++;
        }
        row++;
      }
    }
    ctx.restore();
  }

  // Material finishes
  if (frame.finish === 'glossy') {
    const sheen = ctx.createLinearGradient(
      metrics.outerX,
      metrics.outerY,
      metrics.outerX + metrics.outerW,
      metrics.outerY + metrics.outerH
    );
    sheen.addColorStop(0, 'rgba(255,255,255,0.28)');
    sheen.addColorStop(0.32, 'rgba(255,255,255,0.03)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(metrics.outerX, metrics.outerY, metrics.outerW, metrics.outerH);
  } else if (frame.finish === 'aged') {
    const patina = ctx.createRadialGradient(
      0,
      0,
      metrics.outerW * 0.25,
      0,
      0,
      Math.max(metrics.outerW, metrics.outerH) * 0.72
    );
    patina.addColorStop(0, 'rgba(244, 224, 178, 0.04)');
    patina.addColorStop(1, 'rgba(176, 134, 72, 0.26)');
    ctx.fillStyle = patina;
    ctx.fillRect(metrics.outerX, metrics.outerY, metrics.outerW, metrics.outerH);
  } else if (frame.finish === 'linen') {
    ctx.strokeStyle = 'rgba(70, 52, 34, 0.055)';
    ctx.lineWidth = 1;
    const step = 6;
    for (let x = metrics.outerX; x < metrics.outerX + metrics.outerW; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, metrics.outerY);
      ctx.lineTo(x, metrics.outerY + metrics.outerH);
      ctx.stroke();
    }
    for (let y = metrics.outerY; y < metrics.outerY + metrics.outerH; y += step) {
      ctx.beginPath();
      ctx.moveTo(metrics.outerX, y);
      ctx.lineTo(metrics.outerX + metrics.outerW, y);
      ctx.stroke();
    }
  } else if (frame.finish === 'holographic') {
    const holo = ctx.createLinearGradient(
      metrics.outerX,
      metrics.outerY,
      metrics.outerX + metrics.outerW,
      metrics.outerY + metrics.outerH * 0.8
    );
    holo.addColorStop(0, 'rgba(255, 182, 232, 0.24)');
    holo.addColorStop(0.28, 'rgba(167, 233, 255, 0.26)');
    holo.addColorStop(0.55, 'rgba(255, 240, 172, 0.25)');
    holo.addColorStop(0.82, 'rgba(202, 176, 255, 0.28)');
    holo.addColorStop(1, 'rgba(146, 255, 225, 0.22)');
    ctx.fillStyle = holo;
    ctx.fillRect(metrics.outerX, metrics.outerY, metrics.outerW, metrics.outerH);
  } else if (frame.finish === 'matte') {
    // Subtle cardstock edge rim
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    traceFrameOuterPath(ctx, metrics, frame);
    ctx.stroke();
  }

  // 35mm Film Strip Sprockets & Amber Edge Code
  if (frame.archetype === 'film-35mm') {
    const holeW = Math.max(14, metrics.padTop * 0.34);
    const holeH = Math.max(16, metrics.padTop * 0.44);
    const step = holeW * 1.95;
    ctx.fillStyle = 'rgba(246, 242, 234, 0.92)';
    const topY = metrics.outerY + metrics.padTop * 0.45 - holeH / 2;
    const botY = metrics.photoY + metrics.photoH + metrics.padBottom * 0.55 - holeH / 2;

    for (let x = metrics.outerX + holeW * 1.2; x < metrics.outerX + metrics.outerW - holeW; x += step) {
      ctx.beginPath();
      ctx.roundRect(x - holeW / 2, topY, holeW, holeH, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(x - holeW / 2, botY, holeW, holeH, 3);
      ctx.fill();
    }

    ctx.fillStyle = '#F2BC5E';
    const fontSize = Math.max(11, Math.round(metrics.padTop * 0.21));
    ctx.font = `600 ${fontSize}px 'IBM Plex Mono', monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame.filmCode || 'FUJI 400 · 36A', metrics.photoX + 4, metrics.outerY + metrics.padTop * 0.14);
    ctx.textAlign = 'right';
    ctx.fillText('▸ 36A', metrics.photoX + metrics.photoW - 4, metrics.outerY + metrics.outerH - metrics.padBottom * 0.15);
  }

  // Torn paper soft fibrous border highlight
  if (frame.archetype === 'torn-paper') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3;
    traceFrameOuterPath(ctx, metrics, frame);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderFrameOverlayDetails(
  ctx: CanvasRenderingContext2D,
  metrics: FrameMetrics,
  frame: FrameConfig
): void {
  const active = isFrameActive(frame);
  // Recessed inner bevel shadow around the photo window
  if (active && frame.innerBevel > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(metrics.photoX, metrics.photoY, metrics.photoW, metrics.photoH, frame.innerRadius);
    ctx.strokeStyle = `rgba(25, 18, 12, ${(0.22 * frame.innerBevel).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, metrics.outerW * 0.005 * frame.innerBevel);
    ctx.stroke();

    if (frame.archetype === 'gallery-mat') {
      ctx.strokeStyle = 'rgba(215, 205, 190, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(
        metrics.photoX - 3,
        metrics.photoY - 3,
        metrics.photoW + 6,
        metrics.photoH + 6,
        frame.innerRadius
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // Anchored bottom-chin caption
  if (active && frame.chinCaption.enabled && frame.chinCaption.text.trim()) {
    ctx.save();
    const { text, fontFamily, color, size, align } = frame.chinCaption;
    const scaledSize = Math.max(14, size * (metrics.photoW / 600));
    ctx.font = `600 ${scaledSize}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    let tx = 0;
    if (align === 'left') tx = metrics.photoX + 6;
    else if (align === 'right') tx = metrics.photoX + metrics.photoW - 6;
    ctx.fillText(text, tx, metrics.chinCenterY, metrics.photoW);
    ctx.restore();
  }

  // Anchored Retro Date Stamp (only when frame is active or placed inside photo corner)
  if (active && frame.dateStamp.enabled && frame.dateStamp.text.trim()) {
    ctx.save();
    const { text, style, color, position } = frame.dateStamp;
    const refSize = Math.max(16, Math.round(metrics.photoW * 0.068));

    if (style === 'quartz-led') {
      ctx.font = `400 ${Math.round(refSize * 1.2)}px 'VT323', monospace`;
      ctx.shadowColor = rgba(color, 0.82);
      ctx.shadowBlur = 10;
    } else if (style === 'film-code') {
      ctx.font = `600 ${Math.round(refSize * 0.72)}px 'IBM Plex Mono', monospace`;
    } else {
      ctx.font = `600 ${Math.round(refSize * 0.95)}px 'Caveat', cursive`;
    }

    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';

    if (position === 'chin-right' && frame.archetype !== 'none' && metrics.padBottom > 24) {
      ctx.textBaseline = 'middle';
      ctx.fillText(text, metrics.photoX + metrics.photoW - 4, metrics.chinCenterY);
    } else {
      ctx.fillText(
        text,
        metrics.photoX + metrics.photoW - Math.max(14, metrics.photoW * 0.04),
        metrics.photoY + metrics.photoH - Math.max(12, metrics.photoH * 0.035)
      );
    }
    ctx.restore();
  }
}
