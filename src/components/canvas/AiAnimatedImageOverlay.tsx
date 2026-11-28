import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ImageObject, NotePage } from '../../types/note';
import {
  renderSmartSketchOverlayFrame,
  SmartSketchAudioEngine,
} from '../../stem-engines/ai/smartSketchAnimator';

export interface AiAnimatedImageOverlayProps {
  image: ImageObject;
  page?: NotePage;
  fillParent?: boolean;
  onUpdateImage: (updater: (im: ImageObject) => ImageObject) => void;
  onOpenStudio?: () => void;
}

const AiAnimatedImageOverlayInner: React.FC<AiAnimatedImageOverlayProps> = ({
  image,
  page,
  fillParent = false,
  onUpdateImage,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<SmartSketchAudioEngine | null>(null);
  const [pillOffset, setPillOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const pillDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const mode = image.aiAnimMode || 'off';
  const muted = Boolean(image.aiAnimMuted);

  const animBox = useMemo(() => {
    if (fillParent && image.aiAnimBox && image.aiAnimBox.width > 10 && image.aiAnimBox.height > 10) {
      return image.aiAnimBox;
    }
    if (page && !fillParent) {
      const layerStrokes = (page.strokes || []).filter((s) => s.layerId === image.layerId);
      if (layerStrokes.length > 0) {
        if (image.aiAnimBox && image.aiAnimBox.width > 10 && image.aiAnimBox.height > 10) {
          return image.aiAnimBox;
        }
        const layerImgs = (page.images || []).filter((im) => im.layerId === image.layerId);
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const im of layerImgs) {
          if (im.x < minX) minX = im.x;
          if (im.y < minY) minY = im.y;
          if (im.x + im.width > maxX) maxX = im.x + im.width;
          if (im.y + im.height > maxY) maxY = im.y + im.height;
        }
        for (const s of layerStrokes) {
          for (const pt of s.points) {
            if (pt.x < minX) minX = pt.x;
            if (pt.y < minY) minY = pt.y;
            if (pt.x > maxX) maxX = pt.x;
            if (pt.y > maxY) maxY = pt.y;
          }
        }
        if (Number.isFinite(minX) && Number.isFinite(minY) && maxX > minX + 20 && maxY > minY + 20) {
          return {
            x: Math.round(minX),
            y: Math.round(minY),
            width: Math.round(maxX - minX),
            height: Math.round(maxY - minY),
          };
        }
      }
    }
    return { x: image.x, y: image.y, width: image.width, height: image.height };
  }, [image.aiAnimBox, image.x, image.y, image.width, image.height, image.layerId, page, fillParent]);

  useEffect(() => {
    if (mode !== 'sketch' || !image.aiAnimation) {
      audioRef.current?.stop();
      return;
    }
    let rafId = 0;
    const startMs = performance.now();
    const dpr = 2;
    const w = Math.max(24, Math.round(animBox.width));
    const h = Math.max(24, Math.round(animBox.height));
    const c = canvasRef.current;
    if (c) {
      c.width = w * dpr;
      c.height = h * dpr;
    }
    const isSingleClipped =
      !fillParent &&
      Boolean(
        image.clipPolygon &&
          image.clipPolygon.length >= 3 &&
          Math.abs(animBox.width - image.width) < 4 &&
          Math.abs(animBox.height - image.height) < 4
      );
    const srcImg = new Image();
    srcImg.crossOrigin = 'anonymous';
    srcImg.src = image.dataUrl;

    const loop = (now: number) => {
      const ctx = c?.getContext('2d');
      if (ctx && image.aiAnimation) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (isSingleClipped && image.clipPolygon) {
          ctx.beginPath();
          ctx.moveTo(image.clipPolygon[0].x, image.clipPolygon[0].y);
          for (let i = 1; i < image.clipPolygon.length; i++) {
            ctx.lineTo(image.clipPolygon[i].x, image.clipPolygon[i].y);
          }
          ctx.closePath();
          ctx.clip();
        }
        renderSmartSketchOverlayFrame(ctx, w, h, image.aiAnimation, (now - startMs) / 1000, srcImg);
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    mode,
    image.aiAnimation,
    image.dataUrl,
    animBox.width,
    animBox.height,
    fillParent,
    image.clipPolygon,
    image.width,
    image.height,
  ]);

  useEffect(() => {
    if (mode === 'sketch' && image.aiAnimation && !muted) {
      if (!audioRef.current) audioRef.current = new SmartSketchAudioEngine();
      audioRef.current.start(image.aiAnimation.soundscape);
    } else {
      audioRef.current?.stop();
    }
    return () => {
      audioRef.current?.stop();
    };
  }, [mode, image.aiAnimation, muted]);

  if (!image.aiAnimation && !image.aiVideoUrl) return null;
  const isPlaying = mode === 'sketch' || mode === 'video';
  const defaultPlayMode: 'sketch' | 'video' =
    image.aiVideoUrl && !image.aiAnimation ? 'video' : 'sketch';

  return (
    <div
      style={
        fillParent
          ? { inset: 0, width: '100%', height: '100%' }
          : {
              left: `${animBox.x}px`,
              top: `${animBox.y}px`,
              width: `${animBox.width}px`,
              height: `${animBox.height}px`,
              transform: image.rotation ? `rotate(${image.rotation}deg)` : undefined,
            }
      }
      className={
        fillParent
          ? 'absolute inset-0 w-full h-full z-15 pointer-events-none overflow-hidden'
          : 'absolute z-15 pointer-events-none'
      }
    >
      {mode === 'sketch' && image.aiAnimation && (
        <canvas
          ref={canvasRef}
          style={fillParent ? undefined : { width: `${animBox.width}px`, height: `${animBox.height}px` }}
          className="w-full h-full block pointer-events-none"
        />
      )}

      {mode === 'video' && image.aiVideoUrl && (
        <video
          src={image.aiVideoUrl}
          autoPlay
          loop
          playsInline
          muted={muted}
          className="w-full h-full object-contain rounded-lg pointer-events-none mix-blend-multiply"
        />
      )}

      {!fillParent && (
        <button
          type="button"
          data-ui-panel="true"
          style={{
            transform: `translate(${pillOffset.x}px, ${pillOffset.y}px)`,
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            pillDragRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origX: pillOffset.x,
              origY: pillOffset.y,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            if (!pillDragRef.current) return;
            e.stopPropagation();
            const dx = e.clientX - pillDragRef.current.startX;
            const dy = e.clientY - pillDragRef.current.startY;
            if (Math.hypot(dx, dy) > 4) {
              pillDragRef.current.moved = true;
            }
            if (pillDragRef.current.moved) {
              setPillOffset({
                x: pillDragRef.current.origX + dx,
                y: pillDragRef.current.origY + dy,
              });
            }
          }}
          onPointerUp={(e) => {
            if (!pillDragRef.current) return;
            e.stopPropagation();
            const wasDragged = pillDragRef.current.moved;
            pillDragRef.current = null;
            if (!wasDragged) {
              onUpdateImage((im) => ({
                ...im,
                aiAnimMode: isPlaying ? 'off' : defaultPlayMode,
              }));
            }
          }}
          onClick={(e) => e.stopPropagation()}
          title={
            isPlaying
              ? `${image.aiAnimation?.sceneTitle || 'Ζωντάνεμα'} — Κλικ για Παύση (ή σύρετε)`
              : `${image.aiAnimation?.sceneTitle || 'Ζωντάνεμα'} — Κλικ για Play (ή σύρετε)`
          }
          className={`absolute ${animBox.y < 28 ? 'top-1' : '-top-6'} right-0 w-6 h-6 rounded-full flex items-center justify-center text-[11px] leading-none shadow-sm pointer-events-auto border cursor-pointer select-none transition ${
            isPlaying
              ? 'bg-slate-900/65 hover:bg-slate-900/90 text-amber-300 border-white/20 backdrop-blur-[2px]'
              : 'bg-slate-800/55 hover:bg-emerald-600/90 text-white border-white/25 backdrop-blur-[2px]'
          }`}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
      )}
    </div>
  );
};

export const AiAnimatedImageOverlay = React.memo(AiAnimatedImageOverlayInner);
