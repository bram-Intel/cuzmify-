import React from 'react';
import { formatServicePrice } from '@/core/template-engines';
import { renderCzIcon } from '@/core/icon-registry';
import { formatArrowCta, type ResolvedSiteRenderContext } from '../theme-tokens';
import { BookingFormIsland, type BookingServiceOption } from '../islands/BookingFormIsland';

function resolveSubmitIcon(mode: string | undefined, hasWhatsapp: boolean): string {
  const m = mode || 'auto';
  if (m === 'none') return '';
  if (m === 'whatsapp' || (m === 'auto' && hasWhatsapp)) return renderCzIcon('whatsapp', { size: 18 });
  if (m === 'sparkles') return renderCzIcon('sparkles', { size: 16, strokeWidth: 2.2 });
  if (m === 'calendar') return renderCzIcon('calendar', { size: 16, strokeWidth: 2.2 });
  return '';
}

export function BookingBlock({ ctx }: { ctx: ResolvedSiteRenderContext }) {
  const {
    blueprint,
    templateId,
    tokens,
    niche,
    overrides,
    services,
    currencySymbol,
    waPhone,
    siteId,
    domain,
    unavailableDates,
    getSlotHtml,
  } = ctx;

  const copy = blueprint.customCopy || {};
  const eyebrow = copy.enquiryEyebrow || niche.vocabulary.enquiryEyebrow || 'BOOKING & ENQUIRY';
  const heading = copy.enquiryHeading || niche.vocabulary.enquiryHeading || 'Check Availability & Book';
  const subheading =
    copy.enquirySubheading ||
    niche.vocabulary.enquirySubheading ||
    'Share your preferred date and service—we will confirm availability on WhatsApp.';

  const rawSubmitColor = overrides?.submitButtonColor?.trim();
  const submitColor =
    rawSubmitColor && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rawSubmitColor)
      ? rawSubmitColor
      : '#25D366';

  const submitLabel =
    copy.submitButtonText ||
    (waPhone
      ? `${formatArrowCta(copy.primaryCta || niche.vocabulary.primaryCta).replace(/\s*→$/, '')} on WhatsApp →`
      : 'Send Enquiry →');

  const injectedPrefix = getSlotHtml('submit_button_prefix', 3000);
  const injectedSuffix = getSlotHtml('submit_button_suffix', 3000);
  const submitPrefixHtml = injectedPrefix || resolveSubmitIcon(overrides?.submitButtonIcon, Boolean(waPhone));

  const serviceOptions: BookingServiceOption[] =
    services.length > 0
      ? [
          ...services.map((s) => {
            const pText = formatServicePrice(s, currencySymbol);
            return { value: `${s.name} (${pText})`, label: `${s.name} — ${pText}` };
          }),
          { value: 'Custom / Other Request', label: 'Custom / Other Request' },
        ]
      : [{ value: 'General Booking / Custom Quote', label: 'General Booking / Custom Quote' }];

  return (
    <section
      id="booking"
      data-cuzmify-type="booking"
      data-cz-size={overrides?.bookingSize || undefined}
      style={{
        padding: templateId === 'modern-studio' ? '40px 0 64px' : '64px 0',
        borderTop: `1px solid ${tokens.borderVar}`,
      }}
    >
      <div className={tokens.containerClass} style={{ maxWidth: 640 }}>
        <div
          className="cz-booking-shell"
          style={{
            background: tokens.surfaceVar,
            border: `1px solid ${tokens.borderVar}`,
            borderRadius: templateId === 'editorial-atelier' ? 24 : 20,
            padding: '28px 24px',
            boxShadow: tokens.isDark ? '0 16px 40px rgba(0,0,0,0.4)' : '0 10px 30px rgba(15,23,42,0.05)',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <span
              data-cuzmify-field="enquiry-eyebrow"
              style={{
                fontSize: 11,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: tokens.accentVar,
                fontWeight: 700,
                display: 'block',
              }}
            >
              {eyebrow}
            </span>
            <h2
              data-cuzmify-field="enquiry-heading"
              className={tokens.headingClass}
              style={{
                fontSize: 'clamp(1.5rem,3.5cqw,2.1rem)',
                fontWeight: templateId === 'editorial-atelier' ? 600 : 800,
                margin: '6px 0',
              }}
            >
              {heading}
            </h2>
            <p
              data-cuzmify-field="enquiry-subheading"
              style={{ fontSize: 13, color: tokens.mutedVar, margin: 0, lineHeight: 1.6 }}
            >
              {subheading}
            </p>
          </div>

          <BookingFormIsland
            siteId={siteId}
            domain={domain}
            businessName={blueprint.profile?.name || 'Studio'}
            waPhone={waPhone}
            isDark={tokens.isDark}
            submitColor={submitColor}
            submitLabel={submitLabel}
            submitPrefixHtml={submitPrefixHtml}
            submitSuffixHtml={injectedSuffix}
            serviceOptions={serviceOptions}
            extraFields={
              Array.isArray(blueprint.customEnquiryFields) && blueprint.customEnquiryFields.length > 0
                ? blueprint.customEnquiryFields.map((f) => ({
                    id: f.name,
                    label: f.label,
                    placeholder: f.placeholder,
                    type: f.type,
                    required: f.required,
                    options: f.options,
                  }))
                : niche.enquiryFields.map((f) => ({
                    id: f.name,
                    label: f.label,
                    placeholder: f.placeholder,
                    type: f.type,
                    required: f.required,
                  }))
            }
            unavailableDates={unavailableDates}
          />
        </div>
      </div>
    </section>
  );
}
