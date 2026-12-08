export interface PromoDiscountInput {
  code: string;
  discountType: string; // 'percent' | 'fixed_ngn' | 'free_pro'
  discountValue: number;
  active: boolean;
  maxUses?: number | null;
  usedCount: number;
  expiresAt?: Date | string | null;
}

export interface PromoPricingCalculation {
  valid: boolean;
  reason?: string;
  originalAmountMajor: number;
  discountAmountMajor: number;
  finalAmountMajor: number;
  isFreeUnlock: boolean;
  label: string;
}

/**
 * Validates a PromoCode record against an NGN major price and calculates the exact
 * discount and net amount to charge via KoraPay (or 0 for `free_pro` VIP codes).
 */
export function calculatePromoDiscount(
  promo: PromoDiscountInput | null,
  originalAmountMajor: number,
  now = new Date()
): PromoPricingCalculation {
  if (!promo) {
    return {
      valid: false,
      reason: 'Promo code not found.',
      originalAmountMajor,
      discountAmountMajor: 0,
      finalAmountMajor: originalAmountMajor,
      isFreeUnlock: false,
      label: '',
    };
  }

  if (!promo.active) {
    return {
      valid: false,
      reason: 'This promo code is no longer active.',
      originalAmountMajor,
      discountAmountMajor: 0,
      finalAmountMajor: originalAmountMajor,
      isFreeUnlock: false,
      label: '',
    };
  }

  if (promo.expiresAt && new Date(promo.expiresAt).getTime() < now.getTime()) {
    return {
      valid: false,
      reason: 'This promo code has expired.',
      originalAmountMajor,
      discountAmountMajor: 0,
      finalAmountMajor: originalAmountMajor,
      isFreeUnlock: false,
      label: '',
    };
  }

  if (typeof promo.maxUses === 'number' && promo.maxUses > 0 && promo.usedCount >= promo.maxUses) {
    return {
      valid: false,
      reason: 'This promo code has reached its redemption limit.',
      originalAmountMajor,
      discountAmountMajor: 0,
      finalAmountMajor: originalAmountMajor,
      isFreeUnlock: false,
      label: '',
    };
  }

  if (promo.discountType === 'free_pro') {
    return {
      valid: true,
      originalAmountMajor,
      discountAmountMajor: originalAmountMajor,
      finalAmountMajor: 0,
      isFreeUnlock: true,
      label: '100% Free Pro VIP',
    };
  }

  if (promo.discountType === 'fixed_ngn') {
    const discount = Math.max(0, Math.min(originalAmountMajor, Math.round(promo.discountValue)));
    const finalAmt = Math.max(0, originalAmountMajor - discount);
    return {
      valid: true,
      originalAmountMajor,
      discountAmountMajor: discount,
      finalAmountMajor: finalAmt,
      isFreeUnlock: finalAmt === 0,
      label: `₦${discount.toLocaleString()} off`,
    };
  }

  // Default: percentage off
  const pct = Math.max(1, Math.min(100, Math.round(promo.discountValue)));
  const discount = Math.round((originalAmountMajor * pct) / 100);
  const finalAmt = Math.max(0, originalAmountMajor - discount);
  return {
    valid: true,
    originalAmountMajor,
    discountAmountMajor: discount,
    finalAmountMajor: finalAmt,
    isFreeUnlock: finalAmt === 0,
    label: `${pct}% off`,
  };
}

/** Standard creator referral commission rate (20% of net Pro subscription paid) */
export const REFERRAL_COMMISSION_RATE = 0.2;

export function calculateReferralCommissionMinor(netPaidMinor: number): number {
  if (netPaidMinor <= 0) return 0;
  return Math.round(netPaidMinor * REFERRAL_COMMISSION_RATE);
}
