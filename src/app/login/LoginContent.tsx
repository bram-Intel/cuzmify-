'use client';

import React, { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CuzmifyLogo } from '@/components/ui/CuzmifyLogo';
import { HeroCanvasBackground } from '@/components/ui/HeroCanvasBackground';
import { ArrowRight, Mail, ShieldCheck, Lock, Loader2, Eye, EyeOff } from 'lucide-react';

export default function LoginContent() {
  const searchParams = useSearchParams();
  const targetParam = searchParams ? searchParams.get('callbackUrl') : null;
  const errorParam = searchParams ? searchParams.get('error') : null;
  const callbackUrl = targetParam ? `/auth/callback?callbackUrl=${encodeURIComponent(targetParam)}` : '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const getErrorMessage = (err: string | null) => {
    if (!err) return null;
    if (err === 'CredentialsSignin') {
      return 'Invalid email or password (or this email uses Google Sign-In). Passwords must be at least 6 characters.';
    }
    if (err === 'OAuthAccountNotLinked') {
      return 'This email was previously registered. Please click Continue with Google again.';
    }
    if (err === 'AccessDenied') {
      return 'Google access was denied. Please try again.';
    }
    return `Sign in error (${err}). Please check your credentials and try again.`;
  };

  const errorMessage = inlineError || getErrorMessage(errorParam);

  const handleGoogleSignIn = () => {
    setInlineError(null);
    setLoading(true);
    signIn('google', { callbackUrl });
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) return;
    setInlineError(null);
    setLoading(true);
    try {
      const res = await signIn('credentials', {
        email: email.trim().toLowerCase(),
        password,
        name: name.trim() || email.split('@')[0],
        redirect: false,
        callbackUrl,
      });
      if (res?.error) {
        setInlineError(getErrorMessage(res.error));
        setLoading(false);
        return;
      }
      window.location.href = res?.url || callbackUrl;
    } catch {
      setInlineError('Network error while signing in. Please try again.');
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
            Sign in to Cuzmify
          </h1>
          <p className="text-xs text-[#64748B]">
            Manage your portfolio website, Instagram sync, and client enquiries.
          </p>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
            <p className="font-bold">Sign-In Notice</p>
            <p className="text-[11px] text-amber-800 leading-relaxed">{errorMessage}</p>
          </div>
        )}

        <button
          onClick={handleGoogleSignIn}
          disabled={loading}
          suppressHydrationWarning
          className="w-full flex items-center justify-center gap-3 py-3.5 px-4 rounded-2xl bg-white border border-[#CBD5E1] shadow-sm hover:shadow-md hover:border-[#0D5771]/40 transition-all font-bold text-sm text-[#1A202C] group cursor-pointer disabled:opacity-50"
        >
          <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          <span>Continue with Google</span>
          <ArrowRight className="w-4 h-4 text-[#0D5771] ml-auto group-hover:translate-x-0.5 transition-transform" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-[#E2E8F0]" />
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#94A3B8]">Or Email &amp; Password</span>
          <div className="flex-1 h-px bg-[#E2E8F0]" />
        </div>

        <form onSubmit={handleEmailSignIn} className="space-y-3" suppressHydrationWarning>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#1A202C] block">Email Address</label>
            <div className="relative">
              <input
                type="email"
                id="login-email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yourbrand.com"
                required
                suppressHydrationWarning
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#0D5771] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#1A202C] outline-none transition-all pl-9"
              />
              <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-[#1A202C] block">Password (min 6 characters)</label>
              <Link href="/forgot-password" className="text-[11px] font-semibold text-[#0D5771] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                id="login-password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                minLength={6}
                required
                suppressHydrationWarning
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#0D5771] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#1A202C] outline-none transition-all pl-9 pr-10"
              />
              <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-2.5 p-0.5 text-[#64748B] hover:text-[#0D5771] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#1A202C] block">Your Name (for new accounts)</label>
            <input
              type="text"
              id="login-name"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Tolu Adeyemi"
              suppressHydrationWarning
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#0D5771] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#1A202C] outline-none transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !email.trim() || password.length < 6}
            suppressHydrationWarning
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white font-bold text-xs shadow-sm transition-all disabled:opacity-50 cursor-pointer mt-1"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
            <span>Continue with Email</span>
          </button>
        </form>

        <div className="pt-2 text-center border-t border-[#E2E8F0] space-y-2">
          <p className="text-xs text-[#64748B]">
            Building a brand-new site?{' '}
            <Link href="/onboarding" className="text-[#0D5771] font-bold hover:underline">
              Start Setup →
            </Link>
          </p>
          <div className="flex items-center justify-center gap-2 text-[10px] text-[#94A3B8] font-mono">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            <span>Encrypted Account Protection</span>
          </div>
        </div>
      </div>
    </div>
  );
}
