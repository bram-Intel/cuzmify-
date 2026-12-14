import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { buildCustomerToVendorWhatsAppUrl, buildVendorReplyWhatsAppUrl } from '@/lib/enquiry-utils';
import { sendEnquiryNotificationEmail } from '@/lib/email';
import { notifyCreatorEvent } from '@/lib/push-server';
import { revalidatePublicSiteDatesCache } from '@/lib/public-site-loader';

async function resolveUserId() {
  const session = await auth();
  if (session?.user?.id) return session.user.id;
  if (session?.user?.email) {
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    return user?.id || null;
  }
  return null;
}

/**
 * Public POST: Records a visitor booking/enquiry from a live site (`/s/[domain]`),
 * alerts the creator via Zoho Email + In-App Bell + Web Push, and returns the WhatsApp deep link.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const clientName = String(body.clientName || '').trim();
    const clientPhone = String(body.clientPhone || '').trim();
    const clientEmail = String(body.clientEmail || '').trim();
    const serviceName = String(body.serviceName || '').trim();
    const eventDate = String(body.eventDate || '').trim();
    const location = String(body.location || '').trim();
    const notes = String(body.notes || '').trim();
    const siteId = String(body.siteId || '').trim();
    const domain = String(body.domain || '').trim().toLowerCase();

    if (!clientName) {
      return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
    }

    let site: any = null;
    try {
      if (siteId) {
        site = await prisma.site.findUnique({
          where: { id: siteId },
          include: { user: { select: { email: true, name: true } } },
        });
      }
      if (!site && domain) {
        site = await prisma.site.findFirst({
          where: {
            OR: [
              { subdomain: { equals: domain, mode: 'insensitive' } },
              { customDomain: { equals: domain, mode: 'insensitive' } },
              { id: domain },
            ],
          },
          include: { user: { select: { email: true, name: true } } },
          orderBy: { updatedAt: 'desc' },
        });
      }
    } catch (dbLookupErr) {
      console.warn('[Enquiries] Site lookup warning:', dbLookupErr);
    }

    let savedEnquiryId: string | null = null;
    if (site?.id) {
      try {
        const created = await prisma.enquiry.create({
          data: {
            siteId: site.id,
            clientName,
            clientPhone: clientPhone || undefined,
            clientEmail: clientEmail || undefined,
            serviceName: serviceName || undefined,
            eventDate: eventDate || undefined,
            location: location || undefined,
            notes: notes || undefined,
            status: 'new',
          },
        });
        savedEnquiryId = created.id;
      } catch (saveErr) {
        console.warn('[Enquiries] Persist warning:', saveErr);
      }
    }

    let vendorWa = site?.whatsappPhone || body.fallbackWhatsapp || '';
    if (!vendorWa && site?.blueprintData) {
      try {
        const bp = JSON.parse(site.blueprintData);
        vendorWa = bp?.modules?.whatsapp?.phoneNumber || bp?.profile?.whatsapp || '';
      } catch {}
    }

    const businessName = site?.name || body.businessName || 'Studio';
    const whatsappUrl = buildCustomerToVendorWhatsAppUrl(vendorWa, {
      businessName,
      clientName,
      clientPhone,
      clientEmail,
      serviceName,
      eventDate,
      location,
      notes,
    });

    // Notify owner via Zoho Email + In-App Bell + Web Push concurrently within a bounded timeout
    const ownerEmail = site?.user?.email;
    const ownerUserId = site?.userId;
    const vendorReplyUrl = clientPhone
      ? buildVendorReplyWhatsAppUrl(clientPhone, businessName, clientName, serviceName, eventDate)
      : null;

    const notificationTasks: Array<Promise<unknown>> = [];
    if (ownerEmail) {
      notificationTasks.push(
        sendEnquiryNotificationEmail(ownerEmail, {
          ownerName: site?.user?.name,
          businessName,
          clientName,
          clientPhone: clientPhone || null,
          clientEmail: clientEmail || null,
          serviceName: serviceName || null,
          eventDate: eventDate || null,
          location: location || null,
          notes: notes || null,
          whatsappReplyUrl: vendorReplyUrl,
        }).catch((err) => console.warn('[Enquiries] Owner email warning:', err))
      );
    }
    if (ownerUserId) {
      notificationTasks.push(
        notifyCreatorEvent({
          userId: ownerUserId,
          type: 'enquiry',
          title: `New Booking Enquiry — ${clientName}`,
          message: serviceName
            ? `${clientName} enquired about ${serviceName} on ${businessName}.`
            : `${clientName} submitted a new booking enquiry on ${businessName}.`,
          actionUrl: '/dashboard#enquiries',
          actionText: 'View Lead',
        })
      );
    }

    if (notificationTasks.length > 0) {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          Promise.allSettled(notificationTasks),
          new Promise<void>((resolve) => {
            timeoutId = setTimeout(resolve, 4500);
          }),
        ]);
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    }

    return NextResponse.json({
      success: true,
      enquiryId: savedEnquiryId,
      whatsappUrl,
    });
  } catch (err: any) {
    console.error('[POST /api/enquiries Error]:', err);
    return NextResponse.json({ error: 'Failed to submit enquiry' }, { status: 500 });
  }
}

/**
 * Authenticated GET: Lists enquiries across the signed-in vendor's sites.
 */
