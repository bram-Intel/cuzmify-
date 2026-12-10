import { describe, expect, it } from 'vitest';
import {
  buildCandidateDomains,
  computeCuzmifyDomainPrice,
  isNigerianTldDomain,
  normalizeDomainInput,
} from '@/lib/domain-registrar';

describe('Phase 5 Custom Domains & Vercel Registrar Pricing Engine', () => {
  it('normalizes messy user domain inputs cleanly', () => {
    expect(normalizeDomainInput('  HTTPS://www.NiveaCinema.com/about  ')).toBe('niveacinema.com');
    expect(normalizeDomainInput('http://toluglam.com.ng')).toBe('toluglam.com.ng');
  });

  it('generates candidate TLDs for brand queries and flags Nigerian .com.ng/.ng TLDs for BYOD guidance', () => {
    const brandRes = buildCandidateDomains('nivea');
    expect(brandRes.candidates[0]).toBe('nivea.com');
    expect(brandRes.candidates).toContain('nivea.studio');
    expect(brandRes.nigerianTldRequested).toBeNull();

    const exactRes = buildCandidateDomains('nivea.studio');
    expect(exactRes.candidates[0]).toBe('nivea.studio');
    expect(exactRes.candidates).toContain('nivea.com');

    const ngRes = buildCandidateDomains('toluglam.com.ng');
    expect(isNigerianTldDomain('toluglam.com.ng')).toBe(true);
    expect(ngRes.nigerianTldRequested).toBe('toluglam.com.ng');
    expect(ngRes.candidates).toContain('toluglam.com');
  });

  it('computes transparent Cuzmify retail USD + NGN markup rounded cleanly to nearest ₦100', () => {
    const quote = computeCuzmifyDomainPrice(11.25, 13.5, { markupUsd: 4, fxRateNgn: 1650 });
    expect(quote.wholesaleUsd).toBe(11.25);
    expect(quote.retailUsd).toBe(15.25);
    // 15.25 * 1650 = 25162.5 -> ceil to nearest 100 = 25200
    expect(quote.retailNgn).toBe(25200);
    // (13.5 + 4) * 1650 = 28875 -> ceil to nearest 100 = 28900
    expect(quote.renewalNgn).toBe(28900);
  });
});
