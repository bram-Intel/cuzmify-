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
  @container cz-site (min-width: 768px) {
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
    aspect-ratio: 4 / 3;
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
  @container cz-site (max-width: 767px) {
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

  /* ── Organic Flow & Living Cinema Architecture ────────────────────────── */
  .cz-flow-band {
    position: relative;
    z-index: 2;
  }
  .cz-flow-band > section {
    border-top: none !important;
    border-bottom: none !important;
  }
  .cz-flow-bridge {
    position: relative;
    display: block;
    width: 100%;
    height: clamp(34px, 5.2cqw, 76px);
    overflow: hidden;
    line-height: 0;
    pointer-events: none;
    user-select: none;
    margin-top: -1px;
    margin-bottom: -1px;
    z-index: 3;
  }
  .cz-flow-bridge svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .cz-flow-glow-seam {
    position: relative;
    height: 2px;
    width: 100%;
    pointer-events: none;
    z-index: 3;
  }
  .cz-flow-glow-seam::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(88%, 820px);
    height: 110px;
    border-radius: 9999px;
    background: radial-gradient(ellipse at center, var(--cz-flow-accent-glow, rgba(245, 158, 11, 0.16)) 0%, transparent 70%);
    filter: blur(18px);
    pointer-events: none;
  }

  /* ── 4 Real Hero Architectures ────────────────────────────────────────── */
  .cz-hero-cinema {
    position: relative;
    min-height: clamp(540px, 80vh, 780px);
    display: flex;
    align-items: flex-end;
    overflow: hidden;
    padding: 96px 0 72px;
  }
  .cz-hero-cinema-media {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    z-index: 0;
    transform: scale(1.03);
    transition: transform 1.2s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .cz-hero-cinema:hover .cz-hero-cinema-media {
    transform: scale(1.06);
  }
  .cz-hero-cinema-scrim {
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
  }
  .cz-hero-cinema-content {
    position: relative;
    z-index: 2;
    width: 100%;
  }
  .cz-hero-scroll-cue {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-top: 28px;
    font-size: 11px;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    opacity: 0.72;
    text-decoration: none;
    transition: opacity 0.2s ease, transform 0.2s ease;
  }
  .cz-hero-scroll-cue:hover {
    opacity: 1;
    transform: translateY(2px);
  }
  .cz-hero-scroll-line {
    display: inline-block;
    width: 28px;
    height: 1px;
    background: currentColor;
    opacity: 0.6;
  }
  .cz-hero-centered-stage {
    padding: 64px 0 48px;
    text-align: center;
  }
  .cz-hero-centered-frame {
    margin: 38px auto 0;
    max-width: 1020px;
    border-radius: 26px;
    overflow: hidden;
    position: relative;
    box-shadow: 0 32px 80px -24px rgba(0, 0, 0, 0.45);
  }
  .cz-hero-asym-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 32px;
    align-items: center;
    padding: 56px 0 56px;
  }
  @container cz-site (min-width: 768px) {
    .cz-hero-asym-grid {
      grid-template-columns: 1.18fr 0.82fr;
      gap: 52px;
      padding: 76px 0 68px;
    }
  }
  .cz-hero-asym-media-wrap {
    position: relative;
  }
  .cz-hero-float-badge {
    position: absolute;
    left: 16px;
    bottom: 16px;
    padding: 8px 14px;
    border-radius: 999px;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    pointer-events: none;
  }

  /* ── Non-Blocky Editorial Galleries (Bento / Staggered / Filmstrip) ───── */
  .cz-gallery-tile {
    border: none;
    padding: 0;
    overflow: hidden;
    cursor: pointer;
    position: relative;
    display: block;
    width: 100%;
    border-radius: var(--cz-gallery-radius, 18px);
    aspect-ratio: var(--cz-gallery-aspect, 3 / 4);
    transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.55s ease;
  }
  .cz-gallery-tile img,
  .cz-gallery-tile video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .cz-gallery-tile:hover img,
  .cz-gallery-tile:hover video {
    transform: scale(1.055);
  }
  .cz-gallery-caption {
    position: absolute;
    inset-inline: 0;
    bottom: 0;
    padding: 28px 16px 14px;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.72), transparent);
    color: #FFFFFF;
    font-size: 12px;
    font-weight: 600;
    text-align: left;
    opacity: 0;
    transform: translateY(6px);
    transition: opacity 0.35s ease, transform 0.35s ease;
    pointer-events: none;
  }
  .cz-gallery-tile:hover .cz-gallery-caption {
    opacity: 1;
    transform: translateY(0);
  }

  .cz-gallery--bento {
    display: grid !important;
    grid-template-columns: repeat(2, 1fr) !important;
    gap: 14px !important;
  }
  .cz-gallery--bento .cz-gallery-tile {
    border-radius: 22px;
    aspect-ratio: 4 / 5;
  }
  .cz-gallery--bento .cz-gallery-tile:first-child {
    grid-column: span 2;
    aspect-ratio: 16 / 10;
  }
  @container cz-site (min-width: 768px) {
    .cz-gallery--bento {
      grid-template-columns: repeat(4, 1fr) !important;
      grid-auto-rows: 220px;
      gap: 18px !important;
    }
    .cz-gallery--bento .cz-gallery-tile {
      aspect-ratio: auto;
      height: 100%;
    }
    .cz-gallery--bento .cz-gallery-tile:first-child {
      grid-column: span 2;
      grid-row: span 2;
      aspect-ratio: auto;
    }
    .cz-gallery--bento .cz-gallery-tile:nth-child(4n + 4) {
      grid-column: span 2;
    }
  }

  .cz-gallery--staggered {
    display: grid !important;
    grid-template-columns: repeat(2, 1fr) !important;
    gap: 14px !important;
    padding-bottom: 24px;
  }
  .cz-gallery--staggered .cz-gallery-tile {
    border-radius: 22px;
  }
  @container cz-site (min-width: 768px) {
    .cz-gallery--staggered {
      grid-template-columns: repeat(3, 1fr) !important;
      gap: 24px !important;
      padding-bottom: 42px;
    }
    .cz-gallery--staggered .cz-gallery-tile:nth-child(3n + 2) {
      transform: translateY(34px);
    }
    .cz-gallery--staggered .cz-gallery-tile:nth-child(3n + 2):hover {
      transform: translateY(28px);
    }
    .cz-gallery--staggered .cz-gallery-tile:hover {
      transform: translateY(-6px);
      box-shadow: 0 24px 56px -18px rgba(0, 0, 0, 0.35);
    }
  }

  .cz-gallery--filmstrip {
    display: flex !important;
    gap: 18px !important;
    overflow-x: auto !important;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    padding: 6px 2px 18px;
    scrollbar-width: none;
  }
  .cz-gallery--filmstrip::-webkit-scrollbar {
    display: none;
  }
  .cz-gallery--filmstrip .cz-gallery-tile {
    flex: 0 0 min(78cqw, 340px);
    scroll-snap-align: start;
    border-radius: 24px;
    aspect-ratio: 4 / 5;
  }

  .cz-gallery--list {
    display: flex !important;
    flex-direction: column !important;
    gap: 16px !important;
  }
  .cz-gallery--list .cz-gallery-tile {
    display: grid;
    grid-template-columns: 1fr;
    aspect-ratio: auto !important;
    border-radius: 20px;
    overflow: hidden;
    text-align: left;
  }
  .cz-gallery--list .cz-gallery-tile img,
  .cz-gallery--list .cz-gallery-tile video {
    aspect-ratio: 16 / 10;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  @container cz-site (min-width: 640px) {
    .cz-gallery--list .cz-gallery-tile {
      grid-template-columns: minmax(220px, 340px) 1fr;
      align-items: center;
    }
    .cz-gallery--list .cz-gallery-tile img,
    .cz-gallery--list .cz-gallery-tile video {
      aspect-ratio: 4 / 3;
    }
  }
  .cz-gallery--list .cz-gallery-list-meta {
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  /* ── Per-Section Size / Density Scale (compact | normal | large) ──────── */
  section[data-cz-size="compact"] {
    padding-top: 34px !important;
    padding-bottom: 34px !important;
  }
  section[data-cz-size="large"] {
    padding-top: 84px !important;
    padding-bottom: 84px !important;
  }

  /* Gallery / Portfolio size scale */
  section[data-cuzmify-type="gallery"][data-cz-size="compact"] .gallery-grid {
    max-width: 820px;
    margin-left: auto;
    margin-right: auto;
    gap: 10px !important;
  }
  section[data-cuzmify-type="gallery"][data-cz-size="compact"] .cz-gallery-tile {
    max-height: 220px;
    border-radius: 14px;
  }
  section[data-cuzmify-type="gallery"][data-cz-size="compact"] .cz-gallery--filmstrip .cz-gallery-tile {
    flex: 0 0 min(56cqw, 220px);
  }
  section[data-cuzmify-type="gallery"][data-cz-size="compact"] .cz-gallery--list .cz-gallery-tile {
    max-height: none;
  }
  @container cz-site (min-width: 640px) {
    section[data-cuzmify-type="gallery"][data-cz-size="compact"] .cz-gallery--list .cz-gallery-tile {
      grid-template-columns: minmax(140px, 210px) 1fr;
    }
  }
  section[data-cuzmify-type="gallery"][data-cz-size="large"] .gallery-grid {
    gap: 24px !important;
  }
  section[data-cuzmify-type="gallery"][data-cz-size="large"] .cz-gallery--filmstrip .cz-gallery-tile {
    flex: 0 0 min(86cqw, 440px);
  }

  /* Services card grid base + size scale */
  .cz-services-cards {
    display: grid;
    grid-template-columns: 1fr;
    gap: 16px;
  }
  .cz-services-cards .cz-service-card {
    min-width: 0;
    box-sizing: border-box;
  }
  @container cz-site (min-width: 640px) {
    .cz-services-cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
    }
  }
  @container cz-site (min-width: 900px) {
    section[data-cuzmify-type="services"][data-cz-size="compact"] .cz-services-cards {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] .services-grid {
    gap: 12px !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] .cz-services-cards .cz-service-card {
    width: 100%;
    padding: 13px 14px !important;
    border-radius: 14px !important;
    gap: 10px !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] .cz-service-media-wrap {
    aspect-ratio: auto !important;
    height: 120px !important;
    margin-bottom: 10px !important;
    border-radius: 10px !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] .cz-service-row {
    padding: 12px 0 !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] .cz-service-card {
    padding: 12px 14px !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] h3[data-cuzmify-field="service-name"] {
    font-size: 0.98rem !important;
    line-height: 1.25 !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] [data-cuzmify-field="service-description"] {
    font-size: 12px !important;
    line-height: 1.45 !important;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] [data-cuzmify-field="service-price"] {
    font-size: 0.95rem !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] [data-cuzmify-field="service-item-cta"] {
    padding: 6px 12px !important;
    font-size: 11px !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="compact"] img[data-cuzmify-img-role="service"],
  section[data-cuzmify-type="services"][data-cz-size="compact"] video[data-cuzmify-img-role="service"] {
    max-height: 120px !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="large"] .cz-service-row {
    padding: 32px 0 !important;
  }
  section[data-cuzmify-type="services"][data-cz-size="large"] .cz-service-card {
    padding: 28px !important;
  }

  /* Products size scale */
  section[data-cuzmify-type="products"][data-cz-size="compact"] .cz-products-grid {
    gap: 12px !important;
  }
  section[data-cuzmify-type="products"][data-cz-size="compact"] [data-cuzmify-target-id] {
    padding: 12px !important;
    border-radius: 14px !important;
  }
  section[data-cuzmify-type="products"][data-cz-size="compact"] img[data-cuzmify-img-role="product"] {
    max-height: 145px !important;
  }
  section[data-cuzmify-type="products"][data-cz-size="large"] [data-cuzmify-target-id] {
    padding: 24px !important;
  }

  /* Testimonials size scale */
  section[data-cuzmify-type="testimonials"][data-cz-size="compact"] .cz-testimonial-card {
    padding: 14px 16px !important;
    gap: 8px !important;
  }
  section[data-cuzmify-type="testimonials"][data-cz-size="compact"] .cz-testimonial-card p {
    font-size: 13px !important;
    line-height: 1.5 !important;
  }
  section[data-cuzmify-type="testimonials"][data-cz-size="large"] .cz-testimonial-card {
    padding: 28px !important;
  }
  section[data-cuzmify-type="testimonials"][data-cz-size="large"] .cz-testimonial-card p {
    font-size: 16px !important;
  }

  /* FAQ size scale */
  section[data-cuzmify-type="faq"][data-cz-size="compact"] .cz-faq-item {
    padding: 11px 15px !important;
  }
  section[data-cuzmify-type="faq"][data-cz-size="compact"] .cz-faq-summary {
    font-size: 13.5px !important;
  }
  section[data-cuzmify-type="faq"][data-cz-size="large"] .cz-faq-item {
    padding: 20px 24px !important;
  }

  /* Booking form size scale */
  section[data-cuzmify-type="booking"][data-cz-size="compact"] > div {
    max-width: 500px !important;
  }
  section[data-cuzmify-type="booking"][data-cz-size="compact"] .cz-booking-shell {
    padding: 20px 18px !important;
  }
  section[data-cuzmify-type="booking"][data-cz-size="large"] > div {
    max-width: 760px !important;
  }
  section[data-cuzmify-type="booking"][data-cz-size="large"] .cz-booking-shell {
    padding: 36px 32px !important;
  }

  /* Custom sections size scale (Before/After, Countdown, Split, Cards, Stats, Tabs, Embed) */
  section[data-cuzmify-type="custom-section"][data-cz-size="compact"] > div {
    max-width: 760px !important;
  }
  section[data-cuzmify-type="custom-section"][data-cz-size="compact"] [data-cz-compare] {
    max-height: 340px !important;
  }
  section[data-cuzmify-type="custom-section"][data-cz-size="compact"] .cz-countdown-unit {
    min-width: 50px !important;
    padding: 7px 9px !important;
  }
  section[data-cuzmify-type="custom-section"][data-cz-size="compact"] .cz-countdown-val {
    font-size: 18px !important;
  }
  section[data-cuzmify-type="custom-section"][data-cz-size="large"] [data-cz-compare] {
    max-height: 620px !important;
  }

  /* ── Sculptural Card Styles (glass / elevated / editorial) ────────────── */
  [data-cz-card-style="glass"] .cz-service-card,
  [data-cz-card-style="glass"] .cz-testimonial-card,
  [data-cz-card-style="glass"] .cz-faq-item,
  [data-cz-card-style="glass"] .cz-product-card,
  [data-cz-card-style="glass"] .cz-process-step,
  [data-cz-card-style="glass"] .cz-stat-card,
  [data-cz-card-style="glass"] .cz-custom-card,
  [data-cz-card-style="glass"] .cz-booking-shell {
    background: linear-gradient(155deg, rgba(255, 255, 255, 0.085), rgba(255, 255, 255, 0.025)) !important;
    backdrop-filter: blur(20px) saturate(135%);
    -webkit-backdrop-filter: blur(20px) saturate(135%);
    border: 1px solid rgba(255, 255, 255, 0.14) !important;
    border-radius: 24px !important;
    box-shadow: 0 18px 46px -22px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.14);
    transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.35s ease, box-shadow 0.45s ease;
  }
  [data-cz-theme-mode="light"][data-cz-card-style="glass"] .cz-service-card,
  [data-cz-theme-mode="light"][data-cz-card-style="glass"] .cz-testimonial-card,
  [data-cz-theme-mode="light"][data-cz-card-style="glass"] .cz-faq-item,
  [data-cz-theme-mode="light"][data-cz-card-style="glass"] .cz-product-card,
  [data-cz-theme-mode="light"][data-cz-card-style="glass"] .cz-process-step,
  [data-cz-theme-mode="light"][data-cz-card-style="glass"] .cz-stat-card,
  [data-cz-theme-mode="light"][data-cz-card-style="glass"] .cz-custom-card,
  [data-cz-theme-mode="light"][data-cz-card-style="glass"] .cz-booking-shell {
    background: linear-gradient(155deg, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.48)) !important;
    border: 1px solid rgba(15, 23, 42, 0.08) !important;
    box-shadow: 0 18px 44px -22px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  }
  [data-cz-card-style="glass"] .cz-service-card:hover,
  [data-cz-card-style="glass"] .cz-product-card:hover,
  [data-cz-card-style="glass"] .cz-process-step:hover,
  [data-cz-card-style="glass"] .cz-custom-card:hover {
    transform: translateY(-5px);
  }

  [data-cz-card-style="elevated"] .cz-service-card,
  [data-cz-card-style="elevated"] .cz-testimonial-card,
  [data-cz-card-style="elevated"] .cz-faq-item,
  [data-cz-card-style="elevated"] .cz-product-card,
  [data-cz-card-style="elevated"] .cz-process-step,
  [data-cz-card-style="elevated"] .cz-stat-card,
  [data-cz-card-style="elevated"] .cz-custom-card,
  [data-cz-card-style="elevated"] .cz-booking-shell {
    border-radius: 24px !important;
    box-shadow: 0 22px 54px -24px rgba(0, 0, 0, 0.36);
    transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.42s ease;
  }
  [data-cz-card-style="elevated"] .cz-service-card:hover,
  [data-cz-card-style="elevated"] .cz-product-card:hover,
  [data-cz-card-style="elevated"] .cz-process-step:hover,
  [data-cz-card-style="elevated"] .cz-custom-card:hover {
    transform: translateY(-5px);
    box-shadow: 0 30px 66px -22px rgba(0, 0, 0, 0.45);
  }

  [data-cz-card-style="editorial"] .cz-service-card,
  [data-cz-card-style="editorial"] .cz-testimonial-card,
  [data-cz-card-style="editorial"] .cz-faq-item,
  [data-cz-card-style="editorial"] .cz-process-step,
  [data-cz-card-style="editorial"] .cz-custom-card {
    background: transparent !important;
    border-left: none !important;
    border-right: none !important;
    border-radius: 0 !important;
  }

  /* Neo-Brutalist Artistic Archetype */
  [data-cz-card-style="brutalist"] .cz-service-card,
  [data-cz-card-style="brutalist"] .cz-testimonial-card,
  [data-cz-card-style="brutalist"] .cz-faq-item,
  [data-cz-card-style="brutalist"] .cz-product-card,
  [data-cz-card-style="brutalist"] .cz-process-step,
  [data-cz-card-style="brutalist"] .cz-stat-card,
  [data-cz-card-style="brutalist"] .cz-custom-card,
  [data-cz-card-style="brutalist"] .cz-booking-shell,
  [data-cz-card-style="brutalist"] .cz-hero-media {
    border-radius: 2px !important;
    border: 2px solid currentColor !important;
    box-shadow: 5px 5px 0 currentColor !important;
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }
  [data-cz-theme-mode="dark"][data-cz-card-style="brutalist"] .cz-service-card,
  [data-cz-theme-mode="dark"][data-cz-card-style="brutalist"] .cz-product-card,
  [data-cz-theme-mode="dark"][data-cz-card-style="brutalist"] .cz-custom-card,
  [data-cz-theme-mode="dark"][data-cz-card-style="brutalist"] .cz-booking-shell,
  [data-cz-theme-mode="dark"][data-cz-card-style="brutalist"] .cz-hero-media {
    border-color: var(--cz-noir-accent, #BEF264) !important;
    box-shadow: 5px 5px 0 var(--cz-noir-accent, #BEF264) !important;
  }
  [data-cz-card-style="brutalist"] .cz-service-card:hover,
  [data-cz-card-style="brutalist"] .cz-product-card:hover,
  [data-cz-card-style="brutalist"] .cz-custom-card:hover {
    transform: translate(-2px, -2px);
    box-shadow: 7px 7px 0 currentColor !important;
  }
  [data-cz-card-style="brutalist"] a[href="#booking"],
  [data-cz-card-style="brutalist"] .cz-submit-btn {
    border-radius: 2px !important;
    box-shadow: 4px 4px 0 rgba(0, 0, 0, 0.85);
  }

  /* Dreamy Soft-Pill / Girly Luxe Archetype */
  [data-cz-card-style="soft_pill"] .cz-service-card,
  [data-cz-card-style="soft_pill"] .cz-testimonial-card,
  [data-cz-card-style="soft_pill"] .cz-faq-item,
  [data-cz-card-style="soft_pill"] .cz-product-card,
  [data-cz-card-style="soft_pill"] .cz-process-step,
  [data-cz-card-style="soft_pill"] .cz-stat-card,
  [data-cz-card-style="soft_pill"] .cz-custom-card,
  [data-cz-card-style="soft_pill"] .cz-booking-shell {
    border-radius: 28px !important;
    background: color-mix(in srgb, var(--cz-surface, #FFFFFF) 86%, transparent) !important;
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid color-mix(in srgb, var(--cz-accent, #C95B7A) 22%, transparent) !important;
    box-shadow: 0 14px 36px -18px color-mix(in srgb, var(--cz-accent, #C95B7A) 32%, transparent);
    transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease;
  }
  [data-cz-card-style="soft_pill"] .cz-service-card:hover,
  [data-cz-card-style="soft_pill"] .cz-product-card:hover,
  [data-cz-card-style="soft_pill"] .cz-custom-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 22px 44px -18px color-mix(in srgb, var(--cz-accent, #C95B7A) 42%, transparent);
  }

  /* Luxury Double-Hairline Framed Archetype */
  [data-cz-card-style="framed"] .cz-service-card,
  [data-cz-card-style="framed"] .cz-testimonial-card,
  [data-cz-card-style="framed"] .cz-product-card,
  [data-cz-card-style="framed"] .cz-process-step,
  [data-cz-card-style="framed"] .cz-custom-card,
  [data-cz-card-style="framed"] .cz-booking-shell {
    border-radius: 6px !important;
    outline: 1px solid color-mix(in srgb, var(--cz-noir-accent, var(--cz-accent, #D6AF66)) 28%, transparent);
    outline-offset: -7px;
  }

  /* Executive Corporate Archetype */
  [data-cz-card-style="corporate"] .cz-service-card,
  [data-cz-card-style="corporate"] .cz-testimonial-card,
  [data-cz-card-style="corporate"] .cz-product-card,
  [data-cz-card-style="corporate"] .cz-process-step,
  [data-cz-card-style="corporate"] .cz-stat-card,
  [data-cz-card-style="corporate"] .cz-custom-card {
    border-radius: 10px !important;
    border-left: 3px solid var(--cz-ms-primary, var(--cz-accent, #1E40AF)) !important;
    box-shadow: 0 4px 18px -6px rgba(15, 23, 42, 0.08);
    transition: transform 0.22s ease, box-shadow 0.22s ease;
  }
  [data-cz-card-style="corporate"] .cz-service-card:hover,
  [data-cz-card-style="corporate"] .cz-product-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 12px 26px -8px rgba(15, 23, 42, 0.14);
  }

  /* ── Distinct Pure-CSS Canvas Textures (0 KB assets) ──────────────────── */
  [data-cz-pattern="tech_grid"] {
    background-image:
      linear-gradient(to right, rgba(56, 189, 248, 0.075) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(56, 189, 248, 0.075) 1px, transparent 1px),
      radial-gradient(ellipse 75% 45% at 50% 0%, rgba(56, 189, 248, 0.14), transparent 70%);
    background-size: 36px 36px, 36px 36px, 100% 100%;
  }
  [data-cz-pattern="dot_matrix"] {
    background-image: radial-gradient(rgba(15, 23, 42, 0.13) 1px, transparent 1px);
    background-size: 22px 22px;
  }
  [data-cz-theme-mode="dark"][data-cz-pattern="dot_matrix"] {
    background-image: radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px);
    background-size: 22px 22px;
  }
  [data-cz-pattern="silk_mesh"] {
    background-image:
      radial-gradient(ellipse 68% 44% at 14% 8%, color-mix(in srgb, var(--cz-accent, #C95B7A) 15%, transparent), transparent 65%),
      radial-gradient(ellipse 56% 40% at 88% 24%, color-mix(in srgb, var(--cz-accent, #C95B7A) 11%, transparent), transparent 68%),
      radial-gradient(ellipse 60% 38% at 50% 85%, color-mix(in srgb, var(--cz-accent, #C95B7A) 9%, transparent), transparent 70%);
  }
  [data-cz-pattern="editorial_lines"] {
    background-image: linear-gradient(
      to right,
      transparent 0%,
      transparent calc(25% - 0.5px),
      rgba(127, 127, 127, 0.06) 25%,
      transparent calc(25% + 0.5px),
      transparent calc(50% - 0.5px),
      rgba(127, 127, 127, 0.06) 50%,
      transparent calc(50% + 0.5px),
      transparent calc(75% - 0.5px),
      rgba(127, 127, 127, 0.06) 75%,
      transparent calc(75% + 0.5px)
    );
  }
  [data-cz-pattern="wave_lines"] {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='110' viewBox='0 0 220 110'%3E%3Cpath d='M0 55 Q55 10 110 55 T220 55' fill='none' stroke='%2364748b' stroke-opacity='0.09' stroke-width='1.2'/%3E%3C/svg%3E");
    background-size: 220px 110px;
  }
  [data-cz-theme-mode="dark"][data-cz-pattern="wave_lines"] {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='110' viewBox='0 0 220 110'%3E%3Cpath d='M0 55 Q55 10 110 55 T220 55' fill='none' stroke='%23ffffff' stroke-opacity='0.07' stroke-width='1.2'/%3E%3C/svg%3E");
    background-size: 220px 110px;
  }
  [data-cz-pattern="iso_grid"] {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='112' viewBox='0 0 96 112'%3E%3Cpath d='M48 0 L96 28 L96 84 L48 112 L0 84 L0 28 Z M48 0 L48 56 M48 56 L96 84 M48 56 L0 84' fill='none' stroke='%2364748b' stroke-opacity='0.08' stroke-width='1'/%3E%3C/svg%3E");
    background-size: 96px 112px;
  }
  [data-cz-theme-mode="dark"][data-cz-pattern="iso_grid"] {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='112' viewBox='0 0 96 112'%3E%3Cpath d='M48 0 L96 28 L96 84 L48 112 L0 84 L0 28 Z M48 0 L48 56 M48 56 L96 84 M48 56 L0 84' fill='none' stroke='%23ffffff' stroke-opacity='0.075' stroke-width='1'/%3E%3C/svg%3E");
    background-size: 96px 112px;
  }

  /* ── New Hero Architectures (Zen Minimal & Artistic Poster) ───────────── */
  .cz-hero-minimal {
    padding: 72px 0 44px;
  }
  .cz-hero-minimal-top {
    border-top: 1px solid currentColor;
    border-top-color: rgba(127, 127, 127, 0.22);
    padding-top: 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .cz-hero-poster {
    padding: 52px 0 56px;
  }
  .cz-hero-poster-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 28px;
    align-items: end;
    margin-top: 26px;
  }
  @container cz-site (min-width: 768px) {
    .cz-hero-poster-grid {
      grid-template-columns: 0.92fr 1.08fr;
      gap: 44px;
    }
  }

  /* ── Full-Viewport Structural Hero Shells (Split Bleed, Avatar Glass, Typo Poster, Editorial Cover) ── */
  .cz-hero-split-bleed {
    display: grid;
    grid-template-columns: 1fr;
    min-height: min(88vh, 780px);
    width: 100%;
    position: relative;
  }
  .cz-hero-split-bleed-media {
    position: relative;
    min-height: 44vh;
    width: 100%;
    overflow: hidden;
    border-radius: 0 !important;
  }
  .cz-hero-split-bleed-framed {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: clamp(32px, 6cqw, 72px) clamp(24px, 5cqw, 56px);
    box-sizing: border-box;
    width: 100%;
  }
  .cz-hero-split-bleed-media img,
  .cz-hero-split-bleed-media video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    position: absolute;
    inset: 0;
  }
  .cz-hero-split-bleed-content {
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: clamp(36px, 6cqw, 88px) clamp(24px, 6cqw, 80px);
    gap: 20px;
    position: relative;
  }
  @container cz-site (min-width: 768px) {
    .cz-hero-split-bleed {
      grid-template-columns: 1fr 1fr;
      min-height: min(92vh, 840px);
    }
    .cz-hero-split-bleed-media {
      min-height: 100%;
    }
  }
  .cz-hero-circle-social {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 42px;
    height: 42px;
    border-radius: 999px;
    text-decoration: none;
    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease, background-color 0.2s ease;
  }
  .cz-hero-circle-social:hover {
    transform: translateY(-2px) scale(1.05);
  }

  .cz-hero-avatar-glass {
    position: relative;
    min-height: min(90vh, 800px);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    padding: clamp(56px, 9cqw, 100px) clamp(20px, 5cqw, 48px);
    text-align: center;
  }
  .cz-hero-avatar-glass-bg {
    position: absolute;
    inset: -24px;
    width: calc(100% + 48px);
    height: calc(100% + 48px);
    object-fit: cover;
    filter: blur(18px) saturate(1.1);
    transform: scale(1.06);
    z-index: 0;
  }
  .cz-avatar-glass-dock {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.13);
    border: 1px solid rgba(255, 255, 255, 0.26);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 24px 48px -20px rgba(0, 0, 0, 0.45);
  }
  @container cz-site (max-width: 520px) {
    .cz-avatar-glass-dock {
      border-radius: 26px;
      padding: 12px;
      width: 100%;
      max-width: 340px;
    }
  }

  .cz-hero-typo-poster {
    position: relative;
    min-height: min(82vh, 720px);
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    overflow: hidden;
    padding: clamp(68px, 11cqw, 128px) clamp(20px, 5cqw, 48px);
  }

  .cz-hero-editorial-cover {
    position: relative;
    min-height: min(90vh, 820px);
    display: flex;
    align-items: center;
    overflow: hidden;
    padding: clamp(64px, 10cqw, 120px) 0;
  }
  .cz-hero-editorial-cover-media {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 25%;
    z-index: 0;
  }
  .cz-tech-status-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    display: inline-block;
    box-shadow: 0 0 10px currentColor;
  }
  .cz-menu-dotted-line {
    flex: 1 1 28px;
    border-bottom: 1.5px dotted rgba(127, 127, 127, 0.35);
    margin: 0 10px;
    min-width: 24px;
    align-self: center;
  }
  @container cz-site (max-width: 639px) {
    .cz-products-grid[data-cz-mobile-cols="1"] {
      grid-template-columns: 1fr !important;
    }
    .cz-products-grid[data-cz-mobile-cols="2"] {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      gap: 10px !important;
    }
  }

  /* ── Living Cinema Ambient Motion ─────────────────────────────────────── */
  .cz-ambient-stage {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 0;
  }
  .cz-ambient-orb {
    position: absolute;
    border-radius: 9999px;
    filter: blur(90px);
    opacity: 0.22;
    will-change: transform;
  }
  .cz-ambient-orb--a {
    width: min(56cqw, 560px);
    height: min(56cqw, 560px);
    top: -12%;
    left: -8%;
    animation: czOrbFloatA 18s ease-in-out infinite alternate;
  }
  .cz-ambient-orb--b {
    width: min(48cqw, 480px);
    height: min(48cqw, 480px);
    bottom: 8%;
    right: -10%;
    opacity: 0.16;
    animation: czOrbFloatB 22s ease-in-out infinite alternate;
  }
  @keyframes czOrbFloatA {
    0% { transform: translate3d(0, 0, 0) scale(1); }
    100% { transform: translate3d(6%, 8%, 0) scale(1.12); }
  }
  @keyframes czOrbFloatB {
    0% { transform: translate3d(0, 0, 0) scale(1.06); }
    100% { transform: translate3d(-7%, -6%, 0) scale(0.94); }
  }

  /* ── Bespoke AI Layout Stage Safety Net ───────────────────────────────── */
  .cz-bespoke-stage {
    position: relative;
    width: 100%;
    max-width: 100%;
    overflow-x: clip;
    box-sizing: border-box;
  }
  .cz-bespoke-stage *,
  .cz-bespoke-stage *::before,
  .cz-bespoke-stage *::after {
    box-sizing: border-box;
  }
  .cz-bespoke-stage img,
  .cz-bespoke-stage video,
  .cz-bespoke-stage svg {
    max-width: 100%;
  }
  .cz-bespoke-wa-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 13px 24px;
    border-radius: 999px;
    background: #25D366;
    color: #052E16;
    font-size: 13px;
    font-weight: 800;
    text-decoration: none;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  .cz-bespoke-wa-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 12px 28px -8px rgba(37, 211, 102, 0.45);
  }
  .cz-bespoke-media-placeholder {
    width: 100%;
    min-height: 220px;
    border-radius: 18px;
    border: 1px dashed rgba(148, 163, 184, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    opacity: 0.7;
    padding: 16px;
    text-align: center;
  }

  @keyframes czHeroKenBurns {
    0% { transform: scale(1.01); }
    100% { transform: scale(1.075); }
  }
  .cz-hero-slideshow {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  .cz-hero-slideshow--bg {
    position: absolute;
    inset: 0;
    z-index: 0;
  }
  .cz-hero-slideshow-layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    pointer-events: none;
    transition: opacity 900ms cubic-bezier(0.22, 1, 0.36, 1);
    will-change: opacity;
  }
  .cz-hero-slideshow-layer.is-active {
    opacity: 1;
    pointer-events: auto;
    z-index: 1;
  }
  .cz-hero-slideshow-layer img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    transform-origin: center center;
  }
  .cz-hero-slideshow-layer.is-active img {
    animation: czHeroKenBurns 7.5s ease-out forwards;
  }
  .cz-hero-slideshow-dots {
    position: absolute;
    z-index: 4;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 9px;
    border-radius: 999px;
    background: rgba(9, 11, 16, 0.46);
    border: 1px solid rgba(255, 255, 255, 0.18);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
  }
  .cz-hero-slideshow-dot {
    appearance: none;
    border: none;
    padding: 0;
    height: 5px;
    width: 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.48);
    cursor: pointer;
    transition: width 0.25s ease, background-color 0.25s ease;
  }
  .cz-hero-slideshow-dot.is-active {
    width: 18px;
    background: #FFFFFF;
  }

  @media (prefers-reduced-motion: reduce) {
    .cz-process-step,
    .cz-floating-wa,
    .cz-gallery-tile,
    .cz-gallery-tile img,
    .cz-gallery-tile video,
    .cz-hero-cinema-media,
    .cz-hero-slideshow-layer {
      transition: none !important;
    }
    .cz-hero-slideshow-layer.is-active img,
    .cz-ambient-orb--a,
    .cz-ambient-orb--b {
      animation: none !important;
    }
  }
`;
