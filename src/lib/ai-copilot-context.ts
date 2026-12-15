import type { BusinessBlueprint } from '@/core/blueprint-schema';

export interface AiTargetElementPayload {
  id?: string;
  tagName?: string;
  type?: string;
  text?: string;
  href?: string;
  classes?: string;
  htmlSnippet?: string;
}

export type AiCopilotMode =
  | 'targeted-mcp'
  | 'add-section-mcp'
  | 'full-redesign-mcp'
  | 'standard-mcp';

/**
 * Classifies every AI chat prompt into a Blueprint-first MCP Copilot mode.
 * Zero legacy GrapesJS raw-HTML detours — all edits flow deterministically
 * through the canonical BusinessBlueprint & React Site Renderer.
 */
export function classifyAiCopilotMode(
  prompt: string,
  targetElement?: AiTargetElementPayload | null
): AiCopilotMode {
  const hasTarget = Boolean(
    targetElement &&
      (targetElement.id?.trim() || targetElement.text?.trim() || targetElement.htmlSnippet?.trim())
  );
  if (hasTarget) return 'targeted-mcp';

  const p = (prompt || '').toLowerCase();

  if (
    (p.includes('redesign') && p.includes('everything')) ||
    p.includes('start fresh') ||
    p.includes('rebuild the site') ||
    p.includes('redo the whole') ||
    p.includes('completely rebuild') ||
    p.includes('full redesign') ||
    p.includes('start over') ||
    p.includes('custom template') ||
    p.includes('build a template') ||
    p.includes('create a template') ||
    p.includes('design my own layout') ||
    p.includes('design a custom') ||
    p.includes('50/50 split') ||
    p.includes('split screen') ||
    p.includes('glass profile') ||
    p.includes('avatar glass') ||
    p.includes('typo poster') ||
    p.includes('typographic poster') ||
    p.includes('editorial cover') ||
    p.includes('headerless')
  ) {
    return 'full-redesign-mcp';
  }

  if (
    p.includes('add a section') ||
    p.includes('insert a section') ||
    p.includes('new section') ||
    p.includes('include a section') ||
    (p.includes('add') &&
      (p.includes('testimonial') ||
        p.includes('faq') ||
        p.includes('pricing table') ||
        p.includes('gallery section') ||
        p.includes('contact section') ||
        p.includes('team section') ||
        p.includes('before and after') ||
        p.includes('before/after') ||
        p.includes('countdown') ||
        p.includes('stats') ||
        p.includes('tabs') ||
        p.includes('social bar') ||
        p.includes('map')))
  ) {
    return 'add-section-mcp';
  }

  return 'standard-mcp';
}

/**
 * Resolves a concise Blueprint inventory of Custom Sections, FAQs, and Testimonials
 * (with exact IDs) so the AI can edit or remove existing items deterministically
 * without creating duplicates.
 */
export function buildBlueprintEntitiesSummary(bp: BusinessBlueprint): string {
  const lines: string[] = [];

  const customList = (bp.customSections || []).slice(0, 12);
  if (customList.length > 0) {
    lines.push(
      `- Custom Sections (${bp.customSections?.length || 0}):\n` +
        customList
          .map(
            (s) =>
              `  * id="${s.id}" layout="${s.layout}" title="${(s.title || '').slice(0, 60)}"`
          )
          .join('\n')
    );
  } else {
    lines.push('- Custom Sections: 0');
  }

  const faqList = (bp.faqs || []).slice(0, 10);
  if (faqList.length > 0) {
    lines.push(
      `- FAQs (${bp.faqs?.length || 0}):\n` +
        faqList.map((f) => `  * id="${f.id}" q="${(f.question || '').slice(0, 80)}"`).join('\n')
    );
  } else {
    lines.push('- FAQs: 0');
  }

  const testList = (bp.testimonials || []).slice(0, 10);
  if (testList.length > 0) {
    lines.push(
      `- Testimonials (${bp.testimonials?.length || 0}):\n` +
        testList
          .map(
            (t) =>
              `  * id="${t.id}" client="${(t.clientName || '').slice(0, 50)}" quote="${(t.quote || '').slice(0, 70)}"`
          )
          .join('\n')
    );
  } else {
    lines.push('- Testimonials: 0');
  }

  const pageList = (bp.pages || []).slice(0, 12);
  if (pageList.length > 0) {
    lines.push(
      `- Sub-Pages (${pageList.length}):\n` +
        pageList
          .map(
            (p) =>
              `  * slug="/${p.slug}" title="${p.title}" navLabel="${p.navLabel || p.title}" sections=${p.sections?.length || 0} showInNav=${p.showInNav !== false}`
          )
          .join('\n')
    );
  } else {
    lines.push('- Sub-Pages: 0 (single-page site — use upsert_page to add /about, /pricing, /lookbook, etc.)');
  }

  if (Array.isArray(bp.customEnquiryFields) && bp.customEnquiryFields.length > 0) {
    lines.push(
      `- Custom Booking Form Fields (${bp.customEnquiryFields.length}): ${bp.customEnquiryFields
        .map((f) => `${f.label}[${f.type}]`)
        .join(', ')}`
    );
  }

  return lines.join('\n');
}

