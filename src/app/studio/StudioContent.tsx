'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { EditorProvider } from '@/studio/engine/EditorContext';
import { EditorShell } from '@/studio/EditorShell';
import { StudioAuthGate } from '@/studio/StudioAuthGate';
import { MobileGuard } from '@/studio/MobileGuard';
import { resolveNicheBlueprint } from '@/core/niche-blueprints';
import { resolveTemplateEngineId } from '@/core/template-engines';
import { resolveTemplatePreset } from '@/core/template-presets';
import type { BusinessBlueprint } from '@/core/blueprint-schema';
import type { ThemeName } from '@/core/project-schema';
import { StudioLoader } from '@/studio/StudioLoader';
import { seedStudioSitePayload, type StudioSitePayload } from '@/studio/engine/studio-site-cache';

export interface StudioInitialUser {
  id: string | null;
  name: string | null;
  email: string | null;
  image: string | null;
}

export default function StudioContent({
  initialUser = null,
  initialSitePayload = null,
}: {
  initialUser?: StudioInitialUser | null;
  initialSitePayload?: StudioSitePayload | null;
}) {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  const nameParam = searchParams.get('name') || searchParams.get('importName');
  const templateParam = searchParams.get('template') || searchParams.get('templateId');
  const categoryParam = searchParams.get('category') || searchParams.get('nicheId');
  const currencyParam = searchParams.get('currency');
  const whatsappParam = searchParams.get('whatsapp');
  const instagramParam = searchParams.get('instagram');
  const brandColorParam = searchParams.get('brandColor');
  const projectId = searchParams.get('projectId') ?? 'proj_default';

  // Seed shared client-side studio site cache immediately so EditorShell & EditorService make 0 duplicate API calls
  const seededRef = React.useRef(false);
  if (!seededRef.current && initialSitePayload) {
    seedStudioSitePayload(projectId, initialSitePayload);
    seededRef.current = true;
  }

  const effectiveUser = session?.user || initialUser;
  const ssrSite = initialSitePayload?.site || null;
  const ssrBlueprint = React.useMemo<BusinessBlueprint | null>(() => {
    const raw = ssrSite?.blueprintData;
    if (!raw) return null;
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return parsed && parsed.profile ? (parsed as BusinessBlueprint) : null;
    } catch {
      return null;
    }
  }, [ssrSite?.blueprintData]);

  if (status === 'loading' && !effectiveUser) {
    return <StudioLoader subtitle="Verifying Cuzmify session…" className="h-screen w-screen" />;
  }

  if (!effectiveUser) {
    return <StudioAuthGate callbackUrl={`/studio?${searchParams.toString()}`} />;
  }

  const resolvedNiche = resolveNicheBlueprint(categoryParam || ssrBlueprint?.nicheId || ssrSite?.nicheId);
  const urlPreset = templateParam ? resolveTemplatePreset(templateParam) : null;
  const resolvedTemplate = urlPreset
    ? urlPreset.baseTemplateId
    : ssrBlueprint?.templateId
      ? resolveTemplateEngineId(ssrBlueprint.templateId)
      : ssrSite?.templateId
        ? resolveTemplateEngineId(ssrSite.templateId)
        : resolvedNiche.recommendedTemplate;
  const initialTheme: ThemeName =
    (ssrSite?.theme as ThemeName) ||
    (urlPreset
      ? urlPreset.previewMeta.dark
        ? 'dark-obsidian'
        : 'bram-light'
      : resolvedTemplate === 'noir-showcase'
        ? 'dark-obsidian'
        : 'bram-light');
  const cleanAccountFirst = effectiveUser?.name
    ? effectiveUser.name
        .split(/[@._\s]+/)[0]
        .replace(/^\w/, (c) => c.toUpperCase())
    : '';
  const userAccountName = cleanAccountFirst ? `${cleanAccountFirst}'s Studio` : 'My Studio';
  const initialBusinessName = nameParam || ssrBlueprint?.profile?.name || ssrSite?.name || userAccountName;

  return (
    <MobileGuard>
      <EditorProvider
        initialBusinessName={initialBusinessName}
        initialTheme={initialTheme}
        projectId={projectId}
        initialCurrency={(currencyParam as any) || ssrBlueprint?.profile?.currency || 'NGN'}
        initialCategory={resolvedNiche.label}
        initialNicheId={resolvedNiche.id}
        initialWhatsapp={whatsappParam || undefined}
        initialInstagram={instagramParam || undefined}
        initialBrandColor={brandColorParam || undefined}
        initialTemplate={urlPreset ? urlPreset.id : resolvedTemplate}
        initialBlueprint={ssrBlueprint}
      >
        <EditorShell
          initialBusinessName={initialBusinessName}
          initialTheme={initialTheme}
          projectId={projectId}
        />
      </EditorProvider>
    </MobileGuard>
  );
}
