import type {
  ChromaKeyConfig,
  FxLayer,
  LensPerspectiveConfig,
  SkyReplaceConfig,
} from '../types/studio';
import { clamp, hexToRgb, lerp, loopProgress, mulberry32, periodicSin } from './math';
import { getCachedImage } from './imageCache';
import { renderBuiltinSkyBackdrop } from './fxPractical';

let workCanvasA: HTMLCanvasElement | null = null;
let workCanvasB: HTMLCanvasElement | null = null;

function getWorkCanvas(slot: 'a' | 'b', w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  let c = slot === 'a' ? workCanvasA : workCanvasB;
  if (!c) {
    c = document.createElement('canvas');
    if (slot === 'a') workCanvasA = c;
    else workCanvasB = c;
  }
  const cw = Math.max(2, Math.round(w));
  const ch = Math.max(2, Math.round(h));
  if (c.width !== cw || c.height !== ch) {
    c.width = cw;
    c.height = ch;
  }
  return c;
}

/**
 * Adaptive pixel-effect runner: processes pixel-heavy effects at fast proxy resolution
 * during interactive mobile preview (maxEdge ~ 360px) and at full HD resolution on export.
 */
function runPixelProcessor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isPreview: boolean,
  processor: (data: Uint8ClampedArray, pw: number, ph: number) => void
) {
  const maxEdge = isPreview ? 340 : 1440;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const pw = Math.max(2, Math.round(w * scale));
  const ph = Math.max(2, Math.round(h * scale));
  const work = getWorkCanvas('a', pw, ph);
  if (!work) return;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) return;

  wctx.clearRect(0, 0, pw, ph);
  wctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, pw, ph);
  const imgData = wctx.getImageData(0, 0, pw, ph);
  processor(imgData.data, pw, ph);
  wctx.putImageData(imgData, 0, 0);

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(work, 0, 0, pw, ph, 0, 0, w, h);
  ctx.restore();
}

export function applyLensPerspectiveFix(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: LensPerspectiveConfig,
  isPreview: boolean
) {
  if (!cfg.enabled) return;

  const hasWarp =
    Math.abs(cfg.distortion) > 0.01 ||
    Math.abs(cfg.tiltX) > 0.01 ||
    Math.abs(cfg.tiltY) > 0.01;
  const hasTone =
    cfg.glareReduce > 0.01 ||
    Math.abs(cfg.colorMatchWarmth) > 0.01 ||
    Math.abs(cfg.colorMatchExposure) > 0.01;

  if (!hasWarp && !hasTone) return;

  runPixelProcessor(ctx, w, h, isPreview, (data, pw, ph) => {
    const src = new Uint8ClampedArray(data);
    const cx = pw * 0.5;
    const cy = ph * 0.5;

    for (let y = 0; y < ph; y++) {
      const ny = (y - cy) / Math.max(1, cy); // -1..1
      for (let x = 0; x < pw; x++) {
        const nx = (x - cx) / Math.max(1, cx); // -1..1
        let sx = nx;
        let sy = ny;

        if (hasWarp) {
          // Perspective keystone tilt
          const denom = 1 + cfg.tiltX * nx * 0.55 + cfg.tiltY * ny * 0.55;
          sx = nx / Math.max(0.45, denom);
          sy = ny / Math.max(0.45, denom);
          // Barrel / Pincushion radial lens distortion correction
          const r2 = sx * sx + sy * sy;
          const k = 1 + cfg.distortion * r2 * 0.65;
          sx *= k;
          sy *= k;
        }

        const ix = clamp(Math.round((sx * 0.5 + 0.5) * (pw - 1)), 0, pw - 1);
        const iy = clamp(Math.round((sy * 0.5 + 0.5) * (ph - 1)), 0, ph - 1);
        const sIdx = (iy * pw + ix) * 4;
        const dIdx = (y * pw + x) * 4;

        let r = src[sIdx];
        let g = src[sIdx + 1];
        let b = src[sIdx + 2];

        // Reflection / glare cleanup (soft highlight compression)
        if (cfg.glareReduce > 0.01) {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (lum > 0.72) {
            const pull = ((lum - 0.72) / 0.28) * cfg.glareReduce * 0.58;
            r *= 1 - pull;
            g *= 1 - pull;
            b *= 1 - pull;
          }
        }

        // Color & Lighting Match fixes
        if (Math.abs(cfg.colorMatchExposure) > 0.01) {
          const mult = 1 + cfg.colorMatchExposure * 0.45;
          r *= mult;
          g *= mult;
          b *= mult;
        }
        if (Math.abs(cfg.colorMatchWarmth) > 0.01) {
          r += cfg.colorMatchWarmth * 28;
          b -= cfg.colorMatchWarmth * 28;
        }

        data[dIdx] = clamp(r, 0, 255);
        data[dIdx + 1] = clamp(g, 0, 255);
        data[dIdx + 2] = clamp(b, 0, 255);
        data[dIdx + 3] = src[sIdx + 3];
      }
    }
  });
}

