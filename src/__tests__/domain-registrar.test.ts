import { describe, expect, it } from 'vitest';
import {
  buildCandidateDomains,
  computeCuzmifyDomainPrice,
  computeDaysUntilExpiry,
  computeNextRenewalExpiry,
  determineRenewalReminderStage,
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

  it('triggers each retention reminder stage (30d -> 14d -> 3d -> expired) exactly once and never re-spams', () => {
    const now = new Date('2026-12-10T09:00:00Z');
    const daysFromNow = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

    expect(determineRenewalReminderStage(daysFromNow(45), null, now)).toBeNull();
    expect(determineRenewalReminderStage(daysFromNow(28), null, now)).toBe('30d');
    expect(determineRenewalReminderStage(daysFromNow(20), '30d', now)).toBeNull();
    expect(determineRenewalReminderStage(daysFromNow(14), '30d', now)).toBe('14d');
    expect(determineRenewalReminderStage(daysFromNow(10), '14d', now)).toBeNull();
    expect(determineRenewalReminderStage(daysFromNow(3), '14d', now)).toBe('3d');
    expect(determineRenewalReminderStage(daysFromNow(1), '3d', now)).toBeNull();
    expect(determineRenewalReminderStage(daysFromNow(-2), '3d', now)).toBe('expired');
    expect(determineRenewalReminderStage(daysFromNow(-4), 'expired', now)).toBeNull();
    expect(determineRenewalReminderStage(daysFromNow(-12), null, now)).toBeNull();
  });

  it('preserves remaining paid days when renewing early and starts from now when renewing after expiry', () => {
    const now = new Date('2026-12-10T09:00:00Z');
    const futureExpiry = new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000);
    const earlyNext = computeNextRenewalExpiry(futureExpiry, 1, now);
    expect(computeDaysUntilExpiry(earlyNext, now)).toBe(385);

    const pastExpiry = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const graceNext = computeNextRenewalExpiry(pastExpiry, 1, now);
    expect(computeDaysUntilExpiry(graceNext, now)).toBe(365);
  });
});
