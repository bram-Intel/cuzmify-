import { describe, it, expect } from 'vitest';
import {
  parseEventDateToKey,
  buildMonthGrid,
  buildBookingIcsContent,
} from '@/lib/calendar-utils';

describe('Booking Calendar Utilities', () => {
  it('parses ISO, DD/MM/YYYY, and readable date strings into YYYY-MM-DD keys', () => {
    expect(parseEventDateToKey('2026-12-20')).toBe('2026-12-20');
    expect(parseEventDateToKey('2026-12-20T14:30:00Z')).toBe('2026-12-20');
    expect(parseEventDateToKey('20/12/2026')).toBe('2026-12-20');
    expect(parseEventDateToKey('Dec 20, 2026')).toBe('2026-12-20');
    expect(parseEventDateToKey('Next weekend')).toBeNull();
    expect(parseEventDateToKey('')).toBeNull();
  });

  it('builds a clean 35 or 42 cell month grid marking today accurately', () => {
    const grid = buildMonthGrid(2026, 11, new Date(2026, 11, 8)); // Dec 2026
    expect([35, 42]).toContain(grid.length);
    const todayCell = grid.find((c) => c.dateKey === '2026-12-08');
    expect(todayCell?.isToday).toBe(true);
    expect(todayCell?.isCurrentMonth).toBe(true);
    const dec31 = grid.find((c) => c.dateKey === '2026-12-31');
    expect(dec31?.isCurrentMonth).toBe(true);
  });

  it('generates valid RFC 5545 .ics calendar export content', () => {
    const ics = buildBookingIcsContent({
      id: 'enq_123',
      dateKey: '2026-12-20',
      clientName: 'Sarah A.',
      serviceName: 'Bridal Glam',
      businessName: 'Tolu Artistry',
      location: 'Lekki, Lagos',
      clientPhone: '+2348012345678',
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261220');
    expect(ics).toContain('DTEND;VALUE=DATE:20261221');
    expect(ics).toContain('SUMMARY:Sarah A. — Bridal Glam');
    expect(ics).toContain('LOCATION:Lekki\\, Lagos');
    expect(ics).toContain('END:VCALENDAR');
  });
});
