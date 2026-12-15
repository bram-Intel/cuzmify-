import { NextResponse } from 'next/server';
import { FunctionCallingMode, SchemaType, type Content, type FunctionDeclaration, type Part } from '@google/generative-ai';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import {
  getGeminiClient,
  getOrderedGeminiModels,
  generateContentWithTimeout,
  isTransientGeminiError,
  markGeminiModelDegraded,
  markGeminiModelHealthy,
} from '@/lib/gemini';
import type { ThemeName } from '@/core/project-schema';
import { createDefaultBlueprint, type BusinessBlueprint } from '@/core/blueprint-schema';
import {
  TEMPLATE_ENGINES,
  getActiveSlotInjections,
  resolveBlueprintLogoUrl,
  resolveBlueprintSocialMap,
  resolveTemplateEngineId,
  renderTemplateEngine,
} from '@/core/template-engines';
import { TEMPLATE_PRESETS, detectActivePreset } from '@/core/template-presets';
import { toGeminiFunctionDeclarations, executeBlueprintMcpTool } from '@/lib/mcp/cuzmify-tools';
import {
  applyArchitectPlanToBlueprint,
  type AiArchitecturePlan,
} from '@/lib/ai-blueprint-architect';
import { inspectRenderedSite } from '@/lib/mcp/site-inspector';
import {
  buildBlueprintEntitiesSummary,
  buildTargetedFocusPromptBlock,
  classifyAiCopilotMode,
  type AiTargetElementPayload,
} from '@/lib/ai-copilot-context';
import { revalidatePublicSiteCache } from '@/lib/public-site-loader';
import { resolveCanonicalSiteUrl } from '@/lib/public-url';

export const maxDuration = 120; // Allow full AI visual synthesis on Vercel/Node

/**
 * Studio-only architectural layout tool appended exclusively inside Studio AI Chat
 * (keeps external MCP schema in cuzmify-tools.ts completely frozen during ChatGPT review).
 */
