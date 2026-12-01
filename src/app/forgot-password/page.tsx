'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CuzmifyLogo } from '@/components/ui/CuzmifyLogo';
import { HeroCanvasBackground } from '@/components/ui/HeroCanvasBackground';
import { ArrowLeft, Mail, Loader2, CheckCircle2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not send reset email.');
        setLoading(false);
        return;
      }
      setSent(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#FFFFFF] text-[#1A202C] flex items-center justify-center px-4 sm:px-6 relative overflow-hidden py-10">
      <HeroCanvasBackground />
      <div className="w-full max-w-md bg-[#FFFFFF] rounded-3xl border border-[#E2E8F0] shadow-[0_20px_60px_rgba(13,87,113,0.08)] p-6 sm:p-8 space-y-5 relative z-10">
        <div className="text-center space-y-1.5">
          <div className="flex justify-center mb-2">
            <CuzmifyLogo className="w-11 h-11" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-[#1A202C] font-display">
            Reset your password
          </h1>
          <p className="text-xs text-[#64748B]">
            Enter your account email and we&apos;ll send you a 30-minute reset link.
          </p>
        </div>

        {sent ? (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Check your inbox</span>
            </div>
            <p className="text-emerald-800 leading-relaxed">
              If an account exists for <strong>{email.trim().toLowerCase()}</strong>, we sent a password reset link from Cuzmify.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1A202C] block">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourbrand.com"
                  required
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#0D5771] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#1A202C] outline-none transition-all pl-9"
                />
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || !email.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white font-bold text-xs shadow-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Send Reset Link</span>
            </button>
          </form>
        )}

        <div className="pt-2 text-center border-t border-[#E2E8F0]">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D5771] hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
