import { describe, it, expect } from 'vitest';
import { AIEngine } from '@/studio/ai/AIEngine';
import { createDefaultBlueprint } from '@/core/blueprint-schema';
import {
  buildBlueprintEntitiesSummary,
  buildTargetedFocusPromptBlock,
  classifyAiCopilotMode,
} from '@/lib/ai-copilot-context';

describe('AI Architecture & Intent Processing', () => {
  it('correctly detects Bridal niche from wedding prompts', () => {
    const plan = AIEngine.generateTransformation('Transform into a luxury bridal atelier with wedding trials');
    expect(plan.nicheDetected).toBe('Bridal & Destination Weddings');
    expect(plan.heroHeadline).toContain('Bridal');
    expect(plan.services?.length).toBeGreaterThan(0);
  });

  it('correctly detects Ultra-Luxury VIP Artistry from vip/gold prompts', () => {
    const plan = AIEngine.generateTransformation('Make it ultra luxury VIP red carpet style with gold accents');
    expect(plan.nicheDetected).toBe('Ultra-Luxury VIP Artistry');
    expect(plan.theme).toBe('luxury');
  });

  it('correctly detects Medical Aesthetics from medspa/clinical prompts', () => {
    const plan = AIEngine.generateTransformation('Change to a clinical medical spa and skin rejuvenation clinic');
    expect(plan.nicheDetected).toBe('Medical Aesthetic & Skin Clinic');
    expect(plan.theme).toBe('minimal');
  });

  it('rewrites inline text with the luxury tone action', () => {
    const res = AIEngine.rewriteInlineText('Book your makeup session today', 'tone_luxury');
    expect(res.transformed).toContain('Bespoke');
    expect(res.action).toBe('Luxury Tone');
  });

  it('generates punchy and high-converting WhatsApp hooks', () => {
    const res = AIEngine.rewriteInlineText('Bridal Package Trial', 'whatsapp_hook');
    expect(res.transformed).toContain('WhatsApp Booking');
    expect(res.transformed).toContain('Bridal Package Trial');
  });

  it('generates multiple creative variations on request', () => {
    const res = AIEngine.rewriteInlineText('Flawless 24-Hour HD Makeup', 'variations');
    expect(res.variations).toBeDefined();
    expect(res.variations?.length).toBe(3);
  });

  it('routes targeted, add-section, full-redesign, and standard prompts cleanly onto Blueprint-first MCP modes', () => {
    expect(
      classifyAiCopilotMode('make this heading gold', { id: 'sec-ba', tagName: 'section' })
    ).toBe('targeted-mcp');
    expect(classifyAiCopilotMode('add a before and after section')).toBe('add-section-mcp');
    expect(classifyAiCopilotMode('add faq section for bridal deposits')).toBe('add-section-mcp');
    expect(classifyAiCopilotMode('full redesign with a dark luxury vibe')).toBe('full-redesign-mcp');
    expect(classifyAiCopilotMode('build a custom template with a 50/50 split and no nav')).toBe(
      'full-redesign-mcp'
    );
    expect(classifyAiCopilotMode('give me a blurred glass profile card')).toBe('full-redesign-mcp');
    expect(classifyAiCopilotMode('update my hero headline to feel more editorial')).toBe(
      'standard-mcp'
    );
  });

  it('builds surgical targeted focus prompt blocks and Blueprint entity summaries for MCP Copilot', () => {
    const bp = createDefaultBlueprint({ name: 'Maison Zuri', city: 'Lagos' });
    bp.customSections = [
      {
        id: 'sec-ba-1',
        title: 'Glam Transformation',
        layout: 'before_after',
        beforeImageUrl: 'https://example.com/b.jpg',
        afterImageUrl: 'https://example.com/a.jpg',
      },
    ];
    bp.faqs = [{ id: 'faq-1', question: 'Do you travel?', answer: 'Yes.' }];
    bp.testimonials = [{ id: 't-1', clientName: 'Amara', quote: 'Stunning!' }];

    const entities = buildBlueprintEntitiesSummary(bp);
    expect(entities).toContain('id="sec-ba-1"');
    expect(entities).toContain('layout="before_after"');
    expect(entities).toContain('id="faq-1"');
    expect(entities).toContain('id="t-1"');

    const focus = buildTargetedFocusPromptBlock(
      { id: 'sec-ba-1', tagName: 'section', text: 'Glam Transformation' },
      bp
    );
    expect(focus).toContain('TARGETED ELEMENT / SECTION FOCUS');
    expect(focus).toContain('upsert_custom_section(id="sec-ba-1"');
  });
});