export function applyChromaKey(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: ChromaKeyConfig,
  isPreview: boolean
) {
  if (!cfg.enabled) return;
  const target = hexToRgb(cfg.keyColor);
  const tol = cfg.tolerance * 442;
  const soft = Math.max(8, cfg.softness * 220);

  runPixelProcessor(ctx, w, h, isPreview, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];
      let keep = 1;

      if (cfg.mode === 'luma-dark') {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        keep = clamp((lum - cfg.tolerance) / Math.max(0.02, cfg.softness), 0, 1);
      } else if (cfg.mode === 'luma-light') {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        keep = clamp((1 - cfg.tolerance - lum) / Math.max(0.02, cfg.softness), 0, 1);
      } else {
        const dist = Math.hypot(r - target.r, g - target.g, b - target.b);
        keep = clamp((dist - tol) / soft, 0, 1);
        // Subtle green/blue spill suppression near keyed edges
        if (cfg.spillSuppress > 0.01 && keep < 1 && target.g > target.r && target.g > target.b) {
          const avgRB = (r + b) * 0.5;
          if (g > avgRB) {
            g = lerp(g, avgRB, cfg.spillSuppress * 0.75);
          }
        }
      }

      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = Math.round(data[i + 3] * keep);
    }
  });
}

export function applySkyReplacement(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: SkyReplaceConfig
) {
  if (!cfg.enabled || cfg.opacity <= 0.01) return;
  const skyBuf = getWorkCanvas('b', w, h);
  if (!skyBuf) return;
  const sctx = skyBuf.getContext('2d');
  if (!sctx) return;

  sctx.clearRect(0, 0, w, h);
  if (cfg.skyId === 'custom' && cfg.customSkySrc) {
    const img = getCachedImage(cfg.customSkySrc);
    if (img) {
      sctx.drawImage(img, 0, 0, w, h);
    } else {
      renderBuiltinSkyBackdrop(sctx, w, h, 'golden-sunset');
    }
  } else {
    renderBuiltinSkyBackdrop(sctx, w, h, cfg.skyId);
  }

  // Horizon vertical alpha gradient mask
  const hy = clamp(cfg.horizonY, 0.1, 0.9) * h;
  const fHalf = Math.max(12, cfg.feather * h * 0.5);
  sctx.globalCompositeOperation = 'destination-in';
  const maskGrad = sctx.createLinearGradient(0, Math.max(0, hy - fHalf), 0, Math.min(h, hy + fHalf));
  maskGrad.addColorStop(0, `rgba(255,255,255,${cfg.opacity})`);
  maskGrad.addColorStop(1, 'rgba(255,255,255,0)');
  sctx.fillStyle = maskGrad;
  sctx.fillRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.drawImage(skyBuf, 0, 0, w, h);
  if (cfg.warmthBlend > 0.02) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = cfg.warmthBlend * 0.45;
    ctx.drawImage(skyBuf, 0, 0, w, h);
  }
  ctx.restore();
}

