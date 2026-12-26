import { unstable_cache } from 'next/cache'
import Hero from '@/components/public/Hero'
import StatsCounter from '@/components/public/StatsCounter'
import Mission from '@/components/public/Mission'
import ProgramsGrid from '@/components/public/ProgramsGrid'
import { createPublicClient, getSiteSettings } from '@/lib/supabase/server'
import dynamic from 'next/dynamic'
import { SITE_URL, SITE_NAME, SITE_ALTERNATE_NAMES, SITE_DESCRIPTION, SITE_SHORT_DESCRIPTION, SITE_SUMMARY } from '@/lib/site'

const Timeline = dynamic(() => import('@/components/public/Timeline'), { ssr: true })
const Recognition = dynamic(() => import('@/components/public/Recognition'), { ssr: true })
const JoinUsCTA = dynamic(() => import('@/components/public/JoinUsCTA'), { ssr: true })
const DMOPracticeSection = dynamic(() => import('@/components/public/DMOPracticeSection'), { ssr: true })

export const metadata = {
  title: {
    absolute: 'Mathematics Initiatives in Nepal (MIN Nepal) — Accessible Maths & Olympiad Training',
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    title: 'Mathematics Initiatives in Nepal (MIN Nepal)',
    description: SITE_SHORT_DESCRIPTION,
    url: SITE_URL,
  },
  alternates: { canonical: '/' },
}

const getCachedHomeData = unstable_cache(
  async () => {
    const supabase = createPublicClient()
    const [
      { data: programs },
      { data: timeline },
      { data: practiceSets },
    ] = await Promise.all([
      supabase.from('programs').select('*').eq('status', 'ACTIVE').order('display_order', { ascending: true }),
      supabase.from('timeline_events').select('*').order('sort_order', { ascending: true }),
      supabase.from('practice_sets').select('*, practice_questions(count)').eq('is_published', true).order('created_at', { ascending: false }),
    ])
    return { programs, timeline, practiceSets }
  },
  ['homepage-data'],
  { tags: ['programs', 'timeline', 'practice-sets'], revalidate: 60 }
)

export default async function Home() {
  const [settings, { programs, timeline, practiceSets }] = await Promise.all([
    getSiteSettings(),
    getCachedHomeData(),
  ])


  // Org (NGO) JSON-LD lives in the root layout on every page; the homepage adds WebSite + FAQPage entities
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: SITE_ALTERNATE_NAMES,
      url: SITE_URL,
      description: SITE_SUMMARY,
      inLanguage: 'en',
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'What is MIN Nepal (Mathematics Initiatives in Nepal)?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Mathematics Initiatives in Nepal (MIN Nepal) is a Kathmandu-based nonprofit founded in 2020 that makes mathematics accessible and fun for every student in Nepal through workshops, free online resources, DMO practice, and Olympiad training.',
          },
        },
        {
          '@type': 'Question',
          name: 'What programs does MIN Nepal run?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'MIN Nepal runs District-level Mathematics Olympiad (DMO) practice sets, Road to Olympiad (RTO) training, Mathmagician workshops, community events, and free mathematical articles and problem banks.',
          },
        },
        {
          '@type': 'Question',
          name: 'Are MIN Nepal resources and DMO practice sets free?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. As a nonprofit dedicated to accessible mathematics education in Nepal, MIN Nepal provides its online DMO practice sets, articles, and volunteer opportunities completely free of charge.',
          },
        },
      ],
    },
  ]

  return (
    <div className="space-y-12 pb-24">
      {jsonLd.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <Hero settings={settings} />
      <StatsCounter settings={settings} />
      <Mission settings={settings} />
      <ProgramsGrid initialPrograms={programs} settings={settings} />
      <DMOPracticeSection initialSets={practiceSets ?? []} />
      <Timeline initialEvents={timeline} />
      <Recognition settings={settings} />
      <JoinUsCTA settings={settings} />
    </div>
  )
}
