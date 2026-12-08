import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminActor } from '@/lib/admin-auth';

/**
 * PATCH /api/admin/kyc
 * Founder review action for Vendor KYC profiles (`pending` | `verified` | `rejected` | `suspended`).
 */
export async function PATCH(req: Request) {
  const admin = await requireAdminActor();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    const status = String(body.status || '').trim();
    const reviewNote = typeof body.reviewNote === 'string' ? body.reviewNote.trim().slice(0, 240) : undefined;

    if (!id || !['pending', 'verified', 'rejected', 'suspended'].includes(status)) {
      return NextResponse.json({ error: 'Invalid KYC profile id or status.' }, { status: 400 });
    }

    const updated = await prisma.vendorKycProfile.update({
      where: { id },
      data: {
        status,
        ...(reviewNote !== undefined ? { reviewNote } : {}),
        reviewedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, kyc: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update KYC status' }, { status: 500 });
  }
}