export function applyReflectionFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const work = getWorkCanvas('b', w, h);
  if (!work) return;
  const wctx = work.getContext('2d');
  if (!wctx) return;
  wctx.clearRect(0, 0, w, h);
  wctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h);

  const waterTop = Math.round(h * clamp(1 - (0.22 + fx.size * 0.45), 0.3, 0.85));
  const waterH = h - waterTop;
  if (waterH <= 4) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waterTop, w, waterH);
  ctx.clip();

  if (fx.variant === 'mirror') {
    ctx.translate(0, waterTop * 2);
    ctx.scale(1, -1);
    ctx.globalAlpha = fx.intensity * 0.88;
    ctx.drawImage(work, 0, 0, w, h);
  } else {
    // Rippled water slices with seamless wave animation
    const sliceH = Math.max(2, Math.round(waterH / 38));
    for (let y = 0; y < waterH; y += sliceH) {
      const k = y / waterH;
      const srcY = clamp(waterTop - y - sliceH, 0, h - sliceH);
      const wave =
        periodicSin(t, fx.speed, k * 4.5) *
        (4 + fx.density * 18) *
        (0.35 + k * 0.9);
      ctx.globalAlpha = fx.intensity * (0.9 - k * 0.35);
      ctx.drawImage(work, 0, srcY, w, sliceH, wave, waterTop + y, w, sliceH + 1);
    }
  }

  // Water tint & shimmering horizon line
  const wg = ctx.createLinearGradient(0, waterTop, 0, h);
  wg.addColorStop(0, `rgba(255,255,255,${(fx.intensity * 0.28).toFixed(2)})`);
  wg.addColorStop(0.15, 'rgba(20, 45, 65, 0.14)');
  wg.addColorStop(1, 'rgba(10, 22, 34, 0.42)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = wg;
  ctx.fillRect(0, waterTop, w, waterH);
  ctx.restore();
}

export function applyMotionBlurFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer
) {
  const work = getWorkCanvas('b', w, h);
  if (!work) return;
  const wctx = work.getContext('2d');
  if (!wctx) return;
  wctx.clearRect(0, 0, w, h);
  wctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h);

  const steps = 10;
  const rad = ((fx.variant === 'panning' ? 0 : fx.angle) * Math.PI) / 180;
  const maxShift = Math.min(w, h) * (0.02 + fx.size * 0.12) * fx.intensity;
  const dx = Math.cos(rad) * maxShift;
  const dy = Math.sin(rad) * maxShift;

  ctx.save();
  ctx.globalAlpha = 1 / (steps + 1);
  for (let i = -steps / 2; i <= steps / 2; i++) {
    if (i === 0) continue;
    const k = i / (steps / 2);
    ctx.drawImage(work, dx * k, dy * k, w, h);
  }
  ctx.restore();
}

export function applyZoomBlurFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer
) {
  const work = getWorkCanvas('b', w, h);
  if (!work) return;
  const wctx = work.getContext('2d');
  if (!wctx) return;
  wctx.clearRect(0, 0, w, h);
  wctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h);

  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const steps = 9;
  const isSpin = fx.variant === 'spin';

  ctx.save();
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    ctx.save();
    ctx.globalAlpha = (fx.intensity * 0.42) / steps * (1.4 - k * 0.5);
    ctx.translate(ox, oy);
    if (isSpin) {
      ctx.rotate(k * 0.16 * fx.size * (i % 2 === 0 ? 1 : -1));
    } else {
      const s = 1 + k * 0.24 * fx.size;
      ctx.scale(s, s);
    }
    ctx.translate(-ox, -oy);
    ctx.drawImage(work, 0, 0, w, h);
    ctx.restore();
  }
  ctx.restore();
}

