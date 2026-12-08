import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminActor } from '@/lib/admin-auth';

export async function GET() {
  const admin = await requireAdminActor();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const promos = await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  return NextResponse.json({ promos });
}

export async function POST(req: Request) {
  const admin = await requireAdminActor();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    const rawCode = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 28);

    if (rawCode.length < 3) {
      return NextResponse.json({ error: 'Promo code must be at least 3 alphanumeric characters.' }, { status: 400 });
    }

    const discountType = ['percent', 'fixed_ngn', 'free_pro'].includes(body.discountType)
      ? body.discountType
      : 'percent';
    const rawVal = Number(body.discountValue ?? 20);
    const discountValue =
      discountType === 'free_pro'
        ? 100
        : discountType === 'percent'
          ? Math.max(1, Math.min(100, Math.round(rawVal)))
          : Math.max(100, Math.round(rawVal));

    const maxUses =
      body.maxUses !== undefined && body.maxUses !== '' && Number(body.maxUses) > 0
        ? Math.round(Number(body.maxUses))
        : null;
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 140) : null;

    const created = await prisma.promoCode.create({
      data: {
        code: rawCode,
        description: description || undefined,
        discountType,
        discountValue,
        maxUses,
        expiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null,
        active: true,
        createdByEmail: admin.email,
      },
    });

    return NextResponse.json({ success: true, promo: created });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return NextResponse.json({ error: 'That promo code already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: err?.message || 'Failed to create promo code' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const admin = await requireAdminActor();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) return NextResponse.json({ error: 'Missing promo id' }, { status: 400 });

    const updated = await prisma.promoCode.update({
      where: { id },
      data: {
        ...(typeof body.active === 'boolean' ? { active: body.active } : {}),
      },
    });
    return NextResponse.json({ success: true, promo: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update promo code' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const admin = await requireAdminActor();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id') || '';
    if (!id) return NextResponse.json({ error: 'Missing promo id' }, { status: 400 });

    await prisma.promoCode.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete promo code' }, { status: 500 });
  }
}
