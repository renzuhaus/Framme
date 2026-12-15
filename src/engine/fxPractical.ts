import type { BuiltinSkyId, FxLayer } from '../types/studio';
import { BUILTIN_SKIES } from '../data/presets';
import {
  clamp,
  loopProgress,
  mulberry32,
  periodicCos,
  periodicSin,
  rgba,
  TWO_PI,
} from './math';

export function renderBuiltinSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  skyId: BuiltinSkyId
) {
  const preset = BUILTIN_SKIES.find((s) => s.id === skyId) ?? BUILTIN_SKIES[0];
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  const n = preset.colors.length;
  preset.colors.forEach((col, i) => grad.addColorStop(i / Math.max(1, n - 1), col));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rand = mulberry32(skyId.length * 733 + 19);

  if (preset.stars) {
    for (let i = 0; i < 120; i++) {
      const sx = rand() * w;
      const sy = rand() * h * 0.85;
      const r = 0.6 + rand() * 1.9;
      ctx.fillStyle = `rgba(255, 252, 240, ${(0.28 + rand() * 0.72).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, TWO_PI);
      ctx.fill();
    }
    if (skyId === 'milky-way') {
      ctx.save();
      ctx.translate(w * 0.52, h * 0.4);
      ctx.rotate(-0.48);
      const mw = ctx.createRadialGradient(0, 0, 10, 0, 0, Math.max(w, h) * 0.5);
      mw.addColorStop(0, 'rgba(216, 196, 255, 0.34)');
      mw.addColorStop(0.5, 'rgba(125, 170, 255, 0.14)');
      mw.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.scale(2.2, 0.45);
      ctx.fillStyle = mw;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(w, h) * 0.5, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
  }

  if (preset.aurora) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const ribbons = [
      { y: h * 0.34, col: '#34D399' },
      { y: h * 0.44, col: '#22D3EE' },
      { y: h * 0.28, col: '#A78BFA' },
    ];
    ribbons.forEach((rb, idx) => {
      const g = ctx.createLinearGradient(0, rb.y - h * 0.18, 0, rb.y + h * 0.14);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, rgba(rb.col, 0.48));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, rb.y);
      ctx.bezierCurveTo(w * 0.28, rb.y - h * (0.12 - idx * 0.02), w * 0.65, rb.y + h * 0.1, w, rb.y - h * 0.04);
      ctx.lineTo(w, rb.y + h * 0.22);
      ctx.bezierCurveTo(w * 0.65, rb.y + h * 0.28, w * 0.28, rb.y + h * 0.06, 0, rb.y + h * 0.2);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  if (preset.clouds) {
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const cx = rand() * w;
      const cy = h * (0.15 + rand() * 0.58);
      const rx = w * (0.14 + rand() * 0.24);
      const ry = rx * (0.28 + rand() * 0.18);
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      const cloudCol = skyId === 'dramatic-storm' ? '#CBD5E1' : '#FFF4E6';
      cg.addColorStop(0, rgba(cloudCol, 0.26));
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderExplosionPyroFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const rand = mulberry32(fx.seed);
  const maxR = Math.min(w, h) * (0.2 + fx.size * 0.42);
  const pulse = 0.88 + 0.16 * periodicSin(t, fx.speed, 0);
  const isArcane = fx.variant === 'arcane-blast';
  const coreCol = isArcane ? '#E0F2FE' : '#FFFBE0';
  const midCol = isArcane ? '#38BDF8' : fx.color2;
  const outerCol = isArcane ? '#9333EA' : fx.color;

  // Outer smoke/blast shadow halo
  const blast = ctx.createRadialGradient(ox, oy, 0, ox, oy, maxR * 1.45 * pulse);
  blast.addColorStop(0, rgba(coreCol, fx.intensity * 0.95));
  blast.addColorStop(0.24, rgba(midCol, fx.intensity * 0.8));
  blast.addColorStop(0.55, rgba(outerCol, fx.intensity * 0.52));
  blast.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = blast;
  ctx.beginPath();
  ctx.arc(ox, oy, maxR * 1.45 * pulse, 0, TWO_PI);
  ctx.fill();

  // Billowing fireball lobes
  const lobes = Math.round(10 + fx.density * 14);
  for (let i = 0; i < lobes; i++) {
    const a = (TWO_PI * i) / lobes + (rand() - 0.5) * 0.35;
    const dist = maxR * (0.2 + rand() * 0.55) * (0.88 + 0.14 * periodicSin(t, fx.speed, i * 0.13));
    const lr = maxR * (0.22 + rand() * 0.28);
    const lx = ox + Math.cos(a) * dist;
    const ly = oy + Math.sin(a) * dist;
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
    lg.addColorStop(0, rgba(midCol, fx.intensity * 0.72));
    lg.addColorStop(0.5, rgba(outerCol, fx.intensity * 0.48));
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, TWO_PI);
    ctx.fill();
  }

  // Expanding shockwave ring
  if (fx.variant === 'shockwave' || fx.variant === 'arcane-blast') {
    const prog = loopProgress(t, fx.speed, 0);
    const ringR = maxR * (0.35 + prog * 1.35);
    const ringAlpha = Math.sin(prog * Math.PI) * fx.intensity * 0.75;
    ctx.strokeStyle = rgba(midCol, ringAlpha);
    ctx.lineWidth = Math.max(3, maxR * 0.08 * (1 - prog * 0.6));
    ctx.beginPath();
    ctx.arc(ox, oy, ringR, 0, TWO_PI);
    ctx.stroke();
  }

  // Flying pyro sparks shooting radially outward
  const sparks = Math.round(24 + fx.density * 46);
  for (let i = 0; i < sparks; i++) {
    const a = rand() * TWO_PI;
    const phase = rand();
    const prog = loopProgress(t, fx.speed, phase);
    const d0 = maxR * (0.2 + prog * 1.45);
    const len = maxR * (0.08 + rand() * 0.16);
    const alpha = Math.sin(prog * Math.PI) * fx.intensity;
    ctx.strokeStyle = rgba(i % 2 === 0 ? coreCol : midCol, alpha);
    ctx.lineWidth = Math.max(1.5, maxR * 0.012);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox + Math.cos(a) * d0, oy + Math.sin(a) * d0);
    ctx.lineTo(ox + Math.cos(a) * (d0 + len), oy + Math.sin(a) * (d0 + len));
    ctx.stroke();
  }
}

export function renderSmokePlumesFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);
  const count = Math.round(14 + fx.density * 26);
  const maxR = Math.min(w, h) * (0.14 + fx.size * 0.26);
  const isGround = fx.variant === 'ground-fog';
  const isColor = fx.variant === 'colored-smoke';

  for (let i = 0; i < count; i++) {
    const phase = rand();
    const prog = loopProgress(t, fx.speed, phase);
    const col = isColor ? (i % 2 === 0 ? fx.color : fx.color2) : fx.color;
    let cx: number;
    let cy: number;

    if (isGround) {
      cx = (((rand() + prog * 0.3) % 1.3) - 0.15) * w;
      cy = h * (0.72 + rand() * 0.3) + periodicSin(t, 1, phase) * h * 0.03;
    } else {
      const spread = (rand() - 0.5) * (0.35 + prog * 0.75);
      cx = (fx.originX + spread + periodicSin(t, 1, phase) * 0.04) * w;
      cy = (fx.originY - prog * 0.78) * h;
    }

    const r = maxR * (0.55 + prog * 0.85) * (0.65 + rand() * 0.65);
    const alpha = fx.intensity * (0.14 + 0.24 * Math.sin(prog * Math.PI));
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, rgba(col, alpha));
    g.addColorStop(0.55, rgba(fx.color2, alpha * 0.45));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.fill();
  }
}

export function renderWaterSplashesFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const rand = mulberry32(fx.seed);
  const maxR = Math.min(w, h) * (0.18 + fx.size * 0.38);
  const col1 = fx.variant === 'gold-liquid' ? '#FFE58F' : fx.variant === 'paint' ? fx.color : '#F0FAFF';
  const col2 = fx.variant === 'gold-liquid' ? '#F59E0B' : fx.color2;

  // Sweeping dynamic liquid splash ribbons
  const arcs = Math.round(7 + fx.density * 11);
  for (let i = 0; i < arcs; i++) {
    const a = -Math.PI + (Math.PI * (i + 0.5)) / arcs + (rand() - 0.5) * 0.28;
    const phase = rand();
    const reach = maxR * (0.5 + rand() * 0.75) * (0.9 + 0.12 * periodicSin(t, fx.speed, phase));
    const bend = (rand() - 0.5) * reach * 0.65;
    const endX = ox + Math.cos(a) * reach;
    const endY = oy + Math.sin(a) * reach + reach * 0.22;

    const grad = ctx.createLinearGradient(ox, oy, endX, endY);
    grad.addColorStop(0, rgba(col2, fx.intensity * 0.45));
    grad.addColorStop(0.55, rgba(col1, fx.intensity * 0.85));
    grad.addColorStop(1, rgba(col1, 0));

    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(3, maxR * (0.025 + rand() * 0.04));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo(
      (ox + endX) / 2 + bend,
      (oy + endY) / 2 - reach * 0.25,
      endX,
      endY
    );
    ctx.stroke();
  }

  // High-speed airborne droplets & mist beads
  const drops = Math.round(35 + fx.density * 85);
  for (let i = 0; i < drops; i++) {
    const a = rand() * TWO_PI;
    const phase = rand();
    const prog = loopProgress(t, fx.speed, phase);
    const d = maxR * (0.18 + prog * 1.25) * (0.5 + rand() * 0.7);
    const dx = ox + Math.cos(a) * d;
    const dy = oy + Math.sin(a) * d + prog * prog * maxR * 0.35;
    const r = Math.max(1.5, maxR * (0.008 + rand() * 0.022));
    const alpha = Math.sin(prog * Math.PI) * fx.intensity * 0.9;

    ctx.fillStyle = rgba(i % 3 === 0 ? col2 : col1, alpha);
    ctx.beginPath();
    ctx.ellipse(dx, dy, r * 1.35, r * 0.85, a, 0, TWO_PI);
    ctx.fill();
  }
}

export function renderLightPaintingFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const maxR = Math.min(w, h) * (0.24 + fx.size * 0.36);
  const rand = mulberry32(fx.seed);

  if (fx.variant === 'steel-wool') {
    const sparks = Math.round(45 + fx.density * 85);
    for (let i = 0; i < sparks; i++) {
      const a = rand() * TWO_PI + t * TWO_PI * Math.max(1, Math.round(fx.speed));
      const r0 = maxR * (0.38 + rand() * 0.14);
      const tanLen = maxR * (0.18 + rand() * 0.32);
      const sx = ox + Math.cos(a) * r0;
      const sy = oy + Math.sin(a) * r0;
      const ex = sx - Math.sin(a) * tanLen;
      const ey = sy + Math.cos(a) * tanLen + tanLen * 0.35;
      const g = ctx.createLinearGradient(sx, sy, ex, ey);
      g.addColorStop(0, rgba('#FFFBE0', fx.intensity));
      g.addColorStop(0.5, rgba(fx.color2, fx.intensity * 0.75));
      g.addColorStop(1, 'rgba(255,140,0,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(1.5, maxR * 0.01);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    return;
  }

  // Flowing luminous neon long-exposure ribbons
  const strands = Math.round(3 + fx.density * 6);
  for (let s = 0; s < strands; s++) {
    const col = s % 2 === 0 ? fx.color : fx.color2;
    const phase = s / strands;
    const drift = periodicSin(t, fx.speed, phase) * maxR * 0.25;

    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 18 + fx.glow * 28;
    ctx.strokeStyle = rgba(col, fx.intensity * 0.82);
    ctx.lineWidth = Math.max(2.5, maxR * (0.014 + (s % 3) * 0.008));
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (fx.variant === 'orb-rings') {
      ctx.translate(ox, oy);
      ctx.rotate(phase * Math.PI + periodicSin(t, 1, phase) * 0.3);
      ctx.ellipse(0, 0, maxR * (0.65 + s * 0.07), maxR * (0.22 + (s % 3) * 0.08), 0, 0, TWO_PI);
    } else {
      ctx.moveTo(-w * 0.05, oy + (s - strands / 2) * 34 + drift);
      ctx.bezierCurveTo(
        w * 0.3,
        oy - maxR * 0.75 - drift,
        w * 0.7,
        oy + maxR * 0.75 + drift,
        w * 1.05,
        oy - (s - strands / 2) * 26
      );
    }
    ctx.stroke();

    // Hot white filament center
    ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba('#FFFFFF', fx.intensity * 0.75);
    ctx.lineWidth = Math.max(1, maxR * 0.006);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderProjectionMapFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer
) {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((fx.angle * Math.PI) / 180);
  const diag = Math.hypot(w, h);
  const step = Math.max(14, Math.min(w, h) * (0.04 + (1 - fx.density) * 0.1));

  if (fx.variant === 'blinds') {
    ctx.fillStyle = rgba(fx.color, fx.intensity * 0.75);
    const barH = step * (0.35 + fx.size * 0.45);
    for (let y = -diag / 2; y < diag / 2; y += step) {
      ctx.fillRect(-diag / 2, y, diag, barH);
    }
  } else if (fx.variant === 'botanical') {
    const rand = mulberry32(fx.seed);
    ctx.fillStyle = rgba(fx.color, fx.intensity * 0.62);
    const leaves = Math.round(10 + fx.density * 18);
    for (let i = 0; i < leaves; i++) {
      const lx = (rand() - 0.5) * diag * 0.9;
      const ly = (rand() - 0.5) * diag * 0.9;
      const len = diag * (0.14 + rand() * 0.22) * (0.6 + fx.size * 0.7);
      const wid = len * (0.18 + rand() * 0.14);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate((rand() - 0.5) * 1.4);
      ctx.beginPath();
      ctx.moveTo(0, -len / 2);
      ctx.quadraticCurveTo(wid, 0, 0, len / 2);
      ctx.quadraticCurveTo(-wid, 0, 0, -len / 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Prism Grid / Cyber Lines
    ctx.strokeStyle = rgba(fx.color2, fx.intensity * 0.75);
    ctx.lineWidth = Math.max(2, step * 0.08);
    for (let x = -diag / 2; x < diag / 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -diag / 2);
      ctx.lineTo(x, diag / 2);
      ctx.stroke();
    }
    if (fx.variant === 'prism-grid') {
      for (let y = -diag / 2; y < diag / 2; y += step) {
        ctx.beginPath();
        ctx.moveTo(-diag / 2, y);
        ctx.lineTo(diag / 2, y);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function renderAshDisintegrationFx(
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
  const count = Math.round(70 + fx.density * 180);
  const baseSz = Math.min(w, h) * (0.004 + fx.size * 0.014);

  const isGold = fx.variant === 'golden-flakes';
  const isDark = fx.variant === 'dark-ash';

  for (let i = 0; i < count; i++) {
    const startX = 0.25 + rand() * 0.6;
    const startY = 0.08 + rand() * 0.84;
    const phase = rand();
    const prog = loopProgress(t, fx.speed, phase);
    const travel = 0.08 + prog * 0.55 * (0.5 + rand() * 0.8);
    const scatter = (rand() - 0.5) * prog * 0.14;

    const px = (startX + vx * travel - vy * scatter) * w;
    const py = (startY + vy * travel + vx * scatter) * h;
    const sz = baseSz * (1.2 - prog * 0.7) * (0.45 + rand() * 1.1);
    const alpha = Math.sin(prog * Math.PI) * fx.intensity;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(phase * TWO_PI + prog * 4);
    const glowing = !isDark && i % 3 === 0;
    ctx.fillStyle = glowing
      ? rgba(isGold ? '#FFE066' : fx.color2, alpha)
      : rgba(isGold ? '#D97706' : fx.color, alpha * 0.85);
    ctx.beginPath();
    ctx.moveTo(-sz, -sz * 0.5);
    ctx.lineTo(sz * 0.8, -sz * 0.7);
    ctx.lineTo(sz, sz * 0.6);
    ctx.lineTo(-sz * 0.4, sz * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function renderDustDebrisFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);
  const count = Math.round(40 + fx.density * 110);
  const rad = (fx.angle * Math.PI) / 180;
  const vx = Math.cos(rad);
  const vy = Math.sin(rad);
  const baseSz = Math.min(w, h) * (0.003 + fx.size * 0.012);
  const isDebris = fx.variant === 'debris';

  for (let i = 0; i < count; i++) {
    const x0 = rand();
    const y0 = rand();
    const phase = rand();
    const depth = 0.4 + rand() * 1.1;
    const prog = loopProgress(t, fx.speed, phase);
    const px = (((x0 + vx * prog * 0.28 * depth) % 1) + 1) % 1;
    const py = (((y0 + vy * prog * 0.28 * depth + periodicSin(t, 1, phase) * 0.03) % 1) + 1) % 1;
    const alpha = fx.intensity * (0.3 + 0.65 * Math.sin(prog * Math.PI));
    const sz = baseSz * depth;

    ctx.save();
    ctx.translate(px * w, py * h);
    if (isDebris) {
      ctx.rotate(phase * TWO_PI + prog * TWO_PI);
      ctx.fillStyle = rgba(i % 2 === 0 ? fx.color2 : '#2A2522', alpha);
      ctx.beginPath();
      ctx.moveTo(-sz * 1.4, -sz * 0.4);
      ctx.lineTo(0, -sz * 1.2);
      ctx.lineTo(sz * 1.3, sz * 0.2);
      ctx.lineTo(-sz * 0.3, sz);
      ctx.closePath();
      ctx.fill();
    } else {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, sz * 2.2);
      g.addColorStop(0, rgba(fx.color, alpha));
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 2.2, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderEnergyTrailsFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const maxR = Math.min(w, h) * (0.28 + fx.size * 0.48);
  const stepSeed = fx.seed + Math.floor(loopProgress(t, fx.speed * 3, 0) * 10);
  const rand = mulberry32(stepSeed);

  if (fx.variant === 'cyber-pulse') {
    for (let i = 0; i < 4; i++) {
      const p = loopProgress(t, fx.speed, i / 4);
      const r = maxR * (0.1 + p * 1.15);
      const a = Math.sin(p * Math.PI) * fx.intensity;
      ctx.save();
      ctx.shadowColor = i % 2 === 0 ? fx.color : fx.color2;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = rgba(i % 2 === 0 ? fx.color : fx.color2, a);
      ctx.lineWidth = Math.max(2.5, maxR * 0.015);
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // Jagged crackling lightning arcs / plasma streams
  const bolts = Math.round(4 + fx.density * 10);
  for (let b = 0; b < bolts; b++) {
    const angle = (TWO_PI * b) / bolts + (rand() - 0.5) * 0.55;
    const segs = 9;
    const col = b % 2 === 0 ? fx.color : fx.color2;

    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 14 + fx.glow * 24;
    ctx.strokeStyle = rgba(col, fx.intensity * 0.9);
    ctx.lineWidth = Math.max(2, maxR * 0.012);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    let cx = ox;
    let cy = oy;
    ctx.moveTo(cx, cy);
    for (let s = 1; s <= segs; s++) {
      const k = s / segs;
      const jitter = (rand() - 0.5) * maxR * (fx.variant === 'plasma-stream' ? 0.28 : 0.18);
      const nx = ox + Math.cos(angle) * maxR * k - Math.sin(angle) * jitter;
      const ny = oy + Math.sin(angle) * maxR * k + Math.cos(angle) * jitter;
      ctx.lineTo(nx, ny);
      cx = nx;
      cy = ny;
    }
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba('#FFFFFF', fx.intensity * 0.85);
    ctx.lineWidth = Math.max(1, maxR * 0.005);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderInkCloudFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);
  const blobs = Math.round(8 + fx.density * 14);
  const maxR = Math.min(w, h) * (0.2 + fx.size * 0.34);
  const ox = fx.originX * w;
  const oy = fx.originY * h;

  for (let i = 0; i < blobs; i++) {
    const a = rand() * TWO_PI;
    const d = maxR * rand() * 0.95;
    const phase = rand();
    const r = maxR * (0.35 + rand() * 0.7) * (0.9 + 0.12 * periodicSin(t, fx.speed, phase));
    const bx = ox + Math.cos(a) * d + periodicSin(t, 1, phase) * 24;
    const by = oy + Math.sin(a) * d + periodicCos(t, 1, phase) * 24;
    const col = fx.variant === 'void-smoke' ? '#0C0A14' : i % 2 === 0 ? fx.color : fx.color2;
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
    g.addColorStop(0, rgba(col, fx.intensity * 0.55));
    g.addColorStop(0.65, rgba(col, fx.intensity * 0.22));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, TWO_PI);
    ctx.fill();
  }
}

export function renderGodRaysFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const rand = mulberry32(fx.seed);
  const rayCount = Math.round(7 + fx.density * 14);
  const len = Math.hypot(w, h) * (0.85 + fx.size * 0.55);
  const baseA = (fx.angle * Math.PI) / 180;
  const spread = 0.75 + fx.size * 0.65;
  const prismCols = ['#FFE5A0', '#7DD3FC', '#F9A8D4', '#A7F3D0'];

  for (let i = 0; i < rayCount; i++) {
    const frac = (i + 0.5) / rayCount - 0.5;
    const phase = rand();
    const angle = baseA + frac * spread + periodicSin(t, fx.speed, phase) * 0.03;
    const halfCone = 0.025 + rand() * 0.055;
    const breath = 0.7 + 0.3 * (0.5 + 0.5 * periodicSin(t, fx.speed, phase));
    const col =
      fx.variant === 'prism-rays'
        ? prismCols[i % prismCols.length]
        : fx.variant === 'ethereal'
        ? '#E6F0FF'
        : i % 2 === 0
        ? fx.color
        : fx.color2;

    const ex = ox + Math.cos(angle) * len;
    const ey = oy + Math.sin(angle) * len;
    const g = ctx.createLinearGradient(ox, oy, ex, ey);
    g.addColorStop(0, rgba(col, fx.intensity * 0.42 * breath));
    g.addColorStop(0.55, rgba(col, fx.intensity * 0.16 * breath));
    g.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(angle - halfCone) * len, oy + Math.sin(angle - halfCone) * len);
    ctx.lineTo(ox + Math.cos(angle + halfCone) * len, oy + Math.sin(angle + halfCone) * len);
    ctx.closePath();
    ctx.fill();
  }
}

export function renderRelightingFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const maxDim = Math.max(w, h);
  const rad = maxDim * (0.35 + fx.size * 0.55);

  const g1 = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad);
  g1.addColorStop(0, rgba(fx.color, fx.intensity * 0.85));
  g1.addColorStop(0.55, rgba(fx.color, fx.intensity * 0.3));
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  if (fx.variant === 'dual-gel') {
    const ox2 = w - ox;
    const oy2 = h - oy;
    const g2 = ctx.createRadialGradient(ox2, oy2, 0, ox2, oy2, rad);
    g2.addColorStop(0, rgba(fx.color2, fx.intensity * 0.85));
    g2.addColorStop(0.55, rgba(fx.color2, fx.intensity * 0.3));
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  } else if (fx.variant === 'rim-light') {
    const rim = ctx.createRadialGradient(w / 2, h / 2, maxDim * 0.25, w / 2, h / 2, maxDim * 0.72);
    rim.addColorStop(0, 'rgba(0,0,0,0)');
    rim.addColorStop(0.75, rgba(fx.color, fx.intensity * 0.45));
    rim.addColorStop(1, rgba(fx.color2, fx.intensity * 0.75));
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, w, h);
  }
}

export function renderRainOnLensFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);

  if (fx.variant === 'condensation') {
    const fog = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.72);
    fog.addColorStop(0, 'rgba(255,255,255,0)');
    fog.addColorStop(1, rgba(fx.color, fx.intensity * 0.55));
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, w, h);
  }

  const count = Math.round(18 + fx.density * 48);
  const maxR = Math.min(w, h) * (0.012 + fx.size * 0.036);

  for (let i = 0; i < count; i++) {
    const x0 = rand();
    const y0 = rand();
    const phase = rand();
    const r = maxR * (0.3 + rand() * 0.85);
    const slide = fx.variant === 'droplets' && i % 4 === 0 ? loopProgress(t, fx.speed, phase) * 0.22 : 0;
    const cx = x0 * w;
    const cy = (((y0 + slide) % 1) + 1) % 1 * h;

    if (fx.variant === 'lens-dirt') {
      const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.9);
      g.addColorStop(0, rgba(fx.color, fx.intensity * 0.14));
      g.addColorStop(0.75, rgba(fx.color, fx.intensity * 0.24));
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.9, 0, TWO_PI);
      ctx.fill();
    } else {
      // Refractive glass water droplet with shadow rim & specular crescent
      ctx.save();
      ctx.fillStyle = rgba('#0B1926', fx.intensity * 0.18);
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.14, cy + r * 0.22, r * 0.96, r * 1.12, 0, 0, TWO_PI);
      ctx.fill();

      const dg = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.08, cx, cy, r * 1.15);
      dg.addColorStop(0, rgba('#FFFFFF', fx.intensity * 0.72));
      dg.addColorStop(0.45, rgba(fx.color, fx.intensity * 0.2));
      dg.addColorStop(0.88, rgba('#FFFFFF', fx.intensity * 0.48));
      dg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 1.14, 0, 0, TWO_PI);
      ctx.fill();

      // Tiny bright specular catchlight
      ctx.fillStyle = `rgba(255,255,255,${clamp(fx.intensity * 0.9, 0, 1)})`;
      ctx.beginPath();
      ctx.arc(cx - r * 0.3, cy - r * 0.32, Math.max(1.2, r * 0.22), 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
  }
}

export function renderLightTrailsFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const rand = mulberry32(fx.seed);
  const count = Math.round(10 + fx.density * 24);

  if (fx.variant === 'star-trails') {
    const cx = w * 0.5;
    const cy = h * 0.28;
    const maxR = Math.hypot(w, h) * 0.75;
    for (let i = 0; i < count * 2; i++) {
      const r = maxR * (0.08 + rand() * 0.92);
      const startA = rand() * TWO_PI + loopProgress(t, fx.speed, 0) * 0.4;
      const sweep = 0.22 + fx.size * 0.75 * rand();
      ctx.strokeStyle = rgba(i % 3 === 0 ? fx.color2 : '#FFFDF5', fx.intensity * (0.35 + rand() * 0.55));
      ctx.lineWidth = Math.max(1.2, (1 + rand() * 2.2));
      ctx.beginPath();
      ctx.arc(cx, cy, r, startA, startA + sweep);
      ctx.stroke();
    }
    return;
  }

  // City traffic light streaks / warp speed lines
  const rad = (fx.angle * Math.PI) / 180;
  for (let i = 0; i < count; i++) {
    const yBase = h * (0.15 + rand() * 0.75);
    const phase = rand();
    const prog = loopProgress(t, fx.speed, phase);
    const segLen = w * (0.28 + fx.size * 0.65);
    const xStart = (prog * 1.6 - 0.5) * w;
    const col = i % 2 === 0 ? fx.color : fx.color2;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(rad);
    ctx.translate(-w / 2, -h / 2);
    const g = ctx.createLinearGradient(xStart, yBase, xStart + segLen, yBase);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.65, rgba(col, fx.intensity * 0.85));
    g.addColorStop(0.95, rgba('#FFFFFF', fx.intensity * 0.95));
    g.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(2, (2.5 + rand() * 6) * (0.5 + fx.size));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xStart, yBase);
    ctx.quadraticCurveTo(xStart + segLen * 0.5, yBase + (rand() - 0.5) * 40, xStart + segLen, yBase);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderActionStreaksFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const stepSeed = fx.seed + Math.floor(loopProgress(t, fx.speed * 4, 0) * 8);
  const rand = mulberry32(stepSeed);
  const count = Math.round(28 + fx.density * 72);

  if (fx.variant === 'horizontal') {
    for (let i = 0; i < count; i++) {
      const y = rand() * h;
      const x = rand() * w * 0.5;
      const len = w * (0.35 + rand() * 0.65);
      ctx.strokeStyle = rgba(i % 4 === 0 ? fx.color2 : fx.color, fx.intensity * (0.22 + rand() * 0.55));
      ctx.lineWidth = Math.max(1, 1 + rand() * 3.5);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    return;
  }

  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const outer = Math.hypot(w, h);
  const inner = Math.min(w, h) * (0.24 + (1 - fx.size) * 0.25);

  for (let i = 0; i < count; i++) {
    const a = (TWO_PI * i) / count + (rand() - 0.5) * 0.05;
    const r0 = inner * (0.78 + rand() * 0.45);
    const thick = Math.max(1.5, Math.min(w, h) * (0.003 + rand() * 0.009));
    ctx.fillStyle = rgba(i % 5 === 0 ? fx.color2 : fx.color, fx.intensity * (0.35 + rand() * 0.5));
    ctx.beginPath();
    ctx.moveTo(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0);
    ctx.lineTo(ox + Math.cos(a - 0.008) * outer, oy + Math.sin(a - 0.008) * outer);
    ctx.lineTo(ox + Math.cos(a + thick * 0.004) * outer, oy + Math.sin(a + thick * 0.004) * outer);
    ctx.closePath();
    ctx.fill();
  }
}

export function renderFilmBurnFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer,
  t: number
) {
  const ox = fx.originX * w;
  const oy = fx.originY * h;
  const maxDim = Math.max(w, h);
  const pulse = 0.78 + 0.25 * periodicSin(t, fx.speed, 0.2);
  const r = maxDim * (0.32 + fx.size * 0.55) * pulse;

  const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
  g.addColorStop(0, rgba('#FFFFFF', fx.intensity * (fx.variant === 'flash-burn' ? 0.95 : 0.75)));
  g.addColorStop(0.28, rgba(fx.color2, fx.intensity * 0.82));
  g.addColorStop(0.58, rgba(fx.color, fx.intensity * 0.65));
  g.addColorStop(0.84, rgba('#6B1100', fx.intensity * 0.28));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function renderContactShadowFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: FxLayer
) {
  const cx = fx.originX * w;
  const cy = fx.originY * h;
  const rx = w * (0.2 + fx.size * 0.35);
  const ry = Math.max(8, h * (0.03 + fx.size * 0.08));
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
  g.addColorStop(0, rgba(fx.color || '#0B0806', fx.intensity * 0.9));
  g.addColorStop(0.55, rgba(fx.color || '#0B0806', fx.intensity * 0.45));
  g.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}
