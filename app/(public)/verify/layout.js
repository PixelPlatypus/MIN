import BreadcrumbJsonLd from '@/components/shared/BreadcrumbJsonLd'

export const metadata = {
  title: 'Verify Certificate',
  description: 'Instantly verify the authenticity of any Mathematics Initiatives in Nepal (MIN) certificate by entering the certificate ID or scanning the QR code.',
  keywords: ['Verify Certificate', 'MIN Nepal Certificate', 'MIN Certificate', 'Nepal Math Certificate', 'Certificate Verification', 'Mathematics Initiatives Nepal'],
  openGraph: {
    title: 'Certificate Verification | MIN Nepal',
    url: '/verify',
    description: 'Instantly verify the authenticity of any MIN Nepal certificate by entering the certificate ID.',
  },
  alternates: { canonical: '/verify' },
}

export default function Layout({ children }) {
  return (
    <>
      <BreadcrumbJsonLd name="Verify Certificate" path="/verify" />
      {children}
    </>
  )
}
