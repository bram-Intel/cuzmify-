/**
 * CUZMIFY SITE PRIMITIVES RUNTIME (v1)
 *
 * Lightweight, zero-dependency, event-delegated runtime that activates all
 * declarative `data-cz-*` interactive primitives on published sites and previews:
 *  - `data-cz-tabs` / `data-cz-tab` / `data-cz-tab-panel`
 *  - `data-cz-filter-group` / `data-cz-filter-btn` / `data-cz-filter-item`
 *  - `data-cz-accordion="single"` (exclusive FAQ / accordion behavior)
 *  - `data-cz-compare` (before/after drag & touch range comparison slider)
 *  - `data-cz-countdown="<ISO>"` (live 1s ticking countdown timer)
 *  - `data-cz-copy="<text>"` (one-tap clipboard copy with toast callback)
 *  - `data-cz-carousel-prev` / `data-cz-carousel-next` (scroll-snap carousel arrows)
 *  - `data-cz-drawer-toggle="<id>"` / `data-cz-drawer-close` (mobile menu / drawer)
 */

export interface SitePrimitivesOptions {
  onToast?: (message: string) => void;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function updateCountdownNode(el: HTMLElement, nowMs: number): void {
  const targetStr = el.getAttribute('data-cz-countdown') || '';
  const targetMs = Date.parse(targetStr);
  if (Number.isNaN(targetMs)) return;

  const diffMs = targetMs - nowMs;
  const expiredText = el.getAttribute('data-expired-text') || 'Offer ended';

  if (diffMs <= 0) {
    const expiredSlot = el.querySelector<HTMLElement>('[data-cz-countdown-status]');
    if (expiredSlot) {
      expiredSlot.textContent = expiredText;
      expiredSlot.hidden = false;
    } else if (!el.querySelector('[data-cz-days]')) {
      el.textContent = expiredText;
    }
    for (const sel of ['[data-cz-days]', '[data-cz-hours]', '[data-cz-minutes]', '[data-cz-seconds]']) {
      const node = el.querySelector<HTMLElement>(sel);
      if (node) node.textContent = '00';
    }
    return;
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const daysEl = el.querySelector<HTMLElement>('[data-cz-days]');
  const hoursEl = el.querySelector<HTMLElement>('[data-cz-hours]');
  const minutesEl = el.querySelector<HTMLElement>('[data-cz-minutes]');
  const secondsEl = el.querySelector<HTMLElement>('[data-cz-seconds]');

  if (daysEl || hoursEl || minutesEl || secondsEl) {
    if (daysEl) daysEl.textContent = pad2(days);
    if (hoursEl) hoursEl.textContent = pad2(hours);
    if (minutesEl) minutesEl.textContent = pad2(minutes);
    if (secondsEl) secondsEl.textContent = pad2(seconds);
  } else {
    el.textContent = `${days}d ${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`;
  }
}

export function attachCuzmifySitePrimitives(
  doc: Document = document,
  options?: SitePrimitivesOptions
): () => void {
  const handleClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // 1. Interactive Tabs ([data-cz-tab])
    const tabBtn = target.closest<HTMLElement>('[data-cz-tab]');
    if (tabBtn) {
      const tabsRoot = tabBtn.closest<HTMLElement>('[data-cz-tabs]');
      const tabKey = tabBtn.getAttribute('data-cz-tab');
      if (tabsRoot && tabKey !== null) {
        e.preventDefault();
        tabsRoot.querySelectorAll<HTMLElement>('[data-cz-tab]').forEach((btn) => {
          const isSelected = btn.getAttribute('data-cz-tab') === tabKey;
          btn.classList.toggle('is-active', isSelected);
          btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        });
        tabsRoot.querySelectorAll<HTMLElement>('[data-cz-tab-panel]').forEach((panel) => {
          const matches = panel.getAttribute('data-cz-tab-panel') === tabKey;
          panel.hidden = !matches;
        });
      }
      return;
    }

    // 2. Category Filter Pills ([data-cz-filter-btn])
    const filterBtn = target.closest<HTMLElement>('[data-cz-filter-btn]');
    if (filterBtn) {
      const group = filterBtn.closest<HTMLElement>('[data-cz-filter-group]') || doc.body;
      const filterValue = (filterBtn.getAttribute('data-cz-filter-btn') || 'all').trim().toLowerCase();
      e.preventDefault();
      group.querySelectorAll<HTMLElement>('[data-cz-filter-btn]').forEach((btn) => {
        const active = (btn.getAttribute('data-cz-filter-btn') || '').trim().toLowerCase() === filterValue;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      group.querySelectorAll<HTMLElement>('[data-cz-filter-item]').forEach((item) => {
        const rawTags = (item.getAttribute('data-cz-filter-item') || '').toLowerCase();
        const tags = rawTags.split(',').map((t) => t.trim()).filter(Boolean);
        const visible = filterValue === 'all' || filterValue === '*' || tags.includes(filterValue);
        item.classList.toggle('is-hidden', !visible);
      });
      return;
    }

    // 3. One-Tap Copy to Clipboard ([data-cz-copy])
    const copyBtn = target.closest<HTMLElement>('[data-cz-copy]');
    if (copyBtn) {
      const value = copyBtn.getAttribute('data-cz-copy') || copyBtn.textContent?.trim() || '';
      const label = copyBtn.getAttribute('data-cz-copy-label') || 'Copied to clipboard';
      if (value) {
        e.preventDefault();
        const notify = () => {
          copyBtn.classList.add('is-copied');
          window.setTimeout(() => copyBtn.classList.remove('is-copied'), 1600);
          options?.onToast?.(label);
        };
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(value).then(notify).catch(notify);
        } else {
          try {
            const ta = doc.createElement('textarea');
            ta.value = value;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            doc.body.appendChild(ta);
            ta.select();
            doc.execCommand('copy');
            doc.body.removeChild(ta);
            notify();
          } catch {
            // Ignore clipboard restriction
          }
        }
      }
      return;
    }

    // 4. Scroll-Snap Carousel Arrows ([data-cz-carousel-prev] / [data-cz-carousel-next])
    const carouselBtn = target.closest<HTMLElement>('[data-cz-carousel-prev], [data-cz-carousel-next]');
    if (carouselBtn) {
      const carousel = carouselBtn.closest<HTMLElement>('[data-cz-carousel]');
      const track = carousel?.querySelector<HTMLElement>('[data-cz-carousel-track]');
      if (track) {
        e.preventDefault();
        const direction = carouselBtn.hasAttribute('data-cz-carousel-prev') ? -1 : 1;
        const step = Math.max(260, Math.round(track.clientWidth * 0.8));
        track.scrollBy({ left: direction * step, behavior: 'smooth' });
      }
      return;
    }

    // 5. Slide-Out Drawer Toggle / Close ([data-cz-drawer-toggle] / [data-cz-drawer-close])
    const drawerToggle = target.closest<HTMLElement>('[data-cz-drawer-toggle]');
    if (drawerToggle) {
      const drawerId = drawerToggle.getAttribute('data-cz-drawer-toggle');
      if (drawerId) {
        const drawer = doc.querySelector<HTMLElement>(`[data-cz-drawer="${drawerId}"]`) || doc.getElementById(drawerId);
        if (drawer) {
          e.preventDefault();
          const isOpen = drawer.classList.toggle('is-open');
          drawerToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        }
      }
      return;
    }

    const drawerClose = target.closest<HTMLElement>('[data-cz-drawer-close]');
    if (drawerClose) {
      const drawer = drawerClose.closest<HTMLElement>('[data-cz-drawer]');
      if (drawer) {
        e.preventDefault();
        drawer.classList.remove('is-open');
      }
    }
  };

  // 6. Before / After Slider Range Input ([data-cz-compare] input.cz-compare-range)
  const handleInput = (e: Event) => {
    const input = e.target as HTMLInputElement | null;
    if (!input || !input.classList.contains('cz-compare-range')) return;
    const compareRoot = input.closest<HTMLElement>('[data-cz-compare]');
    if (!compareRoot) return;
    const pct = Math.max(0, Math.min(100, Number(input.value) || 50));
    compareRoot.style.setProperty('--cz-compare-pos', `${pct}%`);
  };

  // 7. Single-Open Accordion Mode ([data-cz-accordion="single"])
  const handleToggle = (e: Event) => {
    const details = e.target as HTMLDetailsElement | null;
    if (!details || details.tagName !== 'DETAILS' || !details.open) return;
    const container = details.closest<HTMLElement>('[data-cz-accordion="single"]');
    if (!container) return;
    container.querySelectorAll<HTMLDetailsElement>('details[open]').forEach((other) => {
      if (other !== details) other.open = false;
    });
  };

  // 8. Live Countdown Tickers ([data-cz-countdown])
  const tickCountdowns = () => {
    const nodes = doc.querySelectorAll<HTMLElement>('[data-cz-countdown]');
    if (nodes.length === 0) return;
    const now = Date.now();
    nodes.forEach((node) => updateCountdownNode(node, now));
  };

  tickCountdowns();
  const hasCountdowns = doc.querySelector('[data-cz-countdown]') !== null;
  const countdownTimer = hasCountdowns ? window.setInterval(tickCountdowns, 1000) : null;

  doc.addEventListener('click', handleClick);
  doc.addEventListener('input', handleInput);
  doc.addEventListener('toggle', handleToggle, true);

  return () => {
    doc.removeEventListener('click', handleClick);
    doc.removeEventListener('input', handleInput);
    doc.removeEventListener('toggle', handleToggle, true);
    if (countdownTimer !== null) window.clearInterval(countdownTimer);
  };
}