export function applyGhostEchoFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const work = getWorkCanvas('b', w, h);
  if (!work) return;
  const wctx = work.getContext('2d');
  if (!wctx) return;
  wctx.clearRect(0, 0, w, h);
  wctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h);

  const count = Math.round(3 + fx.density * 5);
  const rad = (fx.angle * Math.PI) / 180;
  const stepDist = Math.min(w, h) * (0.025 + fx.size * 0.08);
  const drift = 0.8 + 0.25 * periodicSin(t, fx.speed, 0);

  ctx.save();
  ctx.globalCompositeOperation = fx.blendMode === 'source-over' ? 'screen' : fx.blendMode;
  for (let i = 1; i <= count; i++) {
    const alpha = fx.intensity * 0.42 * (1 - i / (count + 1));
    ctx.save();
    ctx.globalAlpha = alpha;
    if (fx.variant === 'radial-echo') {
      const s = 1 + i * 0.055 * fx.size * drift;
      ctx.translate(w / 2, h / 2);
      ctx.scale(s, s);
      ctx.translate(-w / 2, -h / 2);
      ctx.drawImage(work, 0, 0, w, h);
    } else {
      const ox = Math.cos(rad) * stepDist * i * drift;
      const oy = Math.sin(rad) * stepDist * i * drift;
      ctx.drawImage(work, ox, oy, w, h);
    }
    ctx.restore();
  }
  ctx.restore();
}

export function applyChromaticAberrationFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  isPreview: boolean
) {
  const rad = (fx.angle * Math.PI) / 180;
  const isRadial = fx.variant === 'radial';

  runPixelProcessor(ctx, w, h, isPreview, (data, pw, ph) => {
    const src = new Uint8ClampedArray(data);
    const maxShift = Math.max(1, Math.round(pw * (0.004 + fx.size * 0.028) * fx.intensity));
    const dx = Math.round(Math.cos(rad) * maxShift);
    const dy = Math.round(Math.sin(rad) * maxShift);
    const cx = pw * 0.5;
    const cy = ph * 0.5;

    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        let rx: number;
        let ry: number;
        let bx: number;
        let by: number;
        if (isRadial) {
          const nx = (x - cx) / Math.max(1, cx);
          const ny = (y - cy) / Math.max(1, cy);
          const ox = Math.round(nx * maxShift * 1.4);
          const oy = Math.round(ny * maxShift * 1.4);
          rx = clamp(x + ox, 0, pw - 1);
          ry = clamp(y + oy, 0, ph - 1);
          bx = clamp(x - ox, 0, pw - 1);
          by = clamp(y - oy, 0, ph - 1);
        } else {
          rx = clamp(x + dx, 0, pw - 1);
          ry = clamp(y + dy, 0, ph - 1);
          bx = clamp(x - dx, 0, pw - 1);
          by = clamp(y - dy, 0, ph - 1);
        }
        const i = (y * pw + x) * 4;
        data[i] = src[(ry * pw + rx) * 4];
        data[i + 2] = src[(by * pw + bx) * 4 + 2];
      }
    }
  });
}

