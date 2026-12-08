import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { auth } from '@/auth';
import { requireAdminActor } from '@/lib/admin-auth';
import { AdminPowerhouseClient } from '@/components/admin/AdminPowerhouseClient';

export const metadata = {
  title: 'Admin Powerhouse — Cuzmify',
  description: 'Founder command center for users, Pro billing, promo codes, creator referrals, and vendor KYC.',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login?callbackUrl=/admin');
  }

  const admin = await requireAdminActor();
  if (!admin) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-12 bg-[#F8FAFC]">
        <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-3xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-extrabold text-[#0F172A] font-display">Founder Access Required</h1>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Signed in as <strong className="font-mono text-[#0F172A]">{session.user.email}</strong>. This command center is restricted to Cuzmify administrators.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0D5771] text-white text-xs font-bold hover:bg-[#083D50] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  return <AdminPowerhouseClient adminEmail={admin.email} />;
}
