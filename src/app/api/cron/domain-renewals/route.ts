import { NextResponse } from 'next/server';
import { requireAdminActor } from '@/lib/admin-auth';
import { runDomainRenewalRemindersJob } from '@/lib/domain-registrar';

async function isAuthorizedSchedulerRequest(req: Request): Promise<boolean> {
  const cronSecret = (process.env.CRON_SECRET || '').trim();
  const authHeader = (req.headers.get('authorization') || '').trim();
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  const admin = await requireAdminActor();
  return Boolean(admin);
}

/**
 * Daily Domain Renewal Retention Job (`GET` / `POST /api/cron/domain-renewals`)
 * Invoked daily at 9:00 AM Africa/Lagos via Vercel Schedules (or manually by Founder Admin).
 * Sends idempotent 30d / 14d / 3d / expired grace reminders via Zoho Email + Web Push + In-App Bell.
 */
async function handleRun(req: Request) {
  try {
    const allowed = await isAuthorizedSchedulerRequest(req);
    if (!allowed) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const summary = await runDomainRenewalRemindersJob();
    console.info(
      `[cron/domain-renewals] scanned=${summary.scanned} reminded=${summary.reminded} skipped=${summary.skipped}`
    );

    return NextResponse.json({
      success: true,
      ranAt: new Date().toISOString(),
      ...summary,
    });
  } catch (err: any) {
    console.error('[cron/domain-renewals Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Domain renewal reminder job failed.' },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return handleRun(req);
}

export async function POST(req: Request) {
  return handleRun(req);
}
