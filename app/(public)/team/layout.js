import BreadcrumbJsonLd from '@/components/shared/BreadcrumbJsonLd'

export const metadata = {
  title: 'Our Team',
  description: 'Meet the teachers, mathematicians, student leaders, and volunteers who run MIN Nepal (Mathematics Initiatives in Nepal) programs.',
  keywords: ['MIN Nepal Team', 'min nepal team', 'Mathematics Initiatives in Nepal Team', 'Math Educators Nepal'],
  openGraph: {
    title: 'Our Team | MIN Nepal',
    url: '/team',
    description: 'Meet the teachers, mathematicians and volunteers who run MIN Nepal\'s programs.',
  },
  alternates: { canonical: '/team' },
}

export default function Layout({ children }) {
  return (
    <>
      <BreadcrumbJsonLd name="Our Team" path="/team" />
      {children}
    </>
  )
}
