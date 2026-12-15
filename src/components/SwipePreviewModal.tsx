import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Heart, MessageCircle, Send, X } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { easeInOutCubic, getCanvasDimensions } from '../engine/math';
import { renderProjectToCanvas } from '../engine/renderer';

export const SwipePreviewModal: React.FC = () => {
  const { project, showSwipePreview, setShowSwipePreview, setShowExportModal } = useStudioStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [panReelPreview, setPanReelPreview] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (showSwipePreview) {
      setSlideIdx(0);
      setPanReelPreview(false);
    }
  }, [showSwipePreview]);

  useEffect(() => {
    if (!showSwipePreview || !project || !canvasRef.current) return;
    let rafId = 0;
    const startTs = performance.now();
    const { slideW, slideH, totalW } = getCanvasDimensions(
      project.aspectRatio,
      project.slideCount
    );

    const targetW = 540;
    const targetH = Math.round((targetW * slideH) / slideW);
    canvasRef.current.width = targetW;
    canvasRef.current.height = targetH;

    const tick = (now: number) => {
      if (!canvasRef.current || !project) return;
      const elapsedSec = (now - startTs) / 1000;
      const dur = Math.max(3, project.animationDurationSec || 4);
      const timeT = (elapsedSec / dur) % 1;

      let vx = slideIdx * slideW;
      if (panReelPreview && project.slideCount > 1) {
        const reelDur = Math.max(dur, project.slideCount * 2.2);
        const p = (elapsedSec % reelDur) / reelDur;
        vx = easeInOutCubic(p) * (totalW - slideW);
      }

      renderProjectToCanvas(canvasRef.current, project, {
        timeT,
        viewportX: vx,
        viewportY: 0,
        viewportW: slideW,
        viewportH: slideH,
        showSlideSeams: false,
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [showSwipePreview, project, slideIdx, panReelPreview]);

  if (!showSwipePreview || !project) return null;

  const goPrev = () => setSlideIdx((i) => Math.max(0, i - 1));
  const goNext = () => setSlideIdx((i) => Math.min(project.slideCount - 1, i + 1));

  return (
    <div className="modal-backdrop" onClick={() => setShowSwipePreview(false)}>
      <div className="modal-sheet" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 21 }}>
              Instagram Swipe Simulator
            </div>
            <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
              SEAMLESS CHECK · {project.aspectRatio} · {project.slideCount} SLIDE{project.slideCount > 1 ? 'S' : ''}
            </div>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={() => setShowSwipePreview(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          {project.slideCount > 1 && (
            <div style={{ display: 'flex', gap: 6, width: '100%' }}>
              <button
                className={`btn ${!panReelPreview ? 'active' : ''}`}
                style={{ flex: 1, fontSize: 12 }}
                onClick={() => setPanReelPreview(false)}
              >
                Swipe Slides
              </button>
              <button
                className={`btn ${panReelPreview ? 'active' : ''}`}
                style={{ flex: 1, fontSize: 12 }}
                onClick={() => setPanReelPreview(true)}
              >
                <Film size={13} /> Pan Reel Preview
              </button>
            </div>
          )}

          {/* Realistic Instagram Card Shell */}
          <div
            style={{
              width: '100%',
              maxWidth: 340,
              borderRadius: 14,
              overflow: 'hidden',
              background: '#111113',
              color: '#FAFAFA',
              border: '1px solid rgba(255,255,255,0.1)',
              boxShadow: '0 12px 32px rgba(0,0,0,0.38)',
            }}
          >
            {/* IG Post Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 12px',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #D95D39, #E59838)',
                  }}
                />
                <span>framme.studio</span>
              </div>
              {project.slideCount > 1 && !panReelPreview && (
                <span
                  style={{
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.14)',
                  }}
                >
                  {slideIdx + 1}/{project.slideCount}
                </span>
              )}
            </div>

            {/* Swipeable Viewport */}
            <div
              style={{ position: 'relative', width: '100%', background: '#000', cursor: 'grab' }}
              onPointerDown={(e) => {
                dragStartRef.current = e.clientX;
              }}
              onPointerUp={(e) => {
                if (dragStartRef.current === null || panReelPreview) return;
                const dx = e.clientX - dragStartRef.current;
                dragStartRef.current = null;
                if (dx < -35) goNext();
                else if (dx > 35) goPrev();
              }}
            >
              <canvas
                ref={canvasRef}
                style={{ width: '100%', height: 'auto', display: 'block', maxHeight: 420, objectFit: 'contain' }}
              />

              {project.slideCount > 1 && !panReelPreview && (
                <>
                  {slideIdx > 0 && (
                    <button
                      onClick={goPrev}
                      style={{
                        position: 'absolute',
                        left: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: 30,
                        height: 30,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(0,0,0,0.55)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <ChevronLeft size={16} />
                    </button>
                  )}
                  {slideIdx < project.slideCount - 1 && (
                    <button
                      onClick={goNext}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: 30,
                        height: 30,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(0,0,0,0.55)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <ChevronRight size={16} />
                    </button>
                  )}
                </>
              )}
            </div>

            {/* IG Action Row + Pagination Dots */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
              }}
            >
              <div style={{ display: 'flex', gap: 12 }}>
                <Heart size={18} />
                <MessageCircle size={18} />
                <Send size={18} />
              </div>

              {project.slideCount > 1 && !panReelPreview && (
                <div style={{ display: 'flex', gap: 4 }}>
                  {Array.from({ length: project.slideCount }).map((_, idx) => (
                    <span
                      key={idx}
                      onClick={() => setSlideIdx(idx)}
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: idx === slideIdx ? '#3897F0' : 'rgba(255,255,255,0.32)',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              )}
              <span style={{ fontSize: 11, color: '#999' }}>Zero Watermark</span>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={() => setShowSwipePreview(false)}>
            Back to Edit
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              setShowSwipePreview(false);
              setShowExportModal(true);
            }}
          >
            Export Now
          </button>
        </div>
      </div>
    </div>
  );
};
