import React from 'react';
import type { TemplatePreset } from '@/core/template-presets';

/**
 * Pure zero-image miniature architectural wireframe reflecting a preset's real palette,
 * canvas texture (tech_grid / dot_matrix / silk_mesh / editorial_lines), nav shape,
 * hero architecture (split / centered / full_bleed / asymmetric / minimal_card / poster),
 * card style (brutalist / soft_pill / framed / corporate / glass), and typography voice.
 */
export function TemplateMiniPreview({
  preset,
  heightClass = 'h-32',
  overrideAccent,
}: {
  preset: TemplatePreset;
  heightClass?: string;
  overrideAccent?: string;
}) {
  const [bg, surface, text, presetAccent] = preset.swatches;
  const accent = overrideAccent && /^#[0-9a-f]{6}$/i.test(overrideAccent) ? overrideAccent : presetAccent;
  const {
    heroStyle,
    imageShape,
    galleryStyle,
    navStyle,
    cardVisual,
    pattern,
    slideshow,
    dark,
    serif,
    mono,
  } = preset.previewMeta;

  const mutedBg = dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
  const cardBorder =
    cardVisual === 'brutalist'
      ? dark
        ? accent
        : text
      : dark
        ? 'rgba(255,255,255,0.13)'
        : 'rgba(15,23,42,0.09)';
  const mediaTint = `linear-gradient(135deg, ${accent}52 0%, ${dark ? '#1E293B' : '#CBD5E1'}66 100%)`;

  const imgRadiusClass =
    cardVisual === 'brutalist'
      ? 'rounded-none'
      : cardVisual === 'soft_pill'
        ? 'rounded-2xl'
        : imageShape === 'arch'
          ? 'rounded-t-full rounded-b-md'
          : imageShape === 'rounded'
            ? 'rounded-xl'
            : 'rounded-sm';

  const patternStyle: React.CSSProperties =
    pattern === 'tech_grid'
      ? {
          backgroundImage:
            'linear-gradient(to right, rgba(56,189,248,0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.11) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }
      : pattern === 'dot_matrix'
        ? {
            backgroundImage: `radial-gradient(${dark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.18)'} 1px, transparent 1px)`,
            backgroundSize: '10px 10px',
          }
        : pattern === 'silk_mesh'
          ? {
              backgroundImage: `radial-gradient(circle at 18% 15%, ${accent}33, transparent 58%), radial-gradient(circle at 86% 78%, ${accent}24, transparent 58%)`,
            }
          : pattern === 'editorial_lines'
            ? {
                backgroundImage:
                  'linear-gradient(to right, transparent 33%, rgba(127,127,127,0.09) 33.4%, transparent 33.8%, transparent 66%, rgba(127,127,127,0.09) 66.4%, transparent 66.8%)',
              }
            : pattern === 'wave_lines'
              ? {
                  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='32' viewBox='0 0 64 32'%3E%3Cpath d='M0 16 Q16 4 32 16 T64 16' fill='none' stroke='%2364748b' stroke-opacity='0.18' stroke-width='1'/%3E%3C/svg%3E")`,
                  backgroundSize: '48px 24px',
                }
              : pattern === 'iso_grid'
                ? {
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='36' viewBox='0 0 32 36'%3E%3Cpath d='M16 0 L32 9 L32 27 L16 36 L0 27 L0 9 Z M16 0 L16 18 M16 18 L32 27 M16 18 L0 27' fill='none' stroke='%23ffffff' stroke-opacity='0.14' stroke-width='0.8'/%3E%3C/svg%3E")`,
                    backgroundSize: '28px 32px',
                  }
                : {};

  const cardExtras: React.CSSProperties =
    cardVisual === 'brutalist'
      ? { border: `1.5px solid ${cardBorder}`, boxShadow: `2px 2px 0 ${cardBorder}`, borderRadius: 1 }
      : cardVisual === 'corporate'
        ? { border: `1px solid ${cardBorder}`, borderLeft: `2.5px solid ${accent}`, borderRadius: 4 }
        : cardVisual === 'soft_pill'
          ? { border: `1px solid ${accent}44`, borderRadius: 999 }
          : cardVisual === 'framed'
            ? { border: `1px solid ${accent}55`, outline: `1px solid ${accent}33`, outlineOffset: -2, borderRadius: 2 }
            : { border: `1px solid ${cardBorder}`, borderRadius: 3 };

  const titleFont = serif ? 'Georgia, serif' : mono ? 'ui-monospace, monospace' : 'sans-serif';

  const isEdgeToEdgeHero =
    heroStyle === 'split_bleed' ||
    heroStyle === 'avatar_glass' ||
    heroStyle === 'editorial_cover';

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden select-none ${
        isEdgeToEdgeHero && navStyle === 'none' ? 'p-0' : 'p-2.5'
      } flex flex-col justify-between transition-colors`}
      style={{ backgroundColor: bg, color: text, ...patternStyle }}
      aria-hidden="true"
    >
      {/* Mini Navbar Silhouette (omitted when navStyle="none") */}
      {navStyle === 'none' ? null : navStyle === 'floating_pill' ? (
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
          <span className="w-6 h-1.5 rounded-xs" style={{ backgroundColor: text }} />
          <div className="flex items-center gap-1">
            <span className="w-3 h-1 rounded-full opacity-40" style={{ backgroundColor: text }} />
            <span className="w-4 h-1.5 rounded-xs" style={{ backgroundColor: accent }} />
          </div>
        </div>
      )}

      {/* Mini Hero Layout Silhouette */}
      {heroStyle === 'split_bleed' ? (
        <div className="flex-1 grid grid-cols-12 h-full w-full">
          <div
            className="col-span-6 h-full relative"
            style={{
              background: `linear-gradient(155deg, ${accent}88 0%, #1E293B88 100%)`,
            }}
          >
            <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/35 to-transparent" />
          </div>
          <div className="col-span-6 h-full p-3 flex flex-col justify-center gap-1.5">
            <div className="text-[12px] font-bold leading-none" style={{ fontFamily: titleFont }}>
              Hello
            </div>
            <div className="space-y-1">
              <div className="w-full h-1 rounded-full" style={{ backgroundColor: mutedBg }} />
              <div className="w-4/5 h-1 rounded-full" style={{ backgroundColor: mutedBg }} />
            </div>
            <div className="flex items-center gap-1 pt-0.5">
              {[0, 1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className="w-2.5 h-2.5 rounded-full border"
                  style={{ backgroundColor: `${accent}18`, borderColor: `${accent}44` }}
                />
              ))}
            </div>
            <div
              className="inline-block w-fit px-2 py-0.5 rounded-full text-[6px] font-bold mt-0.5"
              style={{ backgroundColor: accent, color: dark ? '#09090B' : '#FFFFFF' }}
            >
              Get in touch →
            </div>
          </div>
        </div>
      ) : heroStyle === 'avatar_glass' ? (
        <div
          className="flex-1 h-full w-full relative flex flex-col items-center justify-center gap-1.5 p-3 text-center"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${accent}48 0%, ${bg} 78%)`,
          }}
        >
          <div
            className="w-7 h-7 rounded-full border-2 shadow-xs"
            style={{
              background: `linear-gradient(135deg, ${accent}99, #F8FAFC55)`,
              borderColor: 'rgba(255,255,255,0.5)',
            }}
          />
          <div className="text-[10.5px] font-light tracking-wide text-white leading-none">
            Studio Name
          </div>
          <div className="w-20 h-1 rounded-full bg-white/40" />
          <div className="mt-1 px-2 py-1 rounded-full bg-white/15 border border-white/25 flex items-center gap-1 backdrop-blur-xs">
            <span className="px-2 py-0.5 rounded-full bg-white text-slate-900 text-[5.5px] font-bold">
              Book →
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-white/90" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/90" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/90" />
          </div>
        </div>
      ) : heroStyle === 'typo_poster' ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-1.5 text-center relative px-2">
          <div className="w-12 h-0.5 rounded-full opacity-40" style={{ backgroundColor: text }} />
          <div
            className="text-[17px] font-black italic leading-none tracking-tight"
            style={{ fontFamily: titleFont }}
          >
            CRAFT!
          </div>
          <div className="w-24 h-1 rounded-full" style={{ backgroundColor: mutedBg }} />
          <div className="flex items-center gap-1 pt-0.5">
            <span
              className="px-2 py-0.5 text-[6px] font-extrabold uppercase"
              style={{
                backgroundColor: accent,
                color: dark ? '#09090B' : '#FFFFFF',
                boxShadow: `1.5px 1.5px 0 ${text}`,
              }}
            >
              Book Now
            </span>
          </div>
        </div>
      ) : heroStyle === 'editorial_cover' ? (
        <div
          className="flex-1 h-full w-full relative p-3.5 flex flex-col justify-center"
          style={{
            background: `linear-gradient(100deg, #0F172A 0%, #1E293B 45%, ${accent}77 100%)`,
          }}
        >
          <div className="space-y-1 max-w-[66%]">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-white leading-none">
              STUDIO NAME
            </div>
            <div className="text-[6px] font-mono text-white/75 tracking-widest uppercase">
              Creative Direction
            </div>
            <div className="w-5 h-[1.5px] bg-white/55 my-1" />
            <div className="w-20 h-1 rounded-full bg-white/40" />
            <div className="flex items-center gap-1 pt-1">
              <span className="px-1.5 py-0.5 rounded-xs border border-white/45 text-[5.5px] font-bold text-white uppercase">
                Enquire
              </span>
              <span className="w-2 h-2 rounded-full bg-white/70" />
              <span className="w-2 h-2 rounded-full bg-white/70" />
              <span className="w-2 h-2 rounded-full bg-white/70" />
            </div>
          </div>
        </div>
      ) : heroStyle === 'poster' ? (
        <div className="flex-1 mt-1.5 flex flex-col justify-between gap-1 px-0.5">
          <div className="pb-1" style={{ borderBottom: `1px solid ${cardBorder}` }}>
            <div
              className="text-[12px] font-black leading-[0.95] tracking-tight uppercase"
              style={{ fontFamily: titleFont }}
            >
              BOLD CRAFT
            </div>
          </div>
          <div className="flex-1 grid grid-cols-12 gap-1.5 items-end">
            <div className="col-span-5 space-y-1 pb-0.5">
              <div className="w-10 h-1 rounded-full" style={{ backgroundColor: mutedBg }} />
              <div
                className="inline-block px-1.5 py-0.5 text-[6px] font-extrabold uppercase"
                style={{
                  backgroundColor: accent,
                  color: dark ? '#09090B' : '#FFFFFF',
                  boxShadow: cardVisual === 'brutalist' ? `2px 2px 0 ${dark ? '#FFFFFF' : '#09090B'}` : undefined,
                }}
              >
                Book →
              </div>
            </div>
            <div
              className={`col-span-7 h-full max-h-[42px] ${imgRadiusClass}`}
              style={{
                background: mediaTint,
                border: `1.5px solid ${cardBorder}`,
                boxShadow: cardVisual === 'brutalist' ? `2px 2px 0 ${cardBorder}` : undefined,
              }}
            />
          </div>
        </div>
      ) : heroStyle === 'minimal_card' ? (
        <div className="flex-1 mt-1.5 flex flex-col justify-between px-1">
          <div className="pt-1 space-y-1" style={{ borderTop: `1px solid ${cardBorder}` }}>
            <div className="text-[9px] font-medium leading-none" style={{ fontFamily: titleFont }}>
              Calm &amp; Structured
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-7 h-1.5 rounded-xs" style={{ backgroundColor: accent }} />
              <span className="w-9 h-0.5 rounded-full" style={{ backgroundColor: mutedBg }} />
            </div>
          </div>
          <div
            className="w-full h-9 rounded-sm border overflow-hidden mt-1"
            style={{ background: mediaTint, borderColor: cardBorder }}
          />
        </div>
      ) : heroStyle === 'full_bleed' ? (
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
              <div className="text-[9.5px] font-bold leading-none text-white" style={{ fontFamily: titleFont }}>
                Signature Work
              </div>
              <div className="w-16 h-1 rounded-full bg-white/55" />
              <div
                className="inline-block px-1.5 py-0.5 rounded-full text-[6px] font-bold"
                style={{ backgroundColor: accent, color: dark ? '#09090B' : '#FFFFFF' }}
              >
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
            {mono && (
              <div className="inline-flex items-center gap-1 text-[5.5px] font-mono uppercase tracking-widest opacity-85" style={{ color: accent }}>
                <span className="w-1 h-1 rounded-full" style={{ backgroundColor: accent }} />
                ONLINE
              </div>
            )}
            <div
              className={`text-[9.5px] font-bold leading-none ${cardVisual === 'soft_pill' ? 'italic' : ''}`}
              style={{ fontFamily: titleFont }}
            >
              {cardVisual === 'soft_pill' ? '✦ Soft Glow ✦' : 'Bespoke Craft'}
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
              style={{ fontFamily: titleFont }}
            >
              Curated Studio
            </div>
            <div className="w-14 h-1 rounded-full" style={{ backgroundColor: mutedBg }} />
            <div className="inline-block w-9 h-2.5 rounded-full mt-0.5" style={{ backgroundColor: accent }} />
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

      {/* Bottom Mini Card / Rhythm Strip (hidden on full-bleed headerless hero thumbnails so the cover shines) */}
      {!(isEdgeToEdgeHero && navStyle === 'none') && (
        <div className="mt-1.5 pt-1 flex items-center gap-1.5 shrink-0" style={{ borderTop: `1px solid ${cardBorder}` }}>
          {galleryStyle === 'bento' ? (
            <>
              <span className="flex-[2] h-3" style={{ backgroundColor: surface, ...cardExtras }} />
              <span className="flex-1 h-3" style={{ backgroundColor: surface, ...cardExtras }} />
              <span className="flex-1 h-3" style={{ backgroundColor: surface, ...cardExtras }} />
            </>
          ) : galleryStyle === 'staggered' ? (
            <>
              <span className="flex-1 h-3" style={{ backgroundColor: surface, ...cardExtras }} />
              <span className="flex-1 h-2.5 translate-y-0.5" style={{ backgroundColor: surface, ...cardExtras }} />
              <span className="flex-1 h-3" style={{ backgroundColor: surface, ...cardExtras }} />
            </>
          ) : (
            <>
              <span className="flex-1 h-2.5" style={{ backgroundColor: surface, ...cardExtras }} />
              <span className="flex-1 h-2.5" style={{ backgroundColor: surface, ...cardExtras }} />
              <span className="flex-1 h-2.5" style={{ backgroundColor: surface, ...cardExtras }} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
