import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { createDefaultBlueprint, type BusinessBlueprint } from '@/core/blueprint-schema';
import { TEMPLATE_ENGINES, renderTemplateEngine } from '@/core/template-engines';
import {
  applyArchitectPlanToBlueprint,
  generateArchitectPlanWithGemini,
} from '@/lib/ai-blueprint-architect';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const prompt = String(body?.prompt || '').trim();
    const keepBrandColor = Boolean(body?.keepBrandColor);
    const saveToCustomLibrary = Boolean(body?.saveToCustomLibrary);
    const incomingBlueprint = body?.blueprint as BusinessBlueprint | undefined;

    if (!prompt) {
      return NextResponse.json({ error: 'Please describe the layout or vibe you want.' }, { status: 400 });
    }
    if (prompt.length > 1500) {
      return NextResponse.json({ error: 'Prompt is too long (max 1,500 characters).' }, { status: 400 });
    }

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
          typeof body?.siteId === 'string' && body.siteId !== 'proj_default' ? body.siteId : undefined;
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
      console.warn('[AI Architect] Account lookup warning:', authErr);
    }

    let workingBlueprint: BusinessBlueprint;
    if (incomingBlueprint && incomingBlueprint.profile) {
      workingBlueprint = JSON.parse(JSON.stringify(incomingBlueprint));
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
      workingBlueprint = createDefaultBlueprint({ name: 'My Studio' });
    }

    const { plan, model, source } = await generateArchitectPlanWithGemini(prompt, workingBlueprint, {
      keepBrandColor,
    });
    const { blueprint: updatedBlueprint, archetypeName, savedCustomTemplateId, changesApplied } =
      applyArchitectPlanToBlueprint(workingBlueprint, plan, {
        keepBrandColor,
        prompt,
        saveToCustomLibrary,
      });

    let savedToAccount = false;
    if (dbSite && accountUserId && dbSite.userId === accountUserId) {
      try {
        const rendered = renderTemplateEngine(updatedBlueprint.templateId, updatedBlueprint, {
          siteId: dbSite.id,
        });
        const nextBpStr = JSON.stringify(updatedBlueprint);
        const freezeLiveFields =
          dbSite.status === 'live' && !dbSite.publishedBlueprintData && dbSite.blueprintData
            ? {
                publishedBlueprintData: dbSite.blueprintData,
                publishedHtmlContent: dbSite.htmlContent,
                publishedTemplateId: dbSite.templateId,
                publishedAt: dbSite.updatedAt || new Date(),
              }
            : {};
        await prisma.site.update({
          where: { id: dbSite.id },
          data: {
            templateId: rendered.templateId,
            template: TEMPLATE_ENGINES[rendered.templateId].name,
            blueprintData: nextBpStr,
            htmlContent: rendered.fullHtml,
            ...freezeLiveFields,
            updatedAt: new Date(),
          },
        });
        savedToAccount = true;
      } catch (saveErr) {
        console.warn('[AI Architect] Draft DB save warning:', saveErr);
      }
    }

    return NextResponse.json({
      success: true,
      source,
      model,
      archetypeName,
      savedCustomTemplateId,
      summary: plan.summary || `Designed "${archetypeName}" on your composable Cuzmify sections.`,
      changesApplied,
      savedToAccount,
      savedSiteId: dbSite?.id || null,
      updatedBlueprint,
    });
  } catch (err: any) {
    console.error('[AI Architect API Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Could not design layout right now. Please try again.' },
      { status: 500 }
    );
  }
}
