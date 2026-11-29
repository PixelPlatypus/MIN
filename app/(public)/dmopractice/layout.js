import { SITE_URL, SITE_NAME } from '@/lib/site'

export const metadata = {
  title: 'DMO Practice — District Level Mathematics Olympiad',
  description: 'Practice interactive math problems and prepare for the District Level Mathematics Olympiad (DMO) with free timed mock sets and video solutions from MIN Nepal.',
  keywords: ['DMO Practice', 'District Level Mathematics Olympiad', 'DMO Nepal', 'MIN Nepal DMO', 'Nepal Math Problems', 'Math Practice Nepal', 'Mathematics Competition Nepal'],
  openGraph: {
    title: 'DMO Practice | MIN Nepal',
    url: '/dmopractice',
    description: 'Practice interactive math problems and prepare for the District Level Mathematics Olympiad (DMO) with sets prepared by MIN Nepal.',
  },
  alternates: { canonical: '/dmopractice' },
}

const dmoJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'LearningResource',
  name: 'DMO Practice — District Level Mathematics Olympiad',
  url: `${SITE_URL}/dmopractice`,
  description: 'Free interactive District Level Mathematics Olympiad (DMO) practice problem sets with LaTeX formatting and video solutions by MIN Nepal.',
  provider: {
    '@type': 'NGO',
    name: SITE_NAME,
    url: SITE_URL,
  },
  educationalLevel: 'High School',
  learningResourceType: 'Practice test',
  isAccessibleForFree: true,
  inLanguage: 'en',
}

export default function Layout({ children }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dmoJsonLd) }}
      />
      {children}
    </>
  )
}
