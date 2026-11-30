import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Support — Cuzmify',
  description: 'Get help with Cuzmify Studio, ChatGPT & Claude MCP connections, custom domains, and account support.',
};

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0F172A] py-12 px-5 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="space-y-3 border-b border-[#E2E8F0] pb-6">
          <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#0D5771]">
            Help &amp; Support
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight">
            Cuzmify Support
          </h1>
          <p className="text-sm text-[#64748B]">
            Operated by Bram Intel • Support for Cuzmify Studio &amp; Cuzmify MCP Integrations
          </p>
        </div>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">1. Contact Support</h2>
          <p>
            Need help setting up your website, connecting Cuzmify inside ChatGPT or Claude, or resolving an account issue? Reach out directly and we will respond within 1–2 business days.
          </p>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-2">
            <p className="text-sm font-semibold text-[#0F172A]">
              Email Support:{' '}
              <a href="mailto:bramintel@gmail.com" className="text-[#0D5771] underline">
                bramintel@gmail.com
              </a>
            </p>
            <p className="text-xs text-[#64748B]">
              Include your account email, site subdomain (e.g. yourname.cuzmify.com), and a short description of what you need help with.
            </p>
          </div>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">2. ChatGPT &amp; AI Assistant (MCP) Setup</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Sign-In &amp; OAuth Consent:</strong> When connecting Cuzmify to ChatGPT or Claude, sign in with your Cuzmify account and approve the OAuth 2.1 consent prompt to grant access to your own Studio sites.
            </li>
            <li>
              <strong>No Site Found:</strong> Create or sign in to a site in{' '}
              <Link href="/dashboard" className="text-[#0D5771] font-semibold underline">
                Cuzmify Dashboard
              </Link>{' '}
              first so your AI assistant can inspect and edit your blueprint.
            </li>
            <li>
              <strong>Revoking Access:</strong> You can disconnect an AI assistant at any time from your ChatGPT/Claude connector settings or by emailing support.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">3. Publishing, Domains &amp; Media</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Live Subdomains:</strong> Published sites go live at{' '}
              <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">your-slug.cuzmify.com</code>{' '}
              with automatic HTTPS.
            </li>
            <li>
              <strong>Instagram Portfolio Sync:</strong> If imported Instagram photos expire, reconnect Instagram in Studio to refresh media URLs.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155] border-t border-[#E2E8F0] pt-6">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">4. Policies &amp; Account Deletion</h2>
          <p className="flex flex-wrap gap-4 text-sm">
            <Link href="/privacy" className="text-[#0D5771] font-semibold underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-[#0D5771] font-semibold underline">
              Terms of Service
            </Link>
            <Link href="/data-deletion" className="text-[#0D5771] font-semibold underline">
              Data Deletion Instructions
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
