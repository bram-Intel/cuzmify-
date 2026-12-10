'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  CalendarPlus,
  MessageCircle,
  CheckCircle2,
  MapPin,
  Mail,
  Phone,
  AlertTriangle,
  Ban,
  Trash2,
  X,
  Clock,
  Globe,
  Loader2,
} from 'lucide-react';
import {
  buildMonthGrid,
  formatDateKey,
  formatReadableDateKey,
  parseEventDateToKey,
  buildBookingIcsContent,
} from '@/lib/calendar-utils';
import { buildVendorReplyWhatsAppUrl } from '@/lib/enquiry-utils';
import type { EnquiryItem } from './EnquiryInboxSection';

export interface SimpleSiteOption {
  id: string;
  name: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function triggerIcsDownload(enq: EnquiryItem, dateKey: string) {
  const ics = buildBookingIcsContent({
    id: enq.id,
    dateKey,
    clientName: enq.clientName,
    serviceName: enq.serviceName,
    businessName: enq.site?.name,
    location: enq.location,
    clientPhone: enq.clientPhone,
    notes: enq.notes,
  });
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cuzmify-booking-${dateKey}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function BookingCalendarView({
  enquiries,
  sites,
  updatingId,
  onStatusChange,
  onReschedule,
  onAddEntry,
  onDeleteEntry,
}: {
  enquiries: EnquiryItem[];
  sites: SimpleSiteOption[];
  updatingId: string | null;
  onStatusChange: (enquiryId: string, status: string) => Promise<void>;
  onReschedule: (enquiryId: string, newDateKey: string) => Promise<void>;
  onAddEntry: (payload: {
    mode: 'booking' | 'block';
    siteId?: string;
    eventDate: string;
    clientName?: string;
    clientPhone?: string;
    serviceName?: string;
    location?: string;
    notes?: string;
    label?: string;
  }) => Promise<boolean>;
  onDeleteEntry: (enquiryId: string) => Promise<void>;
}) {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => formatDateKey(today), [today]);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  // Add Booking / Block Date modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<'booking' | 'block'>('booking');
  const [formDate, setFormDate] = useState(todayKey);
  const [formSiteId, setFormSiteId] = useState(sites[0]?.id || '');
  const [formClientName, setFormClientName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formService, setFormService] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formBlockLabel, setFormBlockLabel] = useState('Unavailable / Off Day');
  const [submitting, setSubmitting] = useState(false);

  // Group active enquiries by canonical YYYY-MM-DD key
  const { byDate, unscheduled, upcoming } = useMemo(() => {
    const map = new Map<string, EnquiryItem[]>();
    const noDate: EnquiryItem[] = [];
    const soon: Array<{ enq: EnquiryItem; dateKey: string }> = [];

    const twoWeeksOut = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
    const twoWeeksKey = formatDateKey(twoWeeksOut);

    for (const enq of enquiries) {
      if (enq.status === 'archived') continue;
      const key = parseEventDateToKey(enq.eventDate);
      if (!key) {
        if (enq.status !== 'blocked') noDate.push(enq);
        continue;
      }
      const list = map.get(key) || [];
      list.push(enq);
      map.set(key, list);

      if (key >= todayKey && key <= twoWeeksKey && enq.status !== 'blocked') {
        soon.push({ enq, dateKey: key });
      }
    }

    soon.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return { byDate: map, unscheduled: noDate, upcoming: soon };
  }, [enquiries, today, todayKey]);

  const monthCells = useMemo(() => buildMonthGrid(viewYear, viewMonth, today), [viewYear, viewMonth, today]);
  const monthLabel = useMemo(
    () => new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    [viewYear, viewMonth]
  );