export function applyNeonGlowFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  isPreview: boolean
) {
  const c1 = hexToRgb(fx.color);
  const c2 = hexToRgb(fx.color2);
  const edgeBoost = fx.variant === 'neon-edges';

  runPixelProcessor(ctx, w, h, isPreview, (data, pw, ph) => {
    const src = new Uint8ClampedArray(data);
    for (let y = 1; y < ph - 1; y++) {
      for (let x = 1; x < pw - 1; x++) {
        const idx = (y * pw + x) * 4;
        if (edgeBoost) {
          const idxR = (y * pw + x + 1) * 4;
          const idxD = ((y + 1) * pw + x) * 4;
          const l0 = (src[idx] + src[idx + 1] + src[idx + 2]) / 765;
          const lR = (src[idxR] + src[idxR + 1] + src[idxR + 2]) / 765;
          const lD = (src[idxD] + src[idxD + 1] + src[idxD + 2]) / 765;
          const edge = clamp((Math.abs(l0 - lR) + Math.abs(l0 - lD)) * 6.5, 0, 1);
          if (edge > 0.14) {
            const mix = x / pw;
            const nr = lerp(c1.r, c2.r, mix);
            const ng = lerp(c1.g, c2.g, mix);
            const nb = lerp(c1.b, c2.b, mix);
            const k = edge * fx.intensity;
            data[idx] = clamp(src[idx] + nr * k, 0, 255);
            data[idx + 1] = clamp(src[idx + 1] + ng * k, 0, 255);
            data[idx + 2] = clamp(src[idx + 2] + nb * k, 0, 255);
          }
        } else {
          const lum = (0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2]) / 255;
          if (lum > fx.threshold * 0.7) {
            const k = ((lum - fx.threshold * 0.7) / 0.4) * fx.intensity * 0.75;
            const mix = y / ph;
            data[idx] = clamp(src[idx] + lerp(c1.r, c2.r, mix) * k, 0, 255);
            data[idx + 1] = clamp(src[idx + 1] + lerp(c1.g, c2.g, mix) * k, 0, 255);
            data[idx + 2] = clamp(src[idx + 2] + lerp(c1.b, c2.b, mix) * k, 0, 255);
          }
        }
      }
    }
  });
}

