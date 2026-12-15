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
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import type { CanvasLayer, FxLayer, PhotoLayer, SnapGuide } from '../types/studio';
import { clamp, computeFrameMetrics, getCanvasDimensions } from '../engine/math';
import { getLayerHitBox, renderProjectToCanvas } from '../engine/renderer';
import { getCachedImage, onImageCacheUpdate } from '../engine/imageCache';

interface ViewTransform {
  scale: number;
  offsetX: number; // screen px offset of canvas (0, 0)
  offsetY: number;
}

const SNAP_THRESHOLD = 18;

export const CanvasStage: React.FC = () => {
  const {
    project,
    selectedLayerId,
    selectedFxTarget,
    selectedFxId,
    interactionMode,
    maskBrushSize,
    maskBrushSoftness,
    isPlayingAnimation,
    isComparingOriginal,
    activeSlideIndex,
    selectLayer,
    updateLayer,
    updateInnerCrop,
    updateFx,
    addFxManualPoint,
    setInteractionMode,
    setPlayingAnimation,
    setComparingOriginal,
    setActiveSlideIndex,
    setSlideCount,
    pushSnapshot,
  } = useStudioStore();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskBufferRef = useRef<HTMLCanvasElement | null>(null);
  const lastTapRef = useRef<{ time: number; layerId: string | null }>({ time: 0, layerId: null });

  const [stageSize, setStageSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<ViewTransform>({ scale: 0.35, offsetX: 40, offsetY: 20 });
  const [viewAllSlides, setViewAllSlides] = useState(false);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [cacheTick, setCacheTick] = useState(0);

  const dims = useMemo(() => {
    if (!project) return { slideW: 1080, slideH: 1350, totalW: 1080, totalH: 1350 };
    return getCanvasDimensions(project.aspectRatio, project.slideCount);
  }, [project?.aspectRatio, project?.slideCount]);

  // Re-render when async images or masks finish loading
  useEffect(() => onImageCacheUpdate(() => setCacheTick((n) => n + 1)), []);

  // Track viewport size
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
      const padX = 28;
      const padY = 58;
      const availW = Math.max(120, stageSize.w - padX * 2);
      const availH = Math.max(120, stageSize.h - padY * 2);

      if (slideIdx === 'all' || !project || project.slideCount === 1) {
        setViewAllSlides(true);
        const scale = Math.min(availW / dims.totalW, availH / dims.totalH);
        setView({
          scale,
          offsetX: (stageSize.w - dims.totalW * scale) / 2,
          offsetY: (stageSize.h - dims.totalH * scale) / 2,
        });
      } else {
        setViewAllSlides(false);
        const scale = Math.min(availW / dims.slideW, availH / dims.slideH);
        const slideStartX = slideIdx * dims.slideW;
        setView({
          scale,
          offsetX: (stageSize.w - dims.slideW * scale) / 2 - slideStartX * scale,
          offsetY: (stageSize.h - dims.slideH * scale) / 2,
        });
      }
    },
    [stageSize.w, stageSize.h, dims.totalW, dims.totalH, dims.slideW, dims.slideH, project?.slideCount]
  );

  // Auto-fit when opening project or resizing viewport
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

  // Continuous 60fps animation loop (or single redraw when paused)
  const animTimeRef = useRef(0);
  useEffect(() => {
    if (!project || !canvasRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas || !project) return;

      if (isPlayingAnimation) {
        const dt = (now - lastTs) / 1000;
        lastTs = now;
        const dur = Math.max(1, project.animationDurationSec || 4);
        animTimeRef.current = (animTimeRef.current + dt / dur) % 1;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(dims.totalW * view.scale * dpr));
      const targetH = Math.max(1, Math.round(dims.totalH * view.scale * dpr));
      // Keep canvas buffer capped safely so 10-slide carousels stay smooth
      const cap = Math.min(1, 2400 / Math.max(targetW, targetH));
      const bufW = Math.max(2, Math.round(targetW * cap));
      const bufH = Math.max(2, Math.round(targetH * cap));

      if (canvas.width !== bufW || canvas.height !== bufH) {
        canvas.width = bufW;
        canvas.height = bufH;
      }

      renderProjectToCanvas(canvas, project, {
        timeT: animTimeRef.current,
        skipFx: isComparingOriginal,
        showSlideSeams: true,
      });

      if (isPlayingAnimation) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [project, dims.totalW, dims.totalH, view.scale, isPlayingAnimation, isComparingOriginal, cacheTick]);

  // Coordinate conversions between screen pointer & logical canvas space
  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - view.offsetX) / view.scale,
        y: (clientY - rect.top - view.offsetY) / view.scale,
      };
    },
    [view.offsetX, view.offsetY, view.scale]
  );

  // Convert logical canvas point into normalized (0..1, 0..1) coordinates of the active FX target (global canvas OR selected photo interior!)
  const canvasToFxNormalized = useCallback(
    (cx: number, cy: number): { nx: number; ny: number } | null => {
      if (selectedFxTarget === 'global') {
        return {
          nx: clamp(cx / dims.totalW, 0, 1),
          ny: clamp(cy / dims.totalH, 0, 1),
        };
      }
      if (!selectedLayer || selectedLayer.type !== 'photo') return null;
      const dx = cx - selectedLayer.x;
      const dy = cy - selectedLayer.y;
      const rad = (-selectedLayer.rotation * Math.PI) / 180;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      const m = computeFrameMetrics(selectedLayer.width, selectedLayer.height, selectedLayer.frame);
      return {
        nx: clamp((lx - m.photoX) / m.photoW, 0, 1),
        ny: clamp((ly - m.photoY) / m.photoH, 0, 1),
      };
    },
    [selectedFxTarget, selectedLayer, dims.totalW, dims.totalH]
  );

  // Hit-testing layers in top-down zIndex order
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

  // Magnetic snapping for dragged layers against SCRL slide seams, centers, and sibling layers
  const computeSnappedPosition = useCallback(
    (layer: CanvasLayer, rawX: number, rawY: number) => {
      if (!project) return { x: rawX, y: rawY, guides: [] as SnapGuide[] };
      const vTargets: Array<{ pos: number; kind: SnapGuide['kind'] }> = [];
      const hTargets: Array<{ pos: number; kind: SnapGuide['kind'] }> = [
        { pos: dims.totalH / 2, kind: 'center' },
      ];

      for (let i = 0; i <= project.slideCount; i++) {
        if (i > 0 && i < project.slideCount) {
          vTargets.push({ pos: i * dims.slideW, kind: 'seam' });
        }
        if (i < project.slideCount) {
          vTargets.push({ pos: i * dims.slideW + dims.slideW / 2, kind: 'center' });
        }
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
        if (d < SNAP_THRESHOLD && (!bestV || d < bestV.dist)) {
          bestV = { ...t, dist: d };
        }
      }
      if (bestV) {
        x = bestV.pos;
        guides.push({ orientation: 'v', position: bestV.pos, kind: bestV.kind });
      }

      let bestH: { pos: number; kind: SnapGuide['kind']; dist: number } | null = null;
      for (const t of hTargets) {
        const d = Math.abs(rawY - t.pos);
        if (d < SNAP_THRESHOLD && (!bestH || d < bestH.dist)) {
          bestH = { ...t, dist: d };
        }
      }
      if (bestH) {
        y = bestH.pos;
        guides.push({ orientation: 'h', position: bestH.pos, kind: bestH.kind });
      }

      return { x, y, guides };
    },
    [project, dims.slideW, dims.totalH]
  );

  // Soft Brush / Eraser Mask drawing helper
  const initMaskBufferForFx = useCallback((fx: FxLayer): HTMLCanvasElement => {
    const buf = maskBufferRef.current ?? document.createElement('canvas');
    maskBufferRef.current = buf;
    const size = 384;
    buf.width = size;
    buf.height = size;
    const mctx = buf.getContext('2d')!;
    mctx.clearRect(0, 0, size, size);
    if (fx.maskDataUrl) {
      const existing = getCachedImage(fx.maskDataUrl);
      if (existing) {
        mctx.drawImage(existing, 0, 0, size, size);
        return buf;
      }
    }
    // Start completely opaque white (= effect visible everywhere until erased!)
    mctx.fillStyle = '#FFFFFF';
    mctx.fillRect(0, 0, size, size);
    return buf;
  }, []);

  const dabMaskBrush = useCallback(
    (buf: HTMLCanvasElement, nx: number, ny: number, mode: 'fx-mask-erase' | 'fx-mask-paint') => {
      const mctx = buf.getContext('2d');
      if (!mctx) return;
      const r = Math.max(6, (maskBrushSize / 384) * buf.width * 0.72);
      const px = nx * buf.width;
      const py = ny * buf.height;

      mctx.save();
      mctx.globalCompositeOperation = mode === 'fx-mask-erase' ? 'destination-out' : 'source-over';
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

  // Active pointer interaction ref (supports drag, pan, scale handle, rotate handle, 2-finger pinch/rotate, inner crop, FX origin, mask brush!)
  const gestureRef = useRef<{
    kind:
      | 'none'
      | 'pan-stage'
      | 'drag-layer'
      | 'scale-layer'
      | 'rotate-layer'
      | 'inner-crop'
      | 'fx-origin'
      | 'fx-mask'
      | 'pinch';
    startScreenX: number;
    startScreenY: number;
    startCanvasX: number;
    startCanvasY: number;
    origView: ViewTransform;
    layerSnapshot?: CanvasLayer;
    startDist?: number;
    startAngle?: number;
    maskBuf?: HTMLCanvasElement;
    maskFlushCounter?: number;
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

    // 2-finger pinch zoom / rotate gesture!
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ang = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      if (selectedLayer && !selectedLayer.locked) {
        pushSnapshot();
        gestureRef.current = {
          kind: 'pinch',
          startScreenX: (pts[0].x + pts[1].x) / 2,
          startScreenY: (pts[0].y + pts[1].y) / 2,
          startCanvasX: 0,
          startCanvasY: 0,
          origView: view,
          layerSnapshot: JSON.parse(JSON.stringify(selectedLayer)),
          startDist: Math.max(10, dist),
          startAngle: ang,
        };
      }
      return;
    }

    const pt = screenToCanvas(e.clientX, e.clientY);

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
            origView: view,
          };
        }
        return;
      }

      if (interactionMode === 'fx-tap-point') {
        const norm = canvasToFxNormalized(pt.x, pt.y);
        if (norm) {
          addFxManualPoint(selectedFxTarget, activeFx.id, norm.nx, norm.ny);
        }
        return;
      }

      if (interactionMode === 'fx-mask-erase' || interactionMode === 'fx-mask-paint') {
        const norm = canvasToFxNormalized(pt.x, pt.y);
        if (norm) {
          pushSnapshot();
          const buf = initMaskBufferForFx(activeFx);
          dabMaskBrush(buf, norm.nx, norm.ny, interactionMode);
          updateFx(selectedFxTarget, activeFx.id, { maskDataUrl: buf.toDataURL('image/png') }, false);
          gestureRef.current = {
            kind: 'fx-mask',
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            startCanvasX: pt.x,
            startCanvasY: pt.y,
            origView: view,
            maskBuf: buf,
            maskFlushCounter: 0,
          };
        }
        return;
      }
    }

    // Inner photo crop / pan mode
    if (interactionMode === 'inner-crop' && selectedLayer?.type === 'photo') {
      pushSnapshot();
      gestureRef.current = {
        kind: 'inner-crop',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        origView: view,
        layerSnapshot: JSON.parse(JSON.stringify(selectedLayer)),
      };
      return;
    }

    // Normal Select / Drag / Pan
    const hit = hitTestLayer(pt.x, pt.y);
    if (hit) {
      const now = Date.now();
      if (
        hit.type === 'photo' &&
        lastTapRef.current.layerId === hit.id &&
        now - lastTapRef.current.time < 320
      ) {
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
          origView: view,
          layerSnapshot: JSON.parse(JSON.stringify(hit)),
        };
      }
    } else {
      selectLayer(null);
      gestureRef.current = {
        kind: 'pan-stage',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        origView: view,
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

    if (g.kind === 'pinch' && activePointersRef.current.size === 2 && g.layerSnapshot) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ang = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      const ratio = clamp(dist / (g.startDist || 100), 0.25, 3.5);
      const deltaAng = ang - (g.startAngle || 0);
      const snap = g.layerSnapshot;
      if (interactionMode === 'inner-crop' && snap.type === 'photo') {
        updateInnerCrop(
          snap.id,
          {
            scale: clamp(snap.innerCrop.scale * ratio, 1, 3.5),
            rotation: snap.innerCrop.rotation + deltaAng,
          },
          false
        );
      } else {
        updateLayer(
          snap.id,
          {
            width: Math.max(80, Math.round(snap.width * ratio)),
            height: Math.max(60, Math.round(snap.height * ratio)),
            rotation: Math.round((snap.rotation + deltaAng) * 10) / 10,
          },
          false
        );
      }
      return;
    }

    if (g.kind === 'pan-stage') {
      const dx = e.clientX - g.startScreenX;
      const dy = e.clientY - g.startScreenY;
      setView({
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
      // Soft snap to cardinal angles (0, ±90, ±180)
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
      if (norm) {
        updateFx(selectedFxTarget, activeFx.id, { originX: norm.nx, originY: norm.ny }, false);
      }
      return;
    }

    if (g.kind === 'fx-mask' && activeFx && g.maskBuf) {
      const norm = canvasToFxNormalized(pt.x, pt.y);
      if (norm && (interactionMode === 'fx-mask-erase' || interactionMode === 'fx-mask-paint')) {
        dabMaskBrush(g.maskBuf, norm.nx, norm.ny, interactionMode);
        g.maskFlushCounter = (g.maskFlushCounter ?? 0) + 1;
        if (g.maskFlushCounter % 2 === 0) {
          updateFx(selectedFxTarget, activeFx.id, { maskDataUrl: g.maskBuf.toDataURL('image/png') }, false);
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    const g = gestureRef.current;
    if (g.kind === 'fx-mask' && activeFx && g.maskBuf) {
      updateFx(selectedFxTarget, activeFx.id, { maskDataUrl: g.maskBuf.toDataURL('image/png') }, false);
    }
    gestureRef.current.kind = 'none';
    setSnapGuides([]);
  };

  const startHandleDrag = (
    e: React.PointerEvent,
    kind: 'scale-layer' | 'rotate-layer'
  ) => {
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
      origView: view,
      layerSnapshot: JSON.parse(JSON.stringify(selectedLayer)),
    };
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      setView((v) => ({ ...v, scale: clamp(v.scale * factor, 0.08, 1.8) }));
    } else {
      // Smooth horizontal scrolling across SCRL slides!
      setView((v) => ({
        ...v,
        offsetX: v.offsetX - (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY * 0.7),
      }));
    }
  };

  // Compute screen coordinates for selected layer overlay & FX origin reticle
  const selectedBox = useMemo(() => {
    if (!selectedLayer || !selectedLayer.visible) return null;
    const hit = getLayerHitBox(selectedLayer);
    return {
      cx: view.offsetX + selectedLayer.x * view.scale,
      cy: view.offsetY + selectedLayer.y * view.scale,
      w: hit.w * view.scale,
      h: hit.h * view.scale,
      rot: selectedLayer.rotation,
    };
  }, [selectedLayer, view]);

  const fxOriginScreen = useMemo(() => {
    if (!activeFx || interactionMode !== 'fx-origin') return null;
    if (selectedFxTarget === 'global') {
      return {
        x: view.offsetX + activeFx.originX * dims.totalW * view.scale,
        y: view.offsetY + activeFx.originY * dims.totalH * view.scale,
      };
    }
    if (!selectedLayer || selectedLayer.type !== 'photo') return null;
    const m = computeFrameMetrics(selectedLayer.width, selectedLayer.height, selectedLayer.frame);
    const lx = m.photoX + activeFx.originX * m.photoW;
    const ly = m.photoY + activeFx.originY * m.photoH;
    const rad = (selectedLayer.rotation * Math.PI) / 180;
    const cx = selectedLayer.x + lx * Math.cos(rad) - ly * Math.sin(rad);
    const cy = selectedLayer.y + lx * Math.sin(rad) + ly * Math.cos(rad);
    return {
      x: view.offsetX + cx * view.scale,
      y: view.offsetY + cy * view.scale,
    };
  }, [activeFx, interactionMode, selectedFxTarget, selectedLayer, view, dims.totalW, dims.totalH]);

  if (!project) return null;

  const isSpecialMode = interactionMode !== 'select';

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
          interactionMode === 'fx-mask-erase' || interactionMode === 'fx-mask-paint'
            ? 'crosshair'
            : interactionMode === 'fx-tap-point'
            ? 'cell'
            : interactionMode === 'inner-crop'
            ? 'grab'
            : 'default',
      }}
    >
      {/* Top Floating HUD */}
      <div className="stage-floating-hud">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            className="hud-pill"
            onClick={() => setPlayingAnimation(!isPlayingAnimation)}
            title={isPlayingAnimation ? 'Pause live FX animation' : 'Play live FX animation'}
          >
            {isPlayingAnimation ? <Pause size={13} /> : <Play size={13} />}
            <span>{isPlayingAnimation ? 'LIVE FX' : 'PAUSED'}</span>
          </button>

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
            title="Press and hold to compare without FX"
          >
            <Eye size={13} />
            <span>{isComparingOriginal ? 'ORIGINAL' : 'HOLD COMPARE'}</span>
          </button>
        </div>

        {/* Active interactive tool banner */}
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
            {interactionMode === 'fx-mask-erase' && <Eraser size={13} />}
            {interactionMode === 'fx-mask-paint' && <Paintbrush size={13} />}
            <span>
              {interactionMode === 'inner-crop'
                ? 'Drag to Pan Photo Inside Frame'
                : interactionMode === 'fx-origin'
                ? 'Drag to Aim Light / Spell Origin'
                : interactionMode === 'fx-tap-point'
                ? 'Tap Photo to Stamp Sparkles / Embers'
                : interactionMode === 'fx-mask-erase'
                ? 'Brush to Erase FX'
                : 'Brush to Reveal FX'}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setInteractionMode('select');
              }}
              style={{
                marginLeft: 6,
                background: 'rgba(255,255,255,0.22)',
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
              onClick={() => setView((v) => ({ ...v, scale: clamp(v.scale * 0.85, 0.08, 1.8) }))}
              aria-label="Zoom out"
            >
              <ZoomOut size={13} />
            </button>
            <button
              className="hud-pill"
              onClick={() => fitToSlide('all')}
              title="Fit full canvas"
            >
              <Maximize2 size={13} />
            </button>
            <button
              className="hud-pill"
              onClick={() => setView((v) => ({ ...v, scale: clamp(v.scale * 1.18, 0.08, 1.8) }))}
              aria-label="Zoom in"
            >
              <ZoomIn size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Rendered Canvas Surface */}
      <div
        style={{
          position: 'absolute',
          left: view.offsetX,
          top: view.offsetY,
          width: dims.totalW * view.scale,
          height: dims.totalH * view.scale,
          boxShadow: 'var(--shadow-print)',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
          }}
        />
      </div>

      {/* Magnetic Snap Guides Overlay */}
      {snapGuides.map((g, idx) =>
        g.orientation === 'v' ? (
          <div
            key={`v_${idx}`}
            style={{
              position: 'absolute',
              left: view.offsetX + g.position * view.scale,
              top: view.offsetY,
              width: 1.5,
              height: dims.totalH * view.scale,
              background: g.kind === 'seam' ? '#D95D39' : '#38BDF8',
              pointerEvents: 'none',
              zIndex: 12,
            }}
          />
        ) : (
          <div
            key={`h_${idx}`}
            style={{
              position: 'absolute',
              left: view.offsetX,
              top: view.offsetY + g.position * view.scale,
              width: dims.totalW * view.scale,
              height: 1.5,
              background: '#38BDF8',
              pointerEvents: 'none',
              zIndex: 12,
            }}
          />
        )
      )}

      {/* Selected Layer Transform Box */}
      {selectedBox && interactionMode === 'select' && (
        <div
          style={{
            position: 'absolute',
            left: selectedBox.cx,
            top: selectedBox.cy,
            width: selectedBox.w,
            height: selectedBox.h,
            transform: `translate(-50%, -50%) rotate(${selectedBox.rot}deg)`,
            border: '2px solid var(--accent-shutter)',
            borderRadius: 4,
            pointerEvents: 'none',
            zIndex: 13,
          }}
        >
          {/* Rotate Handle */}
          <div
            onPointerDown={(e) => startHandleDrag(e, 'rotate-layer')}
            title="Drag to rotate"
            style={{
              position: 'absolute',
              top: -30,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 22,
              height: 22,
              borderRadius: '50%',
              background: 'var(--accent-shutter)',
              border: '2.5px solid #FFFDF9',
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
              pointerEvents: 'auto',
              cursor: 'grab',
            }}
          />
          {/* Corner Scale Handles */}
          {[
            { top: -8, left: -8 },
            { top: -8, right: -8 },
            { bottom: -8, left: -8 },
            { bottom: -8, right: -8 },
          ].map((pos, idx) => (
            <div
              key={idx}
              onPointerDown={(e) => startHandleDrag(e, 'scale-layer')}
              title="Drag to resize"
              style={{
                position: 'absolute',
                ...pos,
                width: 16,
                height: 16,
                borderRadius: 4,
                background: '#FFFDF9',
                border: '2.5px solid var(--accent-shutter)',
                boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                pointerEvents: 'auto',
                cursor: 'nwse-resize',
              }}
            />
          ))}
        </div>
      )}

      {/* Draggable FX Origin Reticle */}
      {fxOriginScreen && (
        <div
          style={{
            position: 'absolute',
            left: fxOriginScreen.x,
            top: fxOriginScreen.y,
            transform: 'translate(-50%, -50%)',
            width: 34,
            height: 34,
            borderRadius: '50%',
            border: '2.5px solid #FFE066',
            background: 'rgba(217, 93, 57, 0.35)',
            boxShadow: '0 0 18px rgba(255, 224, 102, 0.85)',
            pointerEvents: 'none',
            zIndex: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#FFFDF9' }} />
        </div>
      )}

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
