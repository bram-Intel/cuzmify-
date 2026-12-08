'use client';

import React, { useMemo, useState } from 'react';
import {
  MessageCircle,
  Calendar,
  MapPin,
  Phone,
  Mail,
  CheckCircle2,
  Inbox,
  RefreshCw,
  Globe,
  Clock,
  CalendarDays,
  ListFilter,
} from 'lucide-react';
import { buildVendorReplyWhatsAppUrl } from '@/lib/enquiry-utils';
import { BookingCalendarView, type SimpleSiteOption } from './BookingCalendarView';

export interface EnquiryItem {
  id: string;
  siteId: string;
  clientName: string;
  clientPhone?: string | null;
  clientEmail?: string | null;
  serviceName?: string | null;
  eventDate?: string | null;
  location?: string | null;
  notes?: string | null;
  status: string;
  createdAt: string | Date;
  site?: { id: string; name: string; subdomain?: string | null };
}

type StatusFilter = 'all' | 'new' | 'contacted' | 'booked' | 'archived';

function formatRelativeDate(value: string | Date): string {
  const date = new Date(value);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

export function EnquiryInboxSection({
  initialEnquiries,
  sites = [],
}: {
  initialEnquiries: EnquiryItem[];
  sites?: SimpleSiteOption[];
}) {
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>(initialEnquiries);
  const [viewMode, setViewMode] = useState<'calendar' | 'inbox'>('calendar');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const nonBlockedEnquiries = useMemo(
    () => enquiries.filter((e) => e.status !== 'blocked'),
    [enquiries]
  );

  const counts = useMemo(() => {
    const map = { all: nonBlockedEnquiries.length, new: 0, contacted: 0, booked: 0, archived: 0 };
    for (const e of nonBlockedEnquiries) {
      if (e.status === 'new') map.new++;
      else if (e.status === 'contacted') map.contacted++;
      else if (e.status === 'booked') map.booked++;
      else if (e.status === 'archived') map.archived++;
    }
    return map;
  }, [nonBlockedEnquiries]);

  const visibleEnquiries = useMemo(() => {
    if (filter === 'all') return nonBlockedEnquiries.filter((e) => e.status !== 'archived');
    return nonBlockedEnquiries.filter((e) => e.status === filter);
  }, [nonBlockedEnquiries, filter]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/enquiries', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.enquiries)) {
          setEnquiries(data.enquiries);
        }
      }
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  };

  const handleStatusChange = async (enquiryId: string, status: string) => {
    setUpdatingId(enquiryId);
    setEnquiries((prev) => prev.map((e) => (e.id === enquiryId ? { ...e, status } : e)));
    try {
      await fetch('/api/enquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enquiryId, status }),
      });
    } catch {
      // optimistic UI fallback
    } finally {
      setUpdatingId(null);
    }
  };

  const handleReschedule = async (enquiryId: string, eventDate: string) => {
    setUpdatingId(enquiryId);
    setEnquiries((prev) => prev.map((e) => (e.id === enquiryId ? { ...e, eventDate } : e)));
    try {
      await fetch('/api/enquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enquiryId, eventDate }),
      });
    } catch {
      // optimistic UI fallback
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAddCalendarEntry = async (payload: {
    mode: 'booking' | 'block';
    siteId?: string;
    eventDate: string;
    clientName?: string;
    clientPhone?: string;
    serviceName?: string;
    location?: string;
    notes?: string;
    label?: string;
  }): Promise<boolean> => {
    try {
      const res = await fetch('/api/enquiries', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data?.enquiry) {
        setEnquiries((prev) => [data.enquiry, ...prev]);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleDeleteEntry = async (enquiryId: string) => {
    setUpdatingId(enquiryId);
    setEnquiries((prev) => prev.filter((e) => e.id !== enquiryId));
    try {
      await fetch(`/api/enquiries?id=${encodeURIComponent(enquiryId)}`, { method: 'DELETE' });
    } catch {
      // ignore
    } finally {
      setUpdatingId(null);
    }
  };

  const tabs: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'Active', count: counts.all - counts.archived },
    { id: 'new', label: 'New', count: counts.new },
    { id: 'contacted', label: 'Contacted', count: counts.contacted },
    { id: 'booked', label: 'Booked', count: counts.booked },
    { id: 'archived', label: 'Archived', count: counts.archived },
  ];

  return (
    <section id="enquiries" className="space-y-4 scroll-mt-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1A202C] font-display flex items-center gap-2">
            {viewMode === 'calendar' ? (
              <CalendarDays className="w-4 h-4 text-[#0D5771]" />
            ) : (
              <Inbox className="w-4 h-4 text-[#0D5771]" />
            )}
            <span>Booking Calendar &amp; Leads</span>
            {counts.new > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-mono font-bold">
                {counts.new} NEW
              </span>
            )}
          </h2>
          <p className="text-xs text-[#64748B]">
            Check your availability at a glance, block busy days, and reply to incoming leads on WhatsApp.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* Segmented Calendar / Inbox View Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                viewMode === 'calendar'
                  ? 'bg-white text-[#0D5771] shadow-2xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('inbox')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                viewMode === 'inbox'
                  ? 'bg-white text-[#0D5771] shadow-2xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span>Inbox ({nonBlockedEnquiries.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Refresh leads and calendar"
            className="p-2 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] cursor-pointer transition-colors disabled:opacity-60"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0D5771] ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* CALENDAR VIEW */}
      {viewMode === 'calendar' ? (
        <BookingCalendarView
          enquiries={enquiries}
          sites={sites}
          updatingId={updatingId}
          onStatusChange={handleStatusChange}
          onReschedule={handleReschedule}
          onAddEntry={handleAddCalendarEntry}
          onDeleteEntry={handleDeleteEntry}
        />
      ) : (
        /* INBOX LIST VIEW */
        <div className="space-y-4">
          {nonBlockedEnquiries.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {tabs.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0D5771] text-white border-[#0D5771] shadow-2xs'
                        : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {visibleEnquiries.length === 0 ? (
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-6 text-center space-y-1.5">
              <p className="text-xs font-bold text-[#1A202C]">
                {nonBlockedEnquiries.length === 0
                  ? 'No client enquiries yet'
                  : `No ${filter === 'all' ? 'active' : filter} enquiries`}
              </p>
              <p className="text-[11px] text-[#64748B] max-w-md mx-auto">
                {nonBlockedEnquiries.length === 0
                  ? 'Share your published website link in your Instagram bio. When clients fill out your booking form, you will receive an instant alert and their details appear right here and on your Calendar.'
                  : 'Switch tabs above to view leads in another stage.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {visibleEnquiries.map((enq) => {
                const replyUrl = enq.clientPhone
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
                    className={`bg-white rounded-2xl border p-4 shadow-2xs space-y-3 flex flex-col justify-between transition-colors ${
                      enq.status === 'new' ? 'border-amber-200/90 ring-1 ring-amber-100' : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-[#1A202C] truncate">{enq.clientName}</h3>
                            {enq.site?.name && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] text-[10px] font-semibold">
                                <Globe className="w-2.5 h-2.5 text-[#0D5771]" />
                                {enq.site.name}
                              </span>
                            )}
                          </div>
                          {enq.serviceName && (
                            <p className="text-xs font-semibold text-[#0D5771] mt-0.5">{enq.serviceName}</p>
                          )}
                        </div>
                        <select
                          value={enq.status}
                          disabled={updatingId === enq.id}
                          onChange={(e) => void handleStatusChange(enq.id, e.target.value)}
                          className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full border cursor-pointer shrink-0 ${
                            enq.status === 'booked'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : enq.status === 'contacted'
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : enq.status === 'archived'
                                  ? 'bg-slate-100 text-slate-600 border-slate-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          <option value="new">● NEW</option>
                          <option value="contacted">CONTACTED</option>
                          <option value="booked">✓ BOOKED</option>
                          <option value="archived">ARCHIVED</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap gap-3 text-[11px] text-[#64748B]">
                        {enq.eventDate && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-[#0D5771]" />
                            {enq.eventDate}
                          </span>
                        )}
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
                            className="flex items-center gap-1 hover:text-[#0D5771]"
                          >
                            <Mail className="w-3 h-3 text-[#0D5771]" />
                            {enq.clientEmail}
                          </a>
                        )}
                      </div>

                      {enq.notes && (
                        <p className="text-xs text-[#475569] bg-[#F8FAFC] p-2.5 rounded-xl border border-[#F1F5F9]">
                          {enq.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#F1F5F9] gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-[#94A3B8] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatRelativeDate(enq.createdAt)}
                      </span>
                      <div className="flex items-center gap-2">
                        {enq.status === 'new' && (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(enq.id, 'booked')}
                            className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Mark Booked</span>
                          </button>
                        )}
                        {replyUrl && (
                          <a
                            href={replyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (enq.status === 'new') void handleStatusChange(enq.id, 'contacted');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1fb858] text-white text-[11px] font-bold flex items-center gap-1.5 shadow-2xs transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Reply on WhatsApp</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
