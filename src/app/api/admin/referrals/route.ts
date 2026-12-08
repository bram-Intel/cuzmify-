import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminActor } from '@/lib/admin-auth';

/**
 * PATCH /api/admin/referrals
 * Updates a creator's referral commission status (`pending` | `approved` | `paid` | `rejected`).
 */
export async function PATCH(req: Request) {
  const admin = await requireAdminActor();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    const status = String(body.status || '').trim();
    const payoutNote = typeof body.payoutNote === 'string' ? body.payoutNote.trim().slice(0, 200) : undefined;

    if (!id || !['pending', 'approved', 'paid', 'rejected'].includes(status)) {
      return NextResponse.json({ error: 'Invalid commission id or status.' }, { status: 400 });
    }

    const updated = await prisma.referralCommission.update({
      where: { id },
      data: {
        status,
        ...(payoutNote !== undefined ? { payoutNote } : {}),
        ...(status === 'paid' ? { paidAt: new Date() } : {}),
      },
    });

    return NextResponse.json({ success: true, commission: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update commission' }, { status: 500 });
  }
}
