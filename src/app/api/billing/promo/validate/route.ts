import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { PRO_PRICING } from '@/lib/billing-constants';
import { calculatePromoDiscount } from '@/lib/promo-utils';

/**
 * POST /api/billing/promo/validate
 * Validates a promo/discount code against the selected NGN billing cycle and returns
 * the discounted price preview before initializing KoraPay checkout.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawCode = String(body.code || '').trim().toUpperCase();
    const cycle = body.cycle === 'monthly' ? 'monthly' : 'annual';
    const baseAmount = PRO_PRICING.NGN[cycle].amountMajor;

    if (!rawCode) {
      return NextResponse.json({ valid: false, reason: 'Please enter a promo code.' }, { status: 400 });
    }

    const promo = await prisma.promoCode.findUnique({ where: { code: rawCode } });
    const calc = calculatePromoDiscount(promo, baseAmount);

    return NextResponse.json({
      ...calc,
      code: promo?.code || rawCode,
      description: promo?.description || null,
    });
  } catch (err: any) {
    console.error('[POST /api/billing/promo/validate Error]:', err);
    return NextResponse.json({ valid: false, reason: 'Could not validate promo code.' }, { status: 500 });
  }
}
