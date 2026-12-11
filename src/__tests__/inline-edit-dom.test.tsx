// @vitest-environment happy-dom
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createDefaultBlueprint, type BusinessBlueprint } from '@/core/blueprint-schema';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';
import {
  applyMobileImageReplacement,
  applyMobileTextEdit,
  resolveEditableTextAction,
  resolveMobileImageTarget,
  resolveMobileTextTarget,
} from '@/studio/mobile-preview-edit';
import { buildCanonicalPageSections } from '@/studio/sections-catalog';
import { EditorService } from '@/studio/engine/EditorService';

/** Exact markup observed live on https://nivea.cuzmify.com in [data-cuzmify-slot="services_below"]. */
const LIVE_NIVEA_SERVICES_BELOW_HTML = `<div class="cz-process"><div><b>01 — ENQUIRE</b><h3>Share your vision</h3><p>Tell me the date, the occasion and the mood you want.</p></div><div><b>02 — SHOOT</b><h3>Directed &amp; lit</h3><p>Every frame composed with a filmmaker's eye.</p></div><div><b>03 — DELIVER</b><h3>Edited &amp; graded</h3><p>Polished, cinematic results ready to share.</p></div></div>`;

/** Complex AI-authored HTML with inline spans, <strong>, <br>, entities, icons, and duplicate labels. */
const COMPLEX_AI_HTML = `
<section class="nv-steps-wrap">
  <div class="nv-steps" style="border:1px solid #6b5a2e">
    <div class="nv-step" style="padding:40px">
      <div class="nv-kicker" style="letter-spacing:.3em;text-transform:uppercase"><span>01</span> &mdash; Enquire</div>
      <h3>Share your vision</h3>
      <p>Tell me the date, the occasion<br>and the mood you want.</p>
      <small>Included</small>
    </div>
    <div class="nv-step" style="padding:40px">
      <div class="nv-kicker"><span>02</span> &mdash; Shoot</div>
      <h3>Directed &amp; lit</h3>
      <p>Every frame composed with a <strong>filmmaker's</strong> eye.</p>
      <small>Included</small>
    </div>
    <div class="nv-step" style="padding:40px">
      <p class="nv-icon-line">{{icon:camera}} Studio &amp; on-location</p>
      <div class="nv-kicker"><span>03</span> &mdash; Deliver</div>
      <h3>Edited &amp; graded</h3>
      <p>Polished, cinematic results ready to share.</p>
    </div>
  </div>
</section>`;

function mount(bp: BusinessBlueprint): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(
    <BlueprintSiteRenderer blueprint={bp} templateId={bp.templateId} studioEditable enableTelemetry={false} />
  );
  document.body.innerHTML = '';
  document.body.appendChild(host);
  return host;
}

function findByText(root: HTMLElement, selector: string, text: string): HTMLElement {
  const el = Array.from(root.querySelectorAll<HTMLElement>(selector)).find((n) =>
    (n.textContent || '').replace(/\s+/g, ' ').trim().includes(text)
  );
  if (!el) throw new Error(`not found: ${selector} "${text}"`);
  return el;
}

function makeCustomHtmlBp(): BusinessBlueprint {
  const bp = createDefaultBlueprint({ name: 'Nivea', templateId: 'noir-showcase' });
  bp.customSections = [{ id: 'sec-steps', layout: 'custom_html', title: 'How it works', html: COMPLEX_AI_HTML } as never];
  return bp;
}

function makeSlotBp(): BusinessBlueprint {
  const bp = createDefaultBlueprint({ name: 'Nivea', templateId: 'noir-showcase' });
  bp.templateInjections = { 'noir-showcase': { hero_below: COMPLEX_AI_HTML } } as never;
  return bp;
}