  const selectedItems = byDate.get(selectedDateKey) || [];
  const selectedActiveCount = selectedItems.filter((i) => i.status !== 'blocked').length;
  const selectedBookedCount = selectedItems.filter((i) => i.status === 'booked').length;
  const selectedIsBlocked = selectedItems.some((i) => i.status === 'blocked');

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateKey(todayKey);
  };

  const jumpToDate = (dateKey: string) => {
    const [y, m] = dateKey.split('-').map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setSelectedDateKey(dateKey);
  };

  const openModalForDate = (dateKey: string, mode: 'booking' | 'block' = 'booking') => {
    setAddMode(mode);
    setFormDate(dateKey);
    setFormSiteId(sites[0]?.id || '');
    setFormClientName('');
    setFormPhone('');
    setFormService('');
    setFormLocation('');
    setFormNotes('');
    setFormBlockLabel('Unavailable / Off Day');
    setShowAddModal(true);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDate) return;
    if (addMode === 'booking' && !formClientName.trim()) return;
    setSubmitting(true);
    try {
      const ok = await onAddEntry({
        mode: addMode,
        siteId: formSiteId || undefined,
        eventDate: formDate,
        clientName: formClientName.trim(),
        clientPhone: formPhone.trim() || undefined,
        serviceName: formService.trim() || undefined,
        location: formLocation.trim() || undefined,
        notes: formNotes.trim() || undefined,
        label: formBlockLabel.trim() || 'Unavailable / Blocked',
      });
      if (ok) {
        setShowAddModal(false);
        jumpToDate(formDate);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Upcoming Next 14 Days Quick Strip */}
      {upcoming.length > 0 && (
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider font-mono text-[#0D5771] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Upcoming (Next 14 Days)
            </span>
            <span className="text-[10px] font-mono text-[#64748B]">{upcoming.length} scheduled</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {upcoming.slice(0, 8).map(({ enq, dateKey }) => {
              const [, m, d] = dateKey.split('-').map(Number);
              const shortLabel = new Date(Number(dateKey.slice(0, 4)), m - 1, d).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              });
              return (
                <button
                  key={enq.id}
                  type="button"
                  onClick={() => jumpToDate(dateKey)}
                  className={`shrink-0 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    selectedDateKey === dateKey
                      ? 'bg-[#071A24] text-white border-[#071A24] shadow-xs'
                      : 'bg-white hover:border-[#0D5771]/40 border-[#E2E8F0] text-[#0F172A]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      enq.status === 'booked'
                        ? 'bg-emerald-500'
                        : enq.status === 'contacted'
                          ? 'bg-sky-500'
                          : 'bg-amber-500'
                    }`}
                  />
                  <div className="leading-tight">
                    <p className="text-[11px] font-bold">{enq.clientName}</p>
                    <p
                      className={`text-[10px] font-mono ${
                        selectedDateKey === dateKey ? 'text-slate-300' : 'text-[#64748B]'
                      }`}
                    >
                      {shortLabel}
                      {enq.serviceName ? ` · ${enq.serviceName.slice(0, 18)}` : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Main Split Layout: Month Grid (Left) + Day Agenda (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT: Interactive Month Calendar */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
          {/* Calendar Toolbar */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC]/70">
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A] font-display min-w-[138px]">
                {monthLabel}
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="w-7 h-7 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-50 flex items-center justify-center text-[#334155] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  className="px-2.5 h-7 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[11px] font-bold text-[#0D5771] cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="w-7 h-7 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-50 flex items-center justify-center text-[#334155] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openModalForDate(selectedDateKey, 'booking')}
              className="px-3 py-1.5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-[11px] font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add / Block Date</span>
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-[#F1F5F9] bg-white">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2 text-center text-[10px] font-mono font-bold uppercase tracking-wider text-[#64748B]"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Month Cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-[#F1F5F9]">
            {monthCells.map((cell) => {
              const items = byDate.get(cell.dateKey) || [];
              const booked = items.filter((i) => i.status === 'booked');
              const pending = items.filter((i) => i.status === 'new');
              const contacted = items.filter((i) => i.status === 'contacted');
              const blocked = items.some((i) => i.status === 'blocked');
              const activeLeads = booked.length + pending.length + contacted.length;
              const hasConflict = activeLeads >= 2;
              const isSelected = cell.dateKey === selectedDateKey;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.dateKey)}
                  className={`min-h-[60px] sm:min-h-[82px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all cursor-pointer relative ${
                    isSelected
                      ? 'bg-[#071A24] text-white'
                      : blocked
                        ? 'bg-slate-100/80 text-slate-500 hover:bg-slate-100'
                        : cell.isCurrentMonth
                          ? 'bg-white hover:bg-[#F8FAFC] text-[#0F172A]'
                          : 'bg-[#F8FAFC]/60 text-slate-400 hover:bg-[#F1F5F9]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        cell.isToday && !isSelected
                          ? 'bg-[#0D5771] text-white'
                          : cell.isToday && isSelected
                            ? 'bg-sky-400 text-[#071A24]'
                            : ''
                      }`}
                    >
                      {cell.day}
                    </span>

                    {hasConflict && (
                      <span
                        title={`${activeLeads} bookings/requests on this date`}
                        className="px-1 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-mono font-extrabold leading-tight"
                      >
                        {activeLeads}
                      </span>
                    )}
                    {!hasConflict && blocked && (
                      <Ban className={`w-3 h-3 ${isSelected ? 'text-slate-300' : 'text-slate-400'}`} />
                    )}
                  </div>

                  {/* Mobile compact dots */}
                  {items.length > 0 && (
                    <div className="flex sm:hidden items-center gap-1 pt-1 flex-wrap">
                      {booked.slice(0, 3).map((b) => (
                        <span key={b.id} className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      ))}
                      {pending.slice(0, 3).map((p) => (
                        <span key={p.id} className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      ))}
                      {contacted.slice(0, 3).map((c) => (
                        <span key={c.id} className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                      ))}
                    </div>
                  )}

                  {/* Desktop crisp event pills */}
                  {items.length > 0 && (
                    <div className="hidden sm:flex flex-col gap-0.5 w-full mt-1">
                      {items.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold truncate leading-tight ${
                            ev.status === 'booked'
                              ? isSelected
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                              : ev.status === 'new'
                                ? isSelected
                                  ? 'bg-amber-400/25 text-amber-200'
                                  : 'bg-amber-50 text-amber-900 border border-amber-200/80'
                                : ev.status === 'blocked'
                                  ? isSelected
                                    ? 'bg-white/15 text-slate-200'
                                    : 'bg-slate-200 text-slate-600'
                                  : isSelected
                                    ? 'bg-sky-400/25 text-sky-200'
                                    : 'bg-sky-50 text-sky-800 border border-sky-200/80'
                          }`}
                        >
                          {ev.status === 'blocked' ? 'Blocked' : ev.clientName.split(' ')[0]}
                        </div>
                      ))}
                      {items.length > 2 && (
                        <span
                          className={`text-[9px] font-mono font-bold px-1 ${
                            isSelected ? 'text-sky-300' : 'text-[#64748B]'
                          }`}
                        >
                          +{items.length - 2} more
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Color Legend Footer */}
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#64748B]">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Booked
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                New Request
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-500" />
                Contacted
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                Blocked
              </span>
            </div>
            <span className="font-mono text-[10px]">Tap any day to inspect</span>
          </div>
        </div>

        {/* RIGHT: Live Selected-Day Agenda Panel */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E2E8F0] shadow-2xs p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
            <div className="space-y-1">
              <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#0D5771]">
                Day Schedule
              </p>
              <h3 className="text-base font-extrabold text-[#0F172A] font-display leading-snug">
                {formatReadableDateKey(selectedDateKey)}
              </h3>
              <div className="flex items-center gap-2 flex-wrap pt-0.5">
                {selectedIsBlocked ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-mono font-bold">
                    <Ban className="w-3 h-3" /> Blocked / Unavailable
                  </span>
                ) : selectedActiveCount === 0 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-bold">
                    ✓ Open &amp; Available
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0D5771]/10 text-[#0D5771] text-[10px] font-mono font-bold">
                    {selectedBookedCount} Booked • {selectedActiveCount} Total
                  </span>
                )}

                {selectedActiveCount >= 2 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-mono font-bold">
                    <AlertTriangle className="w-3 h-3" /> Check Overlap
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openModalForDate(selectedDateKey, 'booking')}
                className="px-2.5 py-1.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] text-[11px] font-bold cursor-pointer"
                title="Add offline/walk-in booking on this date"
              >
                + Book
              </button>
              <button
                type="button"
                onClick={() => openModalForDate(selectedDateKey, 'block')}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-slate-600 text-[11px] font-bold cursor-pointer"
                title="Mark this date unavailable"
              >
                Block
              </button>
            </div>
          </div>

          {selectedItems.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] space-y-2">
              <CalendarIcon className="w-6 h-6 text-[#94A3B8] mx-auto" />
              <p className="text-xs font-bold text-[#1A202C]">No bookings on this date</p>
              <p className="text-[11px] text-[#64748B]">
                You&apos;re free on this day. Log a manual WhatsApp booking or block it off if you&apos;re unavailable.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedItems.map((enq) => {
                const isBlocked = enq.status === 'blocked';
                const replyUrl =
                  !isBlocked && enq.clientPhone
                    ? buildVendorReplyWhatsAppUrl(
                        enq.clientPhone,
                        enq.site?.name || 'our studio',
                        enq.clientName,
                        enq.serviceName,
                        enq.eventDate
                      )
                    : null;

                return (
                  <div
                    key={enq.id}
                    className={`p-3.5 rounded-2xl border space-y-2.5 ${
                      isBlocked
                        ? 'bg-slate-50 border-slate-200'
                        : enq.status === 'booked'
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : enq.status === 'new'
                            ? 'bg-amber-50/40 border-amber-200'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-sm font-bold text-[#0F172A] truncate">{enq.clientName}</h4>
                          {enq.site?.name && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[9.5px] font-semibold text-[#475569]">
                              <Globe className="w-2.5 h-2.5 text-[#0D5771]" />
                              {enq.site.name}
                            </span>
                          )}
                        </div>
                        {enq.serviceName && !isBlocked && (
                          <p className="text-xs font-semibold text-[#0D5771] mt-0.5">{enq.serviceName}</p>
                        )}
                      </div>

                      {isBlocked ? (
                        <button
                          type="button"
                          disabled={updatingId === enq.id}
                          onClick={() => void onDeleteEntry(enq.id)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Unblock
                        </button>
                      ) : (
                        <select
                          value={enq.status}
                          disabled={updatingId === enq.id}
                          onChange={(e) => void onStatusChange(enq.id, e.target.value)}
                          className={`text-[10px] font-mono font-bold px-2 py-1 rounded-full border cursor-pointer shrink-0 ${
                            enq.status === 'booked'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : enq.status === 'contacted'
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          <option value="new">● NEW</option>
                          <option value="contacted">CONTACTED</option>
                          <option value="booked">✓ BOOKED</option>
                          <option value="archived">ARCHIVED</option>
                        </select>
                      )}
                    </div>

                    {!isBlocked && (
                      <div className="flex flex-wrap gap-3 text-[11px] text-[#64748B]">
                        {enq.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#0D5771]" />
                            {enq.location}
                          </span>
                        )}
                        {enq.clientPhone && (
                          <span className="flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3 text-[#0D5771]" />
                            {enq.clientPhone}
                          </span>
                        )}
                        {enq.clientEmail && (
                          <a
                            href={`mailto:${enq.clientEmail}`}
                            className="flex items-center gap-1 hover:text-[#0D5771] underline-offset-2 hover:underline"
                          >
                            <Mail className="w-3 h-3 text-[#0D5771]" />
                            {enq.clientEmail}
                          </a>
                        )}
                      </div>
                    )}

                    {enq.notes && (
                      <p className="text-[11px] text-[#475569] bg-white/80 p-2 rounded-xl border border-slate-200/60">
                        {enq.notes}
                      </p>
                    )}

                    {!isBlocked && (
                      <div className="flex items-center flex-wrap gap-1.5 pt-1">
                        {enq.status !== 'booked' && (
                          <button
                            type="button"
                            disabled={updatingId === enq.id}
                            onClick={() => void onStatusChange(enq.id, 'booked')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Mark Booked
                          </button>
                        )}
                        {replyUrl && (
                          <a
                            href={replyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (enq.status === 'new') void onStatusChange(enq.id, 'contacted');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1fb858] text-white text-[11px] font-bold flex items-center gap-1"
                          >
                            <MessageCircle className="w-3 h-3" />
                            WhatsApp
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => triggerIcsDownload(enq, selectedDateKey)}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[#334155] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Export to Apple Calendar or Google Calendar"
                        >
                          <CalendarPlus className="w-3 h-3 text-[#0D5771]" />
                          .ics Sync
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Unscheduled Leads Quick Assigner */}
          {unscheduled.length > 0 && (
            <div className="pt-3 border-t border-[#F1F5F9] space-y-2">
              <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-700">
                Unscheduled Leads ({unscheduled.length}) — Assign a Date
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {unscheduled.slice(0, 6).map((enq) => (
                  <div
                    key={enq.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F172A] truncate">{enq.clientName}</p>
                      <p className="text-[10px] text-[#64748B] truncate">{enq.serviceName || 'General enquiry'}</p>
                    </div>
                    <input
                      type="date"
                      aria-label={`Assign date for ${enq.clientName}`}
                      onChange={(e) => {
                        if (e.target.value) {
                          void onReschedule(enq.id, e.target.value).then(() => jumpToDate(e.target.value));
                        }
                      }}
                      className="px-2 py-1 rounded-lg bg-white border border-[#CBD5E1] text-[10px] font-mono text-[#0F172A] cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Add Booking / Block Date Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-[#E2E8F0] shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0F172A] font-display">
                {addMode === 'booking' ? 'Log Client Booking' : 'Block Unavailable Date'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F1F5F9]">
              <button
                type="button"
                onClick={() => setAddMode('booking')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  addMode === 'booking' ? 'bg-white text-[#0D5771] shadow-2xs' : 'text-[#64748B]'
                }`}
              >
                Client Booking
              </button>
              <button
                type="button"
                onClick={() => setAddMode('block')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  addMode === 'block' ? 'bg-white text-[#0F172A] shadow-2xs' : 'text-[#64748B]'
                }`}
              >
                Block Date Off
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#334155] block mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                </div>
                {sites.length > 1 && (
                  <div>
                    <label className="text-[11px] font-bold text-[#334155] block mb-1">Website</label>
                    <select
                      value={formSiteId}
                      onChange={(e) => setFormSiteId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                    >
                      {sites.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {addMode === 'booking' ? (
                <>
                  <div>
                    <label className="text-[11px] font-bold text-[#334155] block mb-1">Client Name *</label>
                    <input
                      type="text"
                      required
                      value={formClientName}
                      onChange={(e) => setFormClientName(e.target.value)}
                      placeholder="e.g. Amaka O."
                      className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-[#334155] block mb-1">Service / Package</label>
                      <input
                        type="text"
                        value={formService}
                        onChange={(e) => setFormService(e.target.value)}
                        placeholder="Bridal Makeup"
                        className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#334155] block mb-1">WhatsApp / Phone</label>
                      <input
                        type="text"
                        value={formPhone}
                        onChange={(e) => setFormPhone(e.target.value)}
                        placeholder="+23480..."
                        className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#334155] block mb-1">Location</label>
                    <input
                      type="text"
                      value={formLocation}
                      onChange={(e) => setFormLocation(e.target.value)}
                      placeholder="Lekki Phase 1, Lagos"
                      className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="text-[11px] font-bold text-[#334155] block mb-1">Reason / Label</label>
                  <input
                    type="text"
                    value={formBlockLabel}
                    onChange={(e) => setFormBlockLabel(e.target.value)}
                    placeholder="Unavailable / Fully Booked / Travel"
                    className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-[#334155] block mb-1">Notes (optional)</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Deposit paid, time slot, special requests…"
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D5771] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{addMode === 'booking' ? 'Save Confirmed Booking' : 'Block This Date'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
