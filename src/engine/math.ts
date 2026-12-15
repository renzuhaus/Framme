import type { AspectRatioId, FrameConfig } from '../types/studio';
import { ASPECT_DIMENSIONS } from '../types/studio';

export const TWO_PI = Math.PI * 2;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Guarantees mathematically seamless looping at t = 0 and t = 1 by snapping
 * cycle counts to positive integers.
 */
export function loopProgress(t: number, speed = 1, phaseOffset = 0): number {
  const cycles = Math.max(1, Math.round(speed));
  const raw = t * cycles + phaseOffset;
  return ((raw % 1) + 1) % 1;
}

export function periodicSin(t: number, cycles = 1, phaseOffset = 0): number {
  const k = Math.max(1, Math.round(cycles));
  return Math.sin(TWO_PI * (t * k + phaseOffset));
}

export function periodicCos(t: number, cycles = 1, phaseOffset = 0): number {
  const k = Math.max(1, Math.round(cycles));
  return Math.cos(TWO_PI * (t * k + phaseOffset));
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

export interface FrameMetrics {
  padTop: number;
  padSide: number;
  padBottom: number;
  outerW: number;
  outerH: number;
  // Photo cutout rect relative to layer center (0, 0)
  photoX: number;
  photoY: number;
  photoW: number;
  photoH: number;
  // Outer frame rect relative to layer center (0, 0)
  outerX: number;
  outerY: number;
  chinCenterY: number;
}

export function computeFrameMetrics(
  photoW: number,
  photoH: number,
  frame: FrameConfig
): FrameMetrics {
  const ref = Math.min(photoW, photoH);
  const padTop = frame.archetype === 'none' ? 0 : Math.round(ref * frame.borderTop);
  const padSide = frame.archetype === 'none' ? 0 : Math.round(ref * frame.borderSide);
  const padBottom = frame.archetype === 'none' ? 0 : Math.round(ref * frame.borderBottom);

  const outerW = photoW + padSide * 2;
  const outerH = photoH + padTop + padBottom;

  const outerX = -outerW / 2;
  const outerY = -outerH / 2;
  const photoX = outerX + padSide;
  const photoY = outerY + padTop;
  const chinCenterY = photoY + photoH + padBottom * 0.54;

  return {
    padTop,
    padSide,
    padBottom,
    outerW,
    outerH,
    photoX,
    photoY,
    photoW,
    photoH,
    outerX,
    outerY,
    chinCenterY,
  };
}

export interface SlideRect {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getCanvasDimensions(aspectRatio: AspectRatioId, slideCount: number): {
  slideW: number;
  slideH: number;
  totalW: number;
  totalH: number;
} {
  const dim = ASPECT_DIMENSIONS[aspectRatio];
  const clampedSlides = clamp(Math.round(slideCount), 1, 10);
  return {
    slideW: dim.w,
    slideH: dim.h,
    totalW: dim.w * clampedSlides,
    totalH: dim.h,
  };
}

export function computeCarouselSlices(
  aspectRatio: AspectRatioId,
  slideCount: number,
  resolutionMultiplier: 1 | 2 = 1
): SlideRect[] {
  const { slideW, slideH } = getCanvasDimensions(aspectRatio, slideCount);
  const count = clamp(Math.round(slideCount), 1, 10);
  const slices: SlideRect[] = [];
  for (let i = 0; i < count; i++) {
    slices.push({
      index: i,
      x: i * slideW * resolutionMultiplier,
      y: 0,
      width: slideW * resolutionMultiplier,
      height: slideH * resolutionMultiplier,
    });
  }
  return slices;
}

export function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}
