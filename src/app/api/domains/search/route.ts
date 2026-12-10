import { NextResponse } from 'next/server';
import {
  buildCandidateDomains,
  getDomainPricingConfig,
  searchVercelRegistrarDomains,
} from '@/lib/domain-registrar';

/**
 * POST /api/domains/search
 * Live domain availability & Cuzmify NGN/USD retail pricing backed by
 * Vercel's public Domains Registrar Search API.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawQuery = String(body?.query || '').trim();
    if (!rawQuery || rawQuery.length < 2) {
      return NextResponse.json(
        { error: 'Enter at least 2 characters to search available domain names.' },
        { status: 400 }
      );
    }

    const { candidates, nigerianTldRequested } = buildCandidateDomains(rawQuery);
    if (candidates.length === 0) {
      return NextResponse.json(
        { error: 'Use letters, numbers, or hyphens (e.g. "niveacinema" or "nivea.com").' },
        { status: 400 }
      );
    }

    const results = await searchVercelRegistrarDomains(candidates);
    const pricingConfig = getDomainPricingConfig();

    return NextResponse.json({
      success: true,
      query: rawQuery,
      results,
      nigerianTldRequested,
      pricingConfig: {
        markupUsd: pricingConfig.markupUsd,
        fxRateNgn: pricingConfig.fxRateNgn,
      },
    });
  } catch (err: any) {
    console.error('[POST /api/domains/search Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Could not search domain availability right now.' },
      { status: 502 }
    );
  }
}