/**
 * Builds a surgical, Blueprint-aware focus block whenever the vendor clicked "AI"
 * on a specific section or element in Desktop or Mobile Studio.
 */
export function buildTargetedFocusPromptBlock(
  targetElement?: AiTargetElementPayload | null,
  bp?: BusinessBlueprint
): string {
  if (!targetElement) return '';
  const id = (targetElement.id || '').trim();
  const tag = (targetElement.tagName || '').trim().toLowerCase();
  const classes = (targetElement.classes || '').trim();
  const text = (targetElement.text || '').trim().slice(0, 260);
  const snippet = (targetElement.htmlSnippet || '').trim().slice(0, 700);
  if (!id && !text && !snippet) return '';

  // Infer the exact Blueprint tool hint for the targeted element/section
  let hint = 'Use the matching Blueprint MCP tool(s) to edit ONLY this targeted section/element.';
  const matchedCustom = id ? (bp?.customSections || []).find((s) => s.id === id) : undefined;
  if (matchedCustom) {
    hint = `Matches Custom Section id="${matchedCustom.id}" (layout="${matchedCustom.layout}", title="${matchedCustom.title}"). Use upsert_custom_section(id="${matchedCustom.id}", ...) to update or remove it.`;
  } else if (id === 'hero' || id === 'headline' || id === 'subheadline' || id === 'hero-badge' || id === 'primary-cta') {
    hint = 'Matches the Hero section. Use update_business_profile (headline/bio), customize_template_copy (heroBadge/primaryCta), promote_media_to_hero, or customize_template_design (heroLayout/heroTextAlign/colors).';
  } else if (id === 'services' || id.startsWith('service-') || snippet.includes('data-cuzmify-type="services"')) {
    hint = 'Matches the Services & Pricing section. Use upsert_service_package / delete_service_package, customize_template_copy (servicesEyebrow/servicesHeading/serviceItemCta), or customize_template_design (servicesLayout/servicesColumns).';
  } else if (id === 'products' || snippet.includes('data-cuzmify-type="products"')) {
    hint = 'Matches the Products / Shop section. Use upsert_product_item / delete_product_item or toggle_section_visibility(section="products", ...).';
  } else if (id === 'portfolio' || id === 'gallery' || id.startsWith('portfolio-') || snippet.includes('data-cuzmify-type="gallery"')) {
    hint = 'Matches the Portfolio Gallery section. Use manage_media_vault, promote_media_to_hero, customize_template_copy (portfolioEyebrow/portfolioHeading), or customize_template_design (galleryColumns).';
  } else if (id === 'testimonials' || id.startsWith('testimonial-') || snippet.includes('data-cuzmify-type="testimonials"')) {
    hint = 'Matches the Testimonials section. Use upsert_testimonial or customize_template_copy (testimonialsHeading) or toggle_section_visibility(section="testimonials", ...).';
  } else if (id === 'faq' || id.startsWith('faq-') || snippet.includes('data-cuzmify-type="faq"')) {
    hint = 'Matches the FAQ section. Use upsert_faq or customize_template_copy (faqHeading) or toggle_section_visibility(section="faq", ...).';
  } else if (id === 'booking' || id.startsWith('enquiry-') || id === 'submit-button-text' || snippet.includes('data-cuzmify-type="booking"')) {
    hint = 'Matches the Booking / Enquiry section. Use customize_template_copy (enquiryEyebrow/enquiryHeading/enquirySubheading/submitButtonText), configure_whatsapp, or customize_template_design (submitButtonColor/submitButtonIcon).';
  } else if (tag === 'footer' || id === 'footer' || snippet.includes('data-cuzmify-type="footer"')) {
    hint = 'Matches the Footer. Use update_business_profile (socialLinks/logoUrl), inject_slot(slot="footer", ...), or toggle_section_visibility(section="footer", ...).';
  } else if (tag === 'nav' || id === 'navbar' || snippet.includes('data-cuzmify-type="navbar"')) {
    hint = 'Matches the Navigation Bar. Use update_business_profile (name/logoUrl), customize_template_copy (primaryCta), inject_slot(slot="nav_actions", ...), or toggle_section_visibility(section="navbar", ...).';
  }

  return [
    `TARGETED ELEMENT / SECTION FOCUS (Vendor explicitly selected this on canvas — scope edits here!):`,
    `- Tag: <${tag || 'element'}>${id ? ` | id/field: "${id}"` : ''}${classes ? ` | classes: "${classes.slice(0, 120)}"` : ''}`,
    text ? `- Visible Text: "${text}"` : null,
    snippet ? `- DOM Context: ${snippet}` : null,
    `- Recommended Blueprint Tool Scope: ${hint}`,
  ]
    .filter(Boolean)
    .join('\n');
}