export function applyGlitchDatamoshFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const work = getWorkCanvas('b', w, h);
  if (!work) return;
  const wctx = work.getContext('2d');
  if (!wctx) return;
  wctx.clearRect(0, 0, w, h);
  wctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h);

  const stepSeed = fx.seed + Math.floor(loopProgress(t, fx.speed * 3, 0) * 10);
  const rand = mulberry32(stepSeed);
  const slices = Math.round(6 + fx.density * 22);
  const maxShift = w * (0.04 + fx.size * 0.16) * fx.intensity;

  ctx.save();
  for (let i = 0; i < slices; i++) {
    const sy = rand() * h;
    const sh = Math.max(3, h * (0.01 + rand() * 0.065) * (0.5 + fx.size));
    const shift = (rand() - 0.5) * 2 * maxShift;

    if (fx.variant === 'datamosh') {
      const sx = rand() * w * 0.7;
      const sw = w * (0.12 + rand() * 0.32);
      ctx.drawImage(work, sx, sy, sw, sh, sx + shift, sy + (rand() - 0.5) * 18, sw, sh);
    } else {
      ctx.drawImage(work, 0, sy, w, sh, shift, sy, w, sh);
      // Colored RGB tear ribbon
      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(0, 238, 255, ${(fx.intensity * 0.22).toFixed(2)})`
          : `rgba(255, 42, 133, ${(fx.intensity * 0.22).toFixed(2)})`;
      ctx.fillRect(0, sy, w, Math.min(sh, 6));
    }
  }
  ctx.restore();
}

export function applyPixelSortFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  isPreview: boolean
) {
  const isVert = fx.variant !== 'horizontal';
  const lowThresh = clamp(fx.threshold * 0.6, 0.05, 0.7);
  const highThresh = clamp(lowThresh + 0.25 + fx.size * 0.45, 0.25, 0.98);

  runPixelProcessor(ctx, w, h, isPreview, (data, pw, ph) => {
    const lumAt = (i: number) => (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;

    const sortRun = (indices: number[]) => {
      if (indices.length < 3) return;
      const pixels = indices.map((idx) => ({
        r: data[idx],
        g: data[idx + 1],
        b: data[idx + 2],
        a: data[idx + 3],
        l: lumAt(idx),
      }));
      pixels.sort((a, b) => a.l - b.l);
      for (let k = 0; k < indices.length; k++) {
        const idx = indices[k];
        data[idx] = Math.round(lerp(data[idx], pixels[k].r, fx.intensity));
        data[idx + 1] = Math.round(lerp(data[idx + 1], pixels[k].g, fx.intensity));
        data[idx + 2] = Math.round(lerp(data[idx + 2], pixels[k].b, fx.intensity));
      }
    };

    if (isVert) {
      for (let x = 0; x < pw; x++) {
        let run: number[] = [];
        for (let y = 0; y < ph; y++) {
          const idx = (y * pw + x) * 4;
          const l = lumAt(idx);
          if (l >= lowThresh && l <= highThresh) {
            run.push(idx);
          } else {
            if (run.length > 2) sortRun(run);
            run = [];
          }
        }
        if (run.length > 2) sortRun(run);
      }
    } else {
      for (let y = 0; y < ph; y++) {
        let run: number[] = [];
        for (let x = 0; x < pw; x++) {
          const idx = (y * pw + x) * 4;
          const l = lumAt(idx);
          if (l >= lowThresh && l <= highThresh) {
            run.push(idx);
          } else {
            if (run.length > 2) sortRun(run);
            run = [];
          }
        }
        if (run.length > 2) sortRun(run);
      }
    }
  });
}

export function applyVhsTapeFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number,
  isPreview: boolean
) {
  // Subtle horizontal chroma bleed
  applyChromaticAberrationFx(
    ctx,
    w,
    h,
    { ...fx, size: 0.25 + fx.size * 0.3, angle: 0, variant: 'linear' },
    isPreview
  );

  // Rolling VHS tracking static band
  const trackY = loopProgress(t, fx.speed, 0.15) * h;
  const bandH = Math.max(10, h * 0.055);
  const rand = mulberry32(fx.seed + Math.floor(t * 24));
  ctx.save();
  for (let y = 0; y < bandH; y += 2) {
    ctx.fillStyle = `rgba(255,255,255,${(rand() * fx.intensity * 0.36).toFixed(2)})`;
    ctx.fillRect(0, (trackY + y) % h, w, 1.5);
  }
  // Fine analog tape scanlines
  ctx.fillStyle = `rgba(0,0,0,${(fx.intensity * 0.16).toFixed(2)})`;
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1.5);
  }
  // Authentic camcorder PLAY ► OSD overlay
  const fontSize = Math.max(16, Math.round(Math.min(w, h) * 0.052));
  ctx.font = `400 ${fontSize}px 'VT323', monospace`;
  ctx.fillStyle = `rgba(245, 255, 245, ${(fx.intensity * 0.82).toFixed(2)})`;
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 4;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fx.variant === 'hi8' ? 'SP  HI-8 ▸' : 'PLAY ►', w * 0.05, h * 0.045);
  ctx.textAlign = 'right';
  ctx.fillText('SLP 00:04:19', w * 0.95, h * 0.045);
  ctx.restore();
}

export function applyCrtScanlinesFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const step = Math.max(3, Math.round(3 + (1 - fx.density) * 6));
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${(fx.intensity * 0.42).toFixed(2)})`;
  for (let y = 0; y < h; y += step) {
    ctx.fillRect(0, y, w, Math.max(1, step * 0.48));
  }

  // Subtle RGB aperture grille tint
  if (fx.variant === 'aperture') {
    for (let x = 0; x < w; x += 6) {
      ctx.fillStyle = `rgba(255, 60, 60, ${(fx.intensity * 0.05).toFixed(3)})`;
      ctx.fillRect(x, 0, 2, h);
      ctx.fillStyle = `rgba(60, 255, 110, ${(fx.intensity * 0.05).toFixed(3)})`;
      ctx.fillRect(x + 2, 0, 2, h);
      ctx.fillStyle = `rgba(70, 140, 255, ${(fx.intensity * 0.05).toFixed(3)})`;
      ctx.fillRect(x + 4, 0, 2, h);
    }
  }

  // Rolling phosphor refresh beam
  const beamY = loopProgress(t, fx.speed, 0) * h;
  const bg = ctx.createLinearGradient(0, beamY - 28, 0, beamY + 28);
  bg.addColorStop(0, 'rgba(255,255,255,0)');
  bg.addColorStop(0.5, `rgba(210, 245, 255, ${(fx.intensity * 0.14).toFixed(2)})`);
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, beamY - 28, w, 56);

  // Curved glass corner vignette
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(0,0,0,${(fx.intensity * 0.62).toFixed(2)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function applyDuotoneFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  isPreview: boolean
) {
  const cShadow =
    fx.variant === 'cyber-pink'
      ? hexToRgb('#1A103D')
      : fx.variant === 'cyan-amber'
      ? hexToRgb('#0D3B4C')
      : hexToRgb(fx.color);
  const cHigh =
    fx.variant === 'cyber-pink'
      ? hexToRgb('#FF6AD5')
      : fx.variant === 'cyan-amber'
      ? hexToRgb('#FFD166')
      : hexToRgb(fx.color2);

  runPixelProcessor(ctx, w, h, isPreview, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      data[i] = Math.round(lerp(data[i], lerp(cShadow.r, cHigh.r, lum), fx.intensity));
      data[i + 1] = Math.round(lerp(data[i + 1], lerp(cShadow.g, cHigh.g, lum), fx.intensity));
      data[i + 2] = Math.round(lerp(data[i + 2], lerp(cShadow.b, cHigh.b, lum), fx.intensity));
    }
  });
}

