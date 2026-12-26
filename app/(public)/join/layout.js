import BreadcrumbJsonLd from '@/components/shared/BreadcrumbJsonLd'

export const metadata = {
  title: 'Join MIN',
  description: 'Apply to volunteer with Mathematics Initiatives in Nepal as an ambassador or school representative, and help make mathematics accessible to every student in Nepal.',
  keywords: ['Join MIN Nepal', 'Math Volunteer Nepal', 'Mathematics Initiatives Nepal Apply', 'Math Club Nepal Join', 'STEM Volunteer Nepal'],
  openGraph: {
    title: 'Join MIN Nepal | Mathematics Initiatives in Nepal',
    url: '/join',
    description: 'Apply to volunteer with MIN Nepal as an ambassador or school representative, and help make mathematics accessible to every student in Nepal.',
  },
  alternates: { canonical: '/join' },
}

// FAQ JSON-LD for AI answer engines — injected in page layout
const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'How can I join Mathematics Initiatives in Nepal (MIN)?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'You can apply to join MIN by filling out the application form at mathsinitiatives.org.np/join. Applications are open on a rolling basis for volunteers, school representatives, and team members.',
      },
    },
    {
      '@type': 'Question',
      name: 'What roles are available at MIN?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'MIN welcomes applications for volunteers, school ambassadors, content writers, event coordinators, and research mentors. Roles vary by current organizational needs.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is there an age requirement to join MIN?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'MIN is open to high school students, university students, and educators who are passionate about mathematics education in Nepal. Specific programs may have their own eligibility criteria.',
      },
    },
    {
      '@type': 'Question',
      name: 'Does MIN charge a membership fee?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'No. MIN is a non-profit organization committed to accessibility. Joining MIN as a volunteer or team member is completely free.',
      },
    },
    {
      '@type': 'Question',
      name: 'When does MIN open applications?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'MIN reviews applications on a rolling basis throughout the year. Some programs have their own application windows, which are announced on the website.',
      },
    },
  ],
}

export default function Layout({ children }) {
  return (
    <>
      <BreadcrumbJsonLd name="Join MIN" path="/join" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      {children}
    </>
  )
}
