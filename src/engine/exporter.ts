import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import type { StudioProject } from '../types/studio';
import { easeInOutCubic, getCanvasDimensions } from './math';
import { preloadProjectAssets, renderProjectToCanvas } from './renderer';
import {
  FrammeMedia,
  isNativeAndroid,
  saveBlobToDevice,
  triggerBrowserDownload,
} from '../native/mediaBridge';

export type StaticExportFormat = 'png' | 'jpeg';
export type AnimatedExportFormat = 'mp4' | 'gif';

export interface StaticExportOptions {
  format: StaticExportFormat;
  quality: number; // 0.85..1
  resolutionMultiplier: 1 | 2;
  mode: 'slides' | 'panorama';
  onProgress?: (pct: number, label: string) => void;
}

export interface AnimatedExportOptions {
  format: AnimatedExportFormat;
  mode: 'per-slide' | 'pan-reel';
  durationSec: number; // 3..6 (or longer for pan reel)
  fps: number; // 24 or 30 for MP4, 15 for GIF
  onProgress?: (pct: number, label: string) => void;
}

function sanitizeFileSlug(name: string): string {
  return (name || 'framme')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32) || 'framme';
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode canvas blob'));
      },
      mime,
      quality
    );
  });
}

function nextFrameTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function generateProjectThumbnail(project: StudioProject): string {
  const { slideW, slideH } = getCanvasDimensions(project.aspectRatio, project.slideCount);
  const c = document.createElement('canvas');
  const targetW = 420;
  const targetH = Math.round((targetW * slideH) / slideW);
  c.width = targetW;
  c.height = targetH;
  renderProjectToCanvas(c, project, {
    timeT: 0.15,
    viewportX: 0,
    viewportY: 0,
    viewportW: slideW,
    viewportH: slideH,
  });
  return c.toDataURL('image/jpeg', 0.82);
}

/**
 * Exports static high-res images (1080p or 2K HD):
 * - 'slides': auto-slices 1..N carousel slides in exact Instagram swipe order
 * - 'panorama': full stitched seamless panorama strip
 */
export async function exportStaticProject(
  project: StudioProject,
  options: StaticExportOptions
): Promise<string[]> {
  await preloadProjectAssets(project);
  const { slideW, slideH, totalW, totalH } = getCanvasDimensions(
    project.aspectRatio,
    project.slideCount
  );
  const mult = options.resolutionMultiplier;
  const slug = sanitizeFileSlug(project.name);
  const mime = options.format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = options.format === 'png' ? 'png' : 'jpg';
  const albumName = `Framme/${project.name || 'Exports'}`;
  const savedPaths: string[] = [];

  if (options.mode === 'panorama') {
    options.onProgress?.(20, 'Rendering full panorama strip…');
    // Cap panorama width at 4096px for safe Android WebView memory
    const safeScale = Math.min(mult, 4096 / totalW);
    const c = document.createElement('canvas');
    c.width = Math.round(totalW * safeScale);
    c.height = Math.round(totalH * safeScale);
    renderProjectToCanvas(c, project, { timeT: 0 });
    options.onProgress?.(75, 'Saving panorama…');
    const blob = await canvasToBlob(c, mime, options.quality);
    const saved = await saveBlobToDevice(blob, `${slug}_panorama.${ext}`, mime, albumName);
    savedPaths.push(saved);
    options.onProgress?.(100, 'Saved panorama');
    return savedPaths;
  }

  // Slide-by-slide seamless auto-slice export
  const c = document.createElement('canvas');
  c.width = Math.round(slideW * mult);
  c.height = Math.round(slideH * mult);

  for (let i = 0; i < project.slideCount; i++) {
    const pct = Math.round((i / project.slideCount) * 90);
    options.onProgress?.(pct, `Rendering slide ${i + 1} of ${project.slideCount}…`);
    await nextFrameTick();

    renderProjectToCanvas(c, project, {
      timeT: 0,
      viewportX: i * slideW,
      viewportY: 0,
      viewportW: slideW,
      viewportH: slideH,
    });

    const blob = await canvasToBlob(c, mime, options.quality);
    const slideNum = String(i + 1).padStart(2, '0');
    const fileName =
      project.slideCount > 1 ? `${slug}_slide_${slideNum}.${ext}` : `${slug}.${ext}`;
    const saved = await saveBlobToDevice(blob, fileName, mime, albumName);
    savedPaths.push(saved);
  }

  options.onProgress?.(100, `Saved ${savedPaths.length} file${savedPaths.length > 1 ? 's' : ''}`);
  return savedPaths;
}