const STUDIO_ARCHITECT_TOOL_DECLARATION: FunctionDeclaration = {
  name: 'architect_site_layout',
  description:
    'Design a custom website architecture on Cuzmify’s Composable Engine in one call: switch to headerless navStyle="none", pick full-viewport structural hero layouts ("split_bleed" 50/50 edge-to-edge, "avatar_glass" blurred backdrop + circular portrait + frosted glass social dock, "typo_poster" zero-photo kinetic typography poster, "editorial_cover" moody left-title cover with socials, "poster", "minimal_card", "full_bleed", "split", "centered", "asymmetric"), set fontMood ("tech_mono", "soft_luxe", "artistic_grotesk", "corporate_serif", "editorial_serif", "modern_sans", "bold_display"), cardStyle ("brutalist", "soft_pill", "framed", "corporate", "glass", "elevated", "editorial", "solid"), backgroundPattern ("wave_lines", "iso_grid", "tech_grid", "dot_matrix", "silk_mesh", "editorial_lines", "none"), palette colors, sectionOrder, and non-destructively hide/show sections in sectionVisibility.',
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      archetypeName: {
        type: SchemaType.STRING,
        description: 'Short name for this custom architecture (e.g. "50/50 Minimal Split").',
      },
      baseTemplateId: {
        type: SchemaType.STRING,
        description: '"editorial-atelier" (light luxury), "noir-showcase" (dark/glass/cyber), or "modern-studio" (crisp/corporate/brutalist).',
      },
      heroLayout: {
        type: SchemaType.STRING,
        description: '"split_bleed" | "avatar_glass" | "typo_poster" | "editorial_cover" | "full_bleed" | "poster" | "minimal_card" | "centered" | "asymmetric" | "split"',
      },
      navStyle: {
        type: SchemaType.STRING,
        description: '"none" (headerless) | "floating_pill" | "centered" | "classic"',
      },
      fontMood: {
        type: SchemaType.STRING,
        description: '"editorial_serif" | "soft_luxe" | "modern_sans" | "tech_mono" | "artistic_grotesk" | "corporate_serif" | "bold_display"',
      },
      cardStyle: {
        type: SchemaType.STRING,
        description: '"solid" | "glass" | "elevated" | "editorial" | "brutalist" | "soft_pill" | "framed" | "corporate"',
      },
      backgroundPattern: {
        type: SchemaType.STRING,
        description: '"none" | "wave_lines" | "iso_grid" | "tech_grid" | "dot_matrix" | "silk_mesh" | "editorial_lines"',
      },
      sectionTransition: {
        type: SchemaType.STRING,
        description: '"flat" | "curve" | "wave" | "diagonal" | "glow_blend"',
      },
      galleryLayout: {
        type: SchemaType.STRING,
        description: '"grid" | "list" | "bento" | "staggered" | "filmstrip"',
      },
      servicesLayout: {
        type: SchemaType.STRING,
        description: '"editorial_list" | "card_grid" | "compact_menu"',
      },
      buttonRadius: {
        type: SchemaType.STRING,
        description: '"pill" | "rounded" | "sharp"',
      },
      backgroundColor: { type: SchemaType.STRING, description: 'Hex background color #RRGGBB' },
      surfaceColor: { type: SchemaType.STRING, description: 'Hex card surface color #RRGGBB' },
      textColor: { type: SchemaType.STRING, description: 'Hex text color #RRGGBB' },
      accentColor: { type: SchemaType.STRING, description: 'Hex accent color #RRGGBB' },
      heroSlideshow: { type: SchemaType.BOOLEAN, description: 'Auto-play cover slideshow.' },
      hideHeroImage: { type: SchemaType.BOOLEAN, description: 'Hide hero cover image.' },
      sectionOrder: {
        type: SchemaType.ARRAY,
        items: { type: SchemaType.STRING },
        description: 'Ordered body section keys: hero, portfolio, services, products, custom, testimonials, faq, booking.',
      },
      hideSections: {
        type: SchemaType.ARRAY,
        items: { type: SchemaType.STRING },
        description: 'Section keys to hide non-destructively (e.g. ["faq", "testimonials", "products"]).',
      },
      showSections: {
        type: SchemaType.ARRAY,
        items: { type: SchemaType.STRING },
        description: 'Section keys to ensure visible (e.g. ["portfolio", "booking"]).',
      },
      saveAsCustomTemplate: {
        type: SchemaType.BOOLEAN,
        description:
          'Set to true ONLY when the vendor explicitly asks to save this look as a custom template in their My Custom library. Leave false (default) for regular layout edits or experiments.',
      },
    },
  },
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const message = (body.message || body.prompt || '').trim();
    const currentTheme: ThemeName = body.currentTheme || body.theme || 'bram-light';
    const targetElement = (body.targetElement || null) as AiTargetElementPayload | null;
    const blueprint = body.blueprint;
    const recentHistory: Array<{ role: string; content: string }> = Array.isArray(body.history)
      ? body.history
          .filter(
            (m: any) =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          )
          .slice(-6)
          .map((m: any) => ({ role: m.role, content: m.content.trim().slice(0, 500) }))
      : [];

    if (!message) {
      return NextResponse.json({ error: 'Message or prompt is required' }, { status: 400 });
    }
    if (message.length > 4000) {
      return NextResponse.json({ error: 'Prompt too long (max 4,000 chars).' }, { status: 400 });
    }

    const genAI = getGeminiClient();
    if (!genAI) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured.' }, { status: 500 });
    }

    const copilotMode = classifyAiCopilotMode(message, targetElement);
    const userPlan: 'free' | 'pro' = body.plan === 'pro' ? 'pro' : 'free';
    const profile = blueprint?.profile || {};

    // ── RESOLVE ACCOUNT SITE & CANONICAL BLUEPRINT ────────────────────────────
    let accountUserId: string | undefined;
    let dbSite: any = null;
    try {
      const session = await auth();
      accountUserId = session?.user?.id;
      if (!accountUserId && session?.user?.email) {
        const u = await prisma.user.findUnique({ where: { email: session.user.email } });
        accountUserId = u?.id;
      }
      if (accountUserId) {
        const reqSiteId =
          typeof body.siteId === 'string' && body.siteId !== 'proj_default' ? body.siteId : undefined;
        if (reqSiteId) {
          const found = await prisma.site.findUnique({ where: { id: reqSiteId } });
          if (found && found.userId === accountUserId) dbSite = found;
        }
        if (!dbSite) {
          dbSite = await prisma.site.findFirst({
            where: { userId: accountUserId },
            orderBy: { updatedAt: 'desc' },
          });
        }
      }
    } catch (authErr) {
      console.warn('[AI Chat MCP] Account lookup warning:', authErr);
    }

    let workingBlueprint: BusinessBlueprint;
    if (blueprint && blueprint.profile) {
      workingBlueprint = JSON.parse(JSON.stringify(blueprint));
    } else if (dbSite?.blueprintData) {
      try {
        workingBlueprint = JSON.parse(dbSite.blueprintData);
      } catch {
        workingBlueprint = createDefaultBlueprint({
          name: dbSite.name || 'My Studio',
          nicheId: dbSite.nicheId,
          templateId: dbSite.templateId,
        });
      }
    } else {
      workingBlueprint = createDefaultBlueprint({
        name: dbSite?.name || profile?.name || 'My Studio',
        nicheId: dbSite?.nicheId,
        templateId: dbSite?.templateId,
      });
    }

    const resolvedPlan: 'free' | 'pro' = dbSite?.plan === 'pro' || userPlan === 'pro' ? 'pro' : 'free';
    const activeTemplateId = resolveTemplateEngineId(workingBlueprint.templateId || dbSite?.templateId);
    const activeTemplateMeta = TEMPLATE_ENGINES[activeTemplateId];
    const activePreset = detectActivePreset(workingBlueprint);

    const templateOptions = Object.values(TEMPLATE_ENGINES)
      .map((t) => `"${t.id}" (${t.name}: ${t.tagline})`)
      .join(', ');
    const presetRecipesSummary = TEMPLATE_PRESETS.map(
      (p) =>
        `• "${p.name}" (base="${p.baseTemplateId}"): bg=${p.overrides.backgroundColor} surface=${p.overrides.surfaceColor} text=${p.overrides.textColor} accent=${p.overrides.accentColor} font=${p.overrides.fontMood} nav=${p.overrides.navStyle} hero=${p.overrides.heroLayout} slideshow=${Boolean(p.overrides.heroSlideshow)} gallery=${p.overrides.galleryLayout} card=${p.overrides.cardStyle} transition=${p.overrides.sectionTransition}`
    ).join('\n  ');

    const serviceSummary = (workingBlueprint.modules?.services?.items || [])
      .slice(0, 15)
      .map(
        (s) =>
          `- id="${s.id}" name="${s.name}" price=${s.price} priceMode="${s.priceMode}" enabled=${s.enabled}`
      );

    const productSummary = (workingBlueprint.modules?.products?.items || [])
      .slice(0, 10)
      .map((p) => `- id="${p.id}" name="${p.name}" price=${p.price} inStock=${p.inStock}`);

    const entitiesSummary = buildBlueprintEntitiesSummary(workingBlueprint);
    const targetedFocusBlock = buildTargetedFocusPromptBlock(targetElement, workingBlueprint);

    const modeDirective =
      copilotMode === 'targeted-mcp'
        ? `MODE: TARGETED SECTION/ELEMENT EDIT. The vendor clicked "Target in AI" on a specific section or element on the React canvas (see TARGETED ELEMENT / SECTION FOCUS below). Focus your MCP tool calls precisely on that targeted section/field/style without altering unrelated sections.`
        : copilotMode === 'add-section-mcp'
          ? `MODE: ADD STRUCTURED SECTION. Prefer native Blueprint MCP tools — upsert_custom_section (with rich React layouts: "before_after", "tabs", "stats_strip", "countdown_banner", "social_bar", "cards", "checklist", "hours_info", "banner_cta"), upsert_faq, upsert_testimonial, upsert_service_package, or toggle_section_visibility — so the new section renders natively in the React Engine.`
          : copilotMode === 'full-redesign-mcp'
            ? `MODE: CUSTOM TEMPLATE & FULL ARCHITECT REDESIGN. The vendor wants a custom template or coordinated architectural redesign. Prefer calling architect_site_layout (which composes structural hero shells, headerless/nav mode, font moods, card styles, canvas textures, palette, section ordering, and selective section hiding) and optionally chain customize_template_copy, update_business_profile, or upsert_custom_section while preserving their real services, media, and WhatsApp details. Only pass saveAsCustomTemplate=true if the vendor explicitly asks to save it as a custom template.`
            : `MODE: STANDARD AUTONOMOUS EDIT. Keep the current template ("${activeTemplateId}") intact unless the vendor specifically asks to switch templates.`;

    const mcpSystemInstruction = `You are Cuzmify AI Copilot, wired directly to Cuzmify's canonical React Engine and MCP tools.
Every edit mutates the single source-of-truth BusinessBlueprint rendered identically across Desktop Studio, Mobile Studio, and live published websites. All mutations are automatically saved to the signed-in vendor's cloud account.

${modeDirective}

ACTIVE TEMPLATE AWARENESS:
- Active template engine: "${activeTemplateMeta.name}" (id="${activeTemplateId}", curated preset="${activePreset.name}") — ${activeTemplateMeta.tagline}.
- 12 Curated Aesthetic Recipes (When the vendor asks for a named template vibe or a cohesive redesign, switch_template_style to "base" and apply its token bundle via customize_template_design):
  ${presetRecipesSummary}
- Core sections: navbar, hero, services, products, portfolio, custom, testimonials, faq, booking, footer.
- Editable visual design, layout & responsive breakpoint tokens (customize_template_design):
  * Pass device: "all" (default) OR isolate overrides strictly to "mobile" (<768px), "tablet" (768px-1023px), or "desktop" (>=1024px)!
  * Colors/fonts/buttons/CSS: accentColor, backgroundColor, surfaceColor, textColor, buttonRadius ("pill"|"rounded"|"sharp"), submitButtonIcon ("auto"|"whatsapp"|"sparkles"|"calendar"|"none"), submitButtonColor (#hex), customCss (safe scoped CSS rules), fontMood ("editorial_serif"|"modern_sans"|"bold_display").
  * Native Organic Flow, Cinema & Navbar Tokens (ALWAYS prefer these over hand-writing customCss when users ask for "cinematic", "flowing", "organic", "non-blocky", or "wow"): navStyle ("classic"|"centered"|"floating_pill"), sectionTransition ("flat"|"curve"|"wave"|"diagonal"|"glow_blend" — renders real full-bleed SVG curves/waves/diagonals bridging alternating tonal bands), galleryLayout ("grid"|"bento"|"staggered"|"filmstrip"), cardStyle ("solid"|"glass"|"elevated"|"editorial"), motionPreset ("none"|"subtle"|"editorial"|"cinematic" — drifting ambient light orbs + silky motion), atmosphere ("none"|"cinematic_glow"|"film_grain"|"spotlight"), headlineStyle ("solid"|"gradient"), imageHoverZoom (boolean), sectionDividers ("subtle"|"accent_hairline"|"none").
  * Structural layouts & responsive tokens: heroLayout ("full_bleed"|"centered"|"asymmetric"|"split"|"minimal_card"), servicesLayout ("editorial_list"|"card_grid"|"compact_menu"), heroTextAlign ("left"|"center"), hideHeroImage (boolean), fontScale ("compact"|"normal"|"large"), pagePaddingX ("compact"|"normal"|"spacious"), sectionSpacing ("compact"|"normal"|"airy"), heroImageAspect, heroImageMaxHeight (140..680), heroImageShape, heroImageFit ("cover"|"contain"), galleryColumns (1..4), servicesColumns (1..3). (Note: Hero auto-slideshow can be toggled anytime in Hero Section Settings.)
- Native Floating WhatsApp CTA: Use configure_whatsapp(floatingWidgetEnabled=true, floatingWidgetPosition="bottom-right"|"bottom-left", floatingWidgetGreeting="...") instead of injecting manual fixed-position HTML buttons!
- Multi-Page Websites: Use upsert_page(slug, title, navLabel, sections, includeBookingForm) to create/update dedicated pages like /about, /pricing, /lookbook, /policies, or /links (auto-linked in the Navbar!), and delete_page(slug) to remove one. You can also target an individual section on any sub-page via upsert_custom_section(pageSlug="about", ...).
- Composable Blueprint Architect (architect_site_layout): Whenever the vendor asks for a specific site architecture — e.g. a 50/50 edge-to-edge split ("split_bleed"), a blurred atmospheric glass profile card with circular portrait & social dock ("avatar_glass"), a zero-photo kinetic typographic poster ("typo_poster"), a moody left-title editorial cover ("editorial_cover"), headerless design (navStyle="none"), advanced fontMoods ("tech_mono", "soft_luxe", "artistic_grotesk", "corporate_serif"), advanced cardStyles ("brutalist", "soft_pill", "framed", "corporate"), canvas textures ("wave_lines", "iso_grid", "tech_grid", "dot_matrix", "silk_mesh", "editorial_lines"), OR selectively hiding unwanted sections (hideSections=["faq","testimonials",...]) — call architect_site_layout directly! Everything stays 100% composable, editable, and toggleable inside the Sections Layer.
- Bespoke AI Layout Mode (Infinite Custom Aesthetics): When a user wants a truly original, avant-garde, magazine-cover, brutalist, sculptural, or completely custom layout beyond preset tokens, call compose_bespoke_section(title, placement="body"|"hero", fullBleed=true, html, css). Use live Cuzmify engine bindings inside html — {{hero_media}}, {{photo:1}}..{{photo:12}}, {{photo_url:1}}, {{brand_logo}}, {{business_name}}, {{business_city}}, {{whatsapp_cta:Book Now}}, {{social_links}}, {{icon:name}}, {{booking_form}}, {{services_engine}}, {{gallery_engine}} — so real photos, pricing, bookings, inline text editing, and 1-click deletion/revert in the Sections layer keep working seamlessly!
- Custom Booking Form Fields: Use configure_booking_form(fields=[...]) whenever the vendor wants custom questions on their Booking form (e.g. Budget dropdown, Event Venue, Instagram Handle, Guest Count).
- Section Ordering & Universal Composable React Blocks: reorder_sections(order) arranges Home sections; upsert_custom_section builds 14 theme-aware structured layouts ("split_feature" for About/Story with photo + bullets + CTA, "media_embed" for YouTube/Vimeo/Google Maps/Video, "cards" with optional photo/tag/price/link for teams/pricing/menus, "process_steps", "ticker_strip", "checklist", "hours_info", "banner_cta", "social_bar", "before_after", "stats_strip", "tabs", "countdown_banner", or "custom_html"). Always compose these universal blocks instead of raw custom_html whenever possible!
- Brand Logo & Official Social Icons Auto-Linking (Zero Raw SVGs / Zero Fake Handles / Zero <script> Tags):
  * Brand Logo: Check "Brand Logo" below. If the vendor uploaded a logo (or sets one via update_business_profile with logoUrl / logoPhotoNumber), it automatically renders in the navbar & footer, and you can place it in any slot/custom_html with {{brand_logo}} or {{brand_logo:44}}. If the vendor asks to use/show their logo when none is uploaded yet, tell them to upload it in Business Setup → Logo & Socials!
  * Social Links Business Module: Check "Configured Social Links" below FIRST before adding any social icon. NEVER invent fake handles or fake URLs!
  * Adding/updating links: If the vendor gives you their handle/URL, save it via update_business_profile(socialLinks: [...]).
  * Rendering social icons anywhere: Prefer upsert_custom_section(layout="social_bar") OR in inject_slot/custom_html use href="{{social_url:<platform>}}" paired with {{icon:<platform>:18}} (e.g. <a href="{{social_url:tiktok}}">{{icon:tiktok:18}}</a>).
  * Unset social link fallback: If a requested platform is NOT in "Configured Social Links", {{social_url:<platform>}} (and social_bar items without a url) automatically resolve to "#" — NEVER invent a link! Instead, explicitly tell the vendor in your reply which platform(s) are currently linked to "#" and let them know they can paste their real handle/URL in Business Setup → Logo & Socials and the icon will link automatically.
  * Inline icons inside inject_slot or custom_html: NEVER hand-write raw <svg> paths! Use {{icon:instagram}}, {{icon:tiktok:18:brand}}, {{icon:chevron-down:16}}, or <span data-cz-icon="map-pin" data-size="16"></span> (all 18 social icons + 44 UI icons auto-expand to crisp inline SVG).
  * Interactive behaviors inside inject_slot or custom_html: NEVER write <script> tags! Use Cuzmify's built-in declarative runtime attributes: data-cz-tabs / data-cz-tab / data-cz-tab-panel, data-cz-filter-group / data-cz-filter-btn / data-cz-filter-item, data-cz-compare, data-cz-countdown="<ISO>", data-cz-copy="<text>", data-cz-carousel / data-cz-carousel-track / data-cz-carousel-prev / data-cz-carousel-next, data-cz-accordion="single", data-cz-drawer-toggle.
- Immutable Injection Slots & SEO: inject_slot injects sanitized HTML (with {{icon:...}} and data-cz-* support) into any named template slot (top_bar, nav_actions, hero_above, hero_cta_after, hero_below, services_above, services_below, booking_above, submit_button_prefix, submit_button_suffix, booking_below, footer). Whenever injecting into "footer" or any full-width slot, ALWAYS wrap inner content with generous horizontal padding (or class="cz-ea-container" / "cz-nr-container" / "cz-ms-container") so text never touches screen edges, and when the vendor asks to adjust spacing/margins/layout of an existing injected slot (e.g. footer), update it via inject_slot or customize_template_design(customCss); configure_seo configures search title, description, keywords, canonical URL, ogImageUrl OR ogPhotoNumber (from mediaItems), OpenGraph & LocalBusiness/Service JSON-LD schema (note: live sites also auto-generate a branded share card when ogImageMode="auto_preview_card").
- Service Images: upsert_service_package supports imageUrl, mediaAssetId, or photoNumber (from mediaItems) so any service package can display a photo across all templates and layouts.
- Editable template copy slots (customize_template_copy): heroBadge, primaryCta, submitButtonText, servicesEyebrow, servicesHeading, serviceItemCta, portfolioEyebrow, portfolioHeading, enquiryEyebrow, enquiryHeading, enquirySubheading, testimonialsHeading, faqHeading (plus headline/bio/name via update_business_profile).

STRICT AUTONOMY & SAFETY RULES:
1. ACT DECISIVELY: Whenever the vendor asks to edit, customize, add, remove, recolor, rename, hide/show a section, promote a photo, or publish live, CALL the matching MCP tool(s) immediately instead of only suggesting text options. You may chain multiple tool calls cleanly.
2. NEVER switch templates with switch_template_style unless in FULL COORDINATED REDESIGN mode or the vendor specifically asks to change template/layout style (Editorial Atelier, Noir Showcase, or Modern Studio). Keep their current template ("${activeTemplateId}") intact for all copy, color, service, and section edits!
3. NEVER invent fake prices, street addresses, or client testimonials. If adding a service without a stated price, pass priceMode: "quote" with price: 0.
4. Available templateId choices when switching templates: ${templateOptions}.
5. COACH LIKE A WORLD-CLASS CREATIVE DIRECTOR: After tools execute, reply concisely with (a) what changed grouped cleanly when multiple areas were touched (e.g. Look, Copy, SEO, Sections), (b) measurable wins if relevant (WCAG contrast or SEO score), and (c) at most 1–2 high-impact next upgrades ONLY if genuinely missing from the blueprint (e.g. missing City for local Google search, still-photo Hero that could be upgraded with a short video reel, or 0 real client testimonials). Keep replies crisp, warm, and scannable.`;

    const siteInspection = inspectRenderedSite(
      workingBlueprint,
      dbSite
        ? {
            id: dbSite.id,
            name: dbSite.name,
            subdomain: dbSite.subdomain,
            status: dbSite.status,
            customDomain: dbSite.customDomain,
            liveUrl: dbSite.liveUrl,
            plan: resolvedPlan,
          }
        : undefined
    );

    const activeSlotMap = getActiveSlotInjections(activeTemplateId, workingBlueprint) || {};
    const activeCustomCss = (
      workingBlueprint.templateDesignOverrides?.[activeTemplateId]?.customCss ||
      workingBlueprint.designOverrides?.customCss ||
      ''
    ).slice(0, 1200);

    const mcpUserPrompt = `ACTIVE WEBSITE CONTEXT (CANONICAL REACT ENGINE & BLUEPRINT SNAPSHOT):
- Account Site Connected: ${dbSite ? `YES (siteId="${dbSite.id}", status="${dbSite.status}", liveUrl="${dbSite.liveUrl || ''}")` : 'Guest session (browser storage only unless signed in)'}
- Active Template: "${activeTemplateMeta.name}" (id="${activeTemplateId}", default swatches=${activeTemplateMeta.swatches.join('/')})
- Effective Palette & Contrast: ${JSON.stringify(siteInspection.effectivePalette)} | WCAG=${JSON.stringify(siteInspection.contrastAudit)}
- Effective Viewport Design:
  * Mobile (<768px): ${JSON.stringify(siteInspection.effectiveDesign.mobile)}
  * Tablet (768-1023px): ${JSON.stringify(siteInspection.effectiveDesign.tablet)}
  * Desktop (>=1024px): ${JSON.stringify(siteInspection.effectiveDesign.desktop)}
- Rendered DOM Order: ${siteInspection.renderedSections.map((s) => `${s.id}[${s.type}]`).join(' -> ')}
- Skipped Sections: ${JSON.stringify(siteInspection.skippedSections)}
- Auto Visual & Launch QA Findings: ${JSON.stringify(siteInspection.qaFindings)}
- SEO Audit: ${JSON.stringify(siteInspection.seoAudit)}
- Active Injection Slots: ${JSON.stringify(siteInspection.activeInjections)} (available: ${siteInspection.availableSlots.join(', ')})
- Brand Logo: ${resolveBlueprintLogoUrl(workingBlueprint) || 'Not uploaded yet'}
- Brand Signature Color: ${workingBlueprint.profile?.brandColor || 'Auto (template default)'}
- Configured Social Links: ${JSON.stringify(resolveBlueprintSocialMap(workingBlueprint))}
${Object.keys(activeSlotMap).length > 0 ? `- Current Active Slot HTML: ${JSON.stringify(activeSlotMap).slice(0, 2400)}` : ''}
${activeCustomCss ? `- Active Custom CSS: ${activeCustomCss}` : ''}
- Active Niche: "${workingBlueprint.nicheId}"
- Profile Name: "${workingBlueprint.profile.name}"
- Headline: "${workingBlueprint.customCopy?.headline || workingBlueprint.profile.tagline || ''}"
- Bio: "${workingBlueprint.customCopy?.subheadline || workingBlueprint.profile.bio || ''}"
- Location & Currency: city="${workingBlueprint.profile.city || ''}", country="${workingBlueprint.profile.country || ''}", currency="${workingBlueprint.profile.currency}"
- WhatsApp: "${workingBlueprint.modules?.whatsapp?.phoneNumber || '(not configured)'}"
- Services (${workingBlueprint.modules?.services?.items?.length || 0} items, plan="${resolvedPlan}"):
${serviceSummary.join('\n') || '  (none yet)'}
- Products (${workingBlueprint.modules?.products?.items?.length || 0} items):
${productSummary.join('\n') || '  (none yet)'}
${entitiesSummary}
- Media Inventory (${workingBlueprint.mediaVault?.length || 0} items):
${JSON.stringify(siteInspection.mediaInventory)}
${targetedFocusBlock ? `\n${targetedFocusBlock}` : ''}
${
  recentHistory.length > 0
    ? `\nRECENT CONVERSATION (for follow-up context):\n${recentHistory
        .map((m) => `${m.role === 'user' ? 'Vendor' : 'Assistant'}: ${m.content}`)
        .join('\n')}`
    : ''
}

VENDOR REQUEST: "${message}"`;

    const candidateModels = getOrderedGeminiModels();
    const requestStartedAt = Date.now();
    const TOTAL_REQUEST_BUDGET_MS = 48_000;
    let mcpLastError: any = null;

    for (let modelIdx = 0; modelIdx < candidateModels.length; modelIdx++) {
      const modelName = candidateModels[modelIdx];
      const isLastCandidate = modelIdx === candidateModels.length - 1;
      const maxAttempts = isLastCandidate ? 2 : 1;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const remainingBudgetBeforeModel = TOTAL_REQUEST_BUDGET_MS - (Date.now() - requestStartedAt);
        if (remainingBudgetBeforeModel < 5000) {
          break;
        }

        try {
          const mcpModel = genAI.getGenerativeModel({
            model: modelName,
            tools: [
              {
                functionDeclarations: [
                  ...toGeminiFunctionDeclarations(true),
                  STUDIO_ARCHITECT_TOOL_DECLARATION,
                ],
              },
            ],
            toolConfig: { functionCallingConfig: { mode: FunctionCallingMode.AUTO } },
            generationConfig: {
              temperature: 0.25,
              maxOutputTokens: 8192,
            },
            systemInstruction: mcpSystemInstruction,
          });

          // Explicit Content[] with role='user' for functionResponse turns
          // (ChatSession.sendMessage wraps them in role='function', which Gemini v1beta rejects with 400).
          const contents: Content[] = [{ role: 'user', parts: [{ text: mcpUserPrompt }] }];
          let bpCursor = workingBlueprint;
          const toolCalls: Array<{
            name: string;
            args: Record<string, any>;
            ok: boolean;
            summary: string;
            error?: string;
          }> = [];
          const changesApplied: string[] = [];
          let templateSwitched = false;
          let mutatedBlueprint = false;
          let shouldPublish = false;
          let shouldUnpublish = false;
          let architectedTemplateMeta: { name: string; savedToMyCustom: boolean } | null = null;
          let finalTextReply = '';

          let nudgedForToolCall = false;
          const looksLikeEditRequest =
            Boolean(targetElement) ||
            /\b(add|fix|change|update|make|set|adjust|increase|decrease|margin|padding|spacing|color|colour|font|remove|delete|hide|show|move|swap|replace|rewrite|redesign|upgrade|center|align|left|right)\b/i.test(
              message
            );

          const perRoundCapMs = modelName.includes('lite') ? 16_000 : 14_000;
          const maxRounds = copilotMode === 'full-redesign-mcp' ? 5 : 4;
          for (let round = 0; round < maxRounds; round++) {
            const remainingBudgetMs = TOTAL_REQUEST_BUDGET_MS - (Date.now() - requestStartedAt);
            if (remainingBudgetMs < 4500) {
              if (toolCalls.length > 0) {
                // Already applied edits in earlier rounds — return cleanly instead of timing out!
                break;
              }
              throw new Error(`Timeout: request budget exhausted before ${modelName} could respond`);
            }

            const roundTimeoutMs = Math.min(perRoundCapMs, remainingBudgetMs);
            const result: any = await generateContentWithTimeout(
              mcpModel,
              { contents },
              roundTimeoutMs,
              modelName
            );

            const firstCandidate = result?.response?.candidates?.[0];
            const finishReason = firstCandidate?.finishReason;
            const candidateContent = firstCandidate?.content as Content | undefined;
            const fnCalls =
              typeof result?.response?.functionCalls === 'function'
                ? result.response.functionCalls() || []
                : [];

            if (fnCalls.length === 0) {
              try {
                finalTextReply = result?.response?.text?.()?.trim() || '';
              } catch {
                finalTextReply = '';
              }

              // Never silently swallow an empty model output (e.g. MAX_TOKENS during thinking) —
              // force a retry / fallback to the next candidate model.
              if (!finalTextReply && toolCalls.length === 0) {
                throw new Error(
                  `Empty model response from ${modelName} (finishReason=${String(finishReason || 'unknown')})`
                );
              }

              // If the vendor clearly requested an edit (especially with a targeted element)
              // and the model answered without invoking any tool on round 0, nudge once to act.
              if (
                round === 0 &&
                toolCalls.length === 0 &&
                looksLikeEditRequest &&
                !nudgedForToolCall
              ) {
                nudgedForToolCall = true;
                if (candidateContent && Array.isArray(candidateContent.parts)) {
                  contents.push(candidateContent);
                }
                contents.push({
                  role: 'user',
                  parts: [
                    {
                      text: 'Please apply the requested website change now by calling the appropriate Cuzmify MCP tool(s) (such as inject_slot, customize_template_design, customize_template_copy, or upsert_custom_section), then briefly confirm what you updated.',
                    },
                  ],
                });
                finalTextReply = '';
                continue;
              }

              break;
            }

            contents.push(
              candidateContent && Array.isArray(candidateContent.parts)
                ? candidateContent
                : {
                    role: 'model',
                    parts: fnCalls.map((fc: any) => ({
                      functionCall: { name: fc.name, args: fc.args || {} },
                    })),
                  }
            );

            const responseParts: Part[] = [];

            for (const fnCall of fnCalls) {
              if (!fnCall?.name) continue;
              const args = (fnCall.args || {}) as Record<string, any>;

              if (fnCall.name === 'list_enquiries') {
                if (!dbSite) {
                  const msg = 'No cloud website linked yet. Sign in to view client booking enquiries.';
                  toolCalls.push({ name: 'list_enquiries', args, ok: false, summary: msg, error: msg });
                  responseParts.push({
                    functionResponse: { name: 'list_enquiries', response: { ok: false, error: msg } },
                  });
                  continue;
                }
                const limit = Math.min(25, Math.max(1, Number(args.limit) || 10));
                const leads = await prisma.enquiry.findMany({
                  where: { siteId: dbSite.id },
                  orderBy: { createdAt: 'desc' },
                  take: limit,
                  select: {
                    id: true,
                    clientName: true,
                    clientPhone: true,
                    serviceName: true,
                    status: true,
                    createdAt: true,
                  },
                });
                const summary = `Fetched ${leads.length} booking enquiries`;
                toolCalls.push({ name: 'list_enquiries', args, ok: true, summary });
                changesApplied.push(summary);
                responseParts.push({
                  functionResponse: {
                    name: 'list_enquiries',
                    response: { ok: true, count: leads.length, enquiries: leads },
                  },
                });
                continue;
              }

              if (fnCall.name === 'publish_site') {
                if (!dbSite) {
                  const msg = 'Sign in and save your website once to publish to a live link.';
                  toolCalls.push({ name: 'publish_site', args, ok: false, summary: msg, error: msg });
                  responseParts.push({
                    functionResponse: { name: 'publish_site', response: { ok: false, error: msg } },
                  });
                  continue;
                }
                shouldPublish = true;
                shouldUnpublish = false;
                mutatedBlueprint = true;
                const cleanSlug =
                  dbSite.subdomain ||
                  (bpCursor.profile.name || dbSite.name || 'studio')
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, '')
                    .slice(0, 30) ||
                  'studio';
                const canonicalLiveUrl =
                  resolveCanonicalSiteUrl({
                    subdomain: cleanSlug,
                    customDomain: dbSite.customDomain,
                    fallbackId: dbSite.id,
                  }) || `https://${cleanSlug}.cuzmify.com`;
                const summary = `Published site live at ${canonicalLiveUrl}`;
                toolCalls.push({ name: 'publish_site', args, ok: true, summary });
                changesApplied.push(summary);
                responseParts.push({
                  functionResponse: {
                    name: 'publish_site',
                    response: {
                      ok: true,
                      liveUrl: canonicalLiveUrl,
                      template: TEMPLATE_ENGINES[resolveTemplateEngineId(bpCursor.templateId)].name,
                    },
                  },
                });
                continue;
              }

              if (fnCall.name === 'unpublish_site') {
                if (!dbSite || !accountUserId || dbSite.userId !== accountUserId) {
                  const msg = 'Please sign in to take your site offline.';
                  toolCalls.push({ name: 'unpublish_site', args, ok: false, summary: msg, error: msg });
                  responseParts.push({
                    functionResponse: { name: 'unpublish_site', response: { ok: false, error: msg } },
                  });
                  continue;
                }
                shouldUnpublish = true;
                shouldPublish = false;
                const summary = 'Taken website offline (status set to draft)';
                toolCalls.push({ name: 'unpublish_site', args, ok: true, summary });
                changesApplied.push(summary);
                responseParts.push({
                  functionResponse: { name: 'unpublish_site', response: { ok: true, status: 'draft' } },
                });
                continue;
              }

              if (fnCall.name === 'architect_site_layout') {
                const visMap: Record<string, boolean> = {};
                if (Array.isArray(args.hideSections)) {
                  for (const k of args.hideSections) visMap[String(k)] = false;
                }
                if (Array.isArray(args.showSections)) {
                  for (const k of args.showSections) visMap[String(k)] = true;
                }
                const planInput: Partial<AiArchitecturePlan> = {
                  archetypeName:
                    typeof args.archetypeName === 'string'
                      ? args.archetypeName
                      : 'Custom Composable Layout',
                  baseTemplateId: args.baseTemplateId,
                  design: {
                    heroLayout: args.heroLayout,
                    navStyle: args.navStyle,
                    fontMood: args.fontMood,
                    cardStyle: args.cardStyle,
                    backgroundPattern: args.backgroundPattern,
                    sectionTransition: args.sectionTransition,
                    galleryLayout: args.galleryLayout,
                    servicesLayout: args.servicesLayout,
                    buttonRadius: args.buttonRadius,
                    backgroundColor: args.backgroundColor,
                    surfaceColor: args.surfaceColor,
                    textColor: args.textColor,
                    accentColor: args.accentColor,
                    heroSlideshow: args.heroSlideshow,
                    hideHeroImage: args.hideHeroImage,
                  },
                  sectionOrder: Array.isArray(args.sectionOrder) ? args.sectionOrder : undefined,
                  sectionVisibility: Object.keys(visMap).length > 0 ? visMap : undefined,
                };
                const explicitSave = Boolean(args.saveAsCustomTemplate);
                const applied = applyArchitectPlanToBlueprint(bpCursor, planInput, {
                  prompt: message,
                  saveToCustomLibrary: explicitSave,
                });
                if (applied.blueprint.templateId !== bpCursor.templateId) {
                  templateSwitched = true;
                }
                bpCursor = applied.blueprint;
                mutatedBlueprint = true;
                architectedTemplateMeta = {
                  name: applied.archetypeName,
                  savedToMyCustom: Boolean(applied.savedCustomTemplateId),
                };
                const summary = applied.savedCustomTemplateId
                  ? `Architected "${applied.archetypeName}" & saved to My Custom templates (${applied.changesApplied.join('; ')})`
                  : `Architected "${applied.archetypeName}" (${applied.changesApplied.join('; ')})`;
                toolCalls.push({ name: 'architect_site_layout', args, ok: true, summary });
                changesApplied.push(
                  ...applied.changesApplied,
                  ...(applied.savedCustomTemplateId
                    ? [`Saved "${applied.archetypeName}" under Templates → My Custom`]
                    : [])
                );
                responseParts.push({
                  functionResponse: {
                    name: 'architect_site_layout',
                    response: {
                      ok: true,
                      archetypeName: applied.archetypeName,
                      savedCustomTemplateId: applied.savedCustomTemplateId || null,
                      savedToMyCustom: Boolean(applied.savedCustomTemplateId),
                      changes: applied.changesApplied,
                      templateId: bpCursor.templateId,
                    },
                  },
                });
                continue;
              }

              const exec = executeBlueprintMcpTool(fnCall.name, args, bpCursor, {
                plan: resolvedPlan,
                siteMeta: dbSite
                  ? {
                      id: dbSite.id,
                      subdomain: dbSite.subdomain,
                      status: dbSite.status,
                      customDomain: dbSite.customDomain,
                    }
                  : undefined,
              });
              bpCursor = exec.blueprint;
              const isReadOnlyTool =
                fnCall.name === 'get_site_blueprint' || fnCall.name === 'inspect_rendered_page';
              if (exec.ok && !isReadOnlyTool) {
                mutatedBlueprint = true;
              }
              if (fnCall.name === 'switch_template_style' && exec.ok) {
                templateSwitched = true;
              }
              toolCalls.push({
                name: fnCall.name,
                args,
                ok: exec.ok,
                summary: exec.changeSummary,
                ...(exec.error ? { error: exec.error } : {}),
              });
              if (exec.ok && !isReadOnlyTool && exec.changeSummary) {
                changesApplied.push(exec.changeSummary);
              } else if (!exec.ok && exec.error) {
                changesApplied.push(exec.error);
              }

              responseParts.push({
                functionResponse: {
                  name: fnCall.name,
                  response: {
                    ok: exec.ok,
                    summary: exec.changeSummary,
                    ...(exec.data ? { data: exec.data } : {}),
                    ...(exec.error ? { error: exec.error } : {}),
                  },
                },
              });
            }

            contents.push({ role: 'user', parts: responseParts });
          }

          let savedToAccount = false;
          let liveUrl: string | null = dbSite?.liveUrl || null;
          if (
            (mutatedBlueprint || shouldPublish || shouldUnpublish) &&
            dbSite &&
            accountUserId &&
            dbSite.userId === accountUserId
          ) {
            const rendered = renderTemplateEngine(bpCursor.templateId, bpCursor, { siteId: dbSite.id });
            const cleanSub =
              dbSite.subdomain ||
              (bpCursor.profile.name || dbSite.name || 'studio')
                .toLowerCase()
                .replace(/[^a-z0-9]/g, '')
                .slice(0, 30) ||
              'studio';
            liveUrl =
              resolveCanonicalSiteUrl({
                subdomain: cleanSub,
                customDomain: dbSite.customDomain,
                fallbackId: dbSite.id,
              }) || `https://${cleanSub}.cuzmify.com`;
            const nextBpStr = JSON.stringify(bpCursor);
            const aiPublishFields = shouldPublish
              ? {
                  status: 'live',
                  subdomain: cleanSub,
                  liveUrl,
                  publishedBlueprintData: nextBpStr,
                  publishedHtmlContent: rendered.fullHtml,
                  publishedTemplateId: rendered.templateId,
                  publishedAt: new Date(),
                }
              : dbSite.status === 'live' && !dbSite.publishedBlueprintData && dbSite.blueprintData
                ? {
                    // Freeze pre-migration live snapshot before saving new AI draft edits
                    publishedBlueprintData: dbSite.blueprintData,
                    publishedHtmlContent: dbSite.htmlContent,
                    publishedTemplateId: dbSite.templateId,
                    publishedAt: dbSite.updatedAt || new Date(),
                  }
                : {};
            await prisma.site.update({
              where: { id: dbSite.id },
              data: {
                name: bpCursor.profile.name || dbSite.name,
                nicheId: bpCursor.nicheId || dbSite.nicheId,
                templateId: rendered.templateId,
                template: TEMPLATE_ENGINES[rendered.templateId].name,
                category: bpCursor.profile.category || dbSite.category,
                currency: bpCursor.profile.currency || dbSite.currency,
                whatsappPhone: bpCursor.modules?.whatsapp?.phoneNumber || dbSite.whatsappPhone,
                instagramHandle: bpCursor.profile.instagramHandle || dbSite.instagramHandle,
                blueprintData: nextBpStr,
                htmlContent: rendered.fullHtml,
                ...aiPublishFields,
                ...(shouldUnpublish ? { status: 'draft' } : {}),
                updatedAt: new Date(),
              },
            });
            if (shouldPublish || shouldUnpublish) {
              revalidatePublicSiteCache({
                id: dbSite.id,
                name: bpCursor.profile.name || dbSite.name,
                subdomain: cleanSub,
                domain: dbSite.domain,
                customDomain: dbSite.customDomain,
                previousSubdomain: dbSite.subdomain,
              });
            }
            savedToAccount = true;
          }

          const finalTplName = TEMPLATE_ENGINES[resolveTemplateEngineId(bpCursor.templateId)].name;
          if (!finalTextReply) {
            finalTextReply =
              changesApplied.length > 0
                ? `Updated your ${finalTplName} site (${changesApplied.join('; ')})${savedToAccount ? ' and saved to your account.' : '.'}`
                : `Your ${finalTplName} site is ready. Ask me to change copy, colors, sections, services, photos, or publish live.`;
          }

          markGeminiModelHealthy(modelName);
          return NextResponse.json({
            success: true,
            source: 'gemini-mcp',
            model: modelName,
            intent: copilotMode,
            aiReply: finalTextReply,
            theme: currentTheme,
            activeTemplateId: resolveTemplateEngineId(bpCursor.templateId),
            activeTemplateName: finalTplName,
            changesApplied,
            toolCalls,
            templateSwitched,
            architectedTemplateMeta,
            published: shouldPublish,
            savedToAccount,
            savedSiteId: dbSite?.id || null,
            liveUrl,
            updatedBlueprint: mutatedBlueprint ? bpCursor : null,
            updatedHtml: null,
            updatedElementHtml: null,
            blueprintUpdates: null,
          });
        } catch (candidateErr: any) {
          mcpLastError = candidateErr;
          const isTransient = isTransientGeminiError(candidateErr);
          if (isTransient) {
            markGeminiModelDegraded(modelName);
          }

          console.warn(
            `[AI Chat MCP] Model ${modelName} (attempt ${attempt + 1}/${maxAttempts}) failed:`,
            candidateErr?.message
          );

          const remainingAfterErr = TOTAL_REQUEST_BUDGET_MS - (Date.now() - requestStartedAt);
          if (isLastCandidate && isTransient && attempt === 0 && remainingAfterErr > 10_000) {
            await new Promise((r) => setTimeout(r, 900));
            continue;
          }
          break;
        }
      }
    }

    return NextResponse.json(
      {
        error:
          'Cuzmify AI is experiencing a brief surge in traffic right now. Please tap Retry in a few seconds.',
        details: mcpLastError?.message || 'All AI models temporarily unavailable.',
      },
      { status: 503 }
    );
  } catch (err: any) {
    console.error('[AI Chat API Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to process AI chat request' },
      { status: 500 }
    );
  }
}
