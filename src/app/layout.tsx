import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { Inter, Outfit, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Providers } from '@/components/auth/Providers';
import { isPlatformHost } from '@/lib/host-routing';
import { PwaRegistrar } from '@/components/pwa/PwaRegistrar';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-inter',
});

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-outfit',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-jakarta',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0D5771',
};

const resolvedSiteOrigin =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : 'https://cuzmify.com');

export const metadata: Metadata = {
  metadataBase: new URL(resolvedSiteOrigin),
  title: 'Cuzmify — Turn Your Instagram Into a Portfolio & Booking Website',
  description:
    'Import your real Instagram work, organize service packages, switch designer layouts without losing content, and receive structured WhatsApp bookings in minutes.',
  manifest: '/manifest.json',
  openGraph: {
    title: 'Cuzmify — Turn Your Instagram Into a Live Booking Website',
    description:
      'Import your real Instagram photos & Reels, organize service packages, and publish a fast WhatsApp booking website in minutes.',
    url: resolvedSiteOrigin,
    siteName: 'Cuzmify',
    type: 'website',
    locale: 'en_US',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Cuzmify — Turn Your Instagram Into a Portfolio & Booking Website',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Cuzmify — Turn Your Instagram Into a Live Booking Website',
    description:
      'Import your real Instagram photos & Reels, organize service packages, and publish a fast WhatsApp booking website in minutes.',
    images: ['/opengraph-image'],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Cuzmify',
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.svg',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

const PLATFORM_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'Cuzmify',
      url: resolvedSiteOrigin,
      logo: `${resolvedSiteOrigin}/icon-512.png`,
      description:
        'Turn your Instagram into a live portfolio and WhatsApp booking website in minutes.',
    },
    {
      '@type': 'SoftwareApplication',
      name: 'Cuzmify',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, iOS, Android',
      url: resolvedSiteOrigin,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      description:
        'Mobile-first website builder for service businesses with Instagram sync, structured WhatsApp bookings, custom domains, and built-in Google JSON-LD SEO.',
    },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const reqHeaders = await headers();
  const host = reqHeaders.get('x-forwarded-host') || reqHeaders.get('host');
  const showPlatformChrome = isPlatformHost(host);

  return (
    <html
      lang="en"
      className={
        showPlatformChrome
          ? `light scroll-smooth ${inter.variable} ${outfit.variable} ${plusJakartaSans.variable}`
          : 'light scroll-smooth'
      }
      suppressHydrationWarning
    >
      <head>
        {showPlatformChrome && (
          <>
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify(PLATFORM_JSON_LD).replace(/</g, '\\u003c'),
              }}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__cuzmifyInstallPrompt=e;window.dispatchEvent(new Event('cuzmify:pwa-ready'));});`,
              }}
            />
          </>
        )}
      </head>
      <body className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#0F172A] antialiased selection:bg-[#0D5771] selection:text-white font-sans" suppressHydrationWarning>
        {showPlatformChrome ? (
          <Providers>
            <PwaRegistrar />
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </Providers>
        ) : (
          <main className="flex-1">{children}</main>
        )}
      </body>
    </html>
  );
}