async function encodeDeterministicGif(
  project: StudioProject,
  width: number,
  height: number,
  totalFrames: number,
  fps: number,
  getViewport: (frameIdx: number, totalFrames: number) => { vx: number; vy: number; vw: number; vh: number; timeT: number },
  onFrame?: (frameIdx: number) => void
): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not acquire 2D context for GIF export');

  const gif = GIFEncoder();
  const delayMs = Math.round(1000 / fps);

  for (let f = 0; f < totalFrames; f++) {
    const { vx, vy, vw, vh, timeT } = getViewport(f, totalFrames);
    renderProjectToCanvas(c, project, {
      timeT,
      viewportX: vx,
      viewportY: vy,
      viewportW: vw,
      viewportH: vh,
    });
    const rgbaPixels = ctx.getImageData(0, 0, width, height).data;
    const palette = quantize(rgbaPixels, 256);
    const index = applyPalette(rgbaPixels, palette);
    gif.writeFrame(index, width, height, { palette, delay: delayMs });
    onFrame?.(f);
    if (f % 3 === 0) await nextFrameTick();
  }

  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

async function encodeDeterministicVideo(
  project: StudioProject,
  width: number,
  height: number,
  totalFrames: number,
  fps: number,
  fileName: string,
  albumName: string,
  getViewport: (frameIdx: number, totalFrames: number) => { vx: number; vy: number; vw: number; vh: number; timeT: number },
  onFrame?: (frameIdx: number) => void
): Promise<string> {
  // Ensure even dimensions required by H.264 YUV420 hardware encoders
  const encW = width % 2 === 0 ? width : width - 1;
  const encH = height % 2 === 0 ? height : height - 1;

  const c = document.createElement('canvas');
  c.width = encW;
  c.height = encH;

  if (isNativeAndroid()) {
    // Hardware-accelerated deterministic H.264 MediaCodec + MediaMuxer via FrammeMediaPlugin.kt
    const { sessionId } = await FrammeMedia.startMp4Session({
      width: encW,
      height: encH,
      fps,
      fileName,
      albumName,
    });
    try {
      for (let f = 0; f < totalFrames; f++) {
        const { vx, vy, vw, vh, timeT } = getViewport(f, totalFrames);
        renderProjectToCanvas(c, project, {
          timeT,
          viewportX: vx,
          viewportY: vy,
          viewportW: vw,
          viewportH: vh,
        });
        const dataUrl = c.toDataURL('image/jpeg', 0.92);
        const jpegBase64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        await FrammeMedia.appendMp4Frame({
          sessionId,
          jpegBase64,
          frameIndex: f,
        });
        onFrame?.(f);
      }
      const res = await FrammeMedia.finishMp4Session({ sessionId });
      return res.path || fileName;
    } catch (err) {
      await FrammeMedia.cancelMp4Session({ sessionId }).catch(() => {});
      throw err;
    }
  }

  // Desktop Browser preview fallback via MediaRecorder (MP4 where supported, else WebM)
  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm',
  ];
  const chosenMime =
    typeof MediaRecorder !== 'undefined'
      ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
      : '';

  if (!chosenMime || typeof c.captureStream !== 'function') {
    // Ultimate universal fallback: export GIF if MediaRecorder is unavailable
    const gifBlob = await encodeDeterministicGif(
      project,
      Math.min(540, encW),
      Math.round((Math.min(540, encW) * encH) / encW),
      Math.max(24, Math.round((totalFrames / fps) * 14)),
      14,
      getViewport,
      onFrame
    );
    const gifName = fileName.replace(/\.mp4$/i, '.gif');
    triggerBrowserDownload(gifBlob, gifName);
    return gifName;
  }

  const stream = c.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: chosenMime,
    videoBitsPerSecond: 6_500_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: chosenMime }));
  });

  recorder.start();
  const frameIntervalMs = 1000 / fps;
  for (let f = 0; f < totalFrames; f++) {
    const start = performance.now();
    const { vx, vy, vw, vh, timeT } = getViewport(f, totalFrames);
    renderProjectToCanvas(c, project, {
      timeT,
      viewportX: vx,
      viewportY: vy,
      viewportW: vw,
      viewportH: vh,
    });
    onFrame?.(f);
    const elapsed = performance.now() - start;
    const wait = Math.max(4, frameIntervalMs - elapsed);
    await new Promise((r) => setTimeout(r, wait));
  }
  recorder.stop();
  const videoBlob = await stopped;
  const finalName = chosenMime.includes('mp4')
    ? fileName
    : fileName.replace(/\.mp4$/i, '.webm');
  triggerBrowserDownload(videoBlob, finalName);
  return finalName;
}

