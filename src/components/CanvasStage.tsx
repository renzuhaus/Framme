import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crosshair,
  Crop,
  Eraser,
  Eye,
  Maximize2,
  Paintbrush,
  Pause,
  Play,
  Plus,
  Scissors,
  Sparkles,
  Stamp,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import type { CanvasLayer, FxLayer, PhotoLayer, SnapGuide } from '../types/studio';
import {
  clamp,
  computeFrameMetrics,
  getCanvasDimensions,
  projectHasAnimatedContent,
} from '../engine/math';
import { getLayerHitBox, renderProjectToCanvas } from '../engine/renderer';
import { getCachedImage, onImageCacheUpdate } from '../engine/imageCache';

interface ViewTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

const SNAP_THRESHOLD = 18;
const CLEANUP_BUF_SIZE = 512;

export const CanvasStage: React.FC = () => {
  const {
    project,
    selectedLayerId,
    selectedFxTarget,
    selectedFxId,
    interactionMode,
    maskBrushSize,
    maskBrushSoftness,
    cloneSourcePoint,
    isPlayingAnimation,
    isComparingOriginal,
    activeSlideIndex,
    mobileSheetState,
    selectLayer,
    updateLayer,
    updateInnerCrop,
    updateFx,
    addFxManualPoint,
    setPhotoCleanupOverlay,
    setPhotoCutoutMask,
    setCloneSourcePoint,
    setInteractionMode,
    setMobileSheetState,
    setPlayingAnimation,
    setComparingOriginal,
    setActiveSlideIndex,
    setSlideCount,
    pushSnapshot,
  } = useStudioStore();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageTransformRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskBufferRef = useRef<HTMLCanvasElement | null>(null);
  const cleanupBufRef = useRef<HTMLCanvasElement | null>(null);
  const photoSourceRef = useRef<HTMLCanvasElement | null>(null);
  const skinBlurRef = useRef<HTMLCanvasElement | null>(null);

  const lastTapRef = useRef<{ time: number; layerId: string | null }>({ time: 0, layerId: null });
  const isGesturingRef = useRef(false);

  const [stageSize, setStageSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<ViewTransform>({ scale: 0.35, offsetX: 40, offsetY: 20 });
  const viewRef = useRef<ViewTransform>(view);
  const [viewAllSlides, setViewAllSlides] = useState(false);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [cacheTick, setCacheTick] = useState(0);

  const dims = useMemo(() => {
    if (!project) return { slideW: 1080, slideH: 1350, totalW: 1080, totalH: 1350 };
    return getCanvasDimensions(project.aspectRatio, project.slideCount);
  }, [project?.aspectRatio, project?.slideCount]);

  // Apply GPU transform directly to DOM (zero React re-renders during pinch/pan!)
  const applyDomTransform = useCallback((v: ViewTransform) => {
    viewRef.current = v;
    if (stageTransformRef.current) {
      stageTransformRef.current.style.transform = `translate3d(${v.offsetX.toFixed(1)}px, ${v.offsetY.toFixed(1)}px, 0) scale(${v.scale.toFixed(4)})`;
    }
  }, []);

  const commitView = useCallback(
    (v: ViewTransform) => {
      applyDomTransform(v);
      setView(v);
    },
    [applyDomTransform]
  );

  useEffect(() => onImageCacheUpdate(() => setCacheTick((n) => n + 1)), []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitToSlide = useCallback(
    (slideIdx: number | 'all') => {
      const padX = 20;
      const padY = 56;
      const availW = Math.max(120, stageSize.w - padX * 2);
      const availH = Math.max(120, stageSize.h - padY * 2);

      if (slideIdx === 'all' || !project || project.slideCount === 1) {
        setViewAllSlides(true);
        const scale = Math.min(availW / dims.totalW, availH / dims.totalH);
        commitView({
          scale,
          offsetX: (stageSize.w - dims.totalW * scale) / 2,
          offsetY: (stageSize.h - dims.totalH * scale) / 2,
        });
      } else {
        setViewAllSlides(false);
        const scale = Math.min(availW / dims.slideW, availH / dims.slideH);
        const slideStartX = slideIdx * dims.slideW;
        commitView({
          scale,
          offsetX: (stageSize.w - dims.slideW * scale) / 2 - slideStartX * scale,
          offsetY: (stageSize.h - dims.slideH * scale) / 2,
        });
      }
    },
    [stageSize.w, stageSize.h, dims.totalW, dims.totalH, dims.slideW, dims.slideH, project?.slideCount, commitView]
  );

  useEffect(() => {
    if (!project) return;
    fitToSlide(project.slideCount > 1 ? activeSlideIndex : 'all');
  }, [project?.id, project?.aspectRatio, project?.slideCount, stageSize.w, stageSize.h]);

  const selectedLayer = useMemo(
    () => project?.layers.find((l) => l.id === selectedLayerId) ?? null,
    [project?.layers, selectedLayerId]
  );

  const activeFx: FxLayer | null = useMemo(() => {
    if (!project || !selectedFxId) return null;
    if (selectedFxTarget === 'global') {
      return project.globalFx.find((f) => f.id === selectedFxId) ?? null;
    }
    if (selectedLayer?.type === 'photo') {
      return selectedLayer.fx.find((f) => f.id === selectedFxId) ?? null;
    }
    return null;
  }, [project, selectedFxTarget, selectedFxId, selectedLayer]);

  const hasAnimation = useMemo(
    () => (project ? projectHasAnimatedContent(project) : false),
    [project]
  );

  // STABLE preview backing buffer — NEVER reallocates during zoom or pan!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maxEdge = project && project.slideCount > 2 ? 1920 : 1280;
    const cap = Math.min(1, maxEdge / Math.max(dims.totalW, dims.totalH));
    const bufW = Math.max(2, Math.round(dims.totalW * cap));
    const bufH = Math.max(2, Math.round(dims.totalH * cap));
    if (canvas.width !== bufW || canvas.height !== bufH) {
      canvas.width = bufW;
      canvas.height = bufH;
    }
  }, [dims.totalW, dims.totalH, project?.slideCount]);

  // Smart paced rendering loop: pauses cleanly when static or during active GPU pinch-zoom!
  const animTimeRef = useRef(0);
  useEffect(() => {
    if (!project || !canvasRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();
    let lastDrawTs = 0;
    const shouldLoop = isPlayingAnimation && hasAnimation && !isComparingOriginal;
    const frameIntervalMs = 33; // smooth 30fps preview saves mobile GPU for 120Hz gestures!

    const drawFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas || !project) return;

      if (shouldLoop) {
        const dt = (now - lastTs) / 1000;
        lastTs = now;
        const dur = Math.max(1, project.animationDurationSec || 4);
        animTimeRef.current = (animTimeRef.current + dt / dur) % 1;
      }

      // Skip heavy canvas redraws while actively pinch-zooming so GPU transform stays 120Hz!
      if (!isGesturingRef.current && (!shouldLoop || now - lastDrawTs >= frameIntervalMs || lastDrawTs === 0)) {
        lastDrawTs = now;
        renderProjectToCanvas(canvas, project, {
          timeT: animTimeRef.current,
          skipFx: isComparingOriginal,
          showSlideSeams: true,
          isPreview: true,
        });
      }

      if (shouldLoop) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [project, isPlayingAnimation, hasAnimation, isComparingOriginal, cacheTick]);

  const screenToCanvas = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const v = viewRef.current;
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - v.offsetX) / v.scale,
      y: (clientY - rect.top - v.offsetY) / v.scale,
    };
  }, []);

  const canvasToPhotoNormalized = useCallback(
    (cx: number, cy: number, photo: PhotoLayer): { nx: number; ny: number } => {
      const dx = cx - photo.x;
      const dy = cy - photo.y;
      const rad = (-photo.rotation * Math.PI) / 180;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      const m = computeFrameMetrics(photo.width, photo.height, photo.frame);
      return {
        nx: clamp((lx - m.photoX) / m.photoW, 0, 1),
        ny: clamp((ly - m.photoY) / m.photoH, 0, 1),
      };
    },
    []
  );

  const canvasToFxNormalized = useCallback(
    (cx: number, cy: number): { nx: number; ny: number } | null => {
      if (selectedFxTarget === 'global') {
        return {
          nx: clamp(cx / dims.totalW, 0, 1),
          ny: clamp(cy / dims.totalH, 0, 1),
        };
      }
      if (!selectedLayer || selectedLayer.type !== 'photo') return null;
      return canvasToPhotoNormalized(cx, cy, selectedLayer);
    },
    [selectedFxTarget, selectedLayer, dims.totalW, dims.totalH, canvasToPhotoNormalized]
  );

  const hitTestLayer = useCallback(
    (cx: number, cy: number): CanvasLayer | null => {
      if (!project) return null;
      const sorted = [...project.layers]
        .filter((l) => l.visible)
        .sort((a, b) => b.zIndex - a.zIndex);

      for (const layer of sorted) {
        const dx = cx - layer.x;
        const dy = cy - layer.y;
        const rad = (-layer.rotation * Math.PI) / 180;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
        const box = getLayerHitBox(layer);
        if (Math.abs(lx) <= box.w / 2 && Math.abs(ly) <= box.h / 2) {
          return layer;
        }
      }
      return null;
    },
    [project]
  );

  const computeSnappedPosition = useCallback(
    (layer: CanvasLayer, rawX: number, rawY: number) => {
      if (!project) return { x: rawX, y: rawY, guides: [] as SnapGuide[] };
      const vTargets: Array<{ pos: number; kind: SnapGuide['kind'] }> = [];
      const hTargets: Array<{ pos: number; kind: SnapGuide['kind'] }> = [
        { pos: dims.totalH / 2, kind: 'center' },
      ];

      for (let i = 0; i <= project.slideCount; i++) {
        if (i > 0 && i < project.slideCount) vTargets.push({ pos: i * dims.slideW, kind: 'seam' });
        if (i < project.slideCount) vTargets.push({ pos: i * dims.slideW + dims.slideW / 2, kind: 'center' });
      }
      for (const other of project.layers) {
        if (other.id === layer.id || !other.visible) continue;
        vTargets.push({ pos: other.x, kind: 'sibling' });
        hTargets.push({ pos: other.y, kind: 'sibling' });
      }

      let x = rawX;
      let y = rawY;
      const guides: SnapGuide[] = [];

      let bestV: { pos: number; kind: SnapGuide['kind']; dist: number } | null = null;
      for (const t of vTargets) {
        const d = Math.abs(rawX - t.pos);
        if (d < SNAP_THRESHOLD && (!bestV || d < bestV.dist)) bestV = { ...t, dist: d };
      }
      if (bestV) {
        x = bestV.pos;
        guides.push({ orientation: 'v', position: bestV.pos, kind: bestV.kind });
      }

      let bestH: { pos: number; kind: SnapGuide['kind']; dist: number } | null = null;
      for (const t of hTargets) {
        const d = Math.abs(rawY - t.pos);
        if (d < SNAP_THRESHOLD && (!bestH || d < bestH.dist)) bestH = { ...t, dist: d };
      }
      if (bestH) {
        y = bestH.pos;
        guides.push({ orientation: 'h', position: bestH.pos, kind: bestH.kind });
      }
      return { x, y, guides };
    },
    [project, dims.slideW, dims.totalH]
  );

  // Soft Alpha Mask Buffer (shared by FX Mask Brush & Subject Cutout Refine Brush!)
  const initAlphaMaskBuffer = useCallback((existingUrl?: string): HTMLCanvasElement => {
    const buf = maskBufferRef.current ?? document.createElement('canvas');
    maskBufferRef.current = buf;
    const size = 384;
    buf.width = size;
    buf.height = size;
    const mctx = buf.getContext('2d')!;
    mctx.clearRect(0, 0, size, size);
    if (existingUrl) {
      const existing = getCachedImage(existingUrl);
      if (existing) {
        mctx.drawImage(existing, 0, 0, size, size);
        return buf;
      }
    }
    mctx.fillStyle = '#FFFFFF';
    mctx.fillRect(0, 0, size, size);
    return buf;
  }, []);

  const dabAlphaMask = useCallback(
    (buf: HTMLCanvasElement, nx: number, ny: number, erase: boolean) => {
      const mctx = buf.getContext('2d');
      if (!mctx) return;
      const r = Math.max(6, (maskBrushSize / 384) * buf.width * 0.72);
      const px = nx * buf.width;
      const py = ny * buf.height;
      mctx.save();
      mctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
      const innerR = r * (1 - clamp(maskBrushSoftness, 0.05, 0.95));
      const grad = mctx.createRadialGradient(px, py, innerR, px, py, r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      mctx.fillStyle = grad;
      mctx.beginPath();
      mctx.arc(px, py, r, 0, Math.PI * 2);
      mctx.fill();
      mctx.restore();
    },
    [maskBrushSize, maskBrushSoftness]
  );

  // Interactive Cleanup Brush Buffers (Healing Patch, Clone Stamp, Skin Smooth!)
  const prepareCleanupBuffers = useCallback((photo: PhotoLayer) => {
    const sz = CLEANUP_BUF_SIZE;
    const srcBuf = photoSourceRef.current ?? document.createElement('canvas');
    photoSourceRef.current = srcBuf;
    srcBuf.width = sz;
    srcBuf.height = sz;
    const sctx = srcBuf.getContext('2d')!;
    sctx.clearRect(0, 0, sz, sz);
    const img = getCachedImage(photo.src);
    if (img) {
      const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const boxAspect = photo.width / Math.max(1, photo.height);
      let dw = sz;
      let dh = sz;
      if (imgAspect > boxAspect) {
        dh = sz;
        dw = dh * imgAspect;
      } else {
        dw = sz;
        dh = dw / imgAspect;
      }
      sctx.save();
      sctx.translate(
        sz / 2 + photo.innerCrop.offsetX * sz * 0.5,
        sz / 2 + photo.innerCrop.offsetY * sz * 0.5
      );
      sctx.rotate((photo.innerCrop.rotation * Math.PI) / 180);
      sctx.scale(photo.innerCrop.scale, photo.innerCrop.scale);
      sctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      sctx.restore();
    }

    const cleanBuf = cleanupBufRef.current ?? document.createElement('canvas');
    cleanupBufRef.current = cleanBuf;
    cleanBuf.width = sz;
    cleanBuf.height = sz;
    const cctx = cleanBuf.getContext('2d')!;
    cctx.clearRect(0, 0, sz, sz);
    if (photo.cleanupOverlayUrl) {
      const prev = getCachedImage(photo.cleanupOverlayUrl);
      if (prev) {
        cctx.drawImage(prev, 0, 0, sz, sz);
        sctx.drawImage(prev, 0, 0, sz, sz);
      }
    }

    const blurBuf = skinBlurRef.current ?? document.createElement('canvas');
    skinBlurRef.current = blurBuf;
    blurBuf.width = sz;
    blurBuf.height = sz;
    const bctx = blurBuf.getContext('2d')!;
    bctx.clearRect(0, 0, sz, sz);
    bctx.filter = 'blur(8px)';
    bctx.drawImage(srcBuf, 0, 0, sz, sz);
    bctx.filter = 'none';

    return { srcBuf, cleanBuf, blurBuf };
  }, []);

  const dabCleanupStroke = useCallback(
    (
      mode: 'cleanup-heal' | 'cleanup-clone-paint' | 'cleanup-skin',
      cleanBuf: HTMLCanvasElement,
      srcBuf: HTMLCanvasElement,
      blurBuf: HTMLCanvasElement,
      nx: number,
      ny: number,
      cloneOffset: { dx: number; dy: number } | null
    ) => {
      const cctx = cleanBuf.getContext('2d');
      if (!cctx) return;
      const sz = cleanBuf.width;
      const r = Math.max(8, (maskBrushSize / 384) * sz * 0.65);
      const px = nx * sz;
      const py = ny * sz;

      cctx.save();
      cctx.beginPath();
      cctx.arc(px, py, r, 0, Math.PI * 2);
      cctx.clip();

      if (mode === 'cleanup-skin') {
        // Frequency-style soft skin & glare smoothing
        cctx.globalAlpha = 0.42;
        cctx.drawImage(blurBuf, 0, 0, sz, sz);
      } else if (mode === 'cleanup-clone-paint' && cloneOffset) {
        // Exact source-offset Clone Stamp!
        const ox = cloneOffset.dx * sz;
        const oy = cloneOffset.dy * sz;
        cctx.globalAlpha = 0.92;
        cctx.drawImage(srcBuf, -ox, -oy, sz, sz);
      } else {
        // Healing / Patch Removal: blends 4 surrounding perimeter texture samples cleanly into the spot!
        const sampleDist = r * 1.35;
        const offsets = [
          [sampleDist, 0],
          [-sampleDist, 0],
          [0, sampleDist],
          [0, -sampleDist],
        ];
        cctx.globalAlpha = 0.36;
        for (const [ox, oy] of offsets) {
          cctx.drawImage(srcBuf, ox, oy, sz, sz);
        }
        cctx.globalAlpha = 0.28;
        cctx.drawImage(blurBuf, 0, 0, sz, sz);
      }
      cctx.restore();
    },
    [maskBrushSize]
  );

  const gestureRef = useRef<{
    kind:
      | 'none'
      | 'pan-stage'
      | 'pinch-viewport'
      | 'drag-layer'
      | 'scale-layer'
      | 'rotate-layer'
      | 'inner-crop'
      | 'fx-origin'
      | 'fx-mask'
      | 'cutout-mask'
      | 'cleanup-brush';
    startScreenX: number;
    startScreenY: number;
    startCanvasX: number;
    startCanvasY: number;
    origView: ViewTransform;
    layerSnapshot?: CanvasLayer;
    startDist?: number;
    startMidX?: number;
    startMidY?: number;
    maskBuf?: HTMLCanvasElement;
    cleanupBufs?: { srcBuf: HTMLCanvasElement; cleanBuf: HTMLCanvasElement; blurBuf: HTMLCanvasElement };
    cloneOffset?: { dx: number; dy: number } | null;
    flushCounter?: number;
  }>({
    kind: 'none',
    startScreenX: 0,
    startScreenY: 0,
    startCanvasX: 0,
    startCanvasY: 0,
    origView: view,
  });

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!project) return;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 2-FINGER PINCH ALWAYS ZOOMS & PANS THE VIEWPORT AT 60-120FPS (Procreate/SCRL UX!)
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const rect = containerRef.current?.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);
      const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      isGesturingRef.current = true;
      gestureRef.current = {
        kind: 'pinch-viewport',
        startScreenX: midX,
        startScreenY: midY,
        startCanvasX: 0,
        startCanvasY: 0,
        origView: { ...viewRef.current },
        startDist: dist,
        startMidX: midX,
        startMidY: midY,
      };
      return;
    }

    const pt = screenToCanvas(e.clientX, e.clientY);

    // Interactive Cleanup & Cutout Brushes on Selected Photo
    if (selectedLayer?.type === 'photo') {
      if (interactionMode === 'cleanup-clone-pick') {
        const norm = canvasToPhotoNormalized(pt.x, pt.y, selectedLayer);
        setCloneSourcePoint(norm);
        setInteractionMode('cleanup-clone-paint');
        return;
      }

      if (
        interactionMode === 'cleanup-heal' ||
        interactionMode === 'cleanup-clone-paint' ||
        interactionMode === 'cleanup-skin'
      ) {
        const norm = canvasToPhotoNormalized(pt.x, pt.y, selectedLayer);
        pushSnapshot();
        const bufs = prepareCleanupBuffers(selectedLayer);
        const cloneOffset =
          interactionMode === 'cleanup-clone-paint' && cloneSourcePoint
            ? { dx: cloneSourcePoint.nx - norm.nx, dy: cloneSourcePoint.ny - norm.ny }
            : null;
        dabCleanupStroke(interactionMode, bufs.cleanBuf, bufs.srcBuf, bufs.blurBuf, norm.nx, norm.ny, cloneOffset);
        setPhotoCleanupOverlay(selectedLayer.id, bufs.cleanBuf.toDataURL('image/png'), false);
        gestureRef.current = {
          kind: 'cleanup-brush',
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          startCanvasX: pt.x,
          startCanvasY: pt.y,
          origView: { ...viewRef.current },
          layerSnapshot: selectedLayer,
          cleanupBufs: bufs,
          cloneOffset,
          flushCounter: 0,
        };
        return;
      }

      if (interactionMode === 'cutout-erase' || interactionMode === 'cutout-restore') {
        const norm = canvasToPhotoNormalized(pt.x, pt.y, selectedLayer);
        pushSnapshot();
        const buf = initAlphaMaskBuffer(selectedLayer.cutoutMaskUrl);
        dabAlphaMask(buf, norm.nx, norm.ny, interactionMode === 'cutout-erase');
        setPhotoCutoutMask(selectedLayer.id, buf.toDataURL('image/png'), false);
        gestureRef.current = {
          kind: 'cutout-mask',
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          startCanvasX: pt.x,
          startCanvasY: pt.y,
          origView: { ...viewRef.current },
          layerSnapshot: selectedLayer,
          maskBuf: buf,
          flushCounter: 0,
        };
        return;
      }
    }

    // Special Interactive FX modes
    if (activeFx) {
      if (interactionMode === 'fx-origin') {
        const norm = canvasToFxNormalized(pt.x, pt.y);
        if (norm) {
          pushSnapshot();
          updateFx(selectedFxTarget, activeFx.id, { originX: norm.nx, originY: norm.ny }, false);
          gestureRef.current = {
            kind: 'fx-origin',
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            startCanvasX: pt.x,
            startCanvasY: pt.y,
            origView: { ...viewRef.current },
          };
        }
        return;
      }

      if (interactionMode === 'fx-tap-point') {
        const norm = canvasToFxNormalized(pt.x, pt.y);
        if (norm) addFxManualPoint(selectedFxTarget, activeFx.id, norm.nx, norm.ny);
        return;
      }

      if (interactionMode === 'fx-mask-erase' || interactionMode === 'fx-mask-paint') {
        const norm = canvasToFxNormalized(pt.x, pt.y);
        if (norm) {
          pushSnapshot();
          const buf = initAlphaMaskBuffer(activeFx.maskDataUrl);
          dabAlphaMask(buf, norm.nx, norm.ny, interactionMode === 'fx-mask-erase');
          updateFx(selectedFxTarget, activeFx.id, { maskDataUrl: buf.toDataURL('image/png') }, false);
          gestureRef.current = {
            kind: 'fx-mask',
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            startCanvasX: pt.x,
            startCanvasY: pt.y,
            origView: { ...viewRef.current },
            maskBuf: buf,
            flushCounter: 0,
          };
        }
        return;
      }
    }

    if (interactionMode === 'inner-crop' && selectedLayer?.type === 'photo') {
      pushSnapshot();
      gestureRef.current = {
        kind: 'inner-crop',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        origView: { ...viewRef.current },
        layerSnapshot: JSON.parse(JSON.stringify(selectedLayer)),
      };
      return;
    }

    // Normal Select / Drag Layer / Pan Stage
    const hit = hitTestLayer(pt.x, pt.y);
    const now = Date.now();
    if (hit) {
      if (hit.type === 'photo' && lastTapRef.current.layerId === hit.id && now - lastTapRef.current.time < 300) {
        selectLayer(hit.id);
        setInteractionMode('inner-crop');
        lastTapRef.current = { time: 0, layerId: null };
        return;
      }
      lastTapRef.current = { time: now, layerId: hit.id };
      selectLayer(hit.id);

      if (!hit.locked) {
        pushSnapshot();
        gestureRef.current = {
          kind: 'drag-layer',
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          startCanvasX: pt.x,
          startCanvasY: pt.y,
          origView: { ...viewRef.current },
          layerSnapshot: JSON.parse(JSON.stringify(hit)),
        };
      }
    } else {
      // Double-tap empty background resets zoom cleanly; single tap collapses mobile sheet!
      if (lastTapRef.current.layerId === '__bg__' && now - lastTapRef.current.time < 300) {
        fitToSlide(project.slideCount > 1 ? activeSlideIndex : 'all');
        lastTapRef.current = { time: 0, layerId: null };
        return;
      }
      lastTapRef.current = { time: now, layerId: '__bg__' };
      selectLayer(null);
      if (mobileSheetState !== 'collapsed' && window.innerWidth < 960) {
        setMobileSheetState('collapsed');
      }
      isGesturingRef.current = true;
      gestureRef.current = {
        kind: 'pan-stage',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        origView: { ...viewRef.current },
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!project) return;
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    const g = gestureRef.current;
    if (g.kind === 'none') return;

    // 60-120FPS GPU PINCH-ZOOM + PAN (Zero React setState calls!)
    if (g.kind === 'pinch-viewport' && activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const rect = containerRef.current?.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - (rect?.left ?? 0);
      const midY = (pts[0].y + pts[1].y) / 2 - (rect?.top ?? 0);
      const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const ratio = dist / (g.startDist || 100);
      const nextScale = clamp(g.origView.scale * ratio, 0.08, 3.2);
      const actualRatio = nextScale / g.origView.scale;

      const sMidX = g.startMidX ?? midX;
      const sMidY = g.startMidY ?? midY;
      const nextOffsetX = midX - (sMidX - g.origView.offsetX) * actualRatio;
      const nextOffsetY = midY - (sMidY - g.origView.offsetY) * actualRatio;

      applyDomTransform({ scale: nextScale, offsetX: nextOffsetX, offsetY: nextOffsetY });
      return;
    }

    // 60-120FPS GPU STAGE PAN (Zero React setState calls!)
    if (g.kind === 'pan-stage') {
      const dx = e.clientX - g.startScreenX;
      const dy = e.clientY - g.startScreenY;
      applyDomTransform({
        ...g.origView,
        offsetX: g.origView.offsetX + dx,
        offsetY: g.origView.offsetY + dy,
      });
      return;
    }

    const pt = screenToCanvas(e.clientX, e.clientY);

    if (g.kind === 'drag-layer' && g.layerSnapshot) {
      const rawX = g.layerSnapshot.x + (pt.x - g.startCanvasX);
      const rawY = g.layerSnapshot.y + (pt.y - g.startCanvasY);
      const snapped = computeSnappedPosition(g.layerSnapshot, rawX, rawY);
      setSnapGuides(snapped.guides);
      updateLayer(g.layerSnapshot.id, { x: snapped.x, y: snapped.y }, false);
      return;
    }

    if (g.kind === 'scale-layer' && g.layerSnapshot) {
      const snap = g.layerSnapshot;
      const dStart = Math.max(20, Math.hypot(g.startCanvasX - snap.x, g.startCanvasY - snap.y));
      const dNow = Math.max(20, Math.hypot(pt.x - snap.x, pt.y - snap.y));
      const ratio = clamp(dNow / dStart, 0.2, 3.5);
      updateLayer(
        snap.id,
        {
          width: Math.max(64, Math.round(snap.width * ratio)),
          height: Math.max(48, Math.round(snap.height * ratio)),
        },
        false
      );
      return;
    }

    if (g.kind === 'rotate-layer' && g.layerSnapshot) {
      const snap = g.layerSnapshot;
      const a0 = Math.atan2(g.startCanvasY - snap.y, g.startCanvasX - snap.x);
      const a1 = Math.atan2(pt.y - snap.y, pt.x - snap.x);
      let deg = snap.rotation + ((a1 - a0) * 180) / Math.PI;
      const nearest = Math.round(deg / 90) * 90;
      if (Math.abs(deg - nearest) < 3.5) deg = nearest;
      updateLayer(snap.id, { rotation: Math.round(deg * 10) / 10 }, false);
      return;
    }

    if (g.kind === 'inner-crop' && g.layerSnapshot?.type === 'photo') {
      const snap = g.layerSnapshot as PhotoLayer;
      const dx = (pt.x - g.startCanvasX) / (snap.width * 0.5);
      const dy = (pt.y - g.startCanvasY) / (snap.height * 0.5);
      updateInnerCrop(
        snap.id,
        {
          offsetX: clamp(snap.innerCrop.offsetX + dx, -1, 1),
          offsetY: clamp(snap.innerCrop.offsetY + dy, -1, 1),
        },
        false
      );
      return;
    }

    if (g.kind === 'fx-origin' && activeFx) {
      const norm = canvasToFxNormalized(pt.x, pt.y);
      if (norm) updateFx(selectedFxTarget, activeFx.id, { originX: norm.nx, originY: norm.ny }, false);
      return;
    }

    if (g.kind === 'fx-mask' && activeFx && g.maskBuf) {
      const norm = canvasToFxNormalized(pt.x, pt.y);
      if (norm && (interactionMode === 'fx-mask-erase' || interactionMode === 'fx-mask-paint')) {
        dabAlphaMask(g.maskBuf, norm.nx, norm.ny, interactionMode === 'fx-mask-erase');
        g.flushCounter = (g.flushCounter ?? 0) + 1;
        if (g.flushCounter % 3 === 0) {
          updateFx(selectedFxTarget, activeFx.id, { maskDataUrl: g.maskBuf.toDataURL('image/png') }, false);
        }
      }
      return;
    }

    if (g.kind === 'cutout-mask' && g.layerSnapshot?.type === 'photo' && g.maskBuf) {
      const norm = canvasToPhotoNormalized(pt.x, pt.y, g.layerSnapshot);
      dabAlphaMask(g.maskBuf, norm.nx, norm.ny, interactionMode === 'cutout-erase');
      g.flushCounter = (g.flushCounter ?? 0) + 1;
      if (g.flushCounter % 3 === 0) {
        setPhotoCutoutMask(g.layerSnapshot.id, g.maskBuf.toDataURL('image/png'), false);
      }
      return;
    }

    if (
      g.kind === 'cleanup-brush' &&
      g.layerSnapshot?.type === 'photo' &&
      g.cleanupBufs &&
      (interactionMode === 'cleanup-heal' ||
        interactionMode === 'cleanup-clone-paint' ||
        interactionMode === 'cleanup-skin')
    ) {
      const norm = canvasToPhotoNormalized(pt.x, pt.y, g.layerSnapshot);
      dabCleanupStroke(
        interactionMode,
        g.cleanupBufs.cleanBuf,
        g.cleanupBufs.srcBuf,
        g.cleanupBufs.blurBuf,
        norm.nx,
        norm.ny,
        g.cloneOffset ?? null
      );
      g.flushCounter = (g.flushCounter ?? 0) + 1;
      if (g.flushCounter % 3 === 0) {
        setPhotoCleanupOverlay(g.layerSnapshot.id, g.cleanupBufs.cleanBuf.toDataURL('image/png'), false);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    const g = gestureRef.current;

    if (g.kind === 'fx-mask' && activeFx && g.maskBuf) {
      updateFx(selectedFxTarget, activeFx.id, { maskDataUrl: g.maskBuf.toDataURL('image/png') }, false);
    }
    if (g.kind === 'cutout-mask' && g.layerSnapshot?.type === 'photo' && g.maskBuf) {
      setPhotoCutoutMask(g.layerSnapshot.id, g.maskBuf.toDataURL('image/png'), false);
    }
    if (g.kind === 'cleanup-brush' && g.layerSnapshot?.type === 'photo' && g.cleanupBufs) {
      setPhotoCleanupOverlay(g.layerSnapshot.id, g.cleanupBufs.cleanBuf.toDataURL('image/png'), false);
    }

    if (g.kind === 'pinch-viewport' || g.kind === 'pan-stage') {
      isGesturingRef.current = false;
      setView({ ...viewRef.current });
    }

    if (activePointersRef.current.size === 0) {
      gestureRef.current.kind = 'none';
      setSnapGuides([]);
    }
  };

  const startHandleDrag = (e: React.PointerEvent, kind: 'scale-layer' | 'rotate-layer') => {
    e.stopPropagation();
    if (!selectedLayer || selectedLayer.locked) return;
    containerRef.current?.setPointerCapture(e.pointerId);
    const pt = screenToCanvas(e.clientX, e.clientY);
    pushSnapshot();
    gestureRef.current = {
      kind,
      startScreenX: e.clientX,
      startScreenY: e.clientY,
      startCanvasX: pt.x,
      startCanvasY: pt.y,
      origView: { ...viewRef.current },
      layerSnapshot: JSON.parse(JSON.stringify(selectedLayer)),
    };
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    const cur = viewRef.current;
    if (e.ctrlKey || e.metaKey) {
      const mx = e.clientX - (rect?.left ?? 0);
      const my = e.clientY - (rect?.top ?? 0);
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextScale = clamp(cur.scale * factor, 0.08, 3.2);
      const ratio = nextScale / cur.scale;
      commitView({
        scale: nextScale,
        offsetX: mx - (mx - cur.offsetX) * ratio,
        offsetY: my - (my - cur.offsetY) * ratio,
      });
    } else {
      commitView({
        ...cur,
        offsetX: cur.offsetX - (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY * 0.7),
      });
    }
  };

  // Helper to compute logical coordinates inside GPU-transformed stage!
  const selectedBoxLogical = useMemo(() => {
    if (!selectedLayer || !selectedLayer.visible) return null;
    const hit = getLayerHitBox(selectedLayer);
    return {
      cx: selectedLayer.x,
      cy: selectedLayer.y,
      w: hit.w,
      h: hit.h,
      rot: selectedLayer.rotation,
    };
  }, [selectedLayer]);

  const fxOriginLogical = useMemo(() => {
    if (!activeFx || interactionMode !== 'fx-origin') return null;
    if (selectedFxTarget === 'global') {
      return { x: activeFx.originX * dims.totalW, y: activeFx.originY * dims.totalH };
    }
    if (!selectedLayer || selectedLayer.type !== 'photo') return null;
    const m = computeFrameMetrics(selectedLayer.width, selectedLayer.height, selectedLayer.frame);
    const lx = m.photoX + activeFx.originX * m.photoW;
    const ly = m.photoY + activeFx.originY * m.photoH;
    const rad = (selectedLayer.rotation * Math.PI) / 180;
    return {
      x: selectedLayer.x + lx * Math.cos(rad) - ly * Math.sin(rad),
      y: selectedLayer.y + lx * Math.sin(rad) + ly * Math.cos(rad),
    };
  }, [activeFx, interactionMode, selectedFxTarget, selectedLayer, dims.totalW, dims.totalH]);

  if (!project) return null;

  const isSpecialMode = interactionMode !== 'select';
  const invScale = 1 / Math.max(0.1, view.scale);

  return (
    <div
      ref={containerRef}
      className="canvas-viewport"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      style={{
        cursor:
          interactionMode.includes('mask') ||
          interactionMode.includes('cleanup') ||
          interactionMode.includes('cutout')
            ? 'crosshair'
            : interactionMode === 'fx-tap-point'
            ? 'cell'
            : interactionMode === 'inner-crop'
            ? 'grab'
            : 'default',
      }}
    >
      {/* Top Floating HUD */}
      <div className="stage-floating-hud" onPointerDown={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {hasAnimation && (
            <button
              className="hud-pill"
              onClick={() => setPlayingAnimation(!isPlayingAnimation)}
              title={isPlayingAnimation ? 'Pause live VFX' : 'Play live VFX'}
            >
              {isPlayingAnimation ? <Pause size={13} /> : <Play size={13} />}
              <span>{isPlayingAnimation ? 'LIVE' : 'PAUSED'}</span>
            </button>
          )}

          <button
            className="hud-pill"
            onPointerDown={() => setComparingOriginal(true)}
            onPointerUp={() => setComparingOriginal(false)}
            onPointerLeave={() => setComparingOriginal(false)}
            style={
              isComparingOriginal
                ? { background: 'var(--accent-shutter)', color: '#fff', borderColor: 'var(--accent-shutter)' }
                : undefined
            }
          >
            <Eye size={13} />
            <span>{isComparingOriginal ? 'RAW' : 'COMPARE'}</span>
          </button>
        </div>

        {isSpecialMode ? (
          <div
            className="hud-pill"
            style={{
              background: 'var(--accent-shutter)',
              color: '#FFFDF9',
              borderColor: 'var(--accent-shutter-deep)',
            }}
          >
            {interactionMode === 'inner-crop' && <Crop size={13} />}
            {interactionMode === 'fx-origin' && <Crosshair size={13} />}
            {interactionMode === 'fx-tap-point' && <Sparkles size={13} />}
            {(interactionMode === 'fx-mask-erase' || interactionMode === 'cutout-erase') && <Eraser size={13} />}
            {(interactionMode === 'fx-mask-paint' || interactionMode === 'cutout-restore') && <Paintbrush size={13} />}
            {interactionMode === 'cleanup-heal' && <Wand2 size={13} />}
            {(interactionMode === 'cleanup-clone-pick' || interactionMode === 'cleanup-clone-paint') && <Stamp size={13} />}
            {interactionMode === 'cleanup-skin' && <Scissors size={13} />}
            <span>
              {interactionMode === 'inner-crop'
                ? 'Drag Photo Inside Frame'
                : interactionMode === 'fx-origin'
                ? 'Drag to Aim Light / Blast'
                : interactionMode === 'fx-tap-point'
                ? 'Tap to Stamp Sparkles'
                : interactionMode === 'fx-mask-erase'
                ? 'Erase VFX Mask'
                : interactionMode === 'fx-mask-paint'
                ? 'Restore VFX Mask'
                : interactionMode === 'cleanup-heal'
                ? 'Brush Distraction / Logo'
                : interactionMode === 'cleanup-clone-pick'
                ? 'Tap Clone Source Point'
                : interactionMode === 'cleanup-clone-paint'
                ? 'Brush to Clone Stamp'
                : interactionMode === 'cleanup-skin'
                ? 'Brush Skin / Glare Smooth'
                : interactionMode === 'cutout-erase'
                ? 'Brush Erase Background'
                : 'Brush Restore Subject'}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setInteractionMode('select');
              }}
              style={{
                marginLeft: 5,
                background: 'rgba(255,255,255,0.25)',
                border: 'none',
                borderRadius: 999,
                padding: '2px 8px',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
              }}
            >
              <Check size={12} /> Done
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              className="hud-pill"
              onClick={() => {
                const cur = viewRef.current;
                const nextScale = clamp(cur.scale * 0.82, 0.08, 3.2);
                const ratio = nextScale / cur.scale;
                const cx = stageSize.w / 2;
                const cy = stageSize.h / 2;
                commitView({
                  scale: nextScale,
                  offsetX: cx - (cx - cur.offsetX) * ratio,
                  offsetY: cy - (cy - cur.offsetY) * ratio,
                });
              }}
              aria-label="Zoom out"
            >
              <ZoomOut size={13} />
            </button>
            <button className="hud-pill" onClick={() => fitToSlide('all')} title="Reset zoom">
              <Maximize2 size={13} />
            </button>
            <button
              className="hud-pill"
              onClick={() => {
                const cur = viewRef.current;
                const nextScale = clamp(cur.scale * 1.22, 0.08, 3.2);
                const ratio = nextScale / cur.scale;
                const cx = stageSize.w / 2;
                const cy = stageSize.h / 2;
                commitView({
                  scale: nextScale,
                  offsetX: cx - (cx - cur.offsetX) * ratio,
                  offsetY: cy - (cy - cur.offsetY) * ratio,
                });
              }}
              aria-label="Zoom in"
            >
              <ZoomIn size={13} />
            </button>
          </div>
        )}
      </div>

      {/* GPU-COMPOSITED STAGE WRAPPER: 60-120Hz Pinch Zoom & Pan! */}
      <div
        ref={stageTransformRef}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: dims.totalW,
          height: dims.totalH,
          transformOrigin: '0 0',
          transform: `translate3d(${view.offsetX}px, ${view.offsetY}px, 0) scale(${view.scale})`,
          willChange: 'transform',
        }}
      >
        <div
          style={{
            width: dims.totalW,
            height: dims.totalH,
            boxShadow: 'var(--shadow-print)',
            borderRadius: Math.round(6 * invScale),
            overflow: 'hidden',
          }}
        >
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        </div>

        {/* Snap Guides inside GPU wrapper */}
        {snapGuides.map((g, idx) =>
          g.orientation === 'v' ? (
            <div
              key={`v_${idx}`}
              style={{
                position: 'absolute',
                left: g.position,
                top: 0,
                width: Math.max(2, 1.8 * invScale),
                height: dims.totalH,
                background: g.kind === 'seam' ? '#D95D39' : '#38BDF8',
                pointerEvents: 'none',
              }}
            />
          ) : (
            <div
              key={`h_${idx}`}
              style={{
                position: 'absolute',
                left: 0,
                top: g.position,
                width: dims.totalW,
                height: Math.max(2, 1.8 * invScale),
                background: '#38BDF8',
                pointerEvents: 'none',
              }}
            />
          )
        )}

        {/* Selected Layer Transform Box with Mobile-Friendly 44px Touch Hit Pads */}
        {selectedBoxLogical && interactionMode === 'select' && (
          <div
            style={{
              position: 'absolute',
              left: selectedBoxLogical.cx,
              top: selectedBoxLogical.cy,
              width: selectedBoxLogical.w,
              height: selectedBoxLogical.h,
              transform: `translate(-50%, -50%) rotate(${selectedBoxLogical.rot}deg)`,
              border: `${Math.max(2, 2.2 * invScale)}px solid var(--accent-shutter)`,
              pointerEvents: 'none',
            }}
          >
            {/* Generous Top Rotate Handle */}
            <div
              onPointerDown={(e) => startHandleDrag(e, 'rotate-layer')}
              style={{
                position: 'absolute',
                top: -42 * invScale,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 44 * invScale,
                height: 44 * invScale,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'auto',
                cursor: 'grab',
              }}
            >
              <div
                style={{
                  width: 24 * invScale,
                  height: 24 * invScale,
                  borderRadius: '50%',
                  background: 'var(--accent-shutter)',
                  border: `${2.5 * invScale}px solid #FFFDF9`,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.35)',
                }}
              />
            </div>

            {/* Generous Corner Scale Handles */}
            {[
              { top: -22 * invScale, left: -22 * invScale },
              { top: -22 * invScale, right: -22 * invScale },
              { bottom: -22 * invScale, left: -22 * invScale },
              { bottom: -22 * invScale, right: -22 * invScale },
            ].map((pos, idx) => (
              <div
                key={idx}
                onPointerDown={(e) => startHandleDrag(e, 'scale-layer')}
                style={{
                  position: 'absolute',
                  ...pos,
                  width: 44 * invScale,
                  height: 44 * invScale,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'auto',
                  cursor: 'nwse-resize',
                }}
              >
                <div
                  style={{
                    width: 19 * invScale,
                    height: 19 * invScale,
                    borderRadius: 5 * invScale,
                    background: '#FFFDF9',
                    border: `${2.5 * invScale}px solid var(--accent-shutter)`,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.28)',
                  }}
                />
              </div>
            ))}
          </div>
        )}

        {/* Draggable FX Origin Reticle */}
        {fxOriginLogical && (
          <div
            style={{
              position: 'absolute',
              left: fxOriginLogical.x,
              top: fxOriginLogical.y,
              transform: 'translate(-50%, -50%)',
              width: 38 * invScale,
              height: 38 * invScale,
              borderRadius: '50%',
              border: `${2.5 * invScale}px solid #FFE066`,
              background: 'rgba(217, 93, 57, 0.35)',
              boxShadow: '0 0 18px rgba(255, 224, 102, 0.85)',
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div style={{ width: 7 * invScale, height: 7 * invScale, borderRadius: '50%', background: '#FFFDF9' }} />
          </div>
        )}
      </div>

      {/* Bottom SCRL Multi-Slide Filmstrip Pill */}
      <div className="stage-bottom-pill" onPointerDown={(e) => e.stopPropagation()}>
        {project.slideCount > 1 && (
          <button
            className={`chip ${viewAllSlides ? 'active' : ''}`}
            style={{ padding: '4px 8px', fontSize: 11, fontFamily: 'var(--font-mono)' }}
            onClick={() => fitToSlide('all')}
          >
            ALL
          </button>
        )}
        {Array.from({ length: project.slideCount }).map((_, idx) => (
          <button
            key={idx}
            className={`chip ${!viewAllSlides && activeSlideIndex === idx ? 'active' : ''}`}
            style={{ padding: '4px 8px', fontSize: 11, fontFamily: 'var(--font-mono)' }}
            onClick={() => {
              setActiveSlideIndex(idx);
              fitToSlide(idx);
            }}
          >
            {String(idx + 1).padStart(2, '0')}
          </button>
        ))}
        {project.slideCount < 10 && (
          <button
            className="chip"
            style={{ padding: '4px 7px', fontSize: 11, display: 'inline-flex', alignItems: 'center' }}
            title="Add carousel slide"
            onClick={() => {
              const nextCount = project.slideCount + 1;
              setSlideCount(nextCount);
              setActiveSlideIndex(nextCount - 1);
            }}
          >
            <Plus size={12} />
          </button>
        )}
      </div>
    </div>
  );
};
