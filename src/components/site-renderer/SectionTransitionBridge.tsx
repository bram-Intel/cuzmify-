import React from 'react';
import type { TemplateDesignOverrides } from '@/core/blueprint-schema';

export type SectionTransitionVariant = NonNullable<TemplateDesignOverrides['sectionTransition']>;

/**
 * Full-bleed architectural SVG bridge ushering one tonal section band organically into the next.
 * Uses negative 1px vertical overlap and `preserveAspectRatio="none"` so there is never a subpixel seam.
 */
export function SectionTransitionBridge({
  variant,
  fromColor,
  toColor,
  flip = false,
}: {
  variant: SectionTransitionVariant;
  fromColor: string;
  toColor: string;
  flip?: boolean;
}) {
  if (variant === 'flat') return null;

  if (variant === 'glow_blend') {
    return (
      <div
        aria-hidden="true"
        className="cz-flow-glow-seam"
        style={{
          background: `linear-gradient(to bottom, ${fromColor}, ${toColor})`,
        }}
      />
    );
  }

  let pathD = 'M0,0 C360,92 1080,92 1440,0 L1440,100 L0,100 Z';
  if (variant === 'curve') {
    pathD = flip
      ? 'M0,84 Q720,-18 1440,84 L1440,100 L0,100 Z'
      : 'M0,16 Q720,118 1440,16 L1440,100 L0,100 Z';
  } else if (variant === 'wave') {
    pathD = flip
      ? 'M0,56 C320,108 580,6 920,52 C1160,84 1320,38 1440,22 L1440,100 L0,100 Z'
      : 'M0,26 C260,88 540,4 880,58 C1140,98 1310,48 1440,62 L1440,100 L0,100 Z';
  } else if (variant === 'diagonal') {
    pathD = flip
      ? 'M0,92 L1440,10 L1440,100 L0,100 Z'
      : 'M0,10 L1440,92 L1440,100 L0,100 Z';
  }

  return (
    <div
      aria-hidden="true"
      className="cz-flow-bridge"
      style={{ backgroundColor: fromColor }}
    >
      <svg viewBox="0 0 1440 100" preserveAspectRatio="none" focusable="false">
        <path d={pathD} fill={toColor} />
      </svg>
    </div>
  );
}
