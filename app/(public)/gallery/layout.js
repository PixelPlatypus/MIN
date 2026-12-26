import BreadcrumbJsonLd from '@/components/shared/BreadcrumbJsonLd'

export const metadata = {
  title: 'Gallery',
  description: 'Photos from MIN Nepal\'s workshops, camps, and mathematics competitions across Nepal.',
  keywords: ['MIN Nepal Gallery', 'min nepal gallery', 'Math Workshops Photos Nepal', 'Mathematics Initiatives in Nepal'],
  openGraph: {
    title: 'Gallery | MIN Nepal',
    url: '/gallery',
    description: 'Photos from MIN Nepal\'s workshops, camps and maths competitions across Nepal.',
  },
  alternates: { canonical: '/gallery' },
}

export default function Layout({ children }) {
  return (
    <>
      <BreadcrumbJsonLd name="Gallery" path="/gallery" />
      {children}
    </>
  )
}
