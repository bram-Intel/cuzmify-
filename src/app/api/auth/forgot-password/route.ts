import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createPasswordResetToken } from '@/lib/password';
import { isEmailConfigured, sendPasswordResetEmail } from '@/lib/email';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string };
    const email = body.email?.trim().toLowerCase() || '';

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    if (!isEmailConfigured()) {
      return NextResponse.json(
        { error: 'Email delivery is not configured yet. Please contact hello@cuzmify.com.' },
        { status: 503 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { email: true, passwordHash: true },
    });

    if (user?.email) {
      const token = createPasswordResetToken(user.email, user.passwordHash);
      const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin;
      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(token)}`;
      await sendPasswordResetEmail(user.email, resetUrl);
    }

    return NextResponse.json({
      ok: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (err) {
    console.error('[forgot-password] Error:', err);
    return NextResponse.json({ error: 'Could not send reset email. Please try again.' }, { status: 500 });
  }
}