export async function GET() {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const enquiries = await prisma.enquiry.findMany({
      where: { site: { userId } },
      include: { site: { select: { id: true, name: true, subdomain: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return NextResponse.json({ enquiries });
  } catch (err: any) {
    return NextResponse.json({ enquiries: [], warning: err?.message });
  }
}

/**
 * Authenticated PATCH: Updates enquiry status (`new` | `contacted` | `booked` | `archived` | `blocked`)
 * and/or reschedules `eventDate`.
 */
export async function PATCH(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { enquiryId, status, eventDate } = await req.json();
    const validStatuses = ['new', 'contacted', 'booked', 'archived', 'blocked'];
    if (!enquiryId || (status !== undefined && !validStatuses.includes(status))) {
      return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 });
    }

    const existing = await prisma.enquiry.findUnique({
      where: { id: enquiryId },
      include: { site: { select: { userId: true } } },
    });

    if (!existing || existing.site.userId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const updated = await prisma.enquiry.update({
      where: { id: enquiryId },
      data: {
        ...(status !== undefined ? { status } : {}),
        ...(eventDate !== undefined ? { eventDate: String(eventDate).trim() || null } : {}),
      },
      include: { site: { select: { id: true, name: true, subdomain: true } } },
    });

    if (status === 'blocked' || existing.status === 'blocked') {
      revalidatePublicSiteDatesCache(updated.siteId);
    }

    return NextResponse.json({ success: true, enquiry: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update enquiry' }, { status: 500 });
  }
}

/**
 * Authenticated PUT: Creates a manual offline booking (`booked`) or marks a date unavailable (`blocked`)
 * directly from the creator's Booking Calendar on `/dashboard`.
 */
export async function PUT(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const mode = body.mode === 'block' ? 'block' : 'booking';
    const eventDate = String(body.eventDate || '').trim();
    const clientName =
      mode === 'block'
        ? String(body.label || 'Unavailable / Blocked').trim()
        : String(body.clientName || '').trim();

    if (!eventDate || !clientName) {
      return NextResponse.json({ error: 'Date and title/client name are required.' }, { status: 400 });
    }

    const requestedSiteId = String(body.siteId || '').trim();
    const site = requestedSiteId
      ? await prisma.site.findFirst({ where: { id: requestedSiteId, userId }, select: { id: true, name: true, subdomain: true } })
      : await prisma.site.findFirst({ where: { userId }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, subdomain: true } });

    if (!site) {
      return NextResponse.json({ error: 'Create a site first before adding calendar bookings.' }, { status: 400 });
    }

    const created = await prisma.enquiry.create({
      data: {
        siteId: site.id,
        clientName,
        clientPhone: mode === 'booking' && body.clientPhone ? String(body.clientPhone).trim() : undefined,
        serviceName:
          mode === 'block'
            ? 'Blocked Date'
            : body.serviceName
              ? String(body.serviceName).trim()
              : undefined,
        eventDate,
        location: mode === 'booking' && body.location ? String(body.location).trim() : undefined,
        notes: body.notes ? String(body.notes).trim() : undefined,
        status: mode === 'block' ? 'blocked' : 'booked',
      },
      include: { site: { select: { id: true, name: true, subdomain: true } } },
    });

    if (mode === 'block') {
      revalidatePublicSiteDatesCache(site.id);
    }

    return NextResponse.json({ success: true, enquiry: created });
  } catch (err: any) {
    console.error('[PUT /api/enquiries Error]:', err);
    return NextResponse.json({ error: err?.message || 'Failed to add calendar entry' }, { status: 500 });
  }
}

/**
 * Authenticated DELETE: Removes a calendar entry (e.g., unblocking a date or deleting a manual entry).
 */
export async function DELETE(req: Request) {
  try {
    const userId = await resolveUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id') || '';
    if (!id) {
      return NextResponse.json({ error: 'Missing enquiry id' }, { status: 400 });
    }

    const existing = await prisma.enquiry.findUnique({
      where: { id },
      include: { site: { select: { userId: true } } },
    });
    if (!existing || existing.site.userId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await prisma.enquiry.delete({ where: { id } });
    if (existing.status === 'blocked') {
      revalidatePublicSiteDatesCache(existing.siteId);
    }
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete entry' }, { status: 500 });
  }
}
