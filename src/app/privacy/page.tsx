import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — Cuzmify',
  description:
    'How Cuzmify collects, uses, retains, and shares personal data, subscription status, AI/MCP OAuth 2.1 plugin responses, and Instagram Business Login data.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0F172A] py-12 px-5 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="space-y-3 border-b border-[#E2E8F0] pb-6">
          <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#0D5771]">
            Legal &amp; Compliance
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-sm text-[#64748B]">
            Last updated: December 18, 2026 • Applies to Cuzmify (cuzmify.com and the Cuzmify MCP Plugin)
          </p>
        </div>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">
            1. Categories of Personal Data We Collect
          </h2>
          <p>
            Cuzmify helps service businesses and creators build, customize, and publish booking websites. We collect only the categories of personal and business data needed to provide our service:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Account &amp; Authentication Details:</strong> Your name, email address, profile avatar, hashed login credentials, and OAuth session identifiers when you sign in via Google OAuth or Email &amp; Password.
            </li>
            <li>
              <strong>Subscription Status &amp; Billing Data:</strong> Your account subscription status and plan tier (e.g., <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">free</code> or <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">pro</code>), plan limits, renewal dates, promo/referral attribution, payment transaction references from Paystack or Kora (we never store full payment card numbers), and ICANN domain registration contact details (name, email, phone, and mailing address) if you purchase a custom domain.
            </li>
            <li>
              <strong>Business Profile, Website &amp; Media Content:</strong> Your business name, tagline, bio, city/country, brand logo, social media handles/URLs, WhatsApp business phone number, business email, service packages, product items, FAQs, testimonials, SEO metadata, custom domains, and uploaded or imported portfolio photos and videos.
            </li>
            <li>
              <strong>Instagram Business Profile &amp; Media (<code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">instagram_business_basic</code>):</strong> When you explicitly authorize Instagram OAuth, Cuzmify requests read-only access to your Instagram username and media posts (images, Reels, carousel slides, captions, and permalinks) solely to import and display your work on your Cuzmify website.
            </li>
            <li>
              <strong>Client Booking Enquiries:</strong> Information submitted by your website visitors through your live booking form, including client name, phone number, optional email address, requested service, preferred date, and message notes.
            </li>
            <li>
              <strong>Technical &amp; Aggregated Analytics Data:</strong> Basic request logs, error diagnostics, and aggregated website performance metrics (such as page views and WhatsApp booking click counts).
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">2. Purposes of Use</h2>
          <p>We use the data listed above strictly for the following purposes:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Website Creation, Hosting &amp; Publishing:</strong> Rendering your Studio preview and live published website (on <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">*.cuzmify.com</code> or your custom domain) and persisting your edits across devices.
            </li>
            <li>
              <strong>Subscription &amp; Plan Entitlements:</strong> Verifying your subscription status (<code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">free</code> vs. <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">pro</code>) to apply plan features such as unlimited services, custom domains, watermark removal, and billing notifications.
            </li>
            <li>
              <strong>AI Assistant &amp; Studio Automation:</strong> Fulfilling explicit user instructions to inspect, edit, style, or publish your website through Cuzmify Studio AI or a connected MCP assistant.
            </li>
            <li>
              <strong>Client Lead Delivery &amp; Notifications:</strong> Delivering booking enquiries from your live website to your Cuzmify Dashboard inbox and optional push/email notifications.
            </li>
            <li>
              <strong>Instagram Media Sync:</strong> Importing your authorized Instagram portfolio media and refreshing temporary Meta CDN media URLs so your published gallery images do not break. Cuzmify never posts on your behalf and never sends Instagram DMs.
            </li>
            <li>
              <strong>Security, Reliability &amp; Legal Compliance:</strong> Authenticating OAuth sessions, preventing abuse, fulfilling custom domain ICANN registration requirements, and sending essential renewal or account notices.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">
            3. AI Assistants &amp; MCP Plugin Disclosure (ChatGPT, Claude &amp; Gemini)
          </h2>
          <p>
            When you connect your Cuzmify account to an external AI assistant (such as ChatGPT, Claude, or Gemini) via our Model Context Protocol (MCP) server at{' '}
            <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">https://cuzmify.com/api/mcp</code>, access is authenticated using <strong>OAuth 2.1 with PKCE</strong> and your explicit consent:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Data Returned by the Plugin (Including Subscription Status):</strong> In response to your prompts and tool calls, the Cuzmify plugin returns scoped account and website data belonging strictly to your authenticated account — specifically including your <strong>account subscription status and plan tier</strong> (<code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">free</code> or <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">pro</code> status and applicable plan limits), list of websites in your account, website publish status (<code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">draft</code> or <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">live</code>), live URL and custom domain settings, business profile and contact information (such as business name, location, logo, social links, email, and WhatsApp configuration), template/design layout configuration, services, products, media vault asset URLs, pages, custom sections, FAQs, testimonials, SEO metadata, and (when you explicitly call <code className="text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">list_enquiries</code>) client booking enquiries submitted to your site.
            </li>
            <li>
              <strong>Scoped Write Actions:</strong> Write tools only modify the specific website, copy, design tokens, services, products, sections, SEO, WhatsApp settings, or publish status you ask the assistant to update.
            </li>
            <li>
              <strong>Data Minimization &amp; No Model Training:</strong> Cuzmify processes only the structured parameters required to fulfill each tool call, does not store your external AI chat transcripts, redacts sensitive OAuth tokens from logs, never sells your data, and does not use your private business or client data to train third-party AI foundation models.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">
            4. Categories of Recipients &amp; Service Providers
          </h2>
          <p>
            We do not sell your personal data. We share data only with the following categories of recipients as necessary to operate Cuzmify:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>User-Authorized AI Platforms:</strong> The third-party AI assistant platform you explicitly connect via OAuth (e.g., OpenAI ChatGPT, Anthropic Claude, or Google Gemini), solely when you invoke Cuzmify MCP tools. Data received by that platform is governed by its own privacy policy.
            </li>
            <li>
              <strong>Cloud Hosting, Database &amp; Media Infrastructure:</strong> Infrastructure providers that host our application, encrypted PostgreSQL database, and uploaded media storage (such as Vercel and Supabase).
            </li>
            <li>
              <strong>Payment &amp; Domain Registrar Partners:</strong> Payment processors (Paystack and Kora) for subscription and domain checkout, and accredited domain registrar partners (such as Vercel Domains / ICANN registries) when you purchase or renew a custom domain.
            </li>
            <li>
              <strong>In-App AI &amp; Communications Providers:</strong> AI model APIs (Google Gemini API) when you use Cuzmify&apos;s built-in Studio AI, and transactional email / web-push providers for password resets, enquiry alerts, and domain renewal notices.
            </li>
            <li>
              <strong>Legal &amp; Safety Compliance:</strong> Regulatory authorities or law enforcement only where strictly required by applicable law.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">
            5. Data Storage &amp; Retention Timelines
          </h2>
          <p>
            All sessions, OAuth tokens, and site records are transmitted over HTTPS/TLS and stored in encrypted cloud infrastructure. Our retention timelines are:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Account &amp; Website Data:</strong> Retained for as long as your Cuzmify account remains active. Upon an account or site deletion request, active data is permanently deleted within <strong>30 days</strong>.
            </li>
            <li>
              <strong>Client Booking Enquiries:</strong> Retained in your dashboard inbox until you delete them or delete your site/account (purged within <strong>30 days</strong> of deletion).
            </li>
            <li>
              <strong>OAuth Access &amp; Refresh Tokens (MCP &amp; Instagram):</strong> Short-lived access tokens expire automatically; refresh tokens remain valid only until revoked, rotated, or expired, and are immediately invalidated upon disconnection or account deletion.
            </li>
            <li>
              <strong>Billing, Payment &amp; Domain Registration Records:</strong> Retained for up to <strong>7 years</strong> where required for tax, accounting, fraud prevention, or ICANN domain ownership compliance.
            </li>
            <li>
              <strong>Server &amp; Diagnostic Logs:</strong> Automatically rotated and deleted within <strong>30 days</strong>.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">
            6. Your Privacy Controls &amp; Choices
          </h2>
          <p>You stay in control of your data at all times:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Edit, Hide or Unpublish Anytime:</strong> Update any business detail, delete media or sections, or take a published website offline immediately from Cuzmify Studio or Dashboard.
            </li>
            <li>
              <strong>Revoke AI / MCP &amp; Instagram Access:</strong> Disconnect Cuzmify from your ChatGPT, Claude, or Gemini connector settings, or disconnect Instagram OAuth at any time.
            </li>
            <li>
              <strong>Access, Export &amp; Permanent Deletion:</strong> Request a copy of your account data or permanent deletion of your account and websites at any time via our{' '}
              <Link href="/data-deletion" className="text-[#0D5771] font-semibold underline">
                Data Deletion Instructions
              </Link>{' '}
              page or by emailing{' '}
              <a href="mailto:hello@cuzmify.com" className="text-[#0D5771] font-semibold underline">
                hello@cuzmify.com
              </a>
              .
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[15px] leading-[1.7] text-[#334155]">
          <h2 className="text-lg font-bold text-[#0F172A] font-display">7. Contact &amp; Support</h2>
          <p>
            Questions about privacy, data handling, or your rights? Visit our{' '}
            <Link href="/support" className="text-[#0D5771] font-semibold underline">
              Support Page
            </Link>{' '}
            or email{' '}
            <a href="mailto:hello@cuzmify.com" className="text-[#0D5771] font-semibold underline">
              hello@cuzmify.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
