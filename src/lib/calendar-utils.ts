/**
 * Pure calendar utilities for Cuzmify's Booking & Leads Calendar:
 * - Resilient date parsing into canonical `YYYY-MM-DD` keys
 * - Month grid construction
 * - RFC 5545 `.ics` file generation for 1-tap Apple / Google Calendar sync
 */

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses a variety of human or ISO eventDate strings into canonical `YYYY-MM-DD`.
 * Returns `null` when empty or not reliably parseable (e.g., "Next weekend").
 */
export function parseEventDateToKey(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Exact ISO date prefix: YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY (common in Nigeria / UK)
  const dmyMatch = trimmed.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmyMatch) {
    const a = Number(dmyMatch[1]);
    const b = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    // If first part > 12 it's definitely DD/MM/YYYY; default to DD/MM/YYYY for NG/UK when ambiguous
    const day = b > 12 ? b : a;
    const month = b > 12 ? a : b;
    if (y >= 2000 && y <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // 3. Standard JS Date parse for readable strings like "Dec 20, 2026" or "20 Dec 2026"
  if (/\d{4}/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      if (y >= 2000 && y <= 2100) {
        return formatDateKey(parsed);
      }
    }
  }

  return null;
}

export interface CalendarCell {
  dateKey: string;
  year: number;
  month: number;
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
}

/**
 * Generates a 35 or 42 cell Sunday-first month grid for clean calendar rendering.
 */
export function buildMonthGrid(year: number, monthIndex: number, today = new Date()): CalendarCell[] {
  const todayKey = formatDateKey(today);
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0 = Sun ... 6 = Sat
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const totalCells = startDayOfWeek + daysInMonth > 35 ? 42 : 35;
  const cells: CalendarCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const d = new Date(year, monthIndex, 1 - startDayOfWeek + i);
    const key = formatDateKey(d);
    cells.push({
      dateKey: key,
      year: d.getFullYear(),
      month: d.getMonth(),
      day: d.getDate(),
      isCurrentMonth: d.getMonth() === monthIndex && d.getFullYear() === year,
      isToday: key === todayKey,
      isPast: key < todayKey,
    });
  }

  return cells;
}

export function formatReadableDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Builds an RFC 5545 `.ics` calendar file for 1-tap export to Apple Calendar, Google Calendar, or Outlook.
 */
export function buildBookingIcsContent(opts: {
  id: string;
  dateKey: string;
  clientName: string;
  serviceName?: string | null;
  businessName?: string | null;
  location?: string | null;
  clientPhone?: string | null;
  notes?: string | null;
}): string {
  const [y, m, d] = opts.dateKey.split('-').map(Number);
  const startStr = `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`;
  const nextDay = new Date(y, m - 1, d + 1);
  const endStr = `${nextDay.getFullYear()}${String(nextDay.getMonth() + 1).padStart(2, '0')}${String(nextDay.getDate()).padStart(2, '0')}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const summary = opts.serviceName
    ? `${opts.clientName} — ${opts.serviceName}`
    : `Booking: ${opts.clientName}`;

  const descParts = [
    opts.businessName ? `Studio: ${opts.businessName}` : '',
    `Client: ${opts.clientName}`,
    opts.serviceName ? `Service: ${opts.serviceName}` : '',
    opts.clientPhone ? `Phone / WhatsApp: ${opts.clientPhone}` : '',
    opts.notes ? `Notes: ${opts.notes}` : '',
    'Managed on Cuzmify (https://cuzmify.com/dashboard)',
  ].filter(Boolean);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cuzmify Studio//Booking Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:cuzmify-${opts.id}@cuzmify.com`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${startStr}`,
    `DTEND;VALUE=DATE:${endStr}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
    ...(opts.location ? [`LOCATION:${escapeIcsText(opts.location)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}
