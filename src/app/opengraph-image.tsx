import { ImageResponse } from 'next/og';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const runtime = 'nodejs';
export const alt = 'Cuzmify — Turn Your Instagram Into a Portfolio & Booking Website';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

let cachedLogoDataUri: string | null = null;

function getCuzmifyLogoDataUri(): string | null {
  if (cachedLogoDataUri) return cachedLogoDataUri;
  try {
    const iconPath = join(process.cwd(), 'public', 'icon-512.png');
    const buf = readFileSync(iconPath);
    cachedLogoDataUri = `data:image/png;base64,${buf.toString('base64')}`;
    return cachedLogoDataUri;
  } catch {
    return null;
  }
}

export default function OpenGraphImage() {
  const logoSrc = getCuzmifyLogoDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '58px 68px',
          background: 'linear-gradient(135deg, #051620 0%, #092C3D 48%, #0D5771 100%)',
          color: '#FFFFFF',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Ambient brand light pools */}
        <div
          style={{
            position: 'absolute',
            top: '-140px',
            right: '-90px',
            width: '520px',
            height: '520px',
            borderRadius: '9999px',
            background: 'radial-gradient(circle, rgba(56, 189, 248, 0.30) 0%, rgba(56, 189, 248, 0) 70%)',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '-180px',
            left: '-100px',
            width: '500px',
            height: '500px',
            borderRadius: '9999px',
            background: 'radial-gradient(circle, rgba(52, 211, 153, 0.22) 0%, rgba(52, 211, 153, 0) 70%)',
            display: 'flex',
          }}
        />

        {/* Top Row: Cuzmify Logo + Wordmark + Launch Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            {logoSrc ? (
              <img
                src={logoSrc}
                alt="Cuzmify Logo"
                width={68}
                height={68}
                style={{
                  borderRadius: '18px',
                  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
                  border: '1.5px solid rgba(255, 255, 255, 0.18)',
                }}
              />
            ) : (
              <div
                style={{
                  width: '68px',
                  height: '68px',
                  borderRadius: '18px',
                  background: '#0D5771',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '36px',
                  fontWeight: 800,
                }}
              >
                C
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'baseline', letterSpacing: '-0.02em' }}>
              <span style={{ fontSize: '34px', fontWeight: 900, color: '#FFFFFF' }}>CUZM</span>
              <span style={{ fontSize: '34px', fontWeight: 900, color: '#38BDF8' }}>IFY</span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 20px',
              borderRadius: '9999px',
              background: 'rgba(255, 255, 255, 0.10)',
              border: '1px solid rgba(255, 255, 255, 0.20)',
              fontSize: '18px',
              fontWeight: 700,
              color: '#E0F2FE',
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '9999px',
                background: '#34D399',
                display: 'flex',
              }}
            />
            <span>3-Min Launch · Service Brands</span>
          </div>
        </div>

        {/* Center Headline & Description */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            maxWidth: '980px',
            position: 'relative',
          }}
        >
          <div
            style={{
              fontSize: '64px',
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
              color: '#FFFFFF',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <span>Turn Your Instagram Into a</span>
            <span style={{ color: '#7DD3FC' }}>Live Booking Website.</span>
          </div>
          <div
            style={{
              fontSize: '26px',
              lineHeight: 1.45,
              color: '#CBD5E1',
              fontWeight: 500,
              maxWidth: '880px',
            }}
          >
            Import real photos &amp; Reels, set your service packages, and receive structured WhatsApp bookings—right from your phone.
          </div>
        </div>

        {/* Bottom Row: Capability Pills + Domain */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'relative',
            borderTop: '1px solid rgba(255, 255, 255, 0.14)',
            paddingTop: '24px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {['Instagram Sync', 'WhatsApp Bookings', 'Custom Domains', 'Built-in Google SEO'].map((pill) => (
              <div
                key={pill}
                style={{
                  padding: '8px 16px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.09)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  color: '#F1F5F9',
                  fontSize: '17px',
                  fontWeight: 600,
                  display: 'flex',
                }}
              >
                {pill}
              </div>
            ))}
          </div>

          <div
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: '#34D399',
              letterSpacing: '0.01em',
              display: 'flex',
            }}
          >
            cuzmify.com
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
