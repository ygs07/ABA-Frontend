import { ImageResponse } from 'next/og';
import { brand } from '@/config/brand';

export const alt = `${brand.name} — ${brand.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background:
            'radial-gradient(circle at 80% 90%, #008C00 0%, #061A09 55%, #030A04 100%)',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: 20,
            fontWeight: 700,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: '#FFE600',
          }}
        >
          <span>{brand.name}</span>
          <span style={{ color: '#FF5C00' }}>•</span>
          <span style={{ color: '#D4F0D4' }}>Nigeria&apos;s Marketplace</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              fontSize: 72,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
              maxWidth: '920px',
            }}
          >
            Rooted in Nigeria. Built for connection.
          </div>
          <div
            style={{
              fontSize: 28,
              color: '#D4F0D4',
              maxWidth: '820px',
              lineHeight: 1.35,
            }}
          >
            {brand.tagline}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              width: 84,
              height: 8,
              background: '#008C00',
              borderRadius: 999,
            }}
          />
          <div
            style={{
              width: 56,
              height: 8,
              background: '#FFE600',
              borderRadius: 999,
            }}
          />
          <div
            style={{
              width: 40,
              height: 8,
              background: '#FF5C00',
              borderRadius: 999,
            }}
          />
        </div>
      </div>
    ),
    { ...size },
  );
}