/**
 * Exports animated loops (MP4 or GIF):
 * - 'per-slide': Single canvas or each carousel slide as a seamless 3-6s loop
 * - 'pan-reel': Smoothly glides across multi-slide SCRL strips (Slide 1 -> Slide N) with live FX!
 */
export async function exportAnimatedProject(
  project: StudioProject,
  options: AnimatedExportOptions
): Promise<string[]> {
  await preloadProjectAssets(project);
  const { slideW, slideH, totalW } = getCanvasDimensions(
    project.aspectRatio,
    project.slideCount
  );
  const slug = sanitizeFileSlug(project.name);
  const albumName = `Framme/${project.name || 'Loops'}`;
  const isGif = options.format === 'gif';
  const fps = isGif ? Math.min(16, options.fps) : options.fps;
  const targetW = isGif ? 540 : 1080;
  const targetH = Math.round((targetW * slideH) / slideW);

  if (options.mode === 'pan-reel' && project.slideCount > 1) {
    const reelDuration = Math.max(options.durationSec, project.slideCount * 2.2);
    const totalFrames = Math.round(reelDuration * fps);
    const maxPanX = totalW - slideW;
    const fxCycles = Math.max(1, Math.round(reelDuration / Math.max(2, options.durationSec)));

    const getViewport = (f: number, n: number) => {
      const p = f / Math.max(1, n - 1);
      // Slight hold on Slide 1 & Slide N, smooth cubic glide in between
      const eased = easeInOutCubic(p);
      return {
        vx: eased * maxPanX,
        vy: 0,
        vw: slideW,
        vh: slideH,
        timeT: ((f / n) * fxCycles) % 1,
      };
    };

    if (isGif) {
      const blob = await encodeDeterministicGif(
        project,
        targetW,
        targetH,
        totalFrames,
        fps,
        getViewport,
        (f) => options.onProgress?.(Math.round(((f + 1) / totalFrames) * 95), `Encoding Pan Reel GIF (${f + 1}/${totalFrames})…`)
      );
      const saved = await saveBlobToDevice(blob, `${slug}_pan_reel.gif`, 'image/gif', albumName);
      options.onProgress?.(100, 'Saved Carousel Pan Reel GIF');
      return [saved];
    }

    const saved = await encodeDeterministicVideo(
      project,
      targetW,
      targetH,
      totalFrames,
      fps,
      `${slug}_pan_reel.mp4`,
      albumName,
      getViewport,
      (f) => options.onProgress?.(Math.round(((f + 1) / totalFrames) * 95), `Encoding Pan Reel MP4 (${f + 1}/${totalFrames})…`)
    );
    options.onProgress?.(100, 'Saved Carousel Pan Reel MP4');
    return [saved];
  }

  // Per-slide seamless loop exports
  const totalFrames = Math.round(options.durationSec * fps);
  const savedPaths: string[] = [];

  for (let sIdx = 0; sIdx < project.slideCount; sIdx++) {
    const slideNum = String(sIdx + 1).padStart(2, '0');
    const baseName =
      project.slideCount > 1 ? `${slug}_slide_${slideNum}_loop` : `${slug}_loop`;

    const getViewport = (f: number, n: number) => ({
      vx: sIdx * slideW,
      vy: 0,
      vw: slideW,
      vh: slideH,
      timeT: f / n, // exact [0, 1) periodic seamless loop!
    });

    const report = (f: number) => {
      const overall = ((sIdx + (f + 1) / totalFrames) / project.slideCount) * 96;
      options.onProgress?.(
        Math.round(overall),
        `Slide ${sIdx + 1}/${project.slideCount} · Frame ${f + 1}/${totalFrames}`
      );
    };

    if (isGif) {
      const blob = await encodeDeterministicGif(
        project,
        targetW,
        targetH,
        totalFrames,
        fps,
        getViewport,
        report
      );
      const saved = await saveBlobToDevice(blob, `${baseName}.gif`, 'image/gif', albumName);
      savedPaths.push(saved);
    } else {
      const saved = await encodeDeterministicVideo(
        project,
        targetW,
        targetH,
        totalFrames,
        fps,
        `${baseName}.mp4`,
        albumName,
        getViewport,
        report
      );
      savedPaths.push(saved);
    }
  }

  options.onProgress?.(100, `Exported ${savedPaths.length} animated loop${savedPaths.length > 1 ? 's' : ''}`);
  return savedPaths;
}
