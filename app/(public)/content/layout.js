import BreadcrumbJsonLd from '@/components/shared/BreadcrumbJsonLd'

export const metadata = {
  title: 'Articles & Math Resources',
  description: 'Read free mathematics articles, Olympiad guides, and learning resources published by the MIN Nepal community.',
  keywords: ['MIN Nepal Articles', 'min nepal articles', 'Free Math Resources Nepal', 'Mathematics Initiatives in Nepal Blog', 'Math Articles Nepal'],
  openGraph: {
    title: 'Articles & Math Resources | MIN Nepal',
    url: '/content',
    description: 'Read articles and learning resources published by the MIN Nepal community.',
  },
  alternates: { canonical: '/content' },
}

export default function Layout({ children }) {
  return (
    <>
      <BreadcrumbJsonLd name="Articles & Math Resources" path="/content" />
      {children}
    </>
  )
}
