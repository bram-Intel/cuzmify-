'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function BeforeAfterIsland({
  beforeImageUrl,
  afterImageUrl,
  beforeLabel = 'Before',
  afterLabel = 'After',
  borderColor,
}: {
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  borderColor: string;
}) {
  const [pos, setPos] = useState(50);

  return (
    <div
      data-cz-compare=""
      style={{
        ['--cz-compare-pos' as string]: `${pos}%`,
        border: `1px solid ${borderColor}`,
      }}
    >
      <img src={afterImageUrl} alt={afterLabel} className="cz-compare-img" loading="lazy" />
      <div className="cz-compare-before-wrap">
        <img src={beforeImageUrl} alt={beforeLabel} className="cz-compare-img" loading="lazy" />
      </div>
      <div className="cz-compare-divider" aria-hidden="true">
        <div className="cz-compare-handle">
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2.5} />
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.5} />
        </div>
      </div>
      <span className="cz-compare-badge cz-compare-badge--before">{beforeLabel}</span>
      <span className="cz-compare-badge cz-compare-badge--after">{afterLabel}</span>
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
