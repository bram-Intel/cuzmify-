'use client';

import React, { useState } from 'react';
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react';

export function BeforeAfterIsland({
  sectionId,
  beforeImageUrl,
  afterImageUrl,
  beforeLabel = 'Before',
  afterLabel = 'After',
  borderColor,
  studioEditable = false,
}: {
  sectionId?: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  borderColor: string;
  studioEditable?: boolean;
}) {
  const [pos, setPos] = useState(50);

  return (
    <div
      data-cz-compare=""
      data-cuzmify-section-id={sectionId}
      style={{
        ['--cz-compare-pos' as string]: `${pos}%`,
        border: `1px solid ${borderColor}`,
      }}
    >
      <img
        src={afterImageUrl}
        alt={afterLabel}
        width={860}
        height={645}
        decoding="async"
        data-cuzmify-img-role="before_after_after"
        data-cuzmify-section-id={sectionId}
        className="cz-compare-img"
        loading="lazy"
      />
      <div className="cz-compare-before-wrap">
        <img
          src={beforeImageUrl}
          alt={beforeLabel}
          width={860}
          height={645}
          decoding="async"
          data-cuzmify-img-role="before_after_before"
          data-cuzmify-section-id={sectionId}
          className="cz-compare-img"
          loading="lazy"
        />
      </div>
      <div className="cz-compare-divider" aria-hidden="true">
        <div className="cz-compare-handle">
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2.5} />
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.5} />
        </div>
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

      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label={`Compare ${beforeLabel} and ${afterLabel}`}
        className="cz-compare-range"
      />
    </div>
  );
}
