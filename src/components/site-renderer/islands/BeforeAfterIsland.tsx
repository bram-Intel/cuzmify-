'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react';

export function BeforeAfterIsland({
  sectionId,
  beforeImageUrl,
  afterImageUrl,
  beforeLabel = 'Before',
  afterLabel = 'After',
  initialPos = 50,
  borderColor,
  studioEditable = false,
}: {
  sectionId?: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  initialPos?: number;
  borderColor: string;
  studioEditable?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const clampedInit = Math.max(5, Math.min(95, Number.isFinite(initialPos) ? initialPos : 50));
  const [pos, setPos] = useState(clampedInit);
  const [isDragging, setIsDragging] = useState(false);

  React.useEffect(() => {
    setPos(clampedInit);
  }, [clampedInit]);

  const updatePositionFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(0, Math.min(100, pct)));
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      // Allow Studio "Change Before / Change After" buttons to receive clicks normally
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      activePointerIdRef.current = e.pointerId;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Safe fallback if pointer capture is unsupported
      }
      updatePositionFromClientX(e.clientX);
    },
    [updatePositionFromClientX]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      e.preventDefault();
      updatePositionFromClientX(e.clientX);
    },
    [updatePositionFromClientX]
  );

  const endDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPos((prev) => Math.max(0, prev - 5));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPos((prev) => Math.min(100, prev + 5));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setPos(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setPos(100);
    }
  }, []);

  const clipInsetRight = `${Math.max(0, Math.min(100, 100 - pos))}%`;
  const clampedHandleLeft = `clamp(22px, ${pos}%, calc(100% - 22px))`;

  return (
    <div
      ref={containerRef}
      data-cz-compare=""
      data-cuzmify-section-id={sectionId}
      role="slider"
      tabIndex={0}
      aria-label={`Compare ${beforeLabel} and ${afterLabel}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={handleKeyDown}
      style={{
        ['--cz-compare-pos' as string]: `${pos}%`,
        border: `1px solid ${borderColor}`,
        touchAction: 'none',
        cursor: isDragging ? 'grabbing' : 'ew-resize',
      }}
    >
      <img
        src={afterImageUrl}
        alt={afterLabel}
        width={860}
        height={645}
        decoding="async"
        draggable={false}
        data-cuzmify-img-role="before_after_after"
        data-cuzmify-section-id={sectionId}
        className="cz-compare-img"
        loading="lazy"
      />
      <div
        className="cz-compare-before-wrap"
        style={{
          clipPath: `inset(0 ${clipInsetRight} 0 0)`,
          WebkitClipPath: `inset(0 ${clipInsetRight} 0 0)`,
        }}
      >
        <img
          src={beforeImageUrl}
          alt={beforeLabel}
          width={860}
          height={645}
          decoding="async"
          draggable={false}
          data-cuzmify-img-role="before_after_before"
          data-cuzmify-section-id={sectionId}
          className="cz-compare-img"
          loading="lazy"
        />
      </div>
      <div
        className="cz-compare-divider"
        aria-hidden="true"
        style={{ left: `${pos}%` }}
      />
      <div
        className="cz-compare-handle"
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '50%',
          left: clampedHandleLeft,
          transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
          zIndex: 4,
        }}
      >
        <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2.5} />
        <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.5} />
      </div>

      {studioEditable ? (
        <>
          <button
            type="button"
            data-cuzmify-img-role="before_after_before"
            data-cuzmify-section-id={sectionId}
            title={`Swap ${beforeLabel} photo`}
            style={{
              position: 'absolute',
              bottom: 12,
              left: 12,
              zIndex: 10,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.28)',
              background: 'rgba(7, 26, 36, 0.86)',
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.04em',
              cursor: 'pointer',
              backdropFilter: 'blur(6px)',
              boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
            }}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Change {beforeLabel}</span>
          </button>
          <button
            type="button"
            data-cuzmify-img-role="before_after_after"
            data-cuzmify-section-id={sectionId}
            title={`Swap ${afterLabel} photo`}
            style={{
              position: 'absolute',
              bottom: 12,
              right: 12,
              zIndex: 10,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.28)',
              background: 'rgba(7, 26, 36, 0.86)',
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.04em',
              cursor: 'pointer',
              backdropFilter: 'blur(6px)',
              boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
            }}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Change {afterLabel}</span>
          </button>
        </>
      ) : (
        <>
          <span className="cz-compare-badge cz-compare-badge--before">{beforeLabel}</span>
          <span className="cz-compare-badge cz-compare-badge--after">{afterLabel}</span>
        </>
      )}
    </div>
  );
}
