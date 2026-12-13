import type { Metadata } from 'next';
import type { BlueprintPage, BusinessBlueprint } from '@/core/blueprint-schema';
import { resolveBlueprintLogoUrl, resolveBlueprintSocialMap } from '@/core/template-engines';

export interface PublicSiteRecord {
  id: string;
  name: string;
  subdomain?: string | null;
  customDomain?: string | null;
  category?: string | null;
  whatsappPhone?: string | null;
  blueprintData?: string | null;
  publishedBlueprintData?: string | null;
  publishedAt?: Date | string | null;
  updatedAt?: Date | string | null;
}

export function parseSiteBlueprint(raw?: string | null): BusinessBlueprint | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as BusinessBlueprint;
  } catch {
    return null;
  }
}

export function buildPublicSiteMetadata(site: PublicSiteRecord | null, fallbackSlug?: string): Metadata {
  if (!site) {
    const label = fallbackSlug || 'Cuzmify';
    return {
      title: `${label} — Powered by Cuzmify`,
      description: `Explore ${label} on Cuzmify. Fast, responsive, and composable online business experience.`,
    };
  }

  const bp = parseSiteBlueprint(site.publishedBlueprintData || site.blueprintData);
  const seo = bp?.seo || {};
  const profile = bp?.profile;

  const title =
    seo.metaTitle?.trim() ||
    `${site.name}${profile?.city ? ` in ${profile.city}` : ''} — Official Portfolio & Bookings`;

  const description =
    seo.metaDescription?.trim() ||
    profile?.tagline?.trim() ||
    profile?.bio?.trim() ||
    `Explore ${site.name} (${site.category || 'Services'}) — portfolio, packages & direct WhatsApp enquiries.`;

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim();
  const appOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (rootDomain ? `https://${rootDomain}` : 'https://cuzmify.com');

  const versionTs = site.publishedAt || site.updatedAt;
  const versionTag = versionTs ? Math.floor(new Date(versionTs).getTime() / 1000) : 1;
  const dynamicPreviewUrl = `${appOrigin}/api/sites/${encodeURIComponent(site.id)}/preview-image?v=${versionTag}`;

  // Prefer explicit user-configured ogImageUrl; otherwise always serve our dynamic 1200x630
  // hero share card so WhatsApp, Instagram DMs, and iMessage always render a rich preview.
  const ogImage =
    seo.ogImageUrl && seo.ogImageUrl.startsWith('http') ? seo.ogImageUrl : dynamicPreviewUrl;

  const canonical =
    seo.canonicalUrl?.trim() ||
    (site.customDomain
      ? `https://${site.customDomain}`
      : site.subdomain
        ? rootDomain
          ? `https://${site.subdomain}.${rootDomain}`
          : `https://cuzmify.com/s/${site.subdomain}`
        : undefined);

  return {
    title,
    description,
    ...(Array.isArray(seo.keywords) && seo.keywords.length > 0 ? { keywords: seo.keywords } : {}),
    ...(canonical ? { alternates: { canonical } } : {}),
    ...(seo.noIndex ? { robots: { index: false, follow: false } } : { robots: { index: true, follow: true } }),
    openGraph: {
      title,
      description,
      siteName: site.name,
      type: 'website',
      ...(canonical ? { url: canonical } : {}),
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
          type: 'image/png',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

function inferSchemaTypeFromBlueprint(bp: BusinessBlueprint | null, category?: string | null): string {
  const explicit = bp?.seo?.schemaType?.trim();
  if (explicit) return explicit;
  const raw = `${bp?.nicheId || ''} ${bp?.profile?.category || ''} ${category || ''}`.toLowerCase();
  if (raw.includes('beauty') || raw.includes('makeup') || raw.includes('hair') || raw.includes('salon') || raw.includes('lash') || raw.includes('nail')) {
    return 'BeautySalon';
  }
  if (raw.includes('photo') || raw.includes('video') || raw.includes('film') || raw.includes('media')) {
    return 'PhotographyBusiness';
  }
  if (raw.includes('cater') || raw.includes('cake') || raw.includes('chef') || raw.includes('food') || raw.includes('bake')) {
    return 'FoodEstablishment';
  }
  if (raw.includes('fashion') || raw.includes('tailor') || raw.includes('boutique') || raw.includes('clothing')) {
    return 'ClothingStore';
  }
  if (raw.includes('event') || raw.includes('decor') || raw.includes('wedding') || raw.includes('planner')) {
    return 'ProfessionalService';
  }
  return 'LocalBusiness';
}

function isPublicHttpUrl(url?: string | null): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

/** Safely serializes JSON-LD so user-entered `<` characters can never break out of a `<script>` tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildPublicSiteJsonLd(
  site: PublicSiteRecord,
  baseOrigin = process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : 'https://cuzmify.com'
) {
  const bp = parseSiteBlueprint(site.publishedBlueprintData || site.blueprintData);
  const seo = bp?.seo || {};
  const profile = bp?.profile;
  const services = (bp?.modules?.services?.items || []).filter((s) => s.enabled !== false);
  const products = (bp?.modules?.products?.items || []).filter((p) => p.enabled !== false);
  const currency = profile?.currency || 'NGN';
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim();
  const url =
    seo.canonicalUrl?.trim() ||
    (site.customDomain
      ? `https://${site.customDomain}`
      : site.subdomain
        ? rootDomain
          ? `https://${site.subdomain}.${rootDomain}`
          : `${baseOrigin}/s/${site.subdomain}`
        : `${baseOrigin}/site/${site.id}`);

  const logoUrl = bp ? resolveBlueprintLogoUrl(bp) : '';
  const heroVaultImg = (bp?.mediaVault || []).find((m) => m.type === 'hero' && isPublicHttpUrl(m.url))?.url;
  const firstVaultImg = (bp?.mediaVault || []).find((m) => m.mediaKind !== 'video' && isPublicHttpUrl(m.url))?.url;
  const primaryImage = isPublicHttpUrl(seo.ogImageUrl)
    ? seo.ogImageUrl.trim()
    : heroVaultImg || firstVaultImg || (isPublicHttpUrl(logoUrl) ? logoUrl.trim() : undefined);

  const socialMap = bp ? resolveBlueprintSocialMap(bp) : {};
  const sameAs = Object.entries(socialMap)
    .filter(([platform, href]) => platform !== 'whatsapp' && isPublicHttpUrl(href))
    .map(([, href]) => href.trim());

  const offerCatalogItems: Array<Record<string, any>> = [
    ...services.slice(0, 12).map((s) => ({
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Service',
        name: s.name,
        ...(s.description ? { description: s.description } : {}),
        ...(isPublicHttpUrl(s.imageUrl) ? { image: s.imageUrl.trim() } : {}),
      },
      ...(s.price > 0 ? { price: s.price, priceCurrency: currency } : {}),
    })),
    ...products.slice(0, 12).map((p) => ({
      '@type': 'Offer',
      availability: p.inStock === false ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      itemOffered: {
        '@type': 'Product',
        name: p.name,
        ...(p.description ? { description: p.description } : {}),
        ...(isPublicHttpUrl(p.imageUrl) ? { image: p.imageUrl.trim() } : {}),
      },
      ...(p.price > 0 ? { price: p.price, priceCurrency: bp?.modules?.products?.currency || currency } : {}),
    })),
  ];

  // Include real client testimonials as Schema.org Reviews (never fabricate star counts if none exist)
  const vis = bp?.sectionVisibility || {};
  const realReviews =
    vis.testimonials === false
      ? []
      : (bp?.testimonials || [])
          .filter((t) => Boolean(t?.clientName?.trim() && t?.quote?.trim()))
          .slice(0, 10)
          .map((t) => ({
            '@type': 'Review',
            author: {
              '@type': 'Person',
              name: t.clientName.trim(),
            },
            reviewBody: t.quote.trim(),
            ...(typeof (t as { rating?: number }).rating === 'number' &&
            (t as { rating?: number }).rating! >= 1 &&
            (t as { rating?: number }).rating! <= 5
              ? {
                  reviewRating: {
                    '@type': 'Rating',
                    ratingValue: (t as { rating?: number }).rating,
                    bestRating: 5,
                  },
                }
              : {}),
          }));

  const numericRatings = (bp?.testimonials || [])
    .map((t) => (t as { rating?: number }).rating)
    .filter((r): r is number => typeof r === 'number' && r >= 1 && r <= 5);

  const jsonLd: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': inferSchemaTypeFromBlueprint(bp, site.category),
    name: profile?.name || site.name,
    url,
    ...(seo.metaDescription || profile?.bio || profile?.tagline
      ? { description: seo.metaDescription || profile?.bio || profile?.tagline }
      : {}),
    ...(primaryImage ? { image: primaryImage } : {}),
    ...(isPublicHttpUrl(logoUrl) ? { logo: logoUrl.trim() } : {}),
    ...(profile?.email?.trim() ? { email: profile.email.trim() } : {}),
    ...(seo.priceRange ? { priceRange: seo.priceRange } : {}),
    ...(seo.openingHours ? { openingHours: seo.openingHours } : {}),
    ...(seo.areaServed ? { areaServed: seo.areaServed } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(profile?.city || profile?.country
      ? {
          address: {
            '@type': 'PostalAddress',
            ...(profile.city ? { addressLocality: profile.city } : {}),
            ...(profile.country ? { addressCountry: profile.country } : {}),
          },
        }
      : {}),
    ...(site.whatsappPhone || bp?.modules?.whatsapp?.phoneNumber
      ? { telephone: `+${(site.whatsappPhone || bp?.modules?.whatsapp?.phoneNumber || '').replace(/[^\d]/g, '')}` }
      : {}),
    ...(offerCatalogItems.length > 0
      ? {
          hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: services.length > 0 && products.length > 0 ? 'Services & Products' : products.length > 0 ? 'Products' : 'Services & Packages',
            itemListElement: offerCatalogItems,
          },
        }
      : {}),
    ...(realReviews.length > 0 ? { review: realReviews } : {}),
    ...(numericRatings.length > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(
              (numericRatings.reduce((acc, n) => acc + n, 0) / numericRatings.length).toFixed(1)
            ),
            reviewCount: numericRatings.length,
            bestRating: 5,
          },
        }
      : {}),
  };

  return jsonLd;
}

/**
 * Generates an automatic Google FAQPage JSON-LD block whenever the site has active FAQs,
 * enabling expandable Q&A rich snippets directly in search results.
 */
export function buildPublicSiteFaqJsonLd(site: PublicSiteRecord): Record<string, any> | null {
  const bp = parseSiteBlueprint(site.publishedBlueprintData || site.blueprintData);
  if (!bp || bp.sectionVisibility?.faq === false) return null;
  const faqs = (bp.faqs || []).filter((f) => Boolean(f?.question?.trim() && f?.answer?.trim()));
  if (faqs.length === 0) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.slice(0, 20).map((f) => ({
      '@type': 'Question',
      name: f.question.trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer.trim(),
      },
    })),
  };
}

/**
 * Generates WebPage + BreadcrumbList JSON-LD for dedicated user sub-pages (e.g. /about, /pricing).
 */
export function buildPublicSubPageJsonLd(
  site: PublicSiteRecord,
  page: BlueprintPage,
  baseOrigin = process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : 'https://cuzmify.com'
): Record<string, any> {
  const bp = parseSiteBlueprint(site.publishedBlueprintData || site.blueprintData);
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim();
  const homeUrl =
    bp?.seo?.canonicalUrl?.trim() ||
    (site.customDomain
      ? `https://${site.customDomain}`
      : site.subdomain
        ? rootDomain
          ? `https://${site.subdomain}.${rootDomain}`
          : `${baseOrigin}/s/${site.subdomain}`
        : `${baseOrigin}/site/${site.id}`);
  const cleanHome = homeUrl.replace(/\/+$/, '');
  const pageUrl = `${cleanHome}/${encodeURIComponent(page.slug)}`;
  const siteName = bp?.profile?.name || site.name;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: page.seo?.metaTitle?.trim() || `${page.title} | ${siteName}`,
        url: pageUrl,
        ...(page.seo?.metaDescription?.trim() || page.subtitle?.trim()
          ? { description: page.seo?.metaDescription?.trim() || page.subtitle?.trim() }
          : {}),
        isPartOf: {
          '@type': 'WebSite',
          name: siteName,
          url: cleanHome,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: siteName,
            item: cleanHome,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: page.navLabel?.trim() || page.title,
            item: pageUrl,
          },
        ],
      },
    ],
  };
}
