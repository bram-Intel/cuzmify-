import React from 'react';

export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A202C] pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-8 animate-pulse">
        {/* Top Action Card skeleton */}
        <div className="bg-[#F8FAFC] p-5 sm:p-6 rounded-3xl border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2.5 w-full max-w-xs">
            <div className="h-6 w-40 bg-[#E2E8F0] rounded-lg" />
            <div className="h-3.5 w-56 bg-[#E2E8F0]/80 rounded-md" />
          </div>
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="h-10 flex-1 sm:w-28 bg-[#E2E8F0] rounded-xl" />
            <div className="h-10 flex-1 sm:w-36 bg-[#0D5771]/25 rounded-xl" />
          </div>
        </div>

        {/* 4 KPI cards skeleton */}
        <div className="space-y-3.5">
          <div className="h-5 w-44 bg-[#E2E8F0] rounded-lg" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="h-28 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]" />
            <div className="h-28 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]" />
            <div className="h-28 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]" />
            <div className="h-28 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]" />
          </div>
        </div>

        {/* Booking Calendar / Enquiries skeleton */}
        <div className="h-56 bg-[#F8FAFC] rounded-3xl border border-[#E2E8F0]" />

        {/* Sites grid skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="h-44 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]" />
          <div className="h-44 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]" />
          <div className="h-44 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]" />
        </div>
      </div>
    </div>
  );
}
