import type { FxLayer } from '../types/studio';
import {
  clamp,
  hexToRgb,
  lerp,
  loopProgress,
  mulberry32,
  periodicCos,
  periodicSin,
  rgba,
  TWO_PI,
} from './math';
import { detectBrightHighlights, getCachedImage, type HighlightPeak } from './imageCache';

// Reusable scratch canvases to keep 60fps preview allocation-light
let fxScratchCanvas: HTMLCanvasElement | null = null;
let grainTileCache = new Map<string, HTMLCanvasElement>();

function getFxScratch(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!fxScratchCanvas) {
    fxScratchCanvas = document.createElement('canvas');
  }
  const cw = Math.max(1, Math.round(w));
  const ch = Math.max(1, Math.round(h));
  if (fxScratchCanvas.width !== cw || fxScratchCanvas.height !== ch) {
    fxScratchCanvas.width = cw;
    fxScratchCanvas.height = ch;
  }
  const sctx = fxScratchCanvas.getContext('2d');
  sctx?.clearRect(0, 0, cw, ch);
  return fxScratchCanvas;
}

function getGrainTile(variant: string, seed: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${variant}_${seed % 17}`;
  const cached = grainTileCache.get(key);
  if (cached) return cached;

  const tile = document.createElement('canvas');
  const size = variant === 'coarse' ? 96 : variant === 'fine' ? 160 : 128;
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(size, size);
  const rand = mulberry32(seed);
  const strength = variant === 'coarse' ? 115 : variant === 'fine' ? 52 : 78;

  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * 2 * strength;
    imgData.data[i] = clamp(v, 0, 255);
    imgData.data[i + 1] = clamp(v * 0.99, 0, 255);
    imgData.data[i + 2] = clamp(v * 0.96, 0, 255);
    imgData.data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  if (grainTileCache.size > 32) grainTileCache.clear();
  grainTileCache.set(key, tile);
  return tile;
}

function drawStarburstSpike(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  spikeCount: number,
  rotationRad: number,
  color: string,
  color2: string,
  alpha: number,
  glow: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotationRad);

  // Soft circular glow aura
  const haloR = radius * (0.42 + glow * 0.45);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, haloR);
  halo.addColorStop(0, `rgba(255, 255, 255, ${clamp(alpha * 0.95, 0, 1)})`);
  halo.addColorStop(0.28, rgba(color, alpha * 0.58));
  halo.addColorStop(0.65, rgba(color2, alpha * 0.22));
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, TWO_PI);
  ctx.fill();

  // Tapered diffraction rays with delicate chromatic edge tips
  const halfArms = Math.max(2, Math.floor(spikeCount / 2));
  for (let i = 0; i < halfArms; i++) {
    const armAngle = (Math.PI * i) / halfArms;
    const isPrimary = i < 2;
    const armLen = radius * (isPrimary ? 1.0 : 0.68);
    const armThick = Math.max(1.2, radius * (isPrimary ? 0.048 : 0.032));

    ctx.save();
    ctx.rotate(armAngle);

    // Subtle rainbow diffraction tips
    const prismGrad = ctx.createLinearGradient(-armLen, 0, armLen, 0);
    prismGrad.addColorStop(0, 'rgba(125, 211, 252, 0)');
    prismGrad.addColorStop(0.18, rgba(color2, alpha * 0.42));
    prismGrad.addColorStop(0.5, `rgba(255, 255, 255, ${clamp(alpha, 0, 1)})`);
    prismGrad.addColorStop(0.82, rgba('#F9A8D4', alpha * 0.36));
    prismGrad.addColorStop(1, 'rgba(249, 168, 212, 0)');

    ctx.fillStyle = prismGrad;
    ctx.beginPath();
    ctx.moveTo(-armLen, 0);
    ctx.quadraticCurveTo(0, -armThick, armLen, 0);
    ctx.quadraticCurveTo(0, armThick, -armLen, 0);
    ctx.closePath();
    ctx.fill();

    // Hot inner white core spike
    const coreGrad = ctx.createLinearGradient(-armLen * 0.65, 0, armLen * 0.65, 0);
    coreGrad.addColorStop(0, 'rgba(255,255,255,0)');
    coreGrad.addColorStop(0.5, `rgba(255,255,255,${clamp(alpha * 0.95, 0, 1)})`);
    coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(-armLen * 0.65, 0);
    ctx.quadraticCurveTo(0, -armThick * 0.45, armLen * 0.65, 0);
    ctx.quadraticCurveTo(0, armThick * 0.45, -armLen * 0.65, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Hot white star center
  ctx.fillStyle = `rgba(255, 255, 255, ${clamp(alpha, 0, 1)})`;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.6, radius * 0.055), 0, TWO_PI);
  ctx.fill();

  ctx.restore();
}

function drawBokehShape(
  ctx: CanvasRenderingContext2D,
  shape: string,
  r: number
) {
  ctx.beginPath();
  if (shape === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.44;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'heart') {
    ctx.moveTo(0, r * 0.85);
    ctx.bezierCurveTo(-r * 1.15, r * 0.15, -r * 1.05, -r * 0.85, 0, -r * 0.2);
    ctx.bezierCurveTo(r * 1.05, -r * 0.85, r * 1.15, r * 0.15, 0, r * 0.85);
    ctx.closePath();
  } else {
    ctx.arc(0, 0, r, 0, TWO_PI);
  }
}

function renderStarburstFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number,
  highlights: HighlightPeak[]
) {
  const rand = mulberry32(fx.seed);
  const spikes = fx.variant === '8-point' ? 8 : fx.variant === '6-point' ? 6 : 4;
  const baseRadius = Math.min(w, h) * (0.045 + fx.size * 0.14);
  const autoCount = Math.round(4 + fx.density * 14);
  const baseRot = (fx.angle * Math.PI) / 180;

  // 1. Highlight-reactive glints detected from actual bright areas
  const activePeaks = highlights.slice(0, autoCount);
  activePeaks.forEach((pk, idx) => {
    const phase = rand();
    const twinkle = 0.58 + 0.42 * (0.5 + 0.5 * periodicSin(t, fx.speed, phase));
    const r = baseRadius * (0.55 + pk.brightness * 0.65) * (0.75 + 0.25 * twinkle);
    const rot = baseRot + periodicSin(t, 1, phase) * 0.16;
    drawStarburstSpike(
      ctx,
      pk.x * w,
      pk.y * h,
      r,
      spikes,
      rot,
      fx.color,
      fx.color2,
      fx.intensity * twinkle,
      fx.glow
    );
  });

  // 2. If few bright spots exist (dark image), sprinkle subtle procedural glints
  const remaining = Math.max(0, Math.round(autoCount * 0.55) - activePeaks.length);
  for (let i = 0; i < remaining; i++) {
    const x = (0.08 + rand() * 0.84) * w;
    const y = (0.08 + rand() * 0.84) * h;
    const phase = rand();
    const scale = 0.45 + rand() * 0.7;
    const twinkle = 0.42 + 0.58 * (0.5 + 0.5 * periodicSin(t, fx.speed, phase));
    drawStarburstSpike(
      ctx,
      x,
      y,
      baseRadius * scale * (0.8 + 0.25 * twinkle),
      spikes,
      baseRot + (rand() - 0.5) * 0.35 + periodicSin(t, 1, phase) * 0.12,
      fx.color,
      fx.color2,
      fx.intensity * 0.85 * twinkle,
      fx.glow
    );
  }

  // 3. User's manual tap-placed hero glints
  (fx.manualPoints ?? []).forEach((pt, idx) => {
    const phase = (idx * 0.23) % 1;
    const twinkle = 0.72 + 0.28 * (0.5 + 0.5 * periodicSin(t, fx.speed, phase));
    drawStarburstSpike(
      ctx,
      pt.x * w,
      pt.y * h,
      baseRadius * 1.25 * pt.scale * twinkle,
      spikes,
      baseRot + (pt.rotation * Math.PI) / 180 + periodicSin(t, 1, phase) * 0.1,
      fx.color,
      fx.color2,
      fx.intensity,
      fx.glow
    );
  });
}

function renderFairyDustFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);
  const count = Math.round(36 + fx.density * 130);
  const rad = (fx.angle * Math.PI) / 180;
  const vx = Math.cos(rad);
  const vy = Math.sin(rad);
  const baseSize = Math.min(w, h) * (0.004 + fx.size * 0.011);

  const palettes: Record<string, string[]> = {
    gold: [fx.color, '#FFF8DC', '#FFD166', fx.color2],
    iridescent: [fx.color, '#F9A8D4', '#7DD3FC', '#C4B5FD', '#FEF08A'],
    celestial: ['#FFFFFF', '#E0F2FE', '#C7D2FE', fx.color2],
  };
  const colors = palettes[fx.variant] ?? palettes.iridescent;

  // Flowing soft magical dust ribbon curve
  ctx.save();
  const ribbonCount = 2;
  for (let r = 0; r < ribbonCount; r++) {
    const yBase = h * (0.28 + r * 0.42);
    const wave = periodicSin(t, 1, r * 0.45) * h * 0.05;
    const grad = ctx.createLinearGradient(0, yBase - 80, w, yBase + 80);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.35, rgba(fx.color, fx.intensity * 0.14));
    grad.addColorStop(0.68, rgba(fx.color2, fx.intensity * 0.14));
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.min(w, h) * (0.05 + fx.glow * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.08, yBase + wave);
    ctx.bezierCurveTo(
      w * 0.32,
      yBase - h * 0.14 - wave,
      w * 0.68,
      yBase + h * 0.16 + wave,
      w * 1.08,
      yBase - wave * 0.5
    );
    ctx.stroke();
  }
  ctx.restore();

  for (let i = 0; i < count; i++) {
    const x0 = rand();
    const y0 = rand();
    const phase = rand();
    const depth = 0.4 + rand() * 0.9;
    const prog = loopProgress(t, fx.speed, phase);
    const travel = 0.24 * depth;

    const px = (((x0 + vx * prog * travel + periodicSin(t, 1, phase) * 0.03) % 1) + 1) % 1;
    const py = (((y0 + vy * prog * travel + periodicCos(t, 1, phase * 1.3) * 0.03) % 1) + 1) % 1;

    const fade = Math.sin(prog * Math.PI);
    const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * periodicSin(t, fx.speed * 2, phase));
    const alpha = fx.intensity * (0.35 + 0.65 * fade) * twinkle;
    const r = baseSize * depth * (0.55 + rand() * 0.9);
    const col = colors[i % colors.length];

    const cx = px * w;
    const cy = py * h;

    // Soft glow
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * (2.2 + fx.glow * 2.4));
    g.addColorStop(0, `rgba(255,255,255,${clamp(alpha, 0, 1)})`);
    g.addColorStop(0.35, rgba(col, alpha * 0.65));
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (2.2 + fx.glow * 2.4), 0, TWO_PI);
    ctx.fill();

    // Every 5th mote gets a crisp micro-diamond glint
    if (i % 5 === 0) {
      drawStarburstSpike(ctx, cx, cy, r * 3.6, 4, phase * Math.PI, col, '#FFFFFF', alpha * 0.9, 0.5);
    }
  }
}

function renderBokehFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);
  const count = Math.round(10 + fx.density * 26);
  const maxR = Math.min(w, h) * (0.04 + fx.size * 0.11);

  for (let i = 0; i < count; i++) {
    const x0 = rand();
    const y0 = rand();
    const phase = rand();
    const sizeK = 0.32 + rand() * 0.85;
    const r = maxR * sizeK;
    const col = i % 3 === 0 ? fx.color2 : i % 3 === 1 ? fx.color : '#FFF6DC';

    const cx = (x0 + periodicSin(t, 1, phase) * 0.035) * w;
    const cy = (y0 + periodicCos(t, 1, phase * 0.7) * 0.035) * h;
    const breath = 0.65 + 0.35 * (0.5 + 0.5 * periodicSin(t, fx.speed, phase));
    const alpha = fx.intensity * (0.18 + rand() * 0.28) * breath;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(periodicSin(t, 1, phase) * 0.2);

    const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
    grad.addColorStop(0, rgba(col, alpha * 0.32));
    grad.addColorStop(0.75, rgba(col, alpha * 0.52));
    grad.addColorStop(0.95, rgba(col, alpha * 0.92));
    grad.addColorStop(1, rgba(col, 0));

    drawBokehShape(ctx, fx.variant, r);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = rgba('#FFFFFF', alpha * 0.38);
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.stroke();
    ctx.restore();
  }
}

function renderEtherealGlowFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const pulse = 0.84 + 0.16 * (0.5 + 0.5 * periodicSin(t, fx.speed, 0.1));
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const maxDim = Math.max(w, h);
  const rad = maxDim * (0.38 + fx.size * 0.58) * pulse;

  if (fx.variant === 'halo') {
    const grad = ctx.createRadialGradient(ox, oy, rad * 0.2, ox, oy, rad);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.45, rgba(fx.color, fx.intensity * 0.35));
    grad.addColorStop(0.68, rgba(fx.color2, fx.intensity * 0.32));
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad);
  grad.addColorStop(0, rgba('#FFFFFF', fx.intensity * 0.36 * pulse));
  grad.addColorStop(0.32, rgba(fx.color, fx.intensity * 0.42 * pulse));
  grad.addColorStop(0.7, rgba(fx.color2, fx.intensity * 0.18 * pulse));
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (fx.variant === 'aura') {
    // Concentric subtle spell rings
    for (let i = 0; i < 3; i++) {
      const p = loopProgress(t, fx.speed, i / 3);
      const ringR = rad * (0.12 + p * 0.7);
      const ringAlpha = Math.sin(p * Math.PI) * fx.intensity * 0.32;
      ctx.strokeStyle = rgba(i % 2 === 0 ? fx.color : fx.color2, ringAlpha);
      ctx.lineWidth = Math.max(2, maxDim * 0.008 * (1 - p * 0.5));
      ctx.beginPath();
      ctx.arc(ox, oy, ringR, 0, TWO_PI);
      ctx.stroke();
    }
  }
}

function renderPrismFlareFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxDim = Math.max(w, h);
  const pulse = 0.85 + 0.15 * periodicSin(t, fx.speed, 0);
  const flareR = maxDim * (0.24 + fx.size * 0.35);

  // Hot source core
  const core = ctx.createRadialGradient(ox, oy, 0, ox, oy, flareR * 0.72);
  core.addColorStop(0, `rgba(255,255,255,${clamp(fx.intensity * 0.92 * pulse, 0, 1)})`);
  core.addColorStop(0.28, rgba(fx.color, fx.intensity * 0.55));
  core.addColorStop(0.65, rgba(fx.color2, fx.intensity * 0.22));
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(ox, oy, flareR * 0.72, 0, TWO_PI);
  ctx.fill();

  // Anamorphic / crystal streak through origin
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(((fx.angle - 32) * Math.PI) / 180);
  const streakLen = maxDim * (0.55 + fx.size * 0.4);
  const streakH = Math.max(4, maxDim * 0.016 * (0.6 + fx.glow * 0.8));
  const sg = ctx.createLinearGradient(-streakLen, 0, streakLen, 0);
  sg.addColorStop(0, 'rgba(255,255,255,0)');
  sg.addColorStop(0.32, rgba(fx.color2, fx.intensity * 0.45));
  sg.addColorStop(0.5, `rgba(255,255,255,${clamp(fx.intensity * 0.9, 0, 1)})`);
  sg.addColorStop(0.68, rgba(fx.color, fx.intensity * 0.45));
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(0, 0, streakLen, streakH, 0, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  // Spectral rainbow prism arcs & optical axis lens ghosts
  if (fx.variant !== 'anamorphic') {
    const spectrum = ['#FF6B6B', '#FFD166', '#4ADE80', '#38BDF8', '#A78BFA'];
    spectrum.forEach((col, i) => {
      const arcR = flareR * (0.48 + i * 0.09);
      ctx.strokeStyle = rgba(col, fx.intensity * 0.26 * pulse);
      ctx.lineWidth = Math.max(4, flareR * 0.045);
      ctx.beginPath();
      const baseA = Math.atan2(cy - oy, cx - ox);
      ctx.arc(ox, oy, arcR, baseA - 0.65, baseA + 0.65);
      ctx.stroke();
    });

    // Optical axis ghosts
    const ghosts = [0.42, 0.82, 1.32, 1.68];
    ghosts.forEach((k, idx) => {
      const gx = lerp(ox, cx + (cx - ox) * 0.9, k * 0.55);
      const gy = lerp(oy, cy + (cy - oy) * 0.9, k * 0.55);
      const gr = flareR * (0.08 + (idx % 2) * 0.07);
      const gg = ctx.createRadialGradient(gx, gy, gr * 0.1, gx, gy, gr);
      const gcol = idx % 2 === 0 ? fx.color2 : fx.color;
      gg.addColorStop(0, rgba(gcol, fx.intensity * 0.12));
      gg.addColorStop(0.8, rgba(gcol, fx.intensity * 0.34));
      gg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, TWO_PI);
      ctx.fill();
    });
  }
}

function renderFireWispsFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);
  const flameCount = Math.round(10 + fx.density * 22);
  const heightScale = 0.22 + fx.size * 0.42;

  if (fx.variant === 'radial') {
    const ox = fx.originX * w;
    const oy = fx.originY * h;
    const maxR = Math.min(w, h) * (0.22 + fx.size * 0.34);

    // Ambient fire core glow
    const ambient = ctx.createRadialGradient(ox, oy, 0, ox, oy, maxR * 1.4);
    ambient.addColorStop(0, rgba('#FFFFFF', fx.intensity * 0.55));
    ambient.addColorStop(0.28, rgba(fx.color2, fx.intensity * 0.52));
    ambient.addColorStop(0.62, rgba(fx.color, fx.intensity * 0.35));
    ambient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ambient;
    ctx.beginPath();
    ctx.arc(ox, oy, maxR * 1.4, 0, TWO_PI);
    ctx.fill();

    for (let i = 0; i < flameCount; i++) {
      const a = (TWO_PI * i) / flameCount + (rand() - 0.5) * 0.25;
      const phase = rand();
      const reach = maxR * (0.55 + rand() * 0.65) * (0.85 + 0.18 * periodicSin(t, fx.speed, phase));
      const sway = periodicCos(t, fx.speed, phase) * 0.24;
      const spread = 0.18 + rand() * 0.16;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(a + sway);
      const grad = ctx.createLinearGradient(0, 0, reach, 0);
      grad.addColorStop(0, rgba(fx.color2, fx.intensity * 0.72));
      grad.addColorStop(0.45, rgba(fx.color, fx.intensity * 0.55));
      grad.addColorStop(1, rgba(fx.color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -reach * spread * 0.45);
      ctx.quadraticCurveTo(reach * 0.55, -reach * spread, reach, 0);
      ctx.quadraticCurveTo(reach * 0.55, reach * spread, 0, reach * spread * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  // Bottom / Border warm ambient heat wash
  const baseGrad = ctx.createLinearGradient(0, h, 0, h * (1 - heightScale * 1.3));
  baseGrad.addColorStop(0, rgba(fx.color, fx.intensity * 0.52));
  baseGrad.addColorStop(0.45, rgba(fx.color2, fx.intensity * 0.18));
  baseGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Rising layered organic flame wisps
  for (let i = 0; i < flameCount; i++) {
    const xPos = ((i + 0.5) / flameCount + (rand() - 0.5) * 0.08) * w;
    const phase = rand();
    const tongueH =
      h * heightScale * (0.45 + rand() * 0.85) * (0.82 + 0.2 * periodicSin(t, fx.speed, phase));
    const tongueW = (w / flameCount) * (1.2 + rand() * 1.4);
    const sway1 = periodicSin(t, fx.speed, phase) * tongueW * 0.55;
    const sway2 = periodicCos(t, fx.speed * 2, phase) * tongueW * 0.35;

    const grad = ctx.createLinearGradient(xPos, h + 15, xPos + sway2, h - tongueH);
    grad.addColorStop(0, rgba('#FFF8D6', fx.intensity * 0.78));
    grad.addColorStop(0.26, rgba(fx.color2, fx.intensity * 0.68));
    grad.addColorStop(0.62, rgba(fx.color, fx.intensity * 0.46));
    grad.addColorStop(1, rgba(fx.color, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(xPos - tongueW * 0.6, h + 10);
    ctx.bezierCurveTo(
      xPos - tongueW * 0.55 + sway1 * 0.4,
      h - tongueH * 0.42,
      xPos - tongueW * 0.15 + sway1,
      h - tongueH * 0.76,
      xPos + sway2,
      h - tongueH
    );
    ctx.bezierCurveTo(
      xPos + tongueW * 0.25 + sway1,
      h - tongueH * 0.72,
      xPos + tongueW * 0.55 + sway1 * 0.3,
      h - tongueH * 0.36,
      xPos + tongueW * 0.6,
      h + 10
    );
    ctx.closePath();
    ctx.fill();
  }

  // Border variant adds glowing flame rim on left & right sides
  if (fx.variant === 'border') {
    const sideW = w * (0.09 + fx.size * 0.12);
    const leftG = ctx.createLinearGradient(0, 0, sideW, 0);
    leftG.addColorStop(0, rgba(fx.color, fx.intensity * 0.58));
    leftG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leftG;
    ctx.fillRect(0, 0, sideW, h);

    const rightG = ctx.createLinearGradient(w, 0, w - sideW, 0);
    rightG.addColorStop(0, rgba(fx.color, fx.intensity * 0.58));
    rightG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rightG;
    ctx.fillRect(w - sideW, 0, sideW, h);
  }
}

function renderEmbersAshFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);
  const rad = (fx.angle * Math.PI) / 180;
  const vx = Math.cos(rad);
  const vy = Math.sin(rad);

  const isBlue = fx.variant === 'arcane-blue';
  const isMagenta = fx.variant === 'magenta';
  const isAshHeavy = fx.variant === 'ash-heavy';

  const emberCol1 = isBlue ? '#38BDF8' : isMagenta ? '#EC4899' : fx.color;
  const emberCol2 = isBlue ? '#E0F2FE' : isMagenta ? '#FDE68A' : fx.color2;
  const ashColor = isBlue ? '#1E293B' : '#1E1A18';

  const total = Math.round(28 + fx.density * 95);
  const ashCount = Math.round(total * (isAshHeavy ? 0.65 : 0.36));
  const emberCount = total - ashCount;
  const baseSize = Math.min(w, h) * (0.0045 + fx.size * 0.012);

  // 1. Tumbling Matte Charcoal Ash Flakes (normal blend)
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < ashCount; i++) {
    const x0 = rand();
    const y0 = rand();
    const phase = rand();
    const depth = 0.45 + rand() * 0.95;
    const prog = loopProgress(t, fx.speed, phase);
    const drift = 0.42 * depth;

    const px = (((x0 + vx * prog * drift + periodicSin(t, 1, phase) * 0.045) % 1) + 1) % 1;
    const py = (((y0 + vy * prog * drift + periodicCos(t, 1, phase) * 0.025) % 1) + 1) % 1;

    const edgeFade = Math.sin(prog * Math.PI);
    const alpha = fx.intensity * (0.32 + 0.48 * edgeFade);
    const sz = baseSize * (1.1 + rand() * 1.4) * depth;

    ctx.save();
    ctx.translate(px * w, py * h);
    ctx.rotate(phase * TWO_PI + prog * TWO_PI * (i % 2 === 0 ? 1 : -1));
    ctx.scale(1, 0.45 + 0.55 * Math.abs(periodicCos(t, 1, phase)));

    ctx.fillStyle = rgba(ashColor, alpha);
    ctx.beginPath();
    ctx.moveTo(-sz, -sz * 0.3);
    ctx.lineTo(-sz * 0.2, -sz * 0.85);
    ctx.lineTo(sz * 0.85, -sz * 0.4);
    ctx.lineTo(sz * 0.65, sz * 0.65);
    ctx.lineTo(-sz * 0.55, sz * 0.72);
    ctx.closePath();
    ctx.fill();

    // Faint warm ember rim on select ash flakes
    if (i % 4 === 0 && !isAshHeavy) {
      ctx.strokeStyle = rgba(emberCol1, alpha * 0.65);
      ctx.lineWidth = Math.max(1, sz * 0.16);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  // 2. Glowing Rising Fire Embers with Velocity Motion Streaks (additive blend!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < emberCount; i++) {
    const x0 = rand();
    const y0 = rand();
    const phase = rand();
    const depth = 0.4 + rand() * 1.0;
    const prog = loopProgress(t, fx.speed, phase);
    const drift = 0.52 * depth;

    const swirl = periodicSin(t, fx.speed, phase * 1.7) * 0.035;
    const px = (((x0 + vx * prog * drift + swirl) % 1) + 1) % 1;
    const py = (((y0 + vy * prog * drift) % 1) + 1) % 1;

    const fade = Math.sin(prog * Math.PI);
    const flicker = 0.62 + 0.38 * (0.5 + 0.5 * periodicSin(t, fx.speed * 2, phase));
    const alpha = fx.intensity * (0.28 + 0.72 * fade) * flicker;
    const sz = baseSize * (0.55 + rand() * 1.05) * depth;

    const cx = px * w;
    const cy = py * h;
    const streakLen = sz * (2.6 + fx.glow * 3.8);

    // Outer fiery halo
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, sz * (2.8 + fx.glow * 3.0));
    halo.addColorStop(0, rgba('#FFFFFF', alpha * 0.95));
    halo.addColorStop(0.28, rgba(emberCol2, alpha * 0.75));
    halo.addColorStop(0.62, rgba(emberCol1, alpha * 0.36));
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, sz * (2.8 + fx.glow * 3.0), 0, TWO_PI);
    ctx.fill();

    // Hot streak tail aligned with wind direction
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);
    const sg = ctx.createLinearGradient(-streakLen, 0, sz, 0);
    sg.addColorStop(0, rgba(emberCol1, 0));
    sg.addColorStop(0.65, rgba(emberCol1, alpha * 0.8));
    sg.addColorStop(1, rgba('#FFFFFF', alpha));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(-streakLen * 0.35, 0, streakLen * 0.65, sz * 0.55, 0, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  // 3. Tap-placed Hero Ember Bursts
  (fx.manualPoints ?? []).forEach((pt, idx) => {
    const cx = pt.x * w;
    const cy = pt.y * h;
    const burstR = baseSize * 12 * pt.scale;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, burstR);
    g.addColorStop(0, rgba('#FFFFFF', fx.intensity * 0.9));
    g.addColorStop(0.3, rgba(emberCol2, fx.intensity * 0.65));
    g.addColorStop(0.7, rgba(emberCol1, fx.intensity * 0.28));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, burstR, 0, TWO_PI);
    ctx.fill();

    for (let k = 0; k < 7; k++) {
      const a = (TWO_PI * k) / 7 + idx;
      const p = loopProgress(t, fx.speed, (k * 0.14 + idx * 0.2) % 1);
      const dist = burstR * (0.15 + p * 0.95);
      const sx = cx + Math.cos(a) * dist;
      const sy = cy + Math.sin(a) * dist;
      ctx.fillStyle = rgba(emberCol2, fx.intensity * Math.sin(p * Math.PI));
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2, baseSize * 0.7), 0, TWO_PI);
      ctx.fill();
    }
  });

  ctx.restore();
}

function renderAtmosphereFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);

  if (fx.variant === 'mist') {
    const puffCount = Math.round(6 + fx.density * 10);
    for (let i = 0; i < puffCount; i++) {
      const y0 = 0.55 + rand() * 0.45;
      const x0 = rand();
      const prog = loopProgress(t, fx.speed, rand());
      const cx = (((x0 + prog * 0.35) % 1.3) - 0.15) * w;
      const cy = (y0 + periodicSin(t, 1, i * 0.2) * 0.03) * h;
      const r = Math.max(w, h) * (0.25 + rand() * 0.25) * (0.7 + fx.size * 0.6);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, rgba(fx.color, fx.intensity * 0.28));
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TWO_PI);
      ctx.fill();
    }
    return;
  }

  const count = Math.round(24 + fx.density * 72);
  const rad = (fx.angle * Math.PI) / 180;
  const vx = Math.cos(rad);
  const vy = Math.sin(rad);
  const baseSize = Math.min(w, h) * (0.008 + fx.size * 0.018);

  for (let i = 0; i < count; i++) {
    const x0 = rand();
    const y0 = rand();
    const phase = rand();
    const depth = 0.45 + rand() * 0.85;
    const prog = loopProgress(t, fx.speed, phase);

    const px = (((x0 + vx * prog * 0.45 * depth + periodicSin(t, 1, phase) * 0.04) % 1) + 1) % 1;
    const py = (((y0 + vy * prog * 0.45 * depth) % 1) + 1) % 1;
    const alpha = fx.intensity * (0.4 + 0.6 * Math.sin(prog * Math.PI));
    const sz = baseSize * depth;

    ctx.save();
    ctx.translate(px * w, py * h);

    if (fx.variant === 'petals') {
      ctx.rotate(phase * TWO_PI + prog * TWO_PI);
      ctx.scale(1, 0.55 + 0.45 * Math.abs(periodicCos(t, 1, phase)));
      const pg = ctx.createRadialGradient(-sz * 0.2, -sz * 0.2, 0, 0, 0, sz * 1.2);
      pg.addColorStop(0, rgba('#FFFFFF', alpha * 0.9));
      pg.addColorStop(0.55, rgba(fx.color, alpha * 0.85));
      pg.addColorStop(1, rgba(fx.color2, alpha * 0.4));
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.bezierCurveTo(sz * 0.9, -sz * 0.5, sz * 0.8, sz * 0.7, 0, sz);
      ctx.bezierCurveTo(-sz * 0.8, sz * 0.7, -sz * 0.9, -sz * 0.5, 0, -sz);
      ctx.closePath();
      ctx.fill();
    } else {
      // Soft glowing snow
      const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, sz);
      sg.addColorStop(0, `rgba(255,255,255,${clamp(alpha, 0, 1)})`);
      sg.addColorStop(0.55, rgba(fx.color2, alpha * 0.6));
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, sz, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }
}

function renderLightLeakFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const maxDim = Math.max(w, h);
  const pulse = 0.86 + 0.14 * (0.5 + 0.5 * periodicSin(t, fx.speed, 0.2));
  const r1 = maxDim * (0.45 + fx.size * 0.55);

  // Primary rich film burn
  const g1 = ctx.createRadialGradient(ox, oy, 0, ox, oy, r1);
  g1.addColorStop(0, rgba(fx.color2, fx.intensity * 0.82 * pulse));
  g1.addColorStop(0.35, rgba(fx.color, fx.intensity * 0.62 * pulse));
  g1.addColorStop(0.72, rgba(fx.color, fx.intensity * 0.18 * pulse));
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  // Directional organic streak band
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate((fx.angle * Math.PI) / 180);
  const bw = maxDim * (0.22 + fx.size * 0.3);
  const bh = maxDim * 1.4;
  const lg = ctx.createLinearGradient(-bw, 0, bw, 0);
  lg.addColorStop(0, 'rgba(0,0,0,0)');
  lg.addColorStop(0.32, rgba(fx.color, fx.intensity * 0.38 * pulse));
  lg.addColorStop(0.52, rgba(fx.color2, fx.intensity * 0.54 * pulse));
  lg.addColorStop(0.75, rgba(fx.color, fx.intensity * 0.22 * pulse));
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(-bw, -bh / 2, bw * 2, bh);

  if (fx.variant === 'prism-band') {
    const lg2 = ctx.createLinearGradient(-bw * 0.7, 0, bw * 0.7, 0);
    lg2.addColorStop(0, 'rgba(0,0,0,0)');
    lg2.addColorStop(0.5, rgba('#A78BFA', fx.intensity * 0.34 * pulse));
    lg2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg2;
    ctx.fillRect(-bw * 0.7 + bw * 0.55, -bh / 2, bw * 1.4, bh);
  }
  ctx.restore();
}

export function buildFilmGradeCssFilter(fx: FxLayer): string {
  const tone = fx.tone ?? {
    exposure: 0,
    contrast: 0,
    warmth: 0,
    tint: 0,
    saturation: 0,
    fade: 0,
  };

  let brightness = 1 + tone.exposure * 0.45;
  let contrast = 1 + tone.contrast * 0.45;
  let saturate = 1 + tone.saturation * 0.75;
  let sepia = Math.max(0, tone.warmth * 0.35);
  let hueRotate = tone.tint * 28;

  // Profile base shifts scaled by fx.intensity
  const k = fx.intensity;
  switch (fx.variant) {
    case 'instax-soft':
      brightness += 0.05 * k;
      contrast -= 0.06 * k;
      saturate -= 0.08 * k;
      sepia += 0.09 * k;
      break;
    case 'classic-chrome':
      contrast += 0.14 * k;
      saturate -= 0.22 * k;
      sepia += 0.08 * k;
      break;
    case 'warm-polaroid':
      brightness += 0.03 * k;
      sepia += 0.24 * k;
      saturate += 0.06 * k;
      break;
    case 'pastel-dream':
      brightness += 0.09 * k;
      contrast -= 0.12 * k;
      saturate += 0.12 * k;
      hueRotate -= 8 * k;
      break;
    case 'cinestill':
      contrast += 0.16 * k;
      saturate += 0.14 * k;
      hueRotate -= 10 * k;
      break;
    case 'moody-noir':
      contrast += 0.24 * k;
      saturate = Math.max(0, saturate - 0.92 * k);
      brightness -= 0.05 * k;
      break;
    case 'golden-hour':
      brightness += 0.05 * k;
      sepia += 0.28 * k;
      saturate += 0.22 * k;
      break;
  }

  return `brightness(${clamp(brightness, 0.3, 2).toFixed(3)}) contrast(${clamp(contrast, 0.4, 2.2).toFixed(3)}) saturate(${clamp(saturate, 0, 2.4).toFixed(3)}) sepia(${clamp(sepia, 0, 1).toFixed(3)}) hue-rotate(${hueRotate.toFixed(1)}deg)`;
}

function renderFilmGradeOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer
) {
  const tone = fx.tone ?? { exposure: 0, contrast: 0, warmth: 0, tint: 0, saturation: 0, fade: 0 };
  const fade = clamp(tone.fade + (fx.variant === 'instax-soft' ? 0.1 : fx.variant === 'pastel-dream' ? 0.14 : 0), 0, 0.6);

  // Matte lifted blacks (classic instant film look)
  if (fade > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighten';
    ctx.fillStyle = `rgba(38, 34, 44, ${(fade * fx.intensity * 0.85).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Subtle split-tone tint for specific film stocks
  if (fx.variant === 'cinestill') {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(45, 130, 175, ${(0.22 * fx.intensity).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (fx.variant === 'golden-hour' || tone.warmth > 0.15) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(255, 178, 92, ${(0.22 * fx.intensity).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (tone.warmth < -0.1) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(110, 175, 255, ${(Math.abs(tone.warmth) * 0.35 * fx.intensity).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

function renderFilmGrainFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const frameJitter = Math.floor(loopProgress(t, 4, 0) * 8);
  const tile = getGrainTile(fx.variant || 'medium', fx.seed + frameJitter);
  if (!tile) return;

  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;

  ctx.save();
  ctx.globalAlpha = clamp(fx.intensity * 0.52, 0, 0.7);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function renderHalationFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  highlights: HighlightPeak[]
) {
  const radius = Math.min(w, h) * (0.07 + fx.size * 0.12);
  highlights.slice(0, 12).forEach((pk) => {
    const cx = pk.x * w;
    const cy = pk.y * h;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * (0.7 + pk.brightness * 0.6));
    g.addColorStop(0, rgba(fx.color2, fx.intensity * 0.25));
    g.addColorStop(0.35, rgba(fx.color, fx.intensity * 0.44));
    g.addColorStop(1, 'rgba(255, 60, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * (0.7 + pk.brightness * 0.6), 0, TWO_PI);
    ctx.fill();
  });
}

function renderVignetteFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer
) {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const outerR = Math.hypot(cx, cy);
  const innerR = outerR * clamp(0.68 - fx.size * 0.35, 0.2, 0.75);
  const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, rgba(fx.color || '#120C08', fx.intensity * 0.85));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function renderDustScratchesFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const stepSeed = fx.seed + Math.floor(loopProgress(t, 2, 0) * 6);
  const rand = mulberry32(stepSeed);
  const specks = Math.round(28 + fx.density * 85);
  const hairs = Math.round(2 + fx.density * 7);
  const col = fx.color || '#F5EFE2';

  // Micro dust particles
  for (let i = 0; i < specks; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = (0.7 + rand() * 2.2) * (0.6 + fx.size * 0.8);
    ctx.fillStyle = rgba(col, fx.intensity * (0.25 + rand() * 0.55));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  // Delicate curved negative hairs & vertical scratch lines
  ctx.strokeStyle = rgba(col, fx.intensity * 0.42);
  ctx.lineCap = 'round';
  for (let i = 0; i < hairs; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = Math.min(w, h) * (0.04 + rand() * 0.14);
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.beginPath();
    if (i % 2 === 0) {
      // Fine curved fiber
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rand() - 0.5) * len, y + (rand() - 0.5) * len, x + (rand() - 0.5) * len, y + len * 0.6);
    } else {
      // Faint film transport vertical scratch
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 4, y + len * 2.1);
    }
    ctx.stroke();
  }
}

function drawFxCore(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number,
  highlights: HighlightPeak[]
) {
  switch (fx.type) {
    case 'starburst':
      renderStarburstFx(ctx, w, h, fx, t, highlights);
      break;
    case 'fairy-dust':
      renderFairyDustFx(ctx, w, h, fx, t);
      break;
    case 'bokeh':
      renderBokehFx(ctx, w, h, fx, t);
      break;
    case 'ethereal-glow':
      renderEtherealGlowFx(ctx, w, h, fx, t);
      break;
    case 'prism-flare':
      renderPrismFlareFx(ctx, w, h, fx, t);
      break;
    case 'fire-wisps':
      renderFireWispsFx(ctx, w, h, fx, t);
      break;
    case 'embers-ash':
      renderEmbersAshFx(ctx, w, h, fx, t);
      break;
    case 'atmosphere':
      renderAtmosphereFx(ctx, w, h, fx, t);
      break;
    case 'light-leak':
      renderLightLeakFx(ctx, w, h, fx, t);
      break;
    case 'film-grade':
      renderFilmGradeOverlay(ctx, w, h, fx);
      break;
    case 'film-grain':
      renderFilmGrainFx(ctx, w, h, fx, t);
      break;
    case 'halation':
      renderHalationFx(ctx, w, h, fx, highlights);
      break;
    case 'vignette':
      renderVignetteFx(ctx, w, h, fx);
      break;
    case 'dust-scratches':
      renderDustScratchesFx(ctx, w, h, fx, t);
      break;
  }
}

export function applyFxStack(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fxStack: FxLayer[],
  t: number,
  highlightSource?: HTMLImageElement | HTMLCanvasElement | null,
  highlightKey = 'canvas'
): void {
  const enabledFx = fxStack.filter((f) => f.enabled && f.intensity > 0.005);
  if (enabledFx.length === 0) return;

  for (const fx of enabledFx) {
    const needsHighlights = fx.type === 'starburst' || fx.type === 'halation';
    const highlights =
      needsHighlights && highlightSource
        ? detectBrightHighlights(highlightSource, highlightKey, fx.threshold, 18)
        : [];

    const maskImg = fx.maskDataUrl ? getCachedImage(fx.maskDataUrl) : null;

    if (maskImg) {
      // Render effect to scratch canvas, apply soft alpha mask, then composite!
      const scratch = getFxScratch(w, h);
      if (scratch) {
        const sctx = scratch.getContext('2d');
        if (sctx) {
          sctx.save();
          drawFxCore(sctx, w, h, fx, t, highlights);
          sctx.globalCompositeOperation = fx.maskInverted ? 'destination-out' : 'destination-in';
          sctx.drawImage(maskImg, 0, 0, scratch.width, scratch.height);
          sctx.restore();

          ctx.save();
          ctx.globalCompositeOperation = fx.blendMode;
          ctx.drawImage(scratch, 0, 0, w, h);
          ctx.restore();
          continue;
        }
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = fx.blendMode;
    drawFxCore(ctx, w, h, fx, t, highlights);
    ctx.restore();
  }
}

// Re-export helper for tinting calculations in tests
export { hexToRgb };
