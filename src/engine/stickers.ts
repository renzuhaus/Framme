import type { StickerLayer } from '../types/studio';
import { mulberry32, rgba } from './math';

function drawJaggedTapePath(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number
) {
  const rand = mulberry32(seed);
  const hw = w / 2;
  const hh = h / 2;
  const teeth = 9;
  const toothDepth = Math.min(14, w * 0.05);

  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(hw, -hh);

  // Right torn edge
  for (let i = 1; i <= teeth; i++) {
    const y = -hh + (h * i) / teeth;
    const x = hw - (i % 2 === 1 ? toothDepth * (0.5 + rand() * 0.7) : rand() * 3);
    ctx.lineTo(x, y);
  }

  ctx.lineTo(-hw, hh);

  // Left torn edge
  for (let i = teeth - 1; i >= 0; i--) {
    const y = -hh + (h * i) / teeth;
    const x = -hw + (i % 2 === 1 ? toothDepth * (0.5 + rand() * 0.7) : rand() * 3);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function renderStickerLayer(ctx: CanvasRenderingContext2D, layer: StickerLayer): void {
  const { width: w, height: h, stickerKind, tint, text } = layer;
  const hw = w / 2;
  const hh = h / 2;

  ctx.save();

  switch (stickerKind) {
    case 'washi-kraft':
    case 'washi-cream':
    case 'washi-coral':
    case 'washi-sage':
    case 'washi-grid':
    case 'masking-tape': {
      ctx.save();
      ctx.shadowColor = 'rgba(30, 20, 10, 0.16)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      drawJaggedTapePath(ctx, w, h, stickerKind.length * 137 + Math.round(w));
      ctx.fillStyle = rgba(tint, stickerKind === 'masking-tape' ? 0.78 : 0.84);
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawJaggedTapePath(ctx, w, h, stickerKind.length * 137 + Math.round(w));
      ctx.clip();

      // Subtle paper fiber lines
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      for (let y = -hh + 6; y < hh; y += 9) {
        ctx.beginPath();
        ctx.moveTo(-hw, y);
        ctx.lineTo(hw, y + (y % 2 === 0 ? 1.5 : -1.5));
        ctx.stroke();
      }

      if (stickerKind === 'washi-grid') {
        ctx.strokeStyle = 'rgba(52, 41, 30, 0.24)';
        ctx.lineWidth = 1.5;
        const step = Math.max(14, h * 0.28);
        for (let x = -hw; x <= hw; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, -hh);
          ctx.lineTo(x, hh);
          ctx.stroke();
        }
        for (let y = -hh; y <= hh; y += step) {
          ctx.beginPath();
          ctx.moveTo(-hw, y);
          ctx.lineTo(hw, y);
          ctx.stroke();
        }
      }

      if (stickerKind === 'washi-coral' || stickerKind === 'washi-sage') {
        ctx.fillStyle = 'rgba(255,255,255,0.24)';
        const step = 28;
        for (let x = -hw + 14; x < hw; x += step) {
          ctx.beginPath();
          ctx.arc(x, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      break;
    }

    case 'paper-clip': {
      ctx.shadowColor = 'rgba(0,0,0,0.26)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 5;
      ctx.strokeStyle = tint;
      ctx.lineWidth = Math.max(5, w * 0.085);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const r1 = w * 0.34;
      const r2 = w * 0.21;
      ctx.beginPath();
      ctx.moveTo(-r2, hh * 0.35);
      ctx.lineTo(-r2, -hh * 0.45);
      ctx.arc(0, -hh * 0.45, r2, Math.PI, 0, false);
      ctx.lineTo(r2, hh * 0.55);
      ctx.arc(0, hh * 0.55, r1 * 0.78, 0, Math.PI, false);
      ctx.lineTo(-r1 * 0.78, -hh * 0.58);
      ctx.arc(0, -hh * 0.58, r1 * 0.78, Math.PI, 0, false);
      ctx.lineTo(r1 * 0.78, hh * 0.15);
      ctx.stroke();

      // Metallic highlight
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = Math.max(1.5, w * 0.025);
      ctx.stroke();
      break;
    }

    case 'photo-corners': {
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(hw, -hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 12, -hh + 12);
      ctx.lineTo(hw - 26, -hh + 12);
      ctx.moveTo(-hw + 12, -hh + 12);
      ctx.lineTo(-hw + 12, hh - 26);
      ctx.stroke();
      break;
    }

    case 'film-sprocket': {
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, w, h, 6);
      ctx.fill();

      // Sprocket holes
      const holeW = Math.max(14, h * 0.28);
      const holeH = Math.max(18, h * 0.38);
      const step = holeW * 1.9;
      ctx.fillStyle = '#F6F2EA';
      for (let x = -hw + holeW; x < hw - holeW; x += step) {
        ctx.beginPath();
        ctx.roundRect(x - holeW / 2, -holeH / 2, holeW, holeH, 4);
        ctx.fill();
      }
      // Subtle amber film code marks
      ctx.fillStyle = '#F0B65A';
      ctx.font = `600 ${Math.max(11, Math.round(h * 0.16))}px 'IBM Plex Mono', monospace`;
      ctx.textAlign = 'left';
      ctx.fillText('FRAMME 400  ▸ 24A  ▸ 25A  ▸ 26A', -hw + 18, -hh + h * 0.18);
      break;
    }

    case 'hand-arrow': {
      ctx.strokeStyle = tint;
      ctx.lineWidth = Math.max(5, h * 0.07);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-hw * 0.85, hh * 0.45);
      ctx.bezierCurveTo(-hw * 0.25, -hh * 0.65, hw * 0.25, -hh * 0.55, hw * 0.78, hh * 0.1);
      ctx.stroke();
      // Arrow head
      ctx.beginPath();
      ctx.moveTo(hw * 0.45, -hh * 0.18);
      ctx.lineTo(hw * 0.82, hh * 0.12);
      ctx.lineTo(hw * 0.4, hh * 0.36);
      ctx.stroke();
      break;
    }

    case 'sparkle-doodle': {
      const draw4Star = (cx: number, cy: number, r: number) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.quadraticCurveTo(cx + r * 0.12, cy - r * 0.12, cx + r, cy);
        ctx.quadraticCurveTo(cx + r * 0.12, cy + r * 0.12, cx, cy + r);
        ctx.quadraticCurveTo(cx - r * 0.12, cy + r * 0.12, cx - r, cy);
        ctx.quadraticCurveTo(cx - r * 0.12, cy - r * 0.12, cx, cy - r);
        ctx.closePath();
        ctx.fill();
      };
      ctx.fillStyle = tint;
      draw4Star(-w * 0.08, 0, Math.min(w, h) * 0.44);
      ctx.globalAlpha *= 0.82;
      draw4Star(w * 0.28, -h * 0.26, Math.min(w, h) * 0.18);
      draw4Star(w * 0.22, h * 0.28, Math.min(w, h) * 0.12);
      break;
    }

    case 'heart-stamp': {
      ctx.fillStyle = tint;
      ctx.beginPath();
      const s = Math.min(w, h) * 0.42;
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 1.2, s * 0.15, -s * 1.1, -s * 0.9, 0, -s * 0.25);
      ctx.bezierCurveTo(s * 1.1, -s * 0.9, s * 1.2, s * 0.15, 0, s * 0.85);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'film-badge': {
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, w, h, h * 0.22);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,253,245,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-hw + 7, -hh + 7, w - 14, h - 14, h * 0.16);
      ctx.stroke();

      ctx.fillStyle = '#FFFDF9';
      ctx.font = `600 ${Math.round(h * 0.3)}px 'IBM Plex Mono', monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text || 'ISO 400 · EXP 36', 0, 1);
      break;
    }

    case 'date-led': {
      ctx.shadowColor = rgba(tint, 0.85);
      ctx.shadowBlur = 14;
      ctx.fillStyle = tint;
      ctx.font = `400 ${Math.round(h * 0.95)}px 'VT323', monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text || "'26 12 15", 0, 2);
      break;
    }
  }

  ctx.restore();
}
