'use client';

import React from 'react';
import { Eye, Inbox, TrendingUp, BarChart3 } from 'lucide-react';
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon';

export interface DailyMetricPoint {
  dateKey: string; // YYYY-MM-DD
  label: string; // e.g. Mon
  views: number;
  whatsappClicks: number;
}

export interface PerSiteMetric {
  siteId: string;
  siteName: string;
  views30d: number;
  whatsappClicks30d: number;
}

export interface DashboardAnalyticsSummary {
  views7d: number;
  views30d: number;
  whatsappClicks7d: number;
  whatsappClicks30d: number;
  totalEnquiries: number;
  newEnquiries: number;
  daily7d: DailyMetricPoint[];
  bySite: PerSiteMetric[];
}

export function SiteAnalyticsSection({ analytics }: { analytics: DashboardAnalyticsSummary }) {
  const maxViews = Math.max(1, ...analytics.daily7d.map((d) => d.views));
  const tapRate =
    analytics.views30d > 0
      ? Math.min(100, Math.round(((analytics.whatsappClicks30d + analytics.totalEnquiries) / analytics.views30d) * 100))
      : 0;

  return (
    <section className="space-y-3.5">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-[#1A202C] font-display flex items-center gap-2 min-w-0">
            <BarChart3 className="w-4 h-4 text-[#0D5771] shrink-0" />
            <span className="truncate">Live Site Performance</span>
          </h2>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#0D5771]/8 text-[#0D5771] border border-[#0D5771]/15 whitespace-nowrap shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D5771]" />
            <span>Last 30 Days</span>
          </span>
        </div>
        <p className="text-xs text-[#64748B]">
          Real-time visitor views and WhatsApp booking taps across your published sites.
        </p>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B]">Site Views</span>
            <div className="w-7 h-7 rounded-lg bg-[#0D5771]/10 text-[#0D5771] flex items-center justify-center">
              <Eye className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#0F172A] font-display tabular-nums">
            {analytics.views30d.toLocaleString()}
          </div>
          <p className="text-[11px] text-[#64748B] font-mono">
            {analytics.views7d.toLocaleString()} in last 7 days
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B]">WhatsApp Taps</span>
            <div className="w-7 h-7 rounded-lg bg-[#25D366]/12 text-[#16A34A] flex items-center justify-center">
              <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#0F172A] font-display tabular-nums">
            {analytics.whatsappClicks30d.toLocaleString()}
          </div>
          <p className="text-[11px] text-emerald-700 font-mono">
            {analytics.whatsappClicks7d.toLocaleString()} in last 7 days
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B]">Booking Leads</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Inbox className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#0F172A] font-display tabular-nums">
            {analytics.totalEnquiries.toLocaleString()}
          </div>
          <p className="text-[11px] text-amber-700 font-mono">
            {analytics.newEnquiries > 0 ? `${analytics.newEnquiries} awaiting reply` : 'All caught up'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748B]">Action Rate</span>
            <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#0F172A] font-display tabular-nums">
            {tapRate}%
          </div>
          <p className="text-[11px] text-[#64748B] font-mono">
            Visitors tapping WhatsApp / Booking
          </p>
        </div>
      </div>

      {/* 7-Day Activity Strip + Optional Multi-Site Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div
          className={`${
            analytics.bySite.length > 1 ? 'lg:col-span-7' : 'lg:col-span-12'
          } bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-4 space-y-3`}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#1A202C]">7-Day Visitor Activity</span>
            <div className="flex items-center gap-3 text-[10px] font-semibold text-[#64748B]">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#0D5771]" />
                Views
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                WhatsApp Taps
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-20 pt-2">
            {analytics.daily7d.map((day) => {
              const viewPct = Math.max(8, Math.round((day.views / maxViews) * 100));
              const clickPct =
                day.whatsappClicks > 0
                  ? Math.max(12, Math.round((day.whatsappClicks / maxViews) * 100))
                  : 0;
              return (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center gap-1.5 h-full justify-end"
                  title={`${day.label}: ${day.views} views, ${day.whatsappClicks} WhatsApp taps`}
                >
                  <div className="w-full max-w-[28px] flex items-end justify-center gap-0.5 h-14">
                    <div
                      style={{ height: `${day.views > 0 ? viewPct : 8}%` }}
                      className={`w-2.5 rounded-t-md transition-all ${
                        day.views > 0 ? 'bg-[#0D5771]' : 'bg-slate-200'
                      }`}
                    />
                    {clickPct > 0 && (
                      <div
                        style={{ height: `${clickPct}%` }}
                        className="w-2 rounded-t-md bg-emerald-500 transition-all"
                      />
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-[#64748B]">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {analytics.bySite.length > 1 && (
          <div className="lg:col-span-5 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-4 space-y-2.5">
            <span className="text-[11px] font-bold text-[#1A202C] block">By Website (30d)</span>
            <div className="space-y-2">
              {analytics.bySite.slice(0, 4).map((s) => (
                <div
                  key={s.siteId}
                  className="flex items-center justify-between gap-2 text-xs bg-white px-3 py-2 rounded-xl border border-[#E2E8F0]"
                >
                  <span className="font-semibold text-[#1A202C] truncate">{s.siteName}</span>
                  <div className="flex items-center gap-3 shrink-0 font-mono text-[11px]">
                    <span className="text-[#0D5771] font-bold">{s.views30d} views</span>
                    <span className="text-emerald-700 font-bold">{s.whatsappClicks30d} WA</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
