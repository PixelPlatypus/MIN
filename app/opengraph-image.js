import { ImageResponse } from 'next/og'

export const alt = 'Mathematics Initiatives in Nepal (MIN Nepal)'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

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
          background: 'linear-gradient(135deg, #070b14 0%, #0f172a 55%, #1e1b4b 100%)',
          color: '#f8fafc',
          fontFamily: 'sans-serif',
          position: 'relative',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '10px 20px',
              borderRadius: '999px',
              background: 'rgba(56, 189, 248, 0.14)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              color: '#7dd3fc',
              fontSize: '20px',
              fontWeight: 700,
              letterSpacing: '0.04em',
            }}
          >
            MIN NEPAL · EST. 2020
          </div>
          <div
            style={{
              display: 'flex',
              padding: '10px 20px',
              borderRadius: '999px',
              background: 'rgba(250, 204, 21, 0.14)',
              border: '1px solid rgba(250, 204, 21, 0.35)',
              color: '#fde047',
              fontSize: '18px',
              fontWeight: 600,
            }}
          >
            HundrED Top 100 Global Innovation 2025
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              fontSize: '60px',
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              color: '#ffffff',
            }}
          >
            Mathematics Initiatives in Nepal
          </div>
          <div
            style={{
              fontSize: '28px',
              lineHeight: 1.4,
              color: '#cbd5e1',
              maxWidth: '960px',
            }}
          >
            Empowering every student in Nepal to become a mathmagician — confident with mathematics as a tool for life.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(148, 163, 184, 0.25)',
            paddingTop: '24px',
            fontSize: '20px',
            color: '#94a3b8',
          }}
        >
          <span>Kathmandu, Nepal · Nonprofit Educational Organization</span>
          <span style={{ color: '#38bdf8', fontWeight: 700 }}>mathsinitiatives.org.np</span>
        </div>
      </div>
    ),
    { ...size }
  )
}