describe('Live Nivea services_below slot (01 — ENQUIRE / 02 — SHOOT / 03 — DELIVER)', () => {
  it('resolves, edits, and persists every <b>, <h3>, and <p> cleanly across all 3 columns', () => {
    let bp = createDefaultBlueprint({
      name: 'Nivea',
      templateId: 'noir-showcase',
      services: [
        {
          id: 'srv-1',
          name: 'Signature Session',
          price: 25000,
          priceMode: 'fixed',
          locationType: 'in_studio',
          description: 'Focused cinematic session.',
          enabled: true,
        },
      ],
    });
    bp.templateInjections = {
      'noir-showcase': {
        services_below: LIVE_NIVEA_SERVICES_BELOW_HTML,
      },
    };

    const edits: Array<[string, string, string]> = [
      ['b', '01 — ENQUIRE', '01 — CONSULT'],
      ['h3', 'Share your vision', 'Tell us your story'],
      ['p', 'Tell me the date', 'Send your event date and preferred mood.'],
      ['b', '02 — SHOOT', '02 — FILM'],
      ['h3', 'Directed & lit', 'Shot & directed'],
      ['p', 'Every frame composed', 'Every scene lit with cinema precision.'],
      ['b', '03 — DELIVER', '03 — RECEIVE'],
      ['h3', 'Edited & graded', 'Mastered & delivered'],
    ];

    for (const [sel, find, next] of edits) {
      const root = mount(bp);
      const el = findByText(root, sel, find);
      const resolved = resolveEditableTextAction(el, bp, bp.templateId);
      expect(resolved, `resolve ${sel} "${find}"`).not.toBeNull();
      expect(resolved!.target.kind).toBe('slot_text');
      const applied = applyMobileTextEdit(bp, resolved!.target, next);
      expect(applied.changed, `changed ${find}`).toBe(true);
      bp = applied.blueprint;
      const after = mount(bp).textContent?.replace(/\s+/g, ' ') || '';
      expect(after, `rendered after editing ${find}`).toContain(next);
    }
  });

  it('surfaces active slot sections in canonical page sections and removes them cleanly via EditorService', () => {
    const bp = createDefaultBlueprint({
      name: 'Nivea',
      templateId: 'noir-showcase',
      services: [
        {
          id: 'srv-1',
          name: 'Signature Session',
          price: 25000,
          priceMode: 'fixed',
          locationType: 'in_studio',
          description: 'Cinematic session.',
          enabled: true,
        },
      ],
    });
    bp.templateInjections = {
      'noir-showcase': {
        services_below: LIVE_NIVEA_SERVICES_BELOW_HTML,
      },
    };

    const sections = buildCanonicalPageSections(bp);
    const slotItem = sections.find((s) => s.slotId === 'services_below');
    expect(slotItem).toBeDefined();
    expect(slotItem?.label).toBe('01 — ENQUIRE');

    const svc = new EditorService(null, 'Nivea');
    svc.applyExternalBlueprint(bp);
    svc.removeSectionByDescriptor({ sectionKey: 'slot', slotId: 'services_below' });
    expect(svc.getBlueprint().templateInjections?.['noir-showcase']?.services_below).toBeUndefined();
  });
});

describe.each([
  ['custom_html section', makeCustomHtmlBp],
  ['hero_below slot', makeSlotBp],
])('Inline editing of complex AI-authored HTML (%s)', (_label, make) => {
  it('edits headings, <br> paragraphs, mixed-span kickers, icon-prefixed lines, and 2nd duplicate occurrence', () => {
    let bp = make();
    const edits: Array<[string, string, string]> = [
      ['h3', 'Share your vision', 'Tell us your story'],
      ['h3', 'Edited & graded', 'Colour graded'],
      ['p', 'Tell me the date', 'Send the date and the vibe.'],
      ['.nv-kicker', 'Enquire', '01 — Contact'],
      ['.nv-icon-line', 'Studio & on-location', 'In-studio & travel'],
    ];

    for (const [sel, find, next] of edits) {
      const root = mount(bp);
      const el = findByText(root, sel, find);
      const target = resolveMobileTextTarget(el, bp, bp.templateId);
      expect(target, `resolve ${find}`).not.toBeNull();
      const applied = applyMobileTextEdit(bp, target!, next);
      expect(applied.changed, `changed ${find}`).toBe(true);
      bp = applied.blueprint;
      const after = mount(bp).textContent?.replace(/\s+/g, ' ') || '';
      expect(after, `apply ${find}`).toContain(next);
    }

    // Verify icon token survived editing the icon-prefixed line
    const mountedAfterIconEdit = mount(bp);
    expect(mountedAfterIconEdit.querySelector('.nv-icon-line svg')).not.toBeNull();

    // Verify editing the SECOND duplicate "<small>Included</small>" only updates the 2nd one
    const smalls = Array.from(mountedAfterIconEdit.querySelectorAll<HTMLElement>('small')).filter(
      (n) => n.textContent?.trim() === 'Included'
    );
    expect(smalls).toHaveLength(2);
    const secondTarget = resolveMobileTextTarget(smalls[1], bp, bp.templateId);
    expect(secondTarget).not.toBeNull();
    const secondApplied = applyMobileTextEdit(bp, secondTarget!, 'Bonus Perk');
    expect(secondApplied.changed).toBe(true);
    const afterDup = Array.from(mount(secondApplied.blueprint).querySelectorAll('small')).map((s) =>
      s.textContent?.trim()
    );
    expect(afterDup).toEqual(['Included', 'Bonus Perk']);
  });

  it('promotes clicks on inline <strong> and preserves inline formatting on partial sentence edits', () => {
    let bp = make();
    const root = mount(bp);
    const strongEl = findByText(root, 'strong', 'filmmaker');
    const resolved = resolveEditableTextAction(strongEl, bp, bp.templateId);
    expect(resolved).not.toBeNull();
    expect(resolved!.targetEl.tagName).toBe('P');
    const applied = applyMobileTextEdit(bp, resolved!.target, "Every frame composed with a director's eye.");
    expect(applied.changed).toBe(true);
    bp = applied.blueprint;
    const html = mount(bp).innerHTML;
    expect(html).toContain('<strong>director');
  });
});

