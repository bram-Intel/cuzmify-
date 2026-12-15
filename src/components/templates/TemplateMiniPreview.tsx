import React from 'react';
import type { TemplatePreset } from '@/core/template-presets';

/**
 * Pure zero-image miniature architectural wireframe reflecting a preset's real palette,
 * nav shape, hero composition, cover image geometry, slideshow badge, and typography mood.
 */
export function TemplateMiniPreview({
  preset,
  heightClass = 'h-32',
}: {
  preset: TemplatePreset;
  heightClass?: string;
}) {
  const [bg, surface, text, accent] = preset.swatches;
  const { heroStyle, imageShape, galleryStyle, navStyle, slideshow, dark, serif } = preset.previewMeta;
  const mutedBg = dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
  const cardBorder = dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)';
  const mediaTint = `linear-gradient(135deg, ${accent}55 0%, ${dark ? '#1E293B' : '#CBD5E1'}66 100%)`;

  const imgRadiusClass =
    imageShape === 'arch'
      ? 'rounded-t-full rounded-b-md'
      : imageShape === 'rounded'
        ? 'rounded-xl'
        : 'rounded-sm';

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden select-none p-2.5 flex flex-col justify-between transition-colors`}
      style={{ backgroundColor: bg, color: text }}
      aria-hidden="true"
    >
      {/* Mini Navbar Silhouette */}
      {navStyle === 'floating_pill' ? (
        <div
          className="mx-auto w-[84%] h-3.5 rounded-full px-2 flex items-center justify-between border backdrop-blur-xs shrink-0"
          style={{ backgroundColor: surface, borderColor: cardBorder }}
        >
          <span className="w-5 h-1 rounded-full" style={{ backgroundColor: text }} />
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-0.5 rounded-full opacity-45" style={{ backgroundColor: text }} />
            <span className="w-3.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
          </div>
        </div>
      ) : navStyle === 'centered' ? (
        <div className="flex items-center justify-between px-1 shrink-0">
          <div className="flex gap-1">
            <span className="w-2.5 h-0.5 rounded-full opacity-50" style={{ backgroundColor: text }} />
            <span className="w-2.5 h-0.5 rounded-full opacity-50" style={{ backgroundColor: text }} />
          </div>
          <span
            className={`text-[7px] font-bold tracking-wider uppercase ${serif ? 'font-serif italic' : ''}`}
            style={{ color: text }}
          >
            Studio
          </span>
          <span className="w-4 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
        </div>
      ) : (
        <div className="flex items-center justify-between px-1 shrink-0">
          <span className="w-6 h-1.5 rounded-full" style={{ backgroundColor: text }} />
          <div className="flex items-center gap-1">
            <span className="w-3 h-1 rounded-full opacity-40" style={{ backgroundColor: text }} />
            <span className="w-4 h-1.5 rounded-sm" style={{ backgroundColor: accent }} />
          </div>
        </div>
      )}

      {/* Mini Hero Layout Silhouette */}
      {heroStyle === 'full_bleed' ? (
        <div
          className="relative flex-1 mt-1.5 rounded-lg overflow-hidden p-2 flex flex-col justify-end border"
          style={{ background: mediaTint, borderColor: cardBorder }}
        >
          <div
            className="absolute inset-0"
            style={{
              background: dark
                ? 'linear-gradient(180deg, rgba(7,7,10,0.2) 0%, rgba(7,7,10,0.82) 100%)'
                : 'linear-gradient(180deg, rgba(20,16,12,0.18) 0%, rgba(20,16,12,0.72) 100%)',
            }}
          />
          <div className="relative z-10 flex items-end justify-between gap-2">
            <div className="space-y-1">
              <div className="text-[9px] font-bold leading-none text-white" style={{ fontFamily: serif ? 'Georgia, serif' : 'sans-serif' }}>
                Signature Work
              </div>
              <div className="w-16 h-1 rounded-full bg-white/55" />
              <div className="inline-block px-1.5 py-0.5 rounded-full text-[6px] font-bold" style={{ backgroundColor: accent, color: dark ? '#09090B' : '#FFFFFF' }}>
                Book Now
              </div>
            </div>
            {slideshow && (
              <div className="flex items-center gap-0.5 pb-0.5">
                <span className="w-2.5 h-1 rounded-full bg-white" />
                <span className="w-1 h-1 rounded-full bg-white/45" />
                <span className="w-1 h-1 rounded-full bg-white/45" />
              </div>
            )}
          </div>
        </div>
      ) : heroStyle === 'centered' ? (
        <div className="flex-1 mt-1.5 flex flex-col items-center justify-between gap-1.5">
          <div className="text-center space-y-0.5 pt-0.5">
            <div className="text-[9px] font-bold leading-none" style={{ fontFamily: serif ? 'Georgia, serif' : 'sans-serif' }}>
              Bespoke Craft
            </div>
            <div className="w-16 h-1 mx-auto rounded-full" style={{ backgroundColor: mutedBg }} />
          </div>
          <div
            className={`relative w-full flex-1 border overflow-hidden ${imgRadiusClass}`}
            style={{ background: mediaTint, borderColor: cardBorder }}
          >
            {slideshow && (
              <div className="absolute bottom-1 right-1.5 flex items-center gap-0.5">
                <span className="w-2 h-0.5 rounded-full bg-white" />
                <span className="w-1 h-0.5 rounded-full bg-white/50" />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 mt-1.5 grid grid-cols-12 gap-2 items-center px-0.5">
          <div className={heroStyle === 'asymmetric' ? 'col-span-7 space-y-1' : 'col-span-6 space-y-1'}>
            <span className="inline-block w-6 h-1 rounded-full" style={{ backgroundColor: accent }} />
            <div
              className="text-[9.5px] font-bold leading-[1.08]"
              style={{ fontFamily: serif ? 'Georgia, serif' : 'sans-serif' }}
            >
              Curated Studio
            </div>
            <div className="w-14 h-1 rounded-full" style={{ backgroundColor: mutedBg }} />
            <div
              className="inline-block w-9 h-2.5 rounded-full mt-0.5"
              style={{ backgroundColor: accent }}
            />
          </div>
          <div
            className={`${heroStyle === 'asymmetric' ? 'col-span-5' : 'col-span-6'} h-full max-h-[68px] ${imgRadiusClass} border relative overflow-hidden`}
            style={{ background: mediaTint, borderColor: cardBorder }}
          >
            {slideshow && (
              <div className="absolute bottom-1 right-1 flex items-center gap-0.5">
                <span className="w-2 h-0.5 rounded-full bg-white" />
                <span className="w-1 h-0.5 rounded-full bg-white/50" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Mini Gallery / Card Rhythm Strip */}
      <div className="mt-1.5 pt-1 flex items-center gap-1 shrink-0" style={{ borderTop: `1px solid ${cardBorder}` }}>
        {galleryStyle === 'bento' ? (
          <>
            <span className="flex-[2] h-2.5 rounded-xs" style={{ backgroundColor: surface, border: `1px solid ${cardBorder}` }} />
            <span className="flex-1 h-2.5 rounded-xs" style={{ backgroundColor: mutedBg }} />
            <span className="flex-1 h-2.5 rounded-xs" style={{ backgroundColor: mutedBg }} />
          </>
        ) : galleryStyle === 'staggered' ? (
          <>
            <span className="flex-1 h-2.5 rounded-xs" style={{ backgroundColor: surface, border: `1px solid ${cardBorder}` }} />
            <span className="flex-1 h-2 rounded-xs translate-y-0.5" style={{ backgroundColor: mutedBg }} />
            <span className="flex-1 h-2.5 rounded-xs" style={{ backgroundColor: surface, border: `1px solid ${cardBorder}` }} />
          </>
        ) : (
          <>
            <span className="flex-1 h-2 rounded-xs" style={{ backgroundColor: surface, border: `1px solid ${cardBorder}` }} />
            <span className="flex-1 h-2 rounded-xs" style={{ backgroundColor: surface, border: `1px solid ${cardBorder}` }} />
            <span className="flex-1 h-2 rounded-xs" style={{ backgroundColor: surface, border: `1px solid ${cardBorder}` }} />
          </>
        )}
      </div>
    </div>
  );
}