export function applyInfraredFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  isPreview: boolean
) {
  const isPink = fx.variant === 'pink-ir';
  runPixelProcessor(ctx, w, h, isPreview, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // Kodak Aerochrome channel swap: lush greens turn vivid crimson/sakura, skies deepen cyan-indigo
      const irR = clamp(g * 1.32 + r * 0.2 - b * 0.12, 0, 255);
      const irG = clamp(isPink ? r * 0.58 + b * 0.35 : r * 0.42 + b * 0.18, 0, 255);
      const irB = clamp(isPink ? b * 0.85 + g * 0.25 : b * 0.88 + r * 0.08, 0, 255);
      data[i] = Math.round(lerp(r, irR, fx.intensity));
      data[i + 1] = Math.round(lerp(g, irG, fx.intensity));
      data[i + 2] = Math.round(lerp(b, irB, fx.intensity));
    }
  });
}

export function applyThermalFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  isPreview: boolean
) {
  const palette =
    fx.variant === 'predator'
      ? [
          [10, 10, 80],
          [0, 180, 255],
          [30, 240, 110],
          [255, 220, 0],
          [255, 40, 20],
          [255, 255, 255],
        ]
      : [
          [14, 6, 42],
          [92, 16, 110],
          [202, 42, 92],
          [252, 134, 24],
          [252, 232, 92],
          [255, 255, 245],
        ];

  runPixelProcessor(ctx, w, h, isPreview, (data) => {
    const last = palette.length - 1;
    for (let i = 0; i < data.length; i += 4) {
      const lum = clamp((0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255, 0, 1);
      const pos = lum * last;
      const idx = Math.min(last - 1, Math.floor(pos));
      const frac = pos - idx;
      const tr = lerp(palette[idx][0], palette[idx + 1][0], frac);
      const tg = lerp(palette[idx][1], palette[idx + 1][1], frac);
      const tb = lerp(palette[idx][2], palette[idx + 1][2], frac);
      data[i] = Math.round(lerp(data[i], tr, fx.intensity));
      data[i + 1] = Math.round(lerp(data[i + 1], tg, fx.intensity));
      data[i + 2] = Math.round(lerp(data[i + 2], tb, fx.intensity));
    }
  });
}

export function applyNightVisionFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number,
  isPreview: boolean
) {
  const isWhite = fx.variant === 'white-phos';
  const rand = mulberry32(fx.seed + Math.floor(t * 24));
  runPixelProcessor(ctx, w, h, isPreview, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      const lum = clamp(
        (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255 * 1.25 +
          (rand() - 0.5) * 0.14,
        0,
        1
      );
      const nr = isWhite ? lum * 215 : lum * 42;
      const ng = isWhite ? lum * 242 : Math.pow(lum, 0.78) * 255;
      const nb = isWhite ? lum * 255 : lum * 58;
      data[i] = Math.round(lerp(data[i], nr, fx.intensity));
      data[i + 1] = Math.round(lerp(data[i + 1], ng, fx.intensity));
      data[i + 2] = Math.round(lerp(data[i + 2], nb, fx.intensity));
    }
  });

  // NVG optical tube edge darken + scanlines
  ctx.save();
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.hypot(w, h) * 0.54);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(2, 16, 6, ${(fx.intensity * 0.78).toFixed(2)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function applyXRayFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  isPreview: boolean
) {
  runPixelProcessor(ctx, w, h, isPreview, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      const lum = 1 - (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      const boosted = clamp((lum - 0.12) * 1.25, 0, 1);
      const xr = boosted * 155;
      const xg = Math.pow(boosted, 0.85) * 240;
      const xb = Math.pow(boosted, 0.75) * 255;
      data[i] = Math.round(lerp(data[i], xr, fx.intensity));
      data[i + 1] = Math.round(lerp(data[i + 1], xg, fx.intensity));
      data[i + 2] = Math.round(lerp(data[i + 2], xb, fx.intensity));
    }
  });
}

