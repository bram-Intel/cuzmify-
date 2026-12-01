import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyPasswordResetToken } from '@/lib/password';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { token?: string; password?: string };
    const token = body.token?.trim() || '';
    const password = body.password || '';

    if (!token || password.length < 6) {
      return NextResponse.json(
        { error: 'Invalid token or password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const verified = await verifyPasswordResetToken(token, async (email) => {
      const user = await prisma.user.findUnique({
        where: { email },
        select: { passwordHash: true },
      });
      return user ? user.passwordHash : undefined;
    });

    if (!verified.valid || !verified.email) {
      return NextResponse.json(
        { error: 'This reset link is invalid or has expired. Please request a new one.' },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { email: verified.email },
      data: { passwordHash: hashPassword(password) },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[reset-password] Error:', err);
    return NextResponse.json({ error: 'Could not reset password. Please try again.' }, { status: 500 });
  }
}
