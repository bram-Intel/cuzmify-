'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarX2 } from 'lucide-react';
import { buildCustomerToVendorWhatsAppUrl } from '@/lib/enquiry-utils';

export interface BookingFormFieldDef {
  id: string;
  label: string;
  type: 'text' | 'date' | 'textarea' | 'select';
  placeholder?: string;
  required?: boolean;
  options?: string[];
}

export interface BookingServiceOption {
  value: string;
  label: string;
}

export function BookingFormIsland({
  siteId,
  domain,
  businessName,
  waPhone,
  isDark,
  submitColor,
  submitLabel,
  submitPrefixHtml,
  submitSuffixHtml,
  serviceOptions,
  extraFields,
  unavailableDates = [],
}: {
  siteId?: string;
  domain?: string;
  businessName: string;
  waPhone: string;
  isDark: boolean;
  submitColor: string;
  submitLabel: string;
  submitPrefixHtml?: string;
  submitSuffixHtml?: string;
  serviceOptions: BookingServiceOption[];
  extraFields: BookingFormFieldDef[];
  unavailableDates?: string[];
}) {
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [serviceName, setServiceName] = useState(
    serviceOptions[0]?.value || 'General Booking / Custom Quote'
  );
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // O(1) HashSet lookup for creator's blocked/unavailable calendar dates
  const unavailableSet = useMemo(
    () => new Set(unavailableDates.map((d) => d.trim()).filter(Boolean)),
    [unavailableDates]
  );

  // Upcoming unavailable dates (next 60 days, sorted, max 6 chips) for transparent visitor UX
  const upcomingUnavailableLabels = useMemo(() => {
    if (unavailableSet.size === 0) return [];
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const cutoff = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
    const cutoffKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;

    return Array.from(unavailableSet)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k >= todayKey && k <= cutoffKey)
      .sort()
      .slice(0, 6)
      .map((k) => {
        const [y, m, d] = k.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        return {
          key: k,
          short: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        };
      });
  }, [unavailableSet]);

  // Listen for service CTA taps (`[data-select-service]`) to pre-select service seamlessly
  useEffect(() => {
    const handleSelectClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      const trigger = el?.closest?.('[data-select-service]') as HTMLElement | null;
      if (!trigger) return;
      const val = trigger.getAttribute('data-select-service');
      if (!val) return;
      const match = serviceOptions.find(
        (o) => o.value === val || o.label.includes(val.split('(')[0].trim())
      );
      if (match) setServiceName(match.value);
    };
    document.addEventListener('click', handleSelectClick);
    return () => document.removeEventListener('click', handleSelectClick);
  }, [serviceOptions]);

  const selectedEventDate = fieldValues.eventDate || '';
  const isDateUnavailable = Boolean(selectedEventDate && unavailableSet.has(selectedEventDate));

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 14px',
    borderRadius: 12,
    border: isDark ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(15,23,42,0.14)',
    background: isDark ? '#18181B' : '#FFFFFF',
    color: isDark ? '#FAFAFA' : '#1C1917',
    fontSize: 16,
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 11,
    fontWeight: 600,
    color: isDark ? '#A1A1AA' : '#57534E',
    marginBottom: 6,
  };

  const trackWhatsApp = () => {
    if (!siteId || typeof window === 'undefined') return;
    try {
      const payload = JSON.stringify({
        siteId,
        eventType: 'whatsapp_click',
        path: window.location.pathname,
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/analytics/track', new Blob([payload], { type: 'application/json' }));
      } else {
        void fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: payload,
        });
      }
    } catch {
      // Non-critical telemetry
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback('Saving your enquiry…');

    const eventDate = (fieldValues.eventDate || '').trim();
    const location = (fieldValues.location || '').trim();
    const extraNotes = Object.entries(fieldValues)
      .filter(([k, v]) => k !== 'eventDate' && k !== 'location' && k !== 'notes' && v.trim())
      .map(([k, v]) => `${k}: ${v.trim()}`)
      .join(' | ');
    const notes = [fieldValues.notes?.trim(), extraNotes].filter(Boolean).join(' • ');

    const localWaUrl = buildCustomerToVendorWhatsAppUrl(waPhone, {
      businessName,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      clientEmail: clientEmail.trim(),
      serviceName,
      eventDate,
      location,
      notes,
    });

    let finalWaUrl = localWaUrl;

    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          siteId: siteId || '',
          domain,
          businessName,
          fallbackWhatsapp: waPhone,
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim(),
          clientEmail: clientEmail.trim(),
          serviceName,
          eventDate,
          location,
          notes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.whatsappUrl) finalWaUrl = data.whatsappUrl;
      }
    } catch {
      // Fall back cleanly to client WhatsApp link on flaky mobile networks
    } finally {
      setSubmitting(false);
    }

    if (finalWaUrl) {
      trackWhatsApp();
      setFeedback('✓ Enquiry recorded! Opening WhatsApp…');
      window.location.href = finalWaUrl;
    } else {
      setFeedback(`✓ Thank you, ${clientName.trim()}! Your enquiry has been sent to ${businessName}.`);
      setClientName('');
      setClientPhone('');
      setClientEmail('');
      setFieldValues({});
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      data-cuzmify-enquiry="true"
      data-site-id={siteId || ''}
      data-whatsapp={waPhone}
      data-business-name={businessName}
      style={{ display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'left' }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
        <div className="cz-field">
          <label style={labelStyle}>Your Name *</label>
          <input
            type="text"
            name="clientName"
            required
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Full name"
            style={inputStyle}
          />
        </div>
        <div className="cz-field">
          <label style={labelStyle}>Your Phone / WhatsApp *</label>
          <input
            type="tel"
            name="clientPhone"
            required
            value={clientPhone}
            onChange={(e) => setClientPhone(e.target.value)}
            placeholder="e.g. 0803 000 0000"
            style={inputStyle}
          />
        </div>
      </div>

      <div className="cz-field">
        <label style={labelStyle}>Email Address (Optional)</label>
        <input
          type="email"
          name="clientEmail"
          value={clientEmail}
          onChange={(e) => setClientEmail(e.target.value)}
          placeholder="you@example.com"
          style={inputStyle}
        />
      </div>

      <div className="cz-field">
        <label style={labelStyle}>Service / Package</label>
        <select
          name="serviceName"
          data-cuzmify-type="service-select"
          value={serviceName}
          onChange={(e) => setServiceName(e.target.value)}
          style={inputStyle}
        >
          {serviceOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {extraFields.map((field) => {
        const val = fieldValues[field.id] || '';
        const updateField = (next: string) =>
          setFieldValues((prev) => ({ ...prev, [field.id]: next }));

        if (field.type === 'textarea') {
          return (
            <div key={field.id} className="cz-field">
              <label style={labelStyle}>
                {field.label}
                {field.required ? ' *' : ''}
              </label>
              <textarea
                name={field.id}
                rows={3}
                required={field.required}
                value={val}
                onChange={(e) => updateField(e.target.value)}
                placeholder={field.placeholder || ''}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>
          );
        }

        if (field.type === 'select' && field.options?.length) {
          return (
            <div key={field.id} className="cz-field">
              <label style={labelStyle}>
                {field.label}
                {field.required ? ' *' : ''}
              </label>
              <select
                name={field.id}
                required={field.required}
                value={val}
                onChange={(e) => updateField(e.target.value)}
                style={inputStyle}
              >
                <option value="">Select…</option>
                {field.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          );
        }

        return (
          <div key={field.id} className="cz-field">
            <label style={labelStyle}>
              {field.label}
              {field.required ? ' *' : ''}
            </label>
            <input
              type={field.type === 'date' ? 'date' : 'text'}
              name={field.id}
              required={field.required}
              value={val}
              onChange={(e) => updateField(e.target.value)}
              placeholder={field.placeholder || ''}
              style={inputStyle}
            />
            {field.id === 'eventDate' && isDateUnavailable && (
              <div
                role="alert"
                style={{
                  marginTop: 8,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: isDark ? 'rgba(245,158,11,0.14)' : '#FFFBEB',
                  border: isDark ? '1px solid rgba(245,158,11,0.35)' : '1px solid #FDE68A',
                  color: isDark ? '#FCD34D' : '#92400E',
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <CalendarX2 className="w-4 h-4 shrink-0" />
                <span>
                  This date is marked unavailable by {businessName}. Please pick another date or enquire on WhatsApp for waitlist availability.
                </span>
              </div>
            )}
            {field.id === 'eventDate' && !isDateUnavailable && upcomingUnavailableLabels.length > 0 && (
              <div
                style={{
                  marginTop: 6,
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11,
                  color: isDark ? '#A1A1AA' : '#64748B',
                }}
              >
                <span>Unavailable soon:</span>
                {upcomingUnavailableLabels.map((item) => (
                  <span
                    key={item.key}
                    style={{
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                      border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid #E2E8F0',
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                  >
                    {item.short}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <button
        type="submit"
        disabled={submitting}
        className="cz-submit-btn"
        style={{
          marginTop: 6,
          width: '100%',
          padding: '15px 20px',
          borderRadius: 14,
          border: 'none',
          background: submitColor,
          color: '#FFFFFF',
          fontWeight: 700,
          fontSize: 15,
          fontFamily: 'inherit',
          cursor: submitting ? 'wait' : 'pointer',
          opacity: submitting ? 0.7 : 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          boxShadow: '0 8px 24px rgba(37,211,102,0.25)',
        }}
      >
        {submitPrefixHtml ? <span dangerouslySetInnerHTML={{ __html: submitPrefixHtml }} /> : null}
        <span data-cuzmify-field="submit-button-text">{submitLabel}</span>
        {submitSuffixHtml ? <span dangerouslySetInnerHTML={{ __html: submitSuffixHtml }} /> : null}
      </button>

      {feedback && (
        <p
          data-cuzmify-enquiry-feedback="true"
          style={{
            fontSize: 12,
            textAlign: 'center',
            margin: '4px 0 0',
            color: '#10B981',
            fontWeight: 600,
          }}
        >
          {feedback}
        </p>
      )}
    </form>
  );
}
