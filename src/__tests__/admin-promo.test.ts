import { describe, it, expect } from 'vitest';
import { calculatePromoDiscount, calculateReferralCommissionMinor } from '@/lib/promo-utils';

describe('Admin Promo Discount & Referral Commission Engine', () => {
  it('calculates percentage discounts accurately', () => {
    const res = calculatePromoDiscount(
      {
        code: 'LAUNCH20',
        discountType: 'percent',
        discountValue: 20,
        active: true,
        usedCount: 0,
        maxUses: 100,
      },
      30000
    );
    expect(res.valid).toBe(true);
    expect(res.discountAmountMajor).toBe(6000);
    expect(res.finalAmountMajor).toBe(24000);
    expect(res.isFreeUnlock).toBe(false);
  });

  it('calculates fixed NGN discounts and clamps at zero', () => {
    const res = calculatePromoDiscount(
      {
        code: 'SAVE5K',
        discountType: 'fixed_ngn',
        discountValue: 5000,
        active: true,
        usedCount: 2,
      },
      4000
    );
    expect(res.valid).toBe(true);
    expect(res.finalAmountMajor).toBe(0);
    expect(res.isFreeUnlock).toBe(true);
  });

  it('supports 100% Free Pro VIP promo codes', () => {
    const res = calculatePromoDiscount(
      {
        code: 'FOUNDERVIP',
        discountType: 'free_pro',
        discountValue: 100,
        active: true,
        usedCount: 0,
      },
      30000
    );
    expect(res.valid).toBe(true);
    expect(res.finalAmountMajor).toBe(0);
    expect(res.isFreeUnlock).toBe(true);
  });

  it('rejects inactive, expired, or maxed-out promo codes', () => {
    expect(
      calculatePromoDiscount(
        { code: 'OFF', discountType: 'percent', discountValue: 10, active: false, usedCount: 0 },
        30000
      ).valid
    ).toBe(false);

    expect(
      calculatePromoDiscount(
        { code: 'MAXED', discountType: 'percent', discountValue: 10, active: true, usedCount: 5, maxUses: 5 },
        30000
      ).valid
    ).toBe(false);

    expect(
      calculatePromoDiscount(
        {
          code: 'OLD',
          discountType: 'percent',
          discountValue: 10,
          active: true,
          usedCount: 0,
          expiresAt: '2020-01-01T00:00:00Z',
        },
        30000,
        new Date('2026-12-08T00:00:00Z')
      ).valid
    ).toBe(false);
  });

  it('computes 20% creator referral commissions in minor units', () => {
    expect(calculateReferralCommissionMinor(3000000)).toBe(600000); // ₦6,000 on ₦30,000
    expect(calculateReferralCommissionMinor(400000)).toBe(80000); // ₦800 on ₦4,000
    expect(calculateReferralCommissionMinor(0)).toBe(0);
  });
});
