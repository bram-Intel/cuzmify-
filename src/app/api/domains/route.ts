import { NextResponse } from 'next/server';
import { resolve4, resolveCname, resolveNs } from 'dns/promises';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import {
  addDomainToVercelProject,
  computeCuzmifyDomainPrice,
  computeDaysUntilExpiry,
  fetchVercelDomainRecordsAndStatus,
  getDomainPricingConfig,
  getVercelApiCredentials,
  normalizeDomainInput,
  removeDomainFromVercelProject,
  VERCEL_FALLBACK_APEX_IP,
  VERCEL_NAMESERVERS,
} from '@/lib/domain-registrar';
import { revalidatePublicSiteCache } from '@/lib/public-site-loader';

async function resolveSessionUser() {
  const session = await auth();
  if (!session?.user?.email && !session?.user?.id) return null;
  return session.user.id
    ? prisma.user.findUnique({ where: { id: session.user.id } })
    : prisma.user.findUnique({ where: { email: session.user.email! } });
}

/**
 * POST /api/domains
 * Connects a Pro user's existing custom domain (BYOD), registers apex + www on Vercel,
 * and returns authoritative DNS records (A, CNAME, TXT verification) + optional Nameservers.
 */
export async function POST(req: Request) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { siteId, customDomain: rawDomain } = await req.json();
    const cleanDomain = normalizeDomainInput(rawDomain || '');

    if (
      !cleanDomain ||
      !cleanDomain.includes('.') ||
      cleanDomain.endsWith('.cuzmify.com') ||
      cleanDomain.endsWith('.vercel.app')
    ) {
      return NextResponse.json(
        { error: 'Enter a valid custom domain such as yourbrand.com or yourbrand.com.ng' },
        { status: 400 }
      );
    }

    const site =
      siteId && siteId !== 'proj_default'
        ? await prisma.site.findUnique({ where: { id: siteId } })
        : await prisma.site.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' } });

    if (!site || site.userId !== user.id) {
      return NextResponse.json(
        { error: 'Save your website first before connecting a domain.' },
        { status: 400 }
      );
    }

    if (site.plan !== 'pro' && user.plan !== 'pro') {
      return NextResponse.json(
        { error: 'Upgrade to Cuzmify Pro to connect a custom .com or .com.ng domain.', requiresPro: true },
        { status: 402 }
      );
    }

    const conflict = await prisma.site.findUnique({ where: { customDomain: cleanDomain } });
    if (conflict && conflict.id !== site.id) {
      return NextResponse.json(
        { error: 'This domain is already connected to another site.' },
        { status: 409 }
      );
    }

    // If replacing an older custom domain on this site, clean it up on Vercel first
    if (site.customDomain && site.customDomain !== cleanDomain) {
      await removeDomainFromVercelProject(site.customDomain);
    }

    const added = await addDomainToVercelProject(cleanDomain);
    const liveConfig = await fetchVercelDomainRecordsAndStatus(cleanDomain);

    // Merge any verification TXT records returned immediately on add
    const mergedRecords = [...liveConfig.dnsRecords];
    for (const vRec of added.verificationRecords) {
      if (!mergedRecords.some((r) => r.type === vRec.type && r.value === vRec.value)) {
        mergedRecords.push(vRec);
      }
    }

    const updated = await prisma.site.update({
      where: { id: site.id },
      data: {
        customDomain: cleanDomain,
        domain: cleanDomain,
        domainVerified: liveConfig.verifiedOnVercel,
      },
    });
    revalidatePublicSiteCache({
      id: site.id,
      name: site.name,
      subdomain: site.subdomain,
      domain: updated.domain,
      customDomain: updated.customDomain,
      previousDomain: site.domain,
      previousCustomDomain: site.customDomain,
    });

    return NextResponse.json({
      success: true,
      customDomain: updated.customDomain,
      verified: updated.domainVerified,
      vercelProvisioned: added.ok,
      dnsRecords: mergedRecords,
      nameservers: liveConfig.nameservers,
    });
  } catch (err: any) {
    console.error('[POST /api/domains Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to connect custom domain' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/domains?siteId=...
 * Checks live DNS propagation (A, CNAME, or Vercel Nameservers) + Vercel SSL config
 * and returns the user's recent domain purchase orders.
 */
export async function GET(req: Request) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const siteId = searchParams.get('siteId') || '';
    const skipDnsLookup = searchParams.get('skipDnsLookup') === '1';

    const site =
      siteId && siteId !== 'proj_default'
        ? await prisma.site.findUnique({ where: { id: siteId } })
        : await prisma.site.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' } });

    if (!site || site.userId !== user.id) {
      return NextResponse.json({
        plan: user.plan || 'free',
        customDomain: null,
        verified: false,
        orders: [],
      });
    }

    let recentOrders: Array<{
      id: string;
      reference: string;
      domain: string;
      orderType: string;
      status: string;
      chargedNgnMajor: number;
      wholesaleUsd: number;
      renewalUsd: number | null;
      expiresAt: Date | null;
      errorMessage: string | null;
      createdAt: Date;
    }> = [];
    try {
      recentOrders = await prisma.domainOrder.findMany({
        where: { userId: user.id, siteId: site.id },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          reference: true,
          domain: true,
          orderType: true,
          status: true,
          chargedNgnMajor: true,
          wholesaleUsd: true,
          renewalUsd: true,
          expiresAt: true,
          errorMessage: true,
          createdAt: true,
        },
      });
    } catch {
      recentOrders = [];
    }

    const activePurchasedOrder =
      recentOrders
        .filter((o) => o.status === 'active' && (!site.customDomain || o.domain === site.customDomain))
        .sort((a, b) => (b.expiresAt?.getTime() || 0) - (a.expiresAt?.getTime() || 0))[0] || null;

    const pricingCfg = getDomainPricingConfig();
    const activeDomainRegistration = activePurchasedOrder
      ? (() => {
          const daysLeft = activePurchasedOrder.expiresAt
            ? computeDaysUntilExpiry(activePurchasedOrder.expiresAt)
            : null;
          const baseUsd = activePurchasedOrder.renewalUsd || activePurchasedOrder.wholesaleUsd;
          const est = baseUsd > 0 ? computeCuzmifyDomainPrice(baseUsd, baseUsd, pricingCfg) : null;
          return {
            orderId: activePurchasedOrder.id,
            domain: activePurchasedOrder.domain,
            expiresAt: activePurchasedOrder.expiresAt?.toISOString() || null,
            daysLeft,
            estimatedRenewalNgn: est?.retailNgn ?? activePurchasedOrder.chargedNgnMajor,
            isExpiringSoon: daysLeft !== null && daysLeft <= 30,
            isUrgent: daysLeft !== null && daysLeft <= 7,
            isExpired: daysLeft !== null && daysLeft <= 0,
          };
        })()
      : null;

    const ownerDefaults = {
      name: user.name || site.name || '',
      email: user.email || '',
      phone: site.whatsappPhone || '',
    };

    const effectivePlan = site.plan === 'pro' || user.plan === 'pro' ? 'pro' : 'free';
    const { token, projectId, teamId } = getVercelApiCredentials();

    if (!site.customDomain) {
      return NextResponse.json({
        siteId: site.id,
        plan: effectivePlan,
        customDomain: null,
        verified: false,
        nameservers: [...VERCEL_NAMESERVERS],
        orders: recentOrders,
        activeDomainRegistration,
        ownerDefaults,
      });
    }

    // Fast path for instant initial Studio tab hydration (skips slow external DNS/Vercel probes until Verify DNS is clicked)
    if (skipDnsLookup) {
      return NextResponse.json({
        siteId: site.id,
        plan: effectivePlan,
        customDomain: site.customDomain,
        verified: site.domainVerified,
        vercelAutomationEnabled: Boolean(token && projectId),
        dnsRecords: [
          { type: 'A', host: '@', value: VERCEL_FALLBACK_APEX_IP, note: 'Root domain (keeps your email safe)' },
          { type: 'CNAME', host: 'www', value: 'cname.vercel-dns.com', note: 'www subdomain' },
        ],
        nameservers: [...VERCEL_NAMESERVERS],
        orders: recentOrders,
        activeDomainRegistration,
        ownerDefaults,
      });
    }

    const liveConfig = await fetchVercelDomainRecordsAndStatus(site.customDomain);
    let verified = site.domainVerified || liveConfig.verifiedOnVercel;
    let detectedIps: string[] = [];
    let detectedCnames: string[] = [];
    let detectedNs: string[] = [];

    // Live DNS check (A record, CNAME, OR Vercel Nameservers) with clear diagnostics
    try {
      const expectedA =
        liveConfig.dnsRecords.find((r) => r.type === 'A')?.value || VERCEL_FALLBACK_APEX_IP;
      const [ips, wwwCnames, nsList] = await Promise.all([
        resolve4(site.customDomain).catch(() => [] as string[]),
        resolveCname(`www.${site.customDomain}`).catch(() => [] as string[]),
        resolveNs(site.customDomain).catch(() => [] as string[]),
      ]);
      detectedIps = ips;
      detectedCnames = wwwCnames;
      detectedNs = nsList;

      const hasVercelIp = ips.includes(expectedA) || ips.includes(VERCEL_FALLBACK_APEX_IP);
      const hasVercelCname = wwwCnames.some((c) => c.toLowerCase().includes('vercel-dns.com'));
      const hasVercelNs = nsList.some((ns) => ns.toLowerCase().includes('vercel-dns.com'));
      if (hasVercelIp || hasVercelCname || hasVercelNs) {
        verified = true;
      }
    } catch {}

    // Trigger Vercel SSL verification endpoint once DNS looks good
    if (verified && token && projectId) {
      const teamQuery = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
      try {
        await fetch(
          `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(site.customDomain)}/verify${teamQuery}`,
          { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
        );
      } catch {}
    }

    if (verified && !site.domainVerified) {
      await prisma.site.update({
        where: { id: site.id },
        data: { domainVerified: true },
      });
    }

    const expectedA =
      liveConfig.dnsRecords.find((r) => r.type === 'A')?.value || VERCEL_FALLBACK_APEX_IP;
    const dnsDiagnosticMessage = verified
      ? `DNS verified and HTTPS SSL active for ${site.customDomain}.`
      : detectedIps.length > 0
        ? `Currently pointing to ${detectedIps[0]} instead of ${expectedA}. Update your A record (or wait 5–30 mins for propagation).`
        : `No live A/CNAME records detected for ${site.customDomain} yet. Make sure the domain is registered and DNS records are saved (propagation takes 5–30 mins).`;

    return NextResponse.json({
      siteId: site.id,
      plan: effectivePlan,
      customDomain: site.customDomain,
      verified,
      vercelAutomationEnabled: Boolean(token && projectId),
      dnsRecords: liveConfig.dnsRecords,
      nameservers: liveConfig.nameservers,
      dnsCheck: {
        checkedAt: new Date().toISOString(),
        detectedIps,
        detectedCnames,
        detectedNs,
        message: dnsDiagnosticMessage,
      },
      orders: recentOrders,
      activeDomainRegistration,
      ownerDefaults,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Domain verification error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/domains?siteId=...
 * Cleanly disconnects a custom domain from the site and removes it from Vercel.
 */
export async function DELETE(req: Request) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const siteId = searchParams.get('siteId') || '';

    const site =
      siteId && siteId !== 'proj_default'
        ? await prisma.site.findUnique({ where: { id: siteId } })
        : await prisma.site.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' } });

    if (!site || site.userId !== user.id) {
      return NextResponse.json({ error: 'Site not found.' }, { status: 404 });
    }

    if (site.customDomain) {
      await removeDomainFromVercelProject(site.customDomain);
    }

    const fallbackSubdomain = site.subdomain ? `${site.subdomain}.cuzmify.com` : null;
    await prisma.site.update({
      where: { id: site.id },
      data: {
        customDomain: null,
        domain: fallbackSubdomain,
        domainVerified: false,
      },
    });
    revalidatePublicSiteCache({
      id: site.id,
      name: site.name,
      subdomain: site.subdomain,
      domain: fallbackSubdomain,
      previousDomain: site.domain,
      previousCustomDomain: site.customDomain,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to disconnect domain' },
      { status: 500 }
    );
  }
}
