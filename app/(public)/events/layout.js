import BreadcrumbJsonLd from '@/components/shared/BreadcrumbJsonLd'

export const metadata = {
  title: 'Events & Workshops',
  description: 'Upcoming and past MIN Nepal workshops, math competitions, camps, and community mathematics events across Nepal.',
  keywords: ['MIN Nepal Events', 'min nepal events', 'Math Workshops Nepal', 'Math Competitions Nepal', 'Mathematics Initiatives in Nepal Events'],
  openGraph: {
    title: 'Events & Workshops | MIN Nepal',
    url: '/events',
    description: 'Upcoming MIN Nepal workshops, competitions and other mathematics events across Nepal.',
  },
  alternates: { canonical: '/events' },
}

export default function Layout({ children }) {
  return (
    <>
      <BreadcrumbJsonLd name="Events & Workshops" path="/events" />
      {children}
    </>
  )
}