describe('Vendor storefront blocks: Products, Default Footer, and Filtered Custom Sections', () => {
  it('supports inline editing of product heading, card fields, price, and product photo swaps', () => {
    let bp = createDefaultBlueprint({
      name: 'Glow Atelier',
      templateId: 'editorial-atelier',
      mediaVault: [
        { id: 'mv-1', url: 'https://example.com/a.webp', name: 'Old', type: 'gallery', source: 'upload', addedAt: '' },
        { id: 'mv-2', url: 'https://example.com/b.webp', name: 'New', type: 'gallery', source: 'upload', addedAt: '' },
      ],
    });
    bp.modules.products.items = [
      {
        id: 'prd-1',
        name: 'Velvet Lip Gloss',
        price: 12000,
        description: 'Long-wear botanical gloss.',
        imageUrl: 'https://example.com/a.webp',
        inStock: true,
        enabled: true,
      },
    ];

    const root = mount(bp);
    const headingEl = root.querySelector<HTMLElement>('[data-cuzmify-field="products-heading"]')!;
    const hTarget = resolveMobileTextTarget(headingEl, bp, bp.templateId);
    expect(hTarget).not.toBeNull();
    bp = applyMobileTextEdit(bp, hTarget!, 'Signature Beauty Shop').blueprint;
    expect(bp.customCopy?.productsHeading).toBe('Signature Beauty Shop');

    const root2 = mount(bp);
    const nameEl = root2.querySelector<HTMLElement>('[data-cuzmify-field="product-name"]')!;
    const nTarget = resolveMobileTextTarget(nameEl, bp, bp.templateId);
    expect(nTarget?.kind).toBe('product');
    bp = applyMobileTextEdit(bp, nTarget!, 'Silk Lip Oil').blueprint;
    expect(bp.modules.products.items[0].name).toBe('Silk Lip Oil');

    const root3 = mount(bp);
    const priceEl = root3.querySelector<HTMLElement>('[data-cuzmify-field="product-price"]')!;
    const pTarget = resolveMobileTextTarget(priceEl, bp, bp.templateId);
    expect(pTarget?.kind).toBe('product_price');
    bp = applyMobileTextEdit(bp, pTarget!, '18500').blueprint;
    expect(bp.modules.products.items[0].price).toBe(18500);

    const root4 = mount(bp);
    const imgEl = root4.querySelector<HTMLElement>('[data-cuzmify-img-role="product"]')!;
    const imgTarget = resolveMobileImageTarget(imgEl, bp);
    expect(imgTarget.role).toBe('product');
    expect(imgTarget.productId).toBe('prd-1');
    bp = applyMobileImageReplacement(bp, imgTarget, bp.mediaVault[1]).blueprint;
    expect(bp.modules.products.items[0].imageUrl).toBe('https://example.com/b.webp');
  });

  it('supports inline editing of default React footer email and business name', () => {
    let bp = createDefaultBlueprint({ name: 'Glow Atelier', templateId: 'editorial-atelier' });
    bp.profile.email = 'hello@glow.com';

    const root = mount(bp);
    const emailEl = root.querySelector<HTMLElement>('[data-cuzmify-field="profile-email"]')!;
    const target = resolveMobileTextTarget(emailEl, bp, bp.templateId);
    expect(target?.kind).toBe('profile');
    bp = applyMobileTextEdit(bp, target!, 'bookings@glow.com').blueprint;
    expect(bp.profile.email).toBe('bookings@glow.com');
  });

  it('preserves raw item indices in CustomSectionsBlock when empty items precede valid items', () => {
    let bp = createDefaultBlueprint({ name: 'Glow Atelier', templateId: 'editorial-atelier' });
    bp.customSections = [
      {
        id: 'sec-hours',
        title: 'Studio Hours',
        layout: 'checklist',
        items: [
          { label: '', detail: '' },
          { label: 'Tue – Sat', detail: '9:00 AM – 6:00 PM' },
        ],
      },
    ];

    const root = mount(bp);
    const labelEl = root.querySelector<HTMLElement>('[data-cuzmify-field="custom-item-label"]')!;
    // Must target only the text span, NOT the sibling icon wrapper
    expect(labelEl.querySelector('svg')).toBeNull();
    expect(labelEl.getAttribute('data-cuzmify-item-index')).toBe('1');

    const target = resolveMobileTextTarget(labelEl, bp, bp.templateId);
    expect(target?.kind).toBe('custom_section');
    bp = applyMobileTextEdit(bp, target!, 'Mon – Sun').blueprint;
    expect(bp.customSections?.[0].items?.[1].label).toBe('Mon – Sun');
    expect(bp.customSections?.[0].items?.[0].label).toBe('');
  });
});
