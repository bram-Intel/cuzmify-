/**
 * CUZMIFY ENGINE PRIMITIVES CSS (v1)
 *
 * Theme-variable-aware styling for interactive primitives and rich blocks across
 * Editorial Atelier, Noir Showcase, Modern Studio, Studio previews, and live sites.
 * Zero external CSS dependencies.
 */

export const ENGINE_PRIMITIVES_CSS = `
  /* ── FAQ / Accordion SVG Chevron Rotation ─────────────────────────────── */
  details.cz-faq-item > summary::-webkit-details-marker,
  [data-cz-accordion] details > summary::-webkit-details-marker {
    display: none;
  }
  details.cz-faq-item > summary,
  [data-cz-accordion] details > summary {
    list-style: none;
    cursor: pointer;
  }
  .cz-faq-chevron-svg,
  [data-cz-accordion] .cz-accordion-chevron {
    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
    transform-origin: center;
    flex-shrink: 0;
  }
  details[open] > summary .cz-faq-chevron-svg,
  details[open] > summary .cz-accordion-chevron {
    transform: rotate(180deg);
  }

  /* ── Social Icon Bar & Pills ──────────────────────────────────────────── */
  .cz-social-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .cz-social-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 8px 14px;
    border-radius: 999px;
    border: 1px solid currentColor;
    border-color: rgba(127, 127, 127, 0.24);
    text-decoration: none;
    color: inherit;
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    transition: transform 0.18s ease, border-color 0.18s ease, opacity 0.18s ease;
  }
  .cz-social-btn:hover {
    transform: translateY(-2px);
    opacity: 0.92;
  }
  .cz-social-btn--icon-only {
    width: 38px;
    height: 38px;
    min-height: 38px;
    padding: 0;
  }

  /* ── Interactive Tabs ([data-cz-tabs]) ────────────────────────────────── */
  [data-cz-tabs] .cz-tab-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 18px;
  }
  [data-cz-tabs] [data-cz-tab] {
    appearance: none;
    border: 1px solid rgba(127, 127, 127, 0.24);
    background: transparent;
    color: inherit;
    padding: 9px 16px;
    border-radius: 999px;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
  }
  [data-cz-tabs] [data-cz-tab].is-active,
  [data-cz-tabs] [data-cz-tab][aria-selected="true"] {
    background: var(--cz-active-accent, var(--cz-accent, var(--cz-ms-primary, var(--cz-noir-accent, #0D5771))));
    border-color: transparent;
    color: #FFFFFF;
  }
  [data-cz-tab-panel][hidden] {
    display: none !important;
  }

  /* ── Category Filter Pills ([data-cz-filter-group]) ───────────────────── */
  .cz-filter-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 20px;
  }
  [data-cz-filter-btn] {
    appearance: none;
    border: 1px solid rgba(127, 127, 127, 0.24);
    background: transparent;
    color: inherit;
    padding: 7px 14px;
    border-radius: 999px;
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
  }
  [data-cz-filter-btn].is-active {
    background: var(--cz-active-accent, var(--cz-accent, var(--cz-ms-primary, var(--cz-noir-accent, #0D5771))));
    border-color: transparent;
    color: #FFFFFF;
  }
  [data-cz-filter-item].is-hidden {
    display: none !important;
  }

  /* ── Before / After Image Comparison Slider ([data-cz-compare]) ───────── */
  [data-cz-compare] {
    --cz-compare-pos: 50%;
    position: relative;
    overflow: hidden;
    border-radius: 18px;
    user-select: none;
    touch-action: pan-y;
    aspect-ratio: 16 / 10;
    max-height: 520px;
    width: 100%;
    background: #111827;
  }
  [data-cz-compare] .cz-compare-img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }
  [data-cz-compare] .cz-compare-before-wrap {
    position: absolute;
    inset: 0;
    clip-path: inset(0 calc(100% - var(--cz-compare-pos)) 0 0);
    pointer-events: none;
  }
  [data-cz-compare] .cz-compare-divider {
    position: absolute;
    top: 0;
    bottom: 0;
    left: var(--cz-compare-pos);
    width: 2px;
    background: #FFFFFF;
    box-shadow: 0 0 12px rgba(0, 0, 0, 0.45);
    transform: translateX(-1px);
    pointer-events: none;
    z-index: 3;
  }
  [data-cz-compare] .cz-compare-handle {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 40px;
    height: 40px;
    border-radius: 999px;
    background: #FFFFFF;
    color: #0F172A;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
  }
  [data-cz-compare] .cz-compare-badge {
    position: absolute;
    bottom: 12px;
    padding: 5px 11px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.72);
    color: #FFFFFF;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    backdrop-filter: blur(6px);
    pointer-events: none;
    z-index: 4;
  }
  [data-cz-compare] .cz-compare-badge--before { left: 12px; }
  [data-cz-compare] .cz-compare-badge--after { right: 12px; }
  [data-cz-compare] input.cz-compare-range {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: ew-resize;
    z-index: 5;
  }

  /* ── Live Countdown Timer ([data-cz-countdown]) ───────────────────────── */
  .cz-countdown-grid {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }
  .cz-countdown-unit {
    min-width: 62px;
    padding: 10px 12px;
    border-radius: 12px;
    border: 1px solid rgba(127, 127, 127, 0.22);
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .cz-countdown-val {
    font-size: 20px;
    font-weight: 800;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  .cz-countdown-lbl {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    opacity: 0.7;
    font-weight: 700;
  }

  /* ── Stats Strip (.cz-stats-grid) ─────────────────────────────────────── */
  .cz-stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 14px;
  }
  .cz-stat-card {
    padding: 20px 18px;
    border-radius: 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  /* ── Scroll-Snap Carousel ([data-cz-carousel]) ────────────────────────── */
  [data-cz-carousel] {
    position: relative;
  }
  [data-cz-carousel-track] {
    display: flex;
    gap: 16px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    padding-bottom: 4px;
  }
  [data-cz-carousel-track]::-webkit-scrollbar {
    display: none;
  }
  [data-cz-carousel-track] > * {
    scroll-snap-align: start;
    flex-shrink: 0;
  }

  /* ── Copy-to-Clipboard Button ([data-cz-copy]) ────────────────────────── */
  [data-cz-copy] {
    cursor: pointer;
    transition: opacity 0.18s ease, transform 0.18s ease;
  }
  [data-cz-copy].is-copied {
    opacity: 0.85;
  }

  /* ── Slide-Out Drawer ([data-cz-drawer]) ──────────────────────────────── */
  [data-cz-drawer] {
    display: none;
  }
  [data-cz-drawer].is-open {
    display: block;
  }

  /* ── Ticker / Film Strip (.cz-ticker-strip) ───────────────────────────── */
  .cz-ticker-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 10px 18px;
    padding: 14px 20px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }
  .cz-ticker-sep {
    opacity: 0.45;
  }

  /* ── Numbered Process Steps (.cz-process-grid) ────────────────────────── */
  .cz-process-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 16px;
  }
  .cz-process-step {
    padding: 22px 20px;
    border-radius: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    transition: transform 0.22s ease, border-color 0.22s ease;
  }
  .cz-process-step:hover {
    transform: translateY(-2px);
  }
  .cz-process-num {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.16em;
    font-variant-numeric: tabular-nums;
  }

  /* ── Floating WhatsApp Quick-Book Pill (.cz-floating-wa) ──────────────── */
  .cz-floating-wa {
    position: fixed;
    bottom: 22px;
    z-index: 60;
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 12px 18px;
    border-radius: 999px;
    background: #25D366;
    color: #062111;
    font-size: 13px;
    font-weight: 800;
    text-decoration: none;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  .cz-floating-wa:hover {
    transform: translateY(-2px) scale(1.02);
    box-shadow: 0 14px 34px rgba(37, 211, 102, 0.35);
  }
  .cz-floating-wa--right { right: 20px; }
  .cz-floating-wa--left { left: 20px; }

  /* ── Universal LEGO Blocks: Split Feature & Media Embed ───────────────── */
  .cz-split-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 28px;
    align-items: center;
  }
  @media (min-width: 768px) {
    .cz-split-grid {
      grid-template-columns: 1fr 1fr;
      gap: 44px;
    }
    .cz-split-grid--media-right .cz-split-media {
      order: 2;
    }
  }
  .cz-split-media img,
  .cz-split-media video {
    width: 100%;
    height: auto;
    max-height: 520px;
    object-fit: cover;
    border-radius: 18px;
    display: block;
  }
  .cz-media-embed-frame {
    position: relative;
    width: 100%;
    border-radius: 18px;
    overflow: hidden;
    background: #0F172A;
  }
  .cz-media-embed-frame iframe,
  .cz-media-embed-frame video,
  .cz-media-embed-frame img {
    width: 100%;
    height: 100%;
    border: 0;
    object-fit: cover;
    display: block;
  }

  /* ── Responsive Multi-Page Navbar (Container + Viewport Aware) ────────── */
  .cz-navbar {
    container-type: inline-size;
  }
  .cz-nav-pages {
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .cz-nav-page-link {
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
    opacity: 0.78;
    transition: opacity 0.16s ease, color 0.16s ease;
  }
  .cz-nav-page-link:hover,
  .cz-nav-page-link.is-active {
    opacity: 1;
  }
  .cz-nav-mobile-only {
    display: none;
  }
  .cz-nav-inner--centered {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 12px;
  }
  @media (max-width: 767px) {
    .cz-nav-desktop-only {
      display: none !important;
    }
    .cz-nav-mobile-only {
      display: inline-flex !important;
    }
    .cz-nav-inner--centered {
      display: flex !important;
      justify-content: space-between;
    }
  }
  @container (max-width: 640px) {
    .cz-nav-desktop-only {
      display: none !important;
    }
    .cz-nav-mobile-only {
      display: inline-flex !important;
    }
    .cz-nav-inner--centered {
      display: flex !important;
      justify-content: space-between;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .cz-process-step,
    .cz-floating-wa {
      transition: none;
    }
  }
`;
