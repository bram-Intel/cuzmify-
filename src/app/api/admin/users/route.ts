import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminActor } from '@/lib/admin-auth';
import { sendProUpgradeEmail } from '@/lib/email';

/**
 * PATCH /api/admin/users
 * Founder-only action to grant/revoke Cuzmify Pro (or update role) for any user & their sites.
 */
export async function PATCH(req: Request) {
  const admin = await requireAdminActor();
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const userId = String(body.userId || '').trim();
    const plan = body.plan === 'pro' || body.plan === 'free' ? body.plan : undefined;
    const role = body.role === 'admin' || body.role === 'user' ? body.role : undefined;

    if (!userId || (!plan && !role)) {
      return NextResponse.json({ error: 'Provide userId and either plan or role.' }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(plan ? { plan } : {}),
        ...(role ? { role } : {}),
      },
      select: { id: true, name: true, email: true, plan: true, role: true },
    });

    if (plan) {
      await prisma.site.updateMany({
        where: { userId },
        data: { plan },
      });

      if (plan === 'pro' && updated.email) {
        let tid: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([
            sendProUpgradeEmail(updated.email, {
              ownerName: updated.name,
              siteName: 'your Cuzmify Studio workspace',
              planLabel: 'Cuzmify Pro (Founder Access)',
            }),
            new Promise<void>((resolve) => {
              tid = setTimeout(resolve, 4000);
            }),
          ]);
        } catch {} finally {
          if (tid) clearTimeout(tid);
        }
      }
    }

    return NextResponse.json({ success: true, user: updated });
  } catch (err: any) {
    console.error('[PATCH /api/admin/users Error]:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update user' }, { status: 500 });
  }
}