export function applyComicHalftoneFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  isPreview: boolean
) {
  const isNoir = fx.variant === 'noir-ink';
  const cell = Math.max(4, Math.round((isPreview ? 5 : 9) + fx.size * (isPreview ? 7 : 12)));
  const work = getWorkCanvas('b', w, h);
  if (!work) return;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) return;

  const sampleW = Math.max(8, Math.round(w / cell));
  const sampleH = Math.max(8, Math.round(h / cell));
  work.width = sampleW;
  work.height = sampleH;
  wctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, sampleW, sampleH);
  const sample = wctx.getImageData(0, 0, sampleW, sampleH).data;

  ctx.save();
  ctx.globalAlpha = fx.intensity;
  ctx.fillStyle = isNoir ? '#F5F1E6' : '#FFFDF7';
  ctx.fillRect(0, 0, w, h);

  const stepX = w / sampleW;
  const stepY = h / sampleH;
  const maxDotR = Math.min(stepX, stepY) * 0.56;

  for (let sy = 0; sy < sampleH; sy++) {
    for (let sx = 0; sx < sampleW; sx++) {
      const idx = (sy * sampleW + sx) * 4;
      const r = sample[idx];
      const g = sample[idx + 1];
      const b = sample[idx + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const darkness = 1 - lum;
      const dotR = Math.max(0.6, darkness * maxDotR * 1.12);
      const cx = (sx + 0.5) * stepX;
      const cy = (sy + 0.5) * stepY;

      ctx.fillStyle = isNoir
        ? '#18161A'
        : `rgb(${Math.round(r / 42) * 42}, ${Math.round(g / 42) * 42}, ${Math.round(b / 42) * 42})`;
      ctx.beginPath();
      ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function applyDreamscapeFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const work = getWorkCanvas('b', w, h);
  if (!work) return;
  const wctx = work.getContext('2d');
  if (!wctx) return;
  wctx.clearRect(0, 0, w, h);
  wctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h);

  const shift = Math.min(w, h) * (0.015 + fx.size * 0.045) * (0.85 + 0.25 * periodicSin(t, fx.speed, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = fx.intensity * 0.34;
  ctx.drawImage(work, -shift, -shift * 0.5, w, h);
  ctx.drawImage(work, shift, shift * 0.5, w, h);

  if (fx.variant === 'mirror-warp') {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.globalAlpha = fx.intensity * 0.28;
    ctx.drawImage(work, 0, 0, w, h);
  }
  ctx.restore();

  // Prismatic hypnagogic haze gradient
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, `rgba(249, 168, 212, ${(fx.intensity * 0.42).toFixed(2)})`);
  g.addColorStop(0.5, `rgba(125, 211, 252, ${(fx.intensity * 0.36).toFixed(2)})`);
  g.addColorStop(1, `rgba(196, 181, 253, ${(fx.intensity * 0.42).toFixed(2)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
