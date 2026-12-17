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

const dmoJsonLd = [
  {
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
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'What does DMO stand for in MIN Nepal?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'DMO stands for District Level Mathematics Olympiad, the first official stage of the Mathematics Olympiad pathway in Nepal.',
        },
      },
      {
        '@type': 'Question',
        name: 'Is DMO Practice on MIN Nepal completely free?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. All interactive DMO practice problem sets, built-in Desmos graphing calculator support, and video explanations on mathsinitiatives.org.np/dmopractice are completely free for students.',
        },
      },
    ],
  },
  {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'DMO Practice', item: `${SITE_URL}/dmopractice` },
    ],
  },
]

export default function Layout({ children }) {
  return (
    <>
      {dmoJsonLd.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      {children}
    </>
  )
}
